"use client";

// Port of SALES_CRM's components/Layout.jsx:
// header (logo, universal lead search, refresh/home, user menu) + breadcrumbs + footer.

import Link from "next/link";
import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import { api, leadsUrl, metaFor, roleLabel, withBase } from "@/lib/ui";
import { CRM_DASHBOARD_URL, CRM_LOGIN_URL, crmTokenEmail, getCrmToken } from "@/lib/crm";

const UserContext = createContext(null);
export const useUser = () => useContext(UserContext);

export default function AppShell({ children, breadcrumbs = [] }) {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [showUserMenu, setShowUserMenu] = useState(false);

  // search state
  const [searchTerm, setSearchTerm] = useState("");
  const [allLeads, setAllLeads] = useState(null); // cached on first search
  const [results, setResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [activeIndex, setActiveIndex] = useState(-1);
  const searchRef = useRef(null);
  const timeoutRef = useRef(null);
  const listRef = useRef(null);

  // CRR uses the SALES_CRM login, with no login page of its own:
  // - no CRM login            -> go to the CRM login page
  // - no CRR session yet, or a different CRM user -> sign in silently with the CRM token
  // - CRM user without CRR access -> show a message here
  const [authError, setAuthError] = useState("");
  useEffect(() => {
    const crmToken = getCrmToken();
    if (!crmToken) {
      fetch(withBase("/api/auth/logout"), { method: "POST" }).finally(() => { window.location.href = CRM_LOGIN_URL; });
      return;
    }

    const signIn = () =>
      fetch(withBase("/api/auth/sso"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: crmToken }),
      }).then((r) => r.json().then((data) => {
        if (data.success) return setUser(data);
        if (r.status === 401) { window.location.href = CRM_LOGIN_URL; return; } // CRM login expired
        setAuthError(data.message || "You do not have access to CRR.");
      }));

    fetch(withBase("/api/auth/me"), { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((me) => {
        const sameUser = me && crmTokenEmail(crmToken) === String(me.email || "").toLowerCase();
        return sameUser ? setUser(me) : signIn();
      })
      .catch(() => setAuthError("Something went wrong. Please refresh the page."));
  }, []);

  useEffect(() => {
    const close = (e) => {
      if (searchRef.current && !searchRef.current.contains(e.target)) setShowResults(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  useEffect(() => {
    if (activeIndex < 0 || !listRef.current) return;
    listRef.current.querySelector(`[data-result-index="${activeIndex}"]`)?.scrollIntoView({ block: "nearest" });
  }, [activeIndex]);

  function runSearch(term, leads) {
    const q = term.toLowerCase();
    const digits = q.replace(/\D/g, "");
    const found = leads.filter(
      (l) =>
        (l.customerName || "").toLowerCase().includes(q) ||
        (l.uniqueId || "").toLowerCase().includes(q) ||
        (digits.length >= 2 && String(l.customerNumber || "").replace(/\D/g, "").includes(digits))
    );
    setResults(found);
    setActiveIndex(found.length ? 0 : -1);
  }

  function handleSearch(value) {
    setSearchTerm(value);
    setSearchError("");
    clearTimeout(timeoutRef.current);
    const term = value.trim();
    if (term.length < 2) {
      setResults([]);
      setShowResults(false);
      setIsSearching(false);
      return;
    }
    setShowResults(true);
    if (allLeads) return runSearch(term, allLeads);
    setIsSearching(true);
    timeoutRef.current = setTimeout(async () => {
      try {
        const data = await api("/api/leads");
        setAllLeads(data.leads || []);
        runSearch(term, data.leads || []);
      } catch (e) {
        setSearchError(e.message || "Search failed");
      } finally {
        setIsSearching(false);
      }
    }, 300);
  }

  function clearSearch() {
    setSearchTerm("");
    setResults([]);
    setShowResults(false);
    setSearchError("");
    setActiveIndex(-1);
  }

  function openResult(r) {
    clearSearch();
    setAllLeads(null); // refresh cache next time
    router.push(leadsUrl({ stage: r.currentStage, highlight: r.uniqueId, t: Date.now() }));
  }

  function onKeyDown(e) {
    if (!showResults || !results.length) {
      if (e.key === "Escape") setShowResults(false);
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((i) => (i + 1) % results.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((i) => (i <= 0 ? results.length - 1 : i - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      openResult(results[Math.max(activeIndex, 0)]);
    } else if (e.key === "Escape") setShowResults(false);
  }

  // Leaves CRR and goes back to the CRM. The CRM login itself is not touched.
  async function logout() {
    await fetch(withBase("/api/auth/logout"), { method: "POST" });
    window.location.href = CRM_DASHBOARD_URL;
  }

  if (authError) {
    return (
      <div className="d-flex flex-column align-items-center justify-content-center gap-3" style={{ minHeight: "100vh" }}>
        <p className="text-danger mb-0">{authError}</p>
        <a href={CRM_DASHBOARD_URL} className="btn btn-primary">
          <i className="bi bi-arrow-left me-2"></i>Back to CRM
        </a>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="d-flex align-items-center justify-content-center" style={{ minHeight: "100vh" }}>
        <div className="spinner-border text-primary" role="status" />
      </div>
    );
  }

  const shown = results.slice(0, 20);

  return (
    <UserContext.Provider value={user}>
      <div className="layout-container">
        <header className="main-header">
          <div className="header-inner">
            <Link href="/" className="header-logo">
              <div className="logo-text">
                <span className="logo-title">VRN INC.</span>
                <span className="logo-subtitle">NBD CRR</span>
              </div>
            </Link>

            <div className="universal-search-container" ref={searchRef}>
              <div className="search-input-wrapper">
                <i className="bi bi-search search-icon"></i>
                <input
                  type="text"
                  className="universal-search-input"
                  placeholder="Search lead by name, phone number or ID (min 2 chars)..."
                  value={searchTerm}
                  onChange={(e) => handleSearch(e.target.value)}
                  onKeyDown={onKeyDown}
                  onFocus={() => searchTerm.trim().length >= 2 && setShowResults(true)}
                />
                {searchTerm && (
                  <button className="search-clear-btn" onClick={clearSearch} type="button">
                    <i className="bi bi-x-lg"></i>
                  </button>
                )}
                {isSearching && (
                  <div className="search-spinner">
                    <div className="spinner-border spinner-border-sm" role="status" />
                  </div>
                )}
              </div>

              {showResults && searchTerm.trim().length >= 2 && (
                <div className="search-results-dropdown">
                  {isSearching ? (
                    <div className="search-loading">
                      <div className="spinner-border spinner-border-sm text-primary" role="status"></div>
                      <span>Searching...</span>
                    </div>
                  ) : searchError ? (
                    <div className="search-error">
                      <i className="bi bi-exclamation-circle"></i>
                      <span>{searchError}</span>
                    </div>
                  ) : shown.length === 0 ? (
                    <div className="search-no-results">
                      <i className="bi bi-inbox"></i>
                      <span>No leads found for &quot;{searchTerm}&quot;</span>
                    </div>
                  ) : (
                    <>
                      <div className="search-results-header">
                        <span>
                          <i className="bi bi-people"></i> Found {results.length} lead{results.length !== 1 ? "s" : ""}
                          {results.length > shown.length && ` (showing top ${shown.length})`}
                        </span>
                      </div>
                      <div className="search-results-list" ref={listRef}>
                        {shown.map((r, index) => {
                          const m = metaFor(r.currentStage);
                          return (
                            <div
                              key={r.uniqueId}
                              className="search-result-item"
                              data-result-index={index}
                              onClick={() => openResult(r)}
                              onMouseEnter={() => setActiveIndex(index)}
                              style={{ background: index === activeIndex ? "#eef2ff" : undefined }}
                            >
                              <div className="result-main">
                                <div className="result-header">
                                  <span className="result-name">{r.customerName || "N/A"}</span>
                                  {r.doerName && (
                                    <span className="result-source-badge" style={{ background: "#dbeafe", color: "#1d4ed8" }}>
                                      {r.doerName}
                                    </span>
                                  )}
                                </div>
                                <div className="result-details">
                                  <span className="result-contact">
                                    <i className="bi bi-telephone"></i>
                                    {r.customerNumber || "N/A"}
                                  </span>
                                  <span className="result-id">
                                    <i className="bi bi-hash"></i>
                                    {r.uniqueId}
                                  </span>
                                </div>
                              </div>
                              <div className="result-step-info">
                                <div
                                  style={{
                                    display: "inline-flex", alignItems: "center", gap: 6, padding: "5px 12px",
                                    borderRadius: 20, fontSize: 12, fontWeight: 600, position: "static",
                                    background: m.soft.bg, color: m.soft.color, border: `1px solid ${m.soft.border}`,
                                  }}
                                >
                                  <i className={`bi ${m.icon}`}></i>
                                  <span className="step-name">{r.currentStage}</span>
                                </div>
                                {r.nextFollowDate && (
                                  <span className="step-date">
                                    <i className="bi bi-calendar3"></i>
                                    {r.nextFollowDate.split(" ")[0]}
                                  </span>
                                )}
                                <span className="step-status" style={{ color: m.soft.color }}>
                                  {r.subStatus || "Pending"}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>

            <div className="header-right">
              <div className="header-actions">
                <button className="back-to-crm-btn" title="Back to CRM" onClick={logout}>
                  <i className="bi bi-arrow-left-circle"></i>
                  <span>Back to CRM</span>
                </button>
                <button className="action-btn" title="Refresh" onClick={() => window.location.reload()}>
                  <i className="bi bi-arrow-clockwise"></i>
                </button>
                <button className="action-btn" title="Home" onClick={() => router.push("/")}>
                  <i className="bi bi-house-door"></i>
                </button>
              </div>

              <div className="user-menu-container">
                <button className="user-menu-btn" onClick={() => setShowUserMenu(!showUserMenu)}>
                  <div className="user-avatar">
                    <i className="bi bi-person-fill"></i>
                  </div>
                  <div className="user-info">
                    <span className="user-email">{user.email}</span>
                  </div>
                  <i className={`bi bi-chevron-down menu-arrow ${showUserMenu ? "rotate" : ""}`}></i>
                </button>

                {showUserMenu && (
                  <>
                    <div className="menu-backdrop" onClick={() => setShowUserMenu(false)}></div>
                    <div className="user-dropdown" style={{ padding: "12px 14px" }}>
                      <div className="dropdown-header">
                        <div className="dropdown-avatar">
                          <i className="bi bi-person-fill"></i>
                        </div>
                        <div className="dropdown-user-info">
                          <span className="dropdown-email">{user.name}</span>
                          <span className="dropdown-role">
                            {roleLabel(user.role)} · {user.email}
                          </span>
                        </div>
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </header>

        {breadcrumbs.length > 0 && (
          <nav className="breadcrumb-nav">
            <div className="breadcrumb-inner">
              <ol className="breadcrumb-list">
                <li className="breadcrumb-item">
                  <Link href="/" className="breadcrumb-link home">
                    <i className="bi bi-house-door-fill"></i>
                    <span>Home</span>
                  </Link>
                </li>
                {breadcrumbs.map((c, i) => (
                  <li key={i} className="breadcrumb-item">
                    <i className="bi bi-chevron-right breadcrumb-separator"></i>
                    {i === breadcrumbs.length - 1 ? (
                      <span className="breadcrumb-current">{c.name}</span>
                    ) : (
                      <Link href={c.path} className="breadcrumb-link">
                        {c.name}
                      </Link>
                    )}
                  </li>
                ))}
              </ol>
            </div>
          </nav>
        )}

        <main className="main-content">{children}</main>

        <footer className="main-footer">
          <div className="footer-inner">
            <div className="footer-left">
              <span>© 2026 VRN INC. All rights reserved.</span>
            </div>
            <div className="footer-right">
              <span className="footer-version">NBD CRR v2.0</span>
            </div>
          </div>
        </footer>
      </div>
    </UserContext.Provider>
  );
}