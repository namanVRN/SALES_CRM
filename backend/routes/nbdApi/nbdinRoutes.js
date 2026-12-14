// const express = require("express");
// const router = express.Router();

// const SPREADSHEET_ID = process.env.SPREADSHEET_ID;
// const NBD_SHEET_NAME = "END USER LEADS FMS";
// const LOGGER_SHEET_NAME = "Logger";
// const NOT_INTERESTED_SHEET = "Not Interested Reasons";

// const LEAD_QUAL_SPREADSHEET_ID = "17NsMDuq_woISO9CJTBh2e5BaZaKcSXkBEoEF6CNlDd0";
// const LEAD_QUAL_SHEET_NAME = "FMS";
// const LEAD_ASSIGN_LOGGER_SHEET = "Lead Assign Logger Sheet";

// function parseDate(dateStr) {
//   if (!dateStr) return new Date(0);
//   const parts = dateStr.split(/[\/\-]/);
//   if (parts.length === 3) {
//     if (parts[0].length === 4)
//       return new Date(parts[0], parts[1] - 1, parts[2]);
//     return new Date(parts[2], parts[1] - 1, parts[0]);
//   }
//   return new Date(dateStr);
// }

// function getPlannedDateTime(dateStr) {
//   if (!dateStr) return "";
//   if (dateStr.includes("T")) {
//     const [datePart, timePart] = dateStr.split("T");
//     const [year, month, day] = datePart.split("-");
//     return `${day}/${month}/${year} ${timePart}:00`;
//   }
//   const now = new Date();
//   const h = String(now.getHours()).padStart(2, "0");
//   const m = String(now.getMinutes()).padStart(2, "0");
//   const s = String(now.getSeconds()).padStart(2, "0");
//   let fd = dateStr;
//   if (dateStr.includes("-")) {
//     const p = dateStr.split("-");
//     if (p[0].length === 4) fd = `${p[2]}/${p[1]}/${p[0]}`;
//   }
//   return `${fd} ${h}:${m}:${s}`;
// }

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

// function getDoerTag(user) {
//   if (!user) return null;
//   if (user.role === "admin" || user.assignedModule === "all") return null;
//   const emailToDoerMap = {
//     "bdm1@company.com": "BDM1",
//     "bdm2@company.com": "BDM2",
//     "bdm6@company.com": "BDM6",
//     "bdm7@company.com": "BDM7",
//     "bdm15@company.com": "BDM15",
//     "bdm16@company.com": "BDM16",
//     "bdm17@company.com": "BDM17",
//     "varun@company.com": "Varun Sir",
//     "mohan@company.com": "Mohan Sir",
//   };
//   return emailToDoerMap[user.email?.toLowerCase()] || null;
// }

// // ✅ Read existing remarks from cell, prepend new remark with timestamp
// async function buildAppendedRemarks(sheets, sheetName, cellRange, newRemark) {
//   if (!newRemark || !String(newRemark).trim()) return null;
//   let existingRemarks = "";
//   try {
//     const res = await sheets.spreadsheets.values.get({
//       spreadsheetId: SPREADSHEET_ID,
//       range: `'${sheetName}'!${cellRange}`,
//     });
//     existingRemarks = res.data.values?.[0]?.[0] || "";
//   } catch (e) {}

//   const timestamped = `${getShortTimestamp()} ${String(newRemark).trim()}`;
//   if (existingRemarks.trim()) {
//     return `${existingRemarks.trim()}\n${timestamped}`;
//   }
//   return timestamped;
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
//     const timestamp = getCurrentTimestamp();
//     await sheets.spreadsheets.values.append({
//       spreadsheetId: SPREADSHEET_ID,
//       range: `'${LOGGER_SHEET_NAME}'!A:J`,
//       valueInputOption: "USER_ENTERED",
//       insertDataOption: "INSERT_ROWS",
//       requestBody: {
//         values: [
//           [
//             timestamp,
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
//   } catch (error) {
//     console.error("❌ Logger append failed:", error.message);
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
//     const timestamp = getCurrentTimestamp();
//     await sheets.spreadsheets.values.append({
//       spreadsheetId: SPREADSHEET_ID,
//       range: `'${NOT_INTERESTED_SHEET}'!A:K`,
//       valueInputOption: "USER_ENTERED",
//       insertDataOption: "INSERT_ROWS",
//       requestBody: {
//         values: [
//           [
//             timestamp,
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
//   } catch (error) {
//     console.error("❌ Not Interested sheet append failed:", error.message);
//   }
// }

// // ✅ NEW — Lead Assignment Logger
// async function appendToLeadAssignLogger(
//   sheets,
//   leadInfo,
//   previousDoer,
//   newDoer,
//   assignedBy,
//   stepName = "Lead Assignment",
// ) {
//   try {
//     const ts = getCurrentTimestamp();
//     await sheets.spreadsheets.values.append({
//       spreadsheetId: SPREADSHEET_ID,
//       range: `'${LEAD_ASSIGN_LOGGER_SHEET}'!A:H`,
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
//             previousDoer || "(unassigned)",
//             newDoer || "",
//             assignedBy || "",
//           ],
//         ],
//       },
//     });
//     console.log(
//       `✅ Lead assign logged: ${previousDoer || "(unassigned)"} → ${newDoer}`,
//     );
//   } catch (e) {
//     console.error("❌ Lead Assign Logger failed:", e.message);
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
//       const importantNote = row[10] ? row[10].trim() : "";
//       const status = row[14] ? row[14].trim() : "";
//       // ✅ Planned Date: Q column (16) primary, M column (12) fallback
//       const plannedDate =
//         (row[16] ? row[16].trim() : "") || (row[12] ? row[12].trim() : "");
//       const actualDate = row[13] ? row[13].trim() : "";
//       const followUpCountStr = row[17] ? row[17].trim() : "0";
//       const pickAndDrop = row[18] ? row[18].trim() : "No";
//       const oldRemarkL = row[11] ? row[11].trim() : "";
//       const latestRemarkT = row[19] ? row[19].trim() : "";
//       const doer = row[38] ? row[38].trim() : "";
//       const countVal = parseInt(followUpCountStr) || 0;
//       let finalRemarkToDisplay = countVal === 0 ? oldRemarkL : latestRemarkT;

//       if (
//         status === "" ||
//         status === "No conversation" ||
//         status === "Next Follow Up"
//       ) {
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
//           importantNote,
//           pickAndDrop,
//           plannedDate,
//           actualDate,
//           status: status || "Pending",
//           followUpCount: countVal,
//           remarks: finalRemarkToDisplay,
//           oldRemarks: oldRemarkL,
//           doer,
//         });
//       }
//     });
//     return filteredLeads;
//   } catch (error) {
//     throw error;
//   }
// }

// router.get("/nbdin", async (req, res) => {
//   try {
//     const leads = await getFilteredLeads(req.sheets, req.user);
//     leads.sort((a, b) => parseDate(a.plannedDate) - parseDate(b.plannedDate));
//     res.json({ success: true, data: leads, total: leads.length });
//   } catch (error) {
//     res.status(500).json({
//       success: false,
//       error: "Failed to fetch leads",
//       message: error.message,
//     });
//   }
// });

