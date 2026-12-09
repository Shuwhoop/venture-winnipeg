// Where the outing builder's close button sends you: the last app page
// you were on before opening the builder, kept for this browser tab.

export const RETURN_PATH_KEY = "venture:return-path";

// Only same-site app pages count. The builder itself, admin and sign-in
// pages are skipped so closing never loops back or lands somewhere odd.
export function isUsableReturnPath(path: string | null | undefined): path is string {
  if (!path || !path.startsWith("/") || path.startsWith("//") || path.includes("\\")) {
    return false;
  }

  const pathname = path.split(/[?#]/)[0];
  const skipped = ["/build-outing", "/admin", "/sign-in", "/auth"];

  return !skipped.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

export function pickReturnPath(stored: string | null | undefined): string {
  return isUsableReturnPath(stored) ? stored : "/";
}
