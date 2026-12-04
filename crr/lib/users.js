// USERS tab — columns are found by their HEADER NAME (row 1), so you can add / move / remove
// columns in the sheet without breaking the app. Headers used:
//   Email | Password | Role | Name | Status | Created At | Projects   (AssignedModule is optional)
//
// Role (column text)                       -> app role
//   admin                                  -> Admin    (sees everything)
//   Project Advisor (office)               -> Advisor  (owns leads, qualifies them, marks visit Done)
//   Project Expert / "Project Expercet"    -> Expert   (gets site visits for his Projects, can only reschedule)
//   bdm (old)                              -> Advisor
//
// Projects (Experts): comma separated, e.g. "SIGNATURE HERITAGE,Shivayera Golden"
// AssignedModule is NOT checked: every active user of the shared USERS sheet can use CRR
// (cp / fsr / nbd / all). Role decides what they see. New users added from CRR get "nbd".

import { emailMatches, normalizeEmail } from './utils';

const MODULE = (process.env.NBD_MODULE || 'nbd').toLowerCase();
const TAB = process.env.USERS_TAB || 'USERS';
const usersSheetId = () => process.env.USERS_SPREADSHEET_ID || process.env.SPREADSHEET_ID;

export const ROLE_LABEL = { Admin: 'Admin', Advisor: 'Project Advisor', Expert: 'Project Expert' };

export function mapRole(raw) {
  const r = (raw || '').toString().trim().toLowerCase();
  if (r === 'admin') return 'Admin';
  if (r.includes('expert') || r.includes('expercet') || r.includes('expet')) return 'Expert';
  if (r.includes('advisor') || r.includes('adviser') || r === 'bdm') return 'Advisor';
  return '';
}

// The shared CRM USERS sheet has no "Project Expert" role: everyone is admin or bdm.
// There, a bdm with projects in the "Projects" column (the fsr site-visit people) is the
// Project Expert for those projects. Admin stays Admin.
function roleFor(rawRole, projects) {
  const role = mapRole(rawRole);
  if (role === 'Advisor' && (projects || '').toString().trim()) return 'Expert';
  return role;
}

const colLetter = (i) => String.fromCharCode(65 + i);

async function readSheet(sheets) {
  const res = await sheets.spreadsheets.values.get({ spreadsheetId: usersSheetId(), range: `'${TAB}'!A1:Z` });
  const values = res.data.values || [];
  const headers = (values[0] || []).map((h) => (h || '').toString().trim().toLowerCase());
  const find = (...names) => headers.findIndex((h) => names.some((n) => h === n || h.replace(/\s+/g, '') === n));
  const col = {
    email: find('email', 'mail', 'email / login id'),
    password: find('password'),
    role: find('role'),
    name: find('name'),
    status: find('status'),
    createdAt: find('created at', 'createdat'),
    projects: find('projects', 'project'),
    module: find('assignedmodule', 'assigned module', 'module'),
  };
  if (col.email < 0 || col.password < 0) {
    const err = new Error(`USERS tab must have "Email" and "Password" headers in row 1`);
    err.status = 500;
    throw err;
  }
  const users = values.slice(1).map((row, i) => {
    const get = (c) => (c >= 0 ? (row[c] ?? '').toString().trim() : '');
    return {
      rowNum: i + 2,
      email: get(col.email),
      password: col.password >= 0 ? (row[col.password] ?? '').toString() : '',
      rawRole: get(col.role),
      role: roleFor(get(col.role), get(col.projects)),
      name: get(col.name),
      status: (get(col.status) || 'active').toLowerCase(),
      createdAt: get(col.createdAt),
      projects: get(col.projects).split(',').map((p) => p.trim()).filter(Boolean),
    };
  }).filter((u) => u.email);
  return { users, col, width: headers.length };
}

const publicUser = (u) => ({
  email: u.email, name: u.name || u.email, role: u.role, roleLabel: ROLE_LABEL[u.role] || u.rawRole || '',
  status: u.status, createdAt: u.createdAt, projects: u.projects,
});

