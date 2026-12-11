// ============================================================
// Lead Qualified Form (React page /nbd-in/lead-qualification)
//
// Reads/writes the Lead Qualification spreadsheet DIRECTLY with the
// Google Sheets API (same service account as the other NBD routes).
// No Apps Script call. The logic below is a 1:1 port of the Apps Script
// Code.gs functions the old dashboard used, so the sheets end up exactly
// the same (FMS, FollowUp Data, Assignment Log, Lead Highlights, ...).
// The Apps Script swap cron / lead capture form keep working on the same sheets.
//
// Mounted in index.js:  app.use("/api/lead-qualification", attachGoogleClients, protect, router)
// Every request: POST /api/lead-qualification/:action   body { args: [...] }
// Response:      { success: true, result }  |  { success: false, message }
//
// env (optional): LEAD_QUAL_SPREADSHEET_ID  (falls back to CP_LEAD_FORM_SPREADSHEET_ID)
//                 GEMINI_API_KEY / GROQ_API_KEY / OPENROUTER_API_KEY  (AI assistant only)
// ============================================================

const express = require("express");
const router = express.Router();

const SPREADSHEET_ID =
  process.env.LEAD_QUAL_SPREADSHEET_ID ||
  process.env.CP_LEAD_FORM_SPREADSHEET_ID ||
  "17NsMDuq_woISO9CJTBh2e5BaZaKcSXkBEoEF6CNlDd0";

const SH = {
  FMS: "FMS",
  LEADS: "Leads",
  USERS: "Users",
  FOLLOWUP: "FollowUp Data",
  HIGHLIGHTS: "Lead Highlights",
  REMINDERS: "Reminders",
  ASSIGN_LOG: "Assignment Log",
  SWAP: "Swap Notifications",
  EDIT_LOG: "Edit History Log",
  DUP_LOG: "Duplicate Action Log",
  HOLIDAYS: "Holidays",
  WHATSAPP: "WhatsApp Data",
};
const FMS_FIRST_ROW = 8; // rows 1–7 are headers
const DEFAULT_TZ = "Asia/Kolkata";

// ════════════════════════════════════════════════════════════════
//  SHEETS HELPERS
// ════════════════════════════════════════════════════════════════

const q = (name) => `'${String(name).replace(/'/g, "''")}'`;

function colLetter(n) {
  let s = "";
  while (n > 0) {
    const m = (n - 1) % 26;
    s = String.fromCharCode(65 + m) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

let metaCache = null; // { at, timeZone, sheets: { title: sheetId } }

async function getMeta(sheets, force = false) {
  if (!force && metaCache && Date.now() - metaCache.at < 5 * 60 * 1000) return metaCache;
  const res = await sheets.spreadsheets.get({
    spreadsheetId: SPREADSHEET_ID,
    fields: "properties.timeZone,sheets.properties(sheetId,title)",
  });
  const map = {};
  (res.data.sheets || []).forEach((s) => { map[s.properties.title] = s.properties.sheetId; });
  metaCache = { at: Date.now(), timeZone: res.data.properties?.timeZone || DEFAULT_TZ, sheets: map };
  return metaCache;
}

// Raw values: numbers stay numbers, dates come back as serial numbers.
async function getValues(sheets, range) {
  try {
    const res = await sheets.spreadsheets.values.get({
      spreadsheetId: SPREADSHEET_ID,
      range,
      valueRenderOption: "UNFORMATTED_VALUE",
      dateTimeRenderOption: "SERIAL_NUMBER",
    });
    return res.data.values || [];
  } catch (e) {
    if (/Unable to parse range/i.test(e.message || "")) return []; // sheet does not exist
    throw e;
  }
}

async function batchGet(sheets, ranges) {
  const res = await sheets.spreadsheets.values.batchGet({
    spreadsheetId: SPREADSHEET_ID,
    ranges,
    valueRenderOption: "UNFORMATTED_VALUE",
    dateTimeRenderOption: "SERIAL_NUMBER",
  });
  return (res.data.valueRanges || []).map((r) => r.values || []);
}

// USER_ENTERED = same as Apps Script setValue/setValues with strings
// ("dd/MM/yyyy HH:mm" strings become real dates in the sheet).
async function setRanges(sheets, data) {
  if (!data.length) return;
  await sheets.spreadsheets.values.batchUpdate({
    spreadsheetId: SPREADSHEET_ID,
    requestBody: { valueInputOption: "USER_ENTERED", data },
  });
}

// Same as Apps Script sheet.appendRow(). Returns the 1-based row number written.
async function appendRow(sheets, sheetName, row) {
  const res = await sheets.spreadsheets.values.append({
    spreadsheetId: SPREADSHEET_ID,
    range: `${q(sheetName)}!A1`,
    valueInputOption: "USER_ENTERED",
    insertDataOption: "OVERWRITE",
    requestBody: { values: [row] },
  });
  const m = String(res.data.updates?.updatedRange || "").match(/![A-Z]+(\d+)/);
  return m ? parseInt(m[1], 10) : null;
}

// Creates the sheet with a header row if it does not exist yet (like the Apps Script setup* functions).
async function ensureSheet(sheets, name, headers) {
  const meta = await getMeta(sheets);
  if (meta.sheets[name] !== undefined) return;
  const res = await sheets.spreadsheets.batchUpdate({
    spreadsheetId: SPREADSHEET_ID,
    requestBody: { requests: [{ addSheet: { properties: { title: name, gridProperties: { frozenRowCount: 1 } } } }] },
  });
  const sheetId = res.data.replies?.[0]?.addSheet?.properties?.sheetId;
  await setRanges(sheets, [{ range: `${q(name)}!A1`, values: [headers] }]);
  if (sheetId !== undefined) {
    await sheets.spreadsheets.batchUpdate({
      spreadsheetId: SPREADSHEET_ID,
      requestBody: {
        requests: [{
          repeatCell: {
            range: { sheetId, startRowIndex: 0, endRowIndex: 1, startColumnIndex: 0, endColumnIndex: headers.length },
            cell: { userEnteredFormat: { textFormat: { bold: true } } },
            fields: "userEnteredFormat.textFormat.bold",
          },
        }],
      },
    });
  }
  await getMeta(sheets, true);
}

async function deleteRows(sheets, sheetName, rowNumbers) {
  if (!rowNumbers.length) return;
  const meta = await getMeta(sheets);
  const sheetId = meta.sheets[sheetName];
  if (sheetId === undefined) throw new Error(`"${sheetName}" sheet not found`);
  const sorted = [...rowNumbers].sort((a, b) => b - a); // bottom-up so row numbers stay valid
  await sheets.spreadsheets.batchUpdate({
    spreadsheetId: SPREADSHEET_ID,
    requestBody: {
      requests: sorted.map((r) => ({
        deleteDimension: { range: { sheetId, dimension: "ROWS", startIndex: r - 1, endIndex: r } },
      })),
    },
  });
}

// ════════════════════════════════════════════════════════════════
//  TIME HELPERS
//  "wall" = a Date whose UTC fields hold the spreadsheet's local clock
//  (Asia/Kolkata). Server runs in UTC on Vercel, so all business-hour /
//  Sunday / holiday maths is done on wall time, exactly like Apps Script
//  does in the script time zone.
// ════════════════════════════════════════════════════════════════

function tzOffsetMs(tz, date = new Date()) {
  const dtf = new Intl.DateTimeFormat("en-US", {
    timeZone: tz, hourCycle: "h23",
    year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit",
  });
  const p = Object.fromEntries(dtf.formatToParts(date).map((x) => [x.type, x.value]));
  const asUTC = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
  return asUTC - Math.floor(date.getTime() / 1000) * 1000;
}

const nowWall = (tz) => new Date(Date.now() + tzOffsetMs(tz));
const wallToISO = (w, tz) => new Date(w.getTime() - tzOffsetMs(tz, w)).toISOString();
const serialToWall = (n) => new Date(Math.round((n - 25569) * 86400000));
const pad = (n) => String(n).padStart(2, "0");

function fmt(w, pattern) {
  const d = pad(w.getUTCDate()), M = pad(w.getUTCMonth() + 1), y = w.getUTCFullYear();
  const H = pad(w.getUTCHours()), m = pad(w.getUTCMinutes()), s = pad(w.getUTCSeconds());
  switch (pattern) {
    case "dd/MM/yyyy HH:mm:ss": return `${d}/${M}/${y} ${H}:${m}:${s}`;
    case "dd/MM/yyyy HH:mm": return `${d}/${M}/${y} ${H}:${m}`;
    case "dd/MM": return `${d}/${M}`;
    case "yyyy-MM-dd": return `${y}-${M}-${d}`;
    default: return `${d}/${M}/${y}`;
  }
}

// Browser values: "2026-12-10T15:30" (datetime-local, means local clock) or an ISO with Z/offset.
function parseClientDate(str, tz) {
  if (!str) return null;
  const s = String(str).trim();
  if (/(Z|[+-]\d{2}:?\d{2})$/.test(s)) {
    const real = new Date(s);
    return isNaN(real) ? null : new Date(real.getTime() + tzOffsetMs(tz, real));
  }
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?$/);
  if (m) return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)));
  const d = new Date(s);
  return isNaN(d) ? null : new Date(d.getTime() + tzOffsetMs(tz, d));
}

