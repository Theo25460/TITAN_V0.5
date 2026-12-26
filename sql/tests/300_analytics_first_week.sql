-- R8: progress_opened carries nothing, guest_first_session its family at most; neither takes a campaign; the earlier names keep their rules.
begin;
select set_config('titan.first_week_owner',gen_random_uuid()::text,true);
insert into auth.users(id,raw_user_meta_data) values(current_setting('titan.first_week_owner')::uuid,'{}');

set local role anon;
select set_config('request.jwt.claims','{"role":"anon"}',true);
select set_config('request.jwt.claim.sub','',true);
do $$ declare label text; patch jsonb; row jsonb; failures text[]:='{}'; begin
  insert into public.analytics_events(event_name,page,metadata) values
    ('progress_opened','/stats','{"consent":"anonymous","v":300}'),
    ('progress_opened','/stats','{"consent":"granted","v":300}'),
    ('guest_first_session','/training','{"consent":"anonymous","v":300}'),
    ('guest_first_session','/training','{"consent":"granted","v":300,"family":"cardio"}'),
    ('weekly_recap_viewed','/stats','{"consent":"anonymous","v":300}');
  for label,patch in select * from (values
    ('opening with a family','{"metadata":{"consent":"anonymous","v":300,"family":"cardio"}}'::jsonb),
    ('opening with a count','{"metadata":{"consent":"anonymous","v":300,"count":5}}'::jsonb),
    ('opening with a campaign','{"source":"instagram","metadata":{"consent":"granted","v":300}}'::jsonb),
    ('refused consent','{"metadata":{"consent":"denied","v":300}}'::jsonb),
    ('guest with a sport','{"event_name":"guest_first_session","metadata":{"consent":"anonymous","v":300,"sport":"running"}}'::jsonb),
    ('guest with a value','{"event_name":"guest_first_session","metadata":{"consent":"anonymous","v":300,"family":12}}'::jsonb),
    ('guest with free text','{"event_name":"guest_first_session","metadata":{"consent":"anonymous","v":300,"family":"private text"}}'::jsonb),
    ('guest with a campaign','{"event_name":"guest_first_session","source":"instagram","metadata":{"consent":"granted","v":300}}'::jsonb),
    ('lookalike name','{"event_name":"guest_second_session"}'::jsonb)
  ) cases(label,patch) loop
    row:='{"event_name":"progress_opened","page":"/stats","metadata":{"consent":"anonymous","v":300}}'::jsonb||patch;
    begin
      insert into public.analytics_events(event_name,page,source,metadata) values(row->>'event_name',row->>'page',row->>'source',row->'metadata');
      failures:=array_append(failures,label);
    exception when insufficient_privilege then null; end;
  end loop;
  assert cardinality(failures)=0,'accepted forbidden payloads: '||array_to_string(failures,', ');
end $$;

set local role authenticated;
select set_config('request.jwt.claims',json_build_object('sub',current_setting('titan.first_week_owner'),'role','authenticated')::text,true);
do $$ begin
  insert into public.analytics_events(user_id,event_name,page,metadata) values(auth.uid(),'progress_opened','/stats','{"consent":"granted","v":300}');
  insert into public.analytics_events(user_id,event_name,page,source,metadata)
  values(auth.uid(),'first_session','/training','fixture_campaign','{"consent":"granted","v":300,"family":"cardio"}');
end $$;
rollback;
