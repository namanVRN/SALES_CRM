import axios from "axios";

const API_BASE = import.meta.env.VITE_API_BASE;

const getAuthHeaders = () => {
  const token = localStorage.getItem("authToken");
  return token ? { Authorization: `Bearer ${token}` } : {};
};

// PC dashboard: BDM + FSR ki overdue (pending) leads
export const fetchPcPending = async () => {
  const response = await axios.get(`${API_BASE}/pc/pending`, {
    headers: getAuthHeaders(),
  });
  return response.data;
};