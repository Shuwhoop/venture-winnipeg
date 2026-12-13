import type { Metadata } from "next";
import Link from "next/link";

import {
  getDataHealthReport,
  type DataHealthRecord
} from "@/lib/admin/data-health";
import { groupDuplicates } from "@/lib/admin/place-audit";
import { requireVentureAdmin } from "@/lib/auth/admin";
import HideListingButton from "../../listings/hide-listing-button";

import styles from "./duplicates.module.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Possible duplicates | Venture Admin",
  description: "Places that look like the same business listed twice."
};

const RETURN_TO = "/admin/data-health/duplicates";

const TRUSTED = new Set(["official_source", "verified_venture", "verified_business"]);

// The listing to keep: live beats draft, checked beats unchecked, then fewer problems.
function keepScore(record: DataHealthRecord): number {
  return (
    (record.status === "published" ? 1000 : 0) +
    (TRUSTED.has(record.verificationStatus) ? 100 : 0) +
    (record.primarySourceUrl ? 50 : 0) -
    record.issues.length
  );
}

export default async function DuplicatesPage() {
  await requireVentureAdmin();

  const report = await getDataHealthReport({ entityType: "place", limit: 5000 });
  // Same matching rules as the place audit script (lib/admin/place-audit.ts).
  const groups = groupDuplicates(
    report.records.map((record) => ({
      ...record,
      verification_status: record.verificationStatus,
      address_line1: record.locationLabel
    }))
  );

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <Link href="/admin/data-health" className={styles.back}>
          ← Data health
        </Link>
        <h1>Possible duplicates</h1>
        <p>
          {groups.length === 0
            ? "No places look like duplicates. Nice."
            : `${groups.length} ${groups.length === 1 ? "group" : "groups"} to check. `}
          {groups.length > 0
            ? "Keep the best listing and hide the others. Hiding takes them off the site; nothing is deleted and you can restore them from Listings."
            : null}
        </p>
      </header>

      {groups.map((group) => {
        const sorted = [...group].sort((a, b) => keepScore(b) - keepScore(a));

        return (
          <section key={sorted.map((member) => member.id).join("-")} className={styles.group}>
            <ul className={styles.members}>
              {sorted.map((record, index) => (
                <li key={record.id} className={index === 0 ? styles.keep : undefined}>
                  {index === 0 ? <span className={styles.keepBadge}>Suggested keep</span> : null}
                  <strong>{record.name}</strong>
                  <span>
                    {[record.locationLabel ?? "No address", record.neighbourhood]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                  <span className={styles.meta}>
                    {record.status} · {record.verificationStatus.replaceAll("_", " ")} ·{" "}
                    {record.issues.length === 1 ? "1 problem" : `${record.issues.length} problems`}
                  </span>
                  <div className={styles.actions}>
                    {record.primarySourceUrl ? (
                      <a href={record.primarySourceUrl} target="_blank" rel="noreferrer">
                        Source ↗
                      </a>
                    ) : null}
                    {record.status === "published" ? (
                      <Link href={record.publicPath} target="_blank">
                        View ↗
                      </Link>
                    ) : null}
                    <Link
                      href={`/admin/listings/place/${record.id}?returnTo=${encodeURIComponent(RETURN_TO)}`}
                    >
                      Repair
                    </Link>
                    <HideListingButton
                      entityType="place"
                      id={record.id}
                      name={record.name}
                      hidden={false}
                      returnTo={RETURN_TO}
                      className={styles.hide}
                    />
                  </div>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </main>
  );
}
