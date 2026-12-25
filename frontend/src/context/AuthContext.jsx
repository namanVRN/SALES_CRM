import { createContext, useContext, useState, useEffect } from "react";
import { getCurrentUser, logout as logoutApi, setAuthToken } from "../services/authApi";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";

const AuthContext = createContext();

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return context;
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const currentUser = getCurrentUser();
    if (currentUser) {
      setUser(currentUser);
    }
    setLoading(false);
  }, []);

  // ✅ Session guard — tab lambe time baad khule ya login badal jaaye to purana data na dikhe
  //  - tab 30 min se zyaada peeche raha → wapas aate hi page reload (naya code + taaza data)
  //  - token nahi / expire ho gaya → login page
  //  - browser mein login kisi aur user ka ho gaya (doosre tab se) → reload
  useEffect(() => {
    if (!user) return;
    const IDLE_RELOAD_MS = 30 * 60 * 1000;
    let hiddenAt = document.hidden ? Date.now() : null;

    const tokenPayload = (t) => {
      try {
        const part = t.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
        return JSON.parse(atob(part));
      } catch {
        return null;
      }
    };

    const check = () => {
      const token = localStorage.getItem("authToken");
      const p = token ? tokenPayload(token) : null;
      if (!token || !p || (p.exp && p.exp * 1000 <= Date.now())) {
        localStorage.removeItem("authToken");
        localStorage.removeItem("user");
        window.location.href = "/"; // login dobara
        return true;
      }
      if (String(p.email || "").toLowerCase() !== String(user.email || "").toLowerCase()) {
        window.location.reload(); // kisi aur user ka login — sahi user ke saath dobara load
        return true;
      }
      return false;
    };

    const onVisibility = () => {
      if (document.hidden) {
        hiddenAt = Date.now();
        return;
      }
      if (check()) return;
      if (hiddenAt && Date.now() - hiddenAt > IDLE_RELOAD_MS) window.location.reload();
      hiddenAt = null;
    };
    const onStorage = (e) => {
      if (e.key === "authToken" || e.key === "user" || e.key === null) check();
    };

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("focus", check);
    window.addEventListener("storage", onStorage);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("focus", check);
      window.removeEventListener("storage", onStorage);
    };
  }, [user]);

  // Login function
  const login = (userData, token) => {
    setAuthToken(token);
    localStorage.setItem("user", JSON.stringify(userData));
    setUser(userData);
  };

  
  // ✅ Fixed Logout function
  const handleLogout = () => {
    // 1. Clear API auth
    logoutApi();
    
    // 2. Clear all localStorage
    localStorage.clear();
    
    // 3. Reset user state
    setUser(null);
    
    // 4. Show toast
    toast.success("Logged out successfully!");
    
    // 5. Force redirect (with small delay for toast)
    setTimeout(() => {
      window.location.href = "/";
    }, 500);
  };

  // Check module access
  const hasModuleAccess = (module) => {
    if (!user) return false;
    if (user.role === "admin" || user.assignedModule === "all") return true;
    if (user.assignedModule === "fsr" && module === "fsr") return true;
    return user.assignedModule === module;
  };

  const value = {
    user,
    loading,
    login,
    logout: handleLogout,
    hasModuleAccess,
    isAuthenticated: !!user,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};