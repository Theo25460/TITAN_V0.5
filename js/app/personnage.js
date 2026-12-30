/* TITAN · Le personnage qui grandit avec toi (F23), sur le site : la fin de séance, sa grande scène, le Profil et la ligne de l'Accueil.
   Chargé seulement quand le drapeau « screens.personnage » est ouvert, après l'enregistrement : une séance n'attend jamais ces images.
   Aucune règle ici : js/core/personnage.js dit ce qui est gagné, js/core/grande-scene.js ce qui se voit en grand. */
(function (root) {
  "use strict";
  const UI = () => root.TitanUI, R = () => root.TitanPersonnage;
  const T = (cle, v) => UI().texte(`personnage.${cle}`, v);
  const DRAPEAU = "screens.personnage", CLE = "titan_personnage_v1", DOSSIER = "/assets/atlas/";
  const AIDES = ["aucune", "baton", "bequilles", "fauteuil", "lame"];
  /** Les quatre capes que chacun peut mettre sans l'Atlas. Les autres se gagnent dans l'Atlas (js/core/atlas-aube.js). */
  const CAPES = { sarcelle: "#1F5560", garance: "#7A2A2A", ocre: "#9A6B22", mousse: "#46562E" };
  const visiteur = (compte) => String(compte || "").startsWith("guest_");
  const ouvert = () => root.titanFlags?.enabled?.(DRAPEAU, false) === true;

  /* ---------- Ce que l'appareil garde ---------- */
  const lire = (cle) => { try { return JSON.parse(root.localStorage.getItem(cle) || "null"); } catch { return null; } };
  const garde = (compte) => lire(`${CLE}:${compte}`) || {};
  /** Sans place sur l'appareil, l'écran marche quand même : il se souviendra moins bien. */
  function garder(compte, quoi) {
    try { root.localStorage.setItem(`${CLE}:${compte}`, JSON.stringify({ ...garde(compte), ...quoi })); } catch { /* rien n'est perdu : tout se recalcule du journal */ }
  }
  /** Sa cape et son aide : celles de l'Atlas s'il est ouvert, sinon celles choisies au Profil. */
  const atlasOuvert = () => root.titanFlags?.enabled?.("screens.atlas", false) === true;
  function apparence(compte) {
    const a = atlasOuvert() ? lire(`titan_atlas_v1:${compte}`)?.base?.etat?.perso : garde(compte).apparence, capes = root.TitanAtlasAube?.capes || {};
    const couleur = capes[a?.cape]?.couleur || CAPES[a?.cape];
    return { aide: AIDES.includes(a?.aide) ? a.aide : "aucune", cape: couleur ? a.cape : "sarcelle", couleur: couleur || CAPES.sarcelle };
  }
  /** Tout ce qu'un écran demande aux règles, pour ce compte. */
  function options(compte, maintenant = new Date()) {
    return { visiteur: visiteur(compte), now: maintenant, memoire: garde(compte).memoire || null, entier: visiteur(compte) || Boolean(root.titanHistoryCoverageOf?.(compte)?.complete) };
  }
  /** L'état du personnage. La première lecture d'un journal entier donne tout d'un coup : rien n'est rejoué, rien n'est « nouveau ». */
  function lireEtat(compte, logs, { vue = false } = {}) {
    const o = options(compte), e = R().etat(logs, o);
    if (e.entier) garder(compte, { memoire: R().retenir(o.memoire, e, { vue: vue || !o.memoire }) });
    return e;
  }
  /** Une pièce que cette personne n'a pas encore regardée sur cet appareil. */
  function nouvelle(compte, e) {
    const m = garde(compte).memoire, seuil = e.rang ? R().PIECES[e.rang - 1].jours : 0;
    return m && seuil > (m.vu || 0) ? e.piece : null;
  }

  /* ---------- Les images ---------- */
  const src = (image) => `${DOSSIER}${image}.webp`, C = () => root.TitanPersonnageCalques;
  const pieceDite = (id) => T(`piece.${id}`), liste = (e) => [...e.pieces.map(pieceDite), ...e.objets.map((f) => T(`objet.${f}`).split(",")[0])].join(", ");
  const alt = (e) => (e.pieces.length || e.objets.length ? T("portrait", { pieces: liste(e) }) : T("portraitNu"));
  /** Le personnage : le paysage, lui, la couleur de sa cape et ses objets, chacun à sa place sur la même toile. muet : une copie que l'écran dit déjà ailleurs. */
  function figure(e, look, { classe = "", muet = false } = {}) {
    const { esc } = UI(), [L, H] = C().TOILE, pc = (n, sur) => `${+(n / sur * 100).toFixed(3)}%`;
    const couche = ({ quoi, image, place: [x, y, l, h] }) => {
      const ou = `left:${pc(x, L)};top:${pc(y, H)};width:${pc(l, L)};height:${pc(h, H)}`;
      return quoi === "cape" ? `<i data-forme="${src(image)}" style="${ou};--forme:url('${src(image)}')"></i>` : `<img src="${src(image)}" alt="" width="${l}" height="${h}" loading="lazy" decoding="async" style="${ou}">`;
    };
    return `<span class="pn-figure${classe ? ` ${classe}` : ""}" data-rang="${e.rang}" data-attend${muet ? ' aria-hidden="true"' : ` role="img" aria-label="${esc(alt(e))}"`} style="--cape:${C().teinte(look.cape)}"><span class="pn-toile">${C().calques(e.rang, look.aide, e.objets).map(couche).join("")}</span></span>`;
  }
  /** Un appareil neuf ne connaît pas encore le personnage : la raison de l'attente, ou null. */
  const attente = (compte) => root.TitanData.attenteJournal(Number.isInteger(garde(compte).memoire?.acquis));
  /** La place de la figure, à sa taille, sans rien suggérer. « data-attend » : elle n'est pas dessinée. */
  const placeHtml = (classe = "") => `<span class="pn-figure${classe ? ` ${classe}` : ""}" data-attend="journal" aria-hidden="true"></span>`;
  const attenteHtml = (raison) => UI().attenteJournal({ raison, suite: T("telQuel") });
  /** La prochaine pièce, en ombre. Son nom est écrit à côté : l'image se tait. */
  const silhouette = (id) => `<img class="pn-ombre" src="${src(C().piece(id))}" alt="" width="160" height="160" loading="lazy" decoding="async">`;
  function suivanteHtml(e, { grand = false } = {}) {
    const { ecrire } = UI();
    if (!e.entier) return `<p class="t-secondaire" data-incomplet>${ecrire(T("incomplet"))}</p>`;
    if (!e.suivante) return `<p class="t-secondaire" data-complet>${ecrire(T("toutes"))}</p>`;
    return `<div class="pn-suivante" data-suivante="${e.suivante.id}" data-reste="${e.suivante.reste}">${silhouette(e.suivante.id)}<span><span class="${grand ? "t-titre" : "t-ligne"}">${ecrire(T("reste", { n: e.suivante.reste }))}</span><span class="t-secondaire">${ecrire(T("suivante", { piece: pieceDite(e.suivante.id) }))}</span></span></div>`;
  }

  /* ---------- La fin d'une séance ---------- */
  /** Ce que la séance a changé. { etat, genre: "attente" | "gagne" | "rapproche" | "compte" | "incomplet", scene } ; raison : un appareil neuf attend le journal */
  function bilan(log, logs, compte) {
    const o = options(compte), e = R().etat(logs, o), confirmee = o.visiteur || log.syncStatus === "confirmed";
    if (!confirmee || !o.entier) return { etat: e, genre: confirmee ? "incomplet" : "attente", raison: attente(compte), scene: null };
    const scene = R().scene(log, logs, o);
    return { etat: e, scene, genre: scene ? "gagne" : R().rapproche(log, logs, o) ? "rapproche" : "compte" };
  }
  /** Le nom de ce qui vient d'être gagné : la pièce d'abord, sinon l'objet du nouveau sport. */
  const gain = (s) => (s.piece ? T("gagnee", { piece: pieceDite(s.piece) }) : T("nouvelObjet", { objet: T(`objet.${s.objets[0]}`) }));
  function blocHtml(b, look) {
    const { ecrire, esc } = UI();
    if (b.raison) return `<section class="pn-bloc" data-personnage="journal" aria-label="${esc(T("titre"))}">${placeHtml()}<div class="pn-dit">${attenteHtml(b.raison)}</div></section>`;
    const dit = b.genre === "attente" ? T("attente") : b.genre === "gagne" ? gain(b.scene) : b.genre === "rapproche" ? T("rapproche") : b.genre === "compte" ? T("dejaCompte") : "";
    return `<section class="pn-bloc" data-personnage="${b.genre}" aria-label="${esc(T("titre"))}">${figure(b.genre === "gagne" ? b.scene.etat : b.etat, look)}<div class="pn-dit">${dit ? `<p class="${b.genre === "gagne" ? "t-titre" : "t-secondaire"}">${ecrire(dit)}</p>` : ""}${b.genre === "attente" ? "" : suivanteHtml(b.etat, { grand: b.genre !== "gagne" })}</div></section>`;
  }
  function sceneHtml(s, look) {
    const { ecrire, bouton } = UI(), e = s.etat;
    return `<div class="pn-scene">${figure(s.avant, look, { classe: "avant", muet: true })}${figure(e, look, { classe: "apres" })}<i class="pn-lueur" aria-hidden="true"></i></div>
      <div class="pn-texte"><h2 class="t-ouverture" id="pn-titre" tabindex="-1" autofocus>${ecrire(gain(s))}</h2>${e.jours ? `<p class="t-secondaire">${ecrire(T("jours", { n: e.jours }))}</p>` : ""}${suivanteHtml(e)}${bouton({ libelle: T("continuer"), attrs: { "data-continuer": true } })}</div>`;
  }

  /* ---------- L'Accueil et le Profil ---------- */
  function ligneHtml(e, look, neuve = null, raison = null, vecu = false) {
    if (raison) return UI().rangee({ visuel: placeHtml("pn-mini"), titre: T("titre"), detail: UI().texte(`commun.journal.${raison}`), href: "/profile#personnage", attrs: { "data-personnage": "journal", "data-journal": raison } });
    return UI().rangee({ visuel: figure(e, look, { classe: "pn-mini", muet: true }), titre: neuve ? T("gagnee", { piece: pieceDite(neuve) }) : T("titre"), detail: vecu ? (e.jours ? T("jours", { n: e.jours }) : "") : !e.rang && e.entier ? T("vide") : e.suivante ? T("reste", { n: e.suivante.reste }) : e.entier ? T("toutes") : "", href: "/profile#personnage", attrs: { "data-personnage": neuve ? "nouvelle" : "ligne" } });
  }
  const nomDate = (x) => (x.id === "premier" ? T("premierJour") : T("ilYA", { n: x.mois }));
  /** passe : { x, etat } quand on compare, sinon null. */
  function profilHtml(e, look, { choix = [], passe = null, neuve = null } = {}) {
    const u = UI(), { ecrire, bouton } = u;
    const legende = (titre, n) => `<figcaption><span class="t-ligne">${ecrire(titre)}</span>${n === null ? "" : `<span class="t-secondaire">${ecrire(T("jours", { n }))}</span>`}</figcaption>`;
    const images = passe ? `<div class="pn-deux"><figure>${figure(passe.etat, look)}${legende(T("avant"), passe.etat.jours)}</figure><figure>${figure(e, look)}${legende(T("maintenant"), e.jours)}</figure></div>` : figure(e, look, { classe: "pn-grand" });
    const dates = choix.length ? `<div class="pn-dates"><h3 class="t-etiquette">${ecrire(T("comparer"))}</h3>${u.choix({ nom: T("quand"), options: [{ id: "", libelle: T("maintenant") }, ...choix.map((x) => ({ id: x.id, libelle: nomDate(x) }))], actif: passe?.x.id || "", attrs: { "data-pn-dates": true } })}</div>` : "";
    return `<section class="pn-profil" id="personnage" data-personnage="profil" data-compare="${passe ? passe.x.id : ""}" aria-label="${u.esc(T("titre"))}">${images}<div class="pn-cote">
      ${neuve ? `<p class="t-ligne pn-neuve">${ecrire(T("gagnee", { piece: pieceDite(neuve) }))}</p>` : ""}${!e.rang && e.entier ? `<p class="t-texte">${ecrire(T("vide"))}</p>` : ""}${suivanteHtml(e, { grand: true })}${dates}
      <div class="pn-gestes">${bouton({ libelle: T("pieces"), genre: "second", petit: true, attrs: { "data-pn": "pieces", "aria-haspopup": "dialog" } })}${e.rang ? bouton({ libelle: T("partager"), genre: "second", petit: true, icone: "share", attrs: { "data-pn": "partager", "aria-haspopup": "dialog" } }) : ""}</div></div></section>`;
  }
  /** La feuille « Ses pièces » : ce qui est porté, ce qui vient, ses objets, et son apparence tant que l'Atlas ne la règle pas. */
  function feuilleHtml(e, look, { atlas = false } = {}) {
    const u = UI(), { ecrire } = u, maj = (x) => x.charAt(0).toLocaleUpperCase("fr-FR") + x.slice(1), jours = (id) => R().PIECES.find((p) => p.id === id).jours;
    const rang = (id) => u.rangee({ visuel: u.icone("check"), titre: maj(pieceDite(id)), complement: T("jours", { n: jours(id) }), attrs: { "data-piece": id } });
    const capes = `<div class="pn-capes" role="radiogroup" aria-label="${u.esc(T("cape"))}">${Object.entries(CAPES).map(([id, c]) => `<button type="button" role="radio" aria-checked="${look.cape === id}" data-pn-cape="${id}" style="--cape:${c}"><i aria-hidden="true"></i><span class="t-secondaire">${ecrire(T(`capes.${id}`))}</span></button>`).join("")}</div>`;
    return `<p class="t-secondaire">${ecrire(T("regle"))}</p>${suivanteHtml(e)}<div>${[...e.pieces].reverse().map(rang).join("")}</div>
      ${e.objets.length ? `<section><h3 class="t-section">${ecrire(T("objets"))}</h3>${e.objets.map((f) => u.rangee({ visuel: u.icone("check"), titre: maj(T(`objet.${f}`)), attrs: { "data-objet": f } })).join("")}</section>` : ""}
      <section><h3 class="t-section">${ecrire(T("apparence"))}</h3>${atlas ? `<p class="t-secondaire">${ecrire(T("apparenceAtlas"))}</p>` : `<p class="t-etiquette">${ecrire(T("cape"))}</p>${capes}<p class="t-etiquette">${ecrire(T("aide"))}</p>${u.choix({ nom: T("aide"), options: AIDES.map((a) => ({ id: a, libelle: T(`aides.${a}`) })), actif: look.aide, liste: true, attrs: { "data-pn-aides": true } })}`}</section>`;
  }

  const api = { DRAPEAU, ouvert, attente, apparence, options, lireEtat, nouvelle, bilan, blocHtml, sceneHtml, ligneHtml, profilHtml, feuilleHtml, garder, garde };
  root.TitanPersonnageVue = api;
  if (typeof module !== "undefined") module.exports = api;
  if (typeof document === "undefined") return;

  /** Une figure paraît quand ses calques sont là ; une image qui manque (hors ligne, jamais vue) ne la cache pas pour toujours. La cape se pose
      sur le corps, le calque juste avant elle : sans lui, elle serait un aplat, elle attend qu'il arrive. */
  function paraitre(f) {
    const cape = f.querySelector("[data-forme]");
    if (cape) cape.style.visibility = cape.previousElementSibling.naturalWidth ? "" : "hidden";
    f.removeAttribute("data-attend");
  }
  function couches(ev) {
    if (!(ev.target instanceof Element)) return;
    const apres = ev.target.nextElementSibling, f = ev.target.closest(".pn-figure[data-attend]");
    if (ev.type === "load" && apres?.matches("[data-forme]")) apres.style.visibility = "";
    if (!f || f.dataset.attend) return;
    f.dataset.attend = "lit";
    const images = [...f.querySelectorAll("img")], forme = f.querySelector("[data-forme]")?.getAttribute("data-forme");
    if (forme) { const cape = new Image(); cape.src = forme; images.push(cape); }
    // Décodées, et pas seulement arrivées : une image différée se dit « complète » avant d'être peinte.
    void Promise.allSettled(images.map((i) => i.decode())).then(() => paraitre(f));
  }
  document.addEventListener("load", couches, true);
  document.addEventListener("error", couches, true);
  // Un réseau muet n'envoie ni image ni erreur : au bout de trois secondes (css/titan/personnage.css), la figure paraît avec ce qu'elle a.
  document.addEventListener("animationend", (ev) => { if (ev.animationName === "patienter") { const f = ev.target.closest(".pn-figure[data-attend]"); if (f) paraitre(f); } });

  /* ---------- La grande scène ---------- */
  /** Trois secondes au plus, une fois. Le premier geste, où qu'il soit, la pose ; « Continuer » s'en va. suite() n'est appelée que par lui. */
  function montrer({ scene, compte, suite = null }) {
    if (document.querySelector('[data-test="personnage"][open]')) return null;
    const d = document.createElement("dialog");
    d.className = "titan pn-dialogue";
    d.dataset.space = "aventure"; d.dataset.test = "personnage";
    d.setAttribute("aria-labelledby", "pn-titre");
    d.innerHTML = sceneHtml(scene, apparence(compte));
    // Montrée une fois, même si la page se ferme au milieu.
    garder(compte, { memoire: R().retenir(garde(compte).memoire, scene.etat, { vue: true }) });
    document.body.append(d);
    d.showModal();
    UI().suivreRetour(d);
    const fermer = () => { if (d.open) d.close(); }, poser = () => d.getAnimations({ subtree: true }).forEach((a) => a.finish());
    d.addEventListener("pointerdown", poser);
    d.addEventListener("keydown", (e) => { if (e.key !== "Escape") poser(); });
    d.addEventListener("click", (e) => { poser(); if (e.target instanceof Element && e.target.closest("[data-continuer]")) { fermer(); suite?.(); } });
    root.addEventListener("titan:account-changing", fermer);
    d.addEventListener("close", () => { root.removeEventListener("titan:account-changing", fermer); d.remove(); });
    try { root.navigator.vibrate?.(20); } catch { /* vibration refusée par le téléphone */ }
    return d;
  }

  /* ---------- L'image à partager ---------- */
  const charger = (src) => new Promise((ok, non) => { const i = new Image(); i.onload = () => ok(i); i.onerror = non; i.src = src; });
  /** Le personnage, son nombre de jours, rien d'autre : ni nom, ni date, ni lieu, ni sport. */
  async function dessiner(e, look, passe = null) {
    const L = 1080, H = 1350, c = document.createElement("canvas"), css = getComputedStyle(document.body), teinte = (n) => css.getPropertyValue(n).trim();
    c.width = L; c.height = H;
    const g = c.getContext("2d"), police = (poids, px) => `${poids} ${px}px Archivo, sans-serif`;
    await document.fonts.ready;
    g.fillStyle = teinte("--fond"); g.fillRect(0, 0, L, H);
    async function poser(etat, x, l) {
      const [tl, th] = C().TOILE, h = 1080, k = Math.max(l / tl, h / th), x0 = x + (l - tl * k) / 2, y0 = (h - th * k) / 2;
      const calques = await Promise.all(C().calques(etat.rang, look.aide, etat.objets).map(async (q) => ({ ...q, i: await charger(src(q.image)) })));
      g.save(); g.beginPath(); g.rect(x, 0, l, h); g.clip();
      for (const { quoi, place: [cx, cy, cl, ch], i } of calques) {
        let image = i;
        if (quoi === "cape") {
          image = document.createElement("canvas"); image.width = cl; image.height = ch;
          const t = image.getContext("2d");
          t.drawImage(i, 0, 0, cl, ch); t.globalCompositeOperation = "source-in"; t.fillStyle = C().teinte(look.cape); t.fillRect(0, 0, cl, ch);
        }
        g.drawImage(image, x0 + cx * k, y0 + cy * k, cl * k, ch * k);
      }
      g.restore();
    }
    if (passe) { await poser(passe.etat, 0, L / 2 - 4); await poser(e, L / 2 + 4, L / 2 - 4); } else await poser(e, 0, L);
    g.textBaseline = "alphabetic"; g.fillStyle = teinte("--encre"); g.font = police(800, 62); g.fillText(T("imageTitre"), 64, 1180);
    g.fillStyle = teinte("--encre-2"); g.font = police(600, 40);
    g.fillText(passe ? `${T("jours", { n: passe.etat.jours })} → ${T("jours", { n: e.jours })}` : e.jours ? T("jours", { n: e.jours }) : "", 64, 1246);
    g.textAlign = "right"; g.font = police(800, 34); g.fillText("TITAN", L - 64, 1290);
    return c;
  }
  async function partager(e, look, passe) {
    const u = UI(), corps = document.createElement("div");
    corps.className = "pn-partage"; corps.innerHTML = u.squelette({ nombre: 1 });
    const d = u.feuille({ titre: T("partager"), contenu: corps, pied: u.bouton({ libelle: u.texte("profil.image.partager"), icone: "share", attrs: { "data-pn-envoyer": true } }) });
    let fichier = null;
    try {
      const c = await dessiner(e, look, passe), blob = await new Promise((ok) => { c.toBlob(ok, "image/png"); });
      fichier = new File([blob], `${T("imageNom")}.png`, { type: "image/png" });
      c.setAttribute("role", "img"); c.setAttribute("aria-label", `${T("imageTitre")}. ${alt(e)}`);
      corps.replaceChildren(c);
    } catch { d.close(); return void u.message({ texte: u.texte("profil.imageRatee") }); }
    d.querySelector("[data-pn-envoyer]").addEventListener("click", async () => {
      if (navigator.canShare?.({ files: [fichier] }) && navigator.share) {
        try { await navigator.share({ files: [fichier], title: "TITAN" }); return; } catch (x) { if (x?.name === "AbortError") return; }
      }
      const a = document.createElement("a");
      a.href = URL.createObjectURL(fichier); a.download = fichier.name; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    });
  }

  /** Les gestes du Profil. redessiner : la page se repeint. */
  let compare = "", montree = { compte: "", piece: null };
  const passeDe = (logs, compte) => { const o = options(compte), choix = R().comparaisons(logs, o), x = choix.find((y) => y.id === compare); return { choix, passe: x ? { x, etat: R().etatAu(logs, x.jour, o) } : null }; };
  function profil(compte, logs) {
    const raison = attente(compte);
    if (raison) return `<section class="pn-profil" id="personnage" data-personnage="journal" data-compare="" aria-label="${UI().esc(T("titre"))}">${placeHtml("pn-grand")}<div class="pn-cote">${attenteHtml(raison)}</div></section>`;
    const e = lireEtat(compte, logs), neuve = nouvelle(compte, e);
    if (montree.compte !== compte) { montree = { compte, piece: null }; compare = ""; }
    // Regardée ici, elle n'est plus annoncée à l'Accueil ; elle reste dite tant que cette page est ouverte.
    if (neuve && e.entier) { montree.piece = neuve; lireEtat(compte, logs, { vue: true }); }
    return profilHtml(e, apparence(compte), { ...(e.entier ? passeDe(logs, compte) : {}), neuve: montree.piece });
  }
  function ouvrirPieces(compte, logs, redessiner) {
    const corps = document.createElement("div"), dessine = () => { corps.innerHTML = feuilleHtml(lireEtat(compte, logs), apparence(compte), { atlas: atlasOuvert() }); };
    corps.className = "pf-corps pn-feuille"; dessine();
    const d = UI().feuille({ titre: T("pieces"), contenu: corps });
    const regler = (quoi, repere) => { const a = apparence(compte); garder(compte, { apparence: { aide: a.aide, cape: a.cape, ...quoi } }); dessine(); redessiner(); corps.querySelector(repere)?.focus({ preventScroll: true }); };
    corps.addEventListener("click", (e) => { const id = e.target instanceof Element && e.target.closest("[data-pn-cape]")?.getAttribute("data-pn-cape"); if (id) regler({ cape: id }, `[data-pn-cape="${id}"]`); });
    corps.addEventListener("titan:choix", (e) => { const aide = /** @type {CustomEvent} */ (e).detail?.choix; if (AIDES.includes(aide)) regler({ aide }, `[data-choix="${aide}"]`); });
    return d;
  }
  function toucherProfil(e, compte, logs, redessiner) {
    const quoi = e.target instanceof Element && e.target.closest("[data-pn]")?.getAttribute("data-pn");
    if (quoi === "pieces") ouvrirPieces(compte, logs, redessiner);
    else if (quoi === "partager") void partager(lireEtat(compte, logs), apparence(compte), passeDe(logs, compte).passe);
    return Boolean(quoi);
  }
  function choisirDate(e, redessiner) {
    if (!(e.target instanceof Element) || !e.target.closest("[data-pn-dates]")) return false;
    compare = /** @type {CustomEvent} */ (e).detail?.choix || ""; redessiner();
    return true;
  }
  // La fin d'une séance reste ouverte : la raison de l'attente y change sur place. L'Accueil et le Profil se redessinent eux-mêmes.
  root.addEventListener("titan:journal-attente", () => {
    const raison = attente(root.state?.user?.id);
    if (raison) for (const dit of document.querySelectorAll('.pn-bloc[data-personnage="journal"] .pn-dit')) if (!dit.querySelector(`[data-journal="${raison}"]`)) dit.innerHTML = attenteHtml(raison); // même raison : le bouton garde le focus
  });
  Object.assign(api, { montrer, profil, toucherProfil, choisirDate, dessiner });
})(typeof window === "undefined" ? globalThis : window);
