-- E4.1 (V183-07): one cordée of a group at a time, also through the ordinary invitation. When a proposal to set off again starts
-- (20261130104300, V1.8.3), the members who had not answered are invited to the new cordée; they could then join it with
-- titan_challenge_respond while already roped in another started proposal of the same finished cordée — two cordées of one group.
-- The rule of titan_cordee_suite_v1 (« a member already roped in a started proposal must leave it first », SUITE_ALREADY_IN) now applies to
-- that path too. Everything else of titan_challenge_respond is unchanged (same transitions, same errors, same answer).
-- Rollback: re-run the function body of 20261005200000_ascension_social.sql (section 3).
create or replace function public.titan_challenge_respond(p_id uuid, p_action text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare v_uid uuid := auth.uid(); v_status text;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  select status into v_status from public.titan_challenge_members where challenge_id = p_id and user_id = v_uid;
  if v_status is null then raise exception 'CHALLENGE_NOT_FOUND' using errcode = 'P0002'; end if;
  if p_action = 'join' and v_status = 'invited' and exists (select 1 from public.titan_challenges where id = p_id and ends_at > now()) then
    if exists (
      select 1 from private.titan_cordee_suites s
        join private.titan_cordee_suites o on o.from_id = s.from_id and o.status = 'started' and o.started_id is not null and o.started_id <> p_id
        join public.titan_challenge_members m on m.challenge_id = o.started_id and m.user_id = v_uid and m.status = 'joined'
        join public.titan_challenges n on n.id = o.started_id and n.summited_at is null and n.ends_at > now()
       where s.started_id = p_id and s.status = 'started') then
      raise exception 'SUITE_ALREADY_IN' using errcode = '22023';
    end if;
    update public.titan_challenge_members set status = 'joined', joined_at = now() where challenge_id = p_id and user_id = v_uid;
  elsif p_action = 'decline' and v_status = 'invited' then
    update public.titan_challenge_members set status = 'declined' where challenge_id = p_id and user_id = v_uid;
  elsif p_action = 'leave' and v_status = 'joined' then
    update public.titan_challenge_members set status = 'left' where challenge_id = p_id and user_id = v_uid;
  else
    raise exception 'CHALLENGE_TRANSITION_INVALID' using errcode = '22023';
  end if;
  return jsonb_build_object('status', (select status from public.titan_challenge_members where challenge_id = p_id and user_id = v_uid));
end;
$$;
