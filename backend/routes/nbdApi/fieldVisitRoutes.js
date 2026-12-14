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

// function getPlannedDateTime(dateStr) {
//   if (!dateStr) return "";
//   if (dateStr.includes("T")) {
//     const [dt, t] = dateStr.split("T");
//     const [y, m, d] = dt.split("-");
//     return `${d}/${m}/${y} ${t}:00`;
//   }
//   const now = new Date();
//   let fd = dateStr;
//   if (dateStr.includes("-")) {
//     const p = dateStr.split("-");
//     if (p[0].length === 4) fd = `${p[2]}/${p[1]}/${p[0]}`;
//   }
//   return `${fd} ${String(now.getHours()).padStart(2, "0")}:${String(
//     now.getMinutes(),
//   ).padStart(2, "0")}:${String(now.getSeconds()).padStart(2, "0")}`;
// }

// function addDaysToSheetDate(sheetDateStr, days) {
//   let baseDate;
//   if (!sheetDateStr || !String(sheetDateStr).trim()) {
//     baseDate = new Date(new Date().getTime() + 5.5 * 60 * 60 * 1000);
//   } else {
//     const str = String(sheetDateStr).trim();
//     const parts = str.split(" ");
//     const datePart = parts[0];
//     const timePart = parts[1] || "10:00:00";
//     const dp = datePart.split("/");
//     if (dp.length !== 3) {
//       baseDate = new Date(new Date().getTime() + 5.5 * 60 * 60 * 1000);
//     } else {
//       const [d, m, y] = dp;
//       const [hh = "10", mm = "00", ss = "00"] = timePart.split(":");
//       baseDate = new Date(
//         parseInt(y, 10),
//         parseInt(m, 10) - 1,
//         parseInt(d, 10),
//         parseInt(hh, 10),
//         parseInt(mm, 10),
//         parseInt(ss, 10),
//       );
//       if (isNaN(baseDate.getTime()))
//         baseDate = new Date(new Date().getTime() + 5.5 * 60 * 60 * 1000);
//     }
//   }
//   baseDate.setDate(baseDate.getDate() + days);
//   const dd = String(baseDate.getDate()).padStart(2, "0");
//   const mo = String(baseDate.getMonth() + 1).padStart(2, "0");
//   const yy = baseDate.getFullYear();
//   const hh = String(baseDate.getHours()).padStart(2, "0");
//   const mi = String(baseDate.getMinutes()).padStart(2, "0");
//   const ss = String(baseDate.getSeconds()).padStart(2, "0");
//   return `${dd}/${mo}/${yy} ${hh}:${mi}:${ss}`;
// }

// function parseDate(dateStr) {
//   if (!dateStr) return new Date(0);
//   const p = dateStr.split(/[/-]/);
//   if (p.length === 3) {
//     if (p[0].length === 4) return new Date(p[0], p[1] - 1, p[2]);
//     return new Date(p[2], p[1] - 1, p[0]);
//   }
//   return new Date(dateStr);
// }

// // ✅ FSR users (USERS sheet → AssignedModule = "fsr"). Only these can mark Field Visit Done.
// const FSR_USERS = {
//   "bdm4@company.com": "BDM4",   // Ranjeet Gour
//   "bdm5@company.com": "BDM5",   // Amit Rohar
//   "bdm8@company.com": "BDM8",   // Ayush Dixit
//   "bdm9@company.com": "BDM9",   // Pravesh Kumar
//   "bdm11@company.com": "BDM11", // Kunal Kumar
//   "bdm12@company.com": "BDM12", // Anil Gour
//   "bdm13@company.com": "BDM13", // Ankit Patel
//   "bdm14@company.com": "BDM14", // Ajay Prajapati
// };
// const FSR_CODES = Object.values(FSR_USERS);

// function isAdminUser(user) {
//   return !!user && (user.role === "admin" || user.assignedModule === "all");
// }

// // Code that goes to AN column when Field Visit is marked Done.
// //  - FSR      → own code (BDM4, BDM5, ...)
// //  - Varun Sir → "Varun Sir" (does his own visits, sees them in After Field Visit)
// //  - Admin    → FSR selected in the popup dropdown
// //  - BDM (nbd) → null = not allowed to mark Done
// function getFSRCode(user, fsrFromAdmin) {
//   if (!user) return null;
//   const email = user.email?.toLowerCase();
//   if (isAdminUser(user)) {
//     const v = typeof fsrFromAdmin === "string" ? fsrFromAdmin.trim() : "";
//     return FSR_CODES.includes(v) ? v : null;
//   }
//   if (email === "varun@company.com") return "Varun Sir";
//   return FSR_USERS[email] || null;
// }

// function getDoerTag(user) {
//   if (!user) return null;
//   if (user.role === "admin" || user.assignedModule === "all") return null;
//   if (user.assignedModule === "fsr") return null;
//   const m = {
//     "bdm1@company.com": "BDM1",
//     "bdm2@company.com": "BDM2",
//     "bdm3@company.com": "BDM3",
//     "bdm6@company.com": "BDM6",
//     "bdm7@company.com": "BDM7",
//     "bdm8@company.com": "BDM8",
//     "bdm9@company.com": "BDM9",
//     "bdm11@company.com": "BDM11",
//     "bdm12@company.com": "BDM12",
//      "bdm13@company.com": "BDM13",
//     "bdm14@company.com": "BDM14",
//     "bdm15@company.com": "BDM15",
//     "bdm16@company.com": "BDM16",
//     "bdm17@company.com": "BDM17",
//     "varun@company.com": "Varun Sir",
//     "mohan@company.com": "Mohan Sir",
//   };
//   return m[user.email?.toLowerCase()] || null;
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
//     const filteredLeads = [];
//     const doerTag = getDoerTag(user);

//     rows.forEach((row, index) => {
//       const plannedDate = row[20] ? row[20].trim() : "";
//       const status = row[22] ? row[22].trim() : "";
//       const oldRemarks = row[11] ? row[11].trim() : "";
//       const previousRemarksDate = row[13] ? row[13].trim() : "";
//       const previousRemarks = row[19] ? row[19].trim() : "";
//       const latestRemarks = row[24] ? row[24].trim() : "";
//       const followupCount = row[25] ? parseInt(row[25].trim(), 10) || 0 : 0;
//       const doer = row[38] ? row[38].trim() : "";

