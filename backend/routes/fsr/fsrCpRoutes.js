// ============================================
// FSR → CP Followup + CP Meeting
// Sheet: SPREADSHEET_ID → "Channel Partner Lead FMS" (header Row 7, data Row 8 se)
//
//   A–L   : TimeStamp | Unique ID | Customer Name | Customer Contact | Interested In |
//           Project Selection | Lead Source | Lead Gen Number | Lead Gen Name |
//           Site visit date | Important Note | Remark of Qualification
//   AA–AG : CP Followup → Planned | Actual | Status | Deal Meeting date |
//           Next FollowUP Date | FollowUP Count | Remarks
//   AH–AL : CP Meeting  → Planned | Actual | Status | Time Delay | Remarks
//   AN    : Project Experts (jaise "BDM9") → login FSR ko sirf apni leads
//           (admin / assignedModule "all" ko sab). Customer ka number nahi bhejte.
//
// Ye wahi columns hain jo CP Step 3 (After Field Visit) aur CP Step 4 (Meeting)
// update karte hain — logic bhi wahi hai, bas Can/Cannot Contact ka filter nahi:
// FSR ko dono tarah ki leads ek hi list mein dikhti hain.
// ============================================
const express = require("express");
const router = express.Router();
const { uploadFileToDrive } = require("../../services/googleDriveService");

const SPREADSHEET_ID = process.env.SPREADSHEET_ID;
const CP_SHEET_NAME = "Channel Partner Lead FMS";
const NOT_INTERESTED_SHEET = "Not Interested Reasons";

// ============================================
// HELPERS
// ============================================

// IST time (Vercel server UTC mein chalta hai, isliye +5:30 khud jodte hain)
function nowIST() {
  return new Date(Date.now() + 5.5 * 60 * 60 * 1000);
}

function getCurrentTimestamp() {
  const n = nowIST();
  const p = (x) => String(x).padStart(2, "0");
  return `${p(n.getUTCDate())}/${p(n.getUTCMonth() + 1)}/${n.getUTCFullYear()} ${p(
    n.getUTCHours(),
  )}:${p(n.getUTCMinutes())}:${p(n.getUTCSeconds())}`;
}

// "2026-12-20T10:30" (datetime-local) → "20/12/2026 10:30:00"
// "2026-12-20" (date)                → "20/12/2026 <abhi ka time>"
function toSheetDateTime(dateStr) {
  if (!dateStr) return "";
  const s = String(dateStr).trim();
  if (s.includes("T")) {
    const [d, t] = s.split("T");
    const [y, m, day] = d.split("-");
    const time = t.length === 5 ? `${t}:00` : t.slice(0, 8);
    return `${day}/${m}/${y} ${time}`;
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    const [y, m, day] = s.split("-");
    const time = getCurrentTimestamp().split(" ")[1];
    return `${day}/${m}/${y} ${time}`;
  }
  return s; // pehle se DD/MM/YYYY ho to waisa hi
}

function parseSheetDate(d) {
  if (!d) return 0;
  const p = String(d).split(/[\/ :]/);
  if (p.length < 3) return 0;
  return new Date(p[2], p[1] - 1, p[0], p[3] || 0, p[4] || 0).getTime() || 0;
}

const g = (row, i) => (row[i] ? String(row[i]).trim() : "");

function baseLead(row, index) {
  return {
    rowIndex: index + 8,
    sheetName: CP_SHEET_NAME,
    timestamp: g(row, 0),         // A
    uniqueId: g(row, 1),          // B
    customerName: g(row, 2),      // C
    interestedIn: g(row, 4),      // E
    projectSelection: g(row, 5),  // F
    leadSource: g(row, 6),        // G
    leadGenNumber: g(row, 7),     // H
    leadGenName: g(row, 8),       // I
    siteVisitDate: g(row, 9),     // J
    importantNote: g(row, 10),    // K
    oldRemarks: g(row, 11),       // L (Remark of Qualification)
    canContact: g(row, 38),       // AM
    projectExpert: g(row, 39),    // AN
  };
}

async function readRows(sheets) {
  const response = await sheets.spreadsheets.values.get({
    spreadsheetId: SPREADSHEET_ID,
    range: `'${CP_SHEET_NAME}'!A8:AN`,
  });
  return response.data.values || [];
}

