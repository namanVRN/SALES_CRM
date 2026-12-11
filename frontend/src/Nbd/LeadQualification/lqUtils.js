// // Helpers ported 1:1 from the Apps Script Dashboard.html

// const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// export const STATUSES = [
//   { value: "Qualified", label: "Qualified" },
//   { value: "Next Followup Required", label: "Next Followup Required" },
//   { value: "No Connection Yet", label: "No Connection Yet" },
//   { value: "Cold (Next FollowUp After 15 Days)", label: "❄️ Cold (Next FollowUp After 15 Days)" },
//   { value: "Not Qualified", label: "Not Qualified" },
//   { value: "Not Interested", label: "Not Interested" },
// ];

// export const WHATSAPP_STATUSES = [
//   "Qualified",
//   "Next Followup Required",
//   "No Connection Yet",
//   "Cold (Next FollowUp After 15 Days)",
// ];

// export const HIGHLIGHTS = ["NONE", "RED", "ORANGE", "YELLOW", "GREEN", "BLUE", "PURPLE"];

// export const PURPOSE_REMARK_PREFIX = "Purpose of Interest: ";

// const pad = (n) => String(n).padStart(2, "0");

// // "dd/MM/yyyy HH:mm", "dd/MM/yyyy", ISO, Date → Date
// export function parsePlannedDate(v) {
//   if (!v) return null;
//   if (v instanceof Date) return v;
//   if (typeof v === "string") {
//     let m = v.match(/^(\d{2})\/(\d{2})\/(\d{4})\s+(\d{2}):(\d{2})/);
//     if (m) return new Date(+m[3], +m[2] - 1, +m[1], +m[4], +m[5]);
//     m = v.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
//     if (m) return new Date(+m[3], +m[2] - 1, +m[1], 9, 0);
//   }
//   const d = new Date(v);
//   return isNaN(d.getTime()) ? null : d;
// }

// export function formatDate(v) {
//   if (!v) return "-";
//   if (typeof v === "string" && (/^\d{2}-[A-Za-z]{3}-\d{4}$/.test(v) || /^\d{2}\/\d{2}\/\d{4}$/.test(v))) return v;
//   const d = parsePlannedDate(v);
//   if (!d) return String(v);
//   return `${pad(d.getDate())} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
// }

// export function formatActualDate(v) {
//   const d = parsePlannedDate(v);
//   if (!d) return String(v || "-");
//   return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
// }

// export function getTimeAgo(v) {
//   const d = parsePlannedDate(v);
//   if (!d) return "";
//   const diffMin = Math.floor((Date.now() - d.getTime()) / 60000);
//   if (diffMin < 1) return "Just now";
//   if (diffMin < 60) return diffMin + "m ago";
//   const diffHr = Math.floor(diffMin / 60);
//   if (diffHr < 24) return diffHr + "h ago";
//   const diffDay = Math.floor(diffHr / 24);
//   if (diffDay < 30) return diffDay + "d ago";
//   const diffMon = Math.floor(diffDay / 30);
//   if (diffMon < 12) return diffMon + " mo ago";
//   return Math.floor(diffMon / 12) + "yr ago";
// }

// export function todayInputValue() {
//   const t = new Date();
//   return `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}`;
// }

// export function toDateTimeLocal(d) {
//   return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
// }

// export function getInitials(name) {
//   if (!name) return "?";
//   const p = name.trim().split(" ");
//   return p.length >= 2 ? (p[0][0] + p[1][0]).toUpperCase() : name.substring(0, 2).toUpperCase();
// }

// const AVATAR_COLORS = ["avatar-purple", "avatar-blue", "avatar-green", "avatar-orange", "avatar-pink"];
// export function getAvatarColor(name) {
//   if (!name) return AVATAR_COLORS[0];
//   let h = 0;
//   for (let i = 0; i < name.length; i++) h = name.charCodeAt(i) + ((h << 5) - h);
//   return AVATAR_COLORS[Math.abs(h) % AVATAR_COLORS.length];
// }

// export function followCountClass(c) {
//   c = parseInt(c, 10) || 0;
//   return c <= 1 ? "low" : c <= 3 ? "medium" : "high";
// }

