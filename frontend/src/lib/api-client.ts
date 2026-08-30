'use client';

import type { ApiEnvelope } from './types';

/**
 * Browser-side calls go through the Next proxy at /api/proxy/*. The proxy adds
 * the bearer token server-side, so no JWT is ever exposed to page JavaScript.
 */
const PROXY = '/api/proxy';

export interface ClientError {
  message: string;
  errors: Record<string, string[]>;
}

function normaliseErrors(raw: unknown): Record<string, string[]> {
  if (!raw || typeof raw !== 'object') return {};
  return Object.fromEntries(
    Object.entries(raw as Record<string, unknown>).map(([key, value]) => [
      key,
      Array.isArray(value) ? value.map(String) : [String(value)],
    ]),
  );
}

async function call<T>(path: string, init: RequestInit): Promise<T> {
  const response = await fetch(`${PROXY}${path}`, {
    ...init,
    headers: {
      Accept: 'application/json',
      ...(init.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
      ...init.headers,
    },
  });

  const body = (await response.json().catch(() => null)) as ApiEnvelope<T> | null;

  if (response.status === 401) {
    window.location.href = '/login';
    throw { message: 'Your session has expired.', errors: {} } satisfies ClientError;
  }

  if (!response.ok || !body?.success) {
    throw {
      message: body?.message ?? 'Something went wrong.',
      errors: normaliseErrors(body?.errors),
    } satisfies ClientError;
  }

  return body.data;
}

export const api = {
  get: <T,>(path: string) => call<T>(path, { method: 'GET' }),
  post: <T,>(path: string, data?: unknown) =>
    call<T>(path, { method: 'POST', body: data ? JSON.stringify(data) : undefined }),
  patch: <T,>(path: string, data: unknown) =>
    call<T>(path, { method: 'PATCH', body: JSON.stringify(data) }),
  upload: <T,>(path: string, form: FormData) =>
    call<T>(path, { method: 'POST', body: form }),
};

/** Auth routes sit outside the proxy because they set cookies. */
export async function authCall<T>(
  path: '/api/auth/login' | '/api/auth/register' | '/api/auth/logout',
  data?: unknown,
): Promise<T> {
  const response = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data ?? {}),
  });

  const body = (await response.json().catch(() => null)) as ApiEnvelope<T> | null;

  if (!response.ok || !body?.success) {
    throw {
      message: body?.message ?? 'Something went wrong.',
      errors: normaliseErrors(body?.errors),
    } satisfies ClientError;
  }

  return body.data;
}
