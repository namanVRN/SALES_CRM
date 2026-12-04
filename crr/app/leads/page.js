"use client";

import Link from "next/link";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import AppShell, { useUser } from "@/components/AppShell";
import { TablePageFrame, SkeletonTable, EmptyState, TH } from "@/components/TablePage";
import { UpdateModal, ViewModal, MoveBackModal } from "@/components/LeadModals";
import WhatsAppModal from "@/components/WhatsAppModal";
import {
  STAGES, FINAL_STAGES, STAGE_META, DEFAULT_META, api, metaFor, parseSheetDate,
  isOverdue, isToday, StageBadge, StatusBadge, SourceBadge, DoerBadge, leadsUrl, statusOptionsFor, ALL_STATUSES, isExpertOnlyFor, isAdvisorOnlyFor,
} from "@/lib/ui";

export default function LeadsPage() {
  return (
    <Suspense fallback={null}>
      <LeadsRoute />
    </Suspense>
  );
}

function LeadsRoute() {
  const sp = useSearchParams();
  const stage = sp.get("stage") || "";
  const scope = sp.get("scope") || "";
  const doer = sp.get("doer") || "";
  const title = stage
    ? STAGE_META[stage]?.step ? `Step ${STAGE_META[stage].step}: ${stage}` : stage === "Dropped" ? "Dropped Leads" : stage
    : scope === "today" ? "Today's Follow-ups" : scope === "overdue" ? "Overdue Follow-ups" : doer ? "Advisor Leads" : "All Leads";
  return (
    <AppShell breadcrumbs={[{ name: "NBD CRR", path: "/" }, { name: title, path: "#" }]}>
      <LeadsTable key={sp.toString()} stage={stage} scope={scope} doer={doer} title={title} highlight={sp.get("highlight") || ""} />
    </AppShell>
  );
}

const EMPTY_FILTERS = { text: "", status: "all", followCount: "all", todayOnly: false, doer: "all", from: "", to: "", stage: "all" };

