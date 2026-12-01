# Venture by Boogie Bangers

Venture is a mobile-first Winnipeg discovery product for trustworthy places,
events, and complete outings. The application is in private beta.

## Quick start

Requirements: Node.js 24, npm, and a Supabase project.

```bash
npm ci
cp .env.example .env.local
npm run dev
```

Open `http://localhost:3000`. Keep secrets in `.env.local`; never commit them.

## Quality checks

```bash
npm run check
```

The command runs linting, TypeScript, the automated tests, and a production
build. Existing React effect warnings are tracked in
[`docs/TECHNICAL_DEBT.md`](docs/TECHNICAL_DEBT.md).

## Repository map

| Path | Purpose |
| --- | --- |
| `app/` | Next.js routes, route-local components, and route styles |
| `components/` | Shared UI used by more than one route |
| `lib/` | Domain logic, data access, integrations, and shared types |
| `supabase/` | Database configuration and ordered migrations |
| `tests/` | Automated tests |
| `scripts/` | Reusable data and setup utilities |
| `docs/` | Current architecture, guides, decisions, and archived feature notes |
| `data-science/` | Separate analysis workspace and notebooks |

Start with [the repository guide](docs/REPOSITORY_GUIDE.md) before adding or
moving code. Current risks and recommended cleanup order live in
[`docs/TECHNICAL_DEBT.md`](docs/TECHNICAL_DEBT.md).
The active product direction is defined in
[`docs/V1_PRODUCT_BRIEF.md`](docs/V1_PRODUCT_BRIEF.md).

## Optional local stack

The Docker setup runs Venture with local Supabase services:

```bash
npx supabase start
cd docker
docker compose up --build -d
```

Useful local endpoints:

| Service | URL |
| --- | --- |
| Venture | http://localhost:3000 |
| Supabase Studio | http://127.0.0.1:54323 |
| Mailpit | http://127.0.0.1:54324 |
| Supabase health | http://localhost:3000/api/health/supabase |

Stop the stack with `docker compose down`, then `npx supabase stop`.

## Production cautions

- Keep service-role credentials server-only.
- Use licensed map tiles; do not use public OpenStreetMap tile servers as a
  production backend.
- Keep high-risk business edits behind review.
- Verify newsletter consent, unsubscribe, sender-domain, and postal-address
  configuration before inviting public subscribers.
- Review any third-party place-data implementation against the provider's
  current terms before enabling it.
