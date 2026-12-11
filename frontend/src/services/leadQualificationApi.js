import axios from "axios";

const API_BASE = import.meta.env.VITE_API_BASE;

// Calls an Apps Script function through the backend.
// Backend adds the logged-in user; Apps Script runs the same function the
// old dashboard ran with google.script.run.
export async function callLQ(action, ...args) {
  const token = localStorage.getItem("authToken");
  try {
    const res = await axios.post(
      `${API_BASE}/lead-qualification/${action}`,
      { args },
      { headers: token ? { Authorization: `Bearer ${token}` } : {} },
    );
    if (!res.data?.success) throw new Error(res.data?.message || "Request failed");
    return res.data.result;
  } catch (err) {
    const msg = err.response?.data?.message || err.message || "Request failed";
    throw new Error(msg);
  }
}