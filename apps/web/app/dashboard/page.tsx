"use client";

import React, { useState } from "react";
import styles from "./page.module.css";
import StatusPill from "../components/shared/StatusPill";

/* Arrow link icon used in card corners */
function ArrowUpRight() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <line x1="7" y1="17" x2="17" y2="7" />
      <polyline points="7 7 17 7 17 17" />
    </svg>
  );
}

const recentActivity = [
  { name: "Mohammad Salem", snippet: "Sure! let me check the other inquiry...", time: "44m ago", status: "qualified" as const },
  { name: "Layla Salem", snippet: "Thank you!", time: "56M ago", status: "pending" as const },
  { name: "Mohammad Salem", snippet: "What documents do I need?", time: "56M ago", status: "escalated" as const },
];

export default function DashboardPage() {
  const [tooltip, setTooltip] = useState<{ x: number, y: number, content: React.ReactNode } | null>(null);

  const handleMouseMove = (e: React.MouseEvent, content: React.ReactNode) => {
    setTooltip({ x: e.clientX, y: e.clientY, content });
  };
  const handleMouseLeave = () => {
    setTooltip(null);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-2xl)", paddingBottom: "var(--space-2xl)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h1 style={{ fontSize: "var(--font-size-3xl)", fontWeight: "bold", color: "var(--text-primary)", margin: 0 }}>
          Dashboard
        </h1>
        <button className={styles.exportBtn}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <polyline points="7 10 12 15 17 10" />
            <line x1="12" y1="15" x2="12" y2="3" />
          </svg>
          Export Report
        </button>
      </div>
      <div className={styles.grid} id="dashboard-page">

        {/* ─── ROW 1 — 4 top KPI cards ─── */}
      <div className={`${styles.card} ${styles.cardHighlight} ${styles.r1c1}`}>
        <div className={styles.cardHead}>
          <span className={styles.cardTitle}>Total conversations today</span>
          <span className={styles.arrow}><ArrowUpRight /></span>
        </div>
        <span className={styles.bigNum}>1,284</span>
        <span className={styles.sub}>All channels combined</span>
      </div>

      <div className={`${styles.card} ${styles.r1c2}`}>
        <div className={styles.cardHead}>
          <span className={styles.cardTitle}>Qualified leads</span>
          <span className={styles.arrow}><ArrowUpRight /></span>
        </div>
        <span className={styles.bigNum}>410</span>
        <span className={styles.sub}>Passed all criteria</span>
      </div>

      <div className={`${styles.card} ${styles.r1c3}`}>
        <div className={styles.cardHead}>
          <span className={styles.cardTitle}>Not qualified</span>
          <span className={styles.arrow}><ArrowUpRight /></span>
        </div>
        <span className={styles.bigNum}>330</span>
        <span className={styles.sub}>Failed one or more</span>
      </div>

      <div className={`${styles.card} ${styles.r1c4}`}>
        <div className={styles.cardHead}>
          <span className={styles.cardTitle}>Pending / in progress</span>
          <span className={styles.arrow}><ArrowUpRight /></span>
        </div>
        <span className={styles.bigNum}>44</span>
        <span className={styles.sub}>Awaiting officer</span>
      </div>

      {/* ─── ROW 2–3 — Middle section ─── */}
      {/* Col 1: Avg response time */}
      <div className={`${styles.card} ${styles.r2c1}`}>
        <div className={styles.cardHead}>
          <span className={styles.cardTitle}>Avg. response time</span>
          <span className={styles.arrow}><ArrowUpRight /></span>
        </div>
        <span className={styles.bigNum}>3.3</span>
        <span className={styles.sub}>Across all agents</span>
      </div>

      {/* Col 2: Open complaints */}
      <div className={`${styles.card} ${styles.r2c2}`}>
        <div className={styles.cardHead}>
          <span className={styles.cardTitle}>Open complaints</span>
          <span className={styles.arrow}><ArrowUpRight /></span>
        </div>
        <span className={styles.bigNum}>44</span>
        <span className={styles.sub}>Escalated to support</span>
      </div>

      {/* Col 3: Conversations by channel — TALL, spans rows 2-3 */}
      <div className={`${styles.card} ${styles.r2c3}`}>
        <div className={styles.cardHead}>
          <span className={styles.cardTitle}>Conversations by channel</span>
          <span className={styles.arrow}><ArrowUpRight /></span>
        </div>
        <span className={styles.sub}>This week — all inboxes</span>
        <div className={styles.barChart}>
          <div className={styles.barY}>
            {[400, 300, 200, 100, 0].map((v) => (
              <span key={v}>{v}</span>
            ))}
          </div>
          <div className={styles.bars}>
            {[
              { label: "Facebook", h: 85, val: 340 },
              { label: "Instagram", h: 38, val: 152 },
              { label: "WhatsApp", h: 68, val: 272 },
            ].map((b) => (
              <div 
                key={b.label} 
                className={styles.barCol}
                onMouseMove={(e) => handleMouseMove(e, <div><strong>{b.label}</strong><br/>{b.val} conversations</div>)}
                onMouseLeave={handleMouseLeave}
              >
                <div className={styles.barTrack}>
                  <div className={styles.barFill} style={{ height: `${b.h}%` }} />
                </div>
                <span className={styles.barLbl}>{b.label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Col 4: Campaign success rate — TALL, spans rows 2-3 */}
      <div className={`${styles.card} ${styles.r2c4}`}>
        <div className={styles.cardHead}>
          <span className={styles.cardTitle}>Campaign success rate</span>
          <span className={styles.arrow}><ArrowUpRight /></span>
        </div>
        <div className={styles.campaigns}>
          {[
            { name: "Personal Loan Q2", rate: 83 },
            { name: "Housing Loan", rate: 75 },
            { name: "SME Financing", rate: 55 },
            { name: "Auto Loan Apr", rate: 39 },
          ].map((c) => (
            <div key={c.name} className={styles.campRow}>
              <span className={styles.campName}>{c.name}</span>
              <div className={styles.campBar}>
                <div className={styles.campFill} style={{ width: `${c.rate}%` }} />
              </div>
              <span className={styles.campRate}>{c.rate}%</span>
            </div>
          ))}
        </div>
      </div>

      {/* Cols 1-2: Donut — Qualified vs Not Qualified */}
      <div className={`${styles.card} ${styles.r3c1}`}>
        <div className={styles.cardHead}>
          <div>
            <span className={styles.cardTitle}>Qualified vs. not qualified</span>
            <span className={styles.sub}>Today&apos;s lead distribution</span>
          </div>
          <span className={styles.arrow}><ArrowUpRight /></span>
        </div>
        <div className={styles.donutRow}>
          <div className={styles.donutWrap}>
            <svg viewBox="0 0 120 120" className={styles.donutSvg}>
              <circle cx="60" cy="60" r="48" fill="none" stroke="var(--content-border)" strokeWidth="16" />
              <circle cx="60" cy="60" r="48" fill="none" stroke="var(--brand-primary)" strokeWidth="16"
                strokeDasharray="166 135.6" strokeDashoffset="0" transform="rotate(-90 60 60)" 
                onMouseMove={(e) => handleMouseMove(e, <div><strong>Qualified</strong><br/>410 leads</div>)} onMouseLeave={handleMouseLeave} style={{ cursor: 'crosshair' }} />
              <circle cx="60" cy="60" r="48" fill="none" stroke="var(--brand-secondary)" strokeWidth="16"
                strokeDasharray="110 191.6" strokeDashoffset="-170" transform="rotate(-90 60 60)"
                onMouseMove={(e) => handleMouseMove(e, <div><strong>Not Qualified</strong><br/>330 leads</div>)} onMouseLeave={handleMouseLeave} style={{ cursor: 'crosshair' }} />
            </svg>
            <span className={styles.donutPct}>55%</span>
          </div>
          <div className={styles.legend}>
            <div className={styles.legendRow}>
              <span className={styles.dot} style={{ background: "var(--brand-primary)" }} />
              <span className={styles.legendLbl}>Qualified</span>
              <span className={styles.legendVal}>410</span>
            </div>
            <div className={styles.legendRow}>
              <span className={styles.dot} style={{ background: "var(--brand-secondary)" }} />
              <span className={styles.legendLbl}>Not qualified</span>
              <span className={styles.legendVal}>330</span>
            </div>
            <div className={styles.legendRow}>
              <span className={styles.dot} style={{ background: "var(--text-muted)" }} />
              <span className={styles.legendLbl}>Pending</span>
              <span className={styles.legendVal}>99</span>
            </div>
          </div>
        </div>
      </div>

      {/* ─── ROW 4 — Recent Activity + Daily Volume ─── */}
      {/* Recent Activity */}
      <div className={`${styles.card} ${styles.r4c1}`}>
        <div className={styles.cardHead}>
          <div>
            <span className={styles.cardTitle}>Recent activity</span>
            <span className={styles.sub}>Latest conversations</span>
          </div>
          <span className={styles.arrow}><ArrowUpRight /></span>
        </div>
        <div className={styles.actList}>
          {recentActivity.map((a, i) => (
            <div key={i} className={styles.actItem}>
              <div className={styles.actAvatar}>
                {a.name.split(" ").map(n => n[0]).join("")}
              </div>
              <div className={styles.actBody}>
                <div className={styles.actTop}>
                  <span className={styles.actName}>{a.name}</span>
                  <span className={styles.actTime}>{a.time}</span>
                </div>
                <div className={styles.actBot}>
                  <span className={styles.actSnip}>{a.snippet}</span>
                  <StatusPill status={a.status} />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Daily Conversation Volume */}
      <div className={`${styles.card} ${styles.r4c2}`}>
        <div className={styles.cardHead}>
          <div>
            <span className={styles.cardTitle}>Daily conversation volume</span>
            <span className={styles.sub}>Last 30 days — all channels</span>
          </div>
          <span className={styles.arrow}><ArrowUpRight /></span>
        </div>
        <div className={styles.chLegend}>
          {[
            { n: "Instagram", c: "var(--brand-primary)" },
            { n: "Facebook", c: "var(--brand-secondary)" },
            { n: "Whatsapp", c: "var(--brand-primary-dark)" },
          ].map((ch) => (
            <div key={ch.n} className={styles.chItem}>
              <span className={styles.chDot} style={{ background: ch.c }} />
              <span>{ch.n}</span>
            </div>
          ))}
        </div>
        <div className={styles.areaWrap}>
          <div className={styles.areaY}>
            {[140, 120, 100, 80, 60, 40, 20, 0].map(v => (
              <span key={v}>{v}</span>
            ))}
          </div>
          <div className={styles.areaSvgWrap}>
            <svg width="100%" height="100%" viewBox="0 0 500 180" preserveAspectRatio="none">
              <defs>
                <linearGradient id="g1" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--brand-primary)" stopOpacity="0.5" />
                  <stop offset="100%" stopColor="var(--brand-primary)" stopOpacity="0.02" />
                </linearGradient>
                <linearGradient id="g2" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--brand-secondary)" stopOpacity="0.4" />
                  <stop offset="100%" stopColor="var(--brand-secondary)" stopOpacity="0.02" />
                </linearGradient>
                <linearGradient id="g3" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--brand-primary-dark)" stopOpacity="0.35" />
                  <stop offset="100%" stopColor="var(--brand-primary-dark)" stopOpacity="0.02" />
                </linearGradient>
              </defs>
              {/* Area fills — stacked */}
              <path d="M0,100 C60,80 120,55 180,50 C240,45 300,70 360,55 C420,40 460,30 500,25 L500,180 L0,180Z" fill="url(#g1)" />
              <path d="M0,120 C60,105 120,80 180,78 C240,76 300,90 360,80 C420,70 460,60 500,55 L500,180 L0,180Z" fill="url(#g2)" />
              <path d="M0,140 C60,128 120,108 180,105 C240,102 300,118 360,108 C420,95 460,88 500,82 L500,180 L0,180Z" fill="url(#g3)" />
              {/* Lines */}
              <path d="M0,100 C60,80 120,55 180,50 C240,45 300,70 360,55 C420,40 460,30 500,25" fill="none" stroke="var(--brand-primary)" strokeWidth="2" />
              <path d="M0,120 C60,105 120,80 180,78 C240,76 300,90 360,80 C420,70 460,60 500,55" fill="none" stroke="var(--brand-secondary)" strokeWidth="1.5" />
              <path d="M0,140 C60,128 120,108 180,105 C240,102 300,118 360,108 C420,95 460,88 500,82" fill="none" stroke="var(--brand-primary-dark)" strokeWidth="1.5" />
            </svg>
            <div style={{ position: "absolute", inset: 0, display: "flex" }}>
              {[
                { day: "Monday", insta: 100, fb: 120, wa: 140 },
                { day: "Tuesday", insta: 80, fb: 105, wa: 128 },
                { day: "Wednesday", insta: 55, fb: 80, wa: 108 },
                { day: "Thursday", insta: 50, fb: 78, wa: 105 },
                { day: "Friday", insta: 45, fb: 76, wa: 102 },
              ].map((d) => (
                <div 
                  key={d.day} 
                  style={{ flex: 1, cursor: 'crosshair' }} 
                  onMouseMove={(e) => handleMouseMove(e, <div><strong>{d.day}</strong><br/>Whatsapp: {d.wa}<br/>Facebook: {d.fb}<br/>Instagram: {d.insta}</div>)}
                  onMouseLeave={handleMouseLeave}
                />
              ))}
            </div>
          </div>
        </div>
        <div className={styles.areaX}>
          <span>Monday</span><span>Tuesday</span><span>Wednesday</span><span>Thursday</span><span>Friday</span>
        </div>
      </div>
      {tooltip && (
        <div
          style={{
            position: "fixed",
            left: tooltip.x,
            top: tooltip.y - 15,
            transform: "translate(-50%, -100%)",
            backgroundColor: "#171717",
            color: "#fff",
            padding: "8px 12px",
            borderRadius: "6px",
            fontSize: "12px",
            pointerEvents: "none",
            zIndex: 9999,
            whiteSpace: "pre-wrap",
            boxShadow: "0 4px 12px rgba(0,0,0,0.15)",
            border: "1px solid rgba(255,255,255,0.1)",
            lineHeight: 1.4
          }}
        >
          {tooltip.content}
        </div>
      )}
      </div>
    </div>
  );
}
