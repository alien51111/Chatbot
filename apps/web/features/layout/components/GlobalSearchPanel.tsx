"use client";

import { useLanguage } from "@/lib/i18n/LanguageContext";
import type { GlobalSearchGroup, GlobalSearchResult } from "../hooks/useGlobalSearch";
import styles from "./GlobalSearchPanel.module.css";

type GlobalSearchPanelProps = {
  groups: GlobalSearchGroup[];
  flatResults: GlobalSearchResult[];
  isLoading: boolean;
  isEmpty: boolean;
  hasQuery: boolean;
  debouncedQuery: string;
  activeIndex: number;
  onSelect: (result: GlobalSearchResult) => void;
  onActiveIndexChange: (index: number) => void;
};

function LoadingSkeleton() {
  return (
    <div className={styles.skeleton} aria-hidden>
      <div className={`${styles.skeletonLine} ${styles.skeletonLineWide}`} />
      <div className={`${styles.skeletonLine} ${styles.skeletonLineNarrow}`} />
      <div className={`${styles.skeletonLine} ${styles.skeletonLineWide}`} />
    </div>
  );
}

export default function GlobalSearchPanel({
  groups,
  flatResults,
  isLoading,
  isEmpty,
  hasQuery,
  debouncedQuery,
  activeIndex,
  onSelect,
  onActiveIndexChange,
}: GlobalSearchPanelProps) {
  const { t } = useLanguage();

  if (!hasQuery) {
    return (
      <div className={styles.panel} id="global-search-panel" role="listbox" aria-label={t("header.search")}>
        <p className={styles.hint}>{t("header.searchMinChars")}</p>
      </div>
    );
  }

  if (isLoading && flatResults.length === 0) {
    return (
      <div className={styles.panel} id="global-search-panel" role="listbox" aria-label={t("header.search")}>
        <LoadingSkeleton />
      </div>
    );
  }

  if (isEmpty) {
    return (
      <div className={styles.panel} id="global-search-panel" role="listbox" aria-label={t("header.search")}>
        <p className={styles.empty}>{t("header.searchNoResults", { query: debouncedQuery })}</p>
      </div>
    );
  }

  let runningIndex = -1;

  return (
    <div className={styles.panel} id="global-search-panel" role="listbox" aria-label={t("header.search")}>
      <div className={styles.list}>
        {groups.map((group) => (
          <div key={group.key} className={styles.group}>
            <div className={styles.groupLabel}>{t(group.labelKey)}</div>
            {group.results.map((result) => {
              runningIndex += 1;
              const itemIndex = runningIndex;
              const isActive = itemIndex === activeIndex;

              return (
                <button
                  key={result.id}
                  type="button"
                  role="option"
                  aria-selected={isActive}
                  className={`${styles.item} ${isActive ? styles.itemActive : ""}`}
                  onMouseEnter={() => onActiveIndexChange(itemIndex)}
                  onClick={() => onSelect(result)}
                >
                  <div className={styles.itemContent}>
                    <span className={styles.itemTitle}>{result.title}</span>
                    {result.subtitle ? <span className={styles.itemSubtitle}>{result.subtitle}</span> : null}
                  </div>
                  {result.badge ? <span className={styles.badge}>{result.badge}</span> : null}
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
