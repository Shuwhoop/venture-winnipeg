// The steps of deleting a Venture account, kept apart from Supabase so they
// can be tested. The route (app/api/profile/delete/route.ts) supplies the
// real database calls; tests supply fakes. No imports, so Node can load it.

export type SharedGroupOuting = {
  id: string;
  owner_id: string | null;
  generated_plan: unknown;
};

// Everything deletion needs from the outside world. Each call throws on
// failure, which stops the deletion before the account itself is removed.
export type AccountDeletionStore = {
  listAvatarPaths(userId: string): Promise<string[]>;
  removeAvatarPaths(paths: string[]): Promise<void>;
  // Shared group outings, a page at a time (offset, page size).
  listSharedGroupOutings(offset: number, limit: number): Promise<SharedGroupOuting[]>;
  updateOutingPlan(outingId: string, plan: Record<string, unknown>): Promise<void>;
  deleteOwnedOutings(userId: string): Promise<void>;
  // Listing tips, "missing place" requests and feedback keep the place or
  // message, but lose the person's name, email, phone and notes. Matched by
  // account and, when known, by the account's email (most forms are used
  // signed out).
  scrubSubmittedContactDetails(userId: string, email: string | null): Promise<void>;
  markNewsletterUnsubscribed(email: string, nowIso: string): Promise<void>;
  // Email provider; failures here are ignored (the database is the source of truth).
  unsubscribeEmailContact(email: string): Promise<void>;
  deleteAuthUser(userId: string): Promise<void>;
};

export const OUTING_PAGE_SIZE = 500;
const MAX_OUTING_PAGES = 200;

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

export function isDeleteConfirmed(body: unknown): boolean {
  return isRecord(body) && body.confirmation === "DELETE";
}

// Removes the person's name, votes and vibes from someone else's group
// outing. Returns the new plan, or null when the person isn't in it.
export function removeUserFromCollaboration(
  plan: unknown,
  userId: string
): Record<string, unknown> | null {
  if (!isRecord(plan) || !isRecord(plan.collaboration)) return null;

  const collaboration = plan.collaboration;
  let changed = false;
  const next: Record<string, unknown> = { ...collaboration };

  for (const key of ["members", "votes", "vibes"] as const) {
    const list = collaboration[key];
    if (!Array.isArray(list)) {
      next[key] = [];
      continue;
    }
    const kept = list.filter((item) => !(isRecord(item) && item.userId === userId));
    if (kept.length !== list.length) changed = true;
    next[key] = kept;
  }

  return changed ? { ...plan, collaboration: next } : null;
}

async function scrubSharedGroupIdentity(store: AccountDeletionStore, userId: string) {
  for (let page = 0; page < MAX_OUTING_PAGES; page += 1) {
    const rows = await store.listSharedGroupOutings(page * OUTING_PAGE_SIZE, OUTING_PAGE_SIZE);

    for (const row of rows) {
      if (row.owner_id === userId) continue; // deleted below with their own outings
      const plan = removeUserFromCollaboration(row.generated_plan, userId);
      if (plan) await store.updateOutingPlan(row.id, plan);
    }

    if (rows.length < OUTING_PAGE_SIZE) return;
  }
}

// Order matters: everything that points at the person goes first, and the
// sign-in account is removed last, so a failure part-way leaves an account
// that can retry instead of orphaned data with no owner.
export async function deleteAccount(
  store: AccountDeletionStore,
  user: { id: string; email?: string | null },
  now: Date
): Promise<void> {
  const avatarPaths = await store.listAvatarPaths(user.id);
  if (avatarPaths.length > 0) {
    await store.removeAvatarPaths(avatarPaths);
  }

  await scrubSharedGroupIdentity(store, user.id);
  await store.deleteOwnedOutings(user.id);

  const email = user.email?.trim().toLowerCase() ?? "";
  await store.scrubSubmittedContactDetails(user.id, email || null);

  if (email) {
    await store.markNewsletterUnsubscribed(email, now.toISOString());
    await store.unsubscribeEmailContact(email);
  }

  await store.deleteAuthUser(user.id);
}

// A case-insensitive exact match for an email in a plain-text column
// (PostgREST "ilike"). The wildcards % and _ (and the escape \) are escaped;
// an address with "*" (also a wildcard there) returns null and is skipped.
export function exactEmailPattern(email: string): string | null {
  if (!email || email.includes("*")) return null;
  return email.replace(/[\\%_]/g, (character) => `\\${character}`);
}

export const DELETED_SUBMITTER = {
  name: "Deleted account",
  email: "deleted-account@venture.invalid"
};