//       // ✅ FIX: CNP leads को Field Visit से exclude करो
//       // CNP leads सिर्फ CNP page में दिखेंगी
//       const showRow =
//         !status ||
//         status.trim().toLowerCase() === "rescheduled" ||
//         status.trim().toLowerCase() === "next followup required" ||
//         status.trim().toLowerCase() === "cold";

//       if (showRow && plannedDate) {
//         if (doerTag && doer !== doerTag) return;
//         filteredLeads.push({
//           rowIndex: index + 8,
//           sheetName: NBD_SHEET_NAME,
//           uniqueId: row[1] || "",
//           customerName: row[2] || "",
//           customerContact: row[3] || "",
//           interestedIn: row[4] || "",
//           projectSelection: row[5] || "",
//           leadSource: row[6] || "",
//           leadGenNumber: row[7] || "",
//           leadGenName: row[8] || "",
//           importantNote: row[10] ? row[10].trim() : "",
//           plannedDate,
//           status: status || "Pending",
//           followupCount,
//           remarks: latestRemarks || previousRemarks || oldRemarks,
//           oldRemarks,
//           previousRemarks,
//           previousRemarksDate,
//           doer,
//         });
//       }
//     });
//     return filteredLeads;
//   } catch (error) {
//     throw error;
//   }
// }

// router.get("/list", async (req, res) => {
//   try {
//     const leads = await getFilteredLeads(req.sheets, req.user);
//     leads.sort((a, b) => parseDate(a.plannedDate) - parseDate(b.plannedDate));
//     res.json({ success: true, data: leads, total: leads.length });
//   } catch (error) {
//     res
//       .status(500)
//       .json({ success: false, error: "Failed", message: error.message });
//   }
// });

// router.post("/update", async (req, res) => {
//   try {
//     const {
//       rowIndex,
//       status,
//       remarks,
//       rescheduleDate,
//       notInterestedReason,
//       leadInfo,
//       actionType,
//       fsr,
//     } = req.body;

//     if (!rowIndex)
//       return res
//         .status(400)
//         .json({ success: false, error: "Missing rowIndex" });

//     // ✅ Site visit Done → only FSR (or Admin with FSR selected / Varun Sir)
//     const isDoneRequest =
//       !(rescheduleDate && String(rescheduleDate).trim() !== "") &&
//       status !== "Not Interested" &&
//       status !== "Call Not Picked";
//     const doneFsrCode = isDoneRequest ? getFSRCode(req.user, fsr) : null;
//     if (isDoneRequest && !doneFsrCode) {
//       return res.status(403).json({
//         success: false,
//         error: "FSR_REQUIRED",
//         message: isAdminUser(req.user)
//           ? "Please select the FSR who did the site visit"
//           : "Only FSR can mark the site visit as Done",
//       });
//     }

//         // ✅ NEW — Check current status BEFORE any update
//     let currentStatus = "";
//     try {
//       const statusCheck = await req.sheets.spreadsheets.values.get({
//         spreadsheetId: SPREADSHEET_ID,
//         range: `'${NBD_SHEET_NAME}'!W${rowIndex}`,
//       });
//       currentStatus = (statusCheck.data.values?.[0]?.[0] || "").trim().toLowerCase();
//     } catch (e) {}

//     // ✅ NEW — Block update if already Done / Not Interested / final state
//     const finalStatuses = ["done", "not interested"];
//     if (finalStatuses.includes(currentStatus)) {
//       return res.status(409).json({
//         success: false,
//         error: "LEAD_ALREADY_PROCESSED",
//         message: `Yeh lead already "${currentStatus.toUpperCase()}" mark ho chuki hai. Refresh karke dekho.`,
//         currentStatus,
//       });
//     }

//     const updates = [];
//     const timestamp = getCurrentTimestamp();

//     // Followup Count increment
//     let currentFollowupCount = 0;
//     try {
//       const cr = await req.sheets.spreadsheets.values.get({
//         spreadsheetId: SPREADSHEET_ID,
//         range: `'${NBD_SHEET_NAME}'!Z${rowIndex}`,
//       });
//       currentFollowupCount = parseInt(cr.data.values?.[0]?.[0]) || 0;
//     } catch (e) {}
//     const newFollowupCount = currentFollowupCount + 1;
//     updates.push({
//       range: `'${NBD_SHEET_NAME}'!Z${rowIndex}`,
//       values: [[newFollowupCount]],
//     });

//     let loggerStatus = "Done";

//     // ✅ FIX: Actual timestamp ALWAYS likho V column mein — har action pe
//     updates.push({
//       range: `'${NBD_SHEET_NAME}'!V${rowIndex}`,
//       values: [[timestamp]],
//     });

//     if (rescheduleDate && String(rescheduleDate).trim() !== "") {
//       // Reschedule / COLD / Next Followup
//       const isColdAction = actionType === "cold";
//       const isNextFollowup = actionType === "next-followup";

//       if (isColdAction) {
//         loggerStatus = "COLD";
//       } else if (isNextFollowup) {
//         loggerStatus = "Next Followup Required";
//       } else {
//         loggerStatus = "Rescheduled";
//       }

//       let statusW = "Rescheduled";
//       if (isColdAction) statusW = "COLD";
//       else if (isNextFollowup) statusW = "Next Followup Required";

//       updates.push({
//         range: `'${NBD_SHEET_NAME}'!U${rowIndex}`,
//         values: [[getPlannedDateTime(rescheduleDate)]],
//       });
//       updates.push({
//         range: `'${NBD_SHEET_NAME}'!W${rowIndex}`,
//         values: [[statusW]],
//       });
//     } else if (status === "Not Interested") {
//       loggerStatus = "Not Interested";
//       // V already added above — no duplicate
//       updates.push({
//         range: `'${NBD_SHEET_NAME}'!W${rowIndex}`,
//         values: [["Not Interested"]],
//       });
//       if (leadInfo)
//         await appendToNotInterestedSheet(
//           req.sheets,
//           leadInfo,
//           "Step 2 - Field Visit",
//           notInterestedReason || "",
//           req.user?.email,
//         );
//     } else if (status === "Call Not Picked") {
//       loggerStatus = "Call Not Picked";

//       // CNP — auto +7 days to planned date
//       let existingPlannedDate = "";
//       try {
//         const pd = await req.sheets.spreadsheets.values.get({
//           spreadsheetId: SPREADSHEET_ID,
//           range: `'${NBD_SHEET_NAME}'!U${rowIndex}`,
//         });
//         existingPlannedDate = pd.data.values?.[0]?.[0] || "";
//       } catch (e) {}

