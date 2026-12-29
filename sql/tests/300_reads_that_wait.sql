-- F14 (« Un carnet léger et une panne calme »): when the server is down, the applications let some readings wait (js/core/serveur-calme.js,
-- LECTURES). An action must never be in that list: it would look refused when nobody had asked the server. tests/serveur-calme.test.mjs checks
-- that this file names the same functions; here PostgreSQL says what each one is allowed to do.
do $$
declare
  -- STABLE: PostgreSQL itself refuses that they write anything.
  reads text[] := string_to_array('titan_ad_reward_status_v1 titan_adventure_branch_snapshot_v1 titan_adventure_campaign_snapshot_v1 titan_adventure_chronicles_v1 '
    || 'titan_adventure_consequences_v1 titan_adventure_guardian_snapshot_v1 titan_adventure_quests_v1 titan_adventure_rpg_snapshot_v1 '
    || 'titan_adventure_snapshot titan_analysis_views titan_atelier titan_blocks_v1 titan_cadence_week_status_v1 titan_capsules_v1 '
    || 'titan_catalog_version_v1 titan_challenge_links_v1 titan_chapters_v1 titan_club_discover_v1 titan_club_my_v1 titan_club_week_v1 '
    || 'titan_coach_checkins_v1 titan_coach_last_sessions_v1 titan_coach_messages_v1 titan_coach_templates_v1 titan_coach_unread_v1 '
    || 'titan_common_quest_v1 titan_compare_periods titan_daily_activity_v1 titan_displayed_title titan_expedition_titles titan_faction_v1 '
    || 'titan_feature_flags_v1 titan_garmin_status_v1 titan_get_progression_snapshot titan_guild_history_v1 titan_import_batches_v1 '
    || 'titan_journal_stamp_v1 titan_journey_snapshot_v1 titan_live_world_v1 titan_my_appeals_v1 titan_my_review_state_v1 '
    || 'titan_my_verification_requests_v1 titan_pantheon_v1 titan_periodic_quests_v1 titan_pioneer_v1 titan_places_v1 titan_polls_v1 '
    || 'titan_practice_report titan_public_card_settings titan_public_card_showcase titan_roadmap_v1 titan_route_for_event_v1 '
    || 'titan_routes_v1 titan_routes_v2 titan_session_changes_v1 titan_session_gaps_v1 titan_session_library_v1 titan_session_matches_v1 '
    || 'titan_showcase_v1 titan_source_center_v1 titan_sources_v1 titan_world_goal_v1 '
    || 'titan_club_refuge_v1 titan_defis_v1 titan_feed_v1 titan_moment_traces_v1 titan_friend_cairns_v1 titan_meme_seance_v1 titan_outings_v1 titan_proposals_v1 '
    || 'titan_regularity_v1 titan_sport_profile_v1 titan_waiting_v1', ' ');
  -- They tidy what is over while they read; the next reading does it as well. None takes a decision of the person.
  tidying text[] := string_to_array('titan_buddy_v1 titan_club_agenda_v1 titan_club_match_v1 titan_club_season_v1 titan_cordees_v1 titan_get_my_guild '
    || 'titan_list_guild_messages titan_my_plan_v1 titan_ranking_v1 titan_season_v1 titan_social_digest_v1 titan_social_overview titan_crew_v1', ' ');
  name text; found integer;
begin
  assert current_database() like 'titan\_test\_%' escape '\', 'disposable database required';
  foreach name in array reads || tidying loop
    select count(*) into found from pg_proc where pronamespace = 'public'::regnamespace and proname = name;
    assert found > 0, name || ': no such function';
  end loop;
  select string_agg(proname, ', ') into name from pg_proc where pronamespace = 'public'::regnamespace and proname = any (reads) and provolatile = 'v';
  assert name is null, 'these readings are allowed to write: ' || name;
end $$;
