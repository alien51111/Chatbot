"use client";

import React, {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import FlowCanvas from "@/features/automated-flows/components/FlowCanvas";
import FlowsClientPreview from "@/features/automated-flows/components/FlowsClientPreview";
import FlowTestPanel from "@/features/automated-flows/components/FlowTestPanel";
import styles from "./AutomatedFlowsPage.module.css";
import { PencilIcon, PlusIcon, SearchIcon, MoreIcon, MenuIcon } from "@/components/icons";
import { InfoHint } from "@/components/InfoHint";
import { useIsNarrowMobile } from "@/hooks/useIsNarrowMobile";
import type { FlowDocument, GreetingMessage } from "@/features/automated-flows/types/flowTypes";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import {
  DEFAULT_GREETING_TEXT,
  defaultGreetingMessage,
  formatEditedNow,
  migrateLegacyFlowDocument,
  normalizeFlowNode,
  getTriggerClientMessage,
  rfNode,
  uid,
  serializeFlow,
  validateFlowGraph,
} from "@/features/automated-flows/types/flowTypes";
import {
  mapApiFlowToDocument,
  useCreateFlowMutation,
  useDeleteFlowMutation,
  useFlowsQuery,
  usePublishFlowMutation,
  useSaveFlowDraftMutation,
  useUpdateFlowMutation,
  isFlowsApiEnabled,
} from "@/features/automated-flows/services/flowsApi";
import { useCanEditAutomatedFlows } from "@/features/auth/hooks/useFeatureAccess";
import { QueryBoundary } from "@/features/layout";
import { usePageQuery } from "@/lib/hooks/usePageQuery";
import { getApiErrorMessage } from "@/services/api/client";

function blankFlow(name = "Untitled flow"): FlowDocument {
  const t = rfNode("trigger", { x: 160, y: 96 });
  return {
    id: uid("flow"),
    name,
    description: "Describe what this flow does for your team.",
    active: false,
    priority: 0,
    lastEdited: formatEditedNow(),
    greeting: { enabled: false, text: DEFAULT_GREETING_TEXT },
    nodes: [t],
    edges: [],
  };
}

const DELETE_UNDO_SECONDS = 5;

type FlowContextMenuState = {
  flowId: string;
  x: number;
  y: number;
};

type PendingFlowDelete = {
  flow: FlowDocument;
  insertIndex: number;
  secondsLeft: number;
};

function syncFlowsGreeting(flows: FlowDocument[], greeting: GreetingMessage): FlowDocument[] {
  return flows.map((f) => ({ ...f, greeting: { ...greeting } }));
}

function hydrateDoc(rawDoc: FlowDocument): FlowDocument {
  const migrated = migrateLegacyFlowDocument(rawDoc);
  const base = migrated ?? rawDoc;
  return {
    ...base,
    priority: Number.isFinite(Number(base.priority)) ? Number(base.priority) : 0,
    greeting: base.greeting ?? { enabled: false, text: DEFAULT_GREETING_TEXT },
    nodes: base.nodes.map((n) => normalizeFlowNode(n)),
  };
}

export default function AutomatedFlowsPage() {
  const { t } = useLanguage();
  const canEdit = useCanEditAutomatedFlows();
  const apiEnabled = isFlowsApiEnabled();
  const isMobile = useIsNarrowMobile();

  const flowsQuery = useFlowsQuery();
  const pageQuery = usePageQuery(flowsQuery, {
    isEmpty: () => false,
    errorFallback: t("flows.error.loadFailed"),
  });
  const createFlowMutation = useCreateFlowMutation();
  const updateFlowMutation = useUpdateFlowMutation();
  const deleteFlowMutation = useDeleteFlowMutation();
  const saveFlowDraftMutation = useSaveFlowDraftMutation();
  const publishFlowMutation = usePublishFlowMutation();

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
  const [clientPreviewOpen, setClientPreviewOpen] = useState(false);
  const [platformGreeting, setPlatformGreeting] = useState<GreetingMessage>(defaultGreetingMessage);
  const [greetingDraft, setGreetingDraft] = useState(DEFAULT_GREETING_TEXT);
  const [contextMenu, setContextMenu] = useState<FlowContextMenuState | null>(null);
  const [pendingDelete, setPendingDelete] = useState<PendingFlowDelete | null>(null);
  const [activatingFlowId, setActivatingFlowId] = useState<string | null>(null);
  const [flowsDrawerOpen, setFlowsDrawerOpen] = useState(false);
  const contextMenuRef = useRef<HTMLDivElement | null>(null);
  const selectedIdRef = useRef<string | null>(null);
  const platformGreetingRef = useRef(platformGreeting);
  const createRequestedRef = useRef(false);
  const hydratedFromQueryRef = useRef(false);
  /** Flow IDs removed locally — kept out of server sync until delete is committed or undone. */
  const pendingDeleteIdsRef = useRef<Set<string>>(new Set());
  const pendingDeleteRef = useRef<PendingFlowDelete | null>(null);

  platformGreetingRef.current = platformGreeting;
  selectedIdRef.current = selectedId;

  useEffect(() => {
    if (!apiEnabled || !flowsQuery.data) return;

    const { documents, greeting } = flowsQuery.data;
    const hydrated = documents.map((doc) => hydrateDoc(doc));

    setPlatformGreeting(greeting);
    setGreetingDraft(greeting.text || DEFAULT_GREETING_TEXT);

    setFlows((current) => {
      if (!hydratedFromQueryRef.current) {
        hydratedFromQueryRef.current = true;
        return syncFlowsGreeting(hydrated, greeting);
      }

      const serverById = new Map(hydrated.map((doc) => [doc.id, doc]));
      const merged = current
        .filter((local) => serverById.has(local.id) || !apiEnabled)
        .map((local) => {
          if (local.id === selectedIdRef.current) return local;
          return serverById.get(local.id) ?? local;
        });

      for (const doc of hydrated) {
        if (pendingDeleteIdsRef.current.has(doc.id)) continue;
        if (!merged.some((local) => local.id === doc.id)) {
          merged.push(doc);
        }
      }

      return syncFlowsGreeting(merged, greeting);
    });

    setSelectedId((current) => {
      if (current && hydrated.some((f) => f.id === current)) return current;
      return hydrated[0]?.id ?? null;
    });
  }, [apiEnabled, flowsQuery.data]);

  useEffect(() => {
    if (!apiEnabled || !flowsQuery.isSuccess || createRequestedRef.current) return;
    if ((flowsQuery.data?.flows.length ?? 0) > 0) return;

    createRequestedRef.current = true;
    createFlowMutation.mutate("New Lead Qualification", {
      onError: (error) => {
        createRequestedRef.current = false;
        setConnectMsg(getApiErrorMessage(error, t("flows.error.createFailed")));
      },
    });
  }, [apiEnabled, flowsQuery.isSuccess, flowsQuery.data?.flows.length, createFlowMutation, t]);

  const patchFlow = useCallback(
    (flowId: string, updater: (f: FlowDocument) => FlowDocument) => {
      setFlows((prev) =>
        prev.map((f) =>
          f.id === flowId ? updater({ ...f, lastEdited: formatEditedNow() }) : f,
        ),
      );
    },
    [],
  );

  const replaceFlows = useCallback((next: FlowDocument[]) => {
    setFlows(syncFlowsGreeting(next, platformGreetingRef.current));
  }, []);

  const updatePlatformGreeting = useCallback((patch: Partial<GreetingMessage>) => {
    setPlatformGreeting((prev) => {
      const next = { ...prev, ...patch };
      setFlows((flowList) => syncFlowsGreeting(flowList, next));
      return next;
    });
  }, []);

  useEffect(() => {
    if (!connectMsg) return;
    const t = window.setTimeout(() => setConnectMsg(null), 4000);
    return () => window.clearTimeout(t);
  }, [connectMsg]);

  useEffect(() => {
    if (!contextMenu) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setContextMenu(null);
    };
    const onPointer = (e: Event) => {
      if (contextMenuRef.current?.contains(e.target as Node)) return;
      setContextMenu(null);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onPointer);
    window.addEventListener("scroll", onPointer, true);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mousedown", onPointer);
      window.removeEventListener("scroll", onPointer, true);
    };
  }, [contextMenu]);

  useEffect(() => {
    pendingDeleteRef.current = pendingDelete;
  }, [pendingDelete]);

  const commitFlowDelete = useCallback(
    (flowId: string) => {
      if (!apiEnabled) {
        pendingDeleteIdsRef.current.delete(flowId);
        return;
      }

      void deleteFlowMutation
        .mutateAsync(flowId)
        .then(() => {
          pendingDeleteIdsRef.current.delete(flowId);
        })
        .catch((error) => {
          pendingDeleteIdsRef.current.delete(flowId);
          setConnectMsg(getApiErrorMessage(error, t("flows.error.deleteFailed")));
          void flowsQuery.refetch();
        });
    },
    [apiEnabled, deleteFlowMutation, flowsQuery, t],
  );

  useEffect(() => {
    if (!pendingDelete) return;
    if (pendingDelete.secondsLeft <= 0) {
      commitFlowDelete(pendingDelete.flow.id);
      setPendingDelete(null);
      return;
    }
    const timer = window.setTimeout(() => {
      setPendingDelete((prev) => (prev ? { ...prev, secondsLeft: prev.secondsLeft - 1 } : null));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [pendingDelete, commitFlowDelete]);

  const selected = useMemo(() => flows.find((f) => f.id === selectedId) ?? null, [flows, selectedId]);
  const deferredSelectedId = useDeferredValue(selectedId);
  const canvasFlow = useMemo(
    () => flows.find((f) => f.id === deferredSelectedId) ?? null,
    [flows, deferredSelectedId],
  );

  const activeFlows = useMemo(() => flows.filter((f) => f.active), [flows]);

  const selectFlow = useCallback((id: string) => {
    if (id === selectedIdRef.current) return;
    setListEditingId(null);
    setHeaderEditing(false);
    setTestPanelOpen(false);
    setSelectedId(id);
    setFlowsDrawerOpen(false);
  }, []);

  const isCanvasSwitching = selectedId !== deferredSelectedId;

  const handleNodesChange = useCallback(
    (nodes: FlowDocument["nodes"]) => {
      const id = selectedIdRef.current;
      if (!id) return;
      patchFlow(id, (f) => ({
        ...f,
        nodes: nodes.map((n) => normalizeFlowNode(n)),
      }));
    },
    [patchFlow],
  );

  const handleEdgesChange = useCallback(
    (edges: FlowDocument["edges"]) => {
      const id = selectedIdRef.current;
      if (!id) return;
      patchFlow(id, (f) => ({ ...f, edges }));
    },
    [patchFlow],
  );

  const flowForTest = useMemo(
    () => (selected ? { ...selected, greeting: platformGreeting } : null),
    [selected, platformGreeting],
  );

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
    const name = listDraftName.trim();
    const description = listDraftDesc;
    patchFlow(listEditingId, (f) => ({
      ...f,
      name: name || f.name,
      description,
    }));
    if (apiEnabled) {
      void updateFlowMutation.mutateAsync({
        flowId: listEditingId,
        payload: { name: name || undefined, description },
      }).catch((error) => {
        setConnectMsg(getApiErrorMessage(error, t("flows.error.saveFailed")));
      });
    }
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
    const name = headerDraftName.trim();
    const description = headerDraftDesc;
    patchFlow(selectedId, (f) => ({
      ...f,
      name: name || f.name,
      description,
    }));
    if (apiEnabled) {
      void updateFlowMutation.mutateAsync({
        flowId: selectedId,
        payload: { name: name || undefined, description },
      }).catch((error) => {
        setConnectMsg(getApiErrorMessage(error, t("flows.error.saveFailed")));
      });
    }
    setHeaderEditing(false);
  };

  const addFlow = () => {
    if (apiEnabled) {
      createFlowMutation.mutate("Untitled flow", {
        onSuccess: (created) => {
          const doc = mapApiFlowToDocument(created, platformGreetingRef.current);
          setFlows((prev) => syncFlowsGreeting([doc, ...prev], platformGreetingRef.current));
          selectFlow(doc.id);
        },
        onError: (error) => {
          setConnectMsg(getApiErrorMessage(error, t("flows.error.createFailed")));
        },
      });
      return;
    }

    const next = { ...blankFlow(), greeting: { ...platformGreetingRef.current } };
    const trig = next.nodes.find((n) => n.type === "trigger");
    if (trig) {
      const d = trig.data as { clientMessage?: string };
      d.clientMessage = next.name;
    }
    setFlows((prev) => syncFlowsGreeting([next, ...prev], platformGreetingRef.current));
    selectFlow(next.id);
  };

  const openFlowContextMenuAt = (flowId: string, x: number, y: number) => {
    const pad = 8;
    const menuW = 152;
    const menuH = 88;
    const clampedX = Math.min(x, window.innerWidth - menuW - pad);
    const clampedY = Math.min(y, window.innerHeight - menuH - pad);
    setContextMenu({ flowId, x: Math.max(pad, clampedX), y: Math.max(pad, clampedY) });
  };

  const openFlowContextMenu = (e: React.MouseEvent, flowId: string) => {
    e.preventDefault();
    e.stopPropagation();
    openFlowContextMenuAt(flowId, e.clientX, e.clientY);
  };

  const openFlowContextMenuFromButton = (e: React.MouseEvent<HTMLButtonElement>, flowId: string) => {
    e.preventDefault();
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    openFlowContextMenuAt(flowId, rect.left, rect.bottom + 4);
  };

  const contextMenuFlow = contextMenu ? flows.find((f) => f.id === contextMenu.flowId) : null;

  const handleContextEdit = () => {
    if (!contextMenuFlow) return;
    setContextMenu(null);
    selectFlow(contextMenuFlow.id);
    beginListEdit(contextMenuFlow);
  };

  const handleContextDelete = () => {
    if (!contextMenuFlow) return;
    setContextMenu(null);
    setListEditingId(null);
    setHeaderEditing(false);
    setTestPanelOpen(false);

    const priorPending = pendingDeleteRef.current;
    if (priorPending) {
      commitFlowDelete(priorPending.flow.id);
      setPendingDelete(null);
    }

    const insertIndex = flows.findIndex((f) => f.id === contextMenuFlow.id);
    if (insertIndex < 0) return;

    pendingDeleteIdsRef.current.add(contextMenuFlow.id);

    const next = flows.filter((f) => f.id !== contextMenuFlow.id);
    replaceFlows(next);

    if (selectedId === contextMenuFlow.id) {
      const fallback = next[Math.min(insertIndex, next.length - 1)] ?? next[0];
      setSelectedId(fallback?.id ?? null);
    }

    setPendingDelete({
      flow: contextMenuFlow,
      insertIndex,
      secondsLeft: DELETE_UNDO_SECONDS,
    });
  };

  const undoFlowDelete = () => {
    if (!pendingDelete) return;
    pendingDeleteIdsRef.current.delete(pendingDelete.flow.id);
    setFlows((prev) => {
      if (prev.some((f) => f.id === pendingDelete.flow.id)) {
        return prev;
      }
      const next = [...prev];
      const at = Math.min(Math.max(0, pendingDelete.insertIndex), next.length);
      next.splice(at, 0, pendingDelete.flow);
      return syncFlowsGreeting(next, platformGreetingRef.current);
    });
    setSelectedId(pendingDelete.flow.id);
    setPendingDelete(null);
  };

  const toggleFlowActive = useCallback(
    async (flowId: string, active: boolean) => {
      if (activatingFlowId) return;
      const flow = flows.find((f) => f.id === flowId);
      if (!flow) return;

      patchFlow(flowId, (f) => ({ ...f, active }));

      if (!apiEnabled) return;

      setActivatingFlowId(flowId);
      try {
        if (active) {
          const validation = validateFlowGraph(flow.nodes, flow.edges);
          if (validation) {
            patchFlow(flowId, (f) => ({ ...f, active: false }));
            setConnectMsg(validation);
            return;
          }

          const serialized = serializeFlow(
            flow.id,
            flow.name,
            true,
            platformGreeting,
            flow.nodes,
            flow.edges,
          );
          await saveFlowDraftMutation.mutateAsync({ flowId, payload: serialized });
          await publishFlowMutation.mutateAsync(flowId);
        } else {
          await updateFlowMutation.mutateAsync({ flowId, payload: { isActive: false } });
        }
      } catch (error) {
        patchFlow(flowId, (f) => ({ ...f, active: !active }));
        setConnectMsg(
          getApiErrorMessage(
            error,
            active ? t("flows.error.activateFailed") : t("flows.error.saveFailed"),
          ),
        );
      } finally {
        setActivatingFlowId(null);
      }
    },
    [
      activatingFlowId,
      apiEnabled,
      flows,
      patchFlow,
      platformGreeting,
      publishFlowMutation,
      saveFlowDraftMutation,
      t,
      updateFlowMutation,
    ],
  );

  const saveFlow = async () => {
    if (!selectedId || !selected) return;
    const validation = validateFlowGraph(selected.nodes, selected.edges);
    if (validation) {
      setConnectMsg(validation);
      return;
    }

    const serialized = serializeFlow(
      selected.id,
      selected.name,
      selected.active,
      platformGreeting,
      selected.nodes,
      selected.edges,
    );

    if (apiEnabled) {
      try {
        await saveFlowDraftMutation.mutateAsync({ flowId: selectedId, payload: serialized });
        await updateFlowMutation.mutateAsync({
          flowId: selectedId,
          payload: { priority: selected.priority },
        });
        if (selected.active) {
          await publishFlowMutation.mutateAsync(selectedId);
        }
      } catch (error) {
        setConnectMsg(getApiErrorMessage(error, t("flows.error.saveFailed")));
        return;
      }
    }

    patchFlow(selectedId, (f) => ({ ...f }));
    setSavedFlash(true);
    window.setTimeout(() => setSavedFlash(false), 1800);
  };

  return (
    <div className={styles.pageRoot} id="automated-flows-page">
      <QueryBoundary
        isLoading={apiEnabled ? pageQuery.isLoading : false}
        isError={apiEnabled ? pageQuery.isError : false}
        errorMessage={pageQuery.errorMessage}
        isEmpty={false}
        skeletonRows={12}
        skeletonShowHeader
      >
      <div className={styles.workspace}>
        {isMobile && flowsDrawerOpen ? (
          <button
            type="button"
            className={styles.flowsDrawerBackdrop}
            aria-label="Close flows menu"
            onClick={() => setFlowsDrawerOpen(false)}
          />
        ) : null}
        <aside
          className={`${styles.flowsPane} ${isMobile && flowsDrawerOpen ? styles.flowsPaneOpen : ""}`}
          aria-label={t("flows.listAria")}
        >
          <div className={styles.flowsPaneHead}>
            <h1 className={styles.flowsTitle}>{t("flows.title")}</h1>
            <div className={styles.flowsPaneActions}>
              <button
                type="button"
                className={styles.testFlowsBtn}
                onClick={() => setClientPreviewOpen(true)}
              >
                {t("flows.testFlows")}
              </button>
              {canEdit ? (
              <button type="button" className={styles.newFlowBtn} onClick={addFlow}>
                <PlusIcon size={16} color="#1a1a1a" /> {t("flows.newFlow")}
              </button>
              ) : null}
            </div>
          </div>

          {flows.length > 0 ? (
            <article
              className={`${styles.greetingCard} ${platformGreeting.enabled ? styles.greetingCardOn : styles.greetingCardOff}`}
              aria-labelledby="greeting-heading"
            >
              <div className={styles.greetingHead}>
                <h2 id="greeting-heading" className={styles.greetingTitle}>
                  <span className={styles.greetingTitleRow}>
                    {t("flows.greetingMessage")}
                    <InfoHint
                      hint={t("flows.greetingHint")}
                      label={t("flows.greetingMessage")}
                      placement="end"
                    />
                  </span>
                </h2>
                <label className={styles.switch}>
                  <input
                    type="checkbox"
                    checked={platformGreeting.enabled}
                    disabled={!canEdit}
                    onChange={(e) => {
                      if (!canEdit) return;
                      const on = e.target.checked;
                      if (on && !greetingDraft.trim()) {
                        setGreetingDraft(DEFAULT_GREETING_TEXT);
                        updatePlatformGreeting({ enabled: true, text: DEFAULT_GREETING_TEXT });
                      } else {
                        updatePlatformGreeting({ enabled: on });
                      }
                    }}
                  />
                  <span className={styles.switchSlider} />
                </label>
              </div>
              {!platformGreeting.enabled ? (
                <>
                  <p className={styles.greetingMuted}>{t("flows.greetingDisabled")}</p>
                  <textarea
                    dir="auto"
                    className={styles.greetingTaDisabledField}
                    readOnly
                    tabIndex={-1}
                    value={platformGreeting.text || DEFAULT_GREETING_TEXT}
                    rows={3}
                  />
                </>
              ) : (
                <>
                  <textarea
                    dir="auto"
                    className={styles.greetingTa}
                    value={greetingDraft}
                    readOnly={!canEdit}
                    onChange={(e) => setGreetingDraft(e.target.value)}
                    placeholder={DEFAULT_GREETING_TEXT}
                    rows={3}
                  />
                  <div className={styles.greetingSaveRow}>
                    {canEdit ? (
                    <button
                      type="button"
                      className={styles.greetingSave}
                      onClick={() => updatePlatformGreeting({ text: greetingDraft.trim() || DEFAULT_GREETING_TEXT })}
                    >
                      {t("flows.save")}
                    </button>
                    ) : null}
                  </div>
                </>
              )}
              <div className={styles.greetingChoicesBlock}>
                <p className={styles.greetingChoicesLabel}>{t("flows.clientChoices")}</p>
                {activeFlows.length === 0 ? (
                  <p className={styles.greetingChoicesEmpty}>{t("flows.noActiveFlows")}</p>
                ) : (
                  <ul className={styles.greetingChoicesList}>
                    {activeFlows.map((f) => (
                      <li key={f.id}>
                        <button
                          type="button"
                          className={`${styles.greetingChoiceChip} ${f.id === selectedId ? styles.greetingChoiceChipSelected : ""}`}
                          onClick={() => selectFlow(f.id)}
                        >
                          {getTriggerClientMessage(f.nodes) || f.name}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </article>
          ) : null}

          <label className={styles.searchBox}>
            <SearchIcon size={16} />
            <input
              type="search"
              placeholder={t("flows.searchPlaceholder")}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className={styles.searchInput}
            />
          </label>

          <div className={styles.flowList}>
            {filteredFlows.map((f) => (
              <article
                key={f.id}
                role="button"
                tabIndex={listEditingId === f.id ? -1 : 0}
                className={`${styles.flowRow} ${styles.flowRowClickable} ${f.id === selectedId ? styles.flowRowSelected : ""}`}
                onClick={() => {
                  if (listEditingId === f.id) return;
                  selectFlow(f.id);
                }}
                onKeyDown={(e) => {
                  if (listEditingId === f.id) return;
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    selectFlow(f.id);
                  }
                }}
                onContextMenu={(e) => {
                  if (!canEdit) return;
                  openFlowContextMenu(e, f.id);
                }}
              >
                {listEditingId === f.id && canEdit ? (
                  <div className={styles.flowRowEdit}>
                    <input
                      className={styles.flowRowInput}
                      value={listDraftName}
                      onChange={(e) => setListDraftName(e.target.value)}
                      aria-label={t("flows.flowNameAria")}
                    />
                    <textarea
                      className={styles.flowRowTextarea}
                      value={listDraftDesc}
                      onChange={(e) => setListDraftDesc(e.target.value)}
                      rows={2}
                      aria-label={t("flows.flowDescAria")}
                    />
                    <div className={styles.flowRowEditActions}>
                      <button type="button" className={styles.flowRowSave} onClick={commitListEdit}>
                        {t("flows.save")}
                      </button>
                      <button type="button" className={styles.flowRowCancel} onClick={() => setListEditingId(null)}>
                        {t("flows.cancel")}
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className={styles.flowRowTop}>
                      <span className={styles.flowRowName}>{f.name}</span>
                      <div
                        className={styles.flowRowTopRight}
                        onClick={(e) => e.stopPropagation()}
                        onKeyDown={(e) => e.stopPropagation()}
                      >
                        {canEdit ? (
                        <>
                          <button
                            type="button"
                            className={styles.flowRowOverflowBtn}
                            aria-label={t("chat.moreActions")}
                            onClick={(e) => openFlowContextMenuFromButton(e, f.id)}
                          >
                            <MoreIcon size={14} />
                          </button>
                          <button
                            type="button"
                            className={styles.flowRowPencil}
                            aria-label={t("flows.editFlowMetaAria")}
                            onClick={(e) => {
                              e.stopPropagation();
                              beginListEdit(f);
                            }}
                          >
                            <PencilIcon size={14} />
                          </button>
                        </>
                        ) : null}
                        {canEdit ? (
                        <label className={styles.switch} onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            checked={f.active}
                            disabled={activatingFlowId === f.id}
                            onChange={(e) => void toggleFlowActive(f.id, e.target.checked)}
                          />
                          <span className={styles.switchSlider} />
                        </label>
                        ) : (
                        <span className={f.active ? styles.statusPillOn : styles.statusPillOff}>
                          {f.active ? t("flows.active") : t("flows.inactive")}
                        </span>
                        )}
                      </div>
                    </div>
                    <p className={styles.flowRowDesc}>{f.description}</p>
                    <p className={styles.flowRowMeta}>{t("flows.lastEdited", { date: f.lastEdited })}</p>
                  </>
                )}
              </article>
            ))}
          </div>
        </aside>

        <section className={styles.builderPane} aria-label={t("flows.builderAria")}>
          {selected ? (
            <>
              <header className={styles.builderHeader}>
                <div className={styles.builderHeaderMain}>
                  {headerEditing && canEdit ? (
                    <div className={styles.headerEdit}>
                      <input
                        className={styles.headerNameInput}
                        value={headerDraftName}
                        onChange={(e) => setHeaderDraftName(e.target.value)}
                        aria-label={t("flows.flowNameAria")}
                      />
                      <textarea
                        className={styles.headerDescInput}
                        value={headerDraftDesc}
                        onChange={(e) => setHeaderDraftDesc(e.target.value)}
                        rows={2}
                        aria-label={t("flows.flowDescAria")}
                      />
                      <div className={styles.headerEditActions}>
                        <button type="button" className={styles.headerSave} onClick={commitHeaderEdit}>
                          {t("flows.done")}
                        </button>
                        <button type="button" className={styles.headerCancel} onClick={() => setHeaderEditing(false)}>
                          {t("flows.cancel")}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className={styles.builderTitleBlock}>
                      <div className={styles.builderTitleLine}>
                        <h2 className={styles.builderFlowName}>{selected.name}</h2>
                        <span className={selected.active ? styles.statusPillOn : styles.statusPillOff}>
                          {selected.active ? t("flows.active") : t("flows.inactive")}
                        </span>
                        {canEdit ? (
                        <button
                          type="button"
                          className={styles.headerPencil}
                          onClick={beginHeaderEdit}
                          aria-label={t("flows.editDetailsAria")}
                        >
                          <PencilIcon size={15} />
                        </button>
                        ) : null}
                      </div>
                      <p className={styles.builderFlowDesc}>{selected.description}</p>
                      {canEdit ? (
                        <label className={styles.priorityField}>
                          <span className={styles.priorityLabel}>{t("flows.priority")}</span>
                          <input
                            type="number"
                            min={0}
                            step={1}
                            className={styles.priorityInput}
                            value={selected.priority}
                            onChange={(e) => {
                              const next = Math.max(0, Math.floor(Number(e.target.value) || 0));
                              patchFlow(selected.id, (f) => ({ ...f, priority: next }));
                            }}
                            aria-label={t("flows.priorityAria")}
                          />
                        </label>
                      ) : null}
                    </div>
                  )}
                </div>
                <div className={styles.builderActions}>
                  {canEdit ? (
                  <button type="button" className={styles.btnOutline} onClick={saveFlow}>
                    {t("flows.saveFlow")}
                  </button>
                  ) : null}
                  <button
                    type="button"
                    className={styles.btnOutline}
                    onClick={() => setTestPanelOpen(true)}
                  >
                    {t("flows.testFlow")}
                  </button>
                </div>
              </header>

              {!canEdit ? (
                <p className={styles.readOnlyBanner} role="status">
                  {t("flows.readOnlyHint")}
                </p>
              ) : null}

              <div className={styles.canvasStage}>
                {isMobile ? (
                  <button
                    type="button"
                    className={styles.flowsDrawerFab}
                    aria-label={t("flows.title")}
                    aria-expanded={flowsDrawerOpen}
                    onClick={() => setFlowsDrawerOpen((open) => !open)}
                  >
                    <MenuIcon size={20} color="#1a1a1a" />
                  </button>
                ) : null}
                <div className={styles.canvasViewport}>
                  {testPanelOpen && flowForTest ? (
                    <FlowTestPanel
                      flow={flowForTest}
                      platformGreeting={platformGreeting}
                      onClose={() => setTestPanelOpen(false)}
                    />
                  ) : null}
                  <div className={styles.canvasShell}>
                    {canvasFlow ? (
                      <FlowCanvas
                        nodes={canvasFlow.nodes}
                        edges={canvasFlow.edges}
                        onNodesChange={handleNodesChange}
                        onEdgesChange={handleEdgesChange}
                        onConnectRejected={(msg) => setConnectMsg(msg)}
                        readOnly={!canEdit}
                      />
                    ) : null}
                    {isCanvasSwitching ? <div className={styles.canvasSwitchOverlay} aria-hidden /> : null}
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className={styles.emptyBuilder}>{t("flows.emptyBuilder")}</div>
          )}
        </section>
      </div>
      </QueryBoundary>

      {canEdit && contextMenu && contextMenuFlow ? (
        <div
          ref={contextMenuRef}
          className={styles.flowContextMenu}
          style={{ left: contextMenu.x, top: contextMenu.y }}
          role="menu"
          aria-label={t("flows.contextMenuAria")}
        >
          <button type="button" className={styles.flowContextMenuItem} role="menuitem" onClick={handleContextEdit}>
            {t("flows.contextEdit")}
          </button>
          <button
            type="button"
            className={`${styles.flowContextMenuItem} ${styles.flowContextMenuItemDanger}`}
            role="menuitem"
            onClick={handleContextDelete}
          >
            {t("flows.contextDelete")}
          </button>
        </div>
      ) : null}

      {clientPreviewOpen ? (
        <FlowsClientPreview
          activeFlows={activeFlows}
          platformGreeting={platformGreeting}
          onClose={() => setClientPreviewOpen(false)}
        />
      ) : null}

      <div className={styles.toasts} aria-live="polite">
        {connectMsg && <div className={styles.toast}>{connectMsg}</div>}
        {savedFlash && <div className={styles.toastOk}>{t("flows.saved")}</div>}
        {pendingDelete ? (
          <div className={styles.undoDeletePanel} role="status">
            <div className={styles.undoDeleteHead}>
              <div>
                <p className={styles.undoDeleteTitle}>{t("flows.deletedTitle")}</p>
                <p className={styles.undoDeleteName}>{pendingDelete.flow.name}</p>
              </div>
              <button type="button" className={styles.undoDeleteBtn} onClick={undoFlowDelete}>
                {t("flows.deletedUndo")}
              </button>
            </div>
            <p className={styles.undoDeleteCountdown}>
              {t("flows.deletedCountdown", { seconds: String(pendingDelete.secondsLeft) })}
            </p>
            <div className={styles.undoDeleteProgress} aria-hidden>
              <div
                className={styles.undoDeleteProgressBar}
                style={{ width: `${(pendingDelete.secondsLeft / DELETE_UNDO_SECONDS) * 100}%` }}
              />
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
