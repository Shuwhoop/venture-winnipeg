// Pure helpers for error alert emails. No imports, so tests can load this
// file directly with Node.

export type ErrorAlertInput = {
  // Where it came from, e.g. "render", "route", "action", or an API scope.
  source: string;
  path: string;
  error: unknown;
  // Next's error digest or our request id, to find the full log in Vercel.
  reference?: string | null;
};

export type ErrorAlert = {
  fingerprint: string;
  subject: string;
  text: string;
};

const MAX_MESSAGE = 300;
const MAX_STACK_LINES = 6;

// Drops the query string and hash: they can hold search words, emails or
// share tokens, and the alert only needs the page.
export function cleanAlertPath(path: string): string {
  const bare = (path || "").split(/[?#]/)[0].trim();
  return (bare || "/").slice(0, 200);
}

function readError(error: unknown): { name: string; message: string; stack: string } {
  if (error instanceof Error) {
    return {
      name: error.name || "Error",
      message: error.message || "(no message)",
      stack: (error.stack || "").split("\n").slice(1, MAX_STACK_LINES + 1).join("\n")
    };
  }

  if (error && typeof error === "object" && "message" in error) {
    return { name: "Error", message: String((error as { message: unknown }).message), stack: "" };
  }

  return { name: "Error", message: String(error), stack: "" };
}

// Same error on the same page = same fingerprint, so it is emailed once per
// window instead of once per visitor. Numbers and ids in the message are
// blanked so "row 41" and "row 42" count as one error.
export function errorFingerprint(source: string, path: string, message: string): string {
  const normalizedPath = cleanAlertPath(path).replace(/[0-9a-f]{8}-[0-9a-f-]{27,}/gi, ":id").replace(/\d+/g, ":n");
  const normalizedMessage = message.replace(/[0-9a-f]{8}-[0-9a-f-]{27,}/gi, ":id").replace(/\d+/g, ":n").slice(0, 120);
  return `${source}|${normalizedPath}|${normalizedMessage}`;
}

export function buildErrorAlert(input: ErrorAlertInput, environment: string, at: Date): ErrorAlert {
  const { name, message, stack } = readError(input.error);
  const shortMessage = message.replace(/\s+/g, " ").trim().slice(0, MAX_MESSAGE);
  const path = cleanAlertPath(input.path);

  const lines = [
    "Something broke on Venture.",
    "",
    `Page: ${path}`,
    `Where: ${input.source}`,
    `Error: ${name}: ${shortMessage}`,
    `When: ${at.toISOString()}`,
    `Environment: ${environment}`,
    `Reference: ${input.reference || "none"}`,
    "",
    "Full details: Vercel → the project → Logs, search for the reference or the page.",
    "You get one email per error per hour, and at most 20 a day."
  ];

  if (stack) {
    lines.push("", "Where in the code:", stack);
  }

  return {
    fingerprint: errorFingerprint(input.source, path, shortMessage),
    subject: `Venture error: ${path} — ${shortMessage.slice(0, 80)}`,
    text: lines.join("\n")
  };
}

// Alerts go out only from the live site, and can be switched off with
// VENTURE_ERROR_ALERTS=off.
export function errorAlertsEnabled(env: Record<string, string | undefined>): boolean {
  if ((env.VENTURE_ERROR_ALERTS || "").trim().toLowerCase() === "off") return false;
  return env.VERCEL_ENV === "production";
}
