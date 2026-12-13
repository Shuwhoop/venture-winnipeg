"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent
} from "react";

import {
  findNewVenue,
  rememberRecentVenue,
  searchVenues,
  type VenueOption
} from "@/lib/admin/venue-search";

import { reloadVenueOptions } from "./venue-actions";
import styles from "./add-listing.module.css";

const RECENT_KEY = "venture-admin-recent-venues";
const RECENT_EVENT = "venture-recent-venues";

function subscribeRecent(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(RECENT_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(RECENT_EVENT, onChange);
  };
}

function readRecent(): string {
  try {
    return window.localStorage.getItem(RECENT_KEY) ?? "[]";
  } catch {
    return "[]";
  }
}

function saveRecent(slug: string) {
  try {
    const current = JSON.parse(readRecent()) as unknown;
    const list = Array.isArray(current) ? current.filter((item): item is string => typeof item === "string") : [];
    window.localStorage.setItem(RECENT_KEY, JSON.stringify(rememberRecentVenue(list, slug)));
    window.dispatchEvent(new Event(RECENT_EVENT));
  } catch {
    // Private browsing or full storage: recent venues are a nice-to-have.
  }
}

const STATUS_LABELS: Record<string, string> = {
  draft: "Draft",
  archived: "Hidden"
};

function VenueMeta({ venue }: { venue: VenueOption }) {
  const where = [venue.neighbourhood, venue.address].filter(Boolean).join(" · ");
  const status = STATUS_LABELS[venue.status];

  return (
    <span className={styles.venueMeta}>
      {where || "No address yet"}
      {status ? <span className={styles.venueStatus}>{status}</span> : null}
    </span>
  );
}

type Props = {
  id: string;
  initialVenues: VenueOption[];
  selectedSlug: string;
  onSelect: (venue: VenueOption | null) => void;
  invalid: boolean;
  describedBy?: string;
};

export default function VenuePicker({
  id,
  initialVenues,
  selectedSlug,
  onSelect,
  invalid,
  describedBy
}: Props) {
  const [venues, setVenues] = useState(initialVenues);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [notice, setNotice] = useState("");
  const waitingFor = useRef<VenueOption[] | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const recentRaw = useSyncExternalStore(subscribeRecent, readRecent, () => "[]");
  const recent = useMemo(() => {
    try {
      const slugs = JSON.parse(recentRaw) as unknown;
      if (!Array.isArray(slugs)) return [];
      return slugs
        .map((slug) => venues.find((venue) => venue.slug === slug))
        .filter((venue): venue is VenueOption => Boolean(venue));
    } catch {
      return [];
    }
  }, [recentRaw, venues]);

  const selected = venues.find((venue) => venue.slug === selectedSlug) ?? null;
  const results = useMemo(() => searchVenues(venues, query), [venues, query]);
  const listId = `${id}-list`;
  const addHref = `/admin/import?type=place&mode=form${
    query.trim() ? `&name=${encodeURIComponent(query.trim())}` : ""
  }`;

  // After "Add it" opens the place form in a new tab: when this tab is used
  // again, reload the venues and pick the one place that is new.
  useEffect(() => {
    async function refresh() {
      const before = waitingFor.current;
      if (!before || document.visibilityState !== "visible") return;
      waitingFor.current = null;
      setNotice("Checking for your new place…");

      try {
        const after = await reloadVenueOptions();
        setVenues(after);
        const added = findNewVenue(before, after);

        if (added) {
          saveRecent(added.slug);
          setQuery("");
          setOpen(false);
          onSelect(added);
          setNotice(`Picked your new place: ${added.name}.`);
        } else {
          setNotice("Venue list updated. Search for the place you added.");
        }
      } catch {
        setNotice("Couldn't reload the venues. Refresh the page to see new places.");
      }
    }

    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [onSelect]);

  function choose(venue: VenueOption) {
    saveRecent(venue.slug);
    setQuery("");
    setOpen(false);
    setNotice("");
    onSelect(venue);
  }

  function change() {
    onSelect(null);
    window.setTimeout(() => inputRef.current?.focus(), 0);
  }

  function startAdding() {
    waitingFor.current = venues;
    setOpen(false);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown" && results.length > 0) {
      event.preventDefault();
      setOpen(true);
      setActive((current) => (current + 1) % results.length);
    } else if (event.key === "ArrowUp" && results.length > 0) {
      event.preventDefault();
      setOpen(true);
      setActive((current) => (current - 1 + results.length) % results.length);
    } else if (event.key === "Enter" && open && results[active]) {
      event.preventDefault();
      choose(results[active]);
    } else if (event.key === "Escape") {
      setOpen(false);
    }
  }

  const status = (
    <p className={styles.venueNotice} role="status" aria-live="polite">
      {notice}
    </p>
  );

  if (selected) {
    return (
      <>
        <div className={styles.venueCard}>
          <span className={styles.venueCardText}>
            <strong>{selected.name}</strong>
            <VenueMeta venue={selected} />
          </span>
          <button type="button" className={styles.venueChange} onClick={change}>
            Change
          </button>
        </div>
        {status}
      </>
    );
  }

  const showList = open && query.trim() !== "";

  return (
    <div className={styles.venuePicker}>
      <input
        ref={inputRef}
        id={id}
        type="text"
        role="combobox"
        autoComplete="off"
        placeholder="Search by name, street or area"
        aria-autocomplete="list"
        aria-expanded={showList}
        aria-controls={listId}
        aria-activedescendant={showList && results[active] ? `${listId}-${active}` : undefined}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setActive(0);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => window.setTimeout(() => setOpen(false), 150)}
        onKeyDown={handleKeyDown}
      />

      {showList ? (
        <div className={styles.venueResults}>
          <ul id={listId} role="listbox" aria-label="Matching venues">
            {results.map((venue, index) => (
              <li
                key={venue.slug}
                id={`${listId}-${index}`}
                role="option"
                aria-selected={index === active}
                className={styles.venueOption}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => choose(venue)}
                onMouseEnter={() => setActive(index)}
              >
                <strong>{venue.name}</strong>
                <VenueMeta venue={venue} />
              </li>
            ))}
          </ul>
          {results.length === 0 ? (
            <p className={styles.venueEmpty}>No venue matches &ldquo;{query.trim()}&rdquo;.</p>
          ) : null}
          <a
            className={styles.venueAdd}
            href={addHref}
            target="_blank"
            rel="noopener"
            onMouseDown={(event) => event.preventDefault()}
            onClick={startAdding}
          >
            + Add &ldquo;{query.trim()}&rdquo; as a new place (opens a new tab)
          </a>
        </div>
      ) : null}

      {!query.trim() && recent.length > 0 ? (
        <div className={styles.venueRecent}>
          <span>Recent:</span>
          {recent.map((venue) => (
            <button key={venue.slug} type="button" onClick={() => choose(venue)}>
              {venue.name}
            </button>
          ))}
        </div>
      ) : null}

      <p className={styles.hint}>
        Not in Venture yet?{" "}
        <a href={addHref} target="_blank" rel="noopener" onClick={startAdding}>
          Add it as a place
        </a>{" "}
        in a new tab. Come back here and it&apos;s picked for you; this event stays as you left it.
      </p>
      {status}
    </div>
  );
}
