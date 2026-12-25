// const express = require("express");
// const router = express.Router();
// const { resolveRowAndCells, appendRemark: guardAppendRemark, sendRowError } = require("../../utils/rowGuard");

// const SPREADSHEET_ID = process.env.SPREADSHEET_ID;
// const SHEET_NAME = "END USER LEADS FMS";
// const LOGGER_SHEET_NAME = "Logger";
// const NOT_INTERESTED_SHEET = "Not Interested Reasons";

// function getCurrentTimestamp() {
//   const now = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
//   const d  = String(now.getUTCDate()).padStart(2, "0"),
//     mo = String(now.getUTCMonth() + 1).padStart(2, "0"),
//     y  = now.getUTCFullYear();
//   const h  = String(now.getUTCHours()).padStart(2, "0"),
//     mi = String(now.getUTCMinutes()).padStart(2, "0"),
//     s  = String(now.getUTCSeconds()).padStart(2, "0");
//   return `${d}/${mo}/${y} ${h}:${mi}:${s}`;
// }

// function getShortTimestamp() {
//   const now = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
//   const d  = String(now.getUTCDate()).padStart(2, "0"),
//     mo = String(now.getUTCMonth() + 1).padStart(2, "0"),
//     y  = now.getUTCFullYear();
//   const h  = String(now.getUTCHours()).padStart(2, "0"),
//     mi = String(now.getUTCMinutes()).padStart(2, "0");
//   return `[${d}/${mo}/${y} ${h}:${mi}]`;
// }

// function getPlannedDateTime(dateStr) {
//   if (!dateStr) return "";
//   if (dateStr.includes(":") && dateStr.includes("/")) return dateStr.trim();
//   if (dateStr.includes("T")) {
//     const [d, t] = dateStr.split("T");
//     const [y, m, dd] = d.split("-");
//     const [hh, mm] = t.split(":");
//     return `${dd}/${m}/${y} ${hh}:${mm}:00`;
//   }
//   if (dateStr.includes("-")) {
//     const [y, m, d] = dateStr.split("-");
//     return `${d}/${m}/${y} 00:00:00`;
//   }
//   return dateStr;
// }

// function parseDate(dateStr) {
//   if (!dateStr) return new Date(0);
//   const p = dateStr.split(/[\/\-]/);
//   if (p.length === 3) {
//     if (p[0].length === 4) return new Date(p[0], p[1] - 1, p[2]);
//     return new Date(p[2], p[1] - 1, p[0]);
//   }
//   return new Date(dateStr);
// }

// // ✅ NBD Doer tag — Varun Sir and Mohan Sir added
// function getDoerTag(user) {
//   if (!user) return null;
//   if (user.role === "admin" || user.assignedModule === "all") return null;
//   if (user.assignedModule === "fsr") return null;
//   const m = {
//     "bdm1@company.com": "BDM1",
//     "bdm2@company.com": "BDM2",
//     "bdm3@company.com": "BDM3",
//     "bdm6@company.com": "BDM6",
//     "bdm8@company.com": "BDM8",
//     "varun@company.com": "Varun Sir",
//     "mohan@company.com": "Mohan Sir",
//      "bdm7@company.com": "BDM7",
//     "bdm9@company.com": "BDM9",
//     "bdm11@company.com": "BDM11",
//     "bdm12@company.com": "BDM12",
//     "bdm13@company.com": "BDM13",
//     "bdm14@company.com": "BDM14",
//     "bdm15@company.com": "BDM15",
//     "bdm16@company.com": "BDM16",

//   };
//   return m[user.email?.toLowerCase()] || null;
// }

// // ✅ FSR Doer tag — unchanged
// function getFSRDoerTag(user) {
//   if (!user) return null;
//   if (user.assignedModule !== "fsr") return null;
//   const m = { "bdm4@company.com": "BDM4", "bdm5@company.com": "BDM5" ,  "bdm8@company.com": "BDM8" , "bdm9@company.com": "BDM9","bdm11@company.com": "BDM11","bdm12@company.com": "BDM12","bdm13@company.com": "BDM13",
//     "bdm14@company.com": "BDM14",};
//   return m[user.email?.toLowerCase()] || null;
// }

// // ✅ Check if user is Varun Sir (full lifecycle)
// function isVarunSir(user) {
//   if (!user) return false;
//   return user.email?.toLowerCase() === "varun@company.com";
// }