// ---------- login ----------
// Checks that decide who may use CRR and what they see (same for every way of logging in).
function loginResult(u) {
  if (u.status !== 'active') return { error: 'Your account is inactive. Contact admin.' };
  if (!u.role) return { error: 'Your Role is empty in the USERS sheet. Contact admin.' };
  return { user: { name: u.name || u.email, email: normalizeEmail(u.email), role: u.role } };
}

// Single login: the user is already signed in to SALES_CRM, so only the email is looked up.
export async function loginByEmail(sheets, email) {
  const { users } = await readSheet(sheets);
  const u = users.find((x) => emailMatches(x.email, email));
  if (!u) return { error: 'Your email is not in the USERS sheet. Contact admin.' };
  return loginResult(u);
}

// ---------- lists ----------
const usable = (u) => u.status === 'active';

// Project Advisors = lead owners (doers)
export async function getDoerList(sheets) {
  const { users } = await readSheet(sheets);
  return users.filter((u) => usable(u) && u.role === 'Advisor').map((u) => ({ name: u.name || u.email, email: normalizeEmail(u.email) }));
}

// Project Experts with their projects
export async function getExpertList(sheets) {
  const { users } = await readSheet(sheets);
  return users
    .filter((u) => usable(u) && u.role === 'Expert')
    .map((u) => ({ name: u.name || u.email, email: normalizeEmail(u.email), projects: u.projects }));
}

export async function getModuleUsers(sheets) {
  const { users } = await readSheet(sheets);
  return users.map(publicUser);
}

export async function getUserByEmail(sheets, email) {
  const { users } = await readSheet(sheets);
  const u = users.find((x) => emailMatches(x.email, email));
  return u ? publicUser(u) : null;
}

// ---------- changes ----------
function todayDDMMYYYY() {
  const d = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
  const p = (n) => String(n).padStart(2, '0');
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()}`;
}

export async function addUser(sheets, { email, password, role, name, projects = [] }) {
  const { users, col, width } = await readSheet(sheets);
  if (users.some((u) => emailMatches(u.email, email))) {
    const err = new Error('A user with this email already exists!');
    err.status = 400;
    throw err;
  }
  const row = Array(Math.max(width, 1)).fill('');
  const put = (c, v) => c >= 0 && (row[c] = v);
  put(col.email, email);
  put(col.password, password);
  // Same Role words as the CRM uses (admin / bdm). An Expert is a bdm with Projects (see roleFor).
  put(col.role, role === 'Admin' ? 'admin' : 'bdm');
  put(col.name, name);
  put(col.status, 'active');
  put(col.createdAt, todayDDMMYYYY());
  put(col.projects, role === 'Expert' ? projects.join(',') : '');
  put(col.module, MODULE);
  await sheets.spreadsheets.values.append({
    spreadsheetId: usersSheetId(),
    range: `'${TAB}'!A:${colLetter(row.length - 1)}`,
    valueInputOption: 'RAW',
    insertDataOption: 'INSERT_ROWS',
    requestBody: { values: [row] },
  });
}

async function updateCell(sheets, email, key, value) {
  const { users, col } = await readSheet(sheets);
  const u = users.find((x) => emailMatches(x.email, email));
  if (!u) {
    const err = new Error('User not found!');
    err.status = 404;
    throw err;
  }
  if (col[key] < 0) {
    const err = new Error(`USERS tab has no "${key}" column`);
    err.status = 400;
    throw err;
  }
  await sheets.spreadsheets.values.update({
    spreadsheetId: usersSheetId(),
    range: `'${TAB}'!${colLetter(col[key])}${u.rowNum}`,
    valueInputOption: 'RAW',
    requestBody: { values: [[value]] },
  });
}

export const resetUserPassword = (sheets, email, pw) => updateCell(sheets, email, 'password', pw);
// The USERS tab is shared with other modules, so we deactivate instead of deleting rows.
export const setUserStatus = (sheets, email, status) => updateCell(sheets, email, 'status', status === 'active' ? 'active' : 'inactive');
export const setUserProjects = (sheets, email, projects) => updateCell(sheets, email, 'projects', projects.join(','));