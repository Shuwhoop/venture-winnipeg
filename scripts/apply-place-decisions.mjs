// Hides places marked in a reviewed audit CSV. Preview by default.
//
//   npm run apply:places -- reports/place-decisions.csv            preview only
//   npm run apply:places -- reports/place-decisions.csv --write    apply
//   npm run apply:places -- --undo reports/undo-places-....csv     restore
//
// Only moves currently published places to draft (unpublish/fix) or
// archived (merge). Never deletes or edits anything else. Saves an undo file
// before the first change.

import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";

import { createClient } from "@supabase/supabase-js";

import { parseCsv, planDecisions } from "../lib/admin/place-decisions.ts";

const args = process.argv.slice(2);
const write = args.includes("--write");
const undoMode = args.includes("--undo");
const fileArgument = args.find((arg) => !arg.startsWith("--")) ?? null;
const undoFile = undoMode ? fileArgument : null;
const decisionFile = undoMode ? null : fileArgument;

if (fileArgument && !existsSync(fileArgument)) {
  console.error(`Can't find ${fileArgument}. Check the path and try again.`);
  process.exit(1);
}

if (undoMode && !undoFile) {
  console.error("Give the undo file: npm run apply:places -- --undo reports/undo-places-....csv");
  process.exit(1);
}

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

function csvValue(value) {
  const text = String(value ?? "");
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

async function currentStatuses(ids) {
  const statuses = new Map();

  for (let i = 0; i < ids.length; i += 200) {
    const { data, error } = await supabase
      .from("places")
      .select("id, name, status")
      .in("id", ids.slice(i, i + 200));

    if (error) throw new Error(`Could not read places: ${error.message}`);
    for (const row of data ?? []) statuses.set(row.id, row);
  }

  return statuses;
}

// Changes status only if the place is still in the expected status, so a
// stale file can't overwrite edits made since it was generated.
async function setStatus(id, fromStatus, toStatus) {
  const { data, error } = await supabase
    .from("places")
    .update({ status: toStatus })
    .eq("id", id)
    .eq("status", fromStatus)
    .select("id");

  if (error) return `failed: ${error.message}`;
  return data && data.length === 1 ? "done" : "skipped (status changed since)";
}

if (undoFile) {
  const [, ...rows] = parseCsv(await readFile(undoFile, "utf8"));
  console.log(`${write ? "Restoring" : "Preview: would restore"} ${rows.length} places from ${undoFile}\n`);

  for (const [id, name, previousStatus, newStatus] of rows) {
    const result = write ? await setStatus(id, newStatus, previousStatus) : "preview";
    console.log(`  ${newStatus} → ${previousStatus}  ${name}  (${result})`);
  }

  if (!write) console.log("\nNothing changed. Add --write to restore.");
  process.exit(0);
}

if (!decisionFile) {
  console.error("Give the reviewed CSV: npm run apply:places -- reports/place-decisions.csv");
  process.exit(1);
}

const plan = planDecisions(await readFile(decisionFile, "utf8"));

for (const problem of plan.problems) console.warn(`  ! ${problem}`);

const live = await currentStatuses(plan.changes.map((change) => change.id));
const actionable = [];

for (const change of plan.changes) {
  const row = live.get(change.id);

  if (!row) {
    console.warn(`  ! ${change.name}: not found in the database, skipped.`);
  } else if (row.status !== "published") {
    console.warn(`  ! ${change.name}: already ${row.status}, skipped.`);
  } else {
    actionable.push({ ...change, name: row.name });
  }
}

console.log(`\n${plan.kept} kept as they are. ${actionable.length} to hide:\n`);
for (const change of actionable) {
  console.log(`  ${change.toStatus === "archived" ? "archive " : "draft   "} ${change.name}`);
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
const undoPath = `reports/undo-places-${stamp}.csv`;

await mkdir("reports", { recursive: true });
await writeFile(
  undoPath,
  ["id,name,previous_status,new_status", ...actionable.map((change) =>
    [change.id, change.name, "published", change.toStatus].map(csvValue).join(","))
  ].join("\n"),
  "utf8"
);
console.log(`\nUndo file saved first: ${undoPath}\n`);

let done = 0;
for (const change of actionable) {
  const result = await setStatus(change.id, "published", change.toStatus);
  if (result === "done") done += 1;
  console.log(`  ${change.name}: ${result}`);
}

console.log(`\n${done} of ${actionable.length} hidden. To restore: npm run apply:places -- --undo ${undoPath} --write`);
