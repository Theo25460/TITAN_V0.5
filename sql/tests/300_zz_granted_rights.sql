-- R1: every write right and every SECURITY DEFINER function a visitor (anon) or a player (authenticated) holds, compared with an
-- approved list. A new right, or a new function left executable, fails here until someone writes it down on purpose.
--
-- The test failed and the right is intended? Add its line below, in the same pull request, and say there why row level security or
-- the function itself is enough to protect it. Otherwise, revoke it in the migration:
--   revoke insert, update, delete, truncate on public.my_table from anon, authenticated;
--   revoke all on function public.my_function(uuid) from public, anon, authenticated;
-- A right that no longer exists fails too: remove its line, so the list never approves in advance.
--
-- Most of the table rights of « authenticated » serve the administration screen and are filtered row by row by the policies
-- (private.titan_is_admin); sql/tests/300_client_writes.sql and 300_user_isolation.sql prove a player gets nothing from them.
begin;
do $$ begin
  assert current_database() like 'titan\_test\_%' escape '\', 'disposable database required';
end $$;

create temporary table qa_rights_approved(line text primary key) on commit drop;
insert into qa_rights_approved(line) select trim(l) from unnest(string_to_array($approved$
table anon INSERT public.analytics_events
table authenticated DELETE public.analytics_events
table authenticated DELETE public.announcements
table authenticated DELETE public.bosses
table authenticated DELETE public.bug_reports
table authenticated DELETE public.contact_messages
table authenticated DELETE public.content_blocks
table authenticated DELETE public.contest_draws
table authenticated DELETE public.contest_entries
table authenticated DELETE public.creatures
table authenticated DELETE public.dynamic_pages
table authenticated DELETE public.friendships
table authenticated DELETE public.influencers
table authenticated DELETE public.lore_chapters
table authenticated DELETE public.mobs
table authenticated DELETE public.premium_access
table authenticated DELETE public.referrals
table authenticated DELETE public.shop_items
table authenticated DELETE public.site_settings
table authenticated DELETE public.sports
table authenticated DELETE public.titan_expeditions
table authenticated DELETE public.titan_public_stats_cache
table authenticated INSERT public.admin_logs
table authenticated INSERT public.analytics_events
table authenticated INSERT public.announcements
table authenticated INSERT public.bosses
table authenticated INSERT public.content_blocks
table authenticated INSERT public.contest_draws
table authenticated INSERT public.contest_entries
table authenticated INSERT public.creatures
table authenticated INSERT public.dynamic_pages
table authenticated INSERT public.influencers
table authenticated INSERT public.lore_chapters
table authenticated INSERT public.mobs
table authenticated INSERT public.premium_access
table authenticated INSERT public.referrals
table authenticated INSERT public.shop_items
table authenticated INSERT public.site_settings
table authenticated INSERT public.sport_goals
table authenticated INSERT public.sports
table authenticated INSERT public.titan_expeditions
table authenticated INSERT public.titan_public_stats_cache
table authenticated UPDATE public.analytics_events
table authenticated UPDATE public.announcements
table authenticated UPDATE public.bosses
table authenticated UPDATE public.bug_reports
table authenticated UPDATE public.contact_messages
table authenticated UPDATE public.content_blocks
table authenticated UPDATE public.contest_draws
table authenticated UPDATE public.contest_entries
table authenticated UPDATE public.creatures
table authenticated UPDATE public.dynamic_pages
table authenticated UPDATE public.influencers
table authenticated UPDATE public.lore_chapters
table authenticated UPDATE public.mobs
table authenticated UPDATE public.premium_access
table authenticated UPDATE public.profiles
table authenticated UPDATE public.referrals
table authenticated UPDATE public.shop_items
table authenticated UPDATE public.site_settings
table authenticated UPDATE public.sport_goals
table authenticated UPDATE public.sports
table authenticated UPDATE public.titan_expeditions
table authenticated UPDATE public.titan_public_stats_cache
table authenticated UPDATE public.training_logs
function anon private.titan_admin_role_for(uuid)
function anon private.titan_is_admin(uuid)
function anon private.titan_is_moderator_or_admin(uuid)
function anon public.titan_catalog_version_v1()
function anon public.titan_challenge_link_preview_v1(text)
function anon public.titan_feature_flags_v1()
function anon public.titan_friend_link_preview_v1(text)
function anon public.titan_health_v1()
function anon public.titan_public_card(text)
function anon public.titan_public_card_showcase(text)
function anon public.titan_public_card_title(text)
function authenticated private.titan_admin_assert()
function authenticated private.titan_admin_dashboard_v1()
function authenticated private.titan_admin_capacity_v1()
function authenticated private.titan_adventure_quests_from(text, jsonb)
function authenticated private.titan_adventure_days_elsewhere(text)
function authenticated private.titan_admin_first_weeks_v1()
function authenticated private.titan_admin_get_context_v1()
function authenticated private.titan_admin_grant_premium_v1(uuid, text, text, timestamp with time zone, boolean, text)
function authenticated private.titan_admin_list_profiles_v1(text, text, text, text, integer, integer)
function authenticated private.titan_admin_log_v1(text, text, text, jsonb, jsonb, text)
function authenticated private.titan_admin_revoke_premium_v1(uuid, text)
function authenticated private.titan_admin_role_for(uuid)
function authenticated private.titan_admin_run_contest_draw_v1(text, text)
function authenticated private.titan_admin_update_profile_v1(uuid, jsonb, text)
function authenticated private.titan_admin_upsert_row_v1(text, text, jsonb, text)
function authenticated private.titan_adventure_action(text, text, text, text, integer, integer, text)
function authenticated private.titan_appearance(uuid)
function authenticated private.titan_coach_portal(text, jsonb)
function authenticated private.titan_complete_session(uuid, integer, jsonb, text)
function authenticated private.titan_cosmetic_owned(uuid, text)
function authenticated private.titan_is_admin(uuid)
function authenticated private.titan_is_moderator_or_admin(uuid)
function authenticated private.titan_journey_snapshot_v1()
function authenticated private.titan_journey_sync_v1()
function authenticated private.titan_live_build_v1(text)
function authenticated private.titan_live_settle_v1(uuid)
function authenticated private.titan_live_world_v1()
function authenticated private.titan_my_blocks()
function authenticated private.titan_my_guild_id()
function authenticated private.titan_progression_snapshot_v78()
function authenticated private.titan_session_rejoined_v1(uuid)
function authenticated private.titan_update_session_elevation_v1(uuid, integer, jsonb)
function authenticated private.titan_update_training_session(uuid, integer, jsonb)
function authenticated public.delete_own_account()
function authenticated public.export_own_data()
function authenticated public.titan_ad_reward_status_v1()
function authenticated public.titan_convalescence_v1(boolean)
function authenticated public.titan_day_coins_claim_v1()
function authenticated public.titan_admin_feature_flag_set_v1(text, boolean, integer, text, timestamp with time zone, boolean)
function authenticated public.titan_admin_feature_flags_v1()
function authenticated public.titan_adventure_branch_action_v1(text, text, integer, integer, text)
function authenticated public.titan_adventure_branch_snapshot_v1(text)
function authenticated public.titan_adventure_campaign_action_v1(text, text, integer, integer, text, text[])
function authenticated public.titan_adventure_campaign_snapshot_v1(text)
function authenticated public.titan_adventure_chronicle_action_v1(text, text, integer, text, text, text[])
function authenticated public.titan_adventure_chronicles_v1()
function authenticated public.titan_adventure_consequence_action_v1(text, text, text[])
function authenticated public.titan_adventure_consequences_v1()
function authenticated public.titan_adventure_guardian_action_v1(text, text, integer, integer, text, text)
function authenticated public.titan_adventure_guardian_snapshot_v1(text)
function authenticated public.titan_adventure_quest_action_v1(text, text, text[], text)
function authenticated public.titan_adventure_quests_v1()
function authenticated public.titan_adventure_rpg_action_v1(text, text, integer, integer)
function authenticated public.titan_adventure_rpg_snapshot_v1(text)
function authenticated public.titan_appeal_decide_v1(bigint, boolean, text)
function authenticated public.titan_appeal_list_v1(text, integer)
function authenticated public.titan_appeal_submit_v1(text, uuid, text)
function authenticated public.titan_archive_imported_v1(text)
function authenticated public.titan_assign_friend_code()
function authenticated public.titan_atelier()
function authenticated public.titan_atlas_act_v1(uuid, jsonb)
function authenticated public.titan_atlas_passage_v1(jsonb)
function authenticated public.titan_atlas_v1(date)
function authenticated public.titan_block_user(uuid, text)
function authenticated public.titan_blocks_v1()
function authenticated public.titan_buddy_end_v1(uuid)
function authenticated public.titan_buddy_invite_v1(uuid)
function authenticated public.titan_buddy_nudge_v1(uuid)
function authenticated public.titan_buddy_respond_v1(uuid, boolean)
function authenticated public.titan_buddy_v1()
function authenticated public.titan_cadence_week_claim_v1(date)
function authenticated public.titan_cadence_week_status_v1()
function authenticated public.titan_cairn_act_v1(text, jsonb)
function authenticated public.titan_cairn_note_v1(jsonb)
function authenticated public.titan_cairn_v1()
function authenticated public.titan_cairn_word_v1(text, text, text)
function authenticated public.titan_capsule_create_v1(text, integer)
function authenticated public.titan_capsule_open_v1(uuid)
function authenticated public.titan_capsules_v1()
function authenticated public.titan_carnet_mark_v1()
function authenticated public.titan_carnet_open_v1(text, integer, text)
function authenticated public.titan_carnet_rows_v1(uuid, jsonb, text)
function authenticated public.titan_catalog_version_v1()
function authenticated public.titan_challenge_create(text, text, text, numeric, integer, uuid[])
function authenticated public.titan_challenge_link_accept_v1(text)
function authenticated public.titan_challenge_link_create_v1(uuid)
function authenticated public.titan_challenge_link_preview_v1(text)
function authenticated public.titan_challenge_link_revoke_v1(uuid)
function authenticated public.titan_challenge_links_v1()
function authenticated public.titan_challenge_open_create_v1(text, text, text, numeric, integer)
function authenticated public.titan_challenge_respond(uuid, text)
function authenticated public.titan_challenge_result_v1(uuid)
function authenticated public.titan_chapter_close_v1(uuid, date)
function authenticated public.titan_chapter_delete_v1(uuid)
function authenticated public.titan_chapter_start_v1(text, date)
function authenticated public.titan_chapters_v1()
function authenticated public.titan_claim_achievement(text)
function authenticated public.titan_club_admin_list_v1()
function authenticated public.titan_club_agenda_act_v1(uuid, text, uuid, uuid, text, boolean, timestamp with time zone, uuid, jsonb)
function authenticated public.titan_club_agenda_invite_v1(text)
function authenticated public.titan_club_agenda_v1(uuid)
function authenticated public.titan_club_announce_remove_v1(uuid)
function authenticated public.titan_club_announce_v1(uuid, text)
function authenticated public.titan_club_create_v1(text, text, boolean)
function authenticated public.titan_club_discover_v1()
function authenticated public.titan_club_goal_set_v1(uuid, integer)
function authenticated public.titan_club_join_v1(text, uuid)
function authenticated public.titan_club_leave_v1(uuid)
function authenticated public.titan_club_match_act_v1(uuid, text, text, text, integer, date, uuid, boolean, boolean)
function authenticated public.titan_club_match_preview_v1(uuid, text)
function authenticated public.titan_club_match_v1(uuid)
function authenticated public.titan_club_member_remove_v1(uuid, uuid)
function authenticated public.titan_club_my_v1()
function authenticated public.titan_club_refuge_v1(uuid)
function authenticated public.titan_club_report_resolve_v1(uuid, text, text)
function authenticated public.titan_club_report_v1(uuid, uuid, text, text)
function authenticated public.titan_club_reports_admin_list_v1()
function authenticated public.titan_club_season_act_v1(uuid, text, text, text, integer, date, integer)
function authenticated public.titan_club_season_v1(uuid)
function authenticated public.titan_club_set_v1(uuid, text, text, boolean, boolean)
function authenticated public.titan_club_trophy_award_v1(uuid, text, text, text)
function authenticated public.titan_club_trophy_revoke_v1(uuid)
function authenticated public.titan_club_trophy_sync_v1()
function authenticated public.titan_club_week_v1(uuid)
function authenticated public.titan_coach_board_seen_v1(uuid, text, boolean)
function authenticated public.titan_coach_board_v1(jsonb)
function authenticated public.titan_coach_checkin_share_v1(uuid, date, boolean)
function authenticated public.titan_coach_checkin_v1(uuid, jsonb, text, boolean)
function authenticated public.titan_coach_checkins_v1(uuid)
function authenticated public.titan_coach_cycle_v1(text, jsonb)
function authenticated public.titan_coach_feedback_v1(text, jsonb)
function authenticated public.titan_coach_followup_v1(text, jsonb)
function authenticated public.titan_coach_group_v1(text, jsonb)
function authenticated public.titan_coach_invites_v1(integer)
function authenticated public.titan_coach_last_sessions_v1()
function authenticated public.titan_coach_message_report_v1(uuid, text)
function authenticated public.titan_coach_message_reports_admin_list_v1()
function authenticated public.titan_coach_message_send_v1(uuid, text)
function authenticated public.titan_coach_messages_read_v1(uuid)
function authenticated public.titan_coach_messages_v1(uuid, timestamp with time zone)
function authenticated public.titan_coach_program_v1(text, jsonb)
function authenticated public.titan_coach_replies_v1(text, jsonb)
function authenticated public.titan_coach_review_v1(text, jsonb)
function authenticated public.titan_coach_series_v1(text, jsonb)
function authenticated public.titan_coach_template_delete_v1(uuid)
function authenticated public.titan_coach_template_save_v1(uuid, text, text, text)
function authenticated public.titan_coach_templates_v1()
function authenticated public.titan_coach_unread_v1()
function authenticated public.titan_common_quest_admin_list_v1()
function authenticated public.titan_common_quest_admin_save_v1(uuid, date, text, text, integer)
function authenticated public.titan_common_quest_join_v1(uuid, boolean)
function authenticated public.titan_common_quest_v1()
function authenticated public.titan_content_report_resolve_v1(uuid, text, text)
function authenticated public.titan_content_report_v1(text, uuid, uuid, text, text)
function authenticated public.titan_content_reports_admin_list_v1()
function authenticated public.titan_cordee_create_v1(text, text, integer, uuid[])
function authenticated public.titan_cordee_relay_turn_v1(uuid, text, uuid)
function authenticated public.titan_cordee_relay_v1(uuid, text)
function authenticated public.titan_cordee_suite_v1(uuid, text, uuid, text, text, integer)
function authenticated public.titan_cordees_v1()
function authenticated public.titan_create_guild(text, text)
function authenticated public.titan_create_social_challenge(uuid, text, numeric)
function authenticated public.titan_crew_act_v1(text, jsonb)
function authenticated public.titan_crew_v1()
function authenticated public.titan_daily_activity_v1(date, date)
function authenticated public.titan_defi_create_v1(jsonb)
function authenticated public.titan_defi_result_v1(uuid, jsonb)
function authenticated public.titan_defis_v1()
function authenticated public.titan_device_v1(text, text, text)
function authenticated public.titan_displayed_title()
function authenticated public.titan_economy_journal_v1(uuid, integer)
function authenticated public.titan_expedition_board(text)
function authenticated public.titan_expedition_join(text)
function authenticated public.titan_expedition_titles()
function authenticated public.titan_faction_choose_v1(text)
function authenticated public.titan_faction_v1()
function authenticated public.titan_feature_flags_v1()
function authenticated public.titan_feed_v1(timestamp with time zone)
function authenticated public.titan_find_profile_by_friend_code(text)
function authenticated public.titan_friend_cairns_v1(text)
function authenticated public.titan_friend_link_accept_v1(text)
function authenticated public.titan_friend_link_create_v1()
function authenticated public.titan_friend_link_preview_v1(text)
function authenticated public.titan_friend_link_revoke_v1(uuid)
function authenticated public.titan_friend_links_v1()
function authenticated public.titan_garmin_status_v1()
function authenticated public.titan_garmin_unlink_v1()
function authenticated public.titan_get_my_guild()
function authenticated public.titan_guild_history_v1(integer)
function authenticated public.titan_guild_message_report_resolve_v1(uuid, text, text)
function authenticated public.titan_guild_message_report_v1(uuid, text, text)
function authenticated public.titan_guild_message_reports_admin_list_v1()
function authenticated public.titan_guild_set_effort_target(integer)
function authenticated public.titan_guild_week()
function authenticated public.titan_health_v1()
function authenticated public.titan_import_activity_v1(text, text, text, timestamp with time zone, numeric, numeric)
function authenticated public.titan_import_activity_v2(text, text, text, timestamp with time zone, numeric, numeric, jsonb)
function authenticated public.titan_import_batch_open_v1(text, text, integer, text)
function authenticated public.titan_import_batch_rows_v1(uuid, jsonb)
function authenticated public.titan_import_batch_v1(uuid, text, integer, integer)
function authenticated public.titan_import_batch_withdraw_v1(uuid, boolean)
function authenticated public.titan_import_batches_v1()
function authenticated public.titan_import_daily_activity_batch_v1(text, jsonb)
function authenticated public.titan_import_daily_activity_v1(text, date, integer)
function authenticated public.titan_import_history_v1(jsonb)
function authenticated public.titan_intent_cheer_v1(uuid, date, boolean)
function authenticated public.titan_intent_clear_v1(date)
function authenticated public.titan_intent_done_v1(date, boolean)
function authenticated public.titan_intent_set_v1(date, text, text)
function authenticated public.titan_intents_v1(date)
function authenticated public.titan_join_guild(text)
function authenticated public.titan_lab_layout_save_v1(jsonb, integer)
function authenticated public.titan_lab_state_v1()
function authenticated public.titan_lab_summaries_save_v1(jsonb)
function authenticated public.titan_lab_summaries_v1(timestamp with time zone)
function authenticated public.titan_leave_guild()
function authenticated public.titan_list_global_messages()
function authenticated public.titan_list_guild_messages()
function authenticated public.titan_list_my_friends()
function authenticated public.titan_live_export_v1()
function authenticated public.titan_meme_seance_create_v1(jsonb)
function authenticated public.titan_meme_seance_done_v1(uuid, uuid)
function authenticated public.titan_meme_seance_v1()
function authenticated public.titan_moderation_case_v1(uuid)
function authenticated public.titan_moderation_decide_v1(uuid, text, text)
function authenticated public.titan_moderation_queue_v1(integer)
function authenticated public.titan_moderation_revert_v1(bigint, text)
function authenticated public.titan_moment_cheer(uuid)
function authenticated public.titan_moment_delete(uuid)
function authenticated public.titan_moment_share(text, text, text, text, uuid, text)
function authenticated public.titan_moment_share_trace_v1(text, text, text, uuid, boolean)
function authenticated public.titan_moment_trace_preview_v1(uuid)
function authenticated public.titan_moment_trace_remove_v1(uuid)
function authenticated public.titan_moment_traces_v1(uuid[])
function authenticated public.titan_mutate_analysis_view(text, uuid, integer, text, text, jsonb)
function authenticated public.titan_my_appeals_v1()
function authenticated public.titan_my_place_key_v1()
function authenticated public.titan_my_plan_v1()
function authenticated public.titan_my_review_state_v1()
function authenticated public.titan_my_verification_requests_v1()
function authenticated public.titan_notice_prefs_v1(jsonb)
function authenticated public.titan_outing_act_v1(uuid, text, uuid)
function authenticated public.titan_outing_save_v1(jsonb)
function authenticated public.titan_outings_v1()
function authenticated public.titan_pantheon_moderate_v1(uuid, boolean)
function authenticated public.titan_pantheon_set_v1(boolean)
function authenticated public.titan_pantheon_v1()
function authenticated public.titan_periodic_quest_claim_v1(text)
function authenticated public.titan_periodic_quests_v1()
function authenticated public.titan_pioneer_candidates_v1(timestamp with time zone, integer)
function authenticated public.titan_pioneer_grant_v1(uuid, text)
function authenticated public.titan_pioneer_list_v1()
function authenticated public.titan_pioneer_revoke_v1(uuid)
function authenticated public.titan_pioneer_v1()
function authenticated public.titan_place_delete_v1(uuid)
function authenticated public.titan_place_save_v1(text, text, text, double precision, double precision, text)
function authenticated public.titan_places_v1()
function authenticated public.titan_plan_product_list_v1()
function authenticated public.titan_plan_product_set_v1(text, text)
function authenticated public.titan_poi_quota_v1()
function authenticated public.titan_poll_admin_close_v1(uuid)
function authenticated public.titan_poll_admin_list_v1()
function authenticated public.titan_poll_admin_save_v1(text, text, text[], timestamp with time zone, timestamp with time zone)
function authenticated public.titan_poll_vote_v1(uuid, smallint)
function authenticated public.titan_polls_v1()
function authenticated public.titan_private_zone_delete_v1(uuid)
function authenticated public.titan_private_zone_save_v1(uuid, text, double precision, double precision, integer)
function authenticated public.titan_private_zones_v1()
function authenticated public.titan_proposal_v1(text, jsonb)
function authenticated public.titan_proposals_v1()
function authenticated public.titan_public_card(text)
function authenticated public.titan_public_card_save(boolean, jsonb, boolean)
function authenticated public.titan_public_card_settings()
function authenticated public.titan_public_card_showcase(text)
function authenticated public.titan_public_card_title(text)
function authenticated public.titan_purchase_shop_item(text)
function authenticated public.titan_ranking_set_v1(boolean)
function authenticated public.titan_ranking_v1(text)
function authenticated public.titan_regularity_v1()
function authenticated public.titan_reply_v1(uuid, text, uuid)
function authenticated public.titan_report_app_error_v1(text, text, text, text)
function authenticated public.titan_report_chat_message(text, text)
function authenticated public.titan_resolve_session_match_v1(text, text, text)
function authenticated public.titan_roadmap_admin_list_v1()
function authenticated public.titan_roadmap_admin_save_v1(uuid, text, text, text, integer, boolean)
function authenticated public.titan_roadmap_v1()
function authenticated public.titan_roadmap_vote_v1(uuid, boolean)
function authenticated public.titan_route_delete_v1(uuid)
function authenticated public.titan_route_for_event_v1(text)
function authenticated public.titan_route_get_v1(uuid)
function authenticated public.titan_route_get_v2(uuid)
function authenticated public.titan_route_link_v1(text, text)
function authenticated public.titan_route_plan_quota_v1()
function authenticated public.titan_route_rename_v1(uuid, text)
function authenticated public.titan_route_save_v1(text, text, timestamp with time zone, integer, integer, integer, jsonb)
function authenticated public.titan_route_save_v2(text, text, timestamp with time zone, integer, integer, integer, jsonb, text, text, jsonb)
function authenticated public.titan_route_shared_v1(uuid, boolean)
function authenticated public.titan_routes_health_v1(boolean)
function authenticated public.titan_routes_near_v1(integer, integer, integer, integer)
function authenticated public.titan_routes_v1(integer, timestamp with time zone)
function authenticated public.titan_routes_v2(integer, timestamp with time zone)
function authenticated public.titan_save_profile_state(jsonb, text, text, jsonb, jsonb, integer, text, text)
function authenticated public.titan_season_admin_list_v1()
function authenticated public.titan_season_admin_save_v1(uuid, date, text, text)
function authenticated public.titan_season_join_v1(uuid, boolean)
function authenticated public.titan_season_v1()
function authenticated public.titan_send_global_message(text)
function authenticated public.titan_send_guild_message(text)
function authenticated public.titan_session_changes_v1(uuid)
function authenticated public.titan_session_exclusion_v1(uuid, boolean, text)
function authenticated public.titan_session_gaps_v1(uuid)
function authenticated public.titan_session_library_save_v1(jsonb)
function authenticated public.titan_session_library_v1()
function authenticated public.titan_session_matches_v1(uuid)
function authenticated public.titan_session_risk_v1(uuid, integer)
function authenticated public.titan_set_appearance(text, text)
function authenticated public.titan_set_displayed_title(text)
function authenticated public.titan_set_guild_target(integer)
function authenticated public.titan_set_showcase_v1(text[])
function authenticated public.titan_set_source_consent_v1(text, boolean)
function authenticated public.titan_showcase_v1()
function authenticated public.titan_social_digest_v1(timestamp with time zone)
function authenticated public.titan_social_overview()
function authenticated public.titan_social_remove(uuid)
function authenticated public.titan_social_request(text)
function authenticated public.titan_social_respond(uuid, boolean)
function authenticated public.titan_source_center_v1()
function authenticated public.titan_source_run_v1(text, jsonb)
function authenticated public.titan_sources_v1()
function authenticated public.titan_sport_profile_save_v1(jsonb)
function authenticated public.titan_sport_profile_v1(uuid)
function authenticated public.titan_stretch_delete_v1(uuid)
function authenticated public.titan_stretch_save_v1(text, text, text, jsonb)
function authenticated public.titan_stretches_v1()
function authenticated public.titan_submit_cache_reconciliation(jsonb)
function authenticated public.titan_submit_training_session(text, text, numeric, text, jsonb, timestamp with time zone)
function authenticated public.titan_transition_social_challenge(uuid, text)
function authenticated public.titan_unblock_user(uuid)
function authenticated public.titan_verification_answer_v1(bigint, text)
function authenticated public.titan_verification_close_v1(bigint)
function authenticated public.titan_verification_list_v1(text, uuid, integer)
function authenticated public.titan_verification_request_v1(uuid, text)
function authenticated public.titan_village_act_v1(uuid, jsonb, date)
function authenticated public.titan_village_journal_v1(integer, integer)
function authenticated public.titan_village_memory_v1(jsonb)
function authenticated public.titan_village_seen_v1(jsonb)
function authenticated public.titan_village_v1(date, integer)
function authenticated public.titan_waiting_v1()
function authenticated public.titan_week_cheer_v1(uuid, boolean)
function authenticated public.titan_week_cheers_v1()
function authenticated public.titan_world_goal_admin_list_v1()
function authenticated public.titan_world_goal_admin_save_v1(uuid, date, date, text, text, integer, integer, integer)
function authenticated public.titan_world_goal_join_v1(uuid, boolean)
function authenticated public.titan_world_goal_v1()
$approved$, chr(10))) l where trim(l) <> '';

