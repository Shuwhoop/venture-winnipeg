import assert from "node:assert/strict";
import test from "node:test";

import {
  checkNewsletterIssue,
  emptyNewsletterEditorialItem,
  groupStoriesBySection,
  parseNewsletterEditorialIssue,
  splitParagraphs,
  storyFromListing,
  storyLinkLabel,
  wordCount
} from "../lib/newsletter/editorial-draft.ts";

function story(patch) {
  return { ...emptyNewsletterEditorialItem(), ...patch };
}

function issue(patch = {}) {
  return {
    title: "The Weekend Drop",
    subject: "Winnipeg this weekend",
    preheader: "Three free things",
    intro: "Cold, bright and busy.",
    closingNote: "",
    items: [],
    ...patch
  };
}

const goodText = "A proper write-up that tells readers why this is worth leaving the house for this weekend.";

test("parsing drops untitled stories and bad dates and times", () => {
  const parsed = parseNewsletterEditorialIssue({
    title: "  Drop  ",
    subject: "x".repeat(200),
    items: [
      { title: "", section: "lowkey" },
      { title: "Show", section: "nope", eventDate: "2026-13", startTime: "25:00", endTime: "21:30:00" }
    ]
  });
  assert.equal(parsed.title, "Drop");
  assert.equal(parsed.subject.length, 140);
  assert.equal(parsed.items.length, 1);
  assert.equal(parsed.items[0].section, "this_weekend");
  assert.equal(parsed.items[0].eventDate, "");
  assert.equal(parsed.items[0].startTime, "");
  assert.equal(parsed.items[0].endTime, "21:30");
  assert.equal(parseNewsletterEditorialIssue(null), null);
});

test("paragraphs split on blank lines and keep single line breaks", () => {
  assert.deepEqual(splitParagraphs("One\ntwo\r\n\r\n  Three  \n\n\n"), [["One", "two"], ["Three"]]);
  assert.deepEqual(splitParagraphs("   "), []);
  assert.equal(wordCount("  three  little words "), 3);
  assert.equal(wordCount(""), 0);
});

test("link label matches where the link goes", () => {
  assert.equal(storyLinkLabel(""), "More on Venture →");
  assert.equal(storyLinkLabel("/listings/the-forks"), "See it on Venture →");
  assert.equal(storyLinkLabel("https://tickets.example.com/x"), "Get tickets →");
  assert.equal(storyLinkLabel("https://wso.ca"), "Get the details →");
});

test("group by section keeps first-seen order", () => {
  const items = [
    story({ title: "a", section: "the_move" }),
    story({ title: "b", section: "this_weekend" }),
    story({ title: "c", section: "the_move" })
  ];
  assert.deepEqual(groupStoriesBySection(items).map((item) => item.title), ["a", "c", "b"]);
});

test("checks flag real problems as fixes", () => {
  const checks = checkNewsletterIssue(issue({
    subject: "",
    items: [
      story({ title: "" }),
      story({ title: "Old", eventDate: "2026-12-01", description: goodText, url: "/listings/old" }),
      story({ title: "Bad link", url: "javascript:alert(1)", description: goodText }),
      story({ title: "Bad photo", imageUrl: "http://x.test/a.jpg", url: "https://x.test", description: goodText }),
      story({ title: "Backwards", startTime: "20:00", endTime: "18:00", url: "https://x.test", description: goodText })
    ]
  }), "2026-12-13");
  const fixes = checks.filter((check) => check.level === "fix").map((check) => check.text);
  assert.ok(fixes.includes("Add an email subject."));
  assert.ok(fixes.some((text) => text.startsWith("Story 1 has no title")));
  assert.ok(fixes.some((text) => text.includes("“Old” is dated in the past")));
  assert.ok(fixes.some((text) => text.includes("“Bad link”: the link")));
  assert.ok(fixes.some((text) => text.includes("“Bad photo”: the photo")));
  assert.ok(fixes.some((text) => text.includes("“Backwards” ends before it starts")));
});

test("overnight end times and today's date are fine", () => {
  const checks = checkNewsletterIssue(issue({
    items: [story({ title: "Late show", eventDate: "2026-12-13", startTime: "22:00", endTime: "02:00", url: "https://x.test", description: goodText })]
  }), "2026-12-13");
  assert.equal(checks.filter((check) => check.level === "fix").length, 0);
});

test("checks suggest a Move, grouping and real write-ups", () => {
  const checks = checkNewsletterIssue(issue({
    items: [
      story({ title: "a", section: "this_weekend", description: "short" }),
      story({ title: "b", section: "lowkey", description: goodText, url: "/x" }),
      story({ title: "c", section: "this_weekend", url: "/y" })
    ]
  }), "2026-12-13").map((check) => check.text);
  assert.ok(checks.some((text) => text.includes("The Move")));
  assert.ok(checks.some((text) => text.includes("Group by section")));
  assert.ok(checks.some((text) => text.includes("“a”: the write-up is very short")));
  assert.ok(checks.some((text) => text.includes("“c” has no write-up")));
  assert.ok(checks.some((text) => text.includes("“a” has no link")));
});

test("a Venture event becomes a story with Winnipeg date and time", () => {
  const item = storyFromListing({
    kind: "event",
    slug: "jets-vs-oilers",
    title: " Jets vs Oilers ",
    shortDescription: "Big game.",
    startAt: "2026-12-19T01:00:00Z",
    endAt: "2026-12-19T04:00:00Z",
    venueName: "Canada Life Centre",
    imageUrl: "https://img.test/a.jpg"
  });
  assert.equal(item.title, "Jets vs Oilers");
  assert.equal(item.eventDate, "2026-12-18");
  assert.equal(item.startTime, "20:00");
  assert.equal(item.endTime, "23:00");
  assert.equal(item.url, "/listings/jets-vs-oilers");
  assert.equal(item.section, "this_weekend");
  assert.equal(item.venueName, "Canada Life Centre");
  assert.equal(item.imageUrl, "https://img.test/a.jpg");
});

test("a Venture place becomes a New on Venture story without a date", () => {
  const item = storyFromListing({
    kind: "place",
    slug: "cafe",
    title: "Café",
    shortDescription: "Coffee.",
    neighbourhood: "Osborne Village",
    imageUrl: "http://insecure.test/a.jpg"
  });
  assert.equal(item.section, "new_on_venture");
  assert.equal(item.eventDate, "");
  assert.equal(item.venueName, "Osborne Village");
  assert.equal(item.imageUrl, "");
});

test("issue dates and times read like people write them", async () => {
  const { formatIssueDate, formatIssueTime } = await import("../lib/newsletter/editorial-draft.ts");
  assert.equal(formatIssueDate("2026-12-19"), "Sat, Dec 19");
  assert.equal(formatIssueDate("2026-12-19T03:00:00Z"), "Sat, Dec 19");
  assert.equal(formatIssueDate("soon"), "");
  assert.equal(formatIssueDate(null), "");
  assert.equal(formatIssueTime("19:00"), "7 PM");
  assert.equal(formatIssueTime("09:30:00"), "9:30 AM");
  assert.equal(formatIssueTime("00:15"), "12:15 AM");
  assert.equal(formatIssueTime("25:00"), "");
  assert.equal(formatIssueTime(""), "");
});
