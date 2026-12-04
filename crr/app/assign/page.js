"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import AppShell, { useUser } from "@/components/AppShell";
import { TablePageFrame, SkeletonTable, EmptyState, TH } from "@/components/TablePage";
import { OPEN_STAGES, FIRST_STAGE, api, StageBadge, SourceBadge } from "@/lib/ui";

const GRAD = "linear-gradient(135deg, #f093fb 0%, #f5576c 100%)";

export default function AssignPage() {
  return (
    <AppShell breadcrumbs={[{ name: "NBD CRR", path: "/" }, { name: "Assign Leads", path: "#" }]}>
      <Assign />
    </AppShell>
  );
}

function Assign() {
  const user = useUser();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [doers, setDoers] = useState([]);
  const [selected, setSelected] = useState([]);
  const [doer, setDoer] = useState("");
  const [stage, setStage] = useState("");
  const [remark, setRemark] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const d = await api("/api/lead-database");
      setRows(d.leads || []);
      setSelected([]);
    } catch (e) {
      toast.error(e.message);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    if (user.role !== "Admin") return;
    load();
    api("/api/users").then((d) => setDoers(d.doers || [])).catch((e) => toast.error(e.message));
  }, [load, user.role]);

  if (user.role !== "Admin") {
    return (
      <TablePageFrame icon="bi-lock-fill" grad={GRAD} title="Assign Leads" subtitle="Admins only">
        <div className="table-section"><EmptyState icon="bi-lock-fill" title="Admin access required" /></div>
      </TablePageFrame>
    );
  }

  const toggle = (id) =>
    setSelected((p) => {
      const next = p.includes(id) ? p.filter((x) => x !== id) : [...p, id];
      if (next.length && !stage) setStage(rows.find((r) => r.uniqueId === next[0])?.suggestedStage || FIRST_STAGE);
      return next;
    });
  const allOn = rows.length > 0 && selected.length === rows.length;

  async function assign() {
    if (!selected.length) return toast.error("Select at least one lead!");
    if (!doer) return toast.error("Select a doer!");
    if (!stage) return toast.error("Select a step!");
    setSaving(true);
    try {
      const d = await api("/api/lead-database", {
        method: "POST",
        body: JSON.stringify({ uniqueIds: selected, doerEmail: doer, stage, remark }),
      });
      toast.success(d.message);
      setRemark("");
      setStage("");
      load();
    } catch (e) {
      toast.error(e.message);
    }
    setSaving(false);
  }

  return (
    <TablePageFrame
      icon="bi-person-check-fill"
      grad={GRAD}
      title="NBD CRR - Assign Leads"
      subtitle='Leads from the "Lead Database" tab with Status = Unassigned'
      stats={[{ value: rows.length, label: "Unassigned" }, { value: selected.length, label: "Selected" }]}
    >
      <div className="table-section" style={{ marginBottom: 24 }}>
        {loading ? (
          <div className="table-loading"><SkeletonTable rowsCount={6} /></div>
        ) : rows.length === 0 ? (
          <EmptyState icon="bi-check2-circle" title="All caught up!" text="No unassigned leads right now" action={<button className="empty-clear-btn" onClick={load}><i className="bi bi-arrow-clockwise"></i>Refresh</button>} />
        ) : (
          <div className="table-wrapper">
            <table className="modern-table nbdin-table">
              <thead>
                <tr>
                  <th>
                    <div className="th-content">
                      <input type="checkbox" className="form-check-input" checked={allOn} onChange={() => setSelected(allOn ? [] : rows.map((r) => r.uniqueId))} />
                    </div>
                  </th>
                  <TH icon="bi-hash">Unique ID</TH>
                  <TH icon="bi-person">Name</TH>
                  <TH icon="bi-telephone">Contact</TH>
                  <TH icon="bi-heart">Interested In</TH>
                  <TH icon="bi-diagram-3">Lead Source</TH>
                  <TH icon="bi-box-arrow-in-right">From</TH>
                  <TH icon="bi-signpost-split">Suggested Step</TH>
                  <TH icon="bi-chat-text">Remarks</TH>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.uniqueId} onClick={() => toggle(r.uniqueId)} style={{ cursor: "pointer", background: selected.includes(r.uniqueId) ? "#fdf2f8" : undefined }}>
                    <td><input type="checkbox" className="form-check-input" checked={selected.includes(r.uniqueId)} onChange={() => toggle(r.uniqueId)} onClick={(e) => e.stopPropagation()} /></td>
                    <td><span className="id-badge" style={{ background: "linear-gradient(135deg,#fce7f3 0%,#fbcfe8 100%)", color: "#9d174d" }}>{r.uniqueId}</span></td>
                    <td><span className="customer-name">{r.name || "-"}</span></td>
                    <td><span className="contact-link"><i className="bi bi-telephone-fill"></i>{r.contactNumber || "-"}</span></td>
                    <td><span className="interest-tag">{r.interestedIn || "-"}</span></td>
                    <td><SourceBadge source={r.leadSource} /></td>
                    <td>{r.from || "-"}</td>
                    <td><StageBadge stage={r.suggestedStage} /></td>
                    <td><span className="remarks-text nbd-ellipsis" title={r.remarks}>{r.remarks || "-"}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {rows.length > 0 && (
        <div className="table-section nbd-form-card">
          <div className="nbd-form-grid">
            <div className="form-section" style={{ marginBottom: 0 }}>
              <label className="form-label-custom"><i className="bi bi-person-badge-fill" style={{ color: "#ec4899" }}></i> Assign To (Project Advisor) <span className="required">*</span></label>
              <div className="input-wrapper">
                <select className="form-input-custom" value={doer} onChange={(e) => setDoer(e.target.value)} style={{ color: "#000", backgroundColor: "#fff" }}>
                  <option value="">{doers.length ? "Select Project Advisor" : "No Project Advisors found"}</option>
                  {doers.map((d) => <option key={d.email} value={d.email}>{d.name} ({d.email})</option>)}
                </select>
              </div>
            </div>
            <div className="form-section" style={{ marginBottom: 0 }}>
              <label className="form-label-custom"><i className="bi bi-signpost-split-fill" style={{ color: "#6366f1" }}></i> Start At Step <span className="required">*</span></label>
              <div className="input-wrapper">
                <select className="form-input-custom" value={stage} onChange={(e) => setStage(e.target.value)} style={{ color: "#000", backgroundColor: "#fff" }}>
                  <option value="">Select Step</option>
                  {OPEN_STAGES.map((s) => <option key={s}>{s}</option>)}
                </select>
              </div>
            </div>
          </div>
          <div style={{ padding: "0 28px" }}>
            <div className="form-section">
              <label className="form-label-custom"><i className="bi bi-chat-text" style={{ color: "#6366f1" }}></i> Remark (optional)</label>
              <div className="input-wrapper">
                <textarea className="form-input-custom" rows="2" value={remark} onChange={(e) => setRemark(e.target.value)} style={{ color: "#000", backgroundColor: "#fff" }} />
              </div>
            </div>
          </div>
          <div className="modal-footer-custom" style={{ borderRadius: "0 0 20px 20px" }}>
            <button type="button" className="btn-cancel" onClick={() => setSelected([])}><i className="bi bi-x-circle"></i>Clear Selection</button>
            <button type="button" className="btn-submit" disabled={saving || !selected.length} onClick={assign} style={{ background: GRAD }}>
              {saving ? (<><div className="spinner"></div>Assigning...</>) : (<><i className="bi bi-person-check-fill"></i>Assign {selected.length || ""} Lead{selected.length === 1 ? "" : "s"}</>)}
            </button>
          </div>
        </div>
      )}
    </TablePageFrame>
  );
}