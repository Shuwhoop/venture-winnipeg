# Venture V1 execution plan

This plan is intentionally narrow. Finish each phase before expanding scope.

## Phase 1 — Consolidate the core journey

- [x] Remove repository clutter and establish a verified baseline.
- [x] Define the V1 promise, scope, demo, and success signals.
- [x] Extract builder configuration, types, and pure helpers from the route.
- [ ] Split the remaining builder UI into focused step components.
- [ ] Establish one shared outing-draft contract for builder, API, and results.
- [ ] Split results into itinerary, map, controls, and sharing components.
- [ ] Extract outing generation rules from the route handler into testable
      domain modules.
- [ ] Add tests for hours, event timing, budget, travel limits, and impossible
      requests.

Exit condition: the current experience behaves the same, but the core code can
be understood and changed without editing several thousand-line files.

## Phase 2 — Make recommendations trustworthy

- [ ] Audit all published inventory for source, hours, price, coordinates, and
      last verification.
- [ ] Build the first reliable 50–100-place and 20–30-event collection.
- [ ] Show recommendation reasons and uncertainty clearly.
- [ ] Verify add, remove, replace, save, and share on mobile.
- [ ] Add one automated end-to-end test for the complete public journey.

Exit condition: the Friday-evening demonstration scenario produces a route we
would confidently recommend to a real person.

## Phase 3 — Validate and package the pitch

- [ ] Recruit 15–20 Winnipeg beta testers.
- [ ] Record completion, generation time, usefulness, saves, shares, and
      rejection reasons.
- [ ] Conduct five short follow-up interviews.
- [ ] Repair the two largest trust failures.
- [ ] Create a one-page overview and 7–9 slide deck.
- [ ] Record a 60–90 second demo video.
- [ ] Decide the exact partnership or funding ask.

Exit condition: the pitch includes a polished product demonstration and
evidence from real usage, not only feature claims.

## Scope rule

New work enters V1 only if it directly improves:

1. completing the builder;
2. receiving a credible plan;
3. understanding and editing the plan;
4. saving or sharing it;
5. measuring whether the plan was useful.

Everything else goes to the post-V1 backlog.

