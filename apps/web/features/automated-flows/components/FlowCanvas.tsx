"use client";

import React, {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
  type Dispatch,
  type SetStateAction,
} from "react";

import {
  ReactFlow,
  ReactFlowProvider,
  Background,
  ConnectionLineType,
  applyEdgeChanges,
  applyNodeChanges,
  Handle,
  Position,
  MarkerType,
  type Connection,
  type Edge,
  type Node,
  type NodeProps,
  useNodeId,
  useReactFlow,
  useViewport,
} from "@xyflow/react";

import "@xyflow/react/dist/style.css";
import { useLanguage } from "@/lib/i18n/LanguageContext";

import styles from "./FlowCanvas.module.css";
import FlowNodeEditPanel from "./FlowNodeEditPanel";
import { PlusIcon } from "@/components/icons";
import { InfoHint } from "@/components/InfoHint";
import type {
  ConditionNodeData,
  EndQualifiedNodeData,
  FlowGraphEdge,
  FlowGraphNode,
  FlowNodeKind,
  QuestionMultipleChoiceNodeData,
  QuestionYesNoNodeData,
  SendMessageNodeData,
  TriggerNodeData,
} from "../types/flowTypes";
import {
  choiceHandleId,
  appendFlowConnection,
  canConnectFlow,
  edgeBranchStyle,
  flowHasTriggerNode,
  hasEdgeAtHandle,
  kindLabel,
  removeEdgesAtHandle,
  rfNode,
  slugifyVariableFromLabel,
  uid,
} from "../types/flowTypes";
import { FlowNodeGlyph } from "./flowNodeGlyphs";
import { FlowRoutedEdge } from "./FlowRoutedEdge";

type FlowEditorActions = {
  readOnly: boolean;
  hasEdgeAtHandle: (nodeId: string, handleType: "source" | "target", handleId: string) => boolean;
  disconnectHandle: (nodeId: string, handleType: "source" | "target", handleId: string) => void;
};

const edgeTypes = { flowRouted: FlowRoutedEdge };

/** Shared ref so port handlers work even when React Flow renders nodes in nested trees. */
const flowEditorActionsRef: { current: FlowEditorActions | null } = { current: null };

const HANDLE_UNLINK_HINT = "Click to unlink";

let lastUnlinkKey = "";
let lastUnlinkAt = 0;

function unlinkPort(
  nodeId: string | null | undefined,
  handleType: "source" | "target",
  handleId: string | null | undefined,
  e: React.SyntheticEvent | Event,
) {
  e.preventDefault();
  e.stopPropagation();
  const actions = flowEditorActionsRef.current;
  if (!actions || actions.readOnly || !nodeId || !handleId) return;
  const key = `${nodeId}\u0001${handleType}\u0001${handleId}`;
  const now = Date.now();
  if (key === lastUnlinkKey && now - lastUnlinkAt < 120) return;
  lastUnlinkKey = key;
  lastUnlinkAt = now;
  actions.disconnectHandle(nodeId, handleType, handleId);
}

function FlowDisconnectHandle({
  type,
  id,
  title,
  className,
  nodeId: nodeIdProp,
  ...rest
}: ComponentProps<typeof Handle> & { nodeId?: string }) {
  const nodeIdFromCtx = useNodeId();
  const nodeId = nodeIdProp ?? nodeIdFromCtx;
  const handleId = id ?? (type === "target" ? "__in" : "out");
  const readOnly = flowEditorActionsRef.current?.readOnly ?? false;

  const tryUnlink = (e: React.SyntheticEvent) => {
    const actions = flowEditorActionsRef.current;
    if (!actions || actions.readOnly || !nodeId || !handleId) return;
    if (!actions.hasEdgeAtHandle(nodeId, type, handleId)) return;
    unlinkPort(nodeId, type, handleId, e);
  };

  const connected =
    !readOnly &&
    Boolean(
      nodeId && flowEditorActionsRef.current?.hasEdgeAtHandle(nodeId, type, handleId),
    );

  return (
    <Handle
      {...rest}
      type={type}
      id={id}
      className={[className, styles.rfHandleUnlink, connected ? styles.rfHandleLinked : ""]
        .filter(Boolean)
        .join(" ")}
      title={title ?? (connected ? HANDLE_UNLINK_HINT : undefined)}
    >
      {!readOnly ? (
        <span
          className={styles.rfHandleHit}
          aria-hidden
          data-linked={connected ? "true" : "false"}
          onPointerDown={(e) => {
            if (e.button !== 0) return;
            tryUnlink(e);
          }}
        />
      ) : null}
    </Handle>
  );
}

