"use client";

/* Three face buttons: Loved it / It was fine / Not for me.
   Used on the Been tab and the listing page "Been here" card. */

import { VISIT_REACTIONS, type VisitReaction } from "@/lib/been-list";

import styles from "./reaction-picker.module.css";

export function ReactionFace({
  reaction,
  className = ""
}: {
  reaction: VisitReaction;
  className?: string;
}) {
  const mouth =
    reaction === "loved"
      ? "M8 13.5c1 2 2.4 3 4 3s3-1 4-3"
      : reaction === "fine"
        ? "M8.5 15h7"
        : "M8 16.5c1-1.6 2.4-2.4 4-2.4s3 .8 4 2.4";

  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <circle className={styles.eye} cx="9" cy="9.5" r="1.1" />
      <circle className={styles.eye} cx="15" cy="9.5" r="1.1" />
      <path d={mouth} />
    </svg>
  );
}

export function ReactionPicker({
  value,
  onPick,
  label,
  size = "large"
}: {
  value: VisitReaction | null;
  onPick: (reaction: VisitReaction) => void;
  label: string;
  size?: "large" | "small";
}) {
  return (
    <div
      className={`${styles.picker} ${size === "small" ? styles.small : ""}`}
      role="group"
      aria-label={label}
    >
      {VISIT_REACTIONS.map((option) => {
        const active = value === option.value;

        return (
          <button
            key={option.value}
            type="button"
            className={`${styles.option} ${styles[option.value]} ${
              active ? styles.active : ""
            }`}
            aria-pressed={active}
            onClick={() => onPick(option.value)}
          >
            <span className={styles.face}>
              <ReactionFace reaction={option.value} />
            </span>
            <span className={styles.text}>{option.label}</span>
          </button>
        );
      })}
    </div>
  );
}
