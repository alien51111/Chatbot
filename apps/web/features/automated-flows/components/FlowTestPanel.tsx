"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import chatStyles from "./flowChatUi.module.css";
import {
  FlowChatBubble,
  FlowChatChoiceButton,
  FlowChatShell,
} from "./flowChatUi";
import type {
  ConditionNodeData,
  FlowDocument,
  FlowGraphNode,
  GreetingMessage,
  QuestionFreeTextNodeData,
  QuestionMultipleChoiceNodeData,
  QuestionYesNoNodeData,
  SendMessageNodeData,
} from "../types/flowTypes";
import {
  DEFAULT_GREETING_TEXT,
  deriveQualificationProfileFields,
  getTriggerClientMessage,
  normalizeFlowNode,
  questionFreeTextAnswerKey,
  questionMcAnswerKey,
  questionYesNoAnswerKey,
  slugifyVariableFromLabel,
  submitToBackend,
  uid,
} from "../types/flowTypes";
import {
  saveFlowAnswersForLead,
  type FlowAnswerRecord,
} from "../services/flowAnswersStore";
import { isFlowsApiEnabled } from "../services/flowsApi";

type ChatLine =
  | { role: "bot"; text: string }
  | { role: "user"; text: string }
  | { role: "system"; text: string };

type Await =
  | { kind: "none" }
  | { kind: "intro" }
  | { kind: "yesno"; nodeId: string }
  | { kind: "text"; nodeId: string }
  | { kind: "choice"; nodeId: string; options: string[] };

function normHandle(handle: string | null | undefined): string {
  const h = String(handle ?? "").trim();
  if (!h || h === "default") return "out";
  return h;
}

function nextNode(flow: FlowDocument, fromId: string, handle: string): FlowGraphNode | null {
  const want = normHandle(handle);
  const edge = flow.edges.find((x) => x.source === fromId && normHandle(x.sourceHandle) === want);
  if (!edge) return null;
  return flow.nodes.find((n) => n.id === edge.target) ?? null;
}