// A sheet cell → wall Date (serial number, or "dd/MM/yyyy HH:mm[:ss]" text). null if not a date.
function cellToWall(v) {
  if (typeof v === "number" && isFinite(v)) return serialToWall(v);
  if (typeof v === "string") {
    const m = v.trim().match(/^(\d{2})\/(\d{2})\/(\d{4})(?:\s+(\d{2}):(\d{2})(?::(\d{2}))?)?/);
    if (m) return new Date(Date.UTC(+m[3], +m[2] - 1, +m[1], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)));
  }
  return null;
}

// Date cell → value for the browser (ISO like Apps Script's toISOString(); text stays text)
const dateOut = (v, tz) => (typeof v === "number" ? wallToISO(serialToWall(v), tz) : v || "");

const str = (v) => String(v === undefined || v === null || v === false ? "" : v === 0 ? "" : v);
const trim = (v) => str(v).trim();

// ─── Working days (Sunday + Holidays sheet off) ───
async function getHolidaySet(sheets) {
  const vals = await getValues(sheets, `${q(SH.HOLIDAYS)}!A:A`);
  const set = {};
  vals.forEach((r) => {
    const v = r[0];
    if (v === undefined || v === "") return;
    let w = null;
    if (typeof v === "number") w = serialToWall(v);
    else {
      const d = new Date(v); // same as Apps Script new Date(v)
      if (!isNaN(d)) w = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    }
    if (w) set[fmt(w, "yyyy-MM-dd")] = true;
  });
  return set;
}

const isNonWorkingDay = (w, holidaySet) => w.getUTCDay() === 0 || !!holidaySet[fmt(w, "yyyy-MM-dd")];

function getNextWorkingDate(w, daysToAdd, holidaySet) {
  const d = new Date(w.getTime());
  d.setUTCDate(d.getUTCDate() + (daysToAdd || 0));
  while (isNonWorkingDay(d, holidaySet)) d.setUTCDate(d.getUTCDate() + 1);
  return d;
}

// 10:00–12:55 or 14:00–17:55, 5-minute steps (same as Apps Script)
function assignRandomBusinessTime(w) {
  const isMorning = Math.random() < 0.5;
  const hour = isMorning ? 10 + Math.floor(Math.random() * 3) : 14 + Math.floor(Math.random() * 4);
  let minute = Math.round(Math.floor(Math.random() * 60) / 5) * 5;
  if (minute === 60) minute = 55;
  w.setUTCHours(hour, minute, 0, 0);
  return w;
}

// ════════════════════════════════════════════════════════════════
//  USERS / WHO IS CALLING
// ════════════════════════════════════════════════════════════════

// CRM login email → Users sheet username (= FMS Doer)
//   bdm1@company.com → "BDM1",  other emails → CRM Name (e.g. "Varun Sir")
function userCode(email, name) {
  const m = String(email || "").toLowerCase().match(/^bdm(\d+)@/);
  return m ? `BDM${m[1]}` : String(name || "").trim();
}

function hasNbdAccess(user) {
  const role = String(user?.role || "").toLowerCase();
  return role === "admin" || user?.assignedModule === "all" || user?.assignedModule === "nbd";
}

async function readUsers(sheets) {
  // A Username, B Password, C Role, D FilterBy, E Status, F %, G Name
  const rows = await getValues(sheets, `${q(SH.USERS)}!A2:G`);
  return rows.map((r) => ({
    username: trim(r[0]),
    role: trim(r[2]),
    filterBy: trim(r[3]),
    status: trim(r[4]).toLowerCase(),
    name: trim(r[6]),
  }));
}

async function resolveUser(sheets, user) {
  const email = String(user?.email || "");
  const role = String(user?.role || "").toLowerCase();
  const username = userCode(user?.email, user?.name);

  if (role === "admin" || user?.assignedModule === "all") {
    return { username: username || "admin", email, name: user?.name || "Admin", role: "admin", filterBy: "ALL", isAdmin: true };
  }
  if (!username) throw new Error("Your CRM account is not linked to a BDM username.");

  const users = await readUsers(sheets);
  const u = users.find((x) => x.username.toLowerCase() === username.toLowerCase());
  if (!u) throw new Error(`User "${username}" not found in the Users sheet.`);
  if (u.status === "inactive" || u.status === "disabled") throw new Error("Account disabled. Contact admin.");

  let filterBy = u.filterBy;
  if (u.role.toLowerCase() === "admin") filterBy = filterBy || "ALL";
  const isAdmin = u.role.toLowerCase() === "admin" || filterBy.toUpperCase() === "ALL" || u.username.toLowerCase() === "admin";
  return { username: u.username, email, name: u.name || u.username, role: u.role, filterBy, isAdmin };
}

// ════════════════════════════════════════════════════════════════
//  FMS HELPERS
// ════════════════════════════════════════════════════════════════

async function readFmsIds(sheets) {
  return getValues(sheets, `${q(SH.FMS)}!B${FMS_FIRST_ROW}:B`);
}

