// import { useEffect, useRef, useState } from "react";
// import { toast } from "react-toastify";
// import { callLQ } from "../../services/leadQualificationApi";
// import {
//   STATUSES,
//   WHATSAPP_STATUSES,
//   WA_PROJECTS,
//   buildGeneralTemplate,
//   buildProjectTemplate,
//   formatDate,
//   getAvatarColor,
//   getInitials,
//   matchWaProject,
//   openWhatsApp,
//   updatePurposeInRemark,
// } from "./lqUtils";

// // ─── Shared modal shell ───────────────────────────────────────────
// export function LqModal({ title, icon, iconColor, onClose, children, footer, width = 600, headerStyle }) {
//   useEffect(() => {
//     const onKey = (e) => e.key === "Escape" && onClose();
//     document.addEventListener("keydown", onKey);
//     return () => document.removeEventListener("keydown", onKey);
//   }, [onClose]);

//   return (
//     <div className="lq-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
//       <div className="lq-modal" style={{ maxWidth: width }}>
//         <div className="lq-modal-header" style={headerStyle}>
//           <div className="lq-modal-title">
//             <i className={`bi ${icon}`} style={iconColor ? { color: iconColor } : undefined}></i>
//             {title}
//           </div>
//           <button className="lq-modal-close" onClick={onClose} aria-label="Close">
//             <i className="bi bi-x-lg"></i>
//           </button>
//         </div>
//         <div className="lq-modal-body">{children}</div>
//         {footer && <div className="lq-modal-footer">{footer}</div>}
//       </div>
//     </div>
//   );
// }

// function InfoRow({ label, value }) {
//   return (
//     <div className="lq-info-row">
//       <span className="lq-info-label">{label}</span>
//       <span className="lq-info-value">{value || "-"}</span>
//     </div>
//   );
// }

// // ─── ACTION MODAL (Update Lead Status) ────────────────────────────
// export function ActionModal({ lead, projects, onClose, onSaved, onOpenWa }) {
//   const [status, setStatus] = useState("");
//   const [project, setProject] = useState("");
//   const [importantNote, setImportantNote] = useState("");
//   const [purpose, setPurpose] = useState("");
//   const [siteVisitDate, setSiteVisitDate] = useState("");
//   const [qualifiedNext, setQualifiedNext] = useState("");
//   const [nextFollowDate, setNextFollowDate] = useState("");
//   const [reason, setReason] = useState("");
//   const [remark, setRemark] = useState(lead.remark || "");
//   const [saving, setSaving] = useState("");
//   const [conflict, setConflict] = useState(null);
//   const savingRef = useRef(false);

//   const changeStatus = (s) => {
//     setStatus(s);
//     setReason("");
//     if (s !== "Qualified") {
//       setPurpose("");
//       setRemark((r) => updatePurposeInRemark(r, ""));
//     }
//   };

//   const changePurpose = (p) => {
//     setPurpose(p);
//     setRemark((r) => updatePurposeInRemark(r, p));
//   };

//   const finish = () => {
//     savingRef.current = false;
//     setSaving("");
//   };

//   const save = async () => {
//     if (savingRef.current) {
//       toast.error("Please wait, already saving...");
//       return;
//     }
//     if (!status) return toast.error("Please select a status");

//     const data = {
//       uniqueId: lead.uniqueId,
//       rowNumber: lead.rowNumber,
//       status,
//       remark: remark.trim(),
//       currentFollowCount: lead.followCount || 0,
//       timestamp: new Date().toISOString(),
//     };

//     if (status === "Qualified") {
//       if (!project) return toast.error("Please select a project");
//       if (!purpose) return toast.error("Please select purpose");
//       data.qualifiedNextFollowupDate = qualifiedNext || "";
//       data.projectSelection = project;
//       data.importantNote = importantNote.trim();
//       data.purpose = purpose;
//       data.siteVisitDate = siteVisitDate;
//       if (siteVisitDate && new Date(siteVisitDate) <= new Date()) {
//         return toast.error("Site visit date must be a future time");
//       }
//     }

//     if (status === "Not Qualified" || status === "Not Interested") {
//       if (!reason.trim()) return toast.error("Please enter reason for " + status);
//       data.notQualifiedReason = reason.trim();
//     }

//     if (status === "Next Followup Required") data.nextFollowDate = nextFollowDate;
//     if (WHATSAPP_STATUSES.includes(status)) data.sendWhatsAppDetails = "No"; // WhatsApp is the separate quick-send button

//     savingRef.current = true;
//     try {
//       if (status === "Qualified" && siteVisitDate) {
//         setSaving("Checking slot...");
//         const slot = await callLQ("checkSiteVisitSlot", project, siteVisitDate, lead.uniqueId);
//         if (slot && slot.available === false) {
//           setConflict({ conflicts: slot.conflicts || [], project, date: siteVisitDate });
//           finish();
//           return;
//         }
//       }

//       setSaving("Saving...");
//       data.clientTimestamp = new Date().toISOString();
//       data.requestId = data.uniqueId + "_" + Date.now();
//       const r = await callLQ("updateLeadAction", data);
//       finish();
//       if (r && r.success) {
//         toast.success("Lead updated!");
//         onSaved(r);
//       } else {
//         toast.error((r && r.message) || "Error updating lead");
//         if (r && r.wasDuplicate) onSaved(r);
//       }
//     } catch (e) {
//       finish();
//       toast.error("Error: " + e.message);
//     }
//   };

//   return (
//     <>
//       <LqModal
//         title="Update Lead Status"
//         icon="bi-pencil-square"
//         onClose={onClose}
//         footer={
//           <>
//             <button className="lq-btn lq-btn-secondary" onClick={onClose}>Cancel</button>
//             <button className="lq-btn lq-btn-primary" onClick={save} disabled={!!saving}>
//               <i className={`bi ${saving ? "bi-hourglass-split lq-spin" : "bi-save"}`}></i>
//               {saving || "Save Changes"}
//             </button>
//           </>
//         }
//       >
//         <div className="lq-info-card">
//           <InfoRow label="Customer Name" value={lead.customerName} />
//           <InfoRow label="Unique ID" value={lead.uniqueId} />
//           <InfoRow label="Contact" value={lead.customerContact} />
//           <InfoRow label="Interested In" value={lead.interestedIn} />
//           <InfoRow label="Lead Generated By" value={lead.leadGeneratedBy} />
//           <InfoRow label="Lead Remark (Enquiry)" value={lead.leadRemark} />
//           <InfoRow label="Current Follow-up Count" value={String(lead.followCount || "0")} />
//         </div>

//         <select className="lq-input" value={status} onChange={(e) => changeStatus(e.target.value)}>
//           <option value="">-- Select Status --</option>
//           {STATUSES.map((s) => (
//             <option key={s.value} value={s.value}>{s.label}</option>
//           ))}
//         </select>

//         {status === "Qualified" && (
//           <div className="lq-section">
//             <div className="lq-group">
//               <label className="lq-label">Project Selection <span className="lq-req">*</span></label>
//               <select className="lq-input" value={project} onChange={(e) => setProject(e.target.value)}>
//                 <option value="">{projects === null ? "Loading..." : "-- Select Project --"}</option>
//                 {(projects || []).map((p) => (
//                   <option key={p} value={p}>{p}</option>
//                 ))}
//               </select>
//             </div>
//             <div className="lq-group">
//               <label className="lq-label">Important Note for this Lead</label>
//               <textarea className="lq-input" rows={3} value={importantNote}
//                 placeholder="Enter any important note about this lead..."
//                 onChange={(e) => setImportantNote(e.target.value)} />
//             </div>
//             <div className="lq-group">
//               <label className="lq-label">Purpose <span className="lq-req">*</span></label>
//               <select className="lq-input" value={purpose} onChange={(e) => changePurpose(e.target.value)}>
//                 <option value="">-- Select Purpose --</option>
//                 <option value="Residential">🏠 Residential</option>
//                 <option value="Investment">📈 Investment</option>
//                 <option value="Rental">🔑 Rental</option>
//               </select>
//             </div>
//             <div className="lq-group">
//               <label className="lq-label">Planned Date &amp; Time for Site Visit</label>
//               <input type="datetime-local" className="lq-input" value={siteVisitDate}
//                 onChange={(e) => setSiteVisitDate(e.target.value)} />
//               <div className="lq-hint"><i className="bi bi-info-circle"></i> Optional. Select future date and time if discussed</div>
//             </div>
//             <div className="lq-group">
//               <label className="lq-label">Next Follow-up Date (After Qualification)</label>
//               <input type="datetime-local" className="lq-input" value={qualifiedNext}
//                 onChange={(e) => setQualifiedNext(e.target.value)} />
//               <div className="lq-hint"><i className="bi bi-info-circle"></i> Optional. Leave empty to auto-set 48 hours from now</div>
//             </div>
//           </div>
//         )}

//         {status === "Next Followup Required" && (
//           <div className="lq-section">
//             <div className="lq-group">
//               <label className="lq-label">
//                 Next Follow-up Date &amp; Time <span className="lq-hint-inline">(Leave empty for auto +24 hours)</span>
//               </label>
//               <input type="datetime-local" className="lq-input" step="60" value={nextFollowDate}
//                 onChange={(e) => setNextFollowDate(e.target.value)} />
//               <div className="lq-hint"><i className="bi bi-info-circle"></i> If only date selected, time auto-set between 10:00-13:00 or 14:00-18:00</div>
//             </div>
//           </div>
//         )}

//         {WHATSAPP_STATUSES.includes(status) && (
//           <div className="lq-section lq-wa-section">
//             <h4><i className="bi bi-whatsapp"></i> WhatsApp</h4>
//             <div className="lq-wa-row">
//               <div>
//                 Send project details directly on WhatsApp
//                 <div className="lq-wa-contact">Contact: <strong>{lead.customerContact || "-"}</strong></div>
//               </div>
//               <button className="lq-wa-send" onClick={() => onOpenWa(lead)}>
//                 <i className="bi bi-whatsapp"></i> Send on WhatsApp
//               </button>
//             </div>
//           </div>
//         )}

