#!/usr/bin/env node
// TITAN V2.0 — canonical sequence of the future migrations (mission A2, 26 November 2026).
//
// The lot branches V1.5 to V1.9 and the share lot were written in parallel from main 0dae9af and reuse the same versions
// (20261123090000 three times, 20261124090000 three times, 20261125090000 to 20261128090000 twice) and the same package
// names (release-v21 to v26). None of these migrations was in production's registry when it was written (141 migrations, head 20261122090000,
// read on 26/11/2026); the owner applied the packages v2-01 to v2-09b on 09/12/2026 (REGISTRY below). This file is the single source of truth that gives every one of them a NEW, unique version, in the
// order proven by the SQL object matrix (docs/v2/MIGRATIONS_V2.md), and groups them into the packages release-v2-01 to -08.
//
//   node tools/db/v2-canonical.mjs apply   rename the old migration files present in supabase/migrations and rewrite every
//                                          reference to their old version (tests, docs, comments), idempotent
//   node tools/db/v2-canonical.mjs map     write tools/db/v2-migration-map.json (old SHA/name → new file/version, checksums)
//
// Rules (checked by tests/v2-migration-map.test.mjs):
//   * a new version is strictly above the production head, unique, and equal to NO version a lot branch ever used: every old
//     version ends in 0000 (HH0000), every new one has non-zero minutes; a database where an old lot package was tried can
//     never mistake an old migration for a canonical one; only the eight files production registered first keep their number;
//   * a migration's body is the lot's file byte for byte, except the edits listed in `edit` (reason given, new checksum kept);
//   * an applied migration (production registry) is never renamed nor edited: everything here is above 20261122090000.
import { pathToFileURL } from "node:url";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = new URL("../..", import.meta.url).pathname;
export const PRODUCTION_HEAD = readFileSync(join(ROOT, "tools/db/production-head.txt"), "utf8").trim();
// What the owner reads in production's registry since 9 December 2026: the 141 migrations up to PRODUCTION_HEAD, then the packages v2-01 to
// v2-09b below. PRODUCTION_HEAD stays the start of this plan (every package is generated from it); REGISTRY is where production stands.
export const REGISTRY = { migrations: 177, head: "20261209180000" };
const APPLIED = "09/12/2026";
export const MAIN_SHA = "0dae9af9b32d7cf7ec3ceca7b1dee52e92544f39";

const LOT = {
  "V1.5.0": "1933f36dffefdfd129d31b6a1637773a3a14287d", "V1.5.1": "f27a635e7d7c0c075dd3a24cb467c2d0f2742768",
  "V1.5.2": "e48cf1d6ebc3b81bf9286053438600a11c6158fc", "V1.5.3": "c9eed983c67e13f69459a6c14f64fad4407c7867",
  "V1.5.4": "721cc47ce9693e5e1ebb98efef29aeb51fd41377", "V1.5.5": "52e83b24283e7809d38ce4e828e014db79f3442f",
  "V1.6.2": "18c062b0ce1acd7904d3a52eb88a4f17382582d4", "V1.6.3": "1e684f1c3d181f9b64f676ed0989097df8e79cfa",
  "V1.6.4": "0730d3c0fe19aeb4cab98e4efe81570e0e995375", "V1.6.5": "29424d8f0ea0f73f2e9488ac0d949f3b5d37ff6e",
  "V1.6.6": "897b731620a15eba9b72e8e8ebf9718310c71adb", "V1.7.7": "52a209bdbb1a2aba95e6864f61060fa805384c6a",
  "V1.8.1": "caaa302f86297513b2e46f9e9f6010ef7dada4cd", "V1.8.2": "ade9ae19546fbe0751b377b199bb0074bf3bf81b",
  "V1.8.3": "a12beb4d8853ea5e3b0395cc91e86bc6a7a5d3dd", "V1.8.4": "f546cafc229a2168405c3f4b150431b198ce4e68",
  "V1.8.5": "a799bfe3a0bd0aaee61a8c812b3955bb575f28ac", "V1.8.6": "c7e0223ffaf87fe7c78dc94905735e216da56b8d",
  "V1.9.1": "3b834eb479efde51664b81553c987871c60f68ae", "V1.9.2": "88e7601fca8482977d75943037750d2bd4ca6afd",
  "V1.9.3": "45c176ac696b2169e50cca6dc2f690576f067550", "V1.9.4": "1cdfba736d7396b6ed57bbe10b5606990fe23b34",
  "V1.9.5": "1d1ca059be0076c85067177e0bb4e2ffac8603bb", "V1.9.6": "3229bdceccf29b0db9359763ee4d37b33fb24e2b",
  T1: "e767d523da405c5ee4dd8082c2a0929312ab3304",
};

