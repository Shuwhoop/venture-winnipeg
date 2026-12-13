# Model Card: `route-score-v2`

Live from 2026-12-13 (PR #126). Replaces [`route-score-v1`](model_card_route_score_v1.md).
Same model type, purpose, inputs, outputs, metrics and responsible-use
principles as v1; only the stop choice changed. Code:
`lib/outings/stop-planner.ts`.

## What changed from v1

1. **Near-ties vary outside "Surprise me".** v1 always took the top stop, so
   the same choices gave the same outing. v2 picks at random among stops
   within 4 points of the best (`NEAR_TIE_MARGIN`). One more matched interest
   (+6) still always wins.
2. **Repeat types lose points.** A stop that shares a category or place type
   with a stop already in the plan loses 8 points (`REPEAT_TYPE_PENALTY`).
   A must-include match (+12) still beats it, so a repeat only happens when
   it is clearly the better fit.

Unchanged: hard filters (verified, open in the window, budget, travel time,
alcohol-free, avoid terms), scoring, stop order, and surprise mode's
weighted pick from the top 5.

## What to compare against v1

Group by `recommendationVersion`:

- **category diversity** should rise (fewer repeat types per plan)
- **save and share rates** should hold or rise; a drop means variety is
  costing quality
- **stop-replacement frequency** should hold or fall
- **complete / partial / empty rates** should not change (filters are the same)

## Known limits

- Swapping or replacing a stop still favours the same category as the stop
  being replaced (on purpose). Adding a stop no longer favours its
  neighbour's category and uses the same repeat-type penalty (2026-12-13).
- Randomness means two identical requests can differ, so compare rates over
  many plans, not single outings.
- Early beta samples are small; treat differences as hints, not proof.
