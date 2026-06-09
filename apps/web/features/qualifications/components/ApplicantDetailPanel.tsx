"use client";

import React, { useEffect, useRef, useState } from "react";
import { CopyIcon, PencilIcon } from "@/components/icons";
import type { FlowAnswerRecord } from "@/lib/flowAnswersStore";
import type { Applicant, Channel, Status } from "@/features/qualifications/services/qualificationApplicants";
import type { UpdateLeadPayload } from "@/features/qualifications/services/qualificationsApi";
import { channelToApi, statusToApi } from "@/features/qualifications/services/qualificationsApi";
import styles from "./ApplicantDetailPanel.module.css";

const STATUS_OPTIONS: Status[] = ["Qualified", "Not Qualified", "Pending"];
const CHANNEL_OPTIONS: Channel[] = ["WhatsApp", "Facebook", "Instagram"];

async function copyToClipboard(text: string) {
  if (!text.trim()) return;
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    /* clipboard may be unavailable */
  }
}

type CopyButtonProps = {
  text: string;
  label: string;
};

function CopyButton({ text, label }: CopyButtonProps) {
  if (!text.trim()) return null;
  return (
    <button
      type="button"
      className={styles.copyBtn}
      aria-label={`Copy ${label}`}
      onClick={() => void copyToClipboard(text)}
    >
      <CopyIcon size={14} />
    </button>
  );
}

function FieldActions({ children }: { children: React.ReactNode }) {
  return <div className={styles.fieldActions}>{children}</div>;
}

type EditableTextFieldProps = {
  label: string;
  value: string;
  placeholder?: string;
  multiline?: boolean;
  fullWidth?: boolean;
  onSave: (value: string) => void;
};

function EditableTextField({
  label,
  value,
  placeholder = "—",
  multiline = false,
  fullWidth = false,
  onSave,
}: EditableTextFieldProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const inputRef = useRef<HTMLInputElement | HTMLTextAreaElement>(null);

  useEffect(() => {
    setDraft(value);
  }, [value]);

  useEffect(() => {
    if (editing) inputRef.current?.focus();
  }, [editing]);

  const commit = () => {
    setEditing(false);
    const next = draft.trim();
    if (next !== value.trim()) onSave(next);
  };

  const cancel = () => {
    setDraft(value);
    setEditing(false);
  };

  return (
    <div className={`${styles.field} ${fullWidth ? styles.fieldFull : ""}`}>
      <span className={styles.fieldLabel}>{label}</span>
      {editing ? (
        multiline ? (
          <textarea
            ref={inputRef as React.RefObject<HTMLTextAreaElement>}
            className={styles.fieldTextarea}
            value={draft}
            rows={4}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.preventDefault();
                cancel();
              }
            }}
          />
        ) : (
          <input
            ref={inputRef as React.RefObject<HTMLInputElement>}
            type="text"
            className={styles.fieldInput}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                commit();
              }
              if (e.key === "Escape") {
                e.preventDefault();
                cancel();
              }
            }}
          />
        )
      ) : (
        <div className={styles.fieldValueRow}>
          <span className={`${styles.fieldValue} ${!value ? styles.fieldValueMuted : ""}`}>
            {value || placeholder}
          </span>
          <FieldActions>
            <CopyButton text={value} label={label} />
            <button
              type="button"
              className={styles.editBtn}
              aria-label={`Edit ${label}`}
              onClick={() => setEditing(true)}
            >
              <PencilIcon size={14} />
            </button>
          </FieldActions>
        </div>
      )}
    </div>
  );
}

type EditableStatusFieldProps = {
  label: string;
  value: Status;
  onSave: (value: Status) => void;
};

function statusClass(status: Status) {
  if (status === "Qualified") return styles.statusQualified;
  if (status === "Not Qualified") return styles.statusNotQualified;
  return styles.statusPending;
}

