"use client";

import { memo, useMemo } from "react";
import { BaseEdge, useNodes, type EdgeProps, type Node } from "@xyflow/react";

const EST_NODE_W = 280;
const EST_NODE_H = 150;
const NODE_PAD = 14;
const ROUTE_PAD = 32;

type Point = { x: number; y: number };
type Rect = { left: number; top: number; right: number; bottom: number };

function nodeBounds(node: Node): Rect {
  const w = node.measured?.width ?? EST_NODE_W;
  const h = node.measured?.height ?? EST_NODE_H;
  return {
    left: node.position.x,
    top: node.position.y,
    right: node.position.x + w,
    bottom: node.position.y + h,
  };
}

function expandRect(r: Rect, pad: number): Rect {
  return {
    left: r.left - pad,
    top: r.top - pad,
    right: r.right + pad,
    bottom: r.bottom + pad,
  };
}

function pointInRect(x: number, y: number, r: Rect): boolean {
  return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
}

function segmentsCross(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  cx: number,
  cy: number,
  dx: number,
  dy: number,
): boolean {
  const denom = (bx - ax) * (dy - cy) - (by - ay) * (dx - cx);
  if (Math.abs(denom) < 1e-9) return false;
  const t = ((cx - ax) * (dy - cy) - (cy - ay) * (dx - cx)) / denom;
  const u = ((cx - ax) * (by - ay) - (cy - ay) * (bx - ax)) / denom;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1;
}

function segmentIntersectsRect(x1: number, y1: number, x2: number, y2: number, rect: Rect): boolean {
  const r = expandRect(rect, NODE_PAD);
  if (pointInRect(x1, y1, r) || pointInRect(x2, y2, r)) return true;

  const edges: [number, number, number, number][] = [
    [r.left, r.top, r.right, r.top],
    [r.right, r.top, r.right, r.bottom],
    [r.right, r.bottom, r.left, r.bottom],
    [r.left, r.bottom, r.left, r.top],
  ];

  return edges.some(([ex1, ey1, ex2, ey2]) => segmentsCross(x1, y1, x2, y2, ex1, ey1, ex2, ey2));
}

function obstacleRects(nodes: Node[], sourceId: string, targetId: string): Rect[] {
  return nodes
    .filter((n) => n.id !== sourceId && n.id !== targetId)
    .map(nodeBounds);
}

function segmentHitsAny(x1: number, y1: number, x2: number, y2: number, rects: Rect[]): boolean {
  return rects.some((r) => segmentIntersectsRect(x1, y1, x2, y2, r));
}

function rectsBlockingSegment(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  rects: Rect[],
): Rect[] {
  return rects.filter((r) => segmentIntersectsRect(x1, y1, x2, y2, r));
}

function unionBounds(rects: Rect[]): Rect {
  return {
    left: Math.min(...rects.map((r) => r.left)),
    top: Math.min(...rects.map((r) => r.top)),
    right: Math.max(...rects.map((r) => r.right)),
    bottom: Math.max(...rects.map((r) => r.bottom)),
  };
}

function pickSideX(blockers: Rect[], sourceX: number, targetX: number): number {
  const expanded = blockers.map((r) => expandRect(r, ROUTE_PAD));
  const leftX = Math.min(...expanded.map((r) => r.left));
  const rightX = Math.max(...expanded.map((r) => r.right));
  const detourLeft = Math.abs(sourceX - leftX) + Math.abs(targetX - leftX);
  const detourRight = Math.abs(sourceX - rightX) + Math.abs(targetX - rightX);
  return detourLeft <= detourRight ? leftX : rightX;
}

function cubicPoint(p0: Point, p1: Point, p2: Point, p3: Point, t: number): Point {
  const u = 1 - t;
  const uu = u * u;
  const tt = t * t;
  return {
    x: uu * u * p0.x + 3 * uu * t * p1.x + 3 * u * tt * p2.x + tt * t * p3.x,
    y: uu * u * p0.y + 3 * uu * t * p1.y + 3 * u * tt * p2.y + tt * t * p3.y,
  };
}

