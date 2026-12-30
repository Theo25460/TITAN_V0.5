-- Undoes the package release-v2-43 (the village; migration 20270105370100). NEVER without the written approval of the owner, like a migration.
-- Before: close the flag « screens.village ». The village then leaves the Aventure tab.
-- Lost: the dates of convalescence, erased on purpose: without the package nobody could erase their own any more. A village at rest stays at rest.
--   So are the English and the German of the announcements; their French stays. Nothing else. The coins given or spent in the village stay as they are in the credits of each account: there is no other balance.
-- Kept: the villages, their journal, what has been seen, the letters and pages received and the memories hidden, and the Monday of the coins, which no application can read any more. The account erased takes them away;
--   the account export does not list them meanwhile. Applied again, everybody finds their village where they left it.
-- Undo first: v2-44. Without the village, nothing would pay the active days any more.
-- How: this file alone, in one call. It is one transaction: refused, it changes nothing. Afterwards the package can be applied again;
--   supabase/release-v2-43/00-check-before.sql says ok = true once every later package is undone too.
-- The lines that start with --ERASE also delete these villages. Only the owner decides that.
-- Replayed by tools/db/rollback/run.sh.

begin;
set local lock_timeout = '5s';

do $titan_guard$ declare r record; mine oid[] := array[]::oid[]; begin
  if not exists (select 1 from supabase_migrations.schema_migrations where version = '20270105370100') then raise exception 'NOT_APPLIED: release-v2-43 is not in the registry'; end if;
  if to_regprocedure('private.titan_village_replaces_credits_v1()') is not null then raise exception 'LATER_USE: release-v2-44 leaves the coins to the village: undo its package first'; end if;
  for r in select v.f, v.body, p.oid, md5(p.prosrc) as now from (values
    ('private.titan_export_extras_before_village_v1(uuid)', 'bf2c45b6b9f4a0603398910e65f7a604'),
    ('private.titan_export_extras_v1(uuid)', 'f565fe41270163a196751e1c50fe7bd0'),
    ('private.titan_village_advance(jsonb,jsonb,jsonb,date)', '4f07565a31b77cb50a93eba0ce24b81c'),
    ('private.titan_village_apply(jsonb,jsonb,jsonb)', 'b1a102b579fe020340419213f04c6aa2'),
    ('private.titan_village_damage(jsonb,jsonb)', '6fa43daf388e0756643de1cd33090e74'),
    ('private.titan_village_date_guard()', 'd8becef0348ba96a9eb3104d53bbbcd2'),
    ('private.titan_village_days(jsonb)', 'db5d08c447e9298d3e8c62ccc186c6fe'),
    ('private.titan_village_draw(bigint,integer)', '4be3dd255fea5ea2c4d4f745d4275e17'),
    ('private.titan_village_enter()', '89258fb73c815286c70f5c2a8d521f20'),
    ('private.titan_village_event_guard()', '3f49f9984796e75ab10677ea66557e2e'),
    ('private.titan_village_first(jsonb)', 'cf5fee0ee5f7634d41356fbc7a644971'),
    ('private.titan_village_hinder(jsonb,jsonb,text,date,jsonb)', '7492977b12efed2968e4ec335c5c5ca3'),
    ('private.titan_village_image(jsonb)', '6533ac97d7bafe4308527a968a31c2f0'),
    ('private.titan_village_kept(jsonb,jsonb,date)', 'b8c66a10091c3ef2f40fb7b540c28a5b'),
    ('private.titan_village_later(jsonb,jsonb,text)', 'b71709b77f2dafeef595c641c2bfbfa6'),
    ('private.titan_village_level(jsonb,text)', '05b5bb99da2f3ba165e1f174b6107ee9'),
    ('private.titan_village_may(jsonb,jsonb,text)', '9505c5e575ed45373b1947766ca54f13'),
    ('private.titan_village_meet(jsonb,jsonb)', '9183679a870e7c7b9e1e19141f161647'),
    ('private.titan_village_memory_view(uuid)', 'd866eb92083d7468d6e8ee6cadbbbfc3'),
    ('private.titan_village_mend(jsonb,jsonb,text)', '0fd280c2733e7371f6670322596ed860'),
    ('private.titan_village_moment(jsonb,jsonb,date)', 'd104325c44051962bc9b8b9c255844e1'),
    ('private.titan_village_monday(date)', 'a8ea80e9f46a80e6e9ab6b7aaafec501'),
    ('private.titan_village_mul(bigint,bigint)', '189682c032d09f7691efaa91906dec10'),
    ('private.titan_village_open(jsonb,jsonb,jsonb)', '35e727e620e9ecd739a6f9e5739f9157'),
    ('private.titan_village_refuse(text)', 'aa9fe7e21fb228a5cad99cc25e40ae78'),
    ('private.titan_village_repair(jsonb,jsonb,text)', '3e0f71ec1d0f983737b8a04d8f786531'),
    ('private.titan_village_round(double precision)', '88c9a9300184d654384fbeec20480a9d'),
    ('private.titan_village_sessions(uuid,date)', '80ea1da235c40025ababe30ed115350b'),
    ('private.titan_village_step(jsonb,jsonb,jsonb)', '85f1be1ed83756b09b2373ccc984b40e'),
    ('private.titan_village_turn(uuid,date,date,integer)', '5b9515787687985ba7dd3b83c33e06c6'),
    ('private.titan_village_unpaid(jsonb,date)', '67cb1cab676c42920883e228094be966'),
    ('private.titan_village_view(uuid,jsonb)', 'b72dece0246981aa72f4b865466cc947'),
    ('private.titan_village_wait(jsonb,jsonb,jsonb)', '90ca7a112a5b08fb59398de3702d0ad9'),
    ('private.titan_village_watch(jsonb,jsonb,date)', '87efb430b2a9bbd72f5b97f085711ef7'),
    ('private.titan_village_wave(jsonb,jsonb,jsonb)', 'bfeb4eeaab5bc7e5522170c1d5a758cc'),
    ('private.titan_village_weeks(jsonb)', '3859e5bafd7b82e89f5f5afac552557f'),
    ('private.titan_village_write(uuid,text,uuid,jsonb,jsonb,jsonb,integer)', 'da02a4fb28d398785a9a84549930aa50'),
    ('public.titan_convalescence_v1(boolean)', 'a5028b1f9133f34616e8d6c57ecd34ff'),
    ('public.titan_village_act_v1(uuid,jsonb,date)', '6a32756c94649c4d31c1f7a356baa433'),
    ('public.titan_village_journal_v1(integer,integer)', '3f5e71026c7627f64dda9ffb99499584'),
    ('public.titan_village_memory_v1(jsonb)', '387e560aa89e6e3b5c267f9e42813053'),
    ('public.titan_village_seen_v1(jsonb)', '82686fb4241ba9ced0acc2b75ae486fa'),
    ('public.titan_village_v1(date,integer)', 'ea9aaff03dbc1b83dfc04deee1443777')
  ) as v(f, body) left join pg_catalog.pg_proc p on p.oid = to_regprocedure(v.f) loop
    if r.now is distinct from r.body then raise exception 'LATER_VERSION: % is not as release-v2-43 left it (md5 %): undo the later package first', r.f, coalesce(r.now, 'missing'); end if;
    mine := mine || r.oid;
  end loop;
  select p.oid::regprocedure::text as f into r from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'private') and p.prosrc ~ '\m(titan_convalescence_v1|titan_export_extras_before_village_v1|titan_village_act_v1|titan_village_advance|titan_village_apply|titan_village_damage|titan_village_date_guard|titan_village_days|titan_village_draw|titan_village_enter|titan_village_event_guard|titan_village_first|titan_village_hinder|titan_village_image|titan_village_journal_v1|titan_village_kept|titan_village_later|titan_village_level|titan_village_may|titan_village_meet|titan_village_memory_v1|titan_village_memory_view|titan_village_mend|titan_village_moment|titan_village_monday|titan_village_mul|titan_village_open|titan_village_refuse|titan_village_repair|titan_village_round|titan_village_seen_v1|titan_village_sessions|titan_village_step|titan_village_turn|titan_village_unpaid|titan_village_v1|titan_village_view|titan_village_wait|titan_village_watch|titan_village_wave|titan_village_weeks|titan_village_write|convalescence|village_rules|village_settings|village_state|village_events|village_memory)\M'
      and p.oid <> all (mine)
    limit 1;
  if found then raise exception 'LATER_USE: % uses what release-v2-43 brought: undo its package first', r.f; end if;
