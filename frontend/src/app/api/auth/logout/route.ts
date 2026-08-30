import { NextRequest, NextResponse } from 'next/server';

import { ACCESS_COOKIE, API_URL, REFRESH_COOKIE } from '@/lib/api-server';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  const access = request.cookies.get(ACCESS_COOKIE)?.value;
  const refresh = request.cookies.get(REFRESH_COOKIE)?.value;

  if (access) {
    await fetch(`${API_URL}/api/v1/auth/logout/`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${access}`,
        'X-Client-Type': 'server',
      },
      body: JSON.stringify({ refresh }),
      cache: 'no-store',
    }).catch(() => undefined);
  }

  const response = NextResponse.json({
    success: true,
    message: 'Signed out.',
    data: null,
    errors: {},
  });
  response.cookies.delete(ACCESS_COOKIE);
  response.cookies.delete(REFRESH_COOKIE);
  return response;
}
