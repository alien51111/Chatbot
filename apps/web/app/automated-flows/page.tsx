"use client";

import React from "react";
import styles from "./page.module.css";
import { PlusIcon, MoreIcon, SearchIcon } from "../components/icons";

const flows = [
  {
    name: "Loan Qualification Flow",
    trigger: "apply, loan, قرض",
    status: "active",
    lastEdited: "Apr 2, 2026",
    nodes: 8,
  },
  {
    name: "Loan Info Flow",
    trigger: "info, details, تفاصيل",
    status: "active",
    lastEdited: "Mar 28, 2026",
    nodes: 5,
  },
  {
    name: "Branch Locator",
    trigger: "branch, location, فرع",
    status: "active",
    lastEdited: "Mar 25, 2026",
    nodes: 3,
  },
  {
    name: "Complaint Flow",
    trigger: "complaint, شكوى, help",
    status: "active",
    lastEdited: "Mar 20, 2026",
    nodes: 6,
  },
  {
    name: "Welcome & Main Menu",
    trigger: "start, hello, مرحبا",
    status: "active",
    lastEdited: "Mar 15, 2026",
    nodes: 4,
  },
  {
    name: "Re-engagement Campaign",
    trigger: "(scheduled)",
    status: "draft",
    lastEdited: "Mar 10, 2026",
    nodes: 7,
  },
];

const nodeTypes = [
  { type: "Message", color: "var(--brand-primary)", icon: "💬" },
  { type: "Question", color: "var(--brand-accent)", icon: "❓" },
  { type: "Condition", color: "var(--status-pending)", icon: "⚡" },
  { type: "Transfer", color: "var(--status-in-progress)", icon: "↗️" },
  { type: "End", color: "var(--status-not-qualified)", icon: "⏹️" },
];

export default function AutomatedFlowsPage() {
  return (
    <div className={styles.flows} id="automated-flows-page">
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle}>Automated Flows</h1>
          <p className={styles.pageSubtitle}>Manage chatbot conversation decision trees</p>
        </div>
        <button className={styles.createBtn} id="create-new-flow">
          <PlusIcon size={16} /> Create New Flow
        </button>
      </div>

      {/* Search & Filter */}
      <div className={styles.toolbar}>
        <div className={styles.searchBox}>
          <SearchIcon size={16} />
          <input type="text" placeholder="Search flows..." className={styles.searchInput} />
        </div>
        <div className={styles.filterChips}>
          <button className={styles.chipActive}>All</button>
          <button className={styles.chip}>Active</button>
          <button className={styles.chip}>Draft</button>
        </div>
      </div>

      {/* Flow List */}
      <section className={styles.flowList} id="flow-list">
        <div className={styles.listHeader}>
          <span className={styles.colName}>Flow Name</span>
          <span className={styles.colTrigger}>Trigger Keywords</span>
          <span className={styles.colStatus}>Status</span>
          <span className={styles.colNodes}>Nodes</span>
          <span className={styles.colDate}>Last Edited</span>
          <span className={styles.colActions}>Actions</span>
        </div>
        {flows.map((flow, i) => (
          <div key={i} className={styles.flowRow}>
            <span className={styles.flowName}>{flow.name}</span>
            <span className={styles.flowTrigger}>{flow.trigger}</span>
            <span className={`${styles.flowStatus} ${flow.status === "active" ? styles.statusActive : styles.statusDraft}`}>
              {flow.status}
            </span>
            <span className={styles.flowNodes}>{flow.nodes}</span>
            <span className={styles.flowDate}>{flow.lastEdited}</span>
            <div className={styles.flowActions}>
              <button className={styles.editBtn}>Edit</button>
              <button className={styles.dupBtn}>Duplicate</button>
              <button className={styles.deleteBtn}>Delete</button>
            </div>
          </div>
        ))}
      </section>

      {/* Flow Editor Preview (placeholder) */}
      <section className={styles.editorPreview} id="flow-editor-preview">
        <div className={styles.editorHeader}>
          <h2 className={styles.editorTitle}>Flow Editor Preview</h2>
          <span className={styles.editorHint}>Click &quot;Edit&quot; on any flow to open the visual editor</span>
        </div>
        <div className={styles.editorCanvas}>
          {/* Node type legend */}
          <div className={styles.nodeLegend}>
            <span className={styles.legendTitle}>Node Types</span>
            {nodeTypes.map((node) => (
              <div key={node.type} className={styles.nodeType}>
                <span className={styles.nodeIcon} style={{ background: node.color }}>{node.icon}</span>
                <span>{node.type}</span>
              </div>
            ))}
          </div>

          {/* Visual placeholder nodes */}
          <div className={styles.flowCanvas}>
            <div className={styles.canvasNode} style={{ borderColor: "var(--brand-primary)" }}>
              <span className={styles.nodeLabel}>Welcome Message</span>
              <span className={styles.nodeType2}>Message Node</span>
            </div>
            <div className={styles.canvasConnector} />
            <div className={styles.canvasNode} style={{ borderColor: "var(--brand-accent)" }}>
              <span className={styles.nodeLabel}>Show Main Menu</span>
              <span className={styles.nodeType2}>Question (4 options)</span>
            </div>
            <div className={styles.canvasBranch}>
              <div className={styles.branchLine} />
              <div className={styles.branchOptions}>
                <span className={styles.branchOption}>A. Apply for Loan</span>
                <span className={styles.branchOption}>B. View Loan Details</span>
                <span className={styles.branchOption}>C. Branch Locator</span>
                <span className={styles.branchOption}>D. Speak to Agent</span>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
