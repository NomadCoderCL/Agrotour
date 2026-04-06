from .base import *

DEBUG = True

ALLOWED_HOSTS = ['*']

SILENCED_SYSTEM_CHECKS = [
    'security.W001',
    'django_ratelimit.W001',
    'django_ratelimit.E003'
]

# CORS para desarrollo local
# Permite todas las origins en local para evitar problemas de CORS entre :5173 y :8000
CORS_ALLOW_ALL_ORIGINS = True
CORS_ALLOW_CREDENTIALS = True

# Database local (SQLite)
DATABASES = {
    'default': {
        'ENGINE': 'django.db.backends.sqlite3',
        'NAME': BASE_DIR / 'db.sqlite3',
    }
}

# Channel Layers: usar InMemory en local (sin necesidad de Redis)
CHANNEL_LAYERS = {
    "default": {
        "BACKEND": "channels.layers.InMemoryChannelLayer"
    }
}

# CSRF: no necesario en local para desarrollo
CSRF_TRUSTED_ORIGINS = [
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    'http://localhost:8000',
]
