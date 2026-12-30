-- Undoes the package release-v2-36 (mission F18; migration 20270105300100). NEVER without the written approval of the owner, like a migration.
-- Before: close « screens.meme_seance ».
-- Lost: the shapes sent to friends and their answers, thirty-three days of them at most, which the constraints of before cannot hold and no screen shows
--   any more. Every session done with one stays in the journal of its owner, with its XP.
-- Kept: everything else. The other challenges are not touched.
-- Undo first: v2-44, v2-43, v2-42, v2-38. Refused as long as one of them is applied.
-- How: this file alone, in one call. It is one transaction: refused, it changes nothing. Afterwards the package can be applied again;
--   supabase/release-v2-36/00-check-before.sql says ok = true once every later package is undone too.
-- Replayed by tools/db/rollback/run.sh.

begin;
set local lock_timeout = '5s';

do $titan_guard$ declare r record; mine oid[] := array[]::oid[]; begin
  if not exists (select 1 from supabase_migrations.schema_migrations where version = '20270105300100') then raise exception 'NOT_APPLIED: release-v2-36 is not in the registry'; end if;
  for r in select v.f, v.body, p.oid, md5(p.prosrc) as now from (values
    ('private.titan_export_extras_before_shape_v1(uuid)', 'ab9f7e247e6ccc5ddee9d6a454d36a21'),
    ('private.titan_export_extras_v1(uuid)', 'cf82f20f4bd275474d404cad52a03ac4'),
    ('private.titan_shape_open(uuid,public.titan_challenges)', 'e6d8d346662a12fdf4aae2db254be3e7'),
    ('private.titan_shape_rest(integer)', '061c5305bf2bbee5bff72aabe9f61199'),
    ('private.titan_shape_session(uuid,uuid,timestamp with time zone,timestamp with time zone)', 'bd571221719fded0584cb669771457a7'),
    ('private.titan_shape_sessions(uuid,timestamp with time zone,timestamp with time zone)', '5308b5cd15c7d43951de04f1fc93c51b'),
    ('private.titan_shape_uid(boolean)', 'd445846b99f77f14df7b835c99aa625a'),
    ('private.titan_shapes_view(uuid)', '93c485fd62989a519091bc1492c45b03'),
    ('public.titan_meme_seance_create_v1(jsonb)', '2324e8266b678e0c2a4473ecbc46cee6'),
    ('public.titan_meme_seance_done_v1(uuid,uuid)', 'ebe8f568f257f981798efbbf586b7c57'),
    ('public.titan_meme_seance_v1()', 'ddb4dc110e74b7222a5d98846c387419'),
    ('public.titan_waiting_v1()', '02517c6d6f63de8e856716489eef9b33')
  ) as v(f, body) left join pg_catalog.pg_proc p on p.oid = to_regprocedure(v.f) loop
    if r.now is distinct from r.body then raise exception 'LATER_VERSION: % is not as release-v2-36 left it (md5 %): undo the later package first', r.f, coalesce(r.now, 'missing'); end if;
    mine := mine || r.oid;
  end loop;
  select p.oid::regprocedure::text as f into r from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'private') and p.prosrc ~ '\m(titan_shared_shapes|titan_shape_open|titan_shape_rest|titan_shape_session|titan_shape_sessions|titan_shape_uid|titan_shapes_view|titan_meme_seance_v1|titan_meme_seance_create_v1|titan_meme_seance_done_v1|titan_export_extras_before_shape_v1)\M'
      and p.oid <> all (mine)
    limit 1;
  if found then raise exception 'LATER_USE: % uses what release-v2-36 brought: undo its package first', r.f; end if;
end $titan_guard$;

drop function public.titan_meme_seance_done_v1(uuid, uuid), public.titan_meme_seance_create_v1(jsonb), public.titan_meme_seance_v1();
drop function private.titan_export_extras_v1(uuid);
alter function private.titan_export_extras_before_shape_v1(uuid) rename to titan_export_extras_v1;

