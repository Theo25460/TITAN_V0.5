/* TITAN · Proposer un programme (HUMAN DESIGN III, lot L4 : PLA-04, PLA-05). Un sport, une date, un nombre de fois par semaine : le reste
   se déduit de la semaine habituelle et du carnet. Ce fichier choisit les jours et les durées de départ ; js/core/training-block.js
   garde ses modèles et ses règles, et c'est lui qui écrit. Rien ici ne touche une séance faite. */
(function (root) {
  "use strict";
  const W = () => root.TitanWeekPlan, TB = () => root.TitanTrainingBlock, S = () => root.TitanSports;
  const echec = (code) => { throw new Error(`PROGRAMME_${code}`); };
  const connu = (id) => Boolean(id && (root.SPORTS_CONFIG ? root.SPORTS_CONFIG[id] : true));
  const JOUR = /^\d{4}-\d{2}-\d{2}$/, a5 = (n) => Math.round(n / 5) * 5, entre = (n, a, b) => Math.min(b, Math.max(a, n));
  const milieu = (liste) => (liste.length ? [...liste].sort((a, b) => a - b)[Math.floor(liste.length / 2)] : 0);
  const RECENT = 84; // douze semaines : ce que la personne fait en ce moment

  /** « Progresser » n'a de sens que pour un sport d'endurance qui se compte en distance. */
  const unite = (sport) => root.SPORTS_CONFIG?.[sport]?.unit, endurance = (sport) => S().familyOf(sport) === "endurance" && ["km", "m"].includes(unite(sport));
  /** En piscine ou au stade, une « sortie longue » est une séance longue. */
  const nommer = (semaine, sport) => (unite(sport) === "km" ? semaine : { ...semaine, days: semaine.days.map((d) => (d ? { ...d, note: d.note.replace(/^Sortie/, "Séance") } : null)) });
  const rythmes = (sport) => (endurance(sport) ? ["endurance", "routine", "reprise"] : ["routine", "reprise"]);
  const autres = (schedule, sport) => W().typeDays(schedule).map((d) => (d && d.sport !== sport ? d : null));
  /** Un autre sport garde son jour : il reste autant de fois que de jours libres. */
  const foisPossibles = (schedule, sport) => autres(schedule, sport).filter((d) => !d).length;

  /** Les séances récentes de ce sport : leurs durées connues, et la part des semaines où chaque jour de la semaine a servi. */
  function habitudes(logs, sport, today) {
    const debut = W().addDays(today, -RECENT), siennes = (logs || []).filter((l) => l?.sport === sport && W().counted(l)).map((l) => ({ l, jour: W().sessionDay(l) })).filter((x) => x.jour && x.jour <= today);
    const minutes = (liste) => liste.map((x) => root.TitanProgress.minutesOf(x.l)).filter((m) => m.minutes && !m.estimated).map((m) => m.minutes);
    const recentes = siennes.filter((x) => x.jour >= debut), dernieres = [...siennes].sort((a, b) => b.jour.localeCompare(a.jour)).slice(0, 8);
    const semaines = [0, 1, 2, 3, 4, 5, 6].map((i) => new Set(recentes.filter((x) => W().dayIndex(x.jour) === i).map((x) => W().weekOf(x.jour))).size), plus = Math.max(1, ...semaines);
    return { duree: milieu(minutes(dernieres)), longue: Math.max(0, ...minutes(recentes)), parts: semaines.map((n) => n / plus) };
  }

  // À égalité : une séance de semaine en soirée, une autre le week-end.
  const PREFERE = [0.1, 0.3, 0.2, 0.3, 0.1, 0.3, 0.35];
  /** Les jours du sport : ceux de la semaine habituelle, puis ceux du carnet, puis des jours espacés ; jamais celui d'un autre sport. */
  function choisirJours(schedule, sport, fois, parts, weekend) {
    const pris = autres(schedule, sport), deja = W().typeDays(schedule).map((d) => d?.sport === sport);
    let meilleur = null;
    for (let masque = 1; masque < 128; masque++) {
      const jours = [0, 1, 2, 3, 4, 5, 6].filter((i) => masque & (1 << i));
      if (jours.length !== fois || jours.some((i) => pris[i])) continue;
      const ecarts = jours.map((j, k) => (k + 1 < jours.length ? jours[k + 1] - j : jours[0] + 7 - j));
      const note = jours.reduce((n, i) => n + (deja[i] ? 100 : 0) + parts[i] * 12 + PREFERE[i], 0) - ecarts.reduce((n, e) => n + (e - 7 / fois) ** 2, 0) * 3 + (weekend && jours.some((i) => i > 4) ? 4 : 0);
      if (!meilleur || note > meilleur.note) meilleur = { jours, note };
    }
    return meilleur?.jours || [];
  }

  /** Le premier lundi possible : aujourd'hui si la semaine commence et reste libre, sinon lundi prochain ; après un programme déjà là. */
  function depart(schedule, date, today) {
    const courant = W().weekOf(today), dernier = W().weekOf(date);
    let lundi = TB().firstOpen(schedule, today), apres = "";
    if (lundi === courant && W().dayIndex(today) > 0) lundi = W().addDays(courant, 7);
    if (W().daysBetween(lundi, dernier) / 7 + 1 < TB().MIN_WEEKS) echec("DATE_PROCHE");
    const loin = W().addDays(dernier, -7 * (TB().MAX_WEEKS - 1));
    if (loin > lundi) lundi = loin;
    const fin = W().addDays(dernier, 6), suivants = TB().list(schedule, [], { today }).filter((b) => b.state !== "removed" && b.end >= lundi && b.start <= fin).sort((a, b) => a.start.localeCompare(b.start));
    for (const b of suivants) if (b.end >= lundi) { lundi = W().addDays(b.end, 1); apres = b.title; }
    if (W().daysBetween(lundi, dernier) / 7 + 1 < TB().MIN_WEEKS) echec("OCCUPE");
    return { lundi, apres, semaines: W().daysBetween(lundi, dernier) / 7 + 1 };
  }

  /** @param {{ sport: string, date: string, fois: number, rythme?: string, longue?: number, titre?: string, but?: null | { metric: string, target: number } }} r
      @returns ce que js/core/training-block.js sait créer (input), et ce que l'écran en dit. */
  function proposer({ sport, date, fois, rythme = "", longue = 0, titre = "", but = null }, { schedule = {}, logs = [], today }) {
    if (!connu(sport)) echec("SPORT");
    if (!JOUR.test(date || "")) echec("DATE");
    const { lundi, apres, semaines } = depart(schedule, date, today);
    const modele = rythmes(sport).includes(rythme) ? rythme : rythmes(sport)[0], h = habitudes(logs, sport, today);
    const n = entre(Math.round(Number(fois)) || 1, 1, Math.max(1, foisPossibles(schedule, sport)));
    const jours = choisirJours(schedule, sport, n, h.parts, modele === "endurance"), duree = a5(h.duree) || 45, habituels = W().typeDays(schedule);
    // La semaine de départ : les autres sports tels quels, celui-ci sur ses jours, à sa durée d'habitude.
    const type = autres(schedule, sport).map((d, i) => d || (jours.includes(i) ? { sport, minutes: habituels[i]?.minutes || duree, note: "" } : null));
    const chiffre = but && Number(but.target) > 0 ? { metric: but.metric, target: Number(but.target) } : null;
    const plusLongue = modele !== "endurance" ? null : Number(longue) > 0 ? entre(a5(Number(longue)), 30, 600) : entre(a5((h.longue || duree) * 1.25), 60, 360);
    const finSemaine = jours.filter((i) => i > 4), longJour = finSemaine.sort((a, b) => h.parts[b] - h.parts[a])[0] ?? jours[jours.length - 1];
    const loin = (i) => Math.min((i - longJour + 7) % 7, (longJour - i + 7) % 7), court = jours.filter((i) => i !== longJour).sort((a, b) => loin(b) - loin(a))[0] ?? longJour;
    const semainesProposees = TB().draft(modele, { type, sport, weeks: semaines, peak: plusLongue || undefined, longDay: longJour, midDay: court }).map((s) => nommer(s, sport));
    const nom = String(titre || "").trim().slice(0, 80);
    const goal = nom ? { title: nom, date, ...(chiffre ? { kind: "measure", sport, ...chiffre } : { kind: "declared" }) } : null;
    // Deux étapes sur le chemin d'une distance ou d'une durée ; le reste s'ajoute sur la page du programme.
    const milestones = goal && chiffre ? TB().suggest(modele, { weeks: semaines, sport, goal, type }).filter((m) => m.kind === "measure" && m.sport === sport && m.metric === chiffre.metric) : [];
    return {
      input: { title: nom, intent: "", template: modele, sports: [sport], start: lundi, weeks: semainesProposees, goal: goal || { title: "", date }, milestones },
      fois: n, jours, rythme: modele, longue: plusLongue, apres, fin: W().addDays(lundi, 7 * semaines - 1),
      minutes: semainesProposees.map((s) => s.days.reduce((t, d) => t + (d?.sport === sport ? d.minutes || 0 : 0), 0)),
    };
  }

  /** Trois programmes prêts à l'emploi : préparer, tenir, reprendre ; dans les sports que la personne fait. */
  function modeles({ logs = [], favoris = [], schedule = {}, today }) {
    const compte = new Map();
    for (const l of logs || []) if (connu(l?.sport)) compte.set(l.sport, (compte.get(l.sport) || 0) + 1);
    const siens = [...[...compte.entries()].sort((a, b) => b[1] - a[1]).map(([s]) => s), ...(favoris || []).filter(connu)], premier = siens[0] || "running", long = siens.find(endurance) || "running";
    const lundi = W().dayIndex(today) === 0 ? today : W().addDays(W().weekOf(today), 7), fin = (n) => W().addDays(lundi, 7 * n - 1), fois = (s, n) => entre(n, 1, Math.max(1, foisPossibles(schedule, s)));
    return [{ rythme: "endurance", sport: long, semaines: 6, fois: fois(long, 3) }, { rythme: "routine", sport: premier, semaines: 6, fois: fois(premier, 3) }, { rythme: "reprise", sport: premier, semaines: 4, fois: fois(premier, 2) }].map((m) => ({ ...m, date: fin(m.semaines) }));
  }

  const api = { rythmes, foisPossibles, proposer, modeles };
  root.TitanProgrammes = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
