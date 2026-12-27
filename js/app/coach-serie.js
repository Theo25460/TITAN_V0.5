/* TITAN · Un geste pour plusieurs sportifs (mission N9 ; offre Coach Ultra, drapeau screens.coach_series). Choisir des sportifs dans le tableau,
   puis envoyer, décaler, remplacer ou alléger. Rien ne part sans l'écran de vérification : chaque séance, avant et après, les jours déjà pris,
   et ce qui restera comme avant. Le journal garde chaque envoi, que le coach peut annuler pendant 24 heures. Le serveur calcule et décide
   (titan_coach_series_v1) ; ce qui compte et ce qui part se règle dans js/core/coach-serie.js. Sans l'offre, le journal et l'annulation restent. */
(root => (root.TitanCoachModules ||= []).push((C) => {
  "use strict";
  const { T, F, UI, lectures: L } = C, P = root.TitanCoachUI, R = root.TitanCoachSerie, RP = root.TitanCoachReprise;
  const { esc, ecrire } = UI;
  const FN = "titan_coach_series_v1", GESTES = ["envoyer", "shift", "replace", "lighten"], JOURNAL = 3;
  const t = (cle, v) => T(`serie.${cle}`, v);
  /** journal : null tant que le serveur ne l'a pas donné. mode : au téléphone, toucher une ligne choisit au lieu d'ouvrir. */
  let journal = null, programmes = [], panne = false, absent = false, serie = 0, mode = false, toutVoir = false;
  const choisis = new Set(), ops = R.registre();
  C.vider.push(() => { ++serie; journal = null; programmes = []; panne = mode = toutVoir = false; choisis.clear(); ops.vider(); });

  const permis = () => C.drapeau("screens.coach_series") && !absent;
  const ultra = () => C.acces().offre?.plan === "coach_pro";
  const ouvert = () => permis() && ultra() && (journal !== null || panne) && C.traiter.ouvert() && C.traiter.pret();
  const liens = () => C.mesLiens("coach").filter((l) => !l.paused);
  const siens = () => liens().filter((l) => choisis.has(l.id));
  const nomDe = (id) => { const l = C.mesLiens("coach").find((x) => x.id === id); return l ? C.autre(l, "coach") : ""; };

  async function lire({ j = C.job() } = {}) {
    if (!permis() || !C.mesLiens("coach").length) return;
    const n = ++serie;
    try {
      const r = await C.rpc("list", {}, j, FN);
      if (n !== serie || !C.courant(j)) return;
      if (r?.owner !== j.owner || !Array.isArray(r.rows)) throw Error("UNAVAILABLE");
      journal = r.rows;
      programmes = Array.isArray(r.programs) ? r.programs : [];
      panne = false;
    } catch (e) {
      if (n !== serie || !C.courant(j) || C.panneDe(e, j)) return;
      if (/Could not find the function|FEATURE_DISABLED/.test(e?.message || "")) absent = true; else panne = journal === null;
    }
  }

  /* ---------- Choisir ---------- */
  const choisit = () => ouvert() && (C.grand.matches || mode);
  const caseHtml = (x) => (!choisit() || x.lien.paused ? "" : `<label class="co-case"><input type="checkbox" data-choisir="${esc(x.lien.id)}"${choisis.has(x.lien.id) ? " checked" : ""} aria-label="${esc(t("choisir", { nom: C.autre(x.lien, "coach") }))}"></label>`);
  /** La case du haut choisit tous ceux que la recherche laisse voir, y compris ceux de la suite. La barre dit combien. */
  const toutHtml = () => { const l = C.correspondants(); return `<label class="co-case"><input type="checkbox" data-choisir-tous${l.length && l.every((x) => choisis.has(x.id)) ? " checked" : ""} aria-label="${esc(t("tous"))}"></label>`; };
  C.gestes["data-choisir"] = (b, id) => { choisis[/** @type {HTMLInputElement} */ (b).checked ? "add" : "delete"](id); C.dessiner(); };
  C.gestes["data-choisir-tous"] = (b) => { for (const l of C.correspondants()) choisis[/** @type {HTMLInputElement} */ (b).checked ? "add" : "delete"](l.id); C.dessiner(); };
  C.gestes["data-serie-mode"] = () => { mode = !mode; if (!mode) choisis.clear(); C.dessiner(); };
  C.gestes["data-serie-vider"] = () => { mode = false; choisis.clear(); C.dessiner(); };
  const boutonHtml = () => (ouvert() && !C.grand.matches ? P.petit(t(mode ? "terminer" : "choisirPlusieurs"), { "data-serie-mode": true, "aria-pressed": String(mode) }, "texte") : "");
  const groupes = () => C.drapeau("screens.coach_groups") && C.drapeau("screens.coach_programs");
  function barreHtml() {
    const n = siens().length;
    if (!ouvert() || !(n || mode)) return "";
    const plus = [!C.grand.matches && P.petit(t("tousCourt"), { "data-serie-tous": true }, "texte"), groupes() && P.petit(t("groupe"), { "data-serie-groupe": true, "aria-haspopup": "dialog" }, "texte"), n > 0 && P.petit(t("aucun"), { "data-serie-vider": true }, "texte")].filter(Boolean).join("");
    return `<div class="co-barre" role="region" aria-label="${esc(t("region"))}" data-serie-barre><div class="co-barre-tete"><p class="t-ligne" role="status">${ecrire(n ? t("choisis", { n }) : t("personne"))}</p><div>${plus}</div></div>${n ? `<div class="co-barre-gestes">${GESTES.map((g) => P.petit(t(`gestes.${g}`), { "data-serie": g, "aria-haspopup": "dialog" })).join("")}</div>` : ""}</div>`;
  }
  C.gestes["data-serie-tous"] = () => { for (const l of C.correspondants()) choisis.add(l.id); C.dessiner(); };
  C.gestes["data-serie-groupe"] = async (b) => {
    const { ok, valeur } = await C.faire(b, (j) => C.rpc("groups", {}, j, "titan_coach_group_v1"), { relit: false }), liste = valeur?.groups || [];
    if (!ok) return;
    if (!liste.length) return UI.message({ texte: t("sansGroupe") });
    const id = await C.choisir({ titre: t("groupe"), actif: "", options: liste.map((g) => ({ id: g.id, libelle: g.title, note: T("groupes.membres", { n: g.members }) })) });
    if (!id) return;
    const { ok: lu, valeur: g } = await C.faire(b, (j) => C.rpc("review", { id }, j, "titan_coach_group_v1"), { relit: false });
    if (!lu) return;
    const dedans = new Set((g?.members || []).map((m) => m.link_id));
    choisis.clear();
    for (const l of liens()) if (dedans.has(l.id)) choisis.add(l.id);
    C.dessiner();
  };

  /* ---------- Un effet, en mots ---------- */
  const consigne = (v) => String(v || "").trim();
  /** Avant, après : un jour, un nom, un sport ; des consignes qui changent se disent sans être recopiées. */
  function changement(e, kind) {
    if (e.effect === "program") return t("version", { n: e.after.program_version, avant: e.before.program_version });
    const jour = e.after?.planned_date || e.day || e.before?.planned_date || "";
    const dits = R.ecarts(e).map(({ quoi, avant, apres }) => (quoi === "planned_date" ? t("devient", { avant: P.majuscule(P.jourLong(avant)), apres: P.jourLong(apres) }) : quoi === "title" ? t("devientNom", { apres }) : quoi === "sport" ? P.nomSport(apres) : kind === "lighten" ? "" : t("consignes")));
    if (!dits.some((_, i) => R.ecarts(e)[i].quoi === "planned_date") && jour) dits.unshift(P.majuscule(P.jourLong(jour)));
    return dits.filter(Boolean).join(", ");
  }
  const raison = (e) => (e.effect === "kept_adapted" && e.adapted?.length ? t("adapte", { quoi: new Intl.ListFormat("fr-FR").format(e.adapted.map((k) => t(`champs.${k}`))) }) : t(`raisons.${e.effect.replace(/^kept_/, "")}`));
  const etatDe = (e) => (R.genre(e.effect) === "garde" ? raison(e) : t(`etats.${R.genre(e.effect)}`));
  const nomSeance = (e) => (e.effect === "program" ? t("programme") : e.before?.title || e.after?.title || T("seance.une"));
  function effetHtml(r, e, kind, ecarte) {
    const g = R.genre(e.effect), prise = e.clash && R.agit(e);
    const dit = `<span class="c"><span class="t-ligne">${ecrire(nomSeance(e))}</span><span class="t-secondaire">${ecrire(changement(e, kind))}</span>${prise ? `<span class="t-secondaire alerte">${ecrire(t("prise"))}</span>` : ""}</span><span class="t-secondaire co-effet-etat">${ecrire(etatDe(e))}</span>`;
    return R.decochable(e) && !ecarte ? `<label class="co-effet" data-effet="${esc(e.effect)}"${prise ? " data-prise" : ""}><span class="co-case"><input type="checkbox" data-serie-ref="${esc(e.ref)}" data-pour="${esc(r.link_id)}"${g === "laisse" ? "" : " checked"}></span>${dit}</label>` : `<div class="co-effet" data-effet="${esc(e.effect)}"><span class="co-case" aria-hidden="true"></span>${dit}</div>`;
  }
  const resume = (n) => ["change", "attend", "nouvelle", "retire", "garde", "laisse"].filter((k) => n[k]).map((k) => t(`resume.${k}`, { n: n[k] })).join(", ");
  /** Un sportif : la case le retire de l'envoi. Une séance envoyée à tous s'écrit une fois, en haut ; ici, seulement ce qui diffère chez lui. */
  function sportifHtml(r, kind, ecartes) {
    const ecarte = ecartes.has(r.link_id), n = R.bilan([r]), possible = !r.error && (r.effects || []).some(R.agit), montrees = kind === "message" ? [] : kind === "assign" ? r.effects?.filter((e) => e.clash || e.effect !== "created") || [] : r.effects || [];
    const dit = r.error ? C.dire(Error(r.error)) : kind === "message" ? ((r.effects || []).some(R.agit) ? "" : t("dejaEcrit")) : resume(n) || t("rienChezLui");
    const tete = `<span class="c"><span class="t-ligne">${ecrire(r.athlete_name || nomDe(r.link_id))}</span>${dit ? `<span class="t-secondaire${r.error ? " alerte" : ""}">${ecrire(dit)}</span>` : ""}</span>`;
    return `<section class="co-dossier" data-serie-de="${esc(r.link_id)}">${possible ? `<label class="co-effet co-effet-qui"><span class="co-case"><input type="checkbox" data-serie-sportif="${esc(r.link_id)}"${ecarte ? "" : " checked"}></span>${tete}</label>` : `<div class="co-effet co-effet-qui"><span class="co-case" aria-hidden="true"></span>${tete}</div>`}${!r.error && montrees.length && !ecarte ? `<div class="co-effets">${montrees.map((e) => effetHtml(r, e, kind, ecarte)).join("")}</div>` : ""}</section>`;
  }
  /** En haut de la vérification : combien, puis ce que tout le monde reçoit. */
  function teteHtml(kind, params, rows, ecartes, rendre = false) {
    const n = R.bilan(rows, ecartes), total = n.change + n.attend + n.nouvelle + n.retire;
    const commun = kind === "message" ? `<p class="t-texte cm-bulle co-consignes">${ecrire(params.texte)}</p>` : kind === "assign" ? P.liste(params.sessions.map((s) => UI.rangee({ visuel: P.sport(s.sport), titre: s.title, detail: `${P.majuscule(P.jourLong(s.planned_date))}, ${P.nomSport(s.sport)}` })), { "data-serie-commun": true }) : kind === "lighten" ? P.phrase(t("consigneAjoutee", { dit: params.line })) : "";
    const dits = [n.attend && t("tete.attend", { n: n.attend }), n.prises && t("tete.prises", { n: n.prises }), n.erreurs && t("tete.erreurs", { n: n.erreurs })].filter(Boolean);
    return `<div class="co-bloc"><p class="t-ligne" data-serie-tete>${ecrire(!n.sportifs ? t("rien") : kind === "message" ? t("tete.message", { n: n.sportifs }) : t("tete.seances", { seances: t("seances", { n: total }), n: n.sportifs }))}</p>${dits.map((x) => P.phrase(x)).join("")}${n.prises || rendre ? `<div class="cm-boutons">${n.prises ? P.petit(t("laisserPrises", { n: n.prises }), { "data-serie-liberer": true }) : ""}${rendre ? P.petit(t("remettrePrises"), { "data-serie-remettre": true }, "texte") : ""}</div>` : ""}${commun}</div>`;
  }

  /* ---------- Demander, vérifier, envoyer ---------- */
  /** corps : le formulaire du geste. lire(f) : { params } ou { refus }. Sans corps, la vérification s'ouvre tout de suite. */
  function ouvrir(kind, { corps = "", lire: lireForme = null, brancher = null, params: donnes = null, qui = siens().map((l) => l.id) }) {
    let params = donnes, rows = [], ecartes = new Set(), skip = {}, avant = null, etape = corps ? "demande" : "verifier", vus = qui, res = null;
    const d = C.feuille({ titre: t(`titres.${kind}`), large: true, attrs: { "data-serie-feuille": kind }, contenu: `<form class="co-forme" novalidate${corps ? "" : " hidden"}>${corps ? P.phrase(t("pour", { n: qui.length })) : ""}${corps}</form><div class="co-verifie" tabindex="-1" hidden></div>`, pied: '<p class="t-secondaire e" role="alert" data-erreur></p><p class="t-secondaire" role="status" data-etat></p><div data-serie-pied></div>' });
    if (!d) return null;
    const f = d.querySelector("form"), zone = /** @type {HTMLElement} */ (d.querySelector(".co-verifie")), pied = d.querySelector("[data-serie-pied]"), erreur = d.querySelector("[data-erreur]");
    P.brancherChoix(f, { choisir: C.choisir, suivre: C.suivre });
    brancher?.(f, d);
    const demander = (liste) => ({ kind, ...sansTexte(params, liste), links: liste });
    function peindre() {
      f.hidden = etape !== "demande";
      zone.hidden = etape === "demande";
      if (etape === "verifier") C.poser(zone, `${teteHtml(kind, params, rows, ecartes, Boolean(avant))}<div class="co-dossiers">${rows.map((r) => sportifHtml(r, kind, ecartes)).join("")}</div>`);
      if (etape === "resultat") C.poser(zone, resultatHtml(res));
      const n = R.envoi(rows, ecartes).links.length;
      C.poser(pied, etape === "demande" ? UI.bouton({ libelle: t("verifier"), attrs: { "data-serie-verifier": true } }) : etape === "verifier" ? `<div class="question">${UI.bouton({ libelle: n ? t("envoyer", { n }) : t("rienAEnvoyer"), inactif: !n, attrs: { "data-serie-envoyer": true } })}${corps ? UI.bouton({ libelle: t("modifier"), genre: "second", attrs: { "data-serie-retour": true } }) : ""}</div>` : res.changes.length ? UI.bouton({ libelle: t("reverifier", { n: res.changes.length }), attrs: { "data-serie-reverifier": true } }) : UI.bouton({ libelle: t("fini"), genre: "second", attrs: { "data-fermer": true } }));
    }
    const passer = (vers) => { etape = vers; erreur.textContent = ""; peindre(); d.querySelector(".feuille-corps").scrollTop = d.scrollTop = 0; if (vers !== "demande") zone.focus({ preventScroll: true }); };
    /** Les jours déjà pris d'abord, puis par nom. Ensuite, l'ordre ne bouge plus. */
    const ranger = (l) => [...l].sort((a, b) => Number(R.bilan([b]).prises > 0) - Number(R.bilan([a]).prises > 0) || String(a.athlete_name || "").localeCompare(String(b.athlete_name || ""), "fr"));
    async function verifier(b) {
      const { ok, valeur } = await C.faire(b, (j) => C.rpc("preview", { ...demander(vus), skip: seuls(skip, vus) }, j, FN), { relit: false });
      if (!ok || !d.open) return false;
      rows = ranger(valeur.rows || []);
      passer("verifier");
      return true;
    }
    /** Tous les jours déjà pris, laissés de côté d'un geste. En laisser un peut en prendre un autre : on relit jusqu'à ce qu'il n'en reste plus. */
    async function liberer(b) {
      const neuf = { ...skip };
      const { ok, valeur } = await C.faire(b, async (j) => {
        let l = rows;
        for (let k = 0; k < 14; k++) {
          const pris = l.filter((r) => !ecartes.has(r.link_id) && R.prises(r).length), ids = pris.map((r) => r.link_id);
          if (!ids.length) break;
          for (const r of pris) neuf[r.link_id] = [...new Set([...(neuf[r.link_id] || []), ...R.prises(r)])];
          l = await relu(l, ids, neuf, j);
        }
        return l;
      }, { relit: false });
      if (ok) { avant ||= skip; skip = neuf; rows = valeur; }
      if (d.open) { peindre(); zone.focus({ preventScroll: true }); }
    }
    async function remettre(b) {
      const vers = avant, ids = Object.keys(skip).filter((id) => rows.some((r) => r.link_id === id));
      const { ok, valeur } = await C.faire(b, (j) => relu(rows, ids, vers, j), { relit: false });
      if (ok) { skip = vers; avant = null; rows = valeur; }
      if (d.open) { peindre(); zone.focus({ preventScroll: true }); }
    }
    async function relu(l, ids, sans, j) {
      const lus = new Map(((await C.rpc("preview", { ...demander(ids), skip: seuls(sans, ids) }, j, FN))?.rows || []).map((r) => [r.link_id, r]));
      return l.map((r) => lus.get(r.link_id) || r);
    }
    async function envoyer(b) {
      const { links, keys } = R.envoi(rows, ecartes);
      if (!links.length) return;
      const demande = { ...demander(links), keys, skip: seuls(skip, links) }, op_id = ops.pour(demande);
      const { ok, valeur } = await C.faire(b, (j) => C.rpc("send", { ...demande, op_id }, j, FN).catch((e) => { throw Object.assign(e, /^[A-Z_]+$/.test(e?.message || "") ? {} : { dit: `${C.dire(e)} ${t("sansDouble")}` }); }), { relit: false });
      if (!ok) return;
      ops.oublier(demande);
      res = R.resultat(valeur.rows);
      for (const r of [...res.envoyes, ...res.rien]) choisis.delete(r.link_id);
      if (!choisis.size) mode = false;
      const entier = !res.changes.length && !res.erreurs.length, id = valeur.id;
      if (entier) { d.close(); UI.message({ texte: res.envoyes.length ? t(`faits.${kind}`, { n: res.envoyes.length }) : t("rien"), ...(kind !== "message" && id ? { action: { libelle: UI.texte("commun.annuler"), faire: () => annuler(id) } } : {}) }); } else if (d.open) passer("resultat");
      C.charger();
    }
    d.addEventListener("change", async (e) => {
      const i = e.target;
      if (!(i instanceof HTMLInputElement) || etape !== "verifier") return;
      if (i.dataset.serieSportif) { ecartes[i.checked ? "delete" : "add"](i.dataset.serieSportif); return peindre(); }
      const ref = i.dataset.serieRef, id = i.dataset.pour;
      if (!ref || !id) return;
      // Laisser une séance de côté peut libérer un jour, ou changer la suite : ce sportif se vérifie de nouveau.
      const dits = skip[id] || [], suivant = i.checked ? dits.filter((x) => x !== ref) : [...dits, ref];
      const { ok, valeur } = await C.faire(i, (j) => C.rpc("preview", { ...demander([id]), skip: { [id]: suivant } }, j, FN), { relit: false }), neuf = valeur?.rows?.[0];
      if (ok && neuf) { skip = { ...skip, [id]: suivant }; rows = rows.map((r) => (r.link_id === id ? neuf : r)); } else i.checked = !i.checked;
      if (d.open) peindre();
    });
    f.addEventListener("submit", (e) => { e.preventDefault(); pied.querySelector("[data-serie-verifier]")?.click(); });
    d.addEventListener("click", (e) => {
      const b = e.target instanceof Element ? e.target.closest("[data-serie-verifier], [data-serie-envoyer], [data-serie-retour], [data-serie-reverifier], [data-serie-liberer], [data-serie-remettre]") : null;
      if (!(b instanceof HTMLButtonElement) || C.occupe() || !C.vivante()) return;
      if (b.hasAttribute("data-serie-envoyer")) return void envoyer(b);
      if (b.hasAttribute("data-serie-liberer")) return void liberer(b);
      if (b.hasAttribute("data-serie-remettre")) return void remettre(b);
      if (b.hasAttribute("data-serie-retour")) return passer("demande");
      if (b.hasAttribute("data-serie-reverifier")) { vus = res.changes.map((r) => r.link_id); ecartes = new Set(); return void verifier(b); }
      const faute = /** @type {any} */ ([...f.elements].find((/** @type {any} */ x) => x.willValidate && !x.checkValidity())), lu = faute ? null : lireForme(new FormData(f), f);
      if (faute || lu.refus) { erreur.textContent = UI.insecables(lu?.refus || faute.dataset.vide || faute.validationMessage); faute?.focus(); return; }
      params = lu.params;
      skip = {};
      avant = null;
      ecartes = new Set();
      vus = qui;
      verifier(b);
    });
    peindre();
    return { d, f, verifier };
  }
  const seuls = (skip, ids) => Object.fromEntries(ids.filter((id) => skip[id]?.length).map((id) => [id, skip[id]]));
  /** Un message part au nom de chacun ; le texte commun ne sert qu'à l'écran. */
  const sansTexte = (params, ids) => { const { texte, ...reste } = params; return texte === undefined ? reste : { ...reste, messages: Object.fromEntries(ids.map((id) => [id, R.nommer(texte, root.TitanCoachTraiter.prenom(nomDe(id)))])) }; };
  function resultatHtml(r) {
    const noms = (l) => P.liste(l.map((x) => `<div class="lig"><span class="c"><span class="t-ligne">${ecrire(x.athlete_name || nomDe(x.link_id))}</span>${x.error && x.error !== "COACH_CONFLICT" ? `<span class="t-secondaire">${ecrire(C.dire(Error(x.error)))}</span>` : ""}</span></div>`));
    return `<div class="co-bloc" data-serie-resultat><p class="t-ligne">${ecrire(r.envoyes.length ? t("recu", { n: r.envoyes.length }) : t("recuPersonne"))}</p></div>${r.changes.length ? P.section(t("changes", { n: r.changes.length }), `${P.phrase(t("changesPhrase"))}${noms(r.changes)}`, { niveau: 3 }) : ""}${r.erreurs.length ? P.section(t("erreurs", { n: r.erreurs.length }), noms(r.erreurs), { niveau: 3 }) : ""}`;
  }

  /* ---------- Les gestes ---------- */
  const du = (p) => { const a = R.periode(p); return p === "suite" ? t("periodes.suite") : t(`periodes.${p}`, { du: P.jour(a.from), au: P.jour(a.to) }); };
  const periodeHtml = () => P.selecteur({ nom: "periode", libelle: t("quelles"), valeur: "cette", options: R.PERIODES.map((id) => ({ id, libelle: du(id) })) });
  const motHtml = () => P.champ({ id: "co-serie-mot", nom: "note", libelle: t("mot"), max: 300 });
  const mot = (f) => { const note = consigne(f.get("note")); return note ? { note } : {}; };
  const decaler = () => ouvrir("shift", {
    corps: `${periodeHtml()}${P.selecteur({ nom: "days", libelle: t("combien"), valeur: "1", options: R.ECARTS.map((n) => ({ id: String(n), libelle: t(n < 0 ? "plusTot" : "plusTard", { n: Math.abs(n) }) })) })}${motHtml()}`,
    lire: (f) => ({ params: { ...R.periode(String(f.get("periode"))), days: Number(f.get("days")), ...mot(f) } }),
  });
  const alleger = () => ouvrir("lighten", {
    corps: `${periodeHtml()}${P.selecteur({ nom: "percent", libelle: t("deCombien"), valeur: "20", options: R.PARTS.map((n) => ({ id: String(n), libelle: t("part", { n }) })) })}${P.zone({ id: "co-serie-ligne", nom: "line", libelle: t("consigne"), valeur: t("ligne", { n: 20 }), max: 200, requis: true, vide: t("consigneVide"), lignes: 2 })}${P.phrase(t("consigneAide"))}${motHtml()}`,
    lire: (f) => (consigne(f.get("line")) ? { params: { ...R.periode(String(f.get("periode"))), percent: Number(f.get("percent")), line: consigne(f.get("line")).replace(/\s+/g, " "), ...mot(f) } } : { refus: t("consigneVide") }),
    // La phrase suit le pourcentage tant que le coach ne l'a pas écrite à sa façon.
    brancher: (f) => f.addEventListener("change", (e) => { const c = f.querySelector('[name="line"]'), i = /** @type {HTMLInputElement} */ (e.target); if (i.name === "percent" && c instanceof HTMLTextAreaElement && R.PARTS.some((n) => c.value === t("ligne", { n }))) c.value = t("ligne", { n: Number(i.value) }); }),
  });
  const remplacer = () => ouvrir("replace", {
    corps: `${P.phrase(t("remplacerAide"))}${C.modeleHtml()}${P.champsSeance({ planned_date: F().dateKey(new Date()) }, { depuis: 0 })}${motHtml()}`,
    lire: (f) => ({ params: { day: String(f.get("planned_date")), session: { title: consigne(f.get("title")), sport: String(f.get("sport")), instructions: String(f.get("instructions") || "").replace(/\r\n/g, "\n") }, ...mot(f) } }),
    brancher: (f, d) => C.brancherModele(f, d),
  });
  const ecrireATous = () => {
    const s = ouvrir("message", {
      corps: `${P.zone({ id: "co-serie-message", nom: "body", libelle: T("mot.libelle"), max: 1000, requis: true, vide: T("mot.vide"), lignes: 5 })}<div class="puces">${UI.filtre({ libelle: t("ajouterNom"), attrs: { "data-serie-nom": true, "aria-pressed": null } })}</div>${C.reponses.html()}${P.phrase(t("messageAide"))}`,
      lire: (f) => (consigne(f.get("body")) ? { params: { texte: consigne(String(f.get("body")).replace(/\r\n/g, "\n")) } } : { refus: T("mot.vide") }),
      brancher: (f, d) => { C.reponses.brancher(f); f.querySelector("[data-serie-nom]").addEventListener("click", () => C.reponses.inserer(f, R.NOM)); },
    });
    return s;
  };
  /** Les mêmes séances pour tous : écrites une à une, prises dans un modèle, ou reprises de la semaine d'un sportif. */
  function assigner() {
    let seances = [];
    const s = ouvrir("assign", { corps: `<div class="co-bloc" data-serie-seances></div>${P.boutons(P.petit(t("ajouter"), { "data-serie-ajouter": true, "aria-haspopup": "dialog" }), P.petit(t("reprendre"), { "data-serie-reprendre": true, "aria-haspopup": "dialog" }))}`, lire: () => (seances.length ? { params: { sessions: R.preparer(seances) } } : { refus: t("sansSeance") }), brancher });
    function brancher(f, d) {
      const zone = f.querySelector("[data-serie-seances]"), erreur = d.querySelector("[data-erreur]");
      const dessiner = () => {
        seances.sort((a, b) => a.planned_date.localeCompare(b.planned_date));
        zone.innerHTML = seances.length ? P.liste(seances.map((x) => `<div class="lig" data-serie-seance="${esc(x.id)}">${P.sport(x.sport)}<span class="c"><span class="t-ligne">${ecrire(x.title)}</span><span class="t-secondaire">${ecrire(`${P.majuscule(P.jourLong(x.planned_date))}, ${P.nomSport(x.sport)}`)}</span></span><span class="co-gestes">${UI.boutonIcone({ icone: "edit", nom: t("changerLa", { seance: x.title }), attrs: { "data-serie-changer": x.id } })}${UI.boutonIcone({ icone: "trash", nom: t("retirerLa", { seance: x.title }), attrs: { "data-serie-retirer": x.id } })}</span></div>`)) : P.phrase(t("sansSeance"));
        erreur.textContent = "";
      };
      const ecrireUne = (x) => {
        const g = C.formulaire({
          titre: t(x ? "changer" : "ajouter"), oui: x ? T("reprise.garder") : t("ajouterOui"), relit: false, corps: `${x ? "" : C.modeleHtml()}${P.champsSeance(x || { planned_date: seances.at(-1)?.planned_date || F().dateKey(F().addDays(F().weekStart(), 7)) }, { depuis: 0 })}`,
          envoyer: async (v) => { const n = { id: x?.id || root.crypto.randomUUID(), title: consigne(v.get("title")), sport: String(v.get("sport")), planned_date: String(v.get("planned_date")), instructions: String(v.get("instructions") || "") }; seances = x ? seances.map((y) => (y.id === x.id ? n : y)) : [...seances, n]; },
          apres: () => dessiner(),
        });
        if (g && !x) C.brancherModele(g.querySelector("form"), g);
      };
      f.addEventListener("click", async (e) => {
        const b = e.target instanceof Element ? e.target.closest("[data-serie-ajouter], [data-serie-reprendre], [data-serie-changer], [data-serie-retirer]") : null;
        if (!(b instanceof HTMLButtonElement) || C.occupe()) return;
        if (b.dataset.serieRetirer) { seances = seances.filter((x) => x.id !== b.dataset.serieRetirer); return dessiner(); }
        if (b.dataset.serieChanger) return ecrireUne(seances.find((x) => x.id === b.dataset.serieChanger));
        if (seances.length >= R.SEANCES) { erreur.textContent = UI.insecables(t("trop", { n: R.SEANCES })); return; }
        if (b.hasAttribute("data-serie-ajouter")) return ecrireUne(null);
        const id = await C.choisir({ titre: t("reprendreDe"), actif: "", options: liens().map((l) => ({ id: l.id, libelle: C.autre(l, "coach"), visuel: P.portrait(C.autre(l, "coach"), "", C.autreId(l, "coach")) })) });
        if (!id) return;
        const { ok, valeur } = await C.faire(b, (j) => RP.toutes((offset) => C.rpc("assignments", { link_id: id, offset }, j)), { relit: false });
        if (!ok) return;
        const reprises = RP.reprendre(valeur, RP.choisir(valeur)).filter((x) => !RP.passe(x)).slice(0, R.SEANCES - seances.length);
        if (!reprises.length) { erreur.textContent = UI.insecables(t("rienAReprendre", { nom: nomDe(id) })); return; }
        seances = [...seances, ...reprises.map(({ title, sport, planned_date, instructions }) => ({ id: root.crypto.randomUUID(), title, sport, planned_date, instructions }))];
        dessiner();
      });
      dessiner();
    }
    return s;
  }
  const ACTIONS = { shift: decaler, lighten: alleger, replace: remplacer };
  C.gestes["data-serie"] = async (_b, quoi) => {
    if (!siens().length) return;
    if (siens().length > R.MAX) return UI.message({ texte: t("tropDeMonde", { n: R.MAX }) });
    if (quoi !== "envoyer") return void ACTIONS[quoi]?.();
    if (!L.outils()) return void assigner();
    const r = await C.choisir({ titre: t("quoiEnvoyer"), actif: "", options: [{ id: "assign", libelle: t("desSeances"), visuel: UI.icone("calendar") }, { id: "message", libelle: t("unMessage"), visuel: UI.icone("send") }] });
    if (r === "assign") assigner(); else if (r === "message") ecrireATous();
  };

  /* ---------- Une nouvelle version d'un programme ---------- */
  const programmesHtml = () => (ouvertProgrammes() && programmes.length ? P.section(t("versions.titre"), P.liste(programmes.map((p) => `<div class="lig" data-serie-programme-ligne="${esc(p.id)}"><span class="c"><span class="t-ligne">${ecrire(t("versions.nom", { nom: p.title, n: p.version }))}</span><span class="t-secondaire">${ecrire(t("versions.qui", { n: p.n }))}</span></span>${P.petit(t("versions.verifier"), { "data-serie-programme": p.id, "aria-haspopup": "dialog", "aria-label": t("versions.verifierLa", { nom: p.title }) })}</div>`)), { attrs: { "data-serie-programmes": true } }) : "");
  const ouvertProgrammes = () => permis() && ultra() && C.drapeau("screens.coach_programs");
  C.gestes["data-serie-programme"] = async (b, id) => {
    const params = { program_id: id }, { ok, valeur } = await C.faire(b, (j) => C.rpc("preview", { kind: "program", ...params, links: liens().map((l) => l.id).slice(0, R.MAX) }, j, FN), { relit: false });
    if (!ok) return;
    const suivent = (valeur.rows || []).filter((r) => r.effects?.length);
    if (!suivent.length) { UI.message({ texte: t("versions.aJour") }); return void C.charger(); }
    const s = ouvrir("program", { params, qui: suivent.map((r) => r.link_id) });
    s?.verifier(null);
  };

  /* ---------- Le journal ---------- */
  function titreDe(s) {
    const p = s.params || {}, n = Number(s.sent) || 0;
    const quoi = s.kind === "shift" ? t(`journal.${p.days < 0 ? "tot" : "tard"}`, { n: Math.abs(p.days) }) : s.kind === "lighten" ? t("journal.lighten", { n: p.percent }) : s.kind === "replace" ? t("journal.replace", { seance: p.session?.title || "" }) : s.kind === "assign" ? t("journal.assign", { n: p.sessions?.length || 0 }) : s.kind === "program" ? t("versions.nom", { nom: p.title, n: p.version }) : t("journal.message");
    return `${quoi}, ${T("tableau.sportifs", { n })}`;
  }
  const ligneHtml = (s) => `<div class="lig" data-serie-ligne="${esc(s.id)}"><span class="c"><span class="t-ligne">${ecrire(titreDe(s))}</span><span class="t-secondaire">${ecrire(`${P.heure(s.created_at)}${s.undone_at ? `, ${t("journal.annule")}` : ""}`)}</span></span><span class="co-gestes">${P.petit(t("journal.voir"), { "data-serie-voir": s.id, "aria-haspopup": "dialog", "aria-label": t("journal.voirLe", { quoi: titreDe(s) }) }, "texte")}${s.until && Date.parse(s.until) > Date.now() ? P.petit(UI.texte("commun.annuler"), { "data-serie-annuler": s.id, "aria-label": t("journal.annulerLe", { quoi: titreDe(s) }) }, "texte") : ""}</span></div>`;
  function journalHtml() {
    if (!permis() || (!panne && !journal?.length)) return "";
    if (panne) return P.section(t("journal.titre"), P.panne(t("journal.panne"), { "data-serie-relire": true }), { attrs: { "data-serie-journal": true } });
    const vus = toutVoir ? journal : journal.slice(0, JOURNAL);
    return P.section(t("journal.titre"), `${P.liste(vus.map(ligneHtml))}${vus.length < journal.length ? P.petit(t("journal.avant"), { "data-serie-tout": true }, "texte") : ""}`, { attrs: { "data-serie-journal": true } });
  }
  C.gestes["data-serie-tout"] = () => { toutVoir = true; C.dessiner(); };
  C.gestes["data-serie-relire"] = async (b) => { b.disabled = true; await lire(); C.dessiner(); };
  C.gestes["data-serie-voir"] = async (b, id) => {
    const { ok, valeur: s } = await C.faire(b, (j) => C.rpc("serie", { id }, j, FN), { relit: false });
    if (!ok) return;
    const par = new Map();
    for (const e of s.rows || []) par.set(e.link_id, [...(par.get(e.link_id) || []), e]);
    const dit = (e) => (e.effect === "message" ? t("journal.recu") : e.effect === "program" ? changement(e, s.kind) : `${nomSeance(e)} : ${UI.texte ? changement(e, s.kind).toLocaleLowerCase("fr-FR") : ""}`), sort = (e) => (e.outcome ? t(`issues.${e.outcome}`) : "");
    C.feuille({ titre: titreDe({ ...s, sent: par.size }), large: true, attrs: { "data-serie-detail": id }, contenu: `${P.phrase(`${P.heure(s.created_at)}${s.undone_at ? `. ${t("journal.annuleLe", { jour: P.passe(s.undone_at) })}` : ""}`)}<div class="co-dossiers">${[...par].map(([lien, l]) => `<section class="co-dossier"><p class="t-ligne">${ecrire(l[0].athlete_name || nomDe(lien))}</p><ul class="cm-lignes">${l.map((e) => `<li class="t-secondaire">${ecrire([dit(e), sort(e)].filter(Boolean).join(". "))}</li>`).join("")}</ul></section>`).join("")}</div>` });
  };
  /** Une séance commencée, faite ou refusée ne bouge plus. Une séance acceptée depuis attend sa réponse : le coach ne la reprend pas seul. */
  async function annuler(id) {
    const { ok, valeur } = await C.confirmer({ titre: t("annuler.titre"), phrase: t("annuler.phrase"), oui: t("annuler.oui"), danger: true }, (j) => C.rpc("undo", { id }, j, FN), { relit: false });
    if (!ok) return;
    const c = valeur.counts || {}, gardees = Object.entries(c).filter(([k]) => k.startsWith("kept_")).reduce((n, [, v]) => n + Number(v), 0);
    UI.message({ texte: [t("annuler.fait", { n: c.undone || 0 }), c.asked && t("annuler.demande", { n: c.asked }), gardees && t("annuler.garde", { n: gardees })].filter(Boolean).join(" "), duree: 8000 });
    C.charger();
  }
  C.gestes["data-serie-annuler"] = (_b, id) => annuler(id);

  /** Ce que l'offre ajoute, dit seulement quand cela marche : drapeau ouvert, et serveur prêt. */
  const offreHtml = () => (permis() && !ultra() && C.traiter.ouvert() && (journal !== null) ? P.phrase(t("offre"), { "data-serie-offre": true }) : "");
  /** La case du haut est à moitié pleine quand une partie seulement est choisie. */
  function monter() {
    const c = document.querySelector("[data-choisir-tous]");
    if (c instanceof HTMLInputElement) { const l = C.correspondants(), n = l.filter((x) => choisis.has(x.id)).length; c.indeterminate = n > 0 && n < l.length; }
  }

  C.series = { lire, choisis: () => siens().map((l) => l.id), ouvert, choisit, enMode: () => mode && ouvert() && !C.grand.matches, caseHtml, toutHtml, boutonHtml, barreHtml, journalHtml, programmesHtml, offreHtml, monter };
}))(window);
