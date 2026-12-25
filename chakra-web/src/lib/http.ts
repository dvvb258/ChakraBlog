import type { ApiResult, LoginResponse } from '@/types/api';
import { useAuthStore } from '@/stores/auth-store';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') ?? '';

export class ApiError extends Error {
  readonly statusCode: number;
  readonly errorCode?: string | null;
  readonly traceId?: string | null;
  readonly fieldErrors?: Record<string, string[]>;

  constructor(
    message: string,
    statusCode: number,
    errorCode?: string | null,
    traceId?: string | null,
    fieldErrors?: Record<string, string[]>,
  ) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.errorCode = errorCode;
    this.traceId = traceId;
    this.fieldErrors = fieldErrors;
  }
}

export interface RequestOptions {
  params?: Record<string, string | number | boolean | null | undefined>;
  body?: unknown;
  skipAuth?: boolean;
  idempotencyKey?: string;
  signal?: AbortSignal;
  responseType?: 'json' | 'blob' | 'file';
}

export interface FileDownloadResponse {
  blob: Blob;
  filename: string | null;
}

function parseContentDispositionFilename(header: string | null): string | null {
  if (!header) return null;
  const utf8Match = header.match(/filename\*\s*=\s*UTF-8''([^;]+)/i);
  if (utf8Match?.[1]) {
    try {
      return decodeURIComponent(utf8Match[1].trim());
    } catch {
      return utf8Match[1].trim();
    }
  }
  const plainMatch = header.match(/filename\s*=\s*"?([^";]+)"?/i);
  return plainMatch?.[1]?.trim() ?? null;
}

/**
 * Single-Flight promise lock ensuring concurrent 401 responses trigger ONLY ONE `/api/auth/refresh` call.
 * Prevents triggering backend RefreshTokenHandler reuse-detection family revocation.
 */
let refreshInFlight: Promise<string | null> | null = null;

async function refreshAccessTokenSingleFlight(): Promise<string | null> {
  if (refreshInFlight) {
    return refreshInFlight;
  }

  const { refreshToken, setTokens, clearSession } = useAuthStore.getState();
  if (!refreshToken) {
    clearSession();
    return null;
  }

  refreshInFlight = (async () => {
    try {
      const response = await executeRawRequest<LoginResponse>('POST', '/api/auth/refresh', {
        body: { refreshToken },
        skipAuth: true,
      });
      setTokens({
        accessToken: response.accessToken,
        refreshToken: response.refreshToken,
      });
      return response.accessToken;
    } catch {
      clearSession();
      if (window.location.pathname !== '/login') {
        window.location.assign('/login');
      }
      return null;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

function buildUrl(path: string, params?: RequestOptions['params']): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const url = `${API_BASE_URL}${normalizedPath}`;
  if (!params) return url;

  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      search.set(key, String(value));
    }
  }

  const query = search.toString();
  return query ? `${url}?${query}` : url;
}

async function executeRawRequest<T>(
  method: string,
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const headers = new Headers();
  headers.set('Accept', options.responseType === 'blob' || options.responseType === 'file' ? '*/*' : 'application/json');

  if (options.body !== undefined) {
    headers.set('Content-Type', 'application/json');
  }

  if (!options.skipAuth) {
    const token = useAuthStore.getState().accessToken;
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }
  }

  if (options.idempotencyKey) {
    headers.set('X-Idempotency-Key', options.idempotencyKey);
  }

  const response = await fetch(buildUrl(path, options.params), {
    method,
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    signal: options.signal,
  });

  const traceIdFromHeader = response.headers.get('X-Trace-Id');
  let envelope: ApiResult<unknown> | null = null;

  const contentType = response.headers.get('Content-Type') ?? '';
  if (contentType.includes('application/json')) {
    try {
      envelope = (await response.json()) as ApiResult<unknown>;
    } catch {
      throw new ApiError(
        `Malformed JSON response (${response.status})`,
        response.status,
        'SYSTEM.INVALID_RESPONSE',
        traceIdFromHeader,
      );
    }
  }

  if (!response.ok) {
    const traceId = envelope?.traceId ?? traceIdFromHeader;
    const fieldErrors =
      (response.status === 422 || response.status === 400) &&
      envelope?.data &&
      typeof envelope.data === 'object' &&
      !Array.isArray(envelope.data)
        ? (envelope.data as Record<string, string[]>)
        : undefined;

    throw new ApiError(
      envelope?.message || `Request failed (${response.status})`,
      response.status,
      envelope?.errorCode,
      traceId,
      fieldErrors,
    );
  }

  if (options.responseType === 'file') {
    return {
      blob: await response.blob(),
      filename: parseContentDispositionFilename(response.headers.get('Content-Disposition')),
    } as T;
  }

  if (options.responseType === 'blob') {
    return (await response.blob()) as T;
  }

  if (envelope && typeof envelope === 'object' && 'data' in envelope) {
    return envelope.data as T;
  }

  return undefined as T;
}

async function request<T>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
  try {
    return await executeRawRequest<T>(method, path, options);
  } catch (err) {
    if (
      err instanceof ApiError &&
      err.statusCode === 401 &&
      !options.skipAuth &&
      path !== '/api/auth/refresh' &&
      path !== '/api/auth/login'
    ) {
      const nextToken = await refreshAccessTokenSingleFlight();
      if (nextToken) {
        return executeRawRequest<T>(method, path, options);
      }
    }
    throw err;
  }
}

export const http = {
  get: <T>(path: string, params?: RequestOptions['params'], opts?: Omit<RequestOptions, 'params' | 'body'>) =>
    request<T>('GET', path, { ...opts, params }),
  getBlob: (path: string, params?: RequestOptions['params'], opts?: Omit<RequestOptions, 'params' | 'body' | 'responseType'>) =>
    request<Blob>('GET', path, { ...opts, params, responseType: 'blob' }),
  getFile: (path: string, params?: RequestOptions['params'], opts?: Omit<RequestOptions, 'params' | 'body' | 'responseType'>) =>
    request<FileDownloadResponse>('GET', path, { ...opts, params, responseType: 'file' }),
  post: <T>(path: string, body?: unknown, opts?: Omit<RequestOptions, 'body'>) =>
    request<T>('POST', path, { ...opts, body }),
  put: <T>(path: string, body?: unknown, opts?: Omit<RequestOptions, 'body'>) =>
    request<T>('PUT', path, { ...opts, body }),
  delete: <T = void>(path: string, opts?: Omit<RequestOptions, 'body'>) =>
    request<T>('DELETE', path, opts),
};
