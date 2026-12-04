import { NextResponse } from 'next/server';
import { getSheetsClient } from '@/lib/google';
import { requireAdmin } from '@/lib/auth';
import { getDoerList } from '@/lib/users';
import { emailMatches } from '@/lib/utils';
import { getUnassignedLeadDbRows, markLeadDbAssigned, suggestedStageFor } from '@/lib/leadDatabase';
import {
  FMS_TAB, OPEN_STAGES, generateUniqueId, logActivity, formatDateOnly, formatNowSheet,
  defaultFollowUpTomorrow9am, sanitizeString,
} from '@/lib/leads';

export async function GET(request) {
  try {
    await requireAdmin(request);
    const rows = await getUnassignedLeadDbRows(getSheetsClient(), process.env.SPREADSHEET_ID);
    const leads = rows.map((r) => ({ ...r, suggestedStage: suggestedStageFor(r.from) }));
    return NextResponse.json({ success: true, leads });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message || String(error) }, { status: error.status || 500 });
  }
}

export async function POST(request) {
  try {
    const session = await requireAdmin(request);
    const body = await request.json();

    const uniqueIds = Array.isArray(body.uniqueIds) ? body.uniqueIds.map(String) : [];
    const stage = OPEN_STAGES.includes(body.stage) ? body.stage : null;
    const remark = sanitizeString(body.remark, 1000);

    if (!uniqueIds.length) return NextResponse.json({ success: false, message: 'Select at least one lead!' }, { status: 400 });
    if (!body.doerEmail) return NextResponse.json({ success: false, message: 'Select a doer to assign to!' }, { status: 400 });
    if (!stage) return NextResponse.json({ success: false, message: 'Select a valid stage!' }, { status: 400 });

    const sheets = getSheetsClient();
    const ssid = process.env.SPREADSHEET_ID;

    const doer = (await getDoerList(sheets)).find((d) => emailMatches(d.email, body.doerEmail));
    if (!doer) return NextResponse.json({ success: false, message: 'Selected doer not found or inactive!' }, { status: 400 });

    // Re-read fresh so we never double-assign a row someone else just claimed.
    const dbRows = await getUnassignedLeadDbRows(sheets, ssid);
    const wanted = dbRows.filter((r) => uniqueIds.includes(r.uniqueId));
    if (!wanted.length) {
      return NextResponse.json({ success: false, message: 'None of the selected leads are available (already assigned?).' }, { status: 400 });
    }

    const dateStr = formatDateOnly();
    const nowStr = formatNowSheet();
    const followDT = defaultFollowUpTomorrow9am();
    const assigned = [];

    for (const row of wanted) {
      const newId = await generateUniqueId(sheets, ssid);
      const combinedRemark = [row.remarks, remark].filter(Boolean).join(' | ');

      await sheets.spreadsheets.values.append({
        spreadsheetId: ssid,
        range: `${FMS_TAB}!A:O`,
        valueInputOption: 'RAW',
        insertDataOption: 'INSERT_ROWS',
        requestBody: {
          values: [[
            dateStr, newId, row.name, row.contactNumber, row.interestedIn,
            '', doer.name, doer.email, row.leadSource, stage,
            followDT, 0, combinedRemark, '', nowStr,
          ]],
        },
      });

      await markLeadDbAssigned(sheets, ssid, row.rowNum, row.from, `Assigned to ${doer.name} as ${newId}`);

      await logActivity(sheets, ssid, {
        leadId: newId, action: 'Lead Assigned', doerName: session.name, doerRole: session.role,
        newStage: stage, newFollowUp: followDT,
        customerInfo: `${row.name} (${row.contactNumber})`,
        remark: [`Doer: ${doer.name}`, remark].filter(Boolean).join(' | '),
      });

      assigned.push({ dbUniqueId: row.uniqueId, newLeadId: newId });
    }

    return NextResponse.json({ success: true, message: `${assigned.length} lead(s) assigned to ${doer.name}!`, assigned });
  } catch (error) {
    console.error('ASSIGN LEADS ERROR:', error);
    return NextResponse.json({ success: false, message: error.message || String(error) }, { status: error.status || 500 });
  }
}