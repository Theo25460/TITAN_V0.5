-- F4: the snapshot of the adventure and the claim of a chapter count each proof once, with the same answer as before. Synthetic accounts, full rollback.
begin;
set local track_functions = 'all';
create temp table people as select n, gen_random_uuid() as id from generate_series(1, 12) n;
grant select on people to authenticated;
do $$
begin
  set local session_replication_role = replica;
  insert into auth.users (id, raw_user_meta_data) select id, '{}' from people;
  insert into public.profiles (id, username, friend_code, created_at) select id, 'Fictif ' || n, 'TN-' || translate(lpad(n::text, 6, '0'), '01', 'YZ'), now() - interval '90 days' from people;
  insert into public.adventure_profiles (user_id, revision) select id, 5 from people;
  -- Both routes, chapters under way, a finished world, a world never entered, a player without personal objectives.
  insert into public.adventure_progress (user_id, world_id, chapter, route, timezone, started_at, quest_profile, main_objective)
    select p.id, w.id, 1 + (p.n * w.k) % 10, case when p.n % 2 = 0 then 'journal' else 'rhythm' end, 'Europe/Paris', now() - (3 + p.n) * interval '1 day',
           case when p.n <> 5 then '{"daysTarget":3,"effortTarget":120}'::jsonb end, '{"days":2,"effort":60}' from people p cross join (values ('aube', 1), ('marees', 2), ('forge', 3), ('aurores', 7)) w(id, k) where (p.n + w.k) % 5 <> 0;
  insert into public.training_logs (user_id, sport, val, unit, xp, date, created_at, details)
    select p.id, 'yoga', 30, 'min', 10, now() - (k * 19 + p.n) * interval '1 hour', now() - (k * 19 + p.n) * interval '1 hour',
           jsonb_strip_nulls(jsonb_build_object('serverReward', (p.n + k) % 9 <> 0, 'duration', 10 + 7 * k, 'note', case when (k + p.n) % 3 = 0 then 'Une note assez longue' end, 'effort', jsonb_build_object('effort_minutes', 10 + 7 * k)))
      from people p cross join generate_series(0, 14) k where p.n < 12;
  set local session_replication_role = origin;
end $$;
create function pg_temp.calls(p_name text) returns bigint language sql as $$ select coalesce((select calls from pg_stat_xact_user_functions where funcname = p_name), 0) $$;

set local role authenticated;
do $$
declare
  u record; w record; s jsonb; c jsonb; before bigint; days integer := 0; notes integer := 0; empty integer := 0;
begin
  for u in select * from people order by n loop
    perform set_config('request.jwt.claims', json_build_object('sub', u.id, 'role', 'authenticated')::text, true);
    before := pg_temp.calls('titan_adventure_evidence');
    s := public.titan_adventure_snapshot();
    assert pg_temp.calls('titan_adventure_evidence') - before = 4, 'four worlds, four counts, not eight: ' || (pg_temp.calls('titan_adventure_evidence') - before);
    assert jsonb_array_length(s -> 'campaigns') = 4 and s ->> 'version' = '4';
    for c in select * from jsonb_array_elements(s -> 'campaigns') loop
      assert c -> 'evidence' = public.titan_adventure_evidence(c ->> 'id'), 'the proofs of ' || (c ->> 'id');
      assert c -> 'quests' is not distinct from coalesce(public.titan_adventure_quests(c ->> 'id'), 'null'::jsonb), 'the objectives of ' || (c ->> 'id');
      -- The previous writing of the third objective: any session of the journal kept as a proof with a note.
      if c -> 'quests' <> 'null'::jsonb then
        assert (select (q ->> 'complete')::boolean from jsonb_array_elements(c #> '{quests,items}') q where q ->> 'id' = 'note')
          = exists (select 1 from public.training_logs l where l.user_id = u.id and l.id::text in (select jsonb_array_elements_text(c #> '{evidence,source_ids}')) and length(trim(coalesce(l.details ->> 'note', ''))) >= 10), 'the note';
        notes := notes + (select count(*) from jsonb_array_elements(c #> '{quests,items}') q where q ->> 'id' = 'note' and (q ->> 'complete')::boolean);
      else empty := empty + 1; end if;
      days := days + (c #>> '{evidence,days}')::integer;
    end loop;
  end loop;
  assert days > 30 and notes > 5 and empty > 5, 'the comparison holds something: ' || days || ', ' || notes || ', ' || empty;
end $$;

-- Claiming a chapter: the proofs once, then the snapshot of the answer (four worlds).
do $$
declare me uuid := (select id from people where n = 1); before bigint; s jsonb; q jsonb;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', me, 'role', 'authenticated')::text, true);
  q := public.titan_adventure_quests('aube');
  before := pg_temp.calls('titan_adventure_evidence');
  s := public.titan_adventure_action('claim', 'aube', null, null, 5, 2, null);
  assert pg_temp.calls('titan_adventure_evidence') - before = 5, 'five counts, not ten: ' || (pg_temp.calls('titan_adventure_evidence') - before);
  assert (select (c ->> 'chapter')::integer from jsonb_array_elements(s -> 'campaigns') c where c ->> 'id' = 'aube') = 3, 'the chapter is won: ' || (s -> 'campaigns')::text;
  assert (select coalesce(jsonb_agg(r -> 'quest_id' order by r ->> 'quest_id'), '[]') from jsonb_array_elements(s -> 'quest_rewards') r)
    = (select coalesce(jsonb_agg(i -> 'id' order by i ->> 'id'), '[]') from jsonb_array_elements(q -> 'items') i where (i ->> 'complete')::boolean) and jsonb_array_length(s -> 'quest_rewards') > 0, 'the keepsakes of the objectives that were complete: ' || q::text;
end $$;
-- Given the proofs of someone else, the private function finds nothing: neither its note nor its chapter.
do $$
declare me uuid := (select id from people where n = 12); other uuid := (select id from people where n = 3); proofs jsonb; q jsonb; seen boolean;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', other, 'role', 'authenticated')::text, true);
  select public.titan_adventure_evidence(w) into proofs from unnest(array['aube', 'marees', 'forge']) w where exists (select 1 from jsonb_array_elements(public.titan_adventure_quests(w) -> 'items') i where i ->> 'id' = 'note' and (i ->> 'complete')::boolean) limit 1;
  assert jsonb_array_length(proofs -> 'source_ids') > 0, 'the other player has a note among its proofs';
  perform set_config('request.jwt.claims', json_build_object('sub', me, 'role', 'authenticated')::text, true);
  q := private.titan_adventure_quests_from('aube', proofs);
  assert q is not null and not (select (i ->> 'complete')::boolean from jsonb_array_elements(q -> 'items') i where i ->> 'id' = 'note'), 'the note of someone else is not read: ' || q::text;
end $$;
reset role;
do $$ begin
  assert not has_function_privilege('anon', 'private.titan_adventure_quests_from(text,jsonb)', 'execute'), 'closed to visitors';
end $$;
rollback;
