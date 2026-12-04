"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import AppShell, { useUser } from "@/components/AppShell";
import { TablePageFrame, SkeletonTable, EmptyState, TH } from "@/components/TablePage";
import { ModalShell } from "@/components/LeadModals";
import { api, roleLabel } from "@/lib/ui";

const GRAD = "linear-gradient(135deg, #8b5cf6 0%, #6366f1 100%)";

export default function UsersPage() {
  return (
    <AppShell breadcrumbs={[{ name: "NBD CRR", path: "/" }, { name: "Manage Users", path: "#" }]}>
      <Users />
    </AppShell>
  );
}

function Users() {
  const me = useUser();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [addOpen, setAddOpen] = useState(false);
  const [pwUser, setPwUser] = useState(null);
  const [projUser, setProjUser] = useState(null);
  const [projects, setProjects] = useState([]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const d = await api("/api/users?all=true");
      setUsers(d.users || []);
    } catch (e) {
      toast.error(e.message);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    if (me.role === "Admin") {
      load();
      api("/api/projects").then((d) => setProjects(d.projects || [])).catch(() => {});
    }
  }, [load, me.role]);

  if (me.role !== "Admin") {
    return (
      <TablePageFrame icon="bi-lock-fill" grad={GRAD} title="Manage Users" subtitle="Admins only">
        <div className="table-section"><EmptyState icon="bi-lock-fill" title="Admin access required" /></div>
      </TablePageFrame>
    );
  }

  async function toggle(u) {
    const next = u.status === "active" ? "inactive" : "active";
    if (!window.confirm(`${next === "active" ? "Activate" : "Deactivate"} "${u.name}"? This changes the Status column in the USERS sheet.`)) return;
    try {
      const d = await api("/api/users/" + encodeURIComponent(u.email), { method: "PATCH", body: JSON.stringify({ status: next }) });
      toast.success(d.message);
      load();
    } catch (e) {
      toast.error(e.message);
    }
  }

  const activeCount = users.filter((u) => u.status === "active").length;

  return (
    <TablePageFrame
      icon="bi-shield-lock-fill"
      grad={GRAD}
      title="NBD CRR - Manage Users"
      subtitle="Project Advisors, Project Experts & Admins (from the USERS sheet)"
      stats={[{ value: users.length, label: "Users" }, { value: activeCount, label: "Active" }]}
      actions={
        <button className="nbd-header-btn" onClick={() => setAddOpen(true)}>
          <i className="bi bi-person-plus-fill"></i> Add User
        </button>
      }
    >
      <div className="table-section">
        {loading ? (
          <div className="table-loading"><SkeletonTable rowsCount={6} /></div>
        ) : users.length === 0 ? (
          <EmptyState icon="bi-people" title="No users found" text='Add rows to the USERS sheet with AssignedModule = "nbd"' />
        ) : (
          <div className="table-wrapper">
            <table className="modern-table nbdin-table">
              <thead>
                <tr>
                  <TH>#</TH>
                  <TH icon="bi-person">Name</TH>
                  <TH icon="bi-envelope">Email / Login ID</TH>
                  <TH icon="bi-shield">Role</TH>
                  <TH icon="bi-building">Projects</TH>
                  <TH icon="bi-toggle-on">Status</TH>
                  <TH icon="bi-calendar3">Created</TH>
                  <TH icon="bi-gear" className="th-action">Action</TH>
                </tr>
              </thead>
              <tbody>
                {users.map((u, i) => {
                  const isMe = u.email.toLowerCase() === (me.email || "").toLowerCase();
                  const on = u.status === "active";
                  return (
                    <tr key={u.email} style={{ opacity: on ? 1 : 0.55 }}>
                      <td><span className="row-number">{i + 1}</span></td>
                      <td><span className="customer-name">{u.name}</span>{isMe && <span className="nbd-me-tag">You</span>}</td>
                      <td>{u.email}</td>
                      <td>
                        <span
                          className="source-tag"
                          style={
                            u.role === "Admin" ? { background: "#ede9fe", color: "#5b21b6" }
                              : u.role === "Expert" ? { background: "#fce7f3", color: "#9d174d" }
                              : u.role === "Advisor" ? { background: "#dbeafe", color: "#1d4ed8" }
                              : { background: "#fee2e2", color: "#991b1b" }
                          }
                        >
                          {u.role ? roleLabel(u.role) : "No role"}
                        </span>
                      </td>
                      <td style={{ maxWidth: 260 }}>
                        {u.role === "Expert" ? (
                          u.projects.length ? (
                            <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
                              {u.projects.map((p) => <span key={p} className="interest-tag">{p}</span>)}
                            </div>
                          ) : (
                            <span style={{ color: "#dc2626", fontSize: 12, fontWeight: 600 }}>No projects — won&apos;t get visits</span>
                          )
                        ) : (
                          <span style={{ color: "#94a3b8" }}>-</span>
                        )}
                      </td>
                      <td>
                        <span className="source-tag" style={on ? { background: "#d1fae5", color: "#065f46" } : { background: "#fee2e2", color: "#991b1b" }}>
                          <i className={`bi ${on ? "bi-check-circle-fill" : "bi-slash-circle"}`}></i> {u.status}
                        </span>
                      </td>
                      <td>{u.createdAt || "-"}</td>
                      <td className="action-cell">
                        <div style={{ display: "inline-flex", gap: 6 }}>
                          {u.role === "Expert" && (
                            <button className="action-btn" title="Edit projects" onClick={() => setProjUser(u)} style={{ background: "linear-gradient(135deg,#ec4899 0%,#f43f5e 100%)" }}>
                              <i className="bi bi-building-gear"></i>
                            </button>
                          )}
                          <button className="action-btn" title="Reset password" onClick={() => setPwUser(u)} style={{ background: GRAD }}>
                            <i className="bi bi-key-fill"></i>
                          </button>
                          {!isMe && (
                            <button
                              className="action-btn"
                              title={on ? "Deactivate" : "Activate"}
                              onClick={() => toggle(u)}
                              style={{ background: on ? "linear-gradient(135deg,#ef4444 0%,#dc2626 100%)" : "linear-gradient(135deg,#10b981 0%,#059669 100%)" }}
                            >
                              <i className={`bi ${on ? "bi-person-slash" : "bi-person-check"}`}></i>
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
        )}
      </div>

      {addOpen && <AddUserModal projects={projects} onClose={() => setAddOpen(false)} onSaved={() => { setAddOpen(false); load(); }} />}
      {projUser && <ProjectsModal user={projUser} projects={projects} onClose={() => setProjUser(null)} onSaved={() => { setProjUser(null); load(); }} />}
      {pwUser && <PasswordModal user={pwUser} onClose={() => setPwUser(null)} />}
    </TablePageFrame>
  );
}

function ProjectPicker({ all, value, onChange }) {
  const list = [...new Set([...all, ...value])];
  return (
    <div className="nbd-project-picker">
      {list.map((p) => {
        const on = value.includes(p);
        return (
          <button type="button" key={p} className={`nbd-proj-chip ${on ? "on" : ""}`} onClick={() => onChange(on ? value.filter((x) => x !== p) : [...value, p])}>
            <i className={`bi ${on ? "bi-check-circle-fill" : "bi-circle"}`}></i> {p}
          </button>
        );
      })}
      {!list.length && <span style={{ fontSize: 12, color: "#6b7280" }}>No projects in the Projects tab yet.</span>}
    </div>
  );
}

function ProjectsModal({ user, projects, onClose, onSaved }) {
  const [sel, setSel] = useState(user.projects || []);
  const [saving, setSaving] = useState(false);
  async function submit() {
    setSaving(true);
    try {
      const d = await api("/api/users/" + encodeURIComponent(user.email), { method: "PATCH", body: JSON.stringify({ projects: sel }) });
      toast.success(d.message);
      onSaved();
    } catch (e) {
      toast.error(e.message);
      setSaving(false);
    }
  }
  return (
    <ModalShell
      title={`Projects · ${user.name}`}
      icon="bi-building-gear"
      grad="linear-gradient(135deg, #ec4899 0%, #f43f5e 100%)"
      onClose={onClose}
      footer={
        <>
          <button className="btn-cancel" onClick={onClose}><i className="bi bi-x-circle"></i>Cancel</button>
          <button className="btn-submit" disabled={saving} onClick={submit} style={{ background: "linear-gradient(135deg, #ec4899 0%, #f43f5e 100%)" }}>
            {saving ? (<><div className="spinner"></div>Saving...</>) : (<><i className="bi bi-check-circle-fill"></i>Save</>)}
          </button>
        </>
      }
    >
      <p style={{ fontSize: 13, color: "#6b7280" }}>Site visits for these projects are shared one by one between their Project Experts.</p>
      <ProjectPicker all={projects} value={sel} onChange={setSel} />
    </ModalShell>
  );
}

function AddUserModal({ projects, onClose, onSaved }) {
  const [f, setF] = useState({ name: "", email: "", role: "Advisor", password: "", projects: [] });
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const st = { color: "#000", backgroundColor: "#fff" };

  async function submit() {
    if (!f.name.trim() || !f.email.trim() || !f.password) return toast.error("Name, email and password are required!");
    if (f.password.length < 4) return toast.error("Password must be at least 4 characters!");
    if (f.role === "Expert" && !f.projects.length) return toast.error("Select at least one project for the Project Expert!");
    setSaving(true);
    try {
      const d = await api("/api/users", { method: "POST", body: JSON.stringify(f) });
      toast.success(d.message);
      onSaved();
    } catch (e) {
      toast.error(e.message);
      setSaving(false);
    }
  }

  return (
    <ModalShell
      title="Add New User"
      icon="bi-person-plus-fill"
      grad={GRAD}
      onClose={onClose}
      footer={
        <>
          <button className="btn-cancel" onClick={onClose}><i className="bi bi-x-circle"></i>Cancel</button>
          <button className="btn-submit" disabled={saving} onClick={submit} style={{ background: GRAD }}>
            {saving ? (<><div className="spinner"></div>Saving...</>) : (<><i className="bi bi-check-circle-fill"></i>Save User</>)}
          </button>
        </>
      }
    >
      <div className="form-section">
        <label className="form-label-custom"><i className="bi bi-person-fill" style={{ color: "#6366f1" }}></i> Name <span className="required">*</span></label>
        <div className="input-wrapper"><input className="form-input-custom" value={f.name} onChange={set("name")} style={st} /></div>
      </div>
      <div className="form-section">
        <label className="form-label-custom"><i className="bi bi-envelope-fill" style={{ color: "#6366f1" }}></i> Email / Login ID <span className="required">*</span></label>
        <div className="input-wrapper"><input className="form-input-custom" value={f.email} onChange={set("email")} placeholder="bdm18@company.com" style={st} /></div>
      </div>
      <div className="form-section">
        <label className="form-label-custom"><i className="bi bi-shield-fill" style={{ color: "#6366f1" }}></i> Role <span className="required">*</span></label>
        <div className="status-grid" style={{ gridTemplateColumns: "repeat(3, 1fr)" }}>
          {[["Advisor", "Project Advisor", "bi-person-badge", "#6366f1"], ["Expert", "Project Expert", "bi-person-gear", "#ec4899"], ["Admin", "Admin", "bi-shield-lock", "#8b5cf6"]].map(([v, l, ic, c]) => (
            <div key={v} className={`status-option ${f.role === v ? "active" : ""}`} style={{ "--option-color": c }} onClick={() => setF({ ...f, role: v })}>
              <i className={`bi ${ic}`}></i>
              <span>{l}</span>
            </div>
          ))}
        </div>
      </div>
      {f.role === "Expert" && (
        <div className="form-section">
          <label className="form-label-custom"><i className="bi bi-building" style={{ color: "#ec4899" }}></i> Projects <span className="required">*</span></label>
          <ProjectPicker all={projects} value={f.projects} onChange={(p) => setF({ ...f, projects: p })} />
        </div>
      )}
      <div className="form-section">
        <label className="form-label-custom"><i className="bi bi-lock-fill" style={{ color: "#6366f1" }}></i> Password <span className="required">*</span></label>
        <div className="input-wrapper"><input className="form-input-custom" value={f.password} onChange={set("password")} placeholder="Min 4 characters" style={st} /></div>
      </div>
      <p style={{ fontSize: 12, color: "#6b7280", margin: 0 }}>Saved to the USERS sheet with Status = active.</p>
    </ModalShell>
  );
}

function PasswordModal({ user, onClose }) {
  const [pw, setPw] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit() {
    if (pw.length < 4) return toast.error("Password must be at least 4 characters!");
    setSaving(true);
    try {
      const d = await api("/api/users/" + encodeURIComponent(user.email), { method: "PATCH", body: JSON.stringify({ newPassword: pw }) });
      toast.success(d.message);
      onClose();
    } catch (e) {
      toast.error(e.message);
      setSaving(false);
    }
  }

  return (
    <ModalShell
      title={`Reset Password · ${user.name}`}
      icon="bi-key-fill"
      grad={GRAD}
      onClose={onClose}
      footer={
        <>
          <button className="btn-cancel" onClick={onClose}><i className="bi bi-x-circle"></i>Cancel</button>
          <button className="btn-submit" disabled={saving} onClick={submit} style={{ background: GRAD }}>
            {saving ? (<><div className="spinner"></div>Saving...</>) : (<><i className="bi bi-check-circle-fill"></i>Reset</>)}
          </button>
        </>
      }
    >
      <div className="form-section">
        <label className="form-label-custom"><i className="bi bi-lock-fill" style={{ color: "#6366f1" }}></i> New Password <span className="required">*</span></label>
        <div className="input-wrapper">
          <input className="form-input-custom" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="Min 4 characters" style={{ color: "#000", backgroundColor: "#fff" }} autoFocus />
        </div>
      </div>
    </ModalShell>
  );
}