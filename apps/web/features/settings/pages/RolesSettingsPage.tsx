"use client";

import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import styles from "./RolesSettingsPage.module.css";
import { SearchIcon, ChevronDownIcon, FilterIcon } from "@/components/icons";
import { InfoHint } from "@/components/InfoHint";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import {
  DEFAULT_ROLE_ACCESS,
  PERMISSION_FEATURES,
  ROLE_CARD_DEFINITIONS,
  type FeatureAccessMap,
  type FeatureKey,
} from "@/lib/permissions";
import { clearCustomPermissions, saveCustomPermissions } from "@/lib/permissions/storage";
import { QueryBoundary } from "@/features/layout";
import PageToast from "@/features/layout/components/PageToast";
import { usePageQuery } from "@/lib/hooks/usePageQuery";
import { useTransientMessage } from "@/lib/hooks/useTransientMessage";
import { isMockDataEnabled } from "@/lib/mockData";
import { getApiErrorMessage } from "@/services/api/client";
import {
  useDeactivateUserMutation,
  useInviteUserMutation,
  useUpdateUserMutation,
  useUpdateUserRoleMutation,
  useUsersQuery,
} from "@/features/settings/services/usersApi";
import {
  mapTeamUserToMember,
  uiRoleIdToApiRole,
  type TeamMemberRow,
} from "@/features/settings/services/mapTeamUsers";

type PermissionKey = FeatureKey;
type PermissionsMap = FeatureAccessMap;

function allPermissions(value: boolean): PermissionsMap {
  return Object.fromEntries(PERMISSION_FEATURES.map((f) => [f.key, value])) as PermissionsMap;
}

const DEFAULT_ROLE_PRESETS = DEFAULT_ROLE_ACCESS;

type RoleIconVariant = "admin" | "officer" | "support";

const ROLE_CARD_VISIBLE_PERMISSIONS = 4;

type RoleDefinition = {
  id: string;
  name: string;
  description: string;
  icon: RoleIconVariant;
  permissions: PermissionsMap;
  locked: boolean;
};

type TeamMember = TeamMemberRow;

type MemberStatusFilter = "all" | "active" | "inactive";

/** `"all"` = every role; otherwise member must be in the set. */
type MemberRoleFilter = "all" | Set<string>;

function clonePerms(p: PermissionsMap): PermissionsMap {
  return { ...p };
}

/* ── Inline icons (match dashboard stroke style) ── */

function UserPlusIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
      <circle cx="8.5" cy="7" r="4" />
      <line x1="20" y1="8" x2="20" y2="14" />
      <line x1="23" y1="11" x2="17" y2="11" />
    </svg>
  );
}

function DotsVerticalIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
      <circle cx="12" cy="5" r="1.6" />
      <circle cx="12" cy="12" r="1.6" />
      <circle cx="12" cy="19" r="1.6" />
    </svg>
  );
}

function PencilIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z" />
    </svg>
  );
}

function RoleCardIcon({ variant, size = 22 }: { variant: RoleIconVariant; size?: number }) {
  const stroke = "currentColor";
  if (variant === "admin") {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
      </svg>
    );
  }
  if (variant === "officer") {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 18v-6a9 9 0 0 1 18 0v6" />
      <path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z" />
    </svg>
  );
}

function effectiveMemberPermissions(member: TeamMember, role: RoleDefinition | undefined): PermissionsMap {
  if (member.customPermissions) return clonePerms(member.customPermissions);
  return role ? clonePerms(role.permissions) : allPermissions(false);
}

function MemberRowActions({
  onEdit,
  onPermissions,
  onDelete,
}: {
  onEdit: () => void;
  onPermissions: () => void;
  onDelete: () => void;
}) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handle = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handle);
    return () => document.removeEventListener("mousedown", handle);
  }, [open]);

  return (
    <div className={styles.kebabWrap} ref={wrapRef}>
      <button
        type="button"
        className={styles.kebabBtn}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label="Member actions"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
      >
        <DotsVerticalIcon size={18} />
      </button>
      {open ? (
        <ul className={styles.kebabMenu} role="menu">
          <li role="none">
            <button
              type="button"
              role="menuitem"
              className={styles.kebabItem}
              onClick={() => {
                onEdit();
                setOpen(false);
              }}
            >
              Edit info
            </button>
          </li>
          <li role="none">
            <button
              type="button"
              role="menuitem"
              className={styles.kebabItem}
              onClick={() => {
                onPermissions();
                setOpen(false);
              }}
            >
              Permissions
            </button>
          </li>
          <li role="none">
            <button
              type="button"
              role="menuitem"
              className={`${styles.kebabItem} ${styles.kebabDanger}`}
              onClick={() => {
                onDelete();
                setOpen(false);
              }}
            >
              Remove
            </button>
          </li>
        </ul>
      ) : null}
    </div>
  );
}

