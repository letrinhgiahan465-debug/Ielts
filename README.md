# Shino IELTS (foundation)

A personal IELTS Academic practice site for all four skills, target band 8.0,
with an IPA pronunciation module. It started as a copy of the Shino Chinese
Academy app; the Chinese curriculum, lessons, vocabulary content, skills and
mock exams were removed, and the shared parts (auth, invites, roles, admin
audit, XP/streaks/quests/achievements, design system) were kept and adapted.

Plan, architecture and design (approved by Enya, 15 Dec 2026):
- Plan: https://claude.ai/artifact/M5GySCUseexTRPZoKxucqH
- Architecture: https://claude.ai/artifact/FHPWqZU45aXFyaHW7yMPsG
- Design: https://claude.ai/artifact/TPEFzUv5MnhtCEuJABuyxo

Do not deploy or create accounts without Enya.

## What works now

| Area | Where |
| --- | --- |
| Sign-up (invite only), login, password reset, logout | `src/app/(auth)`, `src/server/auth`, `src/app/auth/callback` |
| Route guard (signed-out users go to `/login`) | `src/proxy.ts`, `src/domain/auth/redirect.ts` |
| Onboarding: module, target band, current band, exam date, daily minutes | `src/app/onboarding`, `src/server/learner/actions.ts` |
| Dashboard and profile (real data, Earl the teacup mascot) | `src/app/(learner)`, `src/server/learner/context.ts` |
| XP, streaks, quests, achievements, analytics | `/progress`, `src/domain/progress`, `src/server/progress` |
| Admin: users, roles, invite codes, audit log | `/admin`, `src/features/admin`, `src/server/admin` |
| Terms and privacy | `/legal` |
| Database (RLS, functions) | `supabase/migrations` |

Not built yet (shown as "Opening soon" on the dashboard): listening, reading,
writing with AI feedback, speaking with Azure pronunciation assessment, IPA
module, vocabulary review, mock tests. Practice content will be original and
labelled as such; it is not official IELTS material.

## Run it on your computer

You need Node.js 22+ and pnpm (`npm install -g pnpm`), plus a Supabase project.
Without Supabase the public pages work but every signed-in page sends you to
the login screen.

1. `cp .env.example .env.local` and fill in the values from Supabase.
2. `pnpm install`
3. `pnpm dev`, then open http://localhost:3000

## Tests

| Command | What it checks | Needs |
| --- | --- | --- |
| `pnpm typecheck` | Strict TypeScript | nothing |
| `pnpm test` | Unit tests (XP, streaks, quests, achievements, goals, auth redirects, admin validation) | nothing |
| `pnpm test:pglite` | Database tests (XP ledger, events, RLS, profile bands) | local Postgres |
| `pnpm test:db` | SQL tests (invites, roles) | local Postgres |
| `pnpm build` | Production build | nothing |

```bash
PROGRESS_TEST_PG="postgres://postgres@localhost/postgres?host=/tmp/pg&port=54329" pnpm test:pglite
PGHOST=/tmp/pg PGPORT=54329 pnpm test:db
```

The shims in `tests/support/db/` and `supabase/tests/support/` imitate Supabase
roles and `auth.users` on plain Postgres. Never run them against Supabase.