// async function buildAppendedRemarks(sheets, sheetName, cellRange, newRemark) {
//   if (!newRemark || !String(newRemark).trim()) return null;
//   let existing = "";
//   try {
//     const r = await sheets.spreadsheets.values.get({
//       spreadsheetId: SPREADSHEET_ID,
//       range: `'${sheetName}'!${cellRange}`,
//     });
//     existing = r.data.values?.[0]?.[0] || "";
//   } catch (e) {}
//   const timestamped = `${getShortTimestamp()} ${String(newRemark).trim()}`;
//   return existing.trim() ? `${existing.trim()}\n${timestamped}` : timestamped;
// }

// // ⚡ Ek row ke kai cells ek hi API call (batchGet) mein -> { AF: "...", AG: "..." }
// //    Fail ho to error upar jaane do — warna khaali count/remarks se purana data mit jaata
// async function readRowCells(sheets, sheetName, rowIndex, cols) {
//   const out = {};
//   cols.forEach((c) => (out[c] = ""));
//   const r = await sheets.spreadsheets.values.batchGet({
//     spreadsheetId: SPREADSHEET_ID,
//     ranges: cols.map((c) => `'${sheetName}'!${c}${rowIndex}`),
//   });
//   (r.data.valueRanges || []).forEach((vr, i) => {
//     out[cols[i]] = String(vr.values?.[0]?.[0] ?? "");
//   });
//   return out;
// }

// // Purane remarks ke neeche naya remark timestamp ke saath (bina extra API call)
// function appendRemark(existing, newRemark) {
//   if (!newRemark || !String(newRemark).trim()) return null;
//   const timestamped = `${getShortTimestamp()} ${String(newRemark).trim()}`;
//   const old = String(existing || "").trim();
//   return old ? `${old}\n${timestamped}` : timestamped;
// }

// async function appendToLogger(
//   sheets,
//   leadInfo,
//   stepName,
//   status,
//   remarks,
//   userEmail,
// ) {
//   try {
//     const ts = getCurrentTimestamp();
//     await sheets.spreadsheets.values.append({
//       spreadsheetId: SPREADSHEET_ID,
//       range: `'${LOGGER_SHEET_NAME}'!A:J`,
//       valueInputOption: "USER_ENTERED",
//       insertDataOption: "INSERT_ROWS",
//       requestBody: {
//         values: [
//           [
//             ts,
//             stepName,
//             leadInfo.uniqueId || "",
//             leadInfo.customerName || "",
//             leadInfo.customerContact || "",
//             leadInfo.interestedIn || "",
//             leadInfo.projectSelection || "",
//             status,
//             remarks || "",
//             userEmail || "",
//           ],
//         ],
//       },
//     });
//   } catch (e) {
//     console.error("❌ Logger failed:", e.message);
//   }
// }

// async function appendToNotInterestedSheet(
//   sheets,
//   leadInfo,
//   stepName,
//   reason,
//   userEmail,
// ) {
//   try {
//     const ts = getCurrentTimestamp();
//     await sheets.spreadsheets.values.append({
//       spreadsheetId: SPREADSHEET_ID,
//       range: `'${NOT_INTERESTED_SHEET}'!A:K`,
//       valueInputOption: "USER_ENTERED",
//       insertDataOption: "INSERT_ROWS",
//       requestBody: {
//         values: [
//           [
//             ts,
//             stepName,
//             leadInfo.uniqueId || "",
//             leadInfo.customerName || "",
//             leadInfo.customerContact || "",
//             leadInfo.interestedIn || "",
//             leadInfo.projectSelection || "",
//             leadInfo.leadSource || "",
//             leadInfo.doer || "",
//             reason || "",
//             userEmail || "",
//           ],
//         ],
//       },
//     });
//   } catch (e) {
//     console.error("❌ NI sheet failed:", e.message);
//   }
// }

// async function getFilteredLeads(sheets, user) {
//   const response = await sheets.spreadsheets.values.get({
//     spreadsheetId: SPREADSHEET_ID,
//     range: `'${SHEET_NAME}'!A8:AN`,
//   });
//   const rows = response.data.values || [];
//   const filtered = [];
//   const doerTag = getDoerTag(user),
//     fsrDoerTag = getFSRDoerTag(user);
//   const varunUser = isVarunSir(user);

