"use client";

import { forgetStoredLocation } from "@/lib/location-privacy";
import Link from "next/link";
import {
  Fragment,
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
  type FormEvent,
  type KeyboardEvent
} from "react";

import { useRouter } from "next/navigation";
import { loadPreferences, PROFILE_PREFERENCES_EVENT } from "@/lib/profile-preferences";
import { SaveButton } from "@/components/save-button";
import { trackBetaEvent } from "@/lib/beta/client";
import {
  NEARBY_LOCATION_STORAGE_KEY
} from "@/lib/explore-map-utils";
import {
  buildWeekSchedule,
  describeEventTimeOnDay,
  type ScheduleDay
} from "@/lib/today-schedule";
import type { Listing } from "@/lib/types";

import { PageAmbient } from "@/components/page-ambient";
import styles from "./today-page.module.css";

import { HomeSubmitLast } from "@/components/home-submit-last";
import {
  getTodayInputValue,
  getWinnipegNowMinutes
} from "@/app/build-outing/builder-model";
import { writeOutingDraft } from "@/lib/outings/draft-storage";
import {
  buildReadyPlanDraft,
  formatPlanClock,
  getReadyPlanStart,
  READY_PLANS,
  type ReadyPlan,
  type ReadyPlanStart
} from "@/lib/ready-plans";
import {
  getVisitedEventOccurrenceKeys,
  getVisitedListingKeys
} from "@/lib/visit-history";
import { formatDegrees, type HomeWeather } from "@/lib/weather";
import { FeaturedOutingCard } from "@/components/featured-outing-card";
import type { FeaturedOutingCard as FeaturedOuting } from "@/lib/featured-outing";

type TodayDiscoveryProps = {
  events: Listing[];
  places: Listing[];
  weather: HomeWeather | null;
  featuredOuting?: FeaturedOuting | null;
};

type HomeListingSource =
  | "venture-pick"
  | "happening-now"
  | "this-week"
  | "worth-checking-out";

type LocationState =
  | "idle"
  | "locating"
  | "error";

type Daypart = {
  greeting: string;
  dateLabel: string;
  /** Picks the colour of the ambient glow at the top of the page. */
  tone: "morning" | "afternoon" | "evening";
};

// How many events to show for the picked day before "See all".
const DAY_LIST_LIMIT = 5;

const VERIFICATION_SCORE: Record<
  Listing["verification"],
  number
> = {
  official_source: 6,
  verified_venture: 5,
  verified_business: 5,
  community_reported: 2,
  unverified: 0
};

const TRUSTED = new Set<Listing["verification"]>([
  "official_source",
  "verified_venture",
  "verified_business"
]);

function getDaypart(): Daypart {
  const now = new Date();
  const hour = Number(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Winnipeg",
      hour: "2-digit",
      hourCycle: "h23"
    }).format(now)
  );

  const dateLabel = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Winnipeg",
    weekday: "short",
    month: "short",
    day: "numeric"
  }).format(now);

  if (hour >= 5 && hour < 12) {
    return { greeting: "Good morning", dateLabel, tone: "morning" };
  }

  if (hour >= 12 && hour < 17) {
    return { greeting: "Good afternoon", dateLabel, tone: "afternoon" };
  }

  return { greeting: "Good evening", dateLabel, tone: "evening" };
}

function getListingHref(listing: Listing) {
  return `/listings/${listing.slug}`;
}

function getListingKey(listing: Listing) {
  return `${listing.type}-${listing.id}`;
}

function getAnchorHref(listing: Listing) {
  return `/build-outing?anchor=${encodeURIComponent(`${listing.type}-${listing.id}`)}`;
}

