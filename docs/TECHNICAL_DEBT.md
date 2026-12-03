# Verified technical debt

Last reviewed: 2026-12-01.

The production build and existing automated tests pass. The items below are
the highest-value cleanup targets; they should be handled in focused changes,
not mixed into visual feature work.

## 1. Split the largest feature files

These files currently combine too many responsibilities:

- `app/build-outing/results/page.tsx` — about 114 KB
- `app/api/outings/generate/route.ts` — about 52 KB after extracting the
  shared draft, scheduling, budget, and travel rules
- `app/admin/listings/[entityType]/[id]/listing-editor-form.tsx` — about 50 KB
- `components/profile/profile-pages.tsx` — about 53 KB

Extract types, pure calculations, hooks, and focused UI sections first. Keep
behaviour unchanged and verify each extraction independently.

The builder route is now about 30 KB and delegates its nine screens to focused
step components. The next public-journey extraction target is the results page.

## 2. Consolidate global styling

`app/globals.css` is about 170 KB and six additional global style sheets are
loaded in a fixed override order from `app/styles/`. This makes regressions
hard to trace because later files can silently override earlier decisions.

The safe path is to move route-specific rules into CSS modules, define one
token layer, and remove each override sheet only after visual comparison of
the affected routes.

## 3. Refactor React effect state hydration

The current lint run reports existing `react-hooks/set-state-in-effect`
warnings in client components that hydrate browser storage, respond to route
changes, or start client-side loads. The rule remains visible as a warning so
new work can be checked without hiding the debt.

Refactor one feature at a time using lazy state initializers, derived state,
external-store subscriptions, or event callbacks as appropriate. Do not apply
an automatic rewrite across all components.

## 4. Expand behavioural tests

The repository currently has six automated request-validation tests but many
public, admin, newsletter, profile, saved-item, and outing routes. Add tests in
this order:

1. outing generation and mutation invariants;
2. admin authorization and write protection;
3. newsletter consent, confirmation, and unsubscribe;
4. saved/profile persistence;
5. one end-to-end public discovery path.

## 5. Reduce duplicate presentation paths

Some features still have both global class rules and CSS-module
implementations. When changing a screen, identify which path actually renders,
remove the unused presentation path, and then update the surviving one.

