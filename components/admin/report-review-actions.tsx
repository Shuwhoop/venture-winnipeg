"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import styles from "./report-review-actions.module.css";

type Decision = "investigating" | "resolved" | "rejected" | "open";

const DONE_MESSAGE: Record<Decision, string> = {
  investigating: "Marked as checking.",
  resolved: "Marked fixed.",
  rejected: "Marked not a problem.",
  open: "Reopened."
};

// One-click decisions for a report. An optional note is saved with whichever
// button is pressed.
export function ReportReviewActions({
  reportId,
  currentStatus,
  currentNotes,
  editHref
}: {
  reportId: string;
  currentStatus: string;
  currentNotes: string | null;
  editHref: string;
}) {
  const router = useRouter();
  const [note, setNote] = useState(currentNotes ?? "");
  const [saving, setSaving] = useState<Decision | null>(null);
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);
  const finished = currentStatus === "resolved" || currentStatus === "rejected";

  async function decide(status: Decision) {
    setSaving(status);
    setMessage("");
    setFailed(false);

    try {
      const response = await fetch(`/api/admin/reports/${reportId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, resolutionNotes: note })
      });
      const result = (await response.json().catch(() => ({}))) as { error?: string };

      if (!response.ok) {
        throw new Error(result.error || "The report could not be updated.");
      }

      setMessage(DONE_MESSAGE[status]);
      router.refresh();
    } catch (caught) {
      setFailed(true);
      setMessage(caught instanceof Error ? caught.message : "The report could not be updated.");
    } finally {
      setSaving(null);
    }
  }

  const button = (status: Decision, label: string, className?: string) => (
    <button
      type="button"
      className={className}
      disabled={saving !== null}
      onClick={() => decide(status)}
    >
      {saving === status ? "Saving…" : label}
    </button>
  );

  return (
    <div className={styles.actions}>
      <div className={styles.buttons}>
        {finished ? (
          button("open", "Reopen")
        ) : (
          <>
            <Link className={styles.primary} href={editHref}>
              Fix the listing
            </Link>
            {button("resolved", "✓ Mark fixed", styles.good)}
            {button("rejected", "Not a problem")}
            {currentStatus !== "investigating" ? button("investigating", "Checking…") : null}
          </>
        )}
      </div>

      <details className={styles.noteBox} open={Boolean(currentNotes)}>
        <summary>{currentNotes ? "Note" : "Add a note (optional)"}</summary>
        <textarea
          value={note}
          onChange={(event) => setNote(event.target.value)}
          maxLength={1500}
          rows={2}
          placeholder="What you checked or changed, e.g. “Hours confirmed on their site, updated.”"
        />
      </details>

      {message ? (
        <p className={failed ? styles.error : styles.success} role="status">
          {message}
        </p>
      ) : null}
    </div>
  );
}