//       const newPlannedDate = addDaysToSheetDate(existingPlannedDate, 7);

//       updates.push({
//         range: `'${NBD_SHEET_NAME}'!U${rowIndex}`,
//         values: [[newPlannedDate]],
//       });
//       updates.push({
//         range: `'${NBD_SHEET_NAME}'!W${rowIndex}`,
//         values: [["Call Not Picked"]],
//       });
//     } else {
//       // Done
//       loggerStatus = status || "Done";
//       // V already added above
//       updates.push({
//         range: `'${NBD_SHEET_NAME}'!W${rowIndex}`,
//         values: [[status || "Done"]],
//       });

//       // ✅ FSR code in AN column (always set — checked above)
//       updates.push({
//         range: `'${NBD_SHEET_NAME}'!AN${rowIndex}`,
//         values: [[doneFsrCode]],
//       });
//     }

//     // Remarks — timestamp ke saath append
//     if (remarks && String(remarks).trim() !== "") {
//       const appended = await buildAppendedRemarks(
//         req.sheets,
//         NBD_SHEET_NAME,
//         `Y${rowIndex}`,
//         remarks,
//       );
//       if (appended)
//         updates.push({
//           range: `'${NBD_SHEET_NAME}'!Y${rowIndex}`,
//           values: [[appended]],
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
//         "Step 2 - Field Visit",
//         loggerStatus,
//         remarks || "",
//         req.user?.email,
//       );

//     let responseMessage = "Field Visit Done";
//     if (rescheduleDate) {
//       if (actionType === "cold") {
//         responseMessage = "Marked COLD — Next follow-up after 15 days";
//       } else if (actionType === "next-followup") {
//         responseMessage = "Next Followup Scheduled Successfully";
//       } else {
//         responseMessage = "Rescheduled Successfully";
//       }
//     } else if (status === "Not Interested") {
//       responseMessage = "Marked Not Interested";
//     } else if (status === "Call Not Picked") {
//       responseMessage = "Marked Call Not Picked — Planned date moved +7 days";
//     }

//     res.json({
//       success: true,
//       message: responseMessage,
//       newFollowupCount,
//     });
//   } catch (error) {
//     res.status(500).json({ success: false, error: error.message });
//   }
// });

// module.exports = router;

//////////////////////////////////////////////////////////////////



// const express = require("express");
// const router = express.Router();

// const SPREADSHEET_ID = process.env.SPREADSHEET_ID;
// const NBD_SHEET_NAME = "END USER LEADS FMS";
// const LOGGER_SHEET_NAME = "Logger";
// const NOT_INTERESTED_SHEET = "Not Interested Reasons";

// // ✅ NEW — Project update ke liye (CP Lead Form sheet → "FMS" tab → Column N)
// const CP_LEAD_FORM_SPREADSHEET_ID = process.env.CP_LEAD_FORM_SPREADSHEET_ID;
// const CP_FMS_SHEET_NAME = "FMS";
// const CP_FMS_PROJECT_COL = "N";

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
//   if (dateStr.includes("T")) {
//     const [dt, t] = dateStr.split("T");
//     const [y, m, d] = dt.split("-");
//     return `${d}/${m}/${y} ${t}:00`;
//   }
//   const now = new Date();
//   let fd = dateStr;
//   if (dateStr.includes("-")) {
//     const p = dateStr.split("-");
//     if (p[0].length === 4) fd = `${p[2]}/${p[1]}/${p[0]}`;
//   }
//   return `${fd} ${String(now.getHours()).padStart(2, "0")}:${String(
//     now.getMinutes(),
//   ).padStart(2, "0")}:${String(now.getSeconds()).padStart(2, "0")}`;
// }

// function addDaysToSheetDate(sheetDateStr, days) {
//   let baseDate;
//   if (!sheetDateStr || !String(sheetDateStr).trim()) {
//     baseDate = new Date(new Date().getTime() + 5.5 * 60 * 60 * 1000);
//   } else {
//     const str = String(sheetDateStr).trim();
//     const parts = str.split(" ");
//     const datePart = parts[0];
//     const timePart = parts[1] || "10:00:00";
//     const dp = datePart.split("/");
//     if (dp.length !== 3) {
//       baseDate = new Date(new Date().getTime() + 5.5 * 60 * 60 * 1000);
//     } else {
//       const [d, m, y] = dp;
//       const [hh = "10", mm = "00", ss = "00"] = timePart.split(":");
//       baseDate = new Date(
//         parseInt(y, 10),
//         parseInt(m, 10) - 1,
//         parseInt(d, 10),
//         parseInt(hh, 10),
//         parseInt(mm, 10),
//         parseInt(ss, 10),
//       );
//       if (isNaN(baseDate.getTime()))
//         baseDate = new Date(new Date().getTime() + 5.5 * 60 * 60 * 1000);
//     }
//   }
//   baseDate.setDate(baseDate.getDate() + days);
//   const dd = String(baseDate.getDate()).padStart(2, "0");
//   const mo = String(baseDate.getMonth() + 1).padStart(2, "0");
//   const yy = baseDate.getFullYear();
//   const hh = String(baseDate.getHours()).padStart(2, "0");
//   const mi = String(baseDate.getMinutes()).padStart(2, "0");
//   const ss = String(baseDate.getSeconds()).padStart(2, "0");
//   return `${dd}/${mo}/${yy} ${hh}:${mi}:${ss}`;
// }

// function parseDate(dateStr) {
//   if (!dateStr) return new Date(0);
//   const p = dateStr.split(/[/-]/);
//   if (p.length === 3) {
//     if (p[0].length === 4) return new Date(p[0], p[1] - 1, p[2]);
//     return new Date(p[2], p[1] - 1, p[0]);
//   }
//   return new Date(dateStr);
// }

// // ✅ FSR users (USERS sheet → AssignedModule = "fsr"). Only these can mark Field Visit Done.
// const FSR_USERS = {
//   "bdm4@company.com": "BDM4",   // Ranjeet Gour
//   "bdm5@company.com": "BDM5",   // Amit Rohar
//   "bdm8@company.com": "BDM8",   // Ayush Dixit
//   "bdm9@company.com": "BDM9",   // Pravesh Kumar
//   "bdm11@company.com": "BDM11", // Kunal Kumar
//   "bdm12@company.com": "BDM12", // Anil Gour
//   "bdm13@company.com": "BDM13", // Ankit Patel
//   "bdm14@company.com": "BDM14", // Ajay Prajapati
// };
// const FSR_CODES = Object.values(FSR_USERS);