async function findFmsRow(sheets, uniqueId, { fromTop = false } = {}) {
  const target = trim(uniqueId);
  const ids = await readFmsIds(sheets);
  if (fromTop) {
    for (let i = 0; i < ids.length; i++) if (trim(ids[i]?.[0]) === target) return i + FMS_FIRST_ROW;
  } else {
    for (let i = ids.length - 1; i >= 0; i--) if (trim(ids[i]?.[0]) === target) return i + FMS_FIRST_ROW;
  }
  return null;
}

async function readFmsRow(sheets, rowNumber) {
  const vals = await getValues(sheets, `${q(SH.FMS)}!A${rowNumber}:V${rowNumber}`);
  return vals[0] || [];
}

// Only the lead's own BDM (or an unassigned lead, or an admin) can change it
async function assertCanAct(sheets, ctx, uniqueId) {
  if (ctx.isAdmin) return;
  const id = trim(uniqueId);
  if (!id) throw new Error("Unique ID required");
  const row = await findFmsRow(sheets, id);
  if (!row) throw new Error("Lead not found: " + id);
  const doer = trim((await readFmsRow(sheets, row))[21]);
  if (doer && doer.toLowerCase() !== ctx.username.toLowerCase()) {
    throw new Error(`This lead is assigned to ${doer}. Only ${doer} can update it.`);
  }
}

async function logAssignmentAction(sheets, tz, data) {
  const headers = ["Timestamp", "Unique ID", "Lead Source", "Previous Doer", "New Doer", "Action", "Assigned By", "Project", "Pool", "Note"];
  const meta = await getMeta(sheets);
  if (meta.sheets[SH.ASSIGN_LOG] === undefined) {
    await ensureSheet(sheets, SH.ASSIGN_LOG, headers);
  } else {
    const h = await getValues(sheets, `${q(SH.ASSIGN_LOG)}!I1`);
    if (trim(h[0]?.[0]) !== "Pool") {
      await setRanges(sheets, [{ range: `${q(SH.ASSIGN_LOG)}!H1:J1`, values: [["Project", "Pool", "Note"]] }]);
    }
  }
  await appendRow(sheets, SH.ASSIGN_LOG, [
    fmt(nowWall(tz), "dd/MM/yyyy HH:mm:ss"), data.uniqueId || "", data.leadSource || "", data.previousDoer || "",
    data.newDoer || "", data.action || "ASSIGNED", data.assignedBy || "", data.project || "", data.pool || "", data.note || "",
  ]);
}

async function logWhatsAppData(sheets, tz, ctx, data) {
  const headers = ["Sr No", "Timestamp", "Unique ID", "Customer Name", "WhatsApp Number", "Project Name", "Status", "Interested In", "Lead Generated By", "Added By"];
  await ensureSheet(sheets, SH.WHATSAPP, headers);
  const number = data.alternateWhatsApp && String(data.alternateWhatsApp).trim() ? String(data.alternateWhatsApp).trim() : data.originalContact || "";
  const row = await appendRow(sheets, SH.WHATSAPP, [
    "", fmt(nowWall(tz), "dd/MM/yyyy HH:mm:ss"), data.uniqueId || "", data.customerName || "", number,
    data.projectName || "", data.status || "", data.interestedIn || "", data.leadGeneratedBy || "", ctx.email || "Unknown",
  ]);
  if (row) await setRanges(sheets, [{ range: `${q(SH.WHATSAPP)}!A${row}`, values: [[row - 1]] }]);
}

// ════════════════════════════════════════════════════════════════
//  ACTIONS (same names / results as the Apps Script functions)
// ════════════════════════════════════════════════════════════════

// ─── getLeadDataWithDoer + getLeadDataForUser ───
async function getLeadDataWithDoer(sheets, tz) {
  const [data, hl] = await batchGet(sheets, [
    `${q(SH.FMS)}!A${FMS_FIRST_ROW}:V`,
    `${q(SH.HIGHLIGHTS)}!A2:B`,
  ]).catch(async () => [await getValues(sheets, `${q(SH.FMS)}!A${FMS_FIRST_ROW}:V`), []]);

  const highlightMap = {};
  (hl || []).forEach((r) => { const id = trim(r[0]); if (id) highlightMap[id] = trim(r[1]) || "NONE"; });

  const contactGroups = {};
  const all = [];
  data.forEach((row, index) => {
    const uniqueId = trim(row[1]);
    if (!uniqueId) return;
    const contact = trim(row[3]);
    const rowNumber = index + FMS_FIRST_ROW;
    if (contact) {
      if (!contactGroups[contact]) contactGroups[contact] = [];
      contactGroups[contact].push({
        rowNumber, uniqueId, customerName: str(row[2]), interestedIn: str(row[4]),
        leadGeneratedBy: str(row[5]), timestamp: row[0],
      });
    }
    all.push({ rowNumber, row, contact });
  });

  const followUpStatuses = ["", "next followup required", "no connection yet", "no meaningful conversation yet", "cold (next followup after 15 days)"];
  const leads = [];
  all.forEach(({ rowNumber, row, contact }) => {
    const uniqueId = trim(row[1]);
    if (followUpStatuses.indexOf(trim(row[12]).toLowerCase()) === -1) return;

    let followCount = parseInt(row[9], 10);
    if (isNaN(followCount)) followCount = 0;

    let isDuplicate = false;
    let originalLead = null;
    const group = contact && contactGroups[contact];
    if (group && group.length > 1 && group[0].rowNumber !== rowNumber) {
      isDuplicate = true;
      originalLead = {
        uniqueId: group[0].uniqueId, rowNumber: group[0].rowNumber, customerName: group[0].customerName,
        customerContact: contact, interestedIn: group[0].interestedIn, leadGeneratedBy: group[0].leadGeneratedBy,
        timestamp: dateOut(group[0].timestamp, tz),
      };
    }

    const sv = cellToWall(row[18]);
    leads.push({
      rowNumber, uniqueId,
      customerName: str(row[2]), customerContact: str(row[3]), interestedIn: str(row[4]),
      leadGeneratedBy: str(row[5]), leadGenNumber: str(row[6]), leadGenName: str(row[7]), leadRemark: str(row[8]),
      followCount,
      plannedDate: dateOut(row[10], tz), actualDate: dateOut(row[11], tz),
      status: str(row[12]), projectSelection: str(row[13]), importantNote: str(row[14]), purpose: str(row[15]),
      nextFollowDate: dateOut(row[16], tz), sendWhatsAppDetails: str(row[17]),
      siteVisitDate: typeof row[18] === "number" && sv ? fmt(sv, "dd/MM/yyyy HH:mm") : str(row[18]),
      remark: str(row[19]), notQualifiedReason: str(row[20]), doer: str(row[21]),
      highlight: highlightMap[uniqueId] || "NONE",
      isDuplicate, originalLead,
    });
  });
  return leads;
}

