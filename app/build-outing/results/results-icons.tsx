import type {
  StopKind
} from "@/lib/outings/outing-draft";

export function SaveRouteIcon({
  filled = false
}: {
  filled?: boolean;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      role="img"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M7.25 4.25h9.5c.83 0 1.5.67 1.5 1.5v14.1L12 16.35l-6.25 3.5V5.75c0-.83.67-1.5 1.5-1.5Z"
        fill={filled ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
      {filled ? (
        <path
          d="m9.2 10.7 1.75 1.75 3.9-4.15"
          fill="none"
          stroke="#fff"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : null}
    </svg>
  );
}

export function ShareRouteIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      role="img"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M12 15V3.75M7.75 8 12 3.75 16.25 8"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M6 11.5H4.75A1.75 1.75 0 0 0 3 13.25v5A1.75 1.75 0 0 0 4.75 20h14.5A1.75 1.75 0 0 0 21 18.25v-5a1.75 1.75 0 0 0-1.75-1.75H18"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function RefreshRouteIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      role="img"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M19.25 8.25A7.75 7.75 0 1 0 19 16"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
      <path
        d="M15.5 8.25h3.75V4.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="m10.1 9.2 1.15 2.35 2.6.38-1.88 1.83.44 2.59-2.31-1.22-2.32 1.22.45-2.59-1.89-1.83 2.61-.38L10.1 9.2Z"
        fill="currentColor"
      />
    </svg>
  );
}


export function SnapshotIcon({
  kind
}: {
  kind:
    | "date"
    | "start"
    | "people"
    | "length"
    | "travel"
    | "price"
    | "group";
}) {
  const common = {
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const
  };

  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {kind === "date" ? (
        <>
          <rect x="4" y="5.5" width="16" height="14" rx="3" {...common} />
          <path d="M8 3.8v3.4M16 3.8v3.4M4 9.5h16" {...common} />
          <path d="M8 13h2M14 13h2M8 16.5h2" {...common} />
        </>
      ) : null}
      {kind === "start" ? (
        <>
          <circle cx="12" cy="12" r="8" {...common} />
          <path d="M12 7.5V12l3.2 2" {...common} />
        </>
      ) : null}
      {kind === "people" ? (
        <>
          <circle cx="9" cy="9" r="3" {...common} />
          <circle cx="16.5" cy="10" r="2.3" {...common} />
          <path d="M4.8 19c.4-3.3 2.1-5 4.2-5s3.8 1.7 4.2 5M13.2 15.2c.8-.8 1.8-1.2 3-1.2 1.9 0 3.2 1.5 3.5 4" {...common} />
        </>
      ) : null}
      {kind === "length" ? (
        <>
          <path d="M8 4h8M8 20h8M9 4c0 3.4 1.3 5.4 3 6.4 1.7 1 3 3 3 5.6M15 4c0 3.4-1.3 5.4-3 6.4-1.7 1-3 3-3 5.6" {...common} />
        </>
      ) : null}
      {kind === "travel" ? (
        <>
          <circle cx="12" cy="12" r="8" {...common} />
          <path d="m15.8 8.2-2.1 5.5-5.5 2.1 2.1-5.5 5.5-2.1Z" {...common} />
          <circle cx="12" cy="12" r="1.2" fill="currentColor" />
        </>
      ) : null}
      {kind === "price" ? (
        <>
          <rect x="3.5" y="6" width="17" height="12" rx="2.5" {...common} />
          <circle cx="12" cy="12" r="3" {...common} />
          <path d="M6.5 9.5h.01M17.5 14.5h.01" {...common} />
        </>
      ) : null}
      {kind === "group" ? (
        <>
          <path d="M5 5.5h14v13H5z" {...common} />
          <path d="M8 9h8M8 12h5M8 15h4" {...common} />
        </>
      ) : null}
    </svg>
  );
}

export function AddStopIcon({
  kind
}: {
  kind: StopKind;
}) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {kind === "food" ? (
        <>
          <path d="M7 3.5v7M4.5 3.5v4.2c0 1.6 1 2.8 2.5 2.8s2.5-1.2 2.5-2.8V3.5M7 10.5v10" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M15 3.5c2.8 1.4 3.8 4.3 2.8 7.1-.6 1.6-1.8 2.8-3.3 3.4V20.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </>
      ) : null}
      {kind === "event" ? (
        <>
          <path d="M4.5 7.5h15v9h-15z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M8 7.5V5.2M16 7.5V5.2M8.2 11h2.2M13.6 11h2.2M8.2 14h2.2" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </>
      ) : null}
      {kind === "drinks" ? (
        <>
          <path d="M6 4h12l-5 7v8M9 20h6M8.1 7h7.8" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </>
      ) : null}
    </svg>
  );
}

