"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { ListingPhotosPanel } from "@/components/admin/listing-photos-panel";
import type {
  AdminListingEditorData,
  AdminListingEditorRecord,
  AdminListingUpdateResult
} from "@/lib/admin/listing-editor-types";
import { getHubChecks, type HubRecord } from "@/lib/admin/listings-hub";

import styles from "./listings-hub.module.css";

type PanelTab = "details" | "photos" | "hours" | "source";
type Edits = Record<string, string | number | null>;

const DAYS = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday"
] as const;

const VERIFICATION = [
  "official_source",
  "verified_venture",
  "verified_business",
  "community_reported",
  "unverified"
];

const PRICE_LABELS = ["Unknown", "$", "$$", "$$$", "$$$$"];

const WHEN_FORMAT = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Winnipeg",
  weekday: "long",
  month: "long",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit"
});

function formatDateTime(value: string | null): string {
  if (!value) {
    return "Not set";
  }
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? WHEN_FORMAT.format(date) : "Not set";
}

function readable(value: string): string {
  const text = value.replace(/_/g, " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

// One line per day, from the stored weekly hours (read-only here).
function describeDay(raw: unknown): string {
  if (!raw || typeof raw !== "object") {
    return "No hours";
  }
  const periods = Array.isArray(raw) ? raw : [raw];
  if (periods.some((period) => (period as { closed?: boolean })?.closed === true)) {
    return "Closed";
  }
  const parts = periods
    .map((period) => {
      const value = period as { open?: unknown; close?: unknown };
      return typeof value.open === "string" && typeof value.close === "string"
        ? `${value.open}–${value.close}`
        : "";
    })
    .filter(Boolean);
  return parts.length ? parts.join(", ") : "No hours";
}

export default function ListingSidePanel({
  summary,
  areas,
  position,
  busy,
  onPrev,
  onNext,
  onClose,
  onQuickChange,
  onSaved,
  onDirtyChange
}: {
  summary: HubRecord;
  areas: string[];
  position: string;
  busy: boolean;
  onPrev: () => void;
  onNext: () => void;
  onClose: () => void;
  onQuickChange: (change: "publish" | "hide" | "draft") => void;
  onSaved: (message: string) => void;
  onDirtyChange: (dirty: boolean) => void;
}) {
  const [data, setData] = useState<AdminListingEditorData | null>(null);
  const [loadError, setLoadError] = useState("");
  const [tab, setTab] = useState<PanelTab>("details");
  const [edits, setEdits] = useState<Edits>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const dirty = Object.keys(edits).length > 0;

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/admin/listings/${summary.entityType}/${summary.id}`, {
      cache: "no-store"
    })
      .then(async (response) => {
        const body = (await response.json()) as AdminListingEditorData & { error?: string };
        if (!response.ok) {
          throw new Error(body.error || "Could not load this listing.");
        }
        if (!cancelled) {
          setData(body);
        }
      })
      .catch((caught: unknown) => {
        if (!cancelled) {
          setLoadError(caught instanceof Error ? caught.message : "Could not load this listing.");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [summary.entityType, summary.id]);

  useEffect(() => {
    onDirtyChange(dirty);
  }, [dirty, onDirtyChange]);

  useEffect(() => () => onDirtyChange(false), [onDirtyChange]);

  const record = data?.record ?? null;

  const value = (key: string): string => {
    if (key in edits) {
      const edited = edits[key];
      return edited === null ? "" : String(edited);
    }
    if (!record) {
      return "";
    }
    if (key === "sourceUrl") {
      return record.source.sourceUrl;
    }
    const raw = (record as unknown as Record<string, unknown>)[key];
    return raw === null || raw === undefined ? "" : String(raw);
  };

  const setField = (key: string, next: string | number | null) => {
    setEdits((current) => ({ ...current, [key]: next }));
    setError("");
  };

  async function save(): Promise<boolean> {
    if (!record) {
      return false;
    }
    setSaving(true);
    setError("");
    try {
      const body: Record<string, unknown> = {
        ...(record as AdminListingEditorRecord),
        sourceUrl: record.source.sourceUrl,
        ...edits
      };
      const response = await fetch(`/api/admin/listings/${record.entityType}/${record.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
      });
      const result = (await response.json()) as Partial<AdminListingUpdateResult> & {
        error?: string;
      };
      if (!response.ok || !result.ok) {
        throw new Error(result.error || "Venture could not save the listing.");
      }
      setData((current) =>
        current
          ? {
              ...current,
              record: {
                ...current.record,
                ...edits,
                source: {
                  ...current.record.source,
                  sourceUrl:
                    typeof edits.sourceUrl === "string"
                      ? edits.sourceUrl
                      : current.record.source.sourceUrl
                }
              } as AdminListingEditorRecord
            }
          : current
      );
      setEdits({});
      onDirtyChange(false);
      onSaved(result.message || "Saved.");
      return true;
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Venture could not save the listing.");
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function publish() {
    if (dirty && !(await save())) {
      return;
    }
    onQuickChange("publish");
  }

  const checks = getHubChecks(summary);
  const done = checks.filter((check) => check.done).length;
  const isPlace = summary.entityType === "place";
  const editorHref = `/admin/listings/${summary.entityType}/${summary.id}?returnTo=${encodeURIComponent("/admin/listings")}`;
  const currentArea = value("neighbourhood");
  const areaOptions =
    currentArea && !areas.includes(currentArea) ? [currentArea, ...areas] : areas;
  const disabled = !record || saving || busy;

  return (
    <aside className={styles.panel} aria-label={`Edit ${summary.name}`}>
      <div className={styles.panelTop}>
        <button type="button" onClick={onPrev} aria-label="Previous listing (K)">
          ↑
        </button>
        <button type="button" onClick={onNext} aria-label="Next listing (J)">
          ↓
        </button>
        <span>{position}</span>
        <button type="button" onClick={onClose} aria-label="Close (Esc)">
          ✕
        </button>
      </div>

      <div className={styles.panelScroll}>
        <div className={styles.panelCover} hidden={tab === "photos"}>
          {summary.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={summary.imageUrl} alt="" />
          ) : (
            <button type="button" onClick={() => setTab("photos")}>
              No photo yet. Add one
            </button>
          )}
        </div>

        <h2 className={styles.panelTitle}>{summary.name}</h2>
        <p className={styles.panelMeta}>
          {isPlace ? "Place" : "Event"} · {readable(summary.category)} ·{" "}
          {summary.status === "archived" ? "Hidden" : readable(summary.status)}
          {" · "}
          <Link href={`/listings/${summary.slug}`} target="_blank">
            View
          </Link>
        </p>

        <div className={styles.panelTabs} role="tablist">
          {(["details", "photos", "hours", "source"] as PanelTab[]).map((name) => (
            <button
              key={name}
              type="button"
              role="tab"
              aria-selected={tab === name}
              className={tab === name ? styles.panelTabActive : styles.panelTab}
              onClick={() => setTab(name)}
            >
              {name === "hours" && !isPlace ? "When" : readable(name)}
            </button>
          ))}
        </div>

        {loadError ? <p className={styles.panelError}>{loadError}</p> : null}
        {!record && !loadError ? <p className={styles.panelNote}>Loading…</p> : null}

        {record && tab === "details" ? (
          <div className={styles.fields}>
            <label>
              Name
              <input
                value={value(isPlace ? "name" : "title")}
                onChange={(event) => setField(isPlace ? "name" : "title", event.target.value)}
              />
            </label>
            <label>
              Short description
              <textarea
                rows={3}
                value={value("shortDescription")}
                onChange={(event) => setField("shortDescription", event.target.value)}
              />
            </label>
            {isPlace ? (
              <>
                <div className={styles.fieldRow}>
                  <label>
                    Area
                    <select
                      value={currentArea}
                      onChange={(event) => setField("neighbourhood", event.target.value)}
                    >
                      <option value="">No area</option>
                      {areaOptions.map((area) => (
                        <option key={area} value={area}>
                          {area}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Price
                    <select
                      value={value("priceLevel")}
                      onChange={(event) =>
                        setField(
                          "priceLevel",
                          event.target.value ? Number(event.target.value) : null
                        )
                      }
                    >
                      {PRICE_LABELS.map((label, index) => (
                        <option key={label} value={index === 0 ? "" : String(index)}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <label>
                  Address
                  <input
                    value={value("addressLine1")}
                    onChange={(event) => setField("addressLine1", event.target.value)}
                  />
                </label>
                <p className={styles.panelNote}>
                  {record.entityType === "place" &&
                  record.latitude !== null &&
                  record.longitude !== null ? (
                    <a
                      href={`https://www.openstreetmap.org/?mlat=${record.latitude}&mlon=${record.longitude}#map=17/${record.latitude}/${record.longitude}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Check the map pin ({record.latitude.toFixed(5)},{" "}
                      {record.longitude.toFixed(5)})
                    </a>
                  ) : (
                    "No map pin yet. Add coordinates in the full editor."
                  )}
                </p>
              </>
            ) : (
              <>
                <label>
                  Ticket link
                  <input
                    type="url"
                    value={value("ticketUrl")}
                    onChange={(event) => setField("ticketUrl", event.target.value)}
                  />
                </label>
                <p className={styles.panelNote}>
                  Venue: {summary.locationLabel ?? "none"}
                  {summary.neighbourhood ? ` · ${summary.neighbourhood}` : ""}
                </p>
              </>
            )}
          </div>
        ) : null}

        {record && tab === "photos" ? (
          <div className={styles.panelPhotos}>
            <ListingPhotosPanel
              entityType={summary.entityType}
              entityId={summary.id}
              listingName={summary.name}
              onChanged={onSaved}
            />
          </div>
        ) : null}

        {record && tab === "hours" ? (
          record.entityType === "place" ? (
            <div>
              <dl className={styles.hoursList}>
                {DAYS.map((day) => (
                  <div key={day}>
                    <dt>{readable(day)}</dt>
                    <dd>{describeDay(record.weeklyHours[day])}</dd>
                  </div>
                ))}
              </dl>
              <p className={styles.panelNote}>
                Hours come from the checked hours sheet. Change them there, or in the
                full editor.
              </p>
            </div>
          ) : (
            <dl className={styles.hoursList}>
              <div>
                <dt>Starts</dt>
                <dd>{formatDateTime(record.startAt)}</dd>
              </div>
              <div>
                <dt>Ends</dt>
                <dd>{formatDateTime(record.endAt)}</dd>
              </div>
              <div>
                <dt>Doors</dt>
                <dd>{formatDateTime(record.doorsAt)}</dd>
              </div>
            </dl>
          )
        ) : null}

        {record && tab === "source" ? (
          <div className={styles.fields}>
            <label>
              Source link
              <input
                type="url"
                value={value("sourceUrl")}
                onChange={(event) => setField("sourceUrl", event.target.value)}
              />
            </label>
            <div className={styles.fieldRow}>
              <label>
                Trust
                <select
                  value={value("verificationStatus")}
                  onChange={(event) => setField("verificationStatus", event.target.value)}
                >
                  {VERIFICATION.map((option) => (
                    <option key={option} value={option}>
                      {readable(option)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Last checked
                <button
                  type="button"
                  className={styles.ghostButton}
                  onClick={() => setField("sourceCheckedAt", new Date().toISOString())}
                >
                  {value("sourceCheckedAt")
                    ? formatDateTime(value("sourceCheckedAt"))
                    : "Never"}{" "}
                  · Mark checked now
                </button>
              </label>
            </div>
          </div>
        ) : null}

        <section className={styles.checklist} aria-label="Ready to publish">
          <h3>
            Ready to publish: {done} of {checks.length}
          </h3>
          <ul>
            {checks.map((check) => (
              <li key={check.key} className={check.done ? styles.checkDone : styles.checkTodo}>
                {check.done ? "✓" : "○"} {check.label}
              </li>
            ))}
          </ul>
        </section>

        {error ? <p className={styles.panelError}>{error}</p> : null}
      </div>

      <div className={styles.panelFooter}>
        {summary.status === "published" ? (
          <button
            type="button"
            className={styles.ghostButton}
            disabled={disabled}
            onClick={() => onQuickChange("draft")}
          >
            Unpublish
          </button>
        ) : (
          <button
            type="button"
            className={styles.primaryButton}
            disabled={disabled}
            onClick={() => void publish()}
          >
            {dirty ? "Save and publish" : "Publish"}
          </button>
        )}
        <button
          type="button"
          className={styles.secondaryButton}
          disabled={disabled || !dirty}
          onClick={() => void save()}
        >
          {saving ? "Saving…" : "Save"}
        </button>
        {summary.status !== "archived" ? (
          <button
            type="button"
            className={styles.ghostButton}
            disabled={disabled}
            onClick={() => onQuickChange("hide")}
          >
            Hide
          </button>
        ) : null}
        <Link href={editorHref} className={styles.editorLink}>
          Full editor
        </Link>
      </div>
    </aside>
  );
}
