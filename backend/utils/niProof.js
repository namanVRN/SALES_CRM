// ============================================
// Not Interested ka saboot (photo / screenshot / PDF / audio) → Google Drive → link
// Frontend (ProofFileInput) file aise bhejta hai: { name, mimeType, size, data (base64) }
// Multipart form mein ye JSON text ban ke aata hai — dono chalte hain.
// ============================================
const { uploadFileToDrive } = require("../services/googleDriveService");

function parseProofFile(proofFile) {
  if (!proofFile) return null;
  if (typeof proofFile === "string") {
    try {
      proofFile = JSON.parse(proofFile);
    } catch {
      return null;
    }
  }
  return proofFile && proofFile.data ? proofFile : null;
}

// File na ho to "" ; upload fail ho to error upar jaata hai (route update na kare)
async function uploadNiProof(proofFile, prefix, leadId) {
  const file = parseProofFile(proofFile);
  if (!file) return "";
  const buffer = Buffer.from(file.data, "base64");
  const safeName = String(file.name || "file").replace(/[^\w.\-]/g, "_");
  const safeLead = String(leadId || "lead").replace(/[^\w\-]/g, "_");
  return uploadFileToDrive(
    buffer,
    `${prefix}_${safeLead}_${Date.now()}_${safeName}`,
    file.mimeType,
  );
}

// ============================================
// Not Interested record → US-CP-NBD-IN FMS → "Not Interested Reasons" tab
// Meeting, Agreement aur Call to Broker — teeno yahin likhte hain.
// Tab khaali ho to pehli line mein header khud likh deta hai.
// ============================================
const CP_NI_SPREADSHEET_ID = "1iGI-DvLlBPj5mmwgOCs926xtaYVgTtoYcD8h2qhhhQc"; // US-CP-NBD-IN FMS
const CP_NI_SHEET = "Not Interested Reasons";
const CP_NI_HEADER = [
  "Timestamp", "Stage", "Unique ID", "Firm Name", "Contact",
  "Locality", "CP Name", "Reason", "Updated By", "File Link",
];
let cpNiHeaderOk = false;

async function logNiToCpSheet(sheets, r) {
  if (!cpNiHeaderOk) {
    const h = await sheets.spreadsheets.values.get({
      spreadsheetId: CP_NI_SPREADSHEET_ID,
      range: `'${CP_NI_SHEET}'!A1:J1`,
    });
    const first = h.data.values?.[0] || [];
    if (!first.some((c) => String(c || "").trim())) {
      await sheets.spreadsheets.values.update({
        spreadsheetId: CP_NI_SPREADSHEET_ID,
        range: `'${CP_NI_SHEET}'!A1:J1`,
        valueInputOption: "USER_ENTERED",
        requestBody: { values: [CP_NI_HEADER] },
      });
    }
    cpNiHeaderOk = true;
  }
  await sheets.spreadsheets.values.append({
    spreadsheetId: CP_NI_SPREADSHEET_ID,
    range: `'${CP_NI_SHEET}'!A:J`,
    valueInputOption: "USER_ENTERED",
    insertDataOption: "INSERT_ROWS",
    requestBody: {
      values: [[
        r.timestamp || "",
        r.stage || "",
        r.uniqueId || "",
        r.firmName || "",
        r.contact || "",
        r.locality || "",
        r.cpName || "",
        r.reason || "",
        r.updatedBy || "",
        r.fileLink || "",
      ]],
    },
  });
}

module.exports = { parseProofFile, uploadNiProof, logNiToCpSheet };