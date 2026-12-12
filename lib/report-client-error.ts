import {
  buildClientErrorReport,
  type ClientErrorKind
} from "@/lib/client-error-report";

const reported = new WeakSet<object>();

// Called from the error pages. Sends the crash to /api/client-errors so it
// can be emailed. Never throws, and sends each error once.
export function reportClientError(
  error: (Error & { digest?: string }) | null | undefined,
  kind: ClientErrorKind
): void {
  try {
    if (!error || reported.has(error)) return;
    reported.add(error);

    const report = buildClientErrorReport(error, window.location.pathname, kind);
    if (!report) return;

    void fetch("/api/client-errors", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(report),
      keepalive: true
    }).catch(() => {});
  } catch {
    // Reporting must never cause a second crash.
  }
}