async function getLeadDataForUser(sheets, tz, ctx) {
  const allLeads = await getLeadDataWithDoer(sheets, tz);
  const filterUpper = String(ctx.filterBy || "").toUpperCase().trim();
  const user = String(ctx.username || "").trim().toLowerCase();
  if (filterUpper === "ALL" || filterUpper === "ADMIN") return allLeads;
  if (!user) return [];
  return allLeads.filter((l) => {
    const doer = trim(l.doer).toLowerCase();
    if (!doer) return true; // unassigned leads: visible to everyone (same as Apps Script)
    return doer === user;
  });
}

async function searchLeadByContact(sheets, tz, ctx, phoneArg) {
  const phone = String(phoneArg || "").replace(/\D/g, "");
  if (phone.length < 6) return { success: false, message: "Too short", leads: [] };
  const all = await getLeadDataWithDoer(sheets, tz);
  const reqUser = String(ctx.username || "").trim().toLowerCase();
  const leads = all
    .filter((l) => {
      const c = String(l.customerContact || "").replace(/\D/g, "");
      return c.indexOf(phone) !== -1 || phone.indexOf(c) !== -1;
    })
    .map((l) => {
      const doer = trim(l.doer).toLowerCase();
      return { ...l, isOwnLead: !doer || doer === reqUser };
    });
  return { success: true, leads };
}

async function getProjects(sheets) {
  const meta = await getMeta(sheets);
  const title = Object.keys(meta.sheets).find((t) => ["projects", "project"].includes(t.toLowerCase()));
  if (!title) return [];
  const data = await getValues(sheets, `${q(title)}!A:A`);
  if (!data.length) return [];
  const first = trim(data[0]?.[0]).toLowerCase();
  const start = ["project", "project name", "projects", "name"].includes(first) ? 1 : 0;
  const out = [];
  for (let i = start; i < data.length; i++) {
    const v = trim(data[i]?.[0]);
    if (v) out.push(v);
  }
  return out;
}

async function getUserNameMap(sheets) {
  const users = await readUsers(sheets);
  const map = {};
  users.forEach((u) => { if (u.username && u.name) map[u.username.toLowerCase()] = u.name; });
  return map;
}

async function getActiveBDMList(sheets) {
  const users = await readUsers(sheets);
  return users
    .filter((u) => u.username && u.status === "active" && u.role.toLowerCase() !== "admin")
    .map((u) => u.username)
    .sort();
}

// ─── Site visit slot: 30 min gap per project ───
async function checkSiteVisitSlot(sheets, tz, projectName, dateTimeStr, currentUniqueId) {
  if (!projectName || !dateTimeStr) return { available: true };
  const requested = parseClientDate(dateTimeStr, tz);
  if (!requested) return { available: true };
  const data = await getValues(sheets, `${q(SH.FMS)}!A${FMS_FIRST_ROW}:S`);
  const conflicts = [];
  data.forEach((row) => {
    const id = trim(row[1]);
    if (currentUniqueId && id === currentUniqueId) return;
    const status = trim(row[12]).toLowerCase(); // M Status
    if (status !== "qualified" && status !== "not qualified but interested in site visit") return;
    if (trim(row[13]).toLowerCase() !== String(projectName).trim().toLowerCase()) return; // N Project
    const existing = cellToWall(row[18]); // S Site Visit Date
    if (!existing) return;
    if (Math.abs(requested.getTime() - existing.getTime()) < 30 * 60 * 1000) {
      conflicts.push({ uniqueId: id, customerName: trim(row[2]), scheduledTime: fmt(existing, "dd/MM/yyyy HH:mm"), project: str(row[13]) });
    }
  });
  return conflicts.length ? { available: false, message: "Time slot conflict", conflicts } : { available: true };
}

// ─── updateLeadAction ───
const recentUpdates = new Map(); // uniqueId → time, stops a double click saving twice (3 s)

function leadFromRow(row) {
  const fc = row[9];
  return {
    uniqueId: str(row[1]), customerName: str(row[2]), customerContact: str(row[3]), interestedIn: str(row[4]),
    leadGeneratedBy: str(row[5]), leadGenNumber: str(row[6]), leadGenName: str(row[7]),
    followCount: fc === "" || fc === undefined || fc === null ? 0 : parseInt(fc, 10) || 0,
    plannedDate: row[10], status: str(row[12]), doer: str(row[21]),
  };
}

function formatDateForLog(v) {
  if (v === undefined || v === null || v === "") return "";
  if (typeof v === "string") return v;
  if (typeof v === "number") return fmt(serialToWall(v), "dd/MM/yyyy HH:mm:ss");
  return String(v);
}

async function getNoConnectionStreak(sheets, uniqueId) {
  const [ids, statuses] = await batchGet(sheets, [`${q(SH.FOLLOWUP)}!C2:C`, `${q(SH.FOLLOWUP)}!N2:N`]);
  let streak = 0;
  for (let i = ids.length - 1; i >= 0; i--) {
    if (trim(ids[i]?.[0]) !== uniqueId) continue;
    if (trim(statuses[i]?.[0]).toLowerCase() === "no connection yet") streak++;
    else break;
  }
  return streak;
}

