-- Mission F14 (26 December 2026) — the stamp of the journal: one small answer that says whether anything changed. NOT APPLIED: owner's approval
-- required.
--
-- Before: a device that already holds the whole journal reads the manifest again at every page (id, revision, archived_at, status,
-- is_suspicious), 1 000 lines per request: five requests with 5 000 sessions, to learn most of the time that nothing changed.
-- Now: public.titan_journal_stamp_v1() gives { owner, count, stamp }. The stamp is the SHA-256 of those same lines, ordered by id. The device
-- computes it over its own copy (js/core/history-window.js, journalText): equal means the copy is the journal, and nothing else is read.
-- Different, or in the slightest doubt, the manifest is read as before.
--
-- No clock, no counter and nothing stored: the stamp is computed from the sessions themselves at each call, so it cannot be late, nor be
-- forgotten by a function that changes a session. A correction, an archive, a review, a removal or a session of another device changes a line.
--
-- SECURITY INVOKER: row level security applies, as for the manifest it replaces, and only the caller's own sessions are read, even for an
-- administrator. Read only: no table, no column, no index, no row changed. The applications work with and without it. Idempotent. The caller owns
-- the transaction: never BEGIN/COMMIT here.
--
-- Rollback: tools/db/rollback/v2-25.sql, for the whole package (what is lost, what is kept, replayed by tools/db/rollback/run.sh).
create or replace function public.titan_journal_stamp_v1()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $function$
  select jsonb_build_object(
    'owner', (select auth.uid()),
    'count', count(*),
    -- to_jsonb writes the date as the API does: the device compares texts, never instants.
    'stamp', encode(sha256(convert_to(coalesce(string_agg(
      l.id::text || '|' || coalesce(nullif(l.revision, 0), 1) || '|' || coalesce(to_jsonb(l.archived_at) #>> '{}', '') || '|' || coalesce(l.status, '')
        || '|' || case when l.is_suspicious then '1' else '0' end, E'\n' order by l.id), ''), 'UTF8')), 'hex'))
  from public.training_logs l
  where l.user_id = (select auth.uid());
$function$;
revoke all on function public.titan_journal_stamp_v1() from public, anon;
grant execute on function public.titan_journal_stamp_v1() to authenticated;

notify pgrst, 'reload schema';
