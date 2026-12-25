-- Mission R4 (25 December 2026) — the TITAN+ reports read the journal the way its owner does.
--
-- public.titan_practice_report (« Bilan »), public.titan_compare_periods (« Comparer ») and public.titan_training_insights:
--   * leave out the sessions the journal leaves out: held, flagged or refused by the checks (TitanTraining.counted). They stay in the
--     journal of their owner; they are no longer in the totals;
--   * read the corrected duration before the one of the GPX file (private.titan_session_effort, 20261226040100): an outing of 180 minutes
--     corrected to 120 was still 180 here;
--   * file each session under its own day, and count as active a day of ten minutes of practice (20261226040100).
-- The period itself (this month, last year, whole weeks) is the one of the reader's calendar, as before.
--
-- The answer keeps its shape. « day_rule »: 2 and a « day » on each example tell the reader (js/core/reports.js) which rule was applied; the
-- website accepts the old answer and the new one, so it works with and without this migration. Requires 20261226040100. Idempotent, read only,
-- no session is changed. The caller owns the transaction: never BEGIN/COMMIT here.
--
-- Rollback: put back the previous definitions of the three functions, from tools/db/baseline and the migrations that last defined them.

create or replace function public.titan_practice_report(p_period text default 'month'::text, p_offset integer default 0, p_timezone text default 'UTC'::text)
returns jsonb
language plpgsql
stable
set search_path = ''
as $function$
declare
  u uuid := auth.uid();
  entitled boolean;
  local_now timestamp;
  date_from date;
  date_to date;
  bucket_last date;
  bucket_day date;
  step interval;
  time_from timestamptz;
  time_to timestamptz;
  result jsonb;
  payload jsonb;
begin
  if u is null then raise exception 'AUTH_REQUIRED' using errcode='42501'; end if;
  select coalesce(p.is_elite,false) and not coalesce(p.is_suspended,false)
    and p.elite_refunded_at is null and (p.elite_ends_at is null or p.elite_ends_at>now())
    into entitled from public.profiles p where p.id=u;
  result:=jsonb_build_object('version',1,'owner',u,'available',coalesce(entitled,false));
  if not coalesce(entitled,false) then return result||jsonb_build_object('reason','premium_required'); end if;
  if p_period is null or p_period not in ('month','year') or p_offset is null or p_offset not in (0,1)
    or p_timezone is null or not exists(select 1 from pg_catalog.pg_timezone_names z where z.name=p_timezone) then
    raise exception 'INVALID_REPORT_OPTIONS' using errcode='22023';
  end if;
  local_now:=timezone(p_timezone,now());
  step:=case when p_period='month' then interval '1 day' else interval '1 month' end;
  date_from:=(date_trunc(p_period,local_now)-p_offset*case when p_period='month' then interval '1 month' else interval '1 year' end)::date;
  date_to:=(date_from::timestamp+case when p_period='month' then interval '1 month' else interval '1 year' end)::date;
  bucket_last:=case when p_offset=0 then date_trunc(case when p_period='month' then 'day' else 'month' end,local_now)::date
    else (date_to::timestamp-step)::date end;
  time_from:=date_from::timestamp at time zone p_timezone;
  time_to:=date_to::timestamp at time zone p_timezone;
  bucket_day:=local_now::date;
  with sessions as materialized (
    select x.*,private.titan_day_is_active(sum(x.minutes) over (partition by x.day)) as active from (
      select l.id,l.sport,l.date,
        -- Recorded further east, a session can already be tomorrow for the reader: it is shown on their last day.
        least(private.titan_session_day(l.date,l.details),bucket_day) as day,
        coalesce((e.value->>'minutes')::numeric,0) as minutes,
        coalesce((e.value->>'estimated')::boolean,false) as estimated
      from public.training_logs l
      cross join lateral (select private.titan_session_effort(l.sport,l.unit,l.val,l.details) as value) e
      where l.user_id=u and l.archived_at is null and l.is_suspicious is not true
      and coalesce(l.status,'valid') not in ('rejected','flagged','pending_review')
        and l.date>=time_from-interval '1 day' and l.date<least(time_to+interval '1 day',now())
    ) x where x.day>=date_from and x.day<date_to
  ), by_sport as (
    select sport,count(*) as sessions,count(distinct day) filter(where active) as active_days,
      round(sum(minutes),1) as minutes,count(*) filter(where estimated) as estimated_sessions
    from sessions group by sport
  ), calendar as (
    select k::date as date_start,(k+step)::date as date_end,count(s.id) as sessions,
      count(distinct s.day) filter(where s.active) as active_days,round(coalesce(sum(s.minutes),0),1) as minutes,
      count(s.id) filter(where s.estimated) as estimated_sessions
    from generate_series(date_from::timestamp,bucket_last::timestamp,step) k
    left join sessions s on s.day>=k::date and s.day<(k+step)::date group by k
  ), examples as (
    select id,sport,date,day,minutes,estimated from sessions order by date desc,id desc limit 5
  )
  select jsonb_build_object(
    'sessions',count(*),'active_days',count(distinct day) filter(where active),'minutes',round(coalesce(sum(minutes),0),1),
    'estimated_sessions',count(*) filter(where estimated),
    'sports',coalesce((select jsonb_agg(to_jsonb(s) order by s.minutes desc,s.sport) from by_sport s),'[]'::jsonb),
    'series',(select jsonb_agg(jsonb_build_object('from',date_start,'to',date_end,'sessions',sessions,
      'active_days',active_days,'minutes',minutes,'estimated_sessions',estimated_sessions) order by date_start) from calendar),
    'sources',coalesce((select jsonb_agg(to_jsonb(x) order by x.date desc,x.id desc) from examples x),'[]'::jsonb)
  ) into payload from sessions;
  return result||payload||jsonb_build_object('day_rule',2,'period',p_period,'offset',p_offset,'timezone',p_timezone,
    'as_of',now(),'from',date_from,'to',date_to,'current',p_offset=0);
