"use client";

import React from "react";
import styles from "./page.module.css";

const roles = [
  {
    name: "Admin / Management",
    color: "var(--brand-primary)",
    tabs: "All tabs",
    permissions: [
      "Full access to all features",
      "Manage users & roles",
      "Edit chatbot flows",
      "Manage AI knowledge base",
      "Export all reports",
    ],
  },
  {
    name: "Loan Officer",
    color: "var(--status-qualified)",
    tabs: "Dashboard · Qualifications · AI Responses · Reports",
    permissions: [
      "View & respond to loan conversations",
      "Update qualification status",
      "Regional data only",
      "Cannot edit flows or knowledge base",
    ],
  },
  {
    name: "Customer Support",
    color: "var(--status-in-progress)",
    tabs: "Dashboard · Customer Support · Reports (limited)",
    permissions: [
      "View & respond to escalated chats",
      "Mark tickets as resolved",
      "Cannot access Qualifications data",
      "Cannot edit flows or knowledge base",
    ],
  },
];

export default function RolesPage() {
  return (
    <div className={styles.roles} id="roles-permissions-page">
      <div className={styles.pageHeader}>
        <h1 className={styles.pageTitle}>Roles & Permissions</h1>
        <p className={styles.pageSubtitle}>Manage access control for dashboard users</p>
      </div>

      <section className={styles.rolesGrid}>
        {roles.map((role, i) => (
          <div key={i} className={styles.roleCard}>
            <div className={styles.roleHeader} style={{ borderLeftColor: role.color }}>
              <h2 className={styles.roleName}>{role.name}</h2>
              <span className={styles.roleTabs}>{role.tabs}</span>
            </div>
            <div className={styles.permissionList}>
              <span className={styles.permTitle}>Permissions</span>
              {role.permissions.map((perm, j) => (
                <div key={j} className={styles.permItem}>
                  <span className={styles.permDot} style={{ background: role.color }} />
                  <span>{perm}</span>
                </div>
              ))}
            </div>
            <button className={styles.editRoleBtn}>Edit Permissions</button>
          </div>
        ))}
      </section>

      {/* Access Matrix Table */}
      <section className={styles.matrixSection}>
        <h2 className={styles.matrixTitle}>Permission Matrix</h2>
        <div className={styles.matrixTable}>
          <div className={styles.matrixHeader}>
            <span className={styles.matrixFeature}>Feature</span>
            <span className={styles.matrixRole}>Admin</span>
            <span className={styles.matrixRole}>Loan Officer</span>
            <span className={styles.matrixRole}>Customer Support</span>
          </div>
          {[
            { feature: "Dashboard Overview", admin: true, officer: true, support: true },
            { feature: "Qualifications Tab", admin: true, officer: true, support: false },
            { feature: "AI-Powered Responses", admin: true, officer: true, support: false },
            { feature: "Customer Support Tab", admin: true, officer: false, support: true },
            { feature: "Automated Flows", admin: true, officer: false, support: false },
            { feature: "Reports & Analytics", admin: true, officer: true, support: true },
            { feature: "General Settings", admin: true, officer: false, support: false },
            { feature: "Manage AI Knowledge", admin: true, officer: false, support: false },
            { feature: "Manage Users & Roles", admin: true, officer: false, support: false },
            { feature: "Export Reports", admin: true, officer: true, support: false },
          ].map((row, i) => (
            <div key={i} className={styles.matrixRow}>
              <span className={styles.matrixFeature}>{row.feature}</span>
              <span className={`${styles.matrixCell} ${row.admin ? styles.allowed : styles.denied}`}>
                {row.admin ? "✓" : "✗"}
              </span>
              <span className={`${styles.matrixCell} ${row.officer ? styles.allowed : styles.denied}`}>
                {row.officer ? "✓" : "✗"}
              </span>
              <span className={`${styles.matrixCell} ${row.support ? styles.allowed : styles.denied}`}>
                {row.support ? "✓" : "✗"}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
