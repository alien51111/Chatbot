"use client";

import React, { useEffect, useRef, useState } from "react";
import styles from "./FlowNodeEditPanel.module.css";
import type {
  ConditionNodeData,
  EndNodeData,
  EndNotQualifiedNodeData,
  EndQualifiedNodeData,
  FlowGraphNode,
  McChoice,
  QuestionFreeTextNodeData,
  QuestionMultipleChoiceNodeData,
  QuestionYesNoNodeData,
  TriggerNodeData,
} from "../types/flowTypes";
import type { FlowNodeKind } from "../types/flowTypes";
import {
  choiceHandleId,
  FLOW_TRIGGER_CHANNELS,
  getClientPromptForNode,
  isQualificationEndKind,
  kindEditSubtitle,
  kindLabel,
  slugifyVariableFromLabel,
  type FlowTriggerChannel,
} from "../types/flowTypes";

import { InfoHint } from "@/components/InfoHint";
import { FlowNodeGlyph } from "./flowNodeGlyphs";

const TRIGGER_MODE_HINT = (
  <>
    <strong>Keywords</strong> — starts when the client&apos;s message matches the Client message exactly, or
    contains one of your keywords.
    <br />
    <br />
    <strong>Channel open</strong> — can start on any message the client sends. Use when this flow should catch
    the first reply. Limit to specific channels below when several Channel open flows are active.
  </>
);

const SAVE_TO_PROFILE_HINT =
  "When enabled, this client's answer is saved to their profile in the Qualifications tab.";

function stopPanelKeyBubble(e: React.KeyboardEvent) {
  e.stopPropagation();
}

function LabelWithHint({
  children,
  hint,
  hintLabel,
  placement = "start",
}: {
  children: React.ReactNode;
  hint: React.ReactNode;
  hintLabel?: string;
  placement?: "top" | "bottom" | "start" | "end";
}) {
  return (
    <span className={styles.labelRow}>
      <span className={styles.label}>{children}</span>
      <InfoHint hint={hint} label={hintLabel ?? (typeof children === "string" ? children : "More information")} placement={placement} />
    </span>
  );
}

function headBadgeStyle(kind: FlowNodeKind): string {
  switch (kind) {
    case "trigger":
      return `#C2CD23`;
    case "sendMessage":
      return `#378ADD`;
    case "questionYesNo":
      return `#EF9F27`;
    case "questionFreeText":
      return `#7F77DD`;
    case "questionMultipleChoice":
      return `#1D9E75`;
    case "condition":
      return `#4D4D4F`;
    case "end":
      return `#64748B`;
    case "endQualified":
      return `#639922`;
    case "endNotQualified":
      return `#E24B4A`;
  }
}

const profilePillStyle: React.CSSProperties = {
  marginTop: 8,
  display: "inline-block",
  alignSelf: "flex-start",
  padding: "6px 10px",
  borderRadius: 999,
  background: "#EAF3DE",
  color: "#3B6D11",
  fontSize: 11,
  fontWeight: 700,
};

function buildQualificationProfileSummaries(nodes: FlowGraphNode[] | undefined): Array<{ question: string; fieldLine: string }> {
  if (!nodes?.length) return [];
  const out: Array<{ question: string; fieldLine: string }> = [];
  for (const n of nodes) {
    if (n.type === "questionYesNo") {
      const d = n.data as QuestionYesNoNodeData;
      if (!d.saveToProfile) continue;
      const q = getClientPromptForNode(n).trim() || "(Yes/No question)";
      out.push({ question: q, fieldLine: q });
    } else if (n.type === "questionFreeText") {
      const d = n.data as QuestionFreeTextNodeData;
      if (!d.saveToProfile) continue;
      const q = getClientPromptForNode(n).trim() || "(Free text)";
      out.push({ question: q, fieldLine: q });
    } else if (n.type === "questionMultipleChoice") {
      const d = n.data as QuestionMultipleChoiceNodeData;
      if (!d.saveToProfile) continue;
      const q = getClientPromptForNode(n).trim() || "(Multiple choice)";
      out.push({ question: q, fieldLine: q });
    }
  }
  return out;
}

