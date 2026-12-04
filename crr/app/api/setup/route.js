import { NextResponse } from 'next/server';
import { getSheetsClient } from '@/lib/google';
import { requireAdmin } from '@/lib/auth';
import { FMS_TAB, FMS_HEADERS } from '@/lib/leads';

// One-time setup for the blank "Unit Sale NBD Out" sheet.
// Creates any missing tabs and writes their header rows. Safe to run again: it never touches data rows.
// Open /api/setup in the browser while logged in as an admin.
const TABS = {
  [FMS_TAB]: FMS_HEADERS,
  Logger: ['Timestamp', 'Lead ID', 'Action', 'Doer Name', 'Doer Role', 'Old Stage', 'New Stage', 'SubStatus', 'Old Follow-up', 'New Follow-up', 'Customer Info', 'Remark'],
  'Lead Database': ['Timestamp', 'Unique Id', 'Name', 'Contact Number', 'Intrested IN', 'Lead Source', 'Status', 'From', 'Remarks'],
  Projects: ['Projects'],
  RoundRobin: ['Project', 'Last Expert Email', 'Last Expert Name', 'Updated At'],
};

export async function GET(request) {
  try {
    await requireAdmin(request);
    const sheets = getSheetsClient();
    const spreadsheetId = process.env.SPREADSHEET_ID;

    const meta = await sheets.spreadsheets.get({ spreadsheetId, fields: 'sheets.properties' });
    const existing = meta.data.sheets.map((s) => s.properties.title);
    const missing = Object.keys(TABS).filter((t) => !existing.includes(t));

    if (missing.length) {
      await sheets.spreadsheets.batchUpdate({
        spreadsheetId,
        requestBody: {
          requests: missing.map((title) => ({
            addSheet: { properties: { title, gridProperties: { frozenRowCount: 1 } } },
          })),
        },
      });
    }

    const headersWritten = [];
    for (const [tab, headers] of Object.entries(TABS)) {
      const res = await sheets.spreadsheets.values.get({ spreadsheetId, range: `'${tab}'!A1:Z1` });
      const current = res.data.values?.[0] || [];
      const filled = current.filter(Boolean).length;
      if (filled >= headers.length) continue; // header complete
      // empty -> write all headers; shorter (e.g. old FMS without ExpertName/ExpertEmail) -> add the missing ones at the end
      const start = filled ? current.length : 0;
      const missing = headers.slice(start);
      if (!missing.length) continue;
      const from = String.fromCharCode(65 + start);
      const to = String.fromCharCode(64 + headers.length);
      await sheets.spreadsheets.values.update({
        spreadsheetId,
        range: `'${tab}'!${from}1:${to}1`,
        valueInputOption: 'RAW',
        requestBody: { values: [missing] },
      });
      headersWritten.push(`${tab} (${missing.join(', ')})`);
    }

    return NextResponse.json({
      success: true,
      tabsCreated: missing,
      headersWritten,
      note: 'Projects tab: put an IMPORTRANGE in A1 (or type project names from A2 down).',
    });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message || String(error) }, { status: error.status || 500 });
  }
}