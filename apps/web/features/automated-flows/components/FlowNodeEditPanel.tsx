"use client";

import React, { useEffect, useRef, useState } from "react";
import styles from "./FlowNodeEditPanel.module.css";
import type {
  BranchOption,
  ConditionNodeData,
  ConditionRule,
  ConditionRuleOperator,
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
import { choiceHandleId, getClientPromptForNode, kindEditSubtitle, kindLabel, slugifyVariableFromLabel } from "../types/flowTypes";

import { FlowNodeGlyph } from "./flowNodeGlyphs";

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
    case "endQualified":
      return `#639922`;
    case "endNotQualified":
      return `#E24B4A`;
  }
}

const OP_LIST: ConditionRuleOperator[] = [
  "equals",
  "not_equals",
  "greater_than",
  "less_than",
  "answered_yes",
  "answered_no",
];

function operatorPlainLabel(op: ConditionRuleOperator): string {
  switch (op) {
    case "equals":
      return "is exactly";
    case "not_equals":
      return "is not";
    case "greater_than":
      return "is more than";
    case "less_than":
      return "is less than";
    case "answered_yes":
      return "answered Yes";
    case "answered_no":
      return "answered No";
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
  upstreamVariables,
  onPatch,
  onClose,
  slugify,
}: {
  node: FlowGraphNode;
  /** Full flow graph — used for End (Qualified) profile summary */
  graphNodes?: FlowGraphNode[];
  upstreamVariables: string[];
  onPatch: (data: Partial<FlowGraphNode["data"]>) => void;
  onClose: () => void;
  slugify: (s: string) => string;
}) {
  const [conditionAdvancedOpen, setConditionAdvancedOpen] = useState(false);

  useEffect(() => {
    setConditionAdvancedOpen(false);
  }, [node.id, node.type]);
  const upstreamSorted =
    upstreamVariables.length === 0 ? [] : [...upstreamVariables].sort();
  /** Stable key so we don’t depend on upstream array identity (new array each parent render). */
  const upstreamKey = upstreamSorted.join("\u0001");
  const conditionRulesFingerprint =
    node.type !== "condition"
      ? ""
      : JSON.stringify(
          Array.isArray((node.data as unknown as ConditionNodeData).rules)
            ? (node.data as unknown as ConditionNodeData).rules
            : [],
        );

  /**
   * Prune stale condition rules when upstream variables change.
   * Runs in an effect (never during render) so we don’t call `onPatch`→`setFlows` while React is rendering this panel.
   * `upstreamSorted` matches `upstreamKey` for that render; omitting `upstreamVariables` from deps avoids parent array identity churn.
   */
  useEffect(() => {
    if (node.type !== "condition") return;
    if (!upstreamSorted.length) return;
    const d = node.data as unknown as ConditionNodeData;
    const rules = Array.isArray(d.rules) ? d.rules : [];
    if (rules.length === 0) return;
    const pruned = rules.filter((r) => upstreamSorted.includes(r.variable));
    if (pruned.length === rules.length) return;
    onPatch({ rules: pruned });
  }, [node.id, node.type, upstreamKey, conditionRulesFingerprint, onPatch]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const accent = headBadgeStyle(node.type);

  return (
    <div className={styles.slidePanelRoot} dir="ltr">
      <div className={styles.panelRf} role="dialog" aria-modal="true" aria-labelledby="flow-node-edit-heading">
        <div className={styles.head}>
          <div className={styles.headMain}>
            <div className={`${styles.headBadge}`} style={{ background: accent }} aria-hidden>
              <FlowNodeGlyph kind={node.type} />
            </div>
            <div className={styles.headText}>
              <h2 id="flow-node-edit-heading" className={styles.title}>
                {kindLabel(node.type)}
              </h2>
              <p className={styles.subtitle}>{kindEditSubtitle(node.type)}</p>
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
                      <span className={styles.label}>Client message</span>
                      <AutoGrowTextarea
                        dir="auto"
                        minRows={2}
                        value={String(d.clientMessage ?? "")}
                        onChange={(e) => onPatch({ clientMessage: e.target.value })}
                        placeholder="e.g. Apply for a loan"
                      />
                      <span className={styles.hintSmall}>
                        Use natural language (e.g. Apply for a loan). Shown to clients with the greeting — no underscores
                        needed.
                      </span>
                    </label>
                  </section>
                  <section className={styles.section}>
                    <label className={styles.field}>
                      <span className={styles.label}>Trigger mode</span>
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
                  {d.triggerType === "keyword" ? (
                    <section className={styles.section}>
                      <label className={styles.field}>
                        <span className={styles.label}>Keywords (comma-separated)</span>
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
                        <span className={styles.switchLabel}>Save answer to Qualifications tab</span>
                        <p className={styles.hintSmall} style={{ margin: "4px 0 0" }}>
                          When enabled, this client&apos;s answer will be saved to their profile in the Qualifications
                          tab
                        </p>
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
                      <span className={styles.switchLabel}>Save answer to Qualifications tab</span>
                      <p className={styles.hintSmall} style={{ margin: "4px 0 0" }}>
                        When enabled, this client&apos;s answer will be saved to their profile in the Qualifications tab
                      </p>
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
                    <span className={styles.label}>Validation</span>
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
                      <span className={styles.switchLabel}>Save answer to Qualifications tab</span>
                      <p className={styles.hintSmall} style={{ margin: "4px 0 0" }}>
                        When enabled, this client&apos;s answer will be saved to their profile in the Qualifications tab
                      </p>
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
              const rules = Array.isArray(d.rules) ? d.rules.slice() : [];
              const pool = [...new Set([...upstreamVariables, ...rules.map((r) => r.variable).filter(Boolean)])];

              const setRulesPatch = (
                updater: ConditionRule[] | ((prev: ConditionRule[]) => ConditionRule[]),
              ) => {
                const nr = typeof updater === "function" ? updater(d.rules ?? []) : updater;
                onPatch({ rules: nr });
              };

              const addRule = () =>
                setRulesPatch((prev) => [
                  ...prev,
                  { variable: pool[0] ?? "", operator: "equals", value: "" },
                ]);

              const th = Math.min(20, Math.max(1, Math.floor(Number(d.qualifyThreshold ?? 1))));

              const bumpTh = (delta: number) => {
                const next = Math.min(20, Math.max(1, th + delta));
                onPatch({ qualifyThreshold: next });
              };

              return (
                <>
                  <section className={styles.section}>
                    <label className={styles.field}>
                      <span className={styles.label}>How many Yes answers qualify the applicant?</span>
                      <span className={styles.label} style={{ marginTop: 10 }}>
                        Minimum Yes answers needed to qualify
                      </span>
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
                      <div
                        className={styles.hintMini}
                        style={{ marginTop: 14, fontSize: 13, fontWeight: 600, lineHeight: 1.55 }}
                      >
                        <div>
                          If the client answers Yes to at least {th} question{th === 1 ? "" : "s"} → Qualified ✓
                        </div>
                        <div style={{ marginTop: 6 }}>Otherwise → Not Qualified ✗</div>
                      </div>
                    </label>
                  </section>

                  <section className={styles.section}>
                    {!conditionAdvancedOpen ? (
                      <button type="button" className={styles.addSmall} onClick={() => setConditionAdvancedOpen(true)}>
                        Show advanced rules ▸
                      </button>
                    ) : (
                      <>
                        <button type="button" className={styles.addSmall} onClick={() => setConditionAdvancedOpen(false)}>
                          Hide advanced rules ▾
                        </button>
                        <p className={styles.hintSmall} style={{ marginTop: 12 }}>
                          These are extra conditions on top of the Yes count. Most flows only need the count above.
                        </p>
                        <h3 className={styles.miniTitle}>
                          Rules ({pool.length ? pool.join(", ") : "connect Question nodes upstream"})
                        </h3>

                        {(rules.length === 0 ? [] : rules).map((rule, ri) => (
                          <div key={`rule-${node.id}-${ri}`} className={styles.ruleRow}>
                            <select
                              className={styles.selectCompact}
                              value={rule.variable}
                              onChange={(e) =>
                                setRulesPatch((prev) =>
                                  prev.map((r, j) =>
                                    j === ri ? { ...r, variable: e.target.value } : r,
                                  ),
                                )
                              }
                            >
                              <option value="">Variable…</option>
                              {upstreamVariables.map((v) => (
                                <option key={v} value={v}>
                                  {v}
                                </option>
                              ))}
                            </select>
                            <select
                              className={styles.selectCompact}
                              value={rule.operator}
                              onChange={(e) =>
                                setRulesPatch((prev) =>
                                  prev.map((r, j) =>
                                    j === ri
                                      ? {
                                          ...r,
                                          operator: e.target.value as ConditionRuleOperator,
                                        }
                                      : r,
                                  ),
                                )
                              }
                            >
                              {OP_LIST.map((op) => (
                                <option key={op} value={op}>
                                  {operatorPlainLabel(op)}
                                </option>
                              ))}
                            </select>
                            <input
                              dir="auto"
                              className={styles.inputCompact}
                              placeholder="value"
                              value={rule.value}
                              onChange={(e) =>
                                setRulesPatch((prev) =>
                                  prev.map((r, j) => (j === ri ? { ...r, value: e.target.value } : r)),
                                )
                              }
                            />
                            <button type="button" className={styles.iconBtn} onClick={() => setRulesPatch((p) => p.filter((_, j) => j !== ri))}>
                              ✕
                            </button>
                          </div>
                        ))}

                        <button type="button" className={styles.addSmall} onClick={addRule}>
                          + Add rule row
                        </button>
                        <p className={styles.hintMini}>
                          Variables populate from upstream Question nodes connected toward this Condition; connect new
                          edges and the list updates.
                        </p>
                      </>
                    )}
                  </section>
                </>
              );
            })()}

          {node.type === "endQualified" &&
            (() => {
              const d = node.data as unknown as EndQualifiedNodeData;
              const rows = [...(d.branchOptions ?? [])];
              while (rows.length < 1) rows.push({ branchName: "", whatsappNumber: "+964" });
              const profileLines = buildQualificationProfileSummaries(graphNodes);
              const setRows = (next: BranchOption[]) => {
                onPatch({
                  branchOptions: next.slice(0, 10).map((b) => ({
                    branchName: b.branchName.trim(),
                    whatsappNumber:
                      (b.whatsappNumber?.startsWith("+") ? b.whatsappNumber : `+964${b.whatsappNumber ?? ""}`)
                        .slice(0, 32),
                  })),
                  saveTo: "qualifications",
                });
              };
              const patchCell = (i: number, p: Partial<BranchOption>) => {
                const nx = rows.map((r, idx) =>
                  idx === i ? { ...r, branchName: r.branchName, whatsappNumber: r.whatsappNumber, ...p } : r,
                );
                setRows(nx);
              };

              const addBranch = () => {
                if (rows.length >= 10) return;
                setRows([
                  ...rows,
                  {
                    branchName: `Branch ${rows.length + 1}`,
                    whatsappNumber:
                      "+964",
                  },
                ]);
              };

              const removeBranch = (i: number) => {
                setRows(rows.filter((_, j) => j !== i));
              };

              return (
                <>
                  <section
                    className={styles.section}
                    style={{
                      border: "1px solid var(--flows-divider, #ebebeb)",
                      borderRadius: 12,
                      padding: "12px 14px",
                      background: "rgba(0,0,0,0.02)",
                    }}
                  >
                    <h3 className={styles.miniTitle} style={{ marginTop: 0 }}>
                      What gets saved to the applicant&apos;s profile
                    </h3>
                    {profileLines.length === 0 ? (
                      <p className={styles.hintMini} style={{ marginBottom: 0 }}>
                        No questions are set to save. Enable &apos;Include this answer in applicant profile&apos; on your
                        question nodes.
                      </p>
                    ) : (
                      <ul style={{ margin: 0, paddingLeft: "1.1rem", fontSize: 12, lineHeight: 1.45 }}>
                        {profileLines.map((line, i) => (
                          <li key={`pf-${i}`} dir="auto">
                            <strong>{line.question}</strong> → {line.fieldLine}
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>
                  <section className={styles.section}>
                  <h3 className={styles.miniTitle}>Branch list (max 10)</h3>
                  {rows.slice(0, 10).map((b, i) => (
                    <div key={`br-${i}`} className={styles.branchTile}>
                      <button type="button" className={styles.branchRemove} onClick={() => removeBranch(i)}>
                        Remove
                      </button>
                      <label className={styles.field}>
                        <span className={styles.label}>Branch name</span>
                        <input
                          dir="auto"
                          className={styles.input}
                          value={b.branchName}
                          onChange={(e) => patchCell(i, { branchName: e.target.value })}
                        />
                      </label>
                      <label className={styles.field}>
                        <span className={styles.label}>WhatsApp number</span>
                        <input
                          dir="ltr"
                          className={styles.input}
                          placeholder="+964XXXXXXXXX"
                          value={b.whatsappNumber.startsWith("+964") ? b.whatsappNumber : `+964${b.whatsappNumber}`}
                          onChange={(e) =>
                            patchCell(i, {
                              whatsappNumber: e.target.value.replace(/\s/g, ""),
                            })
                          }
                        />
                      </label>
                    </div>
                  ))}
                  <button type="button" disabled={rows.length >= 10} className={styles.addSmall} onClick={addBranch}>
                    + Add branch
                  </button>
                </section>
                </>
              );
            })()}

          {node.type === "endNotQualified" &&
            (() => {
              const d = node.data as unknown as EndNotQualifiedNodeData;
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

                  <div className={styles.switchRow}>
                    <span className={styles.switchLabel}>Transfer to Customer Support</span>
                    <label className={`${styles.switchLike}`}>
                      <input
                        type="checkbox"
                        checked={Boolean(d.transferToSupport)}
                        onChange={(e) => onPatch({ transferToSupport: e.target.checked })}
                      />
                      <span />
                    </label>
                  </div>
                </section>
              );
            })()}
        </div>
      </div>
    </div>
  );
}
