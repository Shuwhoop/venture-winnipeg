"use client";

import { setListingVisibility } from "./actions";

export default function HideListingButton({
  entityType,
  id,
  name,
  hidden,
  returnTo,
  className
}: {
  entityType: "place" | "event";
  id: string;
  name: string;
  hidden: boolean;
  returnTo: string;
  className?: string;
}) {
  const change = hidden ? "restore" : "hide";
  const question = hidden
    ? `Restore "${name}" as a draft? It stays off the public site until you publish it.`
    : `Hide "${name}"? It comes off the public site. Nothing is deleted; use the Hidden filter in Listings to restore it.`;

  return (
    <form action={setListingVisibility}>
      <input type="hidden" name="entityType" value={entityType} />
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="change" value={change} />
      <input type="hidden" name="returnTo" value={returnTo} />
      <button
        className={className}
        type="submit"
        onClick={(event) => {
          if (!window.confirm(question)) {
            event.preventDefault();
          }
        }}
      >
        {hidden ? "Restore" : "Hide"}
      </button>
    </form>
  );
}
