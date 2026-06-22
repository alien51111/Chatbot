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
  TriggerNodeData,
} from "../types/flowTypes";
import {
  DEFAULT_GREETING_TEXT,
  deriveQualificationProfileFields,
  freeTextValidationMessage,
  getTriggerClientMessage,
  isValidFreeTextAnswer,
  normalizeFlowNode,
  questionFreeTextAnswerKey,
  questionMcAnswerKey,
  questionYesNoAnswerKey,
  readClosingMessage,
  choiceHandleId,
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
  | { kind: "keywordIntro" }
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

// Yes/No synonym lists are duplicated in flow-engine.service.ts and FlowTestPanel.tsx — worth centralizing later.
function parseYesNoText(raw: string): boolean | null {
  const text = raw.trim().toLowerCase();
  if (["yes", "y", "نعم", "aye", "yeah", "أيوه", "إيه", "ايه", "تمام"].includes(text)) return true;
  if (["no", "n", "لا", "nope"].includes(text)) return false;
  return null;
}

/** Mirrors FlowRouterService.findMatchingFlow keywordMatch rules. */
function matchesKeywordTrigger(
  input: string,
  clientMessage: string,
  keywords: string[],
): boolean {
  const normalized = input.trim().toLowerCase();
  if (!normalized) return false;
  return (
    (Boolean(clientMessage) && normalized === clientMessage) ||
    keywords.some((k) => normalized.includes(k))
  );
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

  const flowTriggerType = useMemo(() => {
    const trig = flowNorm.nodes.find((n) => n.type === "trigger");
    return (trig?.data as TriggerNodeData)?.triggerType ?? "keyword";
  }, [flowNorm.nodes]);

  const triggerKeywords = useMemo(() => {
    const trig = flowNorm.nodes.find((n) => n.type === "trigger");
    const keywords = (trig?.data as TriggerNodeData | undefined)?.keywords;
    return Array.isArray(keywords)
      ? keywords.map((k) => String(k).trim()).filter(Boolean)
      : [];
  }, [flowNorm.nodes]);

  const greetingText = (platformGreeting.text || DEFAULT_GREETING_TEXT).trim();
  const showGreeting = platformGreeting.enabled && greetingText.length > 0;

  const [lines, setLines] = useState<ChatLine[]>([]);
  const [awaiting, setAwaiting] = useState<Await>({ kind: "intro" });
  const [textDraft, setTextDraft] = useState("");
  const [, setActiveNodeId] = useState<string | null>(null);

  const answersRef = useRef<Record<string, unknown>>({});
  /** When a Yes/No side branch ends without a link, resume the Continue path. */
  const pendingContinueRef = useRef<FlowGraphNode | null>(null);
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
        const resume = pendingContinueRef.current;
        if (resume) {
          pendingContinueRef.current = null;
          enterNode(resume);
          return;
        }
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
          const next = nextNode(flowNorm, node.id, "out");
          if (next && pendingContinueRef.current?.id === next.id) {
            pendingContinueRef.current = null;
          }
          enterNode(next);
          break;
        }

        case "questionYesNo": {
          const d = node.data as QuestionYesNoNodeData;
          appendBot(d.questionText ?? "");
          if (flowTriggerType === "channel_open") {
            setAwaiting({ kind: "yesno", nodeId: node.id });
          } else {
            setAwaiting({ kind: "text", nodeId: node.id });
          }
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
          const qualified = yesCount >= threshold;
          const handle = qualified ? "yes" : "no";
          enterNode(nextNode(flowNorm, node.id, handle));
          break;
        }

        case "endQualified": {
          pendingContinueRef.current = null;
          const endMsg = readClosingMessage(node.data as Record<string, unknown>);
          if (endMsg) appendBot(endMsg);
          else appendSystem("Qualified ✓");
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
          pendingContinueRef.current = null;
          const endMsg = readClosingMessage(node.data as Record<string, unknown>);
          if (endMsg) appendBot(endMsg);
          else appendSystem("Not qualified");
          saveProfileAnswers(flowNorm.nodes, answersRef.current);
          submitToBackend(
            {
              applicantId: uid("app"),
              flowId: flowNorm.id,
              timestamp: new Date().toISOString(),
              qualified: false,
              answers: answersRef.current as Record<string, string | boolean>,
            },
            flowNorm.nodes,
          );
          setAwaiting({ kind: "none" });
          setActiveNodeId(null);
          break;
        }

        case "end": {
          const endMsg = readClosingMessage(node.data as Record<string, unknown>);
          if (endMsg) appendBot(endMsg);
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
    [appendBot, appendSystem, flowNorm, flowTriggerType, saveProfileAnswers],
  );

  const beginIntro = useCallback(() => {
    const trig = flowNorm.nodes.find((n) => n.type === "trigger");
    if (!trig) {
      setLines([{ role: "system", text: "Add a Trigger node before testing." }]);
      setAwaiting({ kind: "none" });
      return;
    }

    setLines([]);
    setAwaiting({ kind: flowTriggerType === "keyword" ? "keywordIntro" : "intro" });
    setActiveNodeId(null);
  }, [flowNorm.nodes, flowTriggerType]);

  const startFlowAfterTrigger = useCallback(
    (userMessage: string) => {
      const trig = flowNorm.nodes.find((n) => n.type === "trigger");
      if (!trig) return;

      if (showGreeting) {
        appendBot(greetingText);
      }
      appendUser(userMessage);
      setTextDraft("");
      setAwaiting({ kind: "none" });
      enterNode(nextNode(flowNorm, trig.id, "out"));
    },
    [appendBot, appendUser, enterNode, flowNorm, greetingText, showGreeting],
  );

  const onStartFlow = useCallback(() => {
    if (awaiting.kind !== "intro") return;
    startFlowAfterTrigger(triggerLabel);
  }, [awaiting.kind, startFlowAfterTrigger, triggerLabel]);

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
    pendingContinueRef.current = null;
    if (onBackToMenu) {
      onBackToMenu();
      return;
    }
    beginIntro();
  }, [beginIntro, onBackToMenu]);

  useEffect(() => {
    setTextDraft("");
    answersRef.current = {};
    pendingContinueRef.current = null;
    if (autoStartFromMenu) {
      startFromMenuPick();
    } else {
      beginIntro();
    }
  }, [flow.id, autoStartFromMenu, beginIntro, startFromMenuPick]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [lines, awaiting]);

  const advanceYesNo = useCallback(
    (nodeId: string, yes: boolean) => {
      const node = flowNorm.nodes.find((n) => n.id === nodeId);
      const d = node?.data as QuestionYesNoNodeData | undefined;
      if (d) {
        answersRef.current[questionYesNoAnswerKey(d)] = yes;
      }
      setAwaiting({ kind: "none" });

      const branch = nextNode(flowNorm, nodeId, yes ? "yes" : "no");
      const cont = nextNode(flowNorm, nodeId, "continue");

      if (branch && cont) {
        pendingContinueRef.current = cont;
        enterNode(branch);
      } else {
        pendingContinueRef.current = null;
        enterNode(branch ?? cont);
      }
    },
    [enterNode, flowNorm],
  );

  const onYesNo = (yes: boolean) => {
    if (awaiting.kind !== "yesno") return;
    appendUser(yes ? "Yes" : "No");
    advanceYesNo(awaiting.nodeId, yes);
  };

  const onTextSend = () => {
    if (awaiting.kind === "keywordIntro") {
      const text = textDraft.trim();
      if (!text) return;
      const trig = flowNorm.nodes.find((n) => n.type === "trigger");
      if (!trig) return;
      const d = trig.data as TriggerNodeData;
      const clientMessage = String(d.clientMessage ?? "").trim().toLowerCase();
      const keywords = Array.isArray(d.keywords)
        ? d.keywords.map((k) => String(k).trim().toLowerCase()).filter(Boolean)
        : [];
      if (!matchesKeywordTrigger(text, clientMessage, keywords)) {
        const listed =
          triggerKeywords.length > 0 ? triggerKeywords.join(", ") : triggerLabel;
        appendBot(`Type one of: ${listed}`);
        return;
      }
      startFlowAfterTrigger(text);
      return;
    }

    if (awaiting.kind !== "text") return;
    const text = textDraft.trim();
    if (!text) return;
    const nodeId = awaiting.nodeId;
    const node = flowNorm.nodes.find((n) => n.id === nodeId);

    if (node?.type === "questionYesNo") {
      const parsed = parseYesNoText(text);
      if (parsed === null) {
        appendBot("Sorry, I didn't catch that — please reply Yes or No.");
        return;
      }
      appendUser(text);
      setTextDraft("");
      advanceYesNo(nodeId, parsed);
      return;
    }

    const d = node?.data as QuestionFreeTextNodeData | undefined;
    if (d) {
      const validationType = d.validationType ?? "none";
      if (!isValidFreeTextAnswer(text, validationType)) {
        appendBot(freeTextValidationMessage(validationType));
        return;
      }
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
    const choices = d?.choices ?? [];
    const index = choices.findIndex((c) => {
      const lab = typeof c === "string" ? c : (c.label ?? c.value ?? "");
      return lab === choice;
    });
    const handle =
      index >= 0 ? choiceHandleId(index) : slugifyVariableFromLabel(choice);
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

    if (awaiting.kind === "keywordIntro") {
      return (
        <>
          {showGreeting ? (
            <div className={chatStyles.actionDockGreeting}>
              <p className={chatStyles.actionDockLabel}>Greeting</p>
              <div className={chatStyles.dockBubble} dir="auto">
                {greetingText}
              </div>
            </div>
          ) : null}
          <p className={chatStyles.dockHint}>Type a keyword to start a flow</p>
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
    lines.length === 0 && (awaiting.kind === "intro" || awaiting.kind === "keywordIntro") ? (
      <p className={chatStyles.transcriptEmpty}>Your conversation with Vitas will appear here.</p>
    ) : (
      lines.map((l, i) => (
        <FlowChatBubble key={i} role={l.role} dir="auto">
          {l.text}
        </FlowChatBubble>
      ))
    );

  const composerLocked = awaiting.kind !== "text" && awaiting.kind !== "keywordIntro";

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
