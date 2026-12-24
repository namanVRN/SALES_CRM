import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import Layout from "../components/Layout";
import { fetchPcPending } from "../services/pcApi";
import "../assets/styles/PcPending.css";

const NONE = "__none__"; // doer / FSR is empty
const DAY = 1440; // minutes

const TEAMS = [
  { key: "all", label: "All" },
  { key: "bdm", label: "BDM" },
  { key: "fsr", label: "FSR" },
  { key: "cp", label: "CP Team" },
];

const AGE_FILTERS = [
  { key: "all", label: "Age: All" },
  { key: "lt1h", label: "Less than 1 hr", test: (m) => m < 60 },
  { key: "1to10h", label: "1 to 10 hrs", test: (m) => m >= 60 && m < 600 },
  { key: "10to24h", label: "10 to 24 hrs", test: (m) => m >= 600 && m < DAY },
  { key: "today", label: "Less than 24 hrs", test: (m) => m < DAY },
  { key: "1d", label: "More than 1 day", test: (m) => m >= DAY },
  { key: "3d", label: "More than 3 days", test: (m) => m >= 3 * DAY },
  { key: "7d", label: "More than 7 days", test: (m) => m >= 7 * DAY },
];

const FOLLOW_FILTERS = ["all", "0", "1", "2", "3", "4", "5+"];
const matchesFollow = (count, f) => f === "all" || (f === "5+" ? count >= 5 : count === Number(f));
const followClass = (c) =>
  c >= 5 ? "pc-fc-high" : c >= 3 ? "pc-fc-mid" : c >= 1 ? "pc-fc-low" : "pc-fc-zero";

// Stages that are never an FSR's job
const NOT_FSR_STAGES = ["lead_qualification", "followup"];

// Which team owns a row
//   BDM -> NBD Lead Qualification + every pending stage in the NBD sheet
//   FSR -> NBD sheet: Site Visit, After Visit, Meeting (not Lead Qualification / Follow-up)
//   CP  -> Channel Partner sheets (Lead Qualification + all stages, whole team together)
const inTeam = (r, t) => {
  if (t === "bdm") return r.source === "NBD";
  if (t === "fsr") return r.source === "NBD" && !NOT_FSR_STAGES.includes(r.stageKey);
  if (t === "cp") return r.source === "CP";
  return true;
};

const matchesPerson = (r, t, p) => {
  if (p === "all" || (t !== "bdm" && t !== "fsr")) return true;
  if (p === NONE) return !r[t];
  return r[t] === p;
};

const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

function fmtPending(min) {
  const d = Math.floor(min / DAY);
  const h = Math.floor((min % DAY) / 60);
  const m = min % 60;
  if (d) return `${plural(d, "day")} ${plural(h, "hr")}`;
  if (h) return `${plural(h, "hr")} ${m} min`;
  return `${m} min`;
}

function splitPlanned(raw, hasTime) {
  const s = String(raw || "")
    .replace("T", " ")
    .trim();
  const i = s.indexOf(" ");
  if (!hasTime || i < 0) return { date: s.split(" ")[0], time: "" };
  return { date: s.slice(0, i), time: s.slice(i + 1) };
}

// Planned date as an IST calendar day "yyyy-mm-dd" (same format as <input type="date">)
const IST_MS = 330 * 60 * 1000;
// "dd/mm/yyyy ..." -> "yyyy-mm-dd"
const dmyToIso = (raw) => {
  const m = String(raw || "").match(/^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4})/);
  return m ? `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}` : "";
};
// Date used by the date-range filter: Lead Qualification -> lead created date, others -> planned date
const plannedDay = (r) => {
  if (r.delayFrom === "created") return dmyToIso(r.createdRaw);
  return r.dueAt ? new Date(new Date(r.dueAt).getTime() + IST_MS).toISOString().slice(0, 10) : "";
};

const severity = (min) => (min >= 3 * DAY ? "pc-sev-red" : min >= DAY ? "pc-sev-orange" : "pc-sev-yellow");

const STAGE_ICONS = {
  lead_qualification: "bi-clipboard-check",
  followup: "bi-telephone-outbound",
  site_visit: "bi-geo-alt-fill",
  after_visit: "bi-arrow-repeat",
  meeting: "bi-people-fill",
};