end $titan_guard$;

drop function public.titan_convalescence_v1(boolean), public.titan_village_act_v1(uuid,jsonb,date), public.titan_village_journal_v1(integer,integer), public.titan_village_memory_v1(jsonb), public.titan_village_seen_v1(jsonb), public.titan_village_v1(date,integer);
drop function private.titan_export_extras_v1(uuid);
alter function private.titan_export_extras_before_village_v1(uuid) rename to titan_export_extras_v1;
drop trigger village_events_final on private.village_events;
drop trigger village_settings_date on private.village_settings;
drop function private.titan_village_advance(jsonb,jsonb,jsonb,date),
  private.titan_village_apply(jsonb,jsonb,jsonb),
  private.titan_village_damage(jsonb,jsonb),
  private.titan_village_date_guard(),
  private.titan_village_days(jsonb),
  private.titan_village_draw(bigint,integer),
  private.titan_village_enter(),
  private.titan_village_event_guard(),
  private.titan_village_first(jsonb),
  private.titan_village_hinder(jsonb,jsonb,text,date,jsonb),
  private.titan_village_image(jsonb),
  private.titan_village_kept(jsonb,jsonb,date),
  private.titan_village_later(jsonb,jsonb,text),
  private.titan_village_level(jsonb,text),
  private.titan_village_may(jsonb,jsonb,text),
  private.titan_village_meet(jsonb,jsonb),
  private.titan_village_memory_view(uuid),
  private.titan_village_mend(jsonb,jsonb,text),
  private.titan_village_moment(jsonb,jsonb,date),
  private.titan_village_monday(date),
  private.titan_village_mul(bigint,bigint),
  private.titan_village_open(jsonb,jsonb,jsonb),
  private.titan_village_refuse(text),
  private.titan_village_repair(jsonb,jsonb,text),
  private.titan_village_round(double precision),
  private.titan_village_sessions(uuid,date),
  private.titan_village_step(jsonb,jsonb,jsonb),
  private.titan_village_turn(uuid,date,date,integer),
  private.titan_village_unpaid(jsonb,date),
  private.titan_village_view(uuid,jsonb),
  private.titan_village_wait(jsonb,jsonb,jsonb),
  private.titan_village_watch(jsonb,jsonb,date),
  private.titan_village_wave(jsonb,jsonb,jsonb),
  private.titan_village_weeks(jsonb),
  private.titan_village_write(uuid,text,uuid,jsonb,jsonb,jsonb,integer);
drop table private.convalescence;
alter table public.announcements drop column translations; -- its shape check leaves with it
--ERASE drop table private.village_memory, private.village_events, private.village_state, private.village_settings, private.village_rules;

delete from supabase_migrations.schema_migrations where version in ('20270105370100');
notify pgrst, 'reload schema';
commit;
