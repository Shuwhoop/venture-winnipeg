import type { Metadata } from "next";
import Link from "next/link";

import { requireVentureAdmin } from "@/lib/auth/admin";
import { getVenueOptions } from "@/lib/admin/venue-options";
import type { ListingEntityType } from "@/lib/admin/listing-form";

import AddListingForm from "./add-listing-form";
import InventoryImportWorkbench from "./import-workbench";
import styles from "./add-listing.module.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Add to Venture | Venture Admin",
  description: "Add places and events one at a time or from a CSV. Everything is saved as a private draft."
};

type SearchParams = Record<string, string | string[] | undefined>;

type PageProps = {
  searchParams: Promise<SearchParams>;
};

type Mode = "form" | "csv";

function firstValue(value: string | string[] | undefined): string {
  return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

function href(type: ListingEntityType, mode: Mode): string {
  return `/admin/import?type=${type}&mode=${mode}`;
}

export default async function AddToVenturePage({ searchParams }: PageProps) {
  await requireVentureAdmin();
  const params = await searchParams;

  const type: ListingEntityType = firstValue(params.type) === "place" ? "place" : "event";
  const mode: Mode = firstValue(params.mode) === "csv" ? "csv" : "form";

  const venues =
    type === "event" && mode === "form" ? await getVenueOptions() : [];
  // "Venue not here? Add it" opens this page with the typed name filled in.
  const initialName = type === "place" ? firstValue(params.name).trim().slice(0, 180) : "";

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <h1>Add to Venture</h1>
        <p>Everything you add is saved as a private draft. Publish it once it looks right.</p>
        <nav className={styles.headerLinks} aria-label="Related admin pages">
          <Link href="/admin/listings?tab=drafts">Listings</Link>
          <Link href="/admin/import/history">Past uploads</Link>
        </nav>
      </header>

      <nav className={styles.switcher} aria-label="What are you adding?">
        <Link href={href("event", mode)} aria-current={type === "event" ? "page" : undefined}>
          Event
        </Link>
        <Link href={href("place", mode)} aria-current={type === "place" ? "page" : undefined}>
          Place
        </Link>
      </nav>

      <nav className={styles.switcher} aria-label="How are you adding it?">
        <Link href={href(type, "form")} aria-current={mode === "form" ? "page" : undefined}>
          Fill in a form
        </Link>
        <Link href={href(type, "csv")} aria-current={mode === "csv" ? "page" : undefined}>
          Upload a CSV
        </Link>
      </nav>

      <section className={styles.panel}>
        {mode === "form" ? (
          <AddListingForm key={type} entityType={type} venues={venues} initialName={initialName} />
        ) : (
          <InventoryImportWorkbench key={type} defaultType={type} />
        )}
      </section>
    </main>
  );
}
