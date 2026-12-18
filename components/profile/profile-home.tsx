"use client";

/* Signed-in profile page, "Your Winnipeg" design (Dec 2026). */

import Link from "next/link";
import { useEffect, useState } from "react";

import {
  profileInitials,
  type VentureProfile,
  type VentureUserPreferences
} from "@/lib/profile-system";
import {
  areaProgress,
  exploredAreas,
  memberSince,
  nextPlan,
  recentVisits,
  tasteChips,
  visitedLabel
} from "@/lib/profile-summary";
import {
  getSavedListingReferences,
  SAVED_LISTINGS_EVENT
} from "@/lib/saved-listings";
import {
  getSavedOutings,
  SAVED_OUTINGS_EVENT,
  type GeneratedOutingPlan
} from "@/lib/saved-outings";
import {
  getVisitHistory,
  getVisitHistoryStats,
  VISIT_HISTORY_EVENT,
  type VisitRecord
} from "@/lib/visit-history";
import { POPULAR_WINNIPEG_NEIGHBOURHOODS } from "@/lib/winnipeg-neighbourhoods";

import { ThemeSwitch } from "@/components/theme-toggle";
import { LineIcon } from "@/components/line-icon";
import { computeBadges, nextBadges, type Badge } from "@/lib/badges";

import { SignOutButton } from "./sign-out-button";
import styles from "./profile-home.module.css";

type LocalData = {
  savedCount: number;
  outings: GeneratedOutingPlan[];
  visits: VisitRecord[];
};

function readLocalData(): LocalData {
  return {
    savedCount: getSavedListingReferences().length,
    outings: getSavedOutings(),
    visits: getVisitHistory()
  };
}

function winnipegToday(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Winnipeg",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(new Date());
}

function planBadge(date: string) {
  const [year, month, day] = date.split("-").map(Number);
  const value = new Date(Date.UTC(year, month - 1, day, 12));
  const format = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat("en-CA", { ...options, timeZone: "UTC" }).format(value);

  return { weekday: format({ weekday: "short" }).toUpperCase().replace(".", ""), day: String(day) };
}

function planClock(time: string): string {
  const match = /^(\d{1,2}):(\d{2})$/.exec(time.trim());

  if (!match) return time;

  const hour = Number(match[1]);
  const suffix = hour >= 12 ? "p.m." : "a.m.";
  const minutes = match[2] === "00" ? "" : `:${match[2]}`;

  return `${hour % 12 || 12}${minutes} ${suffix}`;
}

function Chevron() {
  return (
    <svg className={styles.chevron} viewBox="0 0 24 24" aria-hidden="true">
      <path d="m9 5 7 7-7 7" />
    </svg>
  );
}

