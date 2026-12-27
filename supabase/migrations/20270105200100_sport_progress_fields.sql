-- Mission F6 (27 December 2026) — what was missing to answer « est-ce que je progresse ? ». NOT APPLIED: owner's approval required.
--
-- Before: public.sports.extra_fields has no result for a football match, a judo bout or a game of pétanque, no distance for the rowing machine and no
-- place for a lap time. private.titan_merge_session_metrics_v1 refuses (EXTRAS_INVALID) the correction of a session that carries a field the
-- catalogue does not know.
-- Now, for the 93 sports listed below and eight racket sports, and nothing else:
--   * match_result (won, drawn, lost): 78 team, combat and target sports. The eight racket sports that could not say « Nul » can;
--   * distance_m: the rowing machine;
--   * race_distance_m, jump_type, throw_type: athletics, each shown for its own event only;
--   * venue: the track, the rink or the hill of a lap time or a jump. Two places are never compared.
-- Every field is optional and comes after the measures the sport already has. A field already there is left as it is, so a change made from the
-- administration is kept. List printed by `node tools/build-sport-metrics.mjs --sql-ajouts`, compared by tests/repere-champs.test.mjs.
--
-- The applications work with and without it. Without it, the new fields are not asked online: the answer reads what is already recorded and says
-- what is missing. With it, an older application shows them among the other measures of the sport: it already knows these four kinds of fields.
-- No session read or changed, no table, no column, no function, no right, no flag. The version of the catalogue moves by itself
-- (titan_sports_catalog_version), so every device reads the new list. Idempotent. The caller owns the transaction: never BEGIN/COMMIT here.
--
-- Rollback (the values already recorded in the sessions stay there):
--   update public.sports s set updated_at = now(), extra_fields = (select coalesce(jsonb_agg(f.value order by f.ord), '[]'::jsonb)
--     from jsonb_array_elements(s.extra_fields) with ordinality f(value, ord)
--     where not (f.value->>'id' in ('race_distance_m', 'jump_type', 'throw_type', 'venue') or (s.id = 'rowing_machine' and f.value->>'id' = 'distance_m')
--       or (f.value->>'id' = 'match_result' and f.value->>'label' like 'Résultat d%')))
--   where jsonb_typeof(s.extra_fields) = 'array';
--   « Nul » may stay in the racket sports: removing it would refuse the correction of a session that says it.

do $f6$
declare
  r record;
  v_place numeric;
  v_priority integer;
  v_fields jsonb;