function ApplicantProfileDisclosure({ graphNodes }: { graphNodes?: FlowGraphNode[] }) {
  const [open, setOpen] = useState(false);
  const profileLines = buildQualificationProfileSummaries(graphNodes);
  const count = profileLines.length;

  return (
    <section className={styles.profileDisclosure}>
      <button
        type="button"
        className={styles.profileDisclosureBtn}
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
      >
        <span className={styles.profileDisclosureIcon} aria-hidden>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
            <path
              d="M12 12a4 4 0 1 0-4-4 4 4 0 0 0 4 4Z"
              stroke="currentColor"
              strokeWidth="1.75"
            />
            <path
              d="M4 20a8 8 0 0 1 16 0"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
            />
          </svg>
        </span>
        <span className={styles.profileDisclosureText}>
          <span className={styles.profileDisclosureTitle}>Applicant profile</span>
          <span className={styles.profileDisclosureMeta}>
            {count === 0 ? "No saved fields yet" : `${count} saved field${count === 1 ? "" : "s"}`}
          </span>
        </span>
        <span className={styles.profileDisclosureChevron} aria-hidden>
          {open ? "▾" : "▸"}
        </span>
      </button>
      {open ? (
        <div className={styles.profileDisclosureBody}>
          <p className={styles.profileDisclosureHint}>
            Answers from question nodes with &ldquo;Save answer to Qualifications tab&rdquo; enabled.
          </p>
          {profileLines.length === 0 ? (
            <p className={styles.hintMini} style={{ marginBottom: 0 }}>
              Enable the save toggle on your question nodes to populate this list.
            </p>
          ) : (
            <ul className={styles.profileFieldList}>
              {profileLines.map((line, i) => (
                <li key={`pf-${i}`} dir="auto">
                  {line.question}
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </section>
  );
}

function AutoGrowTextarea({
  value,
  minRows,
  ...rest
}: React.TextareaHTMLAttributes<HTMLTextAreaElement> & { minRows: number }) {
  const ta = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = ta.current;
    if (!el) return;
    el.style.height = "0px";
    const lh = parseFloat(window.getComputedStyle(el).lineHeight || "18");
    const minH = minRows * lh + 22;
    el.style.height = `${Math.max(el.scrollHeight, minH)}px`;
  }, [value, minRows]);

  return (
    <textarea {...rest} ref={ta} value={value} rows={Math.max(minRows, 3)} className={`${styles.textarea} ${rest.className ?? ""}`} />
  );
}

export default function FlowNodeEditPanel({
  node,
  graphNodes,
  onPatch,
  onClose,
  slugify,
}: {
  node: FlowGraphNode;
  /** Full flow graph — used for End (Qualified) profile summary */
  graphNodes?: FlowGraphNode[];
  onPatch: (data: Partial<FlowGraphNode["data"]>) => void;
  onClose: () => void;
  slugify: (s: string) => string;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const accent = headBadgeStyle(node.type);

  return (
    <div
      className={styles.slidePanelRoot}
      dir="ltr"
      onKeyDown={stopPanelKeyBubble}
      onKeyUp={stopPanelKeyBubble}
    >
      <div className={styles.panelRf} role="dialog" aria-modal="true" aria-labelledby="flow-node-edit-heading">
        <div className={styles.head}>
          <div className={styles.headMain}>
            <div className={`${styles.headBadge}`} style={{ background: accent }} aria-hidden>
              <FlowNodeGlyph kind={node.type} />
            </div>
            <div className={styles.headText}>
              <div className={styles.titleRow}>
                <h2 id="flow-node-edit-heading" className={styles.title}>
                  {kindLabel(node.type)}
                </h2>
                <InfoHint
                  hint={kindEditSubtitle(node.type)}
                  label={`About ${kindLabel(node.type)}`}
                  placement="start"
                />
              </div>
            </div>
          </div>
          <button type="button" className={styles.closeBtn} onClick={onClose} aria-label="Close editor">
            ×
          </button>
        </div>

        <div className={styles.scrollBody}>
          <section className={styles.section}>
            <label className={styles.field}>
              <span className={styles.label}>Node label</span>
              <input
                className={styles.input}
                dir="auto"
                value={String((node.data as { label?: string }).label ?? "")}
                onChange={(e) => onPatch({ label: e.target.value })}
              />
            </label>
          </section>

          {node.type === "trigger" &&
            (() => {
              const d = node.data as unknown as TriggerNodeData;
              return (
                <>
                  <section className={styles.section}>
                    <label className={styles.field}>
                      <LabelWithHint
                        hint="Natural language shown to clients with the greeting (e.g. Apply for a loan). This is the menu option they tap to start the flow."
                        hintLabel="Client message"
                      >
                        Client message
                      </LabelWithHint>
                      <AutoGrowTextarea
                        dir="auto"
                        minRows={2}
                        value={String(d.clientMessage ?? "")}
                        onChange={(e) => onPatch({ clientMessage: e.target.value })}
                        placeholder="e.g. Apply for a loan"
                      />
                    </label>
                  </section>
                  <section className={styles.section}>
                    <label className={styles.field}>
                      <LabelWithHint hint={TRIGGER_MODE_HINT} hintLabel="Trigger mode" placement="start">
                        Trigger mode
                      </LabelWithHint>
                      <select
                        className={styles.select}
                        value={d.triggerType}
                        onChange={(e) => onPatch({ triggerType: e.target.value as TriggerNodeData["triggerType"] })}
                      >
                        <option value="keyword">Keywords</option>
                        <option value="channel_open">Channel open</option>
                      </select>
                    </label>
                  </section>
                  {d.triggerType === "channel_open" ? (
                    <section className={styles.section}>
                      <LabelWithHint
                        hint="Leave all unchecked to run on every channel. Check channels to assign this flow to specific ones."
                        hintLabel="Channels"
                      >
                        Channels
                      </LabelWithHint>
                      <div className={styles.channelChecks}>
                        {FLOW_TRIGGER_CHANNELS.map((ch) => {
                          const selected = Array.isArray(d.channels) ? d.channels : [];
                          const checked = selected.includes(ch.id);
                          return (
                            <label key={ch.id} className={styles.channelCheck}>
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => {
                                  const next = checked
                                    ? selected.filter((id) => id !== ch.id)
                                    : [...selected, ch.id];
                                  onPatch({ channels: next as FlowTriggerChannel[] });
                                }}
                              />
                              <span>{ch.label}</span>
                            </label>
                          );
                        })}
                      </div>
                    </section>
                  ) : null}
                  {d.triggerType === "keyword" ? (
                    <section className={styles.section}>
                      <label className={styles.field}>
                        <LabelWithHint
                          hint="Optional extra words that also start this flow. Separate with commas."
                          hintLabel="Keywords"
                        >
                          Keywords (comma-separated)
                        </LabelWithHint>
                        <textarea
                          className={styles.textarea}
                          dir="auto"
                          rows={3}
                          value={d.keywords.join(", ")}
                          onChange={(e) =>
                            onPatch({
                              keywords: e.target.value
                                .split(/[,;\n]/g)
                                .map((s) => s.trim())
                                .filter(Boolean),
                            })
                          }
                        />
                      </label>
                    </section>
                  ) : null}
                </>
              );
            })()}

          {node.type === "sendMessage" &&
            (() => {
              const d = node.data as { message?: string; messageType?: string };
              return (
                <section className={styles.section}>
                  <label className={styles.field}>
                    <span className={styles.label}>Message</span>
                    <AutoGrowTextarea
                      dir="auto"
                      minRows={3}
                      value={String(d.message ?? "")}
                      onChange={(e) => onPatch({ message: e.target.value })}
                      placeholder=""
                    />
                  </label>
                  <label className={styles.field}>
                    <span className={styles.label}>Message type</span>
                    <select
                      className={styles.select}
                      value={d.messageType || "text"}
                      onChange={(e) =>
                        onPatch({ messageType: e.target.value as "text" | "image" | "template" })
                      }
                    >
                      <option value="text">Text</option>
                      <option value="image">Image</option>
                      <option value="template">Template</option>
                    </select>
                  </label>
                </section>
              );
            })()}

          {node.type === "questionYesNo" &&
            (() => {
              const d = node.data as unknown as QuestionYesNoNodeData;

              return (
                <section className={styles.section}>
                    <label className={styles.field}>
                      <span className={styles.label}>Question text</span>
                      <AutoGrowTextarea
                        dir="auto"
                        minRows={3}
                        value={String(d.questionText ?? "")}
                        onChange={(e) => onPatch({ questionText: e.target.value })}
                      />
                    </label>

                    <div className={styles.switchRow}>
                      <div>
                        <span className={styles.switchLabelRow}>
                          <span className={styles.switchLabel}>Save answer to Qualifications tab</span>
                          <InfoHint hint={SAVE_TO_PROFILE_HINT} label="Save answer to Qualifications tab" />
                        </span>
                      </div>
                      <label className={`${styles.switchLike} switchLike`}>
                        <input
                          type="checkbox"
                          checked={Boolean(d.saveToProfile)}
                          onChange={() => onPatch({ saveToProfile: !d.saveToProfile })}
                        />
                        <span />
                      </label>
                    </div>
                    {d.saveToProfile ? (
                      <div style={profilePillStyle} role="status">
                        ✓ Saved to Qualifications profile
                      </div>
                    ) : null}
                </section>
              );
            })()}

          {node.type === "questionFreeText" &&
            (() => {
              const d = node.data as QuestionFreeTextNodeData;
              return (
                <section className={styles.section}>
                  <label className={styles.field}>
                    <span className={styles.label}>Question text</span>
                    <AutoGrowTextarea
                      dir="auto"
                      minRows={3}
                      value={String(d.questionText ?? "")}
                      onChange={(e) => onPatch({ questionText: e.target.value })}
                    />
                  </label>
                  <div className={styles.switchRow}>
                    <div>
                      <span className={styles.switchLabelRow}>
                        <span className={styles.switchLabel}>Save answer to Qualifications tab</span>
                        <InfoHint hint={SAVE_TO_PROFILE_HINT} label="Save answer to Qualifications tab" />
                      </span>
                    </div>
                    <label className={`${styles.switchLike}`}>
                      <input
                        type="checkbox"
                        checked={Boolean(d.saveToProfile)}
                        onChange={() => onPatch({ saveToProfile: !d.saveToProfile })}
                      />
                      <span />
                    </label>
                  </div>
                  {d.saveToProfile ? (
                    <div style={profilePillStyle} role="status">
                      ✓ Saved to Qualifications profile
                    </div>
                  ) : null}
                  <label className={styles.field}>
                    <LabelWithHint
                      hint="Checks the client's free-text reply format. Invalid answers will be rejected once validation is enforced at runtime."
                      hintLabel="Validation"
                    >
                      Validation
                    </LabelWithHint>
                    <select
                      className={styles.select}
                      value={String(d.validationType ?? "none")}
                      onChange={(e) =>
                        onPatch({
                          validationType: e.target.value as "none" | "number" | "date" | "phone",
                        })
                      }
                    >
                      <option value="none">None</option>
                      <option value="number">Number</option>
                      <option value="date">Date</option>
                      <option value="phone">Phone</option>
                    </select>
                  </label>
                </section>
              );
            })()}

          {node.type === "questionMultipleChoice" &&
            (() => {
              const d = node.data as unknown as QuestionMultipleChoiceNodeData;
              const choices =
                Array.isArray(d.choices) && d.choices.length > 0
                  ? d.choices.map((x) => ({ ...x }))
                  : [{ label: "", value: "" }];

              const setChoices = (next: McChoice[]) => {
                const normalized = next.map((c) => ({
                  label: c.label ?? "",
                  value: (c.value?.trim()
                    ? slugify(c.value)
                    : slugify(c.label || `choice_${choices.indexOf(c) + 1}`)),
                }));
                const last = normalized.map((c, i, arr) => ({
                  ...c,
                  value:
                    arr[i]?.value ??
                    slugify(c.label || `${choiceHandleId(i)}`),
                }));
                const fixedValues = normalized.map((c, i) => ({
                  label: c.label,
                  value: c.value.trim() ? c.value : slugify(c.label || `option_${i + 1}`),
                }));
                onPatch({ choices: fixedValues });
              };

              const move = (idx: number, dir: number) => {
                const nx = [...choices];
                const t = nx[idx];
                const j = idx + dir;
                if (!t || j < 0 || j >= nx.length) return;
                nx.splice(idx, 1);
                nx.splice(j, 0, t);
                setChoices(nx);
              };

              const removeChoice = (idx: number) => {
                if (choices.length <= 1) return;
                const nx = choices.filter((_, i) => i !== idx);
                setChoices(nx);
              };

              const patchChoiceRow = (idx: number, part: Partial<McChoice>) => {
                const nx = choices.map((c, i) => (i === idx ? { ...c, ...part } : c));
                setChoices(nx);
              };

              return (
                <section className={styles.section}>
                  <label className={styles.field}>
                    <span className={styles.label}>Question text</span>
                    <AutoGrowTextarea
                      dir="auto"
                      minRows={3}
                      value={String(d.questionText ?? "")}
                      onChange={(e) => onPatch({ questionText: e.target.value })}
                    />
                  </label>
                  <div className={styles.switchRow}>
                    <div>
                      <span className={styles.switchLabelRow}>
                        <span className={styles.switchLabel}>Save answer to Qualifications tab</span>
                        <InfoHint hint={SAVE_TO_PROFILE_HINT} label="Save answer to Qualifications tab" />
                      </span>
                    </div>
                    <label className={`${styles.switchLike}`}>
                      <input
                        type="checkbox"
                        checked={Boolean(d.saveToProfile)}
                        onChange={() => onPatch({ saveToProfile: !d.saveToProfile })}
                      />
                      <span />
                    </label>
                  </div>
                  {d.saveToProfile ? (
                    <div style={profilePillStyle} role="status">
                      ✓ Saved to Qualifications profile
                    </div>
                  ) : null}

                  <h3 className={styles.miniTitle}>Choices</h3>
                  <div className={styles.choiceList}>
                    {choices.map((row, idx) => (
                      <div key={`ch-${idx}`} className={styles.choiceTile}>
                        <div className={styles.choiceHead}>
                          <span className={styles.choiceIdx}>{idx + 1}</span>
                          <div className={styles.choiceRowBtns}>
                            <button type="button" disabled={idx === 0} onClick={() => move(idx, -1)}>
                              ↑
                            </button>
                            <button
                              type="button"
                              disabled={idx === choices.length - 1}
                              onClick={() => move(idx, 1)}
                            >
                              ↓
                            </button>
                            <button type="button" onClick={() => removeChoice(idx)} disabled={choices.length <= 1}>
                              ✕
                            </button>
                          </div>
                        </div>
                        <label className={styles.miniField}>
                          <span>Label</span>
                          <input
                            dir="auto"
                            className={styles.inputCompact}
                            value={row.label}
                            onChange={(e) =>
                              patchChoiceRow(idx, { label: e.target.value })
                            }
                          />
                        </label>
                        <label className={styles.miniField}>
                          <span>Value</span>
                          <input
                            dir="auto"
                            className={styles.inputCompact}
                            value={row.value}
                            placeholder={slugify(row.label)}
                            onChange={(e) =>
                              patchChoiceRow(idx, { value: slugify(e.target.value) })
                            }
                          />
                        </label>
                      </div>
                    ))}
                  </div>
                  <button type="button" className={styles.addSmall} onClick={() => setChoices([...choices, { label: "", value: "" }])}>
                    + Add choice
                  </button>
                </section>
              );
            })()}

          {node.type === "condition" &&
            (() => {
              const d = node.data as unknown as ConditionNodeData;
              const th = Math.min(20, Math.max(1, Math.floor(Number(d.qualifyThreshold ?? 1))));

              const bumpTh = (delta: number) => {
                const next = Math.min(20, Math.max(1, th + delta));
                onPatch({ qualifyThreshold: next });
              };

              return (
                <section className={styles.section}>
                  <label className={styles.field}>
                    <LabelWithHint
                      hint={
                        <>
                          Counts Yes answers from earlier questions in the flow.
                          <br />
                          <br />
                          If the client answers Yes to at least {th} question{th === 1 ? "" : "s"} → Qualified ✓
                          <br />
                          Otherwise → Not Qualified ✗
                        </>
                      }
                      hintLabel="Qualification threshold"
                    >
                      Minimum Yes answers needed to qualify
                    </LabelWithHint>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 14,
                        marginTop: 10,
                      }}
                    >
                      <button type="button" className={styles.addSmall} onClick={() => bumpTh(-1)} aria-label="Decrease">
                        −
                      </button>
                      <span
                        style={{
                          fontSize: 30,
                          fontWeight: 800,
                          minWidth: 44,
                          textAlign: "center",
                          letterSpacing: "-0.02em",
                        }}
                      >
                        {th}
                      </span>
                      <button type="button" className={styles.addSmall} onClick={() => bumpTh(1)} aria-label="Increase">
                        +
                      </button>
                    </div>
                  </label>
                </section>
              );
            })()}

          {isQualificationEndKind(node.type) || node.type === "end"
            ? (() => {
                const d = node.data as EndNodeData | EndQualifiedNodeData | EndNotQualifiedNodeData;

                return (
                  <>
                    {isQualificationEndKind(node.type) ? (
                      <ApplicantProfileDisclosure graphNodes={graphNodes} />
                    ) : null}
                    <section className={styles.section}>
                      <label className={styles.field}>
                        <LabelWithHint
                          hint="Optional message sent to the client when this flow path ends. Leave blank to finish silently."
                          hintLabel="Closing message"
                        >
                          Closing message (optional)
                        </LabelWithHint>
                        <AutoGrowTextarea
                          dir="auto"
                          minRows={3}
                          value={String(d.message ?? "")}
                          onChange={(e) => onPatch({ message: e.target.value })}
                          placeholder="e.g. Thank you for your time. We will be in touch soon."
                        />
                      </label>
                    </section>
                  </>
                );
              })()
            : null}
        </div>
      </div>
    </div>
  );
}
