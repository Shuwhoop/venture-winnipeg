// Settings for the Supabase sign-in cookies, shared by the browser, server
// and proxy clients so they always agree.
//
// - Secure in production: the cookie is only ever sent over HTTPS.
// - SameSite=Lax: other sites can't send it with their own form posts.
// - Not HttpOnly: the browser client (sign-in, account sync, avatar) reads
//   the session from this cookie. Making it HttpOnly would mean moving all
//   of those to server routes first.
export const ventureAuthCookieOptions = {
  path: "/",
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production"
};