async function updateLeadAction(sheets, tz, ctx, a) {
  if (!a) throw new Error("No data");
  const key = trim(a.uniqueId);
  const last = recentUpdates.get(key);
  if (last && Date.now() - last < 3000) return { success: true, message: "Duplicate prevented", wasDuplicate: true };
  recentUpdates.set(key, Date.now());
  if (recentUpdates.size > 500) for (const [k, t] of recentUpdates) if (Date.now() - t > 60000) recentUpdates.delete(k);

  let rowNumber = parseInt(a.rowNumber, 10);
  if (!rowNumber || rowNumber < FMS_FIRST_ROW) throw new Error("Invalid row number: " + a.rowNumber);

  let lead = leadFromRow(await readFmsRow(sheets, rowNumber));
  // Rows may have shifted (Sync FMS / delete) → find the lead again by Unique ID
  if (key && trim(lead.uniqueId) !== key) {
    const found = await findFmsRow(sheets, key);
    if (!found) throw new Error("Lead not found in FMS: " + key);
    rowNumber = found;
    lead = leadFromRow(await readFmsRow(sheets, rowNumber));
  }

  const writes = {}; // column number → value
  const setCell = (col, v) => { writes[col] = v; };

  const previous = { followCount: lead.followCount, plannedDate: formatDateForLog(lead.plannedDate) };
  const status = a.status;
  const now = nowWall(tz);

  const log = {
    status, remark: a.remark || "", newFollowCount: previous.followCount, newPlannedDate: previous.plannedDate,
    projectSelection: "", leadType: "", nextFollowDate: "", sendWhatsAppDetails: "", isSiteVisitDone: "",
  };

  setCell(12, fmt(now, "dd/MM/yyyy HH:mm:ss")); // L Actual
  setCell(13, status);                           // M Status
  setCell(20, a.remark || "");                   // T Remark

  let holidaySet = null;
  const holidays = async () => (holidaySet = holidaySet || (await getHolidaySet(sheets)));
  const waLog = (projectName) => ({
    uniqueId: lead.uniqueId, customerName: lead.customerName, originalContact: lead.customerContact,
    alternateWhatsApp: a.alternateWhatsApp || "", projectName, status,
    interestedIn: lead.interestedIn, leadGeneratedBy: lead.leadGeneratedBy,
  });
  let whatsAppToLog = null;

  if (status === "Qualified" || status === "Not Qualified but Interested in Site Visit") {
    setCell(14, a.projectSelection || ""); log.projectSelection = a.projectSelection || "";
    setCell(15, a.importantNote || "");
    setCell(16, a.purpose || ""); log.leadType = a.purpose || "";
    setCell(17, "");
    const wa = a.sendWhatsAppDetails || "No";
    setCell(18, wa); log.sendWhatsAppDetails = wa;

    let sv = "";
    const svDate = parseClientDate(a.siteVisitDate, tz);
    if (svDate) sv = fmt(svDate, "dd/MM/yyyy HH:mm");
    setCell(19, sv); log.isSiteVisitDone = sv;

    if (a.whatsappProject) { setCell(14, a.whatsappProject); log.projectSelection = a.whatsappProject; }

    let qnf = parseClientDate(a.qualifiedNextFollowupDate, tz);
    if (!qnf) qnf = new Date(now.getTime() + 48 * 3600 * 1000);
    setCell(23, fmt(qnf, "dd/MM/yyyy HH:mm")); // W Qualified Next Followup

    if (wa === "Yes") whatsAppToLog = waLog(a.whatsappProject || a.projectSelection || "");
  } else if (status === "Next Followup Required") {
    const nfc = (parseInt(a.currentFollowCount, 10) || 0) + 1;
    setCell(10, nfc); log.newFollowCount = nfc;

    let next = parseClientDate(a.nextFollowDate, tz);
    if (next) {
      if (next.getUTCHours() === 0 && next.getUTCMinutes() === 0) next = assignRandomBusinessTime(next);
      const hs = await holidays();
      while (isNonWorkingDay(next, hs)) next.setUTCDate(next.getUTCDate() + 1);
    } else {
      next = assignRandomBusinessTime(getNextWorkingDate(now, 1, await holidays()));
    }
    const f = fmt(next, "dd/MM/yyyy HH:mm");
    setCell(17, f); log.nextFollowDate = f;
    setCell(11, f); log.newPlannedDate = f;
    setCell(14, ""); setCell(15, ""); setCell(16, "");
    const wa = a.sendWhatsAppDetails || "No";
    setCell(18, wa); log.sendWhatsAppDetails = wa;
    if (wa === "Yes" && a.whatsappProject) { setCell(14, a.whatsappProject); log.projectSelection = a.whatsappProject; }
    setCell(19, "");
    if (wa === "Yes") whatsAppToLog = waLog(a.whatsappProject || "");
  } else if (status === "No Connection Yet") {
    const nfc = (parseInt(a.currentFollowCount, 10) || 0) + 1;
    setCell(10, nfc); log.newFollowCount  = nfc;

    // 1st NCY in a row = +48 h, 2nd = +96 h, 3rd = +144 h ...
    const streak = await getNoConnectionStreak(sheets, lead.uniqueId);
    let next = new Date(now.getTime() + (streak + 1) * 48 * 3600 * 1000);
    const hs = await holidays();
    while (isNonWorkingDay(next, hs)) next.setUTCDate(next.getUTCDate() + 1);
    const h = next.getUTCHours();
    if (h < 9 || h >= 18) next = assignRandomBusinessTime(next);

    const f = fmt(next, "dd/MM/yyyy HH:mm");
    setCell(17, f); log.nextFollowDate = f;
    setCell(11, f); log.newPlannedDate = f;
    setCell(15, ""); setCell(16, ""); setCell(19, "");
    const wa = a.sendWhatsAppDetails || "No";
    setCell(18, wa); log.sendWhatsAppDetails = wa;
    if (wa === "Yes" && a.whatsappProject) { setCell(14, a.whatsappProject); log.projectSelection = a.whatsappProject; }
    else setCell(14, "");
    if (wa === "Yes") whatsAppToLog = waLog(a.whatsappProject || "");
  } else if (status === "Cold (Next FollowUp After 15 Days)") {
    const nfc = (parseInt(a.currentFollowCount, 10) || 0) + 1;
    setCell(10, nfc); log.newFollowCount = nfc;
    const cold = assignRandomBusinessTime(getNextWorkingDate(now, 15, await holidays()));
    const f = fmt(cold, "dd/MM/yyyy HH:mm");
    setCell(11, f); log.newPlannedDate = f;
    setCell(17, f); log.nextFollowDate = f;
    setCell(14, ""); setCell(15, ""); setCell(16, ""); setCell(19, "");
    const wa = a.sendWhatsAppDetails || "No";
    setCell(18, wa); log.sendWhatsAppDetails = wa;
    if (wa === "Yes" && a.whatsappProject) { setCell(14, a.whatsappProject); log.projectSelection = a.whatsappProject; }
    if (wa === "Yes") whatsAppToLog = waLog(a.whatsappProject || "");
  } else if (status === "Not Qualified" || status === "Not Interested") {
    [14, 15, 16, 17, 18, 19].forEach((c) => setCell(c, ""));
    setCell(21, a.notQualifiedReason || "");
  } else if (status === "Low Budget" || status === "Ready To Possession") {
    setCell(15, ""); setCell(16, ""); setCell(17, ""); setCell(19, "");
    const wa = a.sendWhatsAppDetails || "No";
    setCell(18, wa); log.sendWhatsAppDetails = wa;
    if (wa === "Yes" && a.whatsappProject) { setCell(14, a.whatsappProject); log.projectSelection = a.whatsappProject; }
    else setCell(14, "");
    if (wa === "Yes") whatsAppToLog = waLog(a.whatsappProject || "");
  } else {
    throw new Error("Unknown status: " + status);
  }

  // Write only the changed FMS cells, grouped into contiguous blocks
  const cols = Object.keys(writes).map(Number).sort((x, y) => x - y);
  const data = [];
  for (let i = 0; i < cols.length; ) {
    const start = cols[i];
    const block = [writes[start]];
    while (i + 1 < cols.length && cols[i + 1] === cols[i] + 1) { i++; block.push(writes[cols[i]]); }
    const end = start + block.length - 1;
    data.push({ range: `${q(SH.FMS)}!${colLetter(start)}${rowNumber}:${colLetter(end)}${rowNumber}`, values: [block] });
    i++;
  }
  await setRanges(sheets, data);

  // FollowUp Data log (21 columns, same as appendFollowUpLog_)
  const actionBy = trim(lead.doer) || ctx.email || "Unknown";
  const fuRow = await appendRow(sheets, SH.FOLLOWUP, [
    "", fmt(nowWall(tz), "dd/MM/yyyy HH:mm:ss"),
    lead.uniqueId, lead.customerName, lead.customerContact, lead.interestedIn, lead.leadGeneratedBy,
    lead.leadGenNumber, lead.leadGenName,
    previous.followCount || 0, log.newFollowCount || previous.followCount || 0,
    previous.plannedDate || "", log.newPlannedDate || "",
    log.status || "", log.projectSelection || "", log.isSiteVisitDone || "", log.leadType || "",
    log.nextFollowDate || "", log.sendWhatsAppDetails || "", log.remark || "", actionBy,
  ]);
  if (fuRow) await setRanges(sheets, [{ range: `${q(SH.FOLLOWUP)}!A${fuRow}`, values: [[fuRow - 1]] }]); // Sr No

  if (whatsAppToLog) await logWhatsAppData(sheets, tz, ctx, whatsAppToLog);

  return { success: true, message: "Lead updated successfully", swapInfo: null };
}

