import type { Metadata } from "next";
import Link from "next/link";

import { requireVentureAdmin } from "@/lib/auth/admin";

import HoursUpload from "./hours-upload";
import styles from "./hours.module.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Load opening hours | Venture Admin",
  description: "Upload a batch from the hours sheet, preview it, then confirm."
};

export default async function HoursPage() {
  await requireVentureAdmin();

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <h1>Load opening hours</h1>
        <p>
          Upload a batch from the hours sheet (saved as .csv). You&apos;ll see exactly what
          changes before anything is saved.
        </p>
        <ul className={styles.rules}>
          <li>Only places with no hours yet are filled. Hours already entered are never overwritten.</li>
          <li>Each row needs a source_link and all 7 days. Write &quot;closed&quot; for closed days.</li>
          <li>Each place you fill can be undone from the <Link href="/admin/activity">Activity log</Link>.</li>
        </ul>
      </header>

      <HoursUpload />
    </main>
  );
}
