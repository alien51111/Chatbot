"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import chatStyles from "./flowChatUi.module.css";
import { FlowChatChoiceButton, FlowChatModal, FlowChatShell } from "./flowChatUi";
import FlowTestPanel from "./FlowTestPanel";
import type { FlowDocument, GreetingMessage } from "../types/flowTypes";
import { DEFAULT_GREETING_TEXT, getTriggerClientMessage } from "../types/flowTypes";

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
  const endRef = useRef<HTMLDivElement>(null);

  const greetingText = (platformGreeting.text || DEFAULT_GREETING_TEXT).trim();
  const showGreeting = platformGreeting.enabled && greetingText.length > 0;

  const choices = useMemo(
    () =>
      activeFlows.map((f) => ({
        id: f.id,
        flow: f,
        label: getTriggerClientMessage(f.nodes) || f.name,
      })),
    [activeFlows],
  );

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
        <div className={chatStyles.choicesStack}>
          <p className={chatStyles.actionDockLabel}>
            {choices.length === 1 ? "Menu option" : "Menu options — tap to test"}
          </p>
          {choices.map((c) => (
            <FlowChatChoiceButton key={c.id} onClick={() => pickFlow(c.flow, c.label)}>
              {c.label}
            </FlowChatChoiceButton>
          ))}
        </div>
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
            <p className={chatStyles.transcriptEmpty}>
              Tap a menu option below to start that flow. The conversation will appear here.
            </p>
            <div ref={endRef} className={chatStyles.transcriptEnd} />
          </>
        }
        actionDock={actionDock}
        composerLocked
        composerPlaceholder="Reply to Vitas…"
      />
    </FlowChatModal>
  );
}
