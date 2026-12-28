-- Mission F38: comparing four weeks is free, and the server still answers only with TITAN+ (20261226040200_reports_like_the_journal.sql). The four weeks of a free account are
-- therefore computed on the device (js/core/reports.js, « comparison »). Both answers must be the same: this table of cases is also the one of
-- tests/comparaison-gratuite.test.mjs. « week » 1 is the last full week, 0 the current one; « day » 0 is a Monday; « at » is read in « zone ».
-- Nobody's data: a made-up account and made-up sessions. Full rollback.
begin;
create temp table shared on commit drop as select $cases${"sessions": [
  {"week": 1, "day": 0, "at": "08:00", "zone": "Europe/Paris", "sport": "running", "unit": "km", "val": 10, "details": {"duration": 60}},
  {"week": 1, "day": 0, "at": "18:00", "zone": "Europe/Paris", "sport": "yoga", "unit": "min", "val": 45, "details": {"duration": 45}},
  {"week": 1, "day": 6, "at": "20:30", "zone": "America/Martinique", "sport": "running", "unit": "km", "val": 5, "details": {"duration": 30, "timezone": "America/Martinique"}},
  {"week": 2, "day": 1, "at": "12:00", "zone": "Europe/Paris", "sport": "running", "unit": "km", "val": 1, "details": {"duration": 6}},
  {"week": 3, "day": 2, "at": "12:00", "zone": "Europe/Paris", "sport": "running", "unit": "km", "val": 8, "details": {}},
  {"week": 4, "day": 0, "at": "00:00", "zone": "Europe/Paris", "sport": "yoga", "unit": "min", "val": 20, "details": {"duration": 20}},
  {"week": 4, "day": 0, "at": "06:00", "zone": "Asia/Tokyo", "sport": "running", "unit": "km", "val": 6, "details": {"duration": 35, "timezone": "Asia/Tokyo"}},
  {"week": 5, "day": 6, "at": "23:59", "zone": "Europe/Paris", "sport": "running", "unit": "km", "val": 4, "details": {"duration": 25}},
  {"week": 6, "day": 3, "at": "08:00", "zone": "Europe/Paris", "sport": "running", "unit": "km", "val": 1, "details": {"duration": 6}},
  {"week": 6, "day": 3, "at": "19:00", "zone": "Europe/Paris", "sport": "yoga", "unit": "min", "val": 6, "details": {"duration": 6}},
  {"week": 8, "day": 0, "at": "00:00", "zone": "Europe/Paris", "sport": "running", "unit": "km", "val": 7, "details": {"duration": 40}},
  {"week": 9, "day": 6, "at": "23:59", "zone": "Europe/Paris", "sport": "running", "unit": "km", "val": 9, "details": {"duration": 99}},
  {"week": 0, "day": 0, "at": "00:00", "zone": "Europe/Paris", "sport": "running", "unit": "km", "val": 9, "details": {"duration": 50}},
  {"week": 2, "day": 2, "at": "12:00", "zone": "Europe/Paris", "sport": "running", "unit": "km", "val": 9, "details": {"duration": 90}, "status": "flagged", "suspicious": true},
  {"week": 2, "day": 3, "at": "12:00", "zone": "Europe/Paris", "sport": "running", "unit": "km", "val": 9, "details": {"duration": 90}, "status": "rejected"},
  {"week": 2, "day": 4, "at": "12:00", "zone": "Europe/Paris", "sport": "running", "unit": "km", "val": 9, "details": {"duration": 90}, "archived": true}
], "answers": [
  {"sport": null,
   "recent": {"sessions": 7, "active_days": 4, "minutes": 244, "estimated_sessions": 1, "series": [[2, 1, 55], [1, 1, 48], [1, 0, 6], [3, 2, 135]]},
   "previous": {"sessions": 4, "active_days": 3, "minutes": 77, "estimated_sessions": 0, "series": [[1, 1, 40], [0, 0, 0], [2, 1, 12], [1, 1, 25]]}},
  {"sport": "running",
   "recent": {"sessions": 5, "active_days": 4, "minutes": 179, "estimated_sessions": 1, "series": [[1, 1, 35], [1, 1, 48], [1, 0, 6], [2, 2, 90]]},
   "previous": {"sessions": 3, "active_days": 2, "minutes": 71, "estimated_sessions": 0, "series": [[1, 1, 40], [0, 0, 0], [1, 0, 6], [1, 1, 25]]}},
  {"sport": "swimming",
   "recent": {"sessions": 0, "active_days": 0, "minutes": 0, "estimated_sessions": 0, "series": [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]]},
   "previous": {"sessions": 0, "active_days": 0, "minutes": 0, "estimated_sessions": 0, "series": [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]]}}
]}$cases$::jsonb as t;
grant select on shared to authenticated;
do $$
declare u uuid := gen_random_uuid(); monday date := date_trunc('week', timezone('Europe/Paris', now()))::date;
begin
  perform set_config('titan.free_compare', u::text, true);
  insert into auth.users(id, raw_user_meta_data) values (u, '{}');
  insert into public.profiles(id, username, is_elite) values (u, 'qa_free_compare', true) on conflict (id) do update set is_elite = true;
  perform set_config('request.jwt.claims', '{"role":"service_role"}', true);
  insert into public.training_logs(user_id, sport, category, val, unit, xp, date, details, client_event_id, created_at, status, is_suspicious, archived_at)
    select u, s ->> 'sport', 'cardio', (s ->> 'val')::numeric, s ->> 'unit', 0,
      ((monday - 7 * (s ->> 'week')::int + (s ->> 'day')::int)::timestamp + (s ->> 'at')::interval) at time zone (s ->> 'zone'),
      s -> 'details', gen_random_uuid(), ((monday - 7 * (s ->> 'week')::int)::timestamp) at time zone 'Europe/Paris', coalesce(s ->> 'status', 'valid'), coalesce((s ->> 'suspicious')::boolean, false),
      case when (s ->> 'archived')::boolean then now() end
    from shared, jsonb_array_elements(t -> 'sessions') s;
end $$;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', current_setting('titan.free_compare'), 'role', 'authenticated')::text, true);
do $$
declare a jsonb; j jsonb; side text; f text; said jsonb; monday date := date_trunc('week', timezone('Europe/Paris', now()))::date;
begin
  for a in select x from shared, jsonb_array_elements(t -> 'answers') x loop
    j := public.titan_compare_periods(4, a ->> 'sport', 'Europe/Paris');
    foreach side in array array['recent', 'previous'] loop
      foreach f in array array['sessions', 'active_days', 'minutes', 'estimated_sessions'] loop
        assert (j -> side ->> f)::numeric = (a -> side ->> f)::numeric, format('%s, %s, %s: %s', a ->> 'sport', side, f, j -> side ->> f);
      end loop;
      select jsonb_agg(jsonb_build_array(w -> 'sessions', w -> 'active_days', (w ->> 'minutes')::numeric) order by w ->> 'from') into said from jsonb_array_elements(j -> side -> 'series') w;
      assert said = a -> side -> 'series', format('%s, %s, week by week: %s', a ->> 'sport', side, said);
    end loop;
    assert (j -> 'recent' ->> 'to')::date = monday and (j -> 'recent' ->> 'from')::date = monday - 28 and (j -> 'previous' ->> 'from')::date = monday - 56, 'the two periods';
  end loop;
end $$;
rollback;
