// Links that come from listing data (venue sites, tickets, menus) are shown
// as clickable links. Only plain web addresses are allowed, so a bad import
// or edit can never turn a link into a script (javascript:) or a data: page.
// Pure helper, so tests can load it.

export function safeExternalUrl(
  value: string | null | undefined
): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const trimmed = value.trim();

  if (!trimmed || /[\u0000-\u001f\u007f\s]/.test(trimmed)) {
    return null;
  }

  try {
    const url = new URL(trimmed);

    return url.protocol === "https:" || url.protocol === "http:"
      ? trimmed
      : null;
  } catch {
    return null;
  }
}
