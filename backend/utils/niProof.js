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

module.exports = { parseProofFile, uploadNiProof };