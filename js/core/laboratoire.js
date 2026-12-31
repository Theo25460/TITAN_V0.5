/* TITAN · Le laboratoire de performances (mission N7). Même code sur le site et dans l'application (mobile/scripts/sync-web-core.mjs).
   Une analyse répond à une question : analyser(id, contexte) rend
     { id, etat, cle, valeurs, n, ecartees: [{ raison, n }], manque: { cle, valeurs } | null, prudence: [{ cle, valeurs }], forme, dessin, seances }
   etat : « net » (un changement plus grand que la variation habituelle), « lu » (une lecture, sans changement établi), « peu » (des points,
   pas de conclusion), « rien » (rien à montrer : manque dit quoi). Les phrases sont écrites par le site et l'application, jamais ici.
   contexte : { logs, now, sport, semaines, resumes, sante, points, prevu, cycle, exercices, options, comparer }
     resumes : { [client_event_id]: résumé de TitanResumeTrace } ; sante : true avec l'accord sur les données de santé, « non » avant 15 ans déclarés ; points : [{ week, sleep }] ;
     prevu : les semaines suivies de TitanWeekPlan.week() ; cycle : { id, title, start, end } ; exercices : { nom: muscle } de la personne.
   Règles : une mesure absente ou estimée ne remplace jamais une mesure ; chaque séance écartée est comptée avec sa raison ; aucun conseil
   de santé, aucune note globale, aucune valeur théorique. Pur : ne change jamais une séance, n'envoie rien. */
