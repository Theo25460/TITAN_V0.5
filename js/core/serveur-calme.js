/* F14 — Une panne calme. Quand le serveur est en panne, chaque appareil qui insiste l'empêche de se relever. Ce module entoure les demandes que le
   site et l'application font à la base (option `fetch` du client Supabase ; copié tel quel dans l'application par mobile/scripts/sync-web-core.mjs).
   - Après trois erreurs du serveur de suite, les lectures secondaires attendent : elles échouent tout de suite, sans rien demander, et l'écran
     montre ce qu'il sait déjà dire d'une panne avec la copie de l'appareil.
     Une demande sans réponse lisible compte aussi (un navigateur ne montre pas toujours l'erreur d'un serveur tombé), mais seulement si rien n'a
     répondu depuis dix secondes : une coupure d'un instant, dans un tunnel, ne fait rien attendre.
   - L'attente est tirée au hasard (10 à 30 secondes, puis 30 à 90, puis 90 à 270), pour que mille appareils ne reviennent pas ensemble. À la
     fin, une seule lecture essaie ; les autres attendent sa réponse. Elle réussit : tout repart. Elle échoue : l'attente s'allonge.
   - Une page qui s'ouvre et un geste de la personne valent un essai immédiat : personne n'est bloqué devant un serveur déjà revenu.
   - L'envoi d'une séance, la connexion et toutes les écritures passent toujours. Dans le doute, une demande passe : seules les lectures de tables
     et les fonctions nommées dans LECTURES savent attendre.
   Aucun texte ici, aucune donnée du compte : la mémoire ne garde que l'heure de fin et le pas de l'attente. */
