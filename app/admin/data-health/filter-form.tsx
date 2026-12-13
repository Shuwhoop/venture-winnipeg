"use client";

import type { ReactNode } from "react";

// The filter form re-runs as soon as a dropdown or checkbox changes, so
// there's no need to press "Apply". Typing in search still waits for Enter.
export default function FilterForm({
  className,
  children
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <form
      className={className}
      method="get"
      role="search"
      onChange={(event) => {
        const target = event.target as HTMLElement;

        if (
          target instanceof HTMLSelectElement ||
          (target instanceof HTMLInputElement && target.type === "checkbox")
        ) {
          event.currentTarget.requestSubmit();
        }
      }}
    >
      {children}
    </form>
  );
}
