-- Undoes supabase/migrations/20270105220100_coach_ultra.sql (mission N9, package v2-28). NOT to run without the owner's approval.
-- Order: close the four flags of the coach (« screens.coach_board », « coach_invites », « coach_series », « coach_reports »), undo first every later
-- package, then this file alone, in ONE transaction (psql --single-transaction). Everything stops at the first refusal, and nothing has changed.
-- Lost: the journal of the series (a series already sent can no longer be undone in one gesture), « C'est vu », the ready replies.
-- Kept: the links, their consents, every session sent by a series, with its answers and its adjustments, every message, every programme, every
-- invitation code, the export of an account as it was before.
-- Why not « apply the older files again »: they also carry older versions of other functions, the export among them.
-- Played by tools/db/test-coach-ultra-rollback.sh on a filled throwaway database: the schema before the migration and the one after this file are
-- identical, no row outside the four tables moves, and the package can be applied again.

do $$ declare r record; v text; begin
  if to_regprocedure('private.titan_export_extras_v131_before_coach_ultra_v1(uuid)') is null then raise exception 'N9_NOT_APPLIED'; end if;
  select string_agg(key, ', ' order by key) into v from private.titan_feature_flags
   where enabled and key in ('screens.coach_board', 'screens.coach_invites', 'screens.coach_series', 'screens.coach_reports');
  if v is not null then raise exception 'CLOSE_FLAGS_FIRST: %', v; end if;
  for r in select * from (values
    ('private.titan_coach_series_apply(uuid,coach_links,jsonb,text)', 'fa80b1a02679f4901c38fa09951cc441'),
    ('private.titan_coach_series_effects(coach_links,text,jsonb,jsonb,text)', 'c083d877833f16d1586403baa7c8cee2'),
    ('private.titan_coach_series_params(text,jsonb)', '5d987fb66216758d3d97e521acfeb6e0'),
    ('private.titan_coach_series_undo(private.titan_coach_series)', '64d769967bcd584521211970002225e8'),
    ('private.titan_coach_shared_duration(jsonb)', '9558f776de851d9e5e03eb81086b4e91'),
    ('private.titan_coach_text(text,integer)', '12976d483107537736dcd23c3204cd62'),
    ('private.titan_coach_ultra_purge()', '9066e94132d4477214b35949e8c22a54'),
    ('private.titan_export_extras_v131_before_coach_ultra_v1(uuid)', 'e73c8fd439358955d4c5e3db9831727e'),
    ('private.titan_export_extras_v131_v1(uuid)', 'c0394316a96bc4057715afb314cf8103'),
    ('public.titan_coach_board_seen_v1(uuid,text,boolean)', 'cd634657d3c80b228cc5612925b87d55'),
    ('public.titan_coach_board_v1(jsonb)', 'f7f52b4444536cbe961639643a96c552'),
    ('public.titan_coach_invites_v1(integer)', '1fde50c3cdbf736b2bed379a612e6caf'),
    ('public.titan_coach_replies_v1(text,jsonb)', '1fccfeb32727aa70cbaa18192cff7cc8'),
    ('public.titan_coach_series_v1(text,jsonb)', '25f25862428e75000270e06b69b9eddc')
  ) as x(name, body) loop
    if (select md5(p.prosrc) from pg_proc p where p.oid = to_regprocedure(r.name)) is distinct from r.body then
      raise exception 'LATER_VERSION: % was changed after N9, undo that change first', r.name;
    end if;
  end loop;
  -- A later package may also call what this file removes.
  select string_agg(p.oid::regprocedure::text, ', ') into v from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname in ('public', 'private') and p.prosrc ~ 'titan_coach_(text|shared_duration|series|replies|board_seen|board_v1|invites_v1|ultra_purge)\M|titan_coach_series_|before_coach_ultra_v1'
     and p.oid::regprocedure::text !~ '^(private\.)?titan_coach_(text|shared_duration|series_|replies_v1|board_|invites_v1|ultra_purge)|titan_export_extras_v131_v1';
  if v is not null then raise exception 'LATER_USE: % needs N9, undo it first', v; end if;
end $$;

do $$ begin
  if to_regclass('cron.job') is not null then
    execute 'select cron.unschedule(jobid) from cron.job where jobname = ''titan_coach_ultra_purge''';
  end if;
end $$;

-- 1. What the screens call.
drop function public.titan_coach_board_v1(jsonb);
drop function public.titan_coach_board_seen_v1(uuid, text, boolean);
drop function public.titan_coach_series_v1(text, jsonb);
drop function public.titan_coach_replies_v1(text, jsonb);
drop function public.titan_coach_invites_v1(integer);

-- 2. The export of an account, as it was: the same function, under its own name again.
drop function private.titan_export_extras_v131_v1(uuid);
alter function private.titan_export_extras_v131_before_coach_ultra_v1(uuid) rename to titan_export_extras_v131_v1;

-- 3. What they were made of.
drop function private.titan_coach_ultra_purge();
drop function private.titan_coach_series_undo(private.titan_coach_series);
drop function private.titan_coach_series_apply(uuid, public.coach_links, jsonb, text);
drop function private.titan_coach_series_effects(public.coach_links, text, jsonb, jsonb, text);
drop function private.titan_coach_series_params(text, jsonb);
drop function private.titan_coach_shared_duration(jsonb);
drop function private.titan_coach_text(text, integer);
drop table private.titan_coach_series_items, private.titan_coach_series, private.titan_coach_replies, private.titan_coach_board_seen;

-- 4. The register: the package can be applied again.
delete from supabase_migrations.schema_migrations where version = '20270105220100';
notify pgrst, 'reload schema';