/** Capture-phase fallback for left-click unlink on port dots. */
function FlowHandleUnlinkListener() {
  useEffect(() => {
    const onPointerDown = (event: Event) => {
      if (!(event instanceof PointerEvent) || event.button !== 0) return;
      const actions = flowEditorActionsRef.current;
      if (!actions || actions.readOnly) return;
      const target = event.target;
      if (!(target instanceof Element)) return;
      const handle = target.closest(".react-flow__handle");
      if (!handle) return;

      const nodeId = handle.getAttribute("data-nodeid");
      if (!nodeId) return;

      const handleId =
        handle.getAttribute("data-handleid") ??
        (handle.classList.contains("target") ? "__in" : "out");
      const handleType = handle.classList.contains("source") ? "source" : "target";

      if (!actions.hasEdgeAtHandle(nodeId, handleType, handleId)) return;
      unlinkPort(nodeId, handleType, handleId, event);
    };

    const root = document.querySelector("[data-flow-rf-host]");
    if (!root) return;
    root.addEventListener("pointerdown", onPointerDown, true);
    return () => root.removeEventListener("pointerdown", onPointerDown, true);
  }, []);

  return null;
}

interface FlowCanvasProps {
  nodes: FlowGraphNode[];
  edges: FlowGraphEdge[];
  onNodesChange: (next: FlowGraphNode[]) => void;
  onEdgesChange: (next: FlowGraphEdge[]) => void;
  onConnectRejected: (msg: string) => void;
  readOnly?: boolean;
}

const NODE_PALETTE = [
  { kind: "trigger" as const, color: "#C2CD23" },
  { kind: "sendMessage" as const, color: "#378ADD" },
  { kind: "questionYesNo" as const, color: "#EF9F27" },
  { kind: "questionFreeText" as const, color: "#7F77DD" },
  { kind: "questionMultipleChoice" as const, color: "#1D9E75" },
  { kind: "condition" as const, color: "#4D4D4F" },
  { kind: "end" as const, color: "#64748B" },
  { kind: "endQualified" as const, color: "#639922" },
  { kind: "endNotQualified" as const, color: "#E24B4A" },
];

type ChromeProps = { children: React.ReactNode; accent: string; kind: FlowNodeKind; subtitle: string };

function NodeCardChrome({ accent, kind, subtitle, children }: ChromeProps) {
  return (
    <div className={`${styles.rfCard} ${styles.rfCorner}`}>
      <div className={styles.rfCardHead}>
        <div className={styles.rfBadge} style={{ background: accent }}>
          <FlowNodeGlyph kind={kind} />
        </div>
        <div className={styles.rfCardHeadTxt}>
          <div className={styles.rfKind}>{kindLabel(kind)}</div>
          <div className={styles.rfSub}>{subtitle}</div>
        </div>
      </div>
      {children}
    </div>
  );
}

function TriggerNode({ id, data, selected }: NodeProps<FlowGraphNode>) {
  const d = data as unknown as TriggerNodeData;
  const clientMsg = (d.clientMessage ?? "").trim();
  const sub = clientMsg ? "Client menu choice" : "Set the message clients tap to start";
  return (
    <>
      <NodeCardChrome accent="#C2CD23" kind="trigger" subtitle={sub}>
        <div className={styles.rfBody}>
          <div className={styles.rfLbl}>{d.label}</div>
          <div className={styles.rfPreview} dir="auto">
            {clientMsg || "—"}
          </div>
        </div>
      </NodeCardChrome>
      <FlowDisconnectHandle nodeId={id} type="source" position={Position.Bottom} id="out" className={`${styles.rfHandle} ${styles.rfSrc}`} />
      {selected ? <div className={styles.rfSelectRing} aria-hidden /> : null}
    </>
  );
}

