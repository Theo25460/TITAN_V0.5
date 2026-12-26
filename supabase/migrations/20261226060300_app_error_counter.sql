-- R6 (26/12/2026) — voluntary error reports of the application. PREPARED, NOT APPLIED: production needs the owner's written consent.
-- When a screen of the application breaks, the error stays in the phone's console and nobody learns it (audit 05, F10). The error screen now
-- offers « Envoyer un rapport »: one line of a COUNTER, never a message nor an account.
--
--   private.titan_app_errors          day, system, version of the application, screen, kind of error, number of reports. 90 days,
--                                     applied by the hourly task of 20261226060100 (and at each new line).
--                                     For the owner, in the SQL editor: select * from private.titan_app_errors order by day desc, reports desc;
--   public.titan_report_app_error_v1  adds one to the line. Four short codes, each with a strict shape: a sentence, an e-mail or an
--                                     identifier (UUID) cannot pass. auth.uid() is never read.
--
-- Open to a visitor too: the application can break before the sign-in. What a stranger could do with it is bounded: at most 300 different
-- lines a day, a line stops counting at 10,000, nothing is readable, nothing else is written.
-- Without this migration the application offers to write an e-mail instead. The caller owns the transaction: never BEGIN/COMMIT here.
-- Rollback: drop function public.titan_report_app_error_v1(text, text, text, text); drop table private.titan_app_errors.

create table if not exists private.titan_app_errors (
  day date not null default current_date,
  platform text not null check (platform in ('android', 'ios')),
  version text not null check (version ~ '^[0-9]{1,3}(\.[0-9]{1,3}){0,3} \([0-9]{1,9}\)$'),
  screen text not null check (screen ~ '^[A-Z][A-Za-z]{0,39}$'),
  code text not null check (code ~ '^[A-Z][A-Za-z]{0,39}(:[A-Z][A-Za-z]{0,39})?$'),
  reports integer not null default 1,
  primary key (day, platform, version, screen, code)
);
alter table private.titan_app_errors enable row level security;
revoke all on table private.titan_app_errors from public, anon, authenticated, service_role;

create or replace function public.titan_report_app_error_v1(p_platform text, p_version text, p_screen text, p_code text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_found boolean;
begin
  update private.titan_app_errors e set reports = least(e.reports + 1, 10000)
    where e.day = current_date and e.platform = p_platform and e.version = p_version and e.screen = p_screen and e.code = p_code;
  v_found := found;
  if not v_found then
    delete from private.titan_app_errors where day < current_date - 90;
    if (select count(*) from private.titan_app_errors where day = current_date) >= 300 then
      return jsonb_build_object('version', 1, 'counted', false);
    end if;
    insert into private.titan_app_errors as e (platform, version, screen, code) values (p_platform, p_version, p_screen, p_code)
      on conflict (day, platform, version, screen, code) do update set reports = least(e.reports + 1, 10000);
  end if;
  return jsonb_build_object('version', 1, 'counted', true);
exception when check_violation or not_null_violation then
  raise exception 'APP_ERROR_INVALID' using errcode = '22023';
end;
$function$;
revoke all on function public.titan_report_app_error_v1(text, text, text, text) from public;
grant execute on function public.titan_report_app_error_v1(text, text, text, text) to anon, authenticated;