//         {(status === "Not Qualified" || status === "Not Interested") && (
//           <div className="lq-group lq-section">
//             <label className="lq-label">Reason for Not Qualified <span className="lq-req">*</span></label>
//             <input type="text" className="lq-input" value={reason}
//               placeholder="Enter reason why the lead is not qualified"
//               onChange={(e) => setReason(e.target.value)} />
//           </div>
//         )}

//         <div className="lq-group lq-section">
//           <label className="lq-label">Remark</label>
//           <textarea className="lq-input" rows={4} value={remark}
//             placeholder="Enter any additional remarks..." onChange={(e) => setRemark(e.target.value)} />
//         </div>
//       </LqModal>

//       {conflict && <SlotConflict {...conflict} onClose={() => setConflict(null)} />}
//     </>
//   );
// }

// function SlotConflict({ conflicts, project, date, onClose }) {
//   const d = new Date(date);
//   const p = (n) => String(n).padStart(2, "0");
//   const dateStr = `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`;
//   return (
//     <LqModal title="Time Slot Conflict!" icon="bi-calendar-x" onClose={onClose} width={480}
//       headerStyle={{ background: "linear-gradient(135deg,#ef4444,#dc2626)", color: "#fff" }}
//       footer={<button className="lq-btn lq-btn-primary" onClick={onClose}><i className="bi bi-calendar-event"></i> Change Time</button>}>
//       <div className="lq-hint" style={{ marginTop: 0, marginBottom: 12 }}>30-minute gap required between visits</div>
//       <div className="lq-alert lq-alert-yellow">
//         <i className="bi bi-clock"></i>
//         <div>
//           <div className="lq-small-strong">You requested:</div>
//           <div style={{ fontWeight: 700 }}>{dateStr}</div>
//           <div className="lq-small">Project: {project}</div>
//         </div>
//       </div>
//       <div className="lq-conflict-title"><i className="bi bi-exclamation-triangle"></i> Already scheduled in this time frame:</div>
//       {conflicts.map((c) => (
//         <div key={c.uniqueId + c.scheduledTime} className="lq-conflict-card">
//           <div>
//             <div style={{ fontWeight: 600 }}>{c.customerName || "-"}</div>
//             <div className="lq-small">ID: {c.uniqueId || "-"}</div>
//           </div>
//           <div style={{ textAlign: "right" }}>
//             <div style={{ fontWeight: 600, color: "#dc2626" }}>{c.scheduledTime || "-"}</div>
//             <div className="lq-small">{c.project || "-"}</div>
//           </div>
//         </div>
//       ))}
//       <div className="lq-alert lq-alert-green">
//         <i className="bi bi-lightbulb"></i>
//         <div>Please select a time that is <strong>at least 30 minutes</strong> before or after the existing visit.</div>
//       </div>
//     </LqModal>
//   );
// }

// // ─── WHATSAPP QUICK-SEND ──────────────────────────────────────────
// export function WaPopup({ lead, bdmName, onClose }) {
//   const [project, setProject] = useState(() => matchWaProject(lead.projectSelection));
//   const [message, setMessage] = useState(() => {
//     const p = matchWaProject(lead.projectSelection);
//     return p ? buildProjectTemplate(p, bdmName) : buildGeneralTemplate(lead.customerName, bdmName);
//   });

//   const changeProject = (p) => {
//     setProject(p);
//     setMessage(p ? buildProjectTemplate(p, bdmName) : buildGeneralTemplate(lead.customerName, bdmName));
//   };

//   const send = () => {
//     if (!message.trim()) return toast.error("Message is empty — please type or select a project");
//     openWhatsApp(lead.customerContact, message.trim());
//     onClose();
//     toast.success("WhatsApp opened" + (lead.customerName ? " for " + lead.customerName : ""));
//   };

//   const proj = WA_PROJECTS[project];

//   return (
//     <LqModal title="Send WhatsApp" icon="bi-whatsapp" onClose={onClose} width={520}
//       headerStyle={{ background: "linear-gradient(135deg,#25D366,#128C7E)", color: "#fff" }}
//       footer={
//         <>
//           <button className="lq-btn lq-btn-secondary" onClick={onClose}>Cancel</button>
//           <button className="lq-btn lq-btn-wa" onClick={send}><i className="bi bi-whatsapp"></i> Send on WhatsApp</button>
//         </>
//       }>
//       <div className="lq-wa-lead">
//         <div className={`lq-avatar ${getAvatarColor(lead.customerName)}`}>{getInitials(lead.customerName)}</div>
//         <div>
//           <div style={{ fontWeight: 600 }}>{lead.customerName || "-"}</div>
//           <div className="lq-small"><i className="bi bi-telephone"></i> +91 {lead.customerContact || ""}</div>
//         </div>
//       </div>

//       <div className="lq-group">
//         <label className="lq-label"><span className="lq-step">1</span> Select Project</label>
//         <select className="lq-input" value={project} onChange={(e) => changeProject(e.target.value)}>
//           <option value="">— Choose a project —</option>
//           {Object.keys(WA_PROJECTS).map((name) => (
//             <option key={name} value={name}>{name} ({WA_PROJECTS[name].label})</option>
//           ))}
//         </select>
//         <div className="lq-wa-badge">
//           <span className="lq-dot"></span>
//           {project || "General Enquiry"}
//           <span className="lq-wa-badge-type">{proj ? proj.type : "no project selected"}</span>
//         </div>
//         {proj && (
//           <div className="lq-chips">
//             {proj.location && <a href={proj.location} target="_blank" rel="noreferrer" className="lq-chip">Location</a>}
//             {proj.layout && <a href={proj.layout} target="_blank" rel="noreferrer" className="lq-chip">Layout</a>}
//             {proj.brochure && <a href={proj.brochure} target="_blank" rel="noreferrer" className="lq-chip">Brochure</a>}
//             {proj.Video && <a href={proj.Video} target="_blank" rel="noreferrer" className="lq-chip">Video</a>}
//           </div>
//         )}
//       </div>

//       <div className="lq-group">
//         <label className="lq-label"><span className="lq-step">2</span> Message Preview <span className="lq-hint-inline"><i className="bi bi-pencil"></i> Editable</span></label>
//         <textarea className="lq-input lq-wa-textarea" rows={12} value={message} onChange={(e) => setMessage(e.target.value)} />
//       </div>
//     </LqModal>
//   );
// }

// // ─── ASSIGN / REASSIGN ────────────────────────────────────────────
// export function AssignModal({ lead, bdmList, onClose, onAssigned }) {
//   const [doer, setDoer] = useState(() => {
//     const cur = String(lead.doer || "").trim().toLowerCase();
//     return (bdmList || []).find((u) => String(u).toLowerCase() === cur) || "";
//   });
//   const [busy, setBusy] = useState(false);

//   const confirm = async () => {
//     if (!doer) return toast.error("Please select a BDM");
//     setBusy(true);
//     try {
//       const res = await callLQ("reassignLeadDoer", { uniqueId: lead.uniqueId, rowNumber: lead.rowNumber, newDoer: doer });
//       if (!res || !res.success) {
//         toast.error((res && res.message) || "Assign failed");
//         setBusy(false);
//         return;
//       }
//       toast.success("Assigned to " + res.newDoer);
//       onAssigned();
//     } catch (e) {
//       toast.error("Assign error: " + e.message);
//       setBusy(false);
//     }
//   };

//   return (
//     <LqModal title="Assign Lead" icon="bi-person-plus" onClose={onClose} width={520}
//       footer={
//         <>
//           <button className="lq-btn lq-btn-secondary" onClick={onClose}>Cancel</button>
//           <button className="lq-btn lq-btn-primary" onClick={confirm} disabled={busy}>
//             <i className="bi bi-check-lg"></i> {busy ? "Assigning..." : "Assign"}
//           </button>
//         </>
//       }>
//       <div className="lq-info-card">
//         <InfoRow label="Lead" value={`${lead.uniqueId || "-"} - ${lead.customerName || "-"}`} />
//       </div>
//       <div className="lq-group">
//         <label className="lq-label">Assign To (BDM)</label>
//         <select className="lq-input" value={doer} onChange={(e) => setDoer(e.target.value)} disabled={bdmList === null}>
//           <option value="">{bdmList === null ? "Loading..." : "-- Select BDM --"}</option>
//           {(bdmList || []).map((u) => (
//             <option key={u} value={u}>{u}</option>
//           ))}
//         </select>
//       </div>
//       <div className="lq-small">After assigning, this lead will show only in that BDM dashboard.</div>
//     </LqModal>
//   );
// }

// // ─── SYNC FMS ─────────────────────────────────────────────────────
// export function SyncModal({ onClose, onSynced }) {
//   const [step, setStep] = useState(1); // 1 info, 2 preview, 3 running, 4 done
//   const [busy, setBusy] = useState(false);
//   const [preview, setPreview] = useState(null);
//   const [result, setResult] = useState(null);

//   const runPreview = async () => {
//     setBusy(true);
//     try {
//       const r = await callLQ("previewFMSSync");
//       setBusy(false);
//       if (!r || !r.success) return toast.error((r && r.message) || "Error during preview");
//       setPreview(r);
//       setStep(2);
//     } catch (e) {
//       setBusy(false);
//       toast.error("Error: " + e.message);
//     }
//   };

//   const runSync = async () => {
//     const n = preview?.orphans?.length || 0;
//     if (!n) return toast.error("Nothing to delete");
//     if (!window.confirm("⚠️ Are you sure you want to DELETE " + n + " row(s) from FMS?\n\nThis cannot be undone!")) return;
//     setStep(3);
//     try {
//       const r = await callLQ("syncFMSWithLeads");
//       setResult(r);
//       setStep(4);
//       if (r && r.success) {
//         toast.success(r.deleted + " rows deleted from FMS!");
//         onSynced();
//       } else {
//         toast.error("Sync failed: " + (r && r.message));
//       }
//     } catch (e) {
//       setResult({ success: false, message: e.message });
//       setStep(4);
//       toast.error("Error: " + e.message);
//     }
//   };

//   const orphans = preview?.orphans || [];

