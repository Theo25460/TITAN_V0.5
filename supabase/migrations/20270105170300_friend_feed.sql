-- Mission F4 (26 December 2026) — the feed starts from the list of friends. NOT APPLIED: owner's approval required.
--
-- Before: the moments of the Community tab, the ones of the bell and the ranking between friends read the lines of EVERY account of the last
-- weeks, then asked for each one « is this a friend? ». The cost of one opening grew with the number of accounts, not with the number of friends.
-- Now: private.titan_friend_ids(account) gives the accepted friends that neither side has blocked (the rule of private.titan_are_friends, said
-- once for a whole list), and only their lines are read, through the existing indexes.
--   public.titan_social_overview     the 40 last moments; the rest of the answer is unchanged, line for line
--   public.titan_social_digest_v1    the number and the three last moments of friends
--   public.titan_ranking_v1          the opted-in friends. Above a hundred, the list keeps the player and the best ones (it took a hundred at random)
-- Same answers, same keys, same rights: sql/tests/300_friend_feed.sql compares them with the previous rule.
--
-- No table, no column, no row changes. The applications work with and without it. Requires 20261226040100. Idempotent.
-- The caller owns the transaction: never BEGIN/COMMIT here.
-- Rollback: tools/db/rollback/v2-23.sql, for the whole package (what is lost, what is kept, replayed by tools/db/rollback/run.sh).

create or replace function private.titan_friend_ids(p_user uuid)
returns table(id uuid)
language sql
stable security definer
set search_path = ''
rows 20
as $function$
  select f.friend from (
    select x.user_id_2 as friend from public.friendships x where x.user_id_1 = p_user and coalesce(x.status, 'accepted') = 'accepted'
    union
    select x.user_id_1 from public.friendships x where x.user_id_2 = p_user and coalesce(x.status, 'accepted') = 'accepted') f
  where f.friend <> p_user and not exists (
    select 1 from public.titan_user_blocks k
    where (k.blocker_id = p_user and k.blocked_id = f.friend) or (k.blocker_id = f.friend and k.blocked_id = p_user));
$function$;
revoke all on function private.titan_friend_ids(uuid) from public, anon, authenticated, service_role;

