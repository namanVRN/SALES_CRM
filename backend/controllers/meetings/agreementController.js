const { getCurrentTimestamp } = require("../../utils/dateUtils");
const { uploadPdfToDrive } = require("../../services/googleDriveService");
const { uploadNiProof } = require("../../utils/niProof");

const SPREADSHEET_ID = "1iGI-DvLlBPj5mmwgOCs926xtaYVgTtoYcD8h2qhhhQc";
const SHEET_NAME = "FMS";
const DATA_START_ROW = 8;

const MAIN_SPREADSHEET_ID = process.env.SPREADSHEET_ID;
const NOT_INTERESTED_SHEET = "Not Interested Reasons";

// ✅ NEW — Short timestamp for remarks
function getShortTimestamp() {
  const now = new Date();
  const d  = String(now.getDate()).padStart(2, "0");
  const mo = String(now.getMonth() + 1).padStart(2, "0");
  const y  = now.getFullYear();
  const h  = String(now.getHours()).padStart(2, "0");
  const mi = String(now.getMinutes()).padStart(2, "0");
  return `[${d}/${mo}/${y} ${h}:${mi}]`;
}

// ✅ NEW — Append remark with timestamp
async function buildAppendedRemarks(sheets, cellRange, newRemark) {
  if (!newRemark || !String(newRemark).trim()) return null;
  let existing = "";
  try {
    const r = await sheets.spreadsheets.values.get({
      spreadsheetId: SPREADSHEET_ID,
      range: `${SHEET_NAME}!${cellRange}`,
    });
    existing = r.data.values?.[0]?.[0] || "";
  } catch (e) {}
  const timestamped = `${getShortTimestamp()} ${String(newRemark).trim()}`;
  return existing.trim() ? `${existing.trim()}\n${timestamped}` : timestamped;
}

// ✅ Sheet mein "YYYY-MM-DD HH:mm:ss" likho — Google Sheets ise HAR locale mein date maanta hai.
//    (Pehle "DD/MM/YYYY" likhte the; sheet ka locale US ho to wo TEXT ban jaata tha.)
function formatPlannedDateTime(dateStr) {
  if (!dateStr) return "";
  const s = String(dateStr).trim();
  if (s.includes("T")) {
    const [dt, t] = s.split("T");
    const time = t.length === 5 ? `${t}:00` : t.slice(0, 8);
    return `${dt} ${time}`;
  }
  const m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/);
  if (m) {
    const p = (n) => String(n || 0).padStart(2, "0");
    return `${m[3]}-${p(m[2])}-${p(m[1])} ${p(m[4])}:${p(m[5])}:${p(m[6])}`;
  }
  return s;
}

// ✅ Sheet ki date value → hamesha "DD/MM/YYYY HH:mm:ss"
//    number = asli date (Sheets serial) ; text = jaisa likha ho (DD/MM/YYYY maana jaata hai)
function normalizeSheetDate(v) {
  if (v === undefined || v === null || v === "") return "";
  const p = (n) => String(n).padStart(2, "0");
  if (typeof v === "number" && isFinite(v)) {
    const d = new Date(Date.UTC(1899, 11, 30) + Math.round(v * 86400000));
    return `${p(d.getUTCDate())}/${p(d.getUTCMonth() + 1)}/${d.getUTCFullYear()} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}:${p(d.getUTCSeconds())}`;
  }
  const s = String(v).trim();
  const iso = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
  if (iso) return `${p(iso[3])}/${p(iso[2])}/${iso[1]} ${p(iso[4] || 0)}:${p(iso[5] || 0)}:${p(iso[6] || 0)}`;
  return s;
}