// function isAdminUser(user) {
//   return !!user && (user.role === "admin" || user.assignedModule === "all");
// }

// // Code that goes to AN column when Field Visit is marked Done.
// //  - FSR      → own code (BDM4, BDM5, ...)
// //  - Varun Sir → "Varun Sir" (does his own visits, sees them in After Field Visit)
// //  - Admin    → FSR selected in the popup dropdown
// //  - BDM (nbd) → null = not allowed to mark Done
// function getFSRCode(user, fsrFromAdmin) {
//   if (!user) return null;
//   const email = user.email?.toLowerCase();
//   if (isAdminUser(user)) {
//     const v = typeof fsrFromAdmin === "string" ? fsrFromAdmin.trim() : "";
//     return FSR_CODES.includes(v) ? v : null;
//   }
//   if (email === "varun@company.com") return "Varun Sir";
//   return FSR_USERS[email] || null;
// }

// function getDoerTag(user) {
//   if (!user) return null;
//   if (user.role === "admin" || user.assignedModule === "all") return null;
//   if (user.assignedModule === "fsr") return null;
//   const m = {
//     "bdm1@company.com": "BDM1",
//     "bdm2@company.com": "BDM2",
//     "bdm3@company.com": "BDM3",
//     "bdm6@company.com": "BDM6",
//     "bdm7@company.com": "BDM7",
//     "bdm8@company.com": "BDM8",
//     "bdm9@company.com": "BDM9",
//     "bdm11@company.com": "BDM11",
//     "bdm12@company.com": "BDM12",
//      "bdm13@company.com": "BDM13",
//     "bdm14@company.com": "BDM14",
//     "bdm15@company.com": "BDM15",
//     "bdm16@company.com": "BDM16",
//     "bdm17@company.com": "BDM17",
//     "varun@company.com": "Varun Sir",
//     "mohan@company.com": "Mohan Sir",
//   };
//   return m[user.email?.toLowerCase()] || null;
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
//     const filteredLeads = [];
//     const doerTag = getDoerTag(user);

//     rows.forEach((row, index) => {
//       const plannedDate = row[20] ? row[20].trim() : "";
//       const status = row[22] ? row[22].trim() : "";
//       const oldRemarks = row[11] ? row[11].trim() : "";
//       const previousRemarksDate = row[13] ? row[13].trim() : "";
//       const previousRemarks = row[19] ? row[19].trim() : "";
//       const latestRemarks = row[24] ? row[24].trim() : "";
//       const followupCount = row[25] ? parseInt(row[25].trim(), 10) || 0 : 0;
//       const doer = row[38] ? row[38].trim() : "";

//       // ✅ FIX: CNP leads को Field Visit से exclude करो
//       // CNP leads सिर्फ CNP page में दिखेंगी
//       const showRow =
//         !status ||
//         status.trim().toLowerCase() === "rescheduled" ||
//         status.trim().toLowerCase() === "next followup required" ||
//         status.trim().toLowerCase() === "cold";

//       if (showRow && plannedDate) {
//         if (doerTag && doer !== doerTag) return;
//         filteredLeads.push({
//           rowIndex: index + 8,
//           sheetName: NBD_SHEET_NAME,
//           uniqueId: row[1] || "",
//           customerName: row[2] || "",
//           customerContact: row[3] || "",
//           interestedIn: row[4] || "",
//           projectSelection: row[5] || "",
//           leadSource: row[6] || "",
//           leadGenNumber: row[7] || "",
//           leadGenName: row[8] || "",
//           importantNote: row[10] ? row[10].trim() : "",
//           plannedDate,
//           status: status || "Pending",
//           followupCount,
//           remarks: latestRemarks || previousRemarks || oldRemarks,
//           oldRemarks,
//           previousRemarks,
//           previousRemarksDate,
//           doer,
//         });
//       }
//     });
//     return filteredLeads;
//   } catch (error) {
//     throw error;
//   }
// }

// router.get("/list", async (req, res) => {
//   try {
//     const leads = await getFilteredLeads(req.sheets, req.user);
//     leads.sort((a, b) => parseDate(a.plannedDate) - parseDate(b.plannedDate));
//     res.json({ success: true, data: leads, total: leads.length });
//   } catch (error) {
//     res
//       .status(500)
//       .json({ success: false, error: "Failed", message: error.message });
//   }
// });

// router.post("/update", async (req, res) => {
//   try {
//     const {
//       rowIndex,
//       status,
//       remarks,
//       rescheduleDate,
//       notInterestedReason,
//       leadInfo,
//       actionType,
//       fsr,
//     } = req.body;

//     if (!rowIndex)
//       return res
//         .status(400)
//         .json({ success: false, error: "Missing rowIndex" });

//     // ✅ Site visit Done → only FSR (or Admin with FSR selected / Varun Sir)
//     const isDoneRequest =
//       !(rescheduleDate && String(rescheduleDate).trim() !== "") &&
//       status !== "Not Interested" &&
//       status !== "Call Not Picked";
//     const doneFsrCode = isDoneRequest ? getFSRCode(req.user, fsr) : null;
//     if (isDoneRequest && !doneFsrCode) {
//       return res.status(403).json({
//         success: false,
//         error: "FSR_REQUIRED",
//         message: isAdminUser(req.user)
//           ? "Please select the FSR who did the site visit"
//           : "Only FSR can mark the site visit as Done",
//       });
//     }

//         // ✅ NEW — Check current status BEFORE any update
//     let currentStatus = "";
//     try {
//       const statusCheck = await req.sheets.spreadsheets.values.get({
//         spreadsheetId: SPREADSHEET_ID,
//         range: `'${NBD_SHEET_NAME}'!W${rowIndex}`,
//       });
//       currentStatus = (statusCheck.data.values?.[0]?.[0] || "").trim().toLowerCase();
//     } catch (e) {}

//     // ✅ NEW — Block update if already Done / Not Interested / final state
//     const finalStatuses = ["done", "not interested"];
//     if (finalStatuses.includes(currentStatus)) {
//       return res.status(409).json({
//         success: false,
//         error: "LEAD_ALREADY_PROCESSED",
//         message: `Yeh lead already "${currentStatus.toUpperCase()}" mark ho chuki hai. Refresh karke dekho.`,
//         currentStatus,
//       });
//     }

//     const updates = [];
//     const timestamp = getCurrentTimestamp();

