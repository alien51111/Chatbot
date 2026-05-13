"use client";

import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import styles from "./page.module.css";
import { SearchIcon, ChevronDownIcon } from "../../../components/icons";

/* ── Permission model (matches UI labels in design) ── */

const PERMISSION_FEATURES = [
  { key: "viewDashboard", label: "View Dashboard" },
  { key: "manageFlows", label: "Manage Flows" },
  { key: "handleConversations", label: "Handle Conversations" },
  { key: "exportReports", label: "Export Reports" },
  { key: "manageSettings", label: "Manage Settings" },
  { key: "manageTeam", label: "Manage Team" },
  { key: "viewAnalytics", label: "View Analytics" },
  { key: "aiConfiguration", label: "AI Configuration" },
] as const;

type PermissionKey = (typeof PERMISSION_FEATURES)[number]["key"];

type PermissionsMap = Record<PermissionKey, boolean>;

function allPermissions(value: boolean): PermissionsMap {
  return Object.fromEntries(
    PERMISSION_FEATURES.map((f) => [f.key, value])
  ) as PermissionsMap;
}

const DEFAULT_ROLE_PRESETS: Record<string, PermissionsMap> = {
  admin: {
    ...allPermissions(true),
  },
  loan_officer: {
    ...allPermissions(false),
    viewDashboard: true,
    handleConversations: true,
    exportReports: true,
    viewAnalytics: true,
  },
  customer_support: {
    ...allPermissions(false),
    viewDashboard: true,
    handleConversations: true,
  },
};

type RoleIconVariant = "admin" | "officer" | "support";

type RoleDefinition = {
  id: string;
  name: string;
  description: string;
  icon: RoleIconVariant;
  permissions: PermissionsMap;
  locked: boolean;
};

type TeamMember = {
  id: string;
  name: string;
  email: string;
  initials: string;
  avatarColor: string;
  roleId: string;
  active: boolean;
};

function clonePerms(p: PermissionsMap): PermissionsMap {
  return { ...p };
}

function initialsFromName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return (parts[0]![0]! + parts[1]![0]!).toUpperCase();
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

function MemberRowActions({
  onEdit,
  onDelete,
}: {
  onEdit: () => void;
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
              className={`${styles.kebabItem} ${styles.kebabDanger}`}
              onClick={() => {
                onDelete();
                setOpen(false);
              }}
            >
              Delete
            </button>
          </li>
        </ul>
      ) : null}
    </div>
  );
}

/* ── Page ── */

