


import { Link, useNavigate } from "react-router-dom";
import { useState, useRef, useEffect } from "react";
import { searchLeads } from "../services/NbdApi";
import { toast } from "react-toastify";
import "../assets/styles/Layout.css";

function Layout({ children, breadcrumbs }) {
  const navigate = useNavigate();
  const userData = localStorage.getItem("user");
  const user = userData ? JSON.parse(userData) : null;
  const [showUserMenu, setShowUserMenu] = useState(false);

  // Search State
  const [searchTerm, setSearchTerm] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showSearchResults, setShowSearchResults] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [searchTotal, setSearchTotal] = useState(0);
  const [activeIndex, setActiveIndex] = useState(-1); // keyboard ↑/↓ selection
  const searchRef = useRef(null);
  const searchTimeoutRef = useRef(null);
  const searchSeqRef = useRef(0); // ignore old (slow) responses
  const resultsListRef = useRef(null);

  // Close search results when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (searchRef.current && !searchRef.current.contains(event.target)) {
        setShowSearchResults(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }
    };
  }, []);

  // Debounced search
  const handleSearch = (value) => {
    setSearchTerm(value);
    setSearchError("");

    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }

    const trimmedValue = value.trim();
    const seq = ++searchSeqRef.current; // every new keystroke cancels older results

    if (trimmedValue.length < 2) {
      setSearchResults([]);
      setSearchTotal(0);
      setActiveIndex(-1);
      setShowSearchResults(false);
      setIsSearching(false);
      return;
    }

    setIsSearching(true);
    setShowSearchResults(true);

    searchTimeoutRef.current = setTimeout(async () => {
      try {
        const response = await searchLeads(trimmedValue);
        if (seq !== searchSeqRef.current) return; // a newer search is running

        if (response.success) {
          setSearchResults(response.data || []);
          setSearchTotal(response.total || (response.data || []).length);
          setActiveIndex((response.data || []).length ? 0 : -1);
          setSearchError("");
        } else {
          setSearchError(response.error || "Search failed");
          setSearchResults([]);
          setSearchTotal(0);
          setActiveIndex(-1);
        }
      } catch (error) {
        if (seq !== searchSeqRef.current) return;
        console.error("Search error:", error);

        if (error.response?.status === 400) {
          setSearchError("Please enter at least 2 characters");
        } else if (error.response?.status === 500) {
          setSearchError("Server error. Please try again later.");
        } else if (error.code === "ERR_NETWORK") {
          setSearchError("Network error. Check your connection.");
        } else {
          setSearchError("Failed to search. Please try again.");
        }
        setSearchResults([]);
        setSearchTotal(0);
        setActiveIndex(-1);
      } finally {
        if (seq === searchSeqRef.current) setIsSearching(false);
      }
    }, 350);
  };

  // Clear search
  const clearSearch = () => {
    searchSeqRef.current++; // drop any pending response
    setSearchTerm("");
    setSearchResults([]);
    setSearchTotal(0);
    setActiveIndex(-1);
    setShowSearchResults(false);
    setSearchError("");
    setIsSearching(false);
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }
  };

  // ✅ NEW: Dynamic Step Badge Styling (Handles Red for Not Interested)
  const getStepBadgeStyle = (step, status) => {
    const statusLower = (status || "").toLowerCase();

    // Check if Not Interested
    if (statusLower === "not interested") {
      return { bg: "#fee2e2", color: "#dc2626", border: "#fca5a5" }; // Red Badge
    }

    // Check if Booked
    if (statusLower === "booked") {
      return { bg: "#d1fae5", color: "#047857", border: "#6ee7b7" }; // Green Badge
    }

    const colors = {
      1: { bg: "#dbeafe", color: "#1d4ed8", border: "#93c5fd" },
      2: { bg: "#fce7f3", color: "#be185d", border: "#f9a8d4" },
      3: { bg: "#fef3c7", color: "#b45309", border: "#fcd34d" },
      4: { bg: "#ede9fe", color: "#6d28d9", border: "#c4b5fd" },
      5: { bg: "#d1fae5", color: "#047857", border: "#6ee7b7" },
      0: { bg: "#f3f4f6", color: "#4b5563", border: "#d1d5db" },
    };
    return colors[step] || colors[0];
  };

  // ✅ Open the lead's page (route comes from backend) and highlight it in the table
  const handleResultClick = (result) => {
    if (!result.route) {
      toast.info(
        `${result.customerName || result.uniqueId} — lead is closed (${result.stepStatus || "Completed"}), not in any dashboard.`,
      );
      return;
    }

    clearSearch();
    navigate(result.route, {
      state: {
        highlightLeadId: result.uniqueId,
        fromSearch: true,
        searchAt: Date.now(), // same lead searched again → highlight again
      },
    });
  };

  // ✅ Keyboard: ↑ / ↓ to move, Enter to open, Esc to close
  const handleSearchKeyDown = (e) => {
    if (!showSearchResults || isSearching || searchResults.length === 0) {
      if (e.key === "Escape") setShowSearchResults(false);
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((i) => (i + 1) % searchResults.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((i) => (i <= 0 ? searchResults.length - 1 : i - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const r = searchResults[activeIndex >= 0 ? activeIndex : 0];
      if (r) handleResultClick(r);
    } else if (e.key === "Escape") {
      setShowSearchResults(false);
    }
  };

  // Keep the keyboard-selected item visible in the list
  useEffect(() => {
    if (activeIndex < 0 || !resultsListRef.current) return;
    const el = resultsListRef.current.querySelector(`[data-result-index="${activeIndex}"]`);
    if (el) el.scrollIntoView({ block: "nearest" });
  }, [activeIndex]);

  const handleLogout = () => {
    localStorage.clear();
    window.location.href = "/";
  };

  return (
    <div className="layout-container">
      {/* Header */}
      <header className="main-header">
        <div className="header-inner">
          <Link to="/dashboard" className="header-logo">
            <div className="logo-text">
              <span className="logo-title">VRN INC.</span>
              <span className="logo-subtitle">Sales CRM</span>
            </div>
          </Link>

          {/* Universal Search Box */}

          {user?.role !== "pc" && (
            <div className="universal-search-container" ref={searchRef}>
              <div className="search-input-wrapper">
                <i className="bi bi-search search-icon"></i>
                <input
                  type="text"
                  className="universal-search-input"
                  placeholder="Search lead by name, phone number or ID (min 2 chars)..."
                  value={searchTerm}
                  onChange={(e) => handleSearch(e.target.value)}
                  onKeyDown={handleSearchKeyDown}
                  onFocus={() => {
                    if (searchTerm.trim().length >= 2) {
                      setShowSearchResults(true);
                    }
                  }}
                />
                {searchTerm && (
                  <button className="search-clear-btn" onClick={clearSearch} type="button">
                    <i className="bi bi-x-lg"></i>
                  </button>
                )}
                {isSearching && (
                  <div className="search-spinner">
                    <div className="spinner-border spinner-border-sm" role="status">
                      <span className="visually-hidden">Loading...</span>
                    </div>
                  </div>
                )}
              </div>

              {/* Search Results Dropdown */}
              {showSearchResults && searchTerm.trim().length >= 2 && (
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
                  ) : searchResults.length === 0 ? (
                    <div className="search-no-results">
                      <i className="bi bi-inbox"></i>
                      <span>No leads found for "{searchTerm}"</span>
                    </div>
                  ) : (
                    <>
                      <div className="search-results-header">
                        <span>
                          <i className="bi bi-people"></i> Found {searchTotal} lead
                          {searchTotal !== 1 ? "s" : ""}
                          {searchTotal > searchResults.length &&
                            ` (showing top ${searchResults.length})`}
                        </span>
                      </div>
                      <div className="search-results-list" ref={resultsListRef}>
                        {searchResults.map((result, index) => {
                          // ✅ Pass result.stepStatus here
                          const stepStyle = getStepBadgeStyle(result.currentStep, result.stepStatus);

                          return (
                            <div
                              key={`${result.sheetType}-${result.rowIndex}-${index}`}
                              className="search-result-item"
                              data-result-index={index}
                              onClick={() => handleResultClick(result)}
                              onMouseEnter={() => setActiveIndex(index)}
                              style={{
                                background: index === activeIndex ? "#eef2ff" : undefined,
                                opacity: result.route ? 1 : 0.7,
                              }}
                            >
                              <div className="result-main">
                                <div className="result-header">
                                  <span className="result-name">{result.customerName || "N/A"}</span>
                                  <span
                                    className="result-source-badge"
                                    style={{
                                      background: result.sheetType === "Direct" ? "#dbeafe" : "#fef3c7",
                                      color: result.sheetType === "Direct" ? "#1d4ed8" : "#b45309",
                                    }}
                                  >
                                    {result.sheetType}
                                  </span>
                                </div>
                                <div className="result-details">
                                  <span className="result-contact">
                                    <i className="bi bi-telephone"></i>
                                    {result.customerContact || "N/A"}
                                  </span>
                                  <span className="result-id">
                                    <i className="bi bi-hash"></i>
                                    {result.uniqueId || "N/A"}
                                  </span>
                                </div>
                              </div>

                              <div className="result-step-info">
                                <div
                                  className="search-step-badge"
                                  style={{
                                    // inline styles: CP Outgoing page has its own ".step-badge" (position:absolute)
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: "6px",
                                    padding: "5px 12px",
                                    borderRadius: "20px",
                                    fontSize: "12px",
                                    fontWeight: 600,
                                    position: "static",
                                    background: stepStyle.bg,
                                    color: stepStyle.color,
                                    border: `1px solid ${stepStyle.border}`,
                                  }}
                                >
                                  <i className={`bi ${result.stepIcon}`}></i>
                                  <span className="step-name">{result.stepName}</span>
                                </div>
                                {result.stepPlannedDate && (
                                  <span className="step-date">
                                    <i className="bi bi-calendar3"></i>
                                    {result.stepPlannedDate.split(" ")[0]}
                                  </span>
                                )}
                                <span
                                  className="step-status"
                                  style={{
                                    color: stepStyle.color,
                                  }}
                                >
                                  {result.stepStatus}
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
          )}


          <div className="header-right">
            <div className="header-actions">
              <button className="action-btn" title="Refresh" onClick={() => window.location.reload()}>
                <i className="bi bi-arrow-clockwise"></i>
              </button>
              <button className="action-btn" title="Home" onClick={() => navigate("/dashboard")}>
                <i className="bi bi-house-door"></i>
              </button>
            </div>

            {user && (
              <div className="user-menu-container">
                <button
                  className="user-menu-btn"
                  onClick={() => setShowUserMenu(!showUserMenu)}
                >
                  <div className="user-avatar">
                    <i className="bi bi-person-fill"></i>
                  </div>
                  <div className="user-info">
                    <span className="user-email">{user.email}</span>
                    {/* <span className="user-role">Admin</span> */}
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
                          <span className="dropdown-email">{user.email}</span>
                          <span className="dropdown-role">
                            {user.role === "pc" ? "Process Coordinator" : "Administrator"}
                          </span>
                        </div>
                      </div>
                      <div className="dropdown-divider"></div>
                      <div className="dropdown-divider"></div>
                      <button className="dropdown-item logout" onClick={handleLogout}>
                        <i className="bi bi-box-arrow-right"></i>
                        <span>Logout</span>
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Breadcrumbs */}
      {breadcrumbs && breadcrumbs.length > 0 && (
        <nav className="breadcrumb-nav">
          <div className="breadcrumb-inner">
            <ol className="breadcrumb-list">
              <li className="breadcrumb-item">
                <Link to="/dashboard" className="breadcrumb-link home">
                  <i className="bi bi-house-door-fill"></i>
                  <span>Home</span>
                </Link>
              </li>
              {breadcrumbs.map((crumb, index) => (
                <li key={index} className="breadcrumb-item">
                  <i className="bi bi-chevron-right breadcrumb-separator"></i>
                  {index === breadcrumbs.length - 1 ? (
                    <span className="breadcrumb-current">{crumb.name}</span>
                  ) : (
                    <Link to={crumb.path} className="breadcrumb-link">
                      {crumb.name}
                    </Link>
                  )}
                </li>
              ))}
            </ol>
          </div>
        </nav>
      )}

      {/* Main Content */}
      <main className="main-content">{children}</main>

      {/* Footer */}
      <footer className="main-footer">
        <div className="footer-inner">
          <div className="footer-left">
            <span>© 2026 VRN INC. All rights reserved.</span>
          </div>
          <div className="footer-right">
            <span className="footer-version">v1.0.0</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default Layout;