function SendMessageNode({ id, data, selected }: NodeProps<FlowGraphNode>) {
  const d = data as unknown as SendMessageNodeData;
  const msg = (d.message ?? "").trim() || "(empty)";
  const sub =
    `${d.messageType === "template" ? "Template" : d.messageType === "image" ? "Image" : "Text"} message`;
  return (
    <>
      <FlowDisconnectHandle nodeId={id} type="target" position={Position.Top} id="__in" className={`${styles.rfHandle} ${styles.rfTgt}`} />
      <NodeCardChrome accent="#378ADD" kind="sendMessage" subtitle={sub}>
        <div className={styles.rfBody}>
          <div className={styles.rfLbl}>{d.label}</div>
          <div className={styles.rfPreview} dir="auto">
            {msg}
          </div>
        </div>
      </NodeCardChrome>
      <FlowDisconnectHandle nodeId={id} type="source" position={Position.Bottom} id="out" className={`${styles.rfHandle} ${styles.rfSrc}`} />
      {selected ? <div className={styles.rfSelectRing} aria-hidden /> : null}
    </>
  );
}

function QuestionYesNoNode({ id, data, selected }: NodeProps<FlowGraphNode>) {
  const { t } = useLanguage();
  const d = data as unknown as QuestionYesNoNodeData;
  const q = (d.questionText ?? "").trim();
  const sub = "Yes / No / Continue paths";
  return (
    <>
      <FlowDisconnectHandle nodeId={id} type="target" position={Position.Top} id="__in" className={`${styles.rfHandle} ${styles.rfTgt}`} />
      <NodeCardChrome accent="#EF9F27" kind="questionYesNo" subtitle={sub}>
        <div className={styles.rfBody}>
          <div className={styles.rfLbl}>{d.label}</div>
          <div className={styles.rfPreview} dir="auto">
            {q || "—"}
          </div>
        </div>
      </NodeCardChrome>
      <div className={styles.rfLblRowTri}>
        <span className={`${styles.rfLblTag} ${styles.rfLblYes}`}>{t("flows.yes")}</span>
        <span className={`${styles.rfLblTag} ${styles.choiceLblContinue}`}>{t("flows.continue")}</span>
        <span className={`${styles.rfLblTag} ${styles.rfLblNo}`}>{t("flows.no")}</span>
      </div>
      <FlowDisconnectHandle
        nodeId={id}
        type="source"
        position={Position.Bottom}
        id="yes"
        className={`${styles.rfHandle} ${styles.rfSrcYes}`}
        style={{ left: "22%", transform: "translateX(-50%)" }}
      />
      <FlowDisconnectHandle
        nodeId={id}
        type="source"
        position={Position.Bottom}
        id="continue"
        className={`${styles.rfHandle} ${styles.rfHandleContinue}`}
        style={{ left: "50%", transform: "translateX(-50%)" }}
      />
      <FlowDisconnectHandle
        nodeId={id}
        type="source"
        position={Position.Bottom}
        id="no"
        className={`${styles.rfHandle} ${styles.rfSrcNo}`}
        style={{ left: "78%", transform: "translateX(-50%)" }}
      />
      {selected ? <div className={styles.rfSelectRing} aria-hidden /> : null}
    </>
  );
}

function QuestionFreeTextNode({ id, data, selected }: NodeProps<FlowGraphNode>) {
  const d = data as { questionText?: string; label: string };
  const q = (d.questionText ?? "").trim();
  return (
    <>
      <FlowDisconnectHandle nodeId={id} type="target" position={Position.Top} id="__in" className={`${styles.rfHandle} ${styles.rfTgt}`} />
      <NodeCardChrome accent="#7F77DD" kind="questionFreeText" subtitle="Collects reply">
        <div className={styles.rfBody}>
          <div className={styles.rfLbl}>{d.label}</div>
          <div className={styles.rfPreview} dir="auto">
            {q || "—"}
          </div>
        </div>
      </NodeCardChrome>
      <FlowDisconnectHandle nodeId={id} type="source" position={Position.Bottom} id="out" className={`${styles.rfHandle} ${styles.rfSrc}`} />
      {selected ? <div className={styles.rfSelectRing} aria-hidden /> : null}
    </>
  );
}

