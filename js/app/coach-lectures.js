/* TITAN · Les lectures du coaching (HUMAN DESIGN III, lot L8). Ce que le serveur a donné pour chaque suivi, gardé en mémoire tant que
   l'écran est ouvert : une vue redessinée ne relit rien. Tout part au changement de compte, à l'arrêt du suivi et quand le sportif
   change son partage. Aucune séance partagée n'est écrite sur l'appareil. */
(root => (root.TitanCoachModules ||= []).push((C) => {
  "use strict";
  const { F } = C;
  const TB = root.TitanCoachTableau;
  const PARALLELES = 3, PAGES = 3, PREMIERS = 5;
  let suivis = new Map();
  /** Ce qui est su de tous les sportifs à la fois : messages non lus, séances prévues, date de la dernière séance. null : pas lu ; false : la
      lecture a échoué. */
  const neuf = () => ({ nonLus: null, prevus: null, dernieres: null, ouverts: PREMIERS });
  let ensemble = neuf();
  /** Un serveur sans titan_coach_last_sessions_v1 le dit une fois : le tableau garde l'ordre d'avant et ne redemande pas. */
  let sansDernieres = false;
  const vide = () => ({ taches: null, messages: null, points: null, semaines: null, periode: null, suivi: null, retours: null, pannes: {}, tout: false, depuis: "" });
  /** @param {{ id: string }} l */
  const de = (l) => { if (!suivis.has(l.id)) suivis.set(l.id, vide()); return suivis.get(l.id); };
  const outils = () => C.drapeau("screens.coachtools");

  /** Une lecture en cours par suivi et par sujet : la même demande attend la même réponse. */
  const enCours = new Map();
  function lire(l, quoi, action, { j = C.job(), force = false } = {}) {
    const d = de(l), cle = `${l.id}:${quoi}`, deja = enCours.get(cle);
    if (!force && deja && deja.d === d && deja.j === j) return deja.p;
    if (!force && d[quoi] && !d.pannes[quoi]) return Promise.resolve();
    const lecture = { p: null, d, j };
    // Une lecture demandée après une action remplace celle d'avant : la réponse la plus ancienne ne revient jamais par-dessus.
    enCours.set(cle, lecture);
    const vivante = () => C.courant(j) && suivis.get(l.id) === d && enCours.get(cle) === lecture;
    lecture.p = (async () => {
      try {
        const r = await action();
        if (!vivante()) return;
        if (r?.revision !== undefined && l.revision !== undefined && r.revision !== l.revision) { suivis.delete(l.id); await C.charger(); return; }
        d[quoi] = r;
        delete d.pannes[quoi];
      } catch (e) {
        if (!vivante() ? !C.courant(j) && C.panneDe(e, j) : C.panneDe(e, j)) return;
        // Une nouvelle lecture qui échoue garde la dernière réponse à l'écran ; sans réponse, la partie dit ce qui manque.
        if (vivante()) d.pannes[quoi] = e?.message || "UNAVAILABLE";
      } finally { if (enCours.get(cle) === lecture) enCours.delete(cle); }
    })();
    return lecture.p;
  }
  const fondre = (avant, apres) => ({ ...apres, rows: [...new Map([...(avant?.rows || []), ...(apres?.rows || [])].map((r) => [r.id, r])).values()] });

  const taches = (l, { suite = false, force = false, j = C.job() } = {}) => {
    const avant = suite ? de(l).taches : null;
    return lire(l, "taches", async () => fondre(avant, await C.rpc("assignments", { link_id: l.id, offset: avant?.rows.length || 0 }, j)), { j, force: force || suite });
  };
  const messages = (l, { avant = null, force = false, j = C.job() } = {}) => (!outils() ? Promise.resolve() : lire(l, "messages", async () => {
    const r = await C.rpc("", { p_link: l.id, p_before: avant }, j, "titan_coach_messages_v1", true), deja = avant ? de(l).messages?.rows || [] : [];
    const rows = [...(r?.rows || []), ...deja], d = de(l), neuf = rows.findIndex((m) => !m.mine && !m.read), montre = rows.findIndex((m) => m.id === d.depuis);
    // Le premier message non lu à l'arrivée : la conversation se montre à partir de lui, même une fois lue.
    if (neuf >= 0 && (montre < 0 || neuf < montre)) d.depuis = rows[neuf].id;
    return { rows, more: !!r?.more };
  }, { j, force: force || !!avant }));
  const points = (l, { force = false, j = C.job() } = {}) => (!outils() ? Promise.resolve() : lire(l, "points", async () => (await C.rpc("", { p_link: l.id }, j, "titan_coach_checkins_v1", true))?.rows || [], { j, force }));
  /** Montré à l'écran, donc lu : le serveur n'est prévenu que s'il restait un message de l'autre. Il marque tout le suivi : s'il peut rester
      des messages non lus avant la page reçue, il attend que toute la conversation soit ouverte (entier). */
  const compter = (n) => root.titanShellNav?.avis?.(C.compte(), { messages: Object.values(n).filter((x) => Number(x) > 0).length });
  function lus(l, j = C.job(), { entier = false } = {}) {
    const d = de(l), siens = d.messages?.rows.filter((m) => !m.mine) || [];
    if (!outils() || document.hidden || !siens.some((m) => !m.read)) return;
    if (d.messages.more && !entier && !d.tout && !siens.some((m) => m.read)) return;
    for (const m of d.messages.rows) if (!m.mine) m.read = true;
    // La cloche suit : ce qui reste, quand cette page le sait ; sinon, une conversation de moins.
    if (ensemble.nonLus) { delete ensemble.nonLus[l.id]; compter(ensemble.nonLus); }
    else root.titanShellNav?.conversationLue?.(C.compte());
    C.rpc("", { p_link: l.id }, j, "titan_coach_messages_read_v1", true).catch(() => {});
  }
  /** Une période choisie : la liste exacte, page après page. */
  const periode = (l, bornes, { suite = false, j = C.job() } = {}) => {
    const d = de(l), avant = suite ? d.periode : null;
    if (!suite) { d.periode = null; enCours.delete(`${l.id}:periode`); }
    d.bornes = bornes;
    return lire(l, "periode", async () => {
      const r = await C.rpc("sessions", { link_id: l.id, from_date: bornes.du, to_date: bornes.au, offset: avant?.rows.length || 0 }, j);
      if (d.bornes !== bornes) return d.periode;
      return fondre(avant, r);
    }, { j, force: true });
  };
  /** Douze semaines d'un sportif. Une page contient cent séances ; trois suffisent à plus de trois séances par jour. */
  const semaines = (l, { force = false, j = C.job() } = {}) => lire(l, "semaines", async () => {
    let tout = null;
    for (let p = 0; p < PAGES; p++) {
      const r = await C.rpc("sessions", { link_id: l.id, from_date: TB.depuis(), to_date: C.borne(), offset: tout?.rows.length || 0 }, j);
      tout = fondre(tout, r);
      if (!r?.rows?.length || tout.rows.length >= r.total) break;
    }
    return { ...tout, partiel: tout.rows.length < tout.total, resume: TB.resumer(tout.rows), passee: TB.semaineDe(tout.rows, 1) };
  }, { j, force });

  /** Les non-lus, ce qui est prévu et la dernière séance, pour tous les suivis actifs en trois lectures. C'est avant de lire les séances de
      quelques-uns qu'il faut savoir qui n'en a plus : à trente, les absents ne sont pas forcément les premiers noms. */
  async function commun({ j = C.job(), force = false } = {}) {
    const actifs = C.mesLiens("coach").filter((l) => !l.paused), e = ensemble;
    if (!actifs.length) return;
    const rangees = (r) => r && typeof r === "object" && !Array.isArray(r);
    await Promise.all([
      outils() && (force || !e.nonLus) ? C.rpc("", {}, j, "titan_coach_unread_v1", true).then((r) => { if (C.courant(j) && e === ensemble) compter(e.nonLus = rangees(r) ? r : {}); }).catch(() => { if (e === ensemble) e.nonLus ||= false; }) : null,
      // Lecture seule, permise par « coach_assignments_participants » à chacun des deux ; seulement les suivis actifs, seulement ces colonnes.
      force || !e.prevus ? C.lireTable("coach_assignments", `select=link_id,title,sport,planned_date,status&link_id=in.(${actifs.map((l) => encodeURIComponent(l.id)).join(",")})&planned_date=gte.${TB.debut()}&order=planned_date`, j)
        .then((r) => { if (C.courant(j) && e === ensemble) e.prevus = Array.isArray(r) ? Object.groupBy ? Object.groupBy(r, (t) => t.link_id) : r.reduce((g, t) => ((g[t.link_id] ||= []).push(t), g), {}) : false; }).catch(() => { if (e === ensemble) e.prevus ||= false; }) : null,
      !sansDernieres && (force || !e.dernieres) ? C.rpc("", {}, j, "titan_coach_last_sessions_v1", true).then((r) => { if (C.courant(j) && e === ensemble) e.dernieres = rangees(r) ? r : false; })
        .catch((x) => { if (/Could not find the function/.test(x?.message || "")) sansDernieres = true; if (e === ensemble) e.dernieres ||= false; }) : null,
    ]);
  }
  /** Les séances des premiers sportifs, puis des suivants à la demande : jamais plus de trois lectures à la fois. */
  async function parLots(liens, { j = C.job(), force = false } = {}) {
    const file = [...liens];
    await Promise.all(Array.from({ length: Math.min(PARALLELES, file.length) }, async () => { for (let l = file.shift(); l && C.courant(j); l = file.shift()) await semaines(l, { j, force }); }));
  }

  /** Les messages non lus arrivés avec une autre lecture (« À traiter ») : la cloche et l'onglet Messages s'en servent, sans redemander. */
  const donnerNonLus = (n) => compter(ensemble.nonLus = n);

  C.lectures = { PREMIERS, donnerNonLus, de, taches, messages, points, lus, periode, semaines, commun, parLots, ensemble: () => ensemble, outils, connu: (id) => suivis.get(id) || null, oublier: (id) => suivis.delete(id) };
  C.relire.push((ids) => { for (const id of ids) suivis.delete(id); });
  C.vider.push(() => { suivis = new Map(); enCours.clear(); ensemble = neuf(); });
  /** L'onglet passe derrière : les séances partagées quittent la mémoire. Le retour relit tout. */
  C.cacher = () => { for (const d of suivis.values()) Object.assign(d, { semaines: null, periode: null, taches: null, retours: null }); ensemble.dernieres = null; };
}))(window);