create function pg_temp.qa_rights_held() returns setof text language sql stable set search_path = '' as $f$
  with relation as (
    select c.oid, pg_catalog.format('%I.%I', n.nspname, c.relname) as name
    from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid = c.relnamespace
    where n.nspname in ('public', 'private') and c.relkind in ('r', 'p', 'v', 'm', 'f')
  ), client(role) as (values ('anon'), ('authenticated'))
  select pg_catalog.format('table %s %s %s', client.role, privilege, relation.name)
    from relation, client, pg_catalog.unnest(array['INSERT', 'UPDATE', 'DELETE', 'TRUNCATE']) privilege
    where pg_catalog.has_table_privilege(client.role, relation.oid, privilege)
  union all
  select pg_catalog.format('column %s %s %s(%s)', client.role, privilege, relation.name, pg_catalog.string_agg(a.attname, ',' order by a.attname))
    from relation join pg_catalog.pg_attribute a on a.attrelid = relation.oid and a.attnum > 0 and not a.attisdropped,
      client, pg_catalog.unnest(array['INSERT', 'UPDATE']) privilege
    where not pg_catalog.has_table_privilege(client.role, relation.oid, privilege)
      and pg_catalog.has_column_privilege(client.role, relation.oid, a.attnum, privilege)
    group by client.role, privilege, relation.name
  union all
  select pg_catalog.format('function %s %I.%I(%s)', client.role, n.nspname, p.proname, pg_catalog.oidvectortypes(p.proargtypes))
    from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace, client
    where n.nspname in ('public', 'private') and p.prosecdef and pg_catalog.has_function_privilege(client.role, p.oid, 'EXECUTE')