// ✅ Admin / "all" module → sab leads
function canSeeAll(user) {
  const mod = String(user?.assignedModule || "").trim().toLowerCase();
  return user?.role === "admin" || mod === "all";
}

// Login FSR ka code: "bdm9@company.com" → "BDM9" (AN column mein yahi likha hota hai)
function userCode(user) {
  return String(user?.email || "").split("@")[0].trim().toUpperCase();
}

// Lead is user ko dikhni chahiye? AN (Project Experts) == login user ka code
function isMyLead(row, user) {
  if (canSeeAll(user)) return true;
  const code = userCode(user);
  return !!code && g(row, 39).toUpperCase() === code;
}

// Update se pehle: ye row isi FSR ki hai? (admin ko chhoot)
async function ownsRow(req, rowIndex) {
  if (canSeeAll(req.user)) return true;
  const r = await req.sheets.spreadsheets.values.get({
    spreadsheetId: SPREADSHEET_ID,
    range: `'${CP_SHEET_NAME}'!AN${rowIndex}`,
  });
  const an = String(r.data.values?.[0]?.[0] || "").trim().toUpperCase();
  return !!an && an === userCode(req.user);
}

// Login user (protect middleware se req.user aata hai)
async function appendToNotInterestedSheet(req, rowIndex, stepName, reason, proofFile) {
  try {
    const leadRes = await req.sheets.spreadsheets.values.get({
      spreadsheetId: SPREADSHEET_ID,
      range: `'${CP_SHEET_NAME}'!A${rowIndex}:G${rowIndex}`,
    });
    const r = leadRes.data.values?.[0] || [];

    let fileLink = "";
    if (proofFile && proofFile.data) {
      try {
        const buffer = Buffer.from(proofFile.data, "base64");
        const safeName = String(proofFile.name || "file").replace(/[^\w.\-]/g, "_");
        fileLink = await uploadFileToDrive(
          buffer,
          `NI_${r[1] || "lead"}_${Date.now()}_${safeName}`,
          proofFile.mimeType,
        );
      } catch (e) {
        console.error("❌ NI file Drive upload failed:", e.message);
      }
    }

    await req.sheets.spreadsheets.values.append({
      spreadsheetId: SPREADSHEET_ID,
      range: `'${NOT_INTERESTED_SHEET}'!A:L`,
      valueInputOption: "USER_ENTERED",
      insertDataOption: "INSERT_ROWS",
      requestBody: {
        values: [
          [
            getCurrentTimestamp(),
            stepName,
            r[1] || "",
            r[2] || "",
            r[3] || "",
            r[4] || "",
            r[5] || "",
            r[6] || "",
            req.user?.name || "",
            reason || "",
            req.user?.email || "",
            fileLink,
          ],
        ],
      },
    });
  } catch (error) {
    console.error("❌ FSR CP Not Interested sheet append failed:", error.message);
  }
}

// ============================================
// CP FOLLOWUP (AA–AG)
// ============================================

