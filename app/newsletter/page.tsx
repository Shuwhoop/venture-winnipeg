import type { Metadata } from "next";

import Link from "next/link";

import NewsletterSignup from "@/components/newsletter-signup/newsletter-signup";
import { formatIssueDate } from "@/lib/newsletter/editorial-draft";
import {
  getPublicNewsletterIssueSummaries,
  type PublicNewsletterIssueSummary
} from "@/lib/newsletter/public-issues";

import styles from "./zine.module.css";
import { ArrowIcon } from "@/components/arrow-icon";

export const metadata: Metadata = {
  title: "The Thursday Venture | Venture by Boogie Bangers",
  description:
    "A weekly Winnipeg zine in your inbox: the shows, food, free finds and openings actually worth putting your boots on for. Every Thursday."
};

// The archive changes once a week; refresh it every 10 minutes.
export const revalidate = 600;

async function loadBackIssues(): Promise<PublicNewsletterIssueSummary[]> {
  try {
    const issues = await getPublicNewsletterIssueSummaries();
    // Only issues that were actually sent. Drafts are never shown here.
    return issues.filter((issue) => issue.status === "published");
  } catch (error) {
    console.error("Newsletter back issues could not be loaded", error);
    return [];
  }
}

const inside = [
  ["The Move", "If you only do one thing this week, do this."],
  ["This Weekend", "Shows, games, parties, markets. Friday to Sunday, sorted."],
  ["Lowkey", "Slower, cheaper, a little stranger. Free finds and small rooms."],
  ["New on Venture", "Places that just opened or just got good."],
  ["Next Week", "The stuff that sells out. Clip it and stick it on the fridge."]
] as const;

export default async function NewsletterPage() {
  const backIssues = await loadBackIssues();

  return (
    <main className={styles.page}>
      <header className={styles.masthead}>
        <div className={styles.strip}>
          <span>Winnipeg, MB</span>
          <span>Out every Thursday</span>
        </div>

        <h1>
          The Thursday
          <em>Venture.</em>
        </h1>

        <p className={styles.dek}>
          A weekly Winnipeg zine in your inbox. Edited by people who actually
          go out, checked before it goes out, and short enough to read with
          your coffee.
        </p>

        <span className={styles.tape}>Free · one email a week · unsubscribe anytime</span>
      </header>

      <div id="newsletter-signup" className={styles.signup}>
        <NewsletterSignup placement="page" />
      </div>

      <section className={styles.sheet} aria-labelledby="inside-heading">
        <span className={styles.label}>What&apos;s inside</span>
        <h2 id="inside-heading">Every issue, roughly in this order.</h2>
        <ol className={styles.contents}>
          {inside.map(([name, line], index) => (
            <li key={name}>
              <span className={styles.number}>{String(index + 1).padStart(2, "0")}</span>
              <div>
                <strong>{name}</strong>
                <p>{line}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className={styles.sheet} aria-labelledby="back-issues-heading">
        <span className={styles.label}>Back issues</span>
        <h2 id="back-issues-heading">Read the last few.</h2>
        {backIssues.length ? (
          <ul className={styles.issues}>
            {backIssues.map((issue) => (
              <li key={issue.id}>
                <Link href={`/newsletter/${issue.slug}`}>
                  <span className={styles.stamp}>
                    {formatIssueDate(issue.sentAt) || "Sent"}
                  </span>
                  <strong>{issue.title}</strong>
                  {issue.preheader || issue.intro ? (
                    <span className={styles.issueDek}>{issue.preheader || issue.intro}</span>
                  ) : null}
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className={styles.empty}>
            The first issue is on the press. Sign up above and it lands in
            your inbox on Thursday.
          </p>
        )}
      </section>

      <section className={styles.note}>
        <span className={styles.label}>A note from us</span>
        <p>
          We check venue sites and organisers first, and we only include
          things we&apos;d tell a friend about. If we missed something good,
          tell us. That&apos;s half of how the next issue gets made.
        </p>
        <p className={styles.signoff}>— Venture, Winnipeg</p>
        <div className={styles.actions}>
          <Link className={styles.primary} href="/submit">Tip us off <ArrowIcon />
          </Link>
          <a href="#newsletter-signup">Get it on Thursday <ArrowIcon />
          </a>
        </div>
      </section>
    </main>
  );
}