// router.post("/nbdin/update", async (req, res) => {
//   try {
//     const {
//       rowIndex,
//       status,
//       fieldVisitDate,
//       nextFollowUpDate,
//       currentFollowUpCount,
//       remarks,
//       pickAndDrop,
//       notInterestedReason,
//       leadInfo,
//     } = req.body;
//     if (!rowIndex || !status)
//       return res
//         .status(400)
//         .json({ success: false, error: "Missing required fields" });

//     const timestamp = new Date()
//       .toLocaleString("en-IN", { timeZone: "Asia/Kolkata", hour12: false })
//       .replace(",", "");
//     const newFollowUpCount = (parseInt(currentFollowUpCount) || 0) + 1;
//     const updates = [];

//     if (
//       (status === "No conversation" || status === "Next Follow Up") &&
//       nextFollowUpDate
//     ) {
//       // ✅ Write to Q column (index 16) only — M column not touched (REF error)
//       updates.push({
//         range: `'${NBD_SHEET_NAME}'!Q${rowIndex}`,
//         values: [[getPlannedDateTime(nextFollowUpDate)]],
//       });
//     }
//     updates.push({
//       range: `'${NBD_SHEET_NAME}'!N${rowIndex}`,
//       values: [[timestamp]],
//     });
//     updates.push({
//       range: `'${NBD_SHEET_NAME}'!O${rowIndex}`,
//       values: [[status]],
//     });
//     if (fieldVisitDate)
//       updates.push({
//         range: `'${NBD_SHEET_NAME}'!P${rowIndex}`,
//         values: [[fieldVisitDate]],
//       });
//     // ✅ Removed duplicate Q write — already handled above
//     updates.push({
//       range: `'${NBD_SHEET_NAME}'!R${rowIndex}`,
//       values: [[newFollowUpCount.toString()]],
//     });
//     if (pickAndDrop)
//       updates.push({
//         range: `'${NBD_SHEET_NAME}'!S${rowIndex}`,
//         values: [[pickAndDrop]],
//       });

//     // ✅ Remarks — APPEND with timestamp (new on top of old)
//     if (remarks && String(remarks).trim() !== "") {
//       const appendedRemarks = await buildAppendedRemarks(
//         req.sheets,
//         NBD_SHEET_NAME,
//         `T${rowIndex}`,
//         remarks,
//       );
//       if (appendedRemarks) {
//         updates.push({
//           range: `'${NBD_SHEET_NAME}'!T${rowIndex}`,
//           values: [[appendedRemarks]],
//         });
//       }
//     }

//     await req.sheets.spreadsheets.values.batchUpdate({
//       spreadsheetId: SPREADSHEET_ID,
//       requestBody: { valueInputOption: "USER_ENTERED", data: updates },
//     });

//     // ✅ HAR status change pe Logger
//     if (leadInfo)
//       await appendToLogger(
//         req.sheets,
//         leadInfo,
//         "Step 1 - Follow Up",
//         status,
//         remarks || "",
//         req.user?.email,
//       );
//     if (status === "Not Interested" && leadInfo)
//       await appendToNotInterestedSheet(
//         req.sheets,
//         leadInfo,
//         "Step 1 - Follow Up",
//         notInterestedReason || "",
//         req.user?.email,
//       );

//     res.json({ success: true, message: "NBD Lead updated successfully" });
//   } catch (error) {
//     res.status(500).json({ success: false, error: error.message });
//   }
// });

// router.post("/nbdin/assign", async (req, res) => {
//   try {
//     const { uniqueId, assignTo } = req.body;
//     if (!uniqueId || !assignTo)
//       return res.status(400).json({ success: false, error: "Missing fields" });

//     // ✅ Varun Sir and Mohan Sir added to allowed list
//     if (!["BDM1", "BDM2", "BDM6", "BDM7","BDM15", "BDM17", "Varun Sir", "Mohan Sir"].includes(assignTo))
//       return res
//         .status(400)
//         .json({ success: false, error: "Invalid assignTo" });

//     // ✅ Step 1 — Find row in Lead Qualification Sheet
//     const response = await req.sheets.spreadsheets.values.get({
//       spreadsheetId: LEAD_QUAL_SPREADSHEET_ID,
//       range: `'${LEAD_QUAL_SHEET_NAME}'!A:V`,
//     });
//     const rows = response.data.values || [];
//     let targetRowIndex = -1;
//     let previousDoer = "";
//     let leadRow = null;

//     for (let i = 0; i < rows.length; i++) {
//       if ((rows[i][1] || "").trim() === uniqueId) {
//         targetRowIndex = i + 1;
//         leadRow = rows[i];
//         previousDoer = (rows[i][21] || "").trim(); // Col V = previous doer
//         break;
//       }
//     }

//     if (targetRowIndex === -1)
//       return res
//         .status(404)
//         .json({ success: false, error: `Lead "${uniqueId}" not found` });

//     // ✅ Step 2 — Skip if no actual change (avoid duplicate logs)
//     if (previousDoer === assignTo) {
//       return res.json({
//         success: true,
//         message: `No change — already assigned to ${assignTo}`,
//         skipped: true,
//       });
//     }

//     // ✅ Step 3 — Update Col V in Lead Qualification Sheet
//     await req.sheets.spreadsheets.values.update({
//       spreadsheetId: LEAD_QUAL_SPREADSHEET_ID,
//       range: `'${LEAD_QUAL_SHEET_NAME}'!V${targetRowIndex}`,
//       valueInputOption: "USER_ENTERED",
//       requestBody: { values: [[assignTo]] },
//     });

//     // ✅ Step 4 — Build leadInfo from the row we already fetched
//     const leadInfo = {
//       uniqueId: leadRow[1] || uniqueId,
//       customerName: leadRow[2] || "",
//       customerContact: leadRow[3] || "",
//     };

//     // ✅ Step 5 — Append to Lead Assign Logger Sheet
//     await appendToLeadAssignLogger(
//       req.sheets,
//       leadInfo,
//       previousDoer,
//       assignTo,
//       req.user?.email,
//     );

//     res.json({
//       success: true,
//       message: `Lead ${uniqueId} assigned to ${assignTo}`,
//       previousDoer: previousDoer || "(unassigned)",
//       newDoer: assignTo,
//     });
//   } catch (error) {
//     console.error("❌ Assign error:", error.message);
//     res.status(500).json({ success: false, error: error.message });
//   }
// });

// module.exports = router;



//////////////////////////////////////////////// 




// const express = require("express");
// const router = express.Router();

// const SPREADSHEET_ID = process.env.SPREADSHEET_ID;
// const NBD_SHEET_NAME = "END USER LEADS FMS";
// const LOGGER_SHEET_NAME = "Logger";
// const NOT_INTERESTED_SHEET = "Not Interested Reasons";

// const LEAD_QUAL_SPREADSHEET_ID = "17NsMDuq_woISO9CJTBh2e5BaZaKcSXkBEoEF6CNlDd0";
// const LEAD_QUAL_SHEET_NAME = "FMS";
// const LEAD_ASSIGN_LOGGER_SHEET = "Lead Assign Logger Sheet";

