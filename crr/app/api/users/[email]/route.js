import { NextResponse } from 'next/server';
import { getSheetsClient } from '@/lib/google';
import { requireAdmin } from '@/lib/auth';
import { getDoerList, getExpertList, getModuleUsers, addUser } from '@/lib/users';
import { sanitizeEmail } from '@/lib/utils';

// GET /api/users          -> { doers, experts }  (active Project Advisors / Project Experts)
// GET /api/users?all=true -> { users }           (everyone, for Manage Users)
export async function GET(request) {
  try {
    await requireAdmin(request);
    const sheets = getSheetsClient();
    const { searchParams } = new URL(request.url);
    if (searchParams.get('all') === 'true') {
      return NextResponse.json({ success: true, users: await getModuleUsers(sheets) });
    }
    const [doers, experts] = await Promise.all([getDoerList(sheets), getExpertList(sheets)]);
    return NextResponse.json({ success: true, doers, experts });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message || String(error) }, { status: error.status || 500 });
  }
}

export async function POST(request) {
  try {
    await requireAdmin(request);
    const body = await request.json();
    const name = (body.name || '').toString().trim().substring(0, 100);
    const email = sanitizeEmail(body.email);
    const role = ['Admin', 'Advisor', 'Expert'].includes(body.role) ? body.role : 'Advisor';
    const password = (body.password || '').toString();
    const projects = Array.isArray(body.projects) ? body.projects.map((p) => String(p).trim()).filter(Boolean) : [];

    if (!name || !email || !password) {
      return NextResponse.json({ success: false, message: 'Name, email and password are required!' }, { status: 400 });
    }
    if (!/^[^\s@]+@[^\s@]+$/.test(email)) {
      return NextResponse.json({ success: false, message: 'Invalid email / login ID!' }, { status: 400 });
    }
    if (password.length < 4) {
      return NextResponse.json({ success: false, message: 'Password must be at least 4 characters!' }, { status: 400 });
    }
    if (role === 'Expert' && !projects.length) {
      return NextResponse.json({ success: false, message: 'Select at least one project for a Project Expert!' }, { status: 400 });
    }

    await addUser(getSheetsClient(), { name, email, role, password, projects });
    return NextResponse.json({ success: true, message: 'User added to USERS sheet!' });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message || String(error) }, { status: error.status || 500 });
  }
}