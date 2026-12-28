# Local migration bench

`tools/db/test-migrations.sh` builds a throwaway Postgres 16 database from the **production
structure snapshot** in `tools/db/baseline/` (tables, constraints, indexes, functions, triggers,
RLS policies and grants, read-only from `pg_catalog` on 2026-10-05, **no user data**), replays the
pending migrations from `supabase/migrations/` and runs `sql/tests/300_*.sql`.

```bash
pnpm run test:db            # pending migrations from 20261005150000
tools/db/test-migrations.sh 20261005200000   # replay from a given version
```

- `supabase-shim.sql` stands in for the pieces of Supabase the migrations rely on: API roles,
  `auth.users` and `auth.uid()/role()/jwt()` reading `request.jwt.claims`.
- `baseline/06-reference-data.sql` holds catalogue rows only (adventure worlds, sports).
- Refresh the snapshot after each production deploy: rerun the catalogue queries documented in
  `docs/DEPLOYMENT.md` and extract them with `extract-mcp-result.py`.

This bench never connects to the real project. A green run is required before applying a
migration to production.

## Production's place in the sequence

- `production-head.txt` (`20261122090000`) is where the V2 plan of `v2-canonical.mjs` starts: every `supabase/release-v2-*` package is generated
  from it. It is not today's head.
- `REGISTRY` in `v2-canonical.mjs` is what the owner reads in production's registry: 177 migrations, head `20261209180000` (packages `v2-01` to
  `v2-09b`, applied on 9 December 2026). A package marked `applied` is never edited, renamed nor replayed.
- After a package is applied: add `applied` to it, move `REGISTRY`, then `node tools/db/v2-canonical.mjs build`.
- A new or changed migration: `tools/db/measure-v2-fingerprints.sh`, then `node tools/db/v2-canonical.mjs build`.
- `rollback/v2-XX.sql` undoes a package not applied yet; `rollback/run.sh` replays them all, there and back (`rollback/README.md`).
- `test-proposed.sh` tries a file laid in `supabase/proposed/` twice in a row without entering it in the plan (the folder is empty since
  25 December 2026: its eight files are the package `v2-09b`).
- `test-at.sh "2026-12-27 23:30:00"` runs the same tests with the clock of Postgres set to that UTC time, for a test that is red at certain
  hours only (it needs `libfaketime`).
