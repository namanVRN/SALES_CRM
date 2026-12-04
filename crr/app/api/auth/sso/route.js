import { NextResponse } from 'next/server';
import { getSheetsClient } from '@/lib/google';
import { createSessionToken, verifyCrmToken, SESSION_COOKIE, COOKIE_PATH } from '@/lib/auth';
import { loginByEmail } from '@/lib/users';

// POST /crr/api/auth/sso  { token }  — token is SALES_CRM's login token from localStorage.
// Starts a CRR session for that user. Role and access still come from the USERS sheet.
export async function POST(request) {
  try {
    const { token } = await request.json().catch(() => ({}));
    const crm = await verifyCrmToken(token);
    if (!crm) {
      return NextResponse.json({ success: false, message: 'Please login to the CRM first.' }, { status: 401 });
    }

    const result = await loginByEmail(getSheetsClient(), crm.email);
    if (result.error) {
      return NextResponse.json({ success: false, message: result.error }, { status: 403 });
    }

    const session = await createSessionToken(result.user, crm.exp);
    const response = NextResponse.json({ success: true, ...result.user });
    response.cookies.set(SESSION_COOKIE, session, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: COOKIE_PATH,
      ...(crm.exp ? { expires: new Date(crm.exp * 1000) } : { maxAge: 60 * 60 * 24 * 30 }),
    });
    return response;
  } catch (error) {
    console.error('SSO ERROR:', error);
    return NextResponse.json({ success: false, message: 'Error: ' + (error.message || error) }, { status: 500 });
  }
}