export default function RolesPage() {
  const titleId = useId();
  const [memberSearch, setMemberSearch] = useState("");

  const [roles, setRoles] = useState<RoleDefinition[]>(() => [
    {
      id: "admin",
      name: "Admin",
      description: "Full system access",
      icon: "admin",
      permissions: clonePerms(DEFAULT_ROLE_PRESETS.admin!),
      locked: true,
    },
    {
      id: "loan_officer",
      name: "Loan Officer",
      description: "Process loan applications",
      icon: "officer",
      permissions: clonePerms(DEFAULT_ROLE_PRESETS.loan_officer!),
      locked: true,
    },
    {
      id: "customer_support",
      name: "Customer Support",
      description: "Handle customer inquiries",
      icon: "support",
      permissions: clonePerms(DEFAULT_ROLE_PRESETS.customer_support!),
      locked: true,
    },
  ]);

  const [members, setMembers] = useState<TeamMember[]>(() => [
    {
      id: "m1",
      name: "Noor Saadi",
      email: "noor.saadi@vitas.iq",
      initials: "NS",
      avatarColor: "var(--brand-primary)",
      roleId: "admin",
      active: true,
    },
    {
      id: "m2",
      name: "Ahmed Hassan",
      email: "ahmed.hassan@vitas.iq",
      initials: "AH",
      avatarColor: "var(--status-in-progress)",
      roleId: "loan_officer",
      active: true,
    },
    {
      id: "m3",
      name: "Sara Ali",
      email: "sara.ali@vitas.iq",
      initials: "SA",
      avatarColor: "#9b59b6",
      roleId: "customer_support",
      active: false,
    },
  ]);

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

  const roleById = useMemo(() => Object.fromEntries(roles.map((r) => [r.id, r])), [roles]);

  const filteredMembers = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    if (!q) return members;
    return members.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q) ||
        (roleById[m.roleId]?.name.toLowerCase().includes(q) ?? false)
    );
  }, [members, memberSearch, roleById]);

  const openInvite = useCallback(() => {
    setInviteName("");
    setInviteEmail("");
    const preferred = roles.find((r) => r.id === "loan_officer")?.id ?? roles[0]?.id ?? "admin";
    setInviteRoleId(preferred);
    setInviteOpen(true);
  }, [roles]);

  const submitInvite = useCallback(() => {
    const name = inviteName.trim();
    const email = inviteEmail.trim();
    if (!name || !email) return;
    const next: TeamMember = {
      id: typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `m-${Date.now()}`,
      name,
      email,
      initials: initialsFromName(name),
      avatarColor: "var(--brand-primary)",
      roleId: inviteRoleId,
      active: true,
    };
    setMembers((prev) => [...prev, next]);
    setInviteOpen(false);
  }, [inviteEmail, inviteName, inviteRoleId]);

  const openEditMember = useCallback((m: TeamMember) => {
    setEditMember(m);
    setEditName(m.name);
    setEditEmail(m.email);
    setEditRoleId(m.roleId);
    setEditActive(m.active);
  }, []);

  const saveEditMember = useCallback(() => {
    if (!editMember) return;
    const name = editName.trim();
    const email = editEmail.trim();
    if (!name || !email) return;
    setMembers((prev) =>
      prev.map((x) =>
        x.id === editMember.id
          ? {
              ...x,
              name,
              email,
              initials: initialsFromName(name),
              roleId: editRoleId,
              active: editActive,
            }
          : x
      )
    );
    setEditMember(null);
  }, [editActive, editEmail, editMember, editName, editRoleId]);

  const confirmDeleteMember = useCallback(() => {
    if (!deleteMember) return;
    setMembers((prev) => prev.filter((x) => x.id !== deleteMember.id));
    setDeleteMember(null);
  }, [deleteMember]);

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

  const updateMemberRole = useCallback((memberId: string, roleId: string) => {
    setMembers((prev) => prev.map((m) => (m.id === memberId ? { ...m, roleId } : m)));
  }, []);

  const toggleMemberActive = useCallback((memberId: string) => {
    setMembers((prev) => prev.map((m) => (m.id === memberId ? { ...m, active: !m.active } : m)));
  }, []);

  const togglePerm = useCallback((key: PermissionKey) => {
    setRoleEditPerms((prev) => ({ ...prev, [key]: !prev[key] }));
  }, []);

  return (
    <div className={styles.page} id="roles-permissions-page">
      <header className={styles.pageHeader}>
        <div className={styles.pageHeaderText}>
          <h1 className={styles.pageTitle} id={titleId}>
            Role &amp; Permissions
          </h1>
          <p className={styles.pageSubtitle}>Manage team members and their access levels</p>
        </div>
        <button type="button" className={styles.inviteBtn} onClick={openInvite}>
          <UserPlusIcon size={18} />
          <span>Invite Member</span>
        </button>
      </header>

      {/* Team Members */}
      <section className={styles.card} aria-labelledby="team-members-heading">
        <div className={styles.cardTop}>
          <h2 className={styles.cardHeading} id="team-members-heading">
            Team Members
          </h2>
          <label className={styles.memberSearchLabel}>
            <span className={styles.visuallyHidden}>Search members</span>
            <SearchIcon size={14} color="var(--text-tertiary)" />
            <input
              type="search"
              className={styles.memberSearchInput}
              placeholder="Search members…"
              value={memberSearch}
              onChange={(e) => setMemberSearch(e.target.value)}
              aria-label="Search members"
            />
          </label>
        </div>

        <div className={styles.tableWrap} role="region" aria-label="Team members table">
          <table className={styles.table}>
            <thead>
              <tr>
                <th scope="col">Member</th>
                <th scope="col">Email</th>
                <th scope="col">Role</th>
                <th scope="col">Status</th>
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
                        <span className={m.active ? styles.statusActive : styles.statusInactive}>{m.active ? "Active" : "Inactive"}</span>
                      </div>
                    </td>
                    <td className={styles.actionsCol}>
                      <MemberRowActions
                        onEdit={() => openEditMember(m)}
                        onDelete={() => setDeleteMember(m)}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {filteredMembers.length === 0 ? <p className={styles.emptyHint}>No members match your search.</p> : null}
        </div>
      </section>

      {/* Roles & Permissions */}
      <section className={styles.rolesSection} aria-labelledby="roles-permissions-heading">
        <h2 className={styles.sectionTitle} id="roles-permissions-heading">
          Roles &amp; Permissions
        </h2>
        <div className={styles.rolesGrid}>
          {roles.map((role) => (
            <article key={role.id} className={styles.roleCard}>
              <div className={styles.roleCardTop}>
                <div
                  className={`${styles.roleIcon} ${styles[`roleIcon_${role.icon}`]}`}
                  aria-hidden
                >
                  <RoleCardIcon variant={role.icon} />
                </div>
                <div className={styles.roleCardTitles}>
                  <h3 className={styles.roleCardName}>{role.name}</h3>
                  <p className={styles.roleCardDesc}>{role.description}</p>
                </div>
                <button
                  type="button"
                  className={styles.iconGhostBtn}
                  aria-label={`Edit ${role.name} role`}
                  onClick={() => openEditRole(role)}
                >
                  <PencilIcon size={16} />
                </button>
              </div>
              <ul className={styles.permList} aria-label={`Permissions for ${role.name}`}>
                {PERMISSION_FEATURES.map((f) => (
                  <li key={f.key} className={styles.permRow}>
                    <span className={styles.permLabel}>{f.label}</span>
                    <span className={styles.permInd} aria-label={role.permissions[f.key] ? "Allowed" : "Not allowed"}>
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
              </ul>
              <button type="button" className={styles.editRoleBtn} onClick={() => openEditRole(role)}>
                <PencilIcon size={15} />
                <span>Edit Role</span>
              </button>
            </article>
          ))}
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
              Remove member?
            </h2>
            <p className={styles.modalHint}>
              <strong>{deleteMember.name}</strong> ({deleteMember.email}) will be removed from the team list. This action only updates this dashboard view unless connected
              to your auth provider.
            </p>
            <div className={styles.modalActions}>
              <button type="button" className={styles.btnSecondary} onClick={() => setDeleteMember(null)}>
                Cancel
              </button>
              <button type="button" className={styles.btnDanger} onClick={confirmDeleteMember}>
                Delete member
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
