# Undoing a package

One file for each package that production does not have yet: `v2-XX.sql` undoes `supabase/release-v2-XX`. Like a migration, it is run on production
only with the written approval of the owner, alone, in one call.

- Its first lines say which flag to close first, what is lost, what is kept.
- It is one transaction with a guard. `NOT_APPLIED`: the package is not in the registry. `LATER_VERSION`, `LATER_USE`: a later package changed or uses
  what this one brought; undo that one first. Refused, it changes nothing.
- It takes the package out of the registry (`supabase_migrations.schema_migrations`), or the package could never be applied again.
- What athletes wrote stays in its tables, which no application reads any more, and is found again when the package comes back. A line that starts with
  `--ERASE` removes it: only the owner decides that.
- **Never replay an older migration file instead.** It also carries older versions of other functions: the routes file would take the templates and
  the exercises out of the account export, the club agenda file would bring back an older news feed.

## Proof

`bash tools/db/rollback/run.sh` (three minutes, local Postgres only, job « rollback » of `ci.yml`) applies every package as the owner would, lets
fictitious people write something in each (`fill.sql`), undoes them the last first, applies them again, then tries each one alone and with its
`--ERASE` lines. `cron.sql` imitates the scheduled tasks, `rows.sql` gives a fingerprint of every table. `tests/rollback.test.mjs` holds the rest.

It ends with a question that has nothing to do with undoing, because this is the only database where people have used everything: `identity.sql` writes
one person in every column that can hold somebody, erases the account by each of the two ways, then looks for the id, the name and the e-mail in every
table. A new table is covered the day it is created. If it says « is still in », the new column needs a key to the account (`on delete cascade` or
`set null`) or a line in the erasure; if it says « could not be tried », teach `rollback_test.made_up` a value the table accepts.

## A new package

1. Write `v2-XX.sql` on the model of a neighbour. The functions of before come from a database that stops just before the package
   (`pg_get_functiondef`), never from an older file. The guard lists the functions the package created or replaced with `md5(prosrc)`.
2. Add to `fill.sql` what people write with it and, in `undone`, the tables that must keep it; to `announced` in `run.sh`, the tables whose rows change.
3. In the migration, one line: `-- Rollback: tools/db/rollback/v2-XX.sql…`. In `docs/human-design-iii/PUBLICATION.md`, one line of « Retirer un paquet ».

A package once applied is `applied` in `v2-canonical.mjs`: keep its file as long as undoing it is an option, then remove it with its line here.
