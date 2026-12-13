import "server-only";

import { escapeHtml } from "@/lib/escape-html";

import { splitParagraphs, storyLinkLabel } from "@/lib/newsletter/editorial-draft";
import { ventureBrand } from "@/lib/venture-brand";

// Plain text with blank lines between paragraphs, as styled email paragraphs.
function paragraphsHtml(text: string, style: string, firstMargin: string): string {
  return splitParagraphs(text)
    .map((lines, index) =>
      `<p style="margin:${index === 0 ? firstMargin : "12px 0 0"};${style}">${lines.map(escapeHtml).join("<br>")}</p>`
    )
    .join("");
}

export type NewsletterIssueRecord = {
  id: string;
  title: string;
  subject: string;
  preheader: string | null;
  intro: string | null;
  closing_note: string | null;
};

export type NewsletterIssueItemRecord = {
  id: string;
  section: string;
  custom_title: string | null;
  custom_description: string | null;
  custom_url: string | null;
  custom_image_url: string | null;
  event_date: string | null;
  start_time: string | null;
  end_time: string | null;
  venue_name: string | null;
  sort_order: number;
};

const SECTION_LABELS: Record<string, string> = {
  the_move: "THE MOVE",
  this_weekend: "THIS WEEKEND",
  lowkey: "LOWKEY",
  new_on_venture: "NEW ON VENTURE",
  next_week: "NEXT WEEK",
  boogie_bangers: "FROM BOOGIE BANGERS",
  custom: "MORE TO KNOW"
};

const SECTION_KICKERS: Record<string, string> = {
  the_move: "If you only do one thing this week, do this.",
  this_weekend: "Fill the calendar.",
  lowkey: "Slower, cheaper, a little stranger.",
  new_on_venture: "Fresh on our radar.",
  next_week: "Clip this one and stick it on the fridge.",
  boogie_bangers: "From our friends at Boogie Bangers.",
  custom: "One more thing."
};


function normalizeAppUrl(value: string): string {
  return value.replace(/\/$/, "");
}

function absoluteUrl(appUrl: string, value: string): string {
  if (/^https?:\/\//i.test(value)) return value;
  return `${normalizeAppUrl(appUrl)}${value.startsWith("/") ? value : `/${value}`}`;
}

function sectionLabel(section: string): string {
  return SECTION_LABELS[section] || section.replaceAll("_", " ").toUpperCase();
}

function sectionKicker(section: string): string {
  return SECTION_KICKERS[section] || "Venture edit";
}

// Zine palette: newsprint paper, ink, Venture red, masking tape, highlighter.
const PAPER = "#f4efe4";
const SHEET = "#fbf8f1";
const INK = "#1d1a17";
const INK_SOFT = "#4a433c";
const RED = "#c8102e";
const TAPE = "#efd9a1";
const HIGHLIGHT = "#ffe45c";
const SANS_HEAVY = "'Arial Black','Helvetica Neue',Arial,sans-serif";
const TYPE = "'Courier New',Courier,monospace";
const SERIF = "Georgia,'Times New Roman',serif";

// A strip of masking tape with a typed label. Tilt shows only where the
// email app allows it (Apple Mail); elsewhere it sits straight.
function tapeLabel(text: string, tilt = -1.5, background = TAPE): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="transform:rotate(${tilt}deg);"><tr><td bgcolor="${background}" style="padding:6px 12px;background-color:${background};font-family:${TYPE};font-size:13px;line-height:16px;font-weight:700;letter-spacing:2px;color:${INK};text-transform:uppercase;">${text}</td></tr></table>`;
}

// The red rubber-stamp look for dates and times.
function stampHtml(text: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="transform:rotate(-2deg);"><tr><td style="padding:4px 8px;border:2px solid ${RED};font-family:${TYPE};font-size:12px;line-height:15px;font-weight:700;letter-spacing:1.5px;color:${RED};text-transform:uppercase;">${text}</td></tr></table>`;
}

const CUT_LINE = `<tr><td style="padding:8px 30px 0;"><div style="border-bottom:2px dashed #cbbfac;font-family:${TYPE};font-size:16px;line-height:12px;color:#a39888;">✂</div></td></tr>`;

