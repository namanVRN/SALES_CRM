// Client-side helpers shared by every page (colors, badges, dates, fetch).
import { ALL_STATUSES, statusOptionsFor } from "./statusRules";
export { ALL_STATUSES, statusOptionsFor };

import { STAGES, OPEN_STAGES, FINAL_STAGES, FIRST_STAGE, BOOKED, DROPPED, nextStage, prevStage } from "./stages";
export { STAGES, OPEN_STAGES, FINAL_STAGES, FIRST_STAGE, BOOKED, DROPPED, nextStage, prevStage };

// Look of each step — same palette as the SALES_CRM NBD IN cards
export const STAGE_META = {
  "Lead Qualification": {
    step: 1, icon: "bi-person-check-fill",
    color: "#6366f1", grad: "linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)",
    soft: { bg: "#e0e7ff", color: "#3730a3", border: "#a5b4fc" },
    desc: "Qualify the lead and schedule the site visit",
  },
  "Site Visit": {
    step: 2, icon: "bi-geo-alt-fill",
    color: "#ec4899", grad: "linear-gradient(135deg, #ec4899 0%, #f43f5e 100%)",
    soft: { bg: "#fce7f3", color: "#9d174d", border: "#f9a8d4" },
    desc: "Complete, reschedule or follow up the visit",
  },
  "Follow Up": {
    step: 3, icon: "bi-chat-dots-fill",
    color: "#f59e0b", grad: "linear-gradient(135deg, #f59e0b 0%, #d97706 100%)",
    soft: { bg: "#fef3c7", color: "#92400e", border: "#fcd34d" },
    desc: "After site visit follow-up — fix the meeting",
  },
  "Meeting": {
    step: 4, icon: "bi-people-fill",
    color: "#8b5cf6", grad: "linear-gradient(135deg, #8b5cf6 0%, #6366f1 100%)",
    soft: { bg: "#ede9fe", color: "#5b21b6", border: "#c4b5fd" },
    desc: "Meeting & negotiation — Done = Booked",
  },
  "Booked": {
    step: null, icon: "bi-trophy-fill",
    color: "#10b981", grad: "linear-gradient(135deg, #10b981 0%, #059669 100%)",
    soft: { bg: "#d1fae5", color: "#065f46", border: "#6ee7b7" },
    desc: "Booked / closed deals",
  },
  "Dropped": {
    step: null, icon: "bi-x-octagon-fill",
    color: "#ef4444", grad: "linear-gradient(135deg, #ef4444 0%, #dc2626 100%)",
    soft: { bg: "#fee2e2", color: "#991b1b", border: "#fca5a5" },
    desc: "Leads you dropped or marked Not Interested",
  },
};
export const DEFAULT_META = {
  icon: "bi-people-fill", color: "#6366f1", grad: "linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)",
  soft: { bg: "#f3f4f6", color: "#374151", border: "#d1d5db" },
};
export const metaFor = (stage) => STAGE_META[stage] || DEFAULT_META;

export const nextStageOf = nextStage;

export const ROLE_LABEL = { Admin: "Administrator", Advisor: "Project Advisor", Expert: "Project Expert" };
export const roleLabel = (r) => ROLE_LABEL[r] || r || "-";

// True when this user is only the lead's Project Expert (not its Advisor, not Admin)
export const isExpertOnlyFor = (user, lead) =>
  user.role !== "Admin" &&
  (lead.expertEmail || "").toLowerCase() === (user.email || "").toLowerCase() &&
  (lead.doerEmail || "").toLowerCase() !== (user.email || "").toLowerCase();

// True when this user is the lead's Project Advisor but not its Project Expert (and not Admin)
export const isAdvisorOnlyFor = (user, lead) =>
  user.role !== "Admin" &&
  (lead.doerEmail || "").toLowerCase() === (user.email || "").toLowerCase() &&
  (lead.expertEmail || "").toLowerCase() !== (user.email || "").toLowerCase();

// ---------- badges (same look as SALES_CRM) ----------
const badgeBase = {
  padding: "4px 10px", borderRadius: "8px", fontSize: "11px", fontWeight: 600,
  display: "inline-flex", alignItems: "center", gap: "4px", whiteSpace: "nowrap",
};

export function StageBadge({ stage }) {
  const m = metaFor(stage);
  return (
    <span style={{ ...badgeBase, background: m.soft.bg, color: m.soft.color, border: `1px solid ${m.soft.border}` }}>
      <i className={`bi ${m.icon}`}></i> {stage || "-"}
    </span>
  );
}

