import { SignJWT, jwtVerify } from 'jose';

const secret = new TextEncoder().encode(process.env.SESSION_SECRET);
const SESSION_DAYS = 30;
export const SESSION_COOKIE = 'crr_session';
export const COOKIE_PATH = '/crr';

// ---------- single login with SALES_CRM ----------
// SALES_CRM's backend signs its login token (localStorage "authToken") with JWT_SECRET (HS256).
// CRR accepts that token instead of having its own password login. CRM_JWT_SECRET must equal it.
const crmSecret = () => new TextEncoder().encode(process.env.CRM_JWT_SECRET || '');

// Returns { email, exp } from a valid SALES_CRM token, or null.
export async function verifyCrmToken(token) {
  if (!token || !process.env.CRM_JWT_SECRET) return null;
  try {
    const { payload } = await jwtVerify(token, crmSecret(), { algorithms: ['HS256'] });
    if (!payload.email) return null;
    return { email: String(payload.email), exp: payload.exp };
  } catch {
    return null;
  }
}

// session payload: { name, email, role }  — role is 'Admin' or 'Doer'
// expiresAt (unix seconds, optional): end the CRR session when the SALES_CRM token ends.
export async function createSessionToken(userData, expiresAt) {
  return await new SignJWT({
    name: userData.name,
    email: userData.email,
    role: userData.role,
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(expiresAt || `${SESSION_DAYS}d`)
    .sign(secret);
}

export async function verifySessionToken(token) {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret);
    return payload;
  } catch {
    return null;
  }
}

export async function requireAuth(request) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const session = await verifySessionToken(token);
  if (!session) {
    const err = new Error('Unauthorized: Please login again');
    err.status = 401;
    throw err;
  }
  return session;
}

export async function requireAdmin(request) {
  const session = await requireAuth(request);
  if (session.role !== 'Admin') {
    const err = new Error('Unauthorized: Admin access required');
    err.status = 403;
    throw err;
  }
  return session;
}