// // Puts / replaces the single "Purpose of Interest: X" line in the remark
// export function updatePurposeInRemark(remark, purpose) {
//   const lines = String(remark || "")
//     .split("\n")
//     .filter((line) => line.trim().indexOf(PURPOSE_REMARK_PREFIX) !== 0);
//   let text = lines.join("\n").replace(/\s+$/, "");
//   if (purpose) {
//     const purposeLine = PURPOSE_REMARK_PREFIX + purpose;
//     text = text ? text + "\n" + purposeLine : purposeLine;
//   }
//   return text;
// }

// // ─── Follow-up reminder buckets (planned date) ───
// export function bucketLeads(leads) {
//   const now = new Date();
//   const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
//   const b = { overdue: [], critical: [], urgent: [], soon: [], upcoming: [], later: [] };
//   (leads || []).forEach((lead) => {
//     const plannedDate = parsePlannedDate(lead.plannedDate);
//     if (!plannedDate) return;
//     const diffMin = Math.round((plannedDate.getTime() - now.getTime()) / 60000);
//     const item = { lead, plannedDate, diffMin };
//     if (diffMin < 0) b.overdue.push(item);
//     else if (diffMin <= 5) b.critical.push(item);
//     else if (diffMin <= 10) b.urgent.push(item);
//     else if (diffMin <= 30) b.soon.push(item);
//     else if (diffMin <= 60) b.upcoming.push(item);
//     else {
//       const day = new Date(plannedDate.getFullYear(), plannedDate.getMonth(), plannedDate.getDate()).getTime();
//       if (day === today) b.later.push(item);
//     }
//   });
//   b.total = b.overdue.length + b.critical.length + b.urgent.length + b.soon.length + b.upcoming.length + b.later.length;
//   return b;
// }

// // ─── Sounds ───
// function playBeep(ctx, frequency, startTime, duration) {
//   const osc = ctx.createOscillator();
//   const gain = ctx.createGain();
//   osc.connect(gain);
//   gain.connect(ctx.destination);
//   osc.frequency.value = frequency;
//   osc.type = "sine";
//   const t = ctx.currentTime + startTime;
//   gain.gain.setValueAtTime(0, t);
//   gain.gain.linearRampToValueAtTime(0.3, t + 0.02);
//   gain.gain.linearRampToValueAtTime(0, t + duration);
//   osc.start(t);
//   osc.stop(t + duration);
// }

// export function playReminderSound(type) {
//   try {
//     const ctx = new (window.AudioContext || window.webkitAudioContext)();
//     if (type === "critical") {
//       playBeep(ctx, 880, 0, 0.15); playBeep(ctx, 880, 0.2, 0.15); playBeep(ctx, 1100, 0.4, 0.3);
//     } else if (type === "custom") {
//       playBeep(ctx, 523, 0, 0.15); playBeep(ctx, 659, 0.15, 0.15); playBeep(ctx, 784, 0.3, 0.15); playBeep(ctx, 1047, 0.45, 0.3);
//     } else if (type === "urgent") {
//       playBeep(ctx, 700, 0, 0.2); playBeep(ctx, 900, 0.25, 0.3);
//     } else {
//       playBeep(ctx, 600, 0, 0.15); playBeep(ctx, 800, 0.2, 0.25);
//     }
//   } catch {
//     // sound not supported
//   }
// }

