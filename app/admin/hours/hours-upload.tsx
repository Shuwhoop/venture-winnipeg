"use client";

import Link from "next/link";
import { useState } from "react";

import {
  applyHoursUpload,
  previewHoursUpload,
  type HoursApplyResult,
  type HoursPreview
} from "./actions";
import styles from "./hours.module.css";

export default function HoursUpload() {
  const [fileName, setFileName] = useState("");
  const [csvText, setCsvText] = useState("");
  const [preview, setPreview] = useState<HoursPreview | null>(null);
  const [applied, setApplied] = useState<HoursApplyResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function choose(file: File | undefined) {
    setPreview(null);
    setApplied(null);
    setError("");
    if (!file) return;

    setFileName(file.name);
    setBusy(true);
    try {
      const text = await file.text();
      setCsvText(text);
      setPreview(await previewHoursUpload(text));
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "That file could not be read.");
    } finally {
      setBusy(false);
    }
  }

  async function apply() {
    if (!preview?.ok || preview.apply.length === 0 || busy) return;
    const count = preview.apply.length;
    if (!window.confirm(`Add opening hours to ${count} place${count === 1 ? "" : "s"}? This changes the live site.`)) {
      return;
    }

    setBusy(true);
    setError("");
    try {
      setApplied(await applyHoursUpload(csvText, preview.apply.map((item) => item.id)));
      setPreview(null);
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "The hours did not save.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles.flow}>
      <label className={styles.picker}>
        <span>{fileName ? `Sheet: ${fileName}` : "Choose the hours sheet (.csv)"}</span>
        <input
          type="file"
          accept=".csv,text/csv"
          disabled={busy}
          onChange={(event) => {
            void choose(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
      </label>

      {busy ? <p className={styles.note} role="status">Working…</p> : null}
      {error ? <p className={styles.error} role="alert">{error}</p> : null}

      {preview && !preview.ok ? (
        <p className={styles.error} role="alert">{preview.error}</p>
      ) : null}

      {preview?.ok ? (
        <section className={styles.panel} aria-label="Preview">
          <h2>
            Preview: {preview.apply.length} place{preview.apply.length === 1 ? "" : "s"} get hours
          </h2>
          <p className={styles.note}>
            Nothing has changed yet. {preview.blank} row{preview.blank === 1 ? "" : "s"} left blank.
          </p>

          {preview.apply.length > 0 ? (
            <>
              <ul className={styles.list}>
                {preview.apply.map((item) => (
                  <li key={item.id}>
                    <strong>{item.name}</strong>
                    <span>{item.summary}</span>
                  </li>
                ))}
              </ul>
              <button type="button" className={styles.primary} disabled={busy} onClick={() => void apply()}>
                Add hours to {preview.apply.length} place{preview.apply.length === 1 ? "" : "s"}
              </button>
            </>
          ) : null}

          {preview.warnings.length > 0 ? (
            <details className={styles.warnings} open={preview.apply.length === 0}>
              <summary>{preview.warnings.length} row{preview.warnings.length === 1 ? "" : "s"} skipped</summary>
              <ul>
                {preview.warnings.map((warning, index) => (
                  <li key={`${index}-${warning}`}>{warning}</li>
                ))}
              </ul>
            </details>
          ) : null}
        </section>
      ) : null}

      {applied ? (
        <section className={styles.panel} aria-label="Result">
          <h2>{applied.message}</h2>
          {applied.results.some((item) => item.outcome !== "done") ? (
            <ul className={styles.list}>
              {applied.results
                .filter((item) => item.outcome !== "done")
                .map((item, index) => (
                  <li key={`${index}-${item.name}`}>
                    <strong>{item.name}</strong>
                    <span>{item.outcome}</span>
                  </li>
                ))}
            </ul>
          ) : null}
          <p className={styles.note}>
            Each one is in the <Link href="/admin/activity?show=place">Activity log</Link>, with Undo.
          </p>
        </section>
      ) : null}
    </div>
  );
}
