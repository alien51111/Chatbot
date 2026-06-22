"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import chatStyles from "./flowChatUi.module.css";
import { FlowChatChoiceButton, FlowChatModal, FlowChatShell } from "./flowChatUi";
import FlowTestPanel from "./FlowTestPanel";
import type { FlowDocument, GreetingMessage, TriggerNodeData } from "../types/flowTypes";
import { DEFAULT_GREETING_TEXT, getTriggerClientMessage } from "../types/flowTypes";

/** Mirrors FlowRouterService.findMatchingFlow / FlowTestPanel keywordMatch rules. */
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

export default function FlowsClientPreview({
  activeFlows,
  platformGreeting,
  onClose,
}: {
  activeFlows: FlowDocument[];
  platformGreeting: GreetingMessage;
  onClose: () => void;
}) {
  const [pickedFlow, setPickedFlow] = useState<FlowDocument | null>(null);
  const [pickedLabel, setPickedLabel] = useState("");
  const [textDraft, setTextDraft] = useState("");
  const [keywordFeedback, setKeywordFeedback] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  const greetingText = (platformGreeting.text || DEFAULT_GREETING_TEXT).trim();
  const showGreeting = platformGreeting.enabled && greetingText.length > 0;

  const choices = useMemo(
    () =>
      activeFlows.map((f) => {
        const trig = f.nodes.find((n) => n.type === "trigger");
        const triggerData = trig?.data as TriggerNodeData | undefined;
        const keywords = Array.isArray(triggerData?.keywords)
          ? triggerData.keywords.map((k) => String(k).trim()).filter(Boolean)
          : [];
        return {
          id: f.id,
          flow: f,
          label: getTriggerClientMessage(f.nodes) || f.name,
          triggerType: triggerData?.triggerType ?? "keyword",
          clientMessage: String(triggerData?.clientMessage ?? "").trim().toLowerCase(),
          keywords: keywords.map((k) => k.toLowerCase()),
        };
      }),
    [activeFlows],
  );

  const menuChoices = choices.filter((c) => c.triggerType === "channel_open");
  const keywordChoices = choices.filter((c) => c.triggerType !== "channel_open");
  const composerLocked = keywordChoices.length === 0;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const pickFlow = (flow: FlowDocument, label: string) => {
    setPickedLabel(label);
    setPickedFlow(flow);
  };

  const onKeywordSubmit = () => {
    const text = textDraft.trim();
    if (!text) return;
    const match = keywordChoices.find((c) =>
      matchesKeywordTrigger(text, c.clientMessage, c.keywords),
    );
    if (match) {
      setKeywordFeedback(null);
      setTextDraft("");
      pickFlow(match.flow, text);
      return;
    }
    setKeywordFeedback("No flow matched that keyword");
    setTextDraft("");
  };

  if (pickedFlow) {
    return (
      <FlowChatModal onBackdropClick={onClose} ariaLabelledBy="flows-client-preview-title">
        <FlowTestPanel
          flow={pickedFlow}
          platformGreeting={platformGreeting}
          onClose={onClose}
          layout="modal"
          autoStartFromMenu
          menuPickLabel={pickedLabel}
          onBackToMenu={() => setPickedFlow(null)}
        />
      </FlowChatModal>
    );
  }

  const actionDock = (
    <>
      {showGreeting ? (
        <div className={chatStyles.actionDockGreeting}>
          <p className={chatStyles.actionDockLabel}>Greeting</p>
          <div className={chatStyles.dockBubble} dir="auto">
            {greetingText}
          </div>
        </div>
      ) : (
        <p className={chatStyles.dockHint}>Greeting is off — clients only see menu options below.</p>
      )}
      {choices.length === 0 ? (
        <p className={chatStyles.dockHint}>No active flows. Turn on a flow to show it to clients.</p>
      ) : (
        <>
          {menuChoices.length > 0 ? (
            <div className={chatStyles.choicesStack}>
              <p className={chatStyles.actionDockLabel}>
                {menuChoices.length === 1 ? "Menu option" : "Menu options — tap to test"}
              </p>
              {menuChoices.map((c) => (
                <FlowChatChoiceButton key={c.id} onClick={() => pickFlow(c.flow, c.label)}>
                  {c.label}
                </FlowChatChoiceButton>
              ))}
            </div>
          ) : null}
          {keywordChoices.length > 0 ? (
            <p className={chatStyles.dockHint}>Type a keyword to start a flow</p>
          ) : null}
        </>
      )}
    </>
  );

  return (
    <FlowChatModal onBackdropClick={onClose} ariaLabelledBy="flows-client-preview-title">
      <FlowChatShell
        layout="modal"
        toolbarTitle="Client menu preview"
        toolbarSub="Tap a flow to test it as a client would"
        onClose={onClose}
        closeLabel="Close"
        transcript={
          <>
            {keywordFeedback ? (
              <p className={chatStyles.systemBanner}>{keywordFeedback}</p>
            ) : (
              <p className={chatStyles.transcriptEmpty}>
                Tap a menu option below to start that flow. The conversation will appear here.
              </p>
            )}
            <div ref={endRef} className={chatStyles.transcriptEnd} />
          </>
        }
        actionDock={actionDock}
        composerLocked={composerLocked}
        composerValue={textDraft}
        onComposerChange={(value) => {
          setTextDraft(value);
          if (keywordFeedback) setKeywordFeedback(null);
        }}
        onComposerSend={onKeywordSubmit}
        composerPlaceholder={composerLocked ? "Reply to Vitas…" : "Type your answer…"}
      />
    </FlowChatModal>
  );
}
