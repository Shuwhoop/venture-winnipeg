"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition
} from "react";

import {
  DEFAULT_HUB_FILTERS,
  HUB_CHECK_LABELS,
  countHubTabs,
  formatHubWhen,
  getHubChecks,
  matchesHubFilters,
  sortHubRecords,
  type HubCheckKey,
  type HubFilters,
  type HubRecord,
  type HubTab
} from "@/lib/admin/listings-hub";

import { bulkVerifyListings } from "../data-health/review/actions";
import { bulkUpdateListings, type BulkListingChange } from "./actions";
import ListingSidePanel from "./listing-side-panel";
import styles from "./listings-hub.module.css";

const TAB_LABELS: Record<HubTab, string> = {
  drafts: "Drafts",
  fix: "Needs fixing",
  published: "Published",
  hidden: "Hidden",
  all: "All"
};

const TAB_NOUNS: Record<HubTab, string> = {
  drafts: "drafts",
  fix: "to fix",
  published: "published",
  hidden: "hidden",
  all: "listings"
};

const MISSING_OPTIONS: HubCheckKey[] = [
  "photo",
  "area",
  "pin",
  "source",
  "hours",
  "link",
  "verified"
];

function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  const tag = target.tagName;
  if (target instanceof HTMLInputElement && target.type === "checkbox") {
    return false;
  }
  return (
    tag === "INPUT" ||
    tag === "TEXTAREA" ||
    tag === "SELECT" ||
    target.isContentEditable
  );
}

