/* TITAN · Le coach va plus vite (F9). « Reprendre sa semaine » : les séances qu'un coach a proposées une semaine, sept jours plus tard, chacune
   modifiable, et jamais deux fois. « Écrire à partir du bilan » : trois faits au plus, déjà comptés par l'écran. Ce fichier ne connaît ni texte,
   ni écran, ni serveur : il ne donne aucun avis. Les jours et les semaines sont ceux de la personne qui lit.
   L'application mobile lit une copie exacte de ce fichier (mobile/scripts/sync-web-core.mjs). */
(function (root) {
  "use strict";
  const F = () => root.TitanFormat, T = () => root.TitanCoachTableau;
  const liste = (v) => (Array.isArray(v) ? v : []);
  const PAGE = 100, PAGES = 6; // le serveur garde au plus 500 propositions par suivi
  const plus = (jour, n) => F().dateKey(F().addDays(T().midi(jour), n));

  /** Les deux semaines que l'on peut reprendre : la finie, sur celle qui commence ; celle en cours, sur la suivante. */
  function semaines(now = new Date()) {
    const lundi = F().dateKey(F().weekStart(now));
    return { passee: { du: plus(lundi, -7), au: plus(lundi, -1) }, cette: { du: lundi, au: plus(lundi, 6) } };
  }
  const dans = (rows, s) => liste(rows).filter((t) => t?.planned_date >= s.du && t.planned_date <= s.au && t.status !== "cancelled");
  /** Celle que l'on montre d'abord : la finie du lundi au mardi, puis celle en cours ; l'autre si la première est vide ; "" s'il n'y a rien. */
  function choisir(rows, now = new Date()) {
    const s = semaines(now), ordre = T().passee(now) ? ["passee", "cette"] : ["cette", "passee"];
    return ordre.find((k) => dans(rows, s[k]).length) || "";
  }
  /** Une séance dont le jour est déjà passé peut partir, mais seulement si le coach le veut. */
  const passe = (s, now = new Date()) => s.planned_date < F().dateKey(now);
  /** Les séances de cette semaine-là, sept jours plus tard. Une séance refusée est montrée sans être choisie. */
  function reprendre(rows, semaine, now = new Date()) {
    const s = semaines(now)[semaine];
    if (!s) return [];
    return dans(rows, s).map((t) => ({ id: String(t.id), title: String(t.title || "").trim(), sport: t.sport, planned_date: plus(t.planned_date, 7), instructions: t.instructions || "", venue: t.planned_date, refusee: t.status === "declined", deja: false }))
      .map((x) => ({ ...x, choisie: !x.refusee && !passe(x, now) }))
      .sort((a, b) => a.planned_date.localeCompare(b.planned_date) || a.title.localeCompare(b.title, "fr"));
  }

  const cle = (s) => JSON.stringify([String(s?.title || "").trim(), s?.sport || "", s?.planned_date || ""]);
  /** Ce que le serveur a déjà : même titre, même sport, même jour, une proposition pour une séance. Une annulée ne compte pas ; une refusée
      compte, elle ne repart pas toute seule. Ce qui est parti reste parti, même si le serveur ne le montre plus. */
  function pointer(seances, rows) {
    const la = new Map();
    for (const t of liste(rows)) if (t?.status !== "cancelled") la.set(cle(t), (la.get(cle(t)) || 0) + 1);
    const prend = (s) => { const n = la.get(cle(s)) || 0; if (n) la.set(cle(s), n - 1); return n > 0; };
    const parties = new Set(seances.filter((s) => s.deja).map((s) => { prend(s); return s.id; }));
    return seances.map((s) => (parties.has(s.id) ? s : { ...s, deja: prend(s) }));
  }
  const restantes = (seances) => liste(seances).filter((s) => s.choisie && !s.deja);
  /** Changer une séance la choisit, sauf si l'on vient justement de la retirer. */
  const changer = (seances, id, quoi) => seances.map((s) => (s.id === id ? { ...s, choisie: true, ...quoi, title: String(quoi.title ?? s.title).trim() } : s));

  /** L'envoi. Le serveur ne reconnaît pas une proposition envoyée deux fois : on relit donc toujours ce qu'il a avant d'envoyer, et seules les
      séances qui manquent partent, l'une après l'autre. Après une coupure, recommencer est sans danger : la relecture attend la fin d'un envoi
      encore en cours chez lui (il garde le suivi pendant qu'il écrit), puis retrouve la séance arrivée sans réponse. */
  async function envoyer(seances, { relire, assigner }) {
    let l = seances, parties = 0;
    try {
      l = pointer(l, await relire());
      for (const s of restantes(l)) {
        await assigner({ title: s.title, sport: s.sport, planned_date: s.planned_date, instructions: s.instructions });
        l = l.map((x) => (x.id === s.id ? { ...x, deja: true } : x)); parties++;
      }
      return { liste: l, parties, erreur: null };
    } catch (erreur) { return { liste: l, parties, erreur }; }
  }
  /** Un message dont la réponse s'est perdue est-il arrivé ? Oui si la conversation, relue, a un message à moi qui dit les mêmes mots et que l'on ne
      connaissait pas avant l'essai. essai : { dit, le, sus } ; dix minutes de marge pour deux horloges qui ne sont pas d'accord. Le serveur retire les
      signes invisibles (tabulations comprises, fins de ligne gardées) : on compare sans eux. */
  const net = (v) => [...String(v || "")].filter((c) => c === "\n" || (c >= " " && c !== "\u007f")).join("").trim();
  const dejaParti = (essai, rows) => liste(rows).some((m) => m?.mine && net(m.body) === net(essai.dit) && !essai.sus.includes(m.id) && Date.parse(m.at) > essai.le - 600000);
  /** Tout ce qu'un suivi a, page après page. page(depart) : une lecture du serveur, { total, rows }. */
  async function toutes(page, pages = PAGES) {
    const rows = [];
    for (let i = 0; i < pages; i++) {
      const r = await page(i * PAGE), vues = liste(r?.rows);
      rows.push(...vues);
      if (!vues.length || rows.length >= Number(r?.total || 0)) break;
    }
    return rows;
  }

  /** L'effort noté, de 1 à 10. Le serveur ne le donne que si le sportif le partage. */
  function effort(l) { const n = Number(l?.details?.bio?.rpe); return l?.details?.bio?.rpe != null && Number.isFinite(n) && n >= 1 && n <= 10 ? n : null; }
  /** Trois faits au plus, dans cet ordre : les séances, le prévu, l'effort s'il est partagé, la dernière séance, les jours actifs. Un fait que l'on
      ne connaît pas (null) n'est pas dit. rows : toutes les séances de la période ; seances, minutes, sansDuree, faites, sur : ce que l'écran affiche. */
  function faits({ rows = [], seances = null, minutes = null, sansDuree = 0, faites = null, sur = null, jours = null } = {}) {
    const l = liste(rows), notees = Math.max(0, seances - (sansDuree || 0)), notes = l.map(effort).filter((n) => n !== null);
    const derniere = l.reduce((a, b) => (!a || Date.parse(b.date) > Date.parse(a.date) ? b : a), null);
    const actifs = jours ?? new Set(l.map((x) => F().dateKey(root.TitanTraining.at(x)))).size;
    return [
      seances === null ? null : { quoi: "seances", n: seances, minutes: notees && minutes ? minutes : null, notees },
      sur ? { quoi: "prevu", faites: faites || 0, sur } : null,
      notes.length ? { quoi: "effort", moyenne: Math.round(notes.reduce((a, b) => a + b, 0) / notes.length * 10) / 10, n: notes.length, de: l.length } : null,
      derniere ? { quoi: "derniere", seance: derniere } : null,
      seances && actifs ? { quoi: "jours", n: actifs } : null,
    ].filter(Boolean).slice(0, 3);
  }

  const api = { semaines, choisir, passe, reprendre, pointer, restantes, changer, envoyer, dejaParti, toutes, effort, faits };
  root.TitanCoachReprise = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window === "undefined" ? globalThis : window);