// Old package each migration came from, per lot branch (kept for the map: retrieve it with git show <sha>:<path>).
// Bundles, in application order. `requires` names the objects that make the order necessary (docs/v2/MIGRATIONS_V2.md).
export const BUNDLES = [
  {
    name: "v2-01", applied: APPLIED, title: "Journal et imports (V1.6.2, V1.6.3, V1.6.4, V1.6.6)",
    requires: "production head 20261122090000 (v20)",
    migrations: [
      { lot: "V1.6.2", old: "20261123090000_session_match_review.sql", version: "20261130100100", oldPackage: "release-v21" },
      { lot: "V1.6.3", old: "20261123120000_history_reconcile.sql", version: "20261130100200", oldPackage: "release-v22" },
      { lot: "V1.6.4", old: "20261123150000_history_migration.sql", version: "20261130100300", oldPackage: "release-v23" },
      { lot: "V1.6.6", old: "20261123180000_journal_long_duration.sql", version: "20261130100400", oldPackage: "release-v24 (fourche B)" },
    ],
  },
  {
    name: "v2-02", applied: APPLIED, title: "Centre des sources connectées (V1.6.5)",
    requires: "private.titan_import_batches (V1.6.4); applied after V1.6.6 so that the two forks of the journal end in one state",
    migrations: [{ lot: "V1.6.5", old: "20261124090000_source_center.sql", version: "20261130100500", oldPackage: "release-v24 (fourche A)" }],
  },
  {
    name: "v2-03", applied: APPLIED, title: "Coaching (V1.9.1 à V1.9.6)",
    requires: "main only; placed BEFORE every wrapper of private.titan_export_extras_v1 because each V1.9 migration rewrites its top layer in full",
    migrations: [
      { lot: "V1.9.1", old: "20261201090000_coach_assignment_followup.sql", version: "20261130101100", oldPackage: "release-v191" },
      { lot: "V1.9.2", old: "20261202090000_coach_session_feedback.sql", version: "20261130101200", oldPackage: "release-v192" },
      { lot: "V1.9.3", old: "20261203090000_coach_weekly_review.sql", version: "20261130101300", oldPackage: "release-v193" },
      { lot: "V1.9.4", old: "20261204090000_coach_programs.sql", version: "20261130101400", oldPackage: "release-v194" },
      { lot: "V1.9.5", old: "20261205090000_coach_cycle_reports.sql", version: "20261130101500", oldPackage: "release-v195" },
      { lot: "V1.9.6", old: "20261206090000_coach_groups.sql", version: "20261130101600", oldPackage: "release-v196" },
    ],
  },
  {
    name: "v2-04", applied: APPLIED, title: "GPS et navigation sportive (V1.7.7)",
    requires: "the journal (v2-01); wraps private.titan_export_extras_v1 left by the coaching (v2-03) instead of rewriting it",
    migrations: [{
      lot: "V1.7.7", old: "20261125170000_gps_navigation.sql", version: "20261130102100", oldPackage: "release-v25",
      edit: "The export section: the lot rewrote the top layer of private.titan_export_extras_v1 (main's keys + routes + places), which "
        + "would have erased the coaching keys of v2-03. It now renames the current top to titan_export_extras_before_gps_v1 and adds "
        + "routes and places on top of it (the V1.5 wrapper pattern). Same keys, same values; nothing else changes.",
    }],
  },
  {
    name: "v2-05", applied: APPLIED, title: "Refonte RPG (V1.5.0 à V1.5.5)",
    requires: "wraps private.titan_export_extras_v1 after every rewrite (v2-03) and the GPS wrapper (v2-04)",
    migrations: [
      { lot: "V1.5.0", old: "20261123090000_adventure_branches_v1.sql", version: "20261130103100", oldPackage: "release-v21" },
      { lot: "V1.5.1", old: "20261124090000_adventure_guardian_v1.sql", version: "20261130103200", oldPackage: "release-v22" },
      { lot: "V1.5.2", old: "20261125090000_adventure_consequence_v1.sql", version: "20261130103300", oldPackage: "release-v23" },
      { lot: "V1.5.3", old: "20261126090000_adventure_campaigns_v1.sql", version: "20261130103400", oldPackage: "release-v24" },
      { lot: "V1.5.4", old: "20261127090000_adventure_quest_chains_v1.sql", version: "20261130103500", oldPackage: "release-v25" },
      { lot: "V1.5.5", old: "20261128090000_adventure_chronicles_v1.sql", version: "20261130103600", oldPackage: "release-v26" },
    ],
  },
  {
    name: "v2-06", applied: APPLIED, title: "Coopération (V1.8.1 à V1.8.6)",
    requires: "main only (private.titan_social_export_v1, public.titan_cordees_v1, public.titan_social_digest_v1 are V1.8-only)",
    migrations: [
      { lot: "V1.8.1", old: "20261124090000_cordee_relay.sql", version: "20261130104100", oldPackage: "release-v21" },
      { lot: "V1.8.2", old: "20261125090000_cordee_reprise.sql", version: "20261130104200", oldPackage: "release-v22" },
      { lot: "V1.8.3", old: "20261126090000_cordee_suite.sql", version: "20261130104300", oldPackage: "release-v23" },
      { lot: "V1.8.4", old: "20261127090000_club_season.sql", version: "20261130104400", oldPackage: "release-v24" },
      { lot: "V1.8.5", old: "20261128090000_club_match.sql", version: "20261130104500", oldPackage: "release-v25" },
      { lot: "V1.8.6", old: "20261129090000_club_agenda.sql", version: "20261130104600", oldPackage: "release-v26" },
    ],
  },
  {
    name: "v2-07", applied: APPLIED, title: "Partage en image (Avant V2 — partage et communauté)",
    requires: "main only (private.titan_analytics_payload_valid_v300)",
    migrations: [{ lot: "T1", old: "20261126120000_analytics_share_story.sql", version: "20261130105100", oldPackage: "release-partage" }],
  },
  {
    name: "v2-08", applied: APPLIED, title: "Consolidation V2.0 (export complet, hygiène des droits, garde finale)",
    requires: "every package above: it wraps the final export chain and checks that no section was lost",
    migrations: [{ lot: "A2", old: null, version: "20261130105900", name: "v2_consolidation", oldPackage: null,
      note: "Written by A2: exports the V1.6.4 import batches and the V1.6.5 source runs, revokes the default grant of the V1.6.5 trigger function, refuses the package if an export section or a grant is lost." }],
  },
  {
    name: "v2-09", applied: APPLIED, by: "A3 (recette intégrée, 01/12/2026)", title: "Recette A3 : chaque lecture du coach suit le contrat de partage V1.9.1",
    requires: "v2-08: it wraps the final export chain once more and keeps every section",
    migrations: [{ lot: "A3", old: null, version: "20261130106100", name: "v2_coach_export_privacy", oldPackage: null,
      note: "Written by A3: in the coach's own export, a proposal never carries the athlete's journal id, and its history keeps the day done only while the link is active and the session inside the shared contract (as titan_coach_followup_v1)." },
    { lot: "A3", old: null, version: "20261130106200", name: "v2_coach_contract_reads", oldPackage: null,
      note: "Written by A3 after an independent re-read: the same rule on every other coach read — table columns session_id/history no longer readable by API roles, portal assignments/cancel_assignment projected, follow-up row without days once out of contract, export coachFeedback.session_day gated." }],
  },
  {
    name: "v2-09b", applied: APPLIED, title: "Signalements, catalogue, App Store, publicité récompensée et pas groupés (C2, D1, E3, E4.1)",
    by: "E5 (livraison du 09/12/2026), depuis `supabase/proposed`, et rangé ici par R4 le 25/12/2026",
    requires: "v2-09. Ces huit fichiers gardent le numéro sous lequel la production les a inscrits, y compris ceux dont les minutes sont à zéro",
    migrations: [
      { lot: "C2", version: "20261207110100", name: "guild_message_report", note: "Report of a guild message (Apple rule 1.2) and its team queue. The file does not create the flag `guild_report_v1`: absent = closed." },
      { lot: "D1", version: "20261208090000", name: "d1_index_housekeeping", note: "Five duplicate indexes dropped, fifteen foreign-key indexes for the erasure paths, weekly purge of the cron log. Check: `tools/perf/test-d1-housekeeping.sh`." },
      { lot: "D1", version: "20261208150000", name: "d1_sports_catalog_version", note: "Version of the sports catalogue (`titan_catalog_version_v1`). Applied alone on 08/12/2026 outside the registry, then replayed without effect and registered on 09/12/2026. Check: `tools/perf/test-d1-catalog-version.sh`." },
      { lot: "E3", version: "20261208210000", name: "e3_app_store_billing", note: "App Store source of the entitlement ledger, Apple notification inbox, subscriptions to re-read. Closed by the server variables `APPLE_BILLING_ENABLED` and `APPLE_CHECKOUT_ENABLED`." },
      { lot: "E3", version: "20261208220000", name: "e3_content_moderation", note: "Word mask on names, Moments, challenges, guilds and messages; report of a player or a content. The file does not create the flag `content_report_v1`: absent = closed." },
      { lot: "E3", version: "20261208230000", name: "e3_ad_reward", note: "Rewarded advertising granted by the server only (25 credits, 3 a day, no XP). Closed by `ADMOB_SSV_ENABLED` and the flag `ads.ios.rewarded`." },
      { lot: "E4.1", version: "20261209140000", name: "e4_daily_activity_batch", note: "The days of steps read on the phone in one call, same checks as the function by day, all or nothing." },
      { lot: "E4.1", version: "20261209180000", name: "e4_cordee_suite_respond", note: "The ordinary invitation refuses a second suite of the same cordée (`SUITE_ALREADY_IN`)." },
    ].map((m) => ({ ...m, old: null, oldPackage: null, registered: true })),
  },
  {
    name: "v2-09c", title: "Un blocage tient partout, un compte suspendu ne gère aucun club (mission F37)", by: "F37 (solidité, 28/12/2026)",
    requires: "v2-09b, c'est-à-dire l'état de la production depuis le 09/12/2026, et rien d'autre : ce paquet passe en premier et peut être appliqué seul, avant le nouveau site. Le site et les applications d'aujourd'hui marchent avec et sans lui. Aucun drapeau. Aucune ligne existante n'est modifiée",
    migrations: [{ lot: "F37", old: null, version: "20261226000100", name: "block_and_suspension", oldPackage: null,
      note: "Written by F37: two people one of whom has blocked the other do not see each other in their team, whose totals stay those of everybody; a block ends the coach follow-up between the two, as when either side ends it, and no invitation opens between them; a suspended account changes nothing in a club, can leave it, and takes over from nobody while somebody else can. No existing row read or changed by the file itself." }],
  },
  {
    name: "v2-10", title: "Moindre privilège sur les tables de réception (mission R1)", by: "R1 (sécurité, 25/12/2026)",
    requires: "v2-09b, c'est-à-dire l'état de la production depuis le 09/12/2026",
    migrations: [{ lot: "R1", old: null, version: "20261226010100", name: "least_privilege_intake", oldPackage: null,
      note: "Written by R1: the API roles keep only the intake rights an application still uses, the retired combat RPC is closed, and the audience table refuses new rows above 50 MB. No row is read or changed." }],
  },
  {
    name: "v2-11", title: "Calculs justes sur le serveur (mission R4)", by: "R4 (calculs, 25/12/2026)",
    requires: "v2-10. **À appliquer après la mise en ligne du nouveau site, jamais avant** : le site d'avant refuse le bilan TITAN+ calculé par ce paquet pour une séance faite dans un autre fuseau, ou pour un jour de moins de dix minutes. Le nouveau site et les applications marchent avec et sans ce paquet",
    migrations: [
      { lot: "R4", version: "20261226040100", name: "session_day", note: "One day and one week for the whole product: the zone recorded with the session, Paris otherwise, and an active day from ten minutes of practice. Adds the column `titan_expeditions.day_rule`: an expedition already open keeps its rule. No session is changed." },
      { lot: "R4", version: "20261226040200", name: "reports_like_the_journal", note: "The TITAN+ reports leave out the sessions the checks have set aside and read the corrected duration before the one of a file. Read only." },
      { lot: "R4", version: "20261226040300", name: "corrected_effort", note: "A correction computes the effort again and never touches the XP. Sessions corrected earlier are not rewritten." },
    ].map((m) => ({ ...m, old: null, oldPackage: null })),
  },
  {
    name: "v2-12", title: "Résumé horaire, garde contre les suppressions massives, compteur d'erreurs (mission R6)", by: "R6 (fiabilité et sauvegarde, 26/12/2026)",
    requires: "v2-11. Les applications marchent avec et sans ce paquet",
    migrations: [
      { lot: "R6", version: "20261226060100", name: "health_summary", note: "Every hour: sign-ups, e-mail confirmations, sessions received, scheduled tasks in error. The figures stay in `private.titan_health_hourly`; `titan_health_v1` tells the probe « ok » or the codes of what looks broken. No personal data, existing tables only read." },
      { lot: "R6", version: "20261226060200", name: "shield_guard", note: "TITAN Shield: one statement cannot delete the data of more than three accounts, nor empty or drop a core table, unless the transaction says so. Every erased account leaves a fingerprint for 45 days, so that a restore never brings it back. The weekly purge of abandoned accounts says so itself. No row is read or changed. See `docs/TITAN_SHIELD.md` §6." },
      { lot: "R6", version: "20261226060300", name: "app_error_counter", note: "« Envoyer un rapport » on the application's error screen: day, system, version, screen, kind of error and a number. No message, no account, no exact time; 300 lines a day at most, 90 days." },
    ].map((m) => ({ ...m, old: null, oldPackage: null })),
  },
  {
    name: "v2-13", title: "Première semaine d'un inscrit (mission R8)", by: "R8 (première semaine, 26/12/2026)",
    requires: "v2-12. Les applications marchent avec et sans ce paquet",
    migrations: [
      { lot: "R8", version: "20261226080100", name: "analytics_first_week", note: "Two product events: one opening of « Progrès » a day, and the first session of a visitor without account. Every earlier name is kept." },
      { lot: "R8", version: "20261226080200", name: "admin_first_weeks", note: "The first weeks of an account in six figures, read by an administrator only. Counts, no account. Read only." },
    ].map((m) => ({ ...m, old: null, oldPackage: null })),
  },
  {
    name: "v2-14", title: "Compléter une séance avec une autre source (mission R9)", by: "R9 (imports de montres, 26/12/2026)",
    requires: "v2-13 (et le calcul de l'effort de R4, v2-11). Les applications marchent avec et sans ce paquet : sans lui, le choix « Compléter » n'est pas proposé",
    migrations: [{ lot: "R9", old: null, version: "20261226090100", name: "complete_session", oldPackage: null,
      note: "Written by R9: fills only the empty distance, elevation and heart rate of a session, with the source of each value. No existing session is changed by the file itself. When an import is split, the distance it had given goes back with it." }],
  },
  {
    name: "v2-15", title: "Séance structurée, modèles et exercices à soi (mission N2)", by: "N2 (séance structurée, 26/12/2026)",
    requires: "v2-14. Les applications marchent avec et sans ce paquet : sans lui, les modèles et les exercices restent sur l'appareil. Le drapeau `screens.structure` n'est ni créé ni ouvert",
    migrations: [{ lot: "N2", old: null, version: "20270102010100", name: "structured_session", oldPackage: null,
      note: "Written by N2: the structure of a session (planned and done, parts, rest) is checked when it is recorded; the sessions without one cost nothing. Session templates (5, or 20 with TITAN+) and one's own exercises (100) in two private tables, in the export and erased with the account. No existing row is read or changed by the file itself." }],
  },
  {
    name: "v2-16", title: "Trace version 2 : cardio, puissance, cadence, tours et pauses (mission N3)", by: "N3 (traces et fond de carte, 26/12/2026)",
    requires: "v2-15. Les applications marchent avec et sans ce paquet : sans lui, le serveur garde le tracé en version 1, sans ses mesures. Le drapeau `screens.traces` n'est ni créé ni ouvert",
    migrations: [{ lot: "N3", old: null, version: "20270103010100", name: "trace_v2", oldPackage: null,
      note: "Written by N3: a route trace may carry one heart rate, power and cadence per point, its laps and its pauses. Version 1 traces are judged, kept and read exactly as before. One new function counts or erases the heart rate of one's own traces, for someone who withdraws the health consent. No table, no column, no existing row read or changed by the file itself." }],
  },
  {
    name: "v2-17", title: "L'Atlas des passeurs, première région (mission N5)", by: "N5 (Atlas, 26/12/2026)",
    requires: "v2-15 (et les jours actifs de R4, v2-11). Les applications marchent avec et sans ce paquet : la nouvelle aventure reste fermée tant que le drapeau « screens.atlas » n'est pas créé puis ouvert",
    migrations: [{ lot: "N5", old: null, version: "20270105010100", name: "atlas", oldPackage: null,
      note: "Written by N5: six private tables, the rules of region 1 as data, two functions behind the closed flag « screens.atlas », and the Atlas in the account export. No existing table, row, XP or credit is changed." }],
  },
  {
    name: "v2-18", title: "Le résumé horaire surveille les achats (mission F1)", by: "F1 (fiabilité avant ouverture, 26/12/2026)",
    requires: "v2-12, dont il complète le résumé horaire. Les applications marchent avec et sans ce paquet",
    migrations: [{ lot: "F1", old: null, version: "20270105120100", name: "health_purchases", oldPackage: null,
      note: "Written by F1: the hourly summary also counts the purchases and subscriptions of Google Play and the App Store that wait for more than two hours, and says `purchases_waiting`. A figure only: no account, no token. Existing tables only read." }],
  },
  {
    name: "v2-19", title: "Dernière séance de chaque suivi, pour le tableau du coach (mission F3)", by: "F3 (le coach voit juste, 26/12/2026)",
    requires: "v2-18. Les applications marchent avec et sans ce paquet : sans lui, l'ancien ordre du tableau reste. Aucun drapeau",
    migrations: [{ lot: "F3", old: null, version: "20270105130100", name: "coach_last_sessions", oldPackage: null,
      note: "Written by F3: one read gives a coach the date of the last shared session of every active follow, under the contract of the portal's « sessions » action. Read only: no table, no column, no existing row read or changed by the file itself." }],
  },
  {
    name: "v2-20", title: "La distance des nages dans les défis (mission F2)", by: "F2 (ce que je saisis se voit, 26/12/2026)",
    requires: "v2-11, dont il reprend deux fonctions. Les applications marchent avec et sans ce paquet : sans lui, un défi de distance en natation reste à 0. Un défi en cours compte, à sa lecture suivante, les mètres déjà nagés",
    migrations: [{ lot: "F2", old: null, version: "20270105140100", name: "swim_distance", oldPackage: null,
      note: "Written by F2: the metres of a swim count as kilometres in the distance challenges, the days of an event and the report of an outing. The ceiling of 300 km a session and every other sport are unchanged. No table, no column, no existing row read or changed by the file itself." }],
  },
  {
    name: "v2-21", title: "Carte des sorties : zones privées, tracé à partager coupé par le serveur, portions suivies (mission N4)", by: "N4 (carte des sorties, 26/12/2026)",
    requires: "v2-20 et les paquets qui le précèdent. Les applications marchent avec et sans ce paquet : sans lui, il n'y a pas de zone privée et chaque appareil coupe lui-même, avec la même règle, 300 m au moins au départ et à l'arrivée. Drapeau à créer quand la carte pourra s'ouvrir : screens.carte",
    migrations: [{ lot: "N4", old: null, version: "20270105150100", name: "outing_map", oldPackage: null,
      note: "Written by N4: up to five private zones per account, one function that returns a trace already cut (private zones, then 300 m at least around the start, the end and every long stop, positions only), up to thirty followed stretches and the caller's own routes that pass near one. Two more sections in the account export. The existing routes are only read." }],
  },
  {
    name: "v2-22", title: "Le laboratoire de performances suit le compte (mission N7)", by: "N7 (laboratoire de performances, 26/12/2026)",
    requires: "v2-16, dont il lit la fréquence cardiaque des traces, et v2-15, dont il complète l'export. Les applications marchent avec et sans ce paquet : sans lui, l'ordre des analyses, les compositions et les résumés des traces restent sur l'appareil. Le drapeau `screens.laboratoire` n'est ni créé ni ouvert",
    migrations: [{ lot: "N7", old: null, version: "20270105160100", name: "performance_lab", oldPackage: null,
      note: "Written by N7: two private tables erased with the account, the arrangement of the laboratory (compositions and report with TITAN+ only) and the few numbers taken from a trace, without any position; they follow the trace and lose its heart rate when it does. The weekly sleep given to a coach is read back to the athlete only. No existing row read or changed by the file itself." }],
  },
  {
    name: "v2-23", title: "Un serveur prêt à grandir : 10 000 comptes (mission F4)", by: "F4 (un serveur prêt à grandir, 26/12/2026)",
    requires: "v2-11 (le jour des séances), v2-12 (le résumé horaire) et v2-18 (les achats), dont il reprend des fonctions. Les applications marchent avec et sans ce paquet",
    migrations: [
      { lot: "F4", old: null, version: "20270105170100", name: "relay_erasure", oldPackage: null,
        note: "Written by F4: the two keys of a cordée relay towards its sessions wait for the end of the transaction. Erasing an account that had confirmed its own relay failed when PostgreSQL ran its two internal triggers in the other order." },
      { lot: "F4", old: null, version: "20270105170200", name: "shared_totals", oldPackage: null,
        note: "Written by F4: the totals of the world goal, common quest, factions and expeditions count every member (only the first 5,000 before) and are recomputed every 15 minutes above 200 members. Finished seasons are closed by the same task. Same answers, no account in the stored lines." },
      { lot: "F4", old: null, version: "20270105170300", name: "friend_feed", oldPackage: null,
        note: "Written by F4: the feed, the bell and the ranking start from the list of friends instead of reading everybody's lines. Same answers." },
      { lot: "F4", old: null, version: "20270105170400", name: "adventure_once", oldPackage: null,
        note: "Written by F4: the adventure counts each proof once instead of four times. Same answers." },
      { lot: "F4", old: null, version: "20270105170500", name: "risk_resume", oldPackage: null,
        note: "Written by F4: the nightly analysis starts again where it stopped and says how many accounts wait. It changes no account and no reward. Replaces the index training_logs_user_date_idx, covered by training_history_page, with one on the date of recording." },
      { lot: "F4", old: null, version: "20270105170600", name: "receipts_rule", oldPackage: null,
        note: "Written by F4: the rule that lightens the receipts older than ninety days, delivered SWITCHED OFF. No receipt changes; no task is scheduled. Switching it on needs the written consent of the owner." },
      { lot: "F4", old: null, version: "20270105170700", name: "capacity_gauge", oldPackage: null,
        note: "Written by F4: « Est-ce que tout tient ? », five lines for administrators only, and the codes `capacity` and `totals_late` of the hourly summary. Counts and sizes only." },
    ],
  },
  {
    name: "v2-24", title: "L'effort ressenti, partagé avec un coach si le sportif le choisit (mission F9)", by: "F9 (le coach va plus vite, 26/12/2026)",
    requires: "v2-09, dont il enveloppe le portail du coach. Les applications marchent avec et sans ce paquet : sans lui, l'effort ne sort jamais du serveur et l'interrupteur n'est pas montré. Avec lui, il reste fermé pour chaque suivi. Aucun drapeau",
    migrations: [{ lot: "F9", old: null, version: "20270105180100", name: "coach_effort", oldPackage: null,
      note: "Written by F9: one more setting of the coach share, coach_links.share_effort, false for every existing and new follow. Only the athlete opens it, follow by follow; the portal checks it at every read of the sessions and gives the effort alone. An application that does not send it closes it. The choice is in the account export. No session, no XP and no other share is read or changed by the file itself." }],
  },
  {
    name: "v2-25", title: "L'empreinte du carnet (mission F14)", by: "F14 (un carnet léger et une panne calme, 26/12/2026)",
    requires: "main only (public.training_logs). Les applications marchent avec et sans ce paquet : sans lui, chaque page relit la liste du carnet, comme avant",
    migrations: [{ lot: "F14", old: null, version: "20270105190100", name: "journal_stamp", oldPackage: null,
      note: "Written by F14: one read-only function, `titan_journal_stamp_v1`, gives the number of the caller's sessions and the SHA-256 of their manifest lines. Equal to the one the device computes, nothing else is read. No table, no column, no index, no existing row read or changed by the file itself." }],
  },
  {
    name: "v2-26", title: "Le repère de chaque sport : résultat d'un match, distance du rameur, lieu d'un tour (mission F6)", by: "F6 (le repère de chaque sport, 27/12/2026)",
    requires: "v2-25 et les paquets qui le précèdent. Les applications marchent avec et sans ce paquet : sans lui, les nouveaux champs ne sont pas demandés en ligne et la réponse se sert de ce qui est déjà noté. Seule la table `public.sports` change (101 sports) : aucune séance n'est lue ni modifiée, les empreintes des fonctions ne bougent pas",
    migrations: [{ lot: "F6", old: null, version: "20270105200100", name: "sport_progress_fields", oldPackage: null,
      note: "Written by F6: optional fields added to 93 sports of the catalogue (result of a match, distance on the rowing machine, race distance and kind of jump or throw in athletics, place of a lap time) and « Nul » in eight racket sports. A field already there is kept as it is. No session, function, right or flag changed." }],
  },
  {
    name: "v2-27", title: "La communauté et la Cordée de deux à dix (mission N8)", by: "N8 (la communauté et la Cordée, 27/12/2026)",
    requires: "v2-11 (le jour d'une séance), v2-17 (l'Atlas : atlas_works, atlas_marks, atlas_packs), v2-21 (les zones privées, pour couper un parcours partagé) et v2-23 (la liste des relations). Les applications marchent avec et sans ce paquet. Tout reste fermé tant que le drapeau screens.cordee_commune n'est pas ouvert, sauf le relais d'une Grande Cordée, corrigé pour une séance faite sans réseau",
    migrations: [{ lot: "N8", old: null, version: "20270105210100", name: "community_crew", oldPackage: null,
      note: "Written by N8. The Cordée is the existing row of public.guilds; its work uses private.atlas_works (empty until now), whose crew_id becomes a link to that row. New private tables for stones, invitations, outings, proposals, replies, common challenges, sport profiles, phones and notices: no policy, no right, read and written by functions only. Three triggers on guild_members, titan_user_blocks and auth.users do nothing while the flag is closed or nothing was built. Applied again after its rollback, it puts in order what moved in between (a block, a departure, an answered report). Extends the kinds of reports and challenges, the relay by the real hour of a session, and the account export. No existing row is changed by the file itself." }],
  },
  {
    name: "v2-28", title: "Coach et Coach Ultra : qui attend, un geste pour plusieurs, les réponses prêtes et les invitations (mission N9)", by: "N9 (coach et Coach Ultra, 27/12/2026)",
    requires: "v2-08 (les programmes et la suite des séances proposées) et v2-09, dont il lit les messages et les suivis. Les applications marchent avec et sans ce paquet : sans lui, l'espace coach d'avant reste. **Il change une règle dès son application** : suivre des sportifs demande une offre Coach (5 places) ou Coach Ultra (15) ; ni un compte gratuit (3 avant) ni TITAN+ (20 avant) n'en donne. À appliquer après la mise en ligne du nouveau site, jamais avant : l'ancien promettrait des places que la base refuse. Les drapeaux `screens.coach_board`, `screens.coach_series`, `screens.coach_invites` et `screens.coach_reports` ne sont ni créés ni ouverts",
    migrations: [{ lot: "N9", old: null, version: "20270105220100", name: "coach_ultra", oldPackage: null,
      note: "Written by N9: four private tables erased with the follow or the account and five functions. The places to follow athletes come from a Coach offer only (none before without one: 3, or 20 with TITAN+). One read of every athlete a coach follows, from what each one shares, with the rights checked at each call; how hard a session felt is never in it. A series keeps what it sent and can be undone for 24 hours, only where the athlete has not answered. Ready replies and several invitation codes at once. No existing row read or changed by the file itself." }],
  },
  {
    name: "v2-30", title: "Durée et effacement des signalements", by: "RET (confidentialité, 27/12/2026)",
    requires: "v2-09b (les signalements), v2-27 (les signalements d'une réponse, d'une sortie et d'une inscription suivent la même règle). Les applications marchent avec et sans ce paquet. Aucun drapeau, mais à appliquer avant d'ouvrir `content_report_v1` ou `guild_report_v1`",
    migrations: [{ lot: "RET", old: null, version: "20270105240100", name: "report_retention", oldPackage: null,
      note: "A decided report is deleted twelve months after the decision; an open one never expires. An erased account leaves no id, name, copied text, explanation or note in the three report queues, and a report still open can be decided as before. In existing rows, the same emptying, once, for accounts already erased. No session, XP, subscription or right changed." }],
  },
  {
    name: "v2-31", title: "Le passage de l'ancienne Aventure à l'Atlas (mission N6)", by: "N6 (le passage de l'ancienne Aventure à l'Atlas, 27/12/2026)",
    requires: "v2-17 (l'Atlas) et v2-23 (l'ancienne Aventure lue une fois). Les applications marchent avec et sans ce paquet : sans lui, l'ancienne Aventure reste à l'écran, même si le drapeau screens.atlas s'ouvre. Rien ne bouge tant que ce drapeau est fermé, et rien de l'ancienne Aventure n'est modifié",
    migrations: [{ lot: "N6", old: null, version: "20270105250100", name: "atlas_passage", oldPackage: null,
      note: "Written by N6. At the first visit of the Atlas, one line of the journal carries what the account had in the previous adventure: beacons lit in the first region with their paths and works, 6 Élan for a chapter under way, the other worlds, guardians and stories kept by name. Later visits add only what an older application lit since. No table, no existing row changed: private.atlas_events gets lines, public.titan_adventure_evidence counts a day in one world only once the account has passed and while screens.atlas is open. One new function for players, titan_atlas_passage_v1, bounded by the active days of the account." }],
  },
  {
    name: "v2-32", title: "Un groupe continue quand quelqu'un part", by: "RET (confidentialité, 27/12/2026)",
    requires: "les clubs et les guildes, déjà en production, et v2-31 (N6), qui passe avant lui dans l'ordre. Les applications marchent avec et sans ce paquet. Aucun drapeau. Il retire une fois des lignes automatiques que personne ne voit : les compter d'abord avec la requête du guide de publication",
    migrations: [{ lot: "RET", old: null, version: "20270105260100", name: "group_departure", oldPackage: null,
      note: "When the last person who runs a club leaves, however they leave, the member who joined first runs it, or the club is archived when nobody is left: the rule of titan_club_leave_v1, held in one place. A guild does not write its two automatic lines any more, and those already written are taken out, once; every other line stays. The keys from a relay and its turns to their challenge are checked at the end of the transaction. No club changed by the file itself. No session, XP, credit, subscription or right changed." }],
  },
  {
    name: "v2-34", title: "La semaine des amis : encourager sans partage", by: "F11 (la semaine des amis, 27/12/2026)",
    requires: "v2-27 (N8), dont il lit la pause : une personne au refuge ne s'encourage pas. Les applications marchent avec et sans ce paquet : sans lui, le Fil montre qui a bougé, et un visage ouvre la fiche de la personne. Aucun drapeau : « Encourager » apparaît dès que la base connaît la fonction",
    migrations: [{ lot: "F11", old: null, version: "20270105280100", name: "week_cheers", oldPackage: null,
      note: "Written by F11: one private table (two accounts and a Monday), deleted after two weeks and with either account, and two functions. A friend can be encouraged only for a week their own privacy choice already shows, with at least one active day; one refusal for every reason. No text, no number, no notice, no XP, no rank. The account export gets one more section, weekCheers. No existing row read or changed by the file itself." }],
  },
  {
    name: "v2-35", title: "Le village arrangé suit la personne (mission F24)", by: "F24 (le hameau prend vie, 27/12/2026)",
    requires: "v2-17 (l'Atlas) et v2-31 (le passage). Les applications marchent avec et sans ce paquet : sans lui, le nom du village et les décors restent sur l'appareil. Aucun drapeau créé ni ouvert ; il ne sert que lorsque `screens.hameau` et `screens.atlas` sont ouverts",
    migrations: [{ lot: "F24", old: null, version: "20270105290100", name: "atlas_hameau", oldPackage: null,
      note: "Written by F24. The state of the Atlas gets one more key, « hameau » (the name of the village and at most four decorations), written by the action « equiper » of titan_atlas_act_v1, for no Élan and without a line of the chronicle. titan_atlas_v1 and titan_atlas_act_v1 answer « hameau »: true. No table, no right, no existing row changed. Only the person reads it; the export and the erasure of the account already cover the whole state." }],
  },
  {
    name: "v2-36", title: "La même séance, chacun son sport", by: "F18 (la même séance, 27/12/2026)",
    requires: "v2-27 (N8), dont il reprend les amis, les avis, les signalements et la réponse aux défis. Les applications marchent avec et sans ce paquet. Rien ne se voit tant que les drapeaux « screens.meme_seance » et « screens.cordee_commune » ne sont pas ouverts tous les deux",
    migrations: [{ lot: "F18", old: null, version: "20270105300100", name: "shared_session", oldPackage: null,
      note: "Written by F18: one more kind of public.titan_challenges and one private table with the four numbers of a shape of effort (minutes, hard moments, their length, the easy time between). Sent to one to ten friends, three days to do it, seven more if late. The others read a count, the names of their own friends who did it and their sport; never the minutes, the effort, the hour or the place, and the sender never learns who declined. Three functions for players, one more list in titan_waiting_v1 once the flag is open, one more section in the account export (sharedSessions), one more retention rule (thirty days after the end). Two constraints of public.titan_challenges are written again, wider. No existing row changed. No XP, no credit, no rank." }],
  },
  {
    name: "v2-37", title: "Le bon jour pour les séances importées", by: "F27 (le fuseau des séances importées, 28/12/2026)",
    requires: "v2-11 (R4), qui compte chaque séance à l'heure de son lieu. Les applications marchent avec et sans ce paquet : sans lui, un historique ou une montre s'enregistre sans fuseau, donc à l'heure de Paris. Aucun drapeau",
    migrations: [{ lot: "F27", old: null, version: "20270105310100", name: "import_zone", oldPackage: null,
      note: "Written by F27: a session created by an import (history, Health Connect, Garmin) gets the zone of its place and where that zone comes from; without one, the clock of the athlete's last session, said as supposed. One nullable column on the private table of imports, one new function for Health Connect (the first version stays), the code in force otherwise. Only new sessions: no recorded session changes day, XP, credits or week, and the same file sent again is still a duplicate." }],
  },
  {
    name: "v2-38", title: "La mesure choisie et le cairn", by: "F15 (le défi à égalité, 28/12/2026)",
    requires: "v2-27 (N8), dont il lit la Cordée et la pause, et v2-34 (F11), dont il prolonge l'export du compte. Les applications marchent avec et sans ce paquet : sans lui, ou tant que le drapeau screens.cairn est fermé, rien ne se voit. Sans la Cordée ouverte, chacun a son cairn, seul",
    migrations: [{ lot: "F15", old: null, version: "20270105320100", name: "shared_cairn", oldPackage: null,
      note: "Written by F15: four private tables and three functions. For four weeks, each person of a group of two to ten notes one measure of their own sport; one stone a day, the same for every result. The others read one word (noted, equalled, improved). The figure is stored and sent only while the person shows it to somebody, and only to that person; taking it back, leaving, a block or an erased account forgets it, by the tables themselves. No goal, no count per person, no order but the names, no notice, no XP, no rank. Deleted after 120 days. The account export gets one more section, cairns. Two triggers are added to the tables of groups and blocks. No existing row read or changed by the file itself." }],
  },
  {
    name: "v2-39", title: "Un carnet rend les séances qui manquent", by: "F21 (le Carnet scellé, 28/12/2026)",
    requires: "v2-37 (F27), qui garde le fuseau d'une séance importée. Les applications marchent avec et sans ce paquet : sans lui, un carnet se relit et se réimporte comme un ancien export, sans exercices ni trente derniers jours. Drapeau : `screens.carnet`, fermé",
    migrations: [{ lot: "F21", old: null, version: "20270105330100", name: "carnet_scelle", oldPackage: null,
      note: "Written by F21: three functions bring back, whole, the sessions of a carnet that are missing from the journal. Worth nothing whatever the client sends: xp 0, historical, never counted by a quest, a rank, a challenge, a club or a guild. No double (the file, the session it came from, the same effort). 5 000 sessions and 40 MB a day, by packets, resumed after a cut. One private table: a random mark for each account, deleted with it, and a counter of the day. The two guards of a new session let these through with their own limit; three weekly reads other people see leave historical sessions out. PostgreSQL does not check the seal: the applications do, and the seal gives nothing." }],
  },
  {
    name: "v2-42", title: "Le parcours des amis dans le fil", by: "F41 (le parcours des amis, 28/12/2026)",
    requires: "v2-21 (N4), dont il reprend les zones privées et la coupe commune des tracés, v2-27 (N8), dont il relit les sorties et les défis quand une zone change, et v2-38 (F15), dont il prolonge l'export du compte. Les applications marchent avec et sans ce paquet : sans lui, ou tant que le drapeau screens.traces_amis est fermé, aucune case ne s'affiche et aucun tracé ne se lit. Le fil et le partage d'aujourd'hui ne changent pas",
    migrations: [{ lot: "F41", old: null, version: "20270105360100", name: "friend_traces", oldPackage: null,
      note: "Written by F41: two private tables and five functions called by the applications. Whoever is 15 or over (as declared) and shares a session with friends may show its trace, share by share, never by default. The server keeps and gives a drawing only: 120 points at most, no place, no scale, no time, no altitude. The start, the end and the stops of five minutes or more are hidden by the common cut of v2-21, unless the person takes that option off for one share; the private zones stay hidden in every case. With something hidden, the words of that session tell the distance, the time and the pace of what is drawn (a trigger on titan_moments sees to it for the shares written later). Read by accepted friends only; nothing after a block, a departure, a suspension, a removal, an age that is no longer 15 or over, or a private zone added later that changes the drawing. A drawing hidden by a change of the declared age never comes back by itself: it is shown again, share by share. A private zone added or moved later also takes back the route its owner had placed in an outing or a common challenge when it crosses it: the outing, the challenge, the distance and the results stay, and titan_private_zone_save_v1 says how many (outings, challenges). The key of the common cut is kept for the account (private.titan_place_keys), and titan_my_place_key_v1 gives it to its owner only. Deleted after 90 days. The account export gets one more section, sharedTraces. titan_moment_share, titan_social_overview and titan_feed_v1 do not change." }],
  },
  {
    name: "v2-43", title: "Le village", by: "le village de l'onglet Aventure (29/12/2026)",
    requires: "v2-42 (F41), dont il prolonge l'export du compte. Les applications marchent avec et sans ce paquet : sans lui, ou tant que le drapeau screens.village est fermé, l'onglet Aventure reste comme avant. Aucune pièce n'est donnée tant que la date de private.village_settings est vide",
    migrations: [{ lot: "le village", old: null, version: "20270105370100", name: "village", oldPackage: null,
      note: "Six private tables, one column on public.announcements (its English and German) and six functions called by the applications. The state of a village, the names of the letters and pages received and of the memories hidden, one date of convalescence erased when the person comes back, a journal written once, the published numbers, and the day, any day, from which active days give coins, empty here. The rules are those of js/core/village-moteur.js, played on both sides by the same games. One balance: profiles.credits, read under its lock and written back. A gesture sent twice counts once; its day is never before the last one seen nor after today. The base refuses that day until a later migration takes the credits of the sessions away. What has been seen is kept as names and dates. Nothing is sold, TITAN+ changes nothing. No existing row changes." }],
  },
  {
    name: "v2-44", title: "Les pièces de TITAN à la date du village", by: "le village de l'onglet Aventure, lot G (29/12/2026)",
    requires: "v2-43 (le village), dont il lit la date des pièces. Les applications marchent avec et sans ce paquet : tant que cette date est vide, aucun montant ne change",
    migrations: [{ lot: "le village, lot G", old: null, version: "20270105380100", name: "coins", oldPackage: null,
      note: "Seven functions replaced and five added. Every amount is read in one place, private.titan_gains_v1, before and from the day of private.village_settings, any day of the week. From that day, a session gives its XP and no credit (the village pays the active days), a level gives half, a held week gives 25, and twelve coins can be taken once a day, by an optional ad or without any for TITAN+, once in all whatever the device. The achievements stay and give no coin. While the village rests, nothing gives a coin. Balances already earned never move. One column and one unique index on private.titan_ad_rewards: the day of the person, so that the base itself refuses a second gain. No existing row changes." }],
  },
  {
    name: "v2-45", title: "Les images du village comme portraits", by: "mission F40 (31/12/2026)",
    requires: "v2-23 (l'aventure ne compte chaque preuve qu'une fois), dont il reprend deux fonctions. Les applications marchent avec et sans ce paquet : sans lui, le choix du portrait ne montre que la montagne",
    migrations: [{ lot: "F40", old: null, version: "20270105390100", name: "village_portraits", oldPackage: null,
      note: "Two functions replaced and one added; one check widened. The five pictures of the village are accepted as portraits, at the levels 1, 3, 6, 10 and 15. The five painted portraits are still accepted: whoever wears one keeps it. No row changes." }],
  },
];