function LeadsTable({ stage, scope, doer, title, highlight }) {
  const user = useUser();
  const isAdmin = user.role === "Admin";
  const m = stage ? metaFor(stage) : scope === "overdue"
    ? { ...DEFAULT_META, icon: "bi-alarm-fill", grad: "linear-gradient(135deg, #ef4444 0%, #f97316 100%)", color: "#ef4444" }
    : scope === "today"
      ? { ...DEFAULT_META, icon: "bi-calendar-day-fill", grad: "linear-gradient(135deg, #10b981 0%, #059669 100%)", color: "#10b981" }
      : DEFAULT_META;

  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [projects, setProjects] = useState([]);
  const [doers, setDoers] = useState([]);
  const [showFilters, setShowFilters] = useState(true);
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [updateLead, setUpdateLead] = useState(null);
  const [viewLead, setViewLead] = useState(null);
  const [backLead, setBackLead] = useState(null);
  const [waLead, setWaLead] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const q = new URLSearchParams(Object.entries({ stage, scope, doer }).filter(([, v]) => v));
      const data = await api("/api/leads" + (q.toString() ? "?" + q : ""));
      setRows(data.leads || []);
    } catch (e) {
      setError(e.message);
    }
    setLoading(false);
  }, [stage, scope, doer]);

  useEffect(() => {
    load();
    api("/api/projects").then((d) => setProjects(d.projects || [])).catch(() => {});
    if (isAdmin) api("/api/users").then((d) => setDoers(d.doers || [])).catch(() => {});
  }, [load, isAdmin]);

  // highlight a row opened from the header search
  useEffect(() => {
    if (!highlight || loading) return;
    const t = setTimeout(() => {
      const el = document.querySelector(`[data-lead-id="${highlight}"]`);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
        el.classList.add("search-highlight-row");
        setTimeout(() => el.classList.remove("search-highlight-row"), 3000);
      }
    }, 400);
    return () => clearTimeout(t);
  }, [highlight, loading]);

  const doerOptions = useMemo(() => {
    const map = new Map();
    rows.forEach((r) => r.doerEmail && map.set(r.doerEmail.toLowerCase(), r.doerName || r.doerEmail));
    return [...map.entries()].sort((a, b) => a[1].localeCompare(b[1]));
  }, [rows]);

  const filtered = useMemo(() => {
    const t = filters.text.trim().toLowerCase();
    const from = filters.from ? new Date(filters.from + "T00:00") : null;
    const to = filters.to ? new Date(filters.to + "T23:59") : null;
    return rows.filter((r) => {
      if (t && ![r.customerName, r.customerNumber, r.uniqueId, r.project].some((v) => String(v || "").toLowerCase().includes(t))) return false;
      if (filters.status !== "all" && (r.subStatus || "pending").toLowerCase() !== filters.status) return false;
      if (filters.followCount !== "all") {
        const c = parseInt(r.followCount || 0, 10);
        if (filters.followCount === "5+" ? c < 5 : c !== +filters.followCount) return false;
      }
      if (filters.todayOnly && !isToday(r)) return false;
      if (filters.doer !== "all" && (r.doerEmail || "").toLowerCase() !== filters.doer) return false;
      if (filters.stage !== "all" && r.currentStage !== filters.stage) return false;
      if (from || to) {
        const d = parseSheetDate(r.nextFollowDate);
        if (!d || (from && d < from) || (to && d > to)) return false;
      }
      return true;
    });
  }, [rows, filters]);

  const active = JSON.stringify(filters) !== JSON.stringify(EMPTY_FILTERS);
  const clearFilters = () => setFilters(EMPTY_FILTERS);
  const set = (k) => (e) => setFilters((p) => ({ ...p, [k]: e.target.value }));
  const overdueCount = rows.filter(isOverdue).length;

  const selectStyle = { padding: "10px 14px", borderRadius: 8, border: "1px solid #e5e7eb", fontSize: 14, outline: "none", minWidth: 140, cursor: "pointer", background: "#fff" };

  const afterSave = () => {
    setUpdateLead(null);
    setBackLead(null);
    load();
  };

  return (
    <TablePageFrame
      icon={m.icon}
      grad={m.grad}
      title={`NBD CRR - ${title}`}
      subtitle={stage ? STAGE_META[stage]?.desc : "Leads from the FMS sheet"}
      stats={[
        { value: filtered.length, label: active ? "Filtered" : "Leads" },
        ...(!FINAL_STAGES.includes(stage) && scope !== "overdue" ? [{ value: overdueCount, label: "Overdue" }] : []),
      ]}
      actions={
        <Link href="/leads/new" className="nbd-header-btn">
          <i className="bi bi-plus-lg"></i> Add Lead
        </Link>
      }
    >
      {/* Step switcher */}
      <div className="nbd-step-tabs">
        <Link href={leadsUrl({ doer })} className={`nbd-step-tab ${!stage && !scope ? "active" : ""}`} style={{ "--tab-color": "#6366f1" }}>
          <i className="bi bi-people-fill"></i> All
        </Link>
        {STAGES.map((s) => (
          <Link key={s} href={leadsUrl({ stage: s, doer })} className={`nbd-step-tab ${stage === s ? "active" : ""}`} style={{ "--tab-color": STAGE_META[s].color }}>
            <i className={`bi ${STAGE_META[s].icon}`}></i> {STAGE_META[s].step ? `${STAGE_META[s].step}. ` : ""}{s}
          </Link>
        ))}
      </div>

      {/* Filters */}
      <div className="filter-section">
        <div className="filter-header">
          <div className="filter-title">
            <i className="bi bi-funnel"></i>
            <span>Filters</span>
            {active && <span className="nbd-active-badge" style={{ background: m.grad }}>Active</span>}
          </div>
          <div className="filter-controls">
            <button className="filter-toggle-btn" onClick={() => setShowFilters(!showFilters)} style={{ background: m.grad }}>
              <i className={`bi bi-chevron-${showFilters ? "up" : "down"}`}></i>
              {showFilters ? "Hide Filters" : "Show Filters"}
            </button>
            {active && (
              <button className="clear-filters-btn" onClick={clearFilters}>
                <i className="bi bi-x-circle"></i>Clear Filters
              </button>
            )}
          </div>
        </div>
        {showFilters && (
          <div className="filter-form">
            <div className="filter-group">
              <label className="filter-label">
                <i className="bi bi-person-search"></i>Customer / Phone / ID
              </label>
              <div style={{ position: "relative" }}>
                <input
                  type="text"
                  value={filters.text}
                  onChange={set("text")}
                  placeholder="Search by name, phone or lead ID..."
                  className="nbd-filter-input"
                />
                {filters.text && (
                  <button type="button" className="nbd-input-clear" onClick={() => setFilters((p) => ({ ...p, text: "" }))}>
                    <i className="bi bi-x-lg"></i>
                  </button>
                )}
              </div>
            </div>

            <div className="filter-group" style={{ display: "flex", gap: 12, alignItems: "flex-end", flexWrap: "wrap" }}>
              {!stage && (
                <div>
                  <label className="filter-label"><i className="bi bi-diagram-3"></i> Step</label>
                  <select value={filters.stage} onChange={set("stage")} style={selectStyle}>
                    <option value="all">All Steps</option>
                    {STAGES.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
              )}
              <div>
                <label className="filter-label"><i className="bi bi-flag-fill"></i> Status</label>
                <select value={filters.status} onChange={set("status")} style={selectStyle}>
                  <option value="all">All Statuses</option>
                  <option value="pending">🕐 Pending</option>
                  {(stage ? statusOptionsFor(stage) : [...ALL_STATUSES.values()]).map((o) => (
                    <option key={o.value} value={o.value.toLowerCase()}>{o.value === "COLD" ? "COLD (15+ Days)" : o.value}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="filter-label"><i className="bi bi-arrow-repeat"></i> Follow-ups</label>
                <select value={filters.followCount} onChange={set("followCount")} style={{ ...selectStyle, minWidth: 100 }}>
                  {["all", "0", "1", "2", "3", "4", "5+"].map((v) => <option key={v} value={v}>{v === "all" ? "All" : v}</option>)}
                </select>
              </div>
              <div>
                <button
                  type="button"
                  onClick={() => setFilters((p) => ({ ...p, todayOnly: !p.todayOnly }))}
                  className={`nbd-today-btn ${filters.todayOnly ? "on" : ""}`}
                >
                  <i className="bi bi-calendar-day"></i> Today
                </button>
              </div>
              {isAdmin && (
                <div>
                  <label className="filter-label"><i className="bi bi-person-badge-fill"></i> Project Advisor</label>
                  <select value={filters.doer} onChange={set("doer")} style={selectStyle}>
                    <option value="all">All Advisors</option>
                    {doerOptions.map(([email, name]) => <option key={email} value={email}>{name}</option>)}
                  </select>
                </div>
              )}
            </div>

            <div className="filter-group">
              <label className="filter-label"><i className="bi bi-calendar-range"></i>Next Follow-up Date Range</label>
              <div className="date-range-filters">
                <div className="date-input-group">
                  <label>From:</label>
                  <input type="date" value={filters.from} onChange={set("from")} className="date-input" />
                </div>
                <div className="date-input-group">
                  <label>To:</label>
                  <input type="date" value={filters.to} onChange={set("to")} className="date-input" min={filters.from} />
                </div>
              </div>
            </div>

            {active && (
              <div className="filter-stats">
                <span className="filter-stat-item"><i className="bi bi-filter-circle"></i>Active Filters:</span>
                <span className="filter-tag results">Results: {filtered.length} of {rows.length}</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Table */}
      <div className="table-section">
        {loading ? (
          <div className="table-loading"><SkeletonTable rowsCount={8} /></div>
        ) : error ? (
          <EmptyState
            error
            icon="bi-exclamation-triangle"
            title="Please refresh the page or logout and login again"
            text={error}
            action={<button className="empty-clear-btn" onClick={load}><i className="bi bi-arrow-clockwise"></i>Try Again</button>}
          />
        ) : filtered.length === 0 ? (
          <EmptyState
            title="No Records Found"
            text={active ? "No records match your filter criteria" : stage === "Dropped" ? "No dropped leads — great work!" : "No leads in this step at the moment"}
            action={active && <button className="empty-clear-btn" onClick={clearFilters}><i className="bi bi-funnel"></i>Clear Filters</button>}
          />
        ) : (
          <>
            <div className="table-wrapper">
              <table className="modern-table nbdin-table">
                <thead>
                  <tr>
                    <TH>#</TH>
                    <TH icon="bi-hash">Unique ID</TH>
                    <TH icon="bi-person">Customer Name</TH>
                    <TH icon="bi-telephone">Contact</TH>
                    <TH icon="bi-heart">Interested In</TH>
                    <TH icon="bi-building">Project</TH>
                    <TH icon="bi-diagram-3">Lead Source</TH>
                    {(!stage || isAdmin) && <TH icon="bi-signpost-split">Step</TH>}
                    <TH icon="bi-flag">Status</TH>
                    <TH icon="bi-calendar">Next Follow-up</TH>
                    {isAdmin && <TH icon="bi-person-lines-fill">Advisor</TH>}
                    {stage !== "Lead Qualification" && <TH icon="bi-person-gear">Project Expert</TH>}
                    <TH icon="bi-arrow-repeat">FollowUp</TH>
                    <TH icon="bi-chat-text">Remarks</TH>
                    <TH icon="bi-gear" className="th-action">Action</TH>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((r, i) => {
                    const od = isOverdue(r);
                    const final = FINAL_STAGES.includes(r.currentStage);
                    const lm = metaFor(r.currentStage);
                    const lastRemark = (r.remark || "").split("\n")[0];
                    const phone = String(r.customerNumber || "").replace(/\D/g, "");
                    return (
                      <tr key={r.uniqueId} data-lead-id={r.uniqueId} className={od ? "urgent-visit-row" : ""} style={{ animationDelay: `${i * 0.02}s` }}>
                        <td><span className="row-number">{i + 1}</span></td>
                        <td>
                          <span className="id-badge" style={{ background: "linear-gradient(135deg,#ede9fe 0%,#ddd6fe 100%)", color: "#5b21b6" }}>
                            {r.uniqueId}
                          </span>
                        </td>
                        <td><span className="customer-name">{r.customerName || "-"}</span></td>
                        <td>
                          <div style={{ display: "inline-flex", alignItems: "center" }}>
                            <a href={`tel:${r.customerNumber}`} className="contact-link">
                              <i className="bi bi-telephone-fill"></i>
                              {r.customerNumber || "-"}
                            </a>
                            {phone && (
                              <button
                                type="button"
                                className="wa-icon-btn"
                                title="Send WhatsApp"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setWaLead(r);
                                }}
                              >
                                <i className="bi bi-whatsapp"></i>
                              </button>
                            )}
                          </div>
                        </td>
                        <td><span className="interest-tag">{r.interestedIn || "-"}</span></td>
                        <td><span className="project-name">{r.project || "-"}</span></td>
                        <td><SourceBadge source={r.leadSource} /></td>
                        {(!stage || isAdmin) && <td><StageBadge stage={r.currentStage} /></td>}
                        <td><StatusBadge status={r.subStatus} /></td>
                        <td>
                          <span className={`planned-badge ${od ? "urgent-badge" : ""}`}>
                            <i className="bi bi-calendar-event"></i>
                            {final ? "-" : r.nextFollowDate || "-"}
                          </span>
                        </td>
                        {isAdmin && <td><DoerBadge name={r.doerName} email={r.doerEmail} /></td>}
                        {stage !== "Lead Qualification" && (
                          <td>{r.expertName ? <DoerBadge name={r.expertName} email={r.expertEmail} /> : <span style={{ color: "#94a3b8" }}>-</span>}</td>
                        )}
                        <td><span className="followup-count">{r.followCount || 0}</span></td>
                        <td>
                          <span className="remarks-text nbd-ellipsis" title={r.remark}>{lastRemark || "-"}</span>
                        </td>
                        <td className="action-cell">
                          <div style={{ display: "inline-flex", gap: 6 }}>
                            <button className="action-btn" title="View" onClick={() => setViewLead(r)} style={{ background: "linear-gradient(135deg,#64748b 0%,#475569 100%)" }}>
                              <i className="bi bi-eye"></i>
                            </button>
                            {!final && (
                              <button className="action-btn" title="Update" onClick={() => setUpdateLead(r)} style={{ background: lm.grad }}>
                                <i className="bi bi-pencil-square"></i>
                              </button>
                            )}
                            {!final && r.currentStage !== "Lead Qualification" && !isExpertOnlyFor(user, r) && (
                              <button className="action-btn" title="Move back one step" onClick={() => setBackLead(r)} style={{ background: "linear-gradient(135deg,#94a3b8 0%,#64748b 100%)" }}>
                                <i className="bi bi-arrow-counterclockwise"></i>
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="table-footer">
              <div className="footer-info">
                <i className="bi bi-info-circle" style={{ color: m.color }}></i>
                Showing <strong>{filtered.length}</strong> of <strong>{rows.length}</strong> record{filtered.length !== 1 ? "s" : ""}
              </div>
              <div className="footer-actions">
                {active && (
                  <button className="clear-filter-btn" onClick={clearFilters} style={{ background: "linear-gradient(135deg,#ef4444 0%,#dc2626 100%)" }}>
                    <i className="bi bi-x-circle"></i>Clear Filter
                  </button>
                )}
                <button className="refresh-btn" onClick={load}>
                  <i className="bi bi-arrow-clockwise"></i>Refresh
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {updateLead && (
        <UpdateModal lead={updateLead} projects={projects} doers={doers} isAdmin={isAdmin} advisorOnly={isAdvisorOnlyFor(user, updateLead)} onClose={() => setUpdateLead(null)} onSaved={afterSave} />
      )}
      {viewLead && (
        <ViewModal
          lead={viewLead}
          isAdmin={isAdmin}
          onClose={() => setViewLead(null)}
          onUpdate={() => {
            setUpdateLead(viewLead);
            setViewLead(null);
          }}
        />
      )}
      {backLead && <MoveBackModal lead={backLead} onClose={() => setBackLead(null)} onSaved={afterSave} />}
      {waLead && <WhatsAppModal key={waLead.uniqueId} isOpen onClose={() => setWaLead(null)} lead={waLead} />}
    </TablePageFrame>
  );
}