create or replace function public.titan_social_overview()
returns jsonb
language plpgsql
security definer
set search_path = ''
set statement_timeout = '8s'
as $function$
declare
  v_uid uuid := auth.uid();
  v_me public.profiles%rowtype;
  v_code text;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  select * into v_me from public.profiles where id = v_uid;
  v_code := v_me.friend_code;
  if v_code is null or v_code !~ '^TN-[A-Z2-9]{4,8}$' then
    v_code := public.titan_generate_friend_code();
    update public.profiles set friend_code = v_code where id = v_uid;
  end if;
  return jsonb_build_object(
    'me', jsonb_build_object('id', v_uid, 'friend_code', v_code, 'findable', coalesce((v_me.privacy ->> 'publicProfile')::boolean, false)),
    'friends', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id,
        'name', coalesce(p.username, 'Athlète'),
        'avatar', coalesce(ap.avatar, 'scout'),
        'level', case when coalesce((p.privacy ->> 'showStats')::boolean, false) then p.level end,
        'week_days', case when coalesce((p.privacy ->> 'showStats')::boolean, false) then (
          -- Their own week, on their own clock: the days their cadence shows.
          select count(*) from (
            select 1 from (select date_trunc('week', private.titan_user_today(p.id))::date as monday) w
            join public.training_logs l on l.user_id = p.id and l.archived_at is null and l.is_suspicious is not true
              and coalesce(l.status, 'valid') not in ('rejected', 'flagged', 'pending_review')
              and l.date >= (w.monday::timestamp at time zone 'UTC') - interval '1 day' and l.date <= now()
            where private.titan_session_day(l.date, l.details) >= w.monday
            group by private.titan_session_day(l.date, l.details)
            having private.titan_day_is_active(sum(private.titan_session_minutes(l.sport, l.unit, l.val, l.details)))) d) end,
        'last_active', case when coalesce((p.privacy ->> 'socialPresence')::boolean, false) then (
          select private.titan_session_day(l.date, l.details) from public.training_logs l
          where l.user_id = p.id and l.archived_at is null and l.date <= now() order by l.date desc limit 1) end
      ) order by p.username)
      from public.friendships f
      join public.profiles p on p.id = case when f.user_id_1 = v_uid then f.user_id_2 else f.user_id_1 end
      left join public.adventure_profiles ap on ap.user_id = p.id
      where (f.user_id_1 = v_uid or f.user_id_2 = v_uid) and coalesce(f.status, 'accepted') = 'accepted'
        and not coalesce(p.is_suspended, false)
        and private.titan_are_friends(v_uid, p.id)), '[]'::jsonb),
    'requests_in', coalesce((
      select jsonb_agg(jsonb_build_object('id', p.id, 'name', coalesce(p.username, 'Athlète'), 'avatar', coalesce(ap.avatar, 'scout'), 'at', f.created_at, 'expires_at', f.created_at + interval '30 days') order by f.created_at desc)
      from public.friendships f join public.profiles p on p.id = f.user_id_1
      left join public.adventure_profiles ap on ap.user_id = p.id
      where f.user_id_2 = v_uid and f.status = 'pending' and not coalesce(p.is_suspended, false)
        and not private.titan_friend_request_expired(f.created_at)), '[]'::jsonb),
    'requests_out', coalesce((
      select jsonb_agg(jsonb_build_object('id', p.id, 'name', coalesce(p.username, 'Athlète'), 'at', f.created_at, 'expires_at', f.created_at + interval '30 days') order by f.created_at desc)
      from public.friendships f join public.profiles p on p.id = f.user_id_2
      where f.user_id_1 = v_uid and f.status = 'pending' and not private.titan_friend_request_expired(f.created_at)), '[]'::jsonb),
    'moments', coalesce((
      select jsonb_agg(m.j order by m.created_at desc) from (
        select mo.created_at, jsonb_build_object(
          'id', mo.id, 'kind', mo.kind, 'title', mo.title, 'detail', mo.detail, 'sport', mo.sport,
          'created_at', mo.created_at, 'mine', mo.user_id = v_uid, 'visibility', mo.visibility,
          'author', jsonb_build_object('id', p.id, 'name', coalesce(p.username, 'Athlète'), 'avatar', coalesce(ap.avatar, 'scout')),
          'cheers', (select count(*) from public.titan_moment_cheers c where c.moment_id = mo.id),
          'cheered', exists (select 1 from public.titan_moment_cheers c where c.moment_id = mo.id and c.user_id = v_uid)) as j
        from (select v_uid as id union all select f.id from private.titan_friend_ids(v_uid) f) a
        -- The last forty of each, through the index (user_id, created_at): nobody else's moment is read.
        cross join lateral (
          select * from public.titan_moments x
          where x.user_id = a.id and not x.hidden and x.created_at > now() - interval '30 days' and (x.visibility = 'friends' or a.id = v_uid)
          order by x.created_at desc limit 40) mo
        join public.profiles p on p.id = mo.user_id
        left join public.adventure_profiles ap on ap.user_id = p.id
        order by mo.created_at desc limit 40) m), '[]'::jsonb),
    'challenges', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', c.id, 'title', c.title, 'metric', c.metric, 'sport', c.sport, 'target', c.target,
        'starts_at', c.starts_at, 'ends_at', c.ends_at, 'mine', c.creator_id = v_uid, 'my_status', me.status,
        'status', case when now() > c.ends_at then 'ended' else 'active' end,
        -- A member is named (id, name, progress) only for themselves, for their accepted, unblocked friends, and for the two players
        -- of an invitation link (the one who created it and the one who used it both agreed to that duel, unless one has since
        -- blocked the other); everyone else is a nameless participant: same keys, no id, no progress.
        'members', (select coalesce(jsonb_agg(
            case when v.shown then jsonb_build_object('id', p.id, 'name', coalesce(p.username, 'Athlète'), 'status', mm.status,
                   'progress', case when mm.status = 'joined' then private.titan_challenge_progress(c.id, mm.user_id) end)
                 else jsonb_build_object('id', null, 'name', 'Participant', 'status', mm.status, 'progress', null) end
            order by v.shown desc, case when v.shown then p.username end, mm.status), '[]'::jsonb)
          from public.titan_challenge_members mm join public.profiles p on p.id = mm.user_id
          cross join lateral (select (mm.user_id = v_uid or private.titan_are_friends(v_uid, mm.user_id) or (
              exists (select 1 from private.titan_challenge_invites i
                       where i.challenge_id = c.id and i.used_at is not null
                         and ((i.created_by = v_uid and i.used_by = mm.user_id) or (i.created_by = mm.user_id and i.used_by = v_uid)))
              and not exists (select 1 from public.titan_user_blocks k
                               where (k.blocker_id = v_uid and k.blocked_id = mm.user_id) or (k.blocker_id = mm.user_id and k.blocked_id = v_uid)))) as shown) v
          where mm.challenge_id = c.id and mm.status in ('joined', 'invited'))
      ) order by c.ends_at desc)
      from public.titan_challenges c
      join public.titan_challenge_members me on me.challenge_id = c.id and me.user_id = v_uid and me.status in ('joined', 'invited')
      where c.ends_at > now() - interval '14 days' and c.kind = 'individual'), '[]'::jsonb),
    'expedition', public.titan_expedition_board(null),
    'guild', public.titan_guild_week()
  );
