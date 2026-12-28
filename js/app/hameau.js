/* TITAN · Le hameau qui prend vie (F24), sur le site : sa page dans l'Aventure, ses habitants, ses décors, et sa ligne sur l'Accueil.
   Chargé seulement quand le drapeau « screens.hameau » est ouvert (js/app/shell.js). Il marche sans l'Atlas, sans réseau et sans rien demander au
   serveur : tout se calcule du journal. Aucune règle ici : js/core/hameau.js. Les images et leur place : js/core/hameau-calques.js. */
(function (root) {
  "use strict";
  const UI = () => root.TitanUI, H = () => root.TitanHameau;
  const T = (cle, v) => UI().texte(`hameau.${cle}`, v);
  const DRAPEAU = "screens.hameau", CLE = "titan_hameau_v1", DOSSIER = "/assets/atlas/hameau/";
  const visiteur = (compte) => String(compte || "").startsWith("guest_");
  const ouvert = () => root.titanFlags?.enabled?.(DRAPEAU, false) === true;
  const atlasOuvert = () => root.titanFlags?.enabled?.("screens.atlas", false) === true;

  /* ---------- Ce que l'appareil garde ---------- */
  const lire = (cle) => { try { return JSON.parse(root.localStorage.getItem(cle) || "null"); } catch { return null; } };
  const garde = (compte) => lire(`${CLE}:${compte}`) || {};
  /** Rend faux sans place sur l'appareil : l'écran marche quand même, et le dit seulement quand la personne arrange son village. */
  function garder(compte, quoi) {
    try { root.localStorage.setItem(`${CLE}:${compte}`, JSON.stringify({ ...garde(compte), ...quoi })); return true; } catch { return false; }
  }
  /** La partie de l'Atlas gardée sur l'appareil, avec le village tel que la dernière action l'a laissé. « sait » : le serveur garde le village. Tant que
      l'écran de passage (N6) n'est pas lu, rien ne part : la première action dirait qu'il l'a été. */
  function partieAtlas(compte) {
    const p = atlasOuvert() ? lire(`titan_atlas_v1:${compte}`) : null, base = p?.base;
    if (!base?.etat) return null;
    const faite = (p.file || []).filter((x) => x.action?.hameau).pop();
    return { etat: faite ? { ...base.etat, hameau: faite.action.hameau } : base.etat, sait: base.hameau === true && !visiteur(compte) && !(base.passage && !p.lu && !base.passage.vu) };
  }
  /** Donne au compte ce qui a été arrangé ici, et garde ici ce que le compte a reçu d'ailleurs. */
  function suivre(compte) {
    let g = garde(compte);
    if (!g.village && !visiteur(compte)) {
      // Le compte vient d'être créé sur cet appareil : le village arrangé avant le suit.
      const suivies = lire("titan_guest_imported_v1"), avant = suivies?.account === compte && garde(root.localStorage.getItem("titan_guest_device_id_v1")).village;
      if (avant) { garder(compte, { village: avant, attend: true }); g = garde(compte); }
    }
    const { village, envoyer } = H().accorder(g, partieAtlas(compte));
    if (envoyer && root.TitanAtlasEtat?.vue?.()) {
      // Noté avant d'agir : l'action redessine l'écran, qui repasse ici.
      garder(compte, { village, attend: false });
      try { root.TitanAtlasEtat.agir({ v: "equiper", hameau: village }); } catch { garder(compte, { attend: true }); /* il attend la prochaine visite */ }
    } else if (!g.attend && JSON.stringify(village) !== JSON.stringify(H().ranger(g.village))) garder(compte, { village });
  }
  /** Tout ce qu'un écran demande aux règles, pour ce compte. Les ouvrages viennent de la copie que l'Atlas garde, s'il est ouvert. */
  function options(compte, now = new Date()) {
    const g = garde(compte), atlas = partieAtlas(compte);
    return { visiteur: visiteur(compte), now, memoire: g.memoire || null, village: H().accorder(g, atlas).village, parles: g.parles || [], atlas: atlas?.etat || null,
      entier: visiteur(compte) || Boolean(root.titanHistoryCoverageOf?.(compte)?.complete) };
  }
  /** L'état du village. La première lecture d'un journal entier donne tout d'un coup : rien n'est « nouveau » pour un compte qui a déjà des séances. */
  function lireEtat(compte, logs) {
    const o = options(compte), e = H().etat(logs, o);
    if (o.entier) garder(compte, { memoire: H().retenir(o.memoire, e, { vu: !o.memoire }) });
    return e;
  }
  /** Ce que la personne n'a pas encore vu ici : { genre: "stade", id } ou { genre: "habitant", id }, sinon null. */
  function nouveau(compte, e) {
    const m = garde(compte).memoire;
    if (!m) return null;
    if (e.stade > m.vu) return { genre: "stade", id: e.id };
    const id = e.habitants.find((x) => !m.vus.includes(x) && ecrit(x));
    return id ? { genre: "habitant", id } : null;
  }

  /* ---------- Ce qui se dit ---------- */
  /** Un habitant sans texte n'est pas encore écrit : il attend, l'écran ne le montre pas. */
  const ecrit = (id) => Boolean(root.TITAN_TEXTES?.hameau?.habitant?.[id]?.nom);
  const nomVillage = (e) => e.village.nom || T("titre");
  function dire(m) {
    if (!m) return "";
    if (m.genre === "stade") return T("bouge.stade", { suite: T(`suite.${m.id}`) });
    return m.genre === "habitant" ? T("bouge.habitant", { nom: T(`habitant.${m.id}.nom`) }) : T(`geste.${m.id}`);
  }
  /** Un appareil neuf ne connaît pas encore le village : la raison de l'attente, ou null. Rien n'est montré d'un état qui n'est pas le vrai. */
  const attente = (e) => (e.connu ? null : root.navigator?.onLine === false ? "horsLigne" : root.titanJournalEnPanne ? "panne" : "encore");
  /** La place de l'image, à sa taille, avec la raison. Le vrai village la remplit d'un coup. */
  function attenteHtml(raison) {
    const { ecrire, icone, bouton, texte } = UI();
    return `<div class="ha-page" aria-busy="${raison === "encore"}"><div class="ha-image vide" aria-hidden="true">${icone("home")}</div><div class="ha-cote"><div role="status"><p class="t-texte" data-attente="${raison}">${ecrire(T(`attente.${raison}`))}</p><p class="t-secondaire">${ecrire(T("attente.calme"))}</p></div>${raison === "panne" ? bouton({ libelle: texte("commun.reessayer"), genre: "second", attrs: { "data-ha": "relire" } }) : ""}</div></div>`;
  }
  function resteHtml(e) {
    const { ecrire } = UI();
    if (!e.suivant) return `<p class="t-secondaire" data-complet>${ecrire(T("complet"))}</p>`;
    if (e.reste === null) return `<p class="t-secondaire" data-incomplet>${ecrire(T("incomplet"))}</p>`;
    return `<p class="t-ligne" data-reste="${e.reste}">${ecrire(T("reste", { n: e.reste, suite: T(`suite.${e.suivant}`) }))}</p>${atlasOuvert() ? `<p class="t-secondaire">${ecrire(T("ouvrage"))}</p>` : ""}`;
  }

  /* ---------- L'image ---------- */
  const pourcent = ([g, h, l, t]) => `left:${g}%;top:${h}%;width:${l}%;height:${t}%`;
  /** Le village : les couches de son état, ses décors, et le point où quelque chose vient de bouger. depuis : l'état déjà vu, dont la suite apparaît. */
  function imageHtml(e, l, { depuis = e.stade, bouge = null, neuf = null } = {}) {
    const { esc, icone } = UI(), c = H().couches(e.stade, l);
    const lumiere = T(`moment.${l.moment}`, { saison: T(`saison.${l.saison}`) }), alt = T("image", { nom: nomVillage(e), etat: T(`etat.${e.id}`), lumiere });
    if (!c) return `<div class="ha-image vide" role="img" aria-label="${esc(alt)}"></div>`;
    const images = c.images.map((x) => `<img src="${DOSSIER}${x.fichier}.webp" alt="" style="${pourcent(x.place)}" data-couche="${x.etat}"${x.etat > depuis ? " data-neuve" : ""} decoding="async">`).join("");
    const decors = H().poses(e.village, l).map((x) => {
      const p = H().PLACES.find((y) => y.id === x.place), la = `data-decor="${x.decor}" data-place="${x.place}"`;
      return x.fichier ? `<img src="${DOSSIER}${x.fichier}.webp" alt="" style="${pourcent(x.cadre)}" ${la} decoding="async">` : `<i class="ha-decor" ${la} style="left:${p.x}%;top:${p.y}%">${icone("pin")}</i>`;
    }).join("");
    const gens = H().presents(e.habitants.filter(ecrit), l, e.stade).map((x) => `<img src="${DOSSIER}${x.fichier}.webp" alt="" style="${pourcent(x.cadre)}" data-gens="${x.id}"${neuf === x.id ? " data-neuve" : ""} decoding="async">`).join("");
    const g = bouge?.genre === "geste" ? H().GESTES.find((x) => x.id === bouge.id) : null;
    return `<div class="ha-image" role="img" aria-label="${esc(alt)}" data-etat="${e.stade}" data-ambiance="${c.ambiance}"${c.voile ? ` data-voile="${c.voile}"` : ""}>${images}${gens}${decors}<b aria-hidden="true"></b>${g ? `<i class="ha-bouge" data-geste="${g.id}" style="left:${g.x}%;top:${g.y}%"></i>` : ""}</div>`;
  }

  /* ---------- La page ---------- */
  function pageHtml(e, l, { neuf = null, bouge = null, depuis = e.stade } = {}) {
    if (!e.connu) return attenteHtml(attente(e));
    const u = UI(), { ecrire, rangee, bouton } = u, gens = e.habitants.filter(ecrit), dit = dire(neuf || bouge);
    const liste = gens.map((id) => rangee({ titre: T(`habitant.${id}.nom`), detail: T(`habitant.${id}.role`), action: true, attrs: { "data-ha": "parler", "data-id": id, "aria-haspopup": "dialog" } })).join("");
    return `<div class="ha-page">${imageHtml(e, l, { depuis, bouge, neuf: neuf?.genre === "habitant" ? neuf.id : null })}<div class="ha-cote"><div><p class="t-texte" data-phrase>${ecrire(T(`etat.${e.id}`))}</p>${dit ? `<p class="ha-neuf t-ligne" role="status" data-neuf="${(neuf || bouge).genre}">${ecrire(dit)}</p>` : ""}${resteHtml(e)}</div>
      <section aria-labelledby="ha-gens"><h2 class="t-section" id="ha-gens">${ecrire(T("gens.titre"))}</h2>${liste ? `<div>${liste}</div>` : `<p class="t-secondaire">${ecrire(T("gens.vide"))}</p>`}</section>
      ${bouton({ libelle: T("arranger.ouvrir"), genre: "second", attrs: { "data-ha": "arranger", "aria-haspopup": "dialog" } })}</div></div>`;
  }
  /** La ligne de l'Accueil : ce qui est neuf, sinon ce qui vient. */
  function ligneHtml(e, neuf = null) {
    const raison = attente(e), detail = raison ? T(`attente.${raison}`) : neuf ? dire(neuf) : e.reste !== null && e.suivant ? T("reste", { n: e.reste, suite: T(`suite.${e.suivant}`) }) : T(`etat.${e.id}`);
    return UI().rangee({ visuel: `<span class="sp">${UI().icone("home")}</span>`, titre: nomVillage(e), detail, href: "/adventure#hameau", attrs: { "data-hameau": raison ? "attente" : neuf ? "neuf" : "ligne" } });
  }

  /* ---------- La fin d'une séance (js/app/moment.js) ---------- */
  /** Ce que cette séance change au village, en une ligne : { ligne, detail, mouvement, etat }, ou null. Le hameau passe après tout le reste. */
  function moment(seance, logs, id) {
    const o = options(id), m = H().mouvement(seance, logs, o);
    if (!m || (m.genre === "habitant" && !ecrit(m.id))) return null;
    const e = H().etat(logs, o);
    return { ligne: dire(m), detail: e.suivant && e.reste !== null ? T("reste", { n: e.reste, suite: T(`suite.${e.suivant}`) }) : "", mouvement: m, etat: e };
  }
  function sceneHtml({ mouvement: m, etat: e, ligne }, l) {
    const { ecrire, bouton } = UI(), stade = m.genre === "stade";
    return `${imageHtml(e, l, { depuis: stade ? m.de : e.stade, neuf: stade ? null : m.id })}<div class="ha-texte"><h2 class="t-ouverture" id="ha-scene" tabindex="-1" autofocus>${ecrire(ligne)}</h2><p class="t-secondaire">${ecrire(stade ? T(`etat.${e.id}`) : T(`habitant.${m.id}.role`))}</p>${bouton({ libelle: T("continuer"), attrs: { "data-continuer": true } })}</div>`;
  }

  const api = { DRAPEAU, ouvert, options, lireEtat, nouveau, dire, garde, garder, suivre, imageHtml, pageHtml, ligneHtml, nomVillage, moment, sceneHtml };
  root.TitanHameauVue = api;
  if (typeof module !== "undefined") module.exports = api;
  if (typeof document === "undefined") return;

  const compte = () => root.state?.user?.id, journal = () => root.TitanData?.logs?.() || [];
  /** Ce que cette visite montre de neuf : décidé à l'arrivée, gardé tant que la page reste ouverte, même si elle se redessine. */
  let visite = null, hote = null;
  function arriver(id, e) {
    const m = garde(id).memoire, logs = journal(), o = options(id), dernier = root.TitanProgress.activeLogs(logs).sort((a, b) => Date.parse(b.date) - Date.parse(a.date))[0];
    const neuf = nouveau(id, e), geste = !neuf && dernier && garde(id).geste !== idDe(dernier) ? H().mouvement(dernier, logs, o) : null;
    visite = { id, stade: e.stade, neuf, bouge: geste?.genre === "geste" ? geste : null, depuis: m ? Math.min(m.vu, e.stade) : e.stade };
    visite.derniere = dernier ? idDe(dernier) : null;
  }
  /** Ce qui vient d'être montré ne sera plus neuf. Avec un journal incomplet, l'écran montre déjà la nouveauté, et la note quand la suite arrive.
      Un habitant qui vient d'arriver, lui, reste neuf jusqu'à la première parole. */
  function noter(id, e) {
    const o = options(id);
    if (visite.note || !o.entier) return;
    visite.note = garder(id, { memoire: H().retenir(o.memoire, e, { vu: visite.neuf?.genre !== "habitant" }), ...(visite.derniere ? { geste: visite.derniere } : {}) });
  }
  const idDe = (l) => l?.client_event_id || l?.details?.client_event_id || l?.id;
  function dessiner(zone, titre) {
    const id = compte();
    if (!id) return;
    suivre(id);
    const e = lireEtat(id, journal());
    hote = { zone, titre };
    if (!e.connu) visite = null;
    else {
      if (!visite || visite.id !== id || visite.stade !== e.stade) arriver(id, e);
      noter(id, e);
    }
    titre(nomVillage(e), "", "");
    UI().poser(zone, pageHtml(e, H().lumiere(), visite || {}));
    if (e.connu) devoiler(zone.querySelector(".ha-image"));
  }
  /** Le village se montre d'un seul coup, une fois ses couches décodées. S'il en manque une, il s'arrête à l'état d'avant : la suite serait posée sur
      rien. Un réseau muet n'envoie ni image ni erreur : après trois secondes, le village paraît avec ce qu'il a, et se complète ensuite. */
  const suivies = new WeakSet();
  function devoiler(boite) {
    if (!boite || suivies.has(boite)) return;
    suivies.add(boite);
    const images = [...boite.querySelectorAll("img")], la = images.map(() => false);
    const montrer = () => {
      const manque = Math.min(...images.map((i, k) => (!la[k] && i.dataset.couche ? Number(i.dataset.couche) : Infinity)));
      images.forEach((i, k) => { i.style.visibility = la[k] && la[0] && Number(i.dataset.couche || 0) < manque ? "" : "hidden"; });
      boite.dataset.pret = "";
    };
    const attente = setTimeout(montrer, 3000);
    void Promise.all(images.map((i, k) => i.decode().then(() => { la[k] = true; if ("pret" in boite.dataset) montrer(); }, () => {}))).then(() => { clearTimeout(attente); montrer(); });
  }
  const redessiner = () => { if (hote?.zone.isConnected && !hote.zone.hidden) dessiner(hote.zone, hote.titre); };
  /** Relit le journal. Le site ne le fait pas seul quand le réseau revient. */
  let lecture = null;
  function relire() {
    const id = compte();
    if (lecture || !id || lireEtat(id, journal()).connu) return;
    root.titanJournalEnPanne = false;
    redessiner();
    lecture = Promise.resolve().then(() => root.syncWithSupabase?.()).catch(() => {}).then(() => {
      lecture = null;
      if (compte() !== id) return;
      if (root.navigator?.onLine !== false && !lireEtat(id, journal()).connu) root.titanJournalEnPanne = true;
      redessiner();
    });
  }
  const quitter = () => { visite = null; hote = null; };

  /** La grande scène, pour un état nouveau ou quelqu'un qui arrive : moins d'une seconde, un geste la pose. Un petit changement n'a que sa ligne sur
      l'écran de fin et attend dans le village : une scène après chaque séance lasserait. suite : appelée une fois, sur « Continuer ». */
  function montrer({ moment: vie, compte: id, suite = null }) {
    if (vie.mouvement.genre === "geste") { suite?.(); return null; }
    if (document.querySelector('[data-test="hameau"][open]')) return null;
    const d = document.createElement("dialog");
    d.className = "titan ha-dialogue";
    d.dataset.space = "aventure"; d.dataset.test = "hameau";
    d.setAttribute("aria-labelledby", "ha-scene");
    d.innerHTML = sceneHtml(vie, H().lumiere());
    // Montrée une fois, même si la page se ferme au milieu.
    garder(id, { memoire: H().apresScene(garde(id).memoire, vie.etat, vie.mouvement) });
    document.body.append(d);
    d.showModal();
    devoiler(d.querySelector(".ha-image"));
    UI().suivreRetour(d);
    let finie = false;
    const fermer = () => { if (d.open) d.close(); }, poser = () => d.getAnimations({ subtree: true }).forEach((a) => a.finish());
    d.addEventListener("pointerdown", poser);
    d.addEventListener("keydown", (e) => { if (e.key !== "Escape") poser(); });
    d.addEventListener("click", (e) => {
      poser();
      if (finie || !(e.target instanceof Element && e.target.closest("[data-continuer]"))) return;
      finie = true; fermer(); suite?.();
    });
    root.addEventListener("titan:account-changing", fermer);
    d.addEventListener("close", () => { root.removeEventListener("titan:account-changing", fermer); d.remove(); });
    return d;
  }

  /* ---------- Parler ---------- */
  function parler(id) {
    const c = compte(), u = UI(), { ecrire, bouton } = u, mot = H().parole(id, journal(), options(c)), nom = T(`habitant.${id}.nom`), t = (x) => T(`habitant.${id}.${x}`);
    const d = u.feuille({ titre: nom, espace: "aventure", contenu: `<div class="ha-parole" data-parole="${mot}"><p class="t-secondaire">${ecrire(t("role"))}</p><div aria-live="polite" data-dit><p class="t-titre">${ecrire(t(mot))}</p>${mot === "arrivee" ? "" : `<p class="t-texte">${ecrire(t("scene"))}</p>`}</div>
      <div class="ha-gestes">${mot === "arrivee" ? "" : bouton({ libelle: t("choix"), attrs: { "data-scene": true } })}${bouton({ libelle: mot === "arrivee" ? u.texte("commun.fermer") : T("gens.autre"), genre: "texte", attrs: { "data-fermer": true } })}</div></div>` });
    d.dataset.feuille = "hameau-parler";
    const { memoire: m, parles = [] } = garde(c);
    garder(c, { ...(m && !m.vus.includes(id) ? { memoire: { ...m, vus: [...m.vus, id] } } : {}), ...(parles.includes(id) ? {} : { parles: [...parles, id] }) });
    d.addEventListener("click", (ev) => {
      const b = ev.target instanceof Element ? ev.target.closest("[data-scene]") : null;
      if (!b) return;
      d.querySelector("[data-dit]").innerHTML = `<p class="t-titre">${ecrire(t("suite"))}</p>`;
      b.remove();
      d.querySelector(".ha-gestes [data-fermer] span").textContent = u.texte("commun.fermer");
      d.querySelector(".ha-gestes [data-fermer]").focus({ preventScroll: true });
    });
  }

  /* ---------- Arranger ---------- */
  function arranger() {
    const c = compte(), u = UI(), { ecrire } = u;
    let place = H().PLACES[0].id;
    const etat = () => H().etat(journal(), options(c));
    const contenu = () => {
      const e = etat(), mis = e.village.decors[place] || "";
      return `<div class="ha-arranger"><form data-nom>${u.champ({ id: "ha-nom", libelle: `${T("arranger.nom")}. ${T("arranger.nomAide")}`, valeur: e.village.nom, taille: "texte", clavier: "text", attrs: { maxlength: H().NOM_MAX } })}</form>
        <p class="t-secondaire">${ecrire(T("arranger.aide"))}</p>
        ${u.choix({ nom: T("arranger.ouvrir"), options: H().PLACES.map((p) => ({ id: p.id, libelle: T(`place.${p.id}`) })), actif: place, attrs: { "data-places": true } })}
        <div class="ha-decors" role="group" aria-label="${u.esc(T(`place.${place}`))}">${["", ...e.offerts].map((x) => u.filtre({ libelle: x ? T(`decor.${x}`) : T("arranger.rien"), actif: x === mis, attrs: { "data-poser": x || "rien" } })).join("")}</div>
        <p class="t-legende">${ecrire(T(partieAtlas(c)?.sait ? "arranger.compte" : "arranger.appareil"))}</p></div>`;
    };
    const d = u.feuille({ titre: T("arranger.ouvrir"), espace: "aventure", contenu: "<div data-arranger></div>", surFermeture: redessiner }), zone = d.querySelector("[data-arranger]");
    d.dataset.feuille = "hameau-arranger";
    const refaire = () => u.poser(zone, contenu());
    const ranger = (village) => { if (garder(c, { village, attend: !visiteur(c) })) suivre(c); else u.message({ texte: T("arranger.plein") }); };
    const nommer = () => { const champ = zone.querySelector("#ha-nom"), v = etat().village, nom = H().nomPropre(champ.value); champ.value = nom; if (nom !== v.nom) ranger({ ...v, nom }); };
    d.addEventListener("titan:choix", (ev) => { const x = ev.detail?.choix; if (x && x !== place) { nommer(); place = x; refaire(); } });
    d.addEventListener("click", (ev) => {
      const b = ev.target instanceof Element ? ev.target.closest("[data-poser]") : null;
      if (!b) return;
      nommer();
      const e = etat(), v = H().poser(e.village, place, b.dataset.poser === "rien" ? "" : b.dataset.poser, e.stade);
      if (v) { ranger(v); refaire(); redessiner(); }
    });
    d.addEventListener("change", (ev) => { if (ev.target?.id === "ha-nom") nommer(); });
    d.addEventListener("submit", (ev) => { ev.preventDefault(); nommer(); d.close(); });
    refaire();
  }

  function toucher(b) {
    if (b.dataset.ha === "parler") parler(b.dataset.id);
    else if (b.dataset.ha === "arranger") arranger();
    else if (b.dataset.ha === "relire") relire();
    else return false;
    return true;
  }
  root.addEventListener("titan:account-changing", quitter);
  for (const ev of ["titan:atlas-updated", "titan:history-error", "offline"]) root.addEventListener(ev, redessiner);
  root.addEventListener("online", () => { redessiner(); relire(); });
  Object.assign(api, { dessiner, quitter, toucher, montrer });
})(typeof window === "undefined" ? globalThis : window);