// // ✅ NEW — FSR round-robin assignment (Step 1 "Done" pe)
// const USER_SPREADSHEET_ID = process.env.USER_SPREADSHEET_ID; // USERS sheet wali file
// const USERS_SHEET = "USERS";                                  // A = Email, H = Projects
// const FSR_ASSIGN_SHEET = "FSR Lead Assignment";               // SPREADSHEET_ID wali file mein

// function parseDate(dateStr) {
//   if (!dateStr) return new Date(0);
//   const parts = dateStr.split(/[\/\-]/);
//   if (parts.length === 3) {
//     if (parts[0].length === 4)
//       return new Date(parts[0], parts[1] - 1, parts[2]);
//     return new Date(parts[2], parts[1] - 1, parts[0]);
//   }
//   return new Date(dateStr);
// }

// function getPlannedDateTime(dateStr) {
//   if (!dateStr) return "";
//   if (dateStr.includes("T")) {
//     const [datePart, timePart] = dateStr.split("T");
//     const [year, month, day] = datePart.split("-");
//     return `${day}/${month}/${year} ${timePart}:00`;
//   }
//   const now = new Date();
//   const h = String(now.getHours()).padStart(2, "0");
//   const m = String(now.getMinutes()).padStart(2, "0");
//   const s = String(now.getSeconds()).padStart(2, "0");
//   let fd = dateStr;
//   if (dateStr.includes("-")) {
//     const p = dateStr.split("-");
//     if (p[0].length === 4) fd = `${p[2]}/${p[1]}/${p[0]}`;
//   }
//   return `${fd} ${h}:${m}:${s}`;
// }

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

// function getDoerTag(user) {
//   if (!user) return null;
//   if (user.role === "admin" || user.assignedModule === "all") return null;
//   const emailToDoerMap = {
//     "bdm1@company.com": "BDM1",
//     "bdm2@company.com": "BDM2",
//     "bdm6@company.com": "BDM6",
//     "bdm7@company.com": "BDM7",
//     "bdm15@company.com": "BDM15",
//     "bdm16@company.com": "BDM16",
//     "bdm17@company.com": "BDM17",
//     "varun@company.com": "Varun Sir",
//     "mohan@company.com": "Mohan Sir",
//   };
//   return emailToDoerMap[user.email?.toLowerCase()] || null;
// }

// // ✅ Read existing remarks from cell, prepend new remark with timestamp
// async function buildAppendedRemarks(sheets, sheetName, cellRange, newRemark) {
//   if (!newRemark || !String(newRemark).trim()) return null;
//   let existingRemarks = "";
//   try {
//     const res = await sheets.spreadsheets.values.get({
//       spreadsheetId: SPREADSHEET_ID,
//       range: `'${sheetName}'!${cellRange}`,
//     });
//     existingRemarks = res.data.values?.[0]?.[0] || "";
//   } catch (e) {}

//   const timestamped = `${getShortTimestamp()} ${String(newRemark).trim()}`;
//   if (existingRemarks.trim()) {
//     return `${existingRemarks.trim()}\n${timestamped}`;
//   }
//   return timestamped;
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
//     const timestamp = getCurrentTimestamp();
//     await sheets.spreadsheets.values.append({
//       spreadsheetId: SPREADSHEET_ID,
//       range: `'${LOGGER_SHEET_NAME}'!A:J`,
//       valueInputOption: "USER_ENTERED",
//       insertDataOption: "INSERT_ROWS",
//       requestBody: {
//         values: [
//           [
//             timestamp,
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
//   } catch (error) {
//     console.error("❌ Logger append failed:", error.message);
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
//     const timestamp = getCurrentTimestamp();
//     await sheets.spreadsheets.values.append({
//       spreadsheetId: SPREADSHEET_ID,
//       range: `'${NOT_INTERESTED_SHEET}'!A:K`,
//       valueInputOption: "USER_ENTERED",
//       insertDataOption: "INSERT_ROWS",
//       requestBody: {
//         values: [
//           [
//             timestamp,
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
//   } catch (error) {
//     console.error("❌ Not Interested sheet append failed:", error.message);
//   }
// }

// // ✅ NEW — Lead Assignment Logger
// async function appendToLeadAssignLogger(
//   sheets,
//   leadInfo,
//   previousDoer,
//   newDoer,
//   assignedBy,
//   stepName = "Lead Assignment",
// ) {
//   try {
//     const ts = getCurrentTimestamp();
//     await sheets.spreadsheets.values.append({
//       spreadsheetId: SPREADSHEET_ID,
//       range: `'${LEAD_ASSIGN_LOGGER_SHEET}'!A:H`,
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
//             previousDoer || "(unassigned)",
//             newDoer || "",
//             assignedBy || "",
//           ],
//         ],
//       },
//     });
//     console.log(
//       `✅ Lead assign logged: ${previousDoer || "(unassigned)"} → ${newDoer}`,
//     );
//   } catch (e) {
//     console.error("❌ Lead Assign Logger failed:", e.message);
//   }
// }

// // ============================================
// // ✅ NEW — FSR ROUND-ROBIN ASSIGNMENT
// // Step 1 mein lead "Done" hone par:
// //  1. Lead ka project (END USER LEADS FMS → Column F) lo
// //  2. USERS sheet mein dekho kis kis ke H column (Projects) mein ye project hai
// //     (sirf active + assignedModule "fsr" wale users)
// //  3. Un users mein 1-1 karke (round-robin) agla FSR chuno —
// //     "FSR Lead Assignment" sheet mein is project ki pichhli entry dekh ke
// //  4. "FSR Lead Assignment" sheet mein naya row: A = FSR Email + poora lead data
// //
// // "FSR Lead Assignment" columns:
// //  A Email | B Assigned At | C Unique ID | D Customer Name | E Contact
// //  F Interested In | G Project | H Lead Source | I Lead Gen No | J Lead Gen Name
// //  K BDM (Doer) | L Field Visit Date | M Pick & Drop | N Remarks
// //  O Important Note | P Assigned By
// // ============================================
// async function assignLeadToFSR(sheets, rowIndex, extra = {}) {
//   // 1. Lead ka poora row padho
//   const leadRes = await sheets.spreadsheets.values.get({
//     spreadsheetId: SPREADSHEET_ID,
//     range: `'${NBD_SHEET_NAME}'!A${rowIndex}:AN${rowIndex}`,
//   });
//   const row = leadRes.data.values?.[0] || [];
//   const g = (i) => (row[i] ? String(row[i]).trim() : "");

//   const uniqueId = g(1);
//   const project = g(5);
//   if (!uniqueId) {
//     return { assigned: false, reason: "Lead row mein Unique ID nahi mili" };
//   }
//   if (!project) {
//     return { assigned: false, reason: "Lead ka project khaali hai" };
//   }
//   // Naam normalize: chhota letter + extra spaces hatao ("Signature  Paradise " -> "signature paradise")
//   const normProject = (s) => String(s || "").replace(/\s+/g, " ").trim().toLowerCase();
//   const projectKey = normProject(project);

//   // 2. USERS sheet se is project wale active FSR users
//   const usersRes = await sheets.spreadsheets.values.get({
//     spreadsheetId: USER_SPREADSHEET_ID,
//     range: `'${USERS_SHEET}'!A2:H`,
//   });
//   const allUsers = (usersRes.data.values || []).map((u) => ({
//     email: String(u[0] || "").trim().toLowerCase(),
//     module: String(u[4] || "").trim().toLowerCase(),
//     status: String(u[5] || "").trim().toLowerCase() || "active",
//     // H column: comma / semicolon / slash / | / new line — kisi se bhi alag kiye projects chalenge
//     projects: String(u[7] || "")
//       .split(/[,;\/|\n]+/)
//       .map(normProject)
//       .filter(Boolean),
//     rawProjects: String(u[7] || ""),
//   }));

