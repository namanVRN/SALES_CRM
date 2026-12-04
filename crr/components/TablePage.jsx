"use client";

// Frame used by every list page: gradient header + background shapes (SALES_CRM TablePages.css)

export function TablePageFrame({ icon, grad, title, subtitle, stats = [], actions, children }) {
  return (
    <div className="table-page-container">
      <div className="table-page-bg">
        <div className="table-bg-shape table-bg-shape-1" style={{ background: grad }}></div>
        <div className="table-bg-shape table-bg-shape-2" style={{ background: grad }}></div>
      </div>

      <div className="table-page-header" style={{ background: grad }}>
        <div className="header-content">
          <div className="header-icon">
            <i className={`bi ${icon}`}></i>
          </div>
          <div className="header-text">
            <h1>{title}</h1>
            <p>{subtitle}</p>
          </div>
        </div>
        <div className="header-stats" style={{ display: "flex", gap: 12, alignItems: "center" }}>
          {actions}
          {stats.map((s) => (
            <div className="stat-box" key={s.label}>
              <span className="stat-number">{s.value}</span>
              <span className="stat-label">{s.label}</span>
            </div>
          ))}
        </div>
      </div>

      {children}
    </div>
  );
}

export function SkeletonTable({ rowsCount = 8 }) {
  return (
    <div className="p-4">
      <div className="table-responsive">
        <table className="table align-middle mb-0">
          <tbody>
            {Array.from({ length: rowsCount }).map((_, i) => (
              <tr key={i}>
                <td style={{ width: "35%" }}>
                  <div className="d-flex align-items-center gap-3">
                    <div className="skeleton-circle"></div>
                    <div className="flex-grow-1">
                      <div className="skeleton-line w-100 mb-2"></div>
                      <div className="skeleton-line w-60"></div>
                    </div>
                  </div>
                </td>
                <td><div className="skeleton-line w-80"></div></td>
                <td><div className="skeleton-line w-70"></div></td>
                <td className="text-center"><div className="skeleton-button mx-auto"></div></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function EmptyState({ icon = "bi-inbox", title, text, error, action }) {
  return (
    <div className="table-empty">
      <div className={`empty-icon ${error ? "error" : ""}`}>
        <i className={`bi ${icon}`}></i>
      </div>
      <h3>{title}</h3>
      {text && <p>{text}</p>}
      {action}
    </div>
  );
}

export const TH = ({ icon, children, className }) => (
  <th className={className}>
    <div className="th-content">
      {icon && <i className={`bi ${icon}`}></i>} {children}
    </div>
  </th>
);