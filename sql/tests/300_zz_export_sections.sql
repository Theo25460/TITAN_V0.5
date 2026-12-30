-- E4.1 (V177-17, V192-07): the account export of the integrated candidate keeps every section added by V1.5 (adventure), V1.6 (journal,
-- imports, sources), V1.7.7 (GPS), V1.8 (cordée, clubs) and V1.9 (coaching), whatever the order in which the layers were wrapped.
begin;
do $$ begin
  perform set_config('titan.ex_u', gen_random_uuid()::text, true);
  insert into auth.users(id, raw_user_meta_data) values (current_setting('titan.ex_u')::uuid, '{}');
end $$;
set local role authenticated;
do $$
declare ex jsonb; missing text[];
begin
  perform set_config('request.jwt.claims', json_build_object('sub', current_setting('titan.ex_u'), 'role', 'authenticated')::text, true);
  ex := public.export_own_data();
  select array_agg(k order by k) into missing from unnest(array[
    -- V1.5 adventure
    'adventureBranches','adventureGuardians','adventureConsequences','adventureConsequenceEvents','adventureQuests','adventureRuns','adventureChronicleEvents',
    -- V1.6 journal, imports and sources
    'trainingLogs','trainingRevisions','importedActivities','importBatches','sourceConsents','sourceRuns',
    -- V1.7.7 GPS
    'routes','places',
    -- V1.8 cordée and clubs
    'cordeeRelays','cordeeRelayTurns','cordeeSuites','cordeeTitles','clubs','clubAgenda','clubMatches','clubSeasons',
    -- V1.9 coaching
    'coachAssignments','coachMessages','coachFeedback','coachPlans','coachPrograms','coachReviewDrafts','coachCycleReports','coachGroups',
    -- N2 session library
    'sessionTemplates','customExercises',
    -- N5 the Atlas
    'atlas',
    -- N4 outing map
    'privateZones','followedStretches',
    -- N7 performance laboratory
    'labLayout','labSummaries',
    -- F11 the week of friends
    'weekCheers',
    -- F18 the same session, each in their own sport
    'sharedSessions',
    -- F15 the chosen measure and the cairn
    'cairns',
    -- F41 the traces shown to friends
    'sharedTraces',
    -- The village
    'village'
  ]) k where not ex ? k;
  assert missing is null, 'export sections lost in the integrated candidate: ' || coalesce(missing::text, '');
end $$;
rollback;
