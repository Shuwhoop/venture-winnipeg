# Venture: working notes for Claude

Venture is a Winnipeg discovery and outing-planning app (Next.js 16, React 19,
TypeScript, Supabase/PostGIS, MapLibre, Vercel). Founder: Prince.
Read `PROJECT_STATE.md` at the start of a session for history and current status.

## How Prince wants to work
- Plain explanations, no jargon walls. Small tasks, one at a time.
- Be honest: challenge ideas that are wrong or not worth it.
- Keep ownership, security, reliable real-world data and finishing the beta central.
- Update `PROJECT_STATE.md` at the end of each piece of work.

## Keep usage low
- Short replies: what changed, what passed, what Prince must do. No long recaps.
- One task per session. Don't start the next task unless asked; suggest it in one line.
- Read only the files the task needs; search before opening large files.
- If Prince says "skip the check", run only the tests for the changed code and
  say the full `npm run check` is his to run.
- Don't use subagents or web research unless the task needs them; batch event
  research (one request covers a date range).

## Workflow
- Branch off `main` for each task (`fix/...`, `feat/...`, `refactor/...`, `chore/...`).
- Run `npm run check` (lint, typecheck, tests, build) before saying work is done.
  The 7 existing lint warnings are known; don't add new ones.
- Dev server: `npm run dev` (webpack CSS error fixed in PR #20) or `npx next dev`.
- When work is done and `npm run check` passes, commit, push the branch and open
  a PR without asking (Prince's standing instruction). Never push to `main`.
- Then merge the PR yourself once every check on its latest commit has passed
  and it has no conflicts (Prince's standing instruction, Dec 13 2026). Merging
  to `main` deploys to production, so tell Prince what went live and what to try.
- After opening a PR, watch it (subscribe to its activity) without asking: fix
  failing checks and small review asks before merging.
- Windows + PowerShell. Node 24.22+ (older 24.x has stale Manitoba time zone data).
- Cloud sessions: use the `venture-winnipeg` environment (allows official venue
  sites for event research). No `.env.local` there: for build/dev use dummy values
  (`NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:9`, keys starting `sb_publishable_` /
  `sb_secret_`), never real keys.

## Safety: production data
- `.env.local` points local dev and scripts AT THE PRODUCTION DATABASE.
  Never run a script with `--write`, an import commit, a migration, or anything
  that changes data without Prince explicitly saying so for that run.
- Data-changing scripts must preview by default and save an undo file first
  (see `scripts/apply-place-decisions.mjs`, `scripts/apply-hours.mjs`).
- Hide listings (draft/archived), never delete them.
- Never send newsletter emails, run production migrations, buy services or touch billing.
- Never print, paste or commit secrets. `.env.local` and `reports/` stay out of git.

## Facts worth knowing
- Manitoba is permanently UTC-5 (since Nov 2026). Event times use a fixed `-05:00` offset.
- Tests: `node --test tests/*.test.mjs`, importing `.ts` files directly via Node
  type stripping, so pure helpers in `lib/` must have type-only imports, or
  import other such helpers by relative `.ts` path (`./listing-match.ts`).
- Public pages show only `status = published` places.
- `weekly_hours` is jsonb, `{}` when empty; days support `{open, close}`,
  arrays of periods, `{closed: true}` and overnight closes.
- Opening hours come from a human-checked sheet (`/admin/hours` upload or
  `npm run apply:hours`), not scraped. Online hours often conflict, so don't guess hours.

## Next up
1. Prince: fix 529 Wellington's neighbourhood (Wellington Crescent); hide the
   test place `/listings/prince-panashe-malimbiza` if it isn't real.
2. Prince is filling in the hours sheet; check and help load batches when asked.
3. Prince: try the session 18 bottom bar/glow on his phone, then name the next
   Tim Hortons-app moments he wants Venture to feel like.
