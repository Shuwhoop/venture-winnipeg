// Pure helpers for browser crash reports, shared by the error pages (browser)
// and /api/client-errors (server). No imports, so tests can load this directly.

export type ClientErrorKind = "page" | "whole-app";

export type ClientErrorReport = {
  kind: ClientErrorKind;
  path: string;
  name: string;
  message: string;
  stack: string;
};

const MAX_MESSAGE = 500;
const MAX_STACK_LINES = 8;
const MAX_STACK = 2000;

function clean(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function cleanPath(value: unknown): string {
  const bare = clean(value, 400).split(/[?#]/)[0];
  return bare.startsWith("/") ? bare.slice(0, 200) : "/";
}

// Browser side. Returns null for errors that have a digest: those happened on
// the server, which already emailed them (instrumentation.ts).
export function buildClientErrorReport(
  error: { name?: string; message?: string; stack?: string; digest?: string } | null | undefined,
  pathname: string,
  kind: ClientErrorKind
): ClientErrorReport | null {
  if (!error || error.digest) return null;

  return {
    kind,
    path: cleanPath(pathname),
    name: clean(error.name, 80) || "Error",
    message: clean(error.message, MAX_MESSAGE) || "(no message)",
    stack: clean(error.stack, MAX_STACK).split("\n").slice(0, MAX_STACK_LINES).join("\n")
  };
}

// Server side: anyone can post here, so accept only the expected shape.
export function readClientErrorReport(body: unknown): ClientErrorReport | null {
  if (!body || typeof body !== "object") return null;
  const value = body as Record<string, unknown>;
  const kind = value.kind === "page" || value.kind === "whole-app" ? value.kind : null;
  const message = clean(value.message, MAX_MESSAGE);
  if (!kind || !message) return null;

  return {
    kind,
    path: cleanPath(value.path),
    name: clean(value.name, 80) || "Error",
    message,
    stack: clean(value.stack, MAX_STACK).split("\n").slice(0, MAX_STACK_LINES).join("\n")
  };
}
