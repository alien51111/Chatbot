"use client";

import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import styles from "./FlowCanvas.module.css";
import { PencilIcon } from "../components/icons";
import type { FlowCanvasEdge, FlowCanvasNode } from "./flowTypes";
import {
  canConnect,
  getOutputHandles,
  hasInput,
  kindCategory,
  kindLabel,
  outputHandleLabel,
  uid,
} from "./flowTypes";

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

function categoryVars(cat: ReturnType<typeof kindCategory>): React.CSSProperties {
  switch (cat) {
    case "trigger":
      return {
        ["--node-accent" as string]: "var(--brand-primary)",
        ["--node-accent-text" as string]: "#1a1a1a",
      };
    case "condition":
      return {
        ["--node-accent" as string]: "var(--status-in-progress)",
        ["--node-accent-text" as string]: "#fff",
      };
    case "action":
      return {
        ["--node-accent" as string]: "var(--status-escalated)",
        ["--node-accent-text" as string]: "#fff",
      };
    case "end":
      return {
        ["--node-accent" as string]: "var(--brand-secondary)",
        ["--node-accent-text" as string]: "#fff",
      };
  }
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
    const bottomExtra = outs.length >= 4 ? 48 : outs.length >= 2 ? 28 : 20;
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
  editing,
  draftTitle,
  draftDesc,
  onDraftTitle,
  onDraftDesc,
  onEditClick,
  onCommit,
  onCancel,
  onDragStart,
  onBeginConnect,
  recordLayout,
}: {
  node: FlowCanvasNode;
  editing: boolean;
  draftTitle: string;
  draftDesc: string;
  onDraftTitle: (v: string) => void;
  onDraftDesc: (v: string) => void;
  onEditClick: () => void;
  onCommit: () => void;
  onCancel: () => void;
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
  }, [node.id, editing, recordLayout]);

  const cat = kindCategory(node.kind);
  const outs = getOutputHandles(node.kind);

  return (
    <div
      className={`${styles.nodeWrap} ${outs.length === 4 ? styles.nodeWrapChoices : ""}`}
      style={{ left: node.x, top: node.y, ...categoryVars(cat) }}
      onMouseDown={onDragStart}
    >
      <div ref={rootRef} className={styles.nodeCard}>
        <div className={styles.nodeHead}>
          <span className={styles.nodeKindIcon} aria-hidden />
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
          {editing ? (
            <>
              <input
                className={styles.nodeTitleInput}
                value={draftTitle}
                onChange={(e) => onDraftTitle(e.target.value)}
                onMouseDown={(e) => e.stopPropagation()}
                autoFocus
              />
              <textarea
                className={styles.nodeDescInput}
                value={draftDesc}
                onChange={(e) => onDraftDesc(e.target.value)}
                onMouseDown={(e) => e.stopPropagation()}
                rows={3}
              />
              <div className={styles.nodeEditActions}>
                <button
                  type="button"
                  className={styles.nodeSaveBtn}
                  onClick={(e) => {
                    e.stopPropagation();
                    onCommit();
                  }}
                >
                  Done
                </button>
                <button
                  type="button"
                  className={styles.nodeCancelBtn}
                  onClick={(e) => {
                    e.stopPropagation();
                    onCancel();
                  }}
                >
                  Cancel
                </button>
              </div>
            </>
          ) : (
            <>
              <div className={styles.nodeTitle}>{node.title}</div>
              <div className={styles.nodeDesc}>{node.description}</div>
            </>
          )}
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

      {outs.map((h, i) => (
        <button
          key={h}
          type="button"
          className={`${styles.handle} ${styles.handleOut}`}
          style={
            outs.length === 4
              ? { left: `${((i + 1) / (outs.length + 1)) * 100}%`, transform: "translateX(-50%)" }
              : outs.length === 2
                ? { left: `${h === "yes" ? 28 : 72}%`, transform: "translateX(-50%)" }
                : { left: "50%", transform: "translateX(-50%)" }
          }
          aria-label={
            outputHandleLabel(node.kind, h) ? `Connect from ${outputHandleLabel(node.kind, h)}` : "Connect from output"
          }
          onMouseDown={(e) => onBeginConnect(e, h)}
        />
      ))}
      {outs.length === 4 && (
        <div className={styles.choiceLabels}>
          {outs.map((h) => (
            <span key={h} className={styles.choiceLbl}>
              {outputHandleLabel(node.kind, h)}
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
  const [zoom, setZoom] = useState(1);

  const nodesRef = useRef(nodes);
  const edgesRef = useRef(edges);
  const zoomRef = useRef(zoom);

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
      const bottomExtra = outs.length >= 4 ? 48 : outs.length >= 2 ? 28 : 20;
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
  };

  const commitEdit = () => {
    if (!editingId) return;
    onNodesChange(
      nodes.map((n) =>
        n.id === editingId ? { ...n, title: draftTitle.trim() || n.title, description: draftDesc } : n,
      ),
    );
    setEditingId(null);
  };

  const cancelEdit = () => setEditingId(null);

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
      <p className={styles.zoomHint}>Ctrl/⌘ + scroll to zoom · drag canvas scrollbars or wheel to pan</p>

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
            <marker id={arrowId} markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto">
              <path d="M0,0 L8,4 L0,8 z" fill="#b8b8b8" />
            </marker>
          </defs>
          {edges.map((edge) => {
            const from = nodes.find((n) => n.id === edge.fromId);
            const to = nodes.find((n) => n.id === edge.toId);
            if (!from || !to) return null;
            const p1 = outputXY(from, layoutFor(from.id), edge.fromHandle);
            const p2 = inputXY(to, layoutFor(to.id));
            return (
              <path
                key={edge.id}
                d={bezierPath(p1.x, p1.y, p2.x, p2.y)}
                className={styles.edgePath}
                fill="none"
                markerEnd={`url(#${arrowId})`}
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
            editing={editingId === node.id}
            draftTitle={draftTitle}
            draftDesc={draftDesc}
            onDraftTitle={setDraftTitle}
            onDraftDesc={setDraftDesc}
            onEditClick={() => openEdit(node)}
            onCommit={commitEdit}
            onCancel={cancelEdit}
            onDragStart={(e) => startDrag(e, node.id)}
            onBeginConnect={(e, h) => beginConnect(e, node.id, h)}
            recordLayout={setLayoutFor}
          />
        ))}
        </div>
      </div>
    </div>
  );
}