function EditableStatusField({ label, value, onSave }: EditableStatusFieldProps) {
  const [editing, setEditing] = useState(false);

  return (
    <div className={styles.field}>
      <span className={styles.fieldLabel}>{label}</span>
      {editing ? (
        <select
          className={styles.fieldSelect}
          value={value}
          autoFocus
          onChange={(e) => {
            const next = e.target.value as Status;
            setEditing(false);
            if (next !== value) onSave(next);
          }}
          onBlur={() => setEditing(false)}
        >
          {STATUS_OPTIONS.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      ) : (
        <div className={styles.fieldValueRow}>
          <span className={`${styles.statusBadge} ${statusClass(value)}`}>{value}</span>
          <FieldActions>
            <CopyButton text={value} label={label} />
            <button
              type="button"
              className={styles.editBtn}
              aria-label={`Edit ${label}`}
              onClick={() => setEditing(true)}
            >
              <PencilIcon size={14} />
            </button>
          </FieldActions>
        </div>
      )}
    </div>
  );
}

type EditableChannelFieldProps = {
  label: string;
  value: Channel;
  onSave: (value: Channel) => void;
};

function EditableChannelField({ label, value, onSave }: EditableChannelFieldProps) {
  const [editing, setEditing] = useState(false);

  return (
    <div className={styles.field}>
      <span className={styles.fieldLabel}>{label}</span>
      {editing ? (
        <select
          className={styles.fieldSelect}
          value={value}
          autoFocus
          onChange={(e) => {
            const next = e.target.value as Channel;
            setEditing(false);
            if (next !== value) onSave(next);
          }}
          onBlur={() => setEditing(false)}
        >
          {CHANNEL_OPTIONS.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      ) : (
        <div className={styles.fieldValueRow}>
          <span className={styles.fieldValue}>{value}</span>
          <FieldActions>
            <CopyButton text={value} label={label} />
            <button
              type="button"
              className={styles.editBtn}
              aria-label={`Edit ${label}`}
              onClick={() => setEditing(true)}
            >
              <PencilIcon size={14} />
            </button>
          </FieldActions>
        </div>
      )}
    </div>
  );
}

function formatFlowAnswer(answer: FlowAnswerRecord["answer"]) {
  if (typeof answer === "boolean") return answer ? "Yes" : "No";
  return String(answer ?? "—");
}

export type ApplicantDetailPanelProps = {
  applicant: Applicant;
  flowAnswers: FlowAnswerRecord[];
  flowAnswersLoading?: boolean;
  onClose: () => void;
  onPatch: (payload: UpdateLeadPayload) => void;
};

export default function ApplicantDetailPanel({
  applicant,
  flowAnswers,
  flowAnswersLoading = false,
  onClose,
  onPatch,
}: ApplicantDetailPanelProps) {
  const phone = applicant.phone && applicant.phone !== "—" ? applicant.phone : "";

  return (
    <div className={styles.overlay} role="presentation">
      <button type="button" className={styles.backdrop} onClick={onClose} aria-label="Close" />
      <article className={styles.card} role="dialog" aria-modal="true" aria-label="Applicant profile">
        <header className={styles.header}>
          <h2 className={styles.title}>Applicant profile</h2>
          <button type="button" className={styles.closeBtn} onClick={onClose} aria-label="Close">
            ✕
          </button>
        </header>

        <div className={styles.body}>
          <div className={styles.grid}>
            <EditableTextField
              label="Name"
              value={applicant.name}
              onSave={(fullName) => onPatch({ fullName })}
            />
            <EditableStatusField
              label="Status"
              value={applicant.status}
              onSave={(status) => onPatch({ qualificationStatus: statusToApi(status) })}
            />
            {phone ? (
              <EditableTextField
                label="Phone"
                value={phone}
                onSave={(next) => onPatch({ phone: next || null })}
              />
            ) : (
              <EditableTextField
                label="Phone"
                value=""
                placeholder="Not provided"
                onSave={(next) => onPatch({ phone: next || null })}
              />
            )}
            <EditableTextField
              label="Ticket ID"
              value={applicant.conversationRef}
              onSave={(referenceCode) => onPatch({ referenceCode })}
            />
            <EditableTextField
              label="Branch"
              value={applicant.branch !== "—" ? applicant.branch : ""}
              placeholder="Not set"
              onSave={(branch) => onPatch({ branch })}
            />
            <EditableChannelField
              label="Channel"
              value={applicant.channel}
              onSave={(channel) => onPatch({ channel: channelToApi(channel) })}
            />
            <EditableTextField
              label="Note"
              value={applicant.internalNote}
              placeholder="Add a note..."
              multiline
              fullWidth
              onSave={(internalNote) => onPatch({ internalNote })}
            />
          </div>

          <section className={styles.flowSection}>
            <h3 className={styles.flowSectionTitle}>Automated flow answers</h3>
            {flowAnswersLoading ? (
              <p className={styles.flowEmpty}>Loading answers…</p>
            ) : flowAnswers.length === 0 ? (
              <p className={styles.flowEmpty}>No automated flow answers collected yet.</p>
            ) : (
              <ul className={styles.flowList}>
                {flowAnswers.map((record, index) => {
                  const answerText = formatFlowAnswer(record.answer);
                  return (
                    <li key={`${record.questionText}-${index}`} className={styles.flowItem}>
                      <div className={styles.flowItemHeader}>
                        <p className={styles.flowQuestion}>{record.questionText}</p>
                        <CopyButton text={answerText} label="answer" />
                      </div>
                      <p className={styles.flowAnswer}>{answerText}</p>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      </article>
    </div>
  );
}
