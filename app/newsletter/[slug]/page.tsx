import type { Metadata } from "next";

import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";

import {
  formatIssueDate,
  formatIssueTime,
  newsletterEditorialSectionLabels,
  splitParagraphs,
  storyLinkLabel,
  type NewsletterEditorialSection
} from "@/lib/newsletter/editorial-draft";
import {
  getPublicNewsletterIssue,
  type PublicNewsletterIssue
} from "@/lib/newsletter/public-issues";

import styles from "../zine.module.css";
import { ArrowIcon } from "@/components/arrow-icon";

export const revalidate = 600;

type Props = { params: Promise<{ slug: string }> };

const kickers: Record<string, string> = {
  the_move: "If you only do one thing this week, do this.",
  this_weekend: "Fill the calendar.",
  lowkey: "Slower, cheaper, a little stranger.",
  new_on_venture: "Fresh on our radar.",
  next_week: "Clip this one and stick it on the fridge.",
  boogie_bangers: "From our friends at Boogie Bangers.",
  custom: "One more thing."
};

// Only issues that were sent to subscribers. Drafts stay private.
const loadSentIssue = cache(async (slug: string): Promise<PublicNewsletterIssue | null> => {
  if (!/^[a-z0-9-]{1,120}$/.test(slug)) return null;
  try {
    const issue = await getPublicNewsletterIssue(slug);
    return issue && issue.status === "published" ? issue : null;
  } catch (error) {
    console.error("Newsletter issue could not be loaded", error);
    return null;
  }
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const issue = await loadSentIssue(slug);
  if (!issue) return { title: "The Thursday Venture" };
  return {
    title: `${issue.title} | The Thursday Venture`,
    description: issue.preheader || issue.intro || "A weekly Winnipeg zine from Venture."
  };
}

function Paragraphs({ text }: { text: string }) {
  return <>{splitParagraphs(text).map((lines, index) => (
    <p key={index}>{lines.map((line, i) => <span key={i}>{i ? <br /> : null}{line}</span>)}</p>
  ))}</>;
}

function sectionName(section: string): string {
  return newsletterEditorialSectionLabels[section as NewsletterEditorialSection] || "More to know";
}

// Links in an issue are either Venture paths or full web addresses.
function storyHref(url: string | null): string | null {
  if (!url) return null;
  if (url.startsWith("/") && !url.startsWith("//") && !url.startsWith("/\\")) return url;
  return /^https?:\/\//i.test(url) ? url : null;
}

export default async function NewsletterIssuePage({ params }: Props) {
  const { slug } = await params;
  const issue = await loadSentIssue(slug);
  if (!issue) notFound();

  // Group stories under their section, in the order they appear.
  const sections: { section: string; items: PublicNewsletterIssue["items"] }[] = [];
  for (const item of issue.items) {
    const last = sections[sections.length - 1];
    if (last && last.section === item.section) last.items.push(item);
    else sections.push({ section: item.section, items: [item] });
  }

  let number = 0;

  return (
    <main className={styles.page}>
      <Link className={styles.back} href="/newsletter">← All issues</Link>

      <header className={styles.masthead}>
        <div className={styles.strip}>
          <span>Winnipeg, MB</span>
          <span>{formatIssueDate(issue.sentAt) || "Thursday"}</span>
        </div>
        <h1>
          The Thursday
          <em>Venture.</em>
        </h1>
        <span className={styles.tape}>{issue.title}</span>
      </header>

      {issue.intro ? (
        <section className={styles.prose}>
          <p className={styles.greeting}>Hi there,</p>
          <Paragraphs text={issue.intro} />
        </section>
      ) : null}

      {sections.map(({ section, items }, sectionIndex) => (
        <section className={styles.section} key={`${section}-${sectionIndex}`}>
          <span className={styles.label}>{sectionName(section)}</span>
          <p className={styles.kicker}>{kickers[section] || "Venture edit."}</p>
          {items.map((item) => {
            number += 1;
            const date = formatIssueDate(item.eventDate);
            const start = formatIssueTime(item.startTime);
            const end = formatIssueTime(item.endTime);
            const when = [date, start ? (end ? `${start}–${end}` : start) : ""].filter(Boolean).join(" · ");
            const href = storyHref(item.url);
            const external = Boolean(href && !href.startsWith("/"));
            return (
              <article className={`${styles.story} ${section === "the_move" ? styles.storyMove : ""}`} key={item.id}>
                {item.imageUrl && /^https:\/\//i.test(item.imageUrl) ? (
                  // eslint-disable-next-line @next/next/no-img-element -- photos come from many hosts
                  <img alt="" loading="lazy" src={item.imageUrl} />
                ) : null}
                <span className={styles.number}>{String(number).padStart(2, "0")}</span>
                <div>
                  <h3>{item.title}</h3>
                  {when || item.venueName ? (
                    <div className={styles.meta}>
                      {when ? <span className={styles.stamp}>{when}</span> : null}
                      {item.venueName ? <span className={styles.venue}>@ {item.venueName}</span> : null}
                    </div>
                  ) : null}
                  {item.description ? <div className={styles.prose}><Paragraphs text={item.description} /></div> : null}
                  {href ? (
                    <a className={styles.storyLink} href={href} {...(external ? { rel: "noopener noreferrer", target: "_blank" } : {})}>
                      {storyLinkLabel(item.url || "")}
                    </a>
                  ) : null}
                </div>
              </article>
            );
          })}
        </section>
      ))}

      <section className={styles.note}>
        <span className={styles.label}>A note from us</span>
        <Paragraphs text={issue.closingNote || "Know something Venture should have caught? Send it in and help make the next issue sharper."} />
        <p className={styles.signoff}>— Venture, Winnipeg</p>
        <div className={styles.actions}>
          <Link className={styles.primary} href="/submit">Tip us off <ArrowIcon />
          </Link>
          <Link href="/newsletter#newsletter-signup">Get it on Thursday <ArrowIcon />
          </Link>
        </div>
      </section>
    </main>
  );
}
