"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import FlowCanvas from "./FlowCanvas";
import FlowTestPanel from "./FlowTestPanel";
import styles from "./page.module.css";
import { PencilIcon, PlusIcon, SearchIcon } from "../components/icons";
import type { FlowDocument, FlowNodeKind } from "./flowTypes";
import {
  STORAGE_KEY,
  defaultNodeCopy,
  flowHasTrigger,
  formatEditedNow,
  normalizeFlowNode,
  uid,
} from "./flowTypes";

const PALETTE: { kind: FlowNodeKind; label: string }[] = [
  { kind: "trigger", label: "Trigger" },
  { kind: "condition", label: "Condition" },
  { kind: "action", label: "Action" },
  { kind: "questionYesNo", label: "Question (Yes/No)" },
  { kind: "questionFreeText", label: "Question (Free Text)" },
  { kind: "questionMultipleChoice", label: "Question (Multiple Choice)" },
  { kind: "transferCs", label: "Transferred to Customer Service" },
  { kind: "endQualified", label: "End (Qualified)" },
  { kind: "endNotQualified", label: "End (Not Qualified)" },
];

function demoFlow(): FlowDocument {
  const n1 = uid("n");
  const n2 = uid("n");
  const n3 = uid("n");
  const n4 = uid("n");
  const n5 = uid("n");
  return {
    id: uid("flow"),
    name: "New Lead Qualification",
    description: "Route new leads through qualification before routing to an agent.",
    active: true,
    lastEdited: formatEditedNow(),
    nodes: [
      { id: n1, kind: "trigger", x: 120, y: 48, ...defaultNodeCopy("trigger") },
      { id: n2, kind: "questionYesNo", x: 120, y: 210, ...defaultNodeCopy("questionYesNo") },
      { id: n3, kind: "action", x: 400, y: 160, ...defaultNodeCopy("action") },
      { id: n4, kind: "endQualified", x: 640, y: 160, ...defaultNodeCopy("endQualified") },
      { id: n5, kind: "endNotQualified", x: 120, y: 400, ...defaultNodeCopy("endNotQualified") },
    ],
    edges: [
      { id: uid("e"), fromId: n1, fromHandle: "out", toId: n2 },
      { id: uid("e"), fromId: n2, fromHandle: "yes", toId: n3 },
      { id: uid("e"), fromId: n3, fromHandle: "out", toId: n4 },
      { id: uid("e"), fromId: n2, fromHandle: "no", toId: n5 },
    ],
  };
}

function blankFlow(): FlowDocument {
  const n1 = uid("n");
  return {
    id: uid("flow"),
    name: "Untitled flow",
    description: "Describe what this flow does for your team.",
    active: false,
    lastEdited: formatEditedNow(),
    nodes: [{ id: n1, kind: "trigger", x: 160, y: 96, ...defaultNodeCopy("trigger") }],
    edges: [],
  };
}

