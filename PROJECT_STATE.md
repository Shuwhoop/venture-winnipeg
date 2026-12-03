# Project state — Venture

Short running log so each session can pick up without rereading old conversations. Deeper detail lives in the handoff package (`Venture_Claude_Handoff.md`, `Venture_Coding_Reference.md`, `Verification_Report.md`).

## 2026-12-03 — Claude session 1 (onboarding, no code changes)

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
3. **Untested real-user paths.** No fresh phone test of discover → build → edit → save/share, no group/permission test, rate limits are per-process. Plans use estimated costs and straight-line travel times.

## Next three actions
1. **Prince:** on your machine, check out this branch, run `npm ci` then `npm run check`, and confirm it still passes on Node 24.
2. **Code (smallest useful task):** move the pure helpers (lines ~103–370: date/cost formatting, share text, directions URL, stop kind, recipe/mix summary) and the icon components (lines ~371–710) out of `app/build-outing/results/page.tsx` into separate files. Pure move, no behavior change, unit tests for the helpers. Then split itinerary / map / controls / sharing in later, separate PRs.
3. **Content:** pick 20–30 Downtown/Exchange places and 10+ upcoming events, check hours, prices and coordinates against their own sites, then run one real outing on a phone.

## Open founder decisions
- Premium price $5.99/month: currency (CAD assumed) and exact paywall not confirmed.
- Sponsorship pricing and terms.
- Final brand palette.
