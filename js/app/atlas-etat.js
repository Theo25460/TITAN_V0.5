/* TITAN · L'Atlas sur le site (mission N5) : la partie gardée sur l'appareil, son accord avec le compte, et les actions qui attendent.
   Chargé seulement quand le drapeau « screens.atlas » est ouvert. Les règles sont dans js/core/atlas-moteur.js et js/core/atlas-partie.js ;
   le compte les rejoue (titan_atlas_v1, titan_atlas_act_v1). Une action s'affiche tout de suite, puis part dans l'ordre ; hors ligne, elle attend.
   Tant que le serveur ne connaît pas ces fonctions, ouvert() rend faux et l'Aventure garde son écran.
   N6 : un serveur qui ne dit rien de l'ancienne Aventure n'est pas prêt non plus, et l'ancien écran reste. Sans compte, la reprise se fait ici
   (js/core/atlas-passage.js), depuis la copie de l'appareil, qui n'est jamais modifiée. */
(function (root) {
  "use strict";
  const CLE = "titan_atlas_v1", ANCIENNE = "titan_adventure_v1", DRAPEAU = "screens.atlas", PAUSE = 30000;
  const M = () => root.TitanAtlas, P = () => root.TitanAtlasPartie, pack = () => root.TitanAtlasAube;
  const compte = () => root.state?.user?.id || "";
  const invite = (id) => String(id).startsWith("guest_");
  const encore = (c) => c.id === compte() && c.epoch === root.titanAccountTransition?.epoch && !root.titanAccountTransition?.active;
  const annoncer = (detail = {}) => root.dispatchEvent(new CustomEvent("titan:atlas-updated", { detail }));
  let absente = false, statut = "attente", envoi = null, minuterie = 0, memo = null, memoire = null;

  const drapeau = () => Boolean(root.titanFlags?.enabled?.(DRAPEAU, false));
  /** Un compte jamais lu sur cet appareil, et pas de réponse : l'ancienne Aventure reste à l'écran si l'appareil la connaît. */
  const injoignable = () => statut === "erreur" && !invite(compte()) && !partieDe(compte()) && Boolean(ancienne(compte())?.campaigns?.some?.((c) => c?.chapter > 0));
  const ouvert = () => !absente && drapeau() && !injoignable();

  /* ---------- Ce que l'appareil garde ---------- */
  const lire = (cle) => { try { return JSON.parse(root.localStorage.getItem(cle) || "null"); } catch { return null; } };
  const ancienne = (id) => lire(`${ANCIENNE}:${id}`), jourDe = (x) => root.TitanFormat.dateKey(new Date(x));
  function partieDe(id) {
    const p = id && (memoire?.id === id ? memoire.partie : lire(`${CLE}:${id}`));
    return P().lisible(p?.base?.etat) && Array.isArray(p.file) ? p : null;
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

  /* ---------- Les séances de l'appareil ---------- */
  const aujourdhui = () => root.TitanFormat.dateKey(new Date());
  function seances() {
    const T = root.TitanTraining;
    return (root.state?.history || []).filter((l) => T.counted(l)).map((l) => ({ id: l.client_event_id || l.details?.client_event_id || l.id, jour: T.dayOf(l), minutes: root.TitanProgress.minutesOf(l).minutes || 0, cree: l.created_at || l.date })).filter((x) => x.jour);
  }

  /* ---------- Ce que l'écran lit ---------- */
  /** { pack, etat, journal, base, attend } ou null. Le calcul est gardé tant que rien n'a changé. */
  function vue() {
    const id = compte();
    if (memo?.id === id) return memo.vue;
    const p = root.titanAccountTransition?.active ? null : partieDe(id);
    if (!p) return null;
    const v = P().projeter(p);
    memo = { id, vue: { pack: v.pack, etat: v.etat, journal: v.journal, base: p.base, passage: p.base.passage || null, attend: v.gardees.length } };
    return memo.vue;
  }
  /** Ce qui vient de l'ancienne Aventure et n'a pas encore été dit à la personne, ou null. passageLu() : elle vient de le lire. */
  function passage() {
    const p = vue() && partieDe(compte());
    return p?.base.passage && !p.lu && !p.base.passage.vu ? p.base.passage : null;
  }
  function passageLu() {
    const p = partieDe(compte());
    if (p) try { garder(compte(), { ...p, lu: true }); } catch { /* sans place, l'écran reviendra une fois */ }
  }
  const semaine = () => (vue() ? P().semaine(vue().base, seances(), aujourdhui()) : null);
  const halte = () => P().halte(seances(), aujourdhui());

  /** Pour le résultat d'une séance : { n, quoi } une fois l'Élan compté, sinon null. « quoi » : où il peut servir, d'ici. */
  function bilan(id) {
    const v = vue(), n = v && P().gain(v.base, seances(), id, aujourdhui());
    return n ? { n, quoi: P().idee(v.pack, v.etat) } : null;
  }

  /* ---------- Lire et jouer ---------- */
  const uuid = () => root.crypto.randomUUID();
  /** Joue une action. Rend { evenements, cout } ; lève l'erreur du moteur (code ATLAS_…). */
  function agir(action) {
    const id = compte(), p = partieDe(id);
    if (!p || root.titanAccountTransition?.active) throw new Error("AUTH_REQUIRED");
    const r = P().jouer(p, action, { id: uuid(), le: aujourdhui(), compte: !invite(id) });
    garder(id, r.partie);
    annoncer({ evenements: r.evenements });
    if (!invite(id)) pousser();
    return { evenements: r.evenements, cout: r.cout };
  }
  /** Remet la partie d'accord avec les séances (sans compte) ou avec le serveur. Ne lève rien : statut() dit où on en est. */
  async function relire() {
    const id = compte();
    if (!id || root.titanAccountTransition?.active) return;
    if (!invite(id)) return pousser({ lire: true });
    const p = partieDe(id), jour = aujourdhui();
    try {
      if (!p) garder(id, P().naitre(pack(), seances(), { aujourdhui: jour, ancienne: ancienne(id), jour: jourDe }));
      else {
        const c = P().crediter(root.TitanAtlasPassage.passer(pack(), p.base, ancienne(id), { le: jour, jour: jourDe }), seances(), jour);
        if (c.base !== p.base) garder(id, { ...p, base: c.base });
      }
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
    const base = P().lireServeur(r.data);
    if (!base) throw new Error("ANSWER_UNREADABLE"); // pas un refus : l'action attend
    if (base.passage === undefined) throw Object.assign(new Error("FEATURE_DISABLED"), { code: "PGRST202" }); // la base n'a pas encore la reprise
    return base;
  }
  /** La réponse du compte, posée sous ce qui attend encore. « fini » : l'action qui vient de recevoir sa réponse. */
  function poserBase(id, base, fini = "") {
    const p = partieDe(id), suite = { base, file: p ? p.file.filter((x) => x.id !== fini) : [], actes: [], repris: Boolean(p?.repris), lu: Boolean(p?.lu) };
    const sans = fini || suite.file.length ? null : visiteur(id);
    return garder(id, sans ? { ...P().reprendre(base, sans), repris: true, lu: suite.lu || Boolean(sans.lu) } : suite);
  }
  /** La partie jouée sans compte sur cet appareil, une seule fois : elle suit la personne quand ses séances l'ont suivie et sont toutes
      arrivées, car c'est leur Élan que ses gestes dépensent. */
  function visiteur(id) {
    const suivies = lire("titan_guest_imported_v1"), appareil = suivies && root.localStorage.getItem("titan_guest_device_id_v1");
    if (!appareil || suivies.account !== id || partieDe(id)?.repris) return null;
    const ids = new Set(suivies.ids || []), attendue = (x) => x.status !== "error" && ids.has(x.payload?.details?.client_event_id);
    return (root.TitanQueue?.list?.() || []).some(attendue) ? null : partieDe(appareil) || laissee(appareil);
  }
  /** Le compte a été créé avant l'ouverture de l'Atlas : les balises laissées sans compte sur cet appareil ne sont pas perdues. */
  function laissee(appareil) {
    const r = root.TitanAtlasPassage.releve(ancienne(appareil), { jour: jourDe });
    return r && { base: { passage: { le: aujourdhui(), ...r } }, actes: [] };
  }
  async function vider(c, { lire: demandee }) {
    let lu = false;
    for (let tour = 0; tour < 500 && encore(c); tour++) {
      const p = partieDe(c.id), x = p?.file[0];
      if (!x) {
        if (lu || (p && !demandee)) break;
        // Une partie neuve peut ramener ce qui a été joué sans compte : on repasse alors par la file.
        lu = true;
        const premier = !p && visiteur(c.id)?.base.ouvert;
        poserBase(c.id, await appeler(c, "titan_atlas_v1", premier ? { p_opened: premier } : {}));
        annoncer();
        continue;
      }
      try {
        const envoye = x.action.v === "passage" ? await appeler(c, "titan_atlas_passage_v1", { p_mondes: x.action.mondes }) : await appeler(c, "titan_atlas_act_v1", { p_action_id: x.id, p_action: x.action });
        poserBase(c.id, envoye, x.id);
        lu = true;
        annoncer();
      } catch (e) {
        if (P().verdict(e) !== "jeter") throw e;
        // Refusée pour de bon : on relit la vérité du compte, puis on écarte ce qui n'est plus possible après elle.
        const base = await appeler(c, "titan_atlas_v1", {}), frais = partieDe(c.id), file = frais.file.filter((y) => y.id !== x.id);
        const { gardees } = P().projeter({ base, file });
        garder(c.id, { ...frais, base, file: gardees });
        lu = true;
        annoncer({ annule: true });
      }
    }
  }
  /** Envoie ce qui attend, un seul onglet à la fois, dans l'ordre ; lit le compte si rien n'attend et que c'est demandé. */
  function pousser(options = {}) {
    if (envoi) { envoi.encore = { lire: Boolean(options.lire || envoi.encore?.lire) }; return envoi.promesse; }
    const c = { id: compte(), epoch: root.titanAccountTransition?.epoch };
    if (!c.id || invite(c.id) || !root.titanClient?.rpc) return Promise.resolve();
    const ce = (envoi = { encore: null, promesse: null });
    const faire = () => vider(c, options), locks = root.navigator?.locks;
    ce.promesse = Promise.resolve(locks ? locks.request(`titan-atlas:${c.id}`, faire) : faire()).then(() => { statut = "pret"; }, (e) => {
      if (!encore(c)) return;
      const v = P().verdict(e);
      if (v === "ferme") { absente = e?.code === "PGRST202"; statut = "ferme"; annoncer(); return; }
      statut = partieDe(c.id) ? "attend" : "erreur";
      clearTimeout(minuterie);
      if (partieDe(c.id)?.file.length) minuterie = setTimeout(() => pousser(), PAUSE);
      annoncer();
    }).finally(() => { if (envoi === ce) envoi = null; if (ce.encore) pousser(ce.encore); });
    return ce.promesse;
  }

  const vider_ = () => { memo = null; };
  root.addEventListener?.("online", () => { if (drapeau() && !absente) relire(); });
  root.addEventListener?.("titan:history-updated", () => { if (ouvert() && partieDe(compte())) relire(); });
  root.addEventListener?.("titan:account-changing", () => { vider_(); memoire = null; statut = "attente"; clearTimeout(minuterie); });
  root.addEventListener?.("titan:account-changed", () => { vider_(); absente = false; });
  root.addEventListener?.("storage", (e) => { if (e.key === `${CLE}:${compte()}`) { vider_(); annoncer(); } });

  root.TitanAtlasEtat = { DRAPEAU, ouvert, vue, passage, passageLu, semaine, halte, bilan, seances, aujourdhui, agir, relire, statut: () => statut };
  if (typeof module !== "undefined") module.exports = root.TitanAtlasEtat;
})(typeof window === "undefined" ? globalThis : window);
