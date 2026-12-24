// ============================================
// PC (Process Coordinator) — Pending work of BDMs and FSRs
// ============================================
// Lead Qualification (NBD + CP) alag hai:
//   - nayi lead (koi follow-up nahi): aate hi pending dikhti hai, "Pending Since" lead ke Timestamp (A) se
//   - follow-up ho chuka: BDM ki daali agli date (K) nikalne ke baad dikhti hai, delay usi se
//
// Baaki stages mein ek lead tab "pending" hai jab:
//   1) woh kisi stage mein khuli hai (status wahi hai jo us stage ke page pe lead ko dikhata hai), aur
//   2) us stage ki plan date + time nikal chuka hai.
//      Time diya hai  -> usi time ke baad se pending
//      Sirf date hai  -> us din ke khatam hone (23:59:59) ke baad se pending
// Saare time India time (IST) mein hain, server chahe UTC pe chale.
//
// Stage rules wahi hain jo har stage ke list API mein hain:
//   Follow-up          -> nbdinRoutes.js          getFilteredLeads
//   Site Visit         -> fieldVisitRoutes.js     getFilteredLeads
//   After Visit F/U    -> afterFieldVisitRoutes.js getFilteredLeads
//   Meeting            -> meetingNbdRoutes.js     getFilteredLeads
// Agar un files mein rule badle, to yahan bhi badalna.

const IST_OFFSET_MS = 330 * 60 * 1000;

const g = (row, i) => (row[i] == null ? "" : String(row[i]).trim());
const low = (s) => s.toLowerCase();
const num = (row, i) => parseInt(g(row, i), 10) || 0;

// "dd/mm/yyyy", "dd/mm/yyyy hh:mm", "dd/mm/yyyy hh:mm:ss", "yyyy-mm-dd", "...T10:30", "... 4:30 PM"
// -> { due: Date (UTC instant), hasTime: boolean } | null
function parsePlanned(str) {
  if (!str) return null;
  const s = String(str).trim().replace("T", " ");
  const m = s.match(
    /^(\d{1,4})[\/\-.](\d{1,2})[\/\-.](\d{1,4})(?:[ ,]+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([AaPp][Mm])?)?/
  );
  if (!m) return null;

  let [, a, b, c, hh, mi, ss, ampm] = m;
  let y, mo, d;
  if (a.length === 4) { y = +a; mo = +b; d = +c; }        // yyyy-mm-dd
  else { d = +a; mo = +b; y = +c; if (c.length === 2) y += 2000; } // dd/mm/yyyy
  if (!y || mo < 1 || mo > 12 || d < 1 || d > 31) return null;

  const hasTime = hh !== undefined;
  let h = hasTime ? +hh : 23;
  const min = hasTime ? +mi : 59;
  const sec = hasTime ? +(ss || 0) : 59;
  if (ampm) {
    const pm = ampm.toLowerCase() === "pm";
    if (pm && h < 12) h += 12;
    if (!pm && h === 12) h = 0;
  }
  const ms = Date.UTC(y, mo - 1, d, h, min, sec) - IST_OFFSET_MS;
  return isNaN(ms) ? null : { due: new Date(ms), hasTime };
}

// USERS sheet ka email -> sheet mein likha jaane wala code
//   bdm1@company.com -> "BDM1",  varun@company.com (Name "Varun Sir") -> "Varun Sir"
function userCode(email, name) {
  const m = String(email || "").toLowerCase().match(/^bdm(\d+)@/);
  return m ? `BDM${m[1]}` : String(name || "").trim();
}

// USERS rows (A2:H) -> { bdm: [...], fsr: [...], byEmail: {email: code} }
function buildTeams(userRows) {
  const teams = { bdm: [], fsr: [], byEmail: {} };
  (userRows || []).forEach((r) => {
    const email = g(r, 0).toLowerCase();
    const name = g(r, 3);
    const modules = low(g(r, 4)).split(",").map((x) => x.trim());
    const status = low(g(r, 5) || "active");
    if (!email) return;
    const code = userCode(email, name);
    teams.byEmail[email] = code;
    if (status !== "active") return;
    if (modules.includes("nbd")) teams.bdm.push({ code, name, email });
    if (modules.includes("fsr")) teams.fsr.push({ code, name, email });
  });
  return teams;
}

// "FSR Lead Assignment" rows (A2:G) -> { uniqueId: fsrEmail } (latest row jeetta hai)
function buildFsrAssignments(rows) {
  const map = {};
  (rows || []).forEach((r) => {
    const uid = g(r, 2);
    const email = g(r, 0).toLowerCase();
    if (uid && email) map[uid] = email;
  });
  return map;
}