function TeamMembersFilterControl({
  roles,
  roleFilter,
  onRoleFilterChange,
  statusFilter,
  onStatusFilterChange,
}: {
  roles: RoleDefinition[];
  roleFilter: MemberRoleFilter;
  onRoleFilterChange: (next: MemberRoleFilter) => void;
  statusFilter: MemberStatusFilter;
  onStatusFilterChange: (next: MemberStatusFilter) => void;
}) {
  const [open, setOpen] = useState(false);
  const [expandedSection, setExpandedSection] = useState<null | "role" | "status">(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const allRoleIds = useMemo(() => roles.map((r) => r.id), [roles]);
  const filtersActive = statusFilter !== "all" || roleFilter !== "all";
  const filterPanelHeadingId = useId();
  const rolePanelId = useId();
  const statusPanelId = useId();

  const roleSummary = useMemo(() => {
    if (roleFilter === "all") return "All roles";
    const names = roles.filter((r) => roleFilter.has(r.id)).map((r) => r.name);
    if (names.length === 0) return "None selected";
    if (names.length === roles.length) return "All roles";
    return names.join(", ");
  }, [roleFilter, roles]);

  const statusSummary =
    statusFilter === "all" ? "All statuses" : statusFilter === "active" ? "Active only" : "Inactive only";

  const activeFilterCount =
    (statusFilter !== "all" ? 1 : 0) + (roleFilter !== "all" ? 1 : 0);

  useEffect(() => {
    if (!open) return;
    const handle = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handle);
    return () => document.removeEventListener("mousedown", handle);
  }, [open]);

  useEffect(() => {
    if (!open) setExpandedSection(null);
  }, [open]);

  const roleChecked = (id: string) => roleFilter === "all" || roleFilter.has(id);

  const toggleRoleFilter = (id: string) => {
    if (roleFilter === "all") {
      const next = new Set(allRoleIds);
      next.delete(id);
      onRoleFilterChange(next);
      return;
    }
    const next = new Set(roleFilter);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    if (next.size === allRoleIds.length) onRoleFilterChange("all");
    else onRoleFilterChange(next);
  };

  const clearFilters = () => {
    onRoleFilterChange("all");
    onStatusFilterChange("all");
  };

  const toggleSection = (section: "role" | "status") => {
    setExpandedSection((s) => (s === section ? null : section));
  };

  return (
    <div className={styles.filterWrap} ref={wrapRef}>
      <button
        type="button"
        className={`${styles.filterBtn} ${filtersActive ? styles.filterBtnActive : ""}`}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={
          filtersActive
            ? `Filters, ${activeFilterCount} active. Open to adjust role and status filters.`
            : "Open filters for team members by role and status"
        }
        onClick={() => setOpen((v) => !v)}
      >
        <span className={styles.filterBtnIcon} aria-hidden>
          <FilterIcon size={15} color="currentColor" />
        </span>
        <span className={styles.filterBtnLabel}>Filters</span>
        {activeFilterCount > 0 ? (
          <span className={styles.filterCountBadge} aria-hidden>
            {activeFilterCount}
          </span>
        ) : null}
      </button>
      {open ? (
        <div
          className={styles.filterPanel}
          role="dialog"
          aria-modal="false"
          aria-labelledby={filterPanelHeadingId}
        >
          <div className={styles.filterPanelHeader}>
            <div className={styles.filterPanelTitleRow}>
              <h3 className={styles.filterPanelTitle} id={filterPanelHeadingId}>
                Filters
              </h3>
              <InfoHint
                placement="bottom"
                label="About filters"
                hint="Open Role or Status to narrow the member list."
              />
            </div>
          </div>
          <div className={styles.filterPanelBody}>
            <div className={styles.filterExpandBlock}>
              <button
                type="button"
                className={`${styles.filterExpandTrigger} ${expandedSection === "role" ? styles.filterExpandTriggerOpen : ""} ${roleFilter !== "all" ? styles.filterExpandTriggerDirty : ""}`}
                aria-expanded={expandedSection === "role"}
                aria-controls={rolePanelId}
                id={`${rolePanelId}-btn`}
                onClick={() => toggleSection("role")}
              >
                <span className={styles.filterExpandTriggerText}>
                  <span className={styles.filterExpandLabel}>Role</span>
                  <span className={styles.filterExpandValue}>{roleSummary}</span>
                </span>
                <ChevronDownIcon size={16} color="var(--text-tertiary)" className={styles.filterExpandChevron} />
              </button>
              {expandedSection === "role" ? (
                <div className={styles.filterExpandPanel} id={rolePanelId} role="region" aria-labelledby={`${rolePanelId}-btn`}>
                  <p className={styles.filterExpandHint}>Include members with any of the selected roles.</p>
                  <ul className={styles.filterCheckList}>
                    {roles.map((r) => (
                      <li key={r.id}>
                        <label className={styles.filterCheckRow}>
                          <input type="checkbox" checked={roleChecked(r.id)} onChange={() => toggleRoleFilter(r.id)} />
                          <span>{r.name}</span>
                        </label>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>

            <div className={styles.filterExpandBlock}>
              <button
                type="button"
                className={`${styles.filterExpandTrigger} ${expandedSection === "status" ? styles.filterExpandTriggerOpen : ""} ${statusFilter !== "all" ? styles.filterExpandTriggerDirty : ""}`}
                aria-expanded={expandedSection === "status"}
                aria-controls={statusPanelId}
                id={`${statusPanelId}-btn`}
                onClick={() => toggleSection("status")}
              >
                <span className={styles.filterExpandTriggerText}>
                  <span className={styles.filterExpandLabel}>Status</span>
                  <span className={styles.filterExpandValue}>{statusSummary}</span>
                </span>
                <ChevronDownIcon size={16} color="var(--text-tertiary)" className={styles.filterExpandChevron} />
              </button>
              {expandedSection === "status" ? (
                <div className={styles.filterExpandPanel} id={statusPanelId} role="region" aria-labelledby={`${statusPanelId}-btn`}>
                  <p className={styles.filterExpandHint}>Show members by account status.</p>
                  <div className={styles.filterSeg} role="radiogroup" aria-label="Filter by status">
                    {(
                      [
                        { key: "all" as const, label: "All" },
                        { key: "active" as const, label: "Active" },
                        { key: "inactive" as const, label: "Inactive" },
                      ] as const
                    ).map(({ key, label }) => (
                      <button
                        key={key}
                        type="button"
                        className={`${styles.filterSegBtn} ${statusFilter === key ? styles.filterSegBtnOn : ""}`}
                        role="radio"
                        aria-checked={statusFilter === key}
                        onClick={() => onStatusFilterChange(key)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          </div>
          <div className={styles.filterPanelFooter}>
            <button
              type="button"
              className={styles.filterClearBtn}
              onClick={clearFilters}
              disabled={!filtersActive}
            >
              Clear filters
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

/* ── Page ── */

export default function RolesPage() {
  const { t } = useLanguage();
  const titleId = useId();
  const [memberActionError, setMemberActionError] = useState<string | null>(null);
  const {
    message: demoModeMessage,
    show: showDemoModeMessage,
    clear: clearDemoModeMessage,
  } = useTransientMessage(4000);
  const demoModeBlockedMessage = t("mock.demoModeBlocked");

  const notifyDemoModeBlocked = useCallback(() => {
    setMemberActionError(null);
    showDemoModeMessage(demoModeBlockedMessage);
  }, [demoModeBlockedMessage, showDemoModeMessage]);

  const blockIfMockMode = useCallback((): boolean => {
    if (!isMockDataEnabled()) return false;
    notifyDemoModeBlocked();
    return true;
  }, [notifyDemoModeBlocked]);
  const [permissionsRevision, setPermissionsRevision] = useState(0);
  const [memberSearch, setMemberSearch] = useState("");
  const [memberRoleFilter, setMemberRoleFilter] = useState<MemberRoleFilter>("all");
  const [memberStatusFilter, setMemberStatusFilter] = useState<MemberStatusFilter>("all");

  const includeInactiveMembers = memberStatusFilter !== "active";
  const usersQuery = useUsersQuery({ limit: 100, includeInactive: includeInactiveMembers });
  const usersPageQuery = usePageQuery(usersQuery, {
    isEmpty: () => false,
    errorFallback: "Failed to load team members.",
  });
  const inviteUserMutation = useInviteUserMutation();
  const updateUserMutation = useUpdateUserMutation();
  const updateUserRoleMutation = useUpdateUserRoleMutation();
  const deactivateUserMutation = useDeactivateUserMutation();

  const [roles, setRoles] = useState<RoleDefinition[]>(() =>
    ROLE_CARD_DEFINITIONS.map((role) => ({
      id: role.id,
      name: role.name,
      description: role.description,
      icon: role.icon,
      permissions: clonePerms(DEFAULT_ROLE_PRESETS[role.id] ?? allPermissions(false)),
      locked: role.locked,
    })),
  );

  const members = useMemo(
    () => (usersQuery.data?.users ?? []).map((user, index) => mapTeamUserToMember(user, index)),
    [permissionsRevision, usersQuery.data?.users],
  );

  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteName, setInviteName] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRoleId, setInviteRoleId] = useState("loan_officer");

  const [editMember, setEditMember] = useState<TeamMember | null>(null);
  const [editName, setEditName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editRoleId, setEditRoleId] = useState("");
  const [editActive, setEditActive] = useState(true);

  const [editRole, setEditRole] = useState<RoleDefinition | null>(null);
  const [roleEditName, setRoleEditName] = useState("");
  const [roleEditDescription, setRoleEditDescription] = useState("");
  const [roleEditPerms, setRoleEditPerms] = useState<PermissionsMap>(() => allPermissions(false));

  const [deleteMember, setDeleteMember] = useState<TeamMember | null>(null);

  const [editMemberPermissions, setEditMemberPermissions] = useState<TeamMember | null>(null);
  const [memberPermsEdit, setMemberPermsEdit] = useState<PermissionsMap>(() => allPermissions(false));

  const roleById = useMemo(() => Object.fromEntries(roles.map((r) => [r.id, r])), [roles]);

  const filteredMembers = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    let list = members;
    if (q) {
      list = list.filter(
        (m) =>
          m.name.toLowerCase().includes(q) ||
          m.email.toLowerCase().includes(q) ||
          (roleById[m.roleId]?.name.toLowerCase().includes(q) ?? false)
      );
    }
    if (memberRoleFilter !== "all") {
      list = list.filter((m) => memberRoleFilter.has(m.roleId));
    }
    if (memberStatusFilter === "active") {
      list = list.filter((m) => m.active);
    } else if (memberStatusFilter === "inactive") {
      list = list.filter((m) => !m.active);
    }
    return list;
  }, [members, memberSearch, memberRoleFilter, memberStatusFilter, roleById]);

  const openInvite = useCallback(() => {
    setInviteName("");
    setInviteEmail("");
    const preferred = roles.find((r) => r.id === "loan_officer")?.id ?? roles[0]?.id ?? "admin";
    setInviteRoleId(preferred);
    setInviteOpen(true);
  }, [roles]);

  const submitInvite = useCallback(async () => {
    const name = inviteName.trim();
    const email = inviteEmail.trim();
    if (!name || !email) return;
    if (blockIfMockMode()) return;

    setMemberActionError(null);
    try {
      await inviteUserMutation.mutateAsync({
        email,
        fullName: name,
        role: uiRoleIdToApiRole(inviteRoleId),
      });
      setInviteOpen(false);
    } catch (error) {
      setMemberActionError(getApiErrorMessage(error, demoModeBlockedMessage));
    }
  }, [blockIfMockMode, demoModeBlockedMessage, inviteEmail, inviteName, inviteRoleId, inviteUserMutation]);

  const openEditMember = useCallback((m: TeamMember) => {
    setEditMember(m);
    setEditName(m.name);
    setEditEmail(m.email);
    setEditRoleId(m.roleId);
    setEditActive(m.active);
  }, []);

  const saveEditMember = useCallback(async () => {
    if (!editMember) return;
    const name = editName.trim();
    const email = editEmail.trim();
    if (!name || !email) return;
    if (blockIfMockMode()) return;

    setMemberActionError(null);
    try {
      await updateUserMutation.mutateAsync({
        userId: editMember.id,
        payload: {
          fullName: name,
          email,
          isActive: editActive,
        },
      });
      if (editRoleId !== editMember.roleId) {
        await updateUserRoleMutation.mutateAsync({
          userId: editMember.id,
          payload: { role: uiRoleIdToApiRole(editRoleId) },
        });
      }
      setEditMember(null);
    } catch (error) {
      setMemberActionError(getApiErrorMessage(error, demoModeBlockedMessage));
    }
  }, [
    blockIfMockMode,
    demoModeBlockedMessage,
    editActive,
    editEmail,
    editMember,
    editName,
    editRoleId,
    updateUserMutation,
    updateUserRoleMutation,
  ]);

  const confirmDeleteMember = useCallback(async () => {
    if (!deleteMember) return;
    if (blockIfMockMode()) {
      setDeleteMember(null);
      return;
    }

    setMemberActionError(null);
    try {
      await deactivateUserMutation.mutateAsync(deleteMember.id);
      setDeleteMember(null);
    } catch (error) {
      setMemberActionError(getApiErrorMessage(error, demoModeBlockedMessage));
    }
  }, [blockIfMockMode, deactivateUserMutation, deleteMember, demoModeBlockedMessage]);

  const openEditRole = useCallback((r: RoleDefinition) => {
    setEditRole(r);
    setRoleEditName(r.name);
    setRoleEditDescription(r.description);
    setRoleEditPerms(clonePerms(r.permissions));
  }, []);

  const saveEditRole = useCallback(() => {
    if (!editRole) return;
    const name = roleEditName.trim();
    if (!name) return;
    setRoles((prev) =>
      prev.map((x) =>
        x.id === editRole.id
          ? {
              ...x,
              name,
              description: roleEditDescription.trim(),
              permissions: clonePerms(roleEditPerms),
            }
          : x
      )
    );
    setEditRole(null);
  }, [editRole, roleEditDescription, roleEditName, roleEditPerms]);

  const updateMemberRole = useCallback(
    async (memberId: string, roleId: string) => {
      if (blockIfMockMode()) return;
      setMemberActionError(null);
      try {
        await updateUserRoleMutation.mutateAsync({
          userId: memberId,
          payload: { role: uiRoleIdToApiRole(roleId) },
        });
      } catch (error) {
        setMemberActionError(getApiErrorMessage(error, demoModeBlockedMessage));
      }
    },
    [blockIfMockMode, demoModeBlockedMessage, updateUserRoleMutation],
  );

  const toggleMemberActive = useCallback(
    async (memberId: string) => {
      const member = members.find((m) => m.id === memberId);
      if (!member) return;
      if (blockIfMockMode()) return;

      setMemberActionError(null);
      try {
        if (member.active) {
          await deactivateUserMutation.mutateAsync(memberId);
        } else {
          await updateUserMutation.mutateAsync({
            userId: memberId,
            payload: { isActive: true },
          });
        }
      } catch (error) {
        setMemberActionError(getApiErrorMessage(error, demoModeBlockedMessage));
      }
    },
    [blockIfMockMode, deactivateUserMutation, demoModeBlockedMessage, members, updateUserMutation],
  );

  const togglePerm = useCallback((key: PermissionKey) => {
    setRoleEditPerms((prev) => ({ ...prev, [key]: !prev[key] }));
  }, []);

  const openMemberPermissions = useCallback(
    (m: TeamMember) => {
      setEditMemberPermissions(m);
      setMemberPermsEdit(effectiveMemberPermissions(m, roleById[m.roleId]));
    },
    [roleById]
  );

  const toggleMemberPerm = useCallback((key: PermissionKey) => {
    setMemberPermsEdit((prev) => ({ ...prev, [key]: !prev[key] }));
  }, []);

  const saveMemberPermissions = useCallback(() => {
    if (!editMemberPermissions) return;
    const role = roleById[editMemberPermissions.roleId];
    const matchesRole =
      !!role && PERMISSION_FEATURES.every((f) => memberPermsEdit[f.key] === role.permissions[f.key]);
    if (matchesRole) {
      clearCustomPermissions(editMemberPermissions.id);
    } else {
      saveCustomPermissions(editMemberPermissions.id, memberPermsEdit);
    }
    setPermissionsRevision((value) => value + 1);
    window.dispatchEvent(new Event("vitas-permissions-changed"));
    setEditMemberPermissions(null);
  }, [editMemberPermissions, memberPermsEdit, roleById]);

  const resetMemberPermissionsToRole = useCallback(() => {
    if (!editMemberPermissions) return;
    clearCustomPermissions(editMemberPermissions.id);
    setPermissionsRevision((value) => value + 1);
    window.dispatchEvent(new Event("vitas-permissions-changed"));
    setEditMemberPermissions(null);
  }, [editMemberPermissions]);

  const memberCount = members.length;

  return (
    <div className={styles.page} id="roles-permissions-page">
      <header className={styles.pageHeader}>
        <div className={styles.pageHeaderText}>
          <h1 className={styles.pageTitle} id={titleId}>
            {t("roles.title")}
          </h1>
          <p className={styles.pageSubtitle}>{t("roles.subtitle")}</p>
        </div>
        <button type="button" className={styles.inviteBtn} onClick={openInvite}>
          <UserPlusIcon size={18} />
          <span>{t("roles.invite")}</span>
        </button>
      </header>

      {/* Team Members */}
      <section className={styles.card} aria-labelledby="team-members-heading">
        <div className={styles.cardTop}>
          <h2 className={styles.cardHeading} id="team-members-heading">
            {t("roles.teamMembers")}{" "}
            <span className={styles.cardHeadingCount}>({memberCount})</span>
          </h2>
          <div className={styles.memberToolbar}>
            <TeamMembersFilterControl
              roles={roles}
              roleFilter={memberRoleFilter}
              onRoleFilterChange={setMemberRoleFilter}
              statusFilter={memberStatusFilter}
              onStatusFilterChange={setMemberStatusFilter}
            />
            <label className={styles.memberSearchLabel}>
              <span className={styles.visuallyHidden}>Search members</span>
              <SearchIcon size={14} color="var(--text-tertiary)" />
              <input
                type="search"
                className={styles.memberSearchInput}
                placeholder={t("roles.searchPlaceholder")}
                value={memberSearch}
                onChange={(e) => setMemberSearch(e.target.value)}
                aria-label="Search members"
              />
            </label>
          </div>
        </div>

        <div
          className={styles.tableWrap}
          role="region"
          aria-label="Team members table"
          data-member-count={filteredMembers.length}
        >
          <QueryBoundary
            isLoading={usersPageQuery.isLoading}
            isError={usersPageQuery.isError}
            isEmpty={usersPageQuery.isEmpty}
            errorMessage={usersPageQuery.errorMessage}
          >
          <table className={styles.table}>
            <thead>
              <tr>
                <th scope="col">{t("roles.col.member")}</th>
                <th scope="col">{t("roles.col.email")}</th>
                <th scope="col">{t("roles.col.role")}</th>
                <th scope="col">{t("roles.col.status")}</th>
                <th scope="col" className={styles.colActions}>
                  <span className={styles.visuallyHidden}>Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {filteredMembers.map((m) => {
                return (
                  <tr key={m.id}>
                    <td data-label="Member">
                      <div className={styles.memberCell}>
                        <span className={styles.avatar} style={{ background: m.avatarColor }} aria-hidden>
                          {m.initials}
                        </span>
                        <span className={styles.memberName}>{m.name}</span>
                      </div>
                    </td>
                    <td data-label="Email" className={styles.emailCell}>
                      {m.email}
                    </td>
                    <td data-label="Role">
                      <div className={styles.selectWrap}>
                        <select
                          className={styles.roleSelect}
                          value={m.roleId}
                          onChange={(e) => updateMemberRole(m.id, e.target.value)}
                          aria-label={`Role for ${m.name}`}
                        >
                          {roles.map((r) => (
                            <option key={r.id} value={r.id}>
                              {r.name}
                            </option>
                          ))}
                        </select>
                        <ChevronDownIcon size={14} color="var(--text-tertiary)" className={styles.selectChevron} />
                      </div>
                    </td>
                    <td data-label="Status">
                      <div className={styles.statusCell}>
                        <button
                          type="button"
                          className={`${styles.toggle} ${m.active ? styles.toggleOn : ""}`}
                          onClick={() => toggleMemberActive(m.id)}
                          aria-pressed={m.active}
                          aria-label={m.active ? `Deactivate ${m.name}` : `Activate ${m.name}`}
                        >
                          <span className={styles.toggleKnob} />
                        </button>
                        <span className={m.active ? styles.statusActive : styles.statusInactive}>{m.active ? t("roles.active") : t("roles.inactive")}</span>
                      </div>
                    </td>
                    <td className={styles.actionsCol}>
                      <MemberRowActions
                        onEdit={() => openEditMember(m)}
                        onPermissions={() => openMemberPermissions(m)}
                        onDelete={() => setDeleteMember(m)}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {filteredMembers.length === 0 ? <p className={styles.emptyHint}>No members match your search.</p> : null}
          </QueryBoundary>
        </div>
        {memberActionError ? <p className={styles.emptyHint}>{memberActionError}</p> : null}
      </section>

      {/* Roles & Permissions */}
      <section className={styles.rolesSection} aria-labelledby="roles-permissions-heading">
        <h2 className={styles.sectionTitle} id="roles-permissions-heading">
          Roles &amp; Permissions
        </h2>
        <p className={styles.rolesSectionHint}>
          Three base roles define default access. Use the team member menu → Permissions to apply per-user
          overrides when needed.
        </p>
        <div className={styles.rolesGrid}>
          {roles.map((role) => {
            const visiblePermissions = PERMISSION_FEATURES.slice(0, ROLE_CARD_VISIBLE_PERMISSIONS);
            const morePermissionCount = Math.max(
              0,
              PERMISSION_FEATURES.length - ROLE_CARD_VISIBLE_PERMISSIONS,
            );

            return (
              <article key={role.id} className={styles.roleCard}>
                <div className={styles.roleCardTop}>
                  <div className={styles.roleCardHeader}>
                    <div
                      className={`${styles.roleIcon} ${styles[`roleIcon_${role.icon}`]}`}
                      aria-hidden
                    >
                      <RoleCardIcon variant={role.icon} />
                    </div>
                    <div className={styles.roleCardTitleRow}>
                      <h3 className={styles.roleCardName}>{role.name}</h3>
                      <button
                        type="button"
                        className={styles.iconGhostBtn}
                        aria-label={`Edit ${role.name} role`}
                        onClick={() => openEditRole(role)}
                      >
                        <PencilIcon size={16} />
                      </button>
                    </div>
                  </div>
                  <p className={styles.roleCardDesc}>{role.description}</p>
                </div>
                <ul className={styles.permList} aria-label={`Permissions for ${role.name}`}>
                  {visiblePermissions.map((f) => (
                    <li key={f.key} className={styles.permRow}>
                      <span className={styles.permLabel}>{f.label}</span>
                      <span
                        className={styles.permInd}
                        aria-label={role.permissions[f.key] ? "Allowed" : "Not allowed"}
                      >
                        {role.permissions[f.key] ? (
                          <span className={styles.permCheck} aria-hidden>
                            ✓
                          </span>
                        ) : (
                          <span className={styles.permDash} aria-hidden>
                            —
                          </span>
                        )}
                      </span>
                    </li>
                  ))}
                  {morePermissionCount > 0 ? (
                    <li className={styles.permMore}>+{morePermissionCount} more</li>
                  ) : null}
                </ul>
                <button type="button" className={styles.editRoleBtn} onClick={() => openEditRole(role)}>
                  <PencilIcon size={15} />
                  <span>Edit Role</span>
                </button>
              </article>
            );
          })}
        </div>
      </section>

      {/* Invite modal */}
      {inviteOpen ? (
        <div
          className={styles.modalBackdrop}
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setInviteOpen(false);
          }}
        >
          <div className={styles.modal} role="dialog" aria-modal="true" aria-labelledby="invite-title">
            <h2 className={styles.modalTitle} id="invite-title">
              Invite member
            </h2>
            <p className={styles.modalHint}>Send an invitation to join your workspace. They will appear in the list once accepted.</p>
            <div className={styles.formGroup}>
              <label className={styles.label} htmlFor="invite-name">
                Full name
              </label>
              <input
                id="invite-name"
                className={styles.input}
                value={inviteName}
                onChange={(e) => setInviteName(e.target.value)}
                autoComplete="name"
              />
            </div>
            <div className={styles.formGroup}>
              <label className={styles.label} htmlFor="invite-email">
                Email
              </label>
              <input
                id="invite-email"
                type="email"
                className={styles.input}
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                autoComplete="email"
              />
            </div>
            <div className={styles.formGroup}>
              <label className={styles.label} htmlFor="invite-role">
                Role
              </label>
              <select
                id="invite-role"
                className={styles.input}
                value={inviteRoleId}
                onChange={(e) => setInviteRoleId(e.target.value)}
              >
                {roles.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </div>
            <div className={styles.modalActions}>
              <button type="button" className={styles.btnSecondary} onClick={() => setInviteOpen(false)}>
                Cancel
              </button>
              <button type="button" className={styles.btnPrimary} onClick={submitInvite}>
                Invite
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Edit member modal */}
      {editMember ? (
        <div
          className={styles.modalBackdrop}
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setEditMember(null);
          }}
        >
          <div className={styles.modal} role="dialog" aria-modal="true" aria-labelledby="edit-member-title">
            <h2 className={styles.modalTitle} id="edit-member-title">
              Edit member
            </h2>
            <div className={styles.formGroup}>
              <label className={styles.label} htmlFor="edit-name">
                Full name
              </label>
              <input
                id="edit-name"
                className={styles.input}
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
              />
            </div>
            <div className={styles.formGroup}>
              <label className={styles.label} htmlFor="edit-email">
                Email
              </label>
              <input
                id="edit-email"
                type="email"
                className={styles.input}
                value={editEmail}
                onChange={(e) => setEditEmail(e.target.value)}
              />
            </div>
            <div className={styles.formGroup}>
              <label className={styles.label} htmlFor="edit-role">
                Role
              </label>
              <select
                id="edit-role"
                className={styles.input}
                value={editRoleId}
                onChange={(e) => setEditRoleId(e.target.value)}
              >
                {roles.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </div>
            <div className={styles.formGroupRow}>
              <span className={styles.label}>Status</span>
              <button
                type="button"
                className={`${styles.toggle} ${editActive ? styles.toggleOn : ""}`}
                onClick={() => setEditActive((v) => !v)}
                aria-pressed={editActive}
              >
                <span className={styles.toggleKnob} />
              </button>
              <span className={editActive ? styles.statusActive : styles.statusInactive}>{editActive ? "Active" : "Inactive"}</span>
            </div>
            <div className={styles.modalActions}>
              <button type="button" className={styles.btnSecondary} onClick={() => setEditMember(null)}>
                Cancel
              </button>
              <button type="button" className={styles.btnPrimary} onClick={saveEditMember}>
                Save changes
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Member permissions (override role) */}
      {editMemberPermissions ? (
        <div
          className={styles.modalBackdrop}
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setEditMemberPermissions(null);
          }}
        >
          <div
            className={`${styles.modal} ${styles.modalWide}`}
            role="dialog"
            aria-modal="true"
            aria-labelledby="member-perms-title"
          >
            <h2 className={styles.modalTitle} id="member-perms-title">
              Permissions: {editMemberPermissions.name}
            </h2>
            <p className={styles.modalHint}>
              These settings apply only to this person. Everyone else keeps the permissions from their role card
              above. Use &quot;Use role default&quot; to match their assigned role again.
            </p>
            <fieldset className={styles.permFieldset}>
              <legend className={styles.label}>Access</legend>
              <ul className={styles.permChecks}>
                {PERMISSION_FEATURES.map((f) => (
                  <li key={f.key}>
                    <label className={styles.checkRow}>
                      <input type="checkbox" checked={memberPermsEdit[f.key]} onChange={() => toggleMemberPerm(f.key)} />
                      <span>{f.label}</span>
                    </label>
                  </li>
                ))}
              </ul>
            </fieldset>
            <div className={styles.modalActionsSplit}>
              <button type="button" className={styles.btnLink} onClick={resetMemberPermissionsToRole}>
                Use role default
              </button>
              <div className={styles.modalActionsInline}>
                <button type="button" className={styles.btnSecondary} onClick={() => setEditMemberPermissions(null)}>
                  Cancel
                </button>
                <button type="button" className={styles.btnPrimary} onClick={saveMemberPermissions}>
                  Save permissions
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* Edit role permissions modal */}
      {editRole ? (
        <div
          className={styles.modalBackdrop}
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setEditRole(null);
          }}
        >
          <div className={`${styles.modal} ${styles.modalWide}`} role="dialog" aria-modal="true" aria-labelledby="edit-role-title">
            <h2 className={styles.modalTitle} id="edit-role-title">
              Edit role: {editRole.name}
            </h2>
            <div className={styles.formGroup}>
              <label className={styles.label} htmlFor="role-name">
                Role name
              </label>
              <input
                id="role-name"
                className={styles.input}
                value={roleEditName}
                onChange={(e) => setRoleEditName(e.target.value)}
                disabled={editRole.locked}
              />
            </div>
            <div className={styles.formGroup}>
              <label className={styles.label} htmlFor="role-desc">
                Description / responsibilities
              </label>
              <textarea
                id="role-desc"
                className={styles.textarea}
                rows={3}
                value={roleEditDescription}
                onChange={(e) => setRoleEditDescription(e.target.value)}
                placeholder="What this role is responsible for"
              />
            </div>
            <fieldset className={styles.permFieldset}>
              <legend className={styles.label}>Permissions</legend>
              <ul className={styles.permChecks}>
                {PERMISSION_FEATURES.map((f) => (
                  <li key={f.key}>
                    <label className={styles.checkRow}>
                      <input type="checkbox" checked={roleEditPerms[f.key]} onChange={() => togglePerm(f.key)} />
                      <span>{f.label}</span>
                    </label>
                  </li>
                ))}
              </ul>
            </fieldset>
            <div className={styles.modalActions}>
              <button type="button" className={styles.btnSecondary} onClick={() => setEditRole(null)}>
                Cancel
              </button>
              <button type="button" className={styles.btnPrimary} onClick={saveEditRole}>
                Save role
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Delete confirmation */}
      {deleteMember ? (
        <div
          className={styles.modalBackdrop}
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setDeleteMember(null);
          }}
        >
          <div className={styles.modal} role="dialog" aria-modal="true" aria-labelledby="delete-title">
            <h2 className={styles.modalTitle} id="delete-title">
              Remove from team?
            </h2>
            <p className={styles.modalHint}>
              <strong>{deleteMember.name}</strong> ({deleteMember.email}) will be deactivated and removed from the active
              team list. They will not be able to sign in. Past conversations, leads, and reports stay linked to their
              account.
            </p>
            <div className={styles.modalActions}>
              <button type="button" className={styles.btnSecondary} onClick={() => setDeleteMember(null)}>
                Cancel
              </button>
              <button
                type="button"
                className={styles.btnDanger}
                disabled={deactivateUserMutation.isPending}
                onClick={() => void confirmDeleteMember()}
              >
                {deactivateUserMutation.isPending ? "Removing…" : "Remove member"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {demoModeMessage ? (
        <PageToast
          message={demoModeMessage}
          variant="success"
          onDismiss={clearDemoModeMessage}
          autoHideMs={4000}
        />
      ) : null}
    </div>
  );
}
