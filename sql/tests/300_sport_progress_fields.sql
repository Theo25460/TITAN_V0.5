-- F6 (20270105200100): the fields that say whether a sport improves. Added after the measures of the sport, never twice, never over an existing one;
-- the owner-checked correction accepts them; nothing else of the catalogue moves.
begin;
insert into public.sports (id, label, category, is_active, extra_fields) values
  ('football', 'Football', 'team', true, '[{"id":"position","type":"select","options":["Gardien","Défenseur"],"priority":1},{"id":"score_for","type":"number","min":0,"max":300,"priority":2},{"id":"session_type","type":"select","options":["Match","Entrainement"],"priority":100},{"id":"quality_score","type":"number","min":0,"max":10,"priority":1000}]'),
  ('tennis', 'Tennis', 'racket', true, '[{"id":"sets_won","type":"number","min":0,"max":10,"priority":1},{"id":"match_result","type":"select","options":["Victoire","Defaite","Entrainement"],"priority":100}]'),
  ('rowing_machine', 'Rameur', 'cardio', true, '[{"id":"stroke_rate","type":"number","min":0,"max":80,"priority":1},{"id":"quality_score","type":"number","min":0,"max":10,"priority":101}]'),
  ('athletics', 'Athlétisme', 'mixed', true, '[{"id":"event","type":"select","options":["Course","Saut","Lancer"],"priority":1},{"id":"best_distance_m","type":"number","min":0,"max":200,"priority":2}]'),
  ('karting', 'Karting', 'motor', true, '[{"id":"best_lap_s","type":"number","min":0,"max":1800,"priority":1},{"id":"venue","type":"text","label":"Piste préférée","priority":2}]'),
  ('judo', 'Judo', 'combat', false, null),
  ('golf', 'Golf', 'precision', true, '[{"id":"holes","type":"number","min":0,"max":72,"priority":1}]')
on conflict (id) do update set extra_fields = excluded.extra_fields, is_active = excluded.is_active;
create temporary table f6_before on commit drop as select id, extra_fields, updated_at from public.sports;
create temporary table f6_version on commit drop as select public.titan_catalog_version_v1()->>'sports' as seen;

\ir ../../supabase/migrations/20270105200100_sport_progress_fields.sql
create temporary table f6_once on commit drop as select id, extra_fields from public.sports;
\ir ../../supabase/migrations/20270105200100_sport_progress_fields.sql

do $$
declare v jsonb; bad record;
begin
  assert not exists (select 1 from public.sports s join f6_once o using (id) where s.extra_fields is distinct from o.extra_fields), 'a second run changes nothing';
  assert (select seen from f6_version) is distinct from public.titan_catalog_version_v1()->>'sports', 'the devices are told to read the catalogue again';

  select extra_fields into v from public.sports where id = 'football';
  assert (select array_agg(x->>'id') from jsonb_array_elements(v) x) = array['position', 'score_for', 'match_result', 'session_type', 'quality_score'], 'after the measures of the sport, before the generic ones: ' || v;
  assert v->2->>'priority' = '3' and v->2->'options' = '["Victoire", "Nul", "Defaite"]' and v->2->'optional' = 'true', 'one result, three answers';
  assert not exists (select 1 from f6_before b, jsonb_array_elements(b.extra_fields) o where b.id = 'football' and not v @> jsonb_build_array(o)), 'no field already there is lost or changed';

  assert (select x->'options' from public.sports s, jsonb_array_elements(s.extra_fields) x where s.id = 'tennis' and x->>'id' = 'match_result') = '["Victoire", "Defaite", "Entrainement", "Nul"]', 'a racket match can end level, said last';
  assert (select count(*) from public.sports s, jsonb_array_elements(s.extra_fields) x where s.id = 'karting' and x->>'id' = 'venue' and x->>'label' = 'Piste préférée') = 1, 'a field written from the administration is kept';
  assert (select extra_fields->0->>'id' from public.sports where id = 'judo') = 'match_result', 'a sport without any field receives it';
  assert not exists (select 1 from public.sports s join f6_before b using (id) where s.id = 'golf' and (s.extra_fields is distinct from b.extra_fields or s.updated_at is distinct from b.updated_at)), 'golf already had everything';

  v := private.titan_merge_session_metrics_v1('football', '{"position":"Gardien"}', '{"match_result":"Nul","score_for":1}');
  assert v->>'match_result' = 'Nul' and v->>'position' = 'Gardien', 'a drawn match can be corrected';
  assert private.titan_merge_session_metrics_v1('rowing_machine', '{}', '{"distance_m":2000}')->'distance_m' = '2000', 'the metres of a rower';
  v := private.titan_merge_session_metrics_v1('athletics', '{"event":"Course","race_distance_m":100}', '{"event":"Lancer","throw_type":"Javelot"}');
  assert v->>'throw_type' = 'Javelot' and not v ? 'race_distance_m', 'a throw keeps no race distance';
  for bad in select * from (values ('football', '{"match_result":"Gagné"}'::jsonb), ('rowing_machine', '{"distance_m":-5}'), ('athletics', '{"event":"Saut","throw_type":"Poids"}'), ('golf', '{"match_result":"Nul"}')) t(sport, patch) loop
    begin
      perform private.titan_merge_session_metrics_v1(bad.sport, '{}', bad.patch);
      raise exception 'MISSING_VALIDATION: % %', bad.sport, bad.patch;
    exception when others then
      if sqlerrm not like '%EXTRAS_INVALID%' then raise; end if;
    end;
  end loop;
end $$;

-- The rollback written in the header: the fields go, the older ones stay, the sessions are not read.
update public.sports s set updated_at = now(), extra_fields = (select coalesce(jsonb_agg(f.value order by f.ord), '[]'::jsonb)
  from jsonb_array_elements(s.extra_fields) with ordinality f(value, ord)
  where not (f.value->>'id' in ('race_distance_m', 'jump_type', 'throw_type', 'venue') or (s.id = 'rowing_machine' and f.value->>'id' = 'distance_m')
    or (f.value->>'id' = 'match_result' and f.value->>'label' like 'Résultat d%')))
where jsonb_typeof(s.extra_fields) = 'array';
do $$
begin
  assert not exists (select 1 from public.sports s join f6_before b using (id) where s.id in ('football', 'rowing_machine', 'athletics', 'golf') and s.extra_fields is distinct from b.extra_fields), 'the way back gives the same catalogue';
end $$;
rollback;
