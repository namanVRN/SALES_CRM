import { NextResponse } from 'next/server';

// CRR has no login page. Pages sign in silently with the SALES_CRM login (components/AppShell.jsx),
// and every API route still checks the CRR session itself (lib/auth.js requireAuth).
// Old /login links just go to the CRR home.
export function proxy(request) {
  const url = request.nextUrl.clone();
  url.pathname = '/';
  url.search = '';
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ['/login'],
};
