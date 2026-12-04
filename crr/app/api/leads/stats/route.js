import { NextResponse } from 'next/server';
import { getSheetsClient } from '@/lib/google';
import { requireAuth } from '@/lib/auth';
import { getAllLeadsRaw, isOverdue, isDueToday, STAGES, BOOKED, DROPPED } from '@/lib/leads';

export async function GET(request) {
  try {
    const session = await requireAuth(request);
    const leads = await getAllLeadsRaw(getSheetsClient(), process.env.SPREADSHEET_ID, session);

    const byStage = Object.fromEntries(STAGES.map((s) => [s, 0]));
    const stats = { totalLeads: leads.length, todaysFollowUps: 0, overdueFollowUps: 0, byStage };
    const byDoer = {}; // admin view: per-doer breakdown

    for (const lead of leads) {
      if (lead.currentStage in byStage) byStage[lead.currentStage]++;
      const today = isDueToday(lead);
      const overdue = isOverdue(lead);
      if (today) stats.todaysFollowUps++;
      if (overdue) stats.overdueFollowUps++;

      if (session.role === 'Admin') {
        const k = lead.doerEmail || '(unassigned)';
        byDoer[k] ||= { name: lead.doerName || k, email: lead.doerEmail, total: 0, today: 0, overdue: 0, booked: 0, dropped: 0, open: 0 };
        const d = byDoer[k];
        d.total++;
        if (today) d.today++;
        if (overdue) d.overdue++;
        if (lead.currentStage === BOOKED) d.booked++;
        else if (lead.currentStage === DROPPED) d.dropped++;
        else d.open++;
      }
    }

    return NextResponse.json({
      success: true,
      stats,
      doerStats: Object.values(byDoer).sort((a, b) => b.total - a.total),
    });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message || String(error) }, { status: error.status || 500 });
  }
}