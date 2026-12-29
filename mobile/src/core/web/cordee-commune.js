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
  const GAUCHE = [[0.075, 0.939], [0.076, 0.885], [0.1, 0.845], [0.17, 0.866], [0.24, 0.866], [0.217, 0.81], [0.216, 0.75], [0.272, 0.77], [0.336, 0.772], [0.319, 0.715], [0.318, 0.652], [0.36, 0.634], [0.402, 0.59], [0.397, 0.505], [0.402, 0.415], [0.429, 0.37], [0.454, 0.343], [0.464, 0.307], [0.475, 0.272], [0.486, 0.24], [0.5, 0.154]];
  const DROITE = [[0.945, 0.9], [0.941, 0.842], [0.917, 0.797], [0.857, 0.782], [0.78, 0.797], [0.796, 0.738], [0.791, 0.689], [0.739, 0.699], [0.676, 0.698], [0.69, 0.622], [0.688, 0.572], [0.648, 0.522], [0.608, 0.496], [0.6, 0.47], [0.576, 0.425], [0.55, 0.38], [0.539, 0.343], [0.527, 0.3], [0.514, 0.255], [0.5, 0.154]];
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

  /** Le sens de la marche : deux à cinq flèches, posées à distance égale. L'angle est en degrés, zéro vers la droite, comme le dessin tourne. */
  function fleches(vus) {
    const bouts = vus.flatMap((s) => s.slice(1).map((q, i) => [s[i], q, Math.hypot(q[0] - s[i][0], q[1] - s[i][1])])), total = bouts.reduce((n, b) => n + b[2], 0);
    if (total < 40) return [];
    const ou = (d) => { let reste = Math.min(total, Math.max(0, d)); for (const [p, q, n] of bouts) { if (n && reste <= n) return [p[0] + (q[0] - p[0]) * reste / n, p[1] + (q[1] - p[1]) * reste / n]; reste -= n; } return bouts.at(-1)[1]; };
    const n = Math.min(5, Math.max(2, Math.round(total / 110)));
    return Array.from({ length: n }, (_, i) => { const d = total * (i + 0.5) / n, [x, y] = ou(d), a = ou(d - 5), b = ou(d + 5); return { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, angle: Math.round(Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI) }; });
  }
  /** Le dessin d'un parcours reçu du serveur ({ v, segs } : des points en cent-millièmes de degré), le nord en haut, sans fond de carte.
      Rend les lignes « x,y x,y », le départ, l'arrivée (null pour une boucle), des flèches dans le sens de la marche, la longueur et la forme
      (largeur sur hauteur), ou null quand il n'y a rien à dessiner. */
  function tracer(doc, largeur, hauteur, marge = 14) {
    const segs = (Array.isArray(doc?.segs) ? doc.segs : []).map((s) => (Array.isArray(s) ? s : []).filter((p) => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]))).filter((s) => s.length > 1);
    if (!segs.length) return null;
    const pts = segs.flat(), min = (i) => pts.reduce((m, p) => Math.min(m, p[i]), Infinity), max = (i) => pts.reduce((m, p) => Math.max(m, p[i]), -Infinity);
    const [a, b, c, d] = [min(0), max(0), min(1), max(1)], k = Math.cos(((a + b) / 2e5) * Math.PI / 180), l = Math.max(1, (d - c) * k), h = Math.max(1, b - a);
    const e = Math.min((largeur - 2 * marge) / l, (hauteur - 2 * marge) / h), x0 = (largeur - l * e) / 2, y0 = (hauteur - h * e) / 2;
    const place = (p) => [Math.round((x0 + (p[1] - c) * k * e) * 10) / 10, Math.round((y0 + (b - p[0]) * e) * 10) / 10];
    const vus = segs.map((s) => s.map(place)), point = ([x, y]) => ({ x, y });
    const metre = (p, q) => Math.hypot(p[0] - q[0], (p[1] - q[1]) * k) * 1.11195, metres = segs.reduce((n, s) => n + s.slice(1).reduce((m, p, i) => m + metre(s[i], p), 0), 0);
    // Une boucle revient à son départ, à un bout de rue près : les zones privées retirent parfois les deux bouts.
    const boucle = metre(segs[0][0], segs.at(-1).at(-1)) < Math.max(200, metres * 0.06);
    return { lignes: vus.map((s) => s.map((p) => p.join(",")).join(" ")), depart: point(vus[0][0]), arrivee: boucle ? null : point(vus.at(-1).at(-1)), sens: fleches(vus), metres: Math.round(metres), rapport: l / h };
  }

  /** Les refus du serveur qui ont une phrase à eux : « commune.refus.CODE », dans le catalogue des textes. */
  const REFUS = Object.freeze([
    "CREW_FULL", "CREW_NONE", "CREW_ALREADY", "CREW_TOO_BIG", "CREW_OWNER_REQUIRED", "CREW_INVITE",
    "CREW_UNAVAILABLE", "CREW_NAME", "WORK_RUNNING", "WORK_NONE", "WORK_ALONE", "WORK_INVALID",
    "PAUSE_INVALID", "TEXT_INVALID", "OUTING_INVALID", "OUTING_NOT_FOUND", "OUTING_FULL", "OUTING_CLOSED",
    "OUTING_LIMIT", "OUTING_GUESTS", "LOG_NOT_ELIGIBLE", "DEFI_INVALID", "DEFI_NOT_FOUND", "DEFI_CLOSED",
    "DEFI_LIMIT", "ROUTE_NOT_FOUND", "REPLY_NOT_FOUND", "PROPOSAL_INVALID", "PROPOSAL_LIMIT", "PROPOSAL_NOT_FOUND",
    "CAIRN_NOT_FOUND", "PROFILE_INVALID", "SHAPE_LOG_INVALID",
  ]);
  /** Le code d'un refus, ou rien : l'écran a sa propre phrase. */
  const refus = (e) => { const brut = String(e?.message || e || ""); return REFUS.find((x) => brut.includes(x)) || ""; };

  const api = Object.freeze({ REGLES, OUVRAGES, DECORS, MOTS, ALLURES, FORMATS, MOTIFS, REFUS, pierres, objectif, etape, image, semainesRestantes, sermentPermis, relaisRecevable, versants, surVersant, tracer, refus });
  root.TitanCordeeCommune = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
