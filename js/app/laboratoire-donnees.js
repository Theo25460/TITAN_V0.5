/* TITAN · Ce que le laboratoire lit et garde (mission N7). Trois choses : la disposition de chaque sport, les résumés des traces, et ce que
   le Planning et le compte savent déjà. L'appareil montre toujours sa copie la première ; le compte la reçoit ensuite, quand son serveur
   connaît le laboratoire. Une trace est lue une fois : seul son résumé reste, sans aucune position. */
(function (root) {
  "use strict";
  const L = () => root.TitanLaboratoire, R = () => root.TitanResumeTrace, A = () => root.TitanAnalyses, D = () => root.TitanData;
  const REGLAGES = "titan_labo_v1:", TRACES = "titan_labo_traces_v1:", ESSAI = "titan_labo_essai_v1:", FRAIS = 5 * 60000, SANS_TRACE = 24 * 3600000, INCONNU = 3600000, TOURS = 3, GARDES = 800, PAR_ENVOI = 40, SEULES = 5;
  const compte = () => String(root.state?.user?.id || "");
  const plus = () => root.state?.user?.is_elite === true;
  const accord = () => root.TitanAccordsCompte?.accordee?.() === true;
  const lireCle = (cle) => { try { return root.localStorage.getItem(cle) || ""; } catch { return ""; } };
  const ouvrir = (texte) => { try { const v = JSON.parse(texte || "null"); return v && typeof v === "object" ? v : {}; } catch { return {}; } };

  /** Ce qui ne vaut que pour le compte ouvert, et ne s'écrit pas sur l'appareil. */
  let ici = neuf("");
  function neuf(pour) { return { pour, points: [], vues: null, a: 0, traces: null, serveurLu: 0, connu: null }; }
  const moi = () => (ici.pour === compte() ? ici : (ici = neuf(compte())));

  /* ---------- La disposition ---------- */
  let lu = { cle: "", brut: "", v: null };
  function garde() {
    const cle = REGLAGES + compte(), brut = lireCle(cle);
    if (lu.v && lu.cle === cle && lu.brut === brut) return lu.v;
    const v = ouvrir(brut);
    lu = { cle, brut, v: { d: L().disposition.lire(v.d), revision: Number.isInteger(v.revision) ? v.revision : 0, attend: v.attend === true, absent: Number(v.absent) || 0 } };
    return lu.v;
  }
  function ranger(v) {
    try { root.localStorage.setItem(REGLAGES + compte(), JSON.stringify(v)); } catch { return false; }
    return true;
  }
  const disposition = () => garde().d;
  /** faire(d) rend la disposition suivante, ou lève l'erreur qui dit pourquoi elle ne peut pas être gardée. */
  function changer(faire) {
    const v = garde(), d = faire(v.d);
    if (!ranger({ ...v, d, attend: true })) throw new Error("APPAREIL_PLEIN");
    void accorder({ relire: true });
    return d;
  }

  /* ---------- L'essai d'une analyse (N10) ---------- */
  /** Une analyse, un jour, sur cet appareil : la règle est dans js/core/offres.js. Rien n'est lu ni gardé avant le geste de la personne. */
  const E = () => root.TitanOffres.essai;
  const essaiGarde = () => E().lire(ouvrir(lireCle(ESSAI + compte())));
  const poserEssai = (v) => { try { root.localStorage.setItem(ESSAI + compte(), JSON.stringify(v)); return true; } catch { return false; } };
  const essai = {
    possible: () => E().possible(essaiGarde()), ouvre: (id) => E().ouvre(essaiGarde(), id), fin: () => E().fin(essaiGarde()),
    commencer: (id) => poserEssai(E().commencer(essaiGarde(), id)),
    /** Un résultat est à l'écran : le jour commence. Sans résultat, l'essai reste entier. */
    constater: (id) => { const e = essaiGarde(); if (e?.id === id && e.a === null) poserEssai(E().constater(e, id)); },
  };

  const connecte = () => !D().isGuest() && Boolean(root.titanClient?.rpc) && root.navigator?.onLine !== false && !root.titanAccountTransition?.active;
  let envoi = null;
  /** Lit le compte, réunit les deux dispositions, puis envoie la nôtre si elle dit autre chose. Sans réseau, ou devant un serveur qui ne
      connaît pas encore le laboratoire, tout reste ici. */
  function accorder({ relire = false } = {}) {
    if (envoi) return relire ? envoi.then(() => accorder()) : envoi;
    const m = moi();
    if (!connecte() || (!relire && Date.now() - m.a < FRAIS)) return Promise.resolve();
    // Un serveur sans le laboratoire n'est pas redemandé à chaque page.
    if (Date.now() - garde().absent < INCONNU) { m.connu = false; return Promise.resolve(); }
    const c = A().contexte();
    envoi = (async () => {
      try {
        for (let n = 0; n < TOURS; n++) {
          const r = await A().appeler("titan_lab_state_v1", {});
          if (!A().encore(c)) return;
          m.a = Date.now(); m.connu = true;
          m.points = Array.isArray(r?.points) ? r.points.filter((p) => /^\d{4}-\d{2}-\d{2}$/.test(p?.week) && p.sleep >= 1 && p.sleep <= 5) : [];
          const nous = garde(), d = L().disposition.reunir(r?.layout, nous.d), change = JSON.stringify(d) !== JSON.stringify(L().disposition.lire(r?.layout));
          ranger({ d, revision: r?.revision || 0, attend: change, absent: 0 });
          if (!change) break;
          const suite = await A().appeler("titan_lab_layout_save_v1", { p_layout: d, p_revision: r?.revision || 0 });
          if (!A().encore(c)) return;
          if (suite?.saved === true) { const v = garde(); if (JSON.stringify(v.d) === JSON.stringify(d)) { ranger({ ...v, revision: suite.revision, attend: false }); break; } }
        }
        root.dispatchEvent?.(new CustomEvent("titan:laboratoire"));
      } catch (e) {
        if (A().encore(c) && A().absente(e)) { m.a = Date.now(); m.connu = false; ranger({ ...garde(), absent: Date.now() }); }
      }
    })().finally(() => { envoi = null; });
    return envoi;
  }

  /* ---------- Les résumés des traces ---------- */
  let resumesLus = { cle: "", brut: "", v: null };
  /** Ceux de l'appareil, puis « sans trace » pour ce que le compte a dit ne pas avoir. Sans accord, le cœur n'est jamais rendu. */
  function gardes() {
    const cle = TRACES + compte(), brut = lireCle(cle);
    if (resumesLus.v && resumesLus.cle === cle && resumesLus.brut === brut) return resumesLus.v;
    const v = ouvrir(brut), entrees = (o) => Object.entries(o && typeof o === "object" ? o : {});
    resumesLus = { cle, brut, v: { r: Object.fromEntries(entrees(v.r).filter(([, r]) => R().juste(r))), sans: Object.fromEntries(entrees(v.sans).filter(([, a]) => Number.isFinite(a))) } };
    return resumesLus.v;
  }
  /** sans : des séances que le compte dit sans trace. Elles seront redemandées demain : une montre peut arriver plus tard. */
  function garderResumes(nouveaux, sans = []) {
    const g = gardes(), m = moi(), taire = (o) => Object.entries(o).map(([id, r]) => [id, r && !accord() ? R().sansSante(r) : r]), a = Date.now();
    const absentes = Object.fromEntries([...Object.entries(g.sans).filter(([id, t]) => a - t < SANS_TRACE && !(id in nouveaux)), ...sans.map((id) => [id, a])].slice(-2 * GARDES));
    try { root.localStorage.setItem(TRACES + compte(), JSON.stringify({ r: Object.fromEntries(taire({ ...g.r, ...nouveaux }).slice(-GARDES)), sans: absentes })); } catch { /* l'appareil est plein : la trace sera relue */ }
    m.vues = { ...m.vues, ...Object.fromEntries(sans.map((id) => [id, null])), ...Object.fromEntries(taire(nouveaux)) };
  }
  function resumes() {
    const g = gardes(), a = Date.now(), tout = { ...Object.fromEntries(Object.entries(g.sans).filter(([, t]) => a - t < SANS_TRACE).map(([id]) => [id, null])), ...g.r, ...moi().vues };
    if (!accord()) for (const id of Object.keys(tout)) tout[id] = R().sansSante(tout[id]);
    return tout;
  }
  /** L'accord retiré : le cœur quitte aussi cet appareil. */
  function oublierCoeur() {
    if (accord()) return;
    moi().vues = null;
    if (Object.values(gardes().r).some((r) => R().porteSante(r))) garderResumes({});
  }

  const demander = async (c, nom, args, arret) => {
    const r = await A().appeler(nom, args, arret);
    if (!A().encore(c)) throw new Error("ANNULE");
    return r;
  };
  /** Les traces du compte, de la plus récente à la première séance demandée. */
  async function listerTraces(c, depuis, arret) {
    const m = moi();
    if (m.traces && m.traces.depuis <= depuis && Date.now() - m.traces.a < FRAIS) return m.traces.par;
    const par = new Map();
    let avant = null;
    for (let page = 0; page < 40; page++) {
      const lignes = await demander(c, "titan_routes_v1", { p_limit: 100, ...(avant ? { p_before: avant } : {}) }, arret);
      if (!Array.isArray(lignes) || !lignes.length) break;
      for (const l of lignes) if (l.eventId && !par.has(l.eventId)) par.set(l.eventId, l.id);
      const dernier = lignes[lignes.length - 1].startedAt;
      if (lignes.length < 100 || dernier === avant || Date.parse(dernier) < Date.parse(depuis)) break;
      avant = dernier;
    }
    m.traces = { a: Date.now(), depuis, par };
    return par;
  }
  /** Ce qui reste à lire pour ces analyses, une fois écarté ce que le compte connaît déjà. Rend [{ id, trace, km, sport }].
      @param {any} ctx @param {AbortController} [arret] */
  async function preparer(ctx, arret) {
    let reste = L().aLire({ ...ctx, resumes: resumes() });
    if (!reste.length) return [];
    if (!connecte()) throw new Error(D().isGuest() ? "INVITE" : "RESEAU");
    const c = A().contexte(), m = moi(), depuis = reste[reste.length - 1].date;
    if (m.connu !== false && Date.now() - m.serveurLu > FRAIS) {
      try {
        const lus = await demander(c, "titan_lab_summaries_v1", { p_from: new Date(Date.parse(depuis) - 86400000).toISOString() }, arret);
        const justes = Object.fromEntries(Object.entries(lus && typeof lus === "object" ? lus : {}).filter(([, r]) => R().juste(r)));
        m.serveurLu = Date.now();
        if (Object.keys(justes).length) garderResumes(justes);
        reste = L().aLire({ ...ctx, resumes: resumes() });
      } catch (e) { if (e?.message === "ANNULE") throw e; if (A().absente(e)) m.connu = false; }
      if (!reste.length) return [];
    }
    const par = await listerTraces(c, depuis, arret);
    const sans = reste.filter((x) => !par.has(x.id)).map((x) => x.id);
    if (sans.length) garderResumes({}, sans);
    return reste.filter((x) => par.has(x.id)).map((x) => ({ ...x, trace: par.get(x.id) }));
  }
  /** Lit ces traces une par une. surUne(faites, toutes) suit l'avance ; arret.abort() garde ce qui est déjà lu. */
  async function lireTraces(liste, { surUne = (_n, _t) => {}, arret = new AbortController() } = {}) {
    const c = A().contexte();
    const restent = new Set(liste);
    let neufs = {}, vides = [], faites = 0, echecs = 0;
    const poser = async () => {
      const lot = neufs, sans = vides;
      neufs = {}; vides = [];
      if (Object.keys(lot).length || sans.length) garderResumes(lot, sans);
      if (moi().connu !== true || !Object.keys(lot).length) return;
      try { await demander(c, "titan_lab_summaries_save_v1", { p_items: Object.entries(lot).map(([event, resume]) => ({ event, resume: accord() ? resume : R().sansSante(resume) })) }); }
      catch { /* le compte les recevra d'une autre lecture : cet appareil les a */ }
    };
    for (const x of liste) {
      if (arret.signal.aborted) break;
      try {
        const r = await demander(c, "titan_route_get_v1", { p_id: x.trace }, arret), lue = root.TitanTrace.lire(r?.track);
        const resume = lue && R().resumer(lue, { metres: x.km ? x.km * 1000 : null, vmax: root.TitanGpsEngine.paramsOf(x.sport).maxSpeedMs });
        if (resume) neufs[x.id] = resume; else vides.push(x.id);
        restent.delete(x);
        echecs = 0;
      } catch (e) {
        if (!A().encore(c)) return { faites, restent: [...restent] };
        if (arret.signal.aborted) break;
        // Une trace absente ou refusée ne bloque pas les autres ; trois échecs de suite, c'est le réseau.
        if (/ROUTE_NOT_FOUND/.test(String(e?.message))) { vides.push(x.id); restent.delete(x); }
        else if (++echecs === 3) { await poser(); throw new Error("RESEAU"); }
      }
      surUne(++faites, liste.length);
      if (Object.keys(neufs).length >= PAR_ENVOI) await poser();
    }
    await poser();
    return { faites, restent: [...restent] };
  }

  /* ---------- Ce que le compte sait déjà ---------- */
  /** Les semaines du Planning, telles qu'elles étaient prévues. Une semaine reconstruite après coup ne prouve rien. */
  function prevu(now, semaines) {
    if (!D().weekPlan || !Object.keys(root.state?.user?.schedule || {}).length) return [];
    const out = [];
    for (let k = 0; k < semaines; k++) {
      const jour = new Date(now); jour.setDate(jour.getDate() - 7 * k);
      const s = D().weekPlan(jour, now);
      if (s?.occurrences?.length && s.reference?.source !== "reconstructed") out.push(s);
    }
    return out;
  }
  const cycles = (now) => (D().blocks?.(now) || []).filter((b) => b.start && b.end && Date.parse(b.start) <= now.getTime()).map(({ id, title, start, end }) => ({ id, title, start, end })).sort((a, b) => (a.start < b.start ? 1 : -1));
  /** Le muscle de chaque exercice : ceux de TITAN, puis ceux que la personne a créés. */
  function muscles() {
    const out = {}, cle = root.TitanStructure?.cle;
    for (const e of root.TitanBibliotheque?.etat?.()?.exercises || []) if (cle && e.muscle) out[cle(e.name)] = e.muscle;
    return out;
  }
  /** Tout ce qu'une analyse lit. */
  function contexte({ sport, semaines, options = {}, comparer = false, cycle = null, pour = "", now = new Date() }) {
    const liste = cycles(now);
    return { logs: root.state?.history || [], now, sport: sport || null, semaines, options, comparer, resumes: resumes(), sante: accord() || (root.TitanAccordsCompte?.droitSante?.() === "non" ? "non" : false), points: moi().points, prevu: pour === "jours" ? prevu(now, semaines) : [], cycles: liste, cycle: liste.find((c) => c.id === cycle) || liste[0] || null, exercices: muscles() };
  }

  const api = { REGLAGES, TRACES, ESSAI, essai, SEULES, plus, accord, disposition, changer, accorder, resumes, preparer, lireTraces, contexte, cycles, oublierCoeur };
  root.TitanLaboDonnees = api;
  if (typeof module !== "undefined") module.exports = api;
  if (typeof document === "undefined") return;
  root.addEventListener("titan:accords", oublierCoeur);
  root.addEventListener("online", () => void accorder({ relire: true }));
})(typeof window === "undefined" ? globalThis : window);