export function ProfileHome({
  profile,
  preferences,
  email
}: {
  profile: VentureProfile;
  preferences: VentureUserPreferences;
  email: string;
}) {
  /* Only mounted in the browser, after /api/profile answers, so reading
     localStorage while rendering is safe. */
  const [data, setData] = useState<LocalData>(readLocalData);
  const [today] = useState(winnipegToday);

  useEffect(() => {
    const refresh = () => setData(readLocalData());
    const events = [SAVED_LISTINGS_EVENT, SAVED_OUTINGS_EVENT, VISIT_HISTORY_EVENT, "storage"];
    events.forEach((name) => window.addEventListener(name, refresh));
    return () => events.forEach((name) => window.removeEventListener(name, refresh));
  }, []);

  const stats = getVisitHistoryStats(data.visits);
  const beenCount = stats.uniquePlaces + stats.uniqueEvents;
  const areas = exploredAreas(data.visits);
  const progress = areaProgress(
    areas,
    POPULAR_WINNIPEG_NEIGHBOURHOODS,
    preferences.preferredNeighbourhoods
  );
  const upcoming = today ? nextPlan(data.outings, today) : null;
  const recent = recentVisits(data.visits, 10);
  const badges = computeBadges(data.visits, POPULAR_WINNIPEG_NEIGHBOURHOODS);
  const earnedBadges = badges.filter((badge) => badge.earned);
  const upNextBadges = nextBadges(badges, 3);
  const chips = tasteChips(preferences);
  const subtitle = [memberSince(profile.createdAt), profile.homeNeighbourhood || null]
    .filter(Boolean)
    .join(" · ");
  const shownAreas = areas.slice(0, 4);
  const moreAreas = areas.length - shownAreas.length;

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div className={styles.avatar}>
          {profile.avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={profile.avatarUrl} alt="" />
          ) : (
            <span aria-hidden="true">{profileInitials(profile.displayName, email)}</span>
          )}
        </div>
        <div className={styles.headerText}>
          <h1 id="venture-profile-name">{profile.displayName}</h1>
          <p>{subtitle || email}</p>
        </div>
        <Link className={styles.editButton} href="/profile/edit">Edit</Link>
      </header>

      <nav className={styles.stats} aria-label="Your numbers">
        <Link className={styles.stat} href="/saved?tab=been">
          <strong>{beenCount}</strong>
          <span>{beenCount === 1 ? "Place been" : "Places been"}</span>
        </Link>
        <Link className={styles.stat} href="/saved">
          <strong>{data.savedCount}</strong>
          <span>Saved</span>
        </Link>
        <Link className={styles.stat} href="/saved">
          <strong>{data.outings.length}</strong>
          <span>{data.outings.length === 1 ? "Plan" : "Plans"}</span>
        </Link>
      </nav>

      <section className={styles.cityCard} aria-labelledby="your-winnipeg">
        <div className={styles.cityTop}>
          <h2 id="your-winnipeg">Your Winnipeg</h2>
          <span>
            {progress.visited} of {progress.total} popular areas
          </span>
        </div>
        <div
          className={styles.bar}
          role="progressbar"
          aria-label="Popular areas explored"
          aria-valuemin={0}
          aria-valuemax={progress.total}
          aria-valuenow={progress.visited}
        >
          <span style={{ width: `${progress.total ? progress.visited ? Math.max(4, (progress.visited / progress.total) * 100) : 0 : 0}%` }} />
        </div>
        {shownAreas.length > 0 ? (
          <ul className={styles.areaChips}>
            {shownAreas.map((area) => (
              <li key={area}>{area}</li>
            ))}
            {moreAreas > 0 ? <li>+{moreAreas}</li> : null}
          </ul>
        ) : (
          <p className={styles.cityHint}>
            Tap &ldquo;Been here?&rdquo; on a place to start filling in your map.
          </p>
        )}
        {progress.nextToTry ? (
          <p className={styles.cityHint}>
            Next to try:{" "}
            <Link href={`/explore?area=${encodeURIComponent(progress.nextToTry)}`}>
              {progress.nextToTry}
            </Link>
          </p>
        ) : null}
      </section>

      <section className={styles.section} id="badges" aria-labelledby="badges-title">
        <div className={styles.sectionHead}>
          <h2 id="badges-title">Badges</h2>
          <span className={styles.badgeCount}>
            {earnedBadges.length} of {badges.length}
          </span>
        </div>
        {earnedBadges.length > 0 ? (
          <ul className={styles.badgeGrid}>
            {earnedBadges.map((badge) => (
              <li key={badge.id} title={badge.description}>
                <BadgeMark badge={badge} />
                <strong>{badge.title}</strong>
              </li>
            ))}
          </ul>
        ) : (
          <p className={styles.sectionNote}>
            Earn badges by going to new places and new parts of Winnipeg.
          </p>
        )}
        {upNextBadges.length > 0 ? (
          <ul className={styles.badgeNext} aria-label="Closest badges">
            {upNextBadges.map((badge) => (
              <li key={badge.id}>
                <BadgeMark badge={badge} />
                <span>
                  <strong>{badge.title}</strong>
                  <small>{badge.description}</small>
                  <span
                    className={styles.badgeBar}
                    role="progressbar"
                    aria-label={`${badge.title} progress`}
                    aria-valuemin={0}
                    aria-valuemax={badge.target}
                    aria-valuenow={badge.current}
                  >
                    <span style={{ width: `${(badge.current / badge.target) * 100}%` }} />
                  </span>
                </span>
                <em>{badge.current}/{badge.target}</em>
              </li>
            ))}
          </ul>
        ) : null}
      </section>

      <section className={styles.section} aria-labelledby="up-next">
        <h2 id="up-next">Up next</h2>
        {upcoming ? (
          <Link
            className={styles.planCard}
            href={`/build-outing/results?saved=${encodeURIComponent(upcoming.planId)}`}
          >
            <span className={styles.dateBadge} aria-hidden="true">
              <small>{planBadge(upcoming.date).weekday}</small>
              <strong>{planBadge(upcoming.date).day}</strong>
            </span>
            <span className={styles.planText}>
              <strong>{upcoming.title}</strong>
              <small>
                {[
                  planClock(upcoming.requestedStartTime),
                  `${upcoming.stops.length} ${upcoming.stops.length === 1 ? "stop" : "stops"}`
                ].join(" · ")}
              </small>
            </span>
            <Chevron />
          </Link>
        ) : (
          <Link className={styles.planCard} href="/build-outing">
            <span className={`${styles.dateBadge} ${styles.dateBadgeEmpty}`} aria-hidden="true">+</span>
            <span className={styles.planText}>
              <strong>Nothing planned yet</strong>
              <small>Build an outing in a minute</small>
            </span>
            <Chevron />
          </Link>
        )}
      </section>

      {recent.length > 0 ? (
        <section className={styles.section} aria-labelledby="been-there">
          <div className={styles.sectionHead}>
            <h2 id="been-there">Places you&apos;ve been</h2>
            <Link href="/saved?tab=been">See all</Link>
          </div>
          <ul className={styles.visits}>
            {recent.map((visit) => {
              const listing = visit.listingSnapshot;
              return (
                <li key={visit.listingKey}>
                  <Link href={`/listings/${encodeURIComponent(listing.slug)}`}>
                    <span className={styles.visitPhoto}>
                      {listing.imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={listing.imageUrl} alt="" loading="lazy" />
                      ) : (
                        <span aria-hidden="true">{listing.name.charAt(0)}</span>
                      )}
                      {visit.wouldReturn ? (
                        <em className={styles.goBack}>
                          <svg viewBox="0 0 24 24" aria-hidden="true">
                            <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" />
                          </svg>
                          Go back
                        </em>
                      ) : null}
                    </span>
                    <strong>{listing.name}</strong>
                    <small>{visitedLabel(visit.visitedAt)}</small>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      <section className={styles.section} aria-labelledby="your-taste">
        <div className={styles.sectionHead}>
          <h2 id="your-taste">Your taste</h2>
          <Link href="/profile/preferences">Edit</Link>
        </div>
        {chips.length > 0 ? (
          <>
            <p className={styles.sectionNote}>Venture uses these to pick plans for you.</p>
            <ul className={styles.tasteChips}>
              {chips.map((chip) => (
                <li key={chip}>{chip}</li>
              ))}
            </ul>
          </>
        ) : (
          <Link className={styles.tasteEmpty} href="/profile/onboarding">
            <span>
              <strong>Tell Venture what you like</strong>
              <small>3 quick questions for better plans</small>
            </span>
            <Chevron />
          </Link>
        )}
      </section>

      <nav className={styles.menu} aria-label="Settings">
        <Link href="/profile/settings">
          Account &amp; notifications
          <Chevron />
        </Link>
        <ThemeSwitch className={styles.menuSwitch} />
        <Link href="/support">
          Help &amp; feedback
          <Chevron />
        </Link>
      </nav>

      <SignOutButton className={styles.signOut} />
    </div>
  );
}

function BadgeMark({ badge }: { badge: Badge }) {
  return (
    <span
      className={`${styles.badgeMark} ${badge.earned ? styles.badgeEarned : ""}`}
      aria-hidden="true"
    >
      <LineIcon name={badge.icon} />
    </span>
  );
}
