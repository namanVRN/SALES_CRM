// const express = require("express");
// const router = express.Router();

// const SPREADSHEET_ID = process.env.SPREADSHEET_ID;
// const NBD_SHEET_NAME = "END USER LEADS FMS";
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

// function formatDateToSheetStyle(dateInput) {
//   if (!dateInput) return "";
//   const dt = new Date(dateInput);
//   if (isNaN(dt.getTime())) return "";
//   const d = String(dt.getDate()).padStart(2, "0"),
//     m = String(dt.getMonth() + 1).padStart(2, "0"),
//     y = dt.getFullYear();
//   const h = String(dt.getHours()).padStart(2, "0"),
//     mi = String(dt.getMinutes()).padStart(2, "0"),
//     s = String(dt.getSeconds()).padStart(2, "0");
//   return `${d}/${m}/${y} ${h}:${mi}:${s}`;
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
//     "varun@company.com": "Varun Sir",
//     "mohan@company.com": "Mohan Sir",
//     "bdm8@company.com": "BDM8",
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
//   const m = { "bdm4@company.com": "BDM4", "bdm5@company.com": "BDM5" ,  "bdm8@company.com": "BDM8","mohan@company.com": "Mohan Sir", "bdm9@company.com": "BDM9","bdm11@company.com": "BDM11","bdm12@company.com": "BDM12","bdm13@company.com": "BDM13",
//     "bdm14@company.com": "BDM14",};
//   return m[user.email?.toLowerCase()] || null;
// }

// // ✅ Check if user is Varun Sir (full lifecycle — sees his own leads in After Field Visit)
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
//   try {
//     const response = await sheets.spreadsheets.values.get({
//       spreadsheetId: SPREADSHEET_ID,
//       range: `'${NBD_SHEET_NAME}'!A8:AN`,
//     });
//     const rows = response.data.values || [];
//     const doerTag = getDoerTag(user),
//       fsrDoerTag = getFSRDoerTag(user);
//     const varunUser = isVarunSir(user);

//     return rows
//       .map((row, index) => {
//         const g = (i) => (row[i] ? String(row[i]).trim() : "");
//         const plannedDate = g(26),
//           actualDate = g(27),
//           status = g(28),
//           doer = g(38),
//           fsrDoer = g(39);
//         const showRow =
//           (plannedDate && !actualDate) ||
//           status === "No conversation" ||
//           status === "Next Follow Up" ||
//           status === "Next Field Visit Required";
//         if (!showRow) return null;

//         // ✅ Filtering logic:
//         // - Admin: sees all
//         // - FSR (BDM4/BDM5): sees leads where AN = their FSR code
//         // - Varun Sir: sees leads where AN = "Varun Sir" (he did field visit himself)
//         // - Normal NBD BDM (BDM1/BDM2/BDM6/Mohan Sir): does NOT see this step (FSR handles)
//         if (varunUser) {
//           // Varun Sir only sees leads he handled in field visit (AN = "Varun Sir")
//           if (fsrDoer !== "Varun Sir") return null;
//         } else if (fsrDoerTag) {
//           // FSR users filter by AN column
//           if (fsrDoer !== fsrDoerTag) return null;
//         } else if (doerTag) {
//           // Normal NBD BDMs — they don't handle after field visit, skip
//           // (Mohan Sir falls here — FSR handles his leads after field visit)
//           return null;
//         }
//         // Admin (doerTag=null, fsrDoerTag=null, varunUser=false) sees all

//         const oldRemarks = g(11),
//           previousRemarksDate = g(13),
//           previousRemarks = g(19);
//         const latestOldRemarks = g(24),
//           latestOldRemarksDate = g(21),
//           currentRemarks = g(32);

//         return {
//           rowIndex: index + 8,
//           sheetName: NBD_SHEET_NAME,
//           uniqueId: g(1),
//           customerName: g(2),
//           customerContact: g(3),
//           interestedIn: g(4),
//           projectSelection: g(5),
//           leadSource: g(6),
//           leadGenNumber: g(7),
//           leadGenName: g(8),
//           importantNote: g(10),
//           plannedDate,
//           status: status || "Pending",
//           followUpCount: g(31) || "0",
//           fsrDoer,
//           remarks:
//             currentRemarks || latestOldRemarks || previousRemarks || oldRemarks,
//           oldRemarks,
//           previousRemarks,
//           previousRemarksDate,
//           latestOldRemarks,
//           latestOldRemarksDate,
//           doer,
//         };
//       })
//       .filter(Boolean);
//   } catch (error) {
//     throw error;
//   }
// }

