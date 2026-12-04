"use client";

// Action modals in the SALES_CRM ActionModal.css style.

import { useState } from "react";
import { toast } from "react-toastify";
import { api, metaFor, nextStageOf, prevStage, FINAL_STAGES, DROPPED, tomorrow9am, nowInput, StageBadge, StatusBadge, DoerBadge } from "@/lib/ui";
import { optionsFor } from "@/lib/statusRules";

export function ModalShell({ title, icon, grad, lead, onClose, children, footer, wide }) {
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-container" style={wide ? { maxWidth: 720 } : undefined} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header-custom" style={{ background: grad }}>
          <div className="modal-header-content">
            <div className="modal-icon">
              <i className={`bi ${icon}`}></i>
            </div>
            <div className="modal-header-text">
              <h2>{title}</h2>
              {lead && (
                <div className="modal-subtitle">
                  <span className="firm-badge">
                    <i className="bi bi-person"></i>
                    {lead.customerName || "Unknown"}
                  </span>
                  <span className="contact-badge">
                    <i className="bi bi-telephone"></i>
                    {lead.customerNumber}
                  </span>
                </div>
              )}
            </div>
          </div>
          <button className="modal-close-btn" onClick={onClose}>
            <i className="bi bi-x-lg"></i>
          </button>
        </div>
        <div className="modal-body-custom">{children}</div>
        {footer && <div className="modal-footer-custom">{footer}</div>}
      </div>
    </div>
  );
}

