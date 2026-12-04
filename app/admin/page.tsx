import type {
  Metadata
} from "next";
import Link from "next/link";

import {
  getAdminHubOverview
} from "@/lib/admin/admin-hub";
import {
  requireVentureAdmin
} from "@/lib/auth/admin";

import styles from "./page.module.css";

export const dynamic =
  "force-dynamic";

export const metadata: Metadata = {
  title: "Admin Workspace | Venture",
  description:
    "Private workspace for Venture listings, submissions, and the newsletter."
};

type AdminCard = readonly [
  href: string,
  icon: string,
  title: string,
  description: string
];

// The everyday beta workflow: add content, keep it accurate, answer people,
// send the newsletter. Everything else stays reachable under "More tools".
const EVERYDAY_SECTIONS: readonly {
  eyebrow: string;
  title: string;
  cards: readonly AdminCard[];
}[] = [
  {
    eyebrow: "CONTENT",
    title: "Add and fix what people see",
    cards: [
      ["/admin/data-health", "▤", "Listings", "Search every place and event, then edit, publish, or hide it."],
      ["/admin/import", "⇧", "Add events and places", "Fill in a form or upload a CSV. Everything is saved as a draft."]
    ]
  },
  {
    eyebrow: "INBOX",
    title: "Answer what people send in",
    cards: [
      ["/admin/submissions", "+", "Submissions", "Places and events suggested by the community."],
      ["/admin/reports", "!", "Reports", "Corrections people flagged on listing pages."],
      ["/admin/beta", "◌", "Tester feedback", "What beta testers said and how useful they found Venture."]
    ]
  },
  {
    eyebrow: "NEWSLETTER",
    title: "The Thursday Venture",
    cards: [
      ["/admin/newsletter/studio", "✉", "Newsletter studio", "Write, preview, and test this week's issue."]
    ]
  }
];

const MORE_TOOLS: readonly AdminCard[] = [
  ["/admin/quick-repair", "✎", "Quick repair", "Fix common listing fields in bulk."],
  ["/admin/newsletter", "◎", "Subscribers", "Newsletter subscriber list and consent records."],
  ["/admin/claims", "✓", "Business claims", "Verify owners and authorized business representatives."],
  ["/admin/inventory-plan", "▦", "Inventory plan", "Which categories and neighbourhoods need depth next."],
  ["/admin/beta-readiness", "🚦", "Beta readiness", "Launch blockers, system checks, and the testing checklist."],
  ["/admin/pwa-readiness", "▣", "App install readiness", "Installation, offline support, icons, and updates."],
  ["/admin/analytics", "▥", "Analytics", "Sessions, funnels, retention, and inventory behaviour."],
  ["/admin/users", "◉", "Profiles", "Account readiness and sync adoption, without user content."],
  ["/admin/experiments", "A/B", "Experiments", "Compare product variants."],
  ["/admin/recommendations", "↗", "Recommendations", "Outing completion, saves, shares, and variety."],
  ["/admin/data-pipeline", "⌁", "Data pipeline", "Event tracking quality and duplicates."]
];

function AdminCardLink({
  card
}: {
  card: AdminCard;
}) {
  const [href, icon, title, description] = card;

  return (
    <Link
      className={styles.card}
      href={href}
    >
      <span className={styles.icon}>
        {icon}
      </span>
      <span>
        <strong>{title}</strong>
        <small>{description}</small>
      </span>
      <b aria-hidden="true">›</b>
    </Link>
  );
}

export default async function AdminHomePage() {
  await requireVentureAdmin();
  const overview =
    await getAdminHubOverview();

  return (
    <main className={styles.page}>
      <section className={styles.hero}>
        <div>
          <p className={styles.eyebrow}>
            VENTURE ADMIN WORKSPACE
          </p>
          <h1>What needs doing today.</h1>
          <p>
            Keep listings accurate, add this week&apos;s events, answer what people send in, and get the newsletter out. Everything else is under More tools.
          </p>
        </div>

        <div className={styles.heroActions}>
          <Link href="/admin/data-health">
            Listings
          </Link>
          <Link href="/admin/import">
            Add events
          </Link>
          <Link href="/">
            View public site
          </Link>
          <Link href="/build-outing">
            Test outing builder
          </Link>
        </div>
      </section>

      {overview.claimsMigrationRequired ? (
        <div className={styles.notice}>
          Apply <code>supabase/migrations/20260721023000_create_business_claim_requests.sql</code> before public business claims can be collected and reviewed.
        </div>
      ) : null}

      <section className={styles.metrics}>
        <article className={styles.metric}>
          <span>Upcoming events</span>
          <strong>{overview.futureEvents}</strong>
          <small>Published and still ahead</small>
        </article>
        <article className={styles.metric}>
          <span>Needs attention</span>
          <strong>{overview.needsAttention}</strong>
          <small>Listings with missing or stale details</small>
        </article>
        <article className={styles.metric}>
          <span>Open reports</span>
          <strong>{overview.openReports}</strong>
          <small>Corrections waiting for review</small>
        </article>
        <article className={styles.metric}>
          <span>Submissions</span>
          <strong>{overview.pendingSubmissions}</strong>
          <small>Suggestions waiting for review</small>
        </article>
      </section>

      {EVERYDAY_SECTIONS.map((section) => (
        <section
          className={styles.section}
          key={section.title}
        >
          <header className={styles.sectionHeader}>
            <span>{section.eyebrow}</span>
            <h2>{section.title}</h2>
          </header>

          <div className={styles.cards}>
            {section.cards.map((card) => (
              <AdminCardLink
                card={card}
                key={card[0]}
              />
            ))}
          </div>
        </section>
      ))}

      <details className={styles.moreTools}>
        <summary>
          More tools
          <small>Analytics, experiments, readiness checks, claims and planning</small>
        </summary>

        <div className={styles.cards}>
          {MORE_TOOLS.map((card) => (
            <AdminCardLink
              card={card}
              key={card[0]}
            />
          ))}
        </div>
      </details>
    </main>
  );
}