//   // Jin users ke H mein ye project hai (module/status chahe kuch bhi ho)
//   const projectUsers = allUsers.filter(
//     (u) => u.email && u.projects.includes(projectKey),
//   );
//   const candidates = projectUsers
//     .filter((u) => u.module === "fsr" && u.status === "active")
//     .map((u) => u.email);

//   if (candidates.length === 0) {
//     // 🔍 Debug — kyun nahi mila, terminal mein dikhega
//     console.warn(`🔍 FSR debug — lead project: "${project}"`);
//     if (projectUsers.length === 0) {
//       console.warn("🔍 USERS sheet mein kisi ke bhi H column mein ye project nahi hai.");
//       allUsers
//         .filter((u) => u.module === "fsr")
//         .forEach((u) =>
//           console.warn(`🔍   FSR ${u.email} → H: "${u.rawProjects}" | status: ${u.status}`),
//         );
//     } else {
//       projectUsers.forEach((u) =>
//         console.warn(
//           `🔍   ${u.email} → module: "${u.module}", status: "${u.status}" (chahiye: fsr + active)`,
//         ),
//       );
//     }
//     return {
//       assigned: false,
//       reason: `Project "${project}" ke liye koi active FSR nahi mila (USERS sheet → H column)`,
//     };
//   }

//   // 3. Pichhli assignments padho — duplicate check
//   const assignRes = await sheets.spreadsheets.values.get({
//     spreadsheetId: SPREADSHEET_ID,
//     range: `'${FSR_ASSIGN_SHEET}'!A2:G`,
//   });
//   const assignRows = assignRes.data.values || [];

//   // Ye lead pehle se assign hai to dobara mat bhejo
//   const existing = assignRows.find(
//     (r) => String(r[2] || "").trim() === uniqueId,
//   );
//   if (existing) {
//     return {
//       assigned: false,
//       skipped: true,
//       email: String(existing[0] || "").trim(),
//       reason: `Lead ${uniqueId} pehle se ${existing[0]} ko assign hai`,
//     };
//   }

//   // Is project ki aakhri entry kis FSR ko gayi thi
//   let lastEmail = "";
//   for (let i = assignRows.length - 1; i >= 0; i--) {
//     if (normProject(assignRows[i][6]) === projectKey) {
//       lastEmail = String(assignRows[i][0] || "").trim().toLowerCase();
//       break;
//     }
//   }
//   const lastIdx = candidates.indexOf(lastEmail);
//   const nextEmail = candidates[(lastIdx + 1) % candidates.length]; // lastIdx -1 ho to 0 se start

//   // 4. FSR Lead Assignment sheet mein row add karo
//   await sheets.spreadsheets.values.append({
//     spreadsheetId: SPREADSHEET_ID,
//     range: `'${FSR_ASSIGN_SHEET}'!A:P`,
//     valueInputOption: "USER_ENTERED",
//     insertDataOption: "INSERT_ROWS",
//     requestBody: {
//       values: [
//         [
//           nextEmail,                                         // A Email
//           getCurrentTimestamp(),                             // B Assigned At
//           uniqueId,                                          // C Unique ID
//           g(2),                                              // D Customer Name
//           g(3),                                              // E Contact
//           g(4),                                              // F Interested In
//           project,                                           // G Project
//           g(6),                                              // H Lead Source
//           g(7),                                              // I Lead Gen No
//           g(8),                                              // J Lead Gen Name
//           g(38),                                             // K BDM (Doer)
//           extra.fieldVisitDate ? getPlannedDateTime(extra.fieldVisitDate) : "", // L
//           extra.pickAndDrop || g(18),                        // M Pick & Drop
//           extra.remarks || "",                               // N Remarks
//           g(10),                                             // O Important Note
//           extra.assignedBy || "",                            // P Assigned By
//         ],
//       ],
//     },
//   });

//   console.log(
//     `✅ FSR assigned: ${uniqueId} (${project}) → ${nextEmail} [${candidates.length} FSR in rotation]`,
//   );
//   return { assigned: true, email: nextEmail, project };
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
//       const importantNote = row[10] ? row[10].trim() : "";
//       const status = row[14] ? row[14].trim() : "";
//       // ✅ Planned Date: Q column (16) primary, M column (12) fallback
//       const plannedDate =
//         (row[16] ? row[16].trim() : "") || (row[12] ? row[12].trim() : "");
//       const actualDate = row[13] ? row[13].trim() : "";
//       const followUpCountStr = row[17] ? row[17].trim() : "0";
//       const pickAndDrop = row[18] ? row[18].trim() : "No";
//       const oldRemarkL = row[11] ? row[11].trim() : "";
//       const latestRemarkT = row[19] ? row[19].trim() : "";
//       const doer = row[38] ? row[38].trim() : "";
//       const countVal = parseInt(followUpCountStr) || 0;
//       let finalRemarkToDisplay = countVal === 0 ? oldRemarkL : latestRemarkT;

//       if (
//         status === "" ||
//         status === "No conversation" ||
//         status === "Next Follow Up"
//       ) {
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
//           importantNote,
//           pickAndDrop,
//           plannedDate,
//           actualDate,
//           status: status || "Pending",
//           followUpCount: countVal,
//           remarks: finalRemarkToDisplay,
//           oldRemarks: oldRemarkL,
//           doer,
//         });
//       }
//     });
//     return filteredLeads;
//   } catch (error) {
//     throw error;
//   }
// }

// router.get("/nbdin", async (req, res) => {
//   try {
//     const leads = await getFilteredLeads(req.sheets, req.user);
//     leads.sort((a, b) => parseDate(a.plannedDate) - parseDate(b.plannedDate));
//     res.json({ success: true, data: leads, total: leads.length });
//   } catch (error) {
//     res.status(500).json({
//       success: false,
//       error: "Failed to fetch leads",
//       message: error.message,
//     });
//   }
// });

// router.post("/nbdin/update", async (req, res) => {
//   try {
//     const {
//       rowIndex,
//       status,
//       fieldVisitDate,
//       nextFollowUpDate,
//       currentFollowUpCount,
//       remarks,
//       pickAndDrop,
//       notInterestedReason,
//       leadInfo,
//     } = req.body;
//     if (!rowIndex || !status)
//       return res
//         .status(400)
//         .json({ success: false, error: "Missing required fields" });

//     const timestamp = new Date()
//       .toLocaleString("en-IN", { timeZone: "Asia/Kolkata", hour12: false })
//       .replace(",", "");
//     const newFollowUpCount = (parseInt(currentFollowUpCount) || 0) + 1;
//     const updates = [];