function QuestionMultipleChoiceNode({ id: nodeId, data, selected }: NodeProps<FlowGraphNode>) {
  const d = data as unknown as QuestionMultipleChoiceNodeData;
  const choices = d.choices?.length ? d.choices : [{ label: "", value: "" }];
  const n = choices.length;
  const q = (d.questionText ?? "").trim();
  return (
    <>
      <FlowDisconnectHandle nodeId={nodeId} type="target" position={Position.Top} id="__in" className={`${styles.rfHandle} ${styles.rfTgt}`} />
      <NodeCardChrome accent="#1D9E75" kind="questionMultipleChoice" subtitle={`${n} paths`}>
        <div className={styles.rfBody}>
          <div className={styles.rfLbl}>{d.label}</div>
          <div className={styles.rfPreview} dir="auto">
            {q || "—"}
          </div>
          <ul className={styles.rfChoicesList}>
            {choices.slice(0, 8).map((c, idx) => (
              <li key={`${nodeId}-c-${idx}`} dir="auto">
                {idx + 1}. {c.label?.trim() || `Choice ${idx + 1}`}
              </li>
            ))}
            {choices.length > 8 ? <li>…</li> : null}
          </ul>
        </div>
      </NodeCardChrome>
      {choices.map((_, idx) => {
        const pct = ((idx + 1) / (n + 1)) * 100;
        const hid = choiceHandleId(idx);
        return (
          <FlowDisconnectHandle
            key={hid}
            nodeId={nodeId}
            type="source"
            position={Position.Bottom}
            id={hid}
            className={`${styles.rfHandle} ${styles.rfSrcMc}`}
            style={{ left: `${pct}%`, transform: "translateX(-50%)" }}
          />
        );
      })}
      {selected ? <div className={styles.rfSelectRing} aria-hidden /> : null}
    </>
  );
}

function ConditionNode({ id, data, selected }: NodeProps<FlowGraphNode>) {
  const { t } = useLanguage();
  const d = data as unknown as ConditionNodeData;
  const th = d.qualifyThreshold ?? 1;
  const n = Math.min(20, Math.max(1, Math.floor(th)));
  const sub = `Qualifies if ≥ ${n} Yes answer${n === 1 ? "" : "s"}`;
  return (
    <>
      <FlowDisconnectHandle nodeId={id} type="target" position={Position.Top} id="__in" className={`${styles.rfHandle} ${styles.rfTgt}`} />
      <NodeCardChrome accent="#4D4D4F" kind="condition" subtitle={sub}>
        <div className={styles.rfBody}>
          <div className={styles.rfLbl}>{d.label}</div>
          <div className={styles.rfPreview}>Qualified ✓ / Not Qualified ✗</div>
        </div>
      </NodeCardChrome>
      <div className={styles.rfLblRow}>
        <span className={`${styles.rfLblTag} ${styles.rfLblYes}`}>{t("flows.qualified")}</span>
        <span className={`${styles.rfLblTag} ${styles.rfLblNo}`}>{t("flows.notQualified")}</span>
      </div>
      <FlowDisconnectHandle
        nodeId={id}
        type="source"
        position={Position.Bottom}
        id="yes"
        className={`${styles.rfHandle} ${styles.rfSrcYes}`}
        style={{ left: "28%", transform: "translateX(-50%)" }}
      />
      <FlowDisconnectHandle
        nodeId={id}
        type="source"
        position={Position.Bottom}
        id="no"
        className={`${styles.rfHandle} ${styles.rfSrcNo}`}
        style={{ left: "72%", transform: "translateX(-50%)" }}
      />
      {selected ? <div className={styles.rfSelectRing} aria-hidden /> : null}
    </>
  );
}

function EndQualifiedNode({ id, data, selected }: NodeProps<FlowGraphNode>) {
  const d = data as unknown as EndQualifiedNodeData;
  const msg = (d.message ?? "").trim();
  return (
    <>
      <FlowDisconnectHandle nodeId={id} type="target" position={Position.Top} id="__in" className={`${styles.rfHandle} ${styles.rfTgt}`} />
      <NodeCardChrome accent="#639922" kind="endQualified" subtitle="Qualified · saves to profile">
        <div className={styles.rfBody}>
          <div className={styles.rfLbl}>{d.label}</div>
          <div className={styles.rfPreview} dir="auto">
            {msg || "—"}
          </div>
        </div>
      </NodeCardChrome>
      {selected ? <div className={styles.rfSelectRing} aria-hidden /> : null}
    </>
  );
}