// router.get("/list", async (req, res) => {
//   try {
//     const leads = await getFilteredLeads(req.sheets, req.user);
//     leads.sort((a, b) => {
//       const p = (d) => {
//         if (!d) return 0;
//         const pp = d.split(/[\/ :]/);
//         return new Date(
//           pp[2],
//           pp[1] - 1,
//           pp[0],
//           pp[3] || 0,
//           pp[4] || 0,
//         ).getTime();
//       };
//       return p(a.plannedDate) - p(b.plannedDate);
//     });
//     res.json({ success: true, data: leads, total: leads.length });
//   } catch (error) {
//     res.status(500).json({ success: false, message: error.message });
//   }
// });

// router.post("/update", async (req, res) => {
//   try {
//     const {
//       rowIndex,
//       status,
//       remarks,
//       rescheduleDate,
//       dealMeetingDate,
//       leadInfo,
//       notInterestedReason,
//     } = req.body;
//     if (!rowIndex)
//       return res
//         .status(400)
//         .json({ success: false, error: "Missing rowIndex" });

//     let currentCount = 0;
//     try {
//       const cr = await req.sheets.spreadsheets.values.get({
//         spreadsheetId: SPREADSHEET_ID,
//         range: `'${NBD_SHEET_NAME}'!AF${rowIndex}`,
//       });
//       currentCount = parseInt(cr.data.values?.[0]?.[0]) || 0;
//     } catch (e) {}
//     const newCount = currentCount + 1;
//     const updates = [];
//     const timestamp = getCurrentTimestamp();

//     // ✅ Follow-up count always updates
//     updates.push({
//       range: `'${NBD_SHEET_NAME}'!AF${rowIndex}`,
//       values: [[newCount]],
//     });

//     // ✅ Remarks — APPEND with timestamp
//     if (remarks && String(remarks).trim()) {
//       const appended = await buildAppendedRemarks(
//         req.sheets,
//         NBD_SHEET_NAME,
//         `AG${rowIndex}`,
//         remarks,
//       );
//       if (appended)
//         updates.push({
//           range: `'${NBD_SHEET_NAME}'!AG${rowIndex}`,
//           values: [[appended]],
//         });
//     }

//     // ✅ FIX: ALWAYS write timestamp to Actual Date (Column AB) on every status update
//     updates.push({
//       range: `'${NBD_SHEET_NAME}'!AB${rowIndex}`,
//       values: [[timestamp]],
//     });

//     // ✅ ALWAYS write status to Column AC
//     updates.push({
//       range: `'${NBD_SHEET_NAME}'!AC${rowIndex}`,
//       values: [[status || "Done"]],
//     });

//     if (status === "Not Interested") {
//       // Not Interested - log to separate sheet
//       if (leadInfo)
//         await appendToNotInterestedSheet(
//           req.sheets,
//           leadInfo,
//           "Step 3 - After Field Visit",
//           notInterestedReason || "",
//           req.user?.email,
//         );
//     } else if (
//       rescheduleDate &&
//       String(rescheduleDate).trim() !== "" &&
//       [
//         "No conversation",
//         "Next Follow Up",
//         "Next Field Visit Required",
//       ].includes(status || "")
//     ) {
//       // ✅ Reschedule - update planned dates AND keep timestamp
//       const formatted = formatDateToSheetStyle(rescheduleDate);
//       updates.push({
//         range: `'${NBD_SHEET_NAME}'!AA${rowIndex}`,
//         values: [[formatted]],
//       });
//       updates.push({
//         range: `'${NBD_SHEET_NAME}'!AE${rowIndex}`,
//         values: [[formatted]],
//       });
//     } else if (status === "Done") {
//       // Done - add deal meeting date
//       if (dealMeetingDate)
//         updates.push({
//           range: `'${NBD_SHEET_NAME}'!AD${rowIndex}`,
//           values: [[formatDateToSheetStyle(dealMeetingDate)]],
//         });
//     }

//     await req.sheets.spreadsheets.values.batchUpdate({
//       spreadsheetId: SPREADSHEET_ID,
//       requestBody: { valueInputOption: "USER_ENTERED", data: updates },
//     });
    
//     if (leadInfo)
//       await appendToLogger(
//         req.sheets,
//         leadInfo,
//         "Step 3 - After Field Visit",
//         status || "Done",
//         remarks || "",
//         req.user?.email,
//       );

//     res.json({
//       success: true,
//       message: "Updated successfully",
//       newFollowUpCount: newCount,
//     });
//   } catch (error) {
//     res.status(500).json({ success: false, error: error.message });
//   }
// });