export const ALL = BUNDLES.flatMap((b) => b.migrations.map((m) => (m.old
  ? { ...m, bundle: b.name, name: m.old.slice(15, -4), oldVersion: m.old.slice(0, 14), file: `${m.version}_${m.old.slice(15)}` }
  : { ...m, bundle: b.name, oldVersion: null, file: `${m.version}_${m.name}.sql` })));
// Every version any lot branch used (including the share lot): the canonical versions must avoid all of them.
export const OLD_VERSIONS = [...new Set(ALL.filter((m) => m.oldVersion).map((m) => m.oldVersion))].sort();
export const fileOf = (m) => (m.old ? `${m.version}_${m.old.slice(15)}` : `${m.version}_${m.name}.sql`);

const git = (...a) => execFileSync("git", a, { cwd: ROOT, encoding: "utf8", maxBuffer: 1 << 28 });
const sha256 = (s) => createHash("sha256").update(s).digest("hex");
const MIG = (f) => join(ROOT, "supabase/migrations", f);

// Files whose old versions are history and must stay as written: A1's records, this map, the generated legacy packages.
const KEEP = [/^supabase\/migrations\//, /^docs\/v2\/integration-manifest\.json$/, /^docs\/v2\/INTEGRATION_PLAN\.md$/, /^docs\/v2\/MIGRATIONS_V2\.md$/,
  /^docs\/v2\/legal-unpublished-versions\.json$/, /^tools\/db\/v2-canonical\.mjs$/, /^tools\/db\/v2-migration-map\.json$/,
  /^tests\/v2-migration-map\.test\.mjs$/, /^supabase\/release-/, /^docs\/seo\/evidence-/];