function EndNotQualifiedNode({ id, data, selected }: NodeProps<FlowGraphNode>) {
  const d = data as { label: string; message?: string };
  return (
    <>
      <FlowDisconnectHandle nodeId={id} type="target" position={Position.Top} id="__in" className={`${styles.rfHandle} ${styles.rfTgt}`} />
      <NodeCardChrome accent="#E24B4A" kind="endNotQualified" subtitle="Not qualified">
        <div className={styles.rfBody}>
          <div className={styles.rfLbl}>{d.label}</div>
          <div className={styles.rfPreview} dir="auto">
            {(d.message ?? "").trim() || "—"}
          </div>
        </div>
      </NodeCardChrome>
      {selected ? <div className={styles.rfSelectRing} aria-hidden /> : null}
    </>
  );
}

function EndNode({ id, data, selected }: NodeProps<FlowGraphNode>) {
  const d = data as { label: string; message?: string };
  return (
    <>
      <FlowDisconnectHandle nodeId={id} type="target" position={Position.Top} id="__in" className={`${styles.rfHandle} ${styles.rfTgt}`} />
      <NodeCardChrome accent="#64748B" kind="end" subtitle="Flow complete">
        <div className={styles.rfBody}>
          <div className={styles.rfLbl}>{d.label}</div>
          <div className={styles.rfPreview} dir="auto">
            {(d.message ?? "").trim() || "—"}
          </div>
        </div>
      </NodeCardChrome>
      {selected ? <div className={styles.rfSelectRing} aria-hidden /> : null}
    </>
  );
}

const nodeTypes = {
  trigger: TriggerNode,
  sendMessage: SendMessageNode,
  questionYesNo: QuestionYesNoNode,
  questionFreeText: QuestionFreeTextNode,
  questionMultipleChoice: QuestionMultipleChoiceNode,
  condition: ConditionNode,
  end: EndNode,
  endQualified: EndQualifiedNode,
  endNotQualified: EndNotQualifiedNode,
};

function strokeFromBranch(branch: ReturnType<typeof edgeBranchStyle>): string {
  switch (branch) {
    case "yes":
      return "#22c55e";
    case "no":
      return "#ef4444";
    case "choice":
      return "#a855f7";
    default:
      return "#9ca3af";
  }
}

type HudProps = {
  nodesNorm: FlowGraphNode[];
  edges: FlowGraphEdge[];
  onNodesOuter: FlowCanvasProps["onNodesChange"];
  onEdgesOuter: FlowCanvasProps["onEdgesChange"];
  onConnectRejected: FlowCanvasProps["onConnectRejected"];
  selectedId: string | null;
  onSelectNode: (id: string | null) => void;
  onConnectionMade: () => void;
  addMenuOpen: boolean;
  setAddMenuOpen: Dispatch<SetStateAction<boolean>>;
  onFabAddKind: (
    kind: FlowNodeKind,
    screenToFlowPosition: (p: { x: number; y: number }) => { x: number; y: number },
  ) => void;
  readOnly?: boolean;
  isMobile?: boolean;
};