end;
$function$;

create or replace function public.titan_social_digest_v1(p_since timestamp with time zone DEFAULT NULL::timestamp with time zone)
returns jsonb
language plpgsql
security definer
set search_path = ''
set statement_timeout = '8s'
as $function$
declare
  v_uid uuid := auth.uid();
  v_since timestamptz;
  v_cordees jsonb;
  v_duo jsonb;
  v_friends integer;
  v_active28 integer;
  v_running integer;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  v_since := least(now() - interval '1 hour', greatest(now() - interval '30 days', coalesce(p_since, now() - interval '7 days')));
  -- Cordées first (this settles a summit that is due), then the Duo (this closes a lapsed pairing and keeps its result).
  v_cordees := coalesce(public.titan_cordees_v1() -> 'cordees', '[]'::jsonb);
  v_duo := case when to_regprocedure('public.titan_buddy_v1()') is not null then public.titan_buddy_v1() else null end;
  select count(*)::integer into v_friends
    from public.friendships f
   where (f.user_id_1 = v_uid or f.user_id_2 = v_uid) and f.status = 'accepted'
     and private.titan_are_friends(f.user_id_1, f.user_id_2);
  select count(*)::integer into v_active28 from private.titan_day_facts(v_uid, now() - interval '28 days', now() + interval '1 minute') d where d.active;
  select count(*)::integer into v_running from jsonb_array_elements(v_cordees) c where c->>'status' = 'active' and c->>'myStatus' = 'joined';
  return jsonb_build_object(
    'since', v_since,
    'requestsIn', (select count(*) from public.friendships f where f.user_id_2 = v_uid and f.status = 'pending'
                     and f.created_at > now() - interval '30 days' and f.created_at > v_since),
    'cheersReceived', (select count(*) from public.titan_moment_cheers c join public.titan_moments m on m.id = c.moment_id
                         where m.user_id = v_uid and c.created_at > v_since and private.titan_are_friends(v_uid, c.user_id)),
    'friendMoments', jsonb_build_object(
      'count', (select count(*) from private.titan_friend_ids(v_uid) f join public.titan_moments m on m.user_id = f.id
                 where m.visibility = 'friends' and not m.hidden and m.created_at > v_since),
      'latest', coalesce((select jsonb_agg(x.j order by x.at desc) from (
          select m.created_at as at, jsonb_build_object('id', m.id, 'kind', m.kind, 'title', m.title, 'at', m.created_at,
                   'author', coalesce(nullif(p.username, ''), 'Athlète')) as j
            from private.titan_friend_ids(v_uid) f join public.titan_moments m on m.user_id = f.id join public.profiles p on p.id = m.user_id
           where m.visibility = 'friends' and not m.hidden and m.created_at > v_since
           order by m.created_at desc limit 3) x), '[]'::jsonb)),
    -- Only friends who allow it (privacy.socialPresence) and only that they were active, never what, where or how much.
    'friendsActive', coalesce((select jsonb_agg(x.name order by x.name) from (
        select distinct coalesce(nullif(p.username, ''), 'Athlète') as name
          from public.friendships f
          join public.profiles p on p.id = case when f.user_id_1 = v_uid then f.user_id_2 else f.user_id_1 end
         where (f.user_id_1 = v_uid or f.user_id_2 = v_uid) and f.status = 'accepted' and private.titan_are_friends(v_uid, p.id)
           and not coalesce(p.is_suspended, false) and coalesce((p.privacy ->> 'socialPresence')::boolean, false)
           and exists (select 1 from private.titan_confirmed_sessions(p.id, v_since, now() + interval '1 minute', '-infinity'::timestamptz))
         limit 8) x), '[]'::jsonb),
    'cordees', coalesce((select jsonb_agg(jsonb_build_object('id', c->>'id', 'route', c->>'route', 'status', c->>'status', 'myStatus', c->>'myStatus',
                 'percent', (c->>'percent')::integer, 'camps', (c->>'camps')::integer, 'total', (c->>'total')::integer, 'target', (c->>'target')::integer,
                 'mine', (c->'me'->>'counted')::integer, 'earned', (c->>'earned')::boolean,
                 'summitedSince', c->>'status' = 'summited' and (c->>'summitedAt')::timestamptz > v_since, 'endsAt', c->>'endsAt',
                 -- V1.8.3: the finished cordée a new one follows (its route only).
                 'follows', case when jsonb_typeof(c->'follows') = 'object' then c->'follows'->>'route' end))
               from jsonb_array_elements(v_cordees) c where c->>'myStatus' in ('joined', 'invited')), '[]'::jsonb),
    -- V1.8.3: finished cordées whose group is setting off again, only when one proposal waits for my answer or I proposed one.
    'suites', coalesce((select jsonb_agg(jsonb_build_object('id', c->>'id', 'route', c->>'route',
                 'waiting', (c->'suite'->>'waiting')::integer, 'choice', (c->'suite'->>'choice')::boolean,
                 'proposals', (select coalesce(jsonb_agg(jsonb_build_object('id', p->>'id', 'route', p->>'route', 'pace', p->>'pace', 'days', (p->>'days')::integer,
                                  'status', p->>'status', 'mine', (p->>'mine')::boolean, 'by', p->'by'->>'name', 'myAnswer', p->>'myAnswer',
                                  'yes', (p->>'yes')::integer, 'eligible', (p->>'eligible')::integer, 'turn', p->'turn')), '[]'::jsonb)
                                 from jsonb_array_elements(c->'suite'->'proposals') p where p->>'status' in ('open', 'started') and jsonb_array_length(p->'turn') > 0)))
               from jsonb_array_elements(v_cordees) c
              where jsonb_typeof(c->'suite') = 'object'
                and exists (select 1 from jsonb_array_elements(c->'suite'->'proposals') p where p->>'status' in ('open', 'started') and jsonb_array_length(p->'turn') > 0)), '[]'::jsonb),
    'duo', case
      when v_duo is null then null
      when v_duo->>'status' = 'active' then jsonb_build_object('status', 'active', 'partner', v_duo->'partner'->>'name', 'together', (v_duo->>'together')::integer,
             'target', (v_duo->>'target')::integer, 'daysLeft', (v_duo->>'daysLeft')::integer)
      when v_duo->>'status' = 'pending' and v_duo->>'role' = 'invitee' then jsonb_build_object('status', 'invited', 'partner', v_duo->'partner'->>'name')
      when v_duo->'last' is not null and v_duo->'last' <> 'null'::jsonb and ((v_duo->'last'->>'endsOn')::date + 1)::timestamp at time zone 'Europe/Paris' > v_since
        then jsonb_build_object('status', 'finished', 'partner', v_duo->'last'->'partner'->>'name', 'together', (v_duo->'last'->>'together')::integer,
             'target', (v_duo->'last'->>'target')::integer, 'reached', (v_duo->'last'->>'reached')::boolean)
      else null end,
    'challengesEnded', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'title', c.title, 'reached', r.reached) order by c.ends_at desc)
        from public.titan_challenges c
        join public.titan_challenge_members m on m.challenge_id = c.id and m.user_id = v_uid and m.status = 'joined'
        left join private.titan_challenge_results r on r.challenge_id = c.id and r.user_id = v_uid
       where c.kind = 'individual' and c.ends_at > v_since and c.ends_at <= now()), '[]'::jsonb),
    -- Shared memories: the last summits one took part in, more than a week ago.
    'memories', coalesce((select jsonb_agg(x.j order by x.at desc) from (
        select c.summited_at as at, jsonb_build_object('id', c.id, 'route', c.route, 'summitedAt', c.summited_at,
                 'members', (select count(*) from private.titan_challenge_results y where y.challenge_id = c.id)) as j
          from public.titan_challenges c join private.titan_challenge_results r on r.challenge_id = c.id and r.user_id = v_uid and r.reached
         where c.kind = 'cordee' and c.summited_at is not null and c.summited_at < now() - interval '7 days'
         order by c.summited_at desc limit 3) x), '[]'::jsonb),
    -- V1.8.6: the club meetings that ask for an answer (closed flag: none).
    'agenda', private.titan_club_agenda_digest(v_uid, v_since),
    -- One suggestion, only when it can help: a pace that fits the last 28 days (never more than what was done), solo or with friends.
    'suggestion', case when v_running = 0 then jsonb_build_object('kind', 'cordee', 'activeDays28', v_active28,
        'pace', case when v_active28 >= 16 then 'soutenue' when v_active28 >= 8 then 'reguliere' else 'douce' end, 'friends', v_friends)
      else null end
  );