function LeadInfo({ lead, showDoer, showExpert = true }) {
  const items = [
    ["bi-hash", "Lead ID", lead.uniqueId],
    ["bi-diagram-3", "Current Step", <StageBadge key="s" stage={lead.currentStage} />],
    ["bi-building", "Project", lead.project || "-"],
    ["bi-heart", "Interested In", lead.interestedIn || "-"],
    ...(showDoer ? [["bi-person-badge", "Project Advisor", lead.doerName || "-"]] : []),
    ...(showExpert && lead.expertName ? [["bi-person-gear", "Project Expert", lead.expertName]] : []),
    ["bi-arrow-repeat", "Follow-ups", lead.followCount || 0],
  ];
  return (
    <div className="lead-info-card">
      <div className="info-grid">
        {items.map(([ic, label, val]) => (
          <div className="info-item" key={label}>
            <span className="info-label">
              <i className={`bi ${ic}`}></i>
              {label}
            </span>
            <span className="info-value">{val}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function PreviousRemarks({ text }) {
  if (!text) return null;
  return (
    <div className="form-section">
      <label className="form-label-custom">
        <i className="bi bi-chat-left-text" style={{ color: "#8b5cf6" }}></i>
        Previous Remarks
        <span className="nbd-readonly-tag">Read-Only</span>
      </label>
      <div className="nbd-remarks-box">{text}</div>
    </div>
  );
}

// ---------------- Update — status buttons depend on the lead's step (lib/statusRules.js) ----------------
function targetStage(lead, rule) {
  if (!rule) return "";
  if (rule.to === "next") return nextStageOf(lead.currentStage);
  if (rule.to === "lost") return DROPPED;
  if (rule.to === "stay") return lead.currentStage;
  return rule.to;
}
function coldDateText() {
  const d = new Date(Date.now() + 15 * 24 * 60 * 60 * 1000);
  return d.toLocaleDateString("en-IN", { dateStyle: "medium" }) + " at 10:00 AM";
}

export function UpdateModal({ lead, projects, doers, isAdmin, advisorOnly, onClose, onSaved }) {
  const m = metaFor(lead.currentStage);
  const options = optionsFor(lead.currentStage, advisorOnly);
  const [status, setStatus] = useState("");
  const [followDT, setFollowDT] = useState(tomorrow9am());
  const [project, setProject] = useState(lead.project || "");
  const [doerEmail, setDoerEmail] = useState((lead.doerEmail || "").toLowerCase());
  const [reason, setReason] = useState("");
  const [remark, setRemark] = useState("");
  const [saving, setSaving] = useState(false);

  const rule = options.find((o) => o.value === status) || null;
  const goesTo = targetStage(lead, rule);

  async function submit(e) {
    e?.preventDefault();
    if (!rule) return toast.error("Please select a status!");
    if (rule.reason && !reason.trim()) return toast.error(`${rule.label} का reason देना ज़रूरी है!`);
    const assignsExpert = goesTo === "Site Visit" && (lead.currentStage !== "Site Visit" || rule.value === "Rescheduled");
    if (assignsExpert && !project) return toast.error("Select the Project first — the visit goes to that project's Project Expert.");
    if (rule.date === "pick" && !followDT) return toast.error(`${rule.dateLabel} select करें!`);
    if (rule.date === "pick" && new Date(followDT) < new Date(Date.now() - 5 * 60000)) return toast.error("Past date select नहीं कर सकते!");
    setSaving(true);
    try {
      const data = await api("/api/leads/" + encodeURIComponent(lead.uniqueId), {
        method: "PATCH",
        body: JSON.stringify({
          subStatus: rule.value,
          nextFollowDateTime: rule.date === "pick" ? followDT : "",
          reason: rule.reason ? reason.trim() : "",
          remark: remark.trim(),
          project,
          doerEmail: isAdmin ? doerEmail : undefined,
        }),
      });
      toast.success(data.message);
      onSaved();
    } catch (err) {
      toast.error(err.message);
      setSaving(false);
    }
  }

  const activeColor = rule?.color;
  const cols = options.length > 6 ? 4 : 3;

  return (
    <ModalShell
      title={`Update Lead · ${lead.currentStage}`}
      icon="bi-pencil-square"
      grad={m.grad}
      lead={lead}
      onClose={onClose}
      wide={options.length > 6}
      footer={
        <>
          <button type="button" className="btn-cancel" onClick={onClose}>
            <i className="bi bi-x-circle"></i>Cancel
          </button>
          <button
            type="submit"
            className="btn-submit"
            onClick={submit}
            disabled={saving || !rule}
            style={{ background: activeColor ? `linear-gradient(135deg, ${activeColor} 0%, ${activeColor}dd 100%)` : m.grad }}
          >
            {saving ? (
              <>
                <div className="spinner"></div>Updating...
              </>
            ) : rule?.date === "cold" ? (
              <>
                <i className="bi bi-snow"></i>Mark COLD
              </>
            ) : (
              <>
                <i className="bi bi-check-circle-fill"></i>Submit
              </>
            )}
          </button>
        </>
      }
    >
      <LeadInfo lead={lead} showDoer={isAdmin} />

      <form onSubmit={submit}>
        <div className="form-section">
          <label className="form-label-custom">
            <i className="bi bi-tag-fill" style={{ color: m.color }}></i> Status <span className="required">*</span>
          </label>
          <div className="status-grid" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}>
            {options.map((o) => (
              <div
                key={o.value}
                className={`status-option ${status === o.value ? "active" : ""}`}
                style={{ "--option-color": o.color }}
                onClick={() => {
                  setStatus(o.value);
                  setReason("");
                }}
              >
                <i className={`bi ${o.icon}`}></i>
                <span>{o.label}</span>
              </div>
            ))}
          </div>
          {rule && (
            <div className="nbd-move-hint" style={{ color: activeColor }}>
              <i className="bi bi-signpost-split-fill"></i>
              {goesTo === lead.currentStage ? (
                <>Lead stays in <strong>{lead.currentStage}</strong></>
              ) : (
                <>Lead will move to <strong>{goesTo}</strong></>
              )}
            </div>
          )}
          {rule && goesTo === "Site Visit" && lead.currentStage !== "Site Visit" && (
            <div className="nbd-move-hint" style={{ color: "#ec4899" }}>
              <i className="bi bi-person-gear"></i>
              Visit will be auto-assigned to a Project Expert of <strong>{project || "the selected project"}</strong>
            </div>
          )}
          {rule?.value === "Rescheduled" && lead.currentStage === "Site Visit" && (
            <div className="nbd-move-hint" style={{ color: "#ec4899" }}>
              <i className="bi bi-arrow-left-right"></i>
              Visit will move to <strong>another Project Expert</strong> of {project || lead.project || "this project"}
            </div>
          )}
          {advisorOnly && lead.currentStage === "Site Visit" && (
            <div className="nbd-move-hint" style={{ color: "#64748b" }}>
              <i className="bi bi-info-circle"></i>
              Only the Project Expert can mark the visit Done.
            </div>
          )}
        </div>

        {rule?.reason && (
          <div className="form-section" style={{ animation: "fadeIn 0.3s ease-in-out" }}>
            <label className="form-label-custom">
              <i className="bi bi-exclamation-triangle-fill" style={{ color: "#ef4444" }}></i>
              Reason for {rule.label} <span className="required">*</span>
            </label>
            <div className="input-wrapper">
              <textarea
                className="form-input-custom"
                rows="2"
                placeholder={`${rule.label} का reason लिखें...`}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                style={{ color: "#000", backgroundColor: "#fff", resize: "vertical", borderLeft: "3px solid #ef4444" }}
              />
            </div>
          </div>
        )}

        {rule?.date === "cold" && (
          <div className="form-section" style={{ animation: "fadeIn 0.3s", background: "rgba(14,165,233,0.05)", borderColor: "rgba(14,165,233,0.2)" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, color: "#0ea5e9", fontWeight: 600, fontSize: 14 }}>
              <i className="bi bi-snow"></i>Next follow-up will be scheduled after 15 days automatically
            </div>
            <div style={{ marginTop: 8, fontSize: 13, color: "#6b7280" }}>
              Date: <strong>{coldDateText()}</strong>
            </div>
          </div>
        )}

        {rule?.date === "pick" && (
          <div
            className="form-section meeting-date-section"
            style={{
              background: "linear-gradient(135deg, rgba(99,102,241,0.05) 0%, rgba(139,92,246,0.05) 100%)",
              borderColor: "rgba(99,102,241,0.2)",
            }}
          >
            <label className="form-label-custom">
              <i className="bi bi-calendar-plus" style={{ color: "#000" }}></i>
              {rule.dateLabel} <span className="required">*</span>
            </label>
            <div className="input-wrapper">
              <input
                type="datetime-local"
                className="form-input-custom"
                value={followDT}
                min={nowInput()}
                onChange={(e) => setFollowDT(e.target.value)}
                style={{ color: "#000", backgroundColor: "#fff" }}
              />
            </div>
            {followDT && (
              <div className="nbd-selected-date">
                <i className="bi bi-check-circle-fill"></i>Selected:{" "}
                {new Date(followDT).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}
              </div>
            )}
          </div>
        )}

        <div className="form-section">
          <label className="form-label-custom">
            <i className="bi bi-building" style={{ color: "#0891b2" }}></i> Project
          </label>
          <div className="input-wrapper">
            <select className="form-input-custom" value={project} onChange={(e) => setProject(e.target.value)} style={{ color: "#000", backgroundColor: "#fff" }}>
              <option value="">Select Project</option>
              {project && !projects.includes(project) && <option value={project}>{project}</option>}
              {projects.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          </div>
        </div>

        {isAdmin && (
          <div className="form-section">
            <label className="form-label-custom">
              <i className="bi bi-person-lines-fill" style={{ color: "#6366f1" }}></i> Project Advisor (re-assign)
            </label>
            <div className="input-wrapper">
              <select className="form-input-custom" value={doerEmail} onChange={(e) => setDoerEmail(e.target.value)} style={{ color: "#000", backgroundColor: "#fff" }}>
                {doerEmail && !doers.some((d) => d.email === doerEmail) && <option value={doerEmail}>{lead.doerName || doerEmail}</option>}
                {doers.map((d) => (
                  <option key={d.email} value={d.email}>{d.name}</option>
                ))}
              </select>
            </div>
          </div>
        )}

        <PreviousRemarks text={lead.remark} />

        <div className="form-section">
          <label className="form-label-custom">
            <i className="bi bi-chat-text" style={{ color: "#6366f1" }}></i> New Remarks
          </label>
          <div className="input-wrapper">
            <textarea
              className="form-input-custom"
              rows="3"
              placeholder={rule?.date === "cold" ? "Optional remarks for COLD lead..." : "Add new remarks here..."}
              value={remark}
              onChange={(e) => setRemark(e.target.value)}
              style={{ color: "#000", backgroundColor: "#fff", resize: "vertical" }}
            />
          </div>
        </div>
      </form>
    </ModalShell>
  );
}

// ---------------- View details ----------------
export function ViewModal({ lead, isAdmin, onClose, onUpdate }) {
  const m = metaFor(lead.currentStage);
  const final = FINAL_STAGES.includes(lead.currentStage);
  const rows = [
    ["bi-calendar3", "Created On", lead.date],
    ["bi-diagram-3", "Lead Source", lead.leadSource || "-"],
    ["bi-calendar-event", "Next Follow-up", lead.nextFollowDate || "-"],
    ["bi-flag", "Status", <StatusBadge key="st" status={lead.subStatus} />],
    ["bi-person-badge", "Project Advisor", <DoerBadge key="d" name={lead.doerName} email={lead.doerEmail} />],
    ["bi-person-gear", "Project Expert", lead.expertName ? <DoerBadge key="e" name={lead.expertName} email={lead.expertEmail} /> : "-"],
    ["bi-clock-history", "Last Updated", lead.lastUpdated || "-"],
  ];
  return (
    <ModalShell
      title="Lead Details"
      icon="bi-card-text"
      grad={m.grad}
      lead={lead}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn-cancel" onClick={onClose}>
            <i className="bi bi-x-circle"></i>Close
          </button>
          {!final && (
            <button type="button" className="btn-submit" style={{ background: m.grad }} onClick={onUpdate}>
              <i className="bi bi-pencil-square"></i>Update Lead
            </button>
          )}
        </>
      }
    >
      <LeadInfo lead={lead} showDoer={false} showExpert={false} />
      <div className="lead-info-card">
        <div className="info-grid">
          {rows.map(([ic, label, val]) => (
            <div className="info-item" key={label}>
              <span className="info-label">
                <i className={`bi ${ic}`}></i>
                {label}
              </span>
              <span className="info-value">{val}</span>
            </div>
          ))}
        </div>
      </div>
      <PreviousRemarks text={lead.remark} />
    </ModalShell>
  );
}

// ---------------- Move back one step ----------------
export function MoveBackModal({ lead, onClose, onSaved }) {
  const [remark, setRemark] = useState("");
  const [saving, setSaving] = useState(false);
  const prev = prevStage(lead.currentStage);

  async function submit() {
    setSaving(true);
    try {
      const data = await api("/api/leads/" + encodeURIComponent(lead.uniqueId) + "/back", {
        method: "POST",
        body: JSON.stringify({ remark }),
      });
      toast.success(data.message);
      onSaved();
    } catch (e) {
      toast.error(e.message);
      setSaving(false);
    }
  }

  return (
    <ModalShell
      title="Move Back One Step"
      icon="bi-arrow-counterclockwise"
      grad="linear-gradient(135deg, #64748b 0%, #475569 100%)"
      lead={lead}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn-cancel" onClick={onClose}>
            <i className="bi bi-x-circle"></i>Cancel
          </button>
          <button type="button" className="btn-submit" disabled={saving} onClick={submit} style={{ background: "linear-gradient(135deg, #64748b 0%, #475569 100%)" }}>
            {saving ? (<><div className="spinner"></div>Moving...</>) : (<><i className="bi bi-arrow-counterclockwise"></i>Move Back</>)}
          </button>
        </>
      }
    >
      <div className="form-section">
        <div className="nbd-move-hint" style={{ color: "#475569", marginTop: 0 }}>
          <StageBadge stage={lead.currentStage} />
          <i className="bi bi-arrow-right"></i>
          <StageBadge stage={prev} />
        </div>
      </div>
      <div className="form-section">
        <label className="form-label-custom">
          <i className="bi bi-chat-text" style={{ color: "#6366f1" }}></i> Reason / Remark
        </label>
        <div className="input-wrapper">
          <textarea className="form-input-custom" rows="3" value={remark} onChange={(e) => setRemark(e.target.value)} placeholder="Why is this lead going back?" style={{ color: "#000", backgroundColor: "#fff" }} />
        </div>
      </div>
    </ModalShell>
  );
}