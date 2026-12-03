"use client";

import Link from "next/link";
import {
  useId,
  useState,
  type DragEvent
} from "react";

import type {
  InventoryImportCommitResult,
  InventoryImportPreview,
  InventoryImportRowStatus
} from "@/lib/admin/inventory-import-types";
import {
  detectCsvEntityType,
  type ListingEntityType
} from "@/lib/admin/listing-form";

import { commitImport, previewImport } from "./import-client";
import styles from "./add-listing.module.css";

const MAX_CLIENT_BYTES = 750_000;

const FILE_AREA_HINTS = [
  ["exchange-district", "Exchange District"],
  ["the-forks", "The Forks"],
  ["osborne-village", "Osborne Village"],
  ["wellington-crescent", "Wellington Crescent"],
  ["st-boniface", "St. Boniface"],
  ["university-of-manitoba-fort-garry", "University of Manitoba / Fort Garry"],
  ["university-of-winnipeg-west-broadway", "University of Winnipeg / West Broadway"],
  ["bridgwater", "Bridgwater"],
  ["downtown", "Downtown"],
  ["corydon", "Corydon"]
] as const;

// Problem rows first, so the ones needing attention are at the top.
const STATUS_ORDER: Record<InventoryImportRowStatus, number> = {
  error: 0,
  duplicate: 1,
  warning: 2,
  ready: 3
};

const STATUS_LABEL: Record<InventoryImportRowStatus, string> = {
  error: "Can't save",
  duplicate: "Already in Venture",
  warning: "Saves, check later",
  ready: "Ready"
};

function inferTargetArea(filename: string): string | null {
  const normalized = filename.toLowerCase();
  return FILE_AREA_HINTS.find(([key]) => normalized.includes(key))?.[1] ?? null;
}