export default function ListingsHub({
  records,
  areas,
  initialTab,
  initialSearch
}: {
  records: HubRecord[];
  areas: string[];
  initialTab: HubTab;
  initialSearch: string;
}) {
  const router = useRouter();
  const [refreshing, startRefresh] = useTransition();
  const [filters, setFilters] = useState<HubFilters>({
    ...DEFAULT_HUB_FILTERS,
    tab: initialTab,
    search: initialSearch
  });
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const panelDirty = useRef(false);
  const setPanelDirty = useCallback((dirty: boolean) => {
    panelDirty.current = dirty;
  }, []);
  const okToLeavePanel = useCallback(
    () => !panelDirty.current || window.confirm("Discard your unsaved changes?"),
    []
  );

  const counts = useMemo(() => countHubTabs(records), [records]);
  const visible = useMemo(
    () =>
      sortHubRecords(records.filter((record) => matchesHubFilters(record, filters))),
    [records, filters]
  );
  const usedAreas = useMemo(
    () =>
      Array.from(
        new Set(
          records
            .map((record) => record.neighbourhood?.trim())
            .filter((area): area is string => Boolean(area))
        )
      ).sort((first, second) => first.localeCompare(second)),
    [records]
  );

  const openIndex = openKey ? visible.findIndex((record) => record.key === openKey) : -1;
  const openRecord =
    openIndex >= 0
      ? visible[openIndex]
      : openKey
        ? records.find((record) => record.key === openKey) ?? null
        : null;

  const selectedRecords = useMemo(
    () => records.filter((record) => selected.has(record.key)),
    [records, selected]
  );

  const updateFilter = <K extends keyof HubFilters>(key: K, value: HubFilters[K]) => {
    setFilters((current) => ({ ...current, [key]: value }));
    setSelected(new Set());
  };

  const refresh = useCallback(() => {
    startRefresh(() => router.refresh());
  }, [router]);

  const move = useCallback(
    (step: number) => {
      if (visible.length === 0 || !okToLeavePanel()) {
        return;
      }
      const start = openIndex < 0 ? (step > 0 ? -1 : visible.length) : openIndex;
      const next = Math.min(visible.length - 1, Math.max(0, start + step));
      setOpenKey(visible[next].key);
    },
    [visible, openIndex, okToLeavePanel]
  );

  const runChange = useCallback(
    async (
      items: HubRecord[],
      change: BulkListingChange,
      area?: string
    ): Promise<boolean> => {
      if (items.length === 0 || busy) {
        return false;
      }
      if (
        change === "hide" &&
        items.length > 1 &&
        !window.confirm(`Hide ${items.length} listings from the public site?`)
      ) {
        return false;
      }
      setBusy(true);
      setMessage("");
      try {
        const result = await bulkUpdateListings({
          items: items.map((item) => ({ entityType: item.entityType, id: item.id })),
          change,
          area
        });
        setMessage(result.message);
        if (result.updated > 0) {
          setSelected(new Set());
          refresh();
        }
        return result.updated > 0;
      } catch (error) {
        setMessage(error instanceof Error ? error.message : "That change did not save.");
        return false;
      } finally {
        setBusy(false);
      }
    },
    [busy, refresh]
  );

  // Same checks as the review queue's Verify button, for many at once.
  const runVerify = useCallback(
    async (items: HubRecord[]) => {
      if (items.length === 0 || busy) {
        return;
      }
      if (
        items.length > 1 &&
        !window.confirm(
          `Mark ${items.length} listings as verified? Only do this once you've checked each against its official source.`
        )
      ) {
        return;
      }
      setBusy(true);
      setMessage("");
      try {
        const result = await bulkVerifyListings({
          items: items.map((item) => ({ entityType: item.entityType, id: item.id }))
        });
        setMessage(result.message);
        if (result.updated > 0) {
          setSelected(new Set());
          refresh();
        }
      } catch (error) {
        setMessage(error instanceof Error ? error.message : "That change did not save.");
      } finally {
        setBusy(false);
      }
    },
    [busy, refresh]
  );

  // Publish or hide the open listing, then move on to the next one.
  const quickChange = useCallback(
    async (change: "publish" | "hide" | "draft") => {
      if (!openRecord || !okToLeavePanel()) {
        return;
      }
      const nextKey =
        openIndex >= 0
          ? visible[openIndex + 1]?.key ?? visible[openIndex - 1]?.key ?? null
          : null;
      const leavesTab = !matchesHubFilters(
        {
          ...openRecord,
          status: change === "publish" ? "published" : change === "hide" ? "archived" : "draft"
        },
        filters
      );
      const changed = await runChange([openRecord], change);
      if (changed && leavesTab) {
        setOpenKey(nextKey);
      }
    },
    [openRecord, openIndex, visible, filters, runChange, okToLeavePanel]
  );

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey || isTyping(event.target)) {
        return;
      }
      const key = event.key.toLowerCase();
      if (key === "j") {
        event.preventDefault();
        move(1);
      } else if (key === "k") {
        event.preventDefault();
        move(-1);
      } else if (key === "/") {
        event.preventDefault();
        searchRef.current?.focus();
      } else if (key === "escape") {
        if (okToLeavePanel()) {
          setOpenKey(null);
        }
      } else if (openRecord && key === "p") {
        event.preventDefault();
        void quickChange("publish");
      } else if (openRecord && key === "h") {
        event.preventDefault();
        void quickChange("hide");
      } else if (openRecord && key === "e") {
        event.preventDefault();
        router.push(
          `/admin/listings/${openRecord.entityType}/${openRecord.id}?returnTo=${encodeURIComponent("/admin/listings")}`
        );
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [move, openRecord, quickChange, router, okToLeavePanel]);

  const allVisibleSelected =
    visible.length > 0 && visible.every((record) => selected.has(record.key));

  const toggleAll = () => {
    setSelected(allVisibleSelected ? new Set() : new Set(visible.map((record) => record.key)));
  };

  const toggleOne = (key: string) => {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  };

  return (
    <main className={`${styles.page} ${openRecord ? styles.withPanel : ""}`}>
      <div className={styles.workspace}>
        <section className={styles.listColumn}>
          <header className={styles.header}>
            <h1>Listings</h1>
            <Link href="/admin/import" className={styles.addButton}>
              + Add listing
            </Link>
          </header>

          <div className={styles.tabs} role="tablist" aria-label="Listing status">
            {(Object.keys(TAB_LABELS) as HubTab[]).map((tab) => (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={filters.tab === tab}
                className={filters.tab === tab ? styles.tabActive : styles.tab}
                onClick={() => updateFilter("tab", tab)}
              >
                {TAB_LABELS[tab]}
                {tab !== "all" ? <span>{counts[tab]}</span> : null}
              </button>
            ))}
          </div>

          <div className={styles.filters}>
            <input
              ref={searchRef}
              type="search"
              className={styles.search}
              placeholder="Search name, address or slug  ( / )"
              value={filters.search}
              onChange={(event) => updateFilter("search", event.target.value)}
              aria-label="Search listings"
            />
            <select
              aria-label="Type"
              value={filters.type}
              onChange={(event) =>
                updateFilter("type", event.target.value as HubFilters["type"])
              }
            >
              <option value="all">Type: All</option>
              <option value="place">Places</option>
              <option value="event">Events</option>
            </select>
            <select
              aria-label="Area"
              value={filters.area}
              onChange={(event) => updateFilter("area", event.target.value)}
            >
              <option value="all">Area: All</option>
              <option value="none">No area yet</option>
              {usedAreas.map((area) => (
                <option key={area} value={area}>
                  {area}
                </option>
              ))}
            </select>
            <select
              aria-label="Missing"
              value={filters.missing}
              onChange={(event) =>
                updateFilter("missing", event.target.value as HubFilters["missing"])
              }
            >
              <option value="all">Missing: Any</option>
              {MISSING_OPTIONS.map((key) => (
                <option key={key} value={key}>
                  No {HUB_CHECK_LABELS[key].toLowerCase()}
                </option>
              ))}
            </select>
            <select
              aria-label="Event dates"
              value={filters.dates}
              onChange={(event) =>
                updateFilter("dates", event.target.value as HubFilters["dates"])
              }
            >
              <option value="upcoming">Dates: Upcoming</option>
              <option value="past">Dates: Past</option>
              <option value="all">Dates: All</option>
            </select>
          </div>

          {selectedRecords.length > 0 ? (
            <div className={styles.bulkBar} role="toolbar" aria-label="Bulk actions">
              <strong>{selectedRecords.length} selected</strong>
              <button
                type="button"
                className={styles.bulkPrimary}
                disabled={busy}
                onClick={() => void runChange(selectedRecords, "publish")}
              >
                Publish {selectedRecords.length}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void runVerify(selectedRecords)}
              >
                Verify
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void runChange(selectedRecords, "hide")}
              >
                Hide
              </button>
              {filters.tab === "hidden" ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void runChange(selectedRecords, "draft")}
                >
                  Back to drafts
                </button>
              ) : null}
              <select
                aria-label="Set area"
                value=""
                disabled={busy}
                onChange={(event) => {
                  if (event.target.value) {
                    void runChange(selectedRecords, "area", event.target.value);
                  }
                }}
              >
                <option value="">Set area…</option>
                {areas.map((area) => (
                  <option key={area} value={area}>
                    {area}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className={styles.bulkClear}
                onClick={() => setSelected(new Set())}
              >
                Clear
              </button>
            </div>
          ) : null}

          {message ? (
            <p className={styles.message} role="status">
              {message}
            </p>
          ) : null}

          <div className={styles.tableWrap} aria-busy={refreshing}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th className={styles.checkCell}>
                    <input
                      type="checkbox"
                      aria-label="Select all shown"
                      checked={allVisibleSelected}
                      onChange={toggleAll}
                    />
                  </th>
                  <th aria-label="Photo" />
                  <th>Listing</th>
                  <th>Area</th>
                  <th>When / type</th>
                  <th>Ready</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((record) => {
                  const checks = getHubChecks(record);
                  const done = checks.filter((check) => check.done).length;
                  const missing = checks.filter((check) => !check.done);
                  const isOpen = record.key === openKey;
                  return (
                    <tr
                      key={record.key}
                      className={isOpen ? styles.rowOpen : undefined}
                      onClick={() => {
                        if (record.key !== openKey && okToLeavePanel()) {
                          setOpenKey(record.key);
                        }
                      }}
                    >
                      <td
                        className={styles.checkCell}
                        onClick={(event) => event.stopPropagation()}
                      >
                        <input
                          type="checkbox"
                          aria-label={`Select ${record.name}`}
                          checked={selected.has(record.key)}
                          onChange={() => toggleOne(record.key)}
                        />
                      </td>
                      <td className={styles.thumbCell}>
                        {record.imageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={record.imageUrl} alt="" loading="lazy" />
                        ) : (
                          <span className={styles.noThumb} aria-hidden="true" />
                        )}
                      </td>
                      <td>
                        <button
                          type="button"
                          className={styles.nameButton}
                          onClick={(event) => {
                            event.stopPropagation();
                            if (record.key !== openKey && okToLeavePanel()) {
                              setOpenKey(record.key);
                            }
                          }}
                        >
                          {record.name}
                        </button>
                        <span className={styles.kind}>
                          {record.entityType === "event" ? "Event" : "Place"}
                          {record.locationLabel ? ` · ${record.locationLabel}` : ""}
                          {record.status !== "published" && filters.tab === "all"
                            ? ` · ${record.status === "archived" ? "hidden" : record.status}`
                            : ""}
                        </span>
                      </td>
                      <td className={record.neighbourhood ? undefined : styles.missingText}>
                        {record.neighbourhood || "No area"}
                      </td>
                      <td className={styles.when}>{formatHubWhen(record)}</td>
                      <td>
                        <span
                          className={
                            done === checks.length ? styles.readyChipDone : styles.readyChip
                          }
                        >
                          {done} of {checks.length}
                        </span>
                        {missing.length ? (
                          <span className={styles.missingList}>
                            No {missing.map((check) => check.label.toLowerCase()).join(", ")}
                          </span>
                        ) : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {visible.length === 0 ? (
              <p className={styles.empty}>Nothing here with these filters.</p>
            ) : null}
          </div>

          <p className={styles.keys}>
            <kbd>J</kbd> / <kbd>K</kbd> next and previous · <kbd>P</kbd> publish ·{" "}
            <kbd>H</kbd> hide · <kbd>E</kbd> full editor · <kbd>Esc</kbd> close
          </p>
        </section>

        {openRecord ? (
          <ListingSidePanel
            key={openRecord.key}
            summary={openRecord}
            areas={areas}
            position={
              openIndex >= 0
                ? `${openIndex + 1} of ${visible.length} ${TAB_NOUNS[filters.tab]}`
                : "Not in this view"
            }
            busy={busy}
            onPrev={() => move(-1)}
            onNext={() => move(1)}
            onClose={() => {
              if (okToLeavePanel()) {
                setOpenKey(null);
              }
            }}
            onDirtyChange={setPanelDirty}
            onQuickChange={(change) => void quickChange(change)}
            onSaved={(text) => {
              setMessage(text);
              refresh();
            }}
          />
        ) : null}
      </div>
    </main>
  );
}