function FlowOverlays(props: HudProps) {
  const { addMenuOpen, setAddMenuOpen, onFabAddKind, readOnly } = props;
  const { t } = useLanguage();

  const { zoom } = useViewport();
  const { fitView, zoomIn, zoomOut, zoomTo, screenToFlowPosition } = useReactFlow();
  const zoomPct = Math.round(zoom * 100);

  const zoomInHud = () => zoomIn({ duration: 120 });
  const zoomOutHud = () => zoomOut({ duration: 120 });
  const zoomResetHud = () => zoomTo(1, { duration: 150 });
  const fitHud = () => fitView({ padding: 0.22, duration: 240 });

  return (
    <>
      <div className={styles.zoomHudRf} role="toolbar" aria-label="Canvas zoom">
        <button type="button" className={styles.zoomBtn} onClick={zoomOutHud} aria-label="Zoom out">
          −
        </button>
        <button type="button" className={styles.zoomPct} onClick={zoomResetHud} aria-label="Reset zoom to 100%">
          {zoomPct}%
        </button>
        <button type="button" className={styles.zoomBtn} onClick={zoomInHud} aria-label="Zoom in">
          +
        </button>
        <button type="button" className={styles.zoomFit} onClick={fitHud} aria-label="Fit entire flow in view">
          Fit
        </button>
        <span className={styles.zoomHudDivider} aria-hidden />
        <InfoHint
          hint={readOnly ? t("flows.canvasHintReadOnly") : t("flows.canvasHint")}
          label={t("flows.canvasHintAria")}
          placement="bottom"
        />
      </div>

      {!readOnly ? (
      <div className={styles.fabWrap}>
        <button
          type="button"
          className={styles.addNodeFab}
          onClick={(e) => {
            e.stopPropagation();
            setAddMenuOpen((v) => !v);
          }}
        >
          <PlusIcon size={18} color="#0D1B14" aria-hidden /> Add Node
        </button>
        {addMenuOpen ? (
          <div className={styles.addNodeMenu}>
            {NODE_PALETTE.map((p) => (
              <button
                key={p.kind}
                type="button"
                className={styles.addMenuItem}
                onClick={() => {
                  onFabAddKind(p.kind, screenToFlowPosition);
                  setAddMenuOpen(false);
                }}
              >
                <span className={styles.menuDot} style={{ background: p.color }} aria-hidden />
                {kindLabel(p.kind)}
              </button>
            ))}
          </div>
        ) : null}
      </div>
      ) : null}
    </>
  );
}

