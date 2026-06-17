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
  /** Where to anchor the menu relative to the trigger. */
  placement?: "auto" | "bottom-start";
};

function measurePopoverBox(
  anchor: HTMLElement,
  menuEl: HTMLDivElement | null,
  placement: "auto" | "bottom-start",
): { top: number; left: number; width: number; maxListHeight?: number } {
  const rect = anchor.getBoundingClientRect();
  const pad = 8;
  const gap = 6;
  const width = Math.min(Math.max(rect.width, 240), window.innerWidth - pad * 2);
  let left = rect.left;
  if (left + width > window.innerWidth - pad) {
    left = window.innerWidth - width - pad;
  }
  left = Math.max(pad, left);

  if (placement === "bottom-start") {
    const top = rect.bottom + gap;
    let maxListHeight: number | undefined;
    if (menuEl) {
      const menuHeight = menuEl.offsetHeight;
      const overflow = top + menuHeight - (window.innerHeight - pad);
      if (overflow > 0) {
        const listEl = menuEl.querySelector("[data-member-list]") as HTMLElement | null;
        const listHeight = listEl?.offsetHeight ?? 180;
        maxListHeight = Math.max(120, listHeight - overflow);
      }
    } else {
      const estimatedHeight = 280;
      const overflow = top + estimatedHeight - (window.innerHeight - pad);
      if (overflow > 0) {
        maxListHeight = Math.max(120, 220 - overflow);
      }
    }
    return { top, left, width, maxListHeight };
  }

  let top = rect.bottom + gap;
  const estimatedHeight = menuEl?.offsetHeight ?? 300;
  if (top + estimatedHeight > window.innerHeight - pad) {
    top = Math.max(pad, rect.top - estimatedHeight - gap);
  }

  return { top, left, width };
}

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
  placement = "auto",
}: AssignConversationPopoverProps) {
  const menuRef = useRef<HTMLDivElement>(null);
  const [search, setSearch] = useState("");
  const [box, setBox] = useState<{ top: number; left: number; width: number; maxListHeight?: number } | null>(
    null,
  );

  useLayoutEffect(() => {
    if (!open || !anchorRef.current) {
      setBox(null);
      return;
    }

    const el = anchorRef.current;
    const measure = () => {
      setBox(measurePopoverBox(el, menuRef.current, placement));
    };

    measure();
    const raf = requestAnimationFrame(measure);
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [open, anchorRef, placement, search, members.length, assignedMemberId]);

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
      className={`${styles.popover} ${placement === "bottom-start" ? styles.popoverBottom : ""}`}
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

      <div
        className={styles.memberList}
        data-member-list
        style={box.maxListHeight ? { maxHeight: box.maxListHeight } : undefined}
      >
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