// ---------- CSV export (opens in Excel) ----------
const csvCell = (v) => {
  const t = String(v ?? "");
  return /[",\r\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
};

function downloadCsv(filename, header, rows) {
  const lines = [header, ...rows].map((r) => r.map(csvCell).join(","));
  // BOM so Excel reads Hindi / special characters correctly
  const blob = new Blob(["\uFEFF" + lines.join("\r\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function PcPendingDashboard() {
  const [team, setTeam] = useState("all");
  const [person, setPerson] = useState("all");
  const [stage, setStage] = useState("all");
  const [age, setAge] = useState("all");
  const [search, setSearch] = useState("");
  const [followFilter, setFollowFilter] = useState("all");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [showFilters, setShowFilters] = useState(true);

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["pc-pending"],
    queryFn: fetchPcPending,
    refetchInterval: 5 * 60 * 1000, // auto refresh every 5 minutes
    staleTime: 60 * 1000,
  });

  const rows = useMemo(() => data?.data || [], [data]);
  const stages = data?.stages || [];

  // code -> "Name (CODE)"
  const nameOf = useMemo(() => {
    const map = {};
    [...(data?.teams?.bdm || []), ...(data?.teams?.fsr || [])].forEach((u) => {
      map[u.code] = u.name && u.name !== u.code ? `${u.name} (${u.code})` : u.code;
    });
    return (code) => (code ? map[code] || code : "");
  }, [data]);

  // People in the dropdown: from the USERS sheet + any extra codes found in the data
  // (e.g. "Varun Sir" also does his own site visits)
  const people = useMemo(() => {
    const build = (list, field, t) => {
      const codes = new Set((list || []).map((u) => u.code));
      rows.forEach((r) => inTeam(r, t) && r[field] && codes.add(r[field]));
      return [...codes];
    };
    return {
      bdm: build(data?.teams?.bdm, "bdm", "bdm"),
      fsr: build(data?.teams?.fsr, "fsr", "fsr"),
    };
  }, [data, rows]);

  // Stage / age / search filters (everything except team and person)
  const baseFiltered = useMemo(() => {
    const ageTest = AGE_FILTERS.find((a) => a.key === age)?.test;
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (stage !== "all" && r.stageKey !== stage) return false;
      if (ageTest && !ageTest(r.pendingMinutes)) return false;
      if (!matchesFollow(r.followCount || 0, followFilter)) return false;
      if (fromDate || toDate) {
        const day = plannedDay(r);
        if (fromDate && day < fromDate) return false;
        if (toDate && day > toDate) return false;
      }
      if (
        q &&
        !`${r.leadId} ${r.customerName} ${r.contact || ""} ${r.project} ${r.leadGenName || ""} ${r.leadSource || ""}`
          .toLowerCase()
          .includes(q)
      )
        return false;
      return true;
    });
  }, [rows, stage, age, search, followFilter, fromDate, toDate]);

  const filtered = useMemo(
    () => baseFiltered.filter((r) => inTeam(r, team) && matchesPerson(r, team, person)),
    [baseFiltered, team, person],
  );

  const stats = useMemo(
    () => ({
      total: filtered.length,
      today: filtered.filter((r) => r.pendingMinutes < DAY).length,
      oneDay: filtered.filter((r) => r.pendingMinutes >= DAY && r.pendingMinutes < 3 * DAY).length,
      threeDay: filtered.filter((r) => r.pendingMinutes >= 3 * DAY).length,
    }),
    [filtered],
  );

  const chooseTeam = (t) => {
    setTeam(t);
    setPerson("all");
  };

  const clearFilters = () => {
    setTeam("all");
    setPerson("all");
    setStage("all");
    setAge("all");
    setSearch("");
    setFollowFilter("all");
    setFromDate("");
    setToDate("");
  };

  const hasPersonFilter = team === "bdm" || team === "fsr";

  const colCount = 11; // all columns are always shown, whatever the filter
  const isAnyFilterActive =
    team !== "all" ||
    person !== "all" ||
    stage !== "all" ||
    age !== "all" ||
    followFilter !== "all" ||
    search.trim() !== "" ||
    fromDate !== "" ||
    toDate !== "";

  // Downloads exactly the rows shown in the table (after all filters)
  const exportCsv = () => {
    const header = [
      "#",
      "Unique ID",
      "Customer",
      "Mobile",
      "Project",
      "Lead Generated By",
      "Lead Source",
      "Stage",
      "Team",
      "Follow-ups",
      "Planned / Lead Date",
      "Planned Date",
      "Lead Created",
      "Pending Since",
      "Pending (hours)",
      "BDM / Doer",
      "FSR",
      "Can Contact",
    ];
    const rowsOut = filtered.map((r, i) => {
      const isCp = r.source === "CP";
      const fromCreated = r.delayFrom === "created";
      return [
        i + 1,
        r.leadId,
        r.customerName,
        r.contact || "",
        r.project || "",
        r.leadGenName || "",
        r.leadSource || "",
        r.stage,
        isCp ? "CP Team" : "NBD",
        r.followCount || 0,
        (fromCreated ? r.createdRaw : r.plannedRaw) || "",
        r.plannedRaw || "",
        r.createdRaw || "",
        fmtPending(r.pendingMinutes),
        (r.pendingMinutes / 60).toFixed(1),
        isCp ? "CP Team" : nameOf(r.bdm) || "Not assigned",
        nameOf(r.fsr) || "Not assigned",
        isCp ? r.canContact || "" : "",
      ];
    });
    const now = new Date(Date.now() + 330 * 60 * 1000).toISOString(); // IST
    const stamp = `${now.slice(0, 10)}_${now.slice(11, 13)}${now.slice(14, 16)}`;
    downloadCsv(`PC_Pending_${stamp}.csv`, header, rowsOut);
  };

  return (
    <Layout breadcrumbs={[]}>
      <div className="pc-page">
        <div className="pc-header">
          <h2>
            <i className="bi bi-hourglass-split"></i> Pending Work
          </h2>
          <button
            type="button"
            className="pc-export-btn"
            onClick={exportCsv}
            disabled={isLoading || filtered.length === 0}
            title="Download the rows shown in the table (with current filters) as a CSV file for Excel"
          >
            <i className="bi bi-download"></i> Download CSV ({filtered.length})
          </button>
        </div>

        {/* Summary boxes */}
        <div className="pc-stats">
          <div className="pc-stat pc-stat-total">
            <span>{stats.total}</span>
            <small>Total Pending</small>
          </div>
          <div className="pc-stat pc-stat-yellow">
            <span>{stats.today}</span>
            <small>Less than 24 hrs</small>
          </div>
          <div className="pc-stat pc-stat-orange">
            <span>{stats.oneDay}</span>
            <small>1–3 days</small>
          </div>
          <div className="pc-stat pc-stat-red">
            <span>{stats.threeDay}</span>
            <small>More than 3 days</small>
          </div>
        </div>

        {/* Filters */}
        <div className="pc-filter-section">
          <div className="pc-filter-header">
            <div className="pc-filter-title">
              <i className="bi bi-funnel"></i>
              <span>Filters</span>
              {isAnyFilterActive && <span className="pc-filter-active">Active</span>}
            </div>
            <div className="pc-filter-controls">
              {isAnyFilterActive && (
                <button className="pc-clear-btn" onClick={clearFilters}>
                  <i className="bi bi-x-circle"></i>Clear Filters
                </button>
              )}
              <button className="pc-toggle-btn" onClick={() => setShowFilters((v) => !v)}>
                <i className={`bi bi-chevron-${showFilters ? "up" : "down"}`}></i>
                {showFilters ? "Hide Filters" : "Show Filters"}
              </button>
            </div>
          </div>

          {showFilters && (
            <div className="pc-filter-form">
              <div className="pc-filter-group">
                <label className="pc-filter-label">
                  Search (Unique ID, Name, Mobile, Project or Lead Generator)
                </label>
                <div className="pc-search-wrap">
                  <input
                    type="text"
                    className="pc-input"
                    placeholder="Search by unique ID, customer name, mobile number, project or lead generator..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                  {search && (
                    <button type="button" className="pc-search-clear" onClick={() => setSearch("")}>
                      <i className="bi bi-x-lg"></i>
                    </button>
                  )}
                </div>
              </div>

              <div className="pc-filter-row">
                <div>
                  <label className="pc-filter-label">
                    <i className="bi bi-people-fill"></i> Team
                  </label>
                  <select className="pc-select" value={team} onChange={(e) => chooseTeam(e.target.value)}>
                    {TEAMS.map((t) => (
                      <option key={t.key} value={t.key}>
                        {t.key === "all" ? "All Teams" : t.label}
                      </option>
                    ))}
                  </select>
                </div>

                {hasPersonFilter && (
                  <div>
                    <label className="pc-filter-label">
                      <i className="bi bi-person-fill"></i> {team === "bdm" ? "BDM" : "FSR"}
                    </label>
                    <select className="pc-select" value={person} onChange={(e) => setPerson(e.target.value)}>
                      <option value="all">{team === "bdm" ? "All BDMs" : "All FSRs"}</option>
                      {people[team].map((code) => (
                        <option key={code} value={code}>
                          {nameOf(code)}
                        </option>
                      ))}
                      <option value={NONE}>{team === "fsr" ? "FSR not assigned" : "No doer"}</option>
                    </select>
                  </div>
                )}

                <div>
                  <label className="pc-filter-label">
                    <i className="bi bi-flag-fill"></i> Stage
                  </label>
                  <select className="pc-select" value={stage} onChange={(e) => setStage(e.target.value)}>
                    <option value="all">All Stages</option>
                    {stages
                      .filter((s) => team !== "fsr" || !NOT_FSR_STAGES.includes(s.key))
                      .map((s) => (
                        <option key={s.key} value={s.key}>
                          {s.label}
                        </option>
                      ))}
                  </select>
                </div>

                <div>
                  <label className="pc-filter-label">
                    <i className="bi bi-clock-history"></i> Pending Since
                  </label>
                  <select className="pc-select" value={age} onChange={(e) => setAge(e.target.value)}>
                    {AGE_FILTERS.map((a) => (
                      <option key={a.key} value={a.key}>
                        {a.key === "all" ? "All" : a.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="pc-filter-label">
                    <i className="bi bi-arrow-repeat"></i> Follow-ups
                  </label>
                  <select
                    className="pc-select pc-select-sm"
                    value={followFilter}
                    onChange={(e) => setFollowFilter(e.target.value)}
                  >
                    {FOLLOW_FILTERS.map((f) => (
                      <option key={f} value={f}>
                        {f === "all" ? "All" : f}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="pc-filter-group pc-date-range">
                <label className="pc-filter-label">
                  <i className="bi bi-calendar-range"></i> Planned / Lead Date Range
                </label>
                <div className="pc-date-grid">
                  <div className="pc-date-field">
                    <span>From:</span>
                    <input
                      type="date"
                      className="pc-input pc-date-input"
                      value={fromDate}
                      max={toDate || undefined}
                      onChange={(e) => setFromDate(e.target.value)}
                    />
                  </div>
                  <div className="pc-date-field">
                    <span>To:</span>
                    <input
                      type="date"
                      className="pc-input pc-date-input"
                      value={toDate}
                      min={fromDate || undefined}
                      onChange={(e) => setToDate(e.target.value)}
                    />
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {isError && (
          <div className="alert alert-danger">
            Could not load data: {error?.response?.data?.message || error?.message}
          </div>
        )}

        {data?.warnings?.length > 0 && (
          <div className="alert alert-warning py-2">{data.warnings.join(" · ")}</div>
        )}

        {isLoading ? (
          <div className="pc-loading">
            <div className="spinner-border text-primary" role="status"></div>
            <span>Loading...</span>
          </div>
        ) : (
          <div className="pc-table-section">
            <div className="pc-table-wrapper">
              <table className="pc-modern-table">
                <thead>
                  <tr>
                    <th>
                      <div className="pc-th">#</div>
                    </th>
                    <th>
                      <div className="pc-th">
                        <i className="bi bi-hash"></i> Unique ID
                      </div>
                    </th>
                    <th>
                      <div className="pc-th">
                        <i className="bi bi-person"></i> Customer
                      </div>
                    </th>
                    <th>
                      <div className="pc-th">
                        <i className="bi bi-building"></i> Project
                      </div>
                    </th>
                    <th>
                      <div className="pc-th">
                        <i className="bi bi-megaphone"></i> Lead Generated By
                      </div>
                    </th>
                    <th>
                      <div className="pc-th">
                        <i className="bi bi-flag-fill"></i> Stage
                      </div>
                    </th>
                    <th>
                      <div className="pc-th">
                        <i className="bi bi-arrow-repeat"></i> Follow-ups
                      </div>
                    </th>
                    <th>
                      <div className="pc-th">
                        <i className="bi bi-calendar3"></i> Planned / Lead Date
                      </div>
                    </th>
                    <th>
                      <div className="pc-th">
                        <i className="bi bi-hourglass-split"></i> Pending Since
                      </div>
                    </th>
                    <th>
                      <div className="pc-th">
                        <i className="bi bi-person-badge"></i> BDM / Doer
                      </div>
                    </th>
                    <th>
                      <div className="pc-th">
                        <i className="bi bi-geo-alt"></i> FSR
                      </div>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.length === 0 ? (
                    <tr>
                      <td colSpan={colCount} className="pc-empty">
                        <i className="bi bi-check2-circle"></i>
                        <div>No pending work</div>
                      </td>
                    </tr>
                  ) : (
                    filtered.map((r, i) => {
                      const fromCreated = r.delayFrom === "created";
                      // Lead Qualification -> show the lead created time; other stages -> planned date/time
                      const shownRaw = fromCreated ? r.createdRaw : r.plannedRaw;
                      const p = splitPlanned(
                        shownRaw,
                        fromCreated ? /\d:\d/.test(shownRaw || "") : r.hasTime,
                      );
                      const isCp = r.source === "CP";
                      return (
                        <tr key={`${r.source}-${r.rowIndex}-${r.stageKey}`}>
                          <td>
                            <span className="pc-row-number">{i + 1}</span>
                          </td>
                          <td>
                            <span className="pc-uid">{r.leadId}</span>
                          </td>
                          <td>
                            <span className="pc-customer">{r.customerName || "-"}</span>
                            {r.contact && <div className="pc-contact">({r.contact})</div>}
                          </td>
                          <td>
                            <span className="pc-project">{r.project || "-"}</span>
                          </td>
                          <td className="pc-leadgen-cell">
                            {r.leadGenName || r.leadSource ? (
                              <>
                                <span className="pc-person pc-clamp-2" title={r.leadGenName || r.leadSource}>
                                  {r.leadGenName || r.leadSource}
                                </span>
                                {r.leadGenName && r.leadSource && (
                                  <div className="pc-sub pc-ellipsis" title={r.leadSource}>
                                    {r.leadSource}
                                  </div>
                                )}
                              </>
                            ) : (
                              <span className="pc-muted">-</span>
                            )}
                          </td>
                          <td>
                            <span className={`pc-stage-badge pc-stage-${r.stageKey}`}>
                              <i className={`bi ${STAGE_ICONS[r.stageKey] || "bi-flag"}`}></i>
                              {r.stage}
                            </span>
                          </td>
                          <td>
                            <span
                              className={`pc-follow-count ${followClass(r.followCount || 0)}`}
                              title={`${r.followCount || 0} follow-up(s) done`}
                            >
                              {r.followCount || 0}
                            </span>
                          </td>
                          <td>
                            {shownRaw ? (
                              <>
                                <span
                                  className={`pc-planned-tag ${fromCreated ? "pc-created-tag" : ""}`}
                                  title={
                                    fromCreated
                                      ? `Lead created: ${r.createdRaw}${r.plannedRaw ? ` · Planned: ${r.plannedRaw}` : ""}`
                                      : `Planned: ${r.plannedRaw}`
                                  }
                                >
                                  <i
                                    className={`bi ${fromCreated ? "bi-box-arrow-in-down" : "bi-calendar-event"}`}
                                  ></i>
                                  <span>
                                    {p.date}
                                    <br />
                                    {p.time || "All day"}
                                  </span>
                                </span>
                                {fromCreated && <div className="pc-sub">Lead created</div>}
                              </>
                            ) : (
                              <span className="pc-muted">-</span>
                            )}
                          </td>
                          <td>
                            <span
                              className={`pc-pending-badge ${severity(r.pendingMinutes)}`}
                              title={
                                r.delayFrom === "created"
                                  ? `Counted from lead created: ${r.createdRaw}`
                                  : "Counted from the planned date/time"
                              }
                            >
                              <i className="bi bi-clock-history"></i>
                              {fmtPending(r.pendingMinutes)}
                            </span>
                          </td>
                          <td>
                            {isCp ? (
                              <>
                                <span className="pc-team-tag pc-team-cp">CP</span>
                                <span className="pc-person">CP Team</span>
                                <div className="pc-sub">{r.canContact}</div>
                              </>
                            ) : nameOf(r.bdm) ? (
                              <span className="pc-person">{nameOf(r.bdm)}</span>
                            ) : (
                              <span className="pc-not-assigned">Not assigned</span>
                            )}
                          </td>
                          <td>
                            {nameOf(r.fsr) ? (
                              <span className="pc-person">{nameOf(r.fsr)}</span>
                            ) : (
                              <span
                                className={
                                  isCp || NOT_FSR_STAGES.includes(r.stageKey)
                                    ? "pc-not-assigned pc-not-assigned-soft"
                                    : "pc-not-assigned"
                                }
                                title={
                                  isCp || NOT_FSR_STAGES.includes(r.stageKey)
                                    ? "FSR is assigned only from the Site Visit stage"
                                    : "No FSR assigned for this visit"
                                }
                              >
                                Not assigned
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}

export default PcPendingDashboard;