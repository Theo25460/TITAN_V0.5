/* TITAN · La Cordée commune (mission N8, PRODUCT EVOLUTION II, parties 3.10 et 8) : les règles que le site et l'application partagent.
   Le serveur décide (supabase/migrations/20270105210100_community_crew.sql) ; ce fichier dit les mêmes règles, choisit l'image et compte
   les semaines. Recopié tel quel dans l'application (mobile/scripts/sync-web-core.mjs). Aucune lecture, aucune horloge.
   À ne pas confondre avec js/core/cordee.js, « La Grande Cordée », le défi à durée limitée que cette Cordée remplace. */
(function (root) {
  "use strict";
  const REGLES = Object.freeze({
    membresMin: 2, membresMax: 10,
    pierresSemaine: 3,       // au plus, par personne et par semaine : bouger tous les jours n'écrase pas qui bouge deux fois
    objectifSemaine: 2,      // par membre et par semaine
    objectifMin: 4,          // tout le monde en pause ne finit pas l'ouvrage à sa place
    pauseMax: 4,             // semaines, par pause
    sermentJours: 5,         // un serment ne demande jamais plus de cinq jours par semaine
    relaisRetard: 7,         // jours : une séance faite à temps peut arriver plus tard
    inscriptionMax: 80, defiSemainesMax: 4, sortieJours: 60, reponseMax: 280,
  });
  /** Un ouvrage est un lieu de la région 1. Le nombre de semaines fixe l'objectif de départ. */
  const OUVRAGES = Object.freeze([
    { id: "four", region: "aube", semaines: 2 },
    { id: "passerelle", region: "aube", semaines: 4 },
    { id: "salle", region: "aube", semaines: 6 },
  ].map(Object.freeze));
  const DECORS = Object.freeze(["lanternes", "fanions", "bois"]);
  const MOTS = Object.freeze(["courage", "bravo", "doucement", "belle_vue", "bientot", "merci", "pause", "suis_moi"]);
  const ALLURES = Object.freeze(["tranquille", "moderee", "soutenue", "libre"]);
  const FORMATS = Object.freeze(["jours", "parcours", "epreuve"]);
  const MOTIFS = Object.freeze(["reponse", "invitation", "sortie", "coach", "ouvrage"]);

  const JOUR = 86400000;
  const rang = (jour) => Math.round(Date.parse(`${String(jour).slice(0, 10)}T00:00:00Z`) / JOUR);
  /** La semaine civile d'un jour, comptée depuis un lundi. */
  const semaine = (jour) => Math.floor((rang(jour) + 3) / 7);

  /** Les pierres d'une personne : un jour actif, une pierre, trois au plus par semaine. depuis et avant bornent son passage. */
  function pierres(jours, { depuis = "", avant = "" } = {}) {
    const semaines = new Map();
    for (const j of new Set((jours || []).map((x) => String(x).slice(0, 10)))) {
      if ((depuis && j < depuis) || (avant && j >= avant)) continue;
      semaines.set(semaine(j), (semaines.get(semaine(j)) || 0) + 1);
    }
    let total = 0;
    for (const n of semaines.values()) total += Math.min(REGLES.pierresSemaine, n);
    return total;
  }
  /** L'objectif d'un ouvrage. membres : { semaines, pause, partie, pierres }. actuel : l'objectif en cours, qui ne monte jamais. */
  function objectif(membres, actuel = Infinity) {
    let total = 0;
    for (const m of membres) {
      const part = Math.max(0, m.semaines - Math.max(0, m.pause || 0)) * REGLES.objectifSemaine;
      total += m.partie ? Math.min(part, m.pierres || 0) : part;
    }
    return Math.min(actuel, Math.max(REGLES.objectifMin, total));
  }
  /** L'image à montrer : 0 le chantier, 1, 2, puis 3 l'ouvrage fini. */
  const etape = (posees, but) => (but > 0 ? Math.min(3, Math.floor((Math.max(0, posees) * 3) / but)) : 0);
  const image = (ouvrage, n) => `assets/atlas/ouvrages/${ouvrage}-${n}.webp`;
  /** Dans combien de semaines, à ce rythme. null quand on ne peut pas le dire honnêtement. */
  function semainesRestantes({ reste, posees, jours }) {
    if (reste <= 0) return 0;
    if (!(posees > 0) || jours < 7) return null;
    const n = Math.ceil(reste / (posees / (jours / 7)));
    return n <= 12 ? n : null;
  }
  /** Un objectif peut-il devenir un serment ? Des jours ou des séances : cinq par semaine au plus. Le reste ne compte pas des jours. */
  function sermentPermis(but) {
    if (!but || !["days", "sessions"].includes(but.metric)) return Boolean(but);
    const jours = Math.max(1, rang(but.end_date) - rang(but.start_date) + 1);
    return Number(but.target) <= Math.min(jours, Math.max(1, jours / 7) * REGLES.sermentJours);
  }
  /** Une séance passe-t-elle le relais ? Son heure compte, pas celle de son arrivée : sans réseau en montagne, elle arrive plus tard. */
  function relaisRecevable({ ouvert, fin, seance, recue }) {
    const [o, f, s, r] = [ouvert, fin, seance, recue].map((x) => Date.parse(x));
    return r > o && s <= f && r <= f + REGLES.relaisRetard * JOUR;
  }

  /* ---------- La montagne à deux versants, pour un défi à deux ----------
     Deux sentiers sur la même image (assets/atlas/ouvrages/versants.webp), en fractions de sa largeur et de sa hauteur. */
  const GAUCHE = [[0.075, 0.9], [0.15, 0.8], [0.13, 0.715], [0.235, 0.63], [0.225, 0.545], [0.33, 0.455], [0.36, 0.37], [0.43, 0.29], [0.5, 0.2]];
  const DROITE = [[0.925, 0.9], [0.85, 0.815], [0.88, 0.73], [0.765, 0.65], [0.785, 0.56], [0.68, 0.47], [0.645, 0.375], [0.57, 0.29], [0.5, 0.2]];
  const point = ([x, y]) => ({ x, y });
  const versants = () => ({ gauche: GAUCHE.map(point), droite: DROITE.map(point), sommet: point(GAUCHE.at(-1)) });
  function surVersant(cote, part) {
    const l = cote === "droite" ? DROITE : GAUCHE, p = Math.min(1, Math.max(0, Number(part) || 0));
    const longueurs = l.slice(1).map((b, i) => Math.hypot(b[0] - l[i][0], b[1] - l[i][1]));
    let reste = longueurs.reduce((a, b) => a + b, 0) * p;
    if (p >= 1) return point(l.at(-1));
    for (let i = 0; i < longueurs.length; i++) {
      if (reste <= longueurs[i]) { const t = reste / longueurs[i]; return { x: l[i][0] + (l[i + 1][0] - l[i][0]) * t, y: l[i][1] + (l[i + 1][1] - l[i][1]) * t }; }
      reste -= longueurs[i];
    }
    return point(l.at(-1));
  }

  const MESSAGES = Object.freeze({
    CREW_FULL: "Cette Cordée compte déjà dix personnes.",
    CREW_NONE: "Tu n’as pas encore de Cordée.",
    CREW_ALREADY: "Tu as déjà une Cordée. Quitte-la d’abord pour en rejoindre une autre.",
    CREW_TOO_BIG: "Au-delà de dix, ce groupe garde sa discussion. Les ouvrages se font à dix au plus.",
    CREW_OWNER_REQUIRED: "Seule la personne qui a ouvert la Cordée peut le faire.",
    CREW_INVITE: "Choisis une relation qui n’a pas encore de Cordée.",
    CREW_UNAVAILABLE: "Cette Cordée n’est pas disponible.",
    CREW_NAME: "Donne un nom de 2 à 28 caractères.",
    WORK_RUNNING: "Un ouvrage est déjà en cours.",
    WORK_NONE: "Aucun ouvrage n’est en cours.",
    WORK_ALONE: "Un ouvrage se fait à deux au moins. Invite quelqu’un.",
    WORK_INVALID: "Choisis un ouvrage dans la liste.",
    PAUSE_INVALID: "Une pause dure d’une à quatre semaines.",
    TEXT_INVALID: "Écris un texte plus court, sans adresse web.",
    OUTING_INVALID: "Vérifie le lieu, la durée et une date dans les soixante jours.",
    OUTING_NOT_FOUND: "Cette sortie n’existe plus.",
    OUTING_FULL: "Toutes les places sont prises.",
    OUTING_CLOSED: "Cette sortie a commencé.",
    OUTING_LIMIT: "Tu as déjà cinq sorties à venir.",
    OUTING_GUESTS: "Choisis au moins une relation.",
    LOG_NOT_ELIGIBLE: "Choisis une de tes séances de ce jour-là.",
    DEFI_INVALID: "Vérifie le format, la durée et les personnes.",
    DEFI_NOT_FOUND: "Ce défi n’existe plus.",
    DEFI_CLOSED: "Ce défi est terminé.",
    ROUTE_NOT_FOUND: "Ce parcours n’est plus disponible.",
    REPLY_NOT_FOUND: "Cette réponse n’existe plus.",
    PROPOSAL_INVALID: "Choisis un sport, un jour et une durée.",
    PROPOSAL_LIMIT: "Cinq propositions attendent déjà une réponse.",
    PROPOSAL_NOT_FOUND: "Cette proposition n’existe plus.",
    CAIRN_NOT_FOUND: "Ce cairn n’est plus là.",
    PROFILE_INVALID: "Vérifie les sports et la région.",
  });
  /** La phrase d'un refus, ou rien : l'écran a la sienne. */
  function message(e) {
    const brut = String(e?.message || e || ""), code = Object.keys(MESSAGES).find((x) => brut.includes(x));
    return code ? MESSAGES[code] : "";
  }

  const api = Object.freeze({ REGLES, OUVRAGES, DECORS, MOTS, ALLURES, FORMATS, MOTIFS, MESSAGES, pierres, objectif, etape, image, semainesRestantes, sermentPermis, relaisRecevable, versants, surVersant, message });
  root.TitanCordeeCommune = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
