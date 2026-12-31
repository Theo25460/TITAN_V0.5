/* TITAN · Ce que l'Accueil montre (HUMAN DESIGN III, lot L4) : une proposition pour aujourd'hui, la semaine en un chiffre, un objectif et
   ce qu'il lui manque, la nouvelle d'un ami. Module pur, partagé avec l'application. Il choisit ; les durées, les jours et les objectifs
   viennent de js/core/progress.js et de js/sport-insights.js, la semaine prévue de js/core/prevision.js. */
(function (root) {
  "use strict";
  const F = () => root.TitanFormat;
  const P = () => root.TitanProgress;
  const JOUR = 86400000, HABITUDE = 8 * 7;
  /** Dix jours sans séance : une reprise courte. Même seuil que js/core/progress.js (insights, « return »). */
  const ABSENCE = 10, REPRISE = 20;
  /** L'heure de la séance là où elle a été faite (js/training-store.js) : elle se compare aux jours et aux semaines du calendrier. */
  const heure = (l) => root.TitanTraining.at(l).getTime();
  /** Les séances qui comptent, la plus récente d'abord, chacune avec son heure `t` : elle se lit une fois par séance, jamais dans un tri ni
      dans une boucle (avec 5 000 séances, la relire pour chacune des 52 semaines figeait l'Accueil). */
  const lire = (logs, now) => P().activeLogs(logs || [], now).filter((l) => !root.SPORTS_CONFIG || root.SPORTS_CONFIG[l.sport]).map((log) => ({ log, t: heure(log) })).filter((s) => Number.isFinite(s.t)).sort((a, b) => b.t - a.t);

  /** Un écran pose ses quatre questions sur le même carnet au même instant : les quatre lisent alors la même liste. */
  const lus = new WeakMap();
  function carnet(logs, now) {
    if (!(now instanceof Date) || !logs) return lire(logs, now);
    const lu = lus.get(now);
    if (lu && lu.logs === logs && lu.nombre === logs.length && lu.t === now.getTime()) return lu.liste;
    const liste = lire(logs, now);
    lus.set(now, { logs, nombre: logs.length, t: now.getTime(), liste });
    return liste;
  }

  /* ---------- Aujourd'hui ---------- */
  const EN_ROUTE = ["recording", "paused", "ended"];
  /** Le sport le plus fréquent d'une liste triée, et sa dernière séance. À égalité, le plus récent. */
  function habituelle(liste) {
    const vus = new Map();
    for (const { log } of liste) { const v = vus.get(log.sport); if (v) v.n++; else vus.set(log.sport, { log, n: 1 }); }
    return [...vus.values()].sort((a, b) => b.n - a.n)[0] || null;
  }
  /** Un seul bloc, ou rien. semaine : TitanPrevision.semaine() de la semaine en cours. coach : les séances d'un coach acceptées pour
      aujourd'hui, et qui n'ont pas de ligne au planning.
      @returns {null | { etat: "premiere" } | { etat: "reprendre", quoi: string, statut: string, sport: string } | { etat: "prevue", prevue: any, absent?: boolean }
        | { etat: "coach", seance: { titre: string, sport: string, coach: string }, absent?: boolean } | { etat: "refaire", log: any } | { etat: "retour", sport: string, minutes: number }} */
  function aujourdhui({ logs = [], semaine = null, sortie = null, direct = null, brouillon = null, coach = [], now = new Date() } = {}) {
    if (sortie?.sport && EN_ROUTE.includes(sortie.status)) return { etat: "reprendre", quoi: "sortie", statut: sortie.status, sport: sortie.sport };
    if (direct?.sport) return { etat: "reprendre", quoi: "direct", statut: ["paused", "ended"].includes(direct.statut) ? direct.statut : "running", sport: direct.sport };
    if (brouillon?.sport) return { etat: "reprendre", quoi: "brouillon", statut: "", sport: brouillon.sport };
    const siennes = carnet(logs, now), ici = semaine?.jours?.find((j) => j.aujourdhui);
    // Une autre séance faite aujourd'hui est peut-être celle qui était prévue : le Planning le demande, l'Accueil n'insiste pas.
    // Une longue absence se dit aussi quand une séance est prévue : la reprise a le même mot d'accueil.
    const loin = siennes.length && F().daysSince(siennes[0].t, now) >= ABSENCE ? { absent: true } : {};
    const prevue = ici?.prevues.find((p) => p.etat === "aujourdhui" && !p.candidats?.length);
    if (prevue) return { etat: "prevue", prevue, ...loin };
    const cle = F().dateKey(now), bouge = siennes.length > 0 && root.TitanTraining.dayOf(siennes[0].log) === cle, seance = coach[0];
    if (seance && !bouge) return { etat: "coach", seance: { titre: seance.titre, sport: seance.sport, coach: seance.coach }, ...loin };
    if (!siennes.length) return { etat: "premiere" };
    if (bouge) return null;
    const recentes = siennes.filter((s) => new Date(now).getTime() - s.t <= HABITUDE * JOUR);
    if (F().daysSince(siennes[0].t, now) >= ABSENCE) return { etat: "retour", sport: (habituelle(recentes) || habituelle(siennes)).log.sport, minutes: REPRISE };
    const quantieme = new Date(now).getDay(), memeJour = habituelle(recentes.filter((s) => new Date(s.t).getDay() === quantieme));
    return { etat: "refaire", log: (memeJour?.n >= 2 ? memeJour : habituelle(recentes)).log };
  }

  /* ---------- La semaine ---------- */
  const minutesDe = (s) => P().minutesOf(s.log).minutes || 0;
  const JEUNE = 14;
  /** Le grand chiffre. Aucun zéro : sans séance cette semaine, il dit la cible ; dans les deux premières semaines du carnet, pas de cible,
      sauf si la personne l'a choisie. cible : null tant que rien n'est choisi, et aucun ratio ne se montre.
      @returns {{ etat: "vide" | "attente" | "cible" | "pause" | "jours", jours: number, cible: number | null, minutes: number }} */
  function tete(logs, { cible = 3, choisie = false, pauses = [], now = new Date() } = {}) {
    const siennes = carnet(logs, now), debut = F().weekStart(now).getTime(), semaine = siennes.filter((s) => s.t >= debut);
    const jours = P().activeDays(semaine.map((s) => s.log)).size, minutes = Math.round(semaine.reduce((n, s) => n + minutesDe(s), 0));
    if (!siennes.length) return { etat: "vide", jours: 0, cible: null, minutes: 0 };
    const jeune = cible === null || (!choisie && F().daysSince(siennes[siennes.length - 1].t, now) < JEUNE), pause = pauses.includes(F().dateKey(F().weekStart(now)));
    if (jours) return { etat: "jours", jours, cible: jeune || pause ? null : cible, minutes };
    return { etat: pause ? "pause" : jeune ? "attente" : "cible", jours: 0, cible: pause || jeune ? null : cible, minutes: 0 };
  }

  /** « 25 min de plus que d'habitude » : cette semaine jusqu'à maintenant, contre les mêmes jours des semaines d'avant ; sur un an quand
      l'année existe, sinon sur quatre semaines. Rien quand c'est moins, ou presque pareil : l'Accueil ne reproche rien. */
  function comparaison(logs, { now = new Date() } = {}) {
    const siennes = carnet(logs, now), lundi = F().weekStart(now), premiere = siennes.length ? siennes[siennes.length - 1].t : Infinity;
    const an = premiere <= F().addDays(lundi, -52 * 7).getTime(), n = an ? 52 : 4;
    if (premiere > F().addDays(lundi, -4 * 7 + 6).getTime()) return null;
    // Un seul passage : les séances vont de la plus récente à la plus ancienne, les semaines aussi.
    const semaines = Array.from({ length: n + 1 }, (_, k) => ({ debut: F().addDays(lundi, -k * 7).getTime(), fin: F().addDays(now, -k * 7).getTime(), minutes: 0 }));
    let k = 0;
    for (const s of siennes) {
      while (k <= n && s.t < semaines[k].debut) k++;
      if (k > n) break;
      if (s.t <= semaines[k].fin) semaines[k].minutes += minutesDe(s);
    }
    const plus = Math.round(semaines[0].minutes - semaines.slice(1).reduce((somme, x) => somme + x.minutes, 0) / n);
    return plus >= 5 ? { minutes: plus, sur: an ? "an" : "mois" } : null;
  }

  /** Les sommets de la crête : une somme de minutes par semaine, la dernière est celle en cours. */
  function sommets(logs, { now = new Date(), semaines = 12 } = {}) {
    const lundi = F().weekStart(now), debut = F().addDays(lundi, (1 - semaines) * 7).getTime(), sommes = new Map();
    for (const s of carnet(logs, now)) { if (s.t < debut) break; const k = F().dateKey(F().weekStart(s.t)); sommes.set(k, (sommes.get(k) || 0) + minutesDe(s)); }
    return Array.from({ length: semaines }, (_, i) => { const cle = F().dateKey(F().addDays(lundi, (i - semaines + 1) * 7)); return { lundi: cle, minutes: Math.round(sommes.get(cle) || 0) }; });
  }

  /* ---------- L'objectif ---------- */
  const rond = (v) => Math.round(v * 100) / 100;
  /** Ce qu'il reste, et combien de séances comme d'habitude : la moyenne des quatre dernières qui comptent pour lui.
      tenable : dire ce qu'il reste n'invite à rien de déraisonnable. Faux le dernier jour, et quand il faudrait plus d'une séance d'habitude, ou
      plus d'une séance, par jour ; sans habitude connue, plus de trois fois le rythme prévu au départ. L'écran dit alors seulement ce qui est fait. */
  function objectif(goal, logs, { now = new Date() } = {}) {
    const p = root.TitanInsights.goalProgress(goal, logs || [], new Date(now)), cible = Number(goal.target) || 1, valeur = rond(p.value);
    const fin = new Date(`${goal.end_date}T12:00:00`), midi = new Date(now); midi.setHours(12, 0, 0, 0);
    const jours = Math.max(0, Math.round((fin.getTime() - midi.getTime()) / JOUR) + 1), reste = rond(Math.max(0, cible - valeur));
    const etat = p.complete ? "atteint" : p.ended ? "fini" : p.upcoming ? "avenir" : "encours";
    const base = { etat, mesure: goal.metric, valeur, cible, part: rond(p.ratio), reste, jours, seances: null, tenable: true };
    if (etat !== "encours") return base;
    if (!["distance", "minutes"].includes(goal.metric)) return { ...base, tenable: jours > 1 && reste <= jours };
    const quatre = p.contributors.map((log) => ({ log, t: heure(log) })).sort((a, b) => b.t - a.t).slice(0, 4).map(({ log: l }) => (goal.metric === "distance" ? root.TitanTraining.distanceKm(l) : root.TitanTraining.duration(l)));
    const n = quatre.length < 2 ? 0 : Math.ceil(reste / (quatre.reduce((a, b) => a + b, 0) / quatre.length));
    const duree = Math.max(1, Math.round((fin.getTime() - new Date(`${goal.start_date}T12:00:00`).getTime()) / JOUR) + 1), tenable = jours > 1 && (n ? n <= jours : reste / jours <= (3 * cible) / duree);
    return { ...base, tenable, seances: tenable && n > 0 ? n : null };
  }
  const cle = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  /** Ce qui est fait, jour après jour (semaine après semaine au-delà de deux mois), face à une avance régulière. Demain n'a pas de valeur.
      rythme : « avance », « dedans » ou « apres », aux mêmes seuils que l'ancien écran (105 % et 85 % de l'avance régulière). */
  function cumul(goal, logs, { now = new Date() } = {}) {
    const p = root.TitanInsights.goalProgress(goal, logs || [], new Date(now)), cible = Number(goal.target) || 1;
    const debut = new Date(`${goal.start_date}T12:00:00`), fin = new Date(`${goal.end_date}T12:00:00`), total = Math.round((fin.getTime() - debut.getTime()) / JOUR) + 1, ici = cle(new Date(now));
    const parJour = new Map(), actifs = goal.metric === "days" ? P().activeDays(p.contributors) : null;
    for (const l of p.contributors) {
      const k = root.TitanTraining.dayOf(l);
      if (actifs && !actifs.has(k)) continue;
      const plus = goal.metric === "distance" ? root.TitanTraining.distanceKm(l) : goal.metric === "minutes" ? root.TitanTraining.duration(l) : 1;
      parJour.set(k, goal.metric === "days" ? 1 : (parJour.get(k) || 0) + plus);
    }
    const pas = total > 62 ? Math.max(7, Math.ceil(total / 62)) : 1, jours = [], valeurs = [], attendu = [];
    let somme = 0, ou = 0;
    for (let i = 0; i < total; i++) {
      const d = new Date(debut); d.setDate(d.getDate() + i);
      const k = cle(d);
      somme += parJour.get(k) || 0;
      if (k === ici) ou = i + 1;
      if (i % pas !== pas - 1 && i !== total - 1 && k !== ici) continue;
      jours.push(k); valeurs.push(k <= ici ? rond(somme) : null); attendu.push(rond((cible * (i + 1)) / total));
    }
    const aujourdhui = (cible * (ici > goal.end_date ? total : ou)) / total;
    return { jours, valeurs, attendu, aujourdhui, rythme: p.value >= aujourdhui * 1.05 ? "avance" : p.value >= aujourdhui * 0.85 ? "dedans" : "apres" };
  }
  /** Où mènent les séances déjà prévues avant l'échéance. Une séance sans la mesure de l'objectif ne compte pas : rien n'est supposé.
      Un objectif en jours ne compte pas deux fois un jour où une séance est déjà faite (logs).
      @returns {{ seances: number, valeur: number } | null} */
  function avecPrevues(goal, e, prevues, logs = []) {
    if (e.etat !== "encours") return null;
    const siennes = (prevues || []).filter((p) => ["aujourdhui", "avenir"].includes(p.etat) && p.jour <= goal.end_date && (!goal.sport || p.sport === goal.sport));
    const faits = e.mesure === "days" ? P().activeDays(root.TitanInsights.goalProgress(goal, logs || []).contributors) : new Set();
    const comptees = e.mesure === "days" ? siennes.filter((p) => !faits.has(p.jour)) : e.mesure === "distance" ? siennes.filter((p) => p.km) : e.mesure === "minutes" ? siennes.filter((p) => p.minutes) : siennes;
    if (!comptees.length) return null;
    const plus = e.mesure === "distance" ? comptees.reduce((n, p) => n + p.km, 0) : e.mesure === "minutes" ? comptees.reduce((n, p) => n + p.minutes, 0) : e.mesure === "days" ? new Set(comptees.map((p) => p.jour)).size : comptees.length;
    return { seances: comptees.length, valeur: rond(e.valeur + plus) };
  }
  /** Un seul : en cours, et dont l'échéance est la plus proche. @returns {{ objectif: any, etat: any } | null} */
  function prochainObjectif(goals, logs, { now = new Date() } = {}) {
    return (goals || []).filter((g) => g && !g.archived_at).map((g) => ({ objectif: g, etat: objectif(g, logs, { now }) })).filter((x) => x.etat.etat === "encours")
      .sort((a, b) => String(a.objectif.end_date).localeCompare(String(b.objectif.end_date)) || b.etat.part - a.etat.part)[0] || null;
  }

  /* ---------- Un ami ---------- */
  /** Le partage le plus récent des 48 dernières heures : ni le sien, ni un déjà félicité. */
  function ami(partages, { now = new Date() } = {}) {
    const depuis = new Date(now).getTime() - 48 * 3600000, quand = (m) => Date.parse(m.created_at);
    return (Array.isArray(partages) ? partages : []).filter((m) => m && !m.mine && !m.cheered && quand(m) >= depuis).sort((a, b) => quand(b) - quand(a))[0] || null;
  }

  /** Sur un ordinateur, la place d'en voir trois : les derniers partages d'une semaine, un par personne. */
  function amis(partages, { now = new Date(), max = 3 } = {}) {
    const depuis = new Date(now).getTime() - 7 * JOUR, quand = (m) => Date.parse(m.created_at), vus = new Set();
    return (Array.isArray(partages) ? partages : []).filter((m) => m && !m.mine && quand(m) >= depuis).sort((a, b) => quand(b) - quand(a)).filter((m) => { const qui = m.author?.id || m.author?.name || m.id; return !vus.has(qui) && vus.add(qui); }).slice(0, max);
  }

  /* ---------- Le jeu ---------- */
  /** Le personnage, les trouvailles et le hameau avancent ensemble : l'Accueil n'en montre qu'un. candidats : [{ id, neuf, part }] — neuf : gagné, pas
      encore regardé ; part : la part du chemin déjà faite vers la prochaine étape, de 0 à 1, ou null. Le plus avancé passe ; à moins de dix points d'écart,
      le moins vu récemment. Montrée trois jours actifs de suite, une ligne laisse la place. Le même jour, sans nouvelle séance, elle ne change pas.
      memoire, gardée par l'appareil : { id, n, actifs, vues } — la dernière ligne, ses jours actifs de suite, le compte des jours actifs, et le dernier jour de
      chacune. Rend { id, memoire }. */
  const PROCHE = 0.1, DE_SUITE = 3;
  function jeu(candidats, memoire, { jour, actifs }) {
    const m = memoire && typeof memoire === "object" ? memoire : {}, vues = Object.fromEntries(Object.entries(m.vues && typeof m.vues === "object" ? m.vues : {}).filter(([, v]) => typeof v === "string"));
    const quand = (c) => vues[c.id] || "", part = (c) => (c.neuf ? 1 : Number.isFinite(c.part) ? c.part : -1), n = Number.isInteger(m.n) ? m.n : 0, la = candidats.find((c) => c.id === m.id);
    if (la && quand(la) === jour && m.actifs === actifs) return { id: la.id, memoire: m };
    const autres = candidats.filter((c) => c !== la), liste = la && n >= DE_SUITE && autres.length ? autres : candidats, max = Math.max(...liste.map(part));
    const id = liste.filter((c) => max - part(c) < PROCHE - 1e-9).reduce((a, c) => (!a || quand(c) < quand(a) ? c : a), null)?.id || null;
    return { id, memoire: id ? { id, n: id !== m.id ? 1 : n + (actifs !== m.actifs ? 1 : 0), actifs, vues: { ...vues, [id]: jour } } : m };
  }

  const api = { jeu, aujourdhui, tete, comparaison, sommets, objectif, cumul, avecPrevues, prochainObjectif, ami, amis };
  root.TitanAccueil = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
