// Where the outing builder's close button sends you: the last app page
// you were on before opening the builder, kept for this browser tab.

export const RETURN_PATH_KEY = "venture:return-path";

// A path on this site only. Browsers read "//x" and "/\x" as another
// website, and control characters can hide either, so those are refused.
export function isSafeLocalPath(path: string | null | undefined): path is string {
  return (
    typeof path === "string" &&
    path.startsWith("/") &&
    !path.startsWith("//") &&
    !path.includes("\\") &&
    !/[\u0000-\u001f\u007f]/.test(path)
  );
}

// Only same-site app pages count. The builder itself, admin and sign-in
// pages are skipped so closing never loops back or lands somewhere odd.
export function isUsableReturnPath(path: string | null | undefined): path is string {
  if (!isSafeLocalPath(path)) {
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
