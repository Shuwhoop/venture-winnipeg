// The database returns at most 1000 rows per request (max_rows in
// supabase/config.toml), so `.limit(5000)` quietly stops at 1000. This reads
// a query a page at a time until it runs out, or until maxRows.
// Pure (no imports) so tests can load it directly.

export const SUPABASE_PAGE_SIZE = 1000;

type PageResult<T, E> = {
  data: T[] | null;
  error: E | null;
};

/**
 * `buildPage(from, to)` must return the query with `.range(from, to)` and a
 * stable `.order(...)`, so pages don't overlap or skip rows.
 */
export async function fetchAllPages<T, E = unknown>(
  buildPage: (from: number, to: number) => PromiseLike<PageResult<T, E>>,
  {
    maxRows = Number.POSITIVE_INFINITY,
    pageSize = SUPABASE_PAGE_SIZE
  }: { maxRows?: number; pageSize?: number } = {}
): Promise<{ data: T[]; error: E | null }> {
  const rows: T[] = [];

  for (let from = 0; from < maxRows; from += pageSize) {
    const to = Math.min(from + pageSize, maxRows) - 1;
    const { data, error } = await buildPage(from, to);

    if (error) {
      return { data: rows, error };
    }

    const page = data ?? [];
    rows.push(...page);

    if (page.length < to - from + 1) {
      break;
    }
  }

  return { data: rows, error: null };
}
