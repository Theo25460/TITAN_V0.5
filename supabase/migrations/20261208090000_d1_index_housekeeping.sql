-- NON APPLIQUÉE — accord explicite du propriétaire requis (D1)
--
-- D1 (8 December 2026) — database housekeeping measured read-only on production (pg_index, pg_stat_all_indexes, cron.job_run_details):
--   1. Five plain indexes duplicate another index on the same table with the same columns (each pair below has the same key, same
--      order, no predicate). Every write maintains both; plans can use either. The constraint-backed index (unique / primary key) is
--      kept; of two plain twins, the one the migrations create is kept:
--        public.titan_cache_reconciliation_reports  (user_id, created_at desc)  drop titan_cache_reconciliation_user_created_idx
--                                                                               keep titan_cache_reconciliation_reports_user_created_idx (20261116100000)
--        public.guild_members        (user_id)                   drop guild_members_user_idx           keep guild_members_user_id_key (unique)
--        public.titan_weekly_reward_usage (user_id, week_start)  drop titan_weekly_reward_usage_user_week_idx  keep titan_weekly_reward_usage_pkey
--        public.site_settings        (key)                       drop site_settings_key_idx            keep site_settings_key_key (unique)
--        public.contest_draws        (contest_key, draw_number)  drop contest_draws_key_idx            keep contest_draws_contest_key_draw_number_key (unique)
--      A query that used a dropped twin uses the kept one (same columns, same order): no plan loses an index.
--   2. Fifteen foreign keys that erase or clear rows when an account (auth.users) or a session (training_logs) is deleted have no
--      index on their column: each account erasure scans those tables. They are small today (0 to 14 rows); the index keeps the
--      erasure cost flat as they grow. Foreign keys to small reference tables (voies, worlds, factions, configs) are left as they are.
--   3. cron.job_run_details keeps every run since 17 December 2025 (7,732 rows, 2.5 MB on 8 December 2026, about 110 rows a day):
--      a weekly job keeps 30 days of run history.
-- No table, row, policy, grant or function of the application changes. Additive apart from the five drops; idempotent.
-- The caller owns the transaction: never BEGIN/COMMIT here. Indexes are created without CONCURRENTLY because the tables hold at
-- most a few hundred rows (a lock of milliseconds); on larger tables use CREATE INDEX CONCURRENTLY outside a transaction.
-- Application (only after the owner's explicit agreement): apply this file, then check with the postflight query at the end.
-- Rollback:
--   select cron.unschedule('titan_purge_cron_history');
--   create index if not exists titan_cache_reconciliation_user_created_idx on public.titan_cache_reconciliation_reports (user_id, created_at desc);
--   create index if not exists guild_members_user_idx on public.guild_members (user_id);
--   create index if not exists titan_weekly_reward_usage_user_week_idx on public.titan_weekly_reward_usage (user_id, week_start);
--   create index if not exists site_settings_key_idx on public.site_settings (key);
--   create index if not exists contest_draws_key_idx on public.contest_draws (contest_key, draw_number);
--   drop index if exists private.titan_d1_fk_effort_ledger_source, ... ;  -- the fifteen private.titan_d1_fk_* indexes of section 2

set local lock_timeout = '3s';

-- 1. Duplicate plain indexes (each drop only if its twin is present).
do $$
declare pair record;
begin
  for pair in select * from (values
    ('public.titan_cache_reconciliation_user_created_idx', 'public.titan_cache_reconciliation_reports_user_created_idx'),
    ('public.guild_members_user_idx', 'public.guild_members_user_id_key'),
    ('public.titan_weekly_reward_usage_user_week_idx', 'public.titan_weekly_reward_usage_pkey'),
    ('public.site_settings_key_idx', 'public.site_settings_key_key'),
    ('public.contest_draws_key_idx', 'public.contest_draws_contest_key_draw_number_key')) v(dropped, kept)
  loop
    if to_regclass(pair.dropped) is not null and to_regclass(pair.kept) is not null
       and (select indkey::text || indclass::text from pg_index where indexrelid = to_regclass(pair.dropped))
         = (select indkey::text || indclass::text from pg_index where indexrelid = to_regclass(pair.kept)) then
      execute format('drop index %s', pair.dropped);
    end if;
  end loop;
end $$;

-- 2. Foreign keys on the account and session erasure paths.
create index if not exists titan_d1_fk_effort_ledger_source on private.adventure_effort_ledger (source_id);
create index if not exists titan_d1_fk_buddies_ended_by on private.titan_buddies (ended_by);
create index if not exists titan_d1_fk_club_announcements_author on private.titan_club_announcements (author_id);
create index if not exists titan_d1_fk_club_bans_user on private.titan_club_bans (user_id);
create index if not exists titan_d1_fk_club_reports_handled_by on private.titan_club_reports (handled_by);
create index if not exists titan_d1_fk_club_trophies_awarded_by on private.titan_club_trophies (awarded_by);
create index if not exists titan_d1_fk_clubs_created_by on private.titan_clubs (created_by);
create index if not exists titan_d1_fk_coach_message_reports_reporter on private.titan_coach_message_reports (reporter_id);
create index if not exists titan_d1_fk_coach_messages_sender on private.titan_coach_messages (sender_id);
create index if not exists titan_d1_fk_common_quests_created_by on private.titan_common_quests (created_by);
create index if not exists titan_d1_fk_pioneers_granted_by on private.titan_pioneers (granted_by);
create index if not exists titan_d1_fk_polls_created_by on private.titan_polls (created_by);
create index if not exists titan_d1_fk_roadmap_items_created_by on private.titan_roadmap_items (created_by);
create index if not exists titan_d1_fk_seasons_created_by on private.titan_seasons (created_by);
create index if not exists titan_d1_fk_world_goals_created_by on private.titan_world_goals (created_by);

-- 3. Bounded pg_cron run history, where pg_cron exists (it does in production, not on the local bench).
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    if not exists (select 1 from cron.job where jobname = 'titan_purge_cron_history') then
      perform cron.schedule('titan_purge_cron_history', '41 4 * * 0',
        $job$delete from cron.job_run_details where end_time < now() - interval '30 days'$job$);
    end if;
  end if;
exception when others then
  raise notice 'titan_purge_cron_history not scheduled: %', sqlerrm;
end $$;

-- Postflight (read-only):
--   select array_agg(indexrelid::regclass) from pg_index where indrelid::regclass::text not like 'auth.%'
--     group by indrelid, indkey, indclass, coalesce(indexprs::text, ''), coalesce(indpred::text, '') having count(*) > 1;  -- expect 0 rows
--   select jobname, schedule from cron.job where jobname = 'titan_purge_cron_history';                                     -- expect 1 row