//     if (
//       (status === "No conversation" || status === "Next Follow Up") &&
//       nextFollowUpDate
//     ) {
//       // ✅ Write to Q column (index 16) only — M column not touched (REF error)
//       updates.push({
//         range: `'${NBD_SHEET_NAME}'!Q${rowIndex}`,
//         values: [[getPlannedDateTime(nextFollowUpDate)]],
//       });
//     }
//     updates.push({
//       range: `'${NBD_SHEET_NAME}'!N${rowIndex}`,
//       values: [[timestamp]],
//     });
//     updates.push({
//       range: `'${NBD_SHEET_NAME}'!O${rowIndex}`,
//       values: [[status]],
//     });
//     if (fieldVisitDate)
//       updates.push({
//         range: `'${NBD_SHEET_NAME}'!P${rowIndex}`,
//         values: [[fieldVisitDate]],
//       });
//     // ✅ Removed duplicate Q write — already handled above
//     updates.push({
//       range: `'${NBD_SHEET_NAME}'!R${rowIndex}`,
//       values: [[newFollowUpCount.toString()]],
//     });
//     if (pickAndDrop)
//       updates.push({
//         range: `'${NBD_SHEET_NAME}'!S${rowIndex}`,
//         values: [[pickAndDrop]],
//       });

//     // ✅ Remarks — APPEND with timestamp (new on top of old)
//     if (remarks && String(remarks).trim() !== "") {
//       const appendedRemarks = await buildAppendedRemarks(
//         req.sheets,
//         NBD_SHEET_NAME,
//         `T${rowIndex}`,
//         remarks,
//       );
//       if (appendedRemarks) {
//         updates.push({
//           range: `'${NBD_SHEET_NAME}'!T${rowIndex}`,
//           values: [[appendedRemarks]],
//         });
//       }
//     }

//     await req.sheets.spreadsheets.values.batchUpdate({
//       spreadsheetId: SPREADSHEET_ID,
//       requestBody: { valueInputOption: "USER_ENTERED", data: updates },
//     });

//     // ✅ HAR status change pe Logger
//     if (leadInfo)
//       await appendToLogger(
//         req.sheets,
//         leadInfo,
//         "Step 1 - Follow Up",
//         status,
//         remarks || "",
//         req.user?.email,
//       );
//     if (status === "Not Interested" && leadInfo)
//       await appendToNotInterestedSheet(
//         req.sheets,
//         leadInfo,
//         "Step 1 - Follow Up",
//         notInterestedReason || "",
//         req.user?.email,
//       );

//     // ✅ NEW — "Done" pe lead ko project ke FSR ko 1-1 karke assign karo
//     // (assignment fail ho to bhi Done update ho chuka hai — sirf log + response mein batao)
//     let fsrAssignment = null;
//     if (status === "Done") {
//       try {
//         fsrAssignment = await assignLeadToFSR(req.sheets, rowIndex, {
//           fieldVisitDate,
//           pickAndDrop,
//           remarks,
//           assignedBy: req.user?.email || "",
//         });
//         if (!fsrAssignment.assigned) {
//           console.warn("⚠️ FSR assignment skipped:", fsrAssignment.reason);
//         }
//       } catch (e) {
//         console.error("❌ FSR assignment failed:", e.message);
//         fsrAssignment = { assigned: false, reason: e.message };
//       }
//     }

//     res.json({
//       success: true,
//       message: "NBD Lead updated successfully",
//       fsrAssignment, // ✅ NEW — { assigned, email, reason }
//     });
//   } catch (error) {
//     res.status(500).json({ success: false, error: error.message });
//   }
// });

// router.post("/nbdin/assign", async (req, res) => {
//   try {
//     const { uniqueId, assignTo } = req.body;
//     if (!uniqueId || !assignTo)
//       return res.status(400).json({ success: false, error: "Missing fields" });

//     // ✅ Varun Sir and Mohan Sir added to allowed list
//     if (!["BDM1", "BDM2", "BDM6", "BDM7","BDM15", "BDM17", "Varun Sir", "Mohan Sir"].includes(assignTo))
//       return res
//         .status(400)
//         .json({ success: false, error: "Invalid assignTo" });

//     // ✅ Step 1 — Find row in Lead Qualification Sheet
//     const response = await req.sheets.spreadsheets.values.get({
//       spreadsheetId: LEAD_QUAL_SPREADSHEET_ID,
//       range: `'${LEAD_QUAL_SHEET_NAME}'!A:V`,
//     });
//     const rows = response.data.values || [];
//     let targetRowIndex = -1;
//     let previousDoer = "";
//     let leadRow = null;

//     for (let i = 0; i < rows.length; i++) {
//       if ((rows[i][1] || "").trim() === uniqueId) {
//         targetRowIndex = i + 1;
//         leadRow = rows[i];
//         previousDoer = (rows[i][21] || "").trim(); // Col V = previous doer
//         break;
//       }
//     }

//     if (targetRowIndex === -1)
//       return res
//         .status(404)
//         .json({ success: false, error: `Lead "${uniqueId}" not found` });

//     // ✅ Step 2 — Skip if no actual change (avoid duplicate logs)
//     if (previousDoer === assignTo) {
//       return res.json({
//         success: true,
//         message: `No change — already assigned to ${assignTo}`,
//         skipped: true,
//       });
//     }

//     // ✅ Step 3 — Update Col V in Lead Qualification Sheet
//     await req.sheets.spreadsheets.values.update({
//       spreadsheetId: LEAD_QUAL_SPREADSHEET_ID,
//       range: `'${LEAD_QUAL_SHEET_NAME}'!V${targetRowIndex}`,
//       valueInputOption: "USER_ENTERED",
//       requestBody: { values: [[assignTo]] },
//     });

//     // ✅ Step 4 — Build leadInfo from the row we already fetched
//     const leadInfo = {
//       uniqueId: leadRow[1] || uniqueId,
//       customerName: leadRow[2] || "",
//       customerContact: leadRow[3] || "",
//     };

//     // ✅ Step 5 — Append to Lead Assign Logger Sheet
//     await appendToLeadAssignLogger(
//       req.sheets,
//       leadInfo,
//       previousDoer,
//       assignTo,
//       req.user?.email,
//     );

//     res.json({
//       success: true,
//       message: `Lead ${uniqueId} assigned to ${assignTo}`,
//       previousDoer: previousDoer || "(unassigned)",
//       newDoer: assignTo,
//     });
//   } catch (error) {
//     console.error("❌ Assign error:", error.message);
//     res.status(500).json({ success: false, error: error.message });
//   }
// });

// module.exports = router;






///////////////////



const express = require("express");
const router = express.Router();
const { resolveRowAndCells, appendRemark: guardAppendRemark, sendRowError } = require("../../utils/rowGuard");

const SPREADSHEET_ID = process.env.SPREADSHEET_ID;
const NBD_SHEET_NAME = "END USER LEADS FMS";
const LOGGER_SHEET_NAME = "Logger";
const NOT_INTERESTED_SHEET = "Not Interested Reasons";

const LEAD_QUAL_SPREADSHEET_ID = "17NsMDuq_woISO9CJTBh2e5BaZaKcSXkBEoEF6CNlDd0";
const LEAD_QUAL_SHEET_NAME = "FMS";
const LEAD_ASSIGN_LOGGER_SHEET = "Lead Assign Logger Sheet";