// // ─── WhatsApp ───
// export const WA_PROJECTS = {
//   "Ultimate Heights": {
//     label: "Premium Residential",
//     location: "https://maps.app.goo.gl/zsHAMix5PWSF93Ht9",
//     layout: "",
//     brochure: "https://drive.google.com/file/d/1iGPxZYujFQf6yvwuamfW5dK_D2HeuLCa/view?usp=drive_link",
//     Video: "https://drive.google.com/file/d/1U6B3ys56jZk_WDetdCIYM77ICdwAQvYj/view?usp=sharing",
//     type: "premium residential",
//   },
//   "My City": {
//     label: "Township",
//     location: "https://maps.app.goo.gl/HEFQVs1wMCKGoWyw9",
//     layout: "https://drive.google.com/file/d/1J9oEdfF9mAHfXEVkgTE4K6J1jX8OjcD1/view?usp=sharing",
//     brochure: "",
//     Video: "",
//     type: "township",
//   },
//   "Signature S 9": {
//     label: "Premium Residential",
//     location: "https://maps.app.goo.gl/RNpVzLTozGpXXAS26",
//     layout: "",
//     brochure: "",
//     Video: "",
//     type: "premium residential",
//   },
//   "Ultimate English Villas": {
//     label: "Luxury Villa",
//     location: "https://maps.app.goo.gl/e6pHRaeyZMjnpDxCA",
//     layout: "https://drive.google.com/file/d/1sjt5v8f_x-VtpTuC8-9VlYTij1YvaqYG/view?usp=sharing",
//     brochure: "",
//     Video: "",
//     type: "luxury villa",
//   },
//   "SIGNATURE HERITAGE": {
//     label: "Heritage Residential",
//     location: "https://maps.app.goo.gl/kDYTUbJdHwFkfexX7",
//     layout: "https://drive.google.com/file/d/1l66zgL-H9v_CzbydzY5F8HhmyeI8P4yA/view?usp=drive_link",
//     brochure: "",
//     Video: "",
//     type: "heritage residential",
//   },
//   "Ultimate Sky Villa": {
//     label: "Sky Villa",
//     location: "https://maps.app.goo.gl/cTai6deEFGk8kcsG8",
//     layout: "",
//     brochure: "",
//     Video: "",
//     type: "sky villa",
//   },
//   "Signature Paradise": {
//     label: "Premium Plotted",
//     location: "https://maps.app.goo.gl/3H663mgEgtbBviX1A",
//     layout: "https://drive.google.com/file/d/1KoBNydNx-mRIrUEtprR64BOQloPtKVga/view?usp=sharing",
//     brochure: "",
//     Video: "",
//     type: "premium plotted residential",
//   },
//   "Signature One": {
//     label: "Premium Residential",
//     location: "https://maps.app.goo.gl/Lmu2vNN6Mxwp5zYG9",
//     layout: "",
//     brochure: "",
//     Video: "",
//     type: "premium Commercial",
//   },
// };

// // BDM username → full name for WhatsApp signature
// const BDM_NAMES = {
//   bdm1: "Vijaya Rajput",
//   bdm2: "Harshita Vishwakarma",
//   bdm6: "Sanya Jaiswani",
//   bdm7: "Nisha Gupta",
//   bdm15: "Deepti Chowdhary",
//   bdm16: "Ishita Sharma",
//   "mohan sir": "Mohan Pandey",
//   mohan: "Mohan Pandey",
// };

// export function getBdmName(username) {
//   return BDM_NAMES[String(username || "").toLowerCase().trim()] || "Business Dev Officer";
// }

// export function buildGeneralTemplate(leadName, bdmName) {
//   const first = String(leadName || "").trim().split(" ")[0];
//   return (
//     "Hi " + first + "!\n" +
//     "Thank you for showing interest in *Signature Group!*\n\n" +
//     "We are Bhopal's most trusted real estate name with " +
//     "*37+ years of excellence* — delivering dream homes to " +
//     "*7,000+ happy families* across *42 completed projects* " +
//     "& *10M+ sq.ft.* of prime real estate.\n\n" +
//     "Whether you're looking for:\n" +
//     "Apartments & Villas\n" +
//     "Commercial Shops\n" +
//     "Premium Plots\n" +
//     "...we have the perfect option for you!\n\n" +
//     "Our expert team is ready to guide you.\n" +
//     "*Call us:* 9201837706\n\n" +
//     "_Signature Group — Building Trust, Delivering Dreams_\n\n" +
//     "Warm regards,\n" +
//     bdmName + "\n" +
//     "Business Development Manager"
//   );
// }