//   rows.forEach((row, index) => {
//     const plannedDate = row[33] ? row[33].trim() : "";
//     let status = row[35] ? row[35].trim() : "";
//     const doer = row[38] ? row[38].trim() : "",
//       fsrDoer = row[39] ? row[39].trim() : "";
//     const oldRemarks = row[11] ? row[11].trim() : "",
//       previousRemarksDate = row[13] ? row[13].trim() : "";
//     const previousRemarks = row[19] ? row[19].trim() : "",
//       latestOldRemarksDate = row[21] ? row[21].trim() : "";
//     const latestOldRemarks = row[24] ? row[24].trim() : "",
//       recentRemarksDate = row[27] ? row[27].trim() : "";
//     const recentRemarks = row[32] ? row[32].trim() : "",
//       currentRemarks = row[37] ? row[37].trim() : "";
//     const displayRemarks =
//       currentRemarks ||
//       recentRemarks ||
//       latestOldRemarks ||
//       previousRemarks ||
//       oldRemarks;

//     const showRow =
//       plannedDate &&
//       (!status ||
//         status.toLowerCase() === "rescheduled" ||
//         status.toLowerCase() === "next field visit required");
//     if (!showRow) return;

//     // ✅ Filtering logic — same as After Field Visit:
//     // - Admin: sees all
//     // - FSR (BDM4/BDM5): sees leads where AN = their FSR code
//     // - Varun Sir: sees leads where AN = "Varun Sir"
//     // - Normal NBD BDM (BDM1/BDM2/BDM6/Mohan Sir): does NOT see this step
//     if (varunUser) {
//       if (fsrDoer !== "Varun Sir") return;
//     } else if (fsrDoerTag) {
//       if (fsrDoer !== fsrDoerTag) return;
//     } else if (doerTag) {
//       // Normal NBD BDMs — they don't handle meeting, skip
//       return;
//     }
//     // Admin sees all

//     if (!status.trim()) status = "Pending";

//     filtered.push({
//       rowIndex: index + 8,
//       sheetName: SHEET_NAME,
//       uniqueId: row[1] || "",
//       customerName: row[2] || "",
//       customerContact: row[3] || "",
//       interestedIn: row[4] || "",
//       projectSelection: row[5] || "",
//       leadSource: row[6] || "",
//       leadGenNumber: row[7] || "",
//       leadGenName: row[8] || "",
//       plannedDate,
//       status,
//       fsrDoer,
//       remarks: displayRemarks,
//       oldRemarks,
//       previousRemarks,
//       previousRemarksDate,
//       latestOldRemarks,
//       latestOldRemarksDate,
//       recentRemarks,
//       recentRemarksDate,
//       doer,
//     });
//   });
//   return filtered;
// }

// router.get("/list", async (req, res) => {
//   try {
//     const leads = await getFilteredLeads(req.sheets, req.user);
//     leads.sort((a, b) => parseDate(a.plannedDate) - parseDate(b.plannedDate));
//     res.json({ success: true, data: leads, total: leads.length });
//   } catch (err) {
//     res.status(500).json({ success: false, error: err.message });
//   }
// });

// router.post("/update", async (req, res) => {
//   try {
//     let {
//       rowIndex,
//       status,
//       rescheduleDate,
//       nextFieldVisitDate,
//       remarks,
//       leadInfo,
//       notInterestedReason,
//     } = req.body;
//     if (!rowIndex)
//       return res
//         .status(400)
//         .json({ success: false, error: "Missing rowIndex" });

//     const timestamp = getCurrentTimestamp();
//     const updates = [];
//     // ⚡ Z (count) aur AL (remarks) ek hi batchGet mein — pehle 2 alag calls
//     // ✅ Row Guard — rowIndex ki row ka Unique ID check (row khiski ho to sahi row dhundho)
//     const guard = await resolveRowAndCells(req.sheets, SPREADSHEET_ID, SHEET_NAME, rowIndex, leadInfo?.uniqueId, ["Z", "AL"]);
//     rowIndex = guard.rowIndex;
//     const cells = guard.cells;
//     const newFollowupCount = (parseInt(cells.Z) || 0) + 1;
//     updates.push({
//       range: `'${SHEET_NAME}'!Z${rowIndex}`,
//       values: [[newFollowupCount]],
//     });