//     // Followup Count increment
//     let currentFollowupCount = 0;
//     try {
//       const cr = await req.sheets.spreadsheets.values.get({
//         spreadsheetId: SPREADSHEET_ID,
//         range: `'${NBD_SHEET_NAME}'!Z${rowIndex}`,
//       });
//       currentFollowupCount = parseInt(cr.data.values?.[0]?.[0]) || 0;
//     } catch (e) {}
//     const newFollowupCount = currentFollowupCount + 1;
//     updates.push({
//       range: `'${NBD_SHEET_NAME}'!Z${rowIndex}`,
//       values: [[newFollowupCount]],
//     });

//     let loggerStatus = "Done";

//     // ✅ FIX: Actual timestamp ALWAYS likho V column mein — har action pe
//     updates.push({
//       range: `'${NBD_SHEET_NAME}'!V${rowIndex}`,
//       values: [[timestamp]],
//     });

//     if (rescheduleDate && String(rescheduleDate).trim() !== "") {
//       // Reschedule / COLD / Next Followup
//       const isColdAction = actionType === "cold";
//       const isNextFollowup = actionType === "next-followup";

//       if (isColdAction) {
//         loggerStatus = "COLD";
//       } else if (isNextFollowup) {
//         loggerStatus = "Next Followup Required";
//       } else {
//         loggerStatus = "Rescheduled";
//       }

//       let statusW = "Rescheduled";
//       if (isColdAction) statusW = "COLD";
//       else if (isNextFollowup) statusW = "Next Followup Required";

//       updates.push({
//         range: `'${NBD_SHEET_NAME}'!U${rowIndex}`,
//         values: [[getPlannedDateTime(rescheduleDate)]],
//       });
//       updates.push({
//         range: `'${NBD_SHEET_NAME}'!W${rowIndex}`,
//         values: [[statusW]],
//       });
//     } else if (status === "Not Interested") {
//       loggerStatus = "Not Interested";
//       // V already added above — no duplicate
//       updates.push({
//         range: `'${NBD_SHEET_NAME}'!W${rowIndex}`,
//         values: [["Not Interested"]],
//       });
//       if (leadInfo)
//         await appendToNotInterestedSheet(
//           req.sheets,
//           leadInfo,
//           "Step 2 - Field Visit",
//           notInterestedReason || "",
//           req.user?.email,
//         );
//     } else if (status === "Call Not Picked") {
//       loggerStatus = "Call Not Picked";

//       // CNP — auto +7 days to planned date
//       let existingPlannedDate = "";
//       try {
//         const pd = await req.sheets.spreadsheets.values.get({
//           spreadsheetId: SPREADSHEET_ID,
//           range: `'${NBD_SHEET_NAME}'!U${rowIndex}`,
//         });
//         existingPlannedDate = pd.data.values?.[0]?.[0] || "";
//       } catch (e) {}

//       const newPlannedDate = addDaysToSheetDate(existingPlannedDate, 7);

//       updates.push({
//         range: `'${NBD_SHEET_NAME}'!U${rowIndex}`,
//         values: [[newPlannedDate]],
//       });
//       updates.push({
//         range: `'${NBD_SHEET_NAME}'!W${rowIndex}`,
//         values: [["Call Not Picked"]],
//       });
//     } else {
//       // Done
//       loggerStatus = status || "Done";
//       // V already added above
//       updates.push({
//         range: `'${NBD_SHEET_NAME}'!W${rowIndex}`,
//         values: [[status || "Done"]],
//       });

//       // ✅ FSR code in AN column (always set — checked above)
//       updates.push({
//         range: `'${NBD_SHEET_NAME}'!AN${rowIndex}`,
//         values: [[doneFsrCode]],
//       });
//     }

//     // Remarks — timestamp ke saath append
//     if (remarks && String(remarks).trim() !== "") {
//       const appended = await buildAppendedRemarks(
//         req.sheets,
//         NBD_SHEET_NAME,
//         `Y${rowIndex}`,
//         remarks,
//       );
//       if (appended)
//         updates.push({
//           range: `'${NBD_SHEET_NAME}'!Y${rowIndex}`,
//           values: [[appended]],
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
//         "Step 2 - Field Visit",
//         loggerStatus,
//         remarks || "",
//         req.user?.email,
//       );

//     let responseMessage = "Field Visit Done";
//     if (rescheduleDate) {
//       if (actionType === "cold") {
//         responseMessage = "Marked COLD — Next follow-up after 15 days";
//       } else if (actionType === "next-followup") {
//         responseMessage = "Next Followup Scheduled Successfully";
//       } else {
//         responseMessage = "Rescheduled Successfully";
//       }
//     } else if (status === "Not Interested") {
//       responseMessage = "Marked Not Interested";
//     } else if (status === "Call Not Picked") {
//       responseMessage = "Marked Call Not Picked — Planned date moved +7 days";
//     }

//     res.json({
//       success: true,
//       message: responseMessage,
//       newFollowupCount,
//     });
//   } catch (error) {
//     res.status(500).json({ success: false, error: error.message });
//   }
// });

// // ============================================
// // ✅ NEW — UPDATE PROJECT - POST /update-project
// // CP_LEAD_FORM_SPREADSHEET_ID → "FMS" tab → Column N
// // Unique ID se row match karke SIRF N column update hota hai
// // Permission: sirf assignedModule "all" ya "nbd"
// // ============================================

// // Column number -> letter (0 -> A, 25 -> Z, 26 -> AA)
// function toColLetter(i) {
//   let s = "";
//   let n = i + 1;
//   while (n > 0) {
//     const m = (n - 1) % 26;
//     s = String.fromCharCode(65 + m) + s;
//     n = Math.floor((n - 1) / 26);
//   }
//   return s;
// }

// router.post("/update-project", async (req, res) => {
//   try {
//     // Permission check — sirf "all" ya "nbd"
//     const mod = String(req.user?.assignedModule || "").trim().toLowerCase();
//     // "nbd", "NBD", "nbd-in", "NBD IN" sab chalega
//     if (mod !== "all" && !mod.includes("nbd")) {
//       return res.status(403).json({
//         success: false,
//         message: "Aapko project edit karne ki permission nahi hai",
//       });
//     }

//     const uniqueId = String(req.body?.uniqueId || "").trim();
//     const project = String(req.body?.project || "").trim();
//     if (!uniqueId || !project) {
//       return res.status(400).json({
//         success: false,
//         message: "Unique ID aur Project dono zaroori hain",
//       });
//     }