const STAGES = [
  {
    key: "followup",
    label: "Follow-up",
    planned: (r) => g(r, 16) || g(r, 12),                           // Q, fallback M
    pending: (r) => ["", "no conversation", "next follow up"].includes(low(g(r, 14))), // O
    count: (r) => num(r, 17),                                        // R — follow-up count
    fsr: () => "",                                                   // Follow-up sirf BDM ka
  },
  {
    key: "site_visit",
    label: "Site Visit",
    planned: (r) => g(r, 20),                                        // U
    pending: (r) =>
      ["", "rescheduled", "next followup required", "cold"].includes(low(g(r, 22))), // W
    count: (r) => num(r, 25),                                        // Z
    fsr: (r, ctx) => {
      const email = ctx.fsrAssign[g(r, 1)];
      return (email && (ctx.teams.byEmail[email] || email)) || g(r, 39);
    },
  },
  {
    key: "after_visit",
    label: "After Visit Follow-up",
    planned: (r) => g(r, 26),                                        // AA
    pending: (r) =>
      (g(r, 26) && !g(r, 27)) ||                                     // AB (actual) khaali
      ["No conversation", "Next Follow Up", "Next Field Visit Required"].includes(g(r, 28)), // AC
    count: (r) => num(r, 31),                                        // AF
    fsr: (r) => g(r, 39),                                            // AN
  },
  {
    key: "meeting",
    label: "Meeting",
    planned: (r) => g(r, 33),                                        // AH
    pending: (r) =>
      ["", "rescheduled", "next field visit required", "next followup required"].includes(low(g(r, 35))), // AJ
    count: (r) => num(r, 25),                                        // Z (meeting bhi yahi badhata hai)
    fsr: (r) => g(r, 39),                                            // AN
  },
];

// "Channel Partner Lead FMS" — same column layout, thode status alag.
// CP sheet mein lead kis CP user ki hai yeh likha nahi jaata, isliye poori CP team ek saath dikhti hai.
// Rules: cpFollowupRoutes / cpFieldVisitRoutes / cpAfterFieldVisitRoutes / cpMeetingRoutes
const CP_STAGES = [
  {
    key: "followup",
    label: "Follow-up",
    planned: (r) => g(r, 12),                                        // M
    pending: (r) => ["", "no conversation", "next follow up"].includes(low(g(r, 14))), // O
    count: (r) => num(r, 17),                                        // R
  },
  {
    key: "site_visit",
    label: "Site Visit",
    planned: (r) => g(r, 20),                                        // U
    pending: (r) => ["", "rescheduled", "no connection"].includes(low(g(r, 22))), // W
    count: (r) => num(r, 25),                                        // Z
  },
  {
    key: "after_visit",
    label: "After Visit Follow-up",
    planned: (r) => g(r, 26),                                        // AA
    pending: (r) =>
      (g(r, 26) && !g(r, 27)) ||                                     // AB khaali
      ["No conversation", "Next Follow Up"].includes(g(r, 28)),      // AC
    count: (r) => num(r, 31),                                        // AF
  },
  {
    key: "meeting",
    label: "Meeting",
    planned: (r) => g(r, 33),                                        // AH
    pending: (r) => ["", "rescheduled"].includes(low(g(r, 35))),     // AJ
    count: (r) => num(r, 25),                                        // Z
  },
];

// CP Lead Qualification — "Channel Partner FMS" (CP_LEAD_FORM_SPREADSHEET_ID), data A8 se.
// Rule: cpLeadFormRoutes.js GET /list — status Qualified / Not Interested / Not Qualified = done, baaki pending.
//   B = Unique ID, C = Customer, H = Lead Gen Name (broker), K = Planned, M = Status, N = Project, V = Can Contact
const LQ_DONE = ["qualified", "not interested", "not qualified"];
const CP_LQ_STAGE = {
  key: "lead_qualification",
  label: "Lead Qualification",
  fromCreated: true,                                               // delay lead ke Timestamp se
  planned: (r) => g(r, 10),                                        // K
  pending: (r) => !LQ_DONE.includes(low(g(r, 12))),                // M
  count: (r) => num(r, 9),                                         // J — Count
};

// NBD Lead Qualification — Lead Qualification spreadsheet, tab "FMS", data A8 se (BDM ka kaam).
// Rule: Apps Script getLeadDataWithDoer() — sirf in statuses wali leads dashboard pe pending dikhti hain.
// Next Followup / No Connection / Cold pe script nayi date K (Planned) mein hi likhta hai.
//   B = Unique ID, C = Customer, K = Planned, M = Status, N = Project, V = Doer (BDM1, Varun Sir...)
const NBD_LQ_OPEN = [
  "",
  "next followup required",
  "no connection yet",
  "no meaningful conversation yet",
  "cold (next followup after 15 days)",
];
const NBD_LQ_STAGE = {
  key: "lead_qualification",
  label: "Lead Qualification",
  fromCreated: true,                                               // delay lead ke Timestamp se
  planned: (r) => g(r, 10),                                        // K
  pending: (r) => NBD_LQ_OPEN.includes(low(g(r, 12))),             // M
  count: (r) => num(r, 9),                                         // J — Count
};

