"use client";

import {
  stopKindDetails,
  type StopKind
} from "./builder-model";

export function CountStepper({
  kind,
  value,
  onChange,
  disabled = false
}: {
  kind: StopKind;
  value: number;
  onChange:
    (nextValue: number) =>
      void;
  disabled?: boolean;
}) {
  const details =
    stopKindDetails[kind];

  return (
    <article
      className={`outing-count-card outing-count-${kind}`}
    >
      <div
        className="outing-count-icon"
        aria-hidden="true"
      >
        {details.icon}
      </div>

      <div>
        <strong>
          {details.label}
        </strong>

        <small>
          {details.description}
        </small>
      </div>

      <div
        className="outing-count-stepper"
      >
        <button
          type="button"
          aria-label={`Remove one ${details.shortLabel} stop`}
          disabled={
            disabled ||
            value <= 0
          }
          onClick={() =>
            onChange(
              Math.max(
                0,
                value - 1
              )
            )
          }
        >
          −
        </button>

        <output>
          {value}
        </output>

        <button
          type="button"
          aria-label={`Add one ${details.shortLabel} stop`}
          disabled={disabled}
          onClick={() =>
            onChange(
              value + 1
            )
          }
        >
          +
        </button>
      </div>
    </article>
  );
}