//   return (
//     <LqModal title="Sync FMS with Leads" icon="bi-arrow-repeat" onClose={onClose}
//       footer={
//         <>
//           <button className="lq-btn lq-btn-secondary" onClick={onClose}>Close</button>
//           {step === 2 && orphans.length > 0 && (
//             <button className="lq-btn lq-btn-danger" onClick={runSync}>
//               <i className="bi bi-trash"></i> Delete {orphans.length} Rows
//             </button>
//           )}
//         </>
//       }>
//       {step === 1 && (
//         <div className="lq-center">
//           <i className="bi bi-arrow-left-right lq-big-icon" style={{ color: "#0ea5e9" }}></i>
//           <h3>What does this do?</h3>
//           <p className="lq-muted">
//             Compares <strong>Unique IDs (Column B)</strong> between Leads and FMS sheets. If any ID exists in FMS but{" "}
//             <strong>NOT</strong> in Leads, that entire row will be deleted from FMS and rows will shift up.
//           </p>
//           <button className="lq-btn lq-btn-primary" onClick={runPreview} disabled={busy}>
//             <i className={`bi ${busy ? "bi-hourglass-split lq-spin" : "bi-eye"}`}></i>
//             {busy ? "Scanning..." : "Preview Changes"}
//           </button>
//         </div>
//       )}

//       {step === 2 && (
//         <>
//           <div className="lq-sync-stats">
//             <div className="lq-stat lq-stat-green"><i className="bi bi-check-circle"></i><div><b>{preview.matched || 0}</b><span>Matched</span></div></div>
//             <div className="lq-stat lq-stat-red"><i className="bi bi-trash"></i><div><b>{orphans.length}</b><span>To Delete</span></div></div>
//             <div className="lq-stat lq-stat-blue"><i className="bi bi-database"></i><div><b>{preview.leadsCount || 0}</b><span>In Leads</span></div></div>
//           </div>
//           {orphans.length > 0 ? (
//             <>
//               <h4 className="lq-danger-title"><i className="bi bi-exclamation-triangle"></i> Rows that will be DELETED from FMS:</h4>
//               <div className="lq-orphan-list">
//                 {orphans.map((o) => (
//                   <div key={o.row} className="lq-orphan-item">
//                     <span className="lq-orphan-id">{o.uniqueId}</span>
//                     <span>{o.customerName || "N/A"}</span>
//                     <span className="lq-small">Row {o.row}</span>
//                   </div>
//                 ))}
//               </div>
//             </>
//           ) : (
//             <div className="lq-center">
//               <i className="bi bi-check-circle lq-big-icon" style={{ color: "#10b981" }}></i>
//               <h3 style={{ color: "#10b981" }}>All Synced!</h3>
//               <p className="lq-muted">Every FMS record has a matching Unique ID in the Leads sheet. Nothing to delete.</p>
//             </div>
//           )}
//         </>
//       )}

//       {step === 3 && (
//         <div className="lq-center">
//           <div className="lq-spinner"></div>
//           <h3>Deleting orphan rows...</h3>
//           <p className="lq-muted">Please wait, do not close this window.</p>
//         </div>
//       )}

//       {step === 4 && (
//         <div className="lq-center">
//           <i className="bi bi-check2-all lq-big-icon" style={{ color: "#10b981" }}></i>
//           <h3 style={{ color: "#10b981" }}>Sync Complete!</h3>
//           <p className="lq-muted">
//             {result && result.success
//               ? "Successfully deleted " + result.deleted + " orphan row(s) from FMS. All remaining rows have been shifted up."
//               : "Error: " + ((result && result.message) || "Unknown error")}
//           </p>
//           {result?.deletedIds?.length > 0 && (
//             <div className="lq-chips" style={{ justifyContent: "center" }}>
//               {result.deletedIds.map((id) => <span key={id} className="lq-chip lq-chip-red">{id}</span>)}
//             </div>
//           )}
//         </div>
//       )}
//     </LqModal>
//   );
// }

// // ─── DUPLICATE REVIEW ─────────────────────────────────────────────
// function CompareCard({ kind, title, sub, l, date, fallbackContact }) {
//   return (
//     <div className={`lq-compare-card ${kind}`}>
//       <div className="lq-compare-head">
//         <i className={`bi ${kind === "original" ? "bi-patch-check" : "bi-files"}`}></i>
//         <div><div style={{ fontWeight: 700 }}>{title}</div><div className="lq-small">{sub}</div></div>
//       </div>
//       <InfoRow label="Unique ID" value={l.uniqueId} />
//       <InfoRow label="Customer Name" value={l.customerName} />
//       <InfoRow label="Contact" value={l.customerContact || fallbackContact} />
//       <InfoRow label="Interested In" value={l.interestedIn} />
//       <InfoRow label="Lead Generated By" value={l.leadGeneratedBy} />
//       <InfoRow label="Date Added" value={formatDate(date)} />
//     </div>
//   );
// }

// export function DuplicateModal({ lead, onClose, onDone }) {
//   const [busy, setBusy] = useState("");
//   const orig = lead.originalLead || {};

//   const deleteOriginal = async () => {
//     if (!lead.originalLead) return toast.error("Original lead info not found");
//     if (!window.confirm(
//       "⚠️ DELETE ORIGINAL LEAD?\n\nThis will DELETE:\n• Unique ID: " + orig.uniqueId + "\n• Customer: " + orig.customerName +
//       "\n\nAnd KEEP:\n• Unique ID: " + lead.uniqueId + "\n• Customer: " + lead.customerName +
//       "\n\nThis will delete from both FMS and Leads sheets.\nContinue?")) return;
//     setBusy("orig");
//     try {
//       const r = await callLQ("deleteOriginalLead", {
//         uniqueId: orig.uniqueId, fmsRowNumber: orig.rowNumber, customerContact: lead.customerContact,
//         customerName: orig.customerName, interestedIn: orig.interestedIn, keptUniqueId: lead.uniqueId,
//       });
//       setBusy("");
//       if (r && r.success) {
//         toast.success("Original lead deleted!" + (r.deletedFromFMS ? " (FMS ✓)" : "") + (r.deletedFromLeads ? " (Leads ✓)" : ""));
//         onDone();
//       } else toast.error((r && r.message) || "Error deleting original");
//     } catch (e) {
//       setBusy("");
//       toast.error("Error: " + e.message);
//     }
//   };

//   const deleteDuplicate = async () => {
//     if (!window.confirm(
//       "⚠️ DELETE DUPLICATE LEAD?\n\nThis will DELETE:\n• Unique ID: " + lead.uniqueId + "\n• Customer: " + lead.customerName +
//       "\n\nAnd KEEP:\n• Unique ID: " + (orig.uniqueId || "Original") + "\n• Customer: " + (orig.customerName || "Original") +
//       "\n\nThis will delete from both FMS and Leads sheets.\nContinue?")) return;
//     setBusy("dup");
//     try {
//       const r = await callLQ("deleteDuplicateLead", {
//         uniqueId: lead.uniqueId, fmsRowNumber: lead.rowNumber, customerContact: lead.customerContact,
//         customerName: lead.customerName, interestedIn: lead.interestedIn, keptUniqueId: orig.uniqueId || "",
//       });
//       setBusy("");
//       if (r && r.success) {
//         toast.success("Duplicate lead deleted!" + (r.deletedFromFMS ? " (FMS ✓)" : "") + (r.deletedFromLeads ? " (Leads ✓)" : ""));
//         onDone();
//       } else toast.error((r && r.message) || "Error deleting duplicate");
//     } catch (e) {
//       setBusy("");
//       toast.error("Error: " + e.message);
//     }
//   };

//   return (
//     <LqModal title="Duplicate Lead Detected" icon="bi-files" iconColor="#f59e0b" onClose={onClose} width={750}>
//       <div className="lq-alert lq-alert-yellow">
//         <i className="bi bi-info-circle"></i>
//         <div>This lead has the <strong>same contact number</strong> as an existing lead. Please review both leads below and choose an action.</div>
//       </div>
//       <div className="lq-compare">
//         <CompareCard kind="original" title="Original Lead" sub="(Older Entry)" l={orig} date={orig.timestamp} fallbackContact={lead.customerContact} />
//         <CompareCard kind="duplicate" title="Duplicate Lead" sub="(Newer Entry)" l={lead} date={lead.plannedDate} fallbackContact={lead.customerContact} />
//       </div>
//       <div className="lq-dup-actions">
//         <button className="lq-btn lq-btn-success" disabled={!!busy} onClick={() => { toast.success("Both leads kept"); onClose(); }}>
//           <i className="bi bi-check2-all"></i> Keep Both
//         </button>
//         <button className="lq-btn lq-btn-warning" disabled={!!busy} onClick={deleteOriginal}>
//           <i className="bi bi-trash"></i> {busy === "orig" ? "Deleting..." : "Delete Original (Keep New)"}
//         </button>
//         <button className="lq-btn lq-btn-danger" disabled={!!busy} onClick={deleteDuplicate}>
//           <i className="bi bi-trash-fill"></i> {busy === "dup" ? "Deleting..." : "Delete Duplicate (Keep Old)"}
//         </button>
//       </div>
//     </LqModal>
//   );
// }

// // ─── EDIT NAME / CONTACT ──────────────────────────────────────────
// export function EditModal({ lead, onClose, onSaved }) {
//   const [name, setName] = useState(lead.customerName || "");
//   const [contact, setContact] = useState(lead.customerContact || "");
//   const [busy, setBusy] = useState(false);

//   const save = async () => {
//     const newName = name.trim();
//     const newContact = contact.trim();
//     if (!newName) return toast.error("Please enter customer name");
//     if (!newContact) return toast.error("Please enter contact number");
//     if (newContact.replace(/\D/g, "").length < 10) return toast.error("Contact must have at least 10 digits");
//     if (newName === lead.customerName && newContact === lead.customerContact) return toast.error("No changes made");

//     let msg = "✏️ Update lead info?\n\n";
//     if (newName !== lead.customerName) msg += "Name: " + lead.customerName + " → " + newName + "\n";
//     if (newContact !== lead.customerContact) msg += "Contact: " + lead.customerContact + " → " + newContact + "\n";
//     msg += "\nBoth FMS and Leads sheets will be updated.";
//     if (!window.confirm(msg)) return;

