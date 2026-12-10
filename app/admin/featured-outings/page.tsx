import type {
  Metadata
} from "next";

import {
  FeaturedOutingEditor
} from "@/components/admin/featured-outing-editor";
import type {
  FeaturedOutingStats
} from "@/lib/admin/featured-outing-stats";
import {
  getFeaturedListingOptions,
  getFeaturedOutingStats,
  getFeaturedOutings,
  type FeaturedOutingView
} from "@/lib/admin/featured-outings";
import {
  requireVentureAdmin
} from "@/lib/auth/admin";

import styles from "../trust-queues.module.css";
import statStyles from "./featured-stats.module.css";

export const dynamic =
  "force-dynamic";

export const metadata: Metadata = {
  title: "Featured Outings | Venture Admin",
  description:
    "Hand-pick a fixed outing to feature for a set of dates."
};

function formatDay(value: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "UTC",
    month: "short",
    day: "numeric",
    year: "numeric"
  }).format(new Date(`${value}T00:00:00Z`));
}

function FeaturedStats({
  outing,
  stats
}: {
  outing: FeaturedOutingView;
  stats: FeaturedOutingStats | null | undefined;
}) {
  if (stats === null) {
    return (
      <section className={statStyles.stats}>
        <h3>Numbers for partners</h3>
        <p className={statStyles.note}>The numbers could not be loaded right now.</p>
      </section>
    );
  }

  const numbers: [string, number][] = [
    ["People who saw it", stats?.viewers ?? 0],
    ["Times seen", stats?.views ?? 0],
    ["Stop taps", stats?.stopTaps ?? 0],
    ["Started the outing", stats?.starts ?? 0],
    ["Saved the outing", stats?.saves ?? 0],
    ["Shared the outing", stats?.shares ?? 0]
  ];

  return (
    <section className={statStyles.stats}>
      <h3>Numbers for partners</h3>
      <dl className={statStyles.numbers}>
        {numbers.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value.toLocaleString("en-CA")}</dd>
          </div>
        ))}
      </dl>
      {outing.stops.length > 0 ? (
        <ol className={statStyles.stops}>
          {outing.stops.map((stop) => {
            const taps = stats?.stopTapsByListing[stop.id] ?? 0;
            return (
              <li key={`${stop.type}-${stop.id}`}>
                {stop.name}: {taps} {taps === 1 ? "tap" : "taps"}
              </li>
            );
          })}
        </ol>
      ) : null}
      <p className={statStyles.note}>
        Live site only, since the start date. &quot;Seen&quot; means at least half the Today card was on screen. Your own visits count too.
      </p>
    </section>
  );
}

export default async function FeaturedOutingsPage() {
  await requireVentureAdmin();
  const [outings, options] = await Promise.all([
    getFeaturedOutings(),
    getFeaturedListingOptions()
  ]);
  const earliestStart = outings.reduce<string | null>(
    (earliest, outing) =>
      !earliest || outing.startsOn < earliest ? outing.startsOn : earliest,
    null
  );
  const stats = earliestStart
    ? await getFeaturedOutingStats(earliestStart)
    : new Map<string, FeaturedOutingStats>();

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <div>
          <p className={styles.eyebrow}>
            FEATURED OUTINGS
          </p>
          <h1>Featured outings</h1>
          <p>
            A hand-picked route with fixed stops, shown for the dates you set. Add a sponsor only when a partner paid; the public card will then say so.
          </p>
        </div>
      </header>

      <article className={styles.card}>
        <header className={styles.cardHeader}>
          <div>
            <h2>New featured outing</h2>
            <p>Saved as a draft unless you choose Published.</p>
          </div>
        </header>
        <FeaturedOutingEditor options={options} />
      </article>

      {outings.length === 0 ? (
        <div className={styles.empty}>
          No featured outings yet.
        </div>
      ) : (
        <div className={styles.cards}>
          {outings.map((outing) => (
            <article className={styles.card} key={outing.id}>
              <header className={styles.cardHeader}>
                <div>
                  <h2>{outing.title}</h2>
                  <p>
                    {formatDay(outing.startsOn)} – {formatDay(outing.endsOn)}
                    {outing.sponsorName ? ` · Sponsored by ${outing.sponsorName}` : ""}
                    {outing.stops.some((stop) => stop.listingStatus !== "published")
                      ? " · Has a stop that is not published"
                      : ""}
                  </p>
                </div>
                <span className={styles.badge}>
                  {outing.status}
                </span>
              </header>
              <FeaturedStats outing={outing} stats={stats ? stats.get(outing.id.toLowerCase()) : null} />
              <FeaturedOutingEditor outing={outing} options={options} />
            </article>
          ))}
        </div>
      )}
    </main>
  );
}
