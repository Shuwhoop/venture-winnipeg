# Project state — Venture

Short running log so each session can pick up without rereading old conversations. Deeper detail lives in the handoff package (`Venture_Claude_Handoff.md`, `Venture_Coding_Reference.md`, `Verification_Report.md`).

## 2026-12-19 — Sign-ups in beta analytics

- New event `account_created` (property `method`: google / email). The
  sign-in callback marks a brand-new account's first sign-in with
  `?account=created` (else `connected`); `components/analytics/venture-analytics.tsx`
  sends the event once and removes the marker so a reload doesn't count.
- "New" = account created in the last 10 min (Google) or email confirmed
  in the last 2 min (first email-link click). `lib/auth/new-account.ts`,
  5 tests. A second sign-in within minutes of signing up can count twice.
- No user id in the event; no migration (names are checked in code).
  Listed in admin analytics under "Conversion and voice".
- Checks: `npm run check` (7 known warnings, 379/379, build). Browser:
  `/profile?account=created&provider=google` sends one account_created,
  reload sends none. A real sign-up needs the live site.

## 2026-12-19 — Prince validated the user-field limits

- Ran the 8 `validate constraint` lines from the readiness pass on
  production: no errors, so existing rows are now checked too.
- Added `NEXT_PUBLIC_ANALYTICS_ENVIRONMENT=production` in Vercel
  (Production only) and redeployed. Live visits on the .vercel.app address
  were labelled "vercel" before this, so earlier featured-outing and other
  "production only" counts missed them.

## 2026-12-19 — Pre-launch readiness pass (security, privacy, legal)

Audit after PR #167. Fixed:
- Account deletion now also removes the person's name, email, phone and
  notes from their "Tip us off" submissions (by account and by email; the
  tip itself stays), and their email from "Still missing something?"
  requests and beta feedback. Settings delete text says so.
  (`lib/profile/account-deletion.ts`, `app/api/profile/delete/route.ts`.)
- Location: when the browser says location is off, the saved Near me point
  and outing start point (sessionStorage) are forgotten (Explore, Today,
  map, builder; builder falls back to Anywhere). `lib/location-privacy.ts`.
- Admin listing editor refuses links that aren't http(s) (website, menu,
  reservation, organizer, ticket, source). Old listings with a bad link
  must be fixed before they save again.
- Privacy Policy / Terms of Use links: Profile settings (signed in),
  signed-out profile menu, and a note under the sign-in form.
- Old `venture-winnipeg-two.vercel.app/submit` fallback now uses the site URL.
- `.env.example`: `NEXT_PUBLIC_ANALYTICS_ENVIRONMENT` documented.
Checked, no change: cookies Secure (prod) + SameSite=Lax, not HttpOnly
(browser Supabase client needs it); admin login limit 10/IP + 20/email per
15 min, shared in the database; no keys or console.log in code; location
never in localStorage/account/analytics; map pins only stop click, so drag
from a pin pans; public listing links filtered by `safeExternalUrl`;
analytics/error reports swallow failures (ad blockers).
Open (Prince): ~~run the VALIDATE CONSTRAINT SQL below~~ (done Dec 19); ~~check
`NEXT_PUBLIC_ANALYTICS_ENVIRONMENT=production` in Vercel~~ (done); ~~no sign-up
analytics event yet~~ (added); no Sentry (own email alerts instead).
```sql
alter table public.profiles validate constraint profiles_display_name_length_check;
alter table public.profiles validate constraint profiles_home_neighbourhood_length_check;
alter table public.profiles validate constraint profiles_preferences_size_check;
alter table public.profiles validate constraint profiles_lists_size_check;
alter table public.user_preferences validate constraint user_preferences_lists_size_check;
alter table public.user_saved_listings validate constraint user_saved_listings_snapshot_size_check;
alter table public.user_visits validate constraint user_visits_snapshot_size_check;
alter table public.user_saved_outings validate constraint user_saved_outings_snapshot_size_check;
```
- Checks: `npm run check` (7 known warnings, 374/374, build). Browser at
  390 px: legal links on signed-out profile and sign-in. Signed-in settings
  and a real deletion need the preview.

## 2026-12-18 — Explore bottom (Show more + "Still missing something?") restyled

- Old look (thick black borders, offset shadows, emoji) replaced with the
  current theme: soft white card with Home's shadow (dark: faint border),
  line icons, pill type choices (selected = ink pill), quiet sentence-case
  labels, cream inputs with a primary focus ring, full-width primary pill
  submit, chevron that turns when the compact card opens.
- "KEEP EXPLORING / More Winnipeg is waiting" panel is now one full-width
  "Show 24 more" pill with a small note under it.
- Request card copy no longer mentions the admin review queue.
- Checks: `npm run check` (7 known warnings, 370/370, build). Browser at
  390 px, light and dark, full request card (empty search). The compact
  card and Show more need real results, so check them on the preview.

## 2026-12-18 — Saved header: no box, same top glow as Home

- The Saved page had its own gradient fill, which showed as a rectangle
  inside the shell padding. Removed: the page is now transparent on the
  app canvas.
- Home's glow moved into a shared `components/page-ambient.tsx`
  (full width, starts under the header, fades to clear 340px down; light
  rgba(244,194,194,.28), dark rgba(180,50,80,.14)). Home and Saved both use
  it; `--ambient-bleed` lets Saved reach past the 16px side padding.
- Marker renamed `data-home-ambient` -> `data-page-ambient` (turns off the
  shell's own wash on those pages so they don't stack).
- Checks: `npm run check` (7 known warnings, 370/370, build). Browser at
  390 px, light and dark: glow box identical on both pages (full width,
  -74 to 406 px), Home unchanged.

## 2026-12-18 — Better rating on the Been tab

Prince's feedback: three text buttons on every unrated row looked odd.
- Been tab now has one "rate your places" card at the top: "How was X?",
  three face buttons (Loved it / It was fine / Not for me), Skip. Rating or
  skipping moves to the next unrated place, newest first.
- Rows show a small chip: the rating (face + label) or a dashed "Rate".
  Tapping it loads that place into the card to rate or change it.
- Shared `components/reaction-picker.tsx`; the listing page "Been here"
  card uses the same faces. Hover colours only on real pointers (phones
  kept the last tap highlighted). `nextToRate` in `lib/been-list.ts` (+1 test).
- Still true: ratings only label places and count toward "Local critic".
  Suggested next: let the outing planner use them (never suggest
  "Not for me", allow "Loved it" places back in plans).
- Checks: `npm run check` (7 known warnings, 370/370, build); browser check
  of the Been tab at 390 px, tap saves rating 5 and moves to the next place.

## 2026-12-18 — Been / Want to go and badges (Beli-inspired)

Prince's ideas review: kept Been/Want to go (with a reaction) and badges.
Dropped for now: Winnipeg leaderboard (self-reported visits are easy to
game, too few beta users) and member search (a public list of where someone
goes is a safety risk). If they come back later: friends-only via invite,
opt-in, places only (no dates). **Decision: building an outing stays free
through the beta** (there was no paywall in the code; premium is undecided).

- Listing page: new "Been here?" card under the action tiles
  (`components/been-here-button.tsx`). Tap it to log a visit, then pick
  Loved it / It was fine / Not for me. A saved place moves from Want to go
  to Been (Undo puts it back). Shows "New badge: …" when one is earned.
- Reactions reuse the synced `personal_rating` (5/3/1) and `would_return`
  columns: no migration. Reactions aren't sent to beta analytics because
  `beta_events.event_name` has a fixed list (would need a migration).
- Saved: Want to go / Been switch (`/saved?tab=been`). Been lists one row
  per place, newest first, with visit count and reaction; unrated rows get
  the three quick buttons; filters All / Loved it / Not rated; search.
- Profile: Badges section (earned grid + 3 closest with progress bars),
  "Places been" stat and "See all" link to the Been tab.
- Badges (`lib/badges.ts`) count distinct places only: First stop, 3/6/12
  popular areas, "<Area> regular" (3 places in an area, 12 areas), Coffee
  crawl (5 cafés/bakeries), Night owl (5 bars/breweries), Dressed up
  (3 fine dining), Out and about (3 activities/attractions), Front row
  (5 events), Local critic (rate 10). Stored nowhere: worked out from
  visit history, so they sync with it.
- Helpers in `lib/been-list.ts`; tests in `tests/been-and-badges.test.mjs` (6).
- Checks: `npm run check` (7 known warnings, 369/369 tests, build). Browser
  check of Saved at 390 px with sample visits; reaction tap saves rating 5.
  Listing card and profile badges not seen in a browser (need the database
  / sign-in): check on the preview.

## 2026-12-17 — Prince ran the user-field limits migration

- `20261217120000_cap_user_written_fields.sql` applied on production.
  Verified read-only in the SQL editor: all 8 limits present, sign-up name
  trimming in place, no existing rows over any limit.

## 2026-12-17 — Dead-code cleanup (pre-beta)

Found with knip + reference scans; `npm run check` passed after each batch.
- Files: none removed. Only unused file is `components/claim-listing-form.tsx`
  (kept on purpose). Earlier cleanups already took the rest.
- Dependencies: none unused (8 runtime, 6 dev; no icon libraries).
  `scripts/theme-tokenize-css.mjs` uses `postcss` via Next.js (not listed).
- Code: deleted `getLocalAccountSyncState`, 2 beta payload types, 4 leftover
  imported-inventory types, unused builder-model type re-exports. Dropped
  `export` from 39 values only used inside their own file. Types that shape
  exported functions stay exported.
- CSS (~1,550 lines): 112 selectors in globals.css/venture-theme.css and 46
  `:global` selectors in results-refresh.module.css for classes no element
  gets (old wizard, night-scene art, v3 stop cards, simple search); 50 unused
  @keyframes. `maplibregl-*` kept (added by MapLibre). Checked: none of the
  removed names appear anywhere in the built JS/HTML/CSS.
- Logs/comments: no stray console.log/debug in app code (one dev-only
  console.info kept on purpose); no commented-out code found.

## 2026-12-17 — Admin login error reads "Invalid credentials"

- Wrong email or wrong password both show exactly "Invalid credentials".
- Verified before the migration: admin comes only from VENTURE_ADMIN_EMAILS
  (signed token email, never user_metadata); no role/is_admin column;
  avatars limited to the user's own folder; both views security_invoker and
  server-only. Prince to confirm "Secure email change" is on in Supabase.

## 2026-12-17 — Pre-beta security audit (privacy, accounts, data)

Checked: location, ownership/RLS, secrets, XSS/links, rate limits, headers.
Already solid (no change): RLS + owner-only policies on every user table and
the avatars bucket; `get_shared_outing` locked to the server; group API hides
user IDs and strips members' needs; secrets only in `server-only` files;
no `dangerouslySetInnerHTML` on user data; CSP/XFO/nosniff/Referrer/HSTS
headers; rate limits on every public write and Build route; safe redirects.

Fixed:
- Admin login: per-IP (10) and per-email (20) attempt limit per 15 min. The
  password check runs on our server, so Supabase only saw Vercel's address.
- Auth cookies now `Secure` in production (`lib/supabase/cookie-options.ts`).
  Not HttpOnly: the browser client reads the session; making it HttpOnly
  means moving sign-in, account sync and avatar upload to server routes.
- "Near me": the Build draft in localStorage no longer keeps the location;
  it lives in sessionStorage (`lib/outings/draft-storage.ts`), gone when the
  tab closes. Old drafts lose it on next read.
- Listing links (website, tickets, menu) only render if http(s)
  (`lib/safe-url.ts`).
- Profile PATCH: 32 KB body cap; display name in `preferences` capped at 60.
- New migration `20261217120000_cap_user_written_fields.sql` (NOT applied):
  DB size caps on profile/preferences/saved/visit rows (users can write those
  directly) and sign-up names trimmed to 60. `NOT VALID`, so old rows stay.
  Tested on a throwaway Postgres. **Prince to run it.**
- If a MapTiler key is ever set, lock it to Venture's domains in MapTiler.

## 2026-12-16 — Home polish carried to the other pages

- Top wash on every page: the Home rose wash (`--v-page-wash`, light/dark)
  is drawn as the app column's background image, so it scrolls, spans the
  full width and fades to clear by 340px. Replaces the header's radial glow
  (`.top-fade::before` hidden). Home keeps its own ambient layer.
- Shared `components/arrow-icon.tsx` (`.v-arrow` in `venture-motion.css`)
  replaces typed "→" on beta, submit, sign-in, newsletter, listing, outing
  results/detail, featured outing, map card, saved card, newsletter signup
  and beta missions. Admin untouched; the stop list joined with " → " on
  Saved stays text (it's a route, not a link).
- Explore chip rail runs to the screen/frame edge with the right-edge fade
  (bleed 16px, 34px from 700px wide); Explore and Tonight chips 44px tall.
- Already global from earlier PRs: flush dock, desktop frame, press scale.

## 2026-12-16 — Home: seamless glow, flush dock, desktop frame

- Glow: one linear wash from the top of the screen, rose
  `rgba(244,194,194,.28)` (dark `rgba(180,50,80,.14)`) to clear over 340px.
  Replaces the two radial glows; the morning/evening tint by time of day is
  gone (`data-tone` still set, unused by CSS).
- `.page` now bleeds over the shell's 16px side padding at every width (was
  only <=640px), which removed the vertical seams on wide screens and let
  the chip row reach the frame edge. Edge fade kept.
- Dock pinned flush to the bottom, full width (max 500px), hairline top
  border, safe-area padding. The dock skirt from earlier today is removed.
- Desktop (>=640px): app column framed with a 1px black/5% (dark white/10%)
  border, 30px radius and a deep shadow. `body` is `flow-root` so the
  frame's top margin no longer collapses and leaves a band across the top.
- Note: below 640px the phone rule sets page gap 28px and top padding 12px,
  so the earlier 26px/16px tweak only applies on wider screens.

## 2026-12-16 — Dock skirt: nothing peeks out under the dock

- The dock floats 10px above the screen edge, so scrolling content showed
  through that gap. New `.bottom-nav-skirt` (rendered before the nav in
  `components/bottom-nav.tsx`, styles at the end of `venture-motion.css`):
  a fixed band from the screen bottom to about the dock's middle, fading
  to `--v-base`. Phones only (<820px); hidden on builder routes and while
  typing, like the dock. Floating pill look kept.

## 2026-12-16 — Home: SVG arrows, no duplicate open-now heading, press feel

- Empty week with places open: no heading over the "N places open now" bar
  (it already says it). With events, "Happening this week" stays.
- "View itinerary", "View on map" and "Build your own night" use a 15px SVG
  arrow (Lucide ArrowRight paths, inline, no new package) that nudges 2px on
  hover/press.
- Date night blurb uses middle dots: "Dinner · what's on tonight · a
  nightcap, in one plan."
- Search filter button 40→44px; plan cards press to 0.98. Chips (0.95),
  dock icons, full-bleed chip scroll and hidden scrollbar were already there.
- Not changed: bottom padding stays 132px (the asked-for `pb-28` is 112px,
  which would be less room above the dock, not more).

## 2026-12-16 — Home: one primary action, 44px chips, burgundy cover card

- Date night card: white circle arrow replaced by a quiet glass pill
  ("View itinerary →"); the whole card was already the button, so the coral
  Build button in the dock is the only loud action. Background is now
  burgundy `#36141F` → espresso `#1D1816` with a 1px white/8% border (film
  grain kept); purple/pink mesh removed.
- Blurb: "Dinner → what's on tonight → a nightcap, in one plan." Not the
  requested "in the Exchange … all within 5 mins": the generator picks stops
  city-wide with no distance limit, so that would be untrue.
- Week section title reads "Open right now" only when the week is empty and
  the open-now bar shows; with events it stays "Happening this week".
- Chips 44px tall (were 36), 8px gap, full-bleed scroll kept.
- Tighter spacing: page gap 34→26px, hero gap 16→12px, top padding 22→16px.

## 2026-12-16 — Home: editorial plans, line icons, open-now bar

- Plans: first plan (Date night) is a tall cover card ("Tonight's pick",
  gradient + film grain, one-line blurb); the other two sit as a compact
  pair. New `blurb` field in `lib/ready-plans.ts`; stop lines rewritten
  ("Dinner, a show, then a nightcap", ...).
- The old plan art was custom SVG illustrations (not emoji); replaced on
  Home with line icons in duotone tiles. Builder still uses `OccasionArt`.