//     setBusy(true);
//     try {
//       const r = await callLQ("editLeadInfo", {
//         uniqueId: lead.uniqueId, rowNumber: lead.rowNumber, oldName: lead.customerName,
//         oldContact: lead.customerContact, newName, newContact,
//       });
//       if (r && r.success) {
//         toast.success("Lead updated successfully!" + (r.updatedInFMS ? " (FMS ✓)" : "") + (r.updatedInLeads ? " (Leads ✓)" : ""));
//         onSaved();
//       } else {
//         toast.error((r && r.message) || "Error updating lead");
//         setBusy(false);
//       }
//     } catch (e) {
//       toast.error("Error: " + e.message);
//       setBusy(false);
//     }
//   };

//   return (
//     <LqModal title="Edit Lead Information" icon="bi-pencil" onClose={onClose} width={480}
//       footer={
//         <>
//           <button className="lq-btn lq-btn-secondary" onClick={onClose}>Cancel</button>
//           <button className="lq-btn lq-btn-primary" onClick={save} disabled={busy}>
//             <i className={`bi ${busy ? "bi-hourglass-split lq-spin" : "bi-save"}`}></i> {busy ? "Saving..." : "Save Changes"}
//           </button>
//         </>
//       }>
//       <div className="lq-info-card"><InfoRow label="Unique ID" value={lead.uniqueId} /></div>
//       <div className="lq-group">
//         <label className="lq-label">Customer Name <span className="lq-req">*</span></label>
//         <input className="lq-input" autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Enter customer name" />
//         <div className="lq-hint">Previous: <span className="lq-prev">{lead.customerName || "-"}</span></div>
//       </div>
//       <div className="lq-group">
//         <label className="lq-label">Contact Number <span className="lq-req">*</span></label>
//         <input className="lq-input" type="tel" value={contact} onChange={(e) => setContact(e.target.value)} placeholder="Enter contact number" />
//         <div className="lq-hint">Previous: <span className="lq-prev">{lead.customerContact || "-"}</span></div>
//       </div>
//       <div className="lq-alert lq-alert-yellow">
//         <i className="bi bi-info-circle"></i>
//         <div>Changes will be updated in both <strong>FMS</strong> and <strong>Leads</strong> sheets</div>
//       </div>
//     </LqModal>
//   );
// }

// // ─── REMINDER PANEL (follow-ups due today) ────────────────────────
// const SECTIONS = [
//   ["overdue", "⚠️ Overdue", "#ef4444"],
//   ["critical", "🔴 Due Now (5 min or less)", "#dc2626"],
//   ["urgent", "🟡 Due in 10 minutes", "#f59e0b"],
//   ["soon", "🟠 Due in 30 minutes", "#f97316"],
//   ["upcoming", "🔵 Due in 1 hour", "#0ea5e9"],
//   ["later", "📋 Later Today", "#10b981"],
// ];

// function timeText(diffMin) {
//   if (diffMin < 0) {
//     const o = Math.abs(diffMin);
//     return [o >= 60 ? Math.floor(o / 60) + "h " + (o % 60) + "m overdue" : o + " min overdue", "time-overdue"];
//   }
//   if (diffMin <= 5) return [diffMin + " min left", "time-critical"];
//   if (diffMin <= 10) return [diffMin + " min left", "time-urgent"];
//   if (diffMin <= 60) return [diffMin + " min left", "time-upcoming"];
//   return [Math.floor(diffMin / 60) + "h " + (diffMin % 60) + "m left", "time-later"];
// }

// export function ReminderPanel({ buckets, onClose, onOpenLead }) {
//   const now = new Date();
//   return (
//     <>
//       <div className="lq-panel-overlay" onClick={onClose}></div>
//       <div className="lq-side-panel">
//         <div className="lq-side-head">
//           <div className="lq-side-title">
//             <i className="bi bi-bell-fill"></i>
//             <div>
//               <div>Follow-Up Reminders</div>
//               <div className="lq-side-sub">{formatDate(now)}</div>
//             </div>
//           </div>
//           <button className="lq-side-close" onClick={onClose}><i className="bi bi-x-lg"></i></button>
//         </div>
//         <div className="lq-side-body">
//           {buckets.total === 0 ? (
//             <div className="lq-center">
//               <i className="bi bi-check-circle lq-big-icon" style={{ color: "#10b981" }}></i>
//               <h3>All Clear!</h3>
//               <p className="lq-muted">No follow-ups scheduled for today</p>
//             </div>
//           ) : (
//             SECTIONS.filter(([k]) => buckets[k].length > 0).map(([k, title, color]) => (
//               <div key={k}>
//                 <div className="lq-rem-section" style={{ color }}><i className="bi bi-clock"></i> {title} ({buckets[k].length})</div>
//                 {buckets[k].map((item) => {
//                   const [txt, cls] = timeText(item.diffMin);
//                   const l = item.lead;
//                   const hh = String(item.plannedDate.getHours()).padStart(2, "0");
//                   const mm = String(item.plannedDate.getMinutes()).padStart(2, "0");
//                   return (
//                     <div key={l.uniqueId} className={`lq-rem-card ${k}`} onClick={() => { onClose(); onOpenLead(l.uniqueId); }}>
//                       <div className="lq-rem-top">
//                         <strong>{l.customerName || "-"}</strong>
//                         <span className={`lq-time-badge ${cls}`}><i className="bi bi-clock"></i> {txt}</span>
//                       </div>
//                       <div className="lq-small"><i className="bi bi-telephone"></i> {l.customerContact || "-"} &nbsp; <i className="bi bi-alarm"></i> {hh}:{mm}</div>
//                       <div className="lq-tiny">{l.interestedIn || "-"} • Follow-up #{l.followCount || 0} • {l.uniqueId}</div>
//                     </div>
//                   );
//                 })}
//               </div>
//             ))
//           )}
//         </div>
//         <div className="lq-side-foot"><button className="lq-btn lq-btn-secondary" onClick={onClose}>Dismiss All</button></div>
//       </div>
//     </>
//   );
// }

// // ─── AI ASSISTANT ─────────────────────────────────────────────────
// const QUICK_PROMPTS = [
//   ["5+ follow-ups no response", "Which leads have 5 or more follow-ups with no response?"],
//   ["Who to call today?", "Who should I prioritize calling today based on planned dates?"],
//   ["BDM load summary", "Which BDM has the most unassigned or overloaded leads?"],
//   ["Cold leads status", "Show me all Cold leads and when they are due next."],
//   ["Today's summary", "Give me a summary of today's lead activity."],
// ];

// const hhmm = () => {
//   const n = new Date();
//   return String(n.getHours()).padStart(2, "0") + ":" + String(n.getMinutes()).padStart(2, "0");
// };

// function buildLeadsContext(leads) {
//   if (!leads || leads.length === 0) return "No lead data currently loaded.";
//   const today = new Date();
//   today.setHours(0, 0, 0, 0);
//   const lines = ["CURRENT LEADS DATA (" + leads.length + " total leads, as of " + today.toDateString() + "):"];
//   lines.push("Fields: UniqueID | CustomerName | Contact | InterestedIn | LeadGeneratedBy | FollowCount | Status | PlannedDate | Doer | LastRemark | LeadRemark");
//   lines.push("---");
//   leads.forEach((l) => {
//     lines.push([
//       l.uniqueId || "-", l.customerName || "-", l.customerContact || "-", l.interestedIn || "-",
//       l.leadGeneratedBy || "-", l.followCount || 0, l.status || "-", l.plannedDate || "-",
//       l.doer || "Unassigned", l.remark || "-", l.leadRemark || "-",
//     ].join(" | "));
//   });
//   return lines.join("\n");
// }

// const WELCOME = {
//   role: "bot",
//   text: 'Hi! I\'m your LeadFlow AI assistant. I have full knowledge of your leads, follow-up history, BDM assignments, and system data.\n\nAsk me anything — like "Which leads haven\'t responded in 3+ follow-ups?" or "Suggest what to do with Rajesh Kumar."',
//   time: "Just now",
// };

// export function AiPanel({ leads, onClose }) {
//   const [messages, setMessages] = useState([WELCOME]);
//   const [history, setHistory] = useState([]);
//   const [input, setInput] = useState("");
//   const [typing, setTyping] = useState(false);
//   const listRef = useRef(null);

//   useEffect(() => {
//     if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
//   }, [messages, typing]);

//   const send = async (textArg) => {
//     const text = String(textArg ?? input).trim();
//     if (!text || typing) return;
//     setInput("");
//     setMessages((m) => [...m, { role: "user", text, time: hhmm() }]);
//     const newHistory = [...history, { role: "user", content: text }];
//     setHistory(newHistory);
//     setTyping(true);
//     try {
//       const res = await callLQ("askLeadAI", {
//         message: text,
//         history: newHistory.slice(-10),
//         leadsContext: buildLeadsContext(leads),
//         today: new Date().toDateString(),
//       });
//       if (res && res.success) {
//         const reply = res.reply || "No response received.";
//         setHistory((h) => [...h, { role: "assistant", content: reply }]);
//         setMessages((m) => [...m, { role: "bot", text: reply, time: hhmm() }]);
//       } else {
//         setMessages((m) => [...m, { role: "bot", text: "Sorry, I encountered an error: " + (res ? res.message : "Unknown error"), time: hhmm() }]);
//       }
//     } catch {
//       setMessages((m) => [...m, { role: "bot", text: "Connection error. Please try again.", time: hhmm() }]);
//     }
//     setTyping(false);
//   };

//   const clear = () => {
//     setHistory([]);
//     setMessages([{ role: "bot", text: "Chat cleared. How can I help you with your leads?", time: "Just now" }]);
//   };