// ✅ NEW — FSR project-wise assignment (Step 1 "Done" pe)
const USER_SPREADSHEET_ID = process.env.USER_SPREADSHEET_ID; // USERS sheet wali file
const USERS_SHEET = "USERS";                                  // A = Email, H = Projects
const FSR_ASSIGN_SHEET = "FSR Lead Assignment";               // SPREADSHEET_ID wali file mein

function parseDate(dateStr) {
  if (!dateStr) return new Date(0);
  const parts = dateStr.split(/[\/\-]/);
  if (parts.length === 3) {
    if (parts[0].length === 4)
      return new Date(parts[0], parts[1] - 1, parts[2]);
    return new Date(parts[2], parts[1] - 1, parts[0]);
  }
  return new Date(dateStr);
}

function getPlannedDateTime(dateStr) {
  if (!dateStr) return "";
  if (dateStr.includes("T")) {
    const [datePart, timePart] = dateStr.split("T");
    const [year, month, day] = datePart.split("-");
    return `${day}/${month}/${year} ${timePart}:00`;
  }
  const now = new Date();
  const h = String(now.getHours()).padStart(2, "0");
  const m = String(now.getMinutes()).padStart(2, "0");
  const s = String(now.getSeconds()).padStart(2, "0");
  let fd = dateStr;
  if (dateStr.includes("-")) {
    const p = dateStr.split("-");
    if (p[0].length === 4) fd = `${p[2]}/${p[1]}/${p[0]}`;
  }
  return `${fd} ${h}:${m}:${s}`;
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

function getDoerTag(user) {
  if (!user) return null;
  if (user.role === "admin" || user.assignedModule === "all") return null;
  const emailToDoerMap = {
    "bdm1@company.com": "BDM1",
    "bdm2@company.com": "BDM2",
    "bdm6@company.com": "BDM6",
    "bdm7@company.com": "BDM7",
    "bdm15@company.com": "BDM15",
    "bdm16@company.com": "BDM16",
    "bdm17@company.com": "BDM17",
    "varun@company.com": "Varun Sir",
    "mohan@company.com": "Mohan Sir",
  };
  return emailToDoerMap[user.email?.toLowerCase()] || null;
}

// ✅ Read existing remarks from cell, prepend new remark with timestamp
async function buildAppendedRemarks(sheets, sheetName, cellRange, newRemark) {
  if (!newRemark || !String(newRemark).trim()) return null;
  let existingRemarks = "";
  try {
    const res = await sheets.spreadsheets.values.get({
      spreadsheetId: SPREADSHEET_ID,
      range: `'${sheetName}'!${cellRange}`,
    });
    existingRemarks = res.data.values?.[0]?.[0] || "";
  } catch (e) {}

  const timestamped = `${getShortTimestamp()} ${String(newRemark).trim()}`;
  if (existingRemarks.trim()) {
    return `${existingRemarks.trim()}\n${timestamped}`;
  }
  return timestamped;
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
    const timestamp = getCurrentTimestamp();
    await sheets.spreadsheets.values.append({
      spreadsheetId: SPREADSHEET_ID,
      range: `'${LOGGER_SHEET_NAME}'!A:J`,
      valueInputOption: "USER_ENTERED",
      insertDataOption: "INSERT_ROWS",
      requestBody: {
        values: [
          [
            timestamp,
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
  } catch (error) {
    console.error("❌ Logger append failed:", error.message);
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
    const timestamp = getCurrentTimestamp();
    await sheets.spreadsheets.values.append({
      spreadsheetId: SPREADSHEET_ID,
      range: `'${NOT_INTERESTED_SHEET}'!A:K`,
      valueInputOption: "USER_ENTERED",
      insertDataOption: "INSERT_ROWS",
      requestBody: {
        values: [
          [
            timestamp,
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
  } catch (error) {
    console.error("❌ Not Interested sheet append failed:", error.message);
  }
}

// ✅ NEW — Lead Assignment Logger
async function appendToLeadAssignLogger(
  sheets,
  leadInfo,
  previousDoer,
  newDoer,
  assignedBy,
  stepName = "Lead Assignment",
) {
  try {
    const ts = getCurrentTimestamp();
    await sheets.spreadsheets.values.append({
      spreadsheetId: SPREADSHEET_ID,
      range: `'${LEAD_ASSIGN_LOGGER_SHEET}'!A:H`,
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
            previousDoer || "(unassigned)",
            newDoer || "",
            assignedBy || "",
          ],
        ],
      },
    });
    console.log(
      `✅ Lead assign logged: ${previousDoer || "(unassigned)"} → ${newDoer}`,
    );
  } catch (e) {
    console.error("❌ Lead Assign Logger failed:", e.message);
  }
}

// ============================================
// ✅ FSR PROJECT-WISE ASSIGNMENT (round-robin hata diya)
// Step 1 mein lead "Done" hone par:
//  1. Lead ka project (END USER LEADS FMS → Column F) lo
//  2. USERS sheet mein dekho kis kis ke H column (Projects) mein ye project hai
//     (sirf active + assignedModule "fsr" wale users)
//  3. Un SAARE FSRs ko lead assign hoti hai — sabko Field Visit mein dikhegi
//  4. "FSR Lead Assignment" sheet mein har FSR ki ek row (same Assigned At):
//     A = FSR Email + poora lead data
//  Jo FSR site visit "Done" mark karega, AN mein usi ka code jayega.
//
// "FSR Lead Assignment" columns:
//  A Email | B Assigned At | C Unique ID | D Customer Name | E Contact
//  F Interested In | G Project | H Lead Source | I Lead Gen No | J Lead Gen Name
//  K BDM (Doer) | L Field Visit Date | M Pick & Drop | N Remarks
//  O Important Note | P Assigned By
// ============================================
// ⚡ USERS sheet ka 5 minute ka cache (ye sheet kam badalti hai).
//    Naya FSR / project jodne ke baad max 5 min mein asar dikhega.
const USERS_CACHE_TTL = 5 * 60 * 1000;
let _usersCache = { rows: null, at: 0, promise: null };

async function getUsersRowsCached(sheets) {
  const now = Date.now();
  if (_usersCache.rows && now - _usersCache.at < USERS_CACHE_TTL) return _usersCache.rows;
  if (_usersCache.promise) return _usersCache.promise; // ek saath aayi requests ek hi call share karein
  _usersCache.promise = (async () => {
    const r = await sheets.spreadsheets.values.get({
      spreadsheetId: USER_SPREADSHEET_ID,
      range: `'${USERS_SHEET}'!A2:H`,
    });
    _usersCache = { rows: r.data.values || [], at: Date.now(), promise: null };
    return _usersCache.rows;
  })();
  try {
    return await _usersCache.promise;
  } finally {
    _usersCache.promise = null;
  }
}

async function assignLeadToFSR(sheets, rowIndex, extra = {}) {
  // ⚡ 1 + 3. Lead row aur "FSR Lead Assignment" sheet ek hi batchGet mein (same file),
  //    aur saath-saath USERS sheet (cache se) — pehle ye 3 calls ek ke baad ek hoti thi
  const [batch, userRows] = await Promise.all([
    sheets.spreadsheets.values.batchGet({
      spreadsheetId: SPREADSHEET_ID,
      ranges: [
        `'${NBD_SHEET_NAME}'!A${rowIndex}:AN${rowIndex}`,
        `'${FSR_ASSIGN_SHEET}'!A2:G`,
      ],
    }),
    getUsersRowsCached(sheets),
  ]);
  const [leadRange, assignRange] = batch.data.valueRanges || [];
  const row = leadRange?.values?.[0] || [];
  const assignRows = assignRange?.values || [];
  const g = (i) => (row[i] ? String(row[i]).trim() : "");

  const uniqueId = g(1);
  const project = g(5);
  if (!uniqueId) {
    return { assigned: false, reason: "Lead row mein Unique ID nahi mili" };
  }
  if (!project) {
    return { assigned: false, reason: "Lead ka project khaali hai" };
  }
  // Naam normalize: chhota letter + extra spaces hatao ("Signature  Paradise " -> "signature paradise")
  const normProject = (s) => String(s || "").replace(/\s+/g, " ").trim().toLowerCase();
  const projectKey = normProject(project);

  // 2. USERS sheet se is project wale active FSR users
  const allUsers = userRows.map((u) => ({
    email: String(u[0] || "").trim().toLowerCase(),
    module: String(u[4] || "").trim().toLowerCase(),
    status: String(u[5] || "").trim().toLowerCase() || "active",
    // H column: comma / semicolon / slash / | / new line — kisi se bhi alag kiye projects chalenge
    projects: String(u[7] || "")
      .split(/[,;\/|\n]+/)
      .map(normProject)
      .filter(Boolean),
    rawProjects: String(u[7] || ""),
  }));

  // Jin users ke H mein ye project hai (module/status chahe kuch bhi ho)
  const projectUsers = allUsers.filter(
    (u) => u.email && u.projects.includes(projectKey),
  );
  const candidates = projectUsers
    .filter((u) => u.module === "fsr" && u.status === "active")
    .map((u) => u.email);

  if (candidates.length === 0) {
    // 🔍 Debug — kyun nahi mila, terminal mein dikhega
    console.warn(`🔍 FSR debug — lead project: "${project}"`);
    if (projectUsers.length === 0) {
      console.warn("🔍 USERS sheet mein kisi ke bhi H column mein ye project nahi hai.");
      allUsers
        .filter((u) => u.module === "fsr")
        .forEach((u) =>
          console.warn(`🔍   FSR ${u.email} → H: "${u.rawProjects}" | status: ${u.status}`),
        );
    } else {
      projectUsers.forEach((u) =>
        console.warn(
          `🔍   ${u.email} → module: "${u.module}", status: "${u.status}" (chahiye: fsr + active)`,
        ),
      );
    }
    return {
      assigned: false,
      reason: `Project "${project}" ke liye koi active FSR nahi mila (USERS sheet → H column)`,
    };
  }

  // 3. Pichhli assignments (upar batchGet se aa chuki hain) — duplicate check

  // Ye lead pehle se assign hai?
  //  - USI project ke liye assign hai → dobara mat bhejo (duplicate)
  //  - Project badal gaya hai → naye project ke FSRs ko dobara assign karo
  //    (purani row history ke liye sheet mein rehti hai)
  let existing = null;
  for (let i = assignRows.length - 1; i >= 0; i--) {
    if (String(assignRows[i][2] || "").trim() === uniqueId) {
      existing = assignRows[i]; // sabse aakhri (latest) assignment
      break;
    }
  }
  if (existing && normProject(existing[6]) === projectKey) {
    return {
      assigned: false,
      skipped: true,
      email: String(existing[0] || "").trim(),
      reason: `Lead ${uniqueId} pehle se ${existing[0]} ko isi project (${project}) ke liye assign hai`,
    };
  }
  if (existing) {
    console.log(
      `🔄 Project badla: ${uniqueId} "${existing[6]}" → "${project}" — naye project ke FSR ko assign kar rahe hain`,
    );
  }

  // 4. Project ke SAARE FSRs ko assign karo — har FSR ki ek row, sabka same timestamp
  //    (pehle yahan round-robin se sirf 1 FSR chuna jaata tha)
  const assignedAt = getCurrentTimestamp();
  const leadCols = [
    uniqueId,                                          // C Unique ID
    g(2),                                              // D Customer Name
    g(3),                                              // E Contact
    g(4),                                              // F Interested In
    project,                                           // G Project
    g(6),                                              // H Lead Source
    g(7),                                              // I Lead Gen No
    g(8),                                              // J Lead Gen Name
    g(38),                                             // K BDM (Doer)
    extra.fieldVisitDate ? getPlannedDateTime(extra.fieldVisitDate) : "", // L
    extra.pickAndDrop || g(18),                        // M Pick & Drop
    extra.remarks || "",                               // N Remarks
    g(10),                                             // O Important Note
    extra.assignedBy || "",                            // P Assigned By
  ];

  await sheets.spreadsheets.values.append({
    spreadsheetId: SPREADSHEET_ID,
    range: `'${FSR_ASSIGN_SHEET}'!A:P`,
    valueInputOption: "USER_ENTERED",
    insertDataOption: "INSERT_ROWS",
    requestBody: {
      values: candidates.map((email) => [email, assignedAt, ...leadCols]), // A Email, B Assigned At
    },
  });

  console.log(
    `✅ FSR assigned: ${uniqueId} (${project}) → ${candidates.join(", ")} [${candidates.length} FSR]`,
  );
  return { assigned: true, emails: candidates, email: candidates.join(", "), project };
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
      const importantNote = row[10] ? row[10].trim() : "";
      const status = row[14] ? row[14].trim() : "";
      // ✅ Planned Date: Q column (16) primary, M column (12) fallback
      const plannedDate =
        (row[16] ? row[16].trim() : "") || (row[12] ? row[12].trim() : "");
      const actualDate = row[13] ? row[13].trim() : "";
      const followUpCountStr = row[17] ? row[17].trim() : "0";
      const pickAndDrop = row[18] ? row[18].trim() : "No";
      const oldRemarkL = row[11] ? row[11].trim() : "";
      const latestRemarkT = row[19] ? row[19].trim() : "";
      const doer = row[38] ? row[38].trim() : "";
      const countVal = parseInt(followUpCountStr) || 0;
      let finalRemarkToDisplay = countVal === 0 ? oldRemarkL : latestRemarkT;

      if (
        status === "" ||
        status === "No conversation" ||
        status === "Next Follow Up"
      ) {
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
          importantNote,
          pickAndDrop,
          plannedDate,
          actualDate,
          status: status || "Pending",
          followUpCount: countVal,
          remarks: finalRemarkToDisplay,
          oldRemarks: oldRemarkL,
          doer,
        });
      }
    });
    return filteredLeads;
  } catch (error) {
    throw error;
  }
}

router.get("/nbdin", async (req, res) => {
  try {
    const leads = await getFilteredLeads(req.sheets, req.user);
    leads.sort((a, b) => parseDate(a.plannedDate) - parseDate(b.plannedDate));
    res.json({ success: true, data: leads, total: leads.length });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: "Failed to fetch leads",
      message: error.message,
    });
  }
});

