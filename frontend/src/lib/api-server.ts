import 'server-only';

import { cookies } from 'next/headers';

import type { ApiEnvelope } from './types';

export const API_URL = process.env.API_INTERNAL_URL ?? 'http://backend:8000';
export const ACCESS_COOKIE = 'sa_access';
export const REFRESH_COOKIE = 'sa_refresh';

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly errors: Record<string, unknown> = {},
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/**
 * Server-side fetch. The access token stays on the server; it is read from an
 * HTTP-only cookie and never reaches the browser.
 */
export async function serverFetch<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const token = cookies().get(ACCESS_COOKIE)?.value;

  const response = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: {
      Accept: 'application/json',
      ...(init.body && !(init.body instanceof FormData)
        ? { 'Content-Type': 'application/json' }
        : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init.headers,
    },
    cache: 'no-store',
  });

  const body = (await response.json().catch(() => null)) as ApiEnvelope<T> | null;

  if (!response.ok || !body?.success) {
    throw new ApiError(
      body?.message ?? 'The server could not complete that request.',
      response.status,
      body?.errors ?? {},
    );
  }

  return body.data;
}

export function isAuthenticated(): boolean {
  return Boolean(cookies().get(ACCESS_COOKIE)?.value);
}
