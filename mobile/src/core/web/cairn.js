/* TITAN · La mesure choisie et le cairn (F15). Chacun choisit une mesure de son sport ; la noter pose une pierre, la même pour tout le monde et pour
   tous les résultats. Quatre semaines, seul ou avec sa Cordée. Trois mots : « notée », « égalée », « améliorée ». Chacun se compare à son propre
   départ, le milieu de trois séances comparables. Ce qui n'est ni égalé ni amélioré se lit « notée », comme une première séance, une autre distance
   ou un sport sans mesure : rien ne dit qui a fait moins bien. Le mot que les autres lisent est le meilleur des quatre semaines, il ne redescend pas.
   Aucun Élan, aucun objet, aucun rang. Les mesures et ce qui se compare viennent de js/core/repere.js (F6).
   Pur : ni page, ni réseau. Copie exacte dans l'application (mobile/scripts/sync-web-core.mjs). */
(function (root) {
  "use strict";
  const T = () => root.TitanTraining, R = () => root.TitanRepere;
  const JOUR = 86400000;
  const REGLES = Object.freeze({ seances: 3, semaines: 4, jours: 28, membresMax: 10, retardJours: 7 });
  const ETATS = Object.freeze(["notee", "egalee", "amelioree"]);
  /** La mesure de ceux dont le sport n'en a pas, ou qui n'en veulent pas : la séance elle-même. */
  const SEANCE = "seance";
  const EXERCICES_MAX = 6;
  const mieux = (a, b) => (ETATS.indexOf(b) > ETATS.indexOf(a) ? b : a);
  const quand = (l) => new Date(l?.date).getTime();
  const plusJours = (jour, n) => new Date(Date.parse(`${jour}T00:00:00Z`) + n * JOUR).toISOString().slice(0, 10);
  /** Le jour qu'il est sur cet appareil. */
  const jourDe = (t) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
  const fenetre = (debut) => ({ debut, fin: plusJours(debut, REGLES.jours - 1) });
  const ouvert = ({ debut, fin }, jour) => debut <= jour && jour <= fin;
  /** Les séances de ce sport qui comptent, de la plus ancienne à la plus récente. */
  const journal = (sport, logs, now) => (Array.isArray(logs) ? logs : []).filter((l) => l?.sport === sport && !l.partieDe && quand(l) <= now && T().counted(l) && T().plausible(l)).sort((a, b) => quand(a) - quand(b));
  const instant = (now) => (now instanceof Date ? now.getTime() : Number(now ?? Date.now()));

  /* ---------- Choisir ---------- */
  const parExercice = (regle) => regle.memes.includes("exercice");
  const possibles = (sport) => R().regles(sport).filter((r) => R().champsDe(r).every((c) => R().connu(sport, c)));
  /** Ce que cette personne peut choisir dans ce sport : [{ mesure, exercice?, nom?, unite }]. Un exercice se propose quand il a déjà été noté, le plus
      fréquent d'abord. « seance » vient toujours en dernier.
      @param {string} sport @param {any[]} logs @param {{ now?: Date | number }} [o] */
  function mesures(sport, logs, { now } = {}) {
    const regles = possibles(sport), exercices = new Map(), t = instant(now);
    for (const l of journal(sport, logs, t).filter((x) => quand(x) > t - R().SEUILS.jours * JOUR)) for (const regle of regles.filter(parExercice)) for (const e of R().lire(regle, l)) {
      const cle = `${regle.id}:${e.c.exercice}`, x = exercices.get(cle);
      if (String(e.c.exercice).length <= 120) exercices.set(cle, { mesure: regle.id, unite: regle.unite, exercice: String(e.c.exercice), nom: e.nom, n: (x?.n || 0) + 1 });
    }
    const siens = [...exercices.values()].sort((a, b) => b.n - a.n || String(a.nom).localeCompare(String(b.nom))).slice(0, EXERCICES_MAX).map(({ n, ...m }) => m);
    const simples = regles.filter((r) => !parExercice(r)).filter((r, i, xs) => xs.findIndex((x) => x.id === r.id) === i).map((r) => ({ mesure: r.id, unite: r.unite }));
    return [...simples, ...siens, { mesure: SEANCE, unite: "" }];
  }
  const reglesDe = (choix) => (choix.mesure === SEANCE ? [] : possibles(choix.sport).filter((r) => r.id === choix.mesure));
  /** La mesure choisie, lue dans une séance : [{ v, texte?, c, regle }]. Vide : elle n'y est pas. */
  const entrees = (choix, l) => reglesDe(choix).flatMap((regle) => R().lire(regle, l).filter((e) => !parExercice(regle) || String(e.c.exercice) === choix.exercice).map((e) => ({ ...e, regle })));
  /** Ce qu'il manque à une séance pour porter la mesure, selon la règle qui en demande le moins. */
  function manque(choix, l) {
    if (!l || l.sport !== choix.sport || choix.mesure === SEANCE || entrees(choix, l).length) return [];
    return reglesDe(choix).map((r) => (parExercice(r) ? ["exercices"] : R().manquants(r, l))).filter((x) => x.length).sort((a, b) => a.length - b.length)[0] || [];
  }
  /** Ce qu'une séance doit porter pour que la mesure s'y lise : le geste du premier jour. */
  const besoins = (choix) => manque(choix, { sport: choix.sport, details: {} });

  /* ---------- Le point de départ ---------- */
  const semblables = (a, b) => a.regle === b.regle && R().comparables(a.regle, a, b);
  /** Les trois dernières séances comparables d'avant le choix, si elles sont récentes ; sinon les trois premières que la suite réunit. Une longue coupure
      ne rend pas l'ancien niveau : on repart d'aujourd'hui. seances : [{ jour, t, lues }] en ordre.
      { pret, n, v, texte?, marge, sens, ref, apres } ; apres : l'instant à partir duquel une séance se compare. */
  function depart(seances, depuis) {
    const recent = plusJours(depuis, -R().SEUILS.actif), vues = seances.filter((s) => s.jour >= recent), debut = vues.findIndex((s) => s.jour >= depuis), k = debut < 0 ? vues.length : debut;
    let n = 0;
    const trois = (i) => {
      for (const ref of vues[i].lues) {
        const groupe = vues.slice(0, i + 1).map((s) => s.lues.find((e) => semblables(ref, e))).filter(Boolean).slice(-REGLES.seances);
        n = Math.max(n, groupe.length);
        if (groupe.length === REGLES.seances) return { ref, groupe };
      }
      return null;
    };
    let la = null, i = k;
    for (let j = k - 1; j >= 0 && !la; j--) la = trois(j);
    for (; i < vues.length && !la; i++) la = trois(i);
    if (!la) return { pret: false, n };
    const { regle } = la.ref, milieu = R().milieu(la.groupe, regle.unite === "cotation"), valeurs = la.groupe.map((e) => e.v);
    // Sous le plus petit changement qui se dit, ou dans l'écart ordinaire entre ses trois séances : c'est pareil.
    const marge = Math.max(regle.pas || 0, (regle.pasRel || 0) * Math.abs(milieu.v), (Math.max(...valeurs) - Math.min(...valeurs)) / 2);
    return { pret: true, n: REGLES.seances, v: R().arrondi(milieu.v), ...(milieu.texte ? { texte: milieu.texte } : {}), marge, sens: regle.sens, ref: la.ref, apres: la.groupe.at(-1).t };
  }
  function motDe(s, d) {
    if (!d?.pret || s.t <= d.apres) return { etat: "notee", e: s.lues[0] };
    const e = s.lues.filter((x) => semblables(d.ref, x)).sort((a, b) => (b.v - a.v) * d.sens)[0];
    if (!e) return { etat: "notee", e: s.lues[0] };
    const gain = (e.v - d.v) * d.sens;
    return { etat: gain >= d.marge - 1e-9 && gain > 1e-9 ? "amelioree" : gain > -d.marge - 1e-9 ? "egalee" : "notee", e };
  }

  /* ---------- Ce que la personne voit d'elle-même ---------- */
  const numero = (l) => (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(l?.id)) ? String(l.id) : null);
  const confirmee = (l) => Boolean(numero(l)) && (!l.syncStatus || l.syncStatus === "confirmed");
  /** choix : { sport, mesure, exercice?, depuis }. o : { debut, fin, now, entier }. entier : tout le journal du compte est là ; sinon aucun mot n'est donné,
      il pourrait être faux.
      { pierres, jours, etat, notes, depart, derniere, manque, enAttente, aEnvoyer, entier } */
  function bilan(choix, logs, { debut, fin, now, entier = true } = {}) {
    const siens = journal(choix.sport, logs, instant(now)), nue = choix.mesure === SEANCE;
    const seances = siens.map((l) => ({ l, t: quand(l), jour: T().dayOf(l), lues: nue ? [{ v: null }] : entrees(choix, l) })).filter((s) => s.jour && s.lues.length);
    const d = nue || !entier ? null : depart(seances, choix.depuis), parJour = new Map();
    for (const s of seances.filter((x) => x.jour >= choix.depuis && x.jour >= debut && x.jour <= fin)) {
      const m = motDe(s, d), avant = parJour.get(s.jour), envoyable = [avant?.log, confirmee(s.l) ? numero(s.l) : null].find(Boolean) || null;
      parJour.set(s.jour, { jour: s.jour, etat: avant ? mieux(avant.etat, m.etat) : m.etat, log: envoyable, de: confirmee(s.l) ? numero(s.l) : null, v: m.e.v === null ? null : R().arrondi(m.e.v), ...(m.e.texte ? { texte: m.e.texte } : {}) });
    }
    const notes = [...parJour.values()].sort((a, b) => (a.jour < b.jour ? -1 : 1)), fin_ = notes.at(-1);
    const publics = d ? { pret: d.pret, n: d.n, ...(d.pret ? { v: d.v, ...(d.texte ? { texte: d.texte } : {}) } : {}) } : null;
    const derniereSeance = siens.filter((l) => { const j = T().dayOf(l); return j >= choix.depuis && j >= debut && j <= fin; }).at(-1);
    return {
      pierres: notes.length, jours: notes.map((n) => n.jour), etat: notes.reduce((e, n) => mieux(e, n.etat), notes.length ? "notee" : null), depart: publics,
      notes: notes.map(({ log, de, ...n }) => n), derniere: fin_ ? { jour: fin_.jour, log: fin_.de, v: fin_.v, ...(fin_.texte ? { texte: fin_.texte } : {}) } : null,
      manque: derniereSeance ? manque(choix, derniereSeance) : [], enAttente: notes.filter((n) => !n.log).map((n) => n.jour), aEnvoyer: notes.filter((n) => n.log).map((n) => ({ jour: n.jour, log: n.log, etat: n.etat })), entier,
    };
  }

  /** Ce qui part au serveur, ou null s'il sait déjà tout. la : { jours, etat, montre, valeur }, ce que le serveur a rendu ; montre : les personnes à qui
      l'on montre son chiffre. Sans elles, le chiffre ne part pas. */
  function envoi(b, la) {
    if (!b.aEnvoyer.length) return null;
    const logs = b.aEnvoyer.filter((n) => !la.jours.includes(n.jour)).map((n) => n.log), su = b.aEnvoyer.reduce((e, n) => mieux(e, n.etat), "notee");
    const etat = b.entier ? su : mieux(la.etat || "notee", su);
    const valeur = la.montre?.length && b.derniere && b.derniere.v !== null && b.derniere.log ? { v: b.derniere.v, log: b.derniere.log, ...(b.derniere.texte ? { texte: b.derniere.texte } : {}) } : null;
    const pareille = !valeur || (la.valeur && la.valeur.v === valeur.v && la.valeur.log === valeur.log);
    if (!logs.length && etat === la.etat && pareille) return null;
    return { logs, etat, ...(valeur ? { valeur } : {}) };
  }

  /** La réponse du serveur (titan_cairn_v1) mise en face du journal du compte : { choix, bilan, envoi }, ou null sans mesure choisie. envoi : ce que
      titan_cairn_note_v1 attend, ou null s'il sait déjà tout. Rejouer ne pose rien deux fois : aucune file à part n'est tenue, une séance faite hors
      ligne pose sa pierre quand le serveur l'a reçue. couvre(t) : le journal de l'appareil remonte jusqu'à cet instant.
      @param {any} vue @param {any[]} logs @param {{ now?: Date | number, couvre?: (t: number) => boolean }} [o] */
  function suivi(vue, logs, { now, couvre = () => true } = {}) {
    const c = vue?.cairn, m = c?.mine;
    if (!m) return null;
    const choix = { sport: m.sport, mesure: m.measure, ...(m.exercise ? { exercice: m.exercise } : {}), depuis: m.since }, t = instant(now);
    const b = bilan(choix, logs, { debut: c.startsOn, fin: c.endsOn, now: t, entier: couvre(Date.parse(`${plusJours(m.since, -R().SEUILS.actif)}T00:00:00Z`)) });
    const e = jourDe(t) > plusJours(c.endsOn, REGLES.retardJours) ? null : envoi(b, { jours: m.days || [], etat: m.word || null, montre: m.shows || [], valeur: m.figure || null });
    return { choix, bilan: b, envoi: e && { cairn: c.id, logs: e.logs, word: e.etat, ...(e.valeur ? { figure: { log: e.valeur.log, v: e.valeur.v, ...(e.valeur.texte ? { text: e.valeur.texte } : {}) } } : {}) } };
  }

  const api = { REGLES, ETATS, SEANCE, mesures, manque, besoins, bilan, envoi, suivi, fenetre, ouvert };
  root.TitanCairn = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window === "undefined" ? globalThis : window);
