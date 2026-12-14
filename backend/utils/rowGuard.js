// ============================================
// ✅ Row Guard — sahi row pe hi likho
//
// "END USER LEADS FMS" ke A–M columns QUERY formula se aate hain. Lead Qualification
// sheet mein kuch badle to rows khisak jaati hain. Frontend ne jo rowIndex bheja woh
// list load hone ke waqt ka hai — tab tak row kisi doosri lead ki ho sakti hai.
//
// Isliye likhne se pehle us row ka Unique ID (column B) check karo:
//  - match  → wahi row (koi extra API call nahi — B usi batchGet mein padha jaata hai)
//  - mismatch → column B mein Unique ID dhundho, sahi row pe likho
//  - na mile → error (kuch nahi likha jaata)
// ============================================

const DATA_START_ROW = 8; // END USER LEADS FMS: data row 8 se

// Ek row ke kai cells ek hi API call (batchGet) mein -> { B: "...", Z: "...", ... }
// Fail ho to error upar jaane do — warna khaali count/remarks se purana data mit jaata
async function readRowCells(sheets, spreadsheetId, sheetName, rowIndex, cols) {
  const out = {};
  cols.forEach((c) => (out[c] = ""));
  const r = await sheets.spreadsheets.values.batchGet({
    spreadsheetId,
    ranges: cols.map((c) => `'${sheetName}'!${c}${rowIndex}`),
  });
  (r.data.valueRanges || []).forEach((vr, i) => {
    out[cols[i]] = String(vr.values?.[0]?.[0] ?? "");
  });
  return out;
}

/**
 * Sahi row dhundho + us row ke cells padho.
 * @returns {{ rowIndex: number, cells: object, moved: boolean }}
 */
async function resolveRowAndCells(sheets, spreadsheetId, sheetName, rowIndex, uniqueId, cols = []) {
  const allCols = ["B", ...cols.filter((c) => c !== "B")];
  const want = String(uniqueId || "").trim();
  const row = parseInt(rowIndex, 10);

  let cells = await readRowCells(sheets, spreadsheetId, sheetName, row, allCols);

  // Purana frontend / Unique ID nahi bheja → pehle jaisa rowIndex hi use karo
  if (!want || cells.B.trim() === want) return { rowIndex: row, cells, moved: false };

  // Row khisak gayi — Unique ID se sahi row dhundho
  const res = await sheets.spreadsheets.values.get({
    spreadsheetId,
    range: `'${sheetName}'!B${DATA_START_ROW}:B`,
  });
  const ids = res.data.values || [];
  const idx = ids.findIndex((v) => String(v?.[0] ?? "").trim() === want);
  if (idx === -1) {
    const err = new Error(
      `Lead "${want}" sheet mein nahi mili — page refresh karke dobara try karein`,
    );
    err.code = "LEAD_NOT_FOUND";
    throw err;
  }
  const newRow = idx + DATA_START_ROW;
  console.warn(`↕️ Row khiski: ${want} — frontend row ${row}, asli row ${newRow}`);
  cells = await readRowCells(sheets, spreadsheetId, sheetName, newRow, allCols);
  return { rowIndex: newRow, cells, moved: true };
}

// Purane remarks ke neeche naya remark timestamp ke saath (bina extra API call)
function shortTimestamp() {
  const now = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
  const p = (n) => String(n).padStart(2, "0");
  return `[${p(now.getUTCDate())}/${p(now.getUTCMonth() + 1)}/${now.getUTCFullYear()} ${p(now.getUTCHours())}:${p(now.getUTCMinutes())}]`;
}
function appendRemark(existing, newRemark) {
  if (!newRemark || !String(newRemark).trim()) return null;
  const timestamped = `${shortTimestamp()} ${String(newRemark).trim()}`;
  const old = String(existing || "").trim();
  return old ? `${old}\n${timestamped}` : timestamped;
}

// Route ke catch mein: LEAD_NOT_FOUND ho to 409 bhejo
function sendRowError(res, err) {
  if (err?.code === "LEAD_NOT_FOUND") {
    return res.status(409).json({ success: false, error: "LEAD_NOT_FOUND", message: err.message });
  }
  return null;
}

module.exports = { readRowCells, resolveRowAndCells, appendRemark, sendRowError };