function plural(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

type Props = {
  defaultType: ListingEntityType;
};

export default function InventoryImportWorkbench({ defaultType }: Props) {
  const inputId = useId();
  const [entityType, setEntityType] = useState<ListingEntityType>(defaultType);
  const [filename, setFilename] = useState("");
  const [csvText, setCsvText] = useState("");
  const [preview, setPreview] = useState<InventoryImportPreview | null>(null);
  const [result, setResult] = useState<InventoryImportCommitResult | null>(null);
  const [busy, setBusy] = useState<"preview" | "commit" | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);
  const [showReady, setShowReady] = useState(false);

  function reset() {
    setPreview(null);
    setResult(null);
    setNotice("");
    setError("");
    setShowReady(false);
  }

  async function handleFile(file: File | undefined) {
    reset();

    if (!file) return;

    if (!file.name.toLowerCase().endsWith(".csv")) {
      setError("Choose a file ending in .csv. In Excel or Google Sheets, use File → Download → CSV.");
      return;
    }

    if (file.size > MAX_CLIENT_BYTES) {
      setError("That file is over 750 KB. Split it into smaller files of up to 250 rows.");
      return;
    }

    let content: string;

    try {
      content = await file.text();
    } catch {
      setError("Your browser couldn't read that file. Try saving it again as CSV.");
      return;
    }

    const detected = detectCsvEntityType(content);
    const type = detected ?? entityType;

    if (detected && detected !== entityType) {
      setNotice(`This file has ${detected} columns, so it will be added as ${detected}s.`);
    }

    setEntityType(type);
    setFilename(file.name);
    setCsvText(content);
    await runPreview(type, file.name, content);
  }

  async function runPreview(type: ListingEntityType, name: string, content: string) {
    setBusy("preview");

    try {
      setPreview(await previewImport({ entityType: type, filename: name, csvText: content }));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Venture couldn't check this file.");
    } finally {
      setBusy(null);
    }
  }

  async function save() {
    if (!preview || preview.importableRows === 0) return;

    setBusy("commit");
    setError("");

    try {
      setResult(
        await commitImport({
          entityType,
          filename,
          csvText,
          targetArea: inferTargetArea(filename),
          importSource: entityType === "event" ? "official_event_sources" : "targeted_csv"
        })
      );
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Venture couldn't save this file.");
    } finally {
      setBusy(null);
    }
  }

  function onDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setDragging(false);
    void handleFile(event.dataTransfer.files?.[0]);
  }

  if (result) {
    const imported = result.rows.filter((row) => row.status === "imported");

    return (
      <section className={styles.saved} aria-live="polite">
        <p className={styles.savedLabel}>Saved as drafts</p>
        <h3>{plural(result.importedRows, entityType)} added</h3>
        <p>
          {result.skippedRows + result.failedRows > 0
            ? `${plural(result.skippedRows + result.failedRows, "row")} skipped. `
            : ""}
          Nothing is public yet. Open each one, check it, then publish.
        </p>

        {imported.length > 0 ? (
          <ul className={styles.rows}>
            {imported.map((row) => (
              <li className={styles.row} key={row.rowNumber}>
                <header>
                  <strong>{row.displayName}</strong>
                  {row.entityId ? (
                    <Link href={`/admin/listings/${row.entityType}/${row.entityId}`}>Open and publish</Link>
                  ) : null}
                </header>
              </li>
            ))}
          </ul>
        ) : null}

        <div className={styles.savedActions}>
          <button type="button" className={styles.secondaryButton} onClick={() => { reset(); setFilename(""); setCsvText(""); }}>
            Upload another file
          </button>
        </div>
      </section>
    );
  }

  const sortedRows = preview
    ? [...preview.rows].sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status])
    : [];
  const problemRows = sortedRows.filter((row) => row.status !== "ready");
  const readyRows = sortedRows.filter((row) => row.status === "ready");
  const visibleRows = showReady ? sortedRows : problemRows;

  return (
    <div className={styles.form}>
      <div className={styles.templateLinks}>
        <span>Start from a template:</span>
        <a href="/templates/venture-event-import.csv" download>Events CSV</a>
        <a href="/templates/venture-place-import.csv" download>Places CSV</a>
      </div>

      <label
        className={styles.dropZone}
        htmlFor={inputId}
        data-dragging={dragging ? "true" : undefined}
        onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
      >
        <input
          id={inputId}
          type="file"
          accept=".csv,text/csv"
          onChange={(event) => void handleFile(event.target.files?.[0])}
        />
        <strong>{filename || "Drop a CSV here or click to choose"}</strong>
        <span className={styles.hint}>
          {busy === "preview" ? "Checking every row…" : "Up to 250 rows. Nothing is saved until you confirm."}
        </span>
      </label>

      {notice ? <p className={styles.notice}>{notice}</p> : null}
      {error ? <p className={styles.formErrors} role="alert">{error}</p> : null}

      {preview ? (
        <section className={styles.form} aria-live="polite">
          <div className={styles.summary}>
            <span className={styles.good}>{preview.readyRows + preview.warningRows} can be saved</span>
            {preview.duplicateRows > 0 ? <span>{preview.duplicateRows} already in Venture</span> : null}
            {preview.errorRows > 0 ? <span className={styles.bad}>{preview.errorRows} need fixing</span> : null}
          </div>

          {visibleRows.length > 0 ? (
            <ul className={styles.rows}>
              {visibleRows.map((row) => (
                <li className={styles.row} key={row.rowNumber}>
                  <header>
                    <span>
                      <strong>{row.displayName}</strong>{" "}
                      <span className={styles.hint}>row {row.rowNumber}</span>
                    </span>
                    <span className={`${styles.badge} ${styles[row.status]}`}>{STATUS_LABEL[row.status]}</span>
                  </header>
                  {row.messages.length > 0 ? (
                    <ul>
                      {row.messages.map((message) => (
                        <li key={message}>{message.replace(/^ERROR:\s*/, "")}</li>
                      ))}
                    </ul>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : null}

          {readyRows.length > 0 ? (
            <button type="button" className={styles.secondaryButton} onClick={() => setShowReady((value) => !value)}>
              {showReady ? "Hide ready rows" : `Show ${plural(readyRows.length, "ready row")}`}
            </button>
          ) : null}

          {preview.errorRows > 0 ? (
            <p className={styles.hint}>
              Rows that need fixing are skipped. Fix them in your spreadsheet and upload the file again; rows already saved will show as already in Venture.
            </p>
          ) : null}

          <div className={styles.submitRow}>
            <button
              type="button"
              className={styles.primaryButton}
              onClick={() => void save()}
              disabled={busy !== null || preview.importableRows === 0}
            >
              {busy === "commit"
                ? "Saving…"
                : preview.importableRows > 0
                  ? `Save ${plural(preview.importableRows, entityType)} as drafts`
                  : "Nothing to save yet"}
            </button>
          </div>
        </section>
      ) : null}
    </div>
  );
}
