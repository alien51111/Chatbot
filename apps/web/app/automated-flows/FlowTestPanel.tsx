"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import styles from "./FlowTestPanel.module.css";
import type { FlowCanvasNode, FlowDocument } from "./flowTypes";
import { getClientPrompt, getOutputHandles, normalizeFlowNode, outputHandleLabel } from "./flowTypes";

type ChatLine = { role: "bot" | "user"; text: string };

type Await =
  | { kind: "start" }
  | { kind: "yesno"; nodeId: string }
  | { kind: "text"; nodeId: string }
  | { kind: "choice"; nodeId: string }
  | { kind: "continue"; nodeId: string }
  | { kind: "done" };

function nextNode(flow: FlowDocument, fromId: string, handle: string): FlowCanvasNode | null {
  const e = flow.edges.find((x) => x.fromId === fromId && x.fromHandle === handle);
  if (!e) return null;
  return flow.nodes.find((n) => n.id === e.toId) ?? null;
}

export default function FlowTestPanel({ flow, onClose }: { flow: FlowDocument; onClose: () => void }) {
  const flowNorm = useMemo(
    () => ({ ...flow, nodes: flow.nodes.map(normalizeFlowNode) }),
    [flow],
  );

  const [lines, setLines] = useState<ChatLine[]>([]);
  const [awaiting, setAwaiting] = useState<Await>({ kind: "start" });
  const [textDraft, setTextDraft] = useState("");

  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setLines([]);
    setAwaiting({ kind: "start" });
    setTextDraft("");
  }, [flow.id]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [lines, awaiting]);

  function enterNode(node: FlowCanvasNode | null, append: (l: ChatLine) => void): void {
    if (!node) {
      append({ role: "bot", text: "This path has no connected next step." });
      setAwaiting({ kind: "done" });
      return;
    }

    switch (node.kind) {
      case "trigger": {
        const t = `${node.title}${node.description ? `\n${node.description}` : ""}`.trim();
        append({ role: "bot", text: t || "Trigger" });
        enterNode(nextNode(flowNorm, node.id, "out"), append);
        break;
      }
      case "questionYesNo":
      case "condition": {
        const t = getClientPrompt(node) || `${node.title}\n${node.description}`.trim();
        append({ role: "bot", text: t });
        setAwaiting({ kind: "yesno", nodeId: node.id });
        break;
      }
      case "questionFreeText": {
        append({ role: "bot", text: getClientPrompt(node) });
        setAwaiting({ kind: "text", nodeId: node.id });
        break;
      }
      case "questionMultipleChoice": {
        append({ role: "bot", text: getClientPrompt(node) });
        setAwaiting({ kind: "choice", nodeId: node.id });
        break;
      }
      case "action": {
        append({ role: "bot", text: `${node.title}${node.description ? `\n${node.description}` : ""}`.trim() });
        setAwaiting({ kind: "continue", nodeId: node.id });
        break;
      }
      case "transferCs": {
        append({
          role: "bot",
          text:
            `${node.title}${node.description ? `\n${node.description}` : ""}`.trim() ||
            "Transferring to customer service.",
        });
        const nx = nextNode(flowNorm, node.id, "out");
        if (nx) setAwaiting({ kind: "continue", nodeId: node.id });
        else setAwaiting({ kind: "done" });
        break;
      }
      case "endQualified":
        append({ role: "bot", text: `Qualified — ${node.title}${node.description ? `\n${node.description}` : ""}`.trim() });
        setAwaiting({ kind: "done" });
        break;
      case "endNotQualified":
        append({
          role: "bot",
          text: `Not qualified — ${node.title}${node.description ? `\n${node.description}` : ""}`.trim(),
        });
        setAwaiting({ kind: "done" });
        break;
    }
  }

  const startRun = () => {
    const trig = flowNorm.nodes.find((n) => n.kind === "trigger");
    if (!trig) {
      setLines([{ role: "bot", text: "Add a Trigger node before running a test." }]);
      setAwaiting({ kind: "done" });
      return;
    }
    const first = nextNode(flowNorm, trig.id, "out");
    if (!first) {
      setLines([{ role: "bot", text: "Connect at least one node after the Trigger to test the flow." }]);
      setAwaiting({ kind: "done" });
      return;
    }
    const acc: ChatLine[] = [{ role: "bot", text: `Test run — ${flowNorm.name}` }];
    const append = (line: ChatLine) => {
      acc.push(line);
    };
    enterNode(trig, append);
    setLines([...acc]);
  };

  const restart = () => {
    setLines([]);
    setTextDraft("");
    setAwaiting({ kind: "start" });
  };

  const onYesNo = (yes: boolean) => {
    if (awaiting.kind !== "yesno") return;
    const handle = yes ? "yes" : "no";
    const nodeId = awaiting.nodeId;
    setLines((prev) => {
      const acc = [...prev, { role: "user" as const, text: yes ? "Yes" : "No" }];
      const append = (line: ChatLine) => {
        acc.push(line);
      };
      enterNode(nextNode(flowNorm, nodeId, handle), append);
      return acc;
    });
  };

  const onTextSend = () => {
    if (awaiting.kind !== "text") return;
    const v = textDraft.trim();
    if (!v) return;
    const nodeId = awaiting.nodeId;
    setTextDraft("");
    setLines((prev) => {
      const acc = [...prev, { role: "user" as const, text: v }];
      const append = (line: ChatLine) => {
        acc.push(line);
      };
      enterNode(nextNode(flowNorm, nodeId, "out"), append);
      return acc;
    });
  };

  const onChoice = (handle: string) => {
    if (awaiting.kind !== "choice") return;
    const nodeId = awaiting.nodeId;
    const node = flowNorm.nodes.find((n) => n.id === nodeId);
    const label = node ? outputHandleLabel(node, handle) : handle;
    setLines((prev) => {
      const acc = [...prev, { role: "user" as const, text: label }];
      const append = (line: ChatLine) => {
        acc.push(line);
      };
      enterNode(nextNode(flowNorm, nodeId, handle), append);
      return acc;
    });
  };

  const onContinue = () => {
    if (awaiting.kind !== "continue") return;
    const nodeId = awaiting.nodeId;
    const nx = nextNode(flowNorm, nodeId, "out");
    setLines((prev) => {
      const acc = nx ? [...prev, { role: "user" as const, text: "Continue" }] : [...prev];
      const append = (line: ChatLine) => {
        acc.push(line);
      };
      enterNode(nx, append);
      return acc;
    });
  };

  const choiceHandles =
    awaiting.kind === "choice" ? getOutputHandles("questionMultipleChoice") : [];

  return (
    <div className={styles.panel} role="dialog" aria-label="Test flow conversation">
      <header className={styles.head}>
        <div className={styles.headText}>
          <h3 className={styles.title}>Test flow</h3>
          <p className={styles.sub}>Walk through connected steps as a customer would see them.</p>
        </div>
        <button type="button" className={styles.closeBtn} onClick={onClose}>
          Close
        </button>
      </header>

      <div className={styles.transcript}>
        {lines.length === 0 && awaiting.kind === "start" && (
          <p className={styles.emptyHint}>
            Run a dry pass from the trigger through your branches. Multiple choice and yes/no follow the wires you drew
            on the canvas.
          </p>
        )}
        {lines.map((l, i) => (
          <div key={i} className={`${styles.bubble} ${l.role === "bot" ? styles.bubbleBot : styles.bubbleUser}`}>
            {l.text}
          </div>
        ))}
        <div ref={endRef} />
      </div>

      <footer className={styles.composer}>
        {awaiting.kind === "start" && (
          <div className={styles.row}>
            <button type="button" className={styles.btnPrimary} onClick={startRun}>
              Start test
            </button>
          </div>
        )}

        {awaiting.kind === "yesno" && (
          <div className={styles.row}>
            <button type="button" className={styles.btnPrimary} onClick={() => onYesNo(true)}>
              Yes
            </button>
            <button type="button" className={styles.btn} onClick={() => onYesNo(false)}>
              No
            </button>
          </div>
        )}

        {awaiting.kind === "choice" && (
          <div className={styles.row}>
            {choiceHandles.map((h) => {
              const node = flowNorm.nodes.find((n) => n.id === awaiting.nodeId);
              const lbl = node ? outputHandleLabel(node, h) : h;
              return (
                <button key={h} type="button" className={styles.btn} onClick={() => onChoice(h)}>
                  {lbl}
                </button>
              );
            })}
          </div>
        )}

        {awaiting.kind === "text" && (
          <div className={styles.textRow}>
            <input
              className={styles.textInput}
              value={textDraft}
              onChange={(e) => setTextDraft(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && onTextSend()}
              placeholder="Type an answer…"
              aria-label="Free text answer"
            />
            <button type="button" className={styles.btnPrimary} onClick={onTextSend}>
              Send
            </button>
          </div>
        )}

        {awaiting.kind === "continue" && (
          <div className={styles.row}>
            <button type="button" className={styles.btnPrimary} onClick={onContinue}>
              Continue
            </button>
          </div>
        )}

        {awaiting.kind === "done" && (
          <div className={styles.row}>
            <button type="button" className={styles.btn} onClick={restart}>
              Run again
            </button>
          </div>
        )}
      </footer>
    </div>
  );
}