function getImageStyle(listing: Listing): CSSProperties | undefined {
  const imageUrl = listing.imageUrl?.trim();

  if (!imageUrl) {
    return undefined;
  }

  const safeUrl = imageUrl.replace(/["\\\n\r]/g, "");

  return {
    backgroundImage: `url("${safeUrl}")`
  };
}

function isPlaceholder(value?: string | null) {
  if (!value) {
    return true;
  }

  const normalized = value.trim().toLowerCase();

  return [
    "price unavailable",
    "hours not confirmed",
    "hours unknown",
    "unknown",
    "not confirmed",
    "unavailable"
  ].includes(normalized);
}

function isHappeningNow(listing: Listing) {
  if (listing.type === "restaurant") {
    return listing.isOpenNow === true;
  }

  const status = listing.statusLabel.trim().toUpperCase();

  return status === "HAPPENING" || status === "LIVE";
}

function hasPhoto(listing: Listing) {
  return Boolean(listing.imageUrl?.trim());
}

function hasCoordinates(listing: Listing) {
  return (
    listing.latitude != null && listing.longitude != null &&
    Number.isFinite(Number(listing.latitude)) &&
    Number.isFinite(Number(listing.longitude))
  );
}

function hasSourceCheck(listing: Listing) {
  const check = listing.lastChecked.trim().toLowerCase();

  return Boolean(check) && !check.includes("pending");
}

function getListingQualityScore(listing: Listing) {
  let score = VERIFICATION_SCORE[listing.verification];

  if (hasPhoto(listing)) {
    score += 5;
  }

  if (hasSourceCheck(listing)) {
    score += 3;
  }

  if (!isPlaceholder(listing.timeOrHours)) {
    score += 2;
  }

  if (!isPlaceholder(listing.price)) {
    score += 1;
  }

  if (hasCoordinates(listing)) {
    score += 1;
  }

  if (listing.description.trim().length >= 80) {
    score += 1;
  }

  if (isHappeningNow(listing)) {
    score += 4;
  }

  return score;
}

function rankListings(listings: Listing[]) {
  return listings
    .map((listing, index) => ({
      listing,
      index,
      score: getListingQualityScore(listing)
    }))
    .sort((first, second) => {
      if (second.score !== first.score) {
        return second.score - first.score;
      }

      return first.index - second.index;
    })
    .map((result) => result.listing);
}

function trackListingOpen(
  listing: Listing,
  source: HomeListingSource
) {
  trackBetaEvent({
    eventName: "listing_card_selected",
    pagePath: window.location.pathname,
    properties: {
      listingId: listing.id,
      listingSlug: listing.slug,
      listingType: listing.type,
      listingName: listing.name,
      category: listing.category,
      neighbourhood: listing.neighbourhood,
      source
    }
  });
}

function trackQuickFilter(filter: string) {
  trackBetaEvent({
    eventName: "discovery_filter_selected",
    pagePath: window.location.pathname,
    properties: {
      surface: "home",
      interaction: "quick-filter",
      filter
    }
  });
}

function handleHorizontalRailKeyDown(
  event: KeyboardEvent<HTMLDivElement>
) {
  if (
    event.key !== "ArrowLeft" &&
    event.key !== "ArrowRight"
  ) {
    return;
  }

  event.preventDefault();

  const direction = event.key === "ArrowRight" ? 1 : -1;
  const reducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  ).matches;

  event.currentTarget.scrollBy({
    left:
      direction *
      Math.max(220, event.currentTarget.clientWidth * 0.82),
    behavior: reducedMotion ? "auto" : "smooth"
  });
}

/** "2026-12-18" -> "Friday" (the key is already a Winnipeg date). */
function fullWeekday(dayKey: string) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "UTC",
    weekday: "long"
  }).format(new Date(`${dayKey}T12:00:00Z`));
}

/** "~4 hrs", "~2.5 hrs" */
function formatPlanLength(minutes: number) {
  const hours = Math.round((minutes / 60) * 2) / 2;

  return `~${hours} ${hours === 1 ? "hr" : "hrs"}`;
}

function SectionHeading({
  title,
  href,
  linkLabel = "See all",
  source
}: {
  title: string;
  href?: string;
  linkLabel?: string;
  source?: string;
}) {
  return (
    <header className={styles.sectionHeading}>
      <h2>{title}</h2>
      {href ? (
        <Link
          href={href}
          onClick={() => (source ? trackQuickFilter(source) : undefined)}
        >
          {linkLabel}
        </Link>
      ) : null}
    </header>
  );
}