(function (root) {
  "use strict";
  const ERREURS = 3;
  const COUPURE = 10_000; // sans aucune réponse lisible, une panne ne se distingue d'une coupure d'un instant que si elle dure
  const PAS = [20_000, 60_000, 180_000];
  const GESTE = 5_000; // un geste vaut un essai pendant cinq secondes
  const ESSAI = 8_000; // au-delà, un essai sans réponse est un échec
  const CODE = "TITAN_PAUSE";

  /** Les fonctions qui ne font que lire. La base déclare la plupart « STABLE » : elles ne peuvent rien écrire (sql/tests/300_reads_that_wait.sql
      le vérifie). Les autres rangent au passage ce qui est fini ; leur lecture suivante le fera aussi bien. */
  const LECTURES = [
    "titan_ad_reward_status_v1", "titan_adventure_branch_snapshot_v1", "titan_adventure_campaign_snapshot_v1", "titan_adventure_chronicles_v1", "titan_adventure_consequences_v1",
    "titan_adventure_guardian_snapshot_v1", "titan_adventure_quests_v1", "titan_adventure_rpg_snapshot_v1", "titan_adventure_snapshot", "titan_analysis_views", "titan_atelier", "titan_blocks_v1",
    "titan_cadence_week_status_v1", "titan_capsules_v1", "titan_catalog_version_v1", "titan_challenge_links_v1", "titan_chapters_v1", "titan_club_discover_v1", "titan_club_my_v1",
    "titan_club_week_v1", "titan_coach_checkins_v1", "titan_coach_last_sessions_v1", "titan_coach_messages_v1", "titan_coach_templates_v1", "titan_coach_unread_v1", "titan_common_quest_v1",
    "titan_compare_periods", "titan_daily_activity_v1", "titan_displayed_title", "titan_expedition_titles", "titan_faction_v1", "titan_feature_flags_v1", "titan_garmin_status_v1",
    "titan_get_progression_snapshot", "titan_guild_history_v1", "titan_import_batches_v1", "titan_journal_stamp_v1", "titan_journey_snapshot_v1", "titan_live_world_v1",
    "titan_my_appeals_v1", "titan_my_review_state_v1", "titan_my_verification_requests_v1", "titan_pantheon_v1", "titan_periodic_quests_v1", "titan_pioneer_v1", "titan_places_v1", "titan_polls_v1",
    "titan_practice_report", "titan_public_card_settings", "titan_public_card_showcase", "titan_roadmap_v1", "titan_route_for_event_v1", "titan_routes_v1", "titan_routes_v2",
    "titan_session_changes_v1", "titan_session_gaps_v1", "titan_session_library_v1", "titan_session_matches_v1", "titan_showcase_v1", "titan_source_center_v1", "titan_sources_v1", "titan_world_goal_v1",
    "titan_club_refuge_v1", "titan_defis_v1", "titan_feed_v1", "titan_moment_traces_v1", "titan_friend_cairns_v1", "titan_meme_seance_v1", "titan_outings_v1", "titan_proposals_v1", "titan_regularity_v1", "titan_sport_profile_v1", "titan_waiting_v1",
    // Celles-ci rangent au passage.
    "titan_buddy_v1", "titan_club_agenda_v1", "titan_club_match_v1", "titan_club_season_v1", "titan_cordees_v1", "titan_get_my_guild", "titan_list_guild_messages", "titan_my_plan_v1", "titan_ranking_v1",
    "titan_season_v1", "titan_social_digest_v1", "titan_social_overview", "titan_crew_v1",
  ];
  const connues = new Set(LECTURES);

  /** Ce qu'est une demande : { base : elle parle à la base, secondaire : elle sait attendre }. */
  function nature(url, methode) {
    const chemin = /^https?:\/\/[^/]+\/rest\/v1\/([^?#]*)/.exec(url)?.[1];
    if (chemin === undefined) return { base: false, secondaire: false };
    const m = String(methode || "GET").toUpperCase();
    return { base: true, secondaire: m === "GET" || m === "HEAD" || (m === "POST" && chemin.startsWith("rpc/") && connues.has(chemin.slice(4))) };
  }
  const refus = () => new Response(JSON.stringify({ code: CODE, message: "Le serveur se repose après une panne.", details: null, hint: null }), { status: 504, headers: { "content-type": "application/json" } });

  /** @param {{ fetch?: Function, maintenant?: () => number, hasard?: () => number, enLigne?: () => boolean, minuterie?: { poser: Function, retirer: Function },
      memoire?: { lire: () => string | null, ecrire: (v: string | null) => void }, surEssai?: () => void, surRetour?: () => void }} o
      memoire : ce qui passe d'une page à la suivante. surEssai : l'attente est finie, une lecture peut essayer. surRetour : le serveur répond, et des
      lectures avaient été refusées. */
  function creer({ fetch: demander = (...a) => root.fetch(...a), maintenant = Date.now, hasard = Math.random, enLigne = () => true, minuterie = { poser: (f, ms) => setTimeout(f, ms), retirer: (id) => clearTimeout(id) }, memoire = null, surEssai = () => {}, surRetour = () => {} } = {}) {
    let erreurs = 0, duServeur = 0, debut = 0, pas = 0, jusqua = 0, attente = null, essai = null, refusees = 0;
    let geste = Infinity; // une page qui s'ouvre vaut un essai, même si elle met du temps à demander

    const garder = () => { try { memoire?.ecrire(jusqua ? JSON.stringify({ jusqua, pas }) : null); } catch { /* sans mémoire, chaque page compte pour elle */ } };
    const armer = () => { if (attente !== null) minuterie.retirer(attente); attente = minuterie.poser(() => { attente = null; surEssai(); }, Math.max(0, jusqua - maintenant()) + 1); };
    try {
      const v = JSON.parse(memoire?.lire() || "null"), reste = Number(v?.jusqua) - maintenant();
      // Une fin trop lointaine vient d'une horloge changée : elle ne vaut rien.
      if (reste > 0 && reste <= PAS[2] * 1.5 && [1, 2, 3].includes(v.pas)) { jusqua = v.jusqua; pas = v.pas; armer(); }
    } catch { /* mémoire illisible : on part de rien */ }

    function pause(reseau) {
      // Une connexion coupée ici n'est peut-être pas une panne du serveur : l'attente ne s'allonge pas.
      pas = reseau ? 1 : Math.min(pas + 1, PAS.length);
      jusqua = maintenant() + Math.round(PAS[pas - 1] * (0.5 + hasard()));
      geste = 0; // ce que la personne demandait vient d'échouer
      garder(); armer();
    }
    function echec(reseau, moi) {
      if (!erreurs++) debut = maintenant();
      if (!reseau) duServeur++;
      const panne = duServeur >= ERREURS || (erreurs >= ERREURS && maintenant() - debut >= COUPURE);
      if (!jusqua ? panne : moi && moi === essai) pause(reseau);
    }
    function reussite() {
      erreurs = duServeur = 0;
      if (!jusqua) return;
      jusqua = pas = 0;
      if (attente !== null) { minuterie.retirer(attente); attente = null; }
      garder();
      if (refusees) { refusees = 0; surRetour(); }
    }
    async function passer(url, init, moi) {
      try {
        const r = await demander(url, init);
        if (r.status >= 500) echec(false, moi); else reussite();
        return r;
      } catch (e) {
        if (e?.name !== "AbortError" && enLigne()) echec(true, moi);
        throw e;
      }
    }
    async function essayer(url, init) {
      const moi = {};
      let finir;
      moi.fin = new Promise((ok) => { finir = ok; });
      essai = moi; geste = 0; // un geste, un essai
      const limite = minuterie.poser(() => { echec(false, moi); if (essai === moi) essai = null; finir(); }, ESSAI);
      try { return await passer(url, init, moi); }
      finally { minuterie.retirer(limite); if (essai === moi) essai = null; finir(); }
    }
    async function calme(url, init) {
      const adresse = typeof url === "string" ? url : url?.url || String(url), n = nature(adresse, init?.method || url?.method);
      if (!n.base) return demander(url, init);
      if (!n.secondaire) return passer(url, init, null);
      if (jusqua && !essai && (maintenant() >= jusqua || maintenant() < geste)) return essayer(url, init);
      if (jusqua && essai) await essai.fin;
      if (jusqua) { refusees++; return refus(); }
      return passer(url, init, null);
    }
    return {
      fetch: calme,
      /** La personne agit, revient ou retrouve le réseau : la lecture suivante peut essayer tout de suite. */
      geste() { geste = Math.max(geste, maintenant() + GESTE); },
      enPause: () => jusqua > maintenant(),
    };
  }

  const api = { CODE, LECTURES, creer, nature };
  root.TitanServeurCalme = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