export default function FlowTestPanel({
  flow,
  platformGreeting,
  onClose,
  layout = "panel",
  autoStartFromMenu = false,
  menuPickLabel,
  onBackToMenu,
}: {
  flow: FlowDocument;
  platformGreeting: GreetingMessage;
  onClose: () => void;
  layout?: "panel" | "modal";
  /** After picking a flow from the multi-flow menu preview, skip intro and run immediately. */
  autoStartFromMenu?: boolean;
  menuPickLabel?: string;
  /** Restart returns to the flow menu instead of re-running intro. */
  onBackToMenu?: () => void;
}) {
  const flowNorm = useMemo(
    () => ({ ...flow, nodes: flow.nodes.map(normalizeFlowNode), greeting: platformGreeting }),
    [flow, platformGreeting],
  );

  const triggerLabel = useMemo(
    () => getTriggerClientMessage(flowNorm.nodes) || flowNorm.name || "Start",
    [flowNorm.nodes, flowNorm.name],
  );

  const greetingText = (platformGreeting.text || DEFAULT_GREETING_TEXT).trim();
  const showGreeting = platformGreeting.enabled && greetingText.length > 0;

  const [lines, setLines] = useState<ChatLine[]>([]);
  const [awaiting, setAwaiting] = useState<Await>({ kind: "intro" });
  const [textDraft, setTextDraft] = useState("");
  const [, setActiveNodeId] = useState<string | null>(null);

  const answersRef = useRef<Record<string, unknown>>({});
  const endRef = useRef<HTMLDivElement>(null);

  const appendBot = useCallback((text: string) => {
    setLines((prev) => [...prev, { role: "bot", text }]);
  }, []);

  const appendUser = useCallback((text: string) => {
    setLines((prev) => [...prev, { role: "user", text }]);
  }, []);

  const appendSystem = useCallback((text: string) => {
    setLines((prev) => [...prev, { role: "system", text }]);
  }, []);

  const saveProfileAnswers = useCallback(
    (nodes: FlowGraphNode[], answers: Record<string, unknown>) => {
      const testLeadId = `test_${Date.now()}`;
      const records: FlowAnswerRecord[] = [];

      for (const node of nodes) {
        const d = node.data as QuestionYesNoNodeData | QuestionFreeTextNodeData | QuestionMultipleChoiceNodeData;
        if (!("saveToProfile" in d) || !d.saveToProfile) continue;

        let questionText = "";
        let answerKey = "";
        let nodeType: FlowAnswerRecord["nodeType"] | null = null;

        if (node.type === "questionYesNo") {
          const yn = d as QuestionYesNoNodeData;
          questionText = yn.questionText ?? "";
          answerKey = questionYesNoAnswerKey(yn);
          nodeType = "questionYesNo";
        } else if (node.type === "questionFreeText") {
          const ft = d as QuestionFreeTextNodeData;
          questionText = ft.questionText ?? "";
          answerKey = questionFreeTextAnswerKey(ft);
          nodeType = "questionFreeText";
        } else if (node.type === "questionMultipleChoice") {
          const mc = d as QuestionMultipleChoiceNodeData;
          questionText = mc.questionText ?? "";
          answerKey = questionMcAnswerKey(mc);
          nodeType = "questionMultipleChoice";
        }

        if (!nodeType || !(answerKey in answers)) continue;

        records.push({
          questionText,
          answer: answers[answerKey],
          flowName: flowNorm.name ?? "Unnamed Flow",
          nodeType,
          answeredAt: new Date().toISOString(),
        });
      }

      if (records.length > 0 && !isFlowsApiEnabled()) {
        saveFlowAnswersForLead(testLeadId, records);
      }
    },
    [flowNorm.name],
  );

  const enterNode = useCallback(
    (node: FlowGraphNode | null | undefined) => {
      if (!node) {
        appendSystem("— End of flow (no further path connected) —");
        setAwaiting({ kind: "none" });
        setActiveNodeId(null);
        return;
      }

      setActiveNodeId(node.id);

      switch (node.type) {
        case "trigger":
          enterNode(nextNode(flowNorm, node.id, "out"));
          break;

        case "sendMessage": {
          const d = node.data as SendMessageNodeData;
          appendBot(d.message ?? "");
          enterNode(nextNode(flowNorm, node.id, "out"));
          break;
        }

        case "questionYesNo": {
          const d = node.data as QuestionYesNoNodeData;
          appendBot(d.questionText ?? "");
          setAwaiting({ kind: "yesno", nodeId: node.id });
          break;
        }

        case "questionFreeText": {
          const d = node.data as QuestionFreeTextNodeData;
          appendBot(d.questionText ?? "");
          setAwaiting({ kind: "text", nodeId: node.id });
          break;
        }

        case "questionMultipleChoice": {
          const d = node.data as QuestionMultipleChoiceNodeData;
          appendBot(d.questionText ?? "");
          const opts = (d.choices ?? []).map((c) =>
            typeof c === "string" ? c : (c.label ?? c.value ?? String(c)),
          );
          setAwaiting({ kind: "choice", nodeId: node.id, options: opts });
          break;
        }

        case "condition": {
          const d = node.data as ConditionNodeData;
          const threshold = Math.max(1, Math.floor(Number(d.qualifyThreshold ?? 1)));
          const yesCount = Object.values(answersRef.current).filter((v) => v === true).length;
          let advancedPass = true;
          if (Array.isArray(d.rules) && d.rules.length > 0) {
            const results = d.rules.map((rule) => {
              const val = answersRef.current[rule.variable];
              switch (rule.operator) {
                case "answered_yes":
                  return val === true;
                case "answered_no":
                  return val === false;
                case "equals":
                  return String(val ?? "") === rule.value;
                case "not_equals":
                  return String(val ?? "") !== rule.value;
                case "greater_than":
                  return Number(val) > Number(rule.value);
                case "less_than":
                  return Number(val) < Number(rule.value);
                default:
                  return true;
              }
            });
            advancedPass =
              d.logicOperator === "OR" ? results.some(Boolean) : results.every(Boolean);
          }
          const qualified = yesCount >= threshold && advancedPass;
          const handle = qualified ? "yes" : "no";
          enterNode(nextNode(flowNorm, node.id, handle));
          break;
        }

        case "endQualified": {
          const eq = node.data as { branchOptions?: { branchName?: string; whatsappNumber?: string }[] };
          const branches = eq.branchOptions ?? [];
          if (branches.length > 0) {
            const lines = branches
              .filter((b) => b.branchName?.trim() || b.whatsappNumber?.trim())
              .map((b) => {
                const name = b.branchName?.trim() || "Branch";
                const phone = b.whatsappNumber?.trim();
                return phone ? `${name}: ${phone}` : name;
              });
            if (lines.length > 0) {
              appendBot(`Thank you! Please contact your nearest branch:\n${lines.join("\n")}`);
            }
          }
          saveProfileAnswers(flowNorm.nodes, answersRef.current);
          submitToBackend(
            {
              applicantId: uid("app"),
              flowId: flowNorm.id,
              timestamp: new Date().toISOString(),
              qualified: true,
              answers: answersRef.current as Record<string, string | boolean>,
              profileFields: deriveQualificationProfileFields(flowNorm.nodes, answersRef.current),
              branchChosen: null,
              contactNumberShown: null,
            },
            flowNorm.nodes,
          );
          setAwaiting({ kind: "none" });
          setActiveNodeId(null);
          break;
        }

        case "endNotQualified": {
          const endMsg = String((node.data as { message?: string }).message ?? "").trim();
          if (endMsg) appendBot(endMsg);
          saveProfileAnswers(flowNorm.nodes, answersRef.current);
          submitToBackend(
            {
              applicantId: uid("app"),
              flowId: flowNorm.id,
              timestamp: new Date().toISOString(),
              qualified: false,
              answers: answersRef.current as Record<string, string | boolean>,
              transferredToSupport: Boolean(
                (node.data as { transferToSupport?: boolean }).transferToSupport,
              ),
            },
            flowNorm.nodes,
          );
          setAwaiting({ kind: "none" });
          setActiveNodeId(null);
          break;
        }

        default:
          appendSystem(`(Unknown node type: ${node.type})`);
          setAwaiting({ kind: "none" });
          setActiveNodeId(null);
      }
    },
    [appendBot, appendSystem, flowNorm, saveProfileAnswers],
  );

  const beginIntro = useCallback(() => {
    const trig = flowNorm.nodes.find((n) => n.type === "trigger");
    if (!trig) {
      setLines([{ role: "system", text: "Add a Trigger node before testing." }]);
      setAwaiting({ kind: "none" });
      return;
    }

    setLines([]);
    setAwaiting({ kind: "intro" });
    setActiveNodeId(null);
  }, [flowNorm.nodes]);

  const onStartFlow = useCallback(() => {
    if (awaiting.kind !== "intro") return;
    const trig = flowNorm.nodes.find((n) => n.type === "trigger");
    if (!trig) return;

    if (showGreeting) {
      appendBot(greetingText);
    }
    appendUser(triggerLabel);
    setAwaiting({ kind: "none" });
    const first = nextNode(flowNorm, trig.id, "out");
    enterNode(first);
  }, [
    appendBot,
    appendUser,
    awaiting.kind,
    enterNode,
    flowNorm,
    greetingText,
    showGreeting,
    triggerLabel,
  ]);

  const startFromMenuPick = useCallback(() => {
    const trig = flowNorm.nodes.find((n) => n.type === "trigger");
    if (!trig) {
      setLines([{ role: "system", text: "Add a Trigger node before testing." }]);
      setAwaiting({ kind: "none" });
      return;
    }

    const pick = (menuPickLabel ?? triggerLabel).trim() || triggerLabel;
    const initial: ChatLine[] = [];
    if (showGreeting) {
      initial.push({ role: "bot", text: greetingText });
    }
    initial.push({ role: "user", text: pick });
    setLines(initial);
    setAwaiting({ kind: "none" });
    setActiveNodeId(null);
    const first = nextNode(flowNorm, trig.id, "out");
    enterNode(first);
  }, [
    enterNode,
    flowNorm,
    greetingText,
    menuPickLabel,
    showGreeting,
    triggerLabel,
  ]);

  const restart = useCallback(() => {
    setTextDraft("");
    answersRef.current = {};
    if (onBackToMenu) {
      onBackToMenu();
      return;
    }
    beginIntro();
  }, [beginIntro, onBackToMenu]);

  useEffect(() => {
    setTextDraft("");
    answersRef.current = {};
    if (autoStartFromMenu) {
      startFromMenuPick();
    } else {
      beginIntro();
    }
  }, [flow.id, autoStartFromMenu, beginIntro, startFromMenuPick]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [lines, awaiting]);

  const onYesNo = (yes: boolean) => {
    if (awaiting.kind !== "yesno") return;
    const nodeId = awaiting.nodeId;
    const node = flowNorm.nodes.find((n) => n.id === nodeId);
    const d = node?.data as QuestionYesNoNodeData | undefined;
    if (d) {
      answersRef.current[questionYesNoAnswerKey(d)] = yes;
    }
    appendUser(yes ? "Yes" : "No");
    setAwaiting({ kind: "none" });
    const cont = nextNode(flowNorm, nodeId, "continue");
    const branch = nextNode(flowNorm, nodeId, yes ? "yes" : "no");
    enterNode(cont ?? branch);
  };

  const onTextSend = () => {
    if (awaiting.kind !== "text") return;
    const text = textDraft.trim();
    if (!text) return;
    const nodeId = awaiting.nodeId;
    const node = flowNorm.nodes.find((n) => n.id === nodeId);
    const d = node?.data as QuestionFreeTextNodeData | undefined;
    if (d) {
      answersRef.current[questionFreeTextAnswerKey(d)] = text;
    }
    appendUser(text);
    setTextDraft("");
    setAwaiting({ kind: "none" });
    enterNode(nextNode(flowNorm, nodeId, "out"));
  };

  const onChoicePick = (choice: string) => {
    if (awaiting.kind !== "choice") return;
    const nodeId = awaiting.nodeId;
    const node = flowNorm.nodes.find((n) => n.id === nodeId);
    const d = node?.data as QuestionMultipleChoiceNodeData | undefined;
    if (d) {
      answersRef.current[questionMcAnswerKey(d)] = choice;
    }
    appendUser(choice);
    setAwaiting({ kind: "none" });
    const handle = slugifyVariableFromLabel(choice);
    enterNode(nextNode(flowNorm, nodeId, handle) ?? nextNode(flowNorm, nodeId, "out"));
  };

  const renderActionDock = () => {
    if (awaiting.kind === "intro") {
      return (
        <>
          {showGreeting ? (
            <div className={chatStyles.actionDockGreeting}>
              <p className={chatStyles.actionDockLabel}>Greeting</p>
              <div className={chatStyles.dockBubble} dir="auto">
                {greetingText}
              </div>
            </div>
          ) : (
            <p className={chatStyles.dockHint}>Greeting is off — tap the menu option below to start.</p>
          )}
          <div className={chatStyles.choicesStack}>
            <p className={chatStyles.actionDockLabel}>Menu option</p>
            <FlowChatChoiceButton onClick={onStartFlow}>{triggerLabel}</FlowChatChoiceButton>
          </div>
        </>
      );
    }

    if (awaiting.kind === "yesno") {
      return (
        <div className={chatStyles.choicesRow}>
          <FlowChatChoiceButton onClick={() => onYesNo(true)}>Yes</FlowChatChoiceButton>
          <FlowChatChoiceButton variant="secondary" onClick={() => onYesNo(false)}>
            No
          </FlowChatChoiceButton>
        </div>
      );
    }

    if (awaiting.kind === "choice") {
      return (
        <div className={chatStyles.choicesStack}>
          <p className={chatStyles.actionDockLabel}>Choose one</p>
          {awaiting.options.map((opt) => (
            <FlowChatChoiceButton key={opt} onClick={() => onChoicePick(opt)}>
              {opt}
            </FlowChatChoiceButton>
          ))}
        </div>
      );
    }

    if (awaiting.kind === "text") {
      return (
        <p className={chatStyles.dockHint}>Type your answer in the message box below, then tap send.</p>
      );
    }

    if (awaiting.kind === "none") {
      return <p className={chatStyles.dockHint}>Flow ended — tap Restart to try again.</p>;
    }

    return null;
  };

  const transcript =
    lines.length === 0 && awaiting.kind === "intro" ? (
      <p className={chatStyles.transcriptEmpty}>Your conversation with Vitas will appear here.</p>
    ) : (
      lines.map((l, i) => (
        <FlowChatBubble key={i} role={l.role} dir="auto">
          {l.text}
        </FlowChatBubble>
      ))
    );

  const composerLocked = awaiting.kind !== "text";

  return (
    <FlowChatShell
      layout={layout}
      toolbarTitle={`Testing: ${flowNorm.name}`}
      toolbarSub={onBackToMenu ? "Tap Menu to pick another flow" : undefined}
      onClose={onClose}
      onRestart={restart}
      restartLabel={onBackToMenu ? "Menu" : "Restart"}
      transcript={transcript}
      actionDock={renderActionDock()}
      composerLocked={composerLocked}
      composerValue={textDraft}
      onComposerChange={setTextDraft}
      onComposerSend={onTextSend}
      composerPlaceholder={
        composerLocked ? "Reply to Vitas…" : "Type your answer…"
      }
      endRef={endRef}
    />
  );
}
