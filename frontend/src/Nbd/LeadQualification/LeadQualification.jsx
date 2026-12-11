// Lead Qualified Form — React version of the Apps Script "Dashboard" (mode=dashboard).
// The logged-in CRM user is used directly (no separate Apps Script login).
// Every read/write goes through /api/lead-qualification → Apps Script doPost,
// which runs the same Code.gs functions as before.
// Lead Qualified Form — React version of the Apps Script "Dashboard" (mode=dashboard).
// The logged-in CRM user is used directly (no separate Apps Script login).
// Every read/write goes through /api/lead-qualification → Apps Script doPost,
// which runs the same Code.gs functions as before.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "react-toastify";
import Layout from "../../components/Layout";
import { callLQ } from "../../services/leadQualificationApi";
import {
  ActionModal,
  AiPanel,
  AssignModal,
  DuplicateModal,
  EditModal,
  ReminderPanel,
  SyncModal,
  WaPopup,
} from "./LqModals";
import {
  HIGHLIGHTS,
  bucketLeads,
  followCountClass,
  formatActualDate,
  formatDate,
  getAvatarColor,
  getBdmName,
  getInitials,
  getTimeAgo,
  parsePlannedDate,
  playReminderSound,
  todayInputValue,
} from "./lqUtils";
import "../../assets/styles/LeadQualification.css";

const EMPTY_FILTERS = { fromDate: "", toDate: "", fc: "ALL", bdm: "ALL" };

function applyFilters(leads, f, search) {
  let out = leads.slice();

  if (f.fromDate || f.toDate) {
    const fd = f.fromDate ? new Date(f.fromDate) : null;
    const td = f.toDate ? new Date(f.toDate) : null;
    if (fd) fd.setHours(0, 0, 0, 0);
    if (td) td.setHours(23, 59, 59, 999);
    out = out.filter((l) => {
      const ld = parsePlannedDate(l.plannedDate);
      if (!ld) return false;
      if (fd && ld < fd) return false;
      if (td && ld > td) return false;
      return true;
    });
  }

  const s = search.trim().toLowerCase();
  if (s) {
    out = out.filter((l) =>
      [l.customerName, l.uniqueId, l.customerContact, l.interestedIn, l.leadGeneratedBy]
        .some((v) => String(v || "").toLowerCase().includes(s)),
    );
  }

  if (f.fc !== "ALL") {
    out = out.filter((l) => {
      const fc = parseInt(l.followCount, 10) || 0;
      return f.fc === "5PLUS" ? fc >= 5 : fc === parseInt(f.fc, 10);
    });
  }

  if (f.bdm !== "ALL") {
    out = out.filter((l) => {
      const doer = String(l.doer || "").trim();
      return f.bdm === "UNASSIGNED" ? doer === "" : doer === f.bdm;
    });
  }
  return out;
}

function sortLeads(leads) {
  return leads.slice().sort((a, b) => {
    const da = parsePlannedDate(a.plannedDate);
    const db = parsePlannedDate(b.plannedDate);
    const ta = da ? da.getTime() : Infinity;
    const tb = db ? db.getTime() : Infinity;
    if (ta !== tb) return ta - tb;
    return (parseInt(a.followCount, 10) || 0) - (parseInt(b.followCount, 10) || 0);
  });
}

function ReminderToast({ message, onOpen, closeToast }) {
  return (
    <div className="lq-toast-body" onClick={() => { closeToast?.(); onOpen(); }}>
      <div style={{ fontWeight: 600 }}>{message}</div>
      <div className="lq-tiny">Click to view all reminders</div>
    </div>
  );
}

function CustomReminderToast({ reminder, onOpen, onDismiss, closeToast }) {
  return (
    <div className="lq-toast-body" onClick={() => { closeToast?.(); onOpen(reminder.uniqueId); }}>
      <div className="lq-rem-top">
        <strong>⏰ Reminder!</strong>
        <button className="lq-toast-x" onClick={(e) => { e.stopPropagation(); closeToast?.(); onDismiss(reminder.reminderId); }}>
          <i className="bi bi-x"></i>
        </button>
      </div>
      <div style={{ fontWeight: 600 }}>{reminder.customerName || "-"}</div>
      <div className="lq-tiny">{reminder.customerContact || ""} • {reminder.uniqueId || ""}</div>
      {reminder.reminderNote && <div className="lq-toast-note">{reminder.reminderNote}</div>}
      <div className="lq-tiny">Click to take action</div>
    </div>
  );
}