-- The bell of before, word for word, as PostgreSQL wrote it down just before the package.
CREATE OR REPLACE FUNCTION public.titan_waiting_v1()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare u uuid := private.titan_crew_uid(false);
begin
  return jsonb_build_object(
    'invites', (select coalesce(jsonb_agg(jsonb_build_object('crew', i.crew_id, 'name', g.name, 'from', private.titan_crew_person(u, i.invited_by)) order by i.created_at), '[]'::jsonb)
      from private.titan_crew_invites i join public.guilds g on g.id = i.crew_id where i.user_id = u and private.titan_are_friends(u, i.invited_by)),
    'outings', (select coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'who', w.who, 'sport', o.sport, 'area', o.area, 'startsAt', o.starts_at) order by o.starts_at), '[]'::jsonb)
      from private.titan_outing_guests g join private.titan_outings o on o.id = g.outing_id cross join lateral (select private.titan_crew_person(u, o.host_id) as who) w
     where g.user_id = u and g.status = 'invited' and not o.hidden and o.cancelled_at is null and o.starts_at > now() and w.who is not null
       and o.seats > (select count(*) from private.titan_outing_guests x where x.outing_id = o.id and x.status = 'going' and x.user_id <> o.host_id)),
    'proposals', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'who', w.who, 'sport', p.sport, 'day', p.day, 'minutes', p.minutes) order by p.day, p.created_at), '[]'::jsonb)
      from private.titan_session_proposals p cross join lateral (select private.titan_crew_person(u, p.from_id) as who) w
     where p.to_id = u and p.status = 'pending' and p.day >= private.titan_user_today(u) and w.who is not null),
    'defis', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'who', w.who, 'format', case c.metric when 'active_days' then 'jours' when 'route' then 'parcours' else 'epreuve' end) order by c.ends_at), '[]'::jsonb)
      from public.titan_challenge_members m join public.titan_challenges c on c.id = m.challenge_id and c.kind = 'commun' cross join lateral (select private.titan_crew_person(u, c.creator_id) as who) w
     where m.user_id = u and m.status = 'invited' and c.ends_at > now() and w.who is not null and private.titan_are_friends(u, c.creator_id)));
end;
$function$;

drop function private.titan_shapes_view(uuid), private.titan_shape_session(uuid, uuid, timestamptz, timestamptz), private.titan_shape_sessions(uuid, timestamptz, timestamptz), private.titan_shape_open(uuid, public.titan_challenges), private.titan_shape_uid(boolean), private.titan_shape_rest(integer);

-- What the previous constraints cannot hold. The table, the people invited and the sessions chosen by hand go with the challenge.
delete from public.titan_challenges where kind = 'shape';
drop table private.titan_shared_shapes;
delete from private.titan_retention_rules where id = 'shared_shapes';
alter table public.titan_challenges drop constraint titan_challenges_metric_check, drop constraint titan_challenges_kind_check;
alter table public.titan_challenges add constraint titan_challenges_metric_check CHECK ((metric = ANY (ARRAY['effort_minutes'::text, 'active_days'::text, 'distance_km'::text, 'sessions'::text, 'pitches'::text, 'route'::text, 'trial'::text])));
alter table public.titan_challenges add constraint titan_challenges_kind_check CHECK ((((kind = 'individual'::text) AND (metric <> ALL (ARRAY['pitches'::text, 'route'::text, 'trial'::text])) AND (route IS NULL) AND (pace IS NULL) AND (summited_at IS NULL)) OR ((kind = 'cordee'::text) AND (metric = 'pitches'::text) AND (route = ANY (ARRAY['aube'::text, 'marees'::text, 'forge'::text, 'aurores'::text])) AND (pace = ANY (ARRAY['douce'::text, 'reguliere'::text, 'soutenue'::text]))) OR ((kind = 'commun'::text) AND (metric = ANY (ARRAY['active_days'::text, 'route'::text, 'trial'::text])) AND (route IS NULL) AND (pace IS NULL) AND (summited_at IS NULL))));

delete from supabase_migrations.schema_migrations where version in ('20270105300100');
notify pgrst, 'reload schema';
commit;