end;
$function$;

create or replace function public.titan_ranking_v1(p_sport text DEFAULT NULL::text)
returns jsonb
language plpgsql
security definer
set search_path = 'public', 'pg_temp'
set statement_timeout = '10s'
as $function$
declare
  v_uid uuid := auth.uid();
  v_sport text := nullif(btrim(coalesce(p_sport, '')), '');
  v_in boolean;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  if v_sport is not null and v_sport !~ '^[a-z0-9_]{1,40}$' then raise exception 'SPORT_INVALID' using errcode = '22023'; end if;
  select exists (select 1 from private.titan_ranking_optin o where o.user_id = v_uid) into v_in;
  if not v_in then return jsonb_build_object('optedIn', false, 'formula', 1); end if;
  return jsonb_build_object('optedIn', true, 'formula', 1, 'sport', v_sport, 'entries', coalesce((
    select jsonb_agg(jsonb_build_object('rank', x.rnk, 'name', x.name, 'score', x.score, 'activeDays', x.active_days, 'progressPct', x.progress_pct, 'me', x.is_me) order by x.rnk, x.active_days desc, x.name)
      from (select r.*, rank() over (order by r.score desc) as rnk
              from (select p.id, coalesce(p.username, 'Ami') as name, (p.id = v_uid) as is_me, s.score, s.active_days, s.progress_pct
                      from (select v_uid as id union all select f.id from private.titan_friend_ids(v_uid) f) a
                      join private.titan_ranking_optin o on o.user_id = a.id
                      join public.profiles p on p.id = a.id
                      cross join lateral private.titan_fair_score(p.id, v_sport) s
                     where not coalesce(p.is_suspended, false)) r
             -- A hundred lines at most: mine, then the best ones, with their rank among all.
             order by r.is_me desc, r.score desc limit 100) x), '[]'::jsonb),
    'me', (select jsonb_build_object('score', s.score, 'activeDays', s.active_days, 'recentMinutes', s.recent_minutes, 'previousMinutes', s.previous_minutes, 'progressPct', s.progress_pct)
             from private.titan_fair_score(v_uid, v_sport) s));
end;
$function$;
