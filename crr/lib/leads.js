import { sanitizeString, sanitizePhone, sanitizeEmail, emailMatches } from './utils';

// The single lead sheet. "CurrentStage" (column J) decides which step the lead is at.
import { STAGES, OPEN_STAGES, FINAL_STAGES, FIRST_STAGE, BOOKED, DROPPED, normalizeStage, nextStage, prevStage } from './stages';
export { STAGES, OPEN_STAGES, FINAL_STAGES, FIRST_STAGE, BOOKED, DROPPED, normalizeStage, nextStage, prevStage };
// Status options per step: see lib/statusRules.js

export const FMS_TAB = 'FMS';
// A Date | B UniqueId | C CustomerName | D CustomerNumber | E InterestedIn | F Project | G DoerName | H DoerEmail
// I Lead Source | J CurrentStage | K NextFollowDate | L FollowCount | M Remark | N SubStatus | O LastUpdated
// P ExpertName | Q ExpertEmail   (Project Expert who handles the site visit)
// DoerName / DoerEmail = the Project Advisor who owns the lead.
export const FMS_HEADERS = [
  'Date', 'UniqueId', 'CustomerName', 'CustomerNumber', 'InterestedIn', 'Project', 'DoerName', 'DoerEmail',
  'Lead Source', 'CurrentStage', 'NextFollowDate', 'FollowCount', 'Remark', 'SubStatus', 'LastUpdated',
  'ExpertName', 'ExpertEmail',
];
const FMS_RANGE = `${FMS_TAB}!A2:Q`;
const DOER_EMAIL_COL = 7; // H
const EXPERT_EMAIL_COL = 16; // Q

// ---------- Time helpers (always India time, even when the server runs in UTC) ----------
const pad = (n) => String(n).padStart(2, '0');

