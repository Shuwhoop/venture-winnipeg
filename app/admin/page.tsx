import type {
  Metadata
} from "next";
import Link from "next/link";

import {
  getAdminHubOverview,
  type AdminHubOverview
} from "@/lib/admin/admin-hub";
import {
  describeLoadError
} from "@/lib/admin/load-error";
import {
  requireVentureAdmin
} from "@/lib/auth/admin";

import styles from "./page.module.css";

export const dynamic =
  "force-dynamic";

export const metadata: Metadata = {
  title: "Admin | Venture",
  description:
    "Private workspace for Venture listings, submissions, and the newsletter."
};

// The everyday beta jobs. Every other admin tool is in the top menu.
const JOBS: readonly (readonly [href: string, title: string, description: string])[] = [
  ["/admin/import", "Add events and places", "Fill in a form or upload a CSV. Saved as drafts."],
  ["/admin/listings", "Listings", "Publish, fix, photograph or hide any place or event."],
  ["/admin/submissions", "Submissions", "Places and events people suggested."],
  ["/admin/reports", "Reports", "Corrections people flagged."],
  ["/admin/beta", "Tester feedback", "What beta testers said."],
  ["/admin/newsletter/studio", "Newsletter", "Write, preview and test this week's issue."],
  ["/admin/featured-outings", "Featured outings", "Hand-pick a route to feature for a set of dates."]
];

export default async function AdminHomePage() {
  await requireVentureAdmin();
  // If the counts fail, the rest of the page still loads and says why.
  let overview: AdminHubOverview | null = null;
  let loadError = "";

  try {
    overview = await getAdminHubOverview();
  } catch (error) {
    console.error("Admin home counts could not be loaded", error);
    loadError = describeLoadError(error);
  }

  // Counts that mean "you have something to do" are highlighted when above zero.
  const counts: readonly (readonly [href: string, label: string, value: number, isTodo: boolean])[] = overview
    ? [
        ["/admin/data-health", "Upcoming events", overview.futureEvents, false],
        ["/admin/data-health", "Listings to fix", overview.needsAttention, true],
        ["/admin/reports", "Open reports", overview.openReports, true],
        ["/admin/submissions", "New submissions", overview.pendingSubmissions, true]
      ]
    : [];

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <h1>Admin</h1>
        <Link href="/">View public site ›</Link>
      </header>

      {loadError ? (
        <p className={styles.loadError} role="alert">
          <strong>Counts unavailable.</strong> {loadError}
        </p>
      ) : null}

      <section
        aria-label="Today at a glance"
        className={styles.counts}
      >
        {counts.map(([href, label, value, isTodo]) => (
          <Link
            className={
              isTodo && value > 0
                ? `${styles.count} ${styles.todo}`
                : styles.count
            }
            href={href}
            key={label}
          >
            <strong>{value}</strong>
            <span>{label}</span>
          </Link>
        ))}
      </section>

      <section
        aria-labelledby="admin-jobs"
        className={styles.jobs}
      >
        <h2 id="admin-jobs">Jobs</h2>

        <ul>
          {JOBS.map(([href, title, description]) => (
            <li key={href}>
              <Link href={href}>
                <span>
                  <strong>{title}</strong>
                  <small>{description}</small>
                </span>
                <b aria-hidden="true">›</b>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <p className={styles.footnote}>
        Other tools (subscribers, claims, analytics) are under <strong>Menu</strong> at the top.
      </p>
    </main>
  );
}