// GET — Show pending rows
exports.getAgreementData = async (req, res) => {
  try {
    // ✅ Saath-saath: poori row (jaisi dikhti hai) + P..W asli value (date = number)
    const [response, rawRes] = await Promise.all([
      req.sheets.spreadsheets.values.get({
        spreadsheetId: SPREADSHEET_ID,
        range: `${SHEET_NAME}!A${DATA_START_ROW}:W`,
        valueRenderOption: "FORMATTED_VALUE",
        dateTimeRenderOption: "FORMATTED_STRING",
      }),
      req.sheets.spreadsheets.values.get({
        spreadsheetId: SPREADSHEET_ID,
        range: `${SHEET_NAME}!P${DATA_START_ROW}:W`,
        valueRenderOption: "UNFORMATTED_VALUE",
        dateTimeRenderOption: "SERIAL_NUMBER",
      }),
    ]);

    const rows = response.data.values || [];
    const rawRows = rawRes.data.values || []; // index 0 = P, 7 = W
    const filtered = [];

    rows.forEach((row, idx) => {
      const raw         = rawRows[idx] || [];
      const plannedP    = normalizeSheetDate(raw[0] !== undefined && raw[0] !== "" ? raw[0] : row[15]);
      const actual      = (row[16] || "").toString().trim();
      const status      = (row[17] || "").toString().trim();
      const nextFollowW = normalizeSheetDate(raw[7] !== undefined && raw[7] !== "" ? raw[7] : row[22]);
      const remark      = (row[21] || "").toString(); // ✅ NEW — V column (index 21)

      let effectivePlanned = "";
      if (status === "Next Followup Required") {
        effectivePlanned = nextFollowW || plannedP;
      } else {
        effectivePlanned = plannedP;
      }

      if (effectivePlanned !== "" && actual === "") {
        filtered.push({
          rowNumber:   DATA_START_ROW + idx,
          uniqueId:    row[1] || "",
          firmName:    row[2] || "",
          contact:     row[3] || "",
          locality:    row[4] || "",
          plannedDate: effectivePlanned,
          status:      status,
          remark,  // ✅ NEW
        });
      }
    });

    res.json({ success: true, data: filtered });
  } catch (err) {
    console.error("Agreement GET error:", err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// POST — Save Agreement action
// ✅ Header row(s) mein naam se column dhundho → "X" jaisa letter (10 min cache)
//    Sheet mein column aage-peeche ho to bhi sahi jagah likha jaata hai.
const _headerCache = {};
function colLetter(i) {
  let s = "";
  for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
}
async function findHeaderColumn(sheets, name) {
  const key = name.toLowerCase();
  const c = _headerCache[key];
  if (c && Date.now() - c.at < 10 * 60 * 1000) return c.col;
  const r = await sheets.spreadsheets.values.get({
    spreadsheetId: SPREADSHEET_ID,
    range: `${SHEET_NAME}!A1:ZZ${DATA_START_ROW - 1}`, // data se upar ki saari rows
  });
  const rows = r.data.values || [];
  let col = null;
  // Neeche wali header row ko pehle dekho (row 7 asli header hai)
  for (let ri = rows.length - 1; ri >= 0 && !col; ri--) {
    const idx = (rows[ri] || []).findIndex((v) => String(v || "").trim().toLowerCase() === key);
    if (idx >= 0) col = colLetter(idx);
  }
  if (col) _headerCache[key] = { col, at: Date.now() };
  return col;
}

exports.submitAgreementAction = async (req, res) => {
  try {
    console.log("📄 [Agreement] req.body:", req.body);
    console.log("📄 [Agreement] req.file:", req.file ? {
      fieldname:    req.file.fieldname,
      originalname: req.file.originalname,
      size:         req.file.size,
      mimetype:     req.file.mimetype,
    } : "NO FILE");

    const {
      rowNumber, status, dealsIn, contactInOffice, remark,
      nextPlannedDate, notInterestedReason, leadInfo,
      proofFile, // ✅ Not Interested ka saboot (JSON text: photo / PDF / audio)
      whatsapp, // ✅ Done — "Yes" / "No" → sheet ka "WhatsApp" column
    } = req.body;

    if (!rowNumber || !status) {
      return res
        .status(400)
        .json({ success: false, message: "rowNumber and status required" });
    }

    let parsedLeadInfo = {};
    try {
      parsedLeadInfo =
        typeof leadInfo === "string" ? JSON.parse(leadInfo) : leadInfo || {};
    } catch {
      parsedLeadInfo = {};
    }

    // ============================================
    // ✅ NEXT FOLLOWUP REQUIRED FLOW
    // ============================================
    if (status === "Next Followup Required") {
      if (!nextPlannedDate) {
        return res.status(400).json({
          success: false,
          message: "nextPlannedDate is required for Next Followup",
        });
      }

      const formattedDate = formatPlannedDateTime(nextPlannedDate);

      // ✅ Append remark with timestamp
      const appendedRemark = remark && String(remark).trim()
        ? await buildAppendedRemarks(req.sheets, `V${rowNumber}`, remark)
        : null;

      const updateData = [
        {
          range: `${SHEET_NAME}!Q${rowNumber}:R${rowNumber}`,
          values: [["", "Next Followup Required"]],
        },
        {
          range: `${SHEET_NAME}!W${rowNumber}`,
          values: [[formattedDate]],
        },
      ];

      if (appendedRemark !== null) {
        updateData.push({
          range: `${SHEET_NAME}!V${rowNumber}`,
          values: [[appendedRemark]],
        });
      }

      await req.sheets.spreadsheets.values.batchUpdate({
        spreadsheetId: SPREADSHEET_ID,
        requestBody: { valueInputOption: "USER_ENTERED", data: updateData },
      });

      return res.json({
        success: true,
        message: "Next Followup scheduled successfully",
      });
    }

    // ============================================
    // ✅ NOT INTERESTED FLOW
    // ============================================
    if (status === "Not Interested") {
      if (!notInterestedReason?.trim()) {
        return res.status(400).json({
          success: false,
          message: "Reason required for Not Interested",
        });
      }

      // ✅ File → pehle Drive (fail ho to kuch bhi na likho)
      let proofLink = "";
      try {
        proofLink = await uploadNiProof(proofFile, "AGR_NI", parsedLeadInfo.uniqueId || `row${rowNumber}`);
      } catch (e) {
        console.error("❌ Agreement NI file upload failed:", e.message);
        return res.status(500).json({
          success: false,
          message: "File upload nahi ho paayi — dobara try karein (lead update nahi hui)",
        });
      }
      const niReasonText = proofLink
        ? `${notInterestedReason} | Not Interested File: ${proofLink}`
        : notInterestedReason;

      const timestamp = getCurrentTimestamp();

      // Build remark with reason + append with timestamp
      const remarkWithReason = remark && String(remark).trim()
        ? `${remark.trim()} | Reason: ${niReasonText}`
        : `Reason: ${niReasonText}`;

      const appendedRemark = await buildAppendedRemarks(
        req.sheets, `V${rowNumber}`, remarkWithReason,
      );

      await req.sheets.spreadsheets.values.batchUpdate({
        spreadsheetId: SPREADSHEET_ID,
        requestBody: {
          valueInputOption: "USER_ENTERED",
          data: [
            {
              range: `${SHEET_NAME}!Q${rowNumber}:R${rowNumber}`,
              values: [[timestamp, "Not Interested"]],
            },
            {
              range: `${SHEET_NAME}!V${rowNumber}`,
              values: [[appendedRemark]],
            },
          ],
        },
      });

      try {
        const ts = getCurrentTimestamp();
        await req.sheets.spreadsheets.values.append({
          spreadsheetId: MAIN_SPREADSHEET_ID,
          range: `'${NOT_INTERESTED_SHEET}'!A:L`,
          valueInputOption: "USER_ENTERED",
          insertDataOption: "INSERT_ROWS",
          requestBody: {
            values: [
              [
                ts,
                "Agreement - Not Interested",
                parsedLeadInfo.uniqueId || "",
                parsedLeadInfo.firmName || "",
                parsedLeadInfo.contact || "",
                parsedLeadInfo.locality || "",
                "", "", "",
                notInterestedReason,
                req.user?.email || "",
                proofLink, // ✅ L — Link (Drive file)
              ],
            ],
          },
        });
        console.log(`✅ Agreement NI logged: ${parsedLeadInfo.uniqueId} - ${parsedLeadInfo.firmName}`);
      } catch (logErr) {
        console.warn("⚠️ NI log failed:", logErr.message);
      }

      return res.json({
        success: true,
        message: "Marked Not Interested — logged to NI sheet",
      });
    }

    // ============================================
    // ✅ DONE FLOW (with PDF)
    // ============================================
    let pdfLink = "";
    if (req.file && req.file.buffer) {
      const fileName = `Agreement_${rowNumber}_${Date.now()}.pdf`;
      try {
        pdfLink = await uploadPdfToDrive(req.file.buffer, fileName);
        console.log("✅ PDF uploaded successfully:", pdfLink);
      } catch (uploadErr) {
        console.error("❌ PDF upload failed:", uploadErr.message);
      }
    }

    const actualValue = status === "Done" ? getCurrentTimestamp() : "";

    // ✅ Append remark with timestamp
    let finalRemark = "";
    if (remark && String(remark).trim()) {
      finalRemark = await buildAppendedRemarks(req.sheets, `V${rowNumber}`, remark);
    } else {
      // Keep existing
      try {
        const r = await req.sheets.spreadsheets.values.get({
          spreadsheetId: SPREADSHEET_ID,
          range: `${SHEET_NAME}!V${rowNumber}`,
        });
        finalRemark = r.data.values?.[0]?.[0] || "";
      } catch (e) {
        finalRemark = "";
      }
    }

    const data = [
      {
        range: `${SHEET_NAME}!Q${rowNumber}:V${rowNumber}`,
        values: [
          [
            actualValue,
            status,
            dealsIn || "",
            contactInOffice || "",
            pdfLink,
            finalRemark,
          ],
        ],
      },
    ];

    // ✅ WhatsApp Yes / No → "WhatsApp" naam wala column (header row se dhundha jaata hai)
    let whatsappWarning = "";
    const wa = String(whatsapp || "").trim();
    if (status === "Done" && (wa === "Yes" || wa === "No")) {
      const waCol = await findHeaderColumn(req.sheets, "whatsapp");
      if (waCol) {
        data.push({ range: `${SHEET_NAME}!${waCol}${rowNumber}`, values: [[wa]] });
      } else {
        whatsappWarning = " (WhatsApp column not found in the sheet — Yes/No was not saved)";
        console.warn("⚠️ Agreement: 'WhatsApp' header FMS sheet mein nahi mila");
      }
    }

    await req.sheets.spreadsheets.values.batchUpdate({
      spreadsheetId: SPREADSHEET_ID,
      requestBody: { valueInputOption: "USER_ENTERED", data },
    });

    res.json({ success: true, message: "Agreement updated" + whatsappWarning, pdfLink });
  } catch (err) {
    console.error("Agreement POST error:", err);
    res.status(500).json({ success: false, message: err.message });
  }
};