//     // ✅ Actual (AI) — HAR update pe us waqt ka time (Reschedule / Next Field Visit bhi),
//     //    Field Visit aur After Field Visit jaisa hi
//     updates.push({
//       range: `'${SHEET_NAME}'!AI${rowIndex}`,
//       values: [[timestamp]],
//     });

//     // ⚠️ AH (Planned) mein sheet ka ARRAY FORMULA hai (AH18 se neeche):
//     //    AC = "Done" ho to  AH = AD (Deal Meeting Date), warna AB + 30 working days.
//     //    AH mein seedha kuch likhne se formula toot-ta hai (#REF! → poora AH column khaali
//     //    → Meeting list se saari leads gayab). Isliye nayi date AD mein likho — formula
//     //    use apne aap AH mein le aata hai. AH ko code kabhi nahi chhoota.
//     if (rescheduleDate && String(rescheduleDate).trim() !== "") {
//       updates.push({
//         range: `'${SHEET_NAME}'!AD${rowIndex}`,
//         values: [[getPlannedDateTime(rescheduleDate)]],
//       });
//       updates.push({
//         range: `'${SHEET_NAME}'!AJ${rowIndex}`,
//         values: [["Rescheduled"]],
//       });
//     } else if (
//       status === "Next Field Visit Required" &&
//       nextFieldVisitDate &&
//       String(nextFieldVisitDate).trim() !== ""
//     ) {
//       updates.push({
//         range: `'${SHEET_NAME}'!AD${rowIndex}`,
//         values: [[getPlannedDateTime(nextFieldVisitDate)]],
//       });
//       updates.push({
//         range: `'${SHEET_NAME}'!AJ${rowIndex}`,
//         values: [["Next Field Visit Required"]],
//       });
//     } else if (
//       ["Not Interested", "Negotiation Failed", "Deal Not Done"].includes(status)
//     ) {
//       // Planned (AH) record ke liye rehne do — sirf Actual + Status
//       updates.push({
//         range: `'${SHEET_NAME}'!AJ${rowIndex}`,
//         values: [[status]],
//       });
//     } else {
//       updates.push({
//         range: `'${SHEET_NAME}'!AJ${rowIndex}`,
//         values: [[status || "Done"]],
//       });
//     }

//     // ✅ Remarks — timestamp ke saath append (purane AL upar batchGet se aa chuke hain)
//     const appended = appendRemark(cells.AL, remarks);
//     if (appended)
//       updates.push({
//         range: `'${SHEET_NAME}'!AL${rowIndex}`,
//         values: [[appended]],
//       });

//     await req.sheets.spreadsheets.values.batchUpdate({
//       spreadsheetId: SPREADSHEET_ID,
//       requestBody: { valueInputOption: "USER_ENTERED", data: updates },
//     });

//     // ⚡ Logger + Not Interested ek saath (dono apni error khud sambhalte hain)
//     if (leadInfo) {
//       const sideWrites = [
//         appendToLogger(
//           req.sheets,
//           leadInfo,
//           "Step 4 - Meeting",
//           status || "Done",
//           remarks || "",
//           req.user?.email,
//         ),
//       ];
//       if (["Not Interested", "Negotiation Failed", "Deal Not Done"].includes(status))
//         sideWrites.push(
//           appendToNotInterestedSheet(
//             req.sheets,
//             leadInfo,
//             "Step 4 - Meeting",
//             notInterestedReason || "",
//             req.user?.email,
//           ),
//         );
//       await Promise.all(sideWrites);
//     }

//     res.json({
//       success: true,
//       message: rescheduleDate
//         ? "Rescheduled"
//         : status === "Next Field Visit Required"
//           ? "Next Field Visit Scheduled"
//           : ["Not Interested", "Negotiation Failed", "Deal Not Done"].includes(
//                 status,
//               )
//             ? "Marked as " + status
//             : "Updated",
//       newFollowupCount,
//     });
//   } catch (err) {
//     if (sendRowError(res, err)) return;
//     res.status(500).json({ success: false, error: err.message });
//   }
// });

// module.exports = router;

const express = require("express");
const router = express.Router();
const { resolveRowAndCells, appendRemark: guardAppendRemark, sendRowError } = require("../../utils/rowGuard");

