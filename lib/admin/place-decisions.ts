// Turns a reviewed place-audit CSV into a list of status changes.
// Pure (no runtime imports) so tests and scripts can load it directly.

export type PlaceStatusChange = {
  id: string;
  name: string;
  decision: "unpublish" | "merge";
  toStatus: "draft" | "archived";
};

export type DecisionPlan = {
  changes: PlaceStatusChange[];
  kept: number;
  problems: string[];
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Minimal RFC 4180 CSV parser: quoted fields, escaped quotes, CRLF. */
export function parseCsv(text: string): string[][] {
  const input = text.replace(/^﻿/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;

  for (let i = 0; i < input.length; i += 1) {
    const char = input[i];

    if (quoted) {
      if (char === '"' && input[i + 1] === '"') {
        field += '"';
        i += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        field += char;
      }
      continue;
    }

    if (char === '"') {
      quoted = true;
    } else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && input[i + 1] === "\n") i += 1;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += char;
    }
  }

  if (field !== "" || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows.filter((cells) => cells.some((cell) => cell.trim() !== ""));
}

/**
 * Reads the "your_decision" column. "unpublish" and "fix" move a place to
 * draft (it can be fixed and republished); "merge" archives the duplicate
 * copy. "keep" or blank leaves the place alone.
 */
export function planDecisions(csvText: string): DecisionPlan {
  const [header, ...rows] = parseCsv(csvText);
  const problems: string[] = [];
  const changes: PlaceStatusChange[] = [];
  let kept = 0;

  if (!header) {
    return { changes, kept, problems: ["The file is empty."] };
  }

  const column = (name: string) => header.findIndex((cell) => cell.trim().toLowerCase() === name);
  const decisionAt = column("your_decision");
  const idAt = column("id");
  const nameAt = column("name");

  if (decisionAt < 0 || idAt < 0) {
    return { changes, kept, problems: ["The file needs your_decision and id columns."] };
  }

  const seen = new Set<string>();

  rows.forEach((cells, index) => {
    const line = index + 2;
    const decision = (cells[decisionAt] ?? "").trim().toLowerCase();
    const id = (cells[idAt] ?? "").trim();
    const name = (nameAt >= 0 ? cells[nameAt] : "")?.trim() || id;

    if (decision === "" || decision === "keep") {
      kept += 1;
      return;
    }

    if (!UUID.test(id)) {
      problems.push(`Line ${line} (${name}): missing or invalid id, skipped.`);
      return;
    }

    if (seen.has(id)) {
      problems.push(`Line ${line} (${name}): listed twice, used the first one.`);
      return;
    }

    if (decision === "unpublish" || decision === "fix") {
      seen.add(id);
      changes.push({ id, name, decision: "unpublish", toStatus: "draft" });
    } else if (decision === "merge") {
      seen.add(id);
      changes.push({ id, name, decision: "merge", toStatus: "archived" });
    } else {
      problems.push(`Line ${line} (${name}): "${decision}" isn't keep, unpublish, fix or merge, skipped.`);
    }
  });

  return { changes, kept, problems };
}
