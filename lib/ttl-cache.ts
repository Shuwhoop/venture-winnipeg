// Keeps one loaded value in this server's memory for a short time, so busy
// routes don't reread the same rows from the database on every request.
// Requests that arrive while a load is running share that load. A failed
// load is not kept: the next request tries again.
// Pure (no imports) so tests can load it directly.

export type TtlCache<T> = {
  get: () => Promise<T>;
  clear: () => void;
};

export function createTtlCache<T>(
  load: () => Promise<T>,
  ttlMs: number,
  now: () => number = Date.now
): TtlCache<T> {
  let value: Promise<T> | null = null;
  let expiresAt = 0;

  return {
    get() {
      if (value && now() < expiresAt) {
        return value;
      }

      const loading = load();
      value = loading;
      expiresAt = now() + ttlMs;

      loading.catch(() => {
        // Only forget it if a newer load hasn't replaced it already.
        if (value === loading) {
          value = null;
          expiresAt = 0;
        }
      });

      return loading;
    },

    clear() {
      value = null;
      expiresAt = 0;
    }
  };
}