//     if (!CP_LEAD_FORM_SPREADSHEET_ID) {
//       return res.status(500).json({
//         success: false,
//         message: "CP_LEAD_FORM_SPREADSHEET_ID .env mein set nahi hai",
//       });
//     }

//     // 1. Pehli 15 rows mein "Unique ID" header dhundo
//     //    (header Row 1 mein na ho, jaise Row 7 mein ho, tab bhi mil jayega)
//     const headerRes = await req.sheets.spreadsheets.values.get({
//       spreadsheetId: CP_LEAD_FORM_SPREADSHEET_ID,
//       range: `'${CP_FMS_SHEET_NAME}'!A1:AZ15`,
//     });
//     const topRows = headerRes.data.values || [];
//     let headerRowIdx = -1;
//     let idColIndex = -1;
//     for (let r = 0; r < topRows.length && idColIndex === -1; r++) {
//       const c = (topRows[r] || []).findIndex((h) =>
//         String(h || "").replace(/[\s_.\-]+/g, "").toLowerCase().includes("uniqueid"),
//       );
//       if (c !== -1) {
//         headerRowIdx = r;
//         idColIndex = c;
//       }
//     }
//     if (idColIndex === -1) {
//       return res.status(500).json({
//         success: false,
//         message: "FMS sheet ki pehli 15 rows mein 'Unique ID' column nahi mila",
//       });
//     }
//     const idCol = toColLetter(idColIndex);

//     // 2. Unique ID wala column padho aur matching row dhundo
//     const idRes = await req.sheets.spreadsheets.values.get({
//       spreadsheetId: CP_LEAD_FORM_SPREADSHEET_ID,
//       range: `'${CP_FMS_SHEET_NAME}'!${idCol}:${idCol}`,
//     });
//     const idValues = idRes.data.values || [];
//     const rowIdx = idValues.findIndex(
//       (r, i) => i > headerRowIdx && String(r?.[0] || "").trim() === uniqueId,
//     );
//     if (rowIdx === -1) {
//       return res.status(404).json({
//         success: false,
//         message: `Unique ID ${uniqueId} FMS sheet mein nahi mili`,
//       });
//     }
//     const sheetRow = rowIdx + 1; // Sheet rows 1 se start hoti hain

//     // 3. Sirf N column update
//     await req.sheets.spreadsheets.values.update({
//       spreadsheetId: CP_LEAD_FORM_SPREADSHEET_ID,
//       range: `'${CP_FMS_SHEET_NAME}'!${CP_FMS_PROJECT_COL}${sheetRow}`,
//       valueInputOption: "USER_ENTERED",
//       requestBody: { values: [[project]] },
//     });

//     console.log(
//       `✅ Project updated: ${uniqueId} -> ${project} (FMS row ${sheetRow}) by ${req.user?.email}`,
//     );

//     res.json({ success: true, message: "Project updated successfully" });
//   } catch (error) {
//     console.error("❌ Update project error:", error);
//     res.status(500).json({
//       success: false,
//       message: "Server error",
//       error: error.message,
//     });
//   }
// });

// module.exports = router;





////////////////////////////////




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

// ✅ NEW — FSR Lead Assignment sheet (SPREADSHEET_ID wali file mein)
const FSR_ASSIGN_SHEET = "FSR Lead Assignment";

// Har Unique ID ka LATEST assignment -> { emails: [...], project }
// Ek lead project ke saare FSRs ko assign hoti hai (har FSR ki ek row, same Assigned At).
// Latest batch (same Assigned At + same project) ke saare emails lete hain.
async function getLatestFsrAssignments(sheets) {
  const map = {};
  try {
    const resp = await sheets.spreadsheets.values.get({
      spreadsheetId: SPREADSHEET_ID,
      range: `'${FSR_ASSIGN_SHEET}'!A2:G`,
    });
    (resp.data.values || []).forEach((r) => {
      const uid = String(r[2] || "").trim();
      const email = String(r[0] || "").trim().toLowerCase();
      if (!uid || !email) return;
      const at = String(r[1] || "").trim();
      const project = String(r[6] || "").trim();
      const cur = map[uid];
      if (cur && cur.at === at && cur.project === project) {
        if (!cur.emails.includes(email)) cur.emails.push(email);
      } else {
        map[uid] = { emails: [email], at, project }; // naya batch → purana replace
      }
    });
  } catch (e) {
    console.error("❌ FSR Lead Assignment read failed:", e.message);
  }
  return map;
}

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
  if (dateStr.includes("T")) {
    const [dt, t] = dateStr.split("T");
    const [y, m, d] = dt.split("-");
    return `${d}/${m}/${y} ${t}:00`;
  }
  const now = new Date();
  let fd = dateStr;
  if (dateStr.includes("-")) {
    const p = dateStr.split("-");
    if (p[0].length === 4) fd = `${p[2]}/${p[1]}/${p[0]}`;
  }
  return `${fd} ${String(now.getHours()).padStart(2, "0")}:${String(
    now.getMinutes(),
  ).padStart(2, "0")}:${String(now.getSeconds()).padStart(2, "0")}`;
}

function addDaysToSheetDate(sheetDateStr, days) {
  let baseDate;
  if (!sheetDateStr || !String(sheetDateStr).trim()) {
    baseDate = new Date(new Date().getTime() + 5.5 * 60 * 60 * 1000);
  } else {
    const str = String(sheetDateStr).trim();
    const parts = str.split(" ");
    const datePart = parts[0];
    const timePart = parts[1] || "10:00:00";
    const dp = datePart.split("/");
    if (dp.length !== 3) {
      baseDate = new Date(new Date().getTime() + 5.5 * 60 * 60 * 1000);
    } else {
      const [d, m, y] = dp;
      const [hh = "10", mm = "00", ss = "00"] = timePart.split(":");
      baseDate = new Date(
        parseInt(y, 10),
        parseInt(m, 10) - 1,
        parseInt(d, 10),
        parseInt(hh, 10),
        parseInt(mm, 10),
        parseInt(ss, 10),
      );
      if (isNaN(baseDate.getTime()))
        baseDate = new Date(new Date().getTime() + 5.5 * 60 * 60 * 1000);
    }
  }
  baseDate.setDate(baseDate.getDate() + days);
  const dd = String(baseDate.getDate()).padStart(2, "0");
  const mo = String(baseDate.getMonth() + 1).padStart(2, "0");
  const yy = baseDate.getFullYear();
  const hh = String(baseDate.getHours()).padStart(2, "0");
  const mi = String(baseDate.getMinutes()).padStart(2, "0");
  const ss = String(baseDate.getSeconds()).padStart(2, "0");
  return `${dd}/${mo}/${yy} ${hh}:${mi}:${ss}`;
}

