-- Undoes the package release-v2-41 (mission F19; migration 20270105350100). NEVER without the written approval of the owner, like a migration.
-- Before: close the flag « screens.deux_histoires ». The versions of the others then leave the Atlas by themselves; everybody keeps their own story.
-- Lost: nothing.
-- Kept: who agreed to show their choices to their group, and the words of the last four months. No application reads them any more, the usual cleaning
--   still deletes the words after four months, and an erased account takes everything away. The account export does not list them meanwhile. A
--   departure or a block of that time takes back what it should when the package is applied again, before anybody can read it.
-- Undo first: nothing.
-- How: this file alone, in one call. It is one transaction: refused, it changes nothing. Afterwards the package can be applied again;
--   supabase/release-v2-41/00-check-before.sql says ok = true once every later package is undone too.
-- The lines that start with --ERASE also delete these agreements and these words. Only the owner decides that.
-- Replayed by tools/db/rollback/run.sh.

begin;
set local lock_timeout = '5s';

do $titan_guard$ declare r record; mine oid[] := array[]::oid[]; begin
  if not exists (select 1 from supabase_migrations.schema_migrations where version = '20270105350100') then raise exception 'NOT_APPLIED: release-v2-41 is not in the registry'; end if;
  for r in select v.f, v.body, p.oid, md5(p.prosrc) as now from (values
    ('private.titan_export_extras_before_story_v1(uuid)', 'ab9f7e247e6ccc5ddee9d6a454d36a21'),
    ('private.titan_export_extras_v1(uuid)', '8886759264772089c65444ae67228763'),
    ('private.titan_story_blocked()', 'f130bbef5a555ce17900bd76d44d56a6'),
    ('private.titan_story_choice(jsonb,jsonb,text)', '9c3ee4b51a3fa4c7c217828ae2e1b898'),
    ('private.titan_story_crew(uuid)', '1b4c7fbb61760253e44985b5e60d4111'),
    ('private.titan_story_forks(jsonb)', '97e1b57b3311a2c7719b521d08cddc69'),
    ('private.titan_story_group_left()', '50a0423dfef6b2e15afeb3f4c46dd628'),
    ('private.titan_story_met(uuid,uuid,uuid)', '09c5a8f6453cd273ff47d98f7d0ffd9d'),
    ('private.titan_story_open()', '3be4ef52b137f49b9db979c88d14d7e1'),
    ('private.titan_story_uid(boolean)', '32025e399c528014e9d89b9c15d17541'),
    ('private.titan_story_view(uuid,text)', '23a7cda7241b7991a0819f629f20ba95'),
    ('public.titan_story_show_v1(boolean,text)', '9b61596ea37a10d146f5982197f402a4'),
    ('public.titan_story_versions_v1(text)', 'dde7854ae38394b43ff3ebe94b34ec22'),
    ('public.titan_story_word_v1(text,text,uuid,text)', '6315443f241f9a160285e862004a2e4f')
  ) as v(f, body) left join pg_catalog.pg_proc p on p.oid = to_regprocedure(v.f) loop
    if r.now is distinct from r.body then raise exception 'LATER_VERSION: % is not as release-v2-41 left it (md5 %): undo the later package first', r.f, coalesce(r.now, 'missing'); end if;
    mine := mine || r.oid;
  end loop;
  select p.oid::regprocedure::text as f into r from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'private') and p.prosrc ~ '\m(titan_story_[a-z_0-9]+|titan_export_extras_before_story_v1)\M' and p.oid <> all (mine)
    limit 1;
  if found then raise exception 'LATER_USE: % uses what release-v2-41 brought: undo its package first', r.f; end if;
end $titan_guard$;

drop function public.titan_story_versions_v1(text), public.titan_story_show_v1(boolean, text), public.titan_story_word_v1(text, text, uuid, text);
drop trigger titan_story_group_left on public.guild_members;
drop trigger titan_story_blocked on public.titan_user_blocks;
drop function private.titan_export_extras_v1(uuid);
alter function private.titan_export_extras_before_story_v1(uuid) rename to titan_export_extras_v1;
drop function private.titan_story_view(uuid, text), private.titan_story_choice(jsonb, jsonb, text), private.titan_story_forks(jsonb), private.titan_story_met(uuid, uuid, uuid), private.titan_story_crew(uuid),
  private.titan_story_uid(boolean), private.titan_story_open(), private.titan_story_group_left(), private.titan_story_blocked();

--ERASE delete from private.titan_retention_rules where id = 'story_words';
--ERASE drop table private.titan_story_words, private.titan_story_shares;

delete from supabase_migrations.schema_migrations where version in ('20270105350100');
notify pgrst, 'reload schema';
commit;