// module.exports = router;





const express = require("express");
const router = express.Router();
const { resolveRowAndCells, appendRemark: guardAppendRemark, sendRowError } = require("../../utils/rowGuard");

const SPREADSHEET_ID = process.env.SPREADSHEET_ID;
const NBD_SHEET_NAME = "END USER LEADS FMS";
const LOGGER_SHEET_NAME = "Logger";
const NOT_INTERESTED_SHEET = "Not Interested Reasons";

// ✅ NEW — Project update ke liye (CP Lead Form sheet → "FMS" tab → Column N)
const CP_LEAD_FORM_SPREADSHEET_ID = process.env.CP_LEAD_FORM_SPREADSHEET_ID;
const CP_FMS_SHEET_NAME = "FMS";
const CP_FMS_PROJECT_COL = "N";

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

function formatDateToSheetStyle(dateInput) {
  if (!dateInput) return "";
  const dt = new Date(dateInput);
  if (isNaN(dt.getTime())) return "";
  const d = String(dt.getDate()).padStart(2, "0"),
    m = String(dt.getMonth() + 1).padStart(2, "0"),
    y = dt.getFullYear();
  const h = String(dt.getHours()).padStart(2, "0"),
    mi = String(dt.getMinutes()).padStart(2, "0"),
    s = String(dt.getSeconds()).padStart(2, "0");
  return `${d}/${m}/${y} ${h}:${mi}:${s}`;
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
    "varun@company.com": "Varun Sir",
    "mohan@company.com": "Mohan Sir",
    "bdm8@company.com": "BDM8",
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
  const m = { "bdm4@company.com": "BDM4", "bdm5@company.com": "BDM5" ,  "bdm8@company.com": "BDM8","mohan@company.com": "Mohan Sir", "bdm9@company.com": "BDM9","bdm11@company.com": "BDM11","bdm12@company.com": "BDM12","bdm13@company.com": "BDM13",
    "bdm14@company.com": "BDM14",};
  return m[user.email?.toLowerCase()] || null;
}

// ✅ Check if user is Varun Sir (full lifecycle — sees his own leads in After Field Visit)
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
  try {
    const response = await sheets.spreadsheets.values.get({
      spreadsheetId: SPREADSHEET_ID,
      range: `'${NBD_SHEET_NAME}'!A8:AN`,
    });
    const rows = response.data.values || [];
    const doerTag = getDoerTag(user),
      fsrDoerTag = getFSRDoerTag(user);
    const varunUser = isVarunSir(user);

    // 🔒 Sirf Admin / "all" module ko saari leads. Jise server pehchaan na paaye
    //    (FSR map mein email nahi, module galat, ya token mein jaankari adhoori),
    //    use KUCH NAHI dikhega — pehle use Admin jaisa saari leads mil jaati thi.
    const adminView = !!user && (user.role === "admin" || String(user.assignedModule || "").trim().toLowerCase() === "all");
    if (!adminView && !varunUser && !fsrDoerTag && !doerTag) {
      console.warn(
        `🚫 [AFTER FIELD VISIT] Unknown user — leads nahi bheji: email=${user?.email} role=${user?.role} module=${JSON.stringify(user?.assignedModule)}`,
      );
      return [];
    }

    return rows
      .map((row, index) => {
        const g = (i) => (row[i] ? String(row[i]).trim() : "");
        const plannedDate = g(26),
          actualDate = g(27),
          status = g(28),
          doer = g(38),
          fsrDoer = g(39);
        const showRow =
          (plannedDate && !actualDate) ||
          status === "No conversation" ||
          status === "Next Follow Up" ||
          status === "Next Field Visit Required";
        if (!showRow) return null;

        // ✅ Filtering logic:
        // - Admin: sees all
        // - FSR (BDM4/BDM5): sees leads where AN = their FSR code
        // - Varun Sir: sees leads where AN = "Varun Sir" (he did field visit himself)
        // - Normal NBD BDM (BDM1/BDM2/BDM6/Mohan Sir): does NOT see this step (FSR handles)
        if (varunUser) {
          // Varun Sir only sees leads he handled in field visit (AN = "Varun Sir")
          if (fsrDoer !== "Varun Sir") return null;
        } else if (fsrDoerTag) {
          // FSR users filter by AN column
          if (fsrDoer !== fsrDoerTag) return null;
        } else if (doerTag) {
          // Normal NBD BDMs — they don't handle after field visit, skip
          // (Mohan Sir falls here — FSR handles his leads after field visit)
          return null;
        }
        // Admin (doerTag=null, fsrDoerTag=null, varunUser=false) sees all

        const oldRemarks = g(11),
          previousRemarksDate = g(13),
          previousRemarks = g(19);
        const latestOldRemarks = g(24),
          latestOldRemarksDate = g(21),
          currentRemarks = g(32);

        return {
          rowIndex: index + 8,
          sheetName: NBD_SHEET_NAME,
          uniqueId: g(1),
          customerName: g(2),
          customerContact: g(3),
          interestedIn: g(4),
          projectSelection: g(5),
          leadSource: g(6),
          leadGenNumber: g(7),
          leadGenName: g(8),
          importantNote: g(10),
          plannedDate,
          status: status || "Pending",
          followUpCount: g(31) || "0",
          fsrDoer,
          remarks:
            currentRemarks || latestOldRemarks || previousRemarks || oldRemarks,
          oldRemarks,
          previousRemarks,
          previousRemarksDate,
          latestOldRemarks,
          latestOldRemarksDate,
          doer,
        };
      })
      .filter(Boolean);
  } catch (error) {
    throw error;
  }
}