function parseDate(dateStr) {
  if (!dateStr) return new Date(0);
  const p = dateStr.split(/[/-]/);
  if (p.length === 3) {
    if (p[0].length === 4) return new Date(p[0], p[1] - 1, p[2]);
    return new Date(p[2], p[1] - 1, p[0]);
  }
  return new Date(dateStr);
}

// ✅ FSR users (USERS sheet → AssignedModule = "fsr"). Only these can mark Field Visit Done.
const FSR_USERS = {
  "bdm4@company.com": "BDM4",   // Ranjeet Gour
  "bdm5@company.com": "BDM5",   // Amit Rohar
  "bdm8@company.com": "BDM8",   // Ayush Dixit
  "bdm9@company.com": "BDM9",   // Pravesh Kumar
  "bdm11@company.com": "BDM11", // Kunal Kumar
  "bdm12@company.com": "BDM12", // Anil Gour
  "bdm13@company.com": "BDM13", // Ankit Patel
  "bdm14@company.com": "BDM14", // Ajay Prajapati
};
const FSR_CODES = Object.values(FSR_USERS);

function isAdminUser(user) {
  return !!user && (user.role === "admin" || user.assignedModule === "all");
}

// Code that goes to AN column when Field Visit is marked Done.
//  - FSR      → own code (BDM4, BDM5, ...)
//  - Varun Sir → "Varun Sir" (does his own visits, sees them in After Field Visit)
//  - Admin    → FSR selected in the popup dropdown
//  - BDM (nbd) → null = not allowed to mark Done
function getFSRCode(user, fsrFromAdmin) {
  if (!user) return null;
  const email = user.email?.toLowerCase();
  if (isAdminUser(user)) {
    const v = typeof fsrFromAdmin === "string" ? fsrFromAdmin.trim() : "";
    return FSR_CODES.includes(v) ? v : null;
  }
  if (email === "varun@company.com") return "Varun Sir";
  return FSR_USERS[email] || null;
}

function getDoerTag(user) {
  if (!user) return null;
  if (user.role === "admin" || user.assignedModule === "all") return null;
  if (user.assignedModule === "fsr") return null;
  const m = {
    "bdm1@company.com": "BDM1",
    "bdm2@company.com": "BDM2",
    "bdm3@company.com": "BDM3",
    "bdm6@company.com": "BDM6",
    "bdm7@company.com": "BDM7",
    "bdm8@company.com": "BDM8",
    "bdm9@company.com": "BDM9",
    "bdm11@company.com": "BDM11",
    "bdm12@company.com": "BDM12",
     "bdm13@company.com": "BDM13",
    "bdm14@company.com": "BDM14",
    "bdm15@company.com": "BDM15",
    "bdm16@company.com": "BDM16",
    "bdm17@company.com": "BDM17",
    "varun@company.com": "Varun Sir",
    "mohan@company.com": "Mohan Sir",
  };
  return m[user.email?.toLowerCase()] || null;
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

// ⚡ Ek row ke kai cells ek hi API call (batchGet) mein -> { U: "...", W: "...", ... }
async function readRowCells(sheets, sheetName, rowIndex, cols) {
  const out = {};
  cols.forEach((c) => (out[c] = ""));
  // Fail ho to error upar jaane do — warna khaali remarks/count se purana data mit jaata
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
    const filteredLeads = [];
    const doerTag = getDoerTag(user);

    rows.forEach((row, index) => {
      const plannedDate = row[20] ? row[20].trim() : "";
      const status = row[22] ? row[22].trim() : "";
      const oldRemarks = row[11] ? row[11].trim() : "";
      const previousRemarksDate = row[13] ? row[13].trim() : "";
      const previousRemarks = row[19] ? row[19].trim() : "";
      const latestRemarks = row[24] ? row[24].trim() : "";
      const followupCount = row[25] ? parseInt(row[25].trim(), 10) || 0 : 0;
      const doer = row[38] ? row[38].trim() : "";

      // ✅ FIX: CNP leads को Field Visit से exclude करो
      // CNP leads सिर्फ CNP page में दिखेंगी
      const showRow =
        !status ||
        status.trim().toLowerCase() === "rescheduled" ||
        status.trim().toLowerCase() === "next followup required" ||
        status.trim().toLowerCase() === "cold";

      if (showRow && plannedDate) {
        if (doerTag && doer !== doerTag) return;
        filteredLeads.push({
          rowIndex: index + 8,
          sheetName: NBD_SHEET_NAME,
          uniqueId: row[1] || "",
          customerName: row[2] || "",
          customerContact: row[3] || "",
          interestedIn: row[4] || "",
          projectSelection: row[5] || "",
          leadSource: row[6] || "",
          leadGenNumber: row[7] || "",
          leadGenName: row[8] || "",
          importantNote: row[10] ? row[10].trim() : "",
          plannedDate,
          status: status || "Pending",
          followupCount,
          remarks: latestRemarks || previousRemarks || oldRemarks,
          oldRemarks,
          previousRemarks,
          previousRemarksDate,
          doer,
        });
      }
    });
    return filteredLeads;
  } catch (error) {
    throw error;
  }
}

router.get("/list", async (req, res) => {
  try {
    // ⚡ Dono sheets ek saath padho (pehle ek ke baad ek padhi jaati thi)
    const [leads, assignMap] = await Promise.all([
      getFilteredLeads(req.sheets, req.user),
      getLatestFsrAssignments(req.sheets),
    ]);

    // ✅ NEW — har lead ke saath uske assigned FSRs (latest assignment, project ke saare FSR)
    leads.forEach((l) => {
      const a = assignMap[String(l.uniqueId || "").trim()];
      l.assignedFsrs = a ? a.emails : [];
      l.assignedFsr = a ? a.emails.join(", ") : "";
      l.assignedFsrProject = a ? a.project : "";
    });

    leads.sort((a, b) => parseDate(a.plannedDate) - parseDate(b.plannedDate));
    res.json({ success: true, data: leads, total: leads.length });
  } catch (error) {
    res
      .status(500)
      .json({ success: false, error: "Failed", message: error.message });
  }
});

