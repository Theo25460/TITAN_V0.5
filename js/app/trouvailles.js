/* TITAN · Les trouvailles et le compagnon (F25), sur le site : leur page dans l'Aventure, leur ligne sur l'Accueil et dans le Carnet, et leur scène de fin
   de séance. Chargé seulement quand le drapeau « screens.trouvailles » est ouvert (js/app/shell-nav.js). Tout se calcule du journal : rien n'est demandé au
   serveur. Le village ouvert, le jeu à part n'existe plus : c'est le renard du village qui rapporte, et cette page devient sa tanière, sans autre animal.
   Aucune règle ici : js/core/trouvailles.js et js/core/compagnon.js. Une image absente laisse son cadre et son nom : elle n'arrête rien. */
(function (root) {
  "use strict";
  const UI = () => root.TitanUI, C = () => root.TitanTrouvailles, K = () => root.TitanCompagnon;
  const T = (cle, v) => UI().texte(`trouvailles.${cle}`, v);
  const DRAPEAU = "screens.trouvailles", CLE = "titan_trouvailles_v1", OBJETS = "/assets/atlas/trouvailles/", SCENES = "/assets/atlas/compagnon/";
  const visiteur = (compte) => String(compte || "").startsWith("guest_");
  const ouvert = () => root.titanFlags?.enabled?.(DRAPEAU, false) === true, taniere = () => root.titanTaniere?.() === true;

  /* ---------- Ce que l'appareil garde ---------- */
  /** { carnet, compagnon } : les deux mémoires ; { qui, decor } : qui accompagne, et devant quel paysage. */
  const garde = (compte) => { try { return JSON.parse(root.localStorage.getItem(`${CLE}:${compte}`) || "null") || {}; } catch { return {}; } };
  /** Rend faux sans place sur l'appareil : l'écran marche quand même. */
  function garder(compte, quoi) {
    try { root.localStorage.setItem(`${CLE}:${compte}`, JSON.stringify({ ...garde(compte), ...quoi })); return true; } catch { return false; }
  }
  /** Ce qu'il faut aux deux règles, pour ce compte. */
  function options(compte, now = new Date()) {
    const g = garde(compte), commun = { visiteur: visiteur(compte), now, entier: visiteur(compte) || Boolean(root.titanHistoryCoverageOf?.(compte)?.complete) };
    return { carnet: { ...commun, memoire: g.carnet || null }, compagnon: { ...commun, memoire: g.compagnon || null, choix: g.qui }, entier: commun.entier, decor: g.decor };
  }
  /** Le carnet et le compagnon d'aujourd'hui : { carnet, compagnon, decor }. La première lecture d'un journal entier donne tout d'un coup : rien n'est
      « nouveau » pour un compte qui a déjà des séances. */
  function lireEtat(compte, logs) {
    const o = options(compte), carnet = C().etat(logs, o.carnet), compagnon = taniere() ? K().auVillage() : K().etat(logs, o.compagnon);
    if (o.entier) garder(compte, { carnet: C().retenir(o.carnet.memoire, carnet, { vue: !o.carnet.memoire }), ...(!taniere() && { compagnon: K().retenir(o.compagnon.memoire, compagnon, { vu: !o.compagnon.memoire }) }) });
    return { carnet, compagnon, decor: C().decor(carnet, o.decor) };
  }
  const eues = (e) => e.carnet.pages.flatMap((p) => p.trouvailles.filter((t) => t.eue).map((t) => t.id));
  /** Les trouvailles que la personne n'a pas encore vues ici. */
  function neuves(compte, e) {
    const m = garde(compte).carnet;
    return m ? eues(e).filter((id) => !m.vues.includes(id)) : [];
  }
  /** Un appareil neuf ne connaît pas encore le carnet : la raison de l'attente, ou null. */
  const attente = (compte) => root.TitanData.attenteJournal(Boolean(garde(compte).carnet));

  /* ---------- Ce qui se dit ---------- */
  const nom = (id) => T(`${id}.nom`);
  const compter = (p) => T("compte", { n: p.eues, sur: p.sur });
  const pageDe = (e, id) => e.carnet.pages.find((p) => p.id === id);
  /** Trois sports de ce milieu, ceux de la personne d'abord : « course à pied, marche, vélo ». Une précision entre parenthèses ne se répète pas ici. */
  function sportsDe(milieu, logs) {
    root.TitanSports.ensure?.();
    return C().exemples(milieu, logs).map((s) => root.TitanSports.label(s).replace(/\s*\(.*\)/, "")).map((s) => s.charAt(0).toLocaleLowerCase("fr") + s.slice(1)).join(", ");
  }
  /** Comment trouver celle-ci, une phrase par chemin. La page montre la première, sa feuille les montre toutes. */
  function cheminsDe(e, id, logs) {
    const c = C().chemins(e.carnet, id);
    if (!c) return [];
    const ici = c.ici ? T("ici", { n: c.ici, sports: sportsDe(c.page, logs) }) : "", ailleurs = c.ailleurs ? T("ailleurs", { n: c.ailleurs.dans, sports: sportsDe(c.ailleurs.milieu, logs) }) : "";
    const varier = c.condition ? `${T(`condition.${c.condition.genre}`, { n: c.condition.sur })}${c.condition.fait ? ` ${T("dejaFait", { n: c.condition.fait, sur: c.condition.sur })}` : ""}` : "";
    return [varier, ici, ailleurs].filter(Boolean);
  }
  /* ---------- Les images ---------- */
  /** eue : ses couleurs. Sinon son ombre, un fichier à part : sa forme en gris, son relief en creux. */
  const objet = (id, eue = true, { grande = false, vite = false } = {}) => `<img src="${OBJETS}${id}${eue ? (grande ? "" : "-p") : "-o"}.webp" alt="" width="${eue && grande ? 480 : 240}" height="${eue && grande ? 480 : 240}" decoding="async"${vite ? "" : ' loading="lazy"'}>`;
  const vignette = (id, eue) => `<span class="tr-vignette"${eue ? "" : " data-ombre"}>${objet(id, eue)}</span>`;
  /** Le compagnon devant son paysage : deux images de même cadre. Avant la première journée active, deux oreilles dépassent de l'herbe. */
  function sceneImage(c, decor, geste) {
    const la = c.age ? K().image(c, geste || c.geste) : "attend";
    return `<img class="tr-loin" src="${SCENES}paysage-${decor}.webp" alt="" width="640" height="824" decoding="async"><img class="tr-pres" src="${SCENES}${la}.webp" alt="" width="640" height="824" decoding="async"${c.age ? ` data-repli="${SCENES}${K().image(c, "assis")}.webp"` : ""}>`;
  }
  const bas = (s) => s.charAt(0).toLowerCase() + s.slice(1);
  const phraseDe = (c, geste) => (c.age ? T(`geste.${geste || c.geste}`, { qui: T(`qui.${c.qui}`) }) : T("compagnon.arrive"));
  /** Ce qui vient pour lui : son prochain âge, ou l'animal que l'on va rencontrer s'il est plus proche. */
  function suiteDe(c) {
    const { suivant: s, prochain: p } = c;
    if (!c.age || (!s && !p)) return "";
    return p && (!s || p.reste < s.reste) ? T("compagnon.rencontre", { n: p.reste, qui: T(`une.${p.id}`) }) : T("compagnon.reste", { n: s.reste, suite: bas(T(`age.${s.id}`)) });
  }

  /* ---------- La page ---------- */
  const attenteHtml = (raison) => `<div class="tr-page"><div class="tr-scene vide" aria-hidden="true">${UI().icone("heart")}</div><div class="tr-carnet">${UI().attenteJournal({ raison, suite: T(taniere() ? "taniere.attente" : "attente") })}</div></div>`;
  function compagnonHtml(e, geste) {
    const u = UI(), c = e.compagnon, phrase = phraseDe(c, geste), dit = suiteDe(c), choix = !taniere() && (c.venus.length || C().decors(e.carnet).length > 1);
    const image = sceneImage(c, e.decor, geste), cadre = `data-qui="${c.qui}" data-geste="${geste || c.geste}" data-decor="${e.decor}"`;
    return `<section class="tr-compagnon" aria-label="${u.esc(T(taniere() ? "qui.renard" : "compagnon.titre"))}">${c.age && c.poses.length > 1
      ? `<button type="button" class="tr-scene" data-tr="geste" ${cadre} aria-label="${u.esc(`${phrase} ${T("compagnon.toucher")}`)}">${image}</button>` : `<div class="tr-scene" role="img" ${cadre} aria-label="${u.esc(phrase)}">${image}</div>`}
      <div class="tr-mots"><p class="t-ligne" data-phrase aria-live="polite">${u.ecrire(phrase)}</p>${dit ? `<p class="t-secondaire" data-reste>${u.ecrire(dit)}</p>` : ""}${choix ? u.bouton({ libelle: T("compagnon.choisir"), genre: "second", petit: true, attrs: { "data-tr": "choisir", "aria-haspopup": "dialog" } }) : ""}</div></section>`;
  }
  function chercherHtml(e, logs) {
    const u = UI(), liste = C().aChercher(e.carnet);
    if (!e.carnet.entier) return `<p class="t-secondaire" data-incomplet>${u.ecrire(T("incomplet"))}</p>`;
    if (e.carnet.total >= e.carnet.sur) return `<p class="t-texte" data-complet>${u.ecrire(T("toutes"))}</p>`;
    return `<section aria-labelledby="tr-prochaine"><h2 class="t-section" id="tr-prochaine">${u.ecrire(T("chercher.titre", { n: liste.length }))}</h2><div>${liste.map((x) => u.rangee({
      visuel: vignette(x.id, false), titre: nom(x.id), detail: x.milieu ? T("ici", { n: x.dans, sports: sportsDe(x.milieu, logs) }) : cheminsDe(e, x.id, logs)[0], action: true, chevron: false,
      attrs: { "data-tr": "voir", "data-id": x.id, "aria-haspopup": "dialog", "data-chercher": x.milieu || "varier" } })).join("")}</div></section>`;
  }
  function carnetHtml(e, { page, neuves: n = [] }) {
    const u = UI(), p = pageDe(e, page) || e.carnet.pages[0];
    const onglets = e.carnet.pages.map((x) => `<button type="button" role="tab" id="tr-onglet-${x.id}" data-tr="page" data-page="${x.id}" aria-selected="${x === p}" aria-controls="tr-feuillet"${x.complete ? " data-complete" : ""}${x === p ? "" : ' tabindex="-1"'}>${u.ecrire(T(`milieu.${x.id}`))}${x.complete ? `${u.icone("check")}<span class="hors-ecran">, ${u.ecrire(compter(x))}</span>` : ""}${x !== p && x.trouvailles.some((t) => n.includes(t.id)) ? '<i class="point" aria-hidden="true"></i>' : ""}</button>`).join("");
    const cases = p.trouvailles.map((t) => `<li><button type="button" data-tr="voir" data-id="${t.id}" aria-haspopup="dialog"${t.eue ? "" : ` data-ombre aria-label="${u.esc(T("ombre", { nom: nom(t.id) }))}"`}${n.includes(t.id) ? " data-neuve" : ""}>${objet(t.id, t.eue)}<span>${u.ecrire(nom(t.id))}</span>${n.includes(t.id) ? `<span class="hors-ecran">, ${u.ecrire(T("nouvelle"))}</span>` : ""}</button></li>`).join("");
    const fin = p.complete ? `<div class="tr-finie"><p>${u.ecrire(T("complete"))}</p>${e.decor === p.id ? "" : u.bouton({ libelle: T(taniere() ? "taniere.mettre" : "mettre"), genre: "second", petit: true, attrs: { "data-tr": "mettre", "data-decor": p.id } })}</div>` : "";
    return `<section class="tr-livre" aria-label="${u.esc(T("pages"))}"><div class="tr-onglets" role="tablist" aria-label="${u.esc(T("pages"))}">${onglets}</div>
      <div class="tr-feuillet" id="tr-feuillet" role="tabpanel" aria-labelledby="tr-onglet-${p.id}" data-feuillet="${p.id}"><p class="tr-compte">${u.ecrire(compter(p))}</p><ul class="tr-grille">${cases}</ul>${fin}</div></section>`;
  }
  /** vue : { page, neuves, geste }, décidée à l'arrivée et changée du doigt. */
  const pageHtml = (e, logs, vue, raison = null) => (raison ? attenteHtml(raison) : `<div class="tr-page" data-total="${e.carnet.total}">${compagnonHtml(e, vue.geste)}<div class="tr-carnet">${chercherHtml(e, logs)}${carnetHtml(e, vue)}</div></div>`);
  /** La page à ouvrir : celle d'une nouveauté, sinon la plus pratiquée qui n'est pas finie, sinon celle de la prochaine trouvaille, sinon la première. */
  function premierePage(e, n) {
    const [x] = C().aChercher(e.carnet), page = (ids) => e.carnet.pages.find((p) => p.trouvailles.some((t) => ids.includes(t.id)));
    return (page(n) || e.carnet.pages.filter((p) => !p.complete && p.journees).sort((a, b) => b.journees - a.journees)[0] || page(x ? [x.id] : []) || e.carnet.pages[0]).id;
  }

  /** La ligne de l'Accueil et du Carnet : la dernière trouvaille pas encore vue, sinon la prochaine. vecu : dans le Carnet, qui garde ce qui est fait et
      ne pose jamais de condition (L5), le compte et une trouvaille déjà eue. */
  function ligneHtml(e, n = [], raison = null, vecu = false) {
    const id = n.at(-1), [x] = vecu ? [] : C().aChercher(e.carnet), eue = vecu ? id || eues(e).at(-1) : id, compte = T("compte", { n: e.carnet.total, sur: e.carnet.sur });
    const detail = raison ? UI().texte(`commun.journal.${raison}`) : id ? nom(id) : x?.dans ? T("bientot", { n: x.dans, nom: nom(x.id) }) : compte, montre = raison ? null : eue || x?.id;
    return UI().rangee({ visuel: montre ? vignette(montre, Boolean(eue)) : `<span class="sp">${UI().icone("journal")}</span>`, titre: T(id && !raison ? "nouvelle" : "titre"), detail, href: "/adventure#trouvailles",
      attrs: { "data-trouvailles": raison ? "attente" : id ? "neuve" : "ligne", ...(raison ? { "data-journal": raison } : {}) } });
  }

  /* ---------- La fin d'une séance (js/app/moment.js) ---------- */
  /** Ce que cette séance rapporte, en une ligne et une scène, ou null : { trouvailles, page, gagne, etat }. gagne : ce que le compagnon y gagne. */
  function moment(seance, logs, compte) {
    const o = options(compte), s = C().scene(seance, logs, o.carnet), chez = taniere(), g = chez ? null : K().nouveau(seance, logs, o.compagnon);
    if (!s && !g) return null;
    const carnet = s?.etat || C().etat(logs, o.carnet), compagnon = chez ? K().auVillage("porte") : g?.etat || K().etat(logs, o.compagnon);
    return { trouvailles: s?.trouvailles || [], page: s?.page || null, gagne: g ? { age: g.age, gestes: g.gestes, venus: g.venus } : null, etat: { carnet, compagnon, decor: C().decor(carnet, o.decor) } };
  }
  const quiGagne = (c, g) => (g.venus.length ? { titre: T("compagnon.venu", { qui: T(`une.${g.venus[0]}`) }), c: { ...c, qui: g.venus[0], geste: "assis" } }
    : g.age ? { titre: g.age === K().AGES[0].id ? T("compagnon.premier") : T("compagnon.grandi", { qui: T("qui.renard") }), c: { ...c, qui: "renard", geste: "assis" } } : { titre: T("compagnon.appris"), c: { ...c, qui: "renard", geste: g.gestes.at(-1) } });
  /** Où elle se range : « Le chemin : 3 sur 10 ». */
  const rangementDe = (e, id) => { const p = pageDe(e, C().trouvaille(id).page); return `${T(`milieu.${p.id}`)} : ${compter(p)}`; };
  function momentHtml(m) {
    const { rangee } = UI(), [id] = m.trouvailles, g = m.gagne && quiGagne(m.etat.compagnon, m.gagne);
    return id ? rangee({ visuel: vignette(id, true), titre: taniere() ? T("taniere.ligne", { nom: nom(id) }) : nom(id), detail: m.page ? T("complete") : rangementDe(m.etat, id), attrs: { "data-moment": "trouvaille" } })
      : rangee({ visuel: `<span class="sp">${UI().icone("heart")}</span>`, titre: g.titre, detail: suiteDe(m.etat.compagnon), attrs: { "data-moment": "compagnon" } });
  }
  /** La grande scène : le compagnon quand il a grandi ou que quelqu'un arrive, sinon la trouvaille qui prend ses couleurs. L'autre tient en une ligne. */
  function sceneHtml(m) {
    const u = UI(), { ecrire } = u, [id] = m.trouvailles, g = m.gagne && quiGagne(m.etat.compagnon, m.gagne), suite = u.bouton({ libelle: T("continuer"), attrs: { "data-continuer": true } });
    const objets = m.trouvailles.map((x) => `<div class="tr-gain">${vignette(x, true)}<div><p class="tr-nom">${ecrire(nom(x))}</p><p>${ecrire(rangementDe(m.etat, x))}</p></div></div>`);
    if (taniere()) return `<div class="tr-scene" role="img" data-qui="renard" data-geste="porte" aria-label="${u.esc(phraseDe(m.etat.compagnon))}">${sceneImage(m.etat.compagnon, m.etat.decor)}</div>
      <div class="tr-texte"><h2 class="t-ouverture" id="tr-scene" tabindex="-1" autofocus>${ecrire(T("taniere.rapporte", { n: m.trouvailles.length }))}</h2>${objets.join("")}${m.page ? `<p class="tr-page-finie">${ecrire(T("complete"))}</p>` : ""}${suite}</div>`;
    if (g && (m.gagne.age || m.gagne.venus.length || !id)) return `<div class="tr-scene" role="img" data-qui="${g.c.qui}" data-geste="${g.c.geste}" aria-label="${u.esc(phraseDe(g.c))}">${sceneImage(g.c, m.etat.decor)}</div>
      <div class="tr-texte"><h2 class="t-ouverture" id="tr-scene" tabindex="-1" autofocus>${ecrire(g.titre)}</h2>${m.gagne.age && !m.gagne.venus.length && m.gagne.age !== K().AGES[0].id ? `<p>${ecrire(T(`age.${m.gagne.age}`))}</p>` : `<p data-phrase>${ecrire(phraseDe(g.c))}</p>`}${objets.join("")}${m.page ? `<p class="tr-page-finie">${ecrire(T("complete"))}</p>` : ""}${suite}</div>`;
    return `<div class="tr-revele">${objet(id, true, { grande: true, vite: true })}</div><div class="tr-texte"><h2 class="t-ouverture" id="tr-scene" tabindex="-1" autofocus>${ecrire(nom(id))}</h2><p class="tr-mot">${ecrire(T(`${id}.mot`))}</p><p>${ecrire(m.page ? T("complete") : rangementDe(m.etat, id))}</p>
      ${objets.slice(1).join("")}${g ? `<p>${ecrire(`${g.titre}. ${phraseDe(g.c)}`)}</p>` : ""}${suite}</div>`;
  }

  const api = { DRAPEAU, ouvert, attente, options, lireEtat, neuves, garde, garder, cheminsDe, pageHtml, premierePage, ligneHtml, nom, moment, momentHtml, sceneHtml };
  root.TitanTrouvaillesVue = api;
  if (typeof module !== "undefined") module.exports = api;
  if (typeof document === "undefined") return;

  /* ---------- Dans la page ---------- */
  const compteDe = () => root.state?.user?.id, journal = () => root.TitanData?.logs?.() || [];
  /** Le geste demandé n'est pas venu : l'animal est assis, et la phrase le dit aussi. */
  function asseoir(cadre) {
    const phrase = phraseDe({ age: true, qui: cadre.dataset.qui }, "assis"), dite = cadre.closest(".tr-compagnon, .tr-dialogue")?.querySelector("[data-phrase]");
    cadre.dataset.geste = "assis";
    cadre.setAttribute("aria-label", cadre.matches("button") ? `${phrase} ${T("compagnon.toucher")}` : phrase);
    if (dite) UI().poser(dite, UI().ecrire(phrase));
  }
  /** Une image qui ne vient pas : le compagnon s'assied s'il peut ; sinon un signe tient la place, jamais un carré vide. */
  document.addEventListener("error", (ev) => {
    const i = ev.target;
    if (!(i instanceof HTMLImageElement) || !i.matches(".tr-page img, .tr-dialogue img, .tr-vignette img, .tr-vue img, .tr-mini img")) return;
    const { repli } = i.dataset, cadre = i.closest("[data-qui][data-geste]");
    delete i.dataset.repli;
    if (repli && !i.src.endsWith(repli)) { i.src = repli; if (cadre) asseoir(cadre); }
    else if (i.matches(".tr-loin")) i.remove();
    else i.outerHTML = `<span class="tr-sans">${UI().icone(i.matches(".tr-pres") ? "heart" : "journal")}</span>`;
  }, true);

  /** Ce que cette visite montre : gardé tant que la page reste ouverte, même si elle se redessine. */
  let visite = null, hote = null, etat = null;
  function dessiner(zone, titre) {
    const id = compteDe();
    if (!id) return;
    hote = { zone, titre };
    const raison = attente(id);
    etat = lireEtat(id, journal());
    titre(T(taniere() ? "taniere.titre" : "titre"), raison ? "" : T("compte", { n: etat.carnet.total, sur: etat.carnet.sur }), "");
    if (raison) { visite = null; UI().poser(zone, attenteHtml(raison)); return; }
    const n = neuves(id, etat);
    if (visite?.id !== id) visite = { id, neuves: n, page: premierePage(etat, n), geste: taniere() && n.length ? "porte" : null };
    else visite.neuves = [...new Set([...visite.neuves, ...n])];
    // Vues : la page les montre. Avec un journal incomplet, la note attend la suite.
    if (etat.carnet.entier) garder(id, { carnet: C().retenir(garde(id).carnet, etat.carnet, { vue: true }), ...(!taniere() && { compagnon: K().retenir(garde(id).compagnon, etat.compagnon, { vu: true }) }) });
    if (UI().poser(zone, pageHtml(etat, journal(), visite))) montrerOnglet(zone);
  }
  /** L'onglet choisi se voit toujours, sans faire défiler la page. */
  function montrerOnglet(zone) {
    const liste = zone.querySelector(".tr-onglets"), la = liste?.querySelector('[aria-selected="true"]');
    if (la) liste.scrollLeft = la.offsetLeft - (liste.clientWidth - la.offsetWidth) / 2;
  }
  const redessiner = () => { if (hote?.zone.isConnected && !hote.zone.hidden) dessiner(hote.zone, hote.titre); };
  const quitter = () => { visite = null; hote = null; };

  /** Une trouvaille de près : elle, son nom et ce qu'elle a de vrai ; ou sa silhouette et tous les chemins qui y mènent. */
  function voir(id) {
    const u = UI(), { ecrire } = u, page = pageDe(etat, C().trouvaille(id).page), eue = page.trouvailles.find((t) => t.id === id).eue;
    const dit = eue ? [T(`${id}.mot`)] : etat.carnet.entier ? cheminsDe(etat, id, journal()) : [T("incomplet")];
    const d = u.feuille({ titre: nom(id), espace: "aventure", contenu: `<div class="tr-vue" data-vue="${id}"${eue ? "" : " data-ombre"}><div class="tr-objet">${objet(id, eue, { grande: true, vite: true })}</div>${dit.map((x) => `<p class="t-texte">${ecrire(x)}</p>`).join("")}<p class="t-secondaire">${ecrire(`${T(`milieu.${page.id}`)} : ${compter(page)}`)}</p></div>` });
    d.dataset.feuille = "trouvaille";
  }
  /** Qui accompagne, et devant quel paysage. */
  function choisir() {
    const u = UI(), { ecrire } = u, id = compteDe();
    const contenu = () => {
      const e = etat, c = e.compagnon, avec = (nomGroupe, quoi, liste, actif, image, libelle) => `<section><h3 class="t-ligne">${ecrire(nomGroupe)}</h3><div class="tr-choix" role="group" aria-label="${u.esc(nomGroupe)}">${liste.map((x) => `<button type="button" data-${quoi}="${x}" aria-pressed="${x === actif}">${image(x)}<span>${ecrire(libelle(x))}</span></button>`).join("")}</div></section>`;
      const animaux = ["renard", ...c.venus], suite = c.prochain ? T("compagnon.rencontre", { n: c.prochain.reste, qui: T(`une.${c.prochain.id}`) }) : "";
      return `<div class="tr-reglages">${avec(T("compagnon.quiAccompagne"), "qui", animaux, c.qui, (x) => `<span class="tr-mini">${sceneImage({ ...c, qui: x }, e.decor, "assis")}</span>`, (x) => T(`une.${x}`))}${suite ? `<p class="t-secondaire">${ecrire(suite)}</p>` : ""}
        ${avec(T("compagnon.paysage"), "decor", C().decors(e.carnet), e.decor, (x) => `<span class="tr-mini"><img src="${SCENES}paysage-${x}.webp" alt="" decoding="async"></span>`, (x) => T(x === "aube" ? "decor.aube" : `milieu.${x}`))}${e.carnet.pages.every((p) => p.complete) ? "" : `<p class="t-secondaire">${ecrire(T("compagnon.paysageAide"))}</p>`}<p class="t-legende">${ecrire(T("compagnon.appareil"))}</p></div>`;
    };
    const d = u.feuille({ titre: T("compagnon.choisir"), espace: "aventure", contenu: "<div data-choisir></div>" }), zone = d.querySelector("[data-choisir]");
    d.dataset.feuille = "compagnon";
    d.addEventListener("click", (ev) => {
      const b = ev.target instanceof Element ? ev.target.closest("[data-qui], [data-decor]") : null;
      if (!b) return;
      garder(id, b.dataset.qui ? { qui: b.dataset.qui } : { decor: b.dataset.decor });
      if (visite) visite.geste = null;
      redessiner();
      u.poser(zone, contenu());
    });
    u.poser(zone, contenu());
  }
  function toucher(b) {
    const d = b.dataset, id = compteDe();
    if (d.tr === "voir") voir(d.id);
    else if (d.tr === "choisir") choisir();
    else if (d.tr === "page" && visite) { visite.page = d.page; redessiner(); }
    else if (d.tr === "geste" && visite) { const g = etat.compagnon.poses; visite.geste = g[(g.indexOf(visite.geste || etat.compagnon.geste) + 1) % g.length]; redessiner(); }
    else if (d.tr === "mettre") { garder(id, { decor: d.decor }); redessiner(); document.querySelector(".tr-compagnon")?.scrollIntoView({ block: "nearest", behavior: root.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }
    else return false;
    return true;
  }
  /** Les onglets se parcourent aux flèches, comme partout. */
  document.addEventListener("keydown", (ev) => {
    const la = ev.target instanceof Element ? ev.target.closest('.tr-onglets [role="tab"]') : null, pas = { ArrowRight: 1, ArrowLeft: -1 }[ev.key];
    if (!la || !pas) return;
    ev.preventDefault();
    const tous = [...la.parentElement.children], but = tous[(tous.indexOf(la) + pas + tous.length) % tous.length].dataset.page;
    toucher({ dataset: { tr: "page", page: but } });
    document.getElementById(`tr-onglet-${but}`)?.focus({ preventScroll: true });
  });

  /** La scène, montrée une fois : moins de trois secondes, un geste la pose. suite : appelée une fois, sur « Continuer ». */
  function montrer({ moment: m, compte, suite = null }) {
    if (document.querySelector('[data-test="trouvaille"][open]')) return null;
    const d = document.createElement("dialog"), g = garde(compte);
    d.className = "titan tr-dialogue";
    d.dataset.space = "aventure"; d.dataset.test = "trouvaille";
    d.setAttribute("aria-labelledby", "tr-scene");
    d.innerHTML = sceneHtml(m);
    d.toggleAttribute("data-compagnon", Boolean(d.querySelector(".tr-scene")));
    // Notée avant de se montrer : la page peut se fermer au milieu.
    garder(compte, { carnet: C().retenir(g.carnet, m.etat.carnet, { vue: true }), ...(!taniere() && { compagnon: K().retenir(g.compagnon, m.etat.compagnon, { vu: true }) }) });
    document.body.append(d);
    d.showModal();
    // Le mouvement attend l'image, trois secondes au plus : un réseau muet n'envoie ni image ni erreur.
    const images = [...d.querySelectorAll(".tr-revele img, .tr-scene img")], pret = () => { d.dataset.pret = ""; }, garde3 = setTimeout(pret, 3000);
    void Promise.all(images.map((i) => i.decode().catch(() => {}))).then(() => { clearTimeout(garde3); pret(); });
    UI().suivreRetour(d);
    let finie = false;
    const fermer = () => { if (d.open) d.close(); }, poser = () => d.getAnimations({ subtree: true }).forEach((a) => a.finish());
    d.addEventListener("pointerdown", poser);
    d.addEventListener("keydown", (ev) => { if (ev.key !== "Escape") poser(); });
    d.addEventListener("click", (ev) => {
      if (finie || !(ev.target instanceof Element && ev.target.closest("[data-continuer]"))) return;
      finie = true; fermer(); suite?.();
    });
    root.addEventListener("titan:account-changing", fermer);
    d.addEventListener("close", () => { root.removeEventListener("titan:account-changing", fermer); clearTimeout(garde3); d.remove(); });
    return d;
  }

  root.addEventListener("titan:account-changing", quitter);
  root.addEventListener("titan:journal-attente", redessiner);
  Object.assign(api, { dessiner, quitter, toucher, montrer });
})(typeof window === "undefined" ? globalThis : window);