const SPREADSHEET_ID = process.env.SPREADSHEET_ID;
const SHEET_NAME = "END USER LEADS FMS";
const LOGGER_SHEET_NAME = "Logger";
const NOT_INTERESTED_SHEET = "Not Interested Reasons";

function getCurrentTimestamp() {
  const now = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
  const d  = String(now.getUTCDate()).padStart(2, "0"),
    mo = String(now.getUTCMonth() + 1).padStart(2, "0"),
    y  = now.getUTCFullYear();
  const h  = String(now.getUTCHours()).padStart(2, "0"),
    mi = String(now.getUTCMinutes()).padStart(2, "0"),
    s  = String(now.getUTCSeconds()).padStart(2, "0");
  return `${d}/${mo}/${y} ${h}:${mi}:${s}`;
}

function getShortTimestamp() {
  const now = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
  const d  = String(now.getUTCDate()).padStart(2, "0"),
    mo = String(now.getUTCMonth() + 1).padStart(2, "0"),
    y  = now.getUTCFullYear();
  const h  = String(now.getUTCHours()).padStart(2, "0"),
    mi = String(now.getUTCMinutes()).padStart(2, "0");
  return `[${d}/${mo}/${y} ${h}:${mi}]`;
}

function getPlannedDateTime(dateStr) {
  if (!dateStr) return "";
  if (dateStr.includes(":") && dateStr.includes("/")) return dateStr.trim();
  if (dateStr.includes("T")) {
    const [d, t] = dateStr.split("T");
    const [y, m, dd] = d.split("-");
    const [hh, mm] = t.split(":");
    return `${dd}/${m}/${y} ${hh}:${mm}:00`;
  }
  if (dateStr.includes("-")) {
    const [y, m, d] = dateStr.split("-");
    return `${d}/${m}/${y} 00:00:00`;
  }
  return dateStr;
}

function parseDate(dateStr) {
  if (!dateStr) return new Date(0);
  const p = dateStr.split(/[\/\-]/);
  if (p.length === 3) {
    if (p[0].length === 4) return new Date(p[0], p[1] - 1, p[2]);
    return new Date(p[2], p[1] - 1, p[0]);
  }
  return new Date(dateStr);
}

// ✅ NBD Doer tag — Varun Sir and Mohan Sir added
function getDoerTag(user) {
  if (!user) return null;
  if (user.role === "admin" || user.assignedModule === "all") return null;
  if (String(user.assignedModule || "").trim().toLowerCase() === "fsr") return null;
  const m = {
    "bdm1@company.com": "BDM1",
    "bdm2@company.com": "BDM2",
    "bdm3@company.com": "BDM3",
    "bdm6@company.com": "BDM6",
    "bdm8@company.com": "BDM8",
    "varun@company.com": "Varun Sir",
    "mohan@company.com": "Mohan Sir",
     "bdm7@company.com": "BDM7",
    "bdm9@company.com": "BDM9",
    "bdm11@company.com": "BDM11",
    "bdm12@company.com": "BDM12",
    "bdm13@company.com": "BDM13",
    "bdm14@company.com": "BDM14",
    "bdm15@company.com": "BDM15",
    "bdm16@company.com": "BDM16",

  };
  return m[user.email?.toLowerCase()] || null;
}

// ✅ FSR Doer tag — unchanged
function getFSRDoerTag(user) {
  if (!user) return null;
  if (String(user.assignedModule || "").trim().toLowerCase() !== "fsr") return null;
  const m = { "bdm4@company.com": "BDM4", "bdm5@company.com": "BDM5" ,  "bdm8@company.com": "BDM8" , "bdm9@company.com": "BDM9","bdm11@company.com": "BDM11","bdm12@company.com": "BDM12","bdm13@company.com": "BDM13",
    "bdm14@company.com": "BDM14",};
  return m[user.email?.toLowerCase()] || null;
}

// ✅ Check if user is Varun Sir (full lifecycle)
function isVarunSir(user) {
  if (!user) return false;
  return user.email?.toLowerCase() === "varun@company.com";
}

async function buildAppendedRemarks(sheets, sheetName, cellRange, newRemark) {
  if (!newRemark || !String(newRemark).trim()) return null;
  let existing = "";
  try {
    const r = await sheets.spreadsheets.values.get({
      spreadsheetId: SPREADSHEET_ID,
      range: `'${sheetName}'!${cellRange}`,
    });
    existing = r.data.values?.[0]?.[0] || "";
  } catch (e) {}
  const timestamped = `${getShortTimestamp()} ${String(newRemark).trim()}`;
  return existing.trim() ? `${existing.trim()}\n${timestamped}` : timestamped;
}

