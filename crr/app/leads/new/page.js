"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "react-toastify";
import AppShell, { useUser } from "@/components/AppShell";
import { TablePageFrame } from "@/components/TablePage";
import { api, tomorrow9am, nowInput } from "@/lib/ui";

const GRAD = "linear-gradient(135deg, #4facfe 0%, #00a3d9 100%)";
const INTERESTS = ["Plots", "Duplex", "Villa", "1 BHK", "2 BHK", "3 BHK", "4 BHK", "Commercial", "Other"];
const SOURCES = ["Cold Call", "Referral", "Walk-in", "Website", "Social Media", "Channel Partner", "Other"];

export default function NewLeadPage() {
  return (
    <AppShell breadcrumbs={[{ name: "NBD CRR", path: "/" }, { name: "Add New Lead", path: "#" }]}>
      <NewLeadForm />
    </AppShell>
  );
}

function Field({ icon, color = "#0891b2", label, required, children }) {
  return (
    <div className="form-section" style={{ marginBottom: 0 }}>
      <label className="form-label-custom">
        <i className={`bi ${icon}`} style={{ color }}></i> {label} {required && <span className="required">*</span>}
      </label>
      <div className="input-wrapper">{children}</div>
    </div>
  );
}

function NewLeadForm() {
  const user = useUser();
  const router = useRouter();
  const isAdmin = user.role === "Admin";
  const [projects, setProjects] = useState([]);
  const [doers, setDoers] = useState([]);
  const [saving, setSaving] = useState(false);
  const [f, setF] = useState({
    customerName: "", customerNumber: "", interestedIn: "", project: "", leadSource: "",
    doerEmail: "", nextFollowDateTime: tomorrow9am(), remark: "",
  });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const inputStyle = { color: "#000", backgroundColor: "#fff" };

  useEffect(() => {
    api("/api/projects").then((d) => setProjects(d.projects || [])).catch(() => {});
    if (isAdmin) api("/api/users").then((d) => setDoers(d.doers || [])).catch(() => {});
  }, [isAdmin]);

  async function submit(e) {
    e.preventDefault();
    if (!f.customerName.trim()) return toast.error("Customer name is required!");
    if (f.customerNumber.replace(/\D/g, "").length < 10) return toast.error("Enter a valid 10-digit mobile number!");
    if (!f.nextFollowDateTime) return toast.error("Next follow-up date & time is required!");
    setSaving(true);
    try {
      const data = await api("/api/leads", { method: "POST", body: JSON.stringify(f) });
      toast.success(data.message);
      router.push("/leads?stage=Lead+Qualification&highlight=" + encodeURIComponent(data.uniqueId));
    } catch (err) {
      toast.error(err.message);
      setSaving(false);
    }
  }

  return (
    <TablePageFrame icon="bi-person-plus-fill" grad={GRAD} title="NBD CRR - Add New Lead" subtitle="The lead starts at Step 1: Lead Qualification">
      <form className="table-section nbd-form-card" onSubmit={submit}>
        <div className="nbd-form-grid">
          <Field icon="bi-person-fill" label="Customer Name" required>
            <input className="form-input-custom" value={f.customerName} onChange={set("customerName")} maxLength={100} placeholder="Full name" style={inputStyle} />
          </Field>
          <Field icon="bi-telephone-fill" label="Mobile Number" required>
            <input className="form-input-custom" value={f.customerNumber} onChange={set("customerNumber")} maxLength={15} placeholder="10-digit mobile" inputMode="tel" style={inputStyle} />
          </Field>
          <Field icon="bi-heart-fill" color="#ec4899" label="Interested In">
            <select className="form-input-custom" value={f.interestedIn} onChange={set("interestedIn")} style={inputStyle}>
              <option value="">Select</option>
              {INTERESTS.map((o) => <option key={o}>{o}</option>)}
            </select>
          </Field>
          <Field icon="bi-building" label="Project">
            <select className="form-input-custom" value={f.project} onChange={set("project")} style={inputStyle}>
              <option value="">Select Project</option>
              {projects.map((p) => <option key={p}>{p}</option>)}
            </select>
          </Field>
          <Field icon="bi-diagram-3-fill" color="#f59e0b" label="Lead Source">
            <input className="form-input-custom" list="lead-sources" value={f.leadSource} onChange={set("leadSource")} maxLength={100} placeholder="Select or type" style={inputStyle} />
            <datalist id="lead-sources">{SOURCES.map((s) => <option key={s} value={s} />)}</datalist>
          </Field>
          <Field icon="bi-person-badge-fill" color="#6366f1" label="Project Advisor">
            {isAdmin ? (
              <select className="form-input-custom" value={f.doerEmail} onChange={set("doerEmail")} style={inputStyle}>
                <option value="">Myself ({user.name})</option>
                {doers.map((d) => <option key={d.email} value={d.email}>{d.name}</option>)}
              </select>
            ) : (
              <input className="form-input-custom" value={user.name} disabled style={{ ...inputStyle, opacity: 0.7 }} />
            )}
          </Field>
          <Field icon="bi-calendar-plus" color="#10b981" label="Next Follow-up Date & Time" required>
            <input type="datetime-local" className="form-input-custom" value={f.nextFollowDateTime} min={nowInput()} onChange={set("nextFollowDateTime")} style={inputStyle} />
          </Field>
        </div>

        <div style={{ padding: "0 28px" }}>
          <Field icon="bi-chat-text" color="#6366f1" label="Remarks">
            <textarea className="form-input-custom" rows="3" value={f.remark} onChange={set("remark")} maxLength={1000} placeholder="Requirement, budget, best time to call..." style={{ ...inputStyle, resize: "vertical" }} />
          </Field>
        </div>

        <div className="modal-footer-custom" style={{ borderRadius: "0 0 20px 20px" }}>
          <button type="button" className="btn-cancel" onClick={() => router.back()}>
            <i className="bi bi-x-circle"></i>Cancel
          </button>
          <button type="submit" className="btn-submit" disabled={saving} style={{ background: GRAD }}>
            {saving ? (<><div className="spinner"></div>Saving...</>) : (<><i className="bi bi-check-circle-fill"></i>Save Lead</>)}
          </button>
        </div>
      </form>
    </TablePageFrame>
  );
}