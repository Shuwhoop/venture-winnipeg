# Venture documentation

The top level of `docs/` contains material that should remain current:

- `ARCHITECTURE.md` — system boundaries and integrations
- `BUILD_PLAN.md` — product delivery plan
- `DECISIONS.md` — durable technical decisions
- `REPOSITORY_GUIDE.md` — where new code belongs
- `TECHNICAL_DEBT.md` — verified issues and cleanup order
- `V1_PRODUCT_BRIEF.md` — product promise, scope, demo, and pitch position
- `V1_EXECUTION_PLAN.md` — ordered work and phase exit conditions
- `guides/` — operational setup instructions
- `beta/` — current beta plan, invite copy, and tester tracker
- `reviews/` — review findings that still need follow-up

`archive/feature-notes/` contains historical implementation notes. They are
kept for context, but they are not the source of truth for current behaviour.
The running code, migrations, tests, and current guides take precedence.

Do not add release-specific README files to the repository root. Update a
current guide or place historical notes in the archive.

