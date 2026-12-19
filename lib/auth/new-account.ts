// Was this sign-in the first one for a brand-new account? Used only to send
// one "account_created" analytics event (no user id is sent with it).
//
// - Google: the account is created during this sign-in, so created_at is
//   moments ago.
// - Email link: the account is created when the link is requested, and the
//   email is confirmed by the first click, so email_confirmed_at is moments
//   ago even if the link sat in the inbox for a while.
// A second sign-in within a few minutes of signing up can count twice; rare
// enough for beta numbers. Pure helper, so tests can load it.

const CREATED_WINDOW_MS = 10 * 60 * 1000;
const CONFIRMED_WINDOW_MS = 2 * 60 * 1000;

type AccountTimes = {
  created_at?: string | null;
  email_confirmed_at?: string | null;
};

function ageMs(value: string | null | undefined, now: Date): number | null {
  if (!value) return null;
  const time = Date.parse(value);
  if (Number.isNaN(time)) return null;
  return now.getTime() - time;
}

function within(age: number | null, windowMs: number): boolean {
  // A little clock skew between Supabase and Vercel can make "now" look
  // slightly earlier than the timestamp.
  return age !== null && age >= -60_000 && age <= windowMs;
}

export function isNewAccountSignIn(user: AccountTimes, now: Date): boolean {
  return (
    within(ageMs(user.created_at, now), CREATED_WINDOW_MS) ||
    within(ageMs(user.email_confirmed_at, now), CONFIRMED_WINDOW_MS)
  );
}
