-- N9: the coach sends the checked request « kind » under the identifier « op » and keeps the transaction open « hold » seconds. fin: commit, or
-- rollback for a connection cut before the server finished.
begin;
select set_config('request.jwt.claims', json_build_object('sub', (select v from public.cs_ids where k = 'c'), 'role', 'authenticated')::text, true) \g /dev/null
set local role authenticated;
\set ON_ERROR_STOP 0
select 'envoi', r->>'already' as already,
       (select count(*) from jsonb_array_elements(r->'rows') x where x->>'status' = 'sent') as sent,
       (select count(*) from jsonb_array_elements(r->'rows') x where x->>'error' = 'COACH_CONFLICT') as conflicts, coalesce(r->>'id', '-') as series
  from (select public.titan_coach_series_v1('send', (select ask from public.cs_asks where kind = :'kind') || jsonb_build_object('op_id', :'op')) r) q;
select pg_sleep(:hold) \g /dev/null
:fin;
