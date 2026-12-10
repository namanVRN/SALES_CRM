const express = require("express");
const router = express.Router();
const {
  buildTeams,
  buildFsrAssignments,
  collectPending,
  STAGE_LIST,
} = require("../../services/pcPendingService");

const SPREADSHEET_ID = process.env.SPREADSHEET_ID;
const USER_SPREADSHEET_ID = process.env.USER_SPREADSHEET_ID;
const NBD_SHEET_NAME = "END USER LEADS FMS";
const CP_SHEET_NAME = "Channel Partner Lead FMS";
const FSR_ASSIGN_SHEET = "FSR Lead Assignment";
const USERS_SHEET = "USERS";
// NBD Lead Qualification — same ID jo nbdinRoutes.js use karta hai (env se badal sakte hain)
const NBD_LQ_SPREADSHEET_ID =
  process.env.LEAD_QUAL_SPREADSHEET_ID || "17NsMDuq_woISO9CJTBh2e5BaZaKcSXkBEoEF6CNlDd0";
const NBD_LQ_SHEET = "FMS";

// CP Lead Qualification — Apps Script "Channel Partner FMS" tab isi Lead Qualification file mein banata hai,
// isliye env na ho to wahi file
const CP_LQ_SPREADSHEET_ID = process.env.CP_LEAD_FORM_SPREADSHEET_ID || NBD_LQ_SPREADSHEET_ID;
const CP_LQ_SHEET = "Channel Partner FMS";

// Lead Qualification sheets alag file mein hain — fail ho to baaki page phir bhi chale
async function readOptionalSheet(sheets, spreadsheetId, sheetName, label) {
  if (!spreadsheetId) return { rows: [], warning: `${label}: spreadsheet ID not set` };
  try {
    const resp = await sheets.spreadsheets.values.get({
      spreadsheetId,
      range: `'${sheetName}'!A8:V`,
    });
    return { rows: resp.data.values || [] };
  } catch (e) {
    console.error(`❌ PC: ${label} read failed:`, e.message);
    return { rows: [], warning: `Could not read ${label} sheet` };
  }
}

// Sirf PC aur Admin
const onlyPcOrAdmin = (req, res, next) => {
  const { role, assignedModule } = req.user || {};
  if (role === "pc" || role === "admin" || assignedModule === "all") return next();
  return res.status(403).json({ success: false, message: "Access denied" });
};

// ============================================
// GET /api/pc/pending
// -> { teams: { bdm: [{code,name}], fsr: [...] }, stages: [...], data: [...] }
//    data[i].source = "NBD" (BDM/FSR) ya "CP" (CP Team)
// ============================================
router.get("/pending", onlyPcOrAdmin, async (req, res) => {
  try {
    // NBD leads + CP leads + FSR assignment ek hi call mein (same file), USERS alag file mein
    const [leadsResp, usersResp, cpLq, nbdLq] = await Promise.all([
      req.sheets.spreadsheets.values.batchGet({
        spreadsheetId: SPREADSHEET_ID,
        ranges: [
          `'${NBD_SHEET_NAME}'!A8:AN`,
          `'${CP_SHEET_NAME}'!A8:AN`,
          `'${FSR_ASSIGN_SHEET}'!A2:G`,
        ],
      }),
      req.sheets.spreadsheets.values.get({
        spreadsheetId: USER_SPREADSHEET_ID,
        range: `'${USERS_SHEET}'!A2:H`,
      }),
      readOptionalSheet(req.sheets, CP_LQ_SPREADSHEET_ID, CP_LQ_SHEET, "CP Lead Qualification"),
      readOptionalSheet(req.sheets, NBD_LQ_SPREADSHEET_ID, NBD_LQ_SHEET, "NBD Lead Qualification"),
    ]);

    const [nbdRows, cpRows, assignRows] = leadsResp.data.valueRanges.map((v) => v.values || []);
    const teams = buildTeams(usersResp.data.values || []);
    const fsrAssign = buildFsrAssignments(assignRows);
    const data = collectPending(nbdRows, cpRows, { teams, fsrAssign }, new Date(), cpLq.rows, nbdLq.rows);

    const strip = (list) => list.map(({ code, name }) => ({ code, name }));
    res.json({
      success: true,
      generatedAt: new Date().toISOString(),
      teams: { bdm: strip(teams.bdm), fsr: strip(teams.fsr) },
      stages: STAGE_LIST,
      data,
      total: data.length,
      warnings: [cpLq.warning, nbdLq.warning].filter(Boolean),
    });
  } catch (error) {
    console.error("❌ PC pending error:", error.message);
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;