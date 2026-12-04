import { NextResponse } from 'next/server';
import { SESSION_COOKIE, COOKIE_PATH } from '@/lib/auth';

export async function POST() {
  const response = NextResponse.json({ success: true });
  response.cookies.set(SESSION_COOKIE, '', { maxAge: 0, path: COOKIE_PATH });
  return response;
}