//   return (
//     <div className="lq-ai-panel">
//       <div className="lq-side-head">
//         <div className="lq-side-title">
//           <i className="bi bi-stars"></i>
//           <div>
//             <div>LeadFlow AI</div>
//             <div className="lq-side-sub">Your lead management assistant</div>
//           </div>
//         </div>
//         <div style={{ display: "flex", gap: 8 }}>
//           <button className="lq-side-close" onClick={clear} title="Clear chat"><i className="bi bi-trash"></i></button>
//           <button className="lq-side-close" onClick={onClose}><i className="bi bi-x-lg"></i></button>
//         </div>
//       </div>
//       <div className="lq-ai-quick">
//         <div className="lq-tiny" style={{ textTransform: "uppercase", marginBottom: 6 }}>Quick questions</div>
//         <div className="lq-chips">
//           {QUICK_PROMPTS.map(([label, prompt]) => (
//             <button key={label} className="lq-ai-quick-btn" onClick={() => send(prompt)}>{label}</button>
//           ))}
//         </div>
//       </div>
//       <div className="lq-ai-messages" ref={listRef}>
//         {messages.map((m, i) => (
//           <div key={i} className={m.role === "user" ? "lq-ai-user" : "lq-ai-bot"}>
//             <div className={m.role === "user" ? "lq-ai-bubble-user" : "lq-ai-bubble-bot"}>{m.text}</div>
//             <div className="lq-tiny">{m.time}</div>
//           </div>
//         ))}
//         {typing && (
//           <div className="lq-ai-bot"><div className="lq-ai-bubble-bot lq-ai-typing"><span></span><span></span><span></span></div></div>
//         )}
//       </div>
//       <div className="lq-ai-input">
//         <textarea rows={1} value={input} placeholder="Ask about your leads..."
//           onChange={(e) => setInput(e.target.value)}
//           onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }} />
//         <button onClick={() => send()} disabled={typing}><i className="bi bi-send-fill"></i></button>
//       </div>
//     </div>
//   );
// }


import { useEffect, useRef, useState } from "react";
import { toast } from "react-toastify";
import { callLQ } from "../../services/leadQualificationApi";
import {
  STATUSES,
  WHATSAPP_STATUSES,
  WA_PROJECTS,
  buildGeneralTemplate,
  buildProjectTemplate,
  buildNoConnectionTemplate,
  formatDate,
  getAvatarColor,
  getInitials,
  matchWaProject,
  openWhatsApp,
  updatePurposeInRemark,
} from "./lqUtils";

// ─── Shared modal shell ───────────────────────────────────────────
export function LqModal({ title, icon, iconColor, onClose, children, footer, width = 600, headerStyle }) {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="lq-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="lq-modal" style={{ maxWidth: width }}>
        <div className="lq-modal-header" style={headerStyle}>
          <div className="lq-modal-title">
            <i className={`bi ${icon}`} style={iconColor ? { color: iconColor } : undefined}></i>
            {title}
          </div>
          <button className="lq-modal-close" onClick={onClose} aria-label="Close">
            <i className="bi bi-x-lg"></i>
          </button>
        </div>
        <div className="lq-modal-body">{children}</div>
        {footer && <div className="lq-modal-footer">{footer}</div>}
      </div>
    </div>
  );
}

function InfoRow({ label, value }) {
  return (
    <div className="lq-info-row">
      <span className="lq-info-label">{label}</span>
      <span className="lq-info-value">{value || "-"}</span>
    </div>
  );
}