router.get("/list", async (req, res) => {
  try {
    const leads = await getFilteredLeads(req.sheets, req.user);
    leads.sort((a, b) => {
      const p = (d) => {
        if (!d) return 0;
        const pp = d.split(/[\/ :]/);
        return new Date(
          pp[2],
          pp[1] - 1,
          pp[0],
          pp[3] || 0,
          pp[4] || 0,
        ).getTime();
      };
      return p(a.plannedDate) - p(b.plannedDate);
    });
    res.json({ success: true, data: leads, total: leads.length });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

router.post("/update", async (req, res) => {
  try {
    let {
      rowIndex,
      status,
      remarks,
      rescheduleDate,
      dealMeetingDate,
      leadInfo,
      notInterestedReason,
    } = req.body;
    if (!rowIndex)
      return res
        .status(400)
        .json({ success: false, error: "Missing rowIndex" });

    // ⚡ AF (count) aur AG (remarks) ek hi batchGet mein — pehle 2 alag calls
    // ✅ Row Guard — rowIndex ki row ka Unique ID check (row khiski ho to sahi row dhundho)
    const guard = await resolveRowAndCells(req.sheets, SPREADSHEET_ID, NBD_SHEET_NAME, rowIndex, leadInfo?.uniqueId, ["AF", "AG"]);
    rowIndex = guard.rowIndex;
    const cells = guard.cells;
    const newCount = (parseInt(cells.AF) || 0) + 1;
    const updates = [];
    const timestamp = getCurrentTimestamp();

    // ✅ Follow-up count always updates
    updates.push({
      range: `'${NBD_SHEET_NAME}'!AF${rowIndex}`,
      values: [[newCount]],
    });

    // ✅ Remarks — APPEND with timestamp
    // (purane AG remarks upar batchGet se aa chuke hain — alag call nahi)
    const appended = appendRemark(cells.AG, remarks);
    if (appended)
      updates.push({
        range: `'${NBD_SHEET_NAME}'!AG${rowIndex}`,
        values: [[appended]],
      });

    // ✅ FIX: ALWAYS write timestamp to Actual Date (Column AB) on every status update
    updates.push({
      range: `'${NBD_SHEET_NAME}'!AB${rowIndex}`,
      values: [[timestamp]],
    });

    // ✅ ALWAYS write status to Column AC
    updates.push({
      range: `'${NBD_SHEET_NAME}'!AC${rowIndex}`,
      values: [[status || "Done"]],
    });

    if (status === "Not Interested") {
      // Not Interested — alag sheet mein entry neeche (Logger ke saath parallel)
    } else if (
      rescheduleDate &&
      String(rescheduleDate).trim() !== "" &&
      [
        "No conversation",
        "Next Follow Up",
        "Next Field Visit Required",
      ].includes(status || "")
    ) {
      // ✅ Reschedule - update planned dates AND keep timestamp
      const formatted = formatDateToSheetStyle(rescheduleDate);
      updates.push({
        range: `'${NBD_SHEET_NAME}'!AA${rowIndex}`,
        values: [[formatted]],
      });
      updates.push({
        range: `'${NBD_SHEET_NAME}'!AE${rowIndex}`,
        values: [[formatted]],
      });
    } else if (status === "Done") {
      // Done - add deal meeting date
      if (dealMeetingDate)
        updates.push({
          range: `'${NBD_SHEET_NAME}'!AD${rowIndex}`,
          values: [[formatDateToSheetStyle(dealMeetingDate)]],
        });
    }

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
          "Step 3 - After Field Visit",
          status || "Done",
          remarks || "",
          req.user?.email,
        ),
      ];
      if (status === "Not Interested")
        sideWrites.push(
          appendToNotInterestedSheet(
            req.sheets,
            leadInfo,
            "Step 3 - After Field Visit",
            notInterestedReason || "",
            req.user?.email,
          ),
        );
      await Promise.all(sideWrites);
    }

    res.json({
      success: true,
      message: "Updated successfully",
      newFollowUpCount: newCount,
    });
  } catch (error) {
    if (sendRowError(res, error)) return;
    res.status(500).json({ success: false, error: error.message });
  }
});

