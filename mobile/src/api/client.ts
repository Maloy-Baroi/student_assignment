import Constants from 'expo-constants';

import { tokenStore } from './storage';
import type { ApiEnvelope } from './types';

export const BASE_URL =
  (Constants.expoConfig?.extra as { apiUrl?: string } | undefined)?.apiUrl ??
  'http://10.0.2.2:8000';

export const API_BASE = `${BASE_URL}/api/v1`;

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly errors: Record<string, string[]> = {},
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

function normalise(raw: unknown): Record<string, string[]> {
  if (!raw || typeof raw !== 'object') return {};
  return Object.fromEntries(
    Object.entries(raw as Record<string, unknown>).map(([key, value]) => [
      key,
      Array.isArray(value) ? value.map(String) : [String(value)],
    ]),
  );
}

let onSessionExpired: (() => void) | null = null;

export function setSessionExpiredHandler(handler: () => void): void {
  onSessionExpired = handler;
}

async function refreshAccessToken(): Promise<string | null> {
  const refresh = await tokenStore.getRefresh();
  if (!refresh) return null;

  const response = await fetch(`${API_BASE}/auth/refresh/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Client-Type': 'mobile' },
    body: JSON.stringify({ refresh }),
  });
  if (!response.ok) return null;

  const body = (await response.json()) as ApiEnvelope<{ access: string; refresh?: string }>;
  const access = body.data?.access;
  if (!access) return null;

  if (body.data.refresh) {
    await tokenStore.save(access, body.data.refresh);
  } else {
    await tokenStore.saveAccess(access);
  }
  return access;
}

async function send<T>(path: string, init: RequestInit, retry = true): Promise<T> {
  const token = await tokenStore.getAccess();
  const isForm = init.body instanceof FormData;

  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      Accept: 'application/json',
      'X-Client-Type': 'mobile',
      ...(isForm ? {} : { 'Content-Type': 'application/json' }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init.headers,
    },
  });

  if (response.status === 401 && retry) {
    const rotated = await refreshAccessToken();
    if (rotated) return send<T>(path, init, false);
    await tokenStore.clear();
    onSessionExpired?.();
    throw new ApiError('Your session has expired. Please sign in again.', 401);
  }

  const body = (await response.json().catch(() => null)) as ApiEnvelope<T> | null;

  if (!response.ok || !body?.success) {
    throw new ApiError(
      body?.message ?? 'Could not reach the server.',
      response.status,
      normalise(body?.errors),
    );
  }

  return body.data;
}

/** Every network call goes through here. No business rules are duplicated on the device. */
export const api = {
  get: <T,>(path: string) => send<T>(path, { method: 'GET' }),
  post: <T,>(path: string, data?: unknown) =>
    send<T>(path, { method: 'POST', body: data ? JSON.stringify(data) : undefined }),
  patch: <T,>(path: string, data: unknown) =>
    send<T>(path, { method: 'PATCH', body: JSON.stringify(data) }),
  upload: <T,>(path: string, form: FormData) =>
    send<T>(path, { method: 'POST', body: form }),
};