// GET /api/fsr-cp/followup/list
router.get("/followup/list", async (req, res) => {
  try {
    const rows = await readRows(req.sheets);
    const leads = [];

    rows.forEach((row, index) => {
      if (!isMyLead(row, req.user)) return; // ✅ AN filter
      const plannedDate = g(row, 26); // AA
      const actualDate = g(row, 27);  // AB
      const status = g(row, 28);      // AC

      const show =
        (plannedDate && !actualDate) ||
        status === "No conversation" ||
        status === "Next Follow Up";
      if (!show) return;

      const previousRemarks = g(row, 19);  // T
      const latestOldRemarks = g(row, 24); // Y
      const currentRemarks = g(row, 32);   // AG
      const base = baseLead(row, index);

      leads.push({
        ...base,
        plannedDate,
        actualDate,
        status: status || "Pending",
        dealMeetingDate: g(row, 29),       // AD
        nextFollowUpDate: g(row, 30),      // AE
        followUpCount: g(row, 31) || "0",  // AF
        remarks: currentRemarks || latestOldRemarks || previousRemarks || base.oldRemarks,
        previousRemarks,
        previousRemarksDate: g(row, 13),   // N
        latestOldRemarks,
        latestOldRemarksDate: g(row, 21),  // V
      });
    });

    leads.sort((a, b) => parseSheetDate(a.plannedDate) - parseSheetDate(b.plannedDate));
    res.json({ success: true, data: leads, total: leads.length });
  } catch (error) {
    console.error("❌ FSR CP Followup list error:", error.message);
    res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/fsr-cp/followup/update
router.post("/followup/update", async (req, res) => {
  try {
    const { rowIndex, status, remarks, rescheduleDate, dealMeetingDate } = req.body;
    if (!rowIndex) {
      return res.status(400).json({ success: false, error: "Missing rowIndex" });
    }
    if (!(await ownsRow(req, rowIndex))) {
      return res.status(403).json({ success: false, error: "Ye lead aapko assign nahi hai" });
    }

    // FollowUP Count (AF) +1
    let currentCount = 0;
    try {
      const c = await req.sheets.spreadsheets.values.get({
        spreadsheetId: SPREADSHEET_ID,
        range: `'${CP_SHEET_NAME}'!AF${rowIndex}`,
      });
      currentCount = parseInt(c.data.values?.[0]?.[0]) || 0;
    } catch (e) {
      console.warn("Could not read AF count:", e.message);
    }
    const newCount = currentCount + 1;

    const updates = [
      { range: `'${CP_SHEET_NAME}'!AF${rowIndex}`, values: [[newCount]] },
    ];

    if (remarks && String(remarks).trim()) {
      updates.push({
        range: `'${CP_SHEET_NAME}'!AG${rowIndex}`,
        values: [[String(remarks).trim()]],
      });
    }

    const isReschedule =
      rescheduleDate &&
      String(rescheduleDate).trim() !== "" &&
      ["No conversation", "Next Follow Up"].includes(status || "");

    if (isReschedule) {
      // Agli date → Planned (AA) + Next FollowUP Date (AE), Actual khaali rehta hai
      const formatted = toSheetDateTime(rescheduleDate);
      updates.push({ range: `'${CP_SHEET_NAME}'!AA${rowIndex}`, values: [[formatted]] });
      updates.push({ range: `'${CP_SHEET_NAME}'!AE${rowIndex}`, values: [[formatted]] });
      updates.push({ range: `'${CP_SHEET_NAME}'!AC${rowIndex}`, values: [[status]] });
    } else {
      // Done / Not Interested wagairah → Actual (AB) + Status (AC)
      updates.push({ range: `'${CP_SHEET_NAME}'!AB${rowIndex}`, values: [[getCurrentTimestamp()]] });
      updates.push({ range: `'${CP_SHEET_NAME}'!AC${rowIndex}`, values: [[status || "Done"]] });
      if (dealMeetingDate) {
        updates.push({
          range: `'${CP_SHEET_NAME}'!AD${rowIndex}`,
          values: [[toSheetDateTime(dealMeetingDate)]],
        });
      }
    }

    await req.sheets.spreadsheets.values.batchUpdate({
      spreadsheetId: SPREADSHEET_ID,
      requestBody: { valueInputOption: "USER_ENTERED", data: updates },
    });

    if (status === "Not Interested") {
      await appendToNotInterestedSheet(
        req,
        rowIndex,
        "FSR - CP Followup",
        req.body.notInterestedReason || remarks,
        req.body.proofFile,
      );
    }

    console.log(`✅ FSR CP Followup updated: row ${rowIndex} → ${status} by ${req.user?.email}`);
    res.json({ success: true, message: "Updated successfully", newFollowUpCount: newCount });
  } catch (error) {
    console.error("❌ FSR CP Followup update failed:", error.message);
    res.status(500).json({ success: false, error: error.message });
  }
});

// ============================================
// CP MEETING (AH–AL)
// ============================================

// GET /api/fsr-cp/meeting/list
router.get("/meeting/list", async (req, res) => {
  try {
    const rows = await readRows(req.sheets);
    const leads = [];

    rows.forEach((row, index) => {
      if (!isMyLead(row, req.user)) return; // ✅ AN filter
      const plannedDate = g(row, 33); // AH
      let status = g(row, 35);        // AJ

      const show = plannedDate && (!status || status.toLowerCase() === "rescheduled");
      if (!show) return;

      const base = baseLead(row, index);
      const previousRemarks = g(row, 19);  // T
      const latestOldRemarks = g(row, 24); // Y
      const recentRemarks = g(row, 32);    // AG
      const currentRemarks = g(row, 37);   // AL

      leads.push({
        ...base,
        plannedDate,
        actualDate: g(row, 34),            // AI
        status: status || "Pending",
        timeDelay: g(row, 36),             // AK
        dealMeetingDate: g(row, 29),       // AD
        remarks:
          currentRemarks || recentRemarks || latestOldRemarks || previousRemarks || base.oldRemarks,
        previousRemarks,
        previousRemarksDate: g(row, 13),   // N
        latestOldRemarks,
        latestOldRemarksDate: g(row, 21),  // V
        recentRemarks,
        recentRemarksDate: g(row, 27),     // AB
      });
    });

    leads.sort((a, b) => parseSheetDate(a.plannedDate) - parseSheetDate(b.plannedDate));
    res.json({ success: true, data: leads, total: leads.length });
  } catch (error) {
    console.error("❌ FSR CP Meeting list error:", error.message);
    res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/fsr-cp/meeting/update
router.post("/meeting/update", async (req, res) => {
  try {
    const { rowIndex, status, rescheduleDate, remarks } = req.body;
    if (!rowIndex) {
      return res.status(400).json({ success: false, error: "Missing rowIndex" });
    }
    if (!(await ownsRow(req, rowIndex))) {
      return res.status(403).json({ success: false, error: "Ye lead aapko assign nahi hai" });
    }

    const timestamp = getCurrentTimestamp();
    const updates = [];

    // Followup count — CP Step 4 jaisa hi Z column mein +1
    let currentCount = 0;
    try {
      const c = await req.sheets.spreadsheets.values.get({
        spreadsheetId: SPREADSHEET_ID,
        range: `'${CP_SHEET_NAME}'!Z${rowIndex}`,
      });
      currentCount = parseInt(String(c.data.values?.[0]?.[0] || "").trim(), 10) || 0;
    } catch (e) {
      console.warn("Could not read Z count:", e.message);
    }
    const newFollowupCount = currentCount + 1;
    updates.push({ range: `'${CP_SHEET_NAME}'!Z${rowIndex}`, values: [[newFollowupCount]] });

    const closingStatuses = ["Not Interested", "Negotiation Failed", "Deal Not Done"];

    if (rescheduleDate && String(rescheduleDate).trim() !== "") {
      // Reschedule → naya Planned (AH), Status "Rescheduled"
      updates.push({
        range: `'${CP_SHEET_NAME}'!AH${rowIndex}`,
        values: [[toSheetDateTime(rescheduleDate)]],
      });
      updates.push({ range: `'${CP_SHEET_NAME}'!AJ${rowIndex}`, values: [["Rescheduled"]] });
    } else if (closingStatuses.includes(status)) {
      updates.push({ range: `'${CP_SHEET_NAME}'!AI${rowIndex}`, values: [[timestamp]] });
      updates.push({ range: `'${CP_SHEET_NAME}'!AJ${rowIndex}`, values: [[status]] });
      updates.push({ range: `'${CP_SHEET_NAME}'!AH${rowIndex}`, values: [[""]] });
    } else {
      updates.push({ range: `'${CP_SHEET_NAME}'!AI${rowIndex}`, values: [[timestamp]] });
      updates.push({ range: `'${CP_SHEET_NAME}'!AJ${rowIndex}`, values: [[status || "Done"]] });
    }

    if (remarks && String(remarks).trim() !== "") {
      updates.push({
        range: `'${CP_SHEET_NAME}'!AL${rowIndex}`,
        values: [[String(remarks).trim()]],
      });
    }

    await req.sheets.spreadsheets.values.batchUpdate({
      spreadsheetId: SPREADSHEET_ID,
      requestBody: { valueInputOption: "USER_ENTERED", data: updates },
    });

    if (status === "Not Interested") {
      await appendToNotInterestedSheet(
        req,
        rowIndex,
        "FSR - CP Meeting",
        req.body.notInterestedReason || remarks,
        req.body.proofFile,
      );
    }

    console.log(`✅ FSR CP Meeting updated: row ${rowIndex} → ${status || "Rescheduled"} by ${req.user?.email}`);
    res.json({
      success: true,
      message: rescheduleDate
        ? "Rescheduled Successfully"
        : closingStatuses.includes(status)
          ? "Marked as " + status
          : "Updated Successfully",
      newFollowupCount,
    });
  } catch (error) {
    console.error("❌ FSR CP Meeting update failed:", error.message);
    res.status(500).json({ success: false, error: error.message });
  }
});

module.exports = router;
