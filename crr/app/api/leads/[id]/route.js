import { NextResponse } from 'next/server';
import { getSheetsClient } from '@/lib/google';
import { requireAuth } from '@/lib/auth';
import { getDoerList } from '@/lib/users';
import { emailMatches } from '@/lib/utils';
import { findRule, advisorMay } from '@/lib/statusRules';
import { pickExpert } from '@/lib/experts';
import {
  getAllLeadsRaw, findLeadRow, updateLeadRow, logActivity, canTouchLead, isAdvisorOnly, ensureFmsHeaders,
  validateDateTime, formatNowSheet, nowIST, parseFollow, sanitizeString, normalizeStage, nextStage, BOOKED, DROPPED,
} from '@/lib/leads';

export async function GET(request, { params }) {
  try {
    const session = await requireAuth(request);
    const { id } = await params;
    const leads = await getAllLeadsRaw(getSheetsClient(), process.env.SPREADSHEET_ID, session);
    const lead = leads.find((l) => l.uniqueId === id);
    if (!lead) return NextResponse.json({ success: false, message: 'Lead not found or unauthorized!' }, { status: 404 });
    return NextResponse.json({ success: true, lead });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message || String(error) }, { status: error.status || 500 });
  }
}

// Status rules per step live in lib/statusRules.js (same statuses as SALES_CRM):
//   to "next"  -> next step (Meeting + Done -> Booked)
//   to "stay"  -> same step, new follow-up date
//   to "lost"  -> Dropped (reason required)
//   to a step  -> jump to that step (e.g. Next Field Visit Required -> Site Visit)
export async function PATCH(request, { params }) {
  try {
    const session = await requireAuth(request);
    const { id } = await params;
    const { subStatus, nextFollowDateTime, remark, reason, project, doerEmail } = await request.json();

    const sheets = getSheetsClient();
    const ssid = process.env.SPREADSHEET_ID;
    const found = await findLeadRow(sheets, ssid, id);
    if (!found) return NextResponse.json({ success: false, message: 'Lead not found!' }, { status: 404 });
    const { rowNum, row } = found;
    if (!canTouchLead(session, row)) return NextResponse.json({ success: false, message: 'Unauthorized: Not your lead!' }, { status: 403 });

    const oldStage = normalizeStage(row[9]);
    const rule = findRule(oldStage, subStatus);
    if (!rule) {
      return NextResponse.json({ success: false, message: `"${subStatus}" is not a valid status for ${oldStage || 'this step'}!` }, { status: 400 });
    }
    if (isAdvisorOnly(session, row) && !advisorMay(oldStage, rule.value)) {
      return NextResponse.json({ success: false, message: `Only the Project Expert can mark the ${oldStage} "${rule.label}".` }, { status: 403 });
    }

    // ---- where does the lead go ----
    let newStage = oldStage;
    if (rule.to === 'next') newStage = nextStage(oldStage);
    else if (rule.to === 'lost') newStage = DROPPED;
    else if (rule.to !== 'stay') newStage = rule.to;

    // ---- next follow-up date ----
    let followDate = '';
    if (rule.date === 'pick') {
      followDate = validateDateTime(nextFollowDateTime);
      if (!followDate) return NextResponse.json({ success: false, message: `${rule.dateLabel || 'Next follow-up date'} is required!` }, { status: 400 });
      if (parseFollow(followDate) < new Date(nowIST().getTime() - 5 * 60000)) {
        return NextResponse.json({ success: false, message: 'Date & time cannot be in the past!' }, { status: 400 });
      }
    } else if (rule.date === 'cold') {
      const d = nowIST();
      d.setDate(d.getDate() + 15);
      const p = (n) => String(n).padStart(2, '0');
      followDate = `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} 10:00`;
    }

    // ---- reason / remark ----
    const cleanReason = sanitizeString(reason, 500);
    if (rule.reason && !cleanReason) return NextResponse.json({ success: false, message: `${rule.label} का reason देना ज़रूरी है!` }, { status: 400 });
    const cleanRemark = sanitizeString(remark, 1000);
    const cleanProject = sanitizeString(project, 100);
    const remarkText = [cleanReason && `Reason: ${cleanReason}`, cleanRemark].filter(Boolean).join(' | ');

    const oldFollowDate = row[10] || '';
    const currentCount = parseInt(row[11] || 0, 10) || 0;
    const existingRemark = row[12] || '';
    const timestamp = formatNowSheet();
    const moveNote = newStage !== oldStage ? ` → ${newStage}` : '';
    const historyNote = () => `[${timestamp} - ${rule.label}${moveNote} by ${session.name}]${remarkText ? ' ' + remarkText : ''}`;

    // Done that opens a new open step starts it fresh (Pending); everything else keeps the status
    const finalSubStatus = rule.to === 'next' && newStage !== BOOKED ? '' : rule.value;

    // ---- Project Expert for the site visit (round-robin by project) ----
    // New visit scheduled (Lead Qualification -> Site Visit, or back to Site Visit) or visit rescheduled
    let expert = null;
    let expertNote = '';
    const needExpert = newStage === 'Site Visit' && (oldStage !== 'Site Visit' || rule.value === 'Rescheduled');
    if (needExpert) {
      const leadProject = cleanProject || row[5] || '';
      const pick = await pickExpert(sheets, ssid, leadProject, rule.value === 'Rescheduled' ? row[16] : '');
      if (pick.error) return NextResponse.json({ success: false, message: pick.error }, { status: 400 });
      expert = pick.expert;
      expertNote = pick.sameAsBefore
        ? ` | Visit stays with ${expert.name} (only Expert for ${leadProject})`
        : ` | Visit assigned to Project Expert ${expert.name}`;
    }

    if (cleanProject) await updateLeadRow(sheets, ssid, rowNum, 6, [cleanProject]); // F
    if (expert) {
      await ensureFmsHeaders(sheets, ssid); // adds ExpertName / ExpertEmail headers if the sheet is older
      await updateLeadRow(sheets, ssid, rowNum, 16, [expert.name, expert.email]); // P, Q
    }

    // Admin can re-assign the lead to another doer (G, H)
    let reassignNote = '';
    if (session.role === 'Admin' && doerEmail && !emailMatches(doerEmail, row[7])) {
      const d = (await getDoerList(sheets)).find((x) => emailMatches(x.email, doerEmail));
      if (!d) return NextResponse.json({ success: false, message: 'Selected doer not found or inactive!' }, { status: 400 });
      await updateLeadRow(sheets, ssid, rowNum, 7, [d.name, d.email]);
      reassignNote = ` | Reassigned ${row[6] || '-'} → ${d.name}`;
    }

    const newRemarkText = `${historyNote()}${expertNote}${existingRemark ? '\n' + existingRemark : ''}`;
    await updateLeadRow(sheets, ssid, rowNum, 10, [newStage, followDate, currentCount + 1, newRemarkText, finalSubStatus, timestamp]); // J..O

    await logActivity(sheets, ssid, {
      leadId: id, action: 'Lead Updated', doerName: session.name, doerRole: session.role,
      oldStage, newStage, subStatus: rule.value, oldFollowUp: oldFollowDate, newFollowUp: followDate,
      customerInfo: `${row[2] || ''} (${row[3] || ''})`, remark: remarkText + reassignNote + expertNote,
    });

    return NextResponse.json({
      success: true,
      message: (newStage !== oldStage ? `${rule.label} — lead moved to ${newStage}` : `${rule.label} — next date ${followDate}`) + expertNote.replace(' | ', ' · '),
    });
  } catch (error) {
    console.error('UPDATE LEAD ERROR:', error);
    return NextResponse.json({ success: false, message: error.message || String(error) }, { status: error.status || 500 });
  }
}