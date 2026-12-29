-- Undoes the package release-v2-38 (mission F15; migration 20270105320100). NEVER without the written approval of the owner, like a migration.
-- Before: close the flag « screens.cairn ». The cairn then leaves every screen by itself.
-- Lost: nothing.
-- Kept: the cairns of the last four months: sports, measures, words, days, and the figures people were showing to somebody. No application reads them
--   any more, the usual cleaning still takes those lines after four months (the cairn keeps its number of stones), and an erased account takes its lines away. The account export does not list
--   them meanwhile. A departure or a block of that time takes back what was shown when the package is applied again, before anybody can read it.
-- Undo first: v2-44, v2-43, v2-42. Refused as long as one of them is applied.
-- How: this file alone, in one call. It is one transaction: refused, it changes nothing. Afterwards the package can be applied again;
--   supabase/release-v2-38/00-check-before.sql says ok = true once every later package is undone too.
-- The lines that start with --ERASE also delete these cairns. Only the owner decides that.
-- Replayed by tools/db/rollback/run.sh.

begin;
set local lock_timeout = '5s';

do $titan_guard$ declare r record; mine oid[] := array[]::oid[]; begin
  if not exists (select 1 from supabase_migrations.schema_migrations where version = '20270105320100') then raise exception 'NOT_APPLIED: release-v2-38 is not in the registry'; end if;
  for r in select v.f, v.body, p.oid, md5(p.prosrc) as now from (values
    ('private.titan_cairn_blocked()', 'a72713bb1912500519a93e967ad77b80'),
    ('private.titan_cairn_crew(uuid)', '8d7777bf420f908dba25541f5c2ee913'),
    ('private.titan_cairn_group_left()', '2386cb419442f8caac082e7fa532aacd'),
    ('private.titan_cairn_of(uuid)', 'c998d5d232c58207b6e95e2321df423b'),
    ('private.titan_cairn_part(uuid,uuid)', '4edc6a059cbf4c64e5f67d8c99003912'),
    ('private.titan_cairn_stones_kept()', 'aa29a1dd02b8f93ac73a9c42503b0ee5'),
    ('private.titan_cairn_uid(boolean)', 'ab1c95706be42fa5feeced4a22cc9535'),
    ('private.titan_cairn_unshown()', 'a313d9dc6eee3011cdedd7f57b1a2a18'),
    ('private.titan_cairn_view(uuid)', '98b95490af9c1f388f301f9d63a870aa'),
    ('private.titan_export_extras_before_cairn_v1(uuid)', 'cf82f20f4bd275474d404cad52a03ac4'),
    ('private.titan_export_extras_v1(uuid)', '5bda6b55ed52547e4b0c67ef2e4ea876'),
    ('public.titan_cairn_act_v1(text,jsonb)', 'e96d14fea6b73d33a89d64ca7dc6a14d'),
    ('public.titan_cairn_note_v1(jsonb)', 'a05d574ca922946bc770bab2f5bc4907'),
    ('public.titan_cairn_v1()', 'd1d7f9b4b963d062e9e7a982921e5aef')
  ) as v(f, body) left join pg_catalog.pg_proc p on p.oid = to_regprocedure(v.f) loop
    if r.now is distinct from r.body then raise exception 'LATER_VERSION: % is not as release-v2-38 left it (md5 %): undo the later package first', r.f, coalesce(r.now, 'missing'); end if;
    mine := mine || r.oid;
  end loop;
  select p.oid::regprocedure::text as f into r from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'private') and p.prosrc ~ '\m(titan_cairns|titan_cairn_members|titan_cairn_stones|titan_cairn_shares|titan_cairn_v1|titan_cairn_act_v1|titan_cairn_note_v1|titan_cairn_uid|titan_cairn_crew|titan_cairn_of|titan_cairn_view|titan_cairn_part|titan_export_extras_before_cairn_v1)\M'
      and p.oid <> all (mine)
    limit 1;
  if found then raise exception 'LATER_USE: % uses what release-v2-38 brought: undo its package first', r.f; end if;
end $titan_guard$;

drop function public.titan_cairn_v1(), public.titan_cairn_act_v1(text, jsonb), public.titan_cairn_note_v1(jsonb);
drop trigger titan_cairn_group_left on public.guild_members;
drop trigger titan_cairn_blocked on public.titan_user_blocks;
drop trigger titan_cairn_unshown on private.titan_cairn_shares;
drop trigger titan_cairn_stones_kept on private.titan_cairn_stones;
drop function private.titan_export_extras_v1(uuid);
alter function private.titan_export_extras_before_cairn_v1(uuid) rename to titan_export_extras_v1;
drop function private.titan_cairn_view(uuid), private.titan_cairn_of(uuid), private.titan_cairn_crew(uuid), private.titan_cairn_uid(boolean), private.titan_cairn_group_left(), private.titan_cairn_blocked(),
  private.titan_cairn_part(uuid, uuid), private.titan_cairn_unshown(), private.titan_cairn_stones_kept();

--ERASE delete from private.titan_retention_rules where id = 'cairns';
--ERASE drop table private.titan_cairn_shares, private.titan_cairn_stones, private.titan_cairn_members, private.titan_cairns;

delete from supabase_migrations.schema_migrations where version in ('20270105320100');
notify pgrst, 'reload schema';
commit;
