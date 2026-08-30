import { NextRequest, NextResponse } from 'next/server';

import { ACCESS_COOKIE, API_URL, REFRESH_COOKIE } from '@/lib/api-server';

export const dynamic = 'force-dynamic';

const COOKIE_BASE = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax' as const,
  path: '/',
};

async function refreshAccessToken(refresh: string): Promise<string | null> {
  const response = await fetch(`${API_URL}/api/v1/auth/refresh/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Client-Type': 'server' },
    body: JSON.stringify({ refresh }),
    cache: 'no-store',
  });
  if (!response.ok) return null;
  const body = await response.json();
  return body?.data?.access ?? null;
}

async function forward(request: NextRequest, path: string, token: string | undefined) {
  const url = new URL(request.url);
  const target = `${API_URL}/api/v1/${path}${url.search}`;

  const isForm = request.headers.get('content-type')?.includes('multipart/form-data');
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'X-Client-Type': 'server',
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  const contentType = request.headers.get('content-type');
  if (contentType && !isForm) headers['Content-Type'] = contentType;

  const body =
    request.method === 'GET' || request.method === 'HEAD'
      ? undefined
      : isForm
        ? await request.blob()
        : await request.text();

  if (isForm) headers['Content-Type'] = contentType as string;

  return fetch(target, { method: request.method, headers, body, cache: 'no-store' });
}

/**
 * Single pass-through to the Django API. It attaches the access token from the
 * HTTP-only cookie and silently refreshes it once on a 401.
 */
async function handle(request: NextRequest, context: { params: { path: string[] } }) {
  const path = context.params.path.join('/');
  const suffix = path.endsWith('/') ? '' : '/';
  const access = request.cookies.get(ACCESS_COOKIE)?.value;
  const refresh = request.cookies.get(REFRESH_COOKIE)?.value;

  let upstream = await forward(request, path + suffix, access);
  let rotatedAccess: string | null = null;

  if (upstream.status === 401 && refresh) {
    rotatedAccess = await refreshAccessToken(refresh);
    if (rotatedAccess) {
      upstream = await forward(request, path + suffix, rotatedAccess);
    }
  }

  const payload = await upstream.text();
  const response = new NextResponse(payload, {
    status: upstream.status,
    headers: { 'Content-Type': upstream.headers.get('content-type') ?? 'application/json' },
  });

  if (rotatedAccess) {
    response.cookies.set(ACCESS_COOKIE, rotatedAccess, { ...COOKIE_BASE, maxAge: 60 * 15 });
  }
  if (upstream.status === 401 && !rotatedAccess) {
    response.cookies.delete(ACCESS_COOKIE);
    response.cookies.delete(REFRESH_COOKIE);
  }

  return response;
}

export const GET = handle;
export const POST = handle;
export const PATCH = handle;
export const PUT = handle;
export const DELETE = handle;
