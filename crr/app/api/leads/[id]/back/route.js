import { NextResponse } from 'next/server';
import { getSheetsClient } from '@/lib/google';
import { requireAuth } from '@/lib/auth';
import { findLeadRow, updateLeadRow, logActivity, canTouchLead, formatNowSheet, sanitizeString, normalizeStage, prevStage } from '@/lib/leads';

export async function POST(request, { params }) {
  try {
    const session = await requireAuth(request);
    const { id } = await params;
    const { remark } = await request.json();
    const cleanRemark = sanitizeString(remark, 1000);

    const sheets = getSheetsClient();
    const ssid = process.env.SPREADSHEET_ID;
    const found = await findLeadRow(sheets, ssid, id);
    if (!found) return NextResponse.json({ success: false, message: 'Lead not found!' }, { status: 404 });
    const { rowNum, row } = found;
    if (!canTouchLead(session, row)) return NextResponse.json({ success: false, message: 'Unauthorized: Not your lead!' }, { status: 403 });
    const isExpertHere = session.role !== 'Admin' && (row[16] || '').toLowerCase() === (session.email || '').toLowerCase() && (row[7] || '').toLowerCase() !== (session.email || '').toLowerCase();
    if (isExpertHere) return NextResponse.json({ success: false, message: 'Only the Project Advisor or Admin can move a lead back.' }, { status: 403 });

    const currentStage = normalizeStage(row[9]);
    const newStage = prevStage(currentStage);
    if (!newStage) {
      return NextResponse.json({ success: false, message: 'Cannot move back from Lead Qualification, Booked or Dropped!' }, { status: 400 });
    }

    const timestamp = formatNowSheet();
    const currentCount = parseInt(row[11] || 0, 10);
    const existingRemark = row[12] || '';
    const followDate = row[10] || '';
    const newRemarkText = `[${timestamp} - Moved Back to ${newStage} by ${session.name}] ${cleanRemark}${existingRemark ? '\n' + existingRemark : ''}`;

    await updateLeadRow(sheets, ssid, rowNum, 10, [newStage, followDate, currentCount + 1, newRemarkText, 'Under Follow-up', timestamp]);

    await logActivity(sheets, ssid, {
      leadId: id, action: 'Moved Back', doerName: session.name, doerRole: session.role,
      oldStage: currentStage, newStage, oldFollowUp: followDate, newFollowUp: followDate,
      customerInfo: `${row[2] || ''} (${row[3] || ''})`, remark: cleanRemark,
    });

    return NextResponse.json({ success: true, message: 'Lead moved back to ' + newStage });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message || String(error) }, { status: error.status || 500 });
  }
}