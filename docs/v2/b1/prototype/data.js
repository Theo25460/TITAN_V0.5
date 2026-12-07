/* TITAN B1 — données d'exemple SYNTHÉTIQUES (aucune donnée réelle). Les règles citées viennent du dépôt :
   - pas : jamais de XP ni de crédit, une valeur par jour (la source la plus élevée), « ≈ N km estimés » à 0,75 m par pas (js/core/steps.js, career.js) ;
   - crédits : 10 % de l'XP des séances validées, plafond 960 par semaine (AtelierScreen.tsx, ascension_atelier.sql) ;
   - rangs : Éclaireur 1, Explorateur 3, Sentinelle 6, Gardien 10, Champion 15, Titan 25, Légende 40 (js/core/effort.js) ;
   - mondes et gardiens : js/renaissance-catalog.js ; vocabulaire : docs/v131/vocabulaire.md ;
   - offres : Gratuit, TITAN+, Coach (5 places), Coach Ultra (15 places), prix affichés par Google Play uniquement. */
(function () {
  "use strict";
  const B1 = (window.B1 = window.B1 || {});
  B1.data = {
    me: { name: "Camille", level: 7, rank: "Sentinelle", xp: 1850, xpNext: 6275, credits: 2380, creditsWeek: 120, creditsCap: 960, code: "TN-ABCD", avatar: "assets/renaissance/scout-s.webp", crest: "assets/ranks/sentinelle-256.webp" },
    steps: { today: 6482, goal: 8000, source: "Santé Connect", fresh: "il y a 12 min", week: [7210, 9034, 4120, 8811, 6002, null, 6482], days: ["ma", "me", "je", "ve", "sa", "di", "lu"] },
    week: { cadence: 3, active: 2, days: [
      { d: "L", s: "running", m: 41 }, { d: "M" }, { d: "M", s: "muscu_gym", m: 50 }, { d: "J" }, { d: "V", plan: true, label: "Fractionné · Course à pied" }, { d: "S" }, { d: "D" },
    ], todayIndex: 2, minutes: 91, xpConfirmed: 641 },
    // Journal : 10 000 séances possibles ; on montre la tête de liste
    sessions: [
      { id: "s1", sport: "muscu_gym", name: "Musculation en salle", when: "aujourd’hui · 18:02", fig: "50", unit: "min", sub: "6 exercices · 22 séries", src: "Saisie", st: "ok", xp: 380 },
      { id: "s2", sport: "running", name: "Course à pied", when: "lundi · 07:15", fig: "8,42", unit: "km", sub: "41 min en mouvement · 44 min au total", src: "GPS TITAN", st: "ok", xp: 312, trace: true },
      { id: "s3", sport: "bouldering", name: "Escalade bloc", when: "sam. 29 nov.", fig: "1 h 30", unit: "", sub: "14 blocs · max 6B", src: "Saisie", st: "ok", xp: 540 },
      { id: "s4", sport: "swimming", name: "Natation", when: "jeu. 27 nov.", fig: "1 800", unit: "m", sub: "bassin 25 m · 38 min", src: "Garmin", st: "ok", xp: 300 },
      { id: "s5", sport: "running", name: "Course à pied", when: "mar. 25 nov.", fig: "11,0", unit: "km", sub: "1 h 01 en mouvement", src: "Santé Connect", st: "dup", xp: 0 },
      { id: "s6", sport: "padel", name: "Padel", when: "dim. 23 nov.", fig: "1 h 15", unit: "", sub: "ressenti 6/10", src: "Saisie", st: "ok", xp: 495 },
      { id: "s7", sport: "cycling", name: "Vélo", when: "sam. 22 nov.", fig: "42,6", unit: "km", sub: "1 h 38 en mouvement · D+ 520 m", src: "GPX importé", st: "ok", xp: 690 },
      { id: "s8", sport: "yoga", name: "Yoga", when: "jeu. 20 nov.", fig: "35", unit: "min", sub: "ressenti 3/10", src: "Saisie", st: "ok", xp: 175 },
    ],
    pending: { count: 1, label: "1 séance en attente d’envoi", detail: "Gardée sur ce téléphone, envoyée dès le retour du réseau." },
    favourites: ["running", "muscu_gym", "bouldering", "swimming", "padel"],
    recents: ["muscu_gym", "running", "bouldering"],
    routines: [{ name: "Haut du corps A", sport: "muscu_gym", sub: "6 exercices · dernière : aujourd’hui" }, { name: "Jambes et gainage", sport: "muscu_gym", sub: "5 exercices · il y a 6 jours" }],
    adventure: {
      world: "aube", worldName: "La vallée de l’Aube", chapter: 3, chapters: 9, title: "Le carnet du passeur",
      goal: "2 jours actifs", done: 1, need: 2, unit: "jours actifs",
      reward: "l’insigne du chapitre et le titre « Conteur »", next: "Chapitre 4 : Le refuge des cèdres",
      lit: 2, guardian: "Le Veilleur de pierre",
      worlds: [
        { id: "aube", name: "La vallée de l’Aube", sub: "Retrouver son élan", img: "assets/renaissance/valley-small.webp", state: "current", lit: 2 },
        { id: "marees", name: "L’archipel des Marées", sub: "Explorer à sa façon", img: "assets/renaissance/archipelago-small.webp", state: "done", lit: 9 },
        { id: "forge", name: "Les forges d’Obsidienne", sub: "Affiner ses repères", img: "assets/renaissance/forge-small.webp", state: "available", lit: 0 },
        { id: "aurores", name: "La citadelle des Aurores", sub: "Construire sur la durée", img: "assets/renaissance/aurora-small.webp", state: "available", lit: 0 },
      ],
      quests: [
        { q: "Ton repère · Course à pied", crit: "2 séances de Course à pied cette semaine, à ton rythme", n: 1, of: 2, reward: "souvenir cosmétique" },
        { q: "Le plaisir de revenir", crit: "Pratiquer sur deux jours, à ton rythme", n: 1, of: 2, reward: "souvenir cosmétique" },
      ],
    },
    community: {
      requests: [{ who: "Sam", what: "demande d’ami", img: "assets/renaissance/navigator-s.webp" }],
      invites: [{ who: "Léa", what: "t’invite dans sa Grande Cordée « Route de l’Aube » · 14 jours · allure Régulière", img: "assets/renaissance/ranger-s.webp" }],
      duo: { with: "Léa", day: 6, of: 14 },
      cordee: { name: "Route de l’Aube", camp: 2, camps: 4, members: 3, today: "Léa a ajouté 2 longueurs" },
      guild: { name: "Les Matinaux", goal: "600 min d’effort cette semaine", done: 412 },
      moments: [
        { who: "Léa", txt: "Première sortie à 10 km en course à pied", when: "hier" },
        { who: "Max", txt: "Nouveau record : bloc 6C", when: "sam." },
      ],
      friends: 2,
    },
    atelier: {
      tabs: ["Cadres", "Ambiances", "Cartes"],
      items: [
        { n: "Portrait nu", st: "Dans ta collection", kind: "own" },
        { n: "Cadre Néon", st: "Équipé", kind: "eq", ring: "#3DD9E8" },
        { n: "Cadre Braise", st: "700 crédits", kind: "buy", price: 700, ring: "#F0A24A" },
        { n: "Cadre Marée", st: "900 crédits", kind: "buy", price: 900, ring: "#9CC3FF" },
        { n: "Cadre Cime", st: "1 400 crédits", kind: "buy", price: 1400, ring: "#E9EDE8" },
        { n: "Cadre Gardien", st: "Récompense du niveau 10", kind: "rank", ring: "#F4BB54" },
        { n: "Cadre Aegis", st: "1 400 crédits · ou prêt TITAN+", kind: "buy", price: 1400, ring: "#C9A85A" },
      ],
    },
    coach: {
      plan: { coach: { name: "Coach", seats: 5 }, ultra: { name: "Coach Ultra", seats: 15 } },
      athletes: [
        { n: "Nora", sport: "Course à pied", state: "Partage actif", todo: "2 retours de séance à lire", since: "depuis sept.", next: "Séance proposée jeudi" },
        { n: "Hugo", sport: "Tous les sports", state: "Partage actif", todo: "Revue de la semaine à envoyer", since: "depuis oct.", next: "Programme · semaine 3/6" },
        { n: "Lina", sport: "Natation", state: "Partage actif", todo: "Séance proposée refusée : à revoir", since: "depuis nov.", next: "—" },
        { n: "Tom", sport: "Escalade", state: "Partage actif", todo: "", since: "depuis nov.", next: "Bilan de cycle prêt" },
        { n: "Sacha", sport: "Vélo", state: "Suivi en pause", todo: "Partage mis en pause par Sacha · rien n’est supprimé", since: "depuis déc.", next: "—" },
      ],
    },
  };
  // Profil selon le compte : un compte neuf ou la découverte n'ont ni crédits ni niveau gagnés (aucun chiffre d'exemple réutilisé).
  B1.me = () => {
    const m = B1.data.me, a = B1.state.acct;
    if (a === "riche") return m;
    return { ...m, name: a === "invite" ? "Découverte" : m.name, level: 1, rank: "Éclaireur", xp: 0, xpNext: 500, credits: 0, creditsWeek: 0, crest: "assets/ranks/eclaireur-256.webp" };
  };
  // Chapitres réels (js/renaissance-catalog.js, TitanCodex) quand il est chargé
  B1.chapters = (world) => { const w = window.TitanCodex && window.TitanCodex.worlds.find((x) => x.id === world); return w ? w.chapters : []; };
})();
