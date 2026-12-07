import type React from "react";

export type LineIconName = "clock" | "calendar" | "pin" | "walk" | "route";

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
    <svg className={className} viewBox="0 0 20 20" aria-hidden="true">
      {paths[name]}
    </svg>
  );
}
