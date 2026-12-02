import { Platform } from 'react-native';
import Constants from 'expo-constants';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Resolve API base URL: explicit env override -> Metro dev host -> emulator/simulator default
const getBaseUrl = (): string => {
  const envUrl = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (envUrl) {
    const clean = envUrl.replace(/\/+$/, '');
    return clean.endsWith('/api') ? clean : `${clean}/api`;
  }

  if (Platform.OS === 'web') {
    return 'http://localhost:5000/api';
  }

  // Detect host IP from Expo's Metro connection (e.g. "192.168.1.10:8081" -> "192.168.1.10")
  const hostUri = Constants.expoConfig?.hostUri;
  if (hostUri) {
    const host = hostUri.split(':')[0];
    return `http://${host}:5000/api`;
  }

  // Fallback per emulator / simulator platform rule
  return Platform.OS === 'android'
    ? 'http://10.0.2.2:5000/api'
    : 'http://localhost:5000/api';
};

export const API_BASE_URL = getBaseUrl();

/**
 * Resolves a backend-relative static path (e.g. `/static/avatars/...`) or absolute/local/data URI
 * into a displayable media URL.
 */
export function resolveMediaUrl(url?: string | null): string | undefined {
  if (!url) return undefined;
  if (
    url.startsWith('http://') ||
    url.startsWith('https://') ||
    url.startsWith('data:') ||
    url.startsWith('file://') ||
    url.startsWith('content://') ||
    url.startsWith('blob:')
  ) {
    return url;
  }
  const base = API_BASE_URL.replace(/\/api\/?$/, '');
  return `${base}${url.startsWith('/') ? '' : '/'}${url}`;
}

const isTransientNetworkError = (err: unknown): boolean => {
  const msg = err instanceof Error ? err.message : String(err || '');
  return /Network request failed|NoRouteToHost|Host unreachable|ConnectException|EHOSTUNREACH|ECONNRESET|ETIMEDOUT|timeout/i.test(
    msg
  );
};

const formatTransportError = (err: unknown): Error => {
  if (isTransientNetworkError(err)) {
    const serverHost = API_BASE_URL.replace(/\/api\/?$/, '');
    const isCloudServer = serverHost.startsWith('https://');
    const hint = isCloudServer
      ? 'Check your internet connection or wait a moment if the server is waking up.'
      : 'Make sure your phone and PC share Wi-Fi (not guest/isolated Wi-Fi) and the backend is running.';
    const friendly = new Error(`Unable to reach PulseFit server (${serverHost}). ${hint}`);
    (friendly as any).isNetworkError = true;
    return friendly;
  }
  return err instanceof Error ? err : new Error(String(err || 'Network error'));
};

const parseResponseJson = async (response: Response): Promise<any> => {
  const rawText = await response.text();
  if (!rawText) {
    return {};
  }
  try {
    return JSON.parse(rawText);
  } catch {
    return {
      message: response.ok
        ? rawText
        : `Server returned an unexpected response (HTTP ${response.status}).`,
    };
  }
};

export interface ApiRequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';
  body?: any;
  headers?: Record<string, string>;
  requiresAuth?: boolean;
}

export async function apiRequest<T = any>(
  endpoint: string,
  options: ApiRequestOptions = {}
): Promise<T> {
  const { method = 'GET', body, headers = {}, requiresAuth = true } = options;

  const requestHeaders: Record<string, string> = {
    'Content-Type': 'application/json',
    ...headers,
  };

  if (requiresAuth) {
    const token = await AsyncStorage.getItem('@pulsefit_access_token');
    if (token) {
      requestHeaders.Authorization = `Bearer ${token}`;
    }
  }

  const url = `${API_BASE_URL}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;
  const requestInit: RequestInit = {
    method,
    headers: requestHeaders,
    body: body ? JSON.stringify(body) : undefined,
  };

  let response: Response;
  try {
    response = await fetch(url, requestInit);
  } catch (err) {
    if (method === 'GET' && isTransientNetworkError(err)) {
      await new Promise((resolve) => setTimeout(resolve, 450));
      try {
        response = await fetch(url, requestInit);
      } catch (retryErr) {
        throw formatTransportError(retryErr);
      }
    } else {
      throw formatTransportError(err);
    }
  }

  const data = await parseResponseJson(response);

  if (!response.ok) {
    // If access token expired, attempt refresh
    if (response.status === 401 && requiresAuth && !endpoint.includes('/auth/refresh')) {
      const refreshToken = await AsyncStorage.getItem('@pulsefit_refresh_token');
      if (refreshToken) {
        try {
          const refreshRes = await fetch(`${API_BASE_URL}/auth/refresh`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ refreshToken }),
          });

          if (refreshRes.ok) {
            const refreshData = await parseResponseJson(refreshRes);
            if (refreshData.tokens?.accessToken) {
              await AsyncStorage.setItem('@pulsefit_access_token', refreshData.tokens.accessToken);
              if (refreshData.tokens?.refreshToken) {
                await AsyncStorage.setItem('@pulsefit_refresh_token', refreshData.tokens.refreshToken);
              }
              // Retry original request with new token
              requestHeaders.Authorization = `Bearer ${refreshData.tokens.accessToken}`;
              const retryRes = await fetch(url, {
                method,
                headers: requestHeaders,
                body: body ? JSON.stringify(body) : undefined,
              });
              const retryData = await parseResponseJson(retryRes);
              if (!retryRes.ok) {
                const retryErr = new Error(
                  retryData.message || `Request failed with status ${retryRes.status}`
                );
                (retryErr as any).status = retryRes.status;
                (retryErr as any).data = retryData;
                throw retryErr;
              }
              return retryData as T;
            }
          }
        } catch (refreshError) {
          if ((refreshError as any)?.status) {
            throw refreshError;
          }
        }
      }
    }

    const error = new Error(data.message || `Request failed with status ${response.status}`);
    (error as any).status = response.status;
    (error as any).data = data;
    throw error;
  }

  return data as T;
}