// export function buildProjectTemplate(projectName, bdmName) {
//   const proj = WA_PROJECTS[projectName];
//   if (!proj) return "";
//   let msg = "";
//   msg += "Signature Group — Vipin Chauhan Associates\n";
//   msg += "A Trusted Real Estate Name with Over 37+ Years of Excellence\n\n";
//   msg += "Ar. Vipin Chauhan\n\n";
//   msg += "Greetings from Signature Group.\n\n";
//   msg += "We are pleased to share details of our " + proj.type + " project,\n";
//   msg += "*" + projectName + "*\n\n";
//   msg += "Project Location: " + proj.location + "\n\n";
//   msg += "Key Project Highlights:\n";
//   msg += "• T&CP Approved Layout\n";
//   msg += "• Well-planned internal roads and open spaces\n";
//   msg += "• Ideal for residential development and long-term investment\n\n";
//   if (proj.layout || proj.brochure || proj.Video) {
//     msg += "📎 Project Resources:\n";
//     if (proj.layout) msg += " Layout: " + proj.layout + "\n";
//     if (proj.brochure) msg += " Brochure: " + proj.brochure + "\n";
//     if (proj.Video) msg += " Video: " + proj.Video + "\n";
//     msg += "\n";
//   }
//   msg += " For further details or to schedule a site visit:\n";
//   msg += "\n\n";
//   msg += " Office Hours: 9:00 AM – 6:00 PM\n\n";
//   msg += "Warm regards,\n";
//   msg += bdmName + "\n";
//   msg += "Business Development Manager";
//   return msg;
// }

// export function matchWaProject(leadProject) {
//   const lp = String(leadProject || "").toLowerCase().trim();
//   if (!lp) return "";
//   return (
//     Object.keys(WA_PROJECTS).find((name) => {
//       const n = name.toLowerCase();
//       return n === lp || n.indexOf(lp) !== -1 || lp.indexOf(n) !== -1;
//     }) || ""
//   );
// }

// export function openWhatsApp(phone, message) {
//   let clean = String(phone || "").replace(/[\s\-+()]/g, "");
//   if (clean.length === 10) clean = "91" + clean;
//   window.open("https://wa.me/" + clean + "?text=" + encodeURIComponent(message), "_blank");
// }

// Helpers ported 1:1 from the Apps Script Dashboard.html

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export const STATUSES = [
  { value: "Qualified", label: "Qualified" },
  { value: "Next Followup Required", label: "Next Followup Required" },
  { value: "No Connection Yet", label: "No Connection Yet" },
  { value: "Cold (Next FollowUp After 15 Days)", label: "❄️ Cold (Next FollowUp After 15 Days)" },
  { value: "Not Qualified", label: "Not Qualified" },
  { value: "Not Interested", label: "Not Interested" },
];

export const WHATSAPP_STATUSES = [
  "Qualified",
  "Next Followup Required",
  "No Connection Yet",
  "Cold (Next FollowUp After 15 Days)",
];

export const HIGHLIGHTS = ["NONE", "RED", "ORANGE", "YELLOW", "GREEN", "BLUE", "PURPLE"];

export const PURPOSE_REMARK_PREFIX = "Purpose of Interest: ";

const pad = (n) => String(n).padStart(2, "0");

// "dd/MM/yyyy HH:mm", "dd/MM/yyyy", ISO, Date → Date
export function parsePlannedDate(v) {
  if (!v) return null;
  if (v instanceof Date) return v;
  if (typeof v === "string") {
    let m = v.match(/^(\d{2})\/(\d{2})\/(\d{4})\s+(\d{2}):(\d{2})/);
    if (m) return new Date(+m[3], +m[2] - 1, +m[1], +m[4], +m[5]);
    m = v.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    if (m) return new Date(+m[3], +m[2] - 1, +m[1], 9, 0);
  }
  const d = new Date(v);
  return isNaN(d.getTime()) ? null : d;
}

