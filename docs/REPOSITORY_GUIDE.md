# Repository guide

This guide keeps Venture understandable as the product changes.

## Placement rules

- Put route entry points, loading/error boundaries, and route-only styles in
  `app/<route>/`.
- Put a component in `components/` only when more than one route uses it.
- Put business rules and data transformations in `lib/`, not inside JSX.
- Keep provider clients behind a focused module in `lib/`.
- Add database changes as new ordered migrations. Never rewrite an applied
  migration.
- Keep reusable operational tooling in `scripts/`. One-time AI patch,
  installer, and string-check scripts belong in Git history, not the active
  tree.
- Keep current documentation in `docs/`; move superseded feature notes to
  `docs/archive/feature-notes/`.

## Feature shape

For a large feature, prefer a feature folder with a small route entry point:

```text
app/build-outing/
  page.tsx
  components/
  hooks/
  build-outing.module.css

lib/outings/
  generate.ts
  schedule.ts
  types.ts
```

The route should coordinate the feature. It should not contain every UI state,
algorithm, API shape, and visual rule in one file.

## Definition of clean

A change is ready when:

1. `npm run check` completes successfully.
2. No generated backups or patch-specific README files are committed.
3. New shared code has a clear owner and import path.
4. Dead code is removed rather than left beside its replacement.
5. Documentation describes the current system, not the steps an earlier patch
   used to create it.

