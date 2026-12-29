-- F36 : « Autre sport ». Une activité hors du catalogue s'enregistre avec une durée, sous « autre_sport » (js/core/sports.js), sans ligne dans
-- public.sports. Le serveur la compte comme le calcul du site : 40 min sans ressenti, 400 XP. Un compte fictif, tout est annulé à la fin.
begin;
do $$
begin
  perform set_config('titan.autre', gen_random_uuid()::text, true);
  insert into auth.users(id,raw_user_meta_data) values (current_setting('titan.autre')::uuid,'{}');
  update public.profiles set created_at = now() - interval '400 days' where id = current_setting('titan.autre')::uuid;
end $$;
set local role authenticated;
do $$
declare
  a uuid := current_setting('titan.autre')::uuid;
  fait record; relu public.training_logs%rowtype;
begin
  perform set_config('request.jwt.claims',json_build_object('sub',a,'role','authenticated')::text,true);
  assert not exists (select 1 from public.sports where id = 'autre_sport'), 'the catalogue does not know this sport';
  select * into fait from public.titan_submit_training_session('autre_sport','cardio',40,'min',jsonb_build_object('duration',40,'note','Trottinette'),now() - interval '1 hour');
  assert fait.requested_xp = 400, 'same effort as the website: '||fait.requested_xp;
  select * into relu from public.training_logs where id::text = fait.log_id;
  assert relu.sport = 'autre_sport' and relu.val = 40 and relu.unit = 'min' and relu.details->>'note' = 'Trottinette', 'the session keeps what the athlete wrote';
end $$;
rollback;