const FIRST_DATA_ROW = 8; // saari FMS sheets mein data A8 se shuru

function scan(rows, stages, now, makeRow, projectCol = 5) {
  const out = [];
  (rows || []).forEach((r, idx) => {
    const leadId = g(r, 1);
    if (!leadId) return;
    stages.forEach((s) => {
      const plannedRaw = s.planned(r);
      if (!s.pending(r)) return;
      const p = plannedRaw ? parsePlanned(plannedRaw) : null;

      // Lead Qualification:
      //   - abhi tak koi follow-up nahi (count 0, status khaali) -> lead aate hi dikhe,
      //     delay lead ke Timestamp (A) se gine
      //   - ek bhi follow-up ho chuka -> BDM ki daali agli date (K) se gine, aur tabhi dikhe
      //     jab woh date nikal jaaye (React LQ form follow-up pe nayi date K mein hi likhta hai)
      // Baaki stages: plan date + time nikalne ke baad dikhe, delay plan time se gine
      const followedUp = s.fromCreated && (num(r, 9) > 0 || g(r, 12) !== "");   // J count / M status
      const useCreated = s.fromCreated && !followedUp;
      let delayFrom;
      if (useCreated) {
        const created = parsePlanned(g(r, 0));                      // A — Timestamp
        if (!created) return;
        delayFrom = created.due;
      } else {
        if (!p || p.due > now) return;
        delayFrom = p.due;
      }

      out.push({
        rowIndex: idx + FIRST_DATA_ROW,
        leadId,
        customerName: g(r, 2),
        contact: g(r, 3),                                            // D — Customer Contact (saari sheets)
        project: g(r, projectCol),
        stage: s.label,
        stageKey: s.key,
        plannedRaw,
        hasTime: p ? p.hasTime : false,
        dueAt: p ? p.due.toISOString() : "",
        createdRaw: g(r, 0),                                         // A — lead kab aayi
        delayFrom: useCreated ? "created" : "planned",
        pendingMinutes: Math.max(0, Math.floor((now - delayFrom) / 60000)),
        followCount: s.count ? s.count(r) : 0,
        ...makeRow(r, s),
      });
    });
  });
  return out;
}

// nbdRows: END USER LEADS FMS (BDM + FSR),  cpRows: Channel Partner Lead FMS (CP Team)
// cpLqRows: Channel Partner FMS (CP Lead Qualification), nbdLqRows: Lead Qualification FMS (BDM)
function collectPending(nbdRows, cpRows, ctx, now = new Date(), cpLqRows = [], nbdLqRows = []) {
  const nbd = scan(nbdRows, STAGES, now, (r, s) => ({
    source: "NBD",
    bdm: g(r, 38),                                                   // AM
    fsr: s.fsr(r, ctx) || "",
    leadSource: g(r, 6),                                             // G — Lead Source
    leadGenName: g(r, 8),                                            // I — Lead Gen Name
  }));
  const cp = scan(cpRows, CP_STAGES, now, (r) => ({
    source: "CP",
    bdm: "",
    fsr: "",
    broker: g(r, 8),                                                 // I — Lead Gen Name
    canContact: g(r, 38) === "Yes" ? "Can Contact" : "Cannot Contact", // AM
    leadSource: g(r, 6),                                             // G — Lead Source
    leadGenName: g(r, 8),                                            // I — Lead Gen Name
  }));
  const cpLq = scan(
    cpLqRows,
    [CP_LQ_STAGE],
    now,
    (r) => ({
      source: "CP",
      bdm: "",
      fsr: "",
      broker: g(r, 7),                                               // H — Lead Gen Name
      canContact: g(r, 21) === "Yes" ? "Can Contact" : "Cannot Contact", // V
      leadSource: g(r, 5),                                           // F — Lead Generated By
      leadGenName: g(r, 7),                                          // H — Lead Gen Name
    }),
    13                                                               // N — Project
  );
  const nbdLq = scan(
    nbdLqRows,
    [NBD_LQ_STAGE],
    now,
    (r) => ({
      source: "NBD",
      bdm: g(r, 21),                                                 // V — Doer
      fsr: "",
      leadSource: g(r, 5),                                           // F — Lead Generated By
      leadGenName: g(r, 7),                                          // H — Lead Gen Name
    }),
    13                                                               // N — Project
  );
  return [...nbdLq, ...nbd, ...cp, ...cpLq].sort((a, b) => b.pendingMinutes - a.pendingMinutes);
}

// Stage list for the filter dropdown (Lead Qualification sabse pehle)
const STAGE_LIST = [CP_LQ_STAGE, ...STAGES].map(({ key, label }) => ({ key, label }));

module.exports = {
  parsePlanned,
  userCode,
  buildTeams,
  buildFsrAssignments,
  collectPending,
  STAGES,
  CP_STAGES,
  CP_LQ_STAGE,
  NBD_LQ_STAGE,
  STAGE_LIST,
};