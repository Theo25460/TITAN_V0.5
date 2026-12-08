-- B3 — read-only audit: does each profile's progression match its credited sessions?
-- Run with a read-only role (or inside BEGIN READ ONLY; ... ROLLBACK). It writes nothing and returns counts only:
-- no identifier, no e-mail, no personal value leaves the database.
-- cum_xp = sum of level requirements below the current level + xp inside the level (profiles.xp is NOT a total).
-- credited = XP of training_logs whose reward is not held/cancelled.
-- profiles.total_xp / total_sessions are legacy (written only by the closed submit_activity); they are reported
-- separately and must not be used as a counter.
begin read only;
with prof as (
  select p.id, u.created_at, p.total_xp, p.total_sessions,
    (select coalesce(sum(public.titan_level_requirement(i)), 0)
       from generate_series(1, greatest(1, coalesce(p.level, 1)) - 1) i) + greatest(0, coalesce(p.xp, 0)) as cum_xp
  from public.profiles p join auth.users u on u.id = p.id
), logs as (
  select l.user_id,
    sum(case when h.status is null or h.status = 'released' then l.xp else 0 end) as credited,
    sum(case when h.status = 'held' then l.xp else 0 end) as held,
    count(*) as n
  from public.training_logs l left join private.titan_reward_holds h on h.log_id = l.id
  group by l.user_id
)
select case when pr.created_at >= '2026-10-06' then 'created after v300' else 'created before v300 (legacy curve)' end as cohort,
  count(*) as accounts,
  count(*) filter (where coalesce(lg.n, 0) > 0) as with_sessions,
  count(*) filter (where coalesce(lg.credited, 0) = pr.cum_xp) as consistent,
  count(*) filter (where coalesce(lg.credited, 0) > pr.cum_xp) as journal_above_profile,
  count(*) filter (where coalesce(lg.credited, 0) < pr.cum_xp) as profile_above_journal,
  coalesce(sum(lg.held), 0) as xp_still_held,
  count(*) filter (where coalesce(pr.total_sessions, 0) <> coalesce(lg.n, 0)) as legacy_total_sessions_stale,
  count(*) filter (where coalesce(pr.total_xp, 0) <> pr.cum_xp) as legacy_total_xp_stale
from prof pr left join logs lg on lg.user_id = pr.id
group by 1 order by 1;
rollback;