// ⚡ Ek row ke kai cells ek hi API call (batchGet) mein -> { AF: "...", AG: "..." }
//    Fail ho to error upar jaane do — warna khaali count/remarks se purana data mit jaata
async function readRowCells(sheets, sheetName, rowIndex, cols) {
  const out = {};
  cols.forEach((c) => (out[c] = ""));
  const r = await sheets.spreadsheets.values.batchGet({
    spreadsheetId: SPREADSHEET_ID,
    ranges: cols.map((c) => `'${sheetName}'!${c}${rowIndex}`),
  });
  (r.data.valueRanges || []).forEach((vr, i) => {
    out[cols[i]] = String(vr.values?.[0]?.[0] ?? "");
  });
  return out;
}

// Purane remarks ke neeche naya remark timestamp ke saath (bina extra API call)
function appendRemark(existing, newRemark) {
  if (!newRemark || !String(newRemark).trim()) return null;
  const timestamped = `${getShortTimestamp()} ${String(newRemark).trim()}`;
  const old = String(existing || "").trim();
  return old ? `${old}\n${timestamped}` : timestamped;
}

async function appendToLogger(
  sheets,
  leadInfo,
  stepName,
  status,
  remarks,
  userEmail,
) {
  try {
    const ts = getCurrentTimestamp();
    await sheets.spreadsheets.values.append({
      spreadsheetId: SPREADSHEET_ID,
      range: `'${LOGGER_SHEET_NAME}'!A:J`,
      valueInputOption: "USER_ENTERED",
      insertDataOption: "INSERT_ROWS",
      requestBody: {
        values: [
          [
            ts,
            stepName,
            leadInfo.uniqueId || "",
            leadInfo.customerName || "",
            leadInfo.customerContact || "",
            leadInfo.interestedIn || "",
            leadInfo.projectSelection || "",
            status,
            remarks || "",
            userEmail || "",
          ],
        ],
      },
    });
  } catch (e) {
    console.error("❌ Logger failed:", e.message);
  }
}

async function appendToNotInterestedSheet(
  sheets,
  leadInfo,
  stepName,
  reason,
  userEmail,
) {
  try {
    const ts = getCurrentTimestamp();
    await sheets.spreadsheets.values.append({
      spreadsheetId: SPREADSHEET_ID,
      range: `'${NOT_INTERESTED_SHEET}'!A:K`,
      valueInputOption: "USER_ENTERED",
      insertDataOption: "INSERT_ROWS",
      requestBody: {
        values: [
          [
            ts,
            stepName,
            leadInfo.uniqueId || "",
            leadInfo.customerName || "",
            leadInfo.customerContact || "",
            leadInfo.interestedIn || "",
            leadInfo.projectSelection || "",
            leadInfo.leadSource || "",
            leadInfo.doer || "",
            reason || "",
            userEmail || "",
          ],
        ],
      },
    });
  } catch (e) {
    console.error("❌ NI sheet failed:", e.message);
  }
}

