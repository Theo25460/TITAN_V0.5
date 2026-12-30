/* TITAN · Le compagnon (F25). Un renard rejoint la personne à sa première journée active. Il grandit avec les jours actifs, apprend le geste du sport
   que l'on pratique et répond à celui du jour. Trois autres animaux se rencontrent plus tard ; on choisit qui accompagne.
   Il ne demande rien et ne reproche rien : le code n'a pas d'état pour cela. Une pause ne le change pas, une séance supprimée non plus.
   Les jours actifs sont ceux du reste de TITAN (TitanProgress.activeDays). Pur : ni page, ni réseau, ni hasard. Copie exacte dans l'application. */
(function (root) {
  "use strict";
  const P = () => root.TitanProgress;
  const T = () => root.TitanTraining;

  /** Ses quatre âges, et le nombre de jours actifs qui les ouvre. Un seuil déjà en ligne ne monte pas. */
  const AGES = [["renardeau", 1], ["jeune", 12], ["adulte", 50], ["hiver", 150]].map(([id, jours]) => ({ id: String(id), jours: Number(jours) }));
  /** Ses gestes. « famille » : le sport qui le lui apprend ; sans ce sport, il l'apprend quand même, à « tard » jours actifs. */
  const GESTES = [
    { id: "assis", tard: 1 }, { id: "couche", tard: 1 },
    { id: "trotte", tard: 16, famille: "endurance" }, { id: "etire", tard: 24, famille: "mobilite" }, { id: "guette", tard: 32, famille: "technique" },
    { id: "bondit", tard: 40, famille: "jeu" }, { id: "porte", tard: 48, famille: "force" },
  ];
  /** Ce qu'il fait les jours sans séance : assis un jour, couché en rond le lendemain. */
  const CALMES = ["assis", "couche"];
  /** Les autres, déjà grands, et les poses qui leur vont : une chouette ne trotte pas. « assis » d'abord : c'est la pose de tous. */
  const AUTRES = [{ id: "hermine", jours: 80, gestes: ["assis", "guette", "bondit"] }, { id: "loutre", jours: 160, gestes: ["assis", "couche", "etire"] }, { id: "chouette", jours: 240, gestes: ["assis", "guette"] }];

  const objet = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : {});
  const idDe = (l) => l?.client_event_id || l?.details?.client_event_id || l?.id;
  /** La même règle que le personnage : les séances confirmées, ou celles de l'appareil quand il n'y a pas de compte. */
  const comptees = (logs, { visiteur = false, now = new Date() } = {}) => P().activeLogs(logs, now).filter((l) => visiteur || !l.syncStatus || l.syncStatus === "confirmed");
  const parmi = (liste, v) => (Array.isArray(v) ? liste.filter((x) => v.includes(x.id)).map((x) => x.id) : []);
  const rang = (v) => (Number.isInteger(v) && v >= 0 && v <= AGES.length ? v : 0);
  /** La mémoire de l'appareil, relue sans confiance. age et vuAge : des rangs, 0 quand il n'est pas encore là. */
  function lire(memoire) {
    const m = objet(memoire);
    return { age: rang(m.age), gestes: parmi(GESTES, m.gestes), venus: parmi(AUTRES, m.venus), vuAge: rang(m.vuAge), vusGestes: parmi(GESTES, m.vusGestes), vusVenus: parmi(AUTRES, m.vusVenus) };
  }

  /** Le compagnon d'aujourd'hui. o : { memoire, visiteur, entier, now, choix }. choix : l'animal préféré, gardé par l'appareil.
      gestes : ceux que le renard connaît. poses : celles de l'animal qui accompagne, dont fait partie geste, celle d'aujourd'hui.
      { jours, rang, age, qui, geste, poses, gestes, venus, suivant: { id, jours, reste } | null, prochain: { id, jours, reste } | null } */
  function etat(logs, o = {}) {
    const liste = comptees(logs || [], o), entier = o.entier !== false, m = lire(o.memoire), actifs = P().activeDays(liste), jours = actifs.size, now = o.now || new Date();
    const age = Math.max(AGES.filter((a) => a.jours <= jours).length, m.age), familles = new Set(liste.filter((l) => actifs.has(T().dayOf(l))).map((l) => root.TitanSports.familyOf(l.sport)));
    const gestes = GESTES.filter((g) => m.gestes.includes(g.id) || jours >= g.tard || (g.famille && familles.has(g.famille))).map((g) => g.id);
    const venus = AUTRES.filter((a) => jours >= a.jours || m.venus.includes(a.id)).map((a) => a.id);
    const qui = venus.includes(o.choix) ? o.choix : "renard", poses = AUTRES.find((a) => a.id === qui)?.gestes || gestes, geste = gesteDuJour(liste, actifs, now);
    const annonce = (x) => (entier && x ? { id: x.id, jours: x.jours, reste: x.jours - jours } : null);
    return {
      jours: entier ? jours : null, rang: age, age: age ? AGES[age - 1].id : null, qui, geste: poses.includes(geste) ? geste : "assis", poses, gestes, venus,
      suivant: annonce(AGES[age]), prochain: annonce(AUTRES.find((a) => !venus.includes(a.id))),
    };
  }
  /** Le geste du dernier sport d'aujourd'hui, si la journée est active ; sinon, un geste calme. */
  function gesteDuJour(liste, actifs, now) {
    const jour = root.TitanFormat.dateKey(now), seances = actifs.has(jour) ? liste.filter((l) => T().dayOf(l) === jour).sort((a, b) => Date.parse(a.date) - Date.parse(b.date)) : [];
    const famille = seances.length ? root.TitanSports.familyOf(seances.at(-1).sport) : null;
    return GESTES.find((g) => famille && g.famille === famille)?.id || CALMES[now.getDate() % CALMES.length];
  }

  /** Ce que cette séance lui a fait gagner et que l'appareil n'a pas encore montré, ou null : { age, gestes, venus, etat }. */
  function nouveau(log, logs, o = {}) {
    if (o.entier === false) return null;
    const nu = { ...o, memoire: null }, m = lire(o.memoire), avant = etat((logs || []).filter((l) => idDe(l) !== idDe(log)), nu), apres = etat(logs, nu);
    const neuf = (cle, vus) => apres[cle].filter((id) => !avant[cle].includes(id) && !vus.includes(id));
    const age = apres.rang > avant.rang && apres.rang > m.vuAge ? apres.age : null, gestes = avant.rang ? neuf("gestes", m.vusGestes) : [], venus = neuf("venus", m.vusVenus);
    return age || gestes.length || venus.length ? { age, gestes, venus, etat: etat(logs, o) } : null;
  }
  /** La mémoire à garder : ce qui est acquis le reste. vu : la personne vient de le voir. */
  function retenir(memoire, e, { vu = false } = {}) {
    const m = lire(memoire), union = (liste, a, b) => liste.map((x) => x.id).filter((id) => a.includes(id) || b.includes(id));
    return {
      age: Math.max(m.age, e.rang), gestes: union(GESTES, m.gestes, e.gestes), venus: union(AUTRES, m.venus, e.venus),
      vuAge: vu ? Math.max(m.vuAge, e.rang) : m.vuAge, vusGestes: vu ? union(GESTES, m.vusGestes, e.gestes) : m.vusGestes, vusVenus: vu ? union(AUTRES, m.vusVenus, e.venus) : m.vusVenus,
    };
  }

  /** Le renard du village : adulte et seul, il connaît tous ses gestes. Il ne compte rien et n'annonce personne ; sa tanière et son nom sont au village. */
  const auVillage = (geste = "assis") => {
    const gestes = GESTES.map((g) => g.id);
    return { jours: null, rang: AGES.findIndex((a) => a.id === "adulte") + 1, age: "adulte", qui: "renard", geste, poses: gestes, gestes, venus: [], suivant: null, prochain: null };
  };

  /** Le nom de son image : le renard en a une par âge, les autres sont déjà grands. */
  const image = (e, geste = e.geste) => `${e.qui === "renard" ? `renard-${e.age || AGES[0].id}` : e.qui}-${geste}`;

  root.TitanCompagnon = { AGES, GESTES, CALMES, AUTRES, image, etat, nouveau, retenir, auVillage };
  if (typeof module !== "undefined") module.exports = root.TitanCompagnon;
})(typeof window === "undefined" ? globalThis : window);