function cubicHitsAny(
  start: Point,
  cp1: Point,
  cp2: Point,
  end: Point,
  rects: Rect[],
): boolean {
  for (let i = 1; i <= 12; i += 1) {
    const a = cubicPoint(start, cp1, cp2, end, (i - 1) / 12);
    const b = cubicPoint(start, cp1, cp2, end, i / 12);
    if (segmentHitsAny(a.x, a.y, b.x, b.y, rects)) return true;
  }
  return false;
}

/** One smooth cubic arc bulging around blocking nodes. */
function wavyArcPath(
  sourceX: number,
  sourceY: number,
  targetX: number,
  targetY: number,
  blockers: Rect[],
  rects: Rect[],
): string {
  const expanded = blockers.map((r) => expandRect(r, ROUTE_PAD));
  const bounds = unionBounds(expanded);
  const goRight = pickSideX(blockers, sourceX, targetX) >= (bounds.left + bounds.right) / 2;
  const apexY = (bounds.top + bounds.bottom) / 2;

  const start: Point = { x: sourceX, y: sourceY };
  const end: Point = { x: targetX, y: targetY };

  for (let attempt = 0; attempt < 4; attempt += 1) {
    const extra = attempt * 28;
    const bulgeX = goRight ? bounds.right + ROUTE_PAD + extra : bounds.left - ROUTE_PAD - extra;
    const pull = 0.58 + attempt * 0.06;

    const cp1: Point = {
      x: sourceX + (bulgeX - sourceX) * pull,
      y: sourceY + (apexY - sourceY) * pull,
    };
    const cp2: Point = {
      x: targetX + (bulgeX - targetX) * pull,
      y: targetY + (apexY - targetY) * pull,
    };

    if (!cubicHitsAny(start, cp1, cp2, end, rects)) {
      return `M ${sourceX} ${sourceY} C ${cp1.x} ${cp1.y}, ${cp2.x} ${cp2.y}, ${targetX} ${targetY}`;
    }
  }

  const bulgeX = goRight ? bounds.right + ROUTE_PAD * 2 : bounds.left - ROUTE_PAD * 2;
  const cp1: Point = { x: sourceX + (bulgeX - sourceX) * 0.7, y: sourceY + (apexY - sourceY) * 0.5 };
  const cp2: Point = { x: targetX + (bulgeX - targetX) * 0.7, y: targetY + (apexY - targetY) * 0.5 };
  return `M ${sourceX} ${sourceY} C ${cp1.x} ${cp1.y}, ${cp2.x} ${cp2.y}, ${targetX} ${targetY}`;
}

/** Straight when clear; otherwise one smooth wavy arc around blocking nodes. */
export function buildFlowEdgePath(
  sourceX: number,
  sourceY: number,
  targetX: number,
  targetY: number,
  nodes: Node[],
  sourceId: string,
  targetId: string,
): string {
  const rects = obstacleRects(nodes, sourceId, targetId);

  if (!segmentHitsAny(sourceX, sourceY, targetX, targetY, rects)) {
    return `M ${sourceX} ${sourceY} L ${targetX} ${targetY}`;
  }

  const blockers = rectsBlockingSegment(sourceX, sourceY, targetX, targetY, rects);
  return wavyArcPath(sourceX, sourceY, targetX, targetY, blockers, rects);
}

function FlowRoutedEdgeComponent({
  id,
  source,
  target,
  sourceX,
  sourceY,
  targetX,
  targetY,
  markerEnd,
  style,
  interactionWidth,
}: EdgeProps) {
  const nodes = useNodes();

  const edgePath = useMemo(
    () => buildFlowEdgePath(sourceX, sourceY, targetX, targetY, nodes, source, target),
    [sourceX, sourceY, targetX, targetY, nodes, source, target],
  );

  return (
    <BaseEdge
      id={id}
      path={edgePath}
      markerEnd={markerEnd}
      style={style}
      interactionWidth={interactionWidth ?? 22}
    />
  );
}

export const FlowRoutedEdge = memo(FlowRoutedEdgeComponent);