function SwapToast({ s }) {
  return (
    <div>
      <div style={{ fontWeight: 700 }}><i className="bi bi-arrow-left-right"></i> BDM Reassigned!</div>
      <div style={{ fontSize: 13 }}>
        <strong>{s.uniqueId}</strong>{s.customerName ? ` (${s.customerName})` : ""}
        <br />Reassigned: <strong>{s.fromDoer}</strong> → <strong>{s.toDoer}</strong>
      </div>
      <div className="lq-tiny">No Connection Yet — BDM rotated automatically</div>
    </div>
  );
}

export default function LeadQualification() {
  const [me, setMe] = useState(null);
  const [leads, setLeads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [search, setSearch] = useState("");
  const [cross, setCross] = useState(null); // { leads, otherCount } when a phone search spans other BDMs

  const [projects, setProjects] = useState(null);
  const [bdmList, setBdmList] = useState(null);
  const [userNames, setUserNames] = useState({});

  const [actionLead, setActionLead] = useState(null);
  const [waLead, setWaLead] = useState(null);
  const [waStatus, setWaStatus] = useState(""); // status chosen in the Action modal, if opened from there
  const [assignLead, setAssignLead] = useState(null);
  const [dupLead, setDupLead] = useState(null);
  const [editLead, setEditLead] = useState(null);
  const [showSync, setShowSync] = useState(false);
  const [showReminders, setShowReminders] = useState(false);
  const [showAi, setShowAi] = useState(false);

  const [tick, setTick] = useState(0);
  const [bannerHidden, setBannerHidden] = useState(false);
  const notifiedRef = useRef({});
  const customRemindersRef = useRef([]);
  const leadsRef = useRef([]);
  leadsRef.current = leads;

  const isAdmin = !!me?.isAdmin;

  // ─── Data ───
  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [user, rows] = await Promise.all([callLQ("me"), callLQ("getLeadDataForUser")]);
      setMe(user);
      setLeads(rows || []);
      setCross(null);
      if (user?.isAdmin) {
        callLQ("getUserNameMap").then((m) => setUserNames(m || {})).catch(() => {});
      }
    } catch (e) {
      setError(e.message);
    }
    setLoading(false);
  }, []);

  const checkSwapNotifications = useCallback(async () => {
    try {
      const r = await callLQ("getUnseenSwapNotifications");
      const notifs = r?.notifications || [];
      notifs.forEach((n, i) => {
        setTimeout(() => toast.info(<SwapToast s={n} />, { autoClose: 8000, icon: false }), i * 1200);
      });
      if (r?.rows?.length) callLQ("markSwapNotificationsSeen", r.rows).catch(() => {});
    } catch {
      // ignore, same as the old dashboard
    }
  }, []);

  const openActionById = useCallback((uid) => {
    const lead = leadsRef.current.find((l) => l.uniqueId === uid);
    if (!lead) return toast.error("Lead not found");
    setActionLead(lead);
  }, []);

  const dismissCustomReminder = useCallback((id) => {
    callLQ("dismissReminder", id)
      .then((r) => {
        if (r?.success) customRemindersRef.current = customRemindersRef.current.filter((x) => x.reminderId !== id);
      })
      .catch(() => {});
  }, []);

  const checkCustomReminders = useCallback(() => {
    const now = Date.now();
    customRemindersRef.current.forEach((rem) => {
      if (!rem.reminderDateTimeISO) return;
      const diffMin = Math.round((new Date(rem.reminderDateTimeISO).getTime() - now) / 60000);
      const key = "custom_" + rem.reminderId;
      if (diffMin <= 0 && diffMin > -5 && !notifiedRef.current[key]) {
        notifiedRef.current[key] = true;
        playReminderSound("custom");
        toast.warn(
          <CustomReminderToast reminder={rem} onOpen={openActionById} onDismiss={dismissCustomReminder} />,
          { autoClose: 30000, closeButton: false, icon: false, closeOnClick: false },
        );
      }
    });
  }, [openActionById, dismissCustomReminder]);

  const loadActiveReminders = useCallback(() => {
    callLQ("getActiveReminders")
      .then((list) => {
        customRemindersRef.current = list || [];
        checkCustomReminders();
      })
      .catch(() => {});
  }, [checkCustomReminders]);

  useEffect(() => {
    loadData().then(() => {
      loadActiveReminders();
      setTimeout(checkSwapNotifications, 1500);
    });
    const id = setInterval(() => setTick((t) => t + 1), 60000);
    return () => clearInterval(id);
  }, [loadData, loadActiveReminders, checkSwapNotifications]);

  // ─── Follow-up reminders (planned date) ───
  const buckets = useMemo(() => bucketLeads(leads), [leads, tick]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const show = (items, level, sound, prefix) => {
      items.forEach((item) => {
        const key = item.lead.uniqueId + "_" + level;
        if (notifiedRef.current[key]) return;
        notifiedRef.current[key] = true;
        if (sound) playReminderSound(sound);
        const mins = level === "critical" ? Math.max(0, item.diffMin) : item.diffMin;
        toast(
          <ReminderToast message={`${prefix} ${item.lead.customerName} - Due in ${mins} min${level === "critical" ? "!" : ""}`}
            onOpen={() => setShowReminders(true)} />,
          { autoClose: 8000, className: `lq-toast-${level}` },
        );
      });
    };
    show(buckets.critical, "critical", "critical", "🔴");
    show(buckets.urgent, "urgent", "urgent", "🟡");
    show(buckets.soon, "soon", "normal", "🟠");
    show(buckets.upcoming, "upcoming", null, "🔵");
    checkCustomReminders();
  }, [buckets, checkCustomReminders]);

  // ─── Cross-BDM phone search (non-admin, 6+ digits) ───
  useEffect(() => {
    const digits = search.replace(/\D/g, "");
    if (isAdmin || digits.length < 6) {
      setCross(null);
      return;
    }
    let cancelled = false;
    const t = setTimeout(async () => {
      try {
        const r = await callLQ("searchLeadByContact", digits);
        if (cancelled) return;
        const found = r?.leads || [];
        setCross({ leads: found, otherCount: found.filter((l) => !l.isOwnLead).length });
      } catch {
        if (!cancelled) setCross(null);
      }
    }, 400);
    return () => { cancelled = true; clearTimeout(t); };
  }, [search, isAdmin]);

  // ─── Rows ───
  const rows = useMemo(
    () => sortLeads(cross ? cross.leads : applyFilters(leads, filters, search)),
    [cross, leads, filters, search],
  );
  const duplicateCount = rows.filter((l) => l.isDuplicate).length;

  const doerOptions = useMemo(() => {
    const counts = {};
    let unassigned = 0;
    leads.forEach((l) => {
      const d = String(l.doer || "").trim();
      if (d) counts[d] = (counts[d] || 0) + 1;
      else unassigned++;
    });
    return { counts, unassigned, names: Object.keys(counts).sort() };
  }, [leads]);

  const setFilter = (k, v) => setFilters((f) => ({ ...f, [k]: v }));
  const filterToday = () => setFilters((f) => ({ ...f, fromDate: todayInputValue(), toDate: todayInputValue() }));
  const clearFilters = () => { setFilters(EMPTY_FILTERS); setSearch(""); setCross(null); };

  // ─── Row actions ───
  const loadProjects = useCallback(() => {
    if (projects && projects.length) return;
    callLQ("getProjects").then((p) => setProjects(p || [])).catch(() => setProjects([]));
  }, [projects]);

  const openAction = (lead) => { loadProjects(); setActionLead(lead); };

  const openAssign = (lead) => {
    setAssignLead(lead);
    if (!bdmList) callLQ("getActiveBDMList").then((l) => setBdmList(l || [])).catch(() => { setBdmList([]); toast.error("Failed to load BDM list"); });
  };

  const changeHighlight = async (lead, color) => {
    try {
      const res = await callLQ("setLeadHighlight", { uniqueId: lead.uniqueId, highlight: color });
      if (res?.success) {
        const patch = (l) => (l.uniqueId === lead.uniqueId ? { ...l, highlight: color } : l);
        setLeads((ls) => ls.map(patch));
        setCross((c) => (c ? { ...c, leads: c.leads.map(patch) } : c));
        toast.success("Highlight updated");
      } else toast.error(res?.message || "Failed to update highlight");
    } catch (e) {
      toast.error("Error: " + e.message);
    }
  };

  const afterSave = () => {
    setActionLead(null);
    loadData();
    setTimeout(checkSwapNotifications, 1500);
  };

  // ─── Banner text ───
  let banner = null;
  if (buckets.total > 0) {
    const { overdue, critical, urgent, soon, upcoming, later, total } = buckets;
    if (overdue.length || critical.length) {
      let t = "";
      if (overdue.length) t += `⚠️ ${overdue.length} overdue follow-up${overdue.length > 1 ? "s" : ""}! `;
      if (critical.length) t += `🔴 ${critical.length} due in 5 minutes or less!`;
      banner = { cls: "critical", icon: "bi-exclamation-triangle-fill", text: `${t} (${total} total today)` };
    } else if (urgent.length) {
      banner = { cls: "urgent", icon: "bi-bell-fill", text: `🟡 ${urgent.length} follow-up${urgent.length > 1 ? "s" : ""} due in 10 minutes! (${total} total today)` };
    } else if (soon.length) {
      banner = { cls: "warning", icon: "bi-clock", text: `🟠 ${soon.length} follow-up${soon.length > 1 ? "s" : ""} due within 30 minutes (${total} total today)` };
    } else if (upcoming.length) {
      banner = { cls: "info", icon: "bi-clock", text: `🔵 ${upcoming.length} follow-up${upcoming.length > 1 ? "s" : ""} due within 1 hour (${total} total today)` };
    } else {
      banner = { cls: "info", icon: "bi-calendar-check", text: `📋 ${later.length} follow-up${later.length > 1 ? "s" : ""} scheduled for today` };
    }
  }

  return (
    <Layout breadcrumbs={[{ name: "NBD IN", path: "/nbd-in" }, { name: "Lead Qualified Form", path: "/nbd-in/lead-qualification" }]}>
      <div className="lq-page">
        {/* Header bar */}
        <div className="lq-topbar">
          <div>
            <h2 className="lq-title">Lead Follow-ups</h2>
            <div className="lq-sub">{me ? `Logged in: ${me.username}${me.role ? ` (${me.role})` : ""}` : "Follow-Up Management System"}</div>
          </div>
          <div className="lq-top-actions">
            <button className="lq-btn lq-btn-ghost lq-bell" onClick={() => setShowReminders(true)} title="Reminders">
              <i className="bi bi-bell"></i>
              {buckets.total > 0 && <span className="lq-badge-count">{buckets.total > 9 ? "9+" : buckets.total}</span>}
            </button>
            <button className="lq-btn lq-btn-sync" onClick={() => setShowSync(true)}>
              <i className="bi bi-arrow-repeat"></i> Sync FMS
            </button>
            <button className="lq-btn lq-btn-ghost" onClick={loadData} disabled={loading}>
              <i className={`bi bi-arrow-clockwise ${loading ? "lq-spin" : ""}`}></i> Refresh
            </button>
          </div>
        </div>

        {banner && !bannerHidden && (
          <div className={`lq-banner lq-banner-${banner.cls}`}>
            <i className={`bi ${banner.icon}`}></i>
            <span>{banner.text}</span>
            <button className="lq-banner-btn" onClick={() => setShowReminders(true)}><i className="bi bi-eye"></i> View</button>
            <button className="lq-banner-x" onClick={() => setBannerHidden(true)}><i className="bi bi-x"></i></button>
          </div>
        )}

        {/* Filters */}
        <div className="lq-filters">
          <label className="lq-filter">
            <span><i className="bi bi-calendar"></i> From Date</span>
            <input type="date" className="lq-input" value={filters.fromDate} onChange={(e) => setFilter("fromDate", e.target.value)} />
          </label>
          <label className="lq-filter">
            <span><i className="bi bi-calendar-event"></i> To Date</span>
            <input type="date" className="lq-input" value={filters.toDate} onChange={(e) => setFilter("toDate", e.target.value)} />
          </label>
          <label className="lq-filter">
            <span><i className="bi bi-repeat"></i> Follow-ups</span>
            <select className="lq-input" value={filters.fc} onChange={(e) => setFilter("fc", e.target.value)}>
              <option value="ALL">All</option>
              {["0", "1", "2", "3", "4"].map((n) => <option key={n} value={n}>{n}</option>)}
              <option value="5PLUS">5+</option>
            </select>
          </label>
          {isAdmin && (
            <label className="lq-filter">
              <span><i className="bi bi-person-gear"></i> Doer</span>
              <select className="lq-input" value={filters.bdm} onChange={(e) => setFilter("bdm", e.target.value)}>
                <option value="ALL">All BDMs ({leads.length})</option>
                <option value="UNASSIGNED">Unassigned ({doerOptions.unassigned})</option>
                {doerOptions.names.map((d) => (
                  <option key={d} value={d}>
                    {(userNames[d.toLowerCase()] ? `${d} - ${userNames[d.toLowerCase()]}` : d)} ({doerOptions.counts[d]})
                  </option>
                ))}
              </select>
            </label>
          )}
          <div className="lq-filter-btns">
            <button className="lq-btn lq-btn-today" onClick={filterToday}><i className="bi bi-calendar-day"></i> Today</button>
            <button className="lq-btn lq-btn-secondary" onClick={clearFilters}><i className="bi bi-x-lg"></i> Clear</button>
          </div>
        </div>

        {/* Table */}
        <div className="lq-table-card">
          <div className="lq-table-head">
            <div className="lq-table-title">
              <span className="lq-count">{rows.length} leads</span>
              {duplicateCount > 0 && <span className="lq-dup-count"><i className="bi bi-files"></i> {duplicateCount} duplicates</span>}
            </div>
            <div className="lq-search">
              <i className="bi bi-search"></i>
              <input placeholder="Search leads..." value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
          </div>

          {cross && cross.leads.length > 0 && (
            <div className="lq-cross-notice">
              <i className="bi bi-info-circle"></i>
              <span>
                {cross.leads.length} lead{cross.leads.length > 1 ? "s" : ""} found for this number.
                {cross.otherCount > 0 && <> {cross.otherCount} assigned to another BDM — <strong>view only</strong>.</>}
              </span>
            </div>
          )}

          {loading && leads.length === 0 ? (
            <div className="lq-center lq-pad">
              <div className="lq-spinner"></div>
              <div className="lq-muted">Loading leads...</div>
            </div>
          ) : error ? (
            <div className="lq-center lq-pad">
              <i className="bi bi-exclamation-octagon lq-big-icon" style={{ color: "#ef4444" }}></i>
              <h3>Failed to load data</h3>
              <p className="lq-muted">{error}</p>
              <button className="lq-btn lq-btn-secondary" onClick={loadData}><i className="bi bi-arrow-clockwise"></i> Try Again</button>
            </div>
          ) : rows.length === 0 ? (
            <div className="lq-center lq-pad">
              <i className="bi bi-inbox lq-big-icon" style={{ color: "#94a3b8" }}></i>
              <h3>No leads found</h3>
              <p className="lq-muted">There are no pending leads matching your criteria. All leads might be completed or try adjusting the date filter.</p>
            </div>
          ) : (
            <>
              <div className="lq-table-wrap">
                <table className="lq-table">
                  <thead>
                    <tr>
                      <th>Customer</th>
                      <th>Contact</th>
                      <th>Interested In</th>
                      <th>Lead Remark</th>
                      <th>Lead Generated By</th>
                      <th>Lead Source</th>
                      <th>Follow Up Count</th>
                      <th>Planned Date</th>
                      <th>Last Call</th>
                      {isAdmin && <th>Doer</th>}
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((l) => {
                      const isOwner = l.isOwnLead === undefined ? true : !!l.isOwnLead;
                      const hl = String(l.highlight || "NONE").toUpperCase();
                      const lockTitle = isOwner ? undefined : `Only ${l.doer || "assigned BDM"} can take action`;
                      const cls = [l.isDuplicate && "duplicate-row", !isOwner && "other-bdm-row", hl !== "NONE" && `hl-${hl}`]
                        .filter(Boolean).join(" ");
                      return (
                        <tr key={l.uniqueId} className={cls}>
                          <td>
                            <div className="lq-customer">
                              <div className={`lq-avatar ${getAvatarColor(l.customerName)}`}>{getInitials(l.customerName)}</div>
                              <div>
                                <div className="lq-cust-name">
                                  {l.customerName || "-"}
                                  {l.isDuplicate && (
                                    <button className="lq-dup-badge" onClick={() => setDupLead(l)} title="Click to review duplicate">
                                      <i className="bi bi-files"></i> Duplicate
                                    </button>
                                  )}
                                  <button className="lq-edit-inline" onClick={() => setEditLead(l)} title="Edit name/contact" disabled={!isOwner}>
                                    <i className="bi bi-pencil"></i>
                                  </button>
                                  {!isOwner && l.doer && <span className="lq-other-bdm"><i className="bi bi-person"></i> {l.doer}</span>}
                                </div>
                                <div className="lq-cust-id">{l.uniqueId || "-"}</div>
                              </div>
                            </div>
                          </td>
                          <td>
                            <div className="lq-contact">
                              <span><i className="bi bi-telephone"></i> {l.customerContact || "-"}</span>
                              {l.customerContact && l.customerContact !== "-" && (
                                <button className="lq-wa-btn" onClick={() => { setWaStatus(""); setWaLead(l); }}
                                  title={"WhatsApp " + String(l.customerName || "").split(" ")[0]}>
                                  <i className="bi bi-whatsapp"></i>
                                </button>
                              )}
                            </div>
                          </td>
                          <td><span className="lq-interest">{l.interestedIn || "-"}</span></td>
                          <td className="lq-remark-cell">{l.leadRemark || "-"}</td>
                          <td className="lq-genby-cell"><span className="lq-genby" title={l.leadGeneratedBy || ""}><i className="bi bi-person"></i> {l.leadGeneratedBy || "-"}</span></td>
                          <td>
                            <div className="lq-gen-name">{l.leadGenName || "-"}</div>
                            <div className="lq-cust-id">{l.leadGenNumber || "-"}</div>
                          </td>
                          <td><span className={`lq-fc ${followCountClass(l.followCount)}`}>{parseInt(l.followCount, 10) || 0}</span></td>
                          <td className="lq-nowrap"><i className="bi bi-calendar-event lq-muted"></i> {formatDate(l.plannedDate)}</td>
                          <td>
                            {l.actualDate ? (
                              <div>
                                <div className="lq-nowrap"><i className="bi bi-telephone-fill" style={{ color: "#10b981" }}></i> {formatActualDate(l.actualDate)}</div>
                                <div className="lq-tiny" style={{ paddingLeft: 20 }}>{getTimeAgo(l.actualDate)}</div>
                              </div>
                            ) : (
                              <span className="lq-tiny"><i className="bi bi-telephone-x"></i> No call yet</span>
                            )}
                          </td>
                          {isAdmin && (
                            <td>{l.doer ? <span className="lq-doer">{l.doer}</span> : <span className="lq-muted">—</span>}</td>
                          )}
                          <td>
                            <div className="lq-actions">
                              <button className="lq-btn lq-btn-primary lq-btn-sm" disabled={!isOwner} title={lockTitle} onClick={() => openAction(l)}>
                                <i className="bi bi-pencil-square"></i> Action
                              </button>
                              <button className="lq-btn lq-btn-assign lq-btn-sm" disabled={!isOwner} title={lockTitle} onClick={() => openAssign(l)}>
                                <i className="bi bi-person-plus"></i> {l.doer ? "Reassign" : "Assign"}
                              </button>
                              <select className="lq-hl-select" value={hl} disabled={!isOwner} onChange={(e) => changeHighlight(l, e.target.value)}>
                                {HIGHLIGHTS.map((c) => (
                                  <option key={c} value={c}>{c === "NONE" ? "No Highlight" : c[0] + c.slice(1).toLowerCase()}</option>
                                ))}
                              </select>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div className="lq-table-foot">
                Showing <strong>{rows.length}</strong> of <strong>{leads.length}</strong> leads
              </div>
            </>
          )}
        </div>

        {/* AI button */}
        <button className="lq-ai-fab" onClick={() => setShowAi((v) => !v)} title="AI Lead Assistant">
          <i className="bi bi-stars"></i>
        </button>
      </div>

      {actionLead && (
        <ActionModal lead={actionLead} projects={projects} onClose={() => setActionLead(null)} onSaved={afterSave}
          onOpenWa={(l, st) => { setWaStatus(st || ""); setWaLead(l); }} />
      )}
      {waLead && <WaPopup key={waLead.uniqueId + waStatus} lead={waLead} status={waStatus} bdmName={getBdmName(me?.username)} onClose={() => setWaLead(null)} />}
      {assignLead && (
        <AssignModal key={bdmList ? "ready" : "loading"} lead={assignLead} bdmList={bdmList} onClose={() => setAssignLead(null)}
          onAssigned={() => { setAssignLead(null); loadData(); }} />
      )}
      {dupLead && <DuplicateModal lead={dupLead} onClose={() => setDupLead(null)} onDone={() => { setDupLead(null); loadData(); }} />}
      {editLead && <EditModal lead={editLead} onClose={() => setEditLead(null)} onSaved={() => { setEditLead(null); loadData(); }} />}
      {showSync && <SyncModal onClose={() => setShowSync(false)} onSynced={loadData} />}
      {showReminders && <ReminderPanel buckets={buckets} onClose={() => setShowReminders(false)} onOpenLead={(uid) => { loadProjects(); openActionById(uid); }} />}
      {showAi && <AiPanel leads={leads} onClose={() => setShowAi(false)} />}
    </Layout>
  );
}