// ============================================
// ✅ NEW — UPDATE PROJECT - POST /update-project
// CP_LEAD_FORM_SPREADSHEET_ID → "FMS" tab → Column N
// Unique ID se row match karke SIRF N column update hota hai
// Is step (After Field Visit) mein SAB logged-in users edit kar sakte hain
// ============================================

// Column number -> letter (0 -> A, 25 -> Z, 26 -> AA)
function toColLetter(i) {
  let s = "";
  let n = i + 1;
  while (n > 0) {
    const m = (n - 1) % 26;
    s = String.fromCharCode(65 + m) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

router.post("/update-project", async (req, res) => {
  try {
    // Sirf login hona zaroori hai — module check nahi
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "Please login again",
      });
    }

    const uniqueId = String(req.body?.uniqueId || "").trim();
    const project = String(req.body?.project || "").trim();
    if (!uniqueId || !project) {
      return res.status(400).json({
        success: false,
        message: "Unique ID aur Project dono zaroori hain",
      });
    }

    if (!CP_LEAD_FORM_SPREADSHEET_ID) {
      return res.status(500).json({
        success: false,
        message: "CP_LEAD_FORM_SPREADSHEET_ID .env mein set nahi hai",
      });
    }

    // 1. Pehli 15 rows mein "Unique ID" header dhundo
    const headerRes = await req.sheets.spreadsheets.values.get({
      spreadsheetId: CP_LEAD_FORM_SPREADSHEET_ID,
      range: `'${CP_FMS_SHEET_NAME}'!A1:AZ15`,
    });
    const topRows = headerRes.data.values || [];
    let headerRowIdx = -1;
    let idColIndex = -1;
    for (let r = 0; r < topRows.length && idColIndex === -1; r++) {
      const c = (topRows[r] || []).findIndex((h) =>
        String(h || "").replace(/[\s_.\-]+/g, "").toLowerCase().includes("uniqueid"),
      );
      if (c !== -1) {
        headerRowIdx = r;
        idColIndex = c;
      }
    }
    if (idColIndex === -1) {
      return res.status(500).json({
        success: false,
        message: "FMS sheet ki pehli 15 rows mein 'Unique ID' column nahi mila",
      });
    }
    const idCol = toColLetter(idColIndex);

    // 2. Unique ID wala column padho aur matching row dhundo
    const idRes = await req.sheets.spreadsheets.values.get({
      spreadsheetId: CP_LEAD_FORM_SPREADSHEET_ID,
      range: `'${CP_FMS_SHEET_NAME}'!${idCol}:${idCol}`,
    });
    const idValues = idRes.data.values || [];
    const rowIdx = idValues.findIndex(
      (r, i) => i > headerRowIdx && String(r?.[0] || "").trim() === uniqueId,
    );
    if (rowIdx === -1) {
      return res.status(404).json({
        success: false,
        message: `Unique ID ${uniqueId} FMS sheet mein nahi mili`,
      });
    }
    const sheetRow = rowIdx + 1; // Sheet rows 1 se start hoti hain

    // 3. Sirf N column update
    await req.sheets.spreadsheets.values.update({
      spreadsheetId: CP_LEAD_FORM_SPREADSHEET_ID,
      range: `'${CP_FMS_SHEET_NAME}'!${CP_FMS_PROJECT_COL}${sheetRow}`,
      valueInputOption: "USER_ENTERED",
      requestBody: { values: [[project]] },
    });

    console.log(
      `✅ [After Field Visit] Project updated: ${uniqueId} -> ${project} (FMS row ${sheetRow}) by ${req.user?.email}`,
    );

    res.json({ success: true, message: "Project updated successfully" });
  } catch (error) {
    console.error("❌ Update project error:", error);
    res.status(500).json({
      success: false,
      message: "Server error",
      error: error.message,
    });
  }
});

module.exports = router;