router.post("/nbdin/update", async (req, res) => {
  try {
    let {
      rowIndex,
      status,
      fieldVisitDate,
      nextFollowUpDate,
      currentFollowUpCount,
      remarks,
      pickAndDrop,
      notInterestedReason,
      leadInfo,
    } = req.body;
    if (!rowIndex || !status)
      return res
        .status(400)
        .json({ success: false, error: "Missing required fields" });

    // ✅ Row Guard — rowIndex ki row ka Unique ID check (row khiski ho to sahi row dhundho)
    //    T (purane remarks) bhi isi call mein — pehle alag call hoti thi
    const guard = await resolveRowAndCells(req.sheets, SPREADSHEET_ID, NBD_SHEET_NAME, rowIndex, leadInfo?.uniqueId, ["T"]);
    rowIndex = guard.rowIndex;

    const timestamp = new Date()
      .toLocaleString("en-IN", { timeZone: "Asia/Kolkata", hour12: false })
      .replace(",", "");
    const newFollowUpCount = (parseInt(currentFollowUpCount) || 0) + 1;
    const updates = [];

    if (
      (status === "No conversation" || status === "Next Follow Up") &&
      nextFollowUpDate
    ) {
      // ✅ Write to Q column (index 16) only — M column not touched (REF error)
      updates.push({
        range: `'${NBD_SHEET_NAME}'!Q${rowIndex}`,
        values: [[getPlannedDateTime(nextFollowUpDate)]],
      });
    }
    updates.push({
      range: `'${NBD_SHEET_NAME}'!N${rowIndex}`,
      values: [[timestamp]],
    });
    updates.push({
      range: `'${NBD_SHEET_NAME}'!O${rowIndex}`,
      values: [[status]],
    });
    if (fieldVisitDate)
      updates.push({
        range: `'${NBD_SHEET_NAME}'!P${rowIndex}`,
        values: [[fieldVisitDate]],
      });
    // ✅ Removed duplicate Q write — already handled above
    updates.push({
      range: `'${NBD_SHEET_NAME}'!R${rowIndex}`,
      values: [[newFollowUpCount.toString()]],
    });
    if (pickAndDrop)
      updates.push({
        range: `'${NBD_SHEET_NAME}'!S${rowIndex}`,
        values: [[pickAndDrop]],
      });

    // ✅ Remarks — APPEND with timestamp (new on top of old)
    if (remarks && String(remarks).trim() !== "") {
      const appendedRemarks = guardAppendRemark(guard.cells.T, remarks);
      if (appendedRemarks) {
        updates.push({
          range: `'${NBD_SHEET_NAME}'!T${rowIndex}`,
          values: [[appendedRemarks]],
        });
      }
    }

    await req.sheets.spreadsheets.values.batchUpdate({
      spreadsheetId: SPREADSHEET_ID,
      requestBody: { valueInputOption: "USER_ENTERED", data: updates },
    });

    // ⚡ Logger + Not Interested + FSR assignment — teeno ek saath (pehle ek ke baad ek).
    //    Teeno apni error khud sambhalte hain, isliye ek fail ho to baaki chalte rehte hain.
    const sideWrites = [];

    // ✅ HAR status change pe Logger
    if (leadInfo)
      sideWrites.push(
        appendToLogger(
          req.sheets,
          leadInfo,
          "Step 1 - Follow Up",
          status,
          remarks || "",
          req.user?.email,
        ),
      );
    if (status === "Not Interested" && leadInfo)
      sideWrites.push(
        appendToNotInterestedSheet(
          req.sheets,
          leadInfo,
          "Step 1 - Follow Up",
          notInterestedReason || "",
          req.user?.email,
        ),
      );

    // ✅ "Done" pe lead project ke saare FSRs ko assign hoti hai
    // (assignment fail ho to bhi Done update ho chuka hai — sirf log + response mein batao)
    let fsrAssignment = null;
    if (status === "Done") {
      sideWrites.push(
        assignLeadToFSR(req.sheets, rowIndex, {
          fieldVisitDate,
          pickAndDrop,
          remarks,
          assignedBy: req.user?.email || "",
        })
          .then((r) => {
            fsrAssignment = r;
            if (!r.assigned) console.warn("⚠️ FSR assignment skipped:", r.reason);
          })
          .catch((e) => {
            console.error("❌ FSR assignment failed:", e.message);
            fsrAssignment = { assigned: false, reason: e.message };
          }),
      );
    }

    await Promise.all(sideWrites);

    res.json({
      success: true,
      message: "NBD Lead updated successfully",
      fsrAssignment, // ✅ NEW — { assigned, email, reason }
    });
  } catch (error) {
    if (sendRowError(res, error)) return;
    res.status(500).json({ success: false, error: error.message });
  }
});

