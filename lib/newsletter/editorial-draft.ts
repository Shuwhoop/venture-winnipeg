export const newsletterEditorialSections = [
  "the_move",
  "this_weekend",
  "lowkey",
  "new_on_venture",
  "next_week",
  "boogie_bangers",
  "custom"
] as const;

export type NewsletterEditorialSection =
  (typeof newsletterEditorialSections)[number];

export type NewsletterEditorialItem = {
  id?: string;
  section: NewsletterEditorialSection;
  title: string;
  description: string;
  url: string;
  imageUrl: string;
  editorNote: string;
  eventDate: string;
  startTime: string;
  endTime: string;
  venueName: string;
  sortOrder: number;
};

export type NewsletterEditorialIssue = {
  id?: string;
  title: string;
  subject: string;
  preheader: string;
  intro: string;
  closingNote: string;
  items: NewsletterEditorialItem[];
};

export const newsletterEditorialSectionLabels: Record<
  NewsletterEditorialSection,
  string
> = {
  the_move: "The Move",
  this_weekend: "This Weekend",
  lowkey: "Lowkey",
  new_on_venture: "New on Venture",
  next_week: "Next Week",
  boogie_bangers: "From Boogie Bangers",
  custom: "More to Know"
};

export function emptyNewsletterEditorialItem(
  sortOrder = 10
): NewsletterEditorialItem {
  return {
    section: "this_weekend",
    title: "",
    description: "",
    url: "",
    imageUrl: "",
    editorNote: "",
    eventDate: "",
    startTime: "",
    endTime: "",
    venueName: "",
    sortOrder
  };
}

// ---------------------------------------------------------------------------
// Pure helpers for the newsletter studio. No imports, so tests can load this
// file directly with Node.

// One line of guidance per section, shown under the section picker.
export const newsletterEditorialSectionTips: Record<
  NewsletterEditorialSection,
  string
> = {
  the_move:
    "The one thing to do this week. Pick just one and say plainly why it beats everything else.",
  this_weekend:
    "Friday to Sunday plans. Lead with what it is, then when, then why it's worth leaving the house.",
  lowkey:
    "Slower, cheaper or stranger. Good for people who don't want a crowd.",
  new_on_venture:
    "A new place or listing on Venture. Say what's new and who it's for.",
  next_week:
    "Worth planning ahead for: tickets, reservations or things that sell out.",
  boogie_bangers: "A note or pick from the Boogie Bangers side.",
  custom: "Anything else readers should know: news, a heads-up, a tip."
};

const MAX_TITLE = 500;
const MAX_TEXT = 5000;

function cleanText(value: unknown, max = MAX_TEXT): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

export function cleanEditorialDate(value: unknown): string {
  const text = cleanText(value, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : "";
}

export function cleanEditorialTime(value: unknown): string {
  const text = cleanText(value, 8);
  return /^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(text)
    ? text.slice(0, 5)
    : "";
}

function cleanSection(value: unknown): NewsletterEditorialSection {
  return typeof value === "string" &&
    (newsletterEditorialSections as readonly string[]).includes(value)
    ? (value as NewsletterEditorialSection)
    : "this_weekend";
}

// Reads an issue sent by the studio. Stories without a title are dropped.
export function parseNewsletterEditorialIssue(
  value: unknown
): NewsletterEditorialIssue | null {
  if (!value || typeof value !== "object") return null;

  const record = value as Record<string, unknown>;
  const rawItems = Array.isArray(record.items) ? record.items : [];

  const items: NewsletterEditorialItem[] = rawItems
    .filter((item) => item && typeof item === "object")
    .map((item, index) => {
      const row = item as Record<string, unknown>;
      return {
        id: cleanText(row.id, 100) || undefined,
        section: cleanSection(row.section),
        title: cleanText(row.title, MAX_TITLE),
        description: cleanText(row.description),
        url: cleanText(row.url, 1000),
        imageUrl: cleanText(row.imageUrl, 1500),
        editorNote: cleanText(row.editorNote, 2000),
        eventDate: cleanEditorialDate(row.eventDate),
        startTime: cleanEditorialTime(row.startTime),
        endTime: cleanEditorialTime(row.endTime),
        venueName: cleanText(row.venueName, MAX_TITLE),
        sortOrder: (index + 1) * 10
      };
    })
    .filter((item) => item.title);

  return {
    id: cleanText(record.id, 100) || undefined,
    title: cleanText(record.title, MAX_TITLE),
    subject: cleanText(record.subject, 140),
    preheader: cleanText(record.preheader, MAX_TITLE),
    intro: cleanText(record.intro),
    closingNote: cleanText(record.closingNote),
    items
  };
}

export function wordCount(text: string): number {
  const words = text.trim().match(/\S+/g);
  return words ? words.length : 0;
}

// Blank lines start a new paragraph; single line breaks stay inside one.
export function splitParagraphs(text: string): string[][] {
  return text
    .replace(/\r\n?/g, "\n")
    .split(/\n\s*\n/)
    .map((block) =>
      block
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean)
    )
    .filter((lines) => lines.length > 0);
}