// ─── ACTION MODAL (Update Lead Status) ────────────────────────────
export function ActionModal({ lead, projects, onClose, onSaved, onOpenWa }) {
  const [status, setStatus] = useState("");
  const [project, setProject] = useState("");
  const [importantNote, setImportantNote] = useState("");
  const [purpose, setPurpose] = useState("");
  const [siteVisitDate, setSiteVisitDate] = useState("");
  const [qualifiedNext, setQualifiedNext] = useState("");
  const [nextFollowDate, setNextFollowDate] = useState("");
  const [reason, setReason] = useState("");
  const [remark, setRemark] = useState(lead.remark || "");
  const [saving, setSaving] = useState("");
  const [conflict, setConflict] = useState(null);
  const savingRef = useRef(false);

  const changeStatus = (s) => {
    setStatus(s);
    setReason("");
    if (s !== "Qualified") {
      setPurpose("");
      setRemark((r) => updatePurposeInRemark(r, ""));
    }
  };

  const changePurpose = (p) => {
    setPurpose(p);
    setRemark((r) => updatePurposeInRemark(r, p));
  };

  const finish = () => {
    savingRef.current = false;
    setSaving("");
  };

  const save = async () => {
    if (savingRef.current) {
      toast.error("Please wait, already saving...");
      return;
    }
    if (!status) return toast.error("Please select a status");

    const data = {
      uniqueId: lead.uniqueId,
      rowNumber: lead.rowNumber,
      status,
      remark: remark.trim(),
      currentFollowCount: lead.followCount || 0,
      timestamp: new Date().toISOString(),
    };

    if (status === "Qualified") {
      if (!project) return toast.error("Please select a project");
      if (!purpose) return toast.error("Please select purpose");
      data.qualifiedNextFollowupDate = qualifiedNext || "";
      data.projectSelection = project;
      data.importantNote = importantNote.trim();
      data.purpose = purpose;
      data.siteVisitDate = siteVisitDate;
      if (siteVisitDate && new Date(siteVisitDate) <= new Date()) {
        return toast.error("Site visit date must be a future time");
      }
    }

    if (status === "Not Qualified" || status === "Not Interested") {
      if (!reason.trim()) return toast.error("Please enter reason for " + status);
      data.notQualifiedReason = reason.trim();
    }

    if (status === "Next Followup Required") data.nextFollowDate = nextFollowDate;
    if (WHATSAPP_STATUSES.includes(status)) data.sendWhatsAppDetails = "No"; // WhatsApp is the separate quick-send button

    savingRef.current = true;
    try {
      if (status === "Qualified" && siteVisitDate) {
        setSaving("Checking slot...");
        const slot = await callLQ("checkSiteVisitSlot", project, siteVisitDate, lead.uniqueId);
        if (slot && slot.available === false) {
          setConflict({ conflicts: slot.conflicts || [], project, date: siteVisitDate });
          finish();
          return;
        }
      }

      setSaving("Saving...");
      data.clientTimestamp = new Date().toISOString();
      data.requestId = data.uniqueId + "_" + Date.now();
      const r = await callLQ("updateLeadAction", data);
      finish();
      if (r && r.success) {
        toast.success("Lead updated!");
        onSaved(r);
      } else {
        toast.error((r && r.message) || "Error updating lead");
        if (r && r.wasDuplicate) onSaved(r);
      }
    } catch (e) {
      finish();
      toast.error("Error: " + e.message);
    }
  };

  return (
    <>
      <LqModal
        title="Update Lead Status"
        icon="bi-pencil-square"
        onClose={onClose}
        footer={
          <>
            <button className="lq-btn lq-btn-secondary" onClick={onClose}>Cancel</button>
            <button className="lq-btn lq-btn-primary" onClick={save} disabled={!!saving}>
              <i className={`bi ${saving ? "bi-hourglass-split lq-spin" : "bi-save"}`}></i>
              {saving || "Save Changes"}
            </button>
          </>
        }
      >
        <div className="lq-info-card">
          <InfoRow label="Customer Name" value={lead.customerName} />
          <InfoRow label="Unique ID" value={lead.uniqueId} />
          <InfoRow label="Contact" value={lead.customerContact} />
          <InfoRow label="Interested In" value={lead.interestedIn} />
          <InfoRow label="Lead Generated By" value={lead.leadGeneratedBy} />
          <InfoRow label="Lead Remark (Enquiry)" value={lead.leadRemark} />
          <InfoRow label="Current Follow-up Count" value={String(lead.followCount || "0")} />
        </div>

        <select className="lq-input" value={status} onChange={(e) => changeStatus(e.target.value)}>
          <option value="">-- Select Status --</option>
          {STATUSES.map((s) => (
            <option key={s.value} value={s.value}>{s.label}</option>
          ))}
        </select>

        {status === "Qualified" && (
          <div className="lq-section">
            <div className="lq-group">
              <label className="lq-label">Project Selection <span className="lq-req">*</span></label>
              <select className="lq-input" value={project} onChange={(e) => setProject(e.target.value)}>
                <option value="">{projects === null ? "Loading..." : "-- Select Project --"}</option>
                {(projects || []).map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </div>
            <div className="lq-group">
              <label className="lq-label">Important Note for this Lead</label>
              <textarea className="lq-input" rows={3} value={importantNote}
                placeholder="Enter any important note about this lead..."
                onChange={(e) => setImportantNote(e.target.value)} />
            </div>
            <div className="lq-group">
              <label className="lq-label">Purpose <span className="lq-req">*</span></label>
              <select className="lq-input" value={purpose} onChange={(e) => changePurpose(e.target.value)}>
                <option value="">-- Select Purpose --</option>
                <option value="Residential">🏠 Residential</option>
                <option value="Investment">📈 Investment</option>
                <option value="Rental">🔑 Rental</option>
              </select>
            </div>
            <div className="lq-group">
              <label className="lq-label">Planned Date &amp; Time for Site Visit</label>
              <input type="datetime-local" className="lq-input" value={siteVisitDate}
                onChange={(e) => setSiteVisitDate(e.target.value)} />
              <div className="lq-hint"><i className="bi bi-info-circle"></i> Optional. Select future date and time if discussed</div>
            </div>
            <div className="lq-group">
              <label className="lq-label">Next Follow-up Date (After Qualification)</label>
              <input type="datetime-local" className="lq-input" value={qualifiedNext}
                onChange={(e) => setQualifiedNext(e.target.value)} />
              <div className="lq-hint"><i className="bi bi-info-circle"></i> Optional. Leave empty to auto-set 48 hours from now</div>
            </div>
          </div>
        )}

        {status === "Next Followup Required" && (
          <div className="lq-section">
            <div className="lq-group">
              <label className="lq-label">
                Next Follow-up Date &amp; Time <span className="lq-hint-inline">(Leave empty for auto +24 hours)</span>
              </label>
              <input type="datetime-local" className="lq-input" step="60" value={nextFollowDate}
                onChange={(e) => setNextFollowDate(e.target.value)} />
              <div className="lq-hint"><i className="bi bi-info-circle"></i> If only date selected, time auto-set between 10:00-13:00 or 14:00-18:00</div>
            </div>
          </div>
        )}

        {WHATSAPP_STATUSES.includes(status) && (
          <div className="lq-section lq-wa-section">
            <h4><i className="bi bi-whatsapp"></i> WhatsApp</h4>
            <div className="lq-wa-row">
              <div>
                Send project details directly on WhatsApp
                <div className="lq-wa-contact">Contact: <strong>{lead.customerContact || "-"}</strong></div>
              </div>
              <button className="lq-wa-send" onClick={() => onOpenWa(lead, status)}>
                <i className="bi bi-whatsapp"></i> Send on WhatsApp
              </button>
            </div>
          </div>
        )}

        {(status === "Not Qualified" || status === "Not Interested") && (
          <div className="lq-group lq-section">
            <label className="lq-label">Reason for Not Qualified <span className="lq-req">*</span></label>
            <input type="text" className="lq-input" value={reason}
              placeholder="Enter reason why the lead is not qualified"
              onChange={(e) => setReason(e.target.value)} />
          </div>
        )}

        <div className="lq-group lq-section">
          <label className="lq-label">Remark</label>
          <textarea className="lq-input" rows={4} value={remark}
            placeholder="Enter any additional remarks..." onChange={(e) => setRemark(e.target.value)} />
        </div>
      </LqModal>

      {conflict && <SlotConflict {...conflict} onClose={() => setConflict(null)} />}
    </>
  );
}

function SlotConflict({ conflicts, project, date, onClose }) {
  const d = new Date(date);
  const p = (n) => String(n).padStart(2, "0");
  const dateStr = `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`;
  return (
    <LqModal title="Time Slot Conflict!" icon="bi-calendar-x" onClose={onClose} width={480}
      headerStyle={{ background: "linear-gradient(135deg,#ef4444,#dc2626)", color: "#fff" }}
      footer={<button className="lq-btn lq-btn-primary" onClick={onClose}><i className="bi bi-calendar-event"></i> Change Time</button>}>
      <div className="lq-hint" style={{ marginTop: 0, marginBottom: 12 }}>30-minute gap required between visits</div>
      <div className="lq-alert lq-alert-yellow">
        <i className="bi bi-clock"></i>
        <div>
          <div className="lq-small-strong">You requested:</div>
          <div style={{ fontWeight: 700 }}>{dateStr}</div>
          <div className="lq-small">Project: {project}</div>
        </div>
      </div>
      <div className="lq-conflict-title"><i className="bi bi-exclamation-triangle"></i> Already scheduled in this time frame:</div>
      {conflicts.map((c) => (
        <div key={c.uniqueId + c.scheduledTime} className="lq-conflict-card">
          <div>
            <div style={{ fontWeight: 600 }}>{c.customerName || "-"}</div>
            <div className="lq-small">ID: {c.uniqueId || "-"}</div>
          </div>
          <div style={{ textAlign: "right" }}>
            <div style={{ fontWeight: 600, color: "#dc2626" }}>{c.scheduledTime || "-"}</div>
            <div className="lq-small">{c.project || "-"}</div>
          </div>
        </div>
      ))}
      <div className="lq-alert lq-alert-green">
        <i className="bi bi-lightbulb"></i>
        <div>Please select a time that is <strong>at least 30 minutes</strong> before or after the existing visit.</div>
      </div>
    </LqModal>
  );
}

// ─── WHATSAPP QUICK-SEND ──────────────────────────────────────────
export function WaPopup({ lead, bdmName, status, onClose }) {
  // "No Connection Yet" chosen in the Action modal → call-back message; otherwise the usual ones
  const isNoConnection = status === "No Connection Yet";
  const buildMessage = (p) => {
    if (isNoConnection) return buildNoConnectionTemplate(lead.customerName, p, bdmName);
    return p ? buildProjectTemplate(p, bdmName) : buildGeneralTemplate(lead.customerName, bdmName);
  };

  const [project, setProject] = useState(() => matchWaProject(lead.projectSelection));
  const [message, setMessage] = useState(() => buildMessage(matchWaProject(lead.projectSelection)));

  const changeProject = (p) => {
    setProject(p);
    setMessage(buildMessage(p));
  };

  const send = () => {
    if (!message.trim()) return toast.error("Message is empty — please type or select a project");
    openWhatsApp(lead.customerContact, message.trim());
    onClose();
    toast.success("WhatsApp opened" + (lead.customerName ? " for " + lead.customerName : ""));
  };

  const proj = WA_PROJECTS[project];

  return (
    <LqModal title="Send WhatsApp" icon="bi-whatsapp" onClose={onClose} width={520}
      headerStyle={{ background: "linear-gradient(135deg,#25D366,#128C7E)", color: "#fff" }}
      footer={
        <>
          <button className="lq-btn lq-btn-secondary" onClick={onClose}>Cancel</button>
          <button className="lq-btn lq-btn-wa" onClick={send}><i className="bi bi-whatsapp"></i> Send on WhatsApp</button>
        </>
      }>
      <div className="lq-wa-lead">
        <div className={`lq-avatar ${getAvatarColor(lead.customerName)}`}>{getInitials(lead.customerName)}</div>
        <div>
          <div style={{ fontWeight: 600 }}>{lead.customerName || "-"}</div>
          <div className="lq-small"><i className="bi bi-telephone"></i> +91 {lead.customerContact || ""}</div>
        </div>
      </div>

      <div className="lq-group">
        <label className="lq-label"><span className="lq-step">1</span> Select Project</label>
        <select className="lq-input" value={project} onChange={(e) => changeProject(e.target.value)}>
          <option value="">— Choose a project —</option>
          {Object.keys(WA_PROJECTS).map((name) => (
            <option key={name} value={name}>{name} ({WA_PROJECTS[name].label})</option>
          ))}
        </select>
        <div className="lq-wa-badge">
          <span className="lq-dot"></span>
          {project || "General Enquiry"}
          <span className="lq-wa-badge-type">{proj ? proj.type : "no project selected"}</span>
        </div>
        {proj && (
          <div className="lq-chips">
            {proj.location && <a href={proj.location} target="_blank" rel="noreferrer" className="lq-chip">Location</a>}
            {proj.layout && <a href={proj.layout} target="_blank" rel="noreferrer" className="lq-chip">Layout</a>}
            {proj.brochure && <a href={proj.brochure} target="_blank" rel="noreferrer" className="lq-chip">Brochure</a>}
            {proj.Video && <a href={proj.Video} target="_blank" rel="noreferrer" className="lq-chip">Video</a>}
          </div>
        )}
      </div>

      <div className="lq-group">
        <label className="lq-label"><span className="lq-step">2</span> Message Preview <span className="lq-hint-inline"><i className="bi bi-pencil"></i> Editable</span></label>
        <textarea className="lq-input lq-wa-textarea" rows={12} value={message} onChange={(e) => setMessage(e.target.value)} />
      </div>
    </LqModal>
  );
}

// ─── ASSIGN / REASSIGN ────────────────────────────────────────────
export function AssignModal({ lead, bdmList, onClose, onAssigned }) {
  const [doer, setDoer] = useState(() => {
    const cur = String(lead.doer || "").trim().toLowerCase();
    return (bdmList || []).find((u) => String(u).toLowerCase() === cur) || "";
  });
  const [busy, setBusy] = useState(false);

  const confirm = async () => {
    if (!doer) return toast.error("Please select a BDM");
    setBusy(true);
    try {
      const res = await callLQ("reassignLeadDoer", { uniqueId: lead.uniqueId, rowNumber: lead.rowNumber, newDoer: doer });
      if (!res || !res.success) {
        toast.error((res && res.message) || "Assign failed");
        setBusy(false);
        return;
      }
      toast.success("Assigned to " + res.newDoer);
      onAssigned();
    } catch (e) {
      toast.error("Assign error: " + e.message);
      setBusy(false);
    }
  };

  return (
    <LqModal title="Assign Lead" icon="bi-person-plus" onClose={onClose} width={520}
      footer={
        <>
          <button className="lq-btn lq-btn-secondary" onClick={onClose}>Cancel</button>
          <button className="lq-btn lq-btn-primary" onClick={confirm} disabled={busy}>
            <i className="bi bi-check-lg"></i> {busy ? "Assigning..." : "Assign"}
          </button>
        </>
      }>
      <div className="lq-info-card">
        <InfoRow label="Lead" value={`${lead.uniqueId || "-"} - ${lead.customerName || "-"}`} />
      </div>
      <div className="lq-group">
        <label className="lq-label">Assign To (BDM)</label>
        <select className="lq-input" value={doer} onChange={(e) => setDoer(e.target.value)} disabled={bdmList === null}>
          <option value="">{bdmList === null ? "Loading..." : "-- Select BDM --"}</option>
          {(bdmList || []).map((u) => (
            <option key={u} value={u}>{u}</option>
          ))}
        </select>
      </div>
      <div className="lq-small">After assigning, this lead will show only in that BDM dashboard.</div>
    </LqModal>
  );
}

// ─── SYNC FMS ─────────────────────────────────────────────────────
export function SyncModal({ onClose, onSynced }) {
  const [step, setStep] = useState(1); // 1 info, 2 preview, 3 running, 4 done
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState(null);
  const [result, setResult] = useState(null);

  const runPreview = async () => {
    setBusy(true);
    try {
      const r = await callLQ("previewFMSSync");
      setBusy(false);
      if (!r || !r.success) return toast.error((r && r.message) || "Error during preview");
      setPreview(r);
      setStep(2);
    } catch (e) {
      setBusy(false);
      toast.error("Error: " + e.message);
    }
  };

  const runSync = async () => {
    const n = preview?.orphans?.length || 0;
    if (!n) return toast.error("Nothing to delete");
    if (!window.confirm("⚠️ Are you sure you want to DELETE " + n + " row(s) from FMS?\n\nThis cannot be undone!")) return;
    setStep(3);
    try {
      const r = await callLQ("syncFMSWithLeads");
      setResult(r);
      setStep(4);
      if (r && r.success) {
        toast.success(r.deleted + " rows deleted from FMS!");
        onSynced();
      } else {
        toast.error("Sync failed: " + (r && r.message));
      }
    } catch (e) {
      setResult({ success: false, message: e.message });
      setStep(4);
      toast.error("Error: " + e.message);
    }
  };

  const orphans = preview?.orphans || [];

  return (
    <LqModal title="Sync FMS with Leads" icon="bi-arrow-repeat" onClose={onClose}
      footer={
        <>
          <button className="lq-btn lq-btn-secondary" onClick={onClose}>Close</button>
          {step === 2 && orphans.length > 0 && (
            <button className="lq-btn lq-btn-danger" onClick={runSync}>
              <i className="bi bi-trash"></i> Delete {orphans.length} Rows
            </button>
          )}
        </>
      }>
      {step === 1 && (
        <div className="lq-center">
          <i className="bi bi-arrow-left-right lq-big-icon" style={{ color: "#0ea5e9" }}></i>
          <h3>What does this do?</h3>
          <p className="lq-muted">
            Compares <strong>Unique IDs (Column B)</strong> between Leads and FMS sheets. If any ID exists in FMS but{" "}
            <strong>NOT</strong> in Leads, that entire row will be deleted from FMS and rows will shift up.
          </p>
          <button className="lq-btn lq-btn-primary" onClick={runPreview} disabled={busy}>
            <i className={`bi ${busy ? "bi-hourglass-split lq-spin" : "bi-eye"}`}></i>
            {busy ? "Scanning..." : "Preview Changes"}
          </button>
        </div>
      )}

      {step === 2 && (
        <>
          <div className="lq-sync-stats">
            <div className="lq-stat lq-stat-green"><i className="bi bi-check-circle"></i><div><b>{preview.matched || 0}</b><span>Matched</span></div></div>
            <div className="lq-stat lq-stat-red"><i className="bi bi-trash"></i><div><b>{orphans.length}</b><span>To Delete</span></div></div>
            <div className="lq-stat lq-stat-blue"><i className="bi bi-database"></i><div><b>{preview.leadsCount || 0}</b><span>In Leads</span></div></div>
          </div>
          {orphans.length > 0 ? (
            <>
              <h4 className="lq-danger-title"><i className="bi bi-exclamation-triangle"></i> Rows that will be DELETED from FMS:</h4>
              <div className="lq-orphan-list">
                {orphans.map((o) => (
                  <div key={o.row} className="lq-orphan-item">
                    <span className="lq-orphan-id">{o.uniqueId}</span>
                    <span>{o.customerName || "N/A"}</span>
                    <span className="lq-small">Row {o.row}</span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="lq-center">
              <i className="bi bi-check-circle lq-big-icon" style={{ color: "#10b981" }}></i>
              <h3 style={{ color: "#10b981" }}>All Synced!</h3>
              <p className="lq-muted">Every FMS record has a matching Unique ID in the Leads sheet. Nothing to delete.</p>
            </div>
          )}
        </>
      )}

      {step === 3 && (
        <div className="lq-center">
          <div className="lq-spinner"></div>
          <h3>Deleting orphan rows...</h3>
          <p className="lq-muted">Please wait, do not close this window.</p>
        </div>
      )}

      {step === 4 && (
        <div className="lq-center">
          <i className="bi bi-check2-all lq-big-icon" style={{ color: "#10b981" }}></i>
          <h3 style={{ color: "#10b981" }}>Sync Complete!</h3>
          <p className="lq-muted">
            {result && result.success
              ? "Successfully deleted " + result.deleted + " orphan row(s) from FMS. All remaining rows have been shifted up."
              : "Error: " + ((result && result.message) || "Unknown error")}
          </p>
          {result?.deletedIds?.length > 0 && (
            <div className="lq-chips" style={{ justifyContent: "center" }}>
              {result.deletedIds.map((id) => <span key={id} className="lq-chip lq-chip-red">{id}</span>)}
            </div>
          )}
        </div>
      )}
    </LqModal>
  );
}

// ─── DUPLICATE REVIEW ─────────────────────────────────────────────
function CompareCard({ kind, title, sub, l, date, fallbackContact }) {
  return (
    <div className={`lq-compare-card ${kind}`}>
      <div className="lq-compare-head">
        <i className={`bi ${kind === "original" ? "bi-patch-check" : "bi-files"}`}></i>
        <div><div style={{ fontWeight: 700 }}>{title}</div><div className="lq-small">{sub}</div></div>
      </div>
      <InfoRow label="Unique ID" value={l.uniqueId} />
      <InfoRow label="Customer Name" value={l.customerName} />
      <InfoRow label="Contact" value={l.customerContact || fallbackContact} />
      <InfoRow label="Interested In" value={l.interestedIn} />
      <InfoRow label="Lead Generated By" value={l.leadGeneratedBy} />
      <InfoRow label="Date Added" value={formatDate(date)} />
    </div>
  );
}

export function DuplicateModal({ lead, onClose, onDone }) {
  const [busy, setBusy] = useState("");
  const orig = lead.originalLead || {};

  const deleteOriginal = async () => {
    if (!lead.originalLead) return toast.error("Original lead info not found");
    if (!window.confirm(
      "⚠️ DELETE ORIGINAL LEAD?\n\nThis will DELETE:\n• Unique ID: " + orig.uniqueId + "\n• Customer: " + orig.customerName +
      "\n\nAnd KEEP:\n• Unique ID: " + lead.uniqueId + "\n• Customer: " + lead.customerName +
      "\n\nThis will delete from both FMS and Leads sheets.\nContinue?")) return;
    setBusy("orig");
    try {
      const r = await callLQ("deleteOriginalLead", {
        uniqueId: orig.uniqueId, fmsRowNumber: orig.rowNumber, customerContact: lead.customerContact,
        customerName: orig.customerName, interestedIn: orig.interestedIn, keptUniqueId: lead.uniqueId,
      });
      setBusy("");
      if (r && r.success) {
        toast.success("Original lead deleted!" + (r.deletedFromFMS ? " (FMS ✓)" : "") + (r.deletedFromLeads ? " (Leads ✓)" : ""));
        onDone();
      } else toast.error((r && r.message) || "Error deleting original");
    } catch (e) {
      setBusy("");
      toast.error("Error: " + e.message);
    }
  };

  const deleteDuplicate = async () => {
    if (!window.confirm(
      "⚠️ DELETE DUPLICATE LEAD?\n\nThis will DELETE:\n• Unique ID: " + lead.uniqueId + "\n• Customer: " + lead.customerName +
      "\n\nAnd KEEP:\n• Unique ID: " + (orig.uniqueId || "Original") + "\n• Customer: " + (orig.customerName || "Original") +
      "\n\nThis will delete from both FMS and Leads sheets.\nContinue?")) return;
    setBusy("dup");
    try {
      const r = await callLQ("deleteDuplicateLead", {
        uniqueId: lead.uniqueId, fmsRowNumber: lead.rowNumber, customerContact: lead.customerContact,
        customerName: lead.customerName, interestedIn: lead.interestedIn, keptUniqueId: orig.uniqueId || "",
      });
      setBusy("");
      if (r && r.success) {
        toast.success("Duplicate lead deleted!" + (r.deletedFromFMS ? " (FMS ✓)" : "") + (r.deletedFromLeads ? " (Leads ✓)" : ""));
        onDone();
      } else toast.error((r && r.message) || "Error deleting duplicate");
    } catch (e) {
      setBusy("");
      toast.error("Error: " + e.message);
    }
  };

  return (
    <LqModal title="Duplicate Lead Detected" icon="bi-files" iconColor="#f59e0b" onClose={onClose} width={750}>
      <div className="lq-alert lq-alert-yellow">
        <i className="bi bi-info-circle"></i>
        <div>This lead has the <strong>same contact number</strong> as an existing lead. Please review both leads below and choose an action.</div>
      </div>
      <div className="lq-compare">
        <CompareCard kind="original" title="Original Lead" sub="(Older Entry)" l={orig} date={orig.timestamp} fallbackContact={lead.customerContact} />
        <CompareCard kind="duplicate" title="Duplicate Lead" sub="(Newer Entry)" l={lead} date={lead.plannedDate} fallbackContact={lead.customerContact} />
      </div>
      <div className="lq-dup-actions">
        <button className="lq-btn lq-btn-success" disabled={!!busy} onClick={() => { toast.success("Both leads kept"); onClose(); }}>
          <i className="bi bi-check2-all"></i> Keep Both
        </button>
        <button className="lq-btn lq-btn-warning" disabled={!!busy} onClick={deleteOriginal}>
          <i className="bi bi-trash"></i> {busy === "orig" ? "Deleting..." : "Delete Original (Keep New)"}
        </button>
        <button className="lq-btn lq-btn-danger" disabled={!!busy} onClick={deleteDuplicate}>
          <i className="bi bi-trash-fill"></i> {busy === "dup" ? "Deleting..." : "Delete Duplicate (Keep Old)"}
        </button>
      </div>
    </LqModal>
  );
}

// ─── EDIT NAME / CONTACT ──────────────────────────────────────────
export function EditModal({ lead, onClose, onSaved }) {
  const [name, setName] = useState(lead.customerName || "");
  const [contact, setContact] = useState(lead.customerContact || "");
  const [busy, setBusy] = useState(false);

  const save = async () => {
    const newName = name.trim();
    const newContact = contact.trim();
    if (!newName) return toast.error("Please enter customer name");
    if (!newContact) return toast.error("Please enter contact number");
    if (newContact.replace(/\D/g, "").length < 10) return toast.error("Contact must have at least 10 digits");
    if (newName === lead.customerName && newContact === lead.customerContact) return toast.error("No changes made");

    let msg = "✏️ Update lead info?\n\n";
    if (newName !== lead.customerName) msg += "Name: " + lead.customerName + " → " + newName + "\n";
    if (newContact !== lead.customerContact) msg += "Contact: " + lead.customerContact + " → " + newContact + "\n";
    msg += "\nBoth FMS and Leads sheets will be updated.";
    if (!window.confirm(msg)) return;

    setBusy(true);
    try {
      const r = await callLQ("editLeadInfo", {
        uniqueId: lead.uniqueId, rowNumber: lead.rowNumber, oldName: lead.customerName,
        oldContact: lead.customerContact, newName, newContact,
      });
      if (r && r.success) {
        toast.success("Lead updated successfully!" + (r.updatedInFMS ? " (FMS ✓)" : "") + (r.updatedInLeads ? " (Leads ✓)" : ""));
        onSaved();
      } else {
        toast.error((r && r.message) || "Error updating lead");
        setBusy(false);
      }
    } catch (e) {
      toast.error("Error: " + e.message);
      setBusy(false);
    }
  };

  return (
    <LqModal title="Edit Lead Information" icon="bi-pencil" onClose={onClose} width={480}
      footer={
        <>
          <button className="lq-btn lq-btn-secondary" onClick={onClose}>Cancel</button>
          <button className="lq-btn lq-btn-primary" onClick={save} disabled={busy}>
            <i className={`bi ${busy ? "bi-hourglass-split lq-spin" : "bi-save"}`}></i> {busy ? "Saving..." : "Save Changes"}
          </button>
        </>
      }>
      <div className="lq-info-card"><InfoRow label="Unique ID" value={lead.uniqueId} /></div>
      <div className="lq-group">
        <label className="lq-label">Customer Name <span className="lq-req">*</span></label>
        <input className="lq-input" autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Enter customer name" />
        <div className="lq-hint">Previous: <span className="lq-prev">{lead.customerName || "-"}</span></div>
      </div>
      <div className="lq-group">
        <label className="lq-label">Contact Number <span className="lq-req">*</span></label>
        <input className="lq-input" type="tel" value={contact} onChange={(e) => setContact(e.target.value)} placeholder="Enter contact number" />
        <div className="lq-hint">Previous: <span className="lq-prev">{lead.customerContact || "-"}</span></div>
      </div>
      <div className="lq-alert lq-alert-yellow">
        <i className="bi bi-info-circle"></i>
        <div>Changes will be updated in both <strong>FMS</strong> and <strong>Leads</strong> sheets</div>
      </div>
    </LqModal>
  );
}

// ─── REMINDER PANEL (follow-ups due today) ────────────────────────
const SECTIONS = [
  ["overdue", "⚠️ Overdue", "#ef4444"],
  ["critical", "🔴 Due Now (5 min or less)", "#dc2626"],
  ["urgent", "🟡 Due in 10 minutes", "#f59e0b"],
  ["soon", "🟠 Due in 30 minutes", "#f97316"],
  ["upcoming", "🔵 Due in 1 hour", "#0ea5e9"],
  ["later", "📋 Later Today", "#10b981"],
];

function timeText(diffMin) {
  if (diffMin < 0) {
    const o = Math.abs(diffMin);
    return [o >= 60 ? Math.floor(o / 60) + "h " + (o % 60) + "m overdue" : o + " min overdue", "time-overdue"];
  }
  if (diffMin <= 5) return [diffMin + " min left", "time-critical"];
  if (diffMin <= 10) return [diffMin + " min left", "time-urgent"];
  if (diffMin <= 60) return [diffMin + " min left", "time-upcoming"];
  return [Math.floor(diffMin / 60) + "h " + (diffMin % 60) + "m left", "time-later"];
}

export function ReminderPanel({ buckets, onClose, onOpenLead }) {
  const now = new Date();
  return (
    <>
      <div className="lq-panel-overlay" onClick={onClose}></div>
      <div className="lq-side-panel">
        <div className="lq-side-head">
          <div className="lq-side-title">
            <i className="bi bi-bell-fill"></i>
            <div>
              <div>Follow-Up Reminders</div>
              <div className="lq-side-sub">{formatDate(now)}</div>
            </div>
          </div>
          <button className="lq-side-close" onClick={onClose}><i className="bi bi-x-lg"></i></button>
        </div>
        <div className="lq-side-body">
          {buckets.total === 0 ? (
            <div className="lq-center">
              <i className="bi bi-check-circle lq-big-icon" style={{ color: "#10b981" }}></i>
              <h3>All Clear!</h3>
              <p className="lq-muted">No follow-ups scheduled for today</p>
            </div>
          ) : (
            SECTIONS.filter(([k]) => buckets[k].length > 0).map(([k, title, color]) => (
              <div key={k}>
                <div className="lq-rem-section" style={{ color }}><i className="bi bi-clock"></i> {title} ({buckets[k].length})</div>
                {buckets[k].map((item) => {
                  const [txt, cls] = timeText(item.diffMin);
                  const l = item.lead;
                  const hh = String(item.plannedDate.getHours()).padStart(2, "0");
                  const mm = String(item.plannedDate.getMinutes()).padStart(2, "0");
                  return (
                    <div key={l.uniqueId} className={`lq-rem-card ${k}`} onClick={() => { onClose(); onOpenLead(l.uniqueId); }}>
                      <div className="lq-rem-top">
                        <strong>{l.customerName || "-"}</strong>
                        <span className={`lq-time-badge ${cls}`}><i className="bi bi-clock"></i> {txt}</span>
                      </div>
                      <div className="lq-small"><i className="bi bi-telephone"></i> {l.customerContact || "-"} &nbsp; <i className="bi bi-alarm"></i> {hh}:{mm}</div>
                      <div className="lq-tiny">{l.interestedIn || "-"} • Follow-up #{l.followCount || 0} • {l.uniqueId}</div>
                    </div>
                  );
                })}
              </div>
            ))
          )}
        </div>
        <div className="lq-side-foot"><button className="lq-btn lq-btn-secondary" onClick={onClose}>Dismiss All</button></div>
      </div>
    </>
  );
}

// ─── AI ASSISTANT ─────────────────────────────────────────────────
const QUICK_PROMPTS = [
  ["5+ follow-ups no response", "Which leads have 5 or more follow-ups with no response?"],
  ["Who to call today?", "Who should I prioritize calling today based on planned dates?"],
  ["BDM load summary", "Which BDM has the most unassigned or overloaded leads?"],
  ["Cold leads status", "Show me all Cold leads and when they are due next."],
  ["Today's summary", "Give me a summary of today's lead activity."],
];

const hhmm = () => {
  const n = new Date();
  return String(n.getHours()).padStart(2, "0") + ":" + String(n.getMinutes()).padStart(2, "0");
};

function buildLeadsContext(leads) {
  if (!leads || leads.length === 0) return "No lead data currently loaded.";
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const lines = ["CURRENT LEADS DATA (" + leads.length + " total leads, as of " + today.toDateString() + "):"];
  lines.push("Fields: UniqueID | CustomerName | Contact | InterestedIn | LeadGeneratedBy | FollowCount | Status | PlannedDate | Doer | LastRemark | LeadRemark");
  lines.push("---");
  leads.forEach((l) => {
    lines.push([
      l.uniqueId || "-", l.customerName || "-", l.customerContact || "-", l.interestedIn || "-",
      l.leadGeneratedBy || "-", l.followCount || 0, l.status || "-", l.plannedDate || "-",
      l.doer || "Unassigned", l.remark || "-", l.leadRemark || "-",
    ].join(" | "));
  });
  return lines.join("\n");
}

const WELCOME = {
  role: "bot",
  text: 'Hi! I\'m your LeadFlow AI assistant. I have full knowledge of your leads, follow-up history, BDM assignments, and system data.\n\nAsk me anything — like "Which leads haven\'t responded in 3+ follow-ups?" or "Suggest what to do with Rajesh Kumar."',
  time: "Just now",
};

export function AiPanel({ leads, onClose }) {
  const [messages, setMessages] = useState([WELCOME]);
  const [history, setHistory] = useState([]);
  const [input, setInput] = useState("");
  const [typing, setTyping] = useState(false);
  const listRef = useRef(null);

  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [messages, typing]);

  const send = async (textArg) => {
    const text = String(textArg ?? input).trim();
    if (!text || typing) return;
    setInput("");
    setMessages((m) => [...m, { role: "user", text, time: hhmm() }]);
    const newHistory = [...history, { role: "user", content: text }];
    setHistory(newHistory);
    setTyping(true);
    try {
      const res = await callLQ("askLeadAI", {
        message: text,
        history: newHistory.slice(-10),
        leadsContext: buildLeadsContext(leads),
        today: new Date().toDateString(),
      });
      if (res && res.success) {
        const reply = res.reply || "No response received.";
        setHistory((h) => [...h, { role: "assistant", content: reply }]);
        setMessages((m) => [...m, { role: "bot", text: reply, time: hhmm() }]);
      } else {
        setMessages((m) => [...m, { role: "bot", text: "Sorry, I encountered an error: " + (res ? res.message : "Unknown error"), time: hhmm() }]);
      }
    } catch {
      setMessages((m) => [...m, { role: "bot", text: "Connection error. Please try again.", time: hhmm() }]);
    }
    setTyping(false);
  };

  const clear = () => {
    setHistory([]);
    setMessages([{ role: "bot", text: "Chat cleared. How can I help you with your leads?", time: "Just now" }]);
  };

  return (
    <div className="lq-ai-panel">
      <div className="lq-side-head">
        <div className="lq-side-title">
          <i className="bi bi-stars"></i>
          <div>
            <div>LeadFlow AI</div>
            <div className="lq-side-sub">Your lead management assistant</div>
          </div>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button className="lq-side-close" onClick={clear} title="Clear chat"><i className="bi bi-trash"></i></button>
          <button className="lq-side-close" onClick={onClose}><i className="bi bi-x-lg"></i></button>
        </div>
      </div>
      <div className="lq-ai-quick">
        <div className="lq-tiny" style={{ textTransform: "uppercase", marginBottom: 6 }}>Quick questions</div>
        <div className="lq-chips">
          {QUICK_PROMPTS.map(([label, prompt]) => (
            <button key={label} className="lq-ai-quick-btn" onClick={() => send(prompt)}>{label}</button>
          ))}
        </div>
      </div>
      <div className="lq-ai-messages" ref={listRef}>
        {messages.map((m, i) => (
          <div key={i} className={m.role === "user" ? "lq-ai-user" : "lq-ai-bot"}>
            <div className={m.role === "user" ? "lq-ai-bubble-user" : "lq-ai-bubble-bot"}>{m.text}</div>
            <div className="lq-tiny">{m.time}</div>
          </div>
        ))}
        {typing && (
          <div className="lq-ai-bot"><div className="lq-ai-bubble-bot lq-ai-typing"><span></span><span></span><span></span></div></div>
        )}
      </div>
      <div className="lq-ai-input">
        <textarea rows={1} value={input} placeholder="Ask about your leads..."
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }} />
        <button onClick={() => send()} disabled={typing}><i className="bi bi-send-fill"></i></button>
      </div>
    </div>
  );
}