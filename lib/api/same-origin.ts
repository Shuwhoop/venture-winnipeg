// One check for "did this request come from our own site?", used by every
// API route that changes data. Pure (no runtime imports) so tests can load it.
//
// Browsers send an Origin header on cross-site POST/PATCH/DELETE requests.
// No header means a same-site navigation or a non-browser client, which is
// allowed (those routes still need a signed-in session or rate limit).
// The origin may match the address the request was sent to, or the
// configured public app URL (NEXT_PUBLIC_APP_URL).

export function isSameOriginRequest(
  request: Request,
  appUrl: string | undefined = process.env.NEXT_PUBLIC_APP_URL
): boolean {
  const origin = request.headers.get("origin");

  if (!origin) {
    return true;
  }

  const allowed = [request.url, appUrl?.trim()];

  return allowed.some((url) => {
    if (!url) {
      return false;
    }

    try {
      return new URL(url).origin === origin;
    } catch {
      return false;
    }
  });
}
