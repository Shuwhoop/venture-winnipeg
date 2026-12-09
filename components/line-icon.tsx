import type React from "react";

export type LineIconName =
  | "clock"
  | "calendar"
  | "pin"
  | "walk"
  | "route"
  | "map"
  | "list"
  | "food"
  | "event"
  | "drinks"
  | "swap"
  | "details"
  | "move"
  | "directions"
  | "remove"
  | "external";

const paths: Record<LineIconName, React.ReactNode> = {
  clock: (
    <>
      <circle cx="10" cy="10" r="6.5" />
      <path d="M10 6.5v3.8l2.6 1.6" />
    </>
  ),
  calendar: (
    <>
      <rect x="3.5" y="4.5" width="13" height="12" rx="2.5" />
      <path d="M3.5 8.5h13M7 3v3M13 3v3" />
    </>
  ),
  pin: (
    <>
      <path d="M10 17s5-4.6 5-8.6a5 5 0 0 0-10 0C5 12.4 10 17 10 17Z" />
      <circle cx="10" cy="8.4" r="1.8" />
    </>
  ),
  walk: (
    <>
      <circle cx="11" cy="3.8" r="1.5" />
      <path d="m9.5 7-2 3 2.5 1.5L9 17M9.5 7l2.5 1 1.5 2.5M8 10.8 6 16" />
    </>
  ),
  route: (
    <>
      <circle cx="5" cy="15" r="2" />
      <circle cx="15" cy="5" r="2" />
      <path d="M7 15h5.5a2.5 2.5 0 0 0 0-5h-5a2.5 2.5 0 0 1 0-5H13" />
    </>
  ),
  map: (
    <>
      <path d="M2.8 5.2 7.4 3.3l5.2 2 4.6-1.9v11.4l-4.6 1.9-5.2-2-4.6 1.9V5.2Z" />
      <path d="M7.4 3.3v11.4M12.6 5.3v11.4" />
    </>
  ),
  list: (
    <>
      <path d="M7.5 5.5H17M7.5 10H17M7.5 14.5H17" />
      <path d="M3.5 5.5h.01M3.5 10h.01M3.5 14.5h.01" strokeWidth="2.4" />
    </>
  ),
  food: (
    <>
      <path d="M6 2.8v14.4M3.8 2.8v3.6c0 1.3.9 2.3 2.2 2.3s2.2-1 2.2-2.3V2.8" />
      <path d="M13.5 17.2V2.8c2.2.9 3.2 3 3.2 5.4 0 2.1-1.3 3.4-3.2 3.4" />
    </>
  ),
  event: (
    <>
      <path d="M3 6.5a1.5 1.5 0 0 0 1.5-1.5h11A1.5 1.5 0 0 0 17 6.5v1.8a1.7 1.7 0 0 0 0 3.4v1.8a1.5 1.5 0 0 0-1.5 1.5h-11A1.5 1.5 0 0 0 3 13.5v-1.8a1.7 1.7 0 0 0 0-3.4V6.5Z" />
      <path d="M12 5v10" strokeDasharray="1.6 1.8" />
    </>
  ),
  drinks: (
    <>
      <path d="M4 3.5h12l-6 6.8-6-6.8ZM10 10.3v6.2M6.8 16.5h6.4" />
    </>
  ),
  swap: (
    <>
      <path d="M4 7.2h10.5M11.8 4.4l2.8 2.8-2.8 2.8" />
      <path d="M16 12.8H5.5M8.2 10l-2.8 2.8 2.8 2.8" />
    </>
  ),
  details: (
    <>
      <circle cx="10" cy="10" r="7" />
      <path d="M10 9v4.5M10 6.6h.01" />
    </>
  ),
  move: (
    <>
      <path d="M10 3v14M6.8 6.2 10 3l3.2 3.2M6.8 13.8 10 17l3.2-3.2" />
    </>
  ),
  directions: (
    <>
      <path d="M9.2 2.9a1.1 1.1 0 0 1 1.6 0l6.3 6.3a1.1 1.1 0 0 1 0 1.6l-6.3 6.3a1.1 1.1 0 0 1-1.6 0l-6.3-6.3a1.1 1.1 0 0 1 0-1.6l6.3-6.3Z" />
      <path d="M7.6 12.2V10.4c0-.8.6-1.4 1.4-1.4h3.4M10.9 7.3l1.7 1.7-1.7 1.7" />
    </>
  ),
  remove: (
    <>
      <path d="M3.8 5.5h12.4M8 5.5V4a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v1.5" />
      <path d="M5.4 5.5 6.2 16a1.2 1.2 0 0 0 1.2 1.1h5.2a1.2 1.2 0 0 0 1.2-1.1l.8-10.5M8.4 8.6v5.4M11.6 8.6v5.4" />
    </>
  ),
  external: (
    <>
      <path d="M11.5 3.5H16.5V8.5M16.2 3.8 9.5 10.5" />
      <path d="M14.5 11.5v3.3a1.7 1.7 0 0 1-1.7 1.7H5.2a1.7 1.7 0 0 1-1.7-1.7V7.2a1.7 1.7 0 0 1 1.7-1.7h3.3" />
    </>
  )
};

// Small line icons that share one stroke style (used by the map card and list rows).
export function LineIcon({
  name,
  className
}: {
  name: LineIconName;
  className?: string;
}) {
  return (
    <svg
      className={className}
      viewBox="0 0 20 20"
      aria-hidden="true"
      focusable="false"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths[name]}
    </svg>
  );
}