export function DetailChevron({
  expanded
}: {
  expanded: boolean;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d={expanded ? "m7 14 5-5 5 5" : "m7 10 5 5 5-5"}
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function TravelModeIcon({
  mode
}: {
  mode: string;
}) {
  const normalized = mode.toLowerCase();

  if (normalized.includes("walk")) {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <circle cx="13" cy="4.5" r="2" fill="currentColor" />
        <path d="m11.5 8 3 2 2.2 3.1M11.5 8 9 12l3 2.2-2 5.3M12 14.2l4 5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }

  if (normalized.includes("transit") || normalized.includes("bus")) {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <rect x="5" y="3.5" width="14" height="15" rx="3" fill="none" stroke="currentColor" strokeWidth="1.8" />
        <path d="M8 7h8M7.5 13.5h9M8 18.5v2M16 18.5v2" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        <circle cx="8.5" cy="15.5" r="1" fill="currentColor" />
        <circle cx="15.5" cy="15.5" r="1" fill="currentColor" />
      </svg>
    );
  }

  if (normalized.includes("ride")) {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path d="m5 14 2-5h10l2 5v4H5v-4Z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M8 9 9.2 6.5h5.6L16 9M7 18v2M17 18v2" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        <circle cx="8" cy="15" r="1" fill="currentColor" />
        <circle cx="16" cy="15" r="1" fill="currentColor" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="m4.5 14 2.2-5.25h10.6L19.5 14v4.25h-15V14Z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M7.8 8.75 9 5.8h6l1.2 2.95M7 18.25v1.95M17 18.25v1.95" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="8" cy="15" r="1.15" fill="currentColor" />
      <circle cx="16" cy="15" r="1.15" fill="currentColor" />
    </svg>
  );
}

export function StopFactIcon({
  kind
}: {
  kind: "location" | "price" | "time" | "duration";
}) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {kind === "location" ? (
        <>
          <path d="M12 21s6-5.4 6-11a6 6 0 1 0-12 0c0 5.6 6 11 6 11Z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
          <circle cx="12" cy="10" r="2.2" fill="none" stroke="currentColor" strokeWidth="1.8" />
        </>
      ) : null}
      {kind === "price" ? (
        <>
          <rect x="3.5" y="6" width="17" height="12" rx="2.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
          <circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" strokeWidth="1.8" />
          <path d="M6.5 9.5h.01M17.5 14.5h.01" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </>
      ) : null}
      {kind === "time" ? (
        <>
          <circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" strokeWidth="1.8" />
          <path d="M12 7.5V12l3.2 2" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </>
      ) : null}
      {kind === "duration" ? (
        <>
          <path d="M8 4h8M8 20h8M9 4c0 3.4 1.3 5.4 3 6.4 1.7 1 3 3 3 5.6M15 4c0 3.4-1.3 5.4-3 6.4-1.7 1-3 3-3 5.6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </>
      ) : null}
    </svg>
  );
}

export function LockRouteIcon({
  locked
}: {
  locked: boolean;
}) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <rect x="5" y="10" width="14" height="10" rx="2.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
      {locked ? (
        <path d="M8 10V7.5a4 4 0 0 1 8 0V10" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      ) : (
        <path d="M9 10V7.5a4 4 0 0 1 7.3-2.2" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      )}
      <circle cx="12" cy="15" r="1.2" fill="currentColor" />
    </svg>
  );
}

export function CompleteRouteIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <path d="m8.5 12.2 2.2 2.2 4.9-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function ReorderRouteIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M8 6h11M8 12h11M8 18h11" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="4.5" cy="6" r="1.1" fill="currentColor" />
      <circle cx="4.5" cy="12" r="1.1" fill="currentColor" />
      <circle cx="4.5" cy="18" r="1.1" fill="currentColor" />
    </svg>
  );
}

export function DragGripIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {[7, 12, 17].map((y) => (
        <g key={y}>
          <circle cx="9" cy={y} r="1.6" fill="currentColor" />
          <circle cx="15" cy={y} r="1.6" fill="currentColor" />
        </g>
      ))}
    </svg>
  );
}

export function MoreDotsIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <circle cx="5.5" cy="12" r="1.7" fill="currentColor" />
      <circle cx="12" cy="12" r="1.7" fill="currentColor" />
      <circle cx="18.5" cy="12" r="1.7" fill="currentColor" />
    </svg>
  );
}

export function InfoNoteIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <path d="M12 11v5" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
      <circle cx="12" cy="7.9" r="1.15" fill="currentColor" />
    </svg>
  );
}

export function SparkleIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M12 3.5c.6 3.9 2.6 5.9 6.5 6.5-3.9.6-5.9 2.6-6.5 6.5-.6-3.9-2.6-5.9-6.5-6.5 3.9-.6 5.9-2.6 6.5-6.5Z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M18.5 15.5c.25 1.6 1 2.35 2.5 2.5-1.5.25-2.25 1-2.5 2.5-.25-1.5-1-2.25-2.5-2.5 1.5-.15 2.25-.9 2.5-2.5Z" fill="currentColor" />
    </svg>
  );
}
