"use client";

import Link from "next/link";
import { useState, useTransition } from "react";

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
  const [, startTransition] = useTransition();

  const remaining = items.filter((item) => !done[item.key]);
  const finished = Object.keys(done).length;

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

      {remaining.length === 0 ? (
        <p className={styles.empty}>Nothing left to review. Nice work.</p>
      ) : null}

      {remaining.map((item) => {
        const live = item.status === "published";
        const busy = busyKey === item.key;
        const noSource = !item.sourceUrl;

        return (
          <article key={item.key} className={styles.card}>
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
                href={`/admin/listings/${item.entityType}/${item.id}?returnTo=${encodeURIComponent("/admin/data-health/review")}`}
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
