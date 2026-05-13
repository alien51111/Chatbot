"use client";

import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import styles from "./FlowCanvas.module.css";
import FlowNodeEditPanel from "./FlowNodeEditPanel";
import { PencilIcon } from "../components/icons";
import type { FlowCanvasEdge, FlowCanvasNode, FlowNodeKind } from "./flowTypes";
import {
  canConnect,
  DEFAULT_MC_LABELS,
  EdgeBranchStyle,
  edgeBranchStyle,
  getOutputHandles,
  hasInput,
  kindLabel,
  normalizeFlowNode,
  outputHandleLabel,
  uid,
} from "./flowTypes";
import { FlowNodeGlyph } from "./flowNodeGlyphs";

interface FlowCanvasProps {
  nodes: FlowCanvasNode[];
  edges: FlowCanvasEdge[];
  onNodesChange: (next: FlowCanvasNode[]) => void;
  onEdgesChange: (next: FlowCanvasEdge[]) => void;
  onConnectRejected: (msg: string) => void;
}

interface LayoutSize {
  w: number;
  h: number;
}

const MARKER_FILL: Record<EdgeBranchStyle, string> = {
  yes: "#22c55e",
  no: "#ef4444",
  choice: "#a855f7",
  neutral: "#9ca3af",
};

function nodeKindWrapClass(kind: FlowNodeKind): string {
  switch (kind) {
    case "trigger":
      return styles.kTrigger!;
    case "condition":
      return styles.kCondition!;
    case "action":
      return styles.kAction!;
    case "questionYesNo":
      return styles.kQuestionYesNo!;
    case "questionFreeText":
      return styles.kQuestionFreeText!;
    case "questionMultipleChoice":
      return styles.kQuestionMc!;
    case "transferCs":
      return styles.kTransferCs!;
    case "endQualified":
      return styles.kEndQualified!;
    case "endNotQualified":
      return styles.kEndNotQualified!;
  }
}

function handleOutVariant(node: FlowCanvasNode, h: string, outs: string[]): string {
  if (outs.length === 2 && (node.kind === "questionYesNo" || node.kind === "condition")) {
    return h === "yes" ? styles.handleYes! : styles.handleNo!;
  }
  if (outs.length === 4) return styles.handleMc!;
  return styles.handleNeutral!;
}

function choiceLabelClass(node: FlowCanvasNode, h: string, outs: string[]): string {
  if (outs.length === 2 && (node.kind === "questionYesNo" || node.kind === "condition")) {
    if (h === "yes") return `${styles.choiceLbl} ${styles.choiceLblAffirm!}`;
    if (h === "no") return `${styles.choiceLbl} ${styles.choiceLblNeg!}`;
  }
  if (outs.length === 4) return `${styles.choiceLbl} ${styles.choiceLblMc!}`;
  return styles.choiceLbl!;
}

function bezierPath(x1: number, y1: number, x2: number, y2: number): string {
  const mid = (y1 + y2) / 2;
  return `M ${x1} ${y1} C ${x1} ${mid}, ${x2} ${mid}, ${x2} ${y2}`;
}

function defaultLayout(): LayoutSize {
  return { w: 272, h: 120 };
}

function outputXY(node: FlowCanvasNode, layout: LayoutSize, handle: string): { x: number; y: number } {
  const w = layout.w;
  const h = layout.h;
  const y = node.y + h + 6;
  const outs = getOutputHandles(node.kind);
  if (outs.length <= 1) return { x: node.x + w / 2, y };
  if (outs.length === 2) {
    const idx = outs.indexOf(handle);
    const x = idx === 0 ? node.x + w * 0.28 : node.x + w * 0.72;
    return { x, y };
  }
  const idx = outs.indexOf(handle);
  const t = (idx + 1) / (outs.length + 1);
  return { x: node.x + w * t, y };
}

function inputXY(node: FlowCanvasNode, layout: LayoutSize): { x: number; y: number } {
  return { x: node.x + layout.w / 2, y: node.y - 6 };
}