end;
$function$;

create or replace function public.titan_compare_periods(p_weeks integer default 4, p_sport text default NULL::text, p_timezone text default 'UTC'::text)
returns jsonb
language plpgsql
stable
set search_path = ''
as $function$
declare
  u uuid := auth.uid();
  entitled boolean;
  monday date;
  date_from date;
  date_to date;
  time_from timestamptz;
  time_to timestamptz;
  payload jsonb;
  result jsonb;
  part integer;
begin
  if u is null then raise exception 'AUTH_REQUIRED' using errcode='42501'; end if;
  select coalesce(p.is_elite,false) and not coalesce(p.is_suspended,false)
    and p.elite_refunded_at is null and (p.elite_ends_at is null or p.elite_ends_at>now())
    into entitled from public.profiles p where p.id=u;
  result:=jsonb_build_object('version',1,'owner',u,'available',coalesce(entitled,false));
  if not coalesce(entitled,false) then return result||jsonb_build_object('reason','premium_required'); end if;

  if p_weeks is null or p_weeks not in (4,12,26)
    or p_timezone is null or not exists(select 1 from pg_catalog.pg_timezone_names z where z.name=p_timezone)
    or (p_sport is not null and not exists(select 1 from public.sports s where s.id=p_sport)) then
    raise exception 'INVALID_COMPARISON_OPTIONS' using errcode='22023';
  end if;
  monday:=date_trunc('week',timezone(p_timezone,now()))::date;
  result:=result||jsonb_build_object('day_rule',2,'as_of',now(),'timezone',p_timezone,'weeks',p_weeks,'sport',p_sport);

  for part in 0..1 loop
    date_from:=monday-(part+1)*p_weeks*7;
    date_to:=monday-part*p_weeks*7;
    time_from:=date_from::timestamp at time zone p_timezone;
    time_to:=date_to::timestamp at time zone p_timezone;
    with sessions as materialized (
      -- One sport chosen: its days are the ones where it brought the ten minutes.
      select x.*,private.titan_day_is_active(sum(x.minutes) over (partition by x.day)) as active from (
        select l.id,l.sport,l.date,private.titan_session_day(l.date,l.details) as day,
          coalesce((e.value->>'minutes')::numeric,0) as minutes,
          coalesce((e.value->>'estimated')::boolean,false) as estimated
        from public.training_logs l
        cross join lateral (select private.titan_session_effort(l.sport,l.unit,l.val,l.details) as value) e
        where l.user_id=u and l.archived_at is null and l.is_suspicious is not true
          and coalesce(l.status,'valid') not in ('rejected','flagged','pending_review')
          and l.date>=time_from-interval '1 day' and l.date<least(time_to+interval '1 day',now())
          and (p_sport is null or l.sport=p_sport)
      ) x where x.day>=date_from and x.day<date_to
    ), weekly as (
      select date_from+k*7 as date_start,date_from+(k+1)*7 as date_end,
        count(s.id) as sessions,count(distinct s.day) filter(where s.active) as active_days,coalesce(sum(s.minutes),0) as minutes
      from generate_series(0,p_weeks-1) k
      left join sessions s on s.day>=date_from+k*7 and s.day<date_from+(k+1)*7
      group by k
    ), examples as (
      select id,sport,date,day,minutes,estimated from sessions order by date desc,id desc limit 5
    )
    select jsonb_build_object(
      'from',date_from,'to',date_to,
      'sessions',count(*),'active_days',count(distinct day) filter(where active),'minutes',round(coalesce(sum(minutes),0),1),
      'estimated_sessions',count(*) filter(where estimated),
      'series',(select jsonb_agg(jsonb_build_object('from',date_start,'to',date_end,'sessions',sessions,
          'active_days',active_days,'minutes',round(minutes,1)) order by date_start) from weekly),
      'sources',coalesce((select jsonb_agg(to_jsonb(x) order by x.date desc,x.id desc) from examples x),'[]'::jsonb)
    ) into payload from sessions;
    result:=result||jsonb_build_object(case when part=0 then 'recent' else 'previous' end,payload);
  end loop;
  return result;