export function formatDate(v) {
  if (!v) return "-";
  if (typeof v === "string" && (/^\d{2}-[A-Za-z]{3}-\d{4}$/.test(v) || /^\d{2}\/\d{2}\/\d{4}$/.test(v))) return v;
  const d = parsePlannedDate(v);
  if (!d) return String(v);
  return `${pad(d.getDate())} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

export function formatActualDate(v) {
  const d = parsePlannedDate(v);
  if (!d) return String(v || "-");
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function getTimeAgo(v) {
  const d = parsePlannedDate(v);
  if (!d) return "";
  const diffMin = Math.floor((Date.now() - d.getTime()) / 60000);
  if (diffMin < 1) return "Just now";
  if (diffMin < 60) return diffMin + "m ago";
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return diffHr + "h ago";
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 30) return diffDay + "d ago";
  const diffMon = Math.floor(diffDay / 30);
  if (diffMon < 12) return diffMon + " mo ago";
  return Math.floor(diffMon / 12) + "yr ago";
}

export function todayInputValue() {
  const t = new Date();
  return `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}`;
}

export function toDateTimeLocal(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function getInitials(name) {
  // split on any run of spaces, so "Anjula  Mishra" (double space) gives "AM", not "AUNDEFINED"
  const p = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (p.length === 0) return "?";
  return p.length >= 2 ? (p[0][0] + p[1][0]).toUpperCase() : p[0].substring(0, 2).toUpperCase();
}

const AVATAR_COLORS = ["avatar-purple", "avatar-blue", "avatar-green", "avatar-orange", "avatar-pink"];
export function getAvatarColor(name) {
  if (!name) return AVATAR_COLORS[0];
  let h = 0;
  for (let i = 0; i < name.length; i++) h = name.charCodeAt(i) + ((h << 5) - h);
  return AVATAR_COLORS[Math.abs(h) % AVATAR_COLORS.length];
}

export function followCountClass(c) {
  c = parseInt(c, 10) || 0;
  return c <= 1 ? "low" : c <= 3 ? "medium" : "high";
}

// Puts / replaces the single "Purpose of Interest: X" line in the remark
export function updatePurposeInRemark(remark, purpose) {
  const lines = String(remark || "")
    .split("\n")
    .filter((line) => line.trim().indexOf(PURPOSE_REMARK_PREFIX) !== 0);
  let text = lines.join("\n").replace(/\s+$/, "");
  if (purpose) {
    const purposeLine = PURPOSE_REMARK_PREFIX + purpose;
    text = text ? text + "\n" + purposeLine : purposeLine;
  }
  return text;
}

// ─── Follow-up reminder buckets (planned date) ───
export function bucketLeads(leads) {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const b = { overdue: [], critical: [], urgent: [], soon: [], upcoming: [], later: [] };
  (leads || []).forEach((lead) => {
    const plannedDate = parsePlannedDate(lead.plannedDate);
    if (!plannedDate) return;
    const diffMin = Math.round((plannedDate.getTime() - now.getTime()) / 60000);
    const item = { lead, plannedDate, diffMin };
    if (diffMin < 0) b.overdue.push(item);
    else if (diffMin <= 5) b.critical.push(item);
    else if (diffMin <= 10) b.urgent.push(item);
    else if (diffMin <= 30) b.soon.push(item);
    else if (diffMin <= 60) b.upcoming.push(item);
    else {
      const day = new Date(plannedDate.getFullYear(), plannedDate.getMonth(), plannedDate.getDate()).getTime();
      if (day === today) b.later.push(item);
    }
  });
  b.total = b.overdue.length + b.critical.length + b.urgent.length + b.soon.length + b.upcoming.length + b.later.length;
  return b;
}

// ─── Sounds ───
function playBeep(ctx, frequency, startTime, duration) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.frequency.value = frequency;
  osc.type = "sine";
  const t = ctx.currentTime + startTime;
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(0.3, t + 0.02);
  gain.gain.linearRampToValueAtTime(0, t + duration);
  osc.start(t);
  osc.stop(t + duration);
}

// Browsers block sound until the user has clicked/typed on the page once.
// So we create ONE AudioContext only after the first click/key press,
// and before that we skip the sound silently (no console warning).
let audioCtx = null;
let userInteracted = false;
if (typeof window !== "undefined") {
  const unlock = () => {
    userInteracted = true;
    window.removeEventListener("pointerdown", unlock);
    window.removeEventListener("keydown", unlock);
  };
  window.addEventListener("pointerdown", unlock);
  window.addEventListener("keydown", unlock);
}

export function playReminderSound(type) {
  if (!userInteracted) return;
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === "suspended") audioCtx.resume();
    const ctx = audioCtx;
    if (type === "critical") {
      playBeep(ctx, 880, 0, 0.15); playBeep(ctx, 880, 0.2, 0.15); playBeep(ctx, 1100, 0.4, 0.3);
    } else if (type === "custom") {
      playBeep(ctx, 523, 0, 0.15); playBeep(ctx, 659, 0.15, 0.15); playBeep(ctx, 784, 0.3, 0.15); playBeep(ctx, 1047, 0.45, 0.3);
    } else if (type === "urgent") {
      playBeep(ctx, 700, 0, 0.2); playBeep(ctx, 900, 0.25, 0.3);
    } else {
      playBeep(ctx, 600, 0, 0.15); playBeep(ctx, 800, 0.2, 0.25);
    }
  } catch {
    // sound not supported
  }
}

// ─── WhatsApp ───
export const WA_PROJECTS = {
  "Ultimate Heights": {
    label: "Premium Residential",
    location: "https://maps.app.goo.gl/zsHAMix5PWSF93Ht9",
    layout: "",
    brochure: "https://drive.google.com/file/d/1iGPxZYujFQf6yvwuamfW5dK_D2HeuLCa/view?usp=drive_link",
    Video: "https://drive.google.com/file/d/1U6B3ys56jZk_WDetdCIYM77ICdwAQvYj/view?usp=sharing",
    type: "premium residential",
  },
  "My City": {
    label: "Township",
    location: "https://maps.app.goo.gl/HEFQVs1wMCKGoWyw9",
    layout: "https://drive.google.com/file/d/1J9oEdfF9mAHfXEVkgTE4K6J1jX8OjcD1/view?usp=sharing",
    brochure: "",
    Video: "",
    type: "township",
  },
  "Signature S 9": {
    label: "Premium Residential",
    location: "https://maps.app.goo.gl/RNpVzLTozGpXXAS26",
    layout: "",
    brochure: "",
    Video: "",
    type: "premium residential",
  },
  "Ultimate English Villas": {
    label: "Luxury Villa",
    location: "https://maps.app.goo.gl/e6pHRaeyZMjnpDxCA",
    layout: "https://drive.google.com/file/d/1sjt5v8f_x-VtpTuC8-9VlYTij1YvaqYG/view?usp=sharing",
    brochure: "",
    Video: "",
    type: "luxury villa",
  },
  "SIGNATURE HERITAGE": {
    label: "Heritage Residential",
    location: "https://maps.app.goo.gl/kDYTUbJdHwFkfexX7",
    layout: "https://drive.google.com/file/d/1l66zgL-H9v_CzbydzY5F8HhmyeI8P4yA/view?usp=drive_link",
    brochure: "",
    Video: "",
    type: "heritage residential",
  },
  "Ultimate Sky Villa": {
    label: "Sky Villa",
    location: "https://maps.app.goo.gl/cTai6deEFGk8kcsG8",
    layout: "",
    brochure: "",
    Video: "",
    type: "sky villa",
  },
  "Signature Paradise": {
    label: "Premium Plotted",
    location: "https://maps.app.goo.gl/3H663mgEgtbBviX1A",
    layout: "https://drive.google.com/file/d/1KoBNydNx-mRIrUEtprR64BOQloPtKVga/view?usp=sharing",
    brochure: "",
    Video: "",
    type: "premium plotted residential",
  },
  "Signature One": {
    label: "Premium Residential",
    location: "https://maps.app.goo.gl/Lmu2vNN6Mxwp5zYG9",
    layout: "",
    brochure: "",
    Video: "",
    type: "premium Commercial",
  },
};

// BDM username → full name for WhatsApp signature
const BDM_NAMES = {
  bdm1: "Vijaya Rajput",
  bdm2: "Harshita Vishwakarma",
  bdm6: "Sanya Jaiswani",
  bdm7: "Nisha Gupta",
  bdm15: "Deepti Chowdhary",
  bdm16: "Ishita Sharma",
  "mohan sir": "Mohan Pandey",
  mohan: "Mohan Pandey",
};

export function getBdmName(username) {
  return BDM_NAMES[String(username || "").toLowerCase().trim()] || "Business Dev Officer";
}

export function buildGeneralTemplate(leadName, bdmName) {
  const first = String(leadName || "").trim().split(" ")[0];
  return (
    "Hi " + first + "!\n" +
    "Thank you for showing interest in *Signature Group!*\n\n" +
    "We are Bhopal's most trusted real estate name with " +
    "*37+ years of excellence* — delivering dream homes to " +
    "*7,000+ happy families* across *42 completed projects* " +
    "& *10M+ sq.ft.* of prime real estate.\n\n" +
    "Whether you're looking for:\n" +
    "Apartments & Villas\n" +
    "Commercial Shops\n" +
    "Premium Plots\n" +
    "...we have the perfect option for you!\n\n" +
    "Feel free to *call or WhatsApp me on this same number* for any query.\n\n" +
    "_Signature Group — Building Trust, Delivering Dreams_\n\n" +
    "Warm regards,\n" +
    bdmName + "\n" +
    "Business Development Manager"
  );
}

// "No Connection Yet": BDM called but could not connect.
// projectName empty → "Signature Group".
export function buildNoConnectionTemplate(customerName, projectName, bdmName) {
  const first = String(customerName || "").trim().split(" ")[0] || "there";
  const project = String(projectName || "").trim() || "Signature Group";
  return (
    "Hi " + first + "!\n" +
    "Thank you for your interest in " + project + ". We received your call back request. " +
    "I'm " + bdmName + ", Project Advisor. I tried calling you, but couldn't connect.\n\n" +
    "On the call, I'd like to help you with:\n" +
    "- Plot/flat availability and layout\n" +
    "- Pricing, offers and payment plan\n" +
    "- A free site visit at your convenience\n\n" +
    "Please reply with a time that suits you and I'll call you then, or call me directly on this number."
  );
}

export function buildProjectTemplate(projectName, bdmName) {
  const proj = WA_PROJECTS[projectName];
  if (!proj) return "";
  let msg = "";
  msg += "Signature Group — Vipin Chauhan Associates\n";
  msg += "A Trusted Real Estate Name with Over 37+ Years of Excellence\n\n";
  msg += "Ar. Vipin Chauhan\n\n";
  msg += "Greetings from Signature Group.\n\n";
  msg += "We are pleased to share details of our " + proj.type + " project,\n";
  msg += "*" + projectName + "*\n\n";
  msg += "Project Location: " + proj.location + "\n\n";
  msg += "Key Project Highlights:\n";
  msg += "• T&CP Approved Layout\n";
  msg += "• Well-planned internal roads and open spaces\n";
  msg += "• Ideal for residential development and long-term investment\n\n";
  if (proj.layout || proj.brochure || proj.Video) {
    msg += "📎 Project Resources:\n";
    if (proj.layout) msg += " Layout: " + proj.layout + "\n";
    if (proj.brochure) msg += " Brochure: " + proj.brochure + "\n";
    if (proj.Video) msg += " Video: " + proj.Video + "\n";
    msg += "\n";
  }
  msg += " For further details or to schedule a site visit,\n";
  msg += " feel free to call or WhatsApp me on this same number.\n\n";
  msg += " Office Hours: 9:00 AM – 6:00 PM\n\n";
  msg += "Warm regards,\n";
  msg += bdmName + "\n";
  msg += "Business Development Manager";
  return msg;
}

export function matchWaProject(leadProject) {
  const lp = String(leadProject || "").toLowerCase().trim();
  if (!lp) return "";
  return (
    Object.keys(WA_PROJECTS).find((name) => {
      const n = name.toLowerCase();
      return n === lp || n.indexOf(lp) !== -1 || lp.indexOf(n) !== -1;
    }) || ""
  );
}

export function openWhatsApp(phone, message) {
  let clean = String(phone || "").replace(/[\s\-+()]/g, "");
  if (clean.length === 10) clean = "91" + clean;
  window.open("https://wa.me/" + clean + "?text=" + encodeURIComponent(message), "_blank");
}