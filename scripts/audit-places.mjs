// Read-only audit of published places. Writes a CSV for review; changes nothing.
//
//   npm run audit:places
//
// Output: reports/place-audit-YYYY-MM-DD.csv (git-ignored).

import { mkdir, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";

import { createClient } from "@supabase/supabase-js";

import { auditPlaces } from "../lib/admin/place-audit.ts";

const SITE_URL = "https://venture.boogiebangers.com";
const PAGE_SIZE = 1000;

if (existsSync(".env.local")) {
  process.loadEnvFile(".env.local");
}

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secretKey = process.env.SUPABASE_SECRET_KEY;

if (!supabaseUrl || !secretKey) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SECRET_KEY in .env.local.");
  process.exit(1);
}

const supabase = createClient(supabaseUrl, secretKey, {
  auth: { persistSession: false, autoRefreshToken: false }
});

const FIELDS = [
  "id",
  "slug",
  "name",
  "place_type",
  "status",
  "verification_status",
  "address_line1",
  "neighbourhood",
  "latitude",
  "longitude",
  "official_website",
  "open_status",
  "weekly_hours"
].join(", ");

async function loadPlaces() {
  const places = [];

  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await supabase
      .from("places")
      .select(FIELDS)
      .order("name", { ascending: true })
      .range(from, from + PAGE_SIZE - 1);

    if (error) {
      throw new Error(`Could not read places: ${error.message}`);
    }

    places.push(...(data ?? []));

    if (!data || data.length < PAGE_SIZE) {
      return places;
    }
  }
}

function csvValue(value) {
  const text = value === null || value === undefined ? "" : String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

const ACTION_LABEL = {
  unpublish: "Unpublish",
  merge: "Merge duplicate",
  fix: "Fix details",
  review: "Review"
};

const places = await loadPlaces();
const byId = new Map(places.map((place) => [place.id, place]));
const findings = auditPlaces(places);
const published = places.filter((place) => place.status === "published").length;

const header = [
  "your_decision",
  "suggested",
  "name",
  "why",
  "neighbourhood",
  "address",
  "km_from_portage_and_main",
  "verification",
  "website",
  "edit_link",
  "public_link",
  "duplicate_of",
  "id"
];

const rows = findings.map((finding) => {
  const { place } = finding;
  const keeper = finding.duplicateOf ? byId.get(finding.duplicateOf) : null;

  return [
    "",
    ACTION_LABEL[finding.action],
    place.name,
    finding.reasons.join("; "),
    place.neighbourhood ?? "",
    place.address_line1 ?? "",
    finding.distanceKm === null ? "" : finding.distanceKm.toFixed(1),
    place.verification_status,
    place.official_website ?? "",
    `${SITE_URL}/admin/listings/place/${place.id}`,
    `${SITE_URL}/listings/${place.slug}`,
    keeper ? keeper.name : "",
    place.id
  ];
});

// Winnipeg's date (fixed UTC-5, Manitoba Standard Time), not UTC's.
const date = new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString().slice(0, 10);
const path = `reports/place-audit-${date}.csv`;

await mkdir("reports", { recursive: true });
await writeFile(
  path,
  // Byte-order mark so Excel opens accented names correctly.
  "﻿" + [header, ...rows].map((row) => row.map(csvValue).join(",")).join("\n"),
  "utf8"
);

const count = (action) => findings.filter((finding) => finding.action === action).length;

console.log(`Checked ${published} published places (${places.length} total). Nothing was changed.`);
console.log(`  Unpublish suggested: ${count("unpublish")}`);
console.log(`  Duplicates to merge: ${count("merge")}`);
console.log(`  Details to fix:      ${count("fix")}`);
console.log(`  Worth a review:      ${count("review")}`);
console.log(`  Passed every check:  ${published - findings.length}`);
console.log(`\nSaved ${path}`);