end;
$function$;

create or replace function public.titan_training_insights(p_from timestamptz, p_to timestamptz, p_sport text default NULL::text, p_timezone text default 'Europe/Paris'::text)
returns jsonb
language plpgsql
stable
set search_path = ''
set statement_timeout = '5s'
as $function$
declare
  v_uid uuid := auth.uid();
  v_result jsonb;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
  if not exists (
    select 1 from public.profiles p where p.id = v_uid
      and p.is_elite is true and p.is_suspended is not true
      and (p.elite_ends_at is null or p.elite_ends_at > now())
      and p.elite_refunded_at is null
  ) then raise exception 'TITAN_PLUS_REQUIRED'; end if;
  if p_from is null or p_to is null or p_from >= p_to
     or p_to > now() + interval '5 minutes'
     or p_to - p_from > interval '366 days'
     or p_from < now() - interval '5 years'
     or coalesce(length(p_sport),0) > 100 then
    raise exception 'INVALID_REPORT_PERIOD';
  end if;
  if p_timezone is null or not exists (
    select 1 from pg_catalog.pg_timezone_names where name = p_timezone
  ) then raise exception 'INVALID_TIMEZONE'; end if;

  with periods(period, start_at, end_at) as (
    values ('current', p_from, p_to), ('previous', p_from-(p_to-p_from), p_from)
  ), measured as (
    select l.id,l.sport,l.date,l.unit,l.val,d.minutes,private.titan_session_day(l.date,l.details) as day,
      private.titan_session_minutes(l.sport,l.unit,l.val,l.details) as practice,
      case when l.details#>>'{bio,rpe}' ~ '^(10|[1-9])(\.[0-9]{1,2})?$'
        then case when (l.details#>>'{bio,rpe}')::numeric <= 10
          then (l.details#>>'{bio,rpe}')::numeric end end as rpe
    from public.training_logs l
    left join lateral (
      select raw::numeric as minutes from (values
        (1,l.details->>'duration'), (2,l.details->>'val2'),
        (3,l.details#>>'{gpxStats,movingMinutes}'),
        (4,case when l.unit='min' then l.val::text when l.unit='h' then (l.val*60)::text end)
      ) candidates(priority,raw)
      where case when raw ~ '^[0-9]{1,6}(\.[0-9]{1,8})?$'
        then raw::numeric > 0 and raw::numeric <= 1440 else false end
      order by priority limit 1
    ) d on true
    where l.user_id = v_uid and l.archived_at is null and l.is_suspicious is not true
      and coalesce(l.status,'valid') not in ('rejected','flagged','pending_review')
      and l.date >= p_from-(p_to-p_from) and l.date < p_to
      and (p_sport is null or l.sport = p_sport)
  ), active as (
    select p.period,count(*) as days from periods p cross join lateral (
      select 1 from measured m where m.date >= p.start_at and m.date < p.end_at
      group by m.day having private.titan_day_is_active(sum(m.practice))) d group by p.period
  ), totals as (
    select p.period, count(m.id) as sessions,
      count(m.minutes) as duration_measured, coalesce(sum(m.minutes),0) as minutes,
      count(m.id) filter(where m.unit='km') as distance_measured,
      coalesce(sum(m.val) filter(where m.unit='km'),0) as distance,
      coalesce((select a.days from active a where a.period = p.period),0) as active_days,
      count(m.id) filter(where m.rpe is not null and m.minutes is not null) as load_measured,
      coalesce(sum(m.minutes*m.rpe),0) as reported_load,
      round(avg(m.rpe),1) as average_rpe
    from periods p left join measured m on m.date >= p.start_at and m.date < p.end_at
    group by p.period
  ), sports as (
    select sport,count(*) as sessions,count(minutes) as duration_measured,
      coalesce(sum(minutes),0) as minutes from measured
    where date >= p_from group by sport
  )
  select jsonb_build_object(
    'from',p_from,'to',p_to,'previous_from',p_from-(p_to-p_from),'timezone',p_timezone,
    'periods',(select jsonb_object_agg(period,to_jsonb(t)-'period') from totals t),
    'sports',coalesce((select jsonb_agg(to_jsonb(s) order by sessions desc,sport) from sports s),'[]'::jsonb),
    'generated_at',now()
  ) into v_result;
  return v_result;
end;
$function$;

notify pgrst, 'reload schema';