function apply() {
  const present = ALL.filter((m) => m.old && existsSync(MIG(m.old)));
  for (const m of present) {
    if (existsSync(MIG(m.file))) throw new Error(`${m.file} already exists next to ${m.old}`);
    renameSync(MIG(m.old), MIG(m.file));
    console.log(`renamed ${m.old} → ${m.file}`);
  }
  // Rewrite references to an old version only for chains whose files were just renamed or are already canonical: when a chain
  // is merged, every remaining occurrence of one of its old versions comes from that chain (the chains merged before it
  // already point to canonical versions, and main never names a future version).
  const byOld = new Map();
  for (const m of ALL.filter((x) => x.old && existsSync(MIG(x.file)))) {
    if (!byOld.has(m.oldVersion)) byOld.set(m.oldVersion, new Set());
    byOld.get(m.oldVersion).add(m);
  }
  const files = git("ls-files", "-z").split("\0").filter((f) => f && !KEEP.some((r) => r.test(f)));
  let changed = 0;
  for (const f of files) {
    const p = join(ROOT, f);
    if (!existsSync(p)) continue;
    let text;
    try { text = readFileSync(p, "utf8"); } catch { continue; }
    if (!/202611[23]\d{7}|202612\d{8}/.test(text)) continue;
    let out = text;
    for (const [old, set] of byOld) {
      if (!out.includes(old)) continue;
      const list = [...set];
      // A file name is unambiguous; a bare version is resolved by the migration file names the same line names.
      for (const m of list) out = out.split(`${m.oldVersion}_${m.name}`).join(`${m.version}_${m.name}`);
      if (!out.includes(old)) continue;
      if (list.length === 1) { out = out.replace(new RegExp(`(?<!\\d)${old}(?!\\d)`, "g"), list[0].version); continue; }
      // Several canonical migrations share this old version (e.g. the journal and the RPG both used 20261123090000): the
      // file must belong to exactly one of their lots, else stop and resolve by hand.
      const owners = list.filter((m) => fileTouchedBy(f, m.lot));
      if (owners.length !== 1) throw new Error(`${f}: old version ${old} is ambiguous (${list.map((m) => m.lot).join(", ")}): resolve by hand`);
      out = out.replace(new RegExp(`(?<!\\d)${old}(?!\\d)`, "g"), owners[0].version);
    }
    if (out !== text) { writeFileSync(p, out); changed++; console.log(`references rewritten: ${f}`); }
  }
  console.log(`${present.length} file(s) renamed, ${changed} file(s) with references rewritten`);
}