$f$;
create function pg_temp.qa_rights_new() returns setof text language sql stable as $f$
  select h from pg_temp.qa_rights_held() h where not exists (select 1 from qa_rights_approved a where a.line = h) order by 1
$f$;

do $$
declare unexpected text; gone text;
begin
  select string_agg(l, E'\n  ') into unexpected from pg_temp.qa_rights_new() l;
  assert unexpected is null, E'rights nobody approved (see the top of this file):\n  ' || unexpected;
  select string_agg(a.line, E'\n  ' order by a.line) into gone from qa_rights_approved a
    where not exists (select 1 from pg_temp.qa_rights_held() h where h = a.line);
  assert gone is null, E'approved rights that no longer exist, remove their lines:\n  ' || gone;
end $$;

-- The comparison notices what it is there for: each new right below is seen, and it alone.
create function public.qa_new_definer() returns integer language sql security definer set search_path = '' as 'select 1';
create table public.qa_new_table(id integer, note text);
revoke all on public.qa_new_table from public, anon, authenticated;
do $$
begin
  assert (select array_agg(l) from pg_temp.qa_rights_new() l) = array['function anon public.qa_new_definer()', 'function authenticated public.qa_new_definer()'],
    'a new SECURITY DEFINER function left executable by everybody is seen';
  revoke all on function public.qa_new_definer() from public, anon, authenticated;
  assert not exists (select 1 from pg_temp.qa_rights_new()), 'and no longer once closed';
  grant insert on public.qa_new_table to anon;
  grant update (note) on public.qa_new_table to authenticated;
  assert (select array_agg(l) from pg_temp.qa_rights_new() l) = array['column authenticated UPDATE public.qa_new_table(note)', 'table anon INSERT public.qa_new_table'],
    'a new write right is seen, on a table and on a column';
  revoke all on public.qa_new_table from anon, authenticated;
  grant delete on public.profiles to public;
  assert (select array_agg(l) from pg_temp.qa_rights_new() l) = array['table anon DELETE public.profiles', 'table authenticated DELETE public.profiles'],
    'a right given to everybody is seen on an existing table';
end $$;
rollback;