// The words on a story's button in the email.
export function storyLinkLabel(url: string): string {
  const value = url.trim();
  if (!value) return "More on Venture →";
  if (value.startsWith("/listings/")) return "See it on Venture →";
  if (value.startsWith("/")) return "Open in Venture →";
  if (/ticket/i.test(value)) return "Get tickets →";
  return "Get the details →";
}

function isSafeStoryLink(url: string): boolean {
  if (!url) return true;
  if (url.startsWith("/") && !url.startsWith("//") && !url.startsWith("/\\")) {
    return true;
  }
  return /^https?:\/\/[^\s]+$/i.test(url);
}

// Puts stories of the same section next to each other, keeping the order
// in which each section first appears and the order inside each section.
export function groupStoriesBySection(
  items: NewsletterEditorialItem[]
): NewsletterEditorialItem[] {
  const order: NewsletterEditorialSection[] = [];
  for (const item of items) {
    if (!order.includes(item.section)) order.push(item.section);
  }
  return order.flatMap((section) =>
    items.filter((item) => item.section === section)
  );
}

export type NewsletterCheck = {
  level: "fix" | "tip";
  text: string;
  story?: number; // index into issue.items
};

// Plain-language checks shown beside the editor. "fix" ones would make the
// email wrong; "tip" ones would make it better. todayKey is YYYY-MM-DD.
export function checkNewsletterIssue(
  issue: NewsletterEditorialIssue,
  todayKey: string
): NewsletterCheck[] {
  const checks: NewsletterCheck[] = [];
  const subject = issue.subject.trim();

  if (!issue.title.trim()) {
    checks.push({ level: "fix", text: "Give the issue a title." });
  }
  if (!subject) {
    checks.push({ level: "fix", text: "Add an email subject." });
  } else if (subject.length > 60) {
    checks.push({
      level: "tip",
      text: `Subject is ${subject.length} characters; phones cut off around 60.`
    });
  }
  if (!issue.preheader.trim()) {
    checks.push({
      level: "tip",
      text: "Add an inbox preview line; it shows next to the subject."
    });
  }
  if (!issue.intro.trim()) {
    checks.push({
      level: "tip",
      text: "Write a short opening: what this week in Winnipeg feels like."
    });
  }

  const titled = issue.items.filter((item) => item.title.trim());
  if (titled.length < 3) {
    checks.push({
      level: "tip",
      text: `${titled.length} stor${titled.length === 1 ? "y" : "ies"} so far; 4 to 8 reads best.`
    });
  } else if (titled.length > 12) {
    checks.push({
      level: "tip",
      text: `${titled.length} stories is a lot; cut to the best 8 to 10.`
    });
  }

  const moves = titled.filter((item) => item.section === "the_move").length;
  if (titled.length && moves === 0) {
    checks.push({
      level: "tip",
      text: "Pick one story as The Move, the thing to do if you only do one."
    });
  } else if (moves > 1) {
    checks.push({
      level: "tip",
      text: `${moves} stories are The Move; keep it to one.`
    });
  }

  const seen = new Set<NewsletterEditorialSection>();
  let split = false;
  issue.items.forEach((item, index) => {
    const previous = issue.items[index - 1];
    if (previous && previous.section !== item.section && seen.has(item.section)) {
      split = true;
    }
    seen.add(item.section);
  });
  if (split) {
    checks.push({
      level: "tip",
      text: "A section is split in two places; use “Group by section”."
    });
  }

  issue.items.forEach((item, index) => {
    const name = item.title.trim() ? `“${item.title.trim()}”` : `Story ${index + 1}`;
    if (!item.title.trim()) {
      checks.push({
        level: "fix",
        text: `${name} has no title, so it won't be saved.`,
        story: index
      });
      return;
    }
    if (item.eventDate && item.eventDate < todayKey) {
      checks.push({ level: "fix", text: `${name} is dated in the past.`, story: index });
    }
    if (item.startTime && item.endTime && item.endTime < item.startTime && item.endTime > "05:00") {
      checks.push({ level: "fix", text: `${name} ends before it starts.`, story: index });
    }
    if (!isSafeStoryLink(item.url.trim())) {
      checks.push({
        level: "fix",
        text: `${name}: the link must start with https:// or /.`,
        story: index
      });
    }
    if (item.imageUrl.trim() && !/^https:\/\//i.test(item.imageUrl.trim())) {
      checks.push({
        level: "fix",
        text: `${name}: the photo link must start with https://.`,
        story: index
      });
    }
    const words = wordCount(item.description);
    if (!words) {
      checks.push({
        level: "tip",
        text: `${name} has no write-up. One or two sentences on why it's worth going.`,
        story: index
      });
    } else if (words < 12) {
      checks.push({
        level: "tip",
        text: `${name}: the write-up is very short; say why someone should go.`,
        story: index
      });
    } else if (words > 130) {
      checks.push({
        level: "tip",
        text: `${name}: ${words} words; trim to under 100 so people keep reading.`,
        story: index
      });
    }
    if (!item.url.trim()) {
      checks.push({
        level: "tip",
        text: `${name} has no link; readers will land on the newsletter page.`,
        story: index
      });
    }
  });

  return checks;
}

