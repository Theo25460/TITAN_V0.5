-- Mission R4 — the day and the week of a session, in the zone it was recorded in (details.timezone, Europe/Paris otherwise), and the
-- active day: ten minutes of practice in the day, all sports together, in one or several times.
-- The table below is the ONLY copy: tests/jour-actif.test.mjs reads this file and replays the same cases with js/training-store.js.
-- « sessions »: at (instant), timezone, then the expected day and the Monday of its week.
-- « active »: sessions of one player [at, timezone, minutes], then the expected active days.
begin;
create temporary table qa_day_cases(doc jsonb) on commit drop;
insert into qa_day_cases values ($cases$
{
  "sessions": [
    { "name": "Paris, un mardi soir", "at": "2026-12-22T18:00:00Z", "timezone": "Europe/Paris", "day": "2026-12-22", "week": "2026-12-21" },
    { "name": "Paris, lundi 28 décembre à 0 h 30 : semaine du 28, pas du 21", "at": "2026-12-27T23:30:00Z", "timezone": "Europe/Paris", "day": "2026-12-28", "week": "2026-12-28" },
    { "name": "Paris, dimanche à 23 h 59", "at": "2026-12-27T22:59:59Z", "timezone": "Europe/Paris", "day": "2026-12-27", "week": "2026-12-21" },
    { "name": "Paris, lundi à minuit pile", "at": "2026-12-27T23:00:00Z", "timezone": "Europe/Paris", "day": "2026-12-28", "week": "2026-12-28" },
    { "name": "Paris, 29 décembre 2026", "at": "2026-12-29T17:00:00Z", "timezone": "Europe/Paris", "day": "2026-12-29", "week": "2026-12-28" },
    { "name": "Paris, 1er janvier 2027 à 0 h 15 : la semaine commence en 2026", "at": "2026-12-31T23:15:00Z", "timezone": "Europe/Paris", "day": "2027-01-01", "week": "2026-12-28" },
    { "name": "Martinique, 31 décembre 2026 au soir", "at": "2027-01-01T01:30:00Z", "timezone": "America/Martinique", "day": "2026-12-31", "week": "2026-12-28" },
    { "name": "Martinique, mardi à 21 h 30", "at": "2026-12-16T01:30:00Z", "timezone": "America/Martinique", "day": "2026-12-15", "week": "2026-12-14" },
    { "name": "Martinique, dimanche à 21 h 30 : encore cette semaine", "at": "2026-12-21T01:30:00Z", "timezone": "America/Martinique", "day": "2026-12-20", "week": "2026-12-14" },
    { "name": "Martinique, minuit pile", "at": "2026-12-21T04:00:00Z", "timezone": "America/Martinique", "day": "2026-12-21", "week": "2026-12-21" },
    { "name": "La Réunion, lundi à 1 h", "at": "2026-12-20T21:00:00Z", "timezone": "Indian/Reunion", "day": "2026-12-21", "week": "2026-12-21" },
    { "name": "La Réunion, dimanche à 23 h 45", "at": "2026-12-20T19:45:00Z", "timezone": "Indian/Reunion", "day": "2026-12-20", "week": "2026-12-14" },
    { "name": "New York, samedi à 23 h", "at": "2026-12-20T04:00:00Z", "timezone": "America/New_York", "day": "2026-12-19", "week": "2026-12-14" },
    { "name": "Auckland, lundi matin, dimanche soir à Paris", "at": "2026-12-20T19:00:00Z", "timezone": "Pacific/Auckland", "day": "2026-12-21", "week": "2026-12-21" },
    { "name": "Calcutta, une demi-heure de décalage", "at": "2026-12-20T18:30:00Z", "timezone": "Asia/Kolkata", "day": "2026-12-21", "week": "2026-12-21" },
    { "name": "Katmandou, trois quarts d'heure de décalage", "at": "2026-12-20T18:14:59Z", "timezone": "Asia/Kathmandu", "day": "2026-12-20", "week": "2026-12-14" },
    { "name": "Passage à l'heure d'été, 28 mars 2027 à minuit", "at": "2027-03-27T23:00:00Z", "timezone": "Europe/Paris", "day": "2027-03-28", "week": "2027-03-22" },
    { "name": "Passage à l'heure d'été, une minute avant", "at": "2027-03-28T00:59:00Z", "timezone": "Europe/Paris", "day": "2027-03-28", "week": "2027-03-22" },
    { "name": "Passage à l'heure d'été, dimanche à 23 h 59", "at": "2027-03-28T21:59:00Z", "timezone": "Europe/Paris", "day": "2027-03-28", "week": "2027-03-22" },
    { "name": "Passage à l'heure d'été, lundi à minuit", "at": "2027-03-28T22:00:00Z", "timezone": "Europe/Paris", "day": "2027-03-29", "week": "2027-03-29" },
    { "name": "Passage à l'heure d'hiver, 31 octobre 2027 à minuit", "at": "2027-10-30T22:00:00Z", "timezone": "Europe/Paris", "day": "2027-10-31", "week": "2027-10-25" },
    { "name": "Passage à l'heure d'hiver, l'heure répétée", "at": "2027-10-31T01:30:00Z", "timezone": "Europe/Paris", "day": "2027-10-31", "week": "2027-10-25" },
    { "name": "Passage à l'heure d'hiver, dimanche à 23 h 59", "at": "2027-10-31T22:59:00Z", "timezone": "Europe/Paris", "day": "2027-10-31", "week": "2027-10-25" },
    { "name": "Passage à l'heure d'hiver, lundi à minuit", "at": "2027-10-31T23:00:00Z", "timezone": "Europe/Paris", "day": "2027-11-01", "week": "2027-11-01" },
    { "name": "29 février 2028 à 0 h 30", "at": "2028-02-28T23:30:00Z", "timezone": "Europe/Paris", "day": "2028-02-29", "week": "2028-02-28" },
    { "name": "29 février 2028 en Martinique", "at": "2028-03-01T03:59:00Z", "timezone": "America/Martinique", "day": "2028-02-29", "week": "2028-02-28" },
    { "name": "Sans fuseau : Paris", "at": "2026-12-20T23:30:00Z", "timezone": null, "day": "2026-12-21", "week": "2026-12-21" },
    { "name": "Fuseau vide : Paris", "at": "2026-12-20T23:30:00Z", "timezone": "", "day": "2026-12-21", "week": "2026-12-21" },
    { "name": "Fuseau inconnu : Paris", "at": "2026-12-20T23:30:00Z", "timezone": "Mars/Olympus", "day": "2026-12-21", "week": "2026-12-21" },
    { "name": "Décalage écrit à la main : Paris", "at": "2026-12-20T23:30:00Z", "timezone": "UTC+5", "day": "2026-12-21", "week": "2026-12-21" },
    { "name": "Fuseau qui n'est pas un texte : Paris", "at": "2026-12-20T23:30:00Z", "timezone": 3, "day": "2026-12-21", "week": "2026-12-21" },
    { "name": "Abréviation : Paris", "at": "2026-07-19T22:30:00Z", "timezone": "CET", "day": "2026-07-20", "week": "2026-07-20" },
    { "name": "Nom inventé suivi d'un décalage : Paris", "at": "2026-12-20T23:30:00Z", "timezone": "Mars/Olympus5", "day": "2026-12-21", "week": "2026-12-21" },
    { "name": "Décalage de plusieurs jours écrit dans un nom : Paris", "at": "2026-12-20T23:30:00Z", "timezone": "Etc/GMT+99", "day": "2026-12-21", "week": "2026-12-21" },
    { "name": "Décalage fixe reconnu", "at": "2026-12-20T03:30:00Z", "timezone": "Etc/GMT+4", "day": "2026-12-19", "week": "2026-12-14" },
    { "name": "Temps universel", "at": "2026-12-20T23:30:00Z", "timezone": "UTC", "day": "2026-12-20", "week": "2026-12-14" }
  ],
  "active": [
    { "name": "Martinique, mardi, jeudi et dimanche à 21 h 30 : trois jours dans la semaine", "sessions": [["2026-01-07T01:30:00Z", "America/Martinique", 40], ["2026-01-09T01:30:00Z", "America/Martinique", 40], ["2026-01-12T01:30:00Z", "America/Martinique", 40]], "days": ["2026-01-06", "2026-01-08", "2026-01-11"] },
    { "name": "Dix minutes pile", "sessions": [["2026-01-06T18:00:00Z", "Europe/Paris", 10]], "days": ["2026-01-06"] },
    { "name": "Neuf minutes et demie ne suffisent pas", "sessions": [["2026-01-06T18:00:00Z", "Europe/Paris", 9.5]], "days": [] },
    { "name": "Deux fois cinq minutes le même jour", "sessions": [["2026-01-06T07:00:00Z", "Europe/Paris", 5], ["2026-01-06T18:00:00Z", "Europe/Paris", 5]], "days": ["2026-01-06"] },
    { "name": "Deux fois cinq minutes, avant et après minuit : deux jours, aucun actif", "sessions": [["2026-01-06T22:50:00Z", "Europe/Paris", 5], ["2026-01-06T23:10:00Z", "Europe/Paris", 5]], "days": [] },
    { "name": "Trois séances le même jour ne font qu'un jour", "sessions": [["2026-01-06T07:00:00Z", "Europe/Paris", 30], ["2026-01-06T12:00:00Z", "Europe/Paris", 30], ["2026-01-06T18:00:00Z", "Europe/Paris", 30]], "days": ["2026-01-06"] },
    { "name": "Un voyage : le même jour écrit dans deux fuseaux", "sessions": [["2026-01-06T08:00:00Z", "Europe/Paris", 6], ["2026-01-07T01:00:00Z", "America/Martinique", 6]], "days": ["2026-01-06"] },
    { "name": "La nuit du passage à l'heure d'été", "sessions": [["2026-03-29T00:30:00Z", "Europe/Paris", 5], ["2026-03-29T01:30:00Z", "Europe/Paris", 5]], "days": ["2026-03-29"] }
  ]
}
$cases$::jsonb);

