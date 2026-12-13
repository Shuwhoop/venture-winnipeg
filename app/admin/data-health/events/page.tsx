import type { Metadata } from "next";
import Link from "next/link";

import {
  UPCOMING_DRAFT_DAYS,
  buildEventTidyReport,
  type EventTidyReport,
  type TidyEvent
} from "@/lib/admin/event-tidy";
import { loadTidyEvents } from "@/lib/admin/event-tidy-loader";
import { describeLoadError } from "@/lib/admin/load-error";
import { requireVentureAdmin } from "@/lib/auth/admin";

import HideListingButton from "../../listings/hide-listing-button";
import { markEventsFinished } from "./actions";
import styles from "./events-tidy.module.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Events tidy-up | Venture Admin",
  description: "Finished, upcoming draft and duplicate events in one place."
};

const RETURN_TO = "/admin/data-health/events";

const dateFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Winnipeg",
  weekday: "short",
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit"
});

function when(event: TidyEvent): string {
  const date = new Date(event.startAt);
  const label = Number.isFinite(date.getTime()) ? dateFormat.format(date) : "Unknown date";
  return [label, event.venueName].filter(Boolean).join(" · ");
}

function editHref(event: TidyEvent): string {
  return `/admin/listings/event/${event.id}?returnTo=${encodeURIComponent(RETURN_TO)}`;
}

function EventRow({ event, children }: { event: TidyEvent; children?: React.ReactNode }) {
  return (
    <li className={styles.row}>
      <div>
        <strong>{event.title}</strong>
        <span className={styles.meta}>
          {when(event)}
          {event.status !== "published" ? ` · ${event.status}` : ""}
        </span>
      </div>
      <div className={styles.rowActions}>
        <Link href={editHref(event)}>Edit</Link>
        {children}
      </div>
    </li>
  );
}

export default async function EventsTidyPage({
  searchParams
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireVentureAdmin();
  const params = await searchParams;
  const rawNotice = Array.isArray(params.notice) ? params.notice[0] : params.notice;
  const notice = rawNotice?.slice(0, 200) ?? "";

  let report: EventTidyReport | null = null;
  let loadError = "";

  try {
    report = buildEventTidyReport(await loadTidyEvents(), new Date());
  } catch (error) {
    console.error("Events tidy-up could not be loaded", error);
    loadError = describeLoadError(error);
  }

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <h1>Events tidy-up</h1>
        <p>
          Finished events still marked live, drafts happening soon, and events that look
          like duplicates. <Link href="/admin/data-health">← Data Health</Link>
        </p>
      </header>

      {notice ? <p className={styles.notice} role="status">{notice}</p> : null}

      {loadError || !report ? (
        <p className={styles.notice} role="alert">The events did not load. {loadError}</p>
      ) : (
        <>
          <section className={styles.section} aria-labelledby="over-heading">
            <div className={styles.sectionTop}>
              <h2 id="over-heading">Finished but still marked live ({report.overButLive.length})</h2>
              {report.overButLive.length > 1 ? (
                <form action={markEventsFinished}>
                  {report.overButLive.map((event) => (
                    <input key={event.id} type="hidden" name="id" value={event.id} />
                  ))}
                  <button type="submit" className={`${styles.button} ${styles.primary}`}>
                    Mark all {report.overButLive.length} finished
                  </button>
                </form>
              ) : null}
            </div>
            <p>
              The public site already stops showing these once they expire. Marking them
              finished keeps your counts and lists honest.
            </p>
            {report.overButLive.length === 0 ? (
              <p className={styles.empty}>None. Everything live is still to come.</p>
            ) : (
              <ul className={styles.list}>
                {report.overButLive.map((event) => (
                  <EventRow key={event.id} event={event}>
                    <form action={markEventsFinished}>
                      <input type="hidden" name="id" value={event.id} />
                      <button type="submit" className={styles.button}>Mark finished</button>
                    </form>
                  </EventRow>
                ))}
              </ul>
            )}
          </section>

          <section className={styles.section} aria-labelledby="drafts-heading">
            <div className={styles.sectionTop}>
              <h2 id="drafts-heading">
                Drafts in the next {UPCOMING_DRAFT_DAYS} days ({report.upcomingDrafts.length})
              </h2>
              {report.upcomingDrafts.length > 0 ? (
                <Link href="/admin/data-health/review">Review &amp; publish →</Link>
              ) : null}
            </div>
            <p>Not on the public site yet. Check and publish them, or hide them, before they happen.</p>
            {report.upcomingDrafts.length === 0 ? (
              <p className={styles.empty}>None waiting.</p>
            ) : (
              <ul className={styles.list}>
                {report.upcomingDrafts.map((event) => (
                  <EventRow key={event.id} event={event} />
                ))}
              </ul>
            )}
          </section>

          <section className={styles.section} aria-labelledby="duplicates-heading">
            <h2 id="duplicates-heading">Possible duplicates ({report.duplicateGroups.length})</h2>
            <p>
              Same venue at the same time, or the same title on the same day. Keep the best one
              and hide the rest.
            </p>
            {report.duplicateGroups.length === 0 ? (
              <p className={styles.empty}>No likely duplicates.</p>
            ) : (
              report.duplicateGroups.map((group) => (
                <ul key={group.map((event) => event.id).join("|")} className={`${styles.list} ${styles.group}`}>
                  {group.map((event) => (
                    <EventRow key={event.id} event={event}>
                      <HideListingButton
                        className={styles.button}
                        entityType="event"
                        id={event.id}
                        name={event.title}
                        hidden={false}
                        returnTo={RETURN_TO}
                      />
                    </EventRow>
                  ))}
                </ul>
              ))
            )}
          </section>
        </>
      )}
    </main>
  );
}