router.post("/update", async (req, res) => {
  try {
    let {
      rowIndex,
      status,
      remarks,
      rescheduleDate,
      notInterestedReason,
      leadInfo,
      actionType,
      fsr,
    } = req.body;

    if (!rowIndex)
      return res
        .status(400)
        .json({ success: false, error: "Missing rowIndex" });

    // ✅ Site visit Done → only FSR (or Admin with FSR selected / Varun Sir)
    const isDoneRequest =
      !(rescheduleDate && String(rescheduleDate).trim() !== "") &&
      status !== "Not Interested" &&
      status !== "Call Not Picked";
    const doneFsrCode = isDoneRequest ? getFSRCode(req.user, fsr) : null;
    if (isDoneRequest && !doneFsrCode) {
      return res.status(403).json({
        success: false,
        error: "FSR_REQUIRED",
        message: isAdminUser(req.user)
          ? "Please select the FSR who did the site visit"
          : "Only FSR can mark the site visit as Done",
      });
    }

    // ⚡ Ek hi batchGet mein U (Planned), W (Status), Y (Remarks), Z (Count) —
    //    pehle ye 4 alag-alag calls thi, ek ke baad ek
    // ✅ Row Guard — rowIndex ki row ka Unique ID check (row khiski ho to sahi row dhundho)
    const guard = await resolveRowAndCells(req.sheets, SPREADSHEET_ID, NBD_SHEET_NAME, rowIndex, leadInfo?.uniqueId, ["U", "W", "Y", "Z"]);
    rowIndex = guard.rowIndex;
    const cells = guard.cells;
    const currentStatus = cells.W.trim().toLowerCase();

    // ✅ Block update if already Done / Not Interested / final state
    const finalStatuses = ["done", "not interested"];
    if (finalStatuses.includes(currentStatus)) {
      return res.status(409).json({
        success: false,
        error: "LEAD_ALREADY_PROCESSED",
        message: `Yeh lead already "${currentStatus.toUpperCase()}" mark ho chuki hai. Refresh karke dekho.`,
        currentStatus,
      });
    }

    const updates = [];
    const timestamp = getCurrentTimestamp();

    // Followup Count increment
    const newFollowupCount = (parseInt(cells.Z) || 0) + 1;
    updates.push({
      range: `'${NBD_SHEET_NAME}'!Z${rowIndex}`,
      values: [[newFollowupCount]],
    });

    let loggerStatus = "Done";

    // ✅ FIX: Actual timestamp ALWAYS likho V column mein — har action pe
    updates.push({
      range: `'${NBD_SHEET_NAME}'!V${rowIndex}`,
      values: [[timestamp]],
    });

    if (rescheduleDate && String(rescheduleDate).trim() !== "") {
      // Reschedule / COLD / Next Followup
      const isColdAction = actionType === "cold";
      const isNextFollowup = actionType === "next-followup";

      if (isColdAction) {
        loggerStatus = "COLD";
      } else if (isNextFollowup) {
        loggerStatus = "Next Followup Required";
      } else {
        loggerStatus = "Rescheduled";
      }

      let statusW = "Rescheduled";
      if (isColdAction) statusW = "COLD";
      else if (isNextFollowup) statusW = "Next Followup Required";

      updates.push({
        range: `'${NBD_SHEET_NAME}'!U${rowIndex}`,
        values: [[getPlannedDateTime(rescheduleDate)]],
      });
      updates.push({
        range: `'${NBD_SHEET_NAME}'!W${rowIndex}`,
        values: [[statusW]],
      });
    } else if (status === "Not Interested") {
      loggerStatus = "Not Interested";
      // V already added above — no duplicate
      updates.push({
        range: `'${NBD_SHEET_NAME}'!W${rowIndex}`,
        values: [["Not Interested"]],
      });
    } else if (status === "Call Not Picked") {
      loggerStatus = "Call Not Picked";

      // CNP — auto +7 days to planned date (U upar batchGet se aa chuka hai)
      const newPlannedDate = addDaysToSheetDate(cells.U, 7);

      updates.push({
        range: `'${NBD_SHEET_NAME}'!U${rowIndex}`,
        values: [[newPlannedDate]],
      });
      updates.push({
        range: `'${NBD_SHEET_NAME}'!W${rowIndex}`,
        values: [["Call Not Picked"]],
      });
    } else {
      // Done
      loggerStatus = status || "Done";
      // V already added above
      updates.push({
        range: `'${NBD_SHEET_NAME}'!W${rowIndex}`,
        values: [[status || "Done"]],
      });

      // ✅ FSR code in AN column (always set — checked above)
      updates.push({
        range: `'${NBD_SHEET_NAME}'!AN${rowIndex}`,
        values: [[doneFsrCode]],
      });
    }

    // Remarks — timestamp ke saath append (purane remarks Y upar batchGet se aa chuke hain)
    const appended = appendRemark(cells.Y, remarks);
    if (appended)
      updates.push({
        range: `'${NBD_SHEET_NAME}'!Y${rowIndex}`,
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
          "Step 2 - Field Visit",
          loggerStatus,
          remarks || "",
          req.user?.email,
        ),
      ];
      if (loggerStatus === "Not Interested")
        sideWrites.push(
          appendToNotInterestedSheet(
            req.sheets,
            leadInfo,
            "Step 2 - Field Visit",
            notInterestedReason || "",
            req.user?.email,
          ),
        );
      await Promise.all(sideWrites);
    }

    let responseMessage = "Field Visit Done";
    if (rescheduleDate) {
      if (actionType === "cold") {
        responseMessage = "Marked COLD — Next follow-up after 15 days";
      } else if (actionType === "next-followup") {
        responseMessage = "Next Followup Scheduled Successfully";
      } else {
        responseMessage = "Rescheduled Successfully";
      }
    } else if (status === "Not Interested") {
      responseMessage = "Marked Not Interested";
    } else if (status === "Call Not Picked") {
      responseMessage = "Marked Call Not Picked — Planned date moved +7 days";
    }

    res.json({
      success: true,
      message: responseMessage,
      newFollowupCount,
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
// Permission: sirf assignedModule "all" ya "nbd"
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
    // Permission check — sirf "all" ya "nbd"
    const mod = String(req.user?.assignedModule || "").trim().toLowerCase();
    // "nbd", "NBD", "nbd-in", "NBD IN" sab chalega
    if (mod !== "all" && !mod.includes("nbd")) {
      return res.status(403).json({
        success: false,
        message: "Aapko project edit karne ki permission nahi hai",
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
    //    (header Row 1 mein na ho, jaise Row 7 mein ho, tab bhi mil jayega)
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
      `✅ Project updated: ${uniqueId} -> ${project} (FMS row ${sheetRow}) by ${req.user?.email}`,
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