import axios, {
  AxiosError,
  type InternalAxiosRequestConfig,
} from 'axios';
import type { ApiErrorPayload, ApiErrorResponse } from '@/types/api.types';

let accessToken: string | null = null;
let refreshPromise: Promise<string> | null = null;
let onAuthFailure: (() => void) | null = null;

export function setAccessToken(token: string | null): void {
  accessToken = token;
}

export function getAccessToken(): string | null {
  return accessToken;
}

export function registerAuthFailureHandler(handler: () => void): void {
  onAuthFailure = handler;
}

export const axiosInstance = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api/v1',
  withCredentials: true,
});

axiosInstance.interceptors.request.use((config) => {
  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`;
  }
  return config;
});

interface RetryableConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

const SKIP_REFRESH_PATHS = ['/auth/login', '/auth/register', '/auth/refresh'];

axiosInstance.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<ApiErrorResponse>) => {
    const originalConfig = error.config as RetryableConfig | undefined;
    const status = error.response?.status;
    const url = originalConfig?.url ?? '';
    const shouldSkip = SKIP_REFRESH_PATHS.some((path) => url.includes(path));

    if (status === 401 && originalConfig && !originalConfig._retry && !shouldSkip) {
      originalConfig._retry = true;
      try {
        if (!refreshPromise) {
          refreshPromise = axiosInstance
            .post<{ success: true; data: { accessToken: string } }>('/auth/refresh')
            .then((res) => {
              const nextToken = res.data.data.accessToken;
              setAccessToken(nextToken);
              return nextToken;
            })
            .finally(() => {
              refreshPromise = null;
            });
        }
        const nextToken = await refreshPromise;
        originalConfig.headers.Authorization = `Bearer ${nextToken}`;
        return axiosInstance(originalConfig);
      } catch (refreshError) {
        setAccessToken(null);
        onAuthFailure?.();
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  },
);

export function extractApiError(error: unknown): ApiErrorPayload {
  if (axios.isAxiosError<ApiErrorResponse>(error)) {
    const payload = error.response?.data?.error;
    if (payload) {
      return payload;
    }
    if (error.message) {
      return { code: 'NETWORK_ERROR', message: error.message };
    }
  }
  if (error instanceof Error) {
    return { code: 'UNKNOWN_ERROR', message: error.message };
  }
  return { code: 'UNKNOWN_ERROR', message: 'Something went wrong' };
}

export function mapFieldErrors(error: unknown): Record<string, string> {
  const payload = extractApiError(error);
  const fields: Record<string, string> = {};
  for (const detail of payload.details ?? []) {
    if (detail.path && !fields[detail.path]) {
      fields[detail.path] = detail.message;
    }
  }
  return fields;
}