const MIN_ZOOM = 0.2;
const MAX_ZOOM = 2.5;
const ZOOM_STEP = 0.15;

/** Scrollable world size in flow coordinates — grows with node positions so tall/wide graphs stay reachable. */
function computeWorldSize(
  nodes: FlowCanvasNode[],
  layoutFor: (id: string) => LayoutSize,
): { width: number; height: number } {
  const PAD_X = 96;
  const PAD_TOP = 72;
  const PAD_BOTTOM = 200;
  const PAD_RIGHT = 96;

  if (nodes.length === 0) {
    return { width: 960, height: 720 };
  }

  let maxX = PAD_X;
  let maxY = PAD_TOP + 400;
  for (const n of nodes) {
    const { w, h } = layoutFor(n.id);
    const outs = getOutputHandles(n.kind);
    const bottomExtra = outs.length >= 4 ? 56 : outs.length >= 2 ? 44 : 24;
    maxX = Math.max(maxX, n.x + w + PAD_RIGHT);
    maxY = Math.max(maxY, n.y + h + bottomExtra + PAD_BOTTOM);
  }

  return {
    width: Math.max(800, maxX),
    height: Math.max(600, maxY),
  };
}

function FlowNodeShell({
  node,
  selectedForEdit,
  onEditClick,
  onDragStart,
  onBeginConnect,
  recordLayout,
}: {
  node: FlowCanvasNode;
  selectedForEdit: boolean;
  onEditClick: () => void;
  onDragStart: (e: React.MouseEvent) => void;
  onBeginConnect: (e: React.MouseEvent, handle: string) => void;
  recordLayout: (id: string, size: LayoutSize) => void;
}) {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      recordLayout(node.id, { w: el.offsetWidth, h: el.offsetHeight });
    });
    ro.observe(el);
    recordLayout(node.id, { w: el.offsetWidth, h: el.offsetHeight });
    return () => ro.disconnect();
  }, [node.id, recordLayout]);

  const outs = getOutputHandles(node.kind);
  const showChoiceRow =
    outs.length === 4 || (outs.length === 2 && (node.kind === "questionYesNo" || node.kind === "condition"));

  return (
    <div
      className={`${styles.nodeWrap} ${nodeKindWrapClass(node.kind)} ${showChoiceRow ? styles.nodeWrapChoices : ""} ${selectedForEdit ? styles.nodeWrapSelected : ""}`}
      style={{ left: node.x, top: node.y }}
      onMouseDown={onDragStart}
    >
      <div ref={rootRef} className={styles.nodeCard}>
        <div className={styles.nodeHead}>
          <span className={styles.nodeKindBadge} aria-hidden>
            <FlowNodeGlyph kind={node.kind} />
          </span>
          <span className={styles.nodeKindLabel}>{kindLabel(node.kind)}</span>
          <button
            type="button"
            className={styles.nodeEditBtn}
            aria-label="Edit node"
            onClick={(e) => {
              e.stopPropagation();
              onEditClick();
            }}
          >
            <PencilIcon size={14} />
          </button>
        </div>
        <div className={styles.nodeBody}>
          <div className={styles.nodeTitle}>{node.title}</div>
          <div className={styles.nodeDesc}>{node.description}</div>
        </div>
      </div>

      {hasInput(node.kind) && (
        <button
          type="button"
          className={`${styles.handle} ${styles.handleIn}`}
          aria-label="Incoming connection lands here"
          tabIndex={-1}
          onMouseDown={(e) => e.stopPropagation()}
        />
      )}

      {outs.map((h, i) => {
        const hl = outputHandleLabel(node, h);
        const branchGlyph =
          outs.length === 2 && (node.kind === "questionYesNo" || node.kind === "condition") ? (
            <span className={styles.handleBranchMark} aria-hidden>
              {h === "yes" ? "✓" : "✕"}
            </span>
          ) : outs.length === 4 ? (
            <span className={styles.handleMcMark} aria-hidden>
              {i + 1}
            </span>
          ) : null;
        return (
          <button
            key={h}
            type="button"
            className={`${styles.handle} ${styles.handleOut} ${handleOutVariant(node, h, outs)}`}
            style={
              outs.length === 4
                ? { left: `${((i + 1) / (outs.length + 1)) * 100}%`, transform: "translateX(-50%)" }
                : outs.length === 2
                  ? { left: `${h === "yes" ? 28 : 72}%`, transform: "translateX(-50%)" }
                  : { left: "50%", transform: "translateX(-50%)" }
            }
            aria-label={hl ? `Connect from ${hl}` : "Connect from output"}
            onMouseDown={(e) => onBeginConnect(e, h)}
          >
            {branchGlyph}
          </button>
        );
      })}
      {showChoiceRow && (
        <div className={styles.choiceLabels}>
          {outs.map((h) => (
            <span key={h} className={choiceLabelClass(node, h, outs)}>
              {outputHandleLabel(node, h) || "—"}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

export default function FlowCanvas({
  nodes,
  edges,
  onNodesChange,
  onEdgesChange,
  onConnectRejected,
}: FlowCanvasProps) {
  const arrowId = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const scrollRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const [layouts, setLayouts] = useState<Record<string, LayoutSize>>({});
  const [drag, setDrag] = useState<{ id: string; ox: number; oy: number } | null>(null);
  const [connecting, setConnecting] = useState<{ fromId: string; fromHandle: string; x: number; y: number } | null>(
    null,
  );
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState("");
  const [draftDesc, setDraftDesc] = useState("");
  const [draftClientPrompt, setDraftClientPrompt] = useState("");
  const [draftChoiceLabels, setDraftChoiceLabels] = useState<[string, string, string, string]>(["", "", "", ""]);
  const [zoom, setZoom] = useState(1);

  const nodesRef = useRef(nodes);
  const edgesRef = useRef(edges);
  const zoomRef = useRef(zoom);

  const editingNode = useMemo(
    () => (editingId ? (nodes.find((n) => n.id === editingId) ?? null) : null),
    [editingId, nodes],
  );

  useEffect(() => {
    if (editingId && !nodes.some((n) => n.id === editingId)) setEditingId(null);
  }, [editingId, nodes]);

  useEffect(() => {
    nodesRef.current = nodes;
    edgesRef.current = edges;
  }, [nodes, edges]);

  useEffect(() => {
    zoomRef.current = zoom;
  }, [zoom]);

  const layoutFor = useCallback(
    (id: string) => layouts[id] ?? defaultLayout(),
    [layouts],
  );

  const setLayoutFor = useCallback((id: string, size: LayoutSize) => {
    setLayouts((prev) => {
      const cur = prev[id];
      if (cur && cur.w === size.w && cur.h === size.h) return prev;
      return { ...prev, [id]: size };
    });
  }, []);

  const worldSize = useMemo(() => computeWorldSize(nodes, layoutFor), [nodes, layoutFor]);

  const editPanelPos = useMemo(() => {
    if (!editingNode) return null;
    const w = layoutFor(editingNode.id).w;
    const PANEL = 340;
    const GAP = 14;
    const PAD = 12;
    let left = editingNode.x + w + GAP;
    if (left + PANEL > worldSize.width - PAD) {
      left = editingNode.x - PANEL - GAP;
    }
    left = Math.max(PAD, Math.min(left, worldSize.width - PANEL - PAD));
    let top = editingNode.y;
    const maxTop = worldSize.height - PAD - 120;
    if (top > maxTop) top = Math.max(PAD, maxTop);
    top = Math.max(PAD, top);
    return { left, top };
  }, [editingNode, layoutFor, worldSize.height, worldSize.width]);

  /** Map viewport / client coords to unscaled flow coordinates (used for drag + connections). */
  const clientToInner = useCallback((clientX: number, clientY: number) => {
    const scroll = scrollRef.current;
    if (!scroll) return { x: 0, y: 0 };
    const r = scroll.getBoundingClientRect();
    const relX = clientX - r.left + scroll.scrollLeft;
    const relY = clientY - r.top + scroll.scrollTop;
    const z = zoomRef.current;
    return { x: relX / z, y: relY / z };
  }, []);

  const adjustZoomAtPoint = useCallback((clientX: number, clientY: number, nextZoom: number) => {
    const scroll = scrollRef.current;
    if (!scroll) return;
    const rect = scroll.getBoundingClientRect();
    const oldZ = zoomRef.current;
    const z = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, nextZoom));
    if (z === oldZ) return;
    const ox = clientX - rect.left + scroll.scrollLeft;
    const oy = clientY - rect.top + scroll.scrollTop;
    const wx = ox / oldZ;
    const wy = oy / oldZ;
    zoomRef.current = z;
    setZoom(z);
    requestAnimationFrame(() => {
      scroll.scrollLeft = wx * z - (clientX - rect.left);
      scroll.scrollTop = wy * z - (clientY - rect.top);
    });
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const delta = -e.deltaY * 0.0025;
      adjustZoomAtPoint(e.clientX, e.clientY, zoomRef.current + delta);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [adjustZoomAtPoint]);

  const zoomIn = () => {
    const scroll = scrollRef.current;
    if (!scroll) return;
    const rect = scroll.getBoundingClientRect();
    adjustZoomAtPoint(rect.left + rect.width / 2, rect.top + rect.height / 2, zoomRef.current + ZOOM_STEP);
  };

  const zoomOut = () => {
    const scroll = scrollRef.current;
    if (!scroll) return;
    const rect = scroll.getBoundingClientRect();
    adjustZoomAtPoint(rect.left + rect.width / 2, rect.top + rect.height / 2, zoomRef.current - ZOOM_STEP);
  };

  const zoomReset = () => {
    const scroll = scrollRef.current;
    if (!scroll) return;
    const rect = scroll.getBoundingClientRect();
    adjustZoomAtPoint(rect.left + rect.width / 2, rect.top + rect.height / 2, 1);
  };

  const fitView = useCallback(() => {
    const scroll = scrollRef.current;
    if (!scroll || nodes.length === 0) return;

    let minX = Infinity;
    let minY = Infinity;
    let maxX = 0;
    let maxY = 0;
    for (const n of nodes) {
      const { w, h } = layoutFor(n.id);
      const outs = getOutputHandles(n.kind);
      const bottomExtra = outs.length >= 4 ? 56 : outs.length >= 2 ? 44 : 24;
      minX = Math.min(minX, n.x);
      minY = Math.min(minY, n.y);
      maxX = Math.max(maxX, n.x + w);
      maxY = Math.max(maxY, n.y + h + bottomExtra);
    }
    if (!Number.isFinite(minX)) return;

    const pad = 80;
    const bw = maxX - minX + pad * 2;
    const bh = maxY - minY + pad * 2;
    const vw = scroll.clientWidth;
    const vh = scroll.clientHeight;
    const scale = Math.min(vw / bw, vh / bh, MAX_ZOOM) * 0.94;
    const nextZ = Math.max(MIN_ZOOM, scale);

    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;

    zoomRef.current = nextZ;
    setZoom(nextZ);
    requestAnimationFrame(() => {
      scroll.scrollLeft = cx * nextZ - vw / 2;
      scroll.scrollTop = cy * nextZ - vh / 2;
    });
  }, [nodes, layoutFor]);

  useEffect(() => {
    if (!drag && !connecting) return;
    const onMove = (e: MouseEvent) => {
      const { x, y } = clientToInner(e.clientX, e.clientY);
      if (connecting) setConnecting((c) => (c ? { ...c, x, y } : null));
      if (drag) {
        const cur = nodesRef.current;
        onNodesChange(
          cur.map((n) =>
            n.id === drag.id
              ? {
                  ...n,
                  x: Math.max(0, x - drag.ox),
                  y: Math.max(0, y - drag.oy),
                }
              : n,
          ),
        );
      }
    };
    const onUp = (e: MouseEvent) => {
      if (connecting) {
        const { x, y } = clientToInner(e.clientX, e.clientY);
        let hitNodeId: string | null = null;
        const z = zoomRef.current;
        let best = Math.max(20, 32 / z);
        const nodesNow = nodesRef.current;
        const edgesNow = edgesRef.current;
        for (const n of nodesNow) {
          if (!hasInput(n.kind)) continue;
          const p = inputXY(n, layoutFor(n.id));
          const d = Math.hypot(p.x - x, p.y - y);
          if (d < best) {
            best = d;
            hitNodeId = n.id;
          }
        }
        if (hitNodeId) {
          const err = canConnect({
            nodes: nodesNow,
            edges: edgesNow,
            fromId: connecting.fromId,
            fromHandle: connecting.fromHandle,
            toId: hitNodeId,
          });
          if (err) onConnectRejected(err);
          else {
            onEdgesChange([
              ...edgesNow,
              {
                id: uid("e"),
                fromId: connecting.fromId,
                fromHandle: connecting.fromHandle,
                toId: hitNodeId,
              },
            ]);
          }
        }
        setConnecting(null);
      }
      setDrag(null);
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
  }, [
    drag,
    connecting,
    clientToInner,
    onNodesChange,
    onEdgesChange,
    onConnectRejected,
    layoutFor,
  ]);

  const startDrag = (e: React.MouseEvent, nodeId: string) => {
    if (editingId) return;
    if ((e.target as HTMLElement).closest("button,input,textarea,a")) return;
    const n = nodes.find((x) => x.id === nodeId);
    if (!n) return;
    const { x, y } = clientToInner(e.clientX, e.clientY);
    setDrag({ id: nodeId, ox: x - n.x, oy: y - n.y });
    e.preventDefault();
  };

  const beginConnect = (e: React.MouseEvent, fromId: string, fromHandle: string) => {
    if (editingId) return;
    const { x, y } = clientToInner(e.clientX, e.clientY);
    setConnecting({ fromId, fromHandle, x, y });
    e.stopPropagation();
    e.preventDefault();
  };

  const openEdit = (node: FlowCanvasNode) => {
    setEditingId(node.id);
    setDraftTitle(node.title);
    setDraftDesc(node.description);
    setDraftClientPrompt(node.clientPrompt ?? "");
    const mc = node.kind === "questionMultipleChoice" ? normalizeFlowNode(node) : null;
    const cl = mc?.choiceLabels;
    setDraftChoiceLabels(
      Array.isArray(cl) && cl.length === 4
        ? [...cl] as [string, string, string, string]
        : [...DEFAULT_MC_LABELS],
    );
  };

  const commitEdit = () => {
    if (!editingId) return;
    onNodesChange(
      nodes.map((n) => {
        if (n.id !== editingId) return n;
        let next: FlowCanvasNode = { ...n, title: draftTitle.trim() || n.title, description: draftDesc };
        if (n.kind === "questionYesNo" || n.kind === "questionFreeText" || n.kind === "questionMultipleChoice") {
          const cp = draftClientPrompt.trim();
          next = { ...next, clientPrompt: cp || undefined };
        }
        if (n.kind === "questionMultipleChoice") {
          const labels = draftChoiceLabels.map(
            (s, i) => s.trim() || DEFAULT_MC_LABELS[i as 0 | 1 | 2 | 3],
          );
          next = { ...next, choiceLabels: labels };
        }
        return next;
      }),
    );
    setEditingId(null);
  };

  const cancelEdit = useCallback(() => setEditingId(null), []);

  return (
    <div className={styles.scrollWrap} ref={scrollRef}>
      <div className={styles.zoomHud} role="toolbar" aria-label="Canvas zoom">
        <button type="button" className={styles.zoomBtn} onClick={zoomOut} aria-label="Zoom out">
          −
        </button>
        <button type="button" className={styles.zoomPct} onClick={zoomReset} aria-label="Reset zoom to 100%">
          {Math.round(zoom * 100)}%
        </button>
        <button type="button" className={styles.zoomBtn} onClick={zoomIn} aria-label="Zoom in">
          +
        </button>
        <button type="button" className={styles.zoomFit} onClick={fitView} aria-label="Fit entire flow in view">
          Fit
        </button>
      </div>
      <p className={styles.zoomHint}>
        Scroll or trackpad to pan · Ctrl/⌘ + scroll to zoom · − / + / Fit buttons
      </p>

      <div
        className={styles.zoomSizer}
        style={{
          width: worldSize.width * zoom,
          height: worldSize.height * zoom,
        }}
      >
        <div
          ref={innerRef}
          className={styles.world}
          style={{
            width: worldSize.width,
            height: worldSize.height,
            transform: `scale(${zoom})`,
            transformOrigin: "0 0",
          }}
        >
        <svg className={styles.edgeSvg} width={worldSize.width} height={worldSize.height} aria-hidden>
          <defs>
            {(Object.keys(MARKER_FILL) as EdgeBranchStyle[]).map((branch) => (
              <marker
                key={branch}
                id={`${arrowId}-${branch}`}
                markerWidth="8"
                markerHeight="8"
                refX="7"
                refY="4"
                orient="auto"
              >
                <path d="M0,0 L8,4 L0,8 z" fill={MARKER_FILL[branch]} />
              </marker>
            ))}
          </defs>
          {edges.map((edge) => {
            const from = nodes.find((n) => n.id === edge.fromId);
            const to = nodes.find((n) => n.id === edge.toId);
            if (!from || !to) return null;
            const p1 = outputXY(from, layoutFor(from.id), edge.fromHandle);
            const p2 = inputXY(to, layoutFor(to.id));
            const branch = edgeBranchStyle(from.kind, edge.fromHandle);
            return (
              <path
                key={edge.id}
                d={bezierPath(p1.x, p1.y, p2.x, p2.y)}
                className={`${styles.edgePath} ${styles[`edgeBranch_${branch}` as keyof typeof styles] as string}`}
                fill="none"
                markerEnd={`url(#${arrowId}-${branch})`}
              />
            );
          })}
          {connecting &&
            (() => {
              const from = nodes.find((n) => n.id === connecting.fromId);
              if (!from) return null;
              const p1 = outputXY(from, layoutFor(from.id), connecting.fromHandle);
              return (
                <path
                  d={bezierPath(p1.x, p1.y, connecting.x, connecting.y)}
                  className={styles.edgeGhost}
                  fill="none"
                />
              );
            })()}
        </svg>

        {nodes.map((node) => (
          <FlowNodeShell
            key={node.id}
            node={node}
            selectedForEdit={editingId === node.id}
            onEditClick={() => openEdit(node)}
            onDragStart={(e) => startDrag(e, node.id)}
            onBeginConnect={(e, h) => beginConnect(e, node.id, h)}
            recordLayout={setLayoutFor}
          />
        ))}
        {editingNode && editPanelPos ? (
          <div
            className={styles.nodeEditAnchor}
            style={{
              left: editPanelPos.left,
              top: editPanelPos.top,
              transform: `scale(${1 / zoom})`,
              transformOrigin: "0 0",
            }}
          >
            <FlowNodeEditPanel
              node={editingNode}
              draftTitle={draftTitle}
              draftDesc={draftDesc}
              draftClientPrompt={draftClientPrompt}
              draftChoiceLabels={draftChoiceLabels}
              onDraftTitle={setDraftTitle}
              onDraftDesc={setDraftDesc}
              onDraftClientPrompt={setDraftClientPrompt}
              onDraftChoice={(idx, v) =>
                setDraftChoiceLabels((prev) => {
                  const copy: [string, string, string, string] = [...prev];
                  copy[idx] = v;
                  return copy;
                })
              }
              onSave={commitEdit}
              onCancel={cancelEdit}
            />
          </div>
        ) : null}
        </div>
      </div>
    </div>
  );
}
