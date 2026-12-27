-- Mission F4 (26 December 2026) — an account can always be erased, even after a relay. NOT APPLIED: owner's approval required.
--
-- Before: the internal triggers of the foreign keys fire in the order of their names, which hold the number of the object as a text:
-- « …_a_100001 » comes before « …_a_18000 ». In a database that has created more than 100,000 objects, erasing an account first cleared
-- titan_cordee_relays.confirmed_by, asked for a check of the whole line, then erased the sessions of the account, and the check found
-- confirmed_log pointing at a session that no longer existed: the erasure was refused. It takes an account that held a relay AND confirmed it
-- (two keys of one line towards one account); sql/tests/300_cordee_relay.sql met it now and then for the same reason.
-- Now: the two keys towards the sessions are checked at the end of the transaction, once every key of the line has been cleared, in both
-- orders. Same rule as titan_cordee_suites.started_id (20261130104300). What the keys do when a session is erased does not change.
--
-- No row, function or right changes. Idempotent. The caller owns the transaction: never BEGIN/COMMIT here.
-- Rollback: tools/db/rollback/v2-23.sql, for the whole package (what is lost, what is kept, replayed by tools/db/rollback/run.sh).

alter table private.titan_cordee_relays alter constraint titan_cordee_relays_opened_log_fkey deferrable initially deferred;
alter table private.titan_cordee_relays alter constraint titan_cordee_relays_confirmed_log_fkey deferrable initially deferred;
