/* TITAN · « À traiter » (mission N9). Une ligne du serveur par sportif (titan_coach_board_v1) ; ici, qui attend le coach, pour quelle raison, et
   d'où elle vient. Une raison est un fait compté dans ce que le sportif partage : jamais une note globale, jamais un avis de santé, et l'effort
   ressenti n'y entre pas. Aucun texte, aucun appel, aucun droit. Les jours et les semaines sont ceux de la personne qui lit.
   L'application mobile lit une copie exacte de ce fichier (mobile/scripts/sync-web-core.mjs). */
(function (root) {
  "use strict";
  const F = () => root.TitanFormat, T = () => root.TitanCoachTableau;
  const liste = (v) => (Array.isArray(v) ? v : []);
  const nombre = (v) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Number(v) : 0);
  /** Quatre semaines font une habitude ; trois suffisent si le partage a commencé entre-temps, et deux au moins ont une séance. */
  const SEMAINES = 4, ASSEZ = 3, ACTIVES = 2;
  /** Un fait devient une raison : deux séances manquées en sept jours, la moitié de temps en plus et au moins une heure, un suivi de sept jours. */
  const MANQUEES = 2, RECENT = 7, PLUS = 1.5, MINUTES = 60, PLAN = 14, CLE = 8;
  const plus = (jour, n) => F().dateKey(F().addDays(T().midi(jour), n));
  /** Le lundi de la semaine montrée : la semaine finie jusqu'au mardi soir, comme le reste de l'espace. */
  const lundi = (now) => F().addDays(F().weekStart(now), T().passee(now) ? -7 : 0);

  /** Les minuits, dans l'heure de la personne : le serveur range chaque séance entre deux d'entre eux. */
  function bornes(now = new Date()) {
    const debut = F().addDays(lundi(now), -7 * SEMAINES), fin = F().addDays(F().startOfDay(now), 1), dits = [];
    for (let d = debut; d <= fin; d = F().addDays(d, 1)) dits.push(new Date(d).toISOString());
    return dits;
  }

  /** Un nom affiché est un texte libre. Le prénom n'est sûr que s'il ressemble à « Prénom Nom », en lettres ; sinon, on ne l'invente pas. */
  const MOTS = new Set(["agent", "athlète", "athlete", "captain", "capitaine", "club", "coach", "dark", "docteur", "équipe", "equipe", "king", "la", "lady", "le", "les", "lord", "madame", "mister", "mon", "monsieur", "mr", "mme", "papa", "maman", "queen", "saint", "super", "team", "the", "titan"]);
  function prenom(nom) {
    const m = /^(\p{Lu}\p{Ll}+(?:-\p{Lu}\p{Ll}+)*) (?:\p{Lu}[\p{L}'’-]*\.?)(?: \p{Lu}[\p{L}'’-]*\.?)?$/u.exec(String(nom || "").trim().replace(/\s+/g, " "));
    return m && !MOTS.has(m[1].toLowerCase()) ? m[1] : "";
  }

  /** Comment l'appeler dans un message : son prénom s'il est sûr, sinon le nom qu'il a choisi. */
  const appeler = (nom) => prenom(nom) || String(nom || "").trim();

  /** ligne : { days: [[rang, sport, séances, minutes, sans durée]], last, planned, until, unread: { n, at }, seen }. decision : la
      séance dont le sportif veut parler (suivi des séances proposées). */
  function lire({ lien, ligne, now = new Date(), decision = null }) {
    const lu = Boolean(ligne) && typeof ligne === "object" && Array.isArray(ligne.days) && (ligne.last === null || typeof ligne.last?.date === "string");
    const x = { lien, lu, jours: [], semaine: null, habitude: null, repere: null, depasse: false, derniere: null, silence: null, nonLus: 0, raisons: [] };
    if (!lu || lien?.paused) return x;
    const premier = F().addDays(lundi(now), -7 * SEMAINES), today = F().dateKey(now), du = F().dateKey(lundi(now));
    const faits = ligne.days.filter(Array.isArray).map(([rang, sport, n, minutes, sans]) => ({ jour: F().dateKey(F().addDays(premier, Number(rang) - 1)), sport: String(sport || ""), n: nombre(n), minutes: nombre(minutes), sans: nombre(sans) }));
    // « Je l'ai faite », dit le sportif : la séance est faite, que son journal la montre ou non.
    const planned = liste(ligne.planned).filter((t) => t?.planned_date).map((t) => (t.declared && t.status === "accepted" ? { ...t, status: "completed" } : t)), tient = (t) => t.status === "accepted" || t.status === "completed", ouverte = (t) => t.status === "accepted" || t.status === "proposed";
    const somme = (de, a) => faits.filter((f) => f.jour >= de && f.jour <= a).reduce((s, f) => ({ minutes: s.minutes + f.minutes, seances: s.seances + f.n, sansDuree: s.sansDuree + f.sans }), { minutes: 0, seances: 0, sansDuree: 0 });

    x.derniere = ligne.last && { date: ligne.last.date, sport: ligne.last.sport, val: ligne.last.val, unit: ligne.last.unit, details: ligne.last.duration == null ? {} : { duration: ligne.last.duration } };
    x.silence = F().daysSince(x.derniere ? x.derniere.date : lien.accepted_at, now);
    x.semaine = somme(du, plus(du, 6));
    x.nonLus = nombre(ligne.unread?.n);
    /** Un sport hors du partage n'arrive jamais ici : son absence ne prouve rien. Une séance notée la veille ou le lendemain compte, une fois. */
    const libres = new Map(), prendre = (sport, jour) => { const k = `${sport} ${jour}`, n = libres.get(k) || 0; if (n) libres.set(k, n - 1); return n > 0; };
    for (const f of faits) libres.set(`${f.sport} ${f.jour}`, (libres.get(`${f.sport} ${f.jour}`) || 0) + f.n);
    const passees = planned.filter((t) => t.planned_date < today).sort((a, b) => a.planned_date.localeCompare(b.planned_date));
    for (const t of passees) if (t.status === "completed") prendre(t.sport, t.planned_date);
    const sues = passees.filter((t) => t.status === "accepted" && t.planned_date >= String(lien.since_date || "") && (!lien.sport || lien.sport === t.sport));
    const absentes = [0, -1, 1].reduce((reste, n) => reste.filter((t) => !prendre(t.sport, plus(t.planned_date, n))), sues), manquee = (t) => absentes.includes(t);
    x.jours = Array.from({ length: 7 }, (_, i) => plus(du, i)).map((jour) => {
      const la = faits.filter((f) => f.jour === jour), siennes = planned.filter((t) => t.planned_date === jour);
      return { jour, minutes: la.reduce((n, f) => n + f.minutes, 0), etat: la.length || siennes.some((t) => t.status === "completed") ? "fait" : siennes.some(manquee) ? "manque" : jour >= today && siennes.some(ouverte) ? "prevu" : "" };
    });
    x.prevues = planned.filter((t) => tient(t) && t.planned_date >= du && t.planned_date <= plus(du, 6)).length;
    // L'habitude : les semaines entières, dans le partage, avant celle qui est montrée. Sans durée, une séance ferait croire à moins de temps.
    const semaines = Array.from({ length: SEMAINES }, (_, i) => plus(du, -7 * (i + 1))).filter((d) => d >= String(lien.since_date || "")).map((d) => somme(d, plus(d, 6)));
    const tout = semaines.reduce((s, w) => ({ minutes: s.minutes + w.minutes, seances: s.seances + w.seances, sans: s.sans + w.sansDuree }), { minutes: 0, seances: 0, sans: 0 });
    if (semaines.length >= ASSEZ && semaines.filter((w) => w.seances).length >= ACTIVES && tout.sans * 4 <= tout.seances) x.habitude = Math.round(tout.minutes / semaines.length);
    // Un jeudi ne se compare pas à une semaine entière : le repère s'arrête au même jour. Aujourd'hui n'y entre que s'il a déjà une séance.
    if (x.habitude !== null) {
      const entiere = T().passee(now), n = entiere ? 7 : (now.getDay() + 6) % 7 + (faits.some((f) => f.jour === today) ? 1 : 0);
      const debuts = Array.from({ length: semaines.length }, (_, i) => plus(du, -7 * (i + 1)));
      x.repere = { minutes: entiere || n === 7 ? x.habitude : n ? Math.round(debuts.reduce((s, d) => s + somme(d, plus(d, n - 1)).minutes, 0) / debuts.length) : 0, entiere: entiere || n === 7 };
    }

    /* ---------- Les raisons, de la plus pressante à la moins pressante ---------- */
    const vues = new Set(liste(ligne.seen)), dire = (quoi, geste, repere, fait) => { const cle = repere ? `${quoi}:${repere}` : ""; if (!cle || !vues.has(cle)) x.raisons.push({ quoi, geste, cle, ...fait }); };
    if (x.nonLus) dire("message", "repondre", "", { n: x.nonLus, at: ligne.unread.at || null });
    if (decision) dire("decision", "decision", "", { id: decision.id || "", seance: decision.title || "" });
    const refus = planned.filter((t) => t.status === "declined" && t.planned_date >= plus(today, -RECENT + 1) && !planned.some((a) => ouverte(a) && a.planned_date === t.planned_date || a.status === "completed" && a.planned_date === t.planned_date)).sort((a, b) => a.planned_date.localeCompare(b.planned_date));
    if (refus.length) dire("refus", "proposer", [...new Set(refus.map((t) => t.planned_date))].slice(-CLE).join(","), { n: refus.length, seance: refus[0].title, jour: refus[0].planned_date });
    const manquees = planned.filter((t) => t.planned_date >= plus(today, -RECENT) && manquee(t)).map((t) => t.planned_date).sort();
    if (manquees.length >= MANQUEES) dire("manquees", "nouvelles", manquees.at(-1), { n: manquees.length, jours: manquees });
    // Une même absence ne se dit qu'une fois : sans trace de ses séances, ou sans séance du tout.
    else if (x.silence !== null && x.silence >= T().SILENCE) dire("silence", "nouvelles", x.derniere ? F().dateKey(new Date(x.derniere.date)) : "jamais", { n: x.silence, derniere: x.derniere?.date || null });
    // Toujours face à une semaine entière : avant dimanche, le signal ne part que si elle est déjà dépassée.
    x.depasse = x.habitude !== null && x.semaine.minutes >= x.habitude * PLUS && x.semaine.minutes - x.habitude >= MINUTES;
    if (x.depasse) dire("charge", "ecrire", du, { minutes: x.semaine.minutes, habitude: x.habitude });
    const suivait = planned.filter((t) => tient(t) && t.planned_date <= today && t.planned_date >= plus(today, -PLAN)), jusque = [ligne.until, ...planned.filter(ouverte).map((t) => t.planned_date)].filter((j) => typeof j === "string" && j >= today).sort().at(-1) || null;
    if (!refus.length && suivait.length && (!jusque || jusque <= plus(today, 1))) { const jour = jusque || suivait.map((t) => t.planned_date).sort().at(-1); dire("fin", "proposer", jour, { jour }); }
    if (!planned.length && !jusque && F().daysSince(lien.accepted_at, now) <= RECENT) dire("nouveau", "proposer", String(lien.id), { depuis: lien.accepted_at });
    return x;
  }

  const RANG = { message: 0, decision: 1, refus: 2, manquees: 3, silence: 4, charge: 5, fin: 6, nouveau: 7 };
  /** Dans une même raison : le message le plus ancien, le refus le plus proche, le silence le plus long. */
  const presse = (r) => (r.quoi === "message" ? Date.parse(r.at) || 0 : r.quoi === "refus" || r.quoi === "fin" ? Date.parse(r.jour) : r.quoi === "charge" ? -(r.minutes - r.habitude) : -(r.n || 0));
  const nom = (x) => String(x.lien?.athlete_name || "");
  const parNom = (a, b) => nom(a).localeCompare(nom(b), "fr") || String(a.lien?.id).localeCompare(String(b.lien?.id));
  /** Ce que le coach peut lire seul, d'un toucher. « Plus rien de prévu » et « nouveau suivi » appellent le même geste. */
  const SORTES = { message: ["message"], decision: ["decision"], refus: ["refus"], manquees: ["manquees"], silence: ["silence"], charge: ["charge"], proposer: ["fin", "nouveau"] };
  const premiere = (x, sorte = "") => x.raisons.find((r) => !sorte || SORTES[sorte]?.includes(r.quoi)) || null;
  const ordonner = (l) => l.sort((a, b) => RANG[a.raison.quoi] - RANG[b.raison.quoi] || presse(a.raison) - presse(b.raison) || parNom(a, b));
  const comparer = (a, b) => RANG[a.raisons[0].quoi] - RANG[b.raisons[0].quoi] || presse(a.raisons[0]) - presse(b.raisons[0]) || parNom(a, b);
  /** Une personne, une raison. Le reste se lit sur sa page. sorte : seulement les personnes qui ont cette raison, même derrière une autre. */
  const traiter = (lus, sorte = "") => ordonner(liste(lus).filter((x) => !x.lien?.paused).map((x) => ({ ...x, raison: premiere(x, sorte) })).filter((x) => x.raison));
  /** [[sorte, combien de personnes]], de la plus pressante à la moins pressante. */
  const compter = (lus) => Object.keys(SORTES).map((sorte) => [sorte, traiter(lus, sorte).length]).filter(([, n]) => n);
  /** Tout le monde : d'abord qui attend, dans le même ordre ; puis la dernière séance la plus ancienne ; la pause ferme la liste. */
  function ranger(lus) {
    const tous = liste(lus), attend = (x) => !x.lien?.paused && x.raisons.length > 0;
    return [...tous].sort((a, b) => Number(Boolean(a.lien?.paused)) - Number(Boolean(b.lien?.paused)) || Number(attend(b)) - Number(attend(a)) || (attend(a) && attend(b) ? comparer(a, b) : (b.silence ?? -1) - (a.silence ?? -1) || parNom(a, b)));
  }

  const api = { SEMAINES, bornes, lire, traiter, compter, ranger, lundi, prenom, appeler };
  root.TitanCoachTraiter = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window === "undefined" ? globalThis : window);