export function StatusBadge({ status }) {
  const s = (status || "").trim();
  if (!s || s.toLowerCase() === "pending") {
    return <span style={{ ...badgeBase, background: "#f3f4f6", color: "#6b7280", border: "1px solid #d1d5db" }}><i className="bi bi-clock"></i> Pending</span>;
  }
  const o = ALL_STATUSES.get(s);
  const c = o?.color || "#6b7280";
  return (
    <span style={{ ...badgeBase, background: c + "1a", color: c, border: `1px solid ${c}66` }}>
      <i className={`bi ${o?.icon || "bi-flag"}`}></i> {o?.value === "COLD" ? "COLD" : s}
    </span>
  );
}

export function SourceBadge({ source }) {
  const l = (source || "").toLowerCase();
  if (!l) return <span>-</span>;
  if (l.includes("channel") || l.includes("partner") || /\bcp\b/.test(l)) return <span className="source-tag channel" title={source}>Channel Partner</span>;
  if (l.includes("social") || l.includes("media") || l.includes("campaign")) return <span className="source-tag social" title={source}>Social Media</span>;
  return <span className="source-tag direct" title={source}>{source.length > 18 ? "Direct" : source}</span>;
}

// Stable color per doer (no hard-coded BDM list)
const DOER_COLORS = [
  { bg: "#dbeafe", color: "#1e40af", border: "#93c5fd" },
  { bg: "#fce7f3", color: "#9d174d", border: "#f9a8d4" },
  { bg: "#ecfdf5", color: "#065f46", border: "#6ee7b7" },
  { bg: "#f3e8ff", color: "#6b21a8", border: "#c084fc" },
  { bg: "#fef3c7", color: "#92400e", border: "#fcd34d" },
  { bg: "#e0e7ff", color: "#3730a3", border: "#a5b4fc" },
  { bg: "#cffafe", color: "#155e75", border: "#67e8f9" },
  { bg: "#ffe4e6", color: "#9f1239", border: "#fda4af" },
];
export function doerColor(key) {
  const s = (key || "").toLowerCase();
  if (!s) return { bg: "#f3f4f6", color: "#374151", border: "#d1d5db" };
  let h = 0;
  for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return DOER_COLORS[h % DOER_COLORS.length];
}
export function DoerBadge({ name, email }) {
  const c = doerColor(email || name);
  return (
    <span title={email} style={{ ...badgeBase, background: c.bg, color: c.color, border: `1.5px solid ${c.border}`, fontSize: "12px" }}>
      <i className="bi bi-person-badge"></i> {name || "-"}
    </span>
  );
}

// ---------- dates (sheet format: dd/mm/yyyy hh:mm, India time) ----------
export function parseSheetDate(str) {
  const m = String(str || "").match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?: (\d{1,2}):(\d{2}))?/);
  return m ? new Date(+m[3], +m[2] - 1, +m[1], +(m[4] || 0), +(m[5] || 0)) : null;
}
export function isOverdue(lead) {
  if (FINAL_STAGES.includes(lead.currentStage)) return false;
  const d = parseSheetDate(lead.nextFollowDate);
  return Boolean(d && d < new Date());
}
export function isToday(lead) {
  if (FINAL_STAGES.includes(lead.currentStage)) return false;
  const d = parseSheetDate(lead.nextFollowDate);
  return Boolean(d && d.toDateString() === new Date().toDateString());
}
const pad = (n) => String(n).padStart(2, "0");
export function toInputDateTime(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
export function tomorrow9am() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  d.setHours(9, 0, 0, 0);
  return toInputDateTime(d);
}
export function nowInput() {
  return toInputDateTime(new Date());
}

// ---------- fetch ----------
// The app is served under basePath (/crr). next/link and router add it on their own,
// but fetch() and window.location do not, so add it here.
export const BASE = process.env.NEXT_PUBLIC_BASE_PATH || "";
export const withBase = (path) => (path.startsWith("/") ? BASE + path : path);

export async function api(url, options = {}) {
  const res = await fetch(withBase(url), {
    ...options,
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    cache: "no-store",
  });
  if (res.status === 401) {
    // CRR session ended: reload, and AppShell signs in again with the CRM login.
    window.location.reload();
    throw new Error("Session expired, please login again");
  }
  let data = {};
  try { data = await res.json(); } catch {}
  if (!res.ok || data.success === false) throw new Error(data.message || data.error || "Request failed");
  return data;
}

export const leadsUrl = (params = {}) => {
  const q = new URLSearchParams(Object.entries(params).filter(([, v]) => v));
  const s = q.toString();
  return "/leads" + (s ? "?" + s : "");
};