const touched = new Map();
// A file belongs to a chain when the chain's head changed it (a later lot of the chain may name an earlier lot's version).
const CHAIN_HEAD = (lot) => (lot.startsWith("V1.5") ? LOT["V1.5.5"] : lot === "V1.6.5" ? LOT["V1.6.5"] : /^V1\.[67]/.test(lot) ? LOT["V1.7.7"]
  : lot.startsWith("V1.8") ? LOT["V1.8.6"] : lot.startsWith("V1.9") ? LOT["V1.9.6"] : LOT[lot]);
function fileTouchedBy(file, lot) {
  const key = CHAIN_HEAD(lot);
  if (!touched.has(key)) touched.set(key, new Set(git("diff", "--name-only", MAIN_SHA, key).split("\n").filter(Boolean)));
  return touched.get(key).has(file);
}

export function computeMap() {
  const entries = ALL.map((m) => {
    const sha = LOT[m.lot];
    let oldBody = null, blob = null;
    if (m.old) try { blob = git("rev-parse", `${sha}:supabase/migrations/${m.old}`).trim(); oldBody = git("show", `${sha}:supabase/migrations/${m.old}`); } catch { /* not fetched */ }
    const present = existsSync(MIG(m.file));
    const body = present ? readFileSync(MIG(m.file), "utf8") : null;
    return {
      lot: m.lot, bundle: m.bundle, old: { file: m.old, version: m.oldVersion, package: m.oldPackage, source_sha: sha ?? null, blob, sha256: oldBody && sha256(oldBody) },
      new: { file: m.file, version: m.version, package: `supabase/release-${m.bundle}`, present, sha256: body && sha256(body) },
      identical: body != null && oldBody != null ? body === oldBody : null,
      written_by_a2: !m.old, note: m.note ?? null,
      edit: m.edit ?? null,
    };
  });
  const out = {
    _: "Generated by node tools/db/v2-canonical.mjs map. Old lot migration (SHA, file, package, checksum) → canonical file, version and package. Do not edit by hand.",
    production_head: PRODUCTION_HEAD,
    old_versions: OLD_VERSIONS,
    registry: REGISTRY,
    bundles: BUNDLES.map((b) => ({ name: b.name, applied: b.applied ?? null, title: b.title, requires: b.requires, out: `supabase/release-${b.name}`, versions: b.migrations.map((m) => m.version) })),
    migrations: entries,
  };
  return out;
}
export function map() {
  const out = computeMap();
  writeFileSync(join(ROOT, "tools/db/v2-migration-map.json"), JSON.stringify(out, null, 2) + "\n");
  console.log(`map: ${out.migrations.length} migrations, ${out.migrations.filter((e) => e.new.present).length} present`);
  return out;
}

