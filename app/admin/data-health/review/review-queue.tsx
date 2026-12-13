"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";

import {
  REVIEW_SHORTCUT_HELP,
  clampReviewIndex,
  reviewShortcutFor
} from "@/lib/admin/review-shortcuts";

import HideListingButton from "../../listings/hide-listing-button";
import { reviewListing } from "./actions";
import styles from "./review.module.css";

export type ReviewItem = {
  key: string;
  entityType: "place" | "event";
  id: string;
  name: string;
  category: string;
  place: string;
  startAt: string | null;
  status: string;
  sourceUrl: string | null;
  stillMissing: string[];
};

const dateFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Winnipeg",
  weekday: "short",
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit"
});

export default function ReviewQueue({ items }: { items: ReviewItem[] }) {
  const [done, setDone] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [, startTransition] = useTransition();
  const router = useRouter();

  const remaining = items.filter((item) => !done[item.key]);
  const finished = Object.keys(done).length;
  // A finished card leaves the list, so the same index is the next card.
  const current = clampReviewIndex(currentIndex, remaining.length);
  const currentItem = remaining[current] ?? null;

  function editHref(item: ReviewItem): string {
    return `/admin/listings/${item.entityType}/${item.id}?returnTo=${encodeURIComponent("/admin/data-health/review")}`;
  }

  function cardElement(item: ReviewItem): HTMLElement | null {
    return document.querySelector<HTMLElement>(`[data-review-key="${CSS.escape(item.key)}"]`);
  }

  function moveTo(index: number) {
    const next = clampReviewIndex(index, remaining.length);
    setCurrentIndex(next);
    const item = remaining[next];
    if (item) {
      cardElement(item)?.scrollIntoView({ block: "center", behavior: "smooth" });
    }
  }

  // Keyboard shortcuts act on the highlighted card.
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      const shortcut = reviewShortcutFor(
        {
          key: event.key,
          altKey: event.altKey,
          ctrlKey: event.ctrlKey,
          metaKey: event.metaKey,
          targetTag: target?.tagName ?? null,
          targetEditable: Boolean(target?.isContentEditable)
        },
        currentItem
          ? { live: currentItem.status === "published", hasSource: Boolean(currentItem.sourceUrl) }
          : null
      );

      if (!shortcut) return;
      event.preventDefault();

      if (shortcut === "next") return moveTo(current + 1);
      if (shortcut === "previous") return moveTo(current - 1);
      if (!currentItem || busyKey) return;

      switch (shortcut) {
        case "verify":
          return run(currentItem, "verify");
        case "verify-publish":
          return run(currentItem, "verify-publish");
        case "open-source":
          window.open(currentItem.sourceUrl ?? "", "_blank", "noopener,noreferrer");
          return;
        case "edit":
          router.push(editHref(currentItem));
          return;
        case "hide":
          // The Hide button asks to confirm first.
          cardElement(currentItem)
            ?.querySelector<HTMLButtonElement>("form button[type=submit]")
            ?.click();
          return;
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  function run(item: ReviewItem, action: "verify" | "verify-publish") {
    setBusyKey(item.key);
    setErrors((current) => ({ ...current, [item.key]: "" }));
    startTransition(async () => {
      const result = await reviewListing({
        entityType: item.entityType,
        id: item.id,
        action
      });
      setBusyKey(null);
      if (result.ok) {
        setDone((current) => ({ ...current, [item.key]: result.message }));
      } else {
        setErrors((current) => ({ ...current, [item.key]: result.message }));
      }
    });
  }

  return (
    <section className={styles.queue} aria-label="Listings to review">
      <p className={styles.count} role="status">
        <strong>{remaining.length}</strong> to review
        {finished > 0 ? ` · ${finished} done this visit` : ""}
      </p>

      {remaining.length > 0 ? (
        <p className={styles.keys}>
          Keyboard:{" "}
          {REVIEW_SHORTCUT_HELP.map(([keys, label], index) => (
            <span key={keys}>
              {index > 0 ? " · " : ""}
              <kbd>{keys}</kbd> {label}
            </span>
          ))}
        </p>
      ) : null}

      {remaining.length === 0 ? (
        <p className={styles.empty}>Nothing left to review. Nice work.</p>
      ) : null}

      {remaining.map((item, index) => {
        const live = item.status === "published";
        const busy = busyKey === item.key;
        const noSource = !item.sourceUrl;

        return (
          <article
            key={item.key}
            className={index === current ? `${styles.card} ${styles.current}` : styles.card}
            data-review-key={item.key}
            aria-current={index === current ? "true" : undefined}
            onClick={() => setCurrentIndex(index)}
          >
            <div className={styles.cardTop}>
              <div>
                <span className={live ? styles.live : styles.draft}>
                  {live ? "Live, not verified" : "Draft"}
                </span>
                <h2>{item.name}</h2>
                <p className={styles.meta}>
                  {[
                    item.category,
                    item.startAt ? dateFormat.format(new Date(item.startAt)) : null,
                    item.place
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
              <Link
                className={styles.edit}
                href={editHref(item)}
              >
                Edit
              </Link>
            </div>

            {noSource ? (
              <p className={styles.warn}>No official source link yet. Add one in Edit first.</p>
            ) : (
              <a className={styles.source} href={item.sourceUrl ?? undefined} target="_blank" rel="noreferrer">
                Open official source ↗
              </a>
            )}

            {item.stillMissing.length > 0 ? (
              <p className={styles.missing}>
                Still missing (fix later, doesn&apos;t block publishing):{" "}
                {item.stillMissing.join(", ")}
              </p>
            ) : null}

            {errors[item.key] ? (
              <p className={styles.error} role="alert">{errors[item.key]}</p>
            ) : null}

            <div className={styles.actions}>
              {live ? (
                <button
                  type="button"
                  className={styles.primary}
                  disabled={busy || noSource}
                  onClick={() => run(item, "verify")}
                >
                  {busy ? "Saving…" : "Checked: mark verified"}
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    className={styles.primary}
                    disabled={busy || noSource}
                    onClick={() => run(item, "verify-publish")}
                  >
                    {busy ? "Saving…" : "Checked: verify & publish"}
                  </button>
                  <button
                    type="button"
                    className={styles.secondary}
                    disabled={busy || noSource}
                    onClick={() => run(item, "verify")}
                  >
                    Verify only
                  </button>
                </>
              )}
              <HideListingButton
                className={styles.secondary}
                entityType={item.entityType}
                id={item.id}
                name={item.name}
                hidden={false}
                returnTo="/admin/data-health/review"
              />
            </div>
          </article>
        );
      })}
    </section>
  );
}
