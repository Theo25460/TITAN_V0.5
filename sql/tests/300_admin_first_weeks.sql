-- R8: the first weeks in six figures, on fictitious accounts whose answers are known, one kind of mistake by account. Only an administrator
-- reads them, and nothing but counts comes out.
begin;
do $$ begin assert current_database() like 'titan\_test\_%' escape '\','disposable database required'; end $$;
-- Whatever another test left behind stays out of the figures.
insert into public.profiles(id) select id from auth.users on conflict(id) do nothing;
update public.profiles set is_tester=true;
create temporary table qa_first(name text primary key, id uuid default gen_random_uuid(), age interval, confirmed boolean default true) on commit drop;
insert into qa_first(name,age,confirmed) values
  ('soon','40 days',true),        -- first session after 1 h, back three days later, present in week four
  ('late','35 days',true),        -- first session after 30 h, back on day 20 only: not within 14 days
  ('eighth','30 days',true),      -- first session on day 8: not active within 7 days, back the day after
  ('never','29 days',false),      -- never confirmed, no session
  ('today','2 days',true),        -- too young for figures 2, 4 and 5; two sessions of one day: not regular
  ('regular','10 days',true),     -- first session after 3 h; two days this week
  ('admin','20 days',true),('role','20 days',true),('tester','20 days',true),('suspended','20 days',true),
  ('suspicious','20 days',true),  -- its only session is suspicious
  ('rejected','20 days',true);    -- its only sessions were set aside
insert into auth.users(id,raw_user_meta_data,created_at,email_confirmed_at)
  select id,'{}',now()-age,case when confirmed then now()-age+interval '5 minutes' end from qa_first;
insert into public.profiles(id,username) select id,'qa_first_'||name from qa_first on conflict(id) do nothing;
update public.profiles p set is_admin=(q.name='admin'),role=case when q.name in ('admin','role') then 'admin' else p.role end,is_tester=(q.name='tester'),is_suspended=(q.name='suspended') from qa_first q where q.id=p.id;
select set_config('request.jwt.claims','{"role":"service_role"}',true);
insert into public.training_logs(user_id,sport,category,val,unit,xp,date,details,client_event_id,created_at,status,is_suspicious)
  select q.id,'yoga','mobility',30,'min',0,least(now(),now()-q.age+s.after),'{}',gen_random_uuid(),least(now(),now()-q.age+s.after),s.status,s.suspicious
    from (values ('soon',interval '1 hour','valid',false),('soon','3 days','valid',false),('soon','22 days','valid',false),
      ('late','30 hours','valid',false),('late','20 days','valid',false),
      ('eighth','8 days','valid',false),('eighth','9 days 2 hours','valid',false),
      ('today','2 hours','valid',false),('today','2 hours','valid',false),
      ('regular','3 hours','valid',false),('regular','7 days','valid',false),('regular','9 days','valid',false),
      ('admin','1 hour','valid',false),('role','1 hour','valid',false),('tester','1 hour','valid',false),('suspended','1 hour','valid',false),
      ('suspicious','1 hour','suspicious',true),('rejected','1 hour','rejected',false),('rejected','2 hours','flagged',false)
    ) s(name,after,status,suspicious) join qa_first q using(name);
do $$ begin
  assert (select count(*) from public.training_logs l join qa_first q on q.id=l.user_id where l.created_at<>least(now(),now()-q.age+interval '1 hour'))>0,'the fixtures keep their own hours';
end $$;
create temporary table qa_first_answer(v jsonb) on commit drop;
grant insert on qa_first_answer to authenticated;
select set_config('titan.first_admin',(select id::text from qa_first where name='admin'),true),
       set_config('titan.first_player',(select id::text from qa_first where name='soon'),true);

-- A visitor and a player get nothing.
set local role anon;
select set_config('request.jwt.claims','{"role":"anon"}',true);
do $$ begin
  begin perform public.titan_admin_first_weeks_v1(); assert false,'anon reads the figures';
  exception when insufficient_privilege then null; end;
end $$;
set local role authenticated;
select set_config('request.jwt.claims',json_build_object('sub',current_setting('titan.first_player'),'role','authenticated')::text,true);
do $$ begin
  begin perform public.titan_admin_first_weeks_v1(); assert false,'a player reads the figures';
  exception when insufficient_privilege then assert sqlerrm='ADMIN_REQUIRED',sqlerrm; end;
end $$;
select set_config('request.jwt.claims',json_build_object('sub',current_setting('titan.first_admin'),'role','authenticated')::text,true);
insert into qa_first_answer select public.titan_admin_first_weeks_v1();
reset role;

do $$
declare v jsonb; w jsonb;
begin
  select a.v into v from qa_first_answer a;
  -- 8 accounts: soon, late, eighth, never, today, regular, suspicious, rejected.
  assert jsonb_array_length(v->'signups')=12,'twelve weeks';
  assert (v->'signups'->0->>'week')::date=date_trunc('week',now() at time zone 'Europe/Paris')::date,'the current week comes first';
  assert (select sum((x->>'accounts')::int) from jsonb_array_elements(v->'signups') x)=8,'eight accounts: '||(v->'signups')::text;
  assert (select sum((x->>'unconfirmed')::int) from jsonb_array_elements(v->'signups') x)=1,'one never confirmed';
  assert v->'activation'='{"accounts":7,"active":3}'::jsonb,'activation: soon, late, regular out of seven: '||(v->'activation')::text;
  -- 1 h, 30 h, 192 h, 2 h, 3 h: median 3 h; late and eighth waited a day.
  assert v->'first_session'='{"accounts":5,"median_hours":3.0,"after_24_hours":2}'::jsonb,'first session: '||(v->'first_session')::text;
  assert v->'comeback'='{"accounts":3,"back":2}'::jsonb,'comeback: soon and eighth, not late: '||(v->'comeback')::text;
  assert v->'fourth_week'='{"accounts":4,"present":1}'::jsonb,'fourth week: soon only: '||(v->'fourth_week')::text;
  assert v->'regular'='{"accounts":1}'::jsonb,'regular: two different days, not two sessions: '||(v->'regular')::text;
  -- Counts only.
  assert (select array_agg(k order by k) from jsonb_object_keys(v) k)=array['activation','comeback','first_session','fourth_week','regular','signups'];
  assert (select array_agg(k order by k) from jsonb_object_keys(v->'signups'->0) k)=array['accounts','unconfirmed','week'];
  assert v::text !~ '[0-9a-f]{8}-[0-9a-f]{4}|@|qa_first','no account in the answer';
end $$;

-- No account at all: zeros, and an unknown median rather than a zero.
select set_config('request.jwt.claims','{"role":"service_role"}',true);
update public.profiles set is_tester=true where id<>current_setting('titan.first_admin')::uuid;
select set_config('request.jwt.claims',json_build_object('sub',current_setting('titan.first_admin'),'role','authenticated')::text,true);
set local role authenticated;
do $$ declare v jsonb:=public.titan_admin_first_weeks_v1(); begin
  assert v->'first_session'='{"accounts":0,"median_hours":null,"after_24_hours":0}'::jsonb,(v->'first_session')::text;
  assert v->'activation'='{"accounts":0,"active":0}'::jsonb and jsonb_array_length(v->'signups')=12;
end $$;
rollback;
