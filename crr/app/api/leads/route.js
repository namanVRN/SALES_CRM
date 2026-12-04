import { NextResponse } from 'next/server';
import { getSheetsClient } from '@/lib/google';
import { requireAuth } from '@/lib/auth';
import { getDoerList } from '@/lib/users';
import {
  FMS_TAB, FIRST_STAGE, getAllLeadsRaw, generateUniqueId, logActivity, validateDateTime, isOverdue, isDueToday,
  formatDateOnly, formatNowSheet, sanitizeString, sanitizePhone, sanitizeEmail,
} from '@/lib/leads';
import { emailMatches } from '@/lib/utils';

export async function GET(request) {
  try {
    const session = await requireAuth(request);
    const sheets = getSheetsClient();
    let leads = await getAllLeadsRaw(sheets, process.env.SPREADSHEET_ID, session);

    const { searchParams } = new URL(request.url);
    const stage = searchParams.get('stage');
    const scope = searchParams.get('scope');
    const doer = searchParams.get('doer');
    const q = (searchParams.get('q') || '').trim().toLowerCase();

    if (stage) leads = leads.filter((l) => l.currentStage === stage);
    if (doer) leads = leads.filter((l) => emailMatches(l.doerEmail, doer));
    if (scope === 'today') leads = leads.filter(isDueToday);
    else if (scope === 'overdue') leads = leads.filter(isOverdue);

    if (q) {
      leads = leads.filter((l) =>
        [l.customerName, l.customerNumber, l.uniqueId, l.project, l.doerName]
          .some((v) => (v || '').toString().toLowerCase().includes(q))
      );
    }

    return NextResponse.json({ success: true, leads });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message || String(error) }, { status: error.status || 500 });
  }
}

export async function POST(request) {
  try {
    const session = await requireAuth(request);
    const body = await request.json();
    const sheets = getSheetsClient();
    const ssid = process.env.SPREADSHEET_ID;

    const clean = {
      customerName: sanitizeString(body.customerName, 100),
      customerNumber: sanitizePhone(body.customerNumber),
      interestedIn: sanitizeString(body.interestedIn, 50),
      project: sanitizeString(body.project, 100),
      leadSource: sanitizeString(body.leadSource, 100),
      nextFollowDateTime: validateDateTime(body.nextFollowDateTime),
      remark: sanitizeString(body.remark, 1000),
    };

    if (!clean.customerName) return NextResponse.json({ success: false, message: 'Customer name required!' }, { status: 400 });
    if (!clean.customerNumber) return NextResponse.json({ success: false, message: 'Customer number required!' }, { status: 400 });
    if (!clean.nextFollowDateTime) return NextResponse.json({ success: false, message: 'Valid follow-up date & time required!' }, { status: 400 });

    // Doer: a doer always adds leads for themselves; admin picks a doer from the USERS list.
    let doerName = session.name;
    let doerEmail = session.email;
    if (session.role === 'Admin' && body.doerEmail) {
      const doers = await getDoerList(sheets);
      const d = doers.find((x) => emailMatches(x.email, body.doerEmail));
      if (!d) return NextResponse.json({ success: false, message: 'Selected doer not found or inactive!' }, { status: 400 });
      doerName = d.name;
      doerEmail = sanitizeEmail(d.email);
    }

    const uniqueId = await generateUniqueId(sheets, ssid);
    await sheets.spreadsheets.values.append({
      spreadsheetId: ssid,
      range: `${FMS_TAB}!A:O`,
      valueInputOption: 'RAW',
      insertDataOption: 'INSERT_ROWS',
      requestBody: {
        values: [[
          formatDateOnly(), uniqueId, clean.customerName, clean.customerNumber, clean.interestedIn,
          clean.project, doerName, doerEmail, clean.leadSource, FIRST_STAGE,
          clean.nextFollowDateTime, 0, clean.remark, '', formatNowSheet(),
        ]],
      },
    });

    await logActivity(sheets, ssid, {
      leadId: uniqueId, action: 'Lead Created', doerName: session.name, doerRole: session.role,
      newStage: FIRST_STAGE, newFollowUp: clean.nextFollowDateTime,
      customerInfo: `${clean.customerName} (${clean.customerNumber}) - ${clean.project || 'No Project'}`,
      remark: clean.remark ? `${clean.remark} | Doer: ${doerName}` : `Doer: ${doerName}`,
    });

    return NextResponse.json({ success: true, message: `Lead added! ID: ${uniqueId} → ${doerName}`, uniqueId });
  } catch (error) {
    console.error('ADD LEAD ERROR:', error);
    return NextResponse.json({ success: false, message: error.message || String(error) }, { status: error.status || 500 });
  }
}