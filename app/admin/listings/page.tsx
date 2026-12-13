import type { Metadata } from "next";

import { getDataHealthReport } from "@/lib/admin/data-health";
import type { HubRecord, HubTab } from "@/lib/admin/listings-hub";
import { describeLoadError } from "@/lib/admin/load-error";
import { requireVentureAdmin } from "@/lib/auth/admin";
import { WINNIPEG_NEIGHBOURHOODS } from "@/lib/winnipeg-neighbourhoods";

import styles from "../page.module.css";
import ListingsHub from "./listings-hub";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Listings | Venture Admin",
  description: "Private Venture hub to publish, fix and hide listings."
};

const TABS: HubTab[] = ["drafts", "fix", "published", "hidden", "all"];

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function ListingsHubPage({ searchParams }: PageProps) {
  await requireVentureAdmin();

  const params = await searchParams;
  const rawTab = Array.isArray(params.tab) ? params.tab[0] : params.tab;
  const rawSearch = Array.isArray(params.q) ? params.q[0] : params.q;
  const initialTab = TABS.includes(rawTab as HubTab) ? (rawTab as HubTab) : "drafts";

  let report: Awaited<ReturnType<typeof getDataHealthReport>>;

  try {
    // "everything" includes hidden listings, so the Hidden tab can show
    // them and they can be restored here.
    report = await getDataHealthReport({ status: "everything", limit: 5000 });
  } catch (error) {
    console.error("Admin listings could not be loaded", error);
    return (
      <main className={styles.page}>
        <p className={styles.loadError} role="alert">
          <strong>Listings could not be loaded.</strong> {describeLoadError(error)}
        </p>
      </main>
    );
  }

  const records: HubRecord[] = report.records.map((record) => ({
    key: record.key,
    entityType: record.entityType,
    id: record.id,
    slug: record.slug,
    name: record.name,
    category: record.category,
    status: record.status,
    neighbourhood: record.neighbourhood,
    primarySourceUrl: record.primarySourceUrl,
    issues: record.issues,
    imageUrl: record.imageUrl,
    startAt: record.startAt,
    locationLabel: record.locationLabel
  }));

  return (
    <ListingsHub
      records={records}
      areas={WINNIPEG_NEIGHBOURHOODS}
      initialTab={initialTab}
      initialSearch={(rawSearch ?? "").slice(0, 100)}
    />
  );
}