// README of each canonical package: procedure, provenance and, verbatim, the README of every lot package it replaces (nothing of
// their notes, effects or rollback instructions is lost). Rewritten by `readmes`; the SQL files come from build-production-bundle.mjs.
export function readmes() {
  const fpFile = join(ROOT, "tools/db/v2-fingerprints.json");
  const fp = existsSync(fpFile) ? JSON.parse(readFileSync(fpFile, "utf8")).after : {};
  let after = PRODUCTION_HEAD;
  const order = [];
  for (const b of BUNDLES) {
    const list = ALL.filter((m) => m.bundle === b.name);
    if (!list.every((m) => existsSync(MIG(m.file)))) continue;
    order.push(b.name);
    const until = list.at(-1).version;
    const fmt = (v) => (fp[v] ? Object.entries(fp[v]).map(([k, [n, r, c]]) => `\`${k}\` ${n} fonctions, droits \`${r}\`, corps \`${c}\``).join(" ; ") : "à mesurer");
    const rows = list.map((m, i) => m.old ? `| \`${String(i + 1).padStart(2, "0")}-${m.file}\` | ${m.lot} | \`${m.old}\` (paquet ${m.oldPackage}) | \`${LOT[m.lot]}\` | ${m.edit ? "**modifiée** : " + m.edit : "identique octet pour octet"} |`
      : `| \`${String(i + 1).padStart(2, "0")}-${m.file}\` | ${m.lot} | nouvelle migration écrite par ${m.lot} | — | ${m.note} |`);
    const origins = list.filter((m) => m.old).map((m) => {
      const pkg = m.oldPackage.split(" ")[0];
      let text = "";
      try { text = git("show", `${LOT[m.lot]}:supabase/${pkg}/README.md`); } catch { text = "(README introuvable à ce SHA)"; }
      return `### ${m.lot} — \`supabase/${pkg}/README.md\` au SHA \`${LOT[m.lot]}\`\n\n> Texte d'origine, recopié sans modification. Ses numéros de version, noms de paquets et contrôles « avant » sont ceux du lot isolé : ils sont remplacés par ceux de ce paquet (tableau ci-dessus, \`tools/db/v2-migration-map.json\`).\n\n${text.trim().split("\n").map((l) => (l ? "> " + l : ">")).join("\n")}\n`;
    });
    const by = b.by ?? "A2 (fusion V2.0, 26/11/2026)";
    const md = `# Paquet canonique ${b.name} — ${b.title} — ${b.applied ? `APPLIQUÉ LE ${b.applied}` : "NON APPLIQUÉ"}

${b.applied ? `> **Statut** : préparé par la mission ${by}, appliqué en production le ${b.applied} avec l'accord du propriétaire
> (registre à ${REGISTRY.migrations} migrations, tête \`${REGISTRY.head}\` ; \`docs/v2/e-final/e5/FINAL_TEST_REPORT.md\`). **Ne pas le rejouer** : la procédure ci-dessous
> est conservée pour reconstruire une base.` : `> **Statut** : préparé par la mission ${by} sur la branche d'intégration. **Aucune application en production**
> sans l'accord explicite du propriétaire, une sauvegarde préalable (PITR ou copie logique) et la recette A3.`}

Généré par \`node tools/db/build-production-bundle.mjs --bundle ${b.name}\` depuis \`supabase/migrations/\` (fichiers SQL) et par
\`node tools/db/v2-canonical.mjs readmes\` (ce texte). **Ne pas modifier à la main** : \`tests/production-bundle.test.mjs\` et
\`tests/v2-migration-map.test.mjs\` échouent si un fichier diffère de sa source.

Ordre : ${BUNDLES.map((x) => (x.name === b.name ? "**" + x.name + "**" : x.name)).join(" → ")}. Ce paquet suppose : ${b.requires}.

| Fichier | Lot | Origine (fichier et paquet du lot) | SHA du lot | Corps |
|---|---|---|---|---|
${rows.join("\n")}

## Procédure

1. \`00-check-before.sql\` : chaque ligne \`ok = true\` (état attendu, registre à la version \`${after}\`) : ${fmt(after)}.
2. Les fichiers \`01-…\` à \`${String(list.length).padStart(2, "0")}-…\` dans l'ordre, un appel par fichier. Chacun est une transaction gardée : refusé s'il est
   rejoué ou si la migration précédente manque ; un refus ne garde rien et le même fichier peut être rejoué.
3. \`99-check-after.sql\` : chaque ligne \`ok = true\` (${fmt(until)}), puis \`tools/db/postflight-v11.sql\`, \`postflight-v13.sql\` et \`postflight-v131.sql\` : toutes vraies.

Empreintes mesurées sur une réplique vierge par \`tools/db/measure-v2-fingerprints.sh\` (\`tools/db/v2-fingerprints.json\`).
Répétition complète : \`pnpm run test:db\` (base jetable vierge) et \`tools/db/v2-replica-rehearsal.sh\` (réplique synthétique de l'état actuel).

## Retour arrière

${b.applied ? `Toujours dans l'ordre inverse des paquets (le dernier appliqué d'abord), migration par migration, avec les instructions « Rollback » de
l'en-tête de chaque fichier. Les en-têtes citent les **anciennes** versions des lots : se reporter au tableau de correspondance.
Les fonctions d'export \`private.titan_export_extras_v1\` sont des enveloppes successives : les retirer dans l'ordre inverse.` : `Avec l'accord écrit du propriétaire, comme une migration : \`tools/db/rollback/${b.name}.sql\`, seul, en un appel. Le début du fichier dit le drapeau à
fermer d'abord, ce qu'on perd et ce qui reste. Refusé, il ne change rien : un paquet plus récent dépend de celui-ci et se retire en premier.
Ensuite, \`00-check-before.sql\` répond \`ok = true\` partout, et le paquet peut être appliqué de nouveau.

**Ne pas rejouer d'anciens fichiers de migration** : ils remettent aussi d'anciennes versions d'autres fonctions, comme l'export des données.
Essai complet, aller et retour : \`bash tools/db/rollback/run.sh\`.`}

## Notes d'origine des paquets remplacés

${origins.join("\n") || `Aucun : ce paquet est écrit par ${new Set(list.map((m) => m.lot)).size > 1 ? "les missions " + [...new Set(list.map((m) => m.lot))].join(", ") : "la mission " + list[0].lot}.`}`;
    writeFileSync(join(ROOT, `supabase/release-${b.name}/README.md`), md);
    after = until;
  }
  console.log(`readmes: ${order.join(", ")}`);
  return order;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const cmd = process.argv[2];
  if (cmd === "apply") apply();
  else if (cmd === "map") map();
  else if (cmd === "readmes") readmes();
  else if (cmd === "build") {
    // apply + bundles + readmes + map, in that order (fingerprints must have been measured first)
    const present = BUNDLES.filter((b) => b.migrations.every((m) => existsSync(MIG(fileOf(m))))).map((b) => b.name);
    for (const name of present) {
      execFileSync("node", ["tools/db/build-production-bundle.mjs", "--bundle", name], { cwd: ROOT, stdio: "inherit" });
    }
    readmes(); map();
  } else { console.error("usage: node tools/db/v2-canonical.mjs apply|build|map|readmes"); process.exit(2); }
}
