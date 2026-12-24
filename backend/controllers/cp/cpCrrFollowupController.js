const { getCurrentTimestamp } = require("../../utils/dateUtils");

const SPREADSHEET_ID =
  process.env.CP_CRR_FOLLOWUP_SPREADSHEET_ID ||
  "1HHC6pRokxdGEH3xF0ppBHBpd9cn6OvL750kQpQnzySU";

const GET_SHEET_NAME = "Master";
const POST_SHEET_NAME = "Consolidated"; // ✅ Aapki sheet ka naam
const DATA_START_ROW = 2;

// Helper: Timestamp format (DD/MM/YYYY HH:mm:ss) — INDIA time
// (Vercel server UTC pe chalta hai; pehle ye 5:30 ghante peeche likhta tha)
function getFormattedTimestamp() {
  const now = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
  const p = (n) => String(n).padStart(2, "0");
  return `${p(now.getUTCDate())}/${p(now.getUTCMonth() + 1)}/${now.getUTCFullYear()} ${p(now.getUTCHours())}:${p(now.getUTCMinutes())}:${p(now.getUTCSeconds())}`;
}

// ==========================================
// GET — Fetch pending followups from Master
// ==========================================
const getCrrFollowupList = async (req, res) => {
  try {
    const response = await req.sheets.spreadsheets.values.get({
      spreadsheetId: SPREADSHEET_ID,
      range: `${GET_SHEET_NAME}!A${DATA_START_ROW}:M`,
      valueRenderOption: "FORMATTED_VALUE",
    });

    const rows = response.data.values || [];
    const list = [];

    rows.forEach((row, idx) => {
      const doer = (row[0] || "").toString().trim();
      const taskId = (row[3] || "").toString().trim();
      const freq = (row[4] || "").toString().trim();
      const channelPartner = (row[5] || "").toString().trim();
      const planned = (row[6] || "").toString().trim();
      const colH = (row[7] || "").toString().trim();
      const status = (row[8] || "Pending").toString().trim();
      const phoneNumber = (row[12] || "").toString().trim();

      // Filter: Column G me data ho AND Column H khali ho
      if (planned !== "" && colH === "") {
        list.push({
          rowNumber: DATA_START_ROW + idx,
          taskId,
          doer,
          planned,
          channelPartner,
          freq,
          phoneNumber,
          status: status || "Pending",
        });
      }
    });

    res.json({
      success: true,
      pendingCount: list.length,
      data: list,
    });
  } catch (err) {
    console.error("❌ CRR Followup GET Error:", err.message);
    res.status(500).json({ success: false, message: err.message });
  }
};

// ==========================================
// POST — Process Done Action
// ==========================================
const markCrrFollowupDone = async (req, res) => {
  try {
    const { taskId, rowNumber, channelPartner, remark, leadDetails } = req.body;

    if (!taskId) {
      return res
        .status(400)
        .json({ success: false, message: "taskId is required" });
    }
    const wantId = taskId.toString().trim();
    const timestamp = getFormattedTimestamp();
    const status = "Done";

    // ----------------------------------------------------
    // STEP 1: Master mein SAHI row dhundho (likhne se pehle)
    //   - list ne jo row bheji (rowNumber), uska Task ID match ho aur H khaali ho → wahi
    //   - warna us Task ID ki pehli row jiska H khaali hai (pending)
    //   Pehle: Task ID ki PEHLI row update hoti thi — ek ID kai rows mein ho to
    //   purani (pehle se Done) row pe lag jaata tha aur dikhne wali lead Pending rehti thi.
    // ----------------------------------------------------
    const masterRes = await req.sheets.spreadsheets.values.get({
      spreadsheetId: SPREADSHEET_ID,
      range: `${GET_SHEET_NAME}!A1:H`,
    });
    const masterRows = masterRes.data.values || [];
    const idAt = (r) => String(masterRows[r - 1]?.[3] ?? "").trim(); // D
    const hAt = (r) => String(masterRows[r - 1]?.[7] ?? "").trim();  // H

    let matchedRow = -1;
    const rn = parseInt(rowNumber, 10);
    if (rn >= DATA_START_ROW && idAt(rn) === wantId && hAt(rn) === "") {
      matchedRow = rn;
    } else {
      for (let r = DATA_START_ROW; r <= masterRows.length; r++) {
        if (idAt(r) === wantId && hAt(r) === "") { matchedRow = r; break; }
      }
    }

    if (matchedRow === -1) {
      // Kuch nahi likha — Consolidated mein bhi faltu entry nahi banegi
      return res.status(409).json({
        success: false,
        message: `Task ${wantId} pehle hi Done ho chuka hai ya Master sheet mein nahi mila. Refresh karke dekhiye.`,
      });
    }

    // ----------------------------------------------------
    // STEP 2: Consolidated mein nayi row (append) + Master H, I — dono ek saath
    //   Pehle: "aakhri row number" gin ke likhte the. Sheet ki rows bhar jaayein to
    //   "exceeds grid limits" error aata tha, aur do log ek saath Done karein to
    //   dono ek hi row pe likhte the. append khud nayi row jodta hai.
    // ----------------------------------------------------
    await Promise.all([
      req.sheets.spreadsheets.values.append({
        spreadsheetId: SPREADSHEET_ID,
        range: `'${POST_SHEET_NAME}'!A:F`,
        valueInputOption: "USER_ENTERED",
        insertDataOption: "INSERT_ROWS",
        requestBody: {
          values: [[wantId, timestamp, remark || "", leadDetails || "", status, channelPartner || ""]],
        },
      }),
      req.sheets.spreadsheets.values.update({
        spreadsheetId: SPREADSHEET_ID,
        range: `${GET_SHEET_NAME}!H${matchedRow}:I${matchedRow}`,
        valueInputOption: "USER_ENTERED",
        requestBody: { values: [[timestamp, status]] },
      }),
    ]);

    res.json({ success: true, message: "Task marked as Done successfully!" });
  } catch (err) {
    console.error("❌ CRR Followup POST Error:", err.message);
    res.status(500).json({ success: false, message: err.message });
  }
};

module.exports = {
  getCrrFollowupList,
  markCrrFollowupDone,
};