async function getFilteredLeads(sheets, user) {
  const response = await sheets.spreadsheets.values.get({
    spreadsheetId: SPREADSHEET_ID,
    range: `'${SHEET_NAME}'!A8:AN`,
  });
  const rows = response.data.values || [];
  const filtered = [];
  const doerTag = getDoerTag(user),
    fsrDoerTag = getFSRDoerTag(user);
  const varunUser = isVarunSir(user);

  // 🔒 Sirf Admin / "all" module ko saari leads. Jise server pehchaan na paaye
  //    (FSR map mein email nahi, module galat, ya token mein jaankari adhoori),
  //    use KUCH NAHI dikhega — pehle use Admin jaisa saari leads mil jaati thi.
  const adminView = !!user && (user.role === "admin" || String(user.assignedModule || "").trim().toLowerCase() === "all");
  if (!adminView && !varunUser && !fsrDoerTag && !doerTag) {
    console.warn(
      `🚫 [MEETING] Unknown user — leads nahi bheji: email=${user?.email} role=${user?.role} module=${JSON.stringify(user?.assignedModule)}`,
    );
    return [];
  }

  rows.forEach((row, index) => {
    const plannedDate = row[33] ? row[33].trim() : "";
    let status = row[35] ? row[35].trim() : "";
    const doer = row[38] ? row[38].trim() : "",
      fsrDoer = row[39] ? row[39].trim() : "";
    const oldRemarks = row[11] ? row[11].trim() : "",
      previousRemarksDate = row[13] ? row[13].trim() : "";
    const previousRemarks = row[19] ? row[19].trim() : "",
      latestOldRemarksDate = row[21] ? row[21].trim() : "";
    const latestOldRemarks = row[24] ? row[24].trim() : "",
      recentRemarksDate = row[27] ? row[27].trim() : "";
    const recentRemarks = row[32] ? row[32].trim() : "",
      currentRemarks = row[37] ? row[37].trim() : "";
    const displayRemarks =
      currentRemarks ||
      recentRemarks ||
      latestOldRemarks ||
      previousRemarks ||
      oldRemarks;

    // Chalu leads (Pending / Rescheduled / Next Field Visit / Next Followup) — pehle jaisa
    const activeRow =
      plannedDate &&
      (!status ||
        status.toLowerCase() === "rescheduled" ||
        status.toLowerCase() === "next field visit required" ||
        status.toLowerCase() === "next followup required");
    // Band leads (Done / Not Interested / Negotiation Failed / Deal Not Done) — sirf Status filter
    // se dekhne ke liye; page pe by default nahi dikhti (frontend "closed" se chhupata hai)
    const closedRow = ["done", "not interested", "negotiation failed", "deal not done"].includes(
      status.toLowerCase(),
    );
    if (!activeRow && !closedRow) return;

    // ✅ Filtering logic — same as After Field Visit:
    // - Admin: sees all
    // - FSR (BDM4/BDM5): sees leads where AN = their FSR code
    // - Varun Sir: sees leads where AN = "Varun Sir"
    // - Normal NBD BDM (BDM1/BDM2/BDM6/Mohan Sir): does NOT see this step
    if (varunUser) {
      if (fsrDoer !== "Varun Sir") return;
    } else if (fsrDoerTag) {
      if (fsrDoer !== fsrDoerTag) return;
    } else if (doerTag) {
      // Normal NBD BDMs — they don't handle meeting, skip
      return;
    }
    // Admin sees all

    if (!status.trim()) status = "Pending";

    filtered.push({
      rowIndex: index + 8,
      sheetName: SHEET_NAME,
      uniqueId: row[1] || "",
      customerName: row[2] || "",
      customerContact: row[3] || "",
      interestedIn: row[4] || "",
      projectSelection: row[5] || "",
      leadSource: row[6] || "",
      leadGenNumber: row[7] || "",
      leadGenName: row[8] || "",
      plannedDate,
      status,
      closed: !activeRow, // ✅ band lead — update button nahi, default list mein nahi
      fsrDoer,
      remarks: displayRemarks,
      oldRemarks,
      previousRemarks,
      previousRemarksDate,
      latestOldRemarks,
      latestOldRemarksDate,
      recentRemarks,
      recentRemarksDate,
      doer,
    });
  });
  return filtered;
}