function FlowCanvasRf(props: HudProps) {
  const {
    nodesNorm,
    edges,
    onNodesOuter,
    onEdgesOuter,
    onConnectRejected,
    selectedId,
    onSelectNode,
    onConnectionMade,
    setAddMenuOpen,
    readOnly,
    isMobile = false,
  } = props;

  const decoratedEdges: Edge[] = useMemo(() => {
    const byId = new Map(nodesNorm.map((n) => [n.id, n] as const));
    return edges.map((e) => {
      const src = byId.get(e.source);
      const branch = src ? edgeBranchStyle(src.type, e.sourceHandle ?? null) : "neutral";
      const stroke = strokeFromBranch(branch);
      return {
        ...e,
        type: "flowRouted",
        style: { stroke, strokeWidth: 2 },
        markerEnd: { type: MarkerType.ArrowClosed, color: stroke, width: 18, height: 18 },
        selectable: !readOnly,
        reconnectable: !readOnly,
        focusable: !readOnly,
      };
    });
  }, [edges, nodesNorm, readOnly]);

  const rfNodes: Node[] = useMemo(
    () => nodesNorm.map((n) => ({ ...n, selected: selectedId === n.id })),
    [nodesNorm, selectedId, edges],
  );

  const onNodesRf = useCallback(
    (chs: Parameters<typeof applyNodeChanges>[0]) => {
      if (readOnly) return;
      onNodesOuter(
        applyNodeChanges(chs as never, nodesNorm as never) as FlowGraphNode[],
      );
    },
    [nodesNorm, onNodesOuter, readOnly],
  );

  const onEdgesRf = useCallback(
    (chs: Parameters<typeof applyEdgeChanges>[0]) => {
      if (readOnly) return;
      const nextEdges = applyEdgeChanges(chs, edges) as FlowGraphEdge[];
      onEdgesOuter(nextEdges);
    },
    [edges, onEdgesOuter, readOnly],
  );

  const isValidConn = useCallback(
    (c: Connection | Edge) => {
      if (!c.source || !c.target) return false;
      const sh = "sourceHandle" in c ? c.sourceHandle : null;
      if (!sh) return false;
      return (
        canConnectFlow({
          nodes: nodesNorm,
          edges,
          source: c.source,
          sourceHandle: sh,
          target: c.target,
        }) === null
      );
    },
    [nodesNorm, edges],
  );

  const onConnectRf = useCallback(
    (c: Connection) => {
      if (readOnly) return;
      if (!c.source || !c.target || !c.sourceHandle) return;
      const err = canConnectFlow({
        nodes: nodesNorm,
        edges,
        source: c.source,
        sourceHandle: c.sourceHandle ?? null,
        target: c.target,
      });
      if (err) {
        onConnectRejected(err);
        return;
      }
      onEdgesOuter(
        appendFlowConnection(
          edges,
          {
            source: c.source,
            sourceHandle: c.sourceHandle ?? null,
            target: c.target,
            targetHandle: c.targetHandle ?? null,
            id: uid("e"),
          },
        ),
      );
      onConnectionMade();
    },
    [nodesNorm, edges, onEdgesOuter, onConnectRejected, onConnectionMade, readOnly],
  );

  const onReconnectRf = useCallback(
    (oldEdge: Edge, newConnection: Connection) => {
      if (readOnly) return;
      if (!newConnection.source || !newConnection.target || !newConnection.sourceHandle) return;
      const err = canConnectFlow({
        nodes: nodesNorm,
        edges,
        source: newConnection.source,
        sourceHandle: newConnection.sourceHandle ?? null,
        target: newConnection.target,
      });
      if (err) {
        onConnectRejected(err);
        return;
      }
      onEdgesOuter(
        appendFlowConnection(
          edges,
          {
            source: newConnection.source,
            sourceHandle: newConnection.sourceHandle ?? null,
            target: newConnection.target,
            targetHandle: newConnection.targetHandle ?? null,
            id: oldEdge.id,
          },
          oldEdge.id,
        ),
      );
      onConnectionMade();
    },
    [nodesNorm, edges, onEdgesOuter, onConnectRejected, onConnectionMade, readOnly],
  );

  const onPaneClick = useCallback(() => {
    if (readOnly) return;
    onSelectNode(null);
    setAddMenuOpen(false);
  }, [onSelectNode, setAddMenuOpen, readOnly]);

  const onNodeClick = useCallback(
    (_e: React.MouseEvent, n: Node) => {
      if (readOnly) return;
      onSelectNode(n.id);
      setAddMenuOpen(false);
    },
    [onSelectNode, setAddMenuOpen, readOnly],
  );

  const edgesRef = useRef(edges);
  edgesRef.current = edges;

  const checkEdgeAtHandle = useCallback(
    (nodeId: string, handleType: "source" | "target", handleId: string) =>
      hasEdgeAtHandle(edgesRef.current, { nodeId, handleType, handleId }),
    [],
  );

  const disconnectHandle = useCallback(
    (nodeId: string, handleType: "source" | "target", handleId: string) => {
      if (readOnly) return;
      const next = removeEdgesAtHandle(edgesRef.current, { nodeId, handleType, handleId });
      if (next.length === edgesRef.current.length) return;
      onEdgesOuter(next);
      onConnectionMade();
    },
    [onEdgesOuter, onConnectionMade, readOnly],
  );

  useEffect(() => {
    flowEditorActionsRef.current = {
      readOnly: Boolean(readOnly),
      hasEdgeAtHandle: checkEdgeAtHandle,
      disconnectHandle,
    };
    return () => {
      flowEditorActionsRef.current = null;
    };
  }, [readOnly, checkEdgeAtHandle, disconnectHandle]);

  return (
    <>
      <ReactFlow
        className={styles.reactFlowSkin}
        nodes={rfNodes}
        edges={decoratedEdges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        defaultEdgeOptions={{ type: "flowRouted" }}
        connectionLineType={ConnectionLineType.Bezier}
        onNodesChange={onNodesRf}
        onEdgesChange={onEdgesRf}
        onConnect={onConnectRf}
        onReconnect={onReconnectRf}
        isValidConnection={isValidConn}
        onPaneClick={onPaneClick}
        onNodeClick={onNodeClick}
        nodesDraggable={!readOnly}
        nodesConnectable={!readOnly}
        elementsSelectable={!readOnly}
        edgesReconnectable={!readOnly}
        reconnectRadius={readOnly ? 0 : 24}
        deleteKeyCode={readOnly ? null : ["Backspace", "Delete"]}
        minZoom={isMobile ? 0.3 : 0.2}
        maxZoom={isMobile ? 1.5 : 2.5}
        panOnDrag
        panOnScroll
        zoomOnPinch
        zoomOnScroll
        proOptions={{ hideAttribution: true }}
        elevateEdgesOnSelect
        onlyRenderVisibleElements
      >
        <Background gap={18} color="rgba(0, 0, 0, 0.065)" />
        <FlowHandleUnlinkListener />
        <FlowOverlays {...props} />
      </ReactFlow>
    </>
  );
}

function FlowCanvasInner(props: FlowCanvasProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [connectBump, setConnectBump] = useState(0);
  const [addMenuOpen, setAddMenuOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [canvasReady, setCanvasReady] = useState(false);
  const readOnly = Boolean(props.readOnly);

  const nodesNorm = props.nodes;

  useEffect(() => {
    const mobile = window.innerWidth <= 768;
    setIsMobile(mobile);
    if (!mobile) {
      setCanvasReady(true);
      return;
    }
    const frame = window.requestAnimationFrame(() => setCanvasReady(true));
    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (readOnly) setSelectedId(null);
  }, [readOnly]);

  useEffect(() => {
    if (selectedId && !nodesNorm.some((n) => n.id === selectedId)) setSelectedId(null);
  }, [nodesNorm, selectedId]);

  const selectedRf = selectedId ? nodesNorm.find((n) => n.id === selectedId) ?? null : null;

  const patchSelectedData = useCallback(
    (patch: Partial<FlowGraphNode["data"]>) => {
      if (readOnly || !selectedId) return;
      props.onNodesChange(
        nodesNorm.map((n) =>
          n.id === selectedId ? { ...n, data: { ...n.data, ...patch } as FlowGraphNode["data"] } : n,
        ),
      );
    },
    [selectedId, nodesNorm, props, readOnly],
  );

  const onFabAddKind = useCallback(
    (kind: FlowNodeKind, screenToFlow: (xy: { x: number; y: number }) => { x: number; y: number }) => {
      if (readOnly) return;
      if (kind === "trigger" && flowHasTriggerNode(nodesNorm)) {
        props.onConnectRejected("Only one Trigger is allowed per flow.");
        return;
      }
      const mapper = screenToFlow;
      const wrap = typeof document !== "undefined" ? document.querySelector("[data-flow-rf-host]") : null;
      const r = wrap?.getBoundingClientRect();
      const ww = typeof window !== "undefined" ? window.innerWidth : 800;
      const wh = typeof window !== "undefined" ? window.innerHeight : 520;
      const sx = r ? r.left + r.width / 2 : ww / 2;
      const sy = r ? r.top + r.height / 2 : wh / 2;
      const base = mapper?.({ x: sx, y: sy }) ?? { x: 240, y: 180 };
      const jitter =
        props.nodes.length > 0
          ? { x: 48 + props.nodes.length * 6, y: 32 + props.nodes.length * 4 }
          : { x: 0, y: 0 };
      const fresh = rfNode(kind, {
        x: Math.max(8, base.x - 120 + jitter.x),
        y: Math.max(8, base.y - 48 + jitter.y),
      });
      props.onNodesChange([...nodesNorm, fresh]);
      setSelectedId(fresh.id);
    },
    [nodesNorm, props, readOnly],
  );

  return (
    <div className={styles.canvasArea}>
      <div className={styles.rfHost} data-flow-rf-host>
        <ReactFlowProvider>
          <div style={{ width: "100%", height: "100%", position: "relative" }}>
            {canvasReady ? (
              <FlowCanvasRf
                nodesNorm={nodesNorm}
                edges={props.edges}
                onNodesOuter={props.onNodesChange}
                onEdgesOuter={props.onEdgesChange}
                onConnectRejected={props.onConnectRejected}
                selectedId={selectedId}
                onSelectNode={setSelectedId}
                onConnectionMade={() => setConnectBump((b) => b + 1)}
                addMenuOpen={addMenuOpen}
                setAddMenuOpen={setAddMenuOpen}
                onFabAddKind={onFabAddKind}
                readOnly={readOnly}
                isMobile={isMobile}
              />
            ) : null}
          </div>
        </ReactFlowProvider>
      </div>

      {selectedRf && !readOnly ? (
        <div className={`${styles.editPanelWrap} ${styles.editPanelReveal}`} key={`${selectedRf.id}:${connectBump}`}>
          <FlowNodeEditPanel
            node={selectedRf}
            graphNodes={nodesNorm}
            onClose={() => setSelectedId(null)}
            slugify={(s) => slugifyVariableFromLabel(s)}
            onPatch={(data) => patchSelectedData(data as Partial<FlowGraphNode["data"]>)}
          />
        </div>
      ) : null}
    </div>
  );
}

const FlowCanvas = memo(FlowCanvasInner);
export default FlowCanvas;
