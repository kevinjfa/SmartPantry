import { Platform } from 'react-native';

const envBaseUrl = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.EXPO_PUBLIC_API_BASE_URL?.trim();

function normalizeBaseUrl() {
  if (envBaseUrl) {
    return envBaseUrl.endsWith('/api') ? envBaseUrl : `${envBaseUrl.replace(/\/$/, '')}/api`;
  }
  if (Platform.OS === 'web') {
    return '/api';
  }
  return 'http://localhost:8000';
}

export const API_BASE_URL = normalizeBaseUrl();

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  token?: string | null;
  body?: unknown;
};

function joinUrl(path: string) {
  if (path.startsWith('http')) {
    return path;
  }
  if (path.startsWith('/api/')) {
    if (API_BASE_URL.startsWith('http://') || API_BASE_URL.startsWith('https://')) {
      const apiOrigin = API_BASE_URL.replace(/\/api$/, '');
      return `${apiOrigin}${path}`;
    }
    return path;
  }
  return `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const response = await fetch(joinUrl(path), {
    method: options.method ?? 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });

  if (response.status === 204) {
    return undefined as T;
  }

  const contentType = response.headers.get('content-type') ?? '';
  const data = contentType.includes('application/json') ? await response.json() : await response.text();

  if (!response.ok) {
    const detail =
      typeof data === 'string'
        ? data
        : typeof data?.detail === 'string'
        ? data.detail
        : 'Request failed.';
    throw new Error(detail);
  }

  return data as T;
}

export async function downloadText(path: string, token?: string | null) {
  const response = await fetch(joinUrl(path), {
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(text || 'Download failed.');
  }
  const contentType = response.headers.get('content-type') ?? '';
  const text = await response.text();
  if (contentType.includes('text/html')) {
    throw new Error('The server returned HTML instead of the export file.');
  }
  return text;
}