router.post("/nbdin/assign", async (req, res) => {
  try {
    const { uniqueId, assignTo } = req.body;
    if (!uniqueId || !assignTo)
      return res.status(400).json({ success: false, error: "Missing fields" });

    // ✅ Varun Sir and Mohan Sir added to allowed list
    if (!["BDM1", "BDM2", "BDM6", "BDM7","BDM15", "BDM17", "Varun Sir", "Mohan Sir"].includes(assignTo))
      return res
        .status(400)
        .json({ success: false, error: "Invalid assignTo" });

    // ✅ Step 1 — Find row in Lead Qualification Sheet
    const response = await req.sheets.spreadsheets.values.get({
      spreadsheetId: LEAD_QUAL_SPREADSHEET_ID,
      range: `'${LEAD_QUAL_SHEET_NAME}'!A:V`,
    });
    const rows = response.data.values || [];
    let targetRowIndex = -1;
    let previousDoer = "";
    let leadRow = null;

    for (let i = 0; i < rows.length; i++) {
      if ((rows[i][1] || "").trim() === uniqueId) {
        targetRowIndex = i + 1;
        leadRow = rows[i];
        previousDoer = (rows[i][21] || "").trim(); // Col V = previous doer
        break;
      }
    }

    if (targetRowIndex === -1)
      return res
        .status(404)
        .json({ success: false, error: `Lead "${uniqueId}" not found` });

    // ✅ Step 2 — Skip if no actual change (avoid duplicate logs)
    if (previousDoer === assignTo) {
      return res.json({
        success: true,
        message: `No change — already assigned to ${assignTo}`,
        skipped: true,
      });
    }

    // ✅ Step 3 — Update Col V in Lead Qualification Sheet
    await req.sheets.spreadsheets.values.update({
      spreadsheetId: LEAD_QUAL_SPREADSHEET_ID,
      range: `'${LEAD_QUAL_SHEET_NAME}'!V${targetRowIndex}`,
      valueInputOption: "USER_ENTERED",
      requestBody: { values: [[assignTo]] },
    });

    // ✅ Step 4 — Build leadInfo from the row we already fetched
    const leadInfo = {
      uniqueId: leadRow[1] || uniqueId,
      customerName: leadRow[2] || "",
      customerContact: leadRow[3] || "",
    };

    // ✅ Step 5 — Append to Lead Assign Logger Sheet
    await appendToLeadAssignLogger(
      req.sheets,
      leadInfo,
      previousDoer,
      assignTo,
      req.user?.email,
    );

    res.json({
      success: true,
      message: `Lead ${uniqueId} assigned to ${assignTo}`,
      previousDoer: previousDoer || "(unassigned)",
      newDoer: assignTo,
    });
  } catch (error) {
    console.error("❌ Assign error:", error.message);
    res.status(500).json({ success: false, error: error.message });
  }
});

module.exports = router;