begin
  for r in
    select s.id, coalesce(s.extra_fields, '[]'::jsonb) as fields, jsonb_agg(f.value order by f.ord) as missing
    from jsonb_array_elements('[
 {"sports":["volleyball","beach_volleyball","sitting_volleyball","futnet","sepak_takraw","football","futsal","beach_soccer","blind_football","basketball","basketball_3x3","wheelchair_basketball","netball","korfball","handball","beach_handball","tchoukball","rugby","rugby_sevens","wheelchair_rugby","american_football","flag_football","australian_rules_football","gaelic_football","hurling","camogie","ice_hockey","field_hockey","inline_hockey","floorball","bandy","ringette","underwater_hockey","underwater_rugby","water_polo","canoe_polo","lacrosse","lacrosse_sixes","baseball","softball","cricket","ultimate","dodgeball","goalball","kabaddi","kho_kho","cycle_ball","cycle_polo","polo","roller_derby"],"fields":[{"id":"match_result","label":"Résultat du match","type":"select","options":["Victoire","Nul","Defaite"]}]},
 {"sports":["boxing","thaiboxing","kickboxing","savate","mma","bjj","grappling","judo","wrestling","freestyle_wrestling","greco_roman_wrestling","sambo","sumo","hapkido","kung_fu","wushu","karate","taekwondo","fencing","kendo","arnis_eskrima","arm_wrestling","tug_of_war"],"fields":[{"id":"match_result","label":"Résultat de la rencontre","type":"select","options":["Victoire","Nul","Defaite"]}]},
 {"sports":["petanque","bocce","boccia","croquet","curling"],"fields":[{"id":"match_result","label":"Résultat de la partie","type":"select","options":["Victoire","Nul","Defaite"]}]},
 {"sports":["rowing_machine"],"fields":[{"id":"distance_m","label":"Distance","type":"number","unit":"m","min":0,"max":100000,"step":1,"chart":true,"aggregate":"sum"}]},
 {"sports":["athletics","para_athletics"],"fields":[{"id":"race_distance_m","label":"Distance de la course","type":"number","unit":"m","min":0,"max":100000,"step":1,"chart":true,"aggregate":"avg","visibleWhen":{"field":"event","equals":"Course"}},{"id":"jump_type","label":"Saut","type":"select","options":["Longueur","Triple saut","Hauteur","Perche"],"visibleWhen":{"field":"event","equals":"Saut"}},{"id":"throw_type","label":"Lancer","type":"select","options":["Poids","Disque","Javelot","Marteau","Massue"],"visibleWhen":{"field":"event","equals":"Lancer"}}]},
 {"sports":["karting","motocross"],"fields":[{"id":"venue","label":"Circuit","type":"text"}]},
 {"sports":["cycling_track","bmx_racing","bobsleigh","luge","skeleton"],"fields":[{"id":"venue","label":"Piste","type":"text"}]},
 {"sports":["speed_skating","short_track_speed_skating","ice_skating","inline_speed_skating"],"fields":[{"id":"venue","label":"Patinoire ou piste","type":"text"}]},
 {"sports":["ski_jumping"],"fields":[{"id":"venue","label":"Tremplin","type":"text"}]}
]'::jsonb) g(value)
    cross join lateral jsonb_array_elements_text(g.value->'sports') listed(id)
    join public.sports s on s.id = listed.id and jsonb_typeof(coalesce(s.extra_fields, '[]'::jsonb)) = 'array'
    cross join lateral jsonb_array_elements(g.value->'fields') with ordinality f(value, ord)
    where not exists (select 1 from jsonb_array_elements(coalesce(s.extra_fields, '[]'::jsonb)) o(value) where o.value->>'id' = f.value->>'id')
    group by s.id
  loop
    -- After the measures of the sport (priority under 100), before the older generic ones.
    select coalesce(max(o.ord) filter (where o.priority < 100), 0), coalesce(max(o.priority) filter (where o.priority < 100), 0)
      into v_place, v_priority
      from (select e.ord, case when e.value->>'priority' ~ '^[0-9]{1,6}$' then (e.value->>'priority')::integer else 100 end as priority
            from jsonb_array_elements(r.fields) with ordinality e(value, ord)) o;
    select jsonb_agg(x.value order by x.place) into v_fields from (
      select e.value, e.ord::numeric as place from jsonb_array_elements(r.fields) with ordinality e(value, ord)
      union all
      select m.value || jsonb_build_object('priority', v_priority + m.ord, 'optional', true), v_place + m.ord / 100.0
        from jsonb_array_elements(r.missing) with ordinality m(value, ord)
    ) x;
    update public.sports set extra_fields = v_fields, updated_at = now() where id = r.id;
  end loop;

  -- A racket match can end level. The answer comes last: nothing moves on the screen.
  update public.sports s set updated_at = now(), extra_fields = (
      select jsonb_agg(case when f.value->>'id' = 'match_result' and jsonb_typeof(f.value->'options') = 'array' and not f.value->'options' ? 'Nul'
        then jsonb_set(f.value, '{options}', f.value->'options' || '["Nul"]'::jsonb) else f.value end order by f.ord)
      from jsonb_array_elements(s.extra_fields) with ordinality f(value, ord))
    where s.id in ('tennis', 'padel', 'beach_tennis', 'platform_tennis', 'wheelchair_tennis', 'racketlon', 'racquetball', 'real_tennis')
      and jsonb_typeof(s.extra_fields) = 'array'
      and exists (select 1 from jsonb_array_elements(case when jsonb_typeof(s.extra_fields) = 'array' then s.extra_fields else '[]'::jsonb end) f(value)
                  where f.value->>'id' = 'match_result' and jsonb_typeof(f.value->'options') = 'array' and not f.value->'options' ? 'Nul');
end $f6$;