(function (root) {
  "use strict";
  const VERSION = 1;
  const T = () => root.TitanTraining, F = () => root.TitanFormat, S = () => root.TitanSports, P = () => root.TitanProgression, I = () => root.TitanInsights;

  /** Les seuils qui permettent d'écrire une conclusion. Le calcul des faux verdicts est rejoué dans tests/laboratoire.test.mjs. */
  const SEUILS = Object.freeze({
    points: 8, bouts: 5, groupe: 5, chance: 0.05, lien: 0.5, variation: 0.8, // un verdict : huit points ; les cinq premiers contre les cinq derniers
    habitude: 6, semaines: 3, bande: 0.2, couverture: 0.6, // la charge : six semaines d'avant, trois non vides, 20 % de part et d'autre
    sorties: 12, minutes: 30, montee: 10, ecoute: 0.8, loin: 15, dures: 0.25, // à cœur égal
    effort: 0.02, sortiesEffort: 3, metresPente: 1000, sortiesPente: 2, taille: 0.25, inegal: 1.5,
  });
  const PERIODES = [12, 26, 52], AN = 52;
  const FAMILLES = ["tous", "pieds", "roues", "nage", "force", "escalade", "jeu", "doux"];
  const MUSCLES = ["jambes", "fessiers", "dos", "poitrine", "epaules", "bras", "tronc", "corps"];
  const DE_SPORT = FAMILLES.slice(1);
  /** acces : « libre » ou « plus » (TITAN+). comparer : la comparaison de deux périodes, toujours TITAN+. */
  const ANALYSES = Object.freeze({
    coeur: { acces: "plus", forme: "nuage", familles: ["pieds", "roues"], sante: true, trace: true, comparer: true },
    efforts: { acces: "plus", forme: "courbes", familles: ["pieds", "roues"], trace: true, comparer: true },
    pente: { acces: "plus", forme: "courbes", familles: ["pieds", "roues"], trace: true, comparer: true },
    nage: { acces: "libre", forme: "nuage", familles: ["nage"] },
    force: { acces: "libre", forme: "nuage", familles: ["force"], comparer: true },
    muscles: { acces: "plus", forme: "grille", familles: ["force"] },
    cotations: { acces: "libre", forme: "pyramide", familles: ["escalade"] },
    equilibre: { acces: "libre", forme: "parts", familles: ["jeu", "doux"] },
    rythme: { acces: "libre", forme: "annee", familles: FAMILLES },
    charge: { acces: "libre", forme: "charge", familles: FAMILLES, comparer: true },
    cycle: { acces: "plus", forme: "deux", familles: DE_SPORT },
    jours: { acces: "plus", forme: "jours", familles: FAMILLES },
    sommeil: { acces: "plus", forme: "croise", familles: ["tous"], sante: true },
  });

  /* ---------- Les calculs ---------- */
  const fini = (v) => typeof v === "number" && Number.isFinite(v);
  const nombre = (v) => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
  const arrondi = (v, d = 0) => Math.round(v * 10 ** d) / 10 ** d;
  const somme = (xs) => xs.reduce((n, x) => n + x, 0);
  const trier = (xs) => [...xs].sort((a, b) => a - b);
  function quantile(xs, q) {
    if (!xs.length) return null;
    const s = trier(xs), i = (s.length - 1) * q, bas = Math.floor(i);
    return s[bas] + (s[Math.min(bas + 1, s.length - 1)] - s[bas]) * (i - bas);
  }
  const mediane = (xs) => quantile(xs, 0.5);

  /** Les cinq premiers points contre les cinq derniers. variation : quatre fois sur cinq, deux séances de suite diffèrent de moins que cela. */
  function tendance(v, min = SEUILS.points) {
    const n = v.length;
    if (n < min) return { assez: false, net: false, n, manque: min - n };
    const debut = mediane(v.slice(0, SEUILS.bouts)), fin = mediane(v.slice(-SEUILS.bouts));
    const variation = quantile(v.slice(1).map((x, i) => Math.abs(x - v[i])), SEUILS.variation), ecart = fin - debut;
    return { assez: true, net: Math.abs(ecart) > Math.max(variation, 1e-9), n, debut, fin, ecart, variation };
  }

  /** De combien de façons m et n valeurs se mêlent pour u victoires : la loi exacte de Mann et Whitney. */
  function facons(m, n) {
    let ligne = Array.from({ length: n + 1 }, () => [1]);
    for (let i = 1; i <= m; i++) {
      const suite = [[1]];
      for (let j = 1; j <= n; j++) {
        const t = new Array(i * j + 1).fill(0);
        ligne[j].forEach((x, u) => { t[u + j] += x; });
        suite[j - 1].forEach((x, u) => { t[u] += x; });
        suite.push(t);
      }
      ligne = suite;
    }
    return ligne[n];
  }
  /** Moins d'une chance sur 1,2 million d'erreur : assez pour comparer à 5 %. */
  function queue(z) {
    const x = Math.abs(z) / Math.SQRT2, t = 1 / (1 + 0.3275911 * x);
    return Math.min(1, (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x));
  }
  const egalites = (xs) => { const n = new Map(); for (const x of xs) n.set(x, (n.get(x) || 0) + 1); return somme([...n.values()].map((t) => t ** 3 - t)); };
  /** part : combien de fois sur une, une valeur de b dépasse une valeur de a. chance : l'obtenir, ou plus loin encore, sans vraie différence. */
  function deuxGroupes(a, b) {
    const m = a.length, n = b.length, total = m * n;
    if (!m || !n) return { assez: false, net: false, part: null, chance: 1 };
    const u = somme(a.map((x) => somme(b.map((y) => (y > x ? 1 : y === x ? 0.5 : 0))))), liens = egalites([...a, ...b]), N = m + n;
    let chance;
    if (!liens && total <= 900) {
      const f = facons(m, n), k = Math.min(u, total - u);
      chance = Math.min(1, (2 * somme(f.slice(0, k + 1))) / somme(f));
    } else {
      const s = Math.sqrt((total / 12) * (N + 1 - liens / (N * (N - 1))));
      chance = s > 0 ? queue(Math.max(0, Math.abs(u - total / 2) - 0.5) / s) : 1;
    }
    const assez = m >= SEUILS.groupe && n >= SEUILS.groupe;
    return { assez, net: assez && chance <= SEUILS.chance, part: u / total, chance };
  }

  const rangs = (xs) => { const s = trier(xs); return xs.map((x) => (s.indexOf(x) + s.lastIndexOf(x)) / 2 + 1); };
  /** Deux mesures montent-elles ensemble ? Un lien de rangs (Spearman), dit seulement s'il est fort et rare au hasard. */
  function ensemble(xs, ys) {
    const n = xs.length, a = rangs(xs), b = rangs(ys), m = (n + 1) / 2;
    const sab = somme(a.map((x, i) => (x - m) * (b[i] - m))), saa = somme(a.map((x) => (x - m) ** 2)), sbb = somme(b.map((x) => (x - m) ** 2));
    const lien = saa > 0 && sbb > 0 ? sab / Math.sqrt(saa * sbb) : 0, assez = n >= SEUILS.points;
    // La valeur à dépasser à 5 % : exacte à huit points (0,738), puis très proche de la loi exacte.
    const seuil = Math.max(SEUILS.lien, 1.96 / Math.sqrt(Math.max(1, n - 1)) * (1 - 0.02 * Math.max(0, 1 - (n - 8) / 12)));
    return { assez, net: assez && Math.abs(lien) >= Math.min(1, n === 8 ? 0.738 : seuil), lien, n };
  }
  /** Un niveau remis en cotation, la plus proche de l'échelle : 63 en voie donne « 6b ». */
  function cotation(score, echelle) {
    if (!fini(score)) return "";
    if (echelle === "V-scale bloc") return Math.round(score) < 0 ? "VB" : `V${Math.round(score)}`;
    const base = Math.floor(score / 10), pas = [[0, "a"], [1, "a+"], [3, "b"], [4, "b+"], [6, "c"], [7, "c+"], [10, ""]], [d, lettre] = pas.reduce((m, p) => (Math.abs(p[0] - (score - base * 10)) < Math.abs(m[0] - (score - base * 10)) ? p : m));
    const dit = d === 10 ? cotation((base + 1) * 10, echelle) : `${base}${base < 6 && lettre.startsWith("a") ? lettre.slice(1) : lettre}`;
    return echelle === "Fontainebleau bloc" ? dit.toUpperCase() : dit;
  }
  /** L'échelle la plus notée : deux échelles ne se comparent jamais. */
  function echelleDe(liste) {
    const n = new Map();
    for (const x of liste) { const e = extras(x.l).grade_system; if (e && I().grade(extras(x.l).max_done, e)) n.set(e, (n.get(e) || 0) + 1); }
    return [...n].sort((x, y) => y[1] - x[1])[0]?.[0] || null;
  }
  const resumeDe = (xs) => ({ n: xs.length, mediane: mediane(xs), q1: quantile(xs, 0.25), q3: quantile(xs, 0.75) });

  /* ---------- Les séances ---------- */
  const dateDe = (l) => (T()?.at ? T().at(l) : new Date(l.date));
  const cleJour = (d) => F().dateKey(d);
  const evenement = (l) => String(l.client_event_id || l.details?.client_event_id || l.id || "");
  const idDe = (l) => String(l.partieDe || l.id || evenement(l));
  const extras = (l) => l.details?.extras || {};
  const effortDit = (l) => { const r = nombre(l.details?.bio?.rpe ?? l.details?.rpe); return r !== null && r >= 1 && r <= 10 ? r : null; };
  const dureeDe = (l) => T().duration(l);
  const kmDe = (l) => (extras(l).distance_unknown ? null : T().distanceKm(l));
  const monteeDe = (l) => { const d = l.details || {}; for (const v of [d.elevation, extras(l).elevation, d.gpxStats?.ascent]) { const n = nombre(v); if (n !== null && n >= 0) return n; } return null; };
  const chargeDe = (l) => { const m = dureeDe(l), r = effortDit(l); return m && r ? m * r : null; };
  const ETATS = { refused: "controle", held: "controle", implausible: "invraisemblable" };

  /** Le compte des séances écartées, avec leur raison, et leur liste. */
  function registre() {
    const n = new Map(), exclues = [];
    return { ecarter(l, raison) { n.set(raison, (n.get(raison) || 0) + 1); exclues.push({ id: idDe(l), date: l.date, raison }); }, dire: () => [...n].map(([raison, k]) => ({ raison, n: k })).sort((a, b) => b.n - a.n), exclues };
  }
  /** Les séances lisibles, de la plus ancienne à la plus récente, chaque partie d'une séance combinée dans son sport. */
  function journal(logs, { now, sport, garde }) {
    const fin = new Date(now).getTime() + 600000, bonnes = (Array.isArray(logs) ? logs : []).filter((l) => l && Number.isFinite(new Date(l.date).getTime()) && new Date(l.date).getTime() <= fin).map((l) => (l.details ? l : { ...l, details: {} }));
    const parties = root.TitanStructure?.duSport ? root.TitanStructure.duSport(bonnes, sport) : bonnes.filter((l) => !sport || l.sport === sport);
    return parties.filter((l) => {
      const etat = P()?.stateReason ? P().stateReason(l) : l.archived_at ? "archived" : null;
      if (etat === "archived") return false;
      if (ETATS[etat]) { garde?.ecarter(l, ETATS[etat]); return false; }
      return true;
    }).map((l) => ({ l, t: dateDe(l) })).filter((x) => Number.isFinite(x.t.getTime())).sort((a, b) => a.t - b.t);
  }
  /** Les lundis de la période, le plus ancien d'abord. La dernière semaine est celle en cours. */
  const lundis = (now, n) => { const l = F().weekStart(new Date(now)); return Array.from({ length: n }, (_, k) => F().addDays(l, -7 * (n - 1 - k))); };
  const apresJours = (d, n) => F().addDays(d, n);
  function preparer(ctx, { tous = false, semaines } = {}) {
    const now = new Date(ctx.now || Date.now()), n = semaines || (PERIODES.includes(ctx.semaines) || ctx.semaines > 0 ? ctx.semaines : 26), garde = registre();
    const sport = tous ? null : ctx.sport || null, debuts = lundis(now, n), debut = debuts[0], options = ctx.options || {};
    const bruts = journal(ctx.logs, { now, sport, garde: null }), avant = apresJours(debut, -7 * n);
    journal(ctx.logs, { now, sport, garde: { ecarter: (l, r) => { if (dateDe(l) >= debut) garde.ecarter(l, r); } } });
    return { ...ctx, now, sport, options, n, debuts, debut, garde, tout: bruts, dans: bruts.filter((x) => x.t >= debut), avant: bruts.filter((x) => x.t >= avant && x.t < debut) };
  }
  const rang = (c, t) => { for (let i = c.debuts.length - 1; i >= 0; i--) if (t >= c.debuts[i]) return i; return -1; };

  const rendre = (id, c, r) => ({ id, sport: c.sport, semaines: c.n, du: cleJour(c.debut), etat: "rien", cle: null, valeurs: {}, n: 0, ecartees: c.garde.dire(), manque: null, prudence: [], forme: ANALYSES[id]?.forme || r.forme || null, dessin: null, seances: [], ...r });
  const manquer = (cle, valeurs = {}) => ({ cle, valeurs });
  /** Pourquoi une donnée de santé ne se lit pas : l'accord manque, ou il ne se donne pas avant 15 ans. */
  const SANS_SANTE = Object.freeze(["accord_sante", "sante_quinze"]);
  const refusSante = (ctx) => (ctx.sante === "non" ? manquer("sante_quinze") : manquer("accord_sante"));

  /** Un nuage daté : les points, la médiane de cinq en cinq, et la bande où tombent quatre points sur cinq. */
  function nuage(points, mini) {
    if (points.length < mini) return { mediane: [], bande: null };
    const k = SEUILS.bouts, demi = (k - 1) / 2, ligne = [];
    for (let i = demi; i < points.length - demi; i++) ligne.push({ t: points[i].t, v: mediane(points.slice(i - demi, i + demi + 1).map((p) => p.v)) });
    const pres = (i) => ligne[Math.min(ligne.length - 1, Math.max(0, i - demi))].v;
    return { mediane: ligne, bande: quantile(points.map((p, i) => Math.abs(p.v - pres(i))), SEUILS.variation) };
  }
  /** La vitesse dite comme le sport la dit : une allure en minutes par kilomètre, ou des kilomètres par heure. */
  const enAllure = (sport) => S().paceMode(sport) === "pace";
  const direVitesse = (sport, ms) => (enAllure(sport) ? 1000 / 60 / ms : ms * 3.6);
  const uniteVitesse = (sport) => (enAllure(sport) ? "min/km" : "km/h");
  const mieuxVitesse = (sport) => (enAllure(sport) ? "bas" : "haut");
  const progres = (mieux, ecart) => (mieux === "bas" ? ecart < 0 : ecart > 0);

  /** Le côté qui n'a pas assez de séances : « ici », la période regardée, ou « avant ». null : les deux se comparent. */
  const ilManque = (avant, apres, min) => (apres < min ? "ici" : avant < min ? "avant" : null);
  /** Deux périodes de même longueur : celle-ci, et celle juste avant. */
  function comparerDeux(avant, apres, mieux) {
    const g = deuxGroupes(avant, apres);
    return { assez: g.assez, manque: ilManque(avant.length, apres.length, SEUILS.groupe), net: g.net, avant: resumeDe(avant), apres: resumeDe(apres), part: g.part === null ? null : Math.round((mieux === "bas" ? 1 - g.part : g.part) * 100) };
  }

  /* ---------- Rythme : un an, jour par jour ---------- */
  function rythme(ctx) {
    const c = preparer(ctx, { semaines: AN }), premier = c.tout[0]?.t;
    if (!c.dans.length) return rendre("rythme", c, { manque: manquer("seance") });
    const parJour = new Map();
    for (const { l, t } of c.dans) {
      const k = cleJour(t), j = parJour.get(k) || { minutes: 0, ids: [], sansDuree: 0 }, m = dureeDe(l);
      j.ids.push(idDe(l));
      if (m) j.minutes += m; else j.sansDuree++;
      parJour.set(k, j);
    }
    const demain = apresJours(F().startOfDay(c.now), 1), naissance = F().startOfDay(premier);
    const semaines = c.debuts.map((d) => ({ debut: cleJour(d), jours: Array.from({ length: 7 }, (_, i) => {
      const j = apresJours(d, i), x = parJour.get(cleJour(j));
      return x ? { minutes: arrondi(x.minutes), ids: x.ids, sansDuree: x.sansDuree } : j >= demain || j < naissance ? null : { minutes: 0, ids: [], sansDuree: 0 };
    }) }));
    const vecues = semaines.slice(Math.max(0, rang(c, premier))), pleines = vecues.map((s) => s.jours.some((j) => j?.ids.length));
    let creux = 0, suite = 0;
    for (const [i, x] of pleines.entries()) { suite = x || i === pleines.length - 1 ? 0 : suite + 1; creux = Math.max(creux, suite); }
    const valeurs = { actives: pleines.filter(Boolean).length, semaines: vecues.length, jours: parJour.size, creux };
    const assez = vecues.length >= SEUILS.semaines;
    return rendre("rythme", c, { du: cleJour(Math.max(c.debut, naissance)), etat: assez ? "lu" : "peu", cle: assez ? "rythme.semaines" : "rythme.jours", valeurs, n: c.dans.length, manque: assez ? null : manquer("semaines", { n: SEUILS.semaines - vecues.length }), dessin: { semaines }, seances: c.dans.map((x) => idDe(x.l)) });
  }

  /* ---------- Charge : minutes × ressenti, contre son habitude ---------- */
  function charge(ctx) {
    const c = preparer(ctx, { tous: true }), sansR = [], sansD = [], notees = [];
    for (const x of c.tout) {
      const v = chargeDe(x.l), i = rang(c, x.t);
      if (v !== null) notees.push({ ...x, v });
      else if (i >= 0) (effortDit(x.l) ? sansD : sansR).push(x);
    }
    for (const x of sansR) c.garde.ecarter(x.l, "sans_ressenti");
    for (const x of sansD) c.garde.ecarter(x.l, "sans_duree");
    const dans = notees.filter((x) => x.t >= c.debut);
    if (!dans.length) return rendre("charge", c, { manque: manquer(sansD.length > sansR.length ? "duree" : c.dans.length ? "ressenti" : "seance") });
    // Sept semaines de plus, pour que la première barre ait déjà son habitude.
    const large = lundis(c.now, c.n + SEUILS.habitude + 1), parSemaine = new Map(large.map((d) => [cleJour(d), { v: 0, ids: [], seances: 0 }])), lundiDe = (t) => cleJour(F().weekStart(t));
    for (const x of notees) { const s = parSemaine.get(lundiDe(x.t)); if (s) { s.v += x.v; s.ids.push(idDe(x.l)); } }
    for (const x of c.tout) { const s = parSemaine.get(lundiDe(x.t)); if (s) s.seances++; }
    const liste = [...parSemaine].map(([debut, s]) => ({ debut, ...s })), decalage = SEUILS.habitude + 1;
    const habitudeDe = (i) => { const pleines = liste.slice(Math.max(0, i - SEUILS.habitude), i).filter((s) => s.v > 0); return pleines.length >= SEUILS.semaines ? { v: somme(pleines.map((s) => s.v)) / pleines.length, base: pleines.length } : null; };
    const bandeDe = (h) => (h ? { bas: h.v * (1 - SEUILS.bande), haut: h.v * (1 + SEUILS.bande) } : null);
    const debutJournal = lundiDe(c.tout[0].t), depuis = Math.max(decalage, liste.findIndex((s) => s.debut >= debutJournal));
    const barres = liste.slice(depuis).map((s, k, t) => ({ debut: s.debut, valeur: arrondi(s.v), encours: k === t.length - 1, partielle: s.ids.length < s.seances, ids: s.ids }));
    const bande = liste.slice(depuis).map((_, k) => bandeDe(habitudeDe(depuis + k)));
    const i = liste.length - 2, derniere = liste[i], h = habitudeDe(i), fenetre = liste.slice(Math.max(0, i - SEUILS.habitude), i + 1), couvert = somme(fenetre.map((s) => s.ids.length)) / Math.max(1, somme(fenetre.map((s) => s.seances)));
    const r = { n: dans.length, dessin: { barres, bande }, seances: dans.map((x) => idDe(x.l)), valeurs: { semaine: arrondi(derniere.v) } };
    if (ctx.comparer) {
      const poids = (de, a) => liste2(c, de, a, notees);
      r.comparaison = { ...comparerDeux(poids(2 * c.n, c.n), poids(c.n, 0), null), unite: "charge" };
    }
    const pleines = liste.slice(Math.max(0, i - SEUILS.habitude), i).filter((s) => s.v > 0).length;
    if (couvert < SEUILS.couverture) return rendre("charge", c, { ...r, etat: "peu", cle: "charge.valeur", manque: manquer("ressenti") });
    if (!h) return rendre("charge", c, { ...r, etat: "peu", cle: "charge.valeur", manque: manquer("semaines", { n: SEUILS.semaines - pleines }) });
    const b = bandeDe(h), cle = derniere.v === 0 ? "charge.vide" : derniere.v > b.haut ? "charge.au_dessus" : derniere.v < b.bas ? "charge.en_dessous" : "charge.habitude";
    return rendre("charge", c, { ...r, etat: "lu", cle, valeurs: { semaine: arrondi(derniere.v), habitude: arrondi(h.v), bas: arrondi(b.bas), haut: arrondi(b.haut), base: h.base } });
  }
  /** Les charges des semaines complètes et non vides, de la semaine -de à la semaine -a (0 : celle en cours, jamais comptée). */
  function liste2(c, de, a, notees) {
    const lundi = F().weekStart(c.now), out = [];
    for (let k = de; k > a; k--) {
      const d = apresJours(lundi, -7 * k), f = apresJours(d, 7), v = somme(notees.filter((x) => x.t >= d && x.t < f).map((x) => x.v));
      if (v > 0) out.push(v);
    }
    return out;
  }

  /* ---------- Les traces ---------- */
  /** Le résumé d'une sortie, ou la raison de son absence. « a_lire » : la trace existe peut-être, elle n'a pas encore été lue. */
  function resumeLu(c, x, { garde = c.garde, coeur = false } = {}) {
    if (x.l.partieDe) { garde.ecarter(x.l, "combinee"); return null; }
    const cle = evenement(x.l), r = c.resumes?.[cle];
    if (r && !(coeur && r.coeur === undefined)) return r;
    garde.ecarter(x.l, r || r === undefined || !c.resumes || !(cle in c.resumes) ? "a_lire" : "sans_trace");
    return null;
  }
  const silence = { ecarter() {} };

  /* ---------- À cœur égal ---------- */
  function coeur(ctx) {
    const c = preparer(ctx);
    if (ctx.sante !== true) return rendre("coeur", c, { manque: refusSante(ctx) });
    if (!c.dans.length) return rendre("coeur", c, { manque: manquer("seance") });
    const lire = (liste, garde) => {
      const out = [];
      for (const x of liste) {
        const non = (raison) => garde.ecarter(x.l, raison), r = resumeLu(c, x, { garde, coeur: true });
        if (!r) continue;
        const km = kmDe(x.l) ?? r.metres / 1000, montee = monteeDe(x.l), k = r.coeur;
        if (!k || !k.n || !k.fc || !k.vit) non("sans_cardio");
        else if (Math.max(r.secondes / 60, 0) < SEUILS.minutes) non("courte");
        else if (k.part < SEUILS.ecoute) non("cardio_partiel");
        else if (montee === null) non("denivele_inconnu");
        else if (montee / km >= SEUILS.montee) non("montee");
        else out.push({ ...x, k });
      }
      return out;
    };
    const lues = lire(c.dans, c.garde);
    if (!lues.length) return rendre("coeur", c, { manque: manquer(c.garde.dire().some((e) => e.raison === "a_lire") ? "a_lire" : "cardio") });
    // Le même lien vitesse–cœur pour toutes les sorties, tiré de ce qui se passe à l'intérieur de chacune : le niveau du jour n'y entre pas.
    const ref = mediane(lues.map((x) => x.k.fc)), lien = somme(lues.map((x) => x.k.sxy)) / Math.max(1e-9, somme(lues.map((x) => x.k.sxx)));
    if (!(lien > 0)) return rendre("coeur", c, { n: lues.length, manque: manquer("lien_cardio") });
    const ramener = (liste, garde) => liste.flatMap((x) => {
      if (Math.abs(ref - x.k.fc) > SEUILS.loin) { garde.ecarter(x.l, "coeur_loin"); return []; }
      const v = x.k.vit + lien * (ref - x.k.fc);
      return v > 0.3 ? [{ t: x.t.getTime(), v: direVitesse(c.sport, v), id: idDe(x.l), rpe: effortDit(x.l) }] : [];
    });
    const points = ramener(lues, c.garde), t = tendance(points.map((p) => p.v), SEUILS.sorties), mieux = mieuxVitesse(c.sport), dures = points.filter((p) => p.rpe >= 7).length;
    const r = { n: points.length, seances: points.map((p) => p.id), dessin: { points, ...nuage(points, SEUILS.sorties), mieux, unite: uniteVitesse(c.sport) }, prudence: dures >= points.length * SEUILS.dures && dures > 1 ? [{ cle: "dures", valeurs: { n: dures } }] : [] };
    if (ctx.comparer) r.comparaison = { ...comparerDeux(ramener(lire(c.avant, silence), silence).map((p) => p.v), points.map((p) => p.v), mieux), unite: uniteVitesse(c.sport), mieux };
    const valeurs = { battements: Math.round(ref) };
    if (!t.assez) return rendre("coeur", c, { ...r, etat: "peu", cle: "coeur.valeur", valeurs, manque: manquer("sorties", { n: t.manque }) });
    return rendre("coeur", c, { ...r, etat: t.net ? "net" : "lu", cle: !t.net ? "coeur.pas_net" : progres(mieux, t.ecart) ? "coeur.plus_vite" : "coeur.moins_vite", valeurs: { ...valeurs, debut: t.debut, fin: t.fin, ecart: t.ecart, variation: t.variation } });
  }

  /* ---------- Meilleurs efforts ---------- */
  function efforts(ctx) {
    const c = preparer(ctx);
    if (!c.dans.length) return rendre("efforts", c, { manque: manquer("seance") });
    const lire = (liste, garde) => liste.flatMap((x) => { const r = resumeLu(c, x, { garde }); return r ? [{ ...x, r }] : []; });
    const lues = lire(c.dans, c.garde), avant = ctx.comparer ? lire(c.avant, silence) : [];
    if (!lues.length) return rendre("efforts", c, { manque: manquer(c.garde.dire().some((e) => e.raison === "a_lire") ? "a_lire" : "trace") });
    const mesures = ["vitesse", ...(lues.some((x) => x.r.puissance) ? ["puissance"] : [])], mesure = mesures.includes(c.options.mesure) ? c.options.mesure : "vitesse", champ = mesure === "vitesse" ? "efforts" : "puissance";
    const DUREES = [1, 5, 10, 20, 30, 60, 90];
    const courbe = (liste) => DUREES.flatMap((d) => {
      const m = liste.filter((x) => x.r[champ]?.[d] > 0).reduce((b, x) => (!b || x.r[champ][d] > b.r[champ][d] ? x : b), null);
      if (!m) return [];
      const brut = m.r[champ][d];
      return [{ x: d, v: mesure === "vitesse" ? direVitesse(c.sport, brut / (d * 60)) : brut, brut, ...(mesure === "vitesse" ? { metres: brut } : {}), id: idDe(m.l), t: m.t.getTime(), montee: monteeDe(m.l), sport: m.l.sport }];
    });
    const points = courbe(lues), series = [{ cle: "maintenant", points }], prudence = [];
    if (!points.length) return rendre("efforts", c, { manque: manquer("trace") });
    const r = { n: lues.length, seances: [...new Set(points.map((p) => p.id))], etat: "lu", cle: "efforts.lu", valeurs: { durees: points.length, longue: points[points.length - 1].x, suivante: DUREES.find((d) => d > points[points.length - 1].x) ?? null } };
    if (ctx.comparer) {
      // Une sortie ne compte que si elle porte cette mesure : une période sans capteur de puissance n'a rien à comparer.
      const p0 = courbe(avant), [n0, n1] = [avant, lues].map((liste) => liste.filter((x) => Object.keys(x.r[champ] || {}).length).length), tri = { mieux: [], moins: [], pareil: [] };
      const manque = ilManque(n0, n1, SEUILS.sortiesEffort) || (points.some((p) => p0.some((q) => q.x === p.x)) ? null : "avant"), assez = !manque;
      if (p0.length) series.push({ cle: "avant", points: p0 });
      if (assez) for (const p of points) { const q = p0.find((y) => y.x === p.x); if (q) { const e = p.brut / q.brut - 1; tri[e > SEUILS.effort ? "mieux" : e < -SEUILS.effort ? "moins" : "pareil"].push(p.x); } }
      r.comparaison = { assez, manque, ...tri, avant: { n: n0 }, apres: { n: n1 } };
      if (assez && Math.max(n0, n1) / Math.min(n0, n1) >= SEUILS.inegal) prudence.push({ cle: "sorties_inegales", valeurs: { avant: n0, apres: n1 } });
    }
    return rendre("efforts", c, { ...r, prudence, dessin: { series, mesures, mesure, axe: "minutes", unite: mesure === "puissance" ? "W" : uniteVitesse(c.sport), mieux: mesure === "puissance" ? "haut" : mieuxVitesse(c.sport) } });
  }

  /* ---------- La pente ---------- */
  function pente(ctx) {
    const c = preparer(ctx);
    if (!c.dans.length) return rendre("pente", c, { manque: manquer("seance") });
    const lire = (liste, garde) => liste.flatMap((x) => { const r = resumeLu(c, x, { garde }); if (r && !r.pente) garde.ecarter(x.l, "sans_altitude"); return r?.pente ? [{ ...x, r }] : []; });
    const lues = lire(c.dans, c.garde), avant = ctx.comparer ? lire(c.avant, silence) : [];
    if (!lues.length) return rendre("pente", c, { manque: manquer(c.garde.dire().some((e) => e.raison === "a_lire") ? "a_lire" : "altitude") });
    const courbe = (liste) => {
      const tranches = new Map();
      for (const x of liste) for (const [k, m, s] of x.r.pente) if (m > 0 && s > 0) { const t = tranches.get(k) || { m: 0, v: [], ids: [] }; t.m += m; t.v.push(direVitesse(c.sport, m / s)); t.ids.push(idDe(x.l)); tranches.set(k, t); }
      return [...tranches].filter(([, t]) => t.m >= SEUILS.metresPente && t.v.length >= SEUILS.sortiesPente).sort((a, b) => a[0] - b[0]).map(([x, t]) => ({ x, v: mediane(t.v), n: t.v.length, metres: t.m }));
    };
    const points = courbe(lues), series = [{ cle: "maintenant", points }], plat = points.find((p) => p.x === 0), raide = points.filter((p) => p.x > 0).pop();
    if (ctx.comparer) { const p0 = courbe(avant); if (p0.length > 1) series.push({ cle: "avant", points: p0 }); }
    const r = { n: lues.length, seances: lues.map((x) => idDe(x.l)), dessin: { series, axe: "pente", unite: uniteVitesse(c.sport), mieux: mieuxVitesse(c.sport) }, ...(ctx.comparer ? { comparaison: { assez: series.length > 1, manque: series.length > 1 ? null : points.length < 2 ? "ici" : "avant", avant: { n: avant.length }, apres: { n: lues.length } } } : {}) };
    if (points.length < 2 || !plat || !raide) return rendre("pente", c, { ...r, etat: "peu", cle: "pente.valeur", manque: manquer("relief") });
    return rendre("pente", c, { ...r, etat: "lu", cle: "pente.monter", valeurs: { pente: raide.x, plat: plat.v, montee: raide.v, surplus: raide.v - plat.v } });
  }

  /* ---------- La force ---------- */
  function force(ctx) {
    const c = preparer(ctx), lire = (liste) => {
      const exos = new Map();
      for (const x of liste) for (const e of x.l.details.exercises || []) {
        if (!e?.name || e.kind === "hold") continue;
        const rows = I().sets(e);
        if (!rows.length) continue;
        const cle = I().exerciseKey(e), o = exos.get(cle) || { cle, nom: e.name, variante: String(e.variant || "").trim(), seances: new Map() }, s = o.seances.get(x) || [];
        s.push(...rows); o.seances.set(x, s); exos.set(cle, o);
      }
      return exos;
    };
    if (!c.dans.length) return rendre("force", c, { manque: manquer("seance") });
    for (const x of c.dans) if (!(x.l.details.exercises || []).some((e) => e?.name && e.kind !== "hold" && I().sets(e).length)) c.garde.ecarter(x.l, "sans_series");
    const exos = lire(c.dans), charge_ = (o) => [...o.seances.values()].some((rows) => rows.some((r) => r.weight > 0));
    if (!exos.size) return rendre("force", c, { manque: manquer("series") });
    /** Pour chaque nombre de répétitions : combien de séances. Le plus fréquent est montré d'abord, puis le plus petit. */
    const repsDe = (o) => { const n = new Map(); for (const rows of o.seances.values()) for (const k of new Set(rows.filter((r) => r.weight > 0).map((r) => r.reps))) n.set(k, (n.get(k) || 0) + 1); return [...n].map(([reps, k]) => ({ reps, n: k })).sort((a, b) => b.n - a.n || a.reps - b.reps); };
    const liste = [...exos.values()].map((o) => ({ o, leste: charge_(o), reps: repsDe(o) })).map((x) => ({ ...x, n: x.leste ? x.reps[0].n : x.o.seances.size })).sort((a, b) => b.n - a.n || (a.o.nom < b.o.nom ? -1 : 1));
    const choisi = liste.find((x) => x.o.cle === c.options.exercice) || liste[0], reps = choisi.leste ? (choisi.reps.some((r) => r.reps === c.options.reps) ? c.options.reps : choisi.reps[0].reps) : null;
    const pointsDe = (o) => (o ? [...o.seances].flatMap(([x, rows]) => {
      const bonnes = reps === null ? rows : rows.filter((r) => r.reps === reps && r.weight > 0);
      if (!bonnes.length) return [];
      const m = bonnes.reduce((b, r) => ((reps === null ? r.reps > b.reps : r.weight > b.weight) ? r : b));
      return [{ t: x.t.getTime(), v: reps === null ? m.reps : m.weight, id: idDe(x.l), rir: m.rir }];
    }) : []);
    const points = pointsDe(choisi.o), t = tendance(points.map((p) => p.v)), prudence = [];
    const reserve = (xs) => { const r = xs.map((p) => p.rir).filter((v) => v !== null); return r.length >= 3 ? mediane(r) : null; }, r0 = reserve(points.slice(0, SEUILS.bouts)), r1 = reserve(points.slice(-SEUILS.bouts));
    if (r0 !== null && r1 !== null && r0 - r1 >= 1 && t.ecart > 0) prudence.push({ cle: "reserve", valeurs: { avant: r0, apres: r1 } });
    const r = { n: points.length, seances: points.map((p) => p.id), prudence, dessin: { points, ...nuage(points, SEUILS.points), mieux: "haut", unite: reps === null ? "reps" : "kg", choix: { exercice: choisi.o.cle, nom: choisi.o.nom, variante: choisi.o.variante, reps }, exercices: liste.map((x) => ({ cle: x.o.cle, nom: x.o.nom, variante: x.o.variante, n: x.n })), reps: choisi.leste ? [...choisi.reps].sort((a, b) => a.reps - b.reps) : [] } };
    if (ctx.comparer) r.comparaison = { ...comparerDeux(pointsDe(lire(c.avant).get(choisi.o.cle)).map((p) => p.v), points.map((p) => p.v), "haut"), unite: r.dessin.unite, mieux: "haut" };
    const valeurs = { nom: choisi.o.nom, variante: choisi.o.variante, reps };
    if (!t.assez) return rendre("force", c, { ...r, etat: "peu", cle: "force.valeur", valeurs: { ...valeurs, fin: points[points.length - 1].v }, manque: manquer("seances", { n: t.manque }) });
    return rendre("force", c, { ...r, etat: t.net ? "net" : "lu", cle: !t.net ? "force.pas_net" : t.ecart < 0 ? (reps === null ? "force.moins_de_reps" : "force.moins_lourd") : reps === null ? "force.plus_de_reps" : "force.plus_lourd", valeurs: { ...valeurs, debut: t.debut, fin: t.fin, ecart: t.ecart, variation: t.variation } });
  }

  /* ---------- Les muscles ---------- */
  function muscles(ctx) {
    const c = preparer(ctx), X = root.TitanExercices, siens = c.exercices || {}, cle = root.TitanStructure?.cle || ((v) => String(v).toLowerCase());
    if (!c.dans.length) return rendre("muscles", c, { manque: manquer("seance") });
    const muscleDe = (nom) => siens[cle(nom)] || X?.parNom?.(nom)?.muscle || null, cases = MUSCLES.map(() => c.debuts.map(() => 0)), seances = new Set(), inconnus = new Map();
    for (const { l, t } of c.dans) for (const e of l.details.exercises || []) {
      if (!e?.name) continue;
      const n = e.kind === "hold" ? (e.setRows || []).filter((s) => nombre(s?.seconds) > 0).length : I().sets(e).length, m = muscleDe(e.name), i = MUSCLES.indexOf(m);
      if (!n) continue;
      seances.add(idDe(l));
      if (i < 0) inconnus.set(cle(e.name), l); else cases[i][rang(c, t)] += n;
    }
    for (const l of inconnus.values()) c.garde.ecarter(l, "exercice_inconnu");
    const totaux = cases.map(somme), total = somme(totaux);
    if (!total) return rendre("muscles", c, { manque: manquer(inconnus.size ? "exercices_connus" : "series") });
    const r = { n: seances.size, seances: [...seances], dessin: { lignes: MUSCLES, colonnes: c.debuts.map(cleJour), cases, totaux } };
    return rendre("muscles", c, { ...r, etat: "lu", cle: "muscles.lu", valeurs: { plus: MUSCLES[totaux.indexOf(Math.max(...totaux))], egaux: MUSCLES.filter((m, i) => totaux[i] === Math.max(...totaux)), series: Math.max(...totaux), total, rien: MUSCLES.filter((m, i) => m !== "corps" && !totaux[i]) } });
  }

  /* ---------- Les cotations ---------- */
  function cotations(ctx) {
    const c = preparer(ctx);
    if (!c.dans.length) return rendre("cotations", c, { manque: manquer("seance") });
    const groupes = new Map(), nom = (l) => { const x = extras(l); return [String(x.grade_system || "").trim(), String(x.climbing_discipline || "").trim()].join("|"); };
    const lire = (l) => {
      const x = extras(l), systeme = x.grade_system, faites = String(x.grades || "").split(",").flatMap((b) => { const [cote, n] = b.split("×"), g = I().grade(cote, systeme); return g ? [{ ...g, n: Math.max(1, nombre(n) || 1) }] : []; }), max = I().grade(x.max_done, systeme);
      return faites.some((f) => f.score === max?.score) || !max ? faites : [...faites, { ...max, n: 1 }];
    };
    for (const x of c.dans) {
      const faites = lire(x.l);
      if (!extras(x.l).grade_system || !faites.length) { c.garde.ecarter(x.l, "sans_cotation"); continue; }
      const k = nom(x.l), g = groupes.get(k) || []; g.push({ ...x, faites }); groupes.set(k, g);
    }
    if (!groupes.size) return rendre("cotations", c, { manque: manquer("cotation") });
    const cle = groupes.has(c.options.echelle) ? c.options.echelle : [...groupes].sort((a, b) => b[1].length - a[1].length)[0][0], membres = groupes.get(cle);
    for (const [k, g] of groupes) if (k !== cle) for (const x of g) c.garde.ecarter(x.l, k.split("|")[0] === cle.split("|")[0] ? "autre_discipline" : "autre_echelle");
    const niveaux = new Map(), points = membres.map((x) => { const m = x.faites.reduce((a, b) => (b.score > a.score ? b : a)); return { t: x.t.getTime(), v: m.score, label: m.label, id: idDe(x.l) }; });
    for (const x of membres) for (const f of x.faites) {
      const n = niveaux.get(f.score) || { label: f.label, score: f.score, reussites: 0, seances: [], essais: 0, mesurees: 0 }, essais = nombre(extras(x.l).attempts);
      n.reussites += f.n; n.seances.push({ id: idDe(x.l), date: x.l.date, reussites: f.n });
      // Les essais sont notés pour la séance entière : ils ne se rangent à une cotation que si la séance n'en a qu'une.
      if (essais !== null && x.faites.length === 1 && essais >= f.n) { n.essais += essais; n.mesurees++; }
      niveaux.set(f.score, n);
    }
    const haut = points.reduce((a, b) => (b.v > a.v ? b : a)), t = tendance(points.map((p) => p.v)), [echelle, discipline] = cle.split("|");
    const etiquette = (v) => { const p = [...niveaux.values()].sort((a, b) => Math.abs(a.score - v) - Math.abs(b.score - v))[0]; return p.label; };
    const total = somme([...niveaux.values()].map((n) => n.reussites));
    return rendre("cotations", c, { etat: t.net ? "net" : "lu", cle: !t.assez ? "cotations.lu" : !t.net ? "cotations.pas_net" : t.ecart > 0 ? "cotations.plus_haut" : "cotations.moins_haut", n: membres.length, seances: membres.map((x) => idDe(x.l)),
      valeurs: { meilleure: haut.label, reussites: total, echelle, discipline, ...(t.assez ? { debut: etiquette(t.debut), fin: etiquette(t.fin) } : {}) }, manque: t.assez ? null : manquer("seances", { n: t.manque }),
      dessin: { niveaux: [...niveaux.values()].sort((a, b) => b.score - a.score), points, echelles: [...groupes].map(([k, g]) => ({ cle: k, n: g.length })), echelle: cle } });
  }

  /* ---------- La nage ---------- */
  function nage(ctx) {
    const c = preparer(ctx);
    if (!c.dans.length) return rendre("nage", c, { manque: manquer("seance") });
    const points = [], detaillees = [];
    let recopiees = 0;
    for (const { l, t } of c.dans) {
      const m = kmDe(l) * 1000, min = dureeDe(l), x = extras(l);
      if (!(m > 0)) c.garde.ecarter(l, "sans_distance");
      else if (!min) c.garde.ecarter(l, "sans_duree");
      else points.push({ t: t.getTime(), v: min / (m / 100), id: idDe(l), nage: String(x.stroke || ""), bassin: String(x.pool || "") });
      const series = [];
      for (const p of l.details.structure?.parts || []) if (p?.sport === l.sport) for (const b of p.blocks || []) {
        const faites = (b?.sets || []).filter((s) => s?.done?.m > 0 && s.done.s > 0);
        // Cocher un effort répété recopie sa cible dans toutes ses séries : ce ne sont pas des temps mesurés.
        if (faites.every((s) => s.plan && s.plan.m === s.done.m && s.plan.s === s.done.s)) { recopiees += faites.length; continue; }
        for (const { done: d } of faites) series.push({ v: d.s / (d.m / 100), m: d.m, s: d.s, nom: b.name });
      }
      if (series.length) detaillees.push({ id: idDe(l), date: l.date, t: t.getTime(), series });
    }
    if (!points.length && !detaillees.length) return rendre("nage", c, { manque: manquer("distance_duree") });
    const choix = detaillees.find((d) => d.id === c.options.seance) || detaillees[detaillees.length - 1], series = choix?.series || [], nages = [...new Set(points.map((p) => p.nage))], bassins = [...new Set(points.map((p) => p.bassin))];
    const dessin = { points, mediane: [], bande: null, mieux: "bas", unite: "min/100 m", series, seance: choix?.id || null, seancesDetaillees: detaillees.map((d) => ({ id: d.id, date: d.date })) };
    const r = { n: points.length, seances: points.map((p) => p.id), dessin, prudence: [...(nages.length > 1 ? [{ cle: "nages", valeurs: { n: nages.length } }] : []), ...(bassins.length > 1 ? [{ cle: "bassins", valeurs: { n: bassins.length } }] : [])], detail: series.length ? null : manquer("temps_series", { n: recopiees }) };
    if (series.length >= 3) {
      const perte = mediane(series.slice(-2).map((s) => s.v)) - series[0].v, fin = series[series.length - 1].v - series[0].v, tendue = Math.max(...series.map((s) => s.v)) - Math.min(...series.map((s) => s.v));
      return rendre("nage", c, { ...r, etat: "lu", cle: tendue <= series[0].v * 0.03 ? "nage.reguliere" : perte > 0 && fin > 0 ? "nage.ralentit" : fin < 0 ? "nage.accelere" : "nage.varie", valeurs: { series: series.length, perte: arrondi(fin, 1), premiere: series[0].v, tendue: arrondi(tendue, 1) } });
    }
    const t = tendance(points.map((p) => p.v)), meme = nages.length < 2 && bassins.length < 2;
    Object.assign(dessin, nuage(points, SEUILS.points));
    if (!t.assez) return rendre("nage", c, { ...r, etat: "peu", cle: "nage.valeur", valeurs: { fin: points[points.length - 1]?.v ?? null }, manque: manquer("seances", { n: t.manque }) });
    return rendre("nage", c, { ...r, etat: t.net && meme ? "net" : "lu", cle: !t.net ? "nage.pas_net" : !meme ? "nage.melange" : t.ecart < 0 ? "nage.plus_vite" : "nage.moins_vite", valeurs: { debut: t.debut, fin: t.fin, ecart: t.ecart, variation: t.variation } });
  }

  /* ---------- Avant et après un cycle ---------- */
  /** Ce qui se compare d'une séance à l'autre dans chaque famille, et de quel côté est le mieux. */
  function mesureDe(c) {
    const f = familleDe(c.sport);
    if (f === "pieds" || f === "roues") return { cle: enAllure(c.sport) ? "allure" : "vitesse", unite: uniteVitesse(c.sport), mieux: mieuxVitesse(c.sport), taille: kmDe, lire: (l) => { const km = kmDe(l), m = dureeDe(l); return !km ? "sans_distance" : !m ? "sans_duree" : direVitesse(c.sport, (km * 1000) / (m * 60)); } };
    if (f === "nage") return { cle: "allure100", unite: "min/100 m", mieux: "bas", taille: kmDe, lire: (l) => { const km = kmDe(l), m = dureeDe(l); return !km ? "sans_distance" : !m ? "sans_duree" : m / (km * 10); } };
    if (f === "escalade") return { cle: "cotation", unite: "cotation", mieux: "haut", taille: null, lire: (l) => { const x = extras(l), g = I().grade(x.max_done, x.grade_system); return !g ? "sans_cotation" : x.grade_system !== c.echelle ? "autre_echelle" : g.score; } };
    if (f === "force") return { cle: "charge_reps", unite: "kg", mieux: "haut", taille: null, lire: null };
    return { cle: "ressenti", unite: "/10", mieux: null, taille: dureeDe, lire: (l) => effortDit(l) ?? "sans_ressenti" };
  }
  function cycle(ctx) {
    const c = preparer(ctx, { semaines: 104 }), b = ctx.cycle;
    if (!b?.start || !b?.end) return rendre("cycle", c, { manque: manquer("cycle") });
    const jourLocal = (k) => { const [a, m, j] = k.split("-").map(Number); return new Date(a, m - 1, j); }, debut = jourLocal(b.start), fin = apresJours(jourLocal(b.end), 1), jours = Math.max(7, Math.round((fin.getTime() - debut.getTime()) / F().DAY));
    const garde = registre(), periode = (de, a) => c.tout.filter((x) => x.t >= de && x.t < a);
    const zones = { avant: periode(apresJours(debut, -jours), debut), pendant: periode(debut, fin), apres: periode(fin, apresJours(fin, jours)) };
    if (familleDe(c.sport) === "escalade") c.echelle = echelleDe([...zones.avant, ...zones.pendant, ...zones.apres]);
    const m = mesureDe(c);
    let choix = null;
    if (m.cle === "charge_reps") {
      const essai = force({ ...ctx, comparer: false, now: apresJours(fin, jours) < c.now ? apresJours(fin, jours) : c.now, semaines: Math.ceil((3 * jours) / 7) + 1 });
      if (!essai.dessin) return rendre("cycle", c, { ecartees: essai.ecartees, manque: essai.manque });
      const parId = new Map(essai.dessin.points.map((p) => [p.id, p.v]));
      choix = essai.dessin.choix; m.unite = essai.dessin.unite;
      m.lire = (l) => parId.get(idDe(l)) ?? "autre_exercice";
    }
    const voulu = ["apres", "pendant"].includes(c.options.contre) ? c.options.contre : null, valides = (z) => zones[z].filter((x) => typeof m.lire(x.l) === "number").length;
    const contre = voulu || (valides("apres") >= SEUILS.groupe ? "apres" : fin > c.now || valides("pendant") >= SEUILS.groupe ? "pendant" : "apres");
    const retenues = [...zones.avant.map((x) => ({ ...x, cote: "avant" })), ...zones[contre].map((x) => ({ ...x, cote: "apres" }))].flatMap((x) => { const v = m.lire(x.l); if (typeof v === "string") { garde.ecarter(x.l, v); return []; } return [{ ...x, v }]; });
    // À distance comparable : un quart de part et d'autre de la distance habituelle.
    const milieu = m.taille ? mediane(retenues.map((x) => m.taille(x.l)).filter((v) => v > 0)) : null;
    const gardees = milieu === null ? retenues : retenues.filter((x) => { const v = m.taille(x.l); if (v > 0 && Math.abs(v - milieu) / Math.max(v, milieu) <= SEUILS.taille) return true; garde.ecarter(x.l, m.taille === kmDe ? "autre_distance" : "autre_duree"); return false; });
    const cote = (k) => gardees.filter((x) => x.cote === k).map((x) => ({ t: x.t.getTime(), v: x.v, id: idDe(x.l) })), avant = cote("avant"), apres = cote("apres"), g = deuxGroupes(avant.map((p) => p.v), apres.map((p) => p.v));
    const dessin = { avant: { points: avant, ...resumeDe(avant.map((p) => p.v)) }, apres: { points: apres, ...resumeDe(apres.map((p) => p.v)) }, contre, mesure: m.cle, unite: m.unite, mieux: m.mieux, choix, jours, ...(c.echelle ? { echelle: c.echelle } : {}), contres: ["apres", "pendant"].filter((z) => zones[z].length) };
    const r = { n: gardees.length, ecartees: garde.dire(), exclues: garde.exclues, seances: gardees.map((x) => idDe(x.l)), dessin, valeurs: { titre: b.title || "", semaines: Math.round(jours / 7), milieu } };
    if (!avant.length || !apres.length) return rendre("cycle", c, { ...r, etat: gardees.length ? "peu" : "rien", cle: "cycle.valeur", dessin: gardees.length ? dessin : null, manque: manquer(avant.length ? "seances_apres" : "seances_avant", { n: SEUILS.groupe }) });
    if (!g.assez) return rendre("cycle", c, { ...r, etat: "peu", cle: "cycle.valeur", manque: manquer(avant.length < SEUILS.groupe ? "seances_avant" : "seances_apres", { n: SEUILS.groupe - Math.min(avant.length, apres.length) }) });
    const hausse = g.part > 0.5, mieux = m.mieux && g.net ? (m.mieux === "haut") === hausse : null;
    return rendre("cycle", c, { ...r, etat: g.net ? "net" : "lu", cle: !g.net ? "cycle.pas_net" : mieux === null ? (hausse ? "cycle.plus" : "cycle.moins") : mieux ? "cycle.mieux" : "cycle.moins_bien", valeurs: { ...r.valeurs, avant: dessin.avant.mediane, apres: dessin.apres.mediane, part: Math.round((m.mieux === "bas" ? 1 - g.part : g.part) * 100) } });
  }

  /* ---------- Les jours ---------- */
  function jours(ctx) {
    const c = preparer(ctx), parJour = Array.from({ length: 7 }, () => ({ prevues: 0, faites: 0, seances: 0, minutes: 0, rpe: [] })), cases = Array.from({ length: 7 }, () => c.debuts.map(() => 0));
    if (!c.dans.length) return rendre("jours", c, { manque: manquer("seance") });
    for (const { l, t } of c.dans) { const j = (t.getDay() + 6) % 7, d = parJour[j], m = dureeDe(l) || 0, r = effortDit(l); d.seances++; d.minutes += m; cases[j][rang(c, t)] += m; if (r) d.rpe.push(r); }
    const debut = cleJour(c.debut);
    for (const s of Array.isArray(c.prevu) ? c.prevu : []) if (s?.week >= debut) for (const o of s.occurrences || []) if (["done", "skipped", "missed"].includes(o.status) && parJour[o.index]) { parJour[o.index].prevues++; if (o.status === "done") parJour[o.index].faites++; }
    const listeJours = parJour.map(({ rpe, ...d }) => ({ ...d, minutes: arrondi(d.minutes), ressenti: rpe.length ? mediane(rpe) : null })), suivis = listeJours.map((d, i) => ({ ...d, i })).filter((d) => d.prevues >= 4).sort((a, b) => b.faites / b.prevues - a.faites / a.prevues || b.prevues - a.prevues || a.i - b.i);
    const r = { n: c.dans.length, seances: c.dans.map((x) => idDe(x.l)), dessin: { jours: listeJours, colonnes: c.debuts.map(cleJour), cases: cases.map((l) => l.map((v) => arrondi(v))) } };
    if (suivis.length) return rendre("jours", c, { ...r, etat: "lu", cle: "jours.prevu", valeurs: { jour: suivis[0].i, egaux: suivis.filter((d) => d.faites === suivis[0].faites && d.prevues === suivis[0].prevues).map((d) => d.i), faites: suivis[0].faites, prevues: suivis[0].prevues } });
    // Deux jours à égalité sont deux jours : aucun n'est « le » plus fréquent.
    const plus = Math.max(...listeJours.map((d) => d.seances)), egaux = listeJours.flatMap((d, i) => (d.seances === plus ? [i] : [])), assez = c.dans.length >= SEUILS.points;
    return rendre("jours", c, { ...r, etat: assez ? "lu" : "peu", cle: assez ? "jours.fait" : "jours.valeur", valeurs: { jour: egaux[0], egaux, seances: plus, total: c.dans.length }, manque: assez ? manquer("planning") : manquer("seances", { n: SEUILS.points - c.dans.length }) });
  }

  /* ---------- Le sommeil et le ressenti ---------- */
  /** Le sommeil est noté une fois par semaine, de 1 à 5 : il se rapproche du ressenti moyen de la même semaine. */
  function parSommeil(c, lire) {
    const semaines = new Map();
    for (const x of c.dans) { const v = lire(x.l); if (v !== null) { const k = cleJour(F().weekStart(x.t)), s = semaines.get(k) || { v: [], ids: [] }; s.v.push(v); s.ids.push(idDe(x.l)); semaines.set(k, s); } }
    return (Array.isArray(c.points) ? c.points : []).filter((p) => p?.week && p.sleep >= 1 && p.sleep <= 5 && semaines.has(p.week)).sort((a, b) => (a.week < b.week ? -1 : 1)).map((p) => { const s = semaines.get(p.week); return { x: Number(p.sleep), y: somme(s.v) / s.v.length, id: s.ids[0], ids: s.ids, t: new Date(`${p.week}T12:00:00`).getTime(), n: s.v.length }; });
  }
  function croiser(points) {
    const e = ensemble(points.map((p) => p.x), points.map((p) => p.y));
    return { ...e, sens: !e.assez ? "peu" : !e.net ? "aucun" : e.lien > 0 ? "ensemble" : "oppose" };
  }
  function sommeil(ctx) {
    const c = preparer(ctx, { tous: true });
    if (ctx.sante !== true) return rendre("sommeil", c, { manque: refusSante(ctx) });
    const points = parSommeil(c, effortDit);
    if (!points.length) return rendre("sommeil", c, { manque: manquer((c.points || []).length ? "ressenti" : "sommeil") });
    const e = croiser(points), r = { n: points.length, seances: [...new Set(points.flatMap((p) => p.ids))], dessin: { points, x: "sommeil", y: "ressenti" } };
    return rendre("sommeil", c, { ...r, etat: !e.assez ? "peu" : e.net ? "net" : "lu", cle: `sommeil.${e.sens}`, manque: e.assez ? null : manquer("semaines_notees", { n: SEUILS.points - points.length }) });
  }

  /* ---------- L'équilibre d'une pratique ---------- */
  const typeDe = (l) => { const x = extras(l); return String(x.session_type || x.mode || x.focus || x.ride_type || "").trim(); };
  function equilibre(ctx) {
    const c = preparer(ctx), types = new Map();
    if (!c.dans.length) return rendre("equilibre", c, { manque: manquer("seance") });
    for (const { l } of c.dans) {
      const type = typeDe(l), m = dureeDe(l);
      if (!type) { c.garde.ecarter(l, "sans_type"); continue; }
      if (!m) { c.garde.ecarter(l, "sans_duree"); continue; }
      const t = types.get(type) || { type, minutes: 0, seances: 0, rpe: [], ids: [] }, r = effortDit(l); t.minutes += m; t.seances++; t.ids.push(idDe(l)); if (r) t.rpe.push(r); types.set(type, t);
    }
    const total = somme([...types.values()].map((t) => t.minutes));
    if (!total) return rendre("equilibre", c, { manque: manquer("type") });
    const parts = [...types.values()].sort((a, b) => b.minutes - a.minutes || (a.type < b.type ? -1 : 1)).map(({ rpe, ...t }) => ({ ...t, minutes: arrondi(t.minutes), part: Math.round((t.minutes / total) * 100), ressenti: rpe.length ? mediane(rpe) : null }));
    return rendre("equilibre", c, { etat: "lu", cle: "equilibre.lu", n: somme(parts.map((p) => p.seances)), valeurs: { type: parts[0].type, egaux: parts.filter((p) => p.minutes === parts[0].minutes).map((p) => p.type), part: parts[0].part, total: arrondi(total) }, dessin: { parts, total: arrondi(total) }, seances: parts.flatMap((p) => p.ids) });
  }

  /* ---------- Le registre ---------- */
  const CALCUL = { rythme, charge, coeur, efforts, pente, force, muscles, cotations, nage, cycle, jours, sommeil, equilibre };
  const PIEDS = new Set(["running", "trail", "mountain_endurance", "hiking"]);
  /** Les sept jeux de graphiques. Les autres sports de distance (rame, ski, roller) lisent leur vitesse comme le vélo. */
  function familleDe(sport) {
    if (!sport) return "tous";
    const forme = S().formOf(sport), profil = S().profileOf(sport);
    if (forme === "swim" || profil === "swimming") return forme === "practice" ? "doux" : "nage";
    if (forme === "climbing") return "escalade";
    if (forme === "strength" || forme === "bodyweight") return "force";
    if (forme === "distance") return PIEDS.has(profil) ? "pieds" : "roues";
    return ["mobility", "mindbody"].includes(profil) ? "doux" : "jeu";
  }
  const pour = (sport) => { const f = familleDe(sport); return Object.keys(ANALYSES).filter((id) => ANALYSES[id].familles.includes(f)); };
  function sports(logs, { now = Date.now() } = {}) {
    const n = new Map();
    for (const { l } of root.TitanStructure?.detailler ? journal(root.TitanStructure.detailler((logs || []).filter((l) => l?.details)), { now, sport: null }) : journal(logs, { now, sport: null })) if (l.sport && S().conf(l.sport)) n.set(l.sport, (n.get(l.sport) || 0) + 1);
    return [...n].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).map(([s]) => s);
  }
  function analyser(id, ctx) {
    if (!Object.prototype.hasOwnProperty.call(CALCUL, id)) throw new Error("ANALYSE_INCONNUE");
    return CALCUL[id](ctx || {});
  }
  /** Les sorties dont la trace n'a pas encore été lue, de la plus récente à la plus ancienne. */
  function aLire(ctx) {
    const c = preparer(ctx, { semaines: (ctx.semaines || 26) * (ctx.comparer ? 2 : 1) });
    const lu = (cle) => cle in (c.resumes || {}) && !(ctx.sante === true && c.resumes[cle] && c.resumes[cle].coeur === undefined);
    return c.dans.filter((x) => !x.l.partieDe && !lu(evenement(x.l))).map((x) => ({ id: evenement(x.l), km: kmDe(x.l), sport: x.l.sport, date: x.l.date })).reverse();
  }

  /* ---------- Composer ---------- */
  const DISTANCE = ["pieds", "roues", "nage"];
  /** familles : où la mesure existe ; un_sport : elle ne se lit que dans un seul sport. */
  const MESURES = {
    duree: { lire: (l) => dureeDe(l), unite: "min" },
    ressenti: { lire: (l) => effortDit(l), unite: "/10" },
    charge: { lire: (l) => chargeDe(l), unite: "charge" },
    distance: { lire: (l) => kmDe(l), unite: "km", familles: DISTANCE },
    allure: { lire: (l, sport) => { const km = kmDe(l), m = dureeDe(l); return km && m ? (familleDe(sport) === "nage" ? m / (km * 10) : direVitesse(sport, (km * 1000) / (m * 60))) : null; }, unite: "allure", familles: DISTANCE, un_sport: true },
    montee: { lire: (l) => monteeDe(l), unite: "m", familles: ["pieds", "roues"] },
    cardio: { lire: (l) => { const v = nombre(extras(l).avg_hr); return v > 25 && v < 250 ? v : null; }, unite: "bpm", sante: true },
    cotation: { lire: (l) => { const x = extras(l); return I().grade(x.max_done, x.grade_system)?.score ?? null; }, unite: "cotation", familles: ["escalade"], un_sport: true },
    volume: { lire: (l) => { const v = somme([...(P().exercisesOf(l).values())].map((e) => e.volume)); return v > 0 ? v : null; }, unite: "kg", familles: ["force"] },
    sommeil: { semaine: true, unite: "/5", sante: true },
  };
  const REGROUPEMENTS = {
    temps: null,
    jour: (x) => (x.t.getDay() + 6) % 7,
    mois: (x) => cleJour(x.t).slice(0, 7),
    sport: (x) => x.l.sport,
    type: (x) => typeDe(x.l) || null,
    terrain: (x) => String(extras(x.l).surface || extras(x.l).terrain || "").trim() || null,
  };
  const DUREES = { courte: [0, 45], moyenne: [45, 90], longue: [90, Infinity] };
  /** Une mesure faite avec l'autre monte toujours avec elle : le croisement ne dirait rien. */
  const CONTIENT = [["charge", "duree"], ["charge", "ressenti"], ["distance", "duree"]];
  function croisement({ x, y, filtres = {} } = {}) {
    const non = (raison) => ({ possible: false, raison }), MY = Object.prototype.hasOwnProperty.call(MESURES, y) ? MESURES[y] : null, MX = Object.prototype.hasOwnProperty.call(MESURES, x) ? MESURES[x] : null, groupe = Object.prototype.hasOwnProperty.call(REGROUPEMENTS, x);
    if (!MY || (!MX && !groupe) || (filtres.sport && !S().conf(filtres.sport))) return non("inconnu");
    if (MY.semaine) return non("sommeil_en_second");
    if (x === y) return non("meme");
    if (MX && CONTIENT.some((p) => p.includes(x) && p.includes(y))) return non("contient");
    for (const M of [MY, MX]) if (M) {
      if (M.un_sport && !filtres.sport) return non("un_sport");
      if (M.familles && filtres.sport && !M.familles.includes(familleDe(filtres.sport))) return non("pas_ce_sport");
    }
    if (x === "sport" && filtres.sport) return non("un_seul_groupe");
    if (x === "jour" && filtres.jour !== undefined && filtres.jour !== null) return non("un_seul_groupe");
    if (x === "terrain" && filtres.terrain) return non("un_seul_groupe");
    return { possible: true, forme: x === "temps" ? "dates" : groupe ? "groupes" : "nuage" };
  }
  function composer(def, ctx) {
    const filtres = def?.filtres || {}, choix = croisement(def), c = preparer({ ...ctx, sport: filtres.sport || null, semaines: def?.semaines || ctx.semaines });
    const base = { id: "composer", forme: choix.forme || null };
    if (!choix.possible) return rendre("composer", c, { ...base, etat: "refus", cle: `refus.${choix.raison}` });
    const MY = MESURES[def.y], MX = MESURES[def.x] || null;
    if ((MY.sante || MX?.sante) && ctx.sante !== true) return rendre("composer", c, { ...base, manque: refusSante(ctx) });
    const cycle_ = filtres.cycle && ctx.cycles?.find((b) => b.id === filtres.cycle), [min, max] = DUREES[filtres.duree] || [0, Infinity];
    const gardees = c.dans.filter((x) => {
      const m = dureeDe(x.l), j = cleJour(x.t);
      if (filtres.duree && !(m >= min && m < max)) return false;
      if (fini(filtres.jour) && REGROUPEMENTS.jour(x) !== filtres.jour) return false;
      if (filtres.terrain && REGROUPEMENTS.terrain(x) !== filtres.terrain) return false;
      return !filtres.cycle || Boolean(cycle_ && j >= cycle_.start && j <= cycle_.end);
    });
    const lireY = (l) => MY.lire(l, filtres.sport), echelle = [def.x, def.y].includes("cotation") ? echelleDe(gardees) : null;
    if (MX?.semaine) {
      const points = parSommeil({ ...c, dans: gardees }, lireY);
      if (!points.length) return rendre("composer", c, { ...base, manque: manquer((c.points || []).length ? "mesures" : "sommeil") });
      return finir(points);
    }
    const lues = [];
    for (const x of gardees) {
      if (echelle && extras(x.l).grade_system && extras(x.l).grade_system !== echelle) { c.garde.ecarter(x.l, "autre_echelle"); continue; }
      const y = lireY(x.l), vx = MX ? MX.lire(x.l, filtres.sport) : def.x === "temps" ? x.t.getTime() : REGROUPEMENTS[def.x](x);
      if (y === null || y === undefined) c.garde.ecarter(x.l, `sans_${def.y}`);
      else if (vx === null || vx === undefined) c.garde.ecarter(x.l, `sans_${def.x}`);
      else lues.push({ x: vx, y, id: idDe(x.l), t: x.t.getTime() });
    }
    if (!lues.length) return rendre("composer", c, { ...base, manque: manquer(gardees.length ? "mesures" : "seance") });
    if (choix.forme === "groupes") {
      const g = new Map();
      for (const p of lues) { if (!g.has(p.x)) g.set(p.x, []); g.get(p.x).push(p); }
      const groupes = [...g].sort((a, b) => (def.x === "jour" || def.x === "mois" ? (a[0] < b[0] ? -1 : 1) : b[1].length - a[1].length)).map(([cle, points]) => ({ cle, points: points.map(({ y, id, t }) => ({ v: y, id, t })), ...resumeDe(points.map((p) => p.y)) }));
      const grands = groupes.filter((x) => x.n >= SEUILS.groupe).sort((a, b) => b.mediane - a.mediane), r = { n: lues.length, seances: lues.map((p) => p.id), dessin: { groupes, x: def.x, y: def.y, unite: MY.unite, echelle } };
      if (lues.length < SEUILS.points || grands.length < 2) return rendre("composer", c, { ...base, ...r, etat: "peu", cle: "composer.peu", manque: lues.length < SEUILS.points ? manquer("seances", { n: SEUILS.points - lues.length }) : manquer("deux_groupes", { n: SEUILS.groupe }) });
      const haut = grands[0], bas = grands[grands.length - 1], e = deuxGroupes(bas.points.map((p) => p.v), haut.points.map((p) => p.v));
      // Le plus haut contre le plus bas parmi plusieurs groupes : la chance d'un hasard monte avec le nombre de paires possibles.
      const net = e.assez && e.chance * ((grands.length * (grands.length - 1)) / 2) <= SEUILS.chance;
      return rendre("composer", c, { ...base, ...r, etat: net ? "net" : "lu", cle: net ? "composer.groupes_net" : "composer.groupes_pas_net", valeurs: { haut: haut.cle, bas: bas.cle, vhaut: haut.mediane, vbas: bas.mediane } });
    }
    if (choix.forme === "dates") {
      const points = lues.map((p) => ({ t: p.t, v: p.y, id: p.id })), t = tendance(points.map((p) => p.v)), r = { n: points.length, seances: points.map((p) => p.id), dessin: { points, ...nuage(points, SEUILS.points), x: "temps", y: def.y, unite: MY.unite, echelle, mieux: null } };
      if (!t.assez) return rendre("composer", c, { ...base, ...r, etat: "peu", cle: "composer.peu", manque: manquer("seances", { n: t.manque }) });
      return rendre("composer", c, { ...base, ...r, etat: t.net ? "net" : "lu", cle: !t.net ? "composer.dates_pas_net" : t.ecart > 0 ? "composer.dates_plus" : "composer.dates_moins", valeurs: { debut: t.debut, fin: t.fin, ecart: t.ecart, variation: t.variation } });
    }
    return finir(lues);

    function finir(points) {
      const e = croiser(points), r = { n: points.length, seances: [...new Set(points.flatMap((p) => p.ids || [p.id]))], dessin: { points, x: def.x, y: def.y, unite: MY.unite, uniteX: MX.unite, echelle } };
      return rendre("composer", c, { ...base, ...r, etat: !e.assez ? "peu" : e.net ? "net" : "lu", cle: `composer.${e.sens}`, manque: e.assez ? null : manquer(MX.semaine ? "semaines_notees" : "seances", { n: SEUILS.points - points.length }) });
    }
  }

  /* ---------- La disposition : une par sport, la même sur tous les appareils ---------- */
  const MAX = Object.freeze({ compositions: 10, nom: 60, sports: 40, commentaire: 600, oubliees: 40 });
  const TOUS = "tous", UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/, SPORT = /^[a-z0-9_]{1,60}$/;
  const objet = (v) => v !== null && typeof v === "object" && !Array.isArray(v), propre = (v, n) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, n).trim();
  function filtresJustes(f) {
    const o = {};
    if (!objet(f)) return o;
    if (typeof f.sport === "string" && SPORT.test(f.sport)) o.sport = f.sport;
    if (Object.prototype.hasOwnProperty.call(DUREES, f.duree)) o.duree = f.duree;
    if (typeof f.terrain === "string" && propre(f.terrain, 40)) o.terrain = propre(f.terrain, 40);
    if (typeof f.cycle === "string" && f.cycle.length <= 60 && f.cycle) o.cycle = f.cycle;
    if (Number.isInteger(f.jour) && f.jour >= 0 && f.jour <= 6) o.jour = f.jour;
    return o;
  }
  const defJuste = (d) => (objet(d) ? { x: String(d.x), y: String(d.y), filtres: filtresJustes(d.filtres), semaines: PERIODES.includes(d.semaines) ? d.semaines : 26 } : null);
  function lire(v) {
    const d = { v: 1, sports: {}, compositions: [], bilan: null, oubliees: [] };
    if (!objet(v)) return d;
    // Une composition effacée ne revient pas d’un autre appareil : son identifiant reste noté.
    d.oubliees = [...new Set(Array.isArray(v.oubliees) ? v.oubliees : [])].filter((id) => typeof id === "string" && UUID.test(id)).slice(-MAX.oubliees);
    for (const [s, r] of Object.entries(objet(v.sports) ? v.sports : {}).slice(0, MAX.sports)) if (SPORT.test(s) && objet(r)) {
      const ordre = [...new Set(Array.isArray(r.ordre) ? r.ordre : [])].filter((id) => Object.prototype.hasOwnProperty.call(ANALYSES, id));
      d.sports[s] = { ordre, semaines: PERIODES.includes(r.semaines) ? r.semaines : 26, ...(fini(r.quand) ? { quand: r.quand } : {}) };
    }
    for (const c of Array.isArray(v.compositions) ? v.compositions : []) {
      const def = defJuste(c?.def), nom = propre(c?.nom, MAX.nom);
      if (!d.oubliees.includes(c?.id) && def && nom && UUID.test(String(c.id)) && croisement(def).possible && d.compositions.length < MAX.compositions && !d.compositions.some((x) => x.id === c.id)) d.compositions.push({ id: c.id, nom, def, ...(fini(c.quand) ? { quand: c.quand } : {}) });
    }
    if (objet(v.bilan) && typeof v.bilan.question === "string" && (ANALYSES[v.bilan.question] || UUID.test(v.bilan.question))) d.bilan = { question: v.bilan.question, sport: SPORT.test(String(v.bilan.sport)) ? v.bilan.sport : TOUS, commentaire: String(v.bilan.commentaire ?? "").trim().slice(0, MAX.commentaire), le: /^\d{4}-\d{2}-\d{2}$/.test(String(v.bilan.le)) ? v.bilan.le : null, ...(fini(v.bilan.quand) ? { quand: v.bilan.quand } : {}) };
    return d;
  }
  /** Toutes les analyses du sport, dans l'ordre choisi. Sans choix : l'ordre du registre, ce qui est ouvert à la personne d'abord. */
  function ordre(d, sport, { plus = false } = {}) {
    const possibles = pour(sport), choisi = (d?.sports?.[sport || TOUS]?.ordre || []).filter((id) => possibles.includes(id)), reste = possibles.filter((id) => !choisi.includes(id));
    return [...choisi, ...(plus ? reste : [...reste.filter((id) => ANALYSES[id].acces === "libre"), ...reste.filter((id) => ANALYSES[id].acces !== "libre")])];
  }
  /** Les trois réponses de l'écran d'un sport : la principale et ses deux voisines. Un ordre choisi est respecté tel quel. Sinon, ce qui a déjà
      une réponse passe devant, puis ce qui attend une lecture ou un accord, puis ce qui n'a rien à dire. Des sorties à lire gardent toujours une
      place : sans elle, personne ne saurait qu'elles ont quelque chose à dire. calculer(id) : l'analyse, telle que l'écran la calcule. */
  function trois(d, sport, { plus = false, calculer }) {
    const ids = ordre(d, sport, { plus }).filter((id) => plus || ANALYSES[id].acces === "libre");
    if (d.sports[sport || "tous"]?.ordre.length) return ids.slice(0, 3).map((id) => calculer(id));
    const rang = (r) => (r.etat !== "rien" ? 0 : ["a_lire", "accord_sante"].includes(r.manque?.cle) ? 1 : 2);
    const tous = ids.map((id, k) => ({ r: calculer(id), k })).sort((a, b) => rang(a.r) - rang(b.r) || a.k - b.k).map((x) => x.r), vues = tous.slice(0, 3), attend = tous.find((r) => r.manque?.cle === "a_lire");
    return attend && !vues.includes(attend) ? [...vues.slice(0, 2), attend] : vues;
  }
  const periodeDe = (d, sport) => d?.sports?.[sport || TOUS]?.semaines || 26;
  const reglage = (d, sport, v) => ({ ...d, sports: { ...d.sports, [sport || TOUS]: { ordre: [], semaines: 26, ...d.sports[sport || TOUS], ...v } } });
  /** geste : « epingler » (en premier), « monter », « descendre ». */
  function placer(d, sport, id, geste, { plus = false, quand = Date.now() } = {}) {
    const o = ordre(d, sport, { plus }), i = o.indexOf(id);
    if (i < 0) return d;
    const j = geste === "epingler" ? 0 : geste === "monter" ? Math.max(0, i - 1) : Math.min(o.length - 1, i + 1);
    o.splice(i, 1); o.splice(j, 0, id);
    return reglage(d, sport, { ordre: o, quand });
  }
  const choisirPeriode = (d, sport, semaines, { quand = Date.now() } = {}) => (PERIODES.includes(semaines) ? reglage(d, sport, { semaines, quand }) : d);
  function garder(d, { id, nom, def }, { quand } = {}) {
    const juste = defJuste(def), n = propre(nom, MAX.nom), autres = d.compositions.filter((c) => c.id !== id);
    if (!juste || !n || !UUID.test(String(id))) throw new Error("COMPOSITION_INVALIDE");
    if (!croisement(juste).possible) throw new Error("CROISEMENT_REFUSE");
    if (autres.length >= MAX.compositions) throw new Error("TROP_DE_VUES");
    const neuve = { id, nom: n, def: juste, ...(fini(quand) ? { quand } : {}) }, i = d.compositions.findIndex((c) => c.id === id);
    return { ...d, compositions: i < 0 ? [...d.compositions, neuve] : d.compositions.map((c) => (c.id === id ? neuve : c)) };
  }
  const oublier = (d, id) => lire({ ...d, oubliees: [...(d.oubliees || []), id] });
  const noterBilan = (d, b, { quand = Date.now() } = {}) => lire({ ...d, bilan: { ...b, quand } });
  /** Deux appareils : pour chaque sport, chaque composition et le bilan, le dernier réglage gagne. */
  function reunir(a, b) {
    const x = lire(a), y = lire(b), recent = (p, q) => (!p ? q : !q ? p : (q.quand || 0) > (p.quand || 0) ? q : p), out = { v: 1, sports: {}, compositions: [], bilan: recent(x.bilan, y.bilan) || null, oubliees: [...x.oubliees, ...y.oubliees] };
    for (const s of new Set([...Object.keys(x.sports), ...Object.keys(y.sports)])) out.sports[s] = recent(x.sports[s], y.sports[s]);
    for (const id of new Set([...x.compositions, ...y.compositions].map((c) => c.id))) out.compositions.push(recent(x.compositions.find((c) => c.id === id), y.compositions.find((c) => c.id === id)));
    return lire(out);
  }

  /** F6 : le repère de progrès propre à chaque sport (js/core/repere.js). Rien quand Progrès répond déjà par une allure, une charge ou une
      cotation : la même réponse ne s'écrit pas deux fois. */
  const DIT_PAR_PROGRES = ["allure", "vitesse", "nage", "charge", "cotation"];
  const repere = (sport, logs) => { const x = root.TitanRepere?.pour?.(sport, logs); return !x || DIT_PAR_PROGRES.includes(x.mesure) ? { etat: "absent" } : x; };

  /** Les trois nombres d'un bilan : les séances d'une période, leur temps connu et les jours où il y en a eu une. sansDuree : à dire. */
  function enBref(logs, { du, au, sport = null, now = new Date() }) {
    const dans = journal(logs, { now, sport, garde: null }).filter((x) => cleJour(x.t) >= du && cleJour(x.t) <= au), minutes = dans.map((x) => dureeDe(x.l));
    return { seances: dans.length, minutes: Math.round(minutes.reduce((n, m) => n + (m || 0), 0)), jours: new Set(dans.map((x) => cleJour(x.t))).size, sansDuree: minutes.filter((m) => !m).length };
  }

  /* ---------- Les échelles des dessins : les mêmes à l'écran, dans l'application et sur papier ---------- */
  const r1 = (n) => Math.round(n * 10) / 10;
  const minutesPar = (unite) => /^min\/|^allure/.test(unite || "");
  /** Deux ou trois nombres ronds entre deux valeurs : un seul ne dirait pas l'échelle. Une allure compte en secondes rondes : 5:30, 5:45, 6:00. */
  function gradins(min, max, unite = "") {
    if (!(max > min)) return [min];
    const k = minutesPar(unite) ? 60 : 1, a = min * k, b = max * k, pas = k === 60 ? [1, 2, 5, 10, 15, 20, 30, 60, 120, 300, 600, 1800] : [];
    if (k === 1) for (let e = Math.floor(Math.log10((b - a) / 3)) - 1; pas.length < 12; e++) pas.push(...[1, 2, 5].map((m) => m * 10 ** e));
    const de = (p) => { const debut = Math.ceil(a / p - 1e-9), n = Math.floor(b / p + 1e-9) - debut + 1; return { n, liste: () => Array.from({ length: n }, (_, i) => Number((((debut + i) * p) / k).toPrecision(12))) }; };
    const i = pas.findIndex((p) => de(p).n <= 3);
    if (i < 0) return [(a + b) / 2 / k];
    // De 2 en 2 il y en a trop, de 5 en 5 un seul : de 4 en 4, il y en a deux ou trois.
    const g = de(pas[i]).n > 1 || !i ? de(pas[i]) : de(2 * pas[i - 1]);
    return g.n > 0 ? g.liste() : [(a + b) / 2 / k];
  }

  /** L'échelle d'un dessin : du plus petit au plus grand, avec un peu d'air. mieux « bas » : une allure plus rapide se lit plus haut. */
  function echelle(valeurs, { inverse = false, air = 0.12 } = {}) {
    const v = valeurs.filter((x) => typeof x === "number" && Number.isFinite(x));
    if (!v.length) return { min: 0, max: 1, y: () => 50 };
    const bas = Math.min(...v), haut = Math.max(...v), marge = (haut - bas) * air, min = bas - marge, max = haut + marge;
    return { min, max, y: (x) => { const p = max > min ? (x - min) / (max - min) : 0.5; return r1((inverse ? p : 1 - p) * 100); } };
  }
  /** Où écrire la valeur d'un bout de courbe : au-dessus ou au-dessous, là où elle ne couvre pas le trait. points : x et y en pour cent du dessin ;
      portee : la largeur de l'étiquette, vers l'intérieur. y : la hauteur d'où elle part. */
  function etiquette(points, fin, portee = 16) {
    const suite = fin ? [...points].reverse() : points, bout = suite[0], ecart = (p) => Math.abs(p.x - bout.x), k = suite.findIndex((p) => ecart(p) > portee), ys = suite.slice(0, k < 0 ? suite.length : k).map((p) => p.y);
    if (k > 0) { const [a, b] = [suite[k - 1], suite[k]]; ys.push(a.y + ((b.y - a.y) * (portee - ecart(a))) / (ecart(b) - ecart(a))); }
    const haut = Math.min(...ys), bas = Math.max(...ys), dessous = bas <= 88 && (haut < 12 || bas - bout.y < bout.y - haut);
    return { y: r1(dessous ? bas : haut), dessous };
  }
  function sommet(max, entier = false) {
    if (!(max > 0)) return 1;
    const p = 10 ** Math.floor(Math.log10(max));
    for (const k of [1, 1.2, 1.6, 2, 3, 4, 5, 6, 8, 10, 12]) {
      const haut = Number((k * p).toPrecision(3));
      if (haut >= max - 1e-9 && (!entier || haut <= 1 || Number.isInteger(haut / 2))) return haut;
    }
    return 10 * p;
  }

  /* ---------- L'exemple d'une analyse fermée ---------- */
  /** Des séances inventées, écrites ici, les mêmes pour tout le monde : ni journal, ni tracé, ni note du compte n'entre dans ce calcul.
      Le résultat se dessine comme un vrai. Il n'a ni réponse, ni séance à ouvrir. */
  const HAUTS_ET_BAS = [2, -1, 3, -2, 0, 4, -3, 1, -1, 3, -4, 0, 2, -2, 1, -1, 3, -3];
  const ALLURES = { running: 2.8, trail: 2.3, cycling: 7.2, water: 2.2, mixed: 2.6 };
  function exemple(id, { sport = null, now = Date.now() } = {}) {
    const c = { n: 26, sport, debut: lundis(now, 26)[0], garde: registre() }, famille = sport ? familleDe(sport) : null, roule = famille === "pieds" || famille === "roues";
    const base = ALLURES[sport && S().profileOf(sport)] || (roule && enAllure(sport) ? 1.4 : 3.3), vite = (x) => arrondi(direVitesse(sport, base * x), 3), vitesse = roule ? { unite: uniteVitesse(sport), mieux: mieuxVitesse(sport) } : {};
    const suite = (n, v, depart = 0) => Array.from({ length: n }, (_, k) => v(k, HAUTS_ET_BAS[(k + depart) % HAUTS_ET_BAS.length])), fin = new Date(now).getTime();
    const dates = (n, v) => suite(n, (k, e) => ({ t: fin - Math.round((172 - (k * 168) / (n - 1)) * F().DAY), v: v(k, e) })), croix = (xs, x, y) => suite(xs.length, (k, e) => ({ x: xs[k] * x, y: Math.min(10, Math.max(1, y(xs[k], e))) }));
    const groupe = (vs) => ({ points: vs.map((v) => ({ v })), ...resumeDe(vs) }), une = (axe, liste) => ({ series: [{ cle: "maintenant", points: liste.map(([x, f]) => ({ x, v: vite(f) })) }], axe, ...vitesse });
    const DESSINS = {
      coeur: () => { const points = dates(18, (k, e) => vite(1 + 0.005 * k + 0.008 * e)); return { points, ...nuage(points, SEUILS.sorties), ...vitesse }; },
      efforts: () => une("minutes", [[1, 1.55], [5, 1.36], [10, 1.28], [20, 1.2], [30, 1.15], [60, 1.07], [90, 1.02]]),
      pente: () => une("pente", [[-8, 1.13], [-4, 1.12], [0, 1], [4, 0.82], [8, 0.65], [12, 0.52]]),
      muscles: () => ({ lignes: MUSCLES, totaux: [42, 18, 36, 30, 21, 15, 12, 0] }),
      cycle: () => { const [avant, apres] = [[0, 1], [6, 1.05]].map(([depart, f]) => groupe(suite(8, (_, e) => (roule ? vite(f * (1 + 0.012 * e)) : 6 + Math.sign(e) + (depart ? -1 : 0)), depart))); return { avant, apres, contre: "apres", mesure: roule ? "allure" : "ressenti", ...(roule ? vitesse : { unite: "/10", mieux: null }) }; },
      jours: () => ({ jours: [6, 22, 4, 18, 8, 15, 11].map((seances) => ({ prevues: 0, faites: 0, seances, minutes: seances * 50, ressenti: null })), colonnes: [], cases: [] }),
      sommeil: () => ({ points: croix([2, 3, 4, 3, 5, 1, 4, 2, 3, 4, 5, 3], 1, (x, e) => 7.5 - 0.5 * x + 0.5 * e), x: "sommeil", y: "ressenti" }),
      composer: () => ({ points: croix([30, 45, 60, 40, 75, 50, 90, 35, 60, 80, 45, 100, 55, 70], 1, (x, e) => Math.round(1.5 + x / 14 + 0.6 * e)), x: "duree", y: "ressenti", uniteX: "min", unite: "/10" }),
    };
    return { ...rendre(id, c, { etat: "exemple", forme: id === "composer" ? "nuage" : ANALYSES[id]?.forme, valeurs: id === "jours" ? { jour: 1, egaux: [1] } : {}, dessin: DESSINS[id]() }), exemple: true };
  }

  /** Les terrains notés sur les séances : de quoi filtrer une composition. */
  const terrains = (logs) => [...new Set((logs || []).map((l) => l.details?.extras?.surface || l.details?.extras?.terrain).filter((x) => typeof x === "string" && x.trim()))].slice(0, 20);

  const api = { VERSION, SANS_SANTE, SEUILS, PERIODES, FAMILLES, MUSCLES, ANALYSES, MESURES: Object.keys(MESURES), REGROUPEMENTS: Object.keys(REGROUPEMENTS), DUREES: Object.keys(DUREES), MAX, familleDe, pour, sports, analyser, exemple, aLire, croisement, composer, terrains, repere, enBref, evenement, cotation,
    disposition: { lire, ordre, trois, periodeDe, placer, choisirPeriode, garder, oublier, noterBilan, reunir }, calculs: { mediane, quantile, tendance, deuxGroupes, ensemble, cleJour, gradins, echelle, etiquette, sommet } };
  /** @type {any} */ (root).TitanLaboratoire = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
