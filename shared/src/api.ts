import axios, {
  AxiosInstance,
  AxiosError,
  InternalAxiosRequestConfig,
} from "axios";

import {
  SyncPushPayload,
  SyncPushResponse,
  SyncPullPayload,
  SyncPullResponse,
  AuthResponse,
  TokenPayload,
  Producto,
} from "./types";

export interface ApiConfig {
  apiUrl: string;
  apiTimeout: number;
  retryAttempts: number;
  retryDelay: number;
}

interface RetryConfig {
  maxRetries: number;
  delayMs: number;
  backoffMultiplier: number;
}

export class ApiClient {
  private axiosInstance: AxiosInstance;
  private accessToken: string | null = null;
  private refreshToken: string | null = null;
  private retryConfig: RetryConfig;
  private isRefreshing: boolean = false;
  private failedQueue: any[] = [];
  private storage: Storage | null = typeof window !== 'undefined' ? window.localStorage : null;

  constructor(config: ApiConfig, storage?: Storage) {
    this.storage = storage || this.storage;
    
    this.axiosInstance = axios.create({
      baseURL: config.apiUrl.replace(/\/$/, ""),
      timeout: config.apiTimeout,
      headers: {
        "Content-Type": "application/json",
      },
    });

    this.retryConfig = {
      maxRetries: config.retryAttempts,
      delayMs: config.retryDelay,
      backoffMultiplier: 2,
    };

    this.loadTokens();
    this.setupRequestInterceptor();
    this.setupResponseInterceptor();
  }

  private loadTokens(): void {
    try {
      const stored = this.storage?.getItem("auth_tokens");
      if (stored) {
        const tokens = JSON.parse(stored);
        this.accessToken = tokens.access;
        this.refreshToken = tokens.refresh;
      }
    } catch (error) {
      console.warn("Error loading tokens", error);
    }
  }

  private saveTokens(accessToken: string, refreshToken: string): void {
    this.accessToken = accessToken;
    this.refreshToken = refreshToken;
    this.storage?.setItem(
      "auth_tokens",
      JSON.stringify({ access: accessToken, refresh: refreshToken })
    );
  }

  private setupRequestInterceptor(): void {
    this.axiosInstance.interceptors.request.use(
      (config: InternalAxiosRequestConfig) => {
        if (this.accessToken) {
          config.headers.Authorization = `Bearer ${this.accessToken}`;
        }
        return config;
      },
      (error: any) => Promise.reject(error)
    );
  }

  private setupResponseInterceptor(): void {
    this.axiosInstance.interceptors.response.use(
      (response: any) => response,
      async (error: AxiosError) => {
        const originalRequest = error.config as InternalAxiosRequestConfig & { _retry?: boolean };

        if (error.response?.status === 401 && !originalRequest._retry) {
          if (this.isRefreshing) {
            return new Promise((resolve, reject) => {
              this.failedQueue.push({ resolve, reject });
            })
              .then((token) => {
                originalRequest.headers.Authorization = `Bearer ${token}`;
                return this.axiosInstance(originalRequest);
              })
              .catch((err) => Promise.reject(err));
          }

          originalRequest._retry = true;
          this.isRefreshing = true;

          try {
            const response = await axios.post<TokenPayload>(
              `${this.axiosInstance.defaults.baseURL}/auth/token/refresh/`,
              { refresh: this.refreshToken }
            );

            const { access, refresh } = response.data;
            this.saveTokens(access, refresh);

            this.processQueue(null, access);
            this.isRefreshing = false;

            originalRequest.headers.Authorization = `Bearer ${access}`;
            return this.axiosInstance(originalRequest);

          } catch (refreshError) {
            this.processQueue(refreshError, null);
            this.isRefreshing = false;
            this.logout();
            return Promise.reject(refreshError);
          }
        }
        return Promise.reject(error);
      }
    );
  }

  private processQueue(error: any, token: string | null = null) {
    this.failedQueue.forEach((prom) => {
      if (error) {
        prom.reject(error);
      } else {
        prom.resolve(token);
      }
    });
    this.failedQueue = [];
  }

  private async retryWithBackoff<T>(fn: () => Promise<T>, retryCount = 0): Promise<T> {
    try {
      return await fn();
    } catch (error) {
      if (retryCount < this.retryConfig.maxRetries && this.isRetryableError(error as AxiosError)) {
        const delay = this.retryConfig.delayMs * Math.pow(this.retryConfig.backoffMultiplier, retryCount);
        await new Promise((r) => setTimeout(r, delay));
        return this.retryWithBackoff(fn, retryCount + 1);
      }
      throw error;
    }
  }

  private isRetryableError(error: AxiosError): boolean {
    const status = error.response?.status;
    return !status || (status >= 500 && status < 600) || status === 429;
  }

  // API Methods
  async login(username: string, password: string): Promise<AuthResponse> {
    const res = await this.axiosInstance.post<AuthResponse>("/auth/login/", { username, password });
    this.saveTokens(res.data.access, res.data.refresh);
    return res.data;
  }

  async logout(): Promise<void> {
    this.accessToken = null;
    this.refreshToken = null;
    this.storage?.removeItem("auth_tokens");
  }

  async getProductos(filters?: Record<string, any>) {
    return this.retryWithBackoff(() =>
      this.axiosInstance.get("/api/productos/", { params: filters }).then((r: any) => r.data)
    );
  }

  async syncPush(payload: SyncPushPayload): Promise<SyncPushResponse> {
    return this.retryWithBackoff(() =>
      this.axiosInstance.post("/api/sync/push/", payload).then((r: any) => r.data)
    );
  }

  async syncPull(payload: SyncPullPayload): Promise<SyncPullResponse> {
    return this.retryWithBackoff(() =>
      this.axiosInstance.post("/api/sync/pull/", payload).then((r: any) => r.data)
    );
  }

  // Generic methods
  async get<T = any>(url: string, params?: Record<string, any>): Promise<T> {
    return this.retryWithBackoff(() =>
      this.axiosInstance.get(url, { params }).then((r) => r.data)
    );
  }

  async post<T = any>(url: string, data?: any): Promise<T> {
    return this.retryWithBackoff(() =>
      this.axiosInstance.post(url, data).then((r) => r.data)
    );
  }
}