do $$
declare c jsonb; v_day date; v_got date[]; v_want date[];
begin
  assert (select jsonb_array_length(doc -> 'sessions') from qa_day_cases) >= 30, 'the table is complete';
  for c in select jsonb_array_elements(doc -> 'sessions') from qa_day_cases loop
    v_day := private.titan_session_day((c ->> 'at')::timestamptz, jsonb_build_object('timezone', c -> 'timezone'));
    assert v_day = (c ->> 'day')::date, format('%s: day %s, expected %s', c ->> 'name', v_day, c ->> 'day');
    assert date_trunc('week', v_day)::date = (c ->> 'week')::date, format('%s: week', c ->> 'name');
  end loop;
  assert private.titan_session_day(timestamptz '2026-12-20T23:30:00Z', null) = date '2026-12-21', 'no details at all: Paris';
end $$;

-- The active days, read through the function every counter uses, on real rows.
do $$
declare c jsonb; s jsonb; u uuid; v_got date[]; v_want date[];
begin
  for c in select jsonb_array_elements(doc -> 'active') from qa_day_cases loop
    u := gen_random_uuid();
    insert into auth.users(id, raw_user_meta_data) values (u, '{}');
    for s in select jsonb_array_elements(c -> 'sessions') loop
      insert into public.training_logs(user_id, sport, val, unit, xp, date, details, created_at)
      values (u, 'yoga', (s ->> 2)::numeric, 'min', 1, (s ->> 0)::timestamptz,
        jsonb_build_object('serverReward', true, 'timezone', s -> 1, 'duration', s -> 2, 'effort', jsonb_build_object('minutes', s -> 2, 'effort_minutes', s -> 2)), now());
    end loop;
    select coalesce(array_agg(x::date order by x::date), '{}') into v_want from jsonb_array_elements_text(c -> 'days') x;
    select coalesce(array_agg(d.day order by d.day), '{}') into v_got
      from private.titan_day_totals(u, date '2020-01-01', date '2030-01-01') d where d.active;
    assert v_got = v_want, format('%s: %s, expected %s', c ->> 'name', v_got, v_want);
    -- A calendar window keeps the sessions of its own days, whatever the hour in Paris.
    if v_want <> '{}' then
      select coalesce(array_agg(d.day order by d.day), '{}') into v_got
        from private.titan_day_totals(u, v_want[1], v_want[1] + 1) d where d.active;
      assert v_got = v_want[1:1], format('%s: first day alone, got %s', c ->> 'name', v_got);
    end if;
  end loop;
end $$;
rollback;
