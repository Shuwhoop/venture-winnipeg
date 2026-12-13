import test from "node:test";
import assert from "node:assert/strict";

const audit = await import(
  new URL("../lib/admin/place-audit.ts", import.meta.url).href
);

let counter = 0;
function place(overrides = {}) {
  counter += 1;
  return {
    id: `id-${counter}`,
    slug: `slug-${counter}`,
    name: "Test Spot",
    place_type: "restaurant",
    status: "published",
    verification_status: "verified_venture",
    address_line1: "100 Main St",
    neighbourhood: "Downtown",
    latitude: 49.8975,
    longitude: -97.1385,
    official_website: "https://example.com",
    open_status: "open",
    weekly_hours: { monday: { open: "09:00", close: "17:00" } },
    ...overrides
  };
}

test("same business listed twice at one address is flagged once, keeping the reviewed copy", () => {
  const kept = place({ name: "Fools & Horses", address_line1: "1 Forks Market Rd" });
  const copy = place({
    name: "Fools & Horses Coffee",
    address_line1: "1 Forks Market Road",
    verification_status: "unverified"
  });
  const findings = audit.auditPlaces([copy, kept]);
  const flagged = findings.find((finding) => finding.place.id === copy.id);

  assert.equal(flagged.action, "merge");
  assert.equal(flagged.duplicateOf, kept.id);
  assert.equal(findings.some((finding) => finding.place.id === kept.id && finding.action === "merge"), false);
});

test("different businesses sharing a food-court address are not duplicates", () => {
  const findings = audit.auditPlaces([
    place({ name: "Umi Sushi", address_line1: "360 Main St" }),
    place({ name: "Oriental Wok", address_line1: "360 Main St" })
  ]);

  assert.equal(findings.some((finding) => finding.action === "merge"), false);
});

test("generic, scraped and address-less records need fixing", () => {
  const findings = audit.auditPlaces([
    place({ name: "Restaurant & Bar" }),
    place({ name: "Pizzahotlinestonefired" }),
    place({ name: "Balagan Diner", address_line1: "Winnipeg, MB, Canada" })
  ]);

  assert.deepEqual(findings.map((finding) => finding.action), ["fix", "fix", "fix"]);
});

test("places far from Downtown/Exchange and closed places are suggested for unpublishing", () => {
  const far = place({ name: "Henderson Spot", latitude: 49.955, longitude: -97.085 });
  const closed = place({ name: "Velvet Glove", open_status: "permanently_closed" });
  const findings = audit.auditPlaces([far, closed]);

  assert.equal(findings.length, 2);
  assert.ok(findings.every((finding) => finding.action === "unpublish"));
  assert.ok(findings.find((finding) => finding.place.id === far.id).distanceKm > audit.BETA_RADIUS_KM);
});

test("a complete, reviewed downtown place passes and drafts are ignored", () => {
  const findings = audit.auditPlaces([
    place({ name: "Good Downtown Place" }),
    place({ name: "Restaurant", status: "draft" })
  ]);

  assert.equal(findings.length, 0);
});

test("unreviewed or hour-less places are only marked for review", () => {
  const [finding] = audit.auditPlaces([
    place({ verification_status: "unverified", weekly_hours: {} })
  ]);

  assert.equal(finding.action, "review");
  assert.equal(finding.reasons.length, 2);
});

test("one name containing the other on the same block counts as a duplicate", () => {
  const findings = audit.auditPlaces([
    place({ name: "Smoke'n Bobs", address_line1: "201 portage ave", latitude: 49.8956, longitude: -97.1389 }),
    place({ name: "Smoke'n Bob's Hotdogs", address_line1: "201 Portage Avenue", latitude: 49.8957, longitude: -97.1390 }),
    place({ name: "Danny's All Day Breakfast", address_line1: "1 Forks Market Rd", latitude: 49.8870, longitude: -97.1310 }),
    place({ name: "Danny's All Day Breakfast and Brunch", address_line1: "1 Market Road (In The Forks)", latitude: 49.8871, longitude: -97.1312 })
  ]);

  assert.equal(findings.filter((finding) => finding.action === "merge").length, 2);
});

test("a one-word name inside another business's name is not a duplicate", () => {
  const findings = audit.auditPlaces([
    place({ name: "Pizza", address_line1: "905 Corydon Ave", latitude: 49.8700, longitude: -97.1600 }),
    place({ name: "Santa Lucia Pizza", address_line1: "907 Corydon Ave", latitude: 49.8701, longitude: -97.1601 })
  ]);

  assert.equal(findings.some((finding) => finding.action === "merge"), false);
});

test("duplicates come back as groups with the keeper first", () => {
  const kept = place({ name: "Pancake House", address_line1: "10 Portage Ave" });
  const copyA = place({ name: "Pancake House", address_line1: "10 Portage Avenue", verification_status: "unverified" });
  const copyB = place({ name: "The Pancake House", address_line1: "10 Portage Ave", verification_status: "unverified" });
  const other = place({ name: "Umi Sushi", address_line1: "360 Main St" });
  const groups = audit.groupDuplicates([copyA, other, kept, copyB]);

  assert.equal(groups.length, 1);
  assert.equal(groups[0][0].id, kept.id);
  assert.deepEqual(new Set(groups[0].map((member) => member.id)), new Set([kept.id, copyA.id, copyB.id]));
});
