/* TITAN · Aventure : ce que la carte dessine et ce que la mission demande (HUMAN DESIGN III, lot L5). Module pur : il ne lit rien, ne
   décide d'aucun gain et ne calcule aucun objectif. Les cibles et les jours viennent du serveur (ou, sans compte, de
   js/renaissance-engine.js) ; js/core/progress.js campaignProgress dit ce qui manque. */
(function (root) {
  "use strict";
  /* ---------- Le dessin ---------- */
  /** Le même tracé pour les quatre mondes, sur 390 de large : neuf balises, huit chemins qui partent d'une balise et finissent à la suivante. */
  const LARGEUR = 390, HAUTEUR = 760;
  const BALISES = [[58, 520], [104, 408], [168, 404], [226, 366], [205, 276], [292, 250], [322, 196], [262, 170], [284, 118]];
  const CHEMINS = [
    "M58 520C92 480 72 438 104 408", "M104 408C124 392 148 396 168 404", "M168 404C192 412 214 402 226 366", "M226 366C238 330 196 318 205 276",
    "M205 276C210 246 262 246 292 250", "M292 250C318 252 332 232 322 196", "M322 196C314 170 284 182 262 170", "M262 170C246 156 262 134 284 118",
  ];
  /** Les lieux trouvés avec les pas : des points discrets, loin des balises. Le prochain a sa place à lui. */
  const PROCHAIN = [340, 338], LIEUX = [[52, 330], [300, 430], [58, 226], [160, 172], [120, 486], [190, 100]];

  /* ---------- Les balises ---------- */
  const allumees = (p) => Math.max(0, Math.min(9, (Number(p?.chapter) || 0) - 1));
  const balises = (p) => BALISES.map((_, i) => (i < allumees(p) ? "allumee" : i + 1 === p?.chapter ? "ici" : "suite"));

  /* ---------- La mission : un nom, une phrase, un seul compteur ---------- */
  /** @returns {{ etat: string, chapitre?: number, titre?: string, gardien?: boolean, phrase?: string, valeurs?: Record<string, number>, segments?: { fait: number, total: number } | null, barre?: { valeur: number, max: number } | null }} */
  function mission({ monde, p, acces = "open", lancee = false }) {
    if (acces !== "open") return { etat: "ferme" };
    const b = Number(p?.chapter) || 0;
    // Le premier départ n'attend aucun choix : il se fait tout seul (js/app/aventure-depart.js). Ensuite, un monde neuf pose sa question.
    if (!b) return monde.id === "aube" && !lancee ? { etat: "preparation", chapitre: 1, titre: monde.chapters[0].name } : { etat: "choix" };
    if (b >= 10) return { etat: "fini" };
    const ch = monde.chapters[b - 1], avancee = root.TitanProgress.campaignProgress(p), jours = avancee.objectives.find((o) => o.id === "days");
    const segments = { fait: jours.value, total: jours.target };
    const base = { chapitre: b, titre: ch.boss ? monde.guardian : ch.name, gardien: Boolean(ch.boss), segments, barre: null };
    if (avancee.ready) return { ...base, etat: "pret", phrase: "reunie", valeurs: { b } };
    if (monde.id === "aube" && b === 1) return { ...base, etat: "depart", phrase: "depart", valeurs: { b } };
    const retard = avancee.objectives.filter((o) => o.remaining > 0).sort((x, y) => x.ratio - y.ratio)[0] || jours;
    if (retard.id === "effort") return { ...base, etat: "encours", phrase: "effort", valeurs: { n: Math.ceil(retard.remaining), b }, segments: null, barre: { valeur: retard.value, max: retard.target } };
    const note = p.route === "journal" ? "Note" : "";
    return { ...base, etat: "encours", phrase: `${jours.value > 0 ? "reste" : "jours"}${note}`, valeurs: { n: retard.remaining, b } };
  }

  /** Après un départ manqué, l'attente avant chaque nouvel essai : 30 secondes, 2 minutes, puis 10 minutes à chaque fois. */
  const REPRISES = [30_000, 120_000, 600_000];
  const attente = (echecs) => REPRISES[Math.min(Math.max(1, echecs), REPRISES.length) - 1];

  /* ---------- Les lieux ---------- */
  /** modele : TitanJourney.model(). Sur la carte d'un monde : ses derniers lieux trouvés, et le prochain s'il est ici. */
  function lieux(modele, monde) {
    if (!modele) return { trouves: [], prochain: null };
    return { trouves: modele.earned.filter((d) => d.world === monde).slice(-LIEUX.length), prochain: modele.next?.world === monde ? modele.next : null };
  }

  /* ---------- Les quêtes de la semaine ---------- */
  const COMPTEE = { starter: "sessions", return: "sessions", constancy: "days", progress: "minutes", multisport: "sports", regularity: "days" };
  const nombre = (v) => Math.max(0, Number(v) || 0);
  function quete(q) {
    const cle = COMPTEE[q?.kind], max = nombre(q?.target?.[cle]);
    if (!cle || !max) return null;
    const etat = q.claimed ? "gagnee" : q.complete ? "prete" : "ouverte";
    return { genre: q.kind, periode: q.scope === "month" ? "mois" : "semaine", unite: cle, valeur: Math.min(max, nombre(q.progress?.[cle])), max, etat, recompense: true, href: "/training", focus: Array.isArray(q.focus) ? q.focus.slice(0, 3) : [] };
  }
  /** Une piste personnelle (renaissance-engine weeklyQuestPaths) : elle ne donne rien, elle propose. */
  const libre = (q) => (q ? { genre: q.id, periode: "semaine", unite: q.id, valeur: Math.min(nombre(q.target), nombre(q.value)), max: nombre(q.target), etat: nombre(q.target) && nombre(q.value) >= nombre(q.target) ? "gagnee" : "ouverte", recompense: false, href: q.href || "/training", sport: q.sport || "", focus: [] } : null);
  /** Trois lignes au plus : la semaine, le mois, une piste. */
  const quetes = ({ semaine = null, mois = null, libre: piste = null }) => [quete(semaine), quete(mois), libre(piste)].filter(Boolean).slice(0, 3);
  const ouvertes = (lignes) => lignes.filter((l) => l.etat !== "gagnee").length;

  /* ---------- Les phrases des rencontres ---------- */
  /** « 3 essai(s) » se lit « 3 essais » et « 1 essai(s) » « 1 essai » : la fin entre parenthèses suit le dernier nombre écrit avant elle. */
  function accorder(texte, langue = "fr") {
    let n = 2;
    return String(texte ?? "").replace(/(\d+)|\((s|e|en|n)\)/g, (_, nombreLu, fin) => {
      if (nombreLu) { n = Number(nombreLu); return nombreLu; }
      return (langue === "fr" ? n < 2 : n === 1) ? "" : fin;
    });
  }

  root.TitanCarte = { LARGEUR, HAUTEUR, BALISES, CHEMINS, PROCHAIN, LIEUX, allumees, balises, mission, attente, lieux, quetes, ouvertes, accorder };
  if (typeof module !== "undefined") module.exports = root.TitanCarte;
})(typeof window === "undefined" ? globalThis : window);
