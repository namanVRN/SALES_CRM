"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import AppShell, { useUser } from "@/components/AppShell";
import { STAGES, STAGE_META, api, leadsUrl, DoerBadge, roleLabel, withBase } from "@/lib/ui";


export default function HomePage() {
  return (
    <AppShell breadcrumbs={[]}>
      <Dashboard />
    </AppShell>
  );
}

function Dashboard() {
  const user = useUser();
  const router = useRouter();
  const isAdmin = user.role === "Admin";
  const [stats, setStats] = useState(null);
  const [doerStats, setDoerStats] = useState([]);
  const [pending, setPending] = useState(0);

  useEffect(() => {
    api("/api/leads/stats")
      .then((d) => {
        setStats(d.stats);
        setDoerStats(d.doerStats || []);
      })
      .catch(() => setStats({}));
    if (isAdmin) api("/api/lead-database").then((d) => setPending((d.leads || []).length)).catch(() => {});
  }, [isAdmin]);

  const n = (k) => (stats ? stats[k] ?? 0 : "…");

  const quickCards = [
    { title: "All Leads", desc: "Every lead in the NBD CRR pipeline", icon: "bi-people-fill", path: "/leads", color: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)", count: n("totalLeads") },
    { title: "Today's Follow-ups", desc: "Leads planned for today", icon: "bi-calendar-day-fill", path: leadsUrl({ scope: "today" }), color: "linear-gradient(135deg, #10b981 0%, #059669 100%)", count: n("todaysFollowUps") },
    { title: "Overdue", desc: "Follow-ups that are past their time", icon: "bi-alarm-fill", path: leadsUrl({ scope: "overdue" }), color: "linear-gradient(135deg, #ef4444 0%, #f97316 100%)", count: n("overdueFollowUps") },
    { title: "Add New Lead", desc: "Create a lead and assign a doer", icon: "bi-person-plus-fill", path: "/leads/new", color: "linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)" },
    ...(isAdmin
      ? [
          { title: "Assign Leads", desc: "Unassigned leads from Lead Database", icon: "bi-person-check-fill", path: "/assign", color: "linear-gradient(135deg, #f093fb 0%, #f5576c 100%)", count: pending },
          { title: "Manage Users", desc: "Doers & admins from the USERS sheet", icon: "bi-shield-lock-fill", path: "/users", color: "linear-gradient(135deg, #8b5cf6 0%, #6366f1 100%)" },
        ]
      : []),
    { title: "Inventory", desc: "Project units, availability & rates", icon: "bi-buildings-fill", href: withBase("/inventory.html"), color: "linear-gradient(135deg, #f59e0b 0%, #ec4899 100%)" },
  ];

  return (
    <div className="dashboard-container">
      <div className="dashboard-bg">
        <div className="bg-shape shape-1"></div>
        <div className="bg-shape shape-2"></div>
        <div className="bg-shape shape-3"></div>
      </div>

      {/* Welcome */}
      <div className="welcome-section">
        <div className="welcome-content">
          <div className="welcome-avatar">
            <i className="bi bi-person-circle"></i>
          </div>
          <div className="welcome-text">
            <h1>Welcome Back, {user.name}!</h1>
            <p>
              <i className="bi bi-envelope-fill"></i>
              {user.email}
            </p>
            <div className="user-role-badge">
              <i className="bi bi-shield-check-fill"></i>
              <span>{roleLabel(user.role)}</span>
              <span className="module-tag">• NBD CRR Module</span>
            </div>
          </div>
        </div>
        <div className="welcome-stats">
          <div className="stat-item">
            <span className="stat-number">{n("totalLeads")}</span>
            <span className="stat-label">{isAdmin ? "Total Leads" : "My Leads"}</span>
          </div>
          <div className="stat-divider"></div>
          <div className="stat-item">
            <span className="stat-number">{n("todaysFollowUps")}</span>
            <span className="stat-label">Today</span>
          </div>
          <div className="stat-divider"></div>
          <div className="stat-item">
            <span className="stat-number">{n("overdueFollowUps")}</span>
            <span className="stat-label">Overdue</span>
          </div>
        </div>
      </div>

      {/* Process steps */}
      <div className="section-header">
        <h2>
          <i className="bi bi-diagram-3-fill"></i>
          NBD CRR Process
        </h2>
        <p>Each lead sits in one step — open a step to work its leads</p>
      </div>

      <div className="nbdin-cards-grid">
        {STAGES.map((stage, index) => {
          const m = STAGE_META[stage];
          return (
            <div
              key={stage}
              className="nbdin-card"
              onClick={() => router.push(leadsUrl({ stage }))}
              style={{ animationDelay: `${index * 0.1}s`, "--card-color": m.color }}
            >
              <div className="nbdin-step-badge" style={{ background: m.grad }}>
                {m.step ? `Step ${m.step}` : stage === "Booked" ? "Closed" : "Dropped"}
              </div>

              <div className="nbdin-card-icon-wrapper">
                <div className="nbdin-card-icon-bg" style={{ background: m.grad }}></div>
                <div className="nbdin-card-icon" style={{ background: m.grad }}>
                  <i className={`bi ${m.icon}`}></i>
                </div>
              </div>

              <div className="nbdin-card-content">
                <h3>{stage === "Dropped" ? "Dropped Leads" : stage}</h3>
                <p>{m.desc}</p>
                <div className="nbd-stage-count" style={{ color: m.color }}>
                  {stats ? stats.byStage?.[stage] ?? 0 : "…"}
                  <small>leads</small>
                </div>
              </div>

              <button className="nbdin-card-btn" style={{ background: m.grad }}>
                <span>View</span>
                <i className="bi bi-arrow-right"></i>
              </button>

              <div className="nbdin-card-gradient" style={{ background: m.grad }}></div>
            </div>
          );
        })}
      </div>

      {/* Quick access */}
      <div className="section-header">
        <h2>
          <i className="bi bi-grid-fill"></i>
          Quick Access
        </h2>
        <p>Shortcuts for your daily work</p>
      </div>

      <div className="cards-grid">
        {quickCards.map((card, index) => {
          const inner = (
            <div className="dashboard-card">
              <div className="card-icon-wrapper" style={{ background: card.color }}>
                <i className={`bi ${card.icon}`}></i>
              </div>
              <div className="card-content">
                <h3>
                  {card.title}
                  {card.count !== undefined && <span className="nbd-count-pill">{card.count}</span>}
                </h3>
                <p>{card.desc}</p>
              </div>
              <div className="card-arrow">
                <i className="bi bi-arrow-right-circle-fill"></i>
              </div>
              <div className="card-hover-bg" style={{ background: card.color }}></div>
            </div>
          );
          return card.href ? (
            <a href={card.href} key={card.title} className="dashboard-card-link" style={{ animationDelay: `${index * 0.1}s` }}>
              {inner}
            </a>
          ) : (
            <Link href={card.path} key={card.title} className="dashboard-card-link" style={{ animationDelay: `${index * 0.1}s` }}>
              {inner}
            </Link>
          );
        })}
      </div>

      {/* Doer-wise summary (admin) */}
      {isAdmin && doerStats.length > 0 && (
        <>
          <div className="section-header">
            <h2>
              <i className="bi bi-person-lines-fill"></i>
              Project Advisor-wise Summary
            </h2>
            <p>Click a Project Advisor to see their leads</p>
          </div>
          <div className="table-section" style={{ marginBottom: 40 }}>
            <div className="table-wrapper">
              <table className="modern-table nbdin-table">
                <thead>
                  <tr>
                    <th><div className="th-content"><i className="bi bi-person-badge"></i> Project Advisor</div></th>
                    <th><div className="th-content"><i className="bi bi-collection"></i> Total</div></th>
                    <th><div className="th-content"><i className="bi bi-hourglass-split"></i> Open</div></th>
                    <th><div className="th-content"><i className="bi bi-calendar-day"></i> Today</div></th>
                    <th><div className="th-content"><i className="bi bi-alarm"></i> Overdue</div></th>
                    <th><div className="th-content"><i className="bi bi-trophy"></i> Booked</div></th>
                    <th><div className="th-content"><i className="bi bi-x-octagon"></i> Dropped</div></th>
                  </tr>
                </thead>
                <tbody>
                  {doerStats.map((d) => (
                    <tr key={d.email || d.name} style={{ cursor: "pointer" }} onClick={() => router.push(leadsUrl({ doer: d.email }))}>
                      <td><DoerBadge name={d.name} email={d.email} /></td>
                      <td><strong>{d.total}</strong></td>
                      <td>{d.open}</td>
                      <td>{d.today}</td>
                      <td style={{ color: d.overdue ? "#dc2626" : undefined, fontWeight: d.overdue ? 700 : undefined }}>{d.overdue}</td>
                      <td style={{ color: "#059669", fontWeight: 600 }}>{d.booked}</td>
                      <td style={{ color: "#dc2626", cursor: "pointer" }}>{d.dropped}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}