function formatDate(value: string | null): string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return "";
  const [year, month, day] = value.split("-").map(Number);
  return new Intl.DateTimeFormat("en-CA", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC"
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

function formatTime(value: string | null): string {
  if (!value) return "";
  const match = value.match(/^(\d{2}):(\d{2})/);
  if (!match) return "";
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  const suffix = hour >= 12 ? "PM" : "AM";
  const shownHour = hour % 12 || 12;
  return `${shownHour}${minute ? `:${String(minute).padStart(2, "0")}` : ""} ${suffix}`;
}

function itemMeta(item: NewsletterIssueItemRecord): string {
  const parts: string[] = [];
  const date = formatDate(item.event_date);
  const start = formatTime(item.start_time);
  const end = formatTime(item.end_time);
  if (date) parts.push(date);
  if (start) parts.push(end ? `${start}–${end}` : start);
  if (item.venue_name?.trim()) parts.push(item.venue_name.trim());
  return parts.join(" · ");
}

export function buildNewsletterIssueCampaign({
  issue,
  items,
  appUrl
}: {
  issue: NewsletterIssueRecord;
  items: NewsletterIssueItemRecord[];
  appUrl: string;
}): { subject: string; html: string; text: string } {
  const unsubscribeUrl = "{{{RESEND_UNSUBSCRIBE_URL}}}";
  const postalAddress = process.env.VENTURE_POSTAL_ADDRESS?.trim() || "Winnipeg, Manitoba, Canada";
  const newsletterUrl = absoluteUrl(appUrl, "/newsletter");
  const submitUrl = absoluteUrl(appUrl, "/submit");

  let previousSection = "";
  let storyNumber = 0;

  // "In this issue": a typed contents list so readers can skim first.
  const contentsHtml = items.length ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:26px;border-top:3px double ${INK};border-bottom:3px double ${INK};">
    <tr><td colspan="3" style="padding:12px 0 6px;font-family:${TYPE};font-size:12px;line-height:15px;font-weight:700;letter-spacing:2px;color:${RED};text-transform:uppercase;">In this issue (${items.length})</td></tr>
    ${items.map((item, index) => {
      const date = formatDate(item.event_date);
      return `<tr>
        <td width="34" valign="top" style="padding:4px 0;font-family:${TYPE};font-size:14px;line-height:20px;font-weight:700;color:${RED};">${String(index + 1).padStart(2, "0")}</td>
        <td valign="top" style="padding:4px 0;font-family:${SERIF};font-size:16px;line-height:21px;color:${INK};">${escapeHtml(item.custom_title?.trim() || "Untitled pick")}</td>
        <td valign="top" align="right" style="padding:4px 0 4px 10px;font-family:${TYPE};font-size:12px;line-height:20px;color:${INK_SOFT};white-space:nowrap;text-transform:uppercase;">${escapeHtml(date)}</td>
      </tr>`;
    }).join("")}
    <tr><td colspan="3" style="padding:0 0 10px;font-size:0;line-height:0;">&nbsp;</td></tr>
  </table>` : "";

  const itemHtml = items.map((item, index) => {
    storyNumber += 1;
    const title = item.custom_title?.trim() || "Untitled pick";
    const description = item.custom_description?.trim() || "";
    const date = formatDate(item.event_date);
    const start = formatTime(item.start_time);
    const end = formatTime(item.end_time);
    const when = [date, start ? (end ? `${start}–${end}` : start) : ""].filter(Boolean).join(" · ");
    const venue = item.venue_name?.trim() || "";
    const imageUrl = item.custom_image_url?.trim() || "";
    const url = item.custom_url?.trim() ? absoluteUrl(appUrl, item.custom_url.trim()) : newsletterUrl;
    const showHeading = item.section !== previousSection;
    const isMove = item.section === "the_move";
    const number = String(storyNumber).padStart(2, "0");
    previousSection = item.section;
    const tilt = index % 2 ? 1.2 : -1.5;

    return `${showHeading ? `
      <tr><td style="padding:30px 30px 6px;">
        ${tapeLabel(escapeHtml(sectionLabel(item.section)), tilt, isMove ? HIGHLIGHT : TAPE)}
        <p style="margin:8px 0 0;font-family:${SERIF};font-size:14px;line-height:18px;font-style:italic;color:${INK_SOFT};">${escapeHtml(sectionKicker(item.section))}</p>
      </td></tr>` : CUT_LINE}
      <tr><td style="padding:14px 30px 18px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"${isMove ? ` bgcolor="${HIGHLIGHT}" style="background-color:${HIGHLIGHT};border:2px solid ${INK};"` : ""}>
          <tr><td style="padding:${isMove ? "18px" : "0"};">
            ${imageUrl ? `<img src="${escapeHtml(imageUrl)}" alt="${escapeHtml(title)}" width="560" border="0" style="display:block;width:100%;max-width:560px;height:auto;border:2px solid ${INK};margin:0 0 14px;" />` : ""}
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
              <td width="62" valign="top" style="font-family:${SANS_HEAVY};font-size:40px;line-height:40px;font-weight:900;color:${RED};letter-spacing:-2px;">${number}</td>
              <td valign="top">
                <h2 style="margin:0;font-family:${SANS_HEAVY};font-size:24px;line-height:27px;font-weight:900;color:${INK};letter-spacing:-0.5px;">${escapeHtml(title)}</h2>
                ${when || venue ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-top:10px;"><tr>${when ? `<td valign="middle">${stampHtml(escapeHtml(when))}</td>` : ""}${venue ? `<td valign="middle" style="padding-left:${when ? "10px" : "0"};font-family:${TYPE};font-size:13px;line-height:16px;color:${INK_SOFT};">@ ${escapeHtml(venue)}</td>` : ""}</tr></table>` : ""}
                ${description ? paragraphsHtml(description, `font-family:${SERIF};font-size:17px;line-height:27px;color:${INK};`, "12px 0 0") : ""}
                <p style="margin:14px 0 0;font-family:${TYPE};font-size:14px;line-height:18px;font-weight:700;"><a href="${escapeHtml(url)}" style="color:${INK};text-decoration:underline;background-color:${isMove ? "#ffffff" : HIGHLIGHT};padding:2px 4px;">${escapeHtml(storyLinkLabel(item.custom_url || ""))}</a></p>
              </td>
            </tr></table>
          </td></tr>
        </table>
      </td></tr>`;
  }).join("");

  const intro = issue.intro?.trim() || "Winnipeg, edited down to the moves worth knowing about.";
  const closing = issue.closing_note?.trim() || "Know something Venture should have caught? Send it in and help make the next issue sharper.";
  const preheader = issue.preheader?.trim() || intro;

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta http-equiv="X-UA-Compatible" content="IE=edge">
<meta name="color-scheme" content="light">
<title>${escapeHtml(issue.subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:${PAPER};color:${INK};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${PAPER}" style="background-color:${PAPER};">
<tr><td align="center" style="padding:22px 10px 30px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${SHEET}" style="max-width:640px;background-color:${SHEET};border:2px solid ${INK};box-shadow:6px 6px 0 ${INK};">

<tr><td style="padding:12px 30px;border-bottom:2px solid ${INK};font-family:${TYPE};font-size:11px;line-height:14px;letter-spacing:2px;color:${INK};text-transform:uppercase;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
    <td style="font-family:${TYPE};font-size:11px;letter-spacing:2px;color:${INK};">Winnipeg, MB</td>
    <td align="right" style="font-family:${TYPE};font-size:11px;letter-spacing:2px;color:${INK};">Out every Thursday</td>
  </tr></table>
</td></tr>

<tr><td style="padding:26px 30px 8px;">
  <div style="font-family:${SANS_HEAVY};font-size:50px;line-height:46px;font-weight:900;letter-spacing:-2.5px;color:${INK};text-transform:uppercase;">The Thursday<br><span style="color:${RED};">Venture.</span></div>
  <p style="margin:12px 0 0;font-family:${SERIF};font-size:15px;line-height:20px;font-style:italic;color:${INK_SOFT};">Winnipeg, edited by people who actually go out.</p>
</td></tr>

<tr><td style="padding:18px 30px 0;">
  ${tapeLabel(escapeHtml(issue.title), 1.5)}
</td></tr>

<tr><td style="padding:22px 30px 8px;">
  <p style="margin:0;font-family:${SERIF};font-size:30px;line-height:36px;font-style:italic;color:${INK};">Hi {{{contact.first_name|there}}},</p>
  ${paragraphsHtml(intro, `font-family:${SERIF};font-size:18px;line-height:29px;color:${INK};`, "12px 0 0")}
  ${contentsHtml}
</td></tr>

${itemHtml}

<tr><td style="padding:30px 30px 10px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#ffffff" style="background-color:#ffffff;border:2px dashed ${INK};transform:rotate(-0.6deg);">
    <tr><td style="padding:20px 22px;">
      <p style="margin:0;font-family:${TYPE};font-size:12px;line-height:15px;font-weight:700;letter-spacing:2px;color:${RED};text-transform:uppercase;">A note from us</p>
      ${paragraphsHtml(closing, `font-family:${SERIF};font-size:17px;line-height:27px;font-style:italic;color:${INK};`, "10px 0 0")}
      <p style="margin:14px 0 0;font-family:${TYPE};font-size:13px;line-height:16px;color:${INK_SOFT};">— Venture, Winnipeg</p>
    </td></tr>
  </table>
</td></tr>

<tr><td style="padding:18px 30px 30px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
    <td width="50%" style="padding:0 6px 0 0;"><a href="${escapeHtml(submitUrl)}" style="display:block;padding:14px 10px;border:2px solid ${INK};background-color:${RED};color:#ffffff;font-family:${TYPE};font-size:14px;line-height:17px;font-weight:700;letter-spacing:1px;text-align:center;text-decoration:none;text-transform:uppercase;">Tip us off →</a></td>
    <td width="50%" style="padding:0 0 0 6px;"><a href="${escapeHtml(newsletterUrl)}" style="display:block;padding:14px 10px;border:2px solid ${INK};background-color:${HIGHLIGHT};color:${INK};font-family:${TYPE};font-size:14px;line-height:17px;font-weight:700;letter-spacing:1px;text-align:center;text-decoration:none;text-transform:uppercase;">Past issues →</a></td>
  </tr></table>
</td></tr>

<tr><td bgcolor="${INK}" style="padding:20px 30px;background-color:${INK};text-align:center;">
<div style="font-family:${TYPE};font-size:12px;line-height:18px;letter-spacing:1px;color:#f4efe4;text-transform:uppercase;">${escapeHtml(ventureBrand.fullName)}</div>
<div style="margin-top:6px;font-family:${TYPE};font-size:12px;line-height:18px;color:#cfc6b6;">${escapeHtml(postalAddress)} · ${escapeHtml(ventureBrand.replyToEmail)}</div>
<div style="margin-top:10px;font-family:${TYPE};font-size:12px;line-height:18px;color:#f4efe4;"><a href="${escapeHtml(unsubscribeUrl)}" style="color:${HIGHLIGHT};">Manage preferences or unsubscribe</a></div>
</td></tr>

</table>
</td></tr></table>
</body></html>`;

  const textParts: string[] = [
    issue.title,
    "",
    "Hi {{{contact.first_name|there}}}. Winnipeg has plans.",
    "",
    intro,
    ""
  ];

  let previousTextSection = "";
  for (const item of items) {
    if (item.section !== previousTextSection) {
      textParts.push(sectionLabel(item.section), "");
      previousTextSection = item.section;
    }
    const meta = itemMeta(item);
    textParts.push(
      item.custom_title?.trim() || "Untitled pick",
      meta,
      item.custom_description?.trim() || "",
      `${storyLinkLabel(item.custom_url || "").replace(" →", "")}: ${item.custom_url?.trim() ? absoluteUrl(appUrl, item.custom_url.trim()) : newsletterUrl}`,
      ""
    );
  }

  textParts.push(
    closing,
    "",
    `The Thursday Venture: ${newsletterUrl}`,
    `Send us a find: ${submitUrl}`,
    "",
    ventureBrand.fullName,
    postalAddress,
    ventureBrand.replyToEmail,
    `Unsubscribe: ${unsubscribeUrl}`
  );

  return { subject: issue.subject, html, text: textParts.join("\n") };
}
