// Time limits for network calls, so a slow database or API ends in a
// "try again" message instead of a spinner that never stops.
// Pure (no imports) so tests can load it directly.

/** Ordinary database and API calls. */
export const REQUEST_TIMEOUT_MS = 15_000;

/** File uploads and downloads (Supabase Storage) get longer. */
export const STORAGE_TIMEOUT_MS = 60_000;

export const TIMEOUT_MESSAGE =
  "Venture is taking too long to respond. Please try again.";

export class RequestTimeoutError extends Error {
  constructor() {
    super(TIMEOUT_MESSAGE);
    this.name = "RequestTimeoutError";
  }
}

function getUrlText(input: RequestInfo | URL): string {
  if (typeof input === "string") return input;
  if (input instanceof URL) return input.href;
  return input.url;
}

export function getTimeoutForUrl(input: RequestInfo | URL): number {
  return getUrlText(input).includes("/storage/v1/")
    ? STORAGE_TIMEOUT_MS
    : REQUEST_TIMEOUT_MS;
}

/**
 * One signal that aborts when the caller's own signal does, or when `ms`
 * passes. Falls back to a manual join where `AbortSignal.any` is missing
 * (older Safari).
 */
export function withTimeoutSignal(
  callerSignal: AbortSignal | null | undefined,
  ms: number
): AbortSignal {
  const timeout = AbortSignal.timeout(ms);

  if (!callerSignal) return timeout;

  if (typeof AbortSignal.any === "function") {
    return AbortSignal.any([callerSignal, timeout]);
  }

  const controller = new AbortController();
  const forward = (source: AbortSignal) => {
    if (!controller.signal.aborted) controller.abort(source.reason);
  };

  for (const source of [callerSignal, timeout]) {
    if (source.aborted) {
      forward(source);
      break;
    }
    source.addEventListener("abort", () => forward(source), { once: true });
  }

  return controller.signal;
}

function isTimeoutAbort(error: unknown, timeout: AbortSignal): boolean {
  return (
    timeout.aborted ||
    (error instanceof Error && error.name === "TimeoutError")
  );
}

/**
 * `fetch` with a time limit. When the limit is hit it throws a
 * RequestTimeoutError whose message is safe to show people. If the caller's
 * own signal aborts first, the usual AbortError comes through unchanged.
 */
export function createFetchWithTimeout(
  baseFetch: typeof fetch,
  getMs: (input: RequestInfo | URL) => number = getTimeoutForUrl
): typeof fetch {
  return async (input, init) => {
    const callerSignal =
      init?.signal ?? (input instanceof Request ? input.signal : undefined);

    if (callerSignal?.aborted) {
      return baseFetch(input, init);
    }

    const ms = getMs(input);
    const signal = withTimeoutSignal(callerSignal, ms);

    try {
      return await baseFetch(input, { ...init, signal });
    } catch (error) {
      if (!callerSignal?.aborted && isTimeoutAbort(error, signal)) {
        throw new RequestTimeoutError();
      }
      throw error;
    }
  };
}

/** Browser and server `fetch` with the standard time limit. */
export const fetchWithTimeout: typeof fetch = (input, init) =>
  createFetchWithTimeout(fetch)(input, init);