// ─── Edit name / contact (FMS + Leads) ───
async function editLeadInfo(sheets, tz, ctx, d) {
  const uniqueId = trim(d?.uniqueId);
  const fmsRowNumber = parseInt(d?.rowNumber, 10);
  const newName = trim(d?.newName);
  const newContact = trim(d?.newContact);
  if (!uniqueId || !fmsRowNumber) return { success: false, message: "Invalid data provided" };
  if (!newName) return { success: false, message: "Customer name cannot be empty" };
  if (!newContact) return { success: false, message: "Contact number cannot be empty" };
  if (newContact.replace(/\D/g, "").length < 10) return { success: false, message: "Contact number must have at least 10 digits" };

  const writes = [];
  let updatedInFMS = false;
  let updatedInLeads = false;

  if (fmsRowNumber >= FMS_FIRST_ROW) {
    let row = null;
    const check = await getValues(sheets, `${q(SH.FMS)}!B${fmsRowNumber}`);
    if (trim(check[0]?.[0]) === uniqueId) row = fmsRowNumber;
    else row = await findFmsRow(sheets, uniqueId, { fromTop: true });
    if (row) { writes.push({ range: `${q(SH.FMS)}!C${row}:D${row}`, values: [[newName, newContact]] }); updatedInFMS = true; }
  }

  const leadsIds = await getValues(sheets, `${q(SH.LEADS)}!B2:B`);
  for (let i = 0; i < leadsIds.length; i++) {
    if (trim(leadsIds[i]?.[0]) === uniqueId) {
      writes.push({ range: `${q(SH.LEADS)}!C${i + 2}:D${i + 2}`, values: [[newName, newContact]] });
      updatedInLeads = true;
      break;
    }
  }
  await setRanges(sheets, writes);

  await ensureSheet(sheets, SH.EDIT_LOG, ["Timestamp", "Unique ID", "Old Name", "New Name", "Old Contact", "New Contact", "Edited By"]);
  await appendRow(sheets, SH.EDIT_LOG, [fmt(nowWall(tz), "dd/MM/yyyy HH:mm:ss"), uniqueId, d.oldName || "", newName, d.oldContact || "", newContact, ctx.email || "Unknown"]);

  if (!updatedInFMS && !updatedInLeads) return { success: false, message: "Lead not found in any sheet" };
  return { success: true, message: "Lead info updated successfully", updatedInFMS, updatedInLeads };
}

// ─── Duplicates ───
async function logDuplicateAction(sheets, tz, ctx, d, type, fromFMS, fromLeads) {
  await ensureSheet(sheets, SH.DUP_LOG, ["Timestamp", "Action Type", "Deleted Unique ID", "Customer Name", "Customer Contact", "Interested In", "Deleted From FMS", "Deleted From Leads", "Kept Unique ID", "Action By"]);
  await appendRow(sheets, SH.DUP_LOG, [
    fmt(nowWall(tz), "dd/MM/yyyy HH:mm:ss"),
    type === "DELETE_ORIGINAL" ? "Deleted Original (Kept New)" : "Deleted Duplicate (Kept Old)",
    d.uniqueId || "", d.customerName || "", d.customerContact || "", d.interestedIn || "",
    fromFMS ? "Yes" : "No", fromLeads ? "Yes" : "No", d.keptUniqueId || "", ctx.email || "Unknown",
  ]);
}

async function deleteLead(sheets, tz, ctx, d, type) {
  const uniqueId = trim(d?.uniqueId);
  if (!uniqueId) return { success: false, message: "Unique ID is required" };
  const fromTop = type === "DELETE_ORIGINAL";

  // FMS row
  let fmsRow = null;
  const fmsRowNumber = parseInt(d.fmsRowNumber, 10);
  if (!fromTop && fmsRowNumber >= FMS_FIRST_ROW) {
    const check = await getValues(sheets, `${q(SH.FMS)}!B${fmsRowNumber}`);
    if (trim(check[0]?.[0]) === uniqueId) fmsRow = fmsRowNumber;
  }
  if (!fmsRow) fmsRow = await findFmsRow(sheets, uniqueId, { fromTop });

  // Leads row
  let leadsRow = null;
  const leadsIds = await getValues(sheets, `${q(SH.LEADS)}!B2:B`);
  if (fromTop) {
    for (let i = 0; i < leadsIds.length; i++) if (trim(leadsIds[i]?.[0]) === uniqueId) { leadsRow = i + 2; break; }
  } else {
    for (let i = leadsIds.length - 1; i >= 0; i--) if (trim(leadsIds[i]?.[0]) === uniqueId) { leadsRow = i + 2; break; }
  }

  if (fmsRow) await deleteRows(sheets, SH.FMS, [fmsRow]);
  if (leadsRow) await deleteRows(sheets, SH.LEADS, [leadsRow]);
  await logDuplicateAction(sheets, tz, ctx, d, type, !!fmsRow, !!leadsRow);

  return {
    success: true,
    message: fromTop ? "Original lead removed" : "Duplicate lead removed",
    deletedFromFMS: !!fmsRow,
    deletedFromLeads: !!leadsRow,
  };
}

// ─── Highlight ───
async function setLeadHighlight(sheets, tz, ctx, d) {
  const uniqueId = trim(d?.uniqueId);
  let highlight = String(d?.highlight || "NONE").trim().toUpperCase();
  const note = trim(d?.note);
  if (!uniqueId) return { success: false, message: "Unique ID required" };
  if (!["NONE", "RED", "ORANGE", "YELLOW", "GREEN", "BLUE", "PURPLE"].includes(highlight)) highlight = "NONE";

  await ensureSheet(sheets, SH.HIGHLIGHTS, ["Unique ID", "Highlight", "Note", "Updated At", "Updated By"]);
  const ids = await getValues(sheets, `${q(SH.HIGHLIGHTS)}!A2:A`);
  const now = fmt(nowWall(tz), "dd/MM/yyyy HH:mm:ss");
  for (let i = 0; i < ids.length; i++) {
    if (trim(ids[i]?.[0]) === uniqueId) {
      const r = i + 2;
      await setRanges(sheets, [{ range: `${q(SH.HIGHLIGHTS)}!B${r}:E${r}`, values: [[highlight, note, now, ctx.email || "Unknown"]] }]);
      return { success: true, highlight };
    }
  }
  await appendRow(sheets, SH.HIGHLIGHTS, [uniqueId, highlight, note, now, ctx.email || "Unknown"]);
  return { success: true, highlight };
}

