// Loads opening hours from a filled-in hours sheet. Preview by default.
//
//   npm run apply:hours -- reports/hours-sheet.csv            preview only
//   npm run apply:hours -- reports/hours-sheet.csv --write    apply
//   npm run apply:hours -- --undo reports/undo-hours-....csv --write
//
// Only fills places whose hours are currently empty, so it never overwrites
// hours someone already entered. Rows need a source link. Saves an undo file
// before the first change.

import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";

import { createClient } from "@supabase/supabase-js";

import { DAYS, parseWeek } from "../lib/admin/hours-sheet.ts";
import { parseCsv } from "../lib/admin/place-decisions.ts";

const args = process.argv.slice(2);
const write = args.includes("--write");
const undoMode = args.includes("--undo");
const file = args.find((arg) => !arg.startsWith("--")) ?? null;

if (!file) {
  console.error(
    undoMode
      ? "Give the undo file: npm run apply:hours -- --undo reports/undo-hours-....csv"
      : "Give the hours sheet: npm run apply:hours -- reports/hours-sheet.csv"
  );
  process.exit(1);
}

if (!existsSync(file)) {
  console.error(`Can't find ${file}. Check the path and try again.`);
  process.exit(1);
}

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secretKey = process.env.SUPABASE_SECRET_KEY;

if (!supabaseUrl || !secretKey) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SECRET_KEY in .env.local.");
  process.exit(1);
}

const supabase = createClient(supabaseUrl, secretKey, {
  auth: { persistSession: false, autoRefreshToken: false }
});

const isEmpty = (hours) =>
  !hours || (typeof hours === "object" && Object.keys(hours).length === 0);

const sameJson = (a, b) => JSON.stringify(a) === JSON.stringify(b);

function csvValue(value) {
  const text = String(value ?? "");
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

async function currentHours(ids) {
  const rows = new Map();

  for (let i = 0; i < ids.length; i += 200) {
    const { data, error } = await supabase
      .from("places")
      .select("id, name, weekly_hours")
      .in("id", ids.slice(i, i + 200));

    if (error) throw new Error(`Could not read places: ${error.message}`);
    for (const row of data ?? []) rows.set(row.id, row);
  }

  return rows;
}

// Re-reads right before writing, so edits made since the preview win.
async function replaceHours(id, expected, next) {
  const { data: current, error: readError } = await supabase
    .from("places")
    .select("weekly_hours")
    .eq("id", id)
    .single();

  if (readError) return `failed: ${readError.message}`;

  const matches = isEmpty(expected) ? isEmpty(current.weekly_hours) : sameJson(current.weekly_hours, expected);
  if (!matches) return "skipped (hours changed since)";

  const { error } = await supabase.from("places").update({ weekly_hours: next }).eq("id", id);
  return error ? `failed: ${error.message}` : "done";
}

if (undoMode) {
  const [, ...rows] = parseCsv(await readFile(file, "utf8"));
  console.log(`${write ? "Restoring" : "Preview: would clear"} hours on ${rows.length} places\n`);

  for (const [id, name, , newJson] of rows) {
    const result = write ? await replaceHours(id, JSON.parse(newJson), {}) : "preview";
    console.log(`  ${name}  (${result})`);
  }

  if (!write) console.log("\nNothing changed. Add --write to restore.");
  process.exit(0);
}

const [header, ...rows] = parseCsv(await readFile(file, "utf8"));
const column = Object.fromEntries(header.map((name, index) => [name.trim().toLowerCase(), index]));

for (const required of ["id", "name", "source_link", ...DAYS]) {
  if (!(required in column)) {
    console.error(`The sheet is missing the "${required}" column.`);
    process.exit(1);
  }
}

const cell = (row, name) => (row[column[name]] ?? "").trim();
const planned = [];
let blank = 0;

for (const row of rows) {
  const name = cell(row, "name");
  const parsed = parseWeek(Object.fromEntries(DAYS.map((day) => [day, cell(row, day)])));

  if (!parsed.ok) {
    console.warn(`  ! ${name}: ${parsed.error}`);
    continue;
  }

  if (parsed.filledDays === 0) {
    blank += 1;
    continue;
  }

  if (!cell(row, "source_link")) {
    console.warn(`  ! ${name}: has hours but no source_link, skipped.`);
    continue;
  }

  if (parsed.filledDays < 7) {
    console.warn(`  ! ${name}: only ${parsed.filledDays} of 7 days filled. Write "closed" for closed days.`);
    continue;
  }

  planned.push({ id: cell(row, "id"), name, hours: parsed.hours });
}

const live = await currentHours(planned.map((item) => item.id));
const actionable = [];

for (const item of planned) {
  const row = live.get(item.id);

  if (!row) console.warn(`  ! ${item.name}: not found in the database, skipped.`);
  else if (!isEmpty(row.weekly_hours)) console.warn(`  ! ${row.name}: already has hours, left alone.`);
  else actionable.push({ ...item, name: row.name });
}

console.log(`\n${blank} rows left blank. ${actionable.length} places get hours:\n`);
for (const item of actionable) {
  const monday = item.hours.monday;
  const sample = "closed" in monday ? "closed" : [monday].flat().map((p) => `${p.open}-${p.close}`).join(", ");
  console.log(`  ${item.name}  (Monday ${sample})`);
}

if (!write) {
  console.log("\nPreview only: nothing changed. Run again with --write to apply.");
  process.exit(0);
}

if (actionable.length === 0) {
  console.log("\nNothing to apply.");
  process.exit(0);
}

const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
const undoPath = `reports/undo-hours-${stamp}.csv`;

await mkdir("reports", { recursive: true });
await writeFile(
  undoPath,
  ["id,name,previous_hours,new_hours", ...actionable.map((item) =>
    [item.id, item.name, "{}", JSON.stringify(item.hours)].map(csvValue).join(","))
  ].join("\n"),
  "utf8"
);
console.log(`\nUndo file saved first: ${undoPath}\n`);

let done = 0;
for (const item of actionable) {
  const result = await replaceHours(item.id, {}, item.hours);
  if (result === "done") done += 1;
  console.log(`  ${item.name}  (${result})`);
}

console.log(`\n${done} of ${actionable.length} updated.`);