router.get("/list", async (req, res) => {
  try {
    const leads = await getFilteredLeads(req.sheets, req.user);
    leads.sort((a, b) => parseDate(a.plannedDate) - parseDate(b.plannedDate));
    res.json({ success: true, data: leads, total: leads.length });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post("/update", async (req, res) => {
  try {
    let {
      rowIndex,
      status,
      rescheduleDate,
      nextFieldVisitDate,
      remarks,
      leadInfo,
      notInterestedReason,
    } = req.body;
    if (!rowIndex)
      return res
        .status(400)
        .json({ success: false, error: "Missing rowIndex" });

    const timestamp = getCurrentTimestamp();
    const updates = [];
    // ⚡ Z (count) aur AL (remarks) ek hi batchGet mein — pehle 2 alag calls
    // ✅ Row Guard — rowIndex ki row ka Unique ID check (row khiski ho to sahi row dhundho)
    const guard = await resolveRowAndCells(req.sheets, SPREADSHEET_ID, SHEET_NAME, rowIndex, leadInfo?.uniqueId, ["Z", "AL"]);
    rowIndex = guard.rowIndex;
    const cells = guard.cells;
    const newFollowupCount = (parseInt(cells.Z) || 0) + 1;
    updates.push({
      range: `'${SHEET_NAME}'!Z${rowIndex}`,
      values: [[newFollowupCount]],
    });

    // ✅ Actual (AI) — HAR update pe us waqt ka time (Reschedule / Next Field Visit bhi),
    //    Field Visit aur After Field Visit jaisa hi
    updates.push({
      range: `'${SHEET_NAME}'!AI${rowIndex}`,
      values: [[timestamp]],
    });

    // AH (Planned): pehli date har cell ke apne formula se aati hai (AD ya AB + 30 din).
    //    Reschedule / Next Field Visit pe nayi date AD aur AH dono mein seedhi likhi jaati hai
    //    (AH ka formula overwrite hota hai — theek hai, formula sirf pehli date ke liye hai).
    if (rescheduleDate && String(rescheduleDate).trim() !== "") {
      updates.push({
        range: `'${SHEET_NAME}'!AD${rowIndex}`,
        values: [[getPlannedDateTime(rescheduleDate)]],
      });
      updates.push({
        range: `'${SHEET_NAME}'!AH${rowIndex}`,
        values: [[getPlannedDateTime(rescheduleDate)]],
      });
      updates.push({
        range: `'${SHEET_NAME}'!AJ${rowIndex}`,
        values: [["Rescheduled"]],
      });
    } else if (
      ["Next Field Visit Required", "Next Followup Required"].includes(status) &&
      nextFieldVisitDate &&
      String(nextFieldVisitDate).trim() !== ""
    ) {
      // Next Field Visit Required / Next Followup Required — nayi date AD + AH, lead Meeting mein rehti hai
      updates.push({
        range: `'${SHEET_NAME}'!AD${rowIndex}`,
        values: [[getPlannedDateTime(nextFieldVisitDate)]],
      });
      updates.push({
        range: `'${SHEET_NAME}'!AH${rowIndex}`,
        values: [[getPlannedDateTime(nextFieldVisitDate)]],
      });
      updates.push({
        range: `'${SHEET_NAME}'!AJ${rowIndex}`,
        values: [[status]],
      });
    } else if (
      ["Not Interested", "Negotiation Failed", "Deal Not Done"].includes(status)
    ) {
      // Planned (AH) record ke liye rehne do — sirf Actual + Status
      updates.push({
        range: `'${SHEET_NAME}'!AJ${rowIndex}`,
        values: [[status]],
      });
    } else {
      updates.push({
        range: `'${SHEET_NAME}'!AJ${rowIndex}`,
        values: [[status || "Done"]],
      });
    }

    // ✅ Remarks — timestamp ke saath append (purane AL upar batchGet se aa chuke hain)
    const appended = appendRemark(cells.AL, remarks);
    if (appended)
      updates.push({
        range: `'${SHEET_NAME}'!AL${rowIndex}`,
        values: [[appended]],
      });

    await req.sheets.spreadsheets.values.batchUpdate({
      spreadsheetId: SPREADSHEET_ID,
      requestBody: { valueInputOption: "USER_ENTERED", data: updates },
    });

    // ⚡ Logger + Not Interested ek saath (dono apni error khud sambhalte hain)
    if (leadInfo) {
      const sideWrites = [
        appendToLogger(
          req.sheets,
          leadInfo,
          "Step 4 - Meeting",
          status || "Done",
          remarks || "",
          req.user?.email,
        ),
      ];
      if (["Not Interested", "Negotiation Failed", "Deal Not Done"].includes(status))
        sideWrites.push(
          appendToNotInterestedSheet(
            req.sheets,
            leadInfo,
            "Step 4 - Meeting",
            notInterestedReason || "",
            req.user?.email,
          ),
        );
      await Promise.all(sideWrites);
    }

    res.json({
      success: true,
      message: rescheduleDate
        ? "Rescheduled"
        : status === "Next Field Visit Required"
          ? "Next Field Visit Scheduled"
          : status === "Next Followup Required"
            ? "Next Followup Scheduled"
          : ["Not Interested", "Negotiation Failed", "Deal Not Done"].includes(
                status,
              )
            ? "Marked as " + status
            : "Updated",
      newFollowupCount,
    });
  } catch (err) {
    if (sendRowError(res, err)) return;
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;