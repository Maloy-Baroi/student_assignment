import { NextRequest, NextResponse } from 'next/server';

import { ACCESS_COOKIE, API_URL, REFRESH_COOKIE } from '@/lib/api-server';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  const upstream = await fetch(`${API_URL}/api/v1/auth/register/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Client-Type': 'server' },
    body: await request.text(),
    cache: 'no-store',
  });

  const body = await upstream.json();

  if (!upstream.ok || !body?.success) {
    return NextResponse.json(body, { status: upstream.status });
  }

  const { access, refresh, user } = body.data;
  const response = NextResponse.json({
    success: true,
    message: body.message,
    data: { user },
    errors: {},
  });

  const base = {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/',
  };
  response.cookies.set(ACCESS_COOKIE, access, { ...base, maxAge: 60 * 15 });
  response.cookies.set(REFRESH_COOKIE, refresh, { ...base, maxAge: 60 * 60 * 24 * 7 });

  return response;
}