// A Date whose local fields equal the current wall-clock time in IST.
export function nowIST() {
  return new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
}
export function formatNowSheet() {
  const d = nowIST();
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
export function formatNowWithSeconds() {
  const d = nowIST();
  return `${formatNowSheet()}:${pad(d.getSeconds())}`;
}
export function formatDateOnly() {
  const d = nowIST();
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
}
export function defaultFollowUpTomorrow9am() {
  const d = nowIST();
  d.setDate(d.getDate() + 1);
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} 09:00`;
}
// "dd/mm/yyyy hh:mm" -> Date in the same IST wall-clock space as nowIST()
export function parseFollow(str) {
  const m = String(str || '').match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?: (\d{1,2}):(\d{2}))?/);
  if (!m) return null;
  return new Date(+m[3], +m[2] - 1, +m[1], +(m[4] || 0), +(m[5] || 0));
}
export function isOverdue(lead) {
  if (FINAL_STAGES.includes(lead.currentStage)) return false;
  const d = parseFollow(lead.nextFollowDate);
  return Boolean(d && d < nowIST());
}
export function isDueToday(lead) {
  if (FINAL_STAGES.includes(lead.currentStage)) return false;
  return (lead.nextFollowDate || '').substring(0, 10) === formatDateOnly();
}

// "yyyy-mm-ddThh:mm" (from <input type=datetime-local>) -> "dd/mm/yyyy hh:mm"
export function validateDateTime(dateTimeStr) {
  const m = String(dateTimeStr || '').match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
  if (!m) return null;
  const [, y, mo, d, h, mi] = m.map(Number);
  if (d < 1 || d > 31 || mo < 1 || mo > 12 || y < 2020 || y > 2100 || h > 23 || mi > 59) return null;
  return `${pad(d)}/${pad(mo)}/${y} ${pad(h)}:${pad(mi)}`;
}

// ---------- Rows ----------
function rowToLead(row, idx) {
  return {
    rowIndex: idx + 2,
    date: row[0] || '',
    uniqueId: row[1] || '',
    customerName: row[2] || '',
    customerNumber: row[3] || '',
    interestedIn: row[4] || '',
    project: row[5] || '',
    doerName: row[6] || '',
    doerEmail: row[7] || '',
    leadSource: row[8] || '',
    currentStage: normalizeStage(row[9]),
    nextFollowDate: row[10] || '',
    followCount: row[11] || 0,
    remark: row[12] || '',
    subStatus: row[13] || '',
    lastUpdated: row[14] || '',
    expertName: row[15] || '',
    expertEmail: row[16] || '',
  };
}

// Admin: every lead. Advisor: leads he owns (DoerEmail). Expert: leads where he is the ExpertEmail.
// (An Advisor who is also set as Expert on a lead sees it either way.)
export function canTouchLead(session, row) {
  return (
    session.role === 'Admin' ||
    emailMatches(row[DOER_EMAIL_COL], session.email) ||
    emailMatches(row[EXPERT_EMAIL_COL], session.email)
  );
}

// Is this user the lead's Project Advisor but NOT its Project Expert (and not Admin)?
export function isAdvisorOnly(session, row) {
  return session.role !== 'Admin' && emailMatches(row[DOER_EMAIL_COL], session.email) && !emailMatches(row[EXPERT_EMAIL_COL], session.email);
}

// Makes sure FMS row 1 has every header (adds ExpertName / ExpertEmail to an older sheet).
// Runs once per server start.
let fmsHeadersChecked = false;
export async function ensureFmsHeaders(sheets, spreadsheetId) {
  if (fmsHeadersChecked) return;
  const res = await sheets.spreadsheets.values.get({ spreadsheetId, range: `${FMS_TAB}!A1:Q1` });
  const current = (res.data.values?.[0] || []).map((h) => (h || '').toString().trim());
  const missing = FMS_HEADERS.map((h, i) => (current[i] ? null : [i, h])).filter(Boolean);
  for (const [i, h] of missing) {
    const col = String.fromCharCode(65 + i);
    await sheets.spreadsheets.values.update({
      spreadsheetId,
      range: `${FMS_TAB}!${col}1`,
      valueInputOption: 'RAW',
      requestBody: { values: [[h]] },
    });
  }
  fmsHeadersChecked = true;
}

export async function readAllRows(sheets, spreadsheetId) {
  const res = await sheets.spreadsheets.values.get({ spreadsheetId, range: FMS_RANGE });
  return res.data.values || [];
}

// Visible leads for this user
export async function getAllLeadsRaw(sheets, spreadsheetId, session) {
  const res = await sheets.spreadsheets.values.get({ spreadsheetId, range: FMS_RANGE });
  const rows = res.data.values || [];
  const leads = [];
  rows.forEach((row, idx) => {
    if (!row[1] && !row[2]) return;
    if (!canTouchLead(session, row)) return;
    leads.push(rowToLead(row, idx));
  });
  return leads;
}

export async function generateUniqueId(sheets, spreadsheetId) {
  const res = await sheets.spreadsheets.values.get({ spreadsheetId, range: `${FMS_TAB}!B2:B` });
  const rows = res.data.values || [];
  let maxId = 0;
  rows.forEach((row) => {
    const num = parseInt((row[0] || '').toString().replace('LEAD-', ''), 10);
    if (!isNaN(num) && num > maxId) maxId = num;
  });
  return 'LEAD-' + String(maxId + 1).padStart(4, '0');
}

export async function logActivity(sheets, spreadsheetId, logData) {
  try {
    await sheets.spreadsheets.values.append({
      spreadsheetId,
      range: 'Logger!A:L',
      valueInputOption: 'RAW',
      requestBody: {
        values: [[
          formatNowWithSeconds(), logData.leadId || '', logData.action || '', logData.doerName || '', logData.doerRole || '',
          logData.oldStage || '', logData.newStage || '', logData.subStatus || '', logData.oldFollowUp || '',
          logData.newFollowUp || '', logData.customerInfo || '', logData.remark || '',
        ]],
      },
    });
  } catch (e) {
    console.error('Logger Error:', e);
  }
}

export async function findLeadRow(sheets, spreadsheetId, uniqueId) {
  const res = await sheets.spreadsheets.values.get({ spreadsheetId, range: FMS_RANGE });
  const rows = res.data.values || [];
  const idx = rows.findIndex((row) => (row[1] || '').toString() === uniqueId.toString());
  if (idx === -1) return null;
  return { rowNum: idx + 2, row: rows[idx] };
}

// colStart is 1-based (1 = A)
export async function updateLeadRow(sheets, spreadsheetId, rowNum, colStart, values) {
  const startCol = String.fromCharCode(64 + colStart);
  const endCol = String.fromCharCode(64 + colStart + values.length - 1);
  await sheets.spreadsheets.values.update({
    spreadsheetId,
    range: `${FMS_TAB}!${startCol}${rowNum}:${endCol}${rowNum}`,
    valueInputOption: 'RAW',
    requestBody: { values: [values] },
  });
}

export { sanitizeString, sanitizePhone, sanitizeEmail };