// ─── Reassign doer ───
async function reassignLeadDoer(sheets, tz, ctx, d) {
  const uniqueId = trim(d?.uniqueId);
  const newDoer = trim(d?.newDoer);
  const rowNumber = parseInt(d?.rowNumber, 10);
  if (!uniqueId) return { success: false, message: "Unique ID required" };
  if (!newDoer) return { success: false, message: "New Doer required" };

  const users = await readUsers(sheets);
  if (!users.some((u) => u.username === newDoer && u.status === "active")) {
    return { success: false, message: "Target user not active: " + newDoer };
  }

  let target = null;
  if (rowNumber >= FMS_FIRST_ROW) {
    const check = await getValues(sheets, `${q(SH.FMS)}!B${rowNumber}`);
    if (trim(check[0]?.[0]) === uniqueId) target = rowNumber;
  }
  if (!target) target = await findFmsRow(sheets, uniqueId);
  if (!target) return { success: false, message: "Lead not found: " + uniqueId };

  const row = await readFmsRow(sheets, target);
  const oldDoer = trim(row[21]);
  await setRanges(sheets, [{ range: `${q(SH.FMS)}!V${target}`, values: [[newDoer]] }]);
  try {
    await logAssignmentAction(sheets, tz, {
      uniqueId, leadSource: str(row[5]), previousDoer: oldDoer, newDoer, assignedBy: ctx.email || "Unknown", action: "FRONTEND_REASSIGN",
    });
  } catch (e) {
    console.error("Assignment log failed:", e.message);
  }
  return { success: true, uniqueId, oldDoer, newDoer, rowNumber: target };
}

// ─── Reminders ───
async function getActiveReminders(sheets, tz) {
  const data = await getValues(sheets, `${q(SH.REMINDERS)}!A2:I`);
  const out = [];
  data.forEach((row, i) => {
    if (trim(row[7]) !== "Active") return;
    const w = cellToWall(row[4]);
    out.push({
      reminderId: str(row[0]), uniqueId: str(row[1]), customerName: str(row[2]), customerContact: str(row[3]),
      reminderDateTime: w ? fmt(w, "dd/MM/yyyy HH:mm") : "",
      reminderDateTimeISO: w ? wallToISO(w, tz) : "",
      reminderNote: str(row[5]), setBy: str(row[6]), rowNumber: i + 2,
    });
  });
  return out;
}

async function dismissReminder(sheets, reminderId) {
  const ids = await getValues(sheets, `${q(SH.REMINDERS)}!A2:A`);
  for (let i = 0; i < ids.length; i++) {
    if (trim(ids[i]?.[0]) === reminderId) {
      await setRanges(sheets, [{ range: `${q(SH.REMINDERS)}!H${i + 2}`, values: [["Dismissed"]] }]);
      return { success: true };
    }
  }
  return { success: false, message: "Reminder not found" };
}

// ─── Swap notifications (written by the Apps Script swap cron) ───
async function getUnseenSwapNotifications(sheets) {
  const data = await getValues(sheets, `${q(SH.SWAP)}!A2:H`);
  const notifications = [];
  const rows = [];
  data.forEach((r, i) => {
    if (trim(r[7]).toLowerCase() === "yes") return;
    const w = cellToWall(r[1]);
    notifications.push({
      id: str(r[0]), timestamp: w ? fmt(w, "dd/MM/yyyy HH:mm") : str(r[1]),
      uniqueId: str(r[2]), customerName: str(r[3]), fromDoer: str(r[4]), toDoer: str(r[5]), message: str(r[6]),
    });
    rows.push(i + 2);
  });
  return { success: true, notifications, rows };
}

async function markSwapNotificationsSeen(sheets, rowIndices) {
  if (!Array.isArray(rowIndices) || !rowIndices.length) return { success: true };
  await setRanges(sheets, rowIndices.map((r) => ({ range: `${q(SH.SWAP)}!H${parseInt(r, 10)}`, values: [["Yes"]] })));
  return { success: true };
}

// ─── Sync FMS with Leads (delete FMS rows whose Unique ID is not in Leads) ───
async function findOrphans(sheets) {
  const [leadsData, fmsData] = await batchGet(sheets, [`${q(SH.LEADS)}!B2:B`, `${q(SH.FMS)}!B${FMS_FIRST_ROW}:C`]);
  const leadsIds = {};
  leadsData.forEach((r) => { const id = trim(r[0]); if (id) leadsIds[id] = true; });
  const orphans = [];
  let matched = 0;
  fmsData.forEach((r, j) => {
    const id = trim(r[0]);
    if (!id) return;
    if (!leadsIds[id]) orphans.push({ row: j + FMS_FIRST_ROW, uniqueId: id, customerName: trim(r[1]) });
    else matched++;
  });
  return { orphans, matched, leadsCount: Object.keys(leadsIds).length, leadsEmpty: leadsData.length === 0 };
}

async function previewFMSSync(sheets) {
  const r = await findOrphans(sheets);
  return { success: true, matched: r.matched, orphans: r.orphans, leadsCount: r.leadsCount };
}

async function syncFMSWithLeads(sheets) {
  const r = await findOrphans(sheets);
  if (r.leadsEmpty) return { success: true, message: "Leads sheet is empty", deleted: 0, deletedIds: [] };
  if (!r.orphans.length) return { success: true, message: "All synced, nothing to delete", deleted: 0, deletedIds: [] };
  await deleteRows(sheets, SH.FMS, r.orphans.map((o) => o.row));
  return {
    success: true, message: `Deleted ${r.orphans.length} orphan rows`,
    deleted: r.orphans.length, deletedIds: r.orphans.map((o) => o.uniqueId).reverse(),
  };
}

// ─── AI assistant (same providers / prompt as Apps Script) ───
async function postJson(url, body, headers = {}) {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body) });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* not JSON */ }
  return { code: res.status, json };
}

