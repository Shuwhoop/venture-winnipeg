import type {
  Metadata
} from "next";

import {
  FeaturedOutingEditor
} from "@/components/admin/featured-outing-editor";
import {
  getFeaturedListingOptions,
  getFeaturedOutings
} from "@/lib/admin/featured-outings";
import {
  requireVentureAdmin
} from "@/lib/auth/admin";

import styles from "../trust-queues.module.css";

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

export default async function FeaturedOutingsPage() {
  await requireVentureAdmin();
  const [outings, options] = await Promise.all([
    getFeaturedOutings(),
    getFeaturedListingOptions()
  ]);

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <div>
          <p className={styles.eyebrow}>
            FEATURED OUTINGS
          </p>
          <h1>Featured outings</h1>
          <p>
            A hand-picked route with fixed stops, shown for the dates you set. Add a sponsor only when a partner paid; the public card will then say so. Not shown to the public yet.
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
              <FeaturedOutingEditor outing={outing} options={options} />
            </article>
          ))}
        </div>
      )}
    </main>
  );
}
