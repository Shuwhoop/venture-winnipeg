import type { Metadata } from "next";
import Link from "next/link";

import { getDataHealthReport } from "@/lib/admin/data-health";
import { buildReviewQueue } from "@/lib/admin/listing-review";
import { requireVentureAdmin } from "@/lib/auth/admin";

import ReviewQueue, { type ReviewItem } from "./review-queue";
import styles from "./review.module.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Review & publish | Venture Admin",
  description: "Check listings against their official source, then verify and publish them."
};

// Issues the buttons fix, so they aren't listed as "still missing".
const HANDLED_HERE = new Set([
  "unpublished",
  "unverified",
  "unchecked-source",
  "stale-source"
]);

export default async function ReviewPage() {
  await requireVentureAdmin();

  const report = await getDataHealthReport({ limit: 2000 });
  const queue = buildReviewQueue(report.records);

  const items: ReviewItem[] = queue.map((record) => ({
    key: record.key,
    entityType: record.entityType,
    id: record.id,
    name: record.name,
    category: record.category,
    place: [record.locationLabel, record.neighbourhood].filter(Boolean).join(" · "),
    startAt: record.startAt,
    status: record.status,
    sourceUrl: record.primarySourceUrl,
    stillMissing: record.issues
      .filter((current) => !HANDLED_HERE.has(current.code))
      .map((current) => current.label)
  }));

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <p className={styles.eyebrow}>VENTURE ADMIN</p>
        <h1>Review &amp; publish</h1>
        <p className={styles.intro}>
          For each listing: open the official source and check that the name, address and
          details match. Then press the button. Each one saves right away, and Venture records
          who checked it.
        </p>
        <p className={styles.back}>
          <Link href="/admin/data-health">← Back to Data Health</Link>
        </p>
      </header>

      <ReviewQueue items={items} />
    </main>
  );
}
