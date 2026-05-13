"use client";

import React, { useEffect } from "react";
import styles from "./FlowNodeEditPanel.module.css";
import type { FlowCanvasNode, FlowNodeKind } from "./flowTypes";
import { DEFAULT_MC_LABELS, kindEditSubtitle, kindLabel } from "./flowTypes";
import { FlowNodeGlyph } from "./flowNodeGlyphs";

function headBadgeClass(kind: FlowNodeKind): string {
  switch (kind) {
    case "trigger":
      return styles.badgeTrigger!;
    case "condition":
      return styles.badgeCondition!;
    case "action":
      return styles.badgeAction!;
    case "questionYesNo":
      return styles.badgeQuestionYesNo!;
    case "questionFreeText":
      return styles.badgeQuestionFreeText!;
    case "questionMultipleChoice":
      return styles.badgeQuestionMc!;
    case "transferCs":
      return styles.badgeTransferCs!;
    case "endQualified":
      return styles.badgeEndQualified!;
    case "endNotQualified":
      return styles.badgeEndNotQualified!;
  }
}

export default function FlowNodeEditPanel({
  node,
  draftTitle,
  draftDesc,
  draftClientPrompt,
  draftChoiceLabels,
  onDraftTitle,
  onDraftDesc,
  onDraftClientPrompt,
  onDraftChoice,
  onSave,
  onCancel,
}: {
  node: FlowCanvasNode;
  draftTitle: string;
  draftDesc: string;
  draftClientPrompt: string;
  draftChoiceLabels: [string, string, string, string];
  onDraftTitle: (v: string) => void;
  onDraftDesc: (v: string) => void;
  onDraftClientPrompt: (v: string) => void;
  onDraftChoice: (index: number, v: string) => void;
  onSave: () => void;
  onCancel: () => void;
}) {
  const questionCustomer =
    node.kind === "questionYesNo" ||
    node.kind === "questionFreeText" ||
    node.kind === "questionMultipleChoice";
  const showChoices = node.kind === "questionMultipleChoice";

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);

  return (
    <div className={styles.panel} role="dialog" aria-modal="true" aria-labelledby="flow-node-edit-heading">
      <div className={styles.head}>
        <div className={styles.headMain}>
          <div className={`${styles.headBadge} ${headBadgeClass(node.kind)}`} aria-hidden>
            <FlowNodeGlyph kind={node.kind} />
          </div>
          <div className={styles.headText}>
            <h2 id="flow-node-edit-heading" className={styles.title}>
              Edit {kindLabel(node.kind)}
            </h2>
            <p className={styles.subtitle}>{kindEditSubtitle(node.kind)}</p>
          </div>
        </div>
        <button type="button" className={styles.closeBtn} onClick={onCancel} aria-label="Close editor">
          ×
        </button>
      </div>

      <div className={styles.body}>
        <section className={styles.section}>
          <h3 className={styles.sectionTitle}>General</h3>
          <label className={styles.field}>
            <span className={styles.label}>Node title</span>
            <input
              className={styles.input}
              value={draftTitle}
              onChange={(e) => onDraftTitle(e.target.value)}
              autoFocus
              aria-label="Node title"
              placeholder="Short label shown on the card"
            />
          </label>

          <label className={styles.field}>
            <span className={styles.label}>Description</span>
            <textarea
              className={styles.textarea}
              value={draftDesc}
              onChange={(e) => onDraftDesc(e.target.value)}
              rows={3}
              aria-label="Internal description"
              placeholder="Internal notes for your team (optional)"
            />
          </label>
        </section>

        {questionCustomer && (
          <section className={styles.section}>
            <h3 className={styles.sectionTitle}>Configuration</h3>
            <label className={styles.field}>
              <span className={styles.label}>Question / customer message</span>
              <textarea
                className={styles.textarea}
                value={draftClientPrompt}
                onChange={(e) => onDraftClientPrompt(e.target.value)}
                rows={4}
                placeholder="Exact wording the customer sees in chat or test…"
                aria-label="Customer-facing message"
              />
            </label>
          </section>
        )}

        {showChoices && (
          <section className={styles.section}>
            <h3 className={styles.sectionTitle}>Answer options</h3>
            <p className={styles.hint}>Each option matches one outgoing connector at the bottom of the node.</p>
            <div className={styles.choiceGrid}>
              {([0, 1, 2, 3] as const).map((i) => (
                <label key={i} className={styles.choiceRow}>
                  <span className={styles.choiceIdx}>{i + 1}</span>
                  <input
                    className={styles.choiceInput}
                    value={draftChoiceLabels[i]}
                    onChange={(e) => onDraftChoice(i, e.target.value)}
                    placeholder={DEFAULT_MC_LABELS[i]}
                    aria-label={`Choice ${i + 1}`}
                  />
                </label>
              ))}
            </div>
          </section>
        )}
      </div>

      <div className={styles.footer}>
        <button type="button" className={styles.cancelBtn} onClick={onCancel}>
          Cancel
        </button>
        <button type="button" className={styles.saveBtn} onClick={onSave}>
          Save changes
        </button>
      </div>
    </div>
  );
}