function DayPicker({
  days,
  selectedKey,
  onSelect
}: {
  days: ScheduleDay[];
  selectedKey: string;
  onSelect: (key: string) => void;
}) {
  return (
    <div
      className={styles.dayPicker}
      role="group"
      aria-label="Pick a day this week"
    >
      {days.map((day) => {
        const count = day.events.length;
        const selected = day.key === selectedKey;

        return (
          <button
            key={day.key}
            type="button"
            className={styles.dayButton}
            aria-pressed={selected}
            aria-label={`${day.label === day.weekday ? day.weekday : day.label} ${day.dayOfMonth}: ${
              count === 0 ? "nothing listed" : `${count} ${count === 1 ? "event" : "events"}`
            }`}
            onClick={() => {
              onSelect(day.key);
              trackQuickFilter(`day-${day.label.toLowerCase()}`);
            }}
          >
            <small>{day.label === "Tomorrow" ? "Tmrw" : day.label}</small>
            <strong>{day.dayOfMonth}</strong>
            <span className={styles.dayDots} aria-hidden="true">
              {Array.from({ length: Math.min(count, 3) }).map((_, index) => (
                <i key={index} />
              ))}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function DayEventRow({
  listing,
  dayKey,
  now
}: {
  listing: Listing;
  dayKey: string;
  now: number;
}) {
  const when = describeEventTimeOnDay(listing, dayKey, now);
  const isLive = when.startsWith("On now") || when.startsWith("Started");
  const free =
    listing.minimumPriceCad === 0 ||
    listing.price.trim().toLowerCase() === "free";
  const details = [
    listing.venueName || listing.neighbourhood,
    !free && !isPlaceholder(listing.price) ? listing.price : null
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <li className={styles.eventRow}>
      <Link
        className={styles.cardLink}
        href={getListingHref(listing)}
        aria-label={`View ${listing.name}`}
        onClick={() => trackListingOpen(listing, "this-week")}
      />
      {hasPhoto(listing) ? (
        <div
          className={styles.eventThumb}
          style={getImageStyle(listing)}
          aria-hidden="true"
        />
      ) : (
        <div className={`${styles.eventThumb} ${styles.noPhoto}`} aria-hidden="true">
          {listing.category.trim().charAt(0).toUpperCase() || "•"}
        </div>
      )}
      <div className={styles.eventText}>
        <span className={isLive ? styles.eventTimeLive : styles.eventTime}>
          {isLive ? <i aria-hidden="true" /> : null}
          {when}
        </span>
        <strong>{listing.name}</strong>
        <small>
          {details}
          {free ? (
            <b className={styles.freeTag}>Free</b>
          ) : null}
        </small>
      </div>
      <div className={styles.saveSlot}>
        <SaveButton listing={listing} />
      </div>
    </li>
  );
}

function FeaturedCard({
  listing
}: {
  listing: Listing;
}) {
  const status =
    listing.type !== "event" && listing.isOpenNow === true
      ? "Open now"
      : null;
  const facts = [
    listing.category,
    listing.neighbourhood,
    !isPlaceholder(listing.price) ? listing.price : null
  ].filter(Boolean);

  return (
    <section className={styles.section}>
      <SectionHeading title="Venture pick" />

      <article className={styles.featuredCard}>
        <Link
          className={styles.cardLink}
          href={getListingHref(listing)}
          aria-label={`View ${listing.name}`}
          onClick={() => trackListingOpen(listing, "venture-pick")}
        />

        <div
          className={`${styles.featuredImage} ${hasPhoto(listing) ? "" : styles.noPhoto}`}
          style={getImageStyle(listing)}
        >
          <div className={styles.featuredShade} />
          {status ? (
            <span className={styles.featuredStatus}>
              <i aria-hidden="true" />
              {status}
            </span>
          ) : null}
          <div className={styles.saveSlot}>
            <SaveButton listing={listing} />
          </div>
          <div className={styles.featuredCopy}>
            <h3>{listing.name}</h3>
            <p>{facts.join(" · ")}</p>
          </div>
        </div>

        <div className={styles.featuredFooter}>
          <Link
            className={styles.planAround}
            href={getAnchorHref(listing)}
          >
            Plan around it →
          </Link>
        </div>
      </article>
    </section>
  );
}

function PhotoCard({
  listing,
  source,
  line
}: {
  listing: Listing;
  source: HomeListingSource;
  line: string;
}) {
  return (
    <article className={styles.photoCard}>
      <Link
        className={styles.cardLink}
        href={getListingHref(listing)}
        aria-label={`View ${listing.name}`}
        onClick={() => trackListingOpen(listing, source)}
      />
      <div
        className={`${styles.photoImage} ${hasPhoto(listing) ? "" : styles.noPhoto}`}
        style={getImageStyle(listing)}
      >
        {hasPhoto(listing) ? null : (
          <span aria-hidden="true">
            {listing.category.trim().charAt(0).toUpperCase()}
          </span>
        )}
        <div className={styles.saveSlot}>
          <SaveButton listing={listing} />
        </div>
      </div>
      <div className={styles.photoCopy}>
        <span>{listing.type === "event" ? "Event" : listing.category}</span>
        <h3>{listing.name}</h3>
        <p>{line}</p>
      </div>
    </article>
  );
}

function getOpenLine(listing: Listing) {
  return [
    listing.neighbourhood,
    !isPlaceholder(listing.timeOrHours) ? listing.timeOrHours : null
  ]
    .filter(Boolean)
    .join(" · ");
}

/** Crisp line icons for the plan cards (24px grid, currentColor). */
function PlanIcon({ art }: { art: ReadyPlan["art"] }) {
  return (
    <svg
      className={styles.planIcon}
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
    >
      {art === "date" ? (
        <>
          <path d="M7 3h5l-.6 5.2a2 2 0 0 1-3.8 0z" />
          <path d="M9.5 10.5V18M7 18h5" />
          <path d="M14.5 6.5h5l-.6 5.2a2 2 0 0 1-3.8 0z" />
          <path d="M17 14v6M14.5 20h5" />
          <path className={styles.planIconAccent} d="M12.8 2.6l.5 1.1 1.1.5-1.1.5-.5 1.1-.5-1.1-1.1-.5 1.1-.5z" />
        </>
      ) : art === "friends" ? (
        <>
          <circle cx="8" cy="8" r="3" />
          <circle cx="16.5" cy="9" r="2.5" />
          <path d="M3 19c.6-3.2 2.6-5 5-5s4.4 1.8 5 5" />
          <path d="M13.5 15.2c.8-1 1.8-1.7 3-1.7 2.1 0 3.6 1.6 4 4.5" />
          <path className={styles.planIconAccent} d="M12 3.5v1.5M10.2 4.2l.8.8M13.8 4.2l-.8.8" />
        </>
      ) : (
        <>
          <path d="M5 10h11v4a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5z" />
          <path d="M16 11.5h1.5a2.5 2.5 0 0 1 0 5H15.5" />
          <path d="M4 21h13" />
          <path className={styles.planIconAccent} d="M8.5 7c-.8-1 .8-1.8 0-3M12 7c-.8-1 .8-1.8 0-3" />
        </>
      )}
    </svg>
  );
}

/** "6 p.m. · ~4 hrs · Under $80 each" */
function PlanMeta({
  plan,
  start
}: {
  plan: ReadyPlan;
  start: ReadyPlanStart | null;
}) {
  return (
    <small className={styles.planMeta}>
      {[
        start ? formatPlanClock(start.minutes) : null,
        formatPlanLength(plan.lengthMinutes),
        plan.budgetLabel
      ]
        .filter((part): part is string => Boolean(part))
        .map((part, index, parts) => (
          // Each piece (with its trailing dot) stays whole; lines break only
          // after a dot, never before one.
          <Fragment key={part}>
            <span>
              {part}
              {index < parts.length - 1 ? " ·" : ""}
            </span>
            {index < parts.length - 1 ? " " : ""}
          </Fragment>
        ))}
    </small>
  );
}

/** Crisp 15px arrow for "go" labels (Lucide ArrowRight paths). */
function ArrowIcon() {
  return (
    <svg
      className={styles.arrowIcon}
      viewBox="0 0 24 24"
      width="15"
      height="15"
      aria-hidden="true"
    >
      <path d="M5 12h14" />
      <path d="m12 5 7 7-7 7" />
    </svg>
  );
}

/** The first plan, given room: an atmospheric cover card. */
function FeaturedPlanCard({
  plan,
  start,
  onStart
}: {
  plan: ReadyPlan;
  start: ReadyPlanStart | null;
  onStart: (plan: ReadyPlan) => void;
}) {
  return (
    <button
      type="button"
      className={styles.heroPlan}
      onClick={() => onStart(plan)}
      disabled={!start}
    >
      <span className={styles.heroPlanIcon}>
        <PlanIcon art={plan.art} />
      </span>
      <span className={styles.heroPlanCopy}>
        <span className={styles.heroPlanEyebrow}>
          {start && !start.isTonight ? "Tomorrow’s pick" : "Tonight’s pick"}
        </span>
        <strong>{plan.title}</strong>
        <span>{plan.blurb}</span>
        <span className={styles.heroPlanFooter}>
          <PlanMeta plan={plan} start={start} />
          <b className={styles.heroPlanCta} aria-hidden="true">
            View itinerary
            <ArrowIcon />
          </b>
        </span>
      </span>
    </button>
  );
}

function ReadyPlanCard({
  plan,
  start,
  onStart
}: {
  plan: ReadyPlan;
  start: ReadyPlanStart | null;
  onStart: (plan: ReadyPlan) => void;
}) {
  return (
    <li>
      <button
        type="button"
        className={styles.planCard}
        onClick={() => onStart(plan)}
        disabled={!start}
      >
        <span className={styles.planArt} data-art={plan.art}>
          <PlanIcon art={plan.art} />
        </span>
        <strong>{plan.title}</strong>
        <span className={styles.planStops}>{plan.stopsLine}</span>
        <PlanMeta plan={plan} start={start} />
      </button>
    </li>
  );
}

export function TodayDiscovery({
  events,
  places,
  weather,
  featuredOuting = null
}: TodayDiscoveryProps) {
  const router = useRouter();
  const [daypart, setDaypart] = useState<Daypart | null>(null);
  const [displayName, setDisplayName] = useState("");
  const [planStart, setPlanStart] = useState<ReadyPlanStart | null>(null);
  const [planError, setPlanError] = useState("");
  useEffect(() => {
    const refresh = () => {
      setDaypart(getDaypart());
      setPlanStart(getReadyPlanStart(getTodayInputValue(), getWinnipegNowMinutes()));
      const name = loadPreferences().displayName.trim();
      setDisplayName(name && name !== "Guest" ? name.split(/\s+/)[0] : "");
    };
    refresh();
    const timer = window.setInterval(refresh, 60000);
    window.addEventListener(PROFILE_PREFERENCES_EVENT, refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener(PROFILE_PREFERENCES_EVENT, refresh);
    };
  }, []);
  const [locationState, setLocationState] =
    useState<LocationState>("idle");
  const [locationMessage, setLocationMessage] =
    useState("");

  const [now] = useState(() => Date.now());

  const week = useMemo(
    () => buildWeekSchedule(events, now),
    [events, now]
  );

  // Start on today if anything is on, otherwise the first day that has something.
  const defaultDayKey = useMemo(
    () => (week.find((day) => day.events.length > 0) ?? week[0])?.key ?? "",
    [week]
  );
  const [pickedDayKey, setPickedDayKey] = useState<string | null>(null);
  const selectedDay =
    week.find((day) => day.key === (pickedDayKey ?? defaultDayKey)) ?? week[0];
  const nextBusyDay = selectedDay
    ? week.find(
        (day) => day.key > selectedDay.key && day.events.length > 0
      )
    : undefined;

  const allListings = useMemo(
    () => [...places, ...events],
    [events, places]
  );

  // The pick is a place (events already have their own section).
  const featured = useMemo(() => {
    const ranked = rankListings(places.length > 0 ? places : allListings);

    return ranked.find(hasPhoto) ?? ranked[0];
  }, [allListings, places]);

  const happeningNow = useMemo(() => {
    return rankListings(
      places.filter(
        (listing) =>
          isHappeningNow(listing) &&
          (!featured ||
            getListingKey(listing) !== getListingKey(featured))
      )
    ).slice(0, 8);
  }, [places, featured]);

  const worthCheckingOut = useMemo(() => {
    const usedKeys = new Set([
      ...(featured ? [getListingKey(featured)] : []),
      ...happeningNow.map(getListingKey),
      ...week.flatMap((day) => day.events.map(getListingKey))
    ]);

    const remainingListings = places.filter(
      (listing) => !usedKeys.has(getListingKey(listing))
    );

    const trustedListings = remainingListings.filter((listing) =>
      TRUSTED.has(listing.verification)
    );

    return rankListings(
      trustedListings.length >= 3 ? trustedListings : remainingListings
    ).slice(0, 8);
  }, [places, featured, happeningNow, week]);

  function handleSearchSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const query = String(formData.get("q") ?? "").trim();

    trackBetaEvent({
      eventName: "discovery_search_submitted",
      pagePath: window.location.pathname,
      properties: {
        surface: "home",
        interaction: "search-submitted",
        queryLength: query.length
      }
    });
    router.push(query ? `/explore?q=${encodeURIComponent(query)}` : "/explore");
  }

  function startReadyPlan(plan: ReadyPlan) {
    const start = getReadyPlanStart(getTodayInputValue(), getWinnipegNowMinutes());
    const preferences = loadPreferences();
    const draft = buildReadyPlanDraft(plan, {
      start,
      interests: preferences.interests,
      neighbourhoods: preferences.neighbourhoods,
      alcoholFree: preferences.alcoholFree,
      visitedListingKeys: getVisitedListingKeys(),
      visitedEventOccurrenceKeys: getVisitedEventOccurrenceKeys(),
      createdAt: new Date().toISOString()
    });

    try {
      writeOutingDraft(draft);
    } catch {
      setPlanError("Your browser couldn't save this plan. Allow site storage, then try again.");
      return;
    }

    trackBetaEvent({
      eventName: "outing_builder_opened",
      pagePath: window.location.pathname,
      properties: {
        source: "home-ready-plan",
        plan: plan.id
      }
    });
    router.push("/build-outing/results");
  }

  function findNearby() {
    trackQuickFilter("near-me");

    if (!navigator.geolocation) {
      setLocationState("error");
      setLocationMessage(
        "Location is not available here. Choose a neighbourhood instead."
      );
      return;
    }

    setLocationState("locating");
    setLocationMessage("Finding what is close to you...");

    navigator.geolocation.getCurrentPosition(
      (position) => {
        try {
          window.sessionStorage.setItem(
            NEARBY_LOCATION_STORAGE_KEY,
            JSON.stringify({
              latitude: position.coords.latitude,
              longitude: position.coords.longitude
            })
          );
        } catch {
          setLocationState("error");
          setLocationMessage(
            "Venture could not keep your location for this search. Browse by neighbourhood instead."
          );
          return;
        }

        trackBetaEvent({
          eventName: "discovery_filter_selected",
          pagePath: window.location.pathname,
          properties: {
            surface: "home",
            interaction: "location-resolved",
            filter: "near-me",
            result: "granted"
          }
        });

        router.push("/explore?near=me");
      },
      (error) => {
        setLocationState("error");

        const denied = error.code === error.PERMISSION_DENIED;

        if (denied) {
          forgetStoredLocation();
        }

        setLocationMessage(
          denied
            ? "Location is off. Browse by neighbourhood instead."
            : "Venture could not find your location. Browse the city normally instead."
        );

        trackBetaEvent({
          eventName: "discovery_filter_selected",
          pagePath: window.location.pathname,
          properties: {
            surface: "home",
            interaction: "location-resolved",
            filter: "near-me",
            result: denied ? "denied" : "unavailable"
          }
        });
      },
      {
        enableHighAccuracy: false,
        timeout: 10000,
        maximumAge: 300000
      }
    );
  }

  const selectedEvents = selectedDay?.events ?? [];
  const weekIsEmpty = week.every((day) => day.events.length === 0);
  const [featuredPlan, ...otherPlans] = READY_PLANS;
  const openNowCount = places.filter(isHappeningNow).length;
  const dayName =
    selectedDay?.label === "Today" || selectedDay?.label === "Tomorrow"
      ? selectedDay.label.toLowerCase()
      : `on ${selectedDay ? fullWeekday(selectedDay.key) : ""}`;
  const nextBusyDayName =
    nextBusyDay?.label === "Tomorrow"
      ? "tomorrow"
      : nextBusyDay
        ? fullWeekday(nextBusyDay.key)
        : "";

  return (
    <main className={styles.page} data-tone={daypart?.tone}>
      <PageAmbient />
      <HomeSubmitLast />
      <section className={styles.hero}>
        <div className={styles.topLine}>
          <p className={styles.dateLine}>
            WINNIPEG{daypart ? ` · ${daypart.dateLabel}` : ""}
          </p>
          {weather ? (
            <p
              className={styles.weather}
              title={weather.condition ?? undefined}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M7 18h10a4 4 0 0 0 .5-7.97A6 6 0 0 0 6 11a3.5 3.5 0 0 0 1 7z" />
              </svg>
              <strong>{formatDegrees(weather.temperature)}</strong>
              {weather.feelsLike !== null ? (
                <span>feels {formatDegrees(weather.feelsLike)}</span>
              ) : null}
            </p>
          ) : null}
        </div>

        <div className={styles.greeting}>
          <h1>
            {daypart?.greeting ?? "Discover Winnipeg"}
            {displayName ? `, ${displayName}` : ""}
          </h1>
        </div>

        <form
          action="/explore"
          className={styles.search}
          onSubmit={handleSearchSubmit}
        >
          <span className={styles.searchIcon} aria-hidden="true">
            <svg viewBox="0 0 24 24">
              <circle cx="11" cy="11" r="6" />
              <path d="M16 16 21 21" />
            </svg>
          </span>

          <input
            name="q"
            aria-label="Search Winnipeg"
            placeholder="Search food, events, or places"
            type="search"
            maxLength={160}
            enterKeyHint="search"
            autoComplete="off"
          />

          {/* Enter still searches; this opens Explore's filter sheet. Not a
              submit button, so Enter never lands on it. */}
          <button
            type="button"
            className={styles.filterButton}
            aria-label="Filters"
            onClick={(event) => {
              const query = String(
                new FormData(event.currentTarget.form ?? undefined).get("q") ?? ""
              ).trim();
              trackQuickFilter("filters-button");
              router.push(
                `/explore?filters=1${query ? `&q=${encodeURIComponent(query)}` : ""}`
              );
            }}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4 7h10M18 7h2M4 17h4M12 17h8" />
              <circle cx="16" cy="7" r="2" />
              <circle cx="10" cy="17" r="2" />
            </svg>
          </button>
        </form>

        <nav
          className={styles.chips}
          aria-label="Quick discovery filters"
        >
          <Link
            href="/explore?filter=food"
            onClick={() => trackQuickFilter("food-drink")}
          >
            Food &amp; drink
          </Link>

          <Link
            href="/explore?when=weekend"
            onClick={() => trackQuickFilter("weekend")}
          >
            This weekend
          </Link>

          <Link
            href="/explore?when=open"
            onClick={() => trackQuickFilter("open-now")}
          >
            <span className={styles.openDot} aria-hidden="true" />
            Open now
          </Link>

          <Link
            href="/explore?price=free"
            onClick={() => trackQuickFilter("free")}
          >
            Free
          </Link>

          <button
            type="button"
            onClick={findNearby}
            disabled={locationState === "locating"}
            aria-busy={locationState === "locating"}
          >
            {locationState === "locating" ? "Finding…" : "Near me"}
          </button>
        </nav>

        {locationMessage ? (
          <div
            className={`${styles.locationMessage} ${
              locationState === "error" ? styles.locationMessageError : ""
            }`}
            role="status"
            aria-live="polite"
          >
            <span>{locationMessage}</span>
            {locationState === "error" ? (
              <Link href="/explore">Choose an area</Link>
            ) : null}
          </div>
        ) : null}
      </section>

      {selectedDay ? (
        <section className={styles.section}>
          {/* With nothing listed all week the section is just the open-now
              bar, which already says "open now": no heading over it. */}
          {weekIsEmpty && openNowCount > 0 ? null : (
            <SectionHeading
              title="Happening this week"
              href={weekIsEmpty ? undefined : "/explore?filter=events"}
              linkLabel="All events"
              source="this-week-see-all"
            />
          )}

          {weekIsEmpty ? null : (
            <DayPicker
              days={week}
              selectedKey={selectedDay.key}
              onSelect={setPickedDayKey}
            />
          )}

          {weekIsEmpty ? (
            // Nothing listed all week: one quick action instead of seven
            // empty days. The count is real: places open right now.
            openNowCount > 0 ? (
              <Link
                className={styles.weekAction}
                href="/explore?when=open&view=map"
                onClick={() => trackQuickFilter("week-empty-open-map")}
              >
                <span className={styles.openDot} aria-hidden="true" />
                <span>
                  {openNowCount} {openNowCount === 1 ? "place" : "places"} open now
                </span>
                <b>
                  View on map
                  <ArrowIcon />
                </b>
              </Link>
            ) : (
              <Link
                className={styles.weekAction}
                href="/build-outing"
                onClick={() => trackQuickFilter("week-empty-build")}
              >
                <span>No events listed yet</span>
                <b>
                  Build your own night
                  <ArrowIcon />
                </b>
              </Link>
            )
          ) : selectedEvents.length > 0 ? (
            <>
              <ul className={styles.eventList} aria-live="polite">
                {selectedEvents.slice(0, DAY_LIST_LIMIT).map((listing) => (
                  <DayEventRow
                    key={getListingKey(listing)}
                    listing={listing}
                    dayKey={selectedDay.key}
                    now={now}
                  />
                ))}
              </ul>
              {selectedEvents.length > DAY_LIST_LIMIT ? (
                <Link
                  className={styles.moreLink}
                  href="/explore?filter=events"
                >
                  {selectedEvents.length - DAY_LIST_LIMIT} more {dayName} →
                </Link>
              ) : null}
            </>
          ) : (
            <div className={styles.dayEmpty} aria-live="polite">
              <p>
                <strong>Nothing listed {dayName} yet.</strong>
                {nextBusyDay ? (
                  <span>
                    Next up: {nextBusyDayName} has {nextBusyDay.events.length}{" "}
                    {nextBusyDay.events.length === 1 ? "event" : "events"}.
                  </span>
                ) : null}
              </p>
              {nextBusyDay ? (
                <button
                  type="button"
                  onClick={() => setPickedDayKey(nextBusyDay.key)}
                >
                  Jump to {nextBusyDayName} →
                </button>
              ) : (
                <Link href="/explore?filter=events">Browse all events →</Link>
              )}
            </div>
          )}
        </section>
      ) : null}

      {featuredOuting ? (
        <section className={styles.section}>
          <SectionHeading title="This week's featured outing" />
          <FeaturedOutingCard outing={featuredOuting} />
        </section>
      ) : null}

      <section className={styles.section}>
        <SectionHeading
          title={
            planStart && !planStart.isTonight
              ? "Curated plans for tomorrow"
              : "Curated plans for tonight"
          }
        />
        <FeaturedPlanCard
          plan={featuredPlan}
          start={planStart}
          onStart={startReadyPlan}
        />
        <ul className={styles.planList}>
          {otherPlans.map((plan) => (
            <ReadyPlanCard
              key={plan.id}
              plan={plan}
              start={planStart}
              onStart={startReadyPlan}
            />
          ))}
        </ul>
        {planError ? (
          <p className={styles.planError} role="alert">{planError}</p>
        ) : null}
      </section>

      {featured ? <FeaturedCard listing={featured} /> : null}

      <section className={styles.section}>
        <SectionHeading
          title="Open now"
          href="/explore?when=open"
          source="happening-now-see-all"
        />

        {happeningNow.length > 0 ? (
          <div
            className={styles.rail}
            role="region"
            aria-label="Places open now. Use left and right arrow keys to scroll."
            tabIndex={0}
            onKeyDown={handleHorizontalRailKeyDown}
          >
            {happeningNow.map((listing) => (
              <PhotoCard
                key={getListingKey(listing)}
                listing={listing}
                source="happening-now"
                line={getOpenLine(listing)}
              />
            ))}
          </div>
        ) : (
          <div className={styles.emptyState}>
            Nothing we know of is open right now.{" "}
            <Link href="/explore">Find something for later →</Link>
          </div>
        )}
      </section>

      {worthCheckingOut.length > 0 ? (
        <section className={styles.section}>
          <SectionHeading
            title="Worth checking out"
            href="/explore"
            source="worth-checking-out-see-all"
          />

          <div
            className={styles.rail}
            role="region"
            aria-label="Places worth checking out. Use left and right arrow keys to scroll."
            tabIndex={0}
            onKeyDown={handleHorizontalRailKeyDown}
          >
            {worthCheckingOut.map((listing) => (
              <PhotoCard
                key={getListingKey(listing)}
                listing={listing}
                source="worth-checking-out"
                line={listing.neighbourhood}
              />
            ))}
          </div>
        </section>
      ) : null}

      <Link
        className={styles.builderBanner}
        href="/build-outing"
        onClick={() => {
          trackBetaEvent({
            eventName: "outing_builder_opened",
            pagePath: window.location.pathname,
            properties: {
              source: "home-builder-banner"
            }
          });
        }}
      >
        <div>
          <span>Not sure where to start?</span>
          <strong>Build me an outing</strong>
          <small>A few taps and you&apos;ll have a plan.</small>
        </div>
        <b aria-hidden="true">→</b>
      </Link>
    </main>
  );
}
