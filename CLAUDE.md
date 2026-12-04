# Venture: working notes for Claude

Venture is a Winnipeg discovery and outing-planning app (Next.js 16, React 19,
TypeScript, Supabase/PostGIS, MapLibre, Vercel). Founder: Prince.
Read `PROJECT_STATE.md` at the start of a session for history and current status.

## How Prince wants to work
- Plain explanations, no jargon walls. Small tasks, one at a time.
- Be honest: challenge ideas that are wrong or not worth it.
- Keep ownership, security, reliable real-world data and finishing the beta central.
- Update `PROJECT_STATE.md` at the end of each piece of work.

## Workflow
- Branch off `main` for each task (`fix/...`, `feat/...`, `refactor/...`, `chore/...`).
- Run `npm run check` (lint, typecheck, tests, build) before saying work is done.
  The 40 existing lint warnings are known; don't add new ones.
- Dev server: `npx next dev` (`npm run dev` hits a known webpack CSS ":global not pure" error).
- Commit only when Prince asks; he pushes and merges. Merging to `main` deploys to production.
- Windows + PowerShell. Node 24.22+ (older 24.x has stale Manitoba time zone data).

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
  type stripping, so pure helpers in `lib/` must have type-only imports.
- Public pages show only `status = published` places.
- `weekly_hours` is jsonb, `{}` when empty; days support `{open, close}`,
  arrays of periods, `{closed: true}` and overnight closes.
- Opening hours come from a human-checked sheet (`npm run apply:hours`), not
  scraped. Online hours often conflict, so don't guess hours.

## Next up
1. Fix the `npm run dev` webpack CSS error.
2. Split the sharing panel out of `app/build-outing/results/page.tsx`.
3. Prince is filling in the hours sheet; help load batches when asked.