- Plan details are plain text with middle dots ("6 p.m. · ~4 hrs · Under $80
  each"); pills only for tappable things.
- Empty week: one bar with the real count of places open now linking to
  `/explore?when=open&view=map` (new `view=map` → `startOnMap`); with none
  open, "Build your own night →".
- Chips: soft fade at the right screen edge (16px, matches the page margin).
- Not done: neighbourhood names in plan copy ("Exchange District dinner").
  The generator picks stops city-wide, so that would be untrue. Could pin a
  plan to an area later if there are enough listings there.

## 2026-12-16 — Home final polish (seamless top, dock, chips, empty week)

- Top: one canvas. Removed the faint line under the logo (an old
  `.page-content` tint in city-pulse v1-1 started at the header's edge) and
  masked the shared header glow so it has no hard bottom. Home's ambient glow
  now starts at the top of the screen and fades out; the shared glow steps
  aside on Home (`[data-home-ambient]`).
- Week: if nothing is listed all week, the day pills hide and one line shows
  ("No events listed this week yet. Explore local spots or build your own
  night →"). Removed "Nothing else listed this week yet."
- Chips: "Tonight" replaced by "Food & drink" (`/explore?filter=food`, which
  includes cafés and bars). End spacer so "Near me" isn't clipped on iOS;
  press scales to 0.95 and turns solid ink (cream in dark).
- Plan cards: right-aligned chevron on the title row.
- Dock (`venture-motion.css`): no tinted bubble at rest (it still appears as
  the lens while pressing/sliding); active tab is bold ink plus a 4px berry
  dot; Saved count has a 2px dock-coloured ring; 90% frosted glass, 12px blur.

## 2026-12-16 — Home screen polish (elevation, headings, search, plans, motion)

- Home cards (search, week list, empty-day prompt, plans, photo cards) share
  one elevation: white, two-layer warm shadow plus a white top highlight;
  dark cards `#1F1B18` with a faint white border. Dark canvas `#14110F`,
  light muted text `#645E6B`. Tokens at the top of
  `components/today-page.module.css`.
- Berry now only on CTAs and active badges (date line, event times, card
  kickers moved to ink/muted).
- Section labels: sentence-case 18px SemiBold, no divider lines
  ("Happening this week", "Curated plans for tonight/tomorrow").
- Search: "Go" button replaced by a Filters icon that opens Explore's filter
  sheet (`/explore?filters=1`, new `openOnLoad` prop). Enter still searches.
- Pills: `#EFECE6` / `#292420` fill, solid ink when pressed or selected;
  4px event dots under day pills.
- Empty day: borderless warm card, "Next up: Friday has 3 events" and
  "Jump to Friday →".
- Plan cards: pastel mesh icon tiles, start / length / budget badges, spring
  hover lift and `scale(0.985)` press.
- Motion: time-of-day ambient glow (morning, afternoon, evening) and a
  staggered fade-up of sections; both off with reduced motion.
- Not done: a neighbourhood badge on plans. Plans pick their stops when
  tapped, so there is no real neighbourhood to show yet.

## 2026-12-16 — Warmer, more editorial theme

- Fonts: Plus Jakarta Sans (600/700/800) for headings, wordmark and card
  titles (-0.025em); Inter for UI text. Loaded with `next/font/google` in
  `app/layout.tsx`, self-hosted at build, so the CSP needs no change.
- Light palette: alabaster `#FAF7F2` page, ink `#1E1926`, secondary
  `#5E5866`, berry `#D12B5B` brand (chosen over coral `#F05537`, which fails
  contrast with white text). Dark: espresso `#151210` / `#201C19` cards /
  `#2B2521` chips. All in `app/styles/venture-palette.css`.
- Home: greeting 750 -> 700; plan cards and search bar borderless white with
  `--v-card-shadow`; quick chips filled `#F0EBE3` (borders kept transparent
  so sizes and Windows high-contrast outlines are unchanged).
- Not changed: Explore/Tonight chips and search still have outlines (they
  pick up the new colours only).

## 2026-12-14 — Audit dashboard checks done

- Audit #2: admin address(es) have Supabase accounts and "Confirm email" is
  on (Prince checked). Done.
- Audit #9 MapTiler key: not needed. Production map is
  `NEXT_PUBLIC_MAP_STYLE_URL` = OpenFreeMap (liberty style), no MapTiler key.
- Done (Prince): Supabase password settings
  (`docs/guides/auth-password-settings.md`); `SUPABASE_SECRET_KEY` and
  `NEWSLETTER_TOKEN_SECRET` switched to Secret in Vercel. Audits #1-#9 have
  no open items.

## 2026-12-14 — Prince ran signup-name migration; Confirm email checked

- `20261214200000_signup_name_without_email.sql` run on production (new
  accounts with no name start as "Guest"). Older "Not run" note is done.
- Audit #2: "Confirm email" is on (Prince checked). Still open: every
  admin address in `VENTURE_ADMIN_EMAILS` has a Supabase account.
- Still Prince's: lock MapTiler key by domain; Supabase password settings
  (`docs/guides/auth-password-settings.md`).

## 2026-12-14 — City map no longer depends on parent callbacks staying memoized (audit #9, part 5)

- `components/city-map.tsx` listed `onViewportChanged` and `onSelectListing`
  as effect dependencies, so if the parent ever passed a fresh function each
  render, the whole map (or all its pins) would be torn down and rebuilt.
  Now they go through React 19.2 `useEffectEvent`: the map always calls the
  latest callback but no longer rebuilds when it changes. No visible change today.
- Audit #9 is now done (Prince's dashboard steps from parts 1 and 4 remain).
- Checks: `npm run check` lint 7 warnings / 0 errors, typecheck, 354/354
  tests, build.

## 2026-12-14 — Production password rules checklist (audit #9, part 4)

- Only admins use passwords. The 12-character rule on `/admin/reset-password`
  is browser-only; Supabase enforces its own setting (default 6). Can't see
  production settings from here, so added `docs/guides/auth-password-settings.md`
  (min length 12, secure password change on, confirm email on, leaked-password
  check only if the plan has it). **Prince to check** in the Supabase dashboard.
- `supabase/config.toml` (local Supabase only) now matches: min length 12,
  secure password change on. No app code change.

## 2026-12-14 — Fuller Content-Security-Policy (audit #9, part 3)

- The CSP only set `base-uri`, `frame-ancestors`, `object-src`. New
  `lib/content-security-policy.ts` (used by `next.config.ts`) adds: scripts
  only from Venture itself; data requests only to Venture, Supabase
  (`NEXT_PUBLIC_SUPABASE_URL`, https + wss), OpenFreeMap, MapTiler and a
  custom `NEXT_PUBLIC_MAP_STYLE_URL` host; map workers from `blob:`; forms
  post only to Venture; no outside frames; `upgrade-insecure-requests`.
  Images still allow any https (venue photos come from many sites).
  Dev mode adds `'unsafe-eval'`; Vercel previews allow the vercel.live toolbar.
- Kept `'unsafe-inline'` for scripts: Next.js + the theme script need it;
  removing it needs per-request nonces, which would make every page dynamic.
- Adding a new outside service (analytics, embeds, another map/API called
  from the browser) now needs its host added in that file.
- Checked: 11 main pages in Chromium on a production build, no CSP
  violations; MapLibre renders under the policy (a stricter test policy
  did get blocked, so the check works). Real tiles not testable here.
- Tests: `tests/content-security-policy.test.mjs` (3). Checks: `npm run
  check` lint 7 warnings / 0 errors, typecheck, 354/354 tests, build.

## 2026-12-14 — Newsletter sign-up no longer reveals who is subscribed (audit #9, part 2)

- `/api/newsletter/subscribe` told anyone "You are already subscribed" for an
  active address. Now an already-subscribed address gets the same "Check your
  inbox..." answer as a new signup, and nothing is changed or sent. The
  honeypot answer now matches too, so bots can't tell they were caught.
- Trade-off: a real subscriber who signs up again gets no email. (Option
  later: send them a short "you're already subscribed" note.)
- Checks: `npm run check` lint 7 warnings / 0 errors, typecheck, 351/351
  tests, build.

## 2026-12-14 — MapTiler key: lock to Venture's address (audit #9, part 1)

- No code change: the key is public by design (`NEXT_PUBLIC_`), so the fix is
  MapTiler's "Allowed HTTP origins" setting. Steps added to
  `docs/guides/map-provider-setup.md` (allow `venture.boogiebangers.com`
  only; set the Vercel variable for Production only so previews/local use
  OpenFreeMap). **Prince to do** in the MapTiler dashboard + Vercel. Unknown
  whether production uses MapTiler at all; if the variable isn't set, nothing
  to do.
- Rest of #9 still open: newsletter subscribe reveals subscription, thin
  CSP, production password rules, city-map memo note.

## 2026-12-14 — Health check no longer shows raw database errors (audit #8)

- `/api/health/supabase` is public and returned the database's error
  message, code, details and hint (and which settings were missing). Now
  it answers only `{ ok: false, error: "Venture can't reach its database
  right now." }` with 503; the full error stays in the server log (Vercel
  logs). Healthy answer unchanged.
- Checked locally with a dummy database address: generic 503, details in
  the log. `npm run check`: 7 warnings / 0 errors, 351/351 tests, build.

## 2026-12-14 — Signup no longer names people after their email

- Migration `20261214200000_signup_name_without_email.sql` redefines
  `handle_new_venture_user`: no name given -> "Guest" (was the first part of
  the email). Existing profiles not changed (names are only shown to the
  owner and, since #146, never to a group when they match the email).
  Google sign-in still replaces "Guest" with the Google name.
- **Not run** — Prince runs it in the Supabase SQL editor.
- `npm run check`: 7 warnings / 0 errors, 351/351 tests, build.

## 2026-12-14 — Prince ran the pending migrations on production

- Run in the Supabase SQL editor, all succeeded:
  `20261214180000_lock_shared_outing_function.sql` (shared outings now
  server-only), `20261209141000_shared_rate_limits.sql` (shared rate limits
  now live), `20261209120000_listing_photo_originals.sql`,
  `20261209140000_lock_spatial_ref_sys.sql`,
  `20261210120000_create_featured_outings.sql`,
  `20261213200000_grant_service_role_reports.sql`.
- Older "Not run" notes below for these files are now done.
- Still open: audit #2 Supabase settings check ("Confirm email" on, every
  admin address has an account); decide on stopping signup copying the
  email part into `display_name`; audit #8 next.

## 2026-12-14 — Group members no longer named after their email (audit #7)

- Joining a group (and the host, when a group plan is shared) took the
  member name from the profile, else the first part of their email. And
  signup (`handle_new_venture_user` trigger) already saves that email part,
  or "Guest", as `display_name` when no name is given.
- `buildJoinProfile` (`lib/outings/group-collaboration.ts`) now treats a
  saved name equal to the email's first part, or "Guest", as no name and
  shows "Venture friend" (host: "Venture host"). Share route uses the same
  helper. The email is only compared, never shown.
- Not done: names already saved inside existing group plans stay until
  that member rejoins. Possible follow-up: stop the signup trigger copying
  the email part (a migration Prince would run).
- Tests: `tests/group-collaboration.test.mjs`. `npm run check`: 7 warnings /
  0 errors, 351/351 tests, build.

## 2026-12-14 — Failed database read no longer shows "no matches" (audit #6)

- If reading all events or places failed (e.g. one page of a multi-page
  read), the outing builder got an empty list and said "no matches".
  `getAllUpcomingEventListings` / `getAllPublishedPlaceListings` now return
  null on failure; `loadOutingListings` (`lib/outings/outing-listings.ts`)
  combines them, and the 5 builder routes (options, generate, add-stop,
  replace-stop, share) answer 503 "Venture couldn't load places and events
  right now. Please try again." The pages already show the route's error.
- Left alone: home and Tonight pages still show empty sections on a failed
  read (one page each, logged).
- Tests: `tests/outing-listings.test.mjs`. `npm run check`: 7 warnings /
  0 errors, 350/350 tests, build.

## 2026-12-14 — Beta feedback/analytics use the shared rate limit (audit #4)

- `/api/beta/feedback` (10/hour) and `/api/beta/event` (240/hour) counted
  in each server's memory, so on Vercel the limit barely worked. Both now
  use `consumeSharedRateLimit` (database counter, falls back to memory if
  it's down), same limits, plus Retry-After headers. Removed the old
  `checkBetaRateLimit` / `getClientAddress` from `lib/beta/server.ts`.
- Checks: `npm run check` lint 7 warnings / 0 errors, typecheck, 339/339
  tests, build. Built app: 12 feedback posts -> 10 through, 2 got 429.

## 2026-12-14 — Outing builder: rate limit + 5-minute listing cache (audit #3)

- `/api/outings/options` (GET) had no rate limit: now 60 per 10 min per
  connection (`protectMutationRequest`, scope `outing-options`), same
  friendly message style; the builder already shows the route's error.
- `getAllPublishedPlaceListings` / `getAllUpcomingEventListings` (used by
  build, add/replace stop, options, share) now read from a 5-minute
  in-memory cache per server (`lib/ttl-cache.ts`): concurrent requests
  share one load, a failed load is not kept. Trade-off: a newly published
  or edited listing can take up to 5 min to reach the builder; an event
  that just ended can linger that long (the builder still checks times).
  Explore/Today/listing pages are unchanged.
- Tests: `tests/ttl-cache.test.mjs` (4). Checks: `npm run check` lint 7
  warnings / 0 errors, typecheck, 339/339 tests, build. Built app: 63
  parallel requests -> 60 answered, 3 got 429.

## 2026-12-14 — Timeouts: slow database shows "try again", not a stuck spinner

- Audit item 5. New `lib/request-timeout.ts`: `fetch` with a time limit
  (15 s; 60 s for Supabase Storage uploads/downloads). When hit it throws
  "Venture is taking too long to respond. Please try again."; a caller's
  own cancel still comes through as a normal AbortError.
- Server: every Supabase call (`supabaseServerFetch`, used by the server,
  admin and proxy clients) now has the limit. Browser Supabase client too.
- Browser API calls in the public app (builder, results, saved, profile,
  group panel, forms, newsletter) use `fetchWithTimeout`. Left alone on
  purpose: admin screens (imports and newsletter jobs can run long),
  the fire-and-forget beta analytics ping and client error reports.
- Tests: `tests/request-timeout.test.mjs`. `npm run check`: 7 warnings /
  0 errors, 345/345 tests, build.

## 2026-12-14 — Security audit + fix: shared group outings leaked private details

- Pre-beta audit (security, bugs, UI, performance). Findings, by priority:
  1. (fixed here) Shared outing page sent the whole group plan to the
     browser: members' user IDs, avatar paths, votes and shared vibes
     (dietary + accessibility needs). `get_shared_outing` was also callable
     by anyone with the public key.
  2. Admin = email on `VENTURE_ADMIN_EMAILS` + password, no two-factor.
     Prince to check Supabase: "Confirm email" on, every admin address has
     an account. Consider MFA or user-ID allowlist.
  3. `/api/outings/options` has no rate limit; it and the builder routes
     read every place/event per request uncached. Add limit + ~5 min cache.
  4. Beta feedback/event limits are in-memory per server; use the shared one.
  5. No timeouts on Supabase server fetch or client API calls.
  6. `fetchAllPages` page error -> loaders return [] -> "no matches".
  7. Group member name falls back to email username (also in share route).
  8. `/api/health/supabase` returns raw database error details publicly.
  9. Low: newsletter subscribe reveals if an email is subscribed; thin CSP;
     restrict MapTiler key by domain; check production password rules;
     city-map rebuilds if parent callbacks stop being memoized.
- Fix for 1: `withoutCollaboration` (in `lib/outings/group-collaboration.ts`)
  strips `collaboration` before the plan reaches the page; the group panel
  still gets its safe summary from the group route. Migration
  `20261214180000_lock_shared_outing_function.sql` makes `get_shared_outing`
  server-only. **Not run** — Prince runs it in Supabase (SQL editor).
- Checks: `npm run check` lint 7 warnings / 0 errors, typecheck, 335/335
  tests, build.

## 2026-12-14 — Outing builder: "Near me"

- Last builder step, "Where": new **Near me** choice (Anywhere / Near me /
  Pick areas). Asks the browser for the location once; rounded to ~100 m;
  points outside a box around Winnipeg are refused with a message. Denied
  or failed location shows a short note and keeps "Anywhere".
- Plan: `draft.startPoint` (optional, checked by `parseStartPoint` in
  `lib/outings/outing-draft.ts`). Places a few minutes away score up to +8,
  far ones down to -6 (`getNearMeBonus`, like a chosen neighbourhood). The
  first stop must be within the max travel time of you; if nothing is, it
  falls back to the best anywhere. Start time is not shifted. Close stops
  say "Close to where you are now."
- Privacy: location is stripped (`withoutStartPoint`) before saving an
  outing (synced to the account) and before share links store builder
  answers. Not in the builder session or analytics (only `nearMe: true`).
  It does stay in this device's current draft so Add/Replace stop work.
- Not done: the anchor/event-first plans only get the score bonus (no
  first-stop limit).
- Follow-up (same day): results page shows "N min <mode> from you" above
  the first stop (`getMinutesFromStartPoint` in `travel-estimate.ts`,
  worked out on the device from the draft; not in the plan, so saved and
  shared plans don't show it). Hidden when the stop has no map location.
  333/333 tests; checked in a browser with a test plan.
- Tests: `tests/near-me.test.mjs` (6). Checks: `npm run check` lint 7
  warnings / 0 errors, typecheck, 332/332 tests, build. Tried in a browser
  with a simulated Winnipeg, Toronto and blocked location.

## 2026-12-14 — Cleanup: unused styles and code

- Removed ~4,400 lines nobody uses; no visible change.
- Styles: style rules whose class names appear in no code file (same
  safe rule as the Dec 8 cleanup, now also covering the page style
  modules). ~450 rules: old illustration scenes (bowling/date/football),
  old saved-outing, detail page, itinerary and search styles, old
  import/newsletter studio admin parts, unused skeletons. Deleted
  `components/account-sync/account-sync.module.css` (only the removed
  sync card used it).
- Code: 19 functions/components nothing called (e.g. `AccountSyncCard`,
  `SavedSyncBanner`, `AppStatusCard`, `VentureLoadingState`, 3 old
  submission-photo helpers, `getVentureMapStyle`) plus helpers only they used.
- Kept on purpose: `components/claim-listing-form.tsx` (claims after beta),
  `public/sw.js` (registered by name), the one-off import scripts
  (run by hand), exports only used inside their own file or by tests.
- Checked: computed styles of all 2,476 elements on 12 pages (phone light,
  desktop dark) identical to `main`. `npm run check`: lint 7 warnings /
  0 errors, typecheck, 325/325 tests, build.

## 2026-12-14 — Outing builder uses every place and event

- The outing routes (build, add stop, replace stop, "build around" options,
  share) loaded only the 220 newest places and 180 soonest events (100 for
  replace, 120 for options), so older places and events further out
  silently dropped out. New `getAllPublishedPlaceListings` /
  `getAllUpcomingEventListings` read everything page by page with
  `fetchAllPages` (added an `id` tiebreaker so pages never overlap). The
  options route still returns at most its `limit`, but now after searching
  all listings, so searching finds older places too.
- Checks: `npm run check` lint 7 warnings / 0 errors, typecheck, 325/325
  tests, build.

## 2026-12-13 — Review: newsletter sending (no changes needed)

- The app never sends a newsletter itself: "broadcast" routes only create a
  Resend draft (one per issue, refuses a duplicate), and Prince sends from
  Resend. Test emails go to the admin's own email (issue test) or an
  address the admin types (template test); both admin-only.
- Consent (CASL): double opt-in; people are added to the Resend audience
  only after confirming (confirm is a POST, so email link scanners can't
  confirm for them). Confirm links last 2 days, unsubscribe links 10 years.
- Unsubscribe: every issue has Resend's unsubscribe link and the postal
  address (drafts are refused without `VENTURE_POSTAL_ADDRESS`); emails
  carry one-click `List-Unsubscribe` headers; the GET link only opens a
  page, the POST does the unsubscribe, so scanners can't unsubscribe people.
- Content is HTML-escaped in the issue template.

## 2026-12-13 — Admin screens: read past the 1000-row cap

- The database returns at most 1000 rows per request, so `.limit(5000)`
  quietly stopped at 1000. New pure `fetchAllPages`
  (`lib/supabase/fetch-all-pages.ts`, 4 tests) reads page by page with a
  stable order. Used by: beta insights (beta_events, still capped at 5000
  as intended, now really 5000), venue picker, featured-outing listing
  options, report status counts.
- Checks: `npm run check` lint 7 warnings / 0 errors, typecheck, 325/325
  tests, build. Beta insights numbers may rise after this if the last 30
  days had more than 1000 events.

## 2026-12-13 — Review: import (duplicate check now reads every row)

- Reviewed CSV/Overture import (`lib/admin/inventory-import.ts`, admin
  routes): admin-only and same-origin; inserts only (never updates or
  deletes existing listings); every row lands as `draft` + `unverified`;
  duplicates checked by slug, name+address / title+start, Overture id and
  source URL, against the database and earlier rows in the same file.
- Fixed: the duplicate check loaded existing places/events/sources with
  `.limit(5000/10000)`, but the database returns at most 1000 rows per
  request (`max_rows`), so past 1000 rows duplicates would be missed and
  imported again. Now `fetchAllExisting` pages through every row.
- Checks: `npm run check` lint 7 warnings / 0 errors, typecheck, 321/321
  tests, build. No unit test (needs a database); preview a small CSV with
  one known duplicate to confirm it's flagged.

## 2026-12-13 — Review: photo storage rules (no changes needed)

- From the migration files: `avatars` is private, each user can only
  read/write their own folder; `listing-media` is public to read, only the
  server writes; `submission-media` and `listing-originals` are private,
  server only. Uploads check real file bytes (`readPhotoBytes`), not just
  the declared type, and SVG isn't allowed.
- Small gap, not urgent: the `newsletter-images` bucket has no size or type
  limit of its own. Only the admin route uploads there and it allows
  jpeg/png/gif/webp up to 5 MB, so it's covered. Adding bucket limits would
  need a migration (Prince's OK).
- Only migration files were read; the live Supabase settings could differ.
  Prince can confirm in Supabase > Storage that `avatars`,
  `submission-media` and `listing-originals` show as private.

## 2026-12-13 — Group/share photos: only the person's own avatar

- Review item 2. Users can update their own `profiles` row directly, so
  `avatar_path` could point at someone else's photo; joining a group (or
  sharing as host) copied it and the group page signed it with the service
  key. New pure `ownAvatarPath` (`lib/outings/group-collaboration.ts`)
  keeps a path only if it is in the person's own folder (no `..`, max 260).
  Used in the group join, the share host, and when the group page signs
  photos (covers groups joined before this fix). The profile page signs
  with the user's own client, so storage rules already protect it.
- Checks: `npm run check` lint 7 warnings / 0 errors, typecheck, 321/321
  tests (2 new), build.

## 2026-12-13 — Share links only show real published listings

- Review item 1. `/api/outings/share` saved the plan the browser sent, so a
  crafted request could put made-up place names and text behind a real
  Venture link. Now `checkSharedPlan` (`lib/outings/share-check.ts`, pure)
  swaps every stop's listing for the published one from the database
  (matched by type and id), refuses the share (409) if a stop isn't
  published (e.g. an event that has ended), takes the anchor name from the
  database, and trims title, reasons, warnings and terms.
- Removed `/api/outings/generate/share`: an older copy of the share route
  that nothing in the app called but was still public.
- Checks: `npm run check` lint 7 warnings / 0 errors, typecheck, 319/319
  tests (5 new in `tests/share-check.test.mjs`), build. Not tried against
  the live database: share one outing and open the link logged out.

## 2026-12-13 — Safety & bugs review; closed places kept out of outings

- Prince asked for an app review (safety & bugs). Checked: admin routes and
  actions, profile/delete/export, public forms, newsletter tokens and
  webhook, database row security (migrations), sign-in redirect, outing
  listing loading, group outings.
- Fixed: places marked temporarily/permanently closed (still published,
  hours on file) could be put into outings. `Listing.openStatus` is now set
  from `places.open_status`; `isOutingEligible` / `isClosedPlace`
  (`lib/outings/listing-match.ts`) are used by build, add-stop,
  replace-stop and the "build around" options list. 3 new tests.
- Checks: `npm run check` lint 7 warnings / 0 errors, typecheck, 314/314
  tests, build.

### What's left from the review (do one at a time)
1. ~~**Shared links can show made-up text (medium).**~~ Done (next entry
   above): share now swaps every stop for the published listing.
2. ~~**Another user's photo via avatar path (low).**~~ Done (entry above).
3. ~~**Outing builder reads only the 220 newest places (low, later).**~~
   Done 2026-12-14 (entry at top).
4. **Not reviewed yet:** browser-side code, live database settings (only
   migration files were read). Newsletter: reviewed 2026-12-13, no problems. Import: reviewed
   2026-12-13 (entry above).
6. ~~**Same 1000-row cap elsewhere.**~~ Done (entry above).
   Storage rules: reviewed 2026-12-13, no problems (see entry above).
5. **Prince:** click through the ~20 admin features marked "Not tried with
   real data" in this log, and do one full phone test (sign up, build,
   save, share, swap, open the shared link logged out).

## 2026-12-13 — Add stop: no more favouring a repeat of the neighbour

- "Add a stop" scored options by similarity to the stop beside them,
  including +6 for the same category, so adding food after a cafe listed
  more cafes first. Now `scoreSimilarListing` (`lib/outings/stop-edit.ts`)
  takes `rewardSameCategory` (false for add, still true for swap/replace),
  and add-stop subtracts `getRepeatPenalty` against every stop in the plan.
- Checked: swap shows up to 4 options and remembers swapped-out places;
  refresh and add also remember what was used. No change needed there.
- Checks: `npm run check` lint 7 warnings / 0 errors, typecheck, 313/313
  tests, build. No new unit test: `stop-edit.ts` uses `@/` imports, which
  the Node test runner can't load; `getRepeatPenalty` itself is tested.

## 2026-12-13 — Outing builder: more variety (route-score-v2)

- Prince asked how outings are built and whether they vary enough. Two gaps:
  outside "Surprise me" the same choices always gave the same outing, and two
  stops of the same type (e.g. two cafes) could land in one plan.
- `lib/outings/stop-planner.ts`: outside surprise mode, stops within 4 points
  of the best (`NEAR_TIE_MARGIN`) are picked at random; a clearly better fit
  (one more interest = +6) still always wins. A stop repeating the category or
  place type of a stop already in the plan loses 8 points
  (`REPEAT_TYPE_PENALTY`); a must-include match (+12) still beats that.
  Hard rules (open, budget, travel, verified) are unchanged.
- `RECOMMENDATION_VERSION` is now `route-score-v2`, so beta analytics can
  compare save/share rates before and after.
- Checks: `npm run check` lint 7 warnings / 0 errors, typecheck, 313/313
  tests (5 new in `tests/stop-planner.test.mjs`), build.
- Later idea (not started): record per-stop swaps/removals as feedback, then
  a simple learning layer (bandit) once there is enough real use.
- Model card: `data-science/docs/model_card_route_score_v2.md` (what changed,
  what to compare against v1); v1 card marked superseded.

## 2026-12-13 — Event form: better venue picker

- Prince: adding an event's venue was tricky (browser suggestion list, exact
  name needed, had to leave the form to add a missing place).
- New search box (`app/admin/import/venue-picker.tsx`): finds venues from part
  of the name, street or area, ignoring "the", accents and punctuation. Each
  result shows area · address and a Draft/Hidden tag. Picked venue shows as a
  card with "Change". Last 5 venues show as one-tap "Recent" buttons (kept in
  this browser only).
- The form now sends the place's slug (unique) as well as its name, so a
  similar name can't match the wrong place.
- "Add it as a place" opens the Place form in a new tab with the typed name
  filled in (`/admin/import?type=place&name=...`). Back on the event tab the
  list reloads (`venue-actions.ts`, admin only) and the one new place is
  picked; the event's other fields stay as typed.
- Files: `lib/admin/venue-search.ts` (pure, 6 tests), `lib/admin/venue-options.ts`,
  `add-listing-form.tsx`, `page.tsx`, `add-listing.module.css`.
- Checks: `npm run check` lint 7 warnings / 0 errors, typecheck, 308/308
  tests, build. Checked with a local harness and fake venues (search, pick,
  Change, Recent). Not tried with real data: add one event and one new venue.

## 2026-12-13 — Claude session 27, part 7 (Load opening hours from admin)

- New page `/admin/hours` (menu: Other tools → "Load opening hours").
  Choose the hours sheet .csv → preview (nothing saved) shows each place
  that gets hours with a short summary ("Mon 09:00–17:00 · Sun closed")
  and every skipped row with the reason → "Add hours to N places"
  (confirm) saves.
- Same rules as `scripts/apply-hours.mjs`: only places with empty hours;
  rows need source_link and all 7 days; sheet columns id, name,
  source_link, monday…sunday. Apply re-reads the sheet and database on the
  server, only fills places shown in the preview, and re-checks each place
  is still empty right before saving.
- Replaces the undo file: each place is logged as
  `admin_listing_hours_load` ("Opening hours added"), with Undo in the
  Activity log. Undo compares hours ignoring key order (jsonb reorders).
- Files: `lib/admin/hours-upload.ts` (pure, 6 tests), `app/admin/hours/`,
  undo support in `lib/admin/activity-log.ts` (+3 tests) and
  `activity-log-loader.ts`. The script still works.
- Checks: `npm run check` lint 7 warnings / 0 errors, typecheck, 281/281
  tests, build. Not tried with real data: try a small batch (2–3 rows).

## 2026-12-13 — Claude session 27, part 6 (Listings hub: verify many)

- Listings hub bulk bar has a **Verify** button (asks to confirm for 2+).
  Uses the review queue's own rules (`planReview`): each listing needs an
  official source link; others are skipped with the reason and name.
  Logged as `admin_listing_verify` (source `admin-listings-hub`), so the
  Activity log can undo each one.
- `app/admin/data-health/review/actions.ts`: the single-listing logic is
  now `reviewOne` (shared), plus new `bulkVerifyListings`.
- Checks: `npm run check` lint 7 warnings / 0 errors, typecheck, 272/272
  tests, build. Not tried with real data.

## 2026-12-13 — Claude session 27, part 5 (Events tidy-up page)

- New page `/admin/data-health/events` (button on Data Health; menu:
  Other tools → "Events tidy-up"). Three lists of non-hidden events:
  1. **Finished but still marked live**: "Mark finished" per event or
     "Mark all N finished" sets status `expired` (rechecked on the server;
     logged as `admin_listing_expire`, "Marked finished" in Activity).
     The public site already hides events after `expires_at` (RLS), so
     this is about honest admin counts, not a public leak.
  2. **Drafts in the next 14 days**: link to Review & publish.
  3. **Possible duplicates**: same venue at the same minute, or same title
     (ignoring case/accents/"the"/punctuation) on the same Winnipeg day.
     Repeat performances on other days aren't flagged. Hide buttons.
- Files: `lib/admin/event-tidy.ts` (pure, 7 tests in
  `tests/event-tidy.test.mjs`), `lib/admin/event-tidy-loader.ts`,
  `app/admin/data-health/events/`.
- Checks: `npm run check` lint 7 warnings / 0 errors, typecheck, 272/272
  tests, build. Not tried with real data (needs admin login).

## 2026-12-13 — Claude session 27, part 4 (review queue keyboard shortcuts)

- `/admin/data-health/review`: one card is highlighted (the first one;
  click a card to pick it). Keys act on it: J/↓ next, K/↑ back, O open
  official source (new tab), V verify, P verify & publish (drafts only),
  H hide (still asks to confirm), E edit. After V/P the card leaves and
  the next one is highlighted. Keys do nothing while typing in a field
  or with Ctrl/Cmd/Alt, and V/P/O need a source link (same as buttons).
  A key hint line shows above the cards; hidden on phones.
- Files: `lib/admin/review-shortcuts.ts` (pure, 6 tests in
  `tests/review-shortcuts.test.mjs`), `review-queue.tsx`, `review.module.css`.
- Checks: `npm run check` lint 7 warnings / 0 errors, typecheck, 265/265
  tests, build. Not tried in a browser (needs admin login): on the
  preview, press J a few times, then V on a live listing.

## 2026-12-13 — Claude session 27, part 3 (Undo on the Activity log)

- `/admin/activity` entries now have an **Undo** button for simple changes:
  hide, back to draft, publish, verify, verify & publish, area change, and
  an earlier undo (so an undo can be undone). Full-editor edits and
  imports have no Undo.
- Rules (`planUndo` in `lib/admin/activity-log.ts`): puts back only
  `status`, `verification_status`, `neighbourhood`; only while the listing
  still looks exactly as that change left it ("changed since" otherwise);
  never republishes an event that is over. The save itself also only
  applies if those fields are unchanged at that moment.
- Server action `app/admin/activity/actions.ts`; writes `audit_log`
  `admin_listing_undo` (source `admin-activity`). Result shows as a
  message at the top of the page.
- Checks: `npm run check` lint 7 warnings / 0 errors, typecheck, 259/259
  tests (7 new), build. Not tried with real data: hide a test listing,
  undo it from `/admin/activity`, check it's back.

## 2026-12-13 — Claude session 27, part 2 (Activity log page)

- New page `/admin/activity` (menu: Other tools → "Activity log"). Reads
  `audit_log` (newest 100) and shows each change in plain words: what
  happened ("Hidden", "Verified and published", "Edited"…), when (Winnipeg
  time), which listing (links to its editor, shows its status now) and
  "field: before → after" lines. Filters: Everything / Places / Events /
  Imports; "History" on any entry shows that one listing's changes
  (`?listing=place:<id>`). Read-only: no undo yet.
- Files: `lib/admin/activity-log.ts` (pure labels/changes, 6 tests in
  `tests/activity-log.test.mjs`), `lib/admin/activity-log-loader.ts`
  (database read + listing names), `app/admin/activity/`.
- Checks: `npm run check` lint 7 warnings / 0 errors, typecheck, 252/252
  tests, build. Not tried with real data (needs admin login): open it on
  the preview and check the last few changes read correctly.
- Possible next slice: an Undo button for hide/publish on the log.

## 2026-12-12 — Claude session 27 (the "missing" Dec 18–30 events)

- Probably not missing. Imports always save events as **drafts**, and Data
  Health's "Future events" box counted only *published* events, so 16 new
  drafts showed as 0. The import code itself looks right (no bug found).
  Couldn't check the real database from the cloud session.
- Change: the "Future events" box now also says "N drafts waiting to
  publish" (`draftFutureEvents` in `lib/admin/data-health.ts`).
- Checks: `npm run check` lint 7 warnings / 0 errors, typecheck, 246/246
  tests, build.
- Prince to confirm: `/admin/import/history` should show the batch with 16
  imported; Data Health filtered to Events + Draft should list them. Then
  publish them from `/admin/data-health/review`. If the history shows 0
  imported or failures, send the row messages.

## 2026-12-12 — Claude session 26, part 5 (Review & publish queue)

- Data Health showed 147 listings "Needs verification" and only 12 usable
  in outings; fixing one meant opening the full editor. Prince picked a
  check-and-approve queue.
- New page `/admin/data-health/review` (button at the top of Data Health):
  one card per listing that is unverified or unpublished (live ones first,
  then drafts; hidden, closed and finished ones left out). Each card: name,
  category, address, "Open official source", what's still missing, and
  buttons: "Checked: mark verified" (live) or "Checked: verify & publish" /
  "Verify only" (drafts), plus Hide and Edit.
- Server action `app/admin/data-health/review/actions.ts` reloads the
  listing, applies `planReview` (`lib/admin/listing-review.ts`): needs a
  source link to verify; publishing also needs a map location (places) or
  venue (events) and refuses closed places / finished events. Sets
  `verification_status` (keeps official_source etc.), `source_checked_at`,
  and `status`/`published_at`; writes `audit_log`
  (`admin_listing_verify` / `admin_listing_verify_publish`).
- Hours stay a separate job (hours sheet); they don't block publishing.
- Checks: `npm run check` lint 7 warnings / 0 errors, typecheck, 246/246
  tests (9 new in `tests/listing-review.test.mjs`), build. Not tried with
  real data: open the page on the preview, verify one listing, check it
  leaves the queue and Data Health's "Needs verification" drops by one.
- Spotted in Prince's screenshot: Data Health shows 1 event and 0 future
  events, so the Dec 18–30 import (16 events) doesn't appear to have saved.

## 2026-12-12 — Claude session 26, part 4 (the 22 set-state-in-effect warnings)

- Prince chose to clear them before the beta (Claude advised waiting).
- 2 real fixes: offline page reads online/offline with
  `useSyncExternalStore` (`app/offline/offline-status.tsx`); Explore
  resets its sort when Near me changes during render instead of in an
  effect (`components/explore-experience.tsx`). Offline page checked in a
  test browser: online → offline → online text updates, no hydration errors.
- The other 20 are the right pattern (read phone-only data after the first
  render so it matches the server HTML; load from the server on open; copy
  loaded profile into a form; sync with the page). Rewriting them risks
  flicker, so each has an `eslint-disable-next-line` with a one-line reason.
- Checks: `npm run check` lint 7 warnings / 0 errors (4 `<img>`, 3 hook
  dependency lists, unchanged), typecheck, 237/237 tests, build.
- To check on the preview: Explore with and without Near me (sort switches),
  Profile edit pages load your data, the offline page.

## 2026-12-12 — Claude session 26, part 3 (lint: in-app navigation)

- The Next 16.5 lint rule flagged 5 `window.location.assign` calls (full
  page reloads). Now client navigation (`router.push`), so no reload:
  builder → results (`app/build-outing/page.tsx`), Today ready plan →
  results and "Near me" → Explore (`components/today-discovery.tsx`),
  featured outing → results (`components/featured-outing-card.tsx`).
  Offline page "Return home" is now a `Link` styled as before
  (`app/offline/offline-status.tsx`, `page.module.css`).
- Checked: results and Explore read their URL and saved plan when they
  open, so they work the same after client navigation.
- Checks: `npm run check` lint 29 warnings / 0 errors (back from 34),
  typecheck, 237/237 tests, build. Not tried in a real browser: on the
  preview, build an outing, start a Today ready plan and the featured
  outing, tap Near me, and check each lands with the right plan.

## 2026-12-12 — Claude session 26, part 2 (npm vulnerabilities)

- `npm audit` showed 19 (3 critical). The ones that matter for the live
  site: **Next.js** (several server issues, incl. remote code execution in
  image optimization) and **MapLibre** (map popup text sanitizer bypass).
  The rest were build/lint tools that never reach visitors.
- Fixed with minor/patch upgrades only, no `--force`: next and
  eslint-config-next 16.2.10 → 16.5.1, maplibre-gl 5.24.0 → 5.24.1,
  postcss pin (package.json `overrides`) 8.5.19 → 8.5.35, and `npm audit
  fix` for the tools. `npm audit`: 0 vulnerabilities.
- Checks: `npm run check` passes: typecheck, 237/237 tests, build (Node 22,
  dummy env). Lint 34 warnings / 0 errors: the 5 extra come from a new
  Next lint rule (`no-location-assign-relative-destination`) flagging
  existing `window.location.assign` calls in `featured-outing-card.tsx`,
  `today-discovery.tsx` and 3 others, not from new code. Changing them
  changes navigation, so left for a separate task.
- To check on the preview: map loads and popups open; images load;
  build an outing; sign in and out.

## 2026-12-12 — Data loaded (Prince, with Claude)

- Dec 18–30 events CSV rebuilt from official pages (16 events: RWB
  Nutcracker x12, Jets Dec 19/20/28, Trooper Dec 30) and imported by Prince.
- `npm run apply:places` run with `--write`: 23 of 23 places hidden (16 to
  draft, 7 duplicates archived). Undo file on Prince's machine:
  `reports/undo-places-2026-12-12T07-03-41.csv`.
- Prince's project folder: `C:\Users\ppmal\venture-winnipeg` (use PowerShell,
  not Command Prompt).
- Still open from that audit: 529 Wellington's neighbourhood (should be
  Wellington Crescent); test place `/listings/prince-panashe-malimbiza`.

## 2026-12-12 — Claude session 26 (outing builder slice 4; saved-listings limit)

- Slice 4 (last): the planning steps left in the generate route (time
  window, ranking, anchor checks, picking stops, shaping the reply) moved
  to `generateOutingPlan` in `lib/outings/generate-plan.ts`. It returns
  the plan or `{ status, error }` (400 bad start time, 409 anchor not
  available / not connectable). Route is now 150 lines (was ~2,200 before
  the split): read and check the request, load listings, record the beta
  event, reply. No behaviour change; same messages and reply fields.
  6 tests in `tests/generate-plan.test.mjs`. The outing builder split is done.
- Saved-listings route (`app/api/saved-listings/route.ts`) now has the same
  protection as other routes: same-origin check, 60 requests per 10 min
  per visitor, 32 KB body cap. Also a `null` item in the list used to
  crash it (500); now it's skipped. If limited, the Saved page just shows
  its stored snapshots.
- Checks: `npm run check` lint 29 warnings / 0 errors, typecheck,
  237/237 tests, build (Node 22, dummy env). Not tried against real data:
  build an outing (surprise, mix, anchor) and open Saved on the preview.
- Not committed yet; branch `claude/bold-keller-hbftoy`.

## 2026-12-12 — Claude session 25, part 6 (tests: outing generate input)

- The planning steps (scoring, stop planner, scheduling) already had
  tests; the request checks did not. 12 tests in
  `tests/outing-generate-input.test.mjs` cover what the generate route
  accepts: required fields, real dates and clock times, 2–6 hour
  length, list caps at their exact limits, number ranges, clamping
  (party size, travel time, stops), never more than 5 stops (even with a
  5/5/5 mix or an anchor), alcohol-free removes drinks everywhere,
  requests that can't make a plan, unknown choices fall back safely.
- **Bug fixed:** impossible dates (e.g. 2026-02-31, 2026-13-01) passed
  the format check and silently rolled over to another day. New
  `isCalendarDate` in `lib/api/request-validation.ts`, used by both the
  shape check and `parseOutingDraft` (so add/replace stop and sharing
  get it too). Years limited to 2000–2100. Test fails on the old code.
- Checked and fine: stop count is capped at 5 in `buildMixSequence` and
  `buildRequestedSlots`; the route is rate limited (18 per 10 min) and
  body size limited (256 KB).
- Checks: `npm run check` lint 29 warnings / 0 errors, typecheck,
  214/214 tests, build.
- "Tests for the riskiest server code" is now done (account deletion,
  group outings, generate). Left from that review: saved-listings route
  has no rate limit (reads public data only; low risk).

## 2026-12-12 — Claude session 25, part 5 (tests: who can change a group outing)

- Saved outings and the `outings` table are protected by database row
  rules (owner only). The risky spot is the group outing route
  (`app/api/outings/[shareCode]/group/route.ts`): it uses the admin key,
  which skips those rules, so its own checks are the only protection.
- Its rules moved into `lib/outings/group-collaboration.ts`
  (`applyGroupAction`, plus the types and parsing, unchanged). The route
  still loads the profile/preferences and does remix and saving.
- 13 tests (`tests/group-collaboration.test.mjs`): non-members can't
  change anything; only the creator becomes host (a request can't claim
  it); RSVP, votes and vibes change only your own; votes only on real
  stops; remix only by the creator as host with 2+ vibes; host can't
  leave; leaving removes only your entries; forged saved data is
  dropped; the input is never changed. Checked that loosening the remix
  rule makes a test fail.
- **Bug fixed:** a 31st person joining a full group got a success reply
  but was silently left out. Now they're told the group is full (409).
- Checks: `npm run check` lint 29 warnings / 0 errors, typecheck,
  202/202 tests, build. Not tried against real data: join, vote, leave
  and remix a group outing on the preview.
- Next slice: outing generate (input checks and limits).

## 2026-12-12 — Claude session 25, part 4 (tests: account deletion)

- First slice of "tests for the riskiest server code". Account deletion
  (permanent) had no tests. Its steps moved out of
  `app/api/profile/delete/route.ts` into `lib/profile/account-deletion.ts`
  (`deleteAccount`, given the database calls), so tests can use a fake
  database. Same steps, same order, same messages.
- 7 tests (`tests/account-deletion.test.mjs`): only "DELETE" confirms;
  every step runs and the sign-in account is deleted last; a failure at
  any step stops before the account is deleted; removes the person from
  friends' group outings without touching anyone else; odd plan shapes.
- **Bug fixed:** removing the person from friends' group outings only
  looked at the first 500 shared group outings; it now pages through all
  of them. Avatar files are paged too (was first 100).
- Checks: `npm run check` lint 29 warnings / 0 errors, typecheck,
  tests pass, build. Not tried against a real account (needs the
  database); try deleting a throwaway test account on the preview.
- Next slices: saved outings / outing edits (who may change what), then
  outing generate.

## 2026-12-12 — Claude session 25, part 3 (sitemap and robots file)

- New `/sitemap.xml` (`app/sitemap.ts`): 10 main public pages plus every
  published place and every published, not-expired event
  (`/listings/<slug>`, with last-updated date). Same rules as the listing
  page, so it never points at a 404. Read per request (no redeploy needed
  for new listings), 1000 rows a page. If the database fails it still
  serves the main pages and logs the reason.
- New `/robots.txt` (`app/robots.ts`): live site allows crawling, points
  to the sitemap, and blocks admin, API, sign-in/auth, profile, saved,
  outing share links (`/outings/`), outing results, newsletter
  confirm/unsubscribe, offline. Preview deployments and local dev block
  everything, so copies of Venture aren't indexed.
- Site address: `NEXT_PUBLIC_APP_URL`, else Vercel's production address.
- Pure helpers `lib/seo/site-map.ts` (4 tests).
- Checks: `npm run check` lint 29 warnings / 0 errors, typecheck,
  182/182 tests, build. Served the build: live robots/sitemap correct
  (no database here, so only main pages), preview robots = `Disallow: /`.
- Prince: after merge, add the sitemap in Google Search Console
  (`<site>/sitemap.xml`) so Google reads it sooner.

## 2026-12-12 — Claude session 25, part 2 (browser crash alerts)

- Crashes that happen only in the visitor's browser now email Prince too.
  All 9 error pages (`app/error.tsx`, `global-error.tsx` and the 7 section
  ones) call `reportClientError` (`lib/report-client-error.ts`), which
  posts to the new `/api/client-errors` route; that uses `sendErrorAlert`
  (same limits: live site only, 1 per error per hour, 20 a day).
- Errors with a digest are skipped: those happened on the server and
  were already emailed by `instrumentation.ts`.
- Route: same-site only, 10 reports per visitor per hour, 8 KB max, strict
  shape check (`lib/client-error-report.ts`, 4 tests). Sends the page
  (no query string), error name, message and first 8 stack lines.
- Not covered: errors in click handlers or timers that don't crash a page
  (they don't show the error page, so visitors mostly don't notice).
- Checks: `npm run check` lint 29 warnings / 0 errors, typecheck,
  178/178 tests, build. Real browser on a dev server with a throwaway
  crashing page: error page shown, one report sent (204), query string
  dropped, email attempted (Resend blocked in the sandbox). Cross-site
  post → 403, bad shape → 400.

## 2026-12-12 — Claude session 25 (error alerts)

- Live-site server errors now email Prince. Two sources:
  - `instrumentation.ts` (`onRequestError`): any error Next did not handle
    (page crash while rendering, API route that throws, server action).
  - `reportApiFailure` in `lib/api/production-protection.ts`: errors API
    routes catch themselves (16 routes); sent after the reply via `after()`.
- `lib/notifications/error-alert.ts` sends through Resend (existing
  `RESEND_API_KEY`). One email per error per hour, 20 a day max (shared
  rate limiter; in-memory until the Dec 9 migration runs). Never throws.
- Only when `VERCEL_ENV=production`. Off switch: `VENTURE_ERROR_ALERTS=off`.
  Recipient: `VENTURE_ERROR_ALERT_EMAIL`, else `VENTURE_NOTIFICATION_EMAIL`,
  else first `VENTURE_ADMIN_EMAILS`. Email has page (no query string),
  error, time and the Vercel reference; no request body or headers.
- Pure helper `lib/notifications/error-alert-format.ts` (5 tests).
- Not covered yet: crashes that happen only in the browser (client
  components). Possible next slice: report them from `app/error.tsx` /
  `global-error.tsx` to a small API route.
- Checks: `npm run check` lint 29 warnings / 0 errors, typecheck,
  174/174 tests, build. Dev server with a throwaway crashing route:
  first crash tried to email (Resend blocked in the sandbox, as expected),
  repeats were held back by the hourly limit.

## 2026-12-10 — Claude session 24, part 3 (admin pages crash: show the reason)

- Problem: on production, `/admin` and `/admin/listings` show "That part
  did not load". Public site, `/api/health/supabase` and `/admin/submissions`
  work, so the database and admin key are fine. Both broken pages load
  the data-health report (every place, event, source). Cause not known yet.
- Ruled out: the featured-outings tables (tested with a local PostgREST
  12: the `venue:places(...)` embed is not made ambiguous by
  `featured_outing_stops`).
- Change: admin home now loads with "Counts unavailable. <reason>" and
  Listings shows "Listings could not be loaded. <reason>" instead of the
  crash page; the error is also logged. `lib/admin/load-error.ts` (1 test).
- Checks: `npm run check` lint 29 warnings / 0 errors, typecheck,
  169/169 tests, build. Not tried in a browser (needs admin login).
- Next: Prince merges, reloads `/admin`, sends the reason; then fix it.

## 2026-12-10 — Claude session 24, part 2 (featured outing: shares)

- "Shared the outing" added to the partner numbers. Both share routes
  now put `planId` on the `outing_shared` event, so shares of a featured
  plan (`featured-<outingId>-<date>`) are counted. Shares made before
  this deploy had no plan id and can't be counted.
- Checks: `npm run check` lint 29 warnings / 0 errors, typecheck,
  168/168 tests (share case added), build. Not tried in a browser.

## 2026-12-10 — Claude session 24 (featured outing: numbers for partners)

- `/admin/featured-outings` now shows "Numbers for partners" on each
  outing: people who saw it, times seen, stop taps (total and per stop),
  started the outing, saved the outing.
- New event `featured_outing_viewed`: fired once per page load when at
  least half the Today card is on screen (`components/featured-outing-card.tsx`).
  Taps and starts use the existing events (`source: "featured-outing"`);
  saves are `outing_saved` whose plan id is `featured-<outingId>-<date>`.
  No migration needed (beta_events takes any event name).
- Counts only the live site (`environment: production`), from a day
  before the outing's start date. Prince's own visits count too.
- Files: `lib/admin/featured-outing-stats.ts` (pure, 3 tests),
  `getFeaturedOutingStats` in `lib/admin/featured-outings.ts` (reads
  1000 rows per page, up to 50 pages), admin page + `featured-stats.module.css`.
  Removed the stale "Not shown to the public yet" line on that page.
- Checks: `npm run check` lint 29 warnings / 0 errors, typecheck,
  168/168 tests, build. Not tried in a browser or with real data.

## 2026-12-10 — Claude session 23, part 4 (featured outing: Start this outing)

- "Start this outing" button on the Today featured card. It turns the
  fixed stops into a normal outing plan and opens
  `/build-outing/results?featured=1`, so it can be saved, shared and
  edited like any outing. The generator is not used.
- Times (`lib/outings/featured-plan.ts`, 4 tests): the first event keeps
  its real start; earlier stops fit backward, later ones forward (travel
  from map distance, transit). No event: starts like a ready-made plan
  (6 p.m. tonight, or tomorrow when late). Food 75 min, drinks 60, events
  their real length (default 120). Party of 2. Plan id
  `featured-<outingId>-<date>`, so saving twice does not duplicate.
  The admin's stop note shows as the stop reason. Labelled "Featured
  outing" on the results page.
- Tracked as `outing_builder_opened` with `source: "featured-outing"`.
- **Bug fixed (affected every outing)**: results stop rows showed evening
  times as "am" ("6:05 am") because `formatStopClock` ignored "PM" in
  generator times. Now reads both "18:05" and "6:05 PM" (test added).
- Checks: `npm run check` lint 29 warnings / 0 errors, typecheck,
  165/165 tests, build. Flow tried on a local dev server with fake data:
  card → results (right times) → Save → reload still saved.
  Not tried with real data.
- Next: view/tap/save numbers per featured outing for partners.

## 2026-12-10 — Claude session 23, part 3 (featured outing: public Today card)

- Today page shows "This week's featured outing" above Ready made plans,
  only while one is live: published and today (Winnipeg) is inside its
  dates. If two overlap, the newer start wins.
- Card: "Sponsored by ..." pill when a sponsor is set, title, dates
  ("Dec 11 – 17") and stop count, description, numbered stops (name, area,
  time or hours, admin note), each linking to the listing page.
- Stops that are no longer published, or events already over, are skipped;
  fewer than 2 left and the card hides. Any load error (or the migration
  not run) just hides the card; the Today page never breaks.
- Taps are tracked as `listing_card_selected` with `source:
  "featured-outing"`, `featuredOutingId`, `sponsored`, `stopOrder` (no
  new event names). A "card seen" count is not tracked yet.
- Files: `lib/featured-outing.ts` (pure: today's date, live pick, date
  label; 4 tests), `lib/data/featured-outing.ts`,
  `components/featured-outing-card.tsx` (+ CSS), `app/page.tsx`,
  `components/today-discovery.tsx`.
- Checks: `npm run check` lint 29 warnings / 0 errors, typecheck,
  160/160 tests, build. Card checked with fake data on a local dev
  server at phone size, light and dark. Not tried with real data.
- Next: a "Start this outing" button that opens the fixed stops as an
  outing (save/share), then view/tap/save numbers for partners.

## 2026-12-10 — Claude session 23, part 2 (featured outings: table + admin form)

- Idea: "This week's featured outing", a hand-picked route with fixed stops
  for set dates, optionally paid for by a partner (must then show
  "Sponsored by ..."). Unlike ready-made plans, stops are fixed, not picked
  by the generator. Plan: test unpaid picks first, sell with view/tap/save
  numbers (not attendance).
- Step 1 done (admin only, nothing public yet):
  - Migration `supabase/migrations/20261210120000_create_featured_outings.sql`:
    `featured_outings` (title, description, sponsor_name, starts_on,
    ends_on, status draft/published/archived) and `featured_outing_stops`
    (ordered, one event or place each, optional note). Server-only (RLS on,
    no anon access). `save_featured_outing(...)` saves outing + stops
    together (all or nothing). **Not run on production yet: Prince runs it.**
  - `/admin/featured-outings` (linked from admin home and menu): create and
    edit, pick stops from published places and upcoming events, reorder,
    notes. Hide with Archived; no delete.
  - Publishing needs 2+ stops, all published and not over; at most 6 stops
    and 31 days. Checks in `lib/admin/featured-outing-form.ts`
    (5 tests, `tests/featured-outing-form.test.mjs`).
- Checks: `npm run check` lint 29 warnings / 0 errors, typecheck,
  156/156 tests, build. Migration tried on a throwaway local Postgres 16
  with stand-in tables (saves, update, rollback on a bad stop, date check,
  anon blocked, re-run safe). Admin page not tried with real data.
- Next: step 2, the public Today card + results view for the live feature.

## 2026-12-10 — Claude session 23 (outing builder split, slice 4 — done)

- Slice 4: the request handler is slimmed. New `lib/outings/plan-summary.ts`:
  `toPlannedStops` (times, duration, reason per stop), `getPlanTitle`, and
  `summarizePlan` (cost total, requested vs found counts, plan status,
  warnings in the same order, diversity counts for the beta event). New
  `rankCandidates` in `outing-scoring.ts`. Code moved unchanged; no
  behaviour change. Route: 673 → 368 lines; `handleGeneratePost` now only
  reads the request, loads listings, calls the helpers and replies.
- The split is finished: route ~2,200 → 368 lines across 4 slices.
- 5 tests in `tests/plan-summary.test.mjs` (stop fields, title rules,
  complete plan, partial plan warning order, empty plan + must-include).
- Checks: `npm run check` lint 29 warnings / 0 errors, typecheck,
  151/151 tests, build (Node 22, dummy env). Not tried against real data.

## 2026-12-10 — Claude session 22 (outing builder split, slice 3)

- Slice 3: picking stops and their times moved from the generate route to
  `lib/outings/stop-planner.ts`: `buildPlanForSlots` (fits stops before and
  after a fixed-time event, else fills forward from the start),
  `chooseForwardStop` / `chooseBackwardStop`, `getCandidateForSlot`,
  `normalizeProposedStops`, and the `ProposedStop` type. Code moved
  unchanged; no behaviour change. Route: 1,387 → 673 lines.
- 7 tests in `tests/stop-planner.test.mjs` (order and travel, event in the
  middle, best score wins, anchor slot, budget, closing time, re-sorting).
- Checks: `npm run check` lint 29 warnings / 0 errors, typecheck,
  146/146 tests, build (Node 22, dummy env). Not tried against real data.
- Next slice: (4) slim the request handler (`handleGeneratePost`).

## 2026-12-10 — Claude session 21 (outing builder split, slice 2)

- Slice 2: scoring and candidates moved from the generate route to
  `lib/outings/outing-scoring.ts`: `scoreListing`, `createCandidate`
  (drops untrusted, alcohol when alcohol-free, avoided, already-visited in
  "new only", closed in the window), `getStopReason`, `getStopDuration`,
  `canAffordCandidate`, and the `Candidate` type. No behaviour change.
  Route: 1,970 → 1,387 lines. 7 tests in `tests/outing-scoring.test.mjs`.
- New rule: a `lib/` helper that needs other helpers at runtime imports
  them by relative `.ts` path (`./listing-match.ts`), not `@/`, so Node
  tests can load it. `tsconfig.json` now has `allowImportingTsExtensions`
  (fine with `noEmit`); typecheck and build accept it.
- Checks: `npm run check` lint 29 warnings / 0 errors, typecheck,
  139/139 tests, build (Node 22, dummy env). Not tried against real data.
- Next slices: (3) picking stops and timing (`chooseForwardStop` /
  `chooseBackwardStop`, `buildPlanForSlots`); (4) slim the request handler.

## 2026-12-10 — Claude session 20 (outing builder split, slice 1)

- Goal: break `app/api/outings/generate/route.ts` (was ~2,200 lines) into
  small tested helpers in `lib/outings/`, one slice per session. No change
  to how outings are built.
- Slice 1: the stop order (which kinds come in which order: food / event /
  drinks, surprise patterns, where the anchor goes) moved to
  `lib/outings/stop-sequence.ts`. It takes only the anchor's kind and key,
  so it has type-only imports. 7 tests in `tests/stop-sequence.test.mjs`.
  Route is now 1,970 lines.
- Checks: `npm run check` lint 29 warnings / 0 errors, typecheck,
  132/132 tests, build (Node 22, dummy env). Not tried against real data.
- Next slices: (2) scoring and candidates (`scoreListing`, `createCandidate`,
  `getStopReason`, `getStopDuration`, ~450 lines); (3) picking stops and
  timing (`chooseForwardStop`/`Backward`, `buildPlanForSlots`); (4) slim
  the request handler.

## 2026-12-10 — Claude session 19 (old share-outing branch)

- `refactor/share-outing` was already on `main` (it came in with PR #23),
  and the results page now uses `share-outing.ts`. The separate button
  component wasn't worth bringing back after the redesign. Prince to delete the
  old branch on GitHub (cloud session may not). Updated "Next up" in `CLAUDE.md`.

## 2026-12-10 — Claude session 18 (Tims-style motion)

- Bottom bar: a bubble sits behind the current tab. Press and it swells into a
  glassy lens with a soft rainbow rim; slide along the bar and it follows your
  finger (tiny vibration tick on Android); let go on a tab to open it. The tab
  that opens pops. `components/bottom-nav.tsx`, `lib/nav-bubble.ts` (+ test).
- Top of screen: a soft warm glow is always there; once you scroll, content
  fades away under it instead of cutting off. Header is now see-through and
  sits on that fade. `components/app-header.tsx`.
- All styles in `app/styles/venture-motion.css` (loaded last). Reduced-motion
  users get no springs/pops. Checked in a phone-sized browser, light and dark.
  `npm run check` passed (29 lint warnings, none new).
- Not committed yet; branch `claude/sweet-rubin-0lpvhd`. Prince to try it on
  his phone (feel can only really be judged on a real touch screen).

## 2026-12-10 — Claude session 17 (Saved tabs in dark mode)

- Fixed: on Saved, the selected filter pill (All / Places / Events / Outings)
  and the "removed" toast used hardcoded white text on `--v-ink`, which is light
  in dark mode, so the label vanished. Now uses `var(--v-on-inverse)`
  (`app/saved/saved-v1.module.css`). `npm run check` passed.
- Not committed yet; branch `claude/adoring-einstein-qtd5el`.
- Next idea from Prince: make Venture feel more like the new Tim Hortons app
  (feel, not branding). Needs Prince to name the specific moments he likes first.

## 2026-12-10 — Claude session 16 (outing stops, drag, Saved)

- Saved outings now open in the same results view as a fresh build
  (`/build-outing/results?saved=<planId>`), eyebrow "SAVED OUTING".
  The old `/saved/outings/<id>` address redirects there. Saving now keeps
  the builder answers on the plan (`sourceDraft`); older saves get them
  rebuilt by `draftForSavedPlan` in `lib/outings/outing-draft.ts` (+3
  tests) so Swap / Add stop still work. "Fresh version" of a saved outing
  builds a new plan from its answers.
- Stop "•••" menu: small dropdown list (Swap, Lock/Unlock, Directions,
  Remove) instead of the big icon grid. Details panel trimmed to hours,
  "I went here" and "View listing" (no duplicate Lock/Replace/Remove).
  Locked stops show a "Locked" badge on the photo.
- Reorder: no more Reorder mode or arrow buttons. Every card has a grip;
  hold and drag, the card follows the finger, the rest slide aside, and
  times/travel recalculate once on drop. Arrow keys on the grip move it.
- "Things to know" notes are now a calm "Good to know" info card; the
  timing check is "Timing tip" with "Adjust times for me".
- "Mark complete" is a "Been on this outing?" card; Swap unlocked / Fresh
  version are two side-by-side tiles.
- Checks: `npm run check` lint 29 warnings / 0 errors, typecheck, 122/122
  tests, build. Screenshots at phone size with a mocked outing (menu,
  details, drag, saved). Dark mode and a real phone not checked. Not
  committed yet.

## 2026-12-10 — Claude session 15 (header, sizing, signed-out profile)

- Explore "Show more" keeps your place (`scroll={false}`) instead of
  jumping to the top. Photo placeholder on Explore cards is back.
- Header: just the logo and a lowercase "venture." wordmark, 52 px tall,
  no buttons (Prince didn't want session 14's profile + search up top:
  doubles of the bottom bar and the page search). Session 14's
  hide-on-scroll is kept. Its profile menu and Light/Dark/Device choice
  are gone; dark mode is a "Dark mode" row on Profile (signed in and
  out), `ThemeSwitch` in `components/theme-toggle.tsx`.
- Bottom bar: slimmer (about 60 px, 11 px labels, 23 px icons). Signed
  in, the Profile tab shows your photo (or initials) with a ring when
  active (`components/profile/use-profile-avatar.ts`, replaces the old
  header avatar).
- Phone sizing: one 16 px side margin on every page (Today was 34 px in,
  Explore 28), 48 px search bars with a plain icon so the placeholder
  fits, Explore search no longer a box inside a box.
- Signed-out profile rebuilt: centred welcome with one "Sign in" button,
  list rows (Saved, Build an outing), preferences, Dark mode, Help.
  Interests are now a 2-column grid of icon tiles with "N picked" and
  "you still see everything else" wording (also on Preferences and
  onboarding).
- Map loading icon: brand pin bobbing over its shadow, centred above the
  results sheet on phones.
- Checks: `npm run check` lint 30 warnings / 0 errors, typecheck, 119/119
  tests, build. Screenshots at iPhone 15 size, light/dark, signed in
  (mocked) and out. Not checked on a real phone.
## 2026-12-09 — Claude session 14 (new top header)

- Header redone like the big social apps: profile picture on the left,
  "Venture" centred (logo mark dropped), search icon on the right
  (`components/app-header.tsx`, styles in `app/styles/venture-header.css`).
  The search icon is hidden on Explore, which has its own search bar; from
  other pages it opens Explore with the cursor in the search box.
- Scrolling down slides the header away; scrolling up brings it back
  (`lib/header-scroll.ts`, +4 tests). Slow scrolls add up. It stays put while
  the profile menu is open. Phones set to "reduce motion" get a fade, no slide.
- Dark mode moved out of the header into the profile menu: tap the picture
  for "Your profile" (or "Sign in") and Appearance: Light / Dark / Match my
  device (`components/theme-toggle.tsx` now holds `AppearanceChoice`).
- Checks: `npm run check` lint 30 warnings / 0 errors, typecheck, 119/119
  tests, build. Browser check at 390 px, light and dark, menu open,
  hide/show, reduced motion. Not committed yet.

## 2026-12-09 — Claude session 13 (Prince's polish list)

- Outing builder ✕ now returns to the page you opened it from (with its
  filters), Home only if there's none. `components/return-path-tracker.tsx`
  remembers the last app page per tab; `lib/return-path.ts` (+3 tests)
  skips builder/admin/sign-in pages and anything off-site.
- Explore list: listings without a photo no longer show the big gold
  placeholder block; those cards are text only.
- Header: one slim bar. Tagline removed, round plain theme switch and
  profile button; signed out shows a person icon instead of a "V".
- Sign out: a plain "Sign out" (this device) at the bottom of Profile and
  of Account (`components/profile/sign-out-button.tsx`). "Sign out on every
  device" stays under Account → Your data & devices.
- Account, Name & photo, Preferences, onboarding and guest profile now use
  the soft "Your Winnipeg" look (override block at the end of
  `app/profile/profile-system.module.css`): thin lines, no offset shadows,
  pill buttons, brand-colour chips, chevrons instead of brown circles.
- Checks: `npm run check` lint 31 warnings / 0 errors, typecheck, 115/115
  tests, build. Screenshots at 390 px with a fake data server and mocked
  signed-in user, light and dark.
- Merged as PR #66. Follow-up: the "gold box" Prince meant was the Explore
  page's own gold/pink glow background (inset 14 px, so it looked like a
  panel with white edges). Removed; Explore now has the plain app background.
- Explore hearts: the hand-drawn "doodle" heart (added by a script in
  `components/explore-interaction-polish.tsx`) is gone; cards use the normal
  outline heart in a round button, filled with the brand colour when saved.
- Bottom nav: Explore icon is now a telescope.

## 2026-12-09 — Claude session 12 (mobile feel: scrolling, touch, stability)

Audited the app at 390 px with simulated scroll gestures and taps, using
a local fake data server. Layout was already stable (no sideways
overflow, no jumps from images, 16 px inputs so iOS doesn't zoom). Fixed:
- Filter sheet and the full-screen phone map: the page behind could still
  scroll (swipes on the sheet header, dimmed area or map search bar).
  Now locked with CSS (`html:has(...)`), scroll position kept.
- New screens sometimes opened part-way down (e.g. Today → listing opened
  175 px down, Saved 42 px). `components/route-scroll-reset.tsx` puts new
  screens at the top; Back/Forward still restore where you were.
- Tapping a listing gave no response until the server answered (3+ s on a
  slow line). New `app/listings/[slug]/loading.tsx` skeleton shows at once
  in the same shape as the page.
- Hover lifts (save hearts, share, outing stop cards, empty-state buttons,
  newsletter button, map pin dot) stuck "lifted" after a tap on phones;
  now only on devices that can hover.
- Sideways rails (chips, More nearby, saved/profile/outing rails) no
  longer pass the swipe on to the page or browser back gesture.
- Bottom nav hides while typing in a text field on touch screens, so it
  never sits on the keyboard.
- Checks: `npm run check` lint 31 warnings / 0 errors, typecheck, 112/112
  tests, build. Not checked on a real phone: map tiles and real photos are
  blocked in the cloud session, and the iOS keyboard can't be simulated.

## 2026-12-09 — Claude session 11, part 5 (profile page: "Your Winnipeg", design A)

Signed-in profile page rebuilt to canvas design A
(`components/profile/profile-home.tsx` + `.module.css`; `ProfileDashboard`
now renders it). Guest profile, edit, preferences and settings pages are
unchanged.
- Header: photo or initials, name, "Exploring since March · <home area>",
  Edit (to /profile/edit).
- Three counts: places been (visit history), saved listings, saved plans.
- "Your Winnipeg" card: how many of the 12 popular areas you've been to,
  area chips, and "Next to try" (a preferred area first, else the next
  popular one) linking to Explore with that area.
- Up next: the soonest saved plan from today on, or a "Nothing planned yet"
  card to the builder.
- Places you've been: newest first, one per listing, "Go back" if marked.
- Your taste: chips from preferences (interests, styles, cuisines, budget,
  alcohol-free, dietary), or the 3-question onboarding card when empty.
- Rows: Account & notifications, Help & feedback.
- Pure helpers in `lib/profile-summary.ts`, tests in
  `tests/profile-summary.test.mjs` (7).
- Visits only come from finished outings now (the listing "I went there"
  button was removed in part 3), all stored in the browser and synced.
- Checks: browser at 390 px with a mocked signed-in user, light/dark/empty.

## 2026-12-09 — Claude session 11, part 4 (listing page follow-ups)

- New share icon (arrow out of a box) instead of the three-dot one.
- Removed the round Back button on the photo (people swipe back).
- "More in <area>" strip was often empty: the neighbourhood match is now
  case-insensitive and, when it finds fewer than 4, it adds places within
  about 2 km (titled "More nearby" then). Not checked against production
  data from the cloud session.

## 2026-12-09 — Claude session 11, part 3 (listing page closer to design B)

Prince's phone review of the merged listing page (PR #61). Changes:
- Photo now runs edge to edge at the top (the shell padding is removed on
  this page only), with a round Back button on it and the sheet overlapping
  the photo with rounded corners. On wide screens it stays a rounded card.
- Place buttons: Directions, Website, Call, Menu. No Reserve button (people
  book on the website). Events: Directions, Tickets, Website.
- "More" now toggles to "Less" (new `ListingAbout` client component).
- Removed: yellow "Before you go" box, Good to know chips, "I went there"
  button and the claim form (components kept for later). The Call and
  Website rows are gone because the buttons cover them; Email stays as a row.
- Price row reads "$$ · Moderately priced" with the unused $ greyed out,
  plus the cuisine. Getting there icons redrawn and given one colour.
- New "More in <neighbourhood>" strip: up to 8 published places in the same
  area, photos first (`getNearbyPlaceListings` in `lib/data/places.ts`).
- Report form is now just "Report a problem".
- Note: with the "I went there" button gone, nothing records visits, which
  the profile design A idea relies on.
- Checks: `npm run check` lint 31 warnings / 0 errors, typecheck, 105/105
  tests, build. Browser check at 390 px, light and dark, with sample data.

## 2026-12-09 — Claude session 11, part 2 (listing page redesign)

- Branch `claude/peaceful-tesla-qmazar` (not committed yet). Design B
  ("info sheet") from the canvas, with Prince's change: accessibility,
  transit and parking shown as their own rows.
- New layout (`app/listings/[slug]/page.tsx` + new `listing.module.css`;
  old 900-line `page.module.css` deleted): plain rounded photo; name,
  "Category · Area · $$", share + save; up to 4 square action tiles
  (Directions, Reserve / Tickets, Call, Menu, Website, Email in that order;
  any extra become rows in the details list); short description + "Read more";
  "Before you go" note; detail rows (open status with today's hours that
  expand to the week, address → directions, price + cuisine/age, phone);
  "Getting there" (each note or "Not confirmed yet"); "Good to know"
  chips; "Plan a night around it"; "I went here"; claim/report forms.
- Removed the old repeated facts (neighbourhood shown 3 times, broken "Open
  now" tile) and the bottom action dock (`listing-detail-action-dock.*`
  deleted; its tracking now in `components/listing-detail-links.tsx`).
- Event times: "Friday, Dec 11, 8:30 p.m. – 11:00 p.m." (no year; end shows
  only the time on the same day).
- `ListingPhotoFrame` has `variant="hero"` (no border/offset shadow).
- Not built yet: small map, "More in St. James" (need new queries).
- Check: lint 31 warnings, 105 tests, build OK. Screenshots of a sample place
  and event (light + dark) with temporary data, since the database isn't
  reachable from cloud sessions. **Check real listings on the preview.**

## 2026-12-09 — Claude session 11 (home page: weather + ready made plans)

- Branch `claude/peaceful-tesla-qmazar` (not committed yet). Designed with
  Prince on a canvas first (Today page redesigns artifact).
- **Weather**: small "cloud 2° feels −5°" at the top right, beside the date.
  From Environment Canada (`api.weather.gc.ca`, city page mb-38, Open
  Government Licence, no key), cached 10 min on the server
  (`lib/data/weather.ts`, parsing in `lib/weather.ts`). "Feels" shows only
  when EC reports wind chill/humidex. Hidden if the feed fails or is >3 h old.
- **Summary line removed** ("3 things on today and 5 places open now").
- **Chips**: "Open now" has a green dot instead of the clock; "Near me" has
  no icon.
- **Ready made plans for you** (after This week): Date night, Friends night
  out, Cozy and cheap. Each card saves a builder draft and opens
  `/build-outing/results`, so the real generator picks the stops. Starts
  6 p.m. tonight (or ~45 min from now in the evening; tomorrow 6 p.m. after
  9:30 p.m.). Presets + draft in `lib/ready-plans.ts`. Uses the profile's
  interests, areas and alcohol-free setting.
- Tests: `tests/home-ready-plans-weather.test.mjs` (10). Check: lint 31
  warnings, 105 tests pass, build OK. Checked in a browser at phone width
  (real weather, card tap lands on results with the draft).
- **To check on the preview**: plans with real listings (a plan's results
  when nothing is on tonight), weather on Vercel.

## 2026-12-09 — Claude session 10, part 3 (style cleanup: beta feedback)

- Moved the beta feedback launcher rule out of `venture-dakota-polish.css`
  into `components/beta-feedback/beta-feedback.module.css`. The outside
  rule won at every width, so the module's own position, height, border and
  shadow (and its 820px / 420px / 360px position tweaks) never applied;
  those were replaced by the values actually used (16px right, 96px bottom,
  44px min size).
- Checked: computed styles of the launcher (home page, 340/390/800/1280
  wide, light + dark) are identical before and after.
- This was the last class-matching override in the global style files.

## 2026-12-09 — Claude session 10, part 2 (style cleanup: Build outing)

- Deleted the 2 Build outing class-matching rules (`stepDots`, `stepBadge`)
  from `venture-v1-tighten.css`. They targeted
  `build-outing-experience.module.css`, which was removed when the builder
  became the 4-step flow, so they matched nothing.
- Left: the beta feedback launcher rule in `venture-dakota-polish.css`.

## 2026-12-09 — Claude session 10 (style cleanup: Explore page)

- PR #56. Removed all 24 `explore-module` class-matching rules from
  `venture-v1-tighten.css`. Many were already overridden by Explore's own
  module. The ones that still mattered now live in `explore.module.css`:
  quick-filter rail gap 7px, filter row gap 8px on small phones, map card
  rail snaps "proximity", and (at the top of the file, doubled classes so
  the cascade is unchanged) heading letter spacing, 40px view/sort
  controls, and the phone toolbar layout (sort hidden, full-width view
  switcher). Rules for map card actions that no longer exist were dropped.
- Activities / Nightlife / Attractions chips were hidden with CSS by
  matching their links; they're now simply not rendered in the quick-filter
  rail (still in Filters). This also fixes a bug: on `?filter=activities`
  (or nightlife/attractions) the CSS hid almost every chip, because their
  links carried that filter too.
- Checked: computed styles of every element on Explore (4 URLs, 340/390/1280
  wide, light + dark, reduced motion on/off) are identical apart from the
  removed chips. The map card rail needs real results, so it was checked by
  reading the cascade, not by screenshot.
- Check: lint 31 warnings, 95 tests pass, build OK.
- Next pages: the remaining class-matching overrides (Build outing step dots
  in `venture-v1-tighten.css`, beta feedback launcher in
  `venture-dakota-polish.css`, then the rest).

## 2026-12-09 — Claude session 9 (style cleanup: Profile page)

- Branch `refactor/profile-styles` (not committed yet). First page of the
  global style file cleanup, one page at a time.
- Deleted dead global `profile-*` rules (`profile-card`, `-field`, `-actions`,
  `-status`, `-defaults-note`, `-default-strip`, `-default-row`; no page uses
  them) from `globals.css`, `venture-theme.css` and both city-pulse files.
- Moved the Profile overrides out of `venture-ux.css` (they reached into the
  page's module by class-name matching) into the end of
  `profile-system.module.css`. Two unused ones were dropped.
- Checked: computed styles of every element on the 5 Profile pages (phone +
  desktop, light + dark) are identical before and after. The signed-in
  Profile menu could not be shown here; checked by hand.
- Check: lint 31 warnings, 95 tests pass, build OK.
- Next pages: Explore (24 class-matching overrides in `venture-v1-tighten.css`
  and `venture-dakota-polish.css`), then the rest.

## 2026-12-09 — Claude session 8, part 9 (calmer home page, outing photo fix)

- **Home page** (`components/today-page.module.css`): toned down. Smaller,
  lighter "Good afternoon" heading; lighter weights on chips, day buttons,
  section titles and text (on iPhone, Avenir Next showed them as Heavy/Black);
  slimmer search bar and chips; more space between sections and at the edges
  (20px).
- **Outing stop photos** (`results-v5.module.css`): tall images (e.g. the Earls
  logo) spilled out of the 84px photo strip and sat behind the stop's text.
  The photo is now held inside the strip.
- Checked in a browser (home page and a sample card). Check on the preview.
- Check: lint 31 warnings, 95 tests pass, build OK.

## 2026-12-09 — Claude session 8, part 8 (rate limiters, route map, icons)

- **Rate limiters**: newsletter signup now uses the shared limiter
  (`limitPublicWrite`, 5/hour as before) and the same-site check it was
  missing; support drops its second in-memory limiter.
- **Route map card** (`components/outing-route-map.tsx` + new
  `outing-route-map.module.css`): compact "Route map" header with a small
  Google Maps button; stop chips (only with 2+ stops) jump to that stop and
  open its popup; coral numbered markers centred on the route; route line
  in the theme's coral; calmer frame and zoom buttons. Old rules for it were
  removed from `globals.css`, `venture-theme.css`, `venture-palette.css`,
  `results-refresh.module.css` and `outing-detail-experience.module.css`.
- **Icons**: text glyphs (↻ ⌄ ↕ ↗ − ⌖ ☷ and emoji) replaced with line icons
  from `components/line-icon.tsx` (new: map, list, food, event, drinks, swap,
  details, move, directions, remove, external) in the stop menu, the route
  map and Explore (Map/List toggle, search-this-area, empty states).
- Checked in a browser with a sample outing (map tiles are blocked in the
  cloud session, so streets weren't visible). Check on the preview.
- Check: lint 31 warnings, 95 tests pass, build OK.

## 2026-12-09 — Claude session 8, part 7 (one same-site check)

- The "did this request come from our own site?" check was copied into 10
  API routes, plus two more versions in `lib/beta/server.ts` and
  `lib/server-rate-limit.ts`. All now use `isSameOriginRequest` in
  `lib/api/same-origin.ts` (tests: `tests/same-origin.test.mjs`).
- It accepts the address the request was sent to or `NEXT_PUBLIC_APP_URL`.
  Before, profile and outing routes used only the app URL when it was set,
  which would block them on Vercel preview links. Other sites are still blocked.
- Error messages per route are unchanged.
- ~~Still to do: newsletter and support forms keep old limiters.~~ Already on
  `limitPublicWrite`; the last in-memory limiters were moved on 2026-12-12.
- Check: lint 31 warnings, 95 tests pass, build OK.

## 2026-12-09 — Claude session 8, part 6 (outing builder clean-up)

- **One copy of the planning helpers.** Add-a-stop and replace-a-stop each
  had their own old copy of the hours, travel, budget and matching code
  (~1,400 lines each). They now use the same code as building an outing:
  - `lib/outings/listing-match.ts` (new): listing kind, interests, visited
    check, search terms, time formatting. Tests: `tests/listing-match.test.mjs`.
  - `lib/outings/stop-edit.ts` (new): request reading, stop times and
    "similar listing" scoring shared by add and replace.
  - Hours/travel/budget come from the existing `lib/outings/scheduling.ts`
    and `constraints.ts`.
- Removed unused planner code in the build route (`buildPlanAroundEvent`,
  `buildFlexiblePlan`, `chooseBestCandidate`).
- Sizes: build 2,986 → 2,209 lines, add 2,292 → 925, replace 1,943 → 623.
- **Small behaviour changes (the copies had drifted):** adding a stop now uses
  the same 2–6 hour outing window as building (was 1–8), and needs HH:MM
  times like the build route. Events with unreadable times are skipped.
- Not tried against real data (no database in the cloud session): build,
  add, replace and swap a stop once on the preview before merging.
- Check: lint 31 warnings, 92 tests pass, build OK.

## 2026-12-09 — Claude session 8, part 5 (split hours no longer erased)

- **Bug fixed**: the full listing editor showed split-hour days (e.g. lunch
  11–2 and dinner 5–10) as blank, and saving the listing for any reason
  deleted them (the save code also dropped arrays of periods).
- Now the editor shows "Split hours: 11:00–14:00, 17:00–22:00. Kept as is
  unless you enter new times." and sends them back unchanged. Typing new
  times, ticking Closed or a quick-hours button replaces that day.
- New pure helper `lib/admin/weekly-hours.ts` (save check + split detection),
  tests in `tests/weekly-hours.test.mjs`.
- Check: lint 33 warnings, 87 tests pass, build OK.
- Next suggestion: move the shared outing-builder logic into one place.

## 2026-12-09 — Claude session 8, part 4 (back-end safety before beta)

- **Map table locked** (migration `20261209140000_lock_spatial_ref_sys.sql`):
  visitors could write to PostGIS's `spatial_ref_sys`; now read-only for
  `anon`/`authenticated`. If the role can't change it, it prints a notice
  instead of failing.
- **Shared rate limits** (migration `20261209141000_shared_rate_limits.sql`):
  new `api_rate_limits` table + `consume_rate_limit()` (server only, hashed
  keys, no raw IPs). `protectMutationRequest` (outings) now uses it, and is
  async. Until the migration runs it falls back to the old in-memory counter.
- **Public forms had no limit at all**; now limited per hour: suggestions 8,
  reports 10, business claims 5, support 5, newsletter suggestions 5,
  explore requests 10 (`limitPublicWrite` in `lib/api/production-protection.ts`).
- **Past events**: already handled. Every public query filters
  `expires_at > now`; imports set it to 24 h after the event ends. No job needed.
  (Side effect: an event stays visible for a day after it ends.)
- **Migration drift**: `supabase/checks/schema-snapshot.sql` (read-only) lists
  live tables, functions, buckets, policies and migration records, for
  comparing with the repo. Migrations pasted into the SQL Editor are not
  recorded there, which explains most of the "drift".
- Prince to do: turn on backups / download one; run both migrations; run the
  snapshot and send the result.
- Check: lint 33 warnings, 84 tests pass, build OK.

## 2026-12-09 — Claude session 8, part 3 (Listings hub + full-size photos)

- New admin **Listings hub** at `/admin/listings` (menu "Listings" now goes here;
  Data health stays under Menu). Tabs: Drafts, Needs fixing (published but a
  check is missing), Published, Hidden, All. Search plus Type / Area / Missing /
  Dates filters, all instant (whole list loads once).
- Each row: photo, area, date or type, and "4 of 6" ready checks (photo, area,
  map pin, source, hours or ticket link, verified).
- Tick rows for bulk Publish / Hide / Back to drafts / Set area (places only;
  events take their area from the venue). Past events are skipped on publish.
  Every change writes `audit_log` (`source: admin-listings-hub`).
- Click a row for the side panel: Details (name, short description, area,
  price, address or ticket link), Photos, Hours (read-only; hours stay on the
  sheet), Source (link, trust, "mark checked now"). Saves through the same
  PATCH as the full editor. Keys: J/K next/previous, P publish, H hide,
  E full editor, / search, Esc close. Unsaved edits ask before leaving.
- **Photos**: new `components/admin/listing-photos-panel.tsx` (used in the panel
  and the full editor; the old `listing-photo-editor` is deleted). Several
  photos at once, one owner for all, pick the cover, remove. Visitors get a
  sharper copy (up to 2560 px, was 1800). The untouched original (up to 30 MB,
  HEIC included) goes straight from the browser to a new private bucket
  `listing-originals` via a one-time signed link.
- **Prince must run migration `20261209120000_listing_photo_originals.sql`**
  (adds the bucket and `listing_media.original_*` columns). Until then uploads
  still work, but the original isn't kept (the panel says so).
- Not done (say if wanted): drag to reorder photos and a focal point; both
  need new columns and public-page changes.
- Check: lint 33 warnings (was 37), 84 tests pass, build OK.

## 2026-12-09 — Claude session 8, part 2 (results page in the 5A layout)
- Results page reorganized to match the picked 5A design; every feature kept.
  Order: title + one status line, Your plan card, warnings / timing check
  (compact), "Your stops" with Map and Reorder buttons, a numbered timeline of
  compact stop cards (photo or kind tint, time · type, name, area · price ·
  length, ••• menu, Details), a dashed "Add a stop" row (+ Food / Event /
  Drinks), a "More" list (Mark complete, Swap unlocked stops, Build a fresh
  version), a short estimates note, and a sticky Share / Save bar above the
  bottom nav. Page is about half as long as before.
- Removed: the hero route art and status pill, the "Full route ready" card,
  the big action dock, the Quick route strip (the timeline is short enough
  now), and `share-outing-button.tsx`.
- New: `results/results-v5.module.css`; `formatStopClock` and `getKindWord`
  in `results-helpers.ts`.
- `npm run check` passed (37 warnings, 80 tests, build). Checked with phone
  screenshots in light and dark mode, including the menu, details and reorder.
- Merged as PR #47.
- Cleanup (same day): deleted ~5,000 lines of results CSS the redesign left
  unused (old hero, action dock, quick route, add-stop panel, status cards,
  snapshot styles) from `results-refresh.module.css`, `app/globals.css` and
  `app/styles/*.css`. Before/after phone screenshots match.

## 2026-12-08 — Claude session 8 (new 4-step outing builder)
- Canvas with the picks: https://claude.ai/artifact/AQMhB6cPqZGxmFgpH5gw7p
  (1A animated occasions, 2A layout with 2B's day strip, 3B lineup, 4, 5A).
- Branch `claude/blissful-einstein-gz5o0l`, not committed yet.
- `/build-outing` rebuilt: 9 steps → 4. Who's it for (6 animated occasion
  tiles + group size) / When (14-day strip + calendar, time window slider
  10 am–2 am in 15-min steps, 2–6 h, presets) / What's the plan (lineup of
  stops: "Venture picks" or Choose a real place from a sheet; add/remove,
  max 5; "lean toward" interests) / Budget & getting there (budget, transport
  sets max hop, Where = Anywhere or Pick areas sheet, More options sheet:
  alcohol-free, new places only, longest hop, must include, avoid).
  No review page: "Build my outing" goes straight to results.
- Same `OutingDraft` contract, so the generator is unchanged. Lineup maps to
  `mix`, or `anchor` when a place is picked (Venture builds around one place
  at a time; picking a second replaces the first, with a note).
- `parseDurationHours` now reads decimals ("3.5 hours"), still clamped 2–6.
- Header and tabs hidden while building (`venture-builder-route` body class,
  rules at the end of `app/globals.css`). Sticky Continue with a live recap.
- Results page: new "Your plan" card (day + time window, people, cost each,
  travel, Edit) under the title; the old collapsed "Plan details" removed.
- New: `builder-steps.tsx`, `occasion-art.tsx`, `builder.module.css`,
  `results/plan-summary-card.tsx`. Deleted: old step content, count
  stepper, old builder CSS, planning-mode illustration, neighbourhood picker.
- `npm run check` passed (37 warnings, 2 fewer; 80 tests; build OK). Checked
  with phone screenshots (light + dark) using sample places; the recipe sent
  to the generator was verified.
- Merged as PR #45.
- Cleanup (same day): deleted ~5,600 lines of unused CSS left by the old
  builder (wizard, mode-choice, planning art, old pickers, plan snapshot) from
  `app/globals.css` and `app/styles/*.css`. Only rules whose classes appear in
  no .ts/.tsx file were removed. Other unused CSS (old saved-outing, profile,
  detail page styles) was left for a separate cleanup.
- Not done / follow-ups: "Near me" (generator has no location input);
  rest of the results page (stop cards, action dock) not restyled yet.

## 2026-12-08 — Claude session 7, part 2 (dark mode pins)
- Branch `claude/youthful-johnson-vu0dpr` (restarted from main after PR #43; not
  committed or pushed yet).
- Dark mode only, CSS only: pins keep their colours (coral events, amber places)
  but get a faint light outline; the selected pin and route stop numbers get a
  light ring; grouped circles are dark grey with a soft coral halo; "My location"
  gets a light ring (the navy one vanished); the name tag is a dark pill with
  light text instead of a glaring white one. Rules at the end of
  `app/explore/explore.module.css` and in `app/styles/venture-palette.css`.
- `npm run check` passed (39 warnings, none new; 76 tests; build OK). Pins need
  listings, so check the look on the Vercel preview.

## 2026-12-08 — Claude session 7 (dark map for dark mode)
- Branch `claude/youthful-johnson-vu0dpr` (not committed or pushed yet).
- `lib/venture-map-palette.ts` now has a night palette (`VENTURE_MAP_COLOURS_DARK`)
  matching Night Out: near-black land, dark teal water, dark green parks, grey
  roads, soft grey labels. In dark mode rail, boundaries and other leftover
  lines/areas are dimmed too, so nothing bright is left. 3D buildings get the
  building colour in both themes.
- `followVentureMapTheme` colours the map on load and re-colours it live when the
  sun/moon toggle (or the device) switches theme; no map reload. Used on Explore
  and the outing route map.
- `npm run check` passed (39 warnings, none new; 76 tests; build OK). Real tiles
  can't load in the sandbox: check both themes on the Vercel preview.

## 2026-12-08 — Claude session 6, part 2 (calmer map colours, 5A)
- New `lib/venture-map-palette.ts` (tested): when the base map loads, it is
  recoloured by OpenMapTiles layer name (works for OpenFreeMap and MapTiler):
  cream land, soft blue water, soft green parks, white roads, muted labels.
  Shop/restaurant icons, house numbers, airports and peaks are hidden so only
  Venture's pins stand out. Applied on Explore and the outing route map.
- `npm run check` passed (39 warnings, none new; 74 tests; build OK). Real
  tiles can't load in the sandbox: check the look on the Vercel preview.

## 2026-12-08 — Claude session 6 (map clean-up: 1A 2A 3B 4A)
- Mockups: https://claude.ai/artifact/Dyqd4m14TVB2hSopbEXFHF . Prince picked all four.
- 1A: on phones (<700 px) the map view is full screen; a floating bar holds
  Search (goes to List and focuses the search box), Filters (opens the usual
  sheet) and List. One finger moves the map, pinch/scroll zooms, no rotate.
- 2A: removed + / - buttons, the Events/Places key and the hidden "mapped"
  count. Map credits are a small "i" top-left. Only Fit all / My location float.
- 3B: pins are small dots (pink events, brown places); the selected one becomes
  a big pink pin with a dark name tag. Grouped circles are white with pink.
  Map cards no longer show a number badge.
- Found and removed an old global hack (`explore-interaction-polish.css/.tsx`)
  that redrew every map marker as the same pink teardrop and blanked numbers,
  so grouped circles never showed their count before.
- 4A: results sheet has peek / half / full (`lib/map-sheet.ts`, tested). Drag
  or tap the header; Enter works too. Moving the map or tapping a pin drops it
  to peek. Peek hides the card's "Plan around it" row (shown at half/full).
- `npm run check` passed (39 warnings, none new; 71 tests; build OK). Checked
  with phone screenshots using sample places and a blank map style (real
  tiles can't load here). To check on preview: real tiles, iPhone Safari
  drag feel, safe-area at the bottom.

## 2026-12-08 — Claude session 5, part 2 (grouped map pins)
- Pins that overlap on screen (within 34 px) become one numbered pink circle;
  tapping it zooms in until they split. Off from zoom 16. The selected pin is
  never grouped. Helper `lib/map-clusters.ts` (tested); wired in `components/city-map.tsx`.
- "Fit all" now leaves room for the results sheet (bottom padding 210 px).
- `npm run check` passed (39 warnings, none new; 67 tests; build OK). Not seen
  with real pins here (no database): check on the Vercel preview.

## 2026-12-08 — Claude session 5 (Explore UX picks)
- Branch `claude/sweet-tesla-es3tbw`. Options canvas: https://claude.ai/artifact/7b51zJCUA8f97SyHfwouX1
- Prince picked: Map A (bottom sheet), photo cards in groups, 1B 2A 3B 4B 5B 6B.
- Search: no Go button; Enter (keyboard "Search" key) submits.
- Map: results sit in a sheet over the bottom of the map; tap its header to
  expand into a scrolling list. Fit all / My location are round icon buttons
  bottom-right; "N mapped" pill hidden (the sheet shows the count).
- List: photo cards (16:9 photo, Save heart on the photo), grouped into
  Events / Open now / More places for the Recommended sort only
  (`lib/explore-groups.ts`, tested). A "Show on map" text link (44 px) on each
  card switches to the map with that listing selected (follow-up PR).
- Build is a flat labelled tab with a pink pill (no raised button).
  Filters button and Map/List toggle are 44 px tall.
- `npm run check` passed (39 warnings, none new; 64 tests; build OK). Only the
  empty Explore page could be screenshotted (no database): cards, sheet and
  map need a check on the Vercel preview.

## 2026-12-08 — Claude session 4 (Festival Berry + Night Out dark mode)
- Branch `claude/trusting-dijkstra-54tqnd` (not committed or pushed yet).
- New `app/styles/venture-palette.css` (imported last): `--v-*` tokens for
  Festival Berry (light) and Night Out (dark, `html[data-theme="dark"]`). Old
  variable names (`--purple`, `--venture-*`, `--venture-polish-*`) now point at them.
- `scripts/theme-tokenize-css.mjs` swapped ~4,750 hard-coded colours in all 65
  CSS files for tokens (preview by default, `--write` to apply). Kept on purpose:
  dark shadows, dark see-through scrims over photos, white text on dark artwork.
  Run it again on new CSS to keep dark mode working.
- Header sun/moon button (`components/theme-toggle.tsx`) switches themes and saves
  the choice in localStorage; with no choice it follows the device. A tiny script
  in `<head>` sets the theme before paint (no flash).
- Browser theme colour, manifest colours and the route-map line use the new palette.
  The map tiles themselves stay light in dark mode (fixed in session 7).
- `npm run check` passed (39 lint warnings, none new; 62/62 tests; build OK).
  Screenshots checked for Today, Explore, Tonight, Build and Profile in both modes;
  pages with real listings (detail, results) not checked here (no database).

## 2026-12-07 — Claude session 3, part 12 (icons on list rows)
- Branch `feat/list-card-icons` (not committed or pushed yet).
- Moved the map card's line icons into a shared `components/line-icon.tsx`.
- List rows (`components/listing-card.tsx`, used on Explore and /tonight) now show
  a clock (places) or calendar (events) before the time and a walking icon
  before the distance, matching the map card. An empty time or distance shows no icon.
- `npm run check` passed (38 lint warnings, none new; 62/62 tests; build OK).

## 2026-12-07 — Claude session 3, part 11 (map cards, no more "checked" labels)

PRs #33, #34 merged. **Branch `claude/festive-noether-26tt77` restarted from main** (not committed yet).
- **Explore map cards rebuilt** (`components/explore-map-card.tsx` + new `explore-map-card.module.css`): compact card (was 258px tall, now ~150) with photo + pin number, category, name, clock/calendar line (Open now / event time), pin line (area · price), walking distance when location is on, heart, "Plan around it". Tap the card → listing. Dropped Share, "Been here" and the "Winnipeg" chip (they're on the listing page). Small animations: card press, heart pop + red when saved, selected card's number rings once, arrow nudge; all off with reduced motion.
- Map is shorter on phones so map + cards fit on one screen above the bottom nav. Removed the "Swipe cards to move between pins" box (the half-visible next card shows that).
- **Bug fix:** "Plan around it" on Today and Saved sent `event:123`, but the builder expects `event-123`, so the chosen place was ignored. Fixed.
- **"Checked/Verified" removed from what users see** (Prince's call): ✓ Checked / Not yet checked on list rows and map cards, "Checked by Venture" on Today, verified badge + "How Venture handles this listing" section on listing pages, the Verified filter (Explore chips, filter sheet, Tonight), and "verified" wording in the outing builder. The `verification_status` data stays (admin, ranking).
- List view hearts were nearly invisible; now navy (red when saved).
- Old map-card/verified CSS removed.
- Checks: lint 38 warnings / 0 errors, typecheck, 62/62 tests, build pass. Phone screenshots with sample data (map tiles can't load in the sandbox).
- **To check on preview:** real map with pins + swiping cards; a listing page (badge/section gone); Explore filters.

## 2026-12-07 — Claude session 3, part 10 (old Today CSS removed)

PR #32 (Today rebuild) is merged. **Branch `claude/festive-noether-26tt77` restarted from main.**
- Deleted the ~530 lines of global CSS that only targeted the old Today page (`.venture-today`, `today-discovery-module`, `.home-greeting/.home-sun/.home-invitation`, `.featuredTopline`) from `app/styles/venture-ux.css`, `venture-dakota-polish.css`, `venture-v1-tighten.css`. Shared selectors in the same rules (e.g. the Explore map rail) were kept.
- Checks: lint 38 warnings / 0 errors, typecheck, 62/62 tests, build pass. Today screenshot before/after is pixel-identical.

## 2026-12-07 — Claude session 3, part 9 (Today page rebuild)

**Branch `claude/festive-noether-26tt77`** (not committed yet). Prince: "Today needs a great improvement"; remove the sun.
- Sun removed. Greeting now has a live line under it: "3 things on today and 5 places open now." (real counts; falls back to "Here's what's good in Winnipeg.").
- **New "This week" day picker** replaces "Coming up": 7 day buttons (Today, Tmrw, Wed…) with red dots for how busy each day is. Tapping a day shows that day's events (up to 5, then "N more"): photo, time, name, venue · price, green "Free" tag, save heart. Events happening right now say "On now · until 9:00 p.m."; multi-day ones say "Runs until Dec 20". Empty day: "Nothing listed on Wed yet" + a button to jump to the next busy day. Opens on today, or the first day with something on.
- Fixes a bug in the old list: an event that started days ago (e.g. a festival) showed first with its old start date.
- Venture Pick: always a place now, cleaner card (name over photo, "Open now" badge, "✓ Checked by Venture", "Plan around it →"). Open now / Worth checking out: places only, same photo-card style as Saved. Listings with no photo get a warm tile with the category letter instead of a blank box.
- Code: new pure helper `lib/today-schedule.ts` (Winnipeg day keys, fixed -05:00) + `tests/today-schedule.test.mjs` (5 tests). New clean `components/today-page.module.css` replaces the 1,300-line `today-discovery.module.css`. Old global rules in `app/styles/venture-ux.css`, `venture-dakota-polish.css`, `venture-v1-tighten.css` that targeted `.venture-today` / `today-discovery-module` no longer match anything; safe to delete later.
- Checks: lint 38 warnings / 0 errors, typecheck, 62/62 tests, build pass. Phone screenshots from a temporary sample-data page (deleted).
- **To check:** Today on the preview with real events; tap days, hearts, "Plan around it".

## 2026-12-07 — Claude session 3, part 8 (better Explore page)

**Branch `claude/eloquent-dirac-4k6v9o`** (PR #29, Saved look, is merged). Based on web research on search/browse pages: show applied filters as removable chips with a result count and "Clear all"; keep search + filters together; a clear List/Map switch; easy-to-scan one-column cards.
- Search box like Today's: one row, red "Go" button (the big red "Search" bar under it is gone).
- Active filters show as dark chips with × (each removes only itself) plus "Clear all". Replaces the "VENTURE UNDERSTOOD / ACTIVE SEARCH" box.
- Quick filter row: no fake "All" chip; tapping an active category turns it off.
- Results header: "7 results" with a small List | Map pill switch on the same line.
- **Opens on List now** (was map-first); "Near me" still opens the map. Easy to flip back in `components/explore-experience.tsx` (`useState<ExploreView>`).
- New list cards (`components/explore-result-row.tsx`), same family as Saved/Today: photo, red category, name, open-now/area or event time, venue · price, "✓ Checked", a small "Map" button and the save heart. Tapping the card opens the listing (before, tapping a list card jumped to the map).
- Empty-state buttons no longer squashed.
- `components/personalized-explore-results.tsx` is no longer used anywhere (its personalization was already switched off inside Explore). Left in place; can be deleted later.
- Not changed: map view cards (still old heavy style; next step), search/filter logic, data.
- Checks: lint 38 warnings / 0 errors, typecheck, 57/57 tests, build pass. Phone screenshots using a local fake data server with sample places/events (map tiles can't load in the sandbox).

## 2026-12-07 — Claude session 3, part 7 (Saved page in the app theme)

PRs #27 and #28 are merged (Submissions, Hide/Restore, profile, Saved, Today are live). **Branch `claude/eloquent-dirac-4k6v9o` restarted from main.**
- Prince: the plain Saved page looked out of place. It now uses the Today page's look: red "YOUR SAVES" label + big title, pill tabs, Today-style section headings (uppercase, thin line, underlined link).
- Outings: a dated list like Today's "Coming up" (date badge, "Fri · 6:00 p.m. · 3 stops · $220", stops line); a filled heart removes it (Undo still shows).
- Places and events: two-column photo cards like "Worth checking out" (category, name, area or event time, "Plan around it →"); filled heart on the photo removes it. The old big "Build around it" / "View" buttons are gone (tap the card to view).
- Checks: lint 38 warnings / 0 errors, typecheck, 57/57 tests, build pass. Phone screenshots with sample saves.

## 2026-12-07 — Claude session 3, part 6 (better Today page)

**Same branch / PR #27.** Based on a quick look at what good "what's on" home pages do: time-relevant list first, easy date/time filters, one main action.
- Top: date, greeting, search, then one scrolling row of chips: Tonight, This weekend, Open now, Free, Near me (all existing Explore filters). Dropped the tagline, the Cheap/Date ideas chips and the top "Make a plan" card (the bottom "Build me an outing" banner and the Build tab stay).
- New **Coming up** list right under the chips: next 4 upcoming events by start time, each with a date badge and "venue · day time · price"; See all → Explore events.
- Then Venture Pick, Open now (renamed from "Open & happening now"), Worth checking out (skips anything already shown above).
- Checks: lint 38 warnings / 0 errors, typecheck, 57/57 tests, build pass. Screenshots at phone size with sample listings from a temporary local page (deleted, not committed).
- **To check:** Today page on the preview with real events; tap a Coming up row and each chip.

## 2026-12-07 — Claude session 3, part 5 (calmer Saved page)

**Same branch / PR #27.**
- `/saved`: the big "Your Winnipeg collection" box with 4 count tiles is replaced by "Saved" plus one line ("2 outings · 3 places"). Search and the All/Places/Events/Outings tabs only show once there are more than 4 saves of more than one kind, and only tabs that have something.
- Outing cards: one plain card each (title; date · time · cost; stops as "A → B → C"; a quiet Remove). The whole card opens the outing.
- Two-column layout now depends on the app's width, not the browser's: on a laptop the app is phone-sized, so cards stay in one column.
- Fixed a garbled "×" on the clear-search button. Unused styles removed.
- Checks: lint 38 warnings / 0 errors, typecheck, 57/57 tests, build pass. Screenshots at phone and laptop size with two sample outings.
- **To check:** open Saved with real saves; open an outing; remove one and Undo.

## 2026-12-07 — Claude session 3, part 4 (simpler profile)

**Same branch `claude/eloquent-dirac-4k6v9o`.** Goal: a profile that makes sense and isn't overwhelming.
- Checked what each setting does. Username, bio, home neighbourhood, the "Venture Pass" card and the % bar were used nowhere. The 4 notification switches (weekend digest, event/outing reminders, product updates) saved but nothing sends them. Group size was unused.
- `/profile` is now: photo, name, email; a "Tell Venture what you like" banner (only until set); then 4 rows: My saves, My preferences, Name & photo, Account.
- **My preferences:** "What you like" (interests, kinds of outings) open; "Budget & area" (budget, favourite neighbourhoods, alcohol-free) and "For group outings" (cuisine, diet, accessibility, transport, free/nightlife/outdoors/date; only used by group plans) collapsed.
- **Name & photo:** just those two. **Account:** email, newsletter, your data & sign-out, delete. Notification switches hidden. **Setup:** 3 steps (name; interests; budget + alcohol-free + newsletter); fixed garbled characters in its header.
- Guest view uses the same words ("My preferences", "Sign in to keep them everywhere").
- **No database or API changes:** hidden fields keep their stored values and are sent back unchanged.
- Checks: lint 38 warnings / 0 errors, typecheck, 57/57 tests, build pass. Screenshots at phone size with a faked signed-in profile (guest view real).
- **To check on Prince's machine / preview:** signed in: open Profile, save preferences, change name, upload a photo, newsletter join, run setup from a new account.

## 2026-12-07 — Claude session 3, part 3 (smaller Submissions page)

**Branch `claude/eloquent-dirac-4k6v9o`** (local name `refactor/shrink-submissions`) (chore/remove-unused-admin-tools is merged as PR #25).
- Submissions now shows only what the public sends in: Places and Events. The "Overture restaurants" and "Event drafts" sections are gone: they repeated Listings. A line at the top links to Listings filtered to Draft. Removed the jump nav, the "Review before publishing" notice and the Source / "Draft imports" filters; search shows only when something is waiting.
- Deleted the dead `/admin/restaurants` redirect and its actions file (only the removed section used them). Unused CSS for the removed parts trimmed. Page file: 2,125 → ~1,390 lines.
- Note: Overture places marked `needs_review` that are already **published** no longer have a dedicated queue; they show in Listings with everything else.
- **Hide / Restore listings (same branch, second commit):** every Listings row and the listing editor have a **Hide** button (asks to confirm). Hide sets status to `archived`: off the public site, nothing deleted, an `audit_log` entry is written. Listings "All statuses" now leaves hidden ones out; the new **Hidden** filter shows them with a **Restore** button (back to `draft`, publish from the editor). "View" only shows for published rows. Code: `app/admin/listings/actions.ts`, `app/admin/listings/hide-listing-button.tsx`.
- Watch out: hiding a place does not hide its upcoming events; hide those too.
- **No database changes** (no migration; Hide only changes a listing's status when you click it).
- Checks in the cloud sandbox (Node 22, dummy env): lint 38 warnings / 0 errors, typecheck, 57/57 tests, build pass. Not viewed in a browser (needs login + database).
- **To check on Prince's machine / preview:** in Listings, Hide a test listing, check it is gone from the public site, find it under Hidden, Restore it; open `/admin/submissions`; open a submission, save and publish still work; the Listings (Draft) link opens draft listings.

## 2026-12-07 — Claude session 3, part 2 (remove unused admin tools)

**Branch `chore/remove-unused-admin-tools`** (refactor/simple-admin-home is merged as PR #24). Goal: an admin Prince can maintain without AI.
- Removed pages, admin API routes and helpers for: Data pipeline, Recommendations, Profiles, App install readiness, Inventory plan, Beta readiness, Quick repair. Links to them removed (menu, Listings, listing editor, Analytics). The Listings "missing neighbourhood" count now filters Listings instead of opening Quick repair; neighbourhoods are now fixed one listing at a time in the editor.
- Removed Experiments: the admin pages, `/api/experiments/assignment`, `lib/experiments`, and the A/B test on the outing results page. Everyone now sees the normal results layout (the "summary first" variant and its CSS are gone). The `experiment_exposure` event name is kept so old analytics data still has a label.
- **No database changes.** Experiment, analytics and other tables are untouched, so anything can be rebuilt later.
- Admin menu "Other tools" is now: Subscribers, Business claims, Analytics, View public site.
- Checks in the cloud sandbox: lint 38 warnings / 0 errors (2 fewer, from deleted files), typecheck, 57/57 tests, build pass.
- **To check on Prince's machine / preview:** build an outing and open results (save + share still work); open Listings and click the missing-neighbourhood count; open Analytics.
- Still to do: both done in part 3.

## 2026-12-07 — Claude session 3 (simpler admin home + menu)

**Branch `refactor/simple-admin-home` (merged, PR #24):** first of three admin clean-ups Prince asked for (home + top menu now; Listings and Add to Venture pages next).
- Admin home: big intro block, the 4 hero buttons, section headings and the "More tools" cards are gone. Now: "Admin" title, 4 count tiles that link to their pages (red when there's something to do), one list of 6 jobs, and a note that other tools are under Menu. Content is capped at 880px wide so it reads well on desktop.
- The claims-migration warning was removed from home; the claims page still shows its own.
- Top menu: quick links (Add, Listings, Submissions, Reports, Newsletter) now also show on phones as a sideways-scrolling row (they were hidden before). "All tools" is now "Menu": Everyday + Other tools + View public site; it floats over the page instead of pushing it down. Analytics sub-pages dropped from the menu (the Analytics page links to them). No page deleted.
- Checks in the cloud sandbox (Node 22, dummy env): lint 40 warnings / 0 errors, typecheck, 57/57 tests, build pass. Layout checked with screenshots of a static copy of the markup at 390px and 1280px (the real page needs login + database).
- **To check on Prince's machine:** open `/admin` on phone and laptop; open Menu; confirm counts look right.

## 2026-12-04 — Claude session 2 (events + repeat-date fix)

**Events file (not in git):** `venture-events-2026-12-18-to-30.csv`, 16 events checked against official pages: Royal Winnipeg Ballet *Nutcracker* (12 shows, Dec 18–27, Centennial Concert Hall, from $45; each show has its own buy.rwb.org link), Jets home games Dec 19, 20, 28 (Canada Life Centre, from the NHL schedule feed), Trooper Dec 30 (Burton Cummings Theatre). All 16 rows passed the importer's checks with these three venues present. If a venue isn't a Venture place yet, add it first. *Anne of Green Gables* (Royal MTC, to Dec 20) left out: show times only load in the ticket site.

**Branch `fix/repeat-event-dates`:** "Add another date" saved only the first date, because every date shared one source URL and the importer skipped the rest as duplicates.
- Events now count as a duplicate source only when the source URL **and** start time match (`lib/admin/event-source-key.ts`), checked against existing events in `listing_sources` and earlier CSV rows. Places keep the old source-URL rule. Title + start time and slug checks unchanged.
- Form event slugs now include the start time (`buildEventSlug`): `nutcracker-2026-12-19-1830`, so a matinee and evening show on the same day don't clash.
- ~~Still true: a CSV upload without a `slug` column gives repeat dates the same slug.~~ Fixed 2026-12-12 (see below).
- 4 new tests (52 on this branch). Lint 40 warnings / 0 errors, typecheck, build pass in the cloud sandbox.
- **To check on Prince's machine:** add an event by form, "Add another date" twice (one the same day), confirm all three save.

**Cloud setup:** personal environment `venture-winnipeg` allows the official venue sites (rwb.org, royalmtc.ca, wso.ca, centennialconcerthall.com, burtoncummingstheatre.ca, exchangedistrict.org, nhl.com, api-web.nhle.com) for event research.

## 2026-12-03 — Claude session 1, part 7 (apply place decisions)

- Prince ran the audit: 147 of the published places were flagged (44 out of area, 7 duplicates, 6 broken, 90 review-only — almost all missing hours).
- **Founder decision: Corydon, South Osborne and Wellington Crescent stay published for the beta.**
- Decisions file (`place-decisions-2026-12-03.csv`): hide 23 — 10 scattered far-away places, 6 broken records (until fixed), and 7 duplicate copies. Red Ember Common is not a duplicate of The Common (it's a vendor inside it). 529 Wellington Steakhouse: keep, but its neighbourhood should be Wellington Crescent, not Downtown.
- `npm run apply:places`: preview by default; `--write` moves published places to draft (unpublish/fix) or archived (merge) only if they're still published; writes `reports/undo-places-*.csv` before changing anything; `--undo <file> --write` restores. Tested end to end against a fake database (preview, apply, repeat, undo). 4 new tests (45 total).
- Audit report filenames now use Winnipeg's date.
- Next data job: opening hours for the ~90 published places without them, starting with Downtown/Exchange.

## 2026-12-03 — Claude session 1, part 6 (place audit)

**Branch `chore/place-audit`:** read-only `npm run audit:places` (scripts/audit-places.mjs + lib/admin/place-audit.ts, 8 tests, 41 total).
- Reads published places with the service key from `.env.local` (select only) and writes `reports/place-audit-YYYY-MM-DD.csv` (git-ignored) with a blank `your_decision` column.
- Suggests: Unpublish (permanently closed; more than 2.5 km from Portage & Main), Merge duplicate (same name + address/location, or one name containing the other within 150 m; keeps the reviewed or shorter-named copy), Fix details (generic/scraped name, no street address, no map location), Review (no neighbourhood, temporarily closed, no hours, published without review).
- Nothing is changed by the script. Applying decisions is a separate, later step.
- Dev note: the service worker fix needs one manual "Unregister + Clear site data" on machines that already cached old code.

## 2026-12-03 — Claude session 1, part 5 (dev service worker fix)

- Prince confirmed on Windows: lint 40 warnings / 0 errors, typecheck, 33/33 tests, build pass with the Add to Venture page; added a test place by form, opened it in the editor, saved.
- Repeated hydration mismatches in local dev were the service worker: it serves scripts cache-first, and the dev server reuses script URLs while their contents change. The worker now only registers in production builds; in development it unregisters itself and clears `venture-app-*` caches. Production is unaffected because built files are content-hashed.
- Side effect: the PWA readiness checks show "not registered" when running locally. That's expected; check them against the live site.

## 2026-12-03 — Claude session 1, part 4 (Add to Venture page)

**Branch `refactor/simplify-admin` (second commit):** `/admin/import` rebuilt as "Add to Venture".
- Two switches: Event/Place and "Fill in a form"/"Upload a CSV". Defaults to Event + form.
- Form: single column, labels above fields, errors next to the field. Places accept a pasted Google Maps link (pin coordinates are read from it) and optional same-every-day hours with closed days. Events get a venue autocomplete from existing places, date + start/end time (end before start = after midnight), price type, and "Add another date" for repeat performances.
- The form builds a one-row CSV and uses the **existing** preview/commit APIs, so validation, duplicate checks, draft-only saving and import history are unchanged. No database or API changes.
- CSV upload: drag and drop, auto-detects places vs events from the header row, previews immediately, lists problem rows first, saves valid rows as drafts, links each saved row to its editor.
- Removed from the page (not from the codebase): coverage banner, workflow explainer, target-area/import-source dropdowns (still inferred automatically), and the duplicate imported-listings browser (`getImportedInventory` still exists).
- Event times are written with a fixed `-05:00` offset (Manitoba Standard Time), so stale device timezone data can't shift them.
- New `lib/admin/listing-form.ts` helpers with 8 tests (33 total).

## 2026-12-03 — Claude session 1, part 3 (events + admin)

**Events:** built a CSV of 10 real Downtown/Exchange performances (Dec 4–15) from official venue pages; prices left "unknown" because official pages don't list them. Import with the **Events** tab (not Places).

**Admin simplification (branch `refactor/simplify-admin`):**
- Admin home now shows only the everyday beta workflow: Listings (Data Health), Add events and places (Import), Submissions, Reports, Tester feedback, Newsletter studio. Four metrics: upcoming events, needs attention, open reports, submissions.
- All other tools (analytics, experiments, pipeline, readiness, claims, inventory plan, profiles, subscribers, quick repair) moved into a collapsed "More tools" section. Nothing deleted; every route still linked from both the home page and the top menu.
- Top menu quick links: Listings, Add events, Inbox, Newsletter.

**Known issues found:**
- `npm run dev` uses webpack and fails on `:global(...)` rules in `components/venture-support-access.module.css`. Use `npx next dev` (Turbopack, same as production build) until fixed.
- Listing data quality: many Overture imports are **Published + Unverified**; visible duplicates (Danny's, Fools & Horses, Smoke'n Bob's, A&W, Pancake House, three cafés at 238 Lilac St); junk records ("Restaurant & Bar", Balagan Diner with no street address); many out-of-beta-area places published with "Needs assignment" neighbourhoods. Next: a reviewed unpublish list.

## 2026-12-03 — Claude session 1, part 2 (results page helpers)

**Baseline confirmed on Prince's machine (Windows, Node 24.22+):** lint 40 warnings / 0 errors, typecheck pass, 19/19 tests, build pass.

**Environment gotcha:** Manitoba moved to permanent UTC-5 (Manitoba Standard Time) in Nov 2026. Node 24.18 ships older timezone data and fails the "event timestamps … Winnipeg-relative minutes" test by 60 minutes. Use Node 24.22 or newer. Any server or device with stale tz data will show Winnipeg times an hour early — confirm production (Vercel) shows event times correctly.

**Change on branch `refactor/results-helpers`:**
- Moved 11 pure helpers from `app/build-outing/results/page.tsx` to `results-helpers.ts` and 11 SVG icon components to `results-icons.tsx`. Code moved unchanged; functions are now exported and imported back. `getStopDomId` stays in the page.
- Removed the now-unused `StopMix` type import from the page.
- Results page: 4,143 → 3,566 lines.
- Added `tests/results-helpers.test.mjs` (6 tests: date format, unknown price, share text, directions URL, stop kind, mix summary).
- Checks in Claude's sandbox: all 25 tests pass; targeted typecheck of the three files found no type errors in the moved code (full lint/typecheck/build need Prince's machine).

## 2026-12-03 — Claude session 1, part 1 (onboarding, no code changes)

**Branch / source**
- Branch `handoff/claude-2026-12-03`, commit `3a0ac291540b972d257a9660c9beab5dd525c80e`, tree `9b325ed0aa400ca5019b8ecd1511b7c36f1b84f9`. Both confirmed against a fresh clone.
- Production is still `main` at `ef2e38e`. The handoff refactor is not deployed.

**Checks actually run this session**
- Commit and tree hashes: match.
- Source inspection: 19 tests across 3 test files; `lib/outings/outing-draft.ts`, `scheduling.ts`, `constraints.ts` present; results page is 4,143 lines / ~114 KB; 27 migration files in the repo.
- **Not run:** `npm run check`. The sandbox blocks package installs (`npm ci` failed before installing) and has Node 22, not the project's Node 24. The last passing run is the one in `Verification_Report.md` (Dec 3: lint 40 warnings / 0 errors, typecheck pass, 19 tests pass, build pass). Rerun on Prince's machine before the next code change.

**No changes made to:** application code, `main`, production, database, email, billing.

## Biggest risks (carried forward)
1. **Content.** 156 published places but only 1 event. Published ≠ recently checked. The beta lives or dies on real, current Downtown/Exchange data.
2. **Database drift and permissions.** 27 repo migrations vs 20 live entries; `public.spatial_ref_sys` grants write access to `anon`/`authenticated`. Back up and reproduce in staging before touching either.
3. **Untested real-user paths.** No fresh phone test of discover → build → edit → save/share, no group/permission test, rate limits are shared once the Dec 9 migration runs. Plans use estimated costs and estimated travel times (street-adjusted, no routing service).

## Next three actions
1. **Prince:** preview then apply the 23 hides with `npm run apply:places`; fix 529 Wellington's neighbourhood; hide the test place `/listings/prince-panashe-malimbiza` if it isn't real.
2. **Deploy:** merge `refactor/results-helpers`, `refactor/simplify-admin`, then `chore/place-audit` into `main`; check the live admin, Add to Venture, and event times.
3. **Data:** add opening hours for Downtown/Exchange places that lack them, so the planner can check they're open.

## Open founder decisions
- Premium price $5.99/month: currency (CAD assumed) and exact paywall not confirmed.
- Sponsorship pricing and terms.
- Final brand palette.

## Part 8: Opening hours (Dec 3, 2026)

- Automatic lookup was dropped: online hours conflict (Peasant Cookery has three versions across sites). Hours now come from a human-checked sheet.
- `lib/admin/hours-sheet.ts` reads day cells like `11:30-22:00`, `11am-2am`, `11:30-14:00, 17:00-21:00`, `closed`. Tests in `tests/hours-sheet.test.mjs`.
- `npm run apply:hours -- <sheet.csv> [--write]` fills hours only where `weekly_hours` is empty, needs a source_link and all 7 days, and saves `reports/undo-hours-<ts>.csv`. Undo: `--undo <file> --write` (clears only if hours are still what it wrote).
- Sheet: `hours-sheet-2026-12-03.csv` (118 places; 2 filled from official sites: Salisbury House Lombard, The Lounge at Fairmont).

## Part 9: Dev CSS error (Dec 3, 2026)

- Cause: webpack (`npm run dev`) requires every selector in a `.module.css` file to contain a local class. The Quick Actions rules in `components/venture-support-access.module.css` were all bare `:global(...)`, so it failed with "Selector is not pure". Turbopack (`next build`) doesn't enforce this, which is why build and `npx next dev` worked.
- Those rules are live: `venture-support-access.tsx` sets the `data-venture-quick-action*` attributes at runtime. So they were moved, not deleted, into `components/venture-support-access-quick-actions.css` (plain global CSS, imported from the same component so cascade order is unchanged). All 19 rules compared before/after: identical apart from the `:global` wrapper.
- Not run in the sandbox: `npm run dev` / `npm run check` (no `node_modules`, installs blocked). Needs Prince's machine: `npm run dev` starts without the CSS error, and the profile menu's Quick Actions look the same as production.
- Second file with the same problem found by Prince's `npm run dev`: `components/explore-interaction-polish.module.css` (58 bare `:global` rules; only `.behaviorMarker` is local). Same fix: rules moved to `components/explore-interaction-polish.css`, imported from the component. Checked all other `.module.css` files: they mix `:global` with local classes, which webpack accepts.

## Part 10: Share button split out (Dec 4, 2026)

- Confirmed the dev CSS fix (PR #20) is on `main`: `npm run dev` (webpack) compiles home, Explore and results with no CSS error.
- **Branch `refactor/share-outing`:** the Share button and its ~145-line handler moved out of `app/build-outing/results/page.tsx`. There was no separate sharing "panel", just this button.
  - `share-outing.ts`: `shareOuting(plan, deps)` checks the saved draft, asks `/api/outings/share` for a link, then opens the share sheet or copies text + link, and returns the message to show. Browser pieces (localStorage value, fetch, share, clipboard) are passed in so it can be tested.
  - `share-outing-button.tsx`: the button, unchanged markup and styles.
  - `sharing` state stays in the page (it is also reset when the outing reloads). Messages and order of steps unchanged.
  - Results page: 3,566 → 3,446 lines. 5 new tests in `tests/share-outing.test.mjs` (53 total).
- Checks in Claude's cloud sandbox (Node 22, dummy env, no database): lint 40 warnings / 0 errors, typecheck, 53/53 tests, build pass.
- **Needs Prince's machine / a preview:** tap Share on a real results page — phone (share sheet) and desktop (copies link).

## 2026-12-07 — Saved: always show search and tabs
- Prince preferred the full Saved layout. `app/saved/page.tsx` now shows the
  search box and all four tabs (All / Places / Events / Outings) whenever
  anything is saved (was: only with more than 4 saves of 2+ kinds). An empty
  tab shows the existing "No saved matches" message.
- Branch `feat/saved-always-show-controls`. `npm run check` passes (38 warnings, 57/57 tests, build).

## 2026-12-10 — Admin home "Counts unavailable" fix
- Admin home showed "column places.address_line_1 does not exist". The data-health
  query in `lib/admin/data-health.ts` asked for `address_line_1`; the real column is
  `address_line1`. Renamed in that file (3 spots). No database change.
- `npm run check` passes (29 warnings, 169/169 tests, build).

## 2026-12-12 — Better travel estimates (no routing service)
- Prince chose better estimates over a paid routing API (Google/Mapbox) for now.
- New `lib/outings/travel-estimate.ts` is the one place travel minutes are worked
  out. It replaced three slightly different copies (`lib/outings/constraints.ts`,
  `lib/outing-reorder.ts`, the remove-stop API route), which handled "Bike" and
  mode names inconsistently.
- Model: straight-line distance × 1.3 for streets, then per mode: walking 4.8 km/h
  + 2 min; transit 18 km/h + 14 min (walk to stop + wait); bike 15 km/h + 4;
  driving 30 km/h + 7 (parking); rideshare 30 km/h + 6 (pickup). If walking is
  quicker, walking time is used. Minimum 3 min; no location → 20 min (unchanged).
- Effect: short Downtown hops by transit/car drop (a 400 m hop: 10 → 9 min);
  longer transit trips rise (5 km: 25 → 36 min).
- The map's "≈ min walk / drive" label (`lib/explore-map-utils.ts`) now uses the
  same estimate (walk up to 1.6 km, drive beyond). Its numbers rise: 1 km walk
  13 → 19 min, 1.6 km 20 → 28 min, 3 km drive 10 → 15 min.
- 9 tests in `tests/travel-estimate.test.mjs`. `npm run check` passes in the
  cloud sandbox (29 warnings, 211/211 tests, build).
- Merged as PR #89.

## 2026-12-12 — CSV event slugs include date and time
- CSV event rows with no `slug` used the title alone, so repeat shows (12
  Nutcracker performances) clashed and all but the first were skipped.
- `lib/admin/event-slug.ts`: no slug → title + Winnipeg date + start time
  (`nutcracker-2026-12-19-1830`), the same shape the form builds. A slug in the
  CSV is still used as given. Places unchanged. Max 120 chars, time kept.
- Used in `analyzeEventRow` (`lib/admin/inventory-import.ts`). No database change.
- 7 tests in `tests/event-slug.test.mjs`. `npm run check` passes in the cloud
  sandbox (29 warnings, 230/230 tests, build).
- Merged as PR #90. The Dec 18–30 events CSV now imports without hand-typed
  slugs.

## 2026-12-12 — Last in-memory rate limits moved to the shared limiter
- 7 limits still counted per server instance (easy to get around on Vercel):
  profile update, export, avatar, delete, newsletter preference, group-plan
  updates and group remix. All now use `consumeSharedRateLimit` (same keys,
  limits and messages). Newsletter signup and support were already shared.
- No database change. Until migration `20261209141000_shared_rate_limits.sql`
  runs, the shared limiter falls back to the in-memory counter, so behaviour
  is unchanged until then.
- `npm run check` passes in the cloud sandbox (29 warnings, 230/230 tests, build).
- Merged as PR #91. Limits become shared once Prince runs the migration.

## 2026-12-12 — Last shared piece of the stop routes
- Checked the "one copy of outing-builder logic" idea: the big merge was
  already done on 2026-12-09 (add/replace share `lib/outings/stop-edit.ts`).
- What was still copied: "number the stops and redo travel" in the add-stop
  and remove-stop routes. Now one `renumberWithTravel` in
  `lib/outings/travel-estimate.ts`, used by both. Same results as before.
- Left as is (different jobs, not copies): reorder also redoes stop times;
  replace only redoes travel next to the swapped stop; remove-stop reads a
  smaller request than add/replace on purpose.
- 1 new test (`tests/travel-estimate.test.mjs`). `npm run check` passes in the
  cloud sandbox (29 warnings, 231/231 tests, build).
- Branch `refactor/shared-stop-route-helpers`, not pushed.

## 2026-12-13 — Data Health page layout cleanup
- `/admin/data-health` top section redesigned: two main buttons (Review & publish,
  Events tidy-up), other tools moved to a quiet link row, pink gradient removed.
- New "Ready for outings" card with progress bar; three stat cards (live, live but
  need fixing → filters to published, upcoming events → events tidy-up).
- Issue tiles became a "What to fix" list sorted by count with bars; zero-count
  checks collapse into one "All clear" line; active filter is highlighted.
- Fixed: "143" wrapping onto two lines, "1 events", "163matching" missing space.
- UI only; no data or report logic changed. Not seen on a real screen yet.

## 2026-12-13 — Data Health: serious-problem count and easier search
- "Live but need fixing" became "Live with serious problems": counts only live
  listings that are wrong or unusable (closed place, past/expired event, no map
  location, no venue, unreadable hours, no official source). Rules live in
  `lib/admin/data-health-search.ts`; new `serious=1` filter and
  `publishedSerious` metric.
- Repair queue search: big search box, matches name, address/venue,
  neighbourhood, category, status and problem; every word must match; ignores
  accents/apostrophes; best name matches first.
- Dropdowns and "Serious problems only" apply instantly; active filters show as
  removable chips; problem dropdown hides zero-count problems; listing name links
  to Repair and shows the address. Fix-list links jump to the results.
- Tests: `tests/data-health-search.test.mjs`.

## 2026-12-13 — Possible duplicates page
- New `/admin/data-health/duplicates` (button on Data health): groups places
  that look like one business listed twice, using the same tested rules as the
  place audit script (`findDuplicates` in `lib/admin/place-audit.ts`; new
  `groupDuplicates` wrapper). Covers published and draft places; hidden ones
  are left out.
- Each group marks a "Suggested keep" (live > draft, checked > unchecked, has
  a source, fewer problems) and offers Source, View, Repair and Hide per
  listing. Hiding only archives; nothing is deleted.
- Data health records now carry latitude/longitude (JSON report gains 2 fields).
- No "not a duplicate" dismiss yet: a false match stays listed until one name or
  address changes. Add one only if false matches turn out to be common.

## 2026-12-13 — Code check + safer restaurant import script
- Checked the live code: `npm run check` passes (286 tests, build, 7 known
  lint warnings); `npm audit` clean; every admin page/route/action is behind
  the admin check (proxy checks every request); public write routes are rate
  limited and origin-checked; Resend webhook verifies signatures; public
  queries only show published listings.
- Found: `scripts/import-restaurants.mjs` wrote to the database by default
  (`--dry-run` was opt-in) and could overwrite places with no undo file.
- Fixed: it now previews by default (marks NEW vs UPDATE when it can read the
  database) and needs `--write` to apply. With `--write` it first saves the
  places, listing sources and sources it may touch to
  `reports/undo-import-restaurants-<time>.json` and stops if it can't.
  `--dry-run` still means preview. Restore is manual from that file (new
  places: hide, don't delete).

## 2026-12-13 — Security check, part 2 + sign-in "next" link fix
- Checked: security headers (no framing, HSTS, nosniff), database access rules
  on every table, upload type/size limits (no SVG), only public keys in the
  browser, admin return links limited to /admin/. All fine.
- Fixed: sign-in's `next` check blocked `//site` but not `/\site` (browsers
  read both as another website), so the sign-in Back link could be pointed
  off-site by a doctored link. New shared `isSafeLocalPath` in
  `lib/return-path.ts` (also refuses control characters), used by the sign-in
  page, the auth callback and the builder return path. Test added.
- Not done (on purpose): a strict Content-Security-Policy; it needs careful
  testing with the map and analytics, so after the beta.

## 2026-12-13 — Structure check + cleanup
- Removed 2 unused files (~980 lines): `components/personalized-explore-results.tsx`,
  `lib/admin/imported-inventory.ts`. Nothing imported them.
- `escapeHtml` had 5 identical copies (support, explore-request and newsletter
  emails); now one shared `lib/escape-html.ts` with a test.
- Kept on purpose: `components/claim-listing-form.tsx` (claiming parked until
  after the beta; claims API and admin page still exist).
- Left for later: ~40 unused small exports; very large files (outing results
  page 3,124 lines, Explore CSS 2,982, globals.css 2,311) — split only when
  working in them.

## 2026-12-13 — Admin Reports crash: show the reason
- `/admin/reports` showed the "That part did not load" crash page in
  production. Page and query code unchanged since Dec 9; columns match the
  `reports` table in migrations. Can't see production logs from a cloud
  session, so the page now shows "Reports could not be loaded. <reason>"
  (same `describeLoadError` pattern as admin home) and logs the error.
  Unknown `?status=` values fall back to "open" instead of failing the query.
- Suspect: the live database may not grant the server account access to
  `reports` (no migration grants it, unlike places/sources). Confirm from the
  reason before writing a fix.
- Cause found (Prince's screenshot): `42501 · permission denied for table
  reports`. New migration `20261213200000_grant_service_role_reports.sql`
  grants service_role select/insert/update on `reports`. The public "report
  incorrect info" form inserts through the same account, so it was failing too.
  Prince pastes the migration into the Supabase SQL Editor (Claude doesn't run
  production migrations); then reload `/admin/reports` and send a test report.

## 2026-12-13 — Reports page made easy to use
- Tabs with counts: To check (open/triaged/investigating, oldest first), Fixed,
  Not a problem, All. Old `?status=open` links still land on the right tab.
- Each report: plain reason ("Wrong hours"), time ago, listing link, the
  visitor's words quoted, their source, "N reports on this listing", and a
  "What to check" next step per reason (`lib/admin/report-queue.ts`, tested).
- One-click buttons: Fix the listing (editor, returns here), ✓ Mark fixed,
  Not a problem, Checking…; Reopen on finished ones; optional note saved
  with whichever button is pressed. Same PATCH API as before.
- Gotcha found: `.gitignore` had `reports/`, which hid EVERY folder named
  reports, so `app/admin/reports/reports.module.css` was never committed and
  Vercel failed ("Can't resolve './reports.module.css'"); local builds passed
  because the file was on disk. Now `/reports/` (top-level private folder only).
  Checked with a build from a fresh clone.

## 2026-12-13 — Newsletter studio made easy to write in
- `/admin/newsletter/studio`: editor on the left, **live preview** of the real
  email on the right (updates ~1s after typing, before saving; phones get a
  Write/Preview switch). New `POST /api/admin/newsletter/issues/preview`.
- **+ From Venture**: search published events/places (empty search = events in
  the next 2 weeks) and add one as a story with real date, time (Winnipeg),
  venue, `/listings/` link and photo filled in. New
  `GET /api/admin/newsletter/listings`.
- Writing help: per-section tips, write-up word count (40–90 best), prompts,
  and a **Check** list (fix: past dates, bad links/photos, no subject, untitled
  stories; tips: subject over 60 chars, no Move, split sections, thin write-ups).
  "Group by section" button. Helpers in `lib/newsletter/editorial-draft.ts`,
  tested in `tests/newsletter-editorial.test.mjs`.
- Saving: "Unsaved changes" bar, Ctrl+S, warning before leaving, test/Resend
  buttons locked until saved. Load errors now show with "Try again".
- Email: blank lines make real paragraphs (intro, stories, closing); story
  button says "See it on Venture →" / "Get tickets →" instead of "See the source".
- Sending setup (Resend status, sync) moved into a fold at the bottom; opens
  by itself only when something needs attention.
- No database change. Not tried against the live database from the cloud
  session (needs admin sign-in): Prince to try it after deploy.

## 2026-12-13 — Newsletter studio layout fixes + "In this issue"
- Fixed (Prince's screenshot): the live preview didn't follow while scrolling
  and the "Review & send" box squashed to one letter per line. Cause: the
  admin page frame used `overflow: hidden`, which stops sticky bars; now
  `overflow: clip` (same look) in `components/app-route-chrome.tsx`, admin only.
- Send buttons (Open saved, Send me a test, Create Resend draft) moved into the
  sticky top bar next to Save; the big Review box is gone.
- Stories now sit under section headings, like the email, each with its tip
  and "+ Add here"; collapsed stories show the first lines of the write-up.
- Preview: Desktop/Phone width switch and the inbox subject + preview line.
- Email: new "In this issue" numbered list near the top (skimmable, per
  research on city newsletters like 6AM City); header no longer repeats the
  issue title. Phones: top bar scrolls away so it doesn't cover the writing.
- Checked with a local harness and fake data (desktop + phone screenshots).

## 2026-12-13 — Newsletter + studio: "Winnipeg zine" look
- Prince: it looked "very AI-made". Picked a hand-made zine style for both.
- Email (`lib/newsletter/issue-template.ts`): newsprint paper, big Arial Black
  masthead "THE THURSDAY VENTURE.", masking-tape section labels, red rubber-stamp
  dates, "@ venue" in typewriter type, big red story numbers, Georgia write-ups,
  highlighter links, ✂ cut lines between stories, The Move on a highlighter
  block, a dashed postcard sign-off, square edges. Section lines rewritten in
  plain words ("If you only do one thing this week, do this."). Tilts only show
  in Apple Mail; other apps show it straight. Email-safe fonts only.
- Studio: same look (paper sheets, tape labels, underline inputs, ruled
  notebook text boxes, big red numbers, typewriter buttons, "The proof"
  preview). Copy: Page 1 the cover / Page 2 the picks / Page 3 sign-off /
  Last look. Story dates read "Fri, Dec 18 · 7 PM".
- Checked with a local harness (desktop 1280 + phone 390). Not checked in
  Gmail/Outlook: Prince to send himself a test.

## 2026-12-13 — Public newsletter page: zine look + readable back issues
- `/newsletter` rewritten in the same Winnipeg zine style as the email
  (masthead, tape labels, typed contents of an issue, postcard note). Dropped
  the long marketing copy and emoji cards. Signup form restyled for this page
  only (`.page` placement); sign-in page form unchanged.
- New **Back issues** list (sent issues only) and a new web page per issue,
  `/newsletter/<slug>`: the email's content in the zine style, stories grouped
  by section, safe links only (`/...` or http(s)), photos only over https.
  Drafts are never shown on these pages; unknown slugs give 404. Pages refresh
  every 10 minutes. New styles in `app/newsletter/zine.module.css` (the old
  `page.module.css` is still used by confirm/unsubscribe).
- Helpers `formatIssueDate` / `formatIssueTime` in `editorial-draft.ts`, tested.
- Found: `GET /api/newsletter/public/issues` and `/issues/<slug>` returned the
  latest **draft** issue to anyone. Fixed next (below).
- Checked locally with a fake database (desktop + phone).

## 2026-12-13 — Newsletter drafts no longer public
- `lib/newsletter/public-issues.ts` now only returns issues with
  `status = sent` (list and single issue, filtered in the query). The public
  JSON endpoints and the `/newsletter` pages can no longer show a draft.
## 2026-12-13 — Listings: hidden listings now show in the Hidden tab
- Bug (Prince's screenshot): hiding a listing worked (off the public site),
  but the Hidden tab stayed at 0 and the listing vanished from the hub, so it
  couldn't be restored there. Cause: `/admin/listings` loaded rows from the
  data-health report with its default "all" filter, which leaves out
  archived listings. New filter value `status: "everything"` in
  `lib/admin/data-health.ts`; the Listings page uses it. Data-health pages
  keep their old behaviour.

- Dec 13 2026: Prince fixed 529 Wellington's neighbourhood (Wellington
  Crescent) and hid the test place `prince-panashe-malimbiza` himself in the
  admin. Both audit leftovers are closed.

## 2026-12-13 — Newsletter studio: "How we write" card
- New collapsible card above the editor in `/admin/newsletter/studio`
  (`app/admin/newsletter/studio/voice-guide.tsx`): 5 voice rules, each with a
  yes/no example, plus a read-it-aloud check before sending. Zine styling in
  `page.module.css`. Static text, so edit the `RULES` list to change it.

## 2026-12-13 — /submit ("Tip us off") in the zine look
- `app/submit/page.tsx` + `page.module.css` restyled to match `/newsletter`:
  rule strip with the back link, yellow tape, heavy uppercase headline with a
  red second line, italic serif intro, dashed "How it works" note, form on a
  paper sheet with square inputs, typewriter labels and a red send button.
  Dropped the gradient card, blobs, marquee and doodle. Form logic unchanged.
  Checked in a phone-sized browser.

## 2026-12-14 — Break test + idea dropped
- Break test: `npm run check` green (325 tests, 7 known warnings). Every page
  loads with the database unreachable (shows empty/unavailable states, no
  crashes); no console errors or sideways scrolling at phone/desktop sizes.
  Prince confirmed the real flows are good on his phone.
- Unknown `/listings/...` returns 200 (the loading skeleton streams first) but
  shows "Listing not found" with `noindex`, so search engines skip it. Left as is.
- Prince dropped the "feel like the Tim Hortons app" idea. Removed from Next up.
