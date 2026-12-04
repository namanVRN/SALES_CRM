// Picks the Project Expert for a site visit — STRICT ROUND-ROBIN PER PROJECT.
//
// - Only active Experts whose "Projects" (USERS sheet) include the lead's project.
// - Turn order = the order those Experts appear in the USERS sheet.
// - The "RoundRobin" tab remembers, per project, which Expert got the last visit.
//   The next visit for that project goes to the NEXT Expert in the list (wrapping around).
// - On reschedule, the current Expert is skipped, so the visit goes to the next one after him.
//   (If he is the only Expert for that project, it stays with him.)
// - A new Expert simply joins the rotation at his position in the USERS sheet — no catch-up.
//
// RoundRobin tab (created automatically):  Project | Last Expert Email | Last Expert Name | Updated At

import { getExpertList } from './users';
import { formatNowSheet } from './leads';

const RR_TAB = 'RoundRobin';
const RR_HEADERS = ['Project', 'Last Expert Email', 'Last Expert Name', 'Updated At'];
const norm = (s) => (s || '').toString().trim().toLowerCase();

async function readPointers(sheets, spreadsheetId) {
  try {
    const res = await sheets.spreadsheets.values.get({ spreadsheetId, range: `'${RR_TAB}'!A2:D` });
    return res.data.values || [];
  } catch (e) {
    // tab missing -> create it with headers
    if (!/Unable to parse range|not found/i.test(e.message || '')) throw e;
    await sheets.spreadsheets.batchUpdate({
      spreadsheetId,
      requestBody: { requests: [{ addSheet: { properties: { title: RR_TAB, gridProperties: { frozenRowCount: 1 } } } }] },
    });
    await sheets.spreadsheets.values.update({
      spreadsheetId,
      range: `'${RR_TAB}'!A1:D1`,
      valueInputOption: 'RAW',
      requestBody: { values: [RR_HEADERS] },
    });
    return [];
  }
}

async function savePointer(sheets, spreadsheetId, rows, project, expert) {
  const values = [[project, expert.email, expert.name, formatNowSheet()]];
  const idx = rows.findIndex((r) => norm(r[0]) === norm(project));
  if (idx >= 0) {
    await sheets.spreadsheets.values.update({
      spreadsheetId,
      range: `'${RR_TAB}'!A${idx + 2}:D${idx + 2}`,
      valueInputOption: 'RAW',
      requestBody: { values },
    });
  } else {
    await sheets.spreadsheets.values.append({
      spreadsheetId,
      range: `'${RR_TAB}'!A:D`,
      valueInputOption: 'RAW',
      insertDataOption: 'INSERT_ROWS',
      requestBody: { values },
    });
  }
}

export async function pickExpert(sheets, spreadsheetId, project, excludeEmail = '') {
  if (!project) return { error: 'Select the Project first — the site visit goes to that project\'s Project Expert.' };

  // Turn order = USERS sheet order
  const experts = (await getExpertList(sheets)).filter((e) => e.projects.some((p) => norm(p) === norm(project)));
  if (!experts.length) {
    return { error: `No active Project Expert has "${project}" in Projects (USERS sheet). Add the project to an Expert first.` };
  }

  const rows = await readPointers(sheets, spreadsheetId);
  const lastEmail = (rows.find((r) => norm(r[0]) === norm(project)) || [])[1] || '';
  const lastIdx = experts.findIndex((e) => norm(e.email) === norm(lastEmail)); // -1 if none yet / left the list

  // Walk forward from the last one; skip the current Expert on reschedule
  let chosen = null;
  for (let step = 1; step <= experts.length; step++) {
    const e = experts[(lastIdx + step) % experts.length];
    if (experts.length > 1 && norm(e.email) === norm(excludeEmail)) continue;
    chosen = e;
    break;
  }
  if (!chosen) chosen = experts[0];

  await savePointer(sheets, spreadsheetId, rows, project, chosen);
  return { expert: chosen, sameAsBefore: !!excludeEmail && norm(chosen.email) === norm(excludeEmail) };
}