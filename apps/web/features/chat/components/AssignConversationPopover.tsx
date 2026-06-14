"use client";

import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import styles from "./AssignConversationPopover.module.css";
import { formatRoleLabel, memberInitials } from "@/lib/roleLabels";
import type { TeamMemberOption } from "@/features/chat/services/teamApi";

type AssignConversationPopoverProps = {
  open: boolean;
  anchorRef: React.RefObject<HTMLElement | null>;
  members: TeamMemberOption[];
  assignedMemberId?: string | null;
  onSelect: (member: TeamMemberOption) => void;
  onUnassign: () => void;
  onClose: () => void;
  searchPlaceholder?: string;
  unassignLabel?: string;
};

export default function AssignConversationPopover({
  open,
  anchorRef,
  members,
  assignedMemberId,
  onSelect,
  onUnassign,
  onClose,
  searchPlaceholder = "Search team members...",
  unassignLabel = "Unassign",
}: AssignConversationPopoverProps) {
  const menuRef = useRef<HTMLDivElement>(null);
  const [search, setSearch] = useState("");
  const [box, setBox] = useState<{ top: number; left: number; width: number } | null>(null);

  useLayoutEffect(() => {
    if (!open || !anchorRef.current) return;

    const el = anchorRef.current;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      const pad = 8;
      const width = Math.min(240, window.innerWidth - pad * 2);
      let left = rect.left;
      if (left + width > window.innerWidth - pad) {
        left = window.innerWidth - width - pad;
      }
      left = Math.max(pad, left);

      let top = rect.bottom + 6;
      const estimatedHeight = 300;
      if (top + estimatedHeight > window.innerHeight - pad) {
        top = Math.max(pad, rect.top - estimatedHeight - 6);
      }

      setBox({ top, left, width });
    };

    measure();
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [open, anchorRef]);

  useEffect(() => {
    if (!open) {
      setSearch("");
      return;
    }

    const onPointer = (event: MouseEvent) => {
      const target = event.target as Node;
      if (menuRef.current?.contains(target)) return;
      if (anchorRef.current?.contains(target)) return;
      onClose();
    };

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };

    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, anchorRef, onClose]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return members;
    return members.filter(
      (member) =>
        member.fullName.toLowerCase().includes(q) ||
        member.email.toLowerCase().includes(q) ||
        formatRoleLabel(member.role).toLowerCase().includes(q),
    );
  }, [members, search]);

  if (!open || typeof document === "undefined" || !box) return null;

  return createPortal(
    <div
      ref={menuRef}
      className={styles.popover}
      style={{ top: box.top, left: box.left, width: box.width }}
      role="listbox"
      aria-label="Assign conversation"
      onClick={(e) => e.stopPropagation()}
    >
      <div className={styles.searchWrap}>
        <input
          type="search"
          className={styles.searchInput}
          placeholder={searchPlaceholder}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          autoFocus
        />
      </div>

      <div className={styles.memberList}>
        {filtered.length === 0 ? (
          <p className={styles.emptyHint}>No team members match your search.</p>
        ) : (
          filtered.map((member) => {
            const isCurrent = assignedMemberId === member.id;
            return (
              <button
                key={member.id}
                type="button"
                role="option"
                aria-selected={isCurrent}
                className={`${styles.memberItem} ${isCurrent ? styles.memberItemCurrent : ""}`}
                onClick={() => onSelect(member)}
              >
                <span className={styles.memberAvatar}>{member.initials || memberInitials(member.fullName)}</span>
                <span className={styles.memberMeta}>
                  <span className={styles.memberName}>{member.fullName}</span>
                  <span className={styles.memberRole}>{formatRoleLabel(member.role)}</span>
                </span>
                {isCurrent ? <span className={styles.currentMark} aria-hidden>✓</span> : null}
              </button>
            );
          })
        )}
      </div>

      {assignedMemberId ? (
        <button type="button" className={styles.unassignBtn} onClick={onUnassign}>
          {unassignLabel}
        </button>
      ) : null}
    </div>,
    document.body,
  );
}