export default function AutomatedFlowsPage() {
  const [flows, setFlows] = useState<FlowDocument[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [connectMsg, setConnectMsg] = useState<string | null>(null);
  const [listEditingId, setListEditingId] = useState<string | null>(null);
  const [listDraftName, setListDraftName] = useState("");
  const [listDraftDesc, setListDraftDesc] = useState("");
  const [headerEditing, setHeaderEditing] = useState(false);
  const [headerDraftName, setHeaderDraftName] = useState("");
  const [headerDraftDesc, setHeaderDraftDesc] = useState("");
  const [savedFlash, setSavedFlash] = useState(false);
  const [testPanelOpen, setTestPanelOpen] = useState(false);

  const patchFlow = useCallback((flowId: string, updater: (f: FlowDocument) => FlowDocument) => {
    setFlows((prev) => {
      const next = prev.map((f) => (f.id === flowId ? updater({ ...f, lastEdited: formatEditedNow() }) : f));
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        /* ignore quota */
      }
      return next;
    });
  }, []);

  /* eslint-disable react-hooks/set-state-in-effect -- one-time client hydration from localStorage */
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as FlowDocument[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          const normalized = parsed.map((f) => {
            const { notes: _n, ...rest } = f as FlowDocument & { notes?: string };
            const doc = rest as FlowDocument;
            return { ...doc, nodes: doc.nodes.map(normalizeFlowNode) };
          });
          setFlows(normalized);
          setSelectedId(normalized[0]!.id);
          return;
        }
      }
    } catch {
      /* fall through */
    }
    const seed = [demoFlow(), blankFlow()].map((f) => ({ ...f, nodes: f.nodes.map(normalizeFlowNode) }));
    setFlows(seed);
    setSelectedId(seed[0]!.id);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
    } catch {
      /* ignore */
    }
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */

  useEffect(() => {
    if (!connectMsg) return;
    const t = window.setTimeout(() => setConnectMsg(null), 4000);
    return () => window.clearTimeout(t);
  }, [connectMsg]);

  const selected = useMemo(() => flows.find((f) => f.id === selectedId) ?? null, [flows, selectedId]);

  const selectFlow = useCallback((id: string) => {
    setListEditingId(null);
    setHeaderEditing(false);
    setTestPanelOpen(false);
    setSelectedId(id);
  }, []);

  const filteredFlows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return flows;
    return flows.filter(
      (f) =>
        f.name.toLowerCase().includes(q) ||
        f.description.toLowerCase().includes(q),
    );
  }, [flows, search]);

  const beginListEdit = (f: FlowDocument) => {
    setListEditingId(f.id);
    setListDraftName(f.name);
    setListDraftDesc(f.description);
  };

  const commitListEdit = () => {
    if (!listEditingId) return;
    patchFlow(listEditingId, (f) => ({
      ...f,
      name: listDraftName.trim() || f.name,
      description: listDraftDesc,
    }));
    setListEditingId(null);
  };

  const beginHeaderEdit = () => {
    if (!selected) return;
    setHeaderEditing(true);
    setHeaderDraftName(selected.name);
    setHeaderDraftDesc(selected.description);
  };

  const commitHeaderEdit = () => {
    if (!selectedId || !selected) return;
    patchFlow(selectedId, (f) => ({
      ...f,
      name: headerDraftName.trim() || f.name,
      description: headerDraftDesc,
    }));
    setHeaderEditing(false);
  };

  const addFlow = () => {
    const next = blankFlow();
    setFlows((prev) => {
      const merged = [next, ...prev];
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
      } catch {
        /* ignore */
      }
      return merged;
    });
    selectFlow(next.id);
  };

  const toggleFlowActive = (flowId: string, active: boolean) => {
    patchFlow(flowId, (f) => ({ ...f, active }));
  };

  const paletteCategoryClass = (kind: FlowNodeKind) => {
    if (kind === "trigger") return styles.paletteTrigger;
    if (kind === "condition" || kind === "questionYesNo" || kind === "transferCs") return styles.paletteCondition;
    if (kind === "endQualified" || kind === "endNotQualified") return styles.paletteEnd;
    return styles.paletteAction;
  };

  const addNode = (kind: FlowNodeKind) => {
    if (!selectedId || !selected) return;
    if (kind === "trigger" && flowHasTrigger(selected.nodes)) {
      setConnectMsg("Only one Trigger is allowed per flow.");
      return;
    }
    const copy = defaultNodeCopy(kind);
    const nx = 140 + selected.nodes.length * 36;
    const ny = 72 + selected.nodes.length * 28;
    patchFlow(selectedId, (f) => ({
      ...f,
      nodes: [...f.nodes, { id: uid("n"), kind, x: nx, y: ny, ...copy }],
    }));
  };

  const saveFlow = () => {
    if (!selectedId) return;
    patchFlow(selectedId, (f) => ({ ...f }));
    setSavedFlash(true);
    window.setTimeout(() => setSavedFlash(false), 1800);
  };

  return (
    <div className={styles.pageRoot} id="automated-flows-page">
      <div className={styles.workspace}>
        <aside className={styles.flowsPane} aria-label="Flows list">
          <div className={styles.flowsPaneHead}>
            <h1 className={styles.flowsTitle}>Flows</h1>
            <button type="button" className={styles.newFlowBtn} onClick={addFlow}>
              <PlusIcon size={16} color="#1a1a1a" /> New Flow
            </button>
          </div>
          <label className={styles.searchBox}>
            <SearchIcon size={16} />
            <input
              type="search"
              placeholder="Search flows..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className={styles.searchInput}
            />
          </label>

          <div className={styles.flowList}>
            {filteredFlows.map((f) => (
              <article
                key={f.id}
                className={`${styles.flowRow} ${f.id === selectedId ? styles.flowRowSelected : ""}`}
              >
                {listEditingId === f.id ? (
                  <div className={styles.flowRowEdit}>
                    <input
                      className={styles.flowRowInput}
                      value={listDraftName}
                      onChange={(e) => setListDraftName(e.target.value)}
                      aria-label="Flow name"
                    />
                    <textarea
                      className={styles.flowRowTextarea}
                      value={listDraftDesc}
                      onChange={(e) => setListDraftDesc(e.target.value)}
                      rows={2}
                      aria-label="Flow description"
                    />
                    <div className={styles.flowRowEditActions}>
                      <button type="button" className={styles.flowRowSave} onClick={commitListEdit}>
                        Save
                      </button>
                      <button type="button" className={styles.flowRowCancel} onClick={() => setListEditingId(null)}>
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className={styles.flowRowTop}>
                      <button
                        type="button"
                        className={styles.flowRowSelect}
                        onClick={() => selectFlow(f.id)}
                      >
                        <span className={styles.flowRowName}>{f.name}</span>
                      </button>
                      <div className={styles.flowRowTopRight}>
                        <button
                          type="button"
                          className={styles.flowRowPencil}
                          aria-label="Edit flow name and description"
                          onClick={(e) => {
                            e.stopPropagation();
                            beginListEdit(f);
                          }}
                        >
                          <PencilIcon size={14} />
                        </button>
                        <label className={styles.switch}>
                          <input
                            type="checkbox"
                            checked={f.active}
                            onChange={(e) => toggleFlowActive(f.id, e.target.checked)}
                          />
                          <span className={styles.switchSlider} />
                        </label>
                      </div>
                    </div>
                    <p className={styles.flowRowDesc}>{f.description}</p>
                    <p className={styles.flowRowMeta}>Last edited: {f.lastEdited}</p>
                  </>
                )}
              </article>
            ))}
          </div>
        </aside>

        <section className={styles.builderPane} aria-label="Flow builder">
          {selected ? (
            <>
              <header className={styles.builderHeader}>
                <div className={styles.builderHeaderMain}>
                  {headerEditing ? (
                    <div className={styles.headerEdit}>
                      <input
                        className={styles.headerNameInput}
                        value={headerDraftName}
                        onChange={(e) => setHeaderDraftName(e.target.value)}
                        aria-label="Flow name"
                      />
                      <textarea
                        className={styles.headerDescInput}
                        value={headerDraftDesc}
                        onChange={(e) => setHeaderDraftDesc(e.target.value)}
                        rows={2}
                        aria-label="Flow description"
                      />
                      <div className={styles.headerEditActions}>
                        <button type="button" className={styles.headerSave} onClick={commitHeaderEdit}>
                          Done
                        </button>
                        <button type="button" className={styles.headerCancel} onClick={() => setHeaderEditing(false)}>
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className={styles.builderTitleBlock}>
                      <div className={styles.builderTitleLine}>
                        <h2 className={styles.builderFlowName}>{selected.name}</h2>
                        <span className={selected.active ? styles.statusPillOn : styles.statusPillOff}>
                          {selected.active ? "Active" : "Inactive"}
                        </span>
                        <button
                          type="button"
                          className={styles.headerPencil}
                          onClick={beginHeaderEdit}
                          aria-label="Edit flow details"
                        >
                          <PencilIcon size={15} />
                        </button>
                      </div>
                      <p className={styles.builderFlowDesc}>{selected.description}</p>
                    </div>
                  )}
                </div>
                <div className={styles.builderActions}>
                  <button type="button" className={styles.btnOutline} onClick={saveFlow}>
                    Save Flow
                  </button>
                  <button
                    type="button"
                    className={styles.btnOutline}
                    onClick={() => setTestPanelOpen(true)}
                  >
                    Test Flow
                  </button>
                </div>
              </header>

              <div className={styles.canvasStage}>
                <div className={styles.canvasViewport}>
                  {testPanelOpen && selected ? (
                    <FlowTestPanel flow={selected} onClose={() => setTestPanelOpen(false)} />
                  ) : null}
                  <div className={styles.canvasShell}>
                    <FlowCanvas
                      nodes={selected.nodes}
                      edges={selected.edges}
                      onNodesChange={(nodes) => selectedId && patchFlow(selectedId, (f) => ({ ...f, nodes }))}
                      onEdgesChange={(edges) => selectedId && patchFlow(selectedId, (f) => ({ ...f, edges }))}
                      onConnectRejected={(msg) => setConnectMsg(msg)}
                    />
                  </div>
                </div>
                <div className={styles.canvasStageFooter}>
                  <div className={styles.paletteDock} role="toolbar" aria-label="Add flow nodes">
                    {PALETTE.map((p) => (
                      <button
                        key={p.kind}
                        type="button"
                        className={styles.paletteBtn}
                        onClick={() => addNode(p.kind)}
                      >
                        <span className={`${styles.paletteDot} ${paletteCategoryClass(p.kind)}`} aria-hidden />
                        <span className={styles.paletteLabel}>{p.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className={styles.emptyBuilder}>Select or create a flow to start editing.</div>
          )}
        </section>
      </div>

      <div className={styles.toasts} aria-live="polite">
        {connectMsg && <div className={styles.toast}>{connectMsg}</div>}
        {savedFlash && <div className={styles.toastOk}>Flow saved.</div>}
      </div>
    </div>
  );
}
