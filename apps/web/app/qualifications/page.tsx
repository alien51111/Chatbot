"use client";

import React from "react";
import styles from "./page.module.css";
import StatusPill from "../components/shared/StatusPill";
import ChannelBadge from "../components/shared/ChannelBadge";
import { SearchIcon, DownloadIcon, FilterIcon } from "../components/icons";

const qualifiedUsers = [
  { name: "Ahmed Hassan", phone: "+964 770 123 4567", date: "Apr 3, 2026", channel: "whatsapp" as const, branch: "Baghdad Central", age: true, business: true, guarantor: true, geo: true },
  { name: "Fatima Noor", phone: "+964 750 987 6543", date: "Apr 2, 2026", channel: "facebook" as const, branch: "Erbil Main", age: true, business: true, guarantor: true, geo: true },
  { name: "Nadia Ahmed", phone: "+964 780 555 1234", date: "Apr 1, 2026", channel: "whatsapp" as const, branch: "Basra South", age: true, business: true, guarantor: true, geo: true },
  { name: "Zainab Youssef", phone: "+964 770 888 9999", date: "Mar 31, 2026", channel: "instagram" as const, branch: "Baghdad Central", age: true, business: true, guarantor: true, geo: true },
];

const notQualifiedUsers = [
  { name: "Omar Ibrahim", phone: "+964 750 111 2222", date: "Apr 3, 2026", channel: "instagram" as const, branch: "Sulaymaniyah", age: false, business: true, guarantor: true, geo: true },
  { name: "Ali Karim", phone: "+964 780 333 4444", date: "Apr 2, 2026", channel: "facebook" as const, branch: "Mosul", age: true, business: false, guarantor: true, geo: true },
  { name: "Mohammed Saleh", phone: "+964 770 555 6666", date: "Apr 1, 2026", channel: "whatsapp" as const, branch: "Kirkuk", age: true, business: true, guarantor: false, geo: true },
];

export default function QualificationsPage() {
  return (
    <div className={styles.qualifications} id="qualifications-page">
      <div className={styles.pageHeader}>
        <h1 className={styles.pageTitle}>Qualifications</h1>
        <p className={styles.pageSubtitle}>Loan qualification assessment overview</p>
      </div>

      {/* Top Statistics Bar */}
      <section className={styles.statsBar} id="qual-stats">
        <div className={styles.statCard}>
          <span className={styles.statValue}>531</span>
          <span className={styles.statLabel}>Total Assessed</span>
        </div>
        <div className={`${styles.statCard} ${styles.statGreen}`}>
          <span className={styles.statValue}>342</span>
          <span className={styles.statLabel}>Qualified</span>
        </div>
        <div className={`${styles.statCard} ${styles.statRed}`}>
          <span className={styles.statValue}>189</span>
          <span className={styles.statLabel}>Not Qualified</span>
        </div>
        <div className={styles.statCard}>
          <span className={styles.statValue}>64.4%</span>
          <span className={styles.statLabel}>Acceptance Rate</span>
        </div>

        {/* Mini Donut */}
        <div className={styles.miniDonut}>
          <svg width="80" height="80" viewBox="0 0 80 80">
            <circle cx="40" cy="40" r="30" fill="none" stroke="var(--content-border)" strokeWidth="10" />
            <circle cx="40" cy="40" r="30" fill="none" stroke="var(--status-qualified)" strokeWidth="10"
              strokeDasharray="121 188" strokeDashoffset="0" strokeLinecap="round" />
          </svg>
        </div>
      </section>

      {/* Filters & Search */}
      <section className={styles.filterBar} id="qual-filters">
        <div className={styles.searchBox}>
          <SearchIcon size={16} />
          <input type="text" placeholder="Search by name or phone..." className={styles.searchInput} />
        </div>
        <div className={styles.filterChips}>
          <button className={styles.chipActive}>All</button>
          <button className={styles.chip}>This Week</button>
          <button className={styles.chip}>This Month</button>
          <button className={`${styles.chip} ${styles.chipIcon}`}>
            <FilterIcon size={14} /> Filters
          </button>
        </div>
        <button className={styles.exportBtn} id="qual-export">
          <DownloadIcon size={16} /> Export
        </button>
      </section>

      {/* Two-Column User List */}
      <section className={styles.columnsGrid} id="qual-columns">
        {/* Qualified Column */}
        <div className={styles.column}>
          <div className={`${styles.columnHeader} ${styles.columnGreen}`}>
            <span>✓ Qualified</span>
            <span className={styles.columnCount}>{qualifiedUsers.length}</span>
          </div>
          <div className={styles.cardList}>
            {qualifiedUsers.map((user, i) => (
              <div key={i} className={styles.userCard}>
                <div className={styles.userCardTop}>
                  <div className={styles.userInfo}>
                    <span className={styles.userName}>{user.name}</span>
                    <span className={styles.userPhone}>{user.phone}</span>
                  </div>
                  <ChannelBadge channel={user.channel} />
                </div>
                <div className={styles.userMeta}>
                  <span>{user.date}</span>
                  <span>{user.branch}</span>
                </div>
                <div className={styles.criteriaList}>
                  <span className={styles.criteriaPass}>✓ Age ≥ 21</span>
                  <span className={styles.criteriaPass}>✓ Business ≥ 2 years</span>
                  <span className={styles.criteriaPass}>✓ Has guarantor</span>
                  <span className={styles.criteriaPass}>✓ Approved area</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Not Qualified Column */}
        <div className={styles.column}>
          <div className={`${styles.columnHeader} ${styles.columnRed}`}>
            <span>✗ Not Qualified</span>
            <span className={styles.columnCount}>{notQualifiedUsers.length}</span>
          </div>
          <div className={styles.cardList}>
            {notQualifiedUsers.map((user, i) => (
              <div key={i} className={styles.userCard}>
                <div className={styles.userCardTop}>
                  <div className={styles.userInfo}>
                    <span className={styles.userName}>{user.name}</span>
                    <span className={styles.userPhone}>{user.phone}</span>
                  </div>
                  <ChannelBadge channel={user.channel} />
                </div>
                <div className={styles.userMeta}>
                  <span>{user.date}</span>
                  <span>{user.branch}</span>
                </div>
                <div className={styles.criteriaList}>
                  <span className={user.age ? styles.criteriaPass : styles.criteriaFail}>
                    {user.age ? "✓" : "✗"} Age ≥ 21
                  </span>
                  <span className={user.business ? styles.criteriaPass : styles.criteriaFail}>
                    {user.business ? "✓" : "✗"} Business ≥ 2 years
                  </span>
                  <span className={user.guarantor ? styles.criteriaPass : styles.criteriaFail}>
                    {user.guarantor ? "✓" : "✗"} Has guarantor
                  </span>
                  <span className={user.geo ? styles.criteriaPass : styles.criteriaFail}>
                    {user.geo ? "✓" : "✗"} Approved area
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
