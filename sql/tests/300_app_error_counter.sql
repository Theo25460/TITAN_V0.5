-- Voluntary error reports (supabase/migrations/20261226060300_app_error_counter.sql): a counter, which no sentence, e-mail or identifier
-- can enter, and which nobody can read and which one account cannot fill without end. Full rollback.
begin;
do $$
declare
  bad text[]; n integer; r jsonb;
begin
  delete from private.titan_app_errors;
  set local role anon;
  begin
    perform public.titan_report_app_error_v1('android', '2.1.0 (431)', 'Compare', 'TypeError:RecordTable');
    raise exception 'a visitor writes in the counter';
  exception when insufficient_privilege then null;
  end;
  set local role authenticated;
  r := public.titan_report_app_error_v1('android', '2.1.0 (431)', 'Compare', 'TypeError:RecordTable');
  assert (r->>'counted')::boolean, 'counted';
  perform public.titan_report_app_error_v1('android', '2.1.0 (431)', 'Compare', 'TypeError:RecordTable');
  perform public.titan_report_app_error_v1('ios', '2.1.0 (12)', 'Unknown', 'Error');
  foreach bad slice 1 in array array[
    ['web', '2.1.0 (431)', 'Compare', 'Error'],
    ['android', '2.1.0', 'Compare', 'Error'],
    ['android', '2.1.0 (431)', '6f1c2a34-0000-4000-8000-000000000001', 'Error'],
    ['android', '2.1.0 (431)', 'Compare', 'quelqu.un@example.test'],
    ['android', '2.1.0 (431)', 'Compare', 'Impossible de lire la séance de Marie'],
    ['android', '2.1.0 (431)', 'Compare', repeat('A', 41)],
    ['android', '2.1.0 (431)', 'Compare', null]] loop
    begin
      perform public.titan_report_app_error_v1(bad[1], bad[2], bad[3], bad[4]);
      raise exception 'accepted: %', bad;
    exception when sqlstate '22023' then
      assert sqlerrm = 'APP_ERROR_INVALID', sqlerrm;
    end;
  end loop;
  begin
    select count(*) into n from private.titan_app_errors;
    raise exception 'the counter is readable';
  exception when insufficient_privilege then null;
  end;
  reset role;
  assert (select array_agg(platform || ' ' || reports order by platform) from private.titan_app_errors) = array['android 2', 'ios 1'], 'counted, not listed';
  assert not exists (select 1 from pg_attribute where attrelid = 'private.titan_app_errors'::regclass and attnum > 0 and atttypid in ('uuid'::regtype, 'timestamptz'::regtype)),
    'neither an account nor an exact time';

  -- Bounds: 300 different lines a day, 10,000 a line, 90 days.
  insert into private.titan_app_errors (platform, version, screen, code) select 'android', '1.0 (' || g || ')', 'Tabs', 'Error' from generate_series(1, 298) g;
  assert not (public.titan_report_app_error_v1('android', '1.0 (999)', 'Tabs', 'Error')->>'counted')::boolean, 'the day is full';
  assert (public.titan_report_app_error_v1('ios', '2.1.0 (12)', 'Unknown', 'Error')->>'counted')::boolean, 'a known line still counts';
  delete from private.titan_app_errors;
  insert into private.titan_app_errors values (current_date, 'ios', '2.1.0 (12)', 'Unknown', 'Error', 10000), (current_date - 91, 'ios', '2.1.0 (12)', 'Unknown', 'Error', 5);
  perform public.titan_report_app_error_v1('ios', '2.1.0 (12)', 'Unknown', 'Error');
  assert (select max(reports) from private.titan_app_errors) = 10000, 'capped';
  perform public.titan_report_app_error_v1('ios', '2.1.0 (12)', 'Tabs', 'Error');
  assert (select min(day) from private.titan_app_errors) = current_date, 'older than 90 days: gone';
  update private.titan_app_errors set day = current_date - 91;
  perform private.titan_health_refresh_v1();
  assert not exists (select 1 from private.titan_app_errors), 'and gone too when nobody reports anything any more';
end $$;
rollback;
