/**
 * AuthContext - Maneja autenticación y persistencia de sesión
 */

import React, { createContext, useContext, useEffect, useState } from 'react';
import { apiClient } from '@/services';
import getLogger from '@/lib/logger';

const logger = getLogger('AuthContext');

export interface User {
  id: number;
  username: string;
  email: string;
  rol: 'cliente' | 'productor' | 'admin' | 'superuser';
  nombre?: string;
}

interface AuthContextValue {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  register: (username: string, email: string, password: string, rol: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Check if user is already logged in on mount
  useEffect(() => {
    const restoreSession = () => {
      try {
        // api.ts guarda en 'auth_tokens' como JSON {access, refresh}
        const stored = localStorage.getItem('auth_tokens');
        if (stored) {
          const tokens = JSON.parse(stored);
          if (tokens?.access) {
            // Decodificar el JWT para obtener info del usuario
            const payload = JSON.parse(atob(tokens.access.split('.')[1]));
            setUser({
              id: payload.user_id,
              username: payload.username || '',
              email: payload.email || '',
              rol: payload.rol || 'cliente',
            });
            logger.info('Session restored from auth_tokens');
          }
        }
      } catch (err) {
        logger.warn('Failed to restore session', err);
        localStorage.removeItem('auth_tokens');
      } finally {
        setIsLoading(false);
      }
    };

    restoreSession();
  }, []);

  const login = async (username: string, password: string) => {
    try {
      setIsLoading(true);
      const resp = await apiClient.login(username, password);
      // api.ts ya guarda los tokens en auth_tokens via saveTokens()
      if (resp && resp.access) {
        if (resp.user) {
          setUser(resp.user);
        } else {
          // Fallback: decodificar JWT si no viene el objeto user
          try {
            const payload = JSON.parse(atob(resp.access.split('.')[1]));
            setUser({
              id: payload.user_id,
              username: payload.username || username,
              email: payload.email || '',
              rol: payload.rol || 'cliente',
            });
          } catch {
            logger.warn('Could not decode JWT payload');
          }
        }
        logger.info('Login successful');
      }
    } catch (err) {
      logger.error('Login failed', err);
      throw err;
    } finally {
      setIsLoading(false);
    }
  };

  const logout = async () => {
    try {
      setIsLoading(true);
      await apiClient.logout(); // limpia auth_tokens en api.ts
      setUser(null);
      logger.info('Logout successful');
    } catch (err) {
      logger.error('Logout failed', err);
      throw err;
    } finally {
      setIsLoading(false);
    }
  };

  const register = async (username: string, email: string, password: string, rol: string) => {
    try {
      setIsLoading(true);
      await apiClient.register(username, email, password, rol);
      // Registration successful, now auto-login
      await login(username, password);
      logger.info('Registration successful');
    } catch (err) {
      logger.error('Registration failed', err);
      throw err;
    } finally {
      setIsLoading(false);
    }
  };

  const value: AuthContextValue = {
    user,
    isAuthenticated: !!user,
    isLoading,
    login,
    logout,
    register,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};

export default AuthProvider;
