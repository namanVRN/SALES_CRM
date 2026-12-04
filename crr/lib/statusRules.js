// Status options for every step — same statuses as the SALES_CRM NBD flow.
// Shared by the update modal (browser) and the update API (server), so both always agree.
//
//   to:     "next"  -> move to the next step        "stay" -> stay on this step
//           "lost"  -> Dropped                       any step name -> jump to that step
//   date:   "pick"  -> user picks next date/time    "cold" -> auto +15 days at 10:00
//           null    -> no date needed
//   reason: true    -> a reason is required (saved in Remark)

const opt = (value, label, icon, color, to, date, extra = {}) => ({ value, label, icon, color, to, date, ...extra });

const NO_CONV = opt("No Conversation", "No Conversation", "bi-telephone-x", "#6366f1", "stay", "pick", { dateLabel: "Next Follow-up Date & Time" });
const NEXT_FU = opt("Next Follow Up", "Next Follow Up", "bi-calendar-plus", "#f59e0b", "stay", "pick", { dateLabel: "Next Follow-up Date & Time" });
const NOT_INT = opt("Not Interested", "Not Interested", "bi-x-circle", "#ef4444", "lost", null, { reason: true });
const COLD = opt("COLD", "COLD (15+ Days)", "bi-snow", "#0ea5e9", "stay", "cold");
const NEXT_FV = opt("Next Field Visit Required", "Next Field Visit Required", "bi-geo-alt", "#8b5cf6", "Site Visit", "pick", { dateLabel: "Site Visit Date & Time" });

export const STATUS_RULES = {
  // Step 1 — qualify the lead; Done = site visit scheduled
  "Lead Qualification": [
    opt("Done", "Done (Schedule Site Visit)", "bi-check-circle", "#10b981", "next", "pick", { dateLabel: "Site Visit Date & Time" }),
    NO_CONV,
    NEXT_FU,
    NOT_INT,
    COLD,
  ],

  // Step 2 — site visit (SALES_CRM Field Visit)
  "Site Visit": [
    opt("Done", "Visit Done", "bi-check-circle", "#10b981", "next", "pick", { dateLabel: "Next Follow-up Date & Time" }),
    opt("Rescheduled", "Reschedule", "bi-calendar-event", "#ec4899", "stay", "pick", { dateLabel: "New Site Visit Date & Time" }),
    opt("Next Follow-up Required", "Next Follow-up Required", "bi-arrow-repeat", "#f59e0b", "stay", "pick", { dateLabel: "Next Follow-up Date & Time" }),
    opt("Call Not Picked", "Call Not Picked", "bi-telephone-x-fill", "#0891b2", "stay", "pick", { dateLabel: "Call Again On" }),
    NOT_INT,
    COLD,
  ],

  // Step 3 — follow-up after the visit (SALES_CRM After Field Visit Follow-up); Done = meeting fixed
  "Follow Up": [
    opt("Done", "Done (Fix Meeting)", "bi-check-circle", "#10b981", "next", "pick", { dateLabel: "Meeting Date & Time" }),
    NO_CONV,
    NEXT_FU,
    NEXT_FV,
    NOT_INT,
    COLD,
  ],

  // Step 4 — meeting (SALES_CRM Meeting); Done = Booked
  "Meeting": [
    opt("Done", "Done (Booked)", "bi-trophy", "#10b981", "next", null),
    opt("Rescheduled", "Reschedule", "bi-calendar-event", "#ec4899", "stay", "pick", { dateLabel: "New Meeting Date & Time" }),
    NEXT_FV,
    opt("Negotiation Failed", "Negotiation Failed", "bi-hand-thumbs-down", "#dc2626", "lost", null, { reason: true }),
    opt("Deal Not Done", "Deal Not Done", "bi-slash-circle", "#7c3aed", "lost", null, { reason: true }),
    NOT_INT,
  ],
};

export const statusOptionsFor = (stage) => STATUS_RULES[stage] || [];

// Statuses the Project Advisor (lead owner, not the visit's Expert, not Admin) can NOT use.
// Site Visit: Advisor has every option except "Done" — only the Project Expert (or Admin) marks the visit Done.
export const ADVISOR_BLOCKED = { "Site Visit": ["Done"] };
export const advisorMay = (stage, value) => !(ADVISOR_BLOCKED[stage] || []).includes(value);
export const optionsFor = (stage, advisorOnly) =>
  statusOptionsFor(stage).filter((o) => !advisorOnly || advisorMay(stage, o.value));
export const findRule = (stage, value) => statusOptionsFor(stage).find((o) => o.value === value) || null;

// Every status that can appear in the SubStatus column (for badges and filters)
export const ALL_STATUSES = (() => {
  const map = new Map();
  Object.values(STATUS_RULES).flat().forEach((o) => !map.has(o.value) && map.set(o.value, o));
  map.set("Under Follow-up", opt("Under Follow-up", "Under Follow-up", "bi-arrow-repeat", "#f59e0b", "stay", "pick")); // old rows
  return map;
})();