// A Venture event or place, as the studio's "Add from Venture" search sees it.
export type NewsletterListingOption = {
  kind: "event" | "place";
  slug: string;
  title: string;
  shortDescription: string;
  startAt?: string | null; // ISO time
  endAt?: string | null;
  venueName?: string | null;
  neighbourhood?: string | null;
  imageUrl?: string | null;
};

const WINNIPEG_OFFSET_MS = 5 * 60 * 60 * 1000; // Manitoba is always UTC-5.

function winnipegParts(iso: string | null | undefined): { date: string; time: string } {
  if (!iso) return { date: "", time: "" };
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return { date: "", time: "" };
  const local = new Date(ms - WINNIPEG_OFFSET_MS).toISOString();
  return { date: local.slice(0, 10), time: local.slice(11, 16) };
}

// Turns a Venture listing into a story with its real details filled in.
export function storyFromListing(
  listing: NewsletterListingOption,
  sortOrder = 10
): NewsletterEditorialItem {
  const start = winnipegParts(listing.startAt);
  const end = winnipegParts(listing.endAt);
  const image = (listing.imageUrl || "").trim();

  return {
    ...emptyNewsletterEditorialItem(sortOrder),
    section: listing.kind === "event" ? "this_weekend" : "new_on_venture",
    title: listing.title.trim(),
    description: listing.shortDescription.trim(),
    url: `/listings/${listing.slug}`,
    imageUrl: /^https:\/\//i.test(image) ? image : "",
    eventDate: start.date,
    startTime: start.time,
    endTime: end.date === start.date ? end.time : "",
    venueName: (listing.venueName || listing.neighbourhood || "").trim(),
    editorNote: "Added from Venture; check the details are still right."
  };
}

// "2026-12-19" -> "Sat, Dec 19". Empty for anything that isn't a date.
export function formatIssueDate(value: string | null | undefined): string {
  if (!value || !/^\d{4}-\d{2}-\d{2}/.test(value)) return "";
  const [year, month, day] = value.slice(0, 10).split("-").map(Number);
  return new Intl.DateTimeFormat("en-CA", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC"
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

// "19:00" -> "7 PM", "09:30:00" -> "9:30 AM". Empty for anything else.
export function formatIssueTime(value: string | null | undefined): string {
  const match = value?.match(/^(\d{2}):(\d{2})/);
  if (!match) return "";
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour > 23 || minute > 59) return "";
  return `${hour % 12 || 12}${minute ? `:${String(minute).padStart(2, "0")}` : ""} ${hour >= 12 ? "PM" : "AM"}`;
}
