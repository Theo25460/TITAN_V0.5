/* TITAN · Le village sur le site : la partie gardée sur l'appareil, son accord avec le compte, et les gestes qui attendent.
   Chargé seulement quand le drapeau « screens.village » est ouvert. Les règles sont dans js/core/village-moteur.js, la partie dans
   js/core/village-partie.js ; le compte les rejoue (titan_village_v1, titan_village_act_v1). Un geste s'affiche tout de suite, puis part dans l'ordre,
   avec son jour ; hors ligne, il attend. Un geste refusé s'enlève : ses pièces n'ont jamais quitté le compte.
   Tant que le serveur ne connaît pas ces fonctions, ouvert() rend faux et l'Aventure garde son écran. */
(function (root) {
  "use strict";
  const CLE = "titan_village_v1", DRAPEAU = "screens.village", PAUSE = 30000, PAUSE_VU = 4000, UNE_HEURE = 3600000;
  const P = () => root.TitanVillagePartie, V = () => root.TitanVillageMoteur, W = () => root.TitanVillageVie, AR = () => root.TitanVillageArbre, C = () => root.TitanVillageCourrier;
  const compte = () => root.state?.user?.id || "", invite = (id) => String(id).startsWith("guest_");
  const encore = (c) => c.id === compte() && c.epoch === root.titanAccountTransition?.epoch && !root.titanAccountTransition?.active;
  const annoncer = (detail = {}) => root.dispatchEvent(new CustomEvent("titan:village-updated", { detail }));
  let absente = false, statut = "attente", envoi = null, minuterie = 0, minuterieVu = 0, demande = false, memo = null, memoire = null, journal = null;

  const drapeau = () => root.titanFlags?.enabled?.(DRAPEAU, false) === true;
  const ouvert = () => !absente && drapeau();

  /* ---------- Ce que l'appareil garde ---------- */
  const lire = (cle) => { try { return JSON.parse(root.localStorage.getItem(cle) || "null"); } catch { return null; } };
  function partieDe(id) {
    const p = id && (memoire?.id === id ? memoire.partie : lire(`${CLE}:${id}`));
    return P().lisible(p?.base?.etat) && Array.isArray(p.file) && Array.isArray(p.actes) && p.vu ? p : null;
  }
  /** Sans place sur l'appareil, une personne sans compte ne peut pas jouer : l'erreur remonte. Avec un compte, la partie reste en mémoire :
      le serveur la garde. */
  function garder(id, partie) {
    memo = null;
    try {
      root.localStorage.setItem(`${CLE}:${id}`, JSON.stringify(partie));
      memoire = null;
    } catch {
      if (invite(id)) throw new Error("LOCAL_STORAGE_UNAVAILABLE");
      memoire = { id, partie };
    }
    return partie;
  }

  const jourDe = (x) => root.TitanFormat.dateKey(new Date(x)), aujourdhui = () => root.TitanFormat.dateKey(new Date());
  /** « cree » : le jour où la séance a été ajoutée, à l'heure de la personne. Le village ne compte que ce qui s'ajoute depuis son ouverture. */
  function seances() {
    const T = root.TitanTraining;
    return (root.state?.history || []).filter((l) => T.counted(l)).map((l) => ({ jour: T.dayOf(l), minutes: root.TitanProgress.minutesOf(l).minutes || 0, cree: jourDe(l.created_at || l.date) })).filter((x) => x.jour);
  }
  /** Les séances de ce compte qui partent encore : ses gestes s'appuient sur elles, ils passent après. Une séance refusée ne retient rien. */
  const seancesEnRoute = (id) => (root.TitanQueue?.list?.() || []).some((x) => x.ownerId === id && x.status !== "error");

  /* ---------- Ce que l'écran lit ---------- */
  /** { etat, jour, vu, attend, nouvelles } ou null. Le calcul est gardé tant que rien n'a changé et que le jour est le même. */
  function vue() {
    const id = compte(), jour = aujourdhui();
    if (memo?.id === id && memo.vue.jour === jour) return memo.vue;
    const p = root.titanAccountTransition?.active ? null : partieDe(id);
    if (!p) return null;
    const { etat, gardees } = P().projeter(p, seances(), jour);
    memo = { id, vue: { etat, jour, vu: p.vu, attend: gardees.filter((x) => x.action.v !== "visite").length, nouvelles: V().nouvelles(p.montre, etat) } };
    return memo.vue;
  }
  /** La personne vient de lire ce qui avait changé : cela ne se raconte plus. */
  function raconte() {
    const v = vue(), p = v && partieDe(compte());
    if (p) try { garder(compte(), { ...p, montre: P().trace(v.etat) }); } catch { /* sans place, ce sera redit une fois */ }
  }
  /** Ce qu'il y a à voir au village : { change, moment, surprises }. */
  const aVoir = (o = {}) => { const v = vue(); return v && W().aVoir({ partie: v.etat, memoire: v.vu.memoire, changes: v.vu.changes }, { jour: v.jour, bouge: seances().some((x) => x.jour === v.jour), ...o }); };
  /** La personne a vraiment vu cela : { change, surprises, dite }. Un moment de vie, lui, est un geste : agir({ v: "vivre", id }). */
  function aVu({ change, surprises, dite } = {}) {
    const id = compte(), v = vue(), p = v && partieDe(id);
    if (!p) return;
    const r = W().vu({ partie: v.etat, memoire: p.vu.memoire, changes: p.vu.changes }, v.jour, { change, surprises });
    try { garder(id, { ...p, vu: { memoire: r.memoire, changes: r.changes, dites: dite ? [...p.vu.dites, dite].slice(-40) : p.vu.dites }, vuAttend: !invite(id) }); } catch { return; }
    if (invite(id)) return;
    clearTimeout(minuterieVu);
    minuterieVu = setTimeout(() => pousser(), PAUSE_VU);
  }

  /* ---------- Lire et jouer ---------- */
  const uuid = () => root.crypto.randomUUID();
  /** Joue un geste. Rend ses événements ; lève l'erreur des règles, avec son code. */
  function agir(action) {
    const id = compte(), p = partieDe(id);
    if (!p || root.titanAccountTransition?.active) throw new Error("AUTH_REQUIRED");
    const r = P().jouer(p, action, { id: uuid(), le: aujourdhui(), compte: !invite(id), seances: seances() });
    garder(id, r.partie);
    bourse(id);
    annoncer({ evenements: r.evenements });
    if (!invite(id)) pousser();
    return r.evenements;
  }
  /** Une seule monnaie : le solde montré ailleurs suit celui du village. */
  function bourse(id) {
    const v = id === compte() && vue();
    if (!v || !root.state?.user || root.state.user.credits === v.etat.pieces) return;
    root.state.user.credits = v.etat.pieces;
    if (invite(id)) root.saveState?.();
  }
  /** Remet la partie d'accord avec les séances (sans compte) ou avec le serveur. Ne lève rien : statut() dit où on en est. */
  async function relire() {
    const id = compte(), jour = aujourdhui();
    if (!id || root.titanAccountTransition?.active) return;
    demande = true;
    if (!invite(id)) return pousser({ lire: true });
    try {
      const p = partieDe(id);
      if (!p) garder(id, P().naitre(seances(), { aujourdhui: jour, graine: root.crypto.getRandomValues(new Uint32Array(1))[0] >>> 1, pieces: Number(root.state.user.credits) || 0 }));
      else garder(id, p.base.le < jour ? P().jouer(p, { v: "visite" }, { id: uuid(), le: jour, compte: false, seances: seances() }).partie : { ...p, base: { ...p.base, etat: P().projeter(p, seances(), jour).etat } });
      bourse(id);
      statut = "pret";
    } catch { statut = "appareil"; }
    annoncer();
  }

  async function appeler(c, nom, params) {
    const { data } = await root.titanClient.auth.getSession(), s = data?.session;
    if (!encore(c) || !s?.access_token || s.user?.id !== c.id) throw new Error("AUTH_REQUIRED");
    const r = await root.titanClient.rpc(nom, params).setHeader("Authorization", `Bearer ${s.access_token}`);
    if (!encore(c)) throw new Error("AUTH_REQUIRED");
    if (r.error) throw r.error;
    if (r.data && "convalescence" in r.data) root.TitanConvalescence?.recu(c.id, r.data.convalescence); // en mémoire seulement
    return r.data;
  }
  const etatDe = (data) => { const la = P().lireServeur(data); if (!la) throw new Error("ANSWER_UNREADABLE"); return la; }; // pas un refus : le geste attend
  /** La réponse du compte, posée sous ce qui attend encore. « fini » : le geste qui vient de recevoir sa réponse. */
  function poserBase(id, { base, vu }, { fini = "", visiteur = null } = {}) {
    const p = partieDe(id), suite = !p && P().suivre(base, visiteur);
    if (p) garder(id, { ...p, base, vu: P().joindre(p.vu, vu), file: p.file.filter((x) => x.id !== fini) });
    else {
      // Un village qui vient de naître se raconte depuis le début ; celui qu'un autre appareil connaît déjà, depuis aujourd'hui.
      const neuf = base.etat.ouvert === base.le && !base.etat.progres.etapes ? V().nouvelle({ ouvert: base.etat.ouvert, graine: 0, pieces: base.etat.pieces }) : base.etat;
      garder(id, { base, file: suite?.file || [], actes: [], vu: suite ? P().joindre(suite.vu, vu) : vu, montre: suite?.montre || P().trace(neuf), ...(suite && { vuAttend: true }), arbre: AR().suivre(visiteur?.arbre), memoire: C().suivre(visiteur?.memoire) });
    }
    bourse(id);
  }
  /** Le village joué sans compte sur cet appareil, quand ses séances ont suivi la personne dans ce compte. */
  function visiteurDe(id) {
    const suivies = lire("titan_guest_imported_v1"), appareil = root.localStorage.getItem("titan_guest_device_id_v1");
    return appareil && suivies?.account === id ? partieDe(appareil) : null;
  }
  async function vider(c, { lire: demandee }) {
    let lu = false;
    const refuses = [];
    if (seancesEnRoute(c.id)) await root.flushPendingTrainingLogs?.({ progressionLater: true });
    if (!encore(c)) return;
    // Les séances d'abord : une étape envoyée avant sa séance serait refusée. Le village connu se lit, les gestes attendent.
    if (seancesEnRoute(c.id)) throw new Error("SESSIONS_FIRST");
    try {
      while (encore(c)) {
        const p = partieDe(c.id), x = p?.file[0];
        if (x) {
          try {
            poserBase(c.id, etatDe(await appeler(c, "titan_village_act_v1", { p_action_id: x.id, p_action: x.action, p_day: x.le })), { fini: x.id });
          } catch (e) {
            if (P().verdict(e) !== "jeter") throw e;
            const frais = partieDe(c.id);
            garder(c.id, { ...frais, file: frais.file.filter((y) => y.id !== x.id) });
            if (x.action.v !== "visite") refuses.push({ action: x.action, code: P().codeDe(e) });
            demandee = true; // le compte a vécu autre chose : on relit sa vérité, une fois la file vide
          }
          annoncer();
          continue;
        }
        if (p?.vuAttend) {
          const part = P().envoi(p.vu);
          try { await appeler(c, "titan_village_seen_v1", { p_seen: part }); } catch (e) { if (P().verdict(e) !== "jeter") throw e; } // refusé : ce n'est qu'un souvenir, il reste ici
          const frais = partieDe(c.id);
          if (JSON.stringify(P().envoi(frais.vu)) === JSON.stringify(part)) garder(c.id, { ...frais, vuAttend: false });
          continue;
        }
        const caches = AR().envoi(p?.arbre);
        if (caches) {
          let reponse = null;
          try { reponse = await appeler(c, "titan_village_memory_v1", { p_add: caches }); } catch (e) { if (P().verdict(e) !== "jeter") throw e; } // refusé : le choix reste ici
          const frais = partieDe(c.id);
          garder(c.id, { ...frais, arbre: AR().recu(frais.arbre, reponse, caches) });
          continue;
        }
        const recu = C().envoi(p?.memoire);
        if (recu) {
          let reponse = null;
          try { reponse = await appeler(c, "titan_village_memory_v1", { p_add: recu }); } catch (e) { if (P().verdict(e) !== "jeter") throw e; }
          const frais = partieDe(c.id);
          garder(c.id, { ...frais, memoire: C().recu(frais.memoire, reponse, recu) });
          continue;
        }
        if (lu || (p && !demandee)) break;
        // Un village neuf peut ramener ce qui a été joué sans compte : on repasse alors par la file.
        lu = true;
        const visiteur = p ? null : visiteurDe(c.id), e = visiteur?.base.etat;
        poserBase(c.id, etatDe(await appeler(c, "titan_village_v1", e ? { p_opened: e.ouvert, p_seed: e.graine } : {})), { visiteur });
        annoncer();
        // La naissance s'arrête au jour où le village sans compte s'est ouvert : une seconde lecture l'amène à aujourd'hui, ses gestes une fois passés.
        if (visiteur && partieDe(c.id)?.file.length) { lu = false; demandee = true; }
      }
    } finally {
      if (refuses.length && encore(c)) annoncer({ refuses });
    }
  }
  /** Envoie ce qui attend, un seul onglet à la fois, dans l'ordre ; lit le compte si rien n'attend et que c'est demandé. */
  function pousser(options = {}) {
    if (envoi) { envoi.encore = { lire: Boolean(options.lire || envoi.encore?.lire) }; return envoi.promesse; }
    const c = { id: compte(), epoch: root.titanAccountTransition?.epoch };
    if (!c.id || invite(c.id) || !root.titanClient?.rpc) return Promise.resolve();
    const ce = (envoi = { encore: null, promesse: null });
    const faire = () => vider(c, options), locks = root.navigator?.locks;
    ce.promesse = Promise.resolve(locks ? locks.request(`titan-village:${c.id}`, faire) : faire()).then(() => { statut = "pret"; }, (e) => {
      if (!encore(c)) return;
      if (P().verdict(e) === "ferme") { absente = e?.code === "PGRST202"; statut = "ferme"; annoncer(); return; }
      const p = partieDe(c.id);
      statut = p ? "attend" : "erreur";
      if (p && options.lire) garder(c.id, P().visiter(p, { id: uuid(), le: aujourdhui() }));
      clearTimeout(minuterie);
      if (p) minuterie = setTimeout(() => pousser(), PAUSE);
      annoncer();
    }).finally(() => { if (envoi === ce) envoi = null; if (ce.encore) pousser(ce.encore); });
    return ce.promesse;
  }

  /* ---------- La mémoire du village : l'arbre, le courrier, l'album ---------- */
  /** Ce que le compte cache et ce qu'il a reçu, puis la suite de son journal du village. Le journal ne reste qu'en mémoire. Lève si rien n'a jamais été
      lu ici : un souvenir caché ailleurs ne doit pas réapparaître. */
  async function lireMemoire() {
    const c = { id: compte(), epoch: root.titanAccountTransition?.epoch };
    if (invite(c.id)) return;
    await pousser();
    try {
      const reponse = await appeler(c, "titan_village_memory_v1", {}), p = partieDe(c.id);
      garder(c.id, { ...p, arbre: AR().recu(p.arbre, reponse), memoire: C().recu(p.memoire, reponse) });
      let suite = { lignes: journal?.id === c.id ? journal.lignes : [], fini: false };
      while (!suite.fini) suite = AR().page(suite.lignes, await appeler(c, "titan_village_journal_v1", { p_after: suite.lignes.length, p_limit: 200 }));
      journal = { id: c.id, lignes: suite.lignes };
    } catch (e) { if (!encore(c) || !partieDe(c.id)?.arbre?.lu || journal?.id !== c.id) throw e; }
  }
  /** Ce que l'arbre reçoit, avec ce que cet appareil sait maintenant. Sans compte, le village n'a pas de journal : l'arbre ne garde que le sport. */
  function entreeArbre() {
    const id = compte(), v = vue(), p = v && partieDe(id);
    if (!p) return null;
    return AR().entree({
      lignes: journal?.id === id ? journal.lignes : null, etat: v.etat, changes: p.vu.changes, seances: root.TitanData?.logs?.() || [], jour: v.jour, masques: p.arbre?.masques || [],
      complet: complet(id), pages: album().filter((x) => x.ouverte).map((x) => x.jour), nomDuSport: (s) => root.TitanSports.label(s),
    });
  }
  /** Cacher un souvenir, ou en remettre : cela suit le compte. */
  function cacher(ids, oui) {
    const id = compte(), p = partieDe(id);
    if (!p) return;
    try { garder(id, { ...p, arbre: AR().changer(p.arbre, ids, oui, { compte: !invite(id) }) }); } catch { return; }
    if (!invite(id)) pousser();
  }

  const complet = (id) => invite(id) || root.titanHistoryCoverageOf?.(id)?.complete === true;
  /** Ce que lisent les règles du courrier et de l'album, ou null. Une séance n'y donne ni note, ni ressenti, ni cœur, ni lieu.
      Sans le journal du village, une lettre paraîtrait fausse : « complet » est alors faux, et elle attend. */
  function dossier() {
    const id = compte(), v = vue(), p = v && partieDe(id);
    if (!p || !root.TitanVillageLettres) return null;
    return {
      jour: v.jour, memoire: p.memoire, complet: complet(id) && (invite(id) || journal?.id === id), seances: (root.TitanData?.logs?.() || []).map(root.TitanVillagePhrases.seanceDeTitan).filter(Boolean),
      v: C().village({ etat: v.etat, lignes: journal?.id === id ? journal.lignes : null, changes: p.vu.changes }), annonces: annonces(),
    };
  }
  /** Les annonces déjà lues sur cet appareil, celles qui sont en cours maintenant. */
  function annonces() {
    const la = partieDe(compte())?.annonces;
    return C().annonces(la?.lignes, { maintenant: Date.now(), decale: new Date().getTimezoneOffset() });
  }
  /** Relues une fois par heure au plus. Une panne garde les dernières connues. */
  async function lireAnnonces() {
    const c = { id: compte(), epoch: root.titanAccountTransition?.epoch }, le = partieDe(c.id)?.annonces?.le;
    if (!root.titanClient?.from || (le <= Date.now() && Date.now() - le < UNE_HEURE)) return;
    const { data, error } = await root.titanClient.from("announcements").select("*").eq("is_active", true).order("starts_at", { ascending: false }).limit(40);
    if (error || !Array.isArray(data) || !encore(c) || !partieDe(c.id)) return;
    garder(c.id, { ...partieDe(c.id), annonces: { le: Date.now(), lignes: data } });
  }
  /** Ce que la boîte annonce sans rien relire : combien de courriers pas encore ouverts. */
  const courriersNeufs = () => { const p = partieDe(compte()); return (p?.neufs?.n || 0) + annonces().filter((a) => a.boite && !p?.memoire?.vus.includes(a.id)).length; };
  /** Fait arriver le courrier du jour : la lettre, le bilan du mois fini. Une fois par jour, ou quand un habitant arrive ; « tout » : la personne ouvre sa boîte.
      textes : charge les règles et les mots, à la demande. Ne lève que si « tout » est demandé et que rien n'est lisible. */
  async function relever(textes, { tout = false } = {}) {
    const c = { id: compte(), epoch: root.titanAccountTransition?.epoch }, v = vue(), cle = v && `${v.jour} ${Object.keys(v.etat.progres.habitants).length} ${complet(c.id)}`;
    if (!v) return;
    await lireAnnonces().catch(() => {});
    const p = encore(c) && partieDe(c.id);
    if (!p) return;
    if (!tout && p.neufs?.cle === cle) { annoncer(); return; }
    try {
      await Promise.all([textes(), journal?.id === c.id && p.neufs?.cle === cle ? null : lireMemoire(), root.titanConvalescence?.()]);
    } catch (e) { if (tout) throw e; return; }
    const d = encore(c) && dossier();
    if (!d) return;
    const neufs = invite(c.id) ? {} : C().duJour({ ...d, sansRepos: Boolean(root.TitanConvalescence?.depuis()) });
    garder(c.id, { ...partieDe(c.id), memoire: C().ajouter(d.memoire, neufs, { compte: !invite(c.id) }) });
    garder(c.id, { ...partieDe(c.id), neufs: { cle, n: courrier().filter((x) => x.neuf && x.genre !== "annonce").length } });
    annoncer();
    if (neufs.lettres || neufs.bilans) pousser();
  }
  const courrier = () => { const d = dossier(); return d ? C().courrier(d) : []; };
  const album = () => { const d = dossier(); return d && !invite(compte()) ? C().album(d) : []; };
  /** Range dans la mémoire du village, puis l'envoie : une réponse à une lettre, une page ouverte, une phrase longue entendue. */
  function retenir(neufs) {
    const id = compte(), p = partieDe(id);
    if (!p) return;
    try { garder(id, { ...p, memoire: C().ajouter(p.memoire, neufs, { compte: !invite(id) }) }); } catch { return; }
    if (!invite(id)) pousser();
  }
  /** Un courrier ouvert. */
  function courrierVu(nom) {
    const id = compte(), p = partieDe(id);
    if (!p || p.memoire?.vus.includes(nom)) return;
    try { garder(id, { ...p, memoire: C().voir(p.memoire, [nom]), ...(p.neufs && !nom.startsWith("annonce/") && { neufs: { ...p.neufs, n: Math.max(0, p.neufs.n - 1) } }) }); } catch { return; }
    annoncer();
  }

  root.addEventListener?.("online", () => { if (ouvert()) relire(); });
  root.addEventListener?.("titan:history-updated", () => { memo = null; if (ouvert() && demande) relire(); });
  root.addEventListener?.("titan:account-changing", () => { memo = null; memoire = null; journal = null; statut = "attente"; demande = false; clearTimeout(minuterie); clearTimeout(minuterieVu); });
  root.addEventListener?.("titan:account-changed", () => { memo = null; absente = false; });
  root.addEventListener?.("storage", (e) => { if (e.key === `${CLE}:${compte()}`) { memo = null; annoncer(); } });

  root.TitanVillageEtat = { DRAPEAU, ouvert, vue, raconte, aVoir, aVu, agir, relire, lireMemoire, entreeArbre, relever, courrier, courriersNeufs, courrierVu, album, retenir, annonces, dossier, cacher, seances, aujourdhui, statut: () => statut };
  if (typeof module !== "undefined") module.exports = root.TitanVillageEtat;
})(typeof window === "undefined" ? globalThis : window);