async function askLeadAI(ctx, d) {
  if (!d?.message) return { success: false, message: "No message provided" };
  const history = Array.isArray(d.history) ? d.history : [];
  const today = d.today || new Date().toDateString();
  const userInfo = `Logged-in user: ${ctx.username} | Role: ${ctx.role} | FilterBy: ${ctx.filterBy || "ALL"}`;
  const systemPrompt =
    "You are LeadFlow AI, an expert real estate lead management assistant.\n\n" +
    "TODAY: " + today + "\nCURRENT USER: " + userInfo + "\n\n" +
    "You have complete access to the live lead data below.\n\n" +
    "SYSTEM KNOWLEDGE:\n" +
    "- Statuses: Qualified, Next Followup Required, No Connection Yet, Cold (Next FollowUp After 15 Days), Not Qualified, Not Interested\n" +
    "- No Connection Yet: 1st time=+48h, 2nd consecutive=+96h, 3rd=+144h, etc. Streak resets if any other status appears.\n" +
    "- Cold leads: auto-scheduled 15 working days ahead\n" +
    "- Follow count increments on: Next Followup Required, No Connection Yet, Cold\n" +
    "- Doer = assigned BDM username. Unassigned = empty doer\n" +
    "- PlannedDate = next scheduled follow-up date\n" +
    '- Assignment: project-wise teams ("Campaign assignment" tab); round-robin inside each team, continues across days (no daily reset). Direct/Reference go to all BDMs.\n\n' +
    "LEAD DATA:\n" + (d.leadsContext || "") + "\n\n" +
    "GUIDELINES:\n- Be concise. Use bullet points for lists.\n- Always mention lead name and UniqueID when referencing a lead.\n" +
    "- Give specific actionable recommendations.\n- Never make up data not in the leads context.";

  const messages = [{ role: "system", content: systemPrompt }];
  history.forEach((h) => { if (h && h.role && h.content) messages.push({ role: h.role, content: h.content }); });
  messages.push({ role: "user", content: d.message });

  const { GEMINI_API_KEY, GROQ_API_KEY, OPENROUTER_API_KEY } = process.env;
  const diagnostics = [];

  if (GEMINI_API_KEY) {
    let text = systemPrompt + "\n\nCONVERSATION:\n";
    history.forEach((h) => { if (h && h.role && h.content) text += h.role.toUpperCase() + ": " + h.content + "\n"; });
    text += "USER: " + d.message + "\n";
    for (const model of ["gemini-2.5-flash", "gemini-flash-lite-latest", "gemini-flash-latest"]) {
      const r = await postJson(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${GEMINI_API_KEY}`,
        { contents: [{ parts: [{ text }] }], generationConfig: { temperature: 0.4, maxOutputTokens: 512 } });
      const reply = r.json?.candidates?.[0]?.content?.parts?.[0]?.text || "";
      if (r.code === 200 && reply.trim()) return { success: true, reply: reply.trim(), provider: "Gemini", modelUsed: model };
      diagnostics.push({ provider: "Gemini", model, code: r.code });
    }
  }
  if (GROQ_API_KEY) {
    for (const model of ["llama-3.1-8b-instant", "llama-3.3-70b-versatile"]) {
      const r = await postJson("https://api.groq.com/openai/v1/chat/completions",
        { model, messages, temperature: 0.4, max_tokens: 1024 }, { Authorization: "Bearer " + GROQ_API_KEY });
      const reply = r.json?.choices?.[0]?.message?.content || "";
      if (r.code === 200 && reply.trim()) return { success: true, reply: reply.trim(), provider: "Groq", modelUsed: model };
      diagnostics.push({ provider: "Groq", model, code: r.code });
    }
  }
  if (OPENROUTER_API_KEY) {
    for (const model of ["deepseek/deepseek-chat-v3-0324:free", "deepseek/deepseek-r1-0528:free", "openai/gpt-4o-mini", "meta-llama/llama-3.1-8b-instruct"]) {
      const r = await postJson("https://openrouter.ai/api/v1/chat/completions", { model, messages, max_tokens: 512 },
        { Authorization: "Bearer " + OPENROUTER_API_KEY, "HTTP-Referer": "https://script.google.com", "X-Title": "LeadFlow AI" });
      const reply = r.json?.choices?.[0]?.message?.content || "";
      if (r.code === 200 && reply.trim()) return { success: true, reply: reply.trim(), provider: "OpenRouter", modelUsed: model };
      diagnostics.push({ provider: "OpenRouter", model, code: r.code });
    }
  }
  if (!GEMINI_API_KEY && !GROQ_API_KEY && !OPENROUTER_API_KEY) {
    return { success: false, message: "AI keys not set on the server (GEMINI_API_KEY / GROQ_API_KEY / OPENROUTER_API_KEY)." };
  }
  return { success: false, message: "All providers failed.", diagnostics };
}

// ════════════════════════════════════════════════════════════════
//  ROUTE
// ════════════════════════════════════════════════════════════════

const ACTIONS = {
  me: async (s, tz, ctx) => ({ username: ctx.username, name: ctx.name, role: ctx.role, filterBy: ctx.filterBy, isAdmin: ctx.isAdmin }),

  // Read
  getLeadDataForUser: (s, tz, ctx) => getLeadDataForUser(s, tz, ctx),
  getProjects: (s) => getProjects(s),
  getUserNameMap: (s) => getUserNameMap(s),
  getActiveBDMList: (s) => getActiveBDMList(s),
  getActiveReminders: (s, tz) => getActiveReminders(s, tz),
  checkSiteVisitSlot: (s, tz, ctx, a) => checkSiteVisitSlot(s, tz, a[0], a[1], a[2]),
  searchLeadByContact: (s, tz, ctx, a) => searchLeadByContact(s, tz, ctx, a[0]),
  getUnseenSwapNotifications: (s) => getUnseenSwapNotifications(s),
  previewFMSSync: (s) => previewFMSSync(s),

  // Write — lead owner checked first
  updateLeadAction: async (s, tz, ctx, a) => { await assertCanAct(s, ctx, a[0]?.uniqueId); return updateLeadAction(s, tz, ctx, a[0]); },
  editLeadInfo: async (s, tz, ctx, a) => { await assertCanAct(s, ctx, a[0]?.uniqueId); return editLeadInfo(s, tz, ctx, a[0]); },
  setLeadHighlight: async (s, tz, ctx, a) => { await assertCanAct(s, ctx, a[0]?.uniqueId); return setLeadHighlight(s, tz, ctx, a[0]); },
  reassignLeadDoer: async (s, tz, ctx, a) => { await assertCanAct(s, ctx, a[0]?.uniqueId); return reassignLeadDoer(s, tz, ctx, a[0]); },
  deleteDuplicateLead: async (s, tz, ctx, a) => { await assertCanAct(s, ctx, a[0]?.uniqueId); return deleteLead(s, tz, ctx, a[0], "DELETE_DUPLICATE"); },
  deleteOriginalLead: async (s, tz, ctx, a) => { await assertCanAct(s, ctx, a[0]?.keptUniqueId); return deleteLead(s, tz, ctx, a[0], "DELETE_ORIGINAL"); },

  // Write — same as the old dashboard (no lead owner)
  dismissReminder: (s, tz, ctx, a) => dismissReminder(s, a[0]),
  markSwapNotificationsSeen: (s, tz, ctx, a) => markSwapNotificationsSeen(s, a[0]),
  syncFMSWithLeads: (s) => syncFMSWithLeads(s),

  askLeadAI: (s, tz, ctx, a) => askLeadAI(ctx, a[0]),
};

router.post("/:action", async (req, res) => {
  const { action } = req.params;
  if (!hasNbdAccess(req.user)) {
    return res.status(403).json({ success: false, message: "Access denied. NBD module only." });
  }
  const fn = ACTIONS[action];
  if (!fn) return res.status(400).json({ success: false, message: `Unknown action: ${action}` });

  const args = Array.isArray(req.body?.args) ? req.body.args : [];
  try {
    const sheets = req.sheets;
    const meta = await getMeta(sheets);
    const ctx = await resolveUser(sheets, req.user);
    const result = await fn(sheets, meta.timeZone || DEFAULT_TZ, ctx, args);
    return res.json({ success: true, result });
  } catch (err) {
    console.error(`❌ Lead Qualification [${action}]`, err.message);
    return res.status(400).json({ success: false, message: err.message || "Error" });
  }
});

module.exports = router;
// exported for tests
module.exports._internal = { parseClientDate, cellToWall, fmt, serialToWall, wallToISO, tzOffsetMs, getNextWorkingDate, assignRandomBusinessTime, userCode };