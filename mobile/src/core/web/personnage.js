/* TITAN · Le personnage qui grandit avec toi (F23). Son équipement suit les jours actifs, et rien d'autre : ni la performance, ni le nombre de
   séances dans une journée, ni le hasard. Son corps ne change jamais. Une pièce gagnée ne se perd pas, une pause ne coûte rien.
   Les jours actifs sont ceux du reste de TITAN (TitanProgress.activeDays). Seule une séance confirmée compte ; sans compte, celle de l'appareil.
   Pur : ni page, ni réseau. L'écran garde la petite mémoire que rend retenir(). Copie exacte dans l'application. */
(function (root) {
  "use strict";
  const P = () => root.TitanProgress;
  const T = () => root.TitanTraining;

  /** Les pièces, dans l'ordre, et le nombre de jours actifs qui donne chacune. Une pièce s'ajoute à la fin ; un seuil déjà en ligne ne monte pas. */
  const PIECES = [
    ["chaperon", 1], ["bottes", 3], ["sacoche", 6], ["sac", 10], ["couverture", 15], ["corde", 21], ["cape", 30], ["lanterne", 45], ["piolet", 60],
    ["galon", 80], ["hotte", 100], ["fanion", 150], ["col", 200], ["raquettes", 270], ["fanal", 365], ["guirlande", 500], ["etoile", 730],
  ].map(([id, jours]) => ({ id: String(id), jours: Number(jours) }));
  /** L'objet que pose chaque famille de sport pratiquée. */
  const OBJETS = { endurance: "gourde", force: "pierre", technique: "craie", jeu: "ballon", mobilite: "natte" };

  const idDe = (l) => l?.client_event_id || l?.details?.client_event_id || l?.id;
  /** Les séances qui comptent : confirmées par le serveur, ou celles de l'appareil quand il n'y a pas de compte. */
  const comptees = (logs, { visiteur = false, now = new Date() } = {}) => P().activeLogs(logs, now).filter((l) => visiteur || !l.syncStatus || l.syncStatus === "confirmed");
  const rangDe = (jours) => PIECES.filter((p) => p.jours <= jours).length;
  /** La mémoire de l'appareil, relue sans confiance : { acquis, vu, objets, vus }. acquis et vu sont des seuils de PIECES ; vus, les objets
      déjà montrés parmi ceux qui sont acquis. */
  function lire(memoire) {
    const m = memoire && typeof memoire === "object" ? memoire : {}, seuil = (v) => (PIECES.some((p) => p.jours === v) ? v : 0);
    const familles = (v) => (Array.isArray(v) ? v.filter((f) => Object.hasOwn(OBJETS, f)) : []);
    return { acquis: seuil(m.acquis), vu: seuil(m.vu), objets: familles(m.objets), vus: familles(m.vus) };
  }

  /** Ce que porte le personnage. entier : le journal du compte est là en entier ; sinon, aucun nombre n'est annoncé.
      { jours, entier, rang, piece, pieces, objets, suivante: { id, jours, reste } | null } */
  function etat(logs, o = {}) {
    const liste = comptees(logs, o), entier = o.entier !== false, m = lire(o.memoire), jours = P().activeDays(liste).size;
    const rang = Math.max(rangDe(jours), rangDe(m.acquis)), pieces = PIECES.slice(0, rang).map((p) => p.id), suivante = PIECES[rang];
    const vues = new Set([...m.objets, ...liste.map((l) => root.TitanSports.familyOf(l.sport))]);
    return {
      jours: entier ? jours : null, entier, rang, piece: pieces.at(-1) ?? null, pieces, objets: Object.keys(OBJETS).filter((f) => vues.has(f)),
      suivante: entier && suivante ? { id: suivante.id, jours: suivante.jours, reste: suivante.jours - jours } : null,
    };
  }
  /** La part du chemin déjà faite entre la pièce d'avant et la suivante, de 0 à 1 ; null quand rien n'est annoncé. */
  function part(e) {
    const avant = PIECES[e.rang - 1]?.jours || 0;
    return e.suivante ? Math.max(0, (e.jours - avant) / (e.suivante.jours - avant)) : null;
  }
  /** Le même personnage à la fin d'un jour passé (« AAAA-MM-JJ »). Sans la mémoire : ce jour-là, elle n'existait pas. */
  const etatAu = (logs, jour, o = {}) => etat((logs || []).filter((l) => T().dayOf(l) <= jour), { ...o, memoire: null });
  const premierJour = (logs, o = {}) => [...P().activeDays(comptees(logs, o))].sort()[0] ?? null;

  /** Les jours passés que l'on peut mettre à côté d'aujourd'hui : le premier jour actif, puis un, six et douze mois en arrière s'il existait déjà.
      Un jour où le personnage portait la même chose n'apprend rien : il n'est pas proposé. [{ id, mois, jour }] */
  function comparaisons(logs, o = {}) {
    const premier = premierJour(logs, o), now = o.now || new Date(), actuel = etat(logs, o), vus = new Set([actuel.rang]);
    if (!premier) return [];
    const recul = (n) => { const d = new Date(now.getFullYear(), now.getMonth() - n, 1), fin = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); d.setDate(Math.min(now.getDate(), fin)); return root.TitanFormat.dateKey(d); };
    return [{ id: "premier", mois: 0, jour: premier }, ...[12, 6, 1].map((n) => ({ id: `mois-${n}`, mois: n, jour: recul(n) })).filter((x) => x.jour > premier)].filter((x) => {
      const { rang } = etatAu(logs, x.jour, o);
      return !vus.has(rang) && vus.add(rang);
    });
  }

  const sans = (log, logs) => (logs || []).filter((l) => idDe(l) !== idDe(log));
  /** Cette séance a-t-elle compté un jour actif de plus ? */
  const rapproche = (log, logs, o = {}) => P().activeDays(comptees(logs, o)).size > P().activeDays(comptees(sans(log, logs), o)).size;
  /** La scène de fin de séance, ou null : cette séance a fait gagner une pièce ou un objet que l'appareil n'a pas encore montré.
      { piece, objets, avant, etat } ; piece ou objets peut être vide, jamais les deux. */
  function scene(log, logs, o = {}) {
    if (o.entier === false) return null;
    // Ce que cette séance a changé se lit dans le journal seul ; la mémoire dit seulement ce qui a déjà été montré. Un autre écran a donc pu
    // retenir la pièce entre-temps sans faire perdre la scène.
    const m = lire(o.memoire), nu = { ...o, memoire: null }, sansElle = etat(sans(log, logs), nu), avecElle = etat(logs, nu);
    const gagnee = avecElle.rang > sansElle.rang && PIECES[avecElle.rang - 1].jours > m.vu ? avecElle.piece : null;
    const objets = avecElle.objets.filter((f) => !sansElle.objets.includes(f) && !m.vus.includes(f));
    const avant = etat(sans(log, logs), { ...o, memoire: { acquis: m.vu, objets: m.vus } }), apres = etat(logs, o);
    return gagnee || objets.length ? { piece: gagnee, objets, avant, etat: apres } : null;
  }
  /** La mémoire à garder : ce qui est acquis le reste ; vue : la dernière pièce vient d'être montrée. */
  function retenir(memoire, e, { vue = false } = {}) {
    const m = lire(memoire), seuil = e.rang ? PIECES[e.rang - 1].jours : 0;
    const union = (a, b) => Object.keys(OBJETS).filter((f) => a.includes(f) || b.includes(f));
    return { acquis: Math.max(m.acquis, seuil), vu: vue ? Math.max(m.vu, seuil) : m.vu, objets: union(m.objets, e.objets), vus: vue ? union(m.vus, e.objets) : m.vus };
  }

  root.TitanPersonnage = { PIECES, OBJETS, etat, part, etatAu, premierJour, comparaisons, rapproche, scene, retenir };
  if (typeof module !== "undefined") module.exports = root.TitanPersonnage;
})(typeof window === "undefined" ? globalThis : window);
