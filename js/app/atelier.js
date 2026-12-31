/* TITAN · Personnaliser (L7 : PRF-08, 09, AVE-16), à l'adresse /boutique. L'aperçu reste en haut : le portrait dans son cadre, la
   lumière de la carte d'aventure, ou une vraie carte partagée. Quatre catégories, une grille, une seule mention par objet. Toucher un
   objet le montre ; rien n'est enregistré avant « Choisir » ou « Débloquer ».
   Le solde, ce qui est acquis et ce qui est porté viennent du serveur (titan_atelier) ; le portrait vient de l'aventure, avec ou sans
   compte. Un objet ne change ni l'XP, ni les défis, ni les classements. */
(function (root) {
  "use strict";
  const UI = root.TitanUI, Plus = root.TitanPlus;
  const { esc, ecrire, texte, icone, bouton } = UI;
  const T = (cle, v) => texte(`profil.objets.${cle}`, v);
  const F = () => root.TitanFormat, A = () => root.TitanAdventure, C = () => root.TitanCodex;
  const { contexte, tient } = Plus;
  const guest = () => root.TitanData.isGuest();
  /** Le village ouvert, le solde s'appelle comme au village. Les montants, eux, viennent du serveur (« gains »), à partir du lundi des pièces. */
  const pieces = () => root.titanFlags?.enabled?.("screens.village", false) === true;
  const mot = (cle) => T(pieces() ? `${cle}Pieces` : cle);
  const dire = (phrase) => UI.message({ texte: phrase });
  const GENRES = ["portrait", "frame", "map", "card"];
  const DELAI = 15000;

  let zone = null, genre = "portrait";
  /** L'objet essayé : son identifiant, ou null quand l'aperçu montre ce qui est porté. */
  let essai = null;
  /** Le catalogue lu, à qui il est, et ce qui empêche de le lire (« absent » : ce serveur ne l'a pas). */
  let data = null, dataDe = null, panne = "", absent = false;
  let demande = null, tour = 0, achat = false;
  /** Ce que TITAN donne depuis le lundi des pièces, ou null : avant lui, village fermé, ou illisible. */
  let gains = null;
  /** L'envoi en cours, avec le compte qui l'a demandé : il ne bloque que lui. */
  let envoi = null;
  const occupe = () => Boolean(envoi && tient(envoi));

  /* ---------- Le catalogue ---------- */
  const manque = (e) => e?.code === "PGRST202" || String(e?.message || "").includes("Could not find");
  const CAUSES = [["NO_FUNDS", "credits"], ["RATE_LIMITED", "trop"], ["PURCHASE_LIMIT_ONCE", "dejaAToi"], ["NOT_FOR_SALE", "pasEnVente"], ["NOT_OWNED", "pasAToi"], ["ACCOUNT_SUSPENDED", "suspendu"], ["ACCOUNT_CHANGED", "compte"]];
  function phraseDe(e) {
    const m = String(e?.message || "");
    if (manque(e)) return mot("refus.absent");
    const cause = CAUSES.find(([code]) => m.includes(code));
    if (cause) return cause[1] === "credits" ? mot("refus.credits") : T(`refus.${cause[1]}`);
    return navigator.onLine ? mot("refus.panne") : T("refus.reseau");
  }
  function arreter() {
    if (!demande) return;
    clearTimeout(demande.minuterie);
    demande.coupe.abort();
    demande = null;
  }
  /** Une lecture à la fois. Un autre compte, un autre client ou une autre session remplace celle qui attend. */
  function charger() {
    const c = contexte();
    if (demande && tient(demande.c)) return demande.fini;
    arreter();
    const n = ++tour;
    if (dataDe && dataDe !== c.owner) oublier();
    if (guest() || !c.client || !tient(c)) { rendre(); return Promise.resolve(); }
    const job = demande = { c, n, coupe: new AbortController(), minuterie: null, fini: null };
    job.fini = lire(job);
    rendre();
    return job.fini;
  }
  async function lire(job) {
    const { c, n } = job, vaut = () => n === tour && tient(c);
    let absente = false;
    try {
      let q = c.client.rpc("titan_atelier");
      if (typeof q?.abortSignal === "function") q = q.abortSignal(job.coupe.signal);
      const fin = new Promise((_, non) => {
        job.coupe.signal.addEventListener("abort", () => non(new Error("ATELIER_CANCELLED")), { once: true });
        job.minuterie = setTimeout(() => { non(new Error("ATELIER_TIMEOUT")); job.coupe.abort(); }, DELAI);
      });
      const { data: d, error } = await Promise.race([Promise.resolve(q), fin]);
      if (!vaut()) return;
      if (d?.owner && d.owner !== c.owner) return changer();
      if (error) throw error;
      data = d; dataDe = c.owner; panne = ""; absent = false;
      Plus.recevoir(d, c);
      void lireGains(c);
    } catch (e) {
      if (!vaut()) return;
      panne = phraseDe(e);
      absente = absent = manque(e);
    } finally {
      clearTimeout(job.minuterie);
      if (demande === job) demande = null;
    }
    rendre();
    // Un serveur sans catalogue dit encore qui est abonné, dans le profil : un achat commencé ici se constate quand même.
    if (absente && !data) await Plus.lireProfil(c, vaut);
  }
  /** Rien n'est demandé tant que le village est fermé, et une panne ne montre rien : l'écran reste celui d'avant. */
  async function lireGains(c) {
    if (!pieces()) return;
    const r = await Promise.resolve(c.client.rpc("titan_ad_reward_status_v1")).catch(() => null);
    if (!tient(c) || dataDe !== c.owner) return;
    gains = r && !r.error && r.data?.coins === true ? r.data : null;
    rendre();
  }
  function oublier() { gains = null; data = null; dataDe = null; panne = ""; absent = false; essai = null; }
  /** Le compte change : rien de l'ancien ne reste, ni à l'écran ni en route. */
  function changer() { ++tour; arreter(); oublier(); envoi = null; rendre(); }

  /* ---------- Les objets ---------- */
  const credits = () => Number(data?.credits) || 0;
  const niveau = () => Number(root.TitanData.progression().level) || 1;
  /** Un ancien serveur n'a pas de champ « permanent » : un achat y est déjà définitif. */
  const definitif = (i) => (typeof i.permanent === "boolean" ? i.permanent : i.owned && i.unlock !== "plus" && !i.plus_access);
  const porte = (i) => (data.appearance || {})[i.slot] === i.cosmetic || (!data.appearance?.[i.slot] && i.unlock === "default");
  /** Les objets d'une catégorie, dans l'ordre du catalogue. etat : porte, acquis, prete (avec TITAN+), credits, niveau ou plus. */
  function objets(g) {
    if (g === "portrait") {
      const mien = root.titanShell.user().avatar || "scout", n = niveau();
      return (C() ? root.TitanCime.offerts(C(), { ...A()?.snapshot, avatar: mien }) : []).map((a) => ({ id: a.id, nom: a.id === "scout" ? T("montagne") : a.name, dessin: a.id, niveau: a.level, etat: a.id === mien ? "porte" : a.level <= n ? "acquis" : "niveau" }));
    }
    return (data?.items || []).filter((i) => i.slot === g).map((i) => ({
      id: i.id, nom: g === "frame" ? i.name.replace(/^Cadre\s+/, "") : i.name, dessin: i.cosmetic, prix: Number(i.price) || 0, niveau: Number(i.min_level) || 0,
      prete: i.owned && !definitif(i), vendu: i.unlock === "credits",
      etat: porte(i) ? "porte" : definitif(i) ? "acquis" : i.owned ? "prete" : i.unlock === "rank" ? "niveau" : i.unlock === "plus" ? "plus" : "credits",
    }));
  }
  const montre = (liste) => liste.find((o) => o.id === essai) || liste.find((o) => o.etat === "porte") || null;
  /** Ce qu'une séance comme les dernières rapporte, pour dire à peu près combien il en faut. */
  function parSeance() {
    const l = (root.state?.history || []).filter((x) => !x.archived_at && Number(x.xp) > 0).slice(-12);
    return l.length ? Math.max(5, Math.round(l.reduce((n, x) => n + Number(x.xp) * 0.1, 0) / l.length)) : 45;
  }
  const enCredits = (n) => texte(pieces() ? "profil.pieces" : "profil.credits", { n }).replace(/^-?\d+/, F().number(n));

  /* ---------- Les dessins ---------- */
  const moi = () => { const u = root.titanShell.user(); return u.guest ? null : u.id; };
  const portrait = (avatar, cadre, taille) => `<span class="pf-portrait" data-frame="${esc(cadre || "frame-standard")}"><img src="${root.TitanCime.adresse(avatar, moi())}"${root.TitanCime.choisi(avatar) ? ` srcset="${root.TitanCime.adresse(avatar)} 192w, ${root.TitanCime.adresse(avatar, null, true)} 640w" sizes="${taille > 96 ? `(min-width: 1000px) 240px, ${taille}px` : "(min-width: 1000px) 144px, 64px"}"` : ""} alt="" width="${Math.min(taille, 80)}" height="${Math.min(taille, 80)}" decoding="async"></span>`;
  /** La carte d'aventure montre le monde où la personne se trouve. */
  const monde = () => { const s = A()?.snapshot, m = C()?.worlds || []; return (m.find((w) => w.id === s?.selected_world) || m[0])?.image || "valley"; };
  const vignette = (o) => (genre === "portrait" ? portrait(o.dessin, "", 72)
    : genre === "frame" ? portrait(root.titanShell.user().avatar || "scout", o.dessin, 64)
    : genre === "map" ? `<span class="pf-vue at-map" data-ambiance="${esc(o.dessin)}"><img src="/image/relief/${esc(monde())}-xs.webp" srcset="/image/relief/${esc(monde())}-xs.webp 240w, /image/relief/${esc(monde())}-small.webp 800w" sizes="(min-width: 1000px) 200px, 80px" alt="" loading="lazy" decoding="async"></span>`
    : `<span class="pf-vue at-card" data-card="${esc(o.dessin)}"><b>TITAN</b></span>`);
  const allure = (slot) => (essai && genre === slot ? objets(slot).find((o) => o.id === essai)?.dessin : "") || (data?.appearance || root.state?.user?.appearance || {})[slot] || "";
  function sceneHtml() {
    const u = root.titanShell.user(), vu = montre(objets(genre)), avatar = genre === "portrait" && vu ? vu.dessin : u.avatar || "scout";
    const centre = genre === "card" ? `<span class="pf-tirage" data-tirage="${esc(vu?.dessin || "card-default")}"></span>` : portrait(avatar, allure("frame"), 160);
    return `<div class="pf-scene at-map" role="img" data-ambiance="${esc(allure("map") || "map-default")}" data-essai="${esc(vu?.id || "")}" aria-label="${esc(T("apercu", { nom: vu?.nom || "" }))}"><img src="/image/relief/${esc(monde())}-small.webp" srcset="/image/relief/${esc(monde())}-small.webp 800w, /image/relief/${esc(monde())}.webp 2400w" sizes="(min-width: 1000px) 1400px, 400px" alt="" width="800" height="450">${centre}</div>`;
  }
  /** Mon dernier record, ou un exemple qui le dit : la carte est dessinée par le moteur du partage, dans le style essayé. */
  function modele() {
    const tous = (root.TitanInsights?.records?.(root.state?.history || [], "all", Date.now()) || []).filter((r) => r.log?.date), marques = tous.filter((r) => r.kind !== "duration");
    const r = (marques.length ? marques : tous).slice().sort((x, y) => new Date(y.log.date).getTime() - new Date(x.log.date).getTime())[0];
    if (!r) return { kind: "record", eyebrow: texte("profil.exemple"), title: "10 km", value: "47:12", name: root.TitanCard.userName() };
    const sport = root.TitanSports?.label?.(r.sport) || "";
    return { kind: "record", eyebrow: sport ? T("recordSport", { sport }) : T("record"), title: r.label, value: F().recordValue(r.unit, r.value), date: new Date(r.log.date).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }), name: root.TitanCard.userName() };
  }
  function tirer() {
    const place = zone.querySelector("[data-tirage]"), qui = root.state?.user?.id;
    if (!place || place.firstChild || !root.TitanCard?.draw) return;
    const style = place.dataset.tirage;
    root.TitanCard.draw(modele(), { style }).then((toile) => { if (toile && place.isConnected && !place.firstChild && root.state?.user?.id === qui) place.append(toile); }).catch(() => {});
  }

  /* ---------- L'écran ---------- */
  const mention = (o) => (o.etat === "porte" ? `${icone("check")}<span>${ecrire(T("porte"))}</span>` : ecrire(o.etat === "acquis" ? T("aToi") : o.etat === "credits" ? enCredits(o.prix) : o.etat === "niveau" ? texte("profil.niveauSeul", { n: o.niveau }) : texte("profil.plus")));
  const grille = (liste) => {
    const vu = montre(liste);
    return `<div class="choix pf-grille" role="radiogroup" aria-label="${esc(T(`genres.${genre}`))}" data-objets="${genre}">${liste.map((o, i) => `<button type="button" role="radio" data-choix="${esc(o.id)}" data-etat="${o.etat}" aria-checked="${o === vu}" tabindex="${o === vu || (!vu && i === 0) ? 0 : -1}"><span aria-hidden="true">${vignette(o)}</span><span class="t-ligne">${ecrire(o.nom)}</span><span class="t-secondaire">${mention(o)}</span></button>`).join("")}</div>`;
  };
  function objetsHtml() {
    const liste = objets(genre);
    if (liste.length) return grille(liste);
    if (data && !panne) return `<div class="vide" data-aucun><p class="t-texte">${ecrire(T("aucun"))}</p></div>`;
    if (demande || (!panne && !data)) return `<div class="pf-grille" aria-busy="true">${'<span class="sq" aria-hidden="true"><span class="sq-graphique"></span></span>'.repeat(6)}</div>`;
    return `<div class="vide" data-panne><p class="t-texte" role="alert" tabindex="-1">${ecrire(panne)}</p>${absent ? "" : bouton({ libelle: texte("commun.reessayer"), genre: "second", attrs: { "data-relire": true } })}</div>`;
  }
  /** Ce qu'on peut faire de l'objet essayé, en une phrase et un bouton. Un objet hors de portée dit ce qu'il manque. */
  function gesteHtml() {
    const o = objets(genre).find((x) => x.id === essai);
    if (!o || (o.etat === "porte" && !o.prete)) return "";
    const reste = credits() - o.prix, garder = o.prete && o.vendu && reste >= 0;
    const b = (libelle, geste, genreBouton = "principal") => bouton({ libelle, genre: genreBouton, inactif: occupe(), attrs: { "data-geste": geste } });
    const choisir = o.etat === "acquis" || o.etat === "prete" ? b(T("choisir"), "choisir") : "";
    let phrase = "", suite = "";
    if (o.prete) { phrase = garder ? T("garderPour", { prix: enCredits(o.prix) }) : T("prete"); suite = garder ? b(T("garder"), "debloquer", choisir ? "second" : "principal") : ""; }
    else if (genre === "portrait" && o.etat === "acquis" && root.TitanCime.PEINTS.includes(root.titanShell.user().avatar)) phrase = T("ancienPortrait");
    else if (o.etat === "credits" && reste >= 0) { phrase = T("restera", { prix: enCredits(o.prix), reste: F().number(reste) }); suite = b(T("debloquer"), "debloquer"); }
    else if (o.etat === "credits") phrase = gains ? T("manquePieces", { prix: enCredits(-reste) }) : T("manque", { prix: enCredits(-reste), seances: T("seances", { n: Math.ceil(-reste / parSeance()) }) });
    else if (o.etat === "niveau") phrase = T("encoreNiveaux", { n: Math.max(1, o.niveau - niveau()) });
    else if (o.etat === "plus") { phrase = T("avecPlus"); suite = bouton({ libelle: T("voirPlus"), genre: "second", href: "/profile#titan-plus" }); }
    return `<div class="pf-geste bloc"><p><strong class="t-ligne">${ecrire(o.nom)}</strong>${phrase ? `<span class="t-secondaire">${ecrire(phrase)}</span>` : ""}</p>${choisir}${suite}</div>`;
  }
  /** Où un compte gratuit prend ses pièces du jour : les téléphones dont la pub au choix est ouverte. Elle demande un âge déclaré, et son drapeau à 13 et 14 ans. */
  const TELEPHONES = { iphone: ["ads.ios", "ads.ios.rewarded"], android: ["ads.android.rewarded"] };
  function telephones() {
    const ouvert = (d) => root.titanFlags?.enabled?.(d, false) === true;
    if (!root.TitanAccords?.publicitePermise({ age_band: root.TitanAccordsCompte?.age?.() }, ouvert("ads.teens"))) return "";
    const la = Object.keys(TELEPHONES).filter((t) => TELEPHONES[t].every(ouvert));
    return la.length > 1 ? "deux" : la[0] || "";
  }
  /** TITAN+ : les pièces du jour, sans pub. Prises, la ligne s'en va sans un mot ; un jour manqué ne se dit jamais.
      Compte gratuit : le site n'a pas de pub, une ligne dit que l'application les donne. Payer n'est jamais le seul chemin. */
  function duJourHtml() {
    if (!gains?.coins || !gains.ready) return "";
    const n = enCredits(Number(gains.bonusCredits) || 0);
    if (!gains.direct) { const ou = telephones(); return ou ? `<p class="t-secondaire pf-ailleurs" data-du-jour-ailleurs>${ecrire(T(`duJour.ailleurs.${ou}`, { pieces: n }))}</p>` : ""; }
    return `<div class="pf-jour bloc" data-du-jour><p><strong class="t-ligne">${ecrire(T("duJour.titre"))}</strong><span class="t-secondaire">${ecrire(T("duJour.plus", { pieces: n }))}</span></p>${bouton({ libelle: T("duJour.prendre", { pieces: n }), genre: "second", inactif: occupe(), attrs: { "data-prendre": true } })}</div>`;
  }
  const categories = () => `<div class="pf-categories" data-categories>${UI.choix({ nom: T("categories"), options: GENRES.map((id) => ({ id, libelle: T(`genres.${id}`) })), actif: genre })}</div>`;

  /** Chaque partie ne se redessine que si elle change ; le curseur retrouve son objet. */
  const dits = {};
  function poser(nom, html) {
    if (dits[nom] === html) return false;
    const ici = zone.querySelector(`[data-zone="${nom}"]`), actif = ici.contains(document.activeElement) ? document.activeElement : null;
    const cle = actif instanceof HTMLElement ? actif.dataset.choix : undefined;
    ici.innerHTML = html;
    dits[nom] = html;
    if (cle !== undefined) [...ici.querySelectorAll("[data-choix]")].find((b) => b.dataset.choix === cle)?.focus({ preventScroll: true });
    return true;
  }
  function rendre() {
    if (!zone) return;
    if (!zone.firstElementChild?.matches("[data-zone]")) zone.innerHTML = `<div data-zone="scene"></div><div data-zone="categories"></div><p class="hors-ecran" role="status" tabindex="-1" data-zone="attente"></p><div data-zone="objets"></div><div class="pf-gestes" role="status" data-zone="geste"></div>`;
    if (guest()) genre = "portrait";
    const outils = document.querySelector("[data-outils]"), solde = data ? `<button type="button" class="pf-solde" data-solde aria-haspopup="dialog" aria-label="${esc(T(pieces() ? "soldePieces" : "solde", { credits: enCredits(credits()) }))}">${icone("sparkle")}<span class="t-ligne">${ecrire(F().number(credits()))}</span></button>` : "";
    if (outils && dits.solde !== solde) {
      const tenait = outils.contains(document.activeElement);
      outils.innerHTML = solde;
      dits.solde = solde;
      if (tenait) /** @type {HTMLElement | null} */ (outils.querySelector("[data-solde]"))?.focus({ preventScroll: true });
    }
    if (poser("scene", sceneHtml())) tirer();
    poser("categories", guest() ? "" : categories());
    zone.toggleAttribute("data-sans-categories", guest());
    poser("attente", demande && !data && genre !== "portrait" ? esc(texte("commun.chargement")) : "");
    poser("objets", `${guest() ? "" : duJourHtml()}${objetsHtml()}${guest() ? `<div class="pf-invite"><p class="t-secondaire">${ecrire(T("sansCompte"))}</p>${bouton({ libelle: texte("profil.creer"), genre: "second", href: "/login?mode=signup&next=%2Fboutique" })}</div>` : ""}`);
    poser("geste", gesteHtml());
    zone.setAttribute("aria-busy", "false");
  }
  /** Le curseur va à l'objet montré, sans sortir de l'écran. */
  function curseur() {
    const b = zone.querySelector('[data-objets] [aria-checked="true"], [data-objets] [tabindex="0"]');
    b?.focus({ preventScroll: true });
    b?.scrollIntoView({ block: "nearest" });
  }
  /** Réessayer : l'attente prend le curseur, puis le rend à ce qui est arrivé, sauf si la personne est allée ailleurs. */
  function relire() {
    const fini = charger(), attente = zone.querySelector('[data-zone="attente"]');
    attente.focus({ preventScroll: true });
    fini.then(() => {
      if (document.activeElement !== attente && document.activeElement !== document.body) return;
      const suite = zone.querySelector("[data-relire]") || zone.querySelector("[data-panne] p");
      if (suite) suite.focus(); else curseur();
    });
  }

  /* ---------- Les gestes ---------- */
  async function ecrireServeur(c, nom, params) {
    const { data: auth, error } = await c.client.auth.getSession();
    if (!tient(c) || dataDe !== c.owner) return null;
    const s = auth?.session;
    if (error || !s?.access_token || s.user?.id !== c.owner) throw new Error("ACCOUNT_CHANGED");
    const r = await c.client.rpc(nom, params).setHeader("Authorization", `Bearer ${s.access_token}`);
    if (!tient(c) || dataDe !== c.owner) return null;
    if (r.error) throw r.error;
    return r;
  }
  async function porterObjet(c, o, slot) {
    const r = await ecrireServeur(c, "titan_set_appearance", { p_slot: slot, p_item: o.id });
    if (!r) return false;
    data.appearance = r.data || {};
    Plus.recevoir(data, c);
    return true;
  }
  /** Un envoi à la fois : le bouton attend, l'aperçu reste libre. */
  async function envoyer(action) {
    const c = contexte();
    if (occupe() || !tient(c)) return;
    const avait = zone.querySelector('[data-zone="geste"]').contains(document.activeElement), voulu = essai;
    envoi = c;
    rendre();
    try {
      if ((await action(c)) !== false && tient(c) && essai === voulu) essai = null;
    } catch (e) {
      if (tient(c)) dire(genre === "portrait" && A()?.message && !/ACCOUNT_CHANGED/.test(String(e?.message)) ? A().message(e) : phraseDe(e));
    } finally {
      if (envoi === c) envoi = null;
      // Même quand la réponse ne vaut plus : le bouton qui l'attendait se rouvre pour la suite.
      rendre();
      if (tient(c)) {
        if (avait && (document.activeElement === document.body || !document.activeElement)) { const b = zone.querySelector("[data-geste]"); if (b instanceof HTMLElement) b.focus(); else curseur(); }
      }
    }
  }
  /** Le serveur vérifie TITAN+ et le jour : demandé deux fois, il ne donne rien de plus. */
  async function prendre() {
    if (!navigator.onLine) return dire(T("refus.reseau"));
    await envoyer(async (c) => {
      let r = null;
      try { r = await ecrireServeur(c, "titan_day_coins_claim_v1", {}); } catch { if (tient(c)) dire(T("duJour.echec")); return false; }
      if (!r) return false;
      const recu = Number(r.data?.coins) || 0;
      data.credits = Number(r.data?.balance ?? data.credits);
      if (gains) gains = { ...gains, ready: false };
      Plus.recevoir(data, c);
      dire(recu > 0 ? T("duJour.recu", { pieces: enCredits(recu) }) : T("duJour.deja"));
      return false;
    });
    if (document.activeElement === document.body) curseur();
  }
  function choisir() {
    const o = objets(genre).find((x) => x.id === essai), slot = genre;
    if (!o) return;
    if (genre === "portrait") return envoyer(async (c) => { await A().action("avatar", { avatar: o.id }); if (tient(c)) root.titanShell.refresh(); });
    if (!navigator.onLine) return dire(T("refus.reseauChoix"));
    return envoyer((c) => porterObjet(c, o, slot));
  }
  /** Débloquer : une question à la fois, et le serveur décide. Sans réseau, rien ne s'ouvre et rien n'est débité. */
  async function debloquer() {
    const c = contexte(), slot = genre, o = objets(slot).find((x) => x.id === essai);
    if (!o || achat || occupe() || !tient(c) || dataDe !== c.owner) return;
    if (!navigator.onLine) return dire(pieces() ? T("reseauPieces") : T("refus.reseauAchat"));
    const reste = credits() - o.prix;
    achat = true;
    let oui = false;
    try { oui = (await UI.demander({ titre: T("question", { nom: o.nom }), phrase: T("restera", { prix: enCredits(o.prix), reste: F().number(reste) }), oui: T("debloquerOui") })) === true; } finally { achat = false; }
    if (!oui || !tient(c) || dataDe !== c.owner) return;
    return envoyer(async (cc) => {
      const r = await ecrireServeur(cc, "titan_purchase_shop_item", { p_item_id: o.id });
      if (!r) return false;
      const ligne = Array.isArray(r.data) ? r.data[0] : r.data, item = data.items.find((i) => i.id === o.id);
      data.credits = Number(ligne?.credits_after ?? reste);
      if (item) Object.assign(item, { owned: true, permanent: true });
      Plus.recevoir(data, cc);
      dire(T("debloque", { nom: o.nom }));
      return item ? porterObjet(cc, o, slot) : true;
    });
  }
  /** D'où viennent les crédits : la semaine et son plafond, puis les deux sources. */
  function ouvrirSolde() {
    const cap = Number(data?.week_credit_cap) || 960, gagnes = Number(data?.week_credits) || 0;
    UI.feuille({ titre: pieces() ? T("mesPieces") : T("mesCredits"), contenu: `<div class="pf-corps"><div class="pf-avancee">${UI.chiffre({ valeur: F().number(credits()), unite: pieces() ? T("unitePieces") : T("unite"), taille: "grand" })}
      ${gains ? "" : `${UI.barre({ valeur: gagnes, max: cap, nom: T("semaine") })}<p class="t-secondaire">${ecrire(T(gagnes >= cap ? "plafond" : "gagnes", { n: F().number(gagnes), total: F().number(cap) }))}</p>`}</div>
      <div>${UI.rangee({ visuel: icone("bolt"), titre: T(gains ? "jourActif" : "parSeance"), detail: T(gains ? "jourActifDetail" : "parSeanceDetail") })}${UI.rangee({ visuel: icone("calendar"), titre: T("semaineTenue"), detail: gains?.week ? T("semainePieces", { pieces: enCredits(gains.week) }) : T("semaineTenueDetail") })}</div></div>` });
  }

  function brancher() {
    zone.addEventListener("titan:choix", (e) => {
      const { choix } = /** @type {CustomEvent} */ (e).detail;
      if (e.target instanceof Element && e.target.closest("[data-categories]")) { genre = choix; essai = null; return rendre(); }
      const o = objets(genre).find((x) => x.id === choix);
      essai = o && o.etat === "porte" && !o.prete ? null : choix;
      rendre();
    });
    document.addEventListener("click", (e) => {
      const b = e.target instanceof Element ? e.target.closest("button") : null;
      if (!(b instanceof HTMLElement)) return;
      if ("solde" in b.dataset) return ouvrirSolde();
      if (!zone.contains(b)) return;
      if ("relire" in b.dataset) return relire();
      if ("prendre" in b.dataset) return void prendre();
      if (b.dataset.geste) return void (b.dataset.geste === "choisir" ? choisir() : debloquer());
      // Toucher de nouveau l'objet porté mais prêté montre comment le garder.
      if (b.dataset.choix && !essai && b.getAttribute("aria-checked") === "true" && objets(genre).find((o) => o.id === b.dataset.choix)?.prete) { essai = b.dataset.choix; rendre(); }
    });
    root.addEventListener("online", () => void charger());
    root.addEventListener("titan:account-changing", changer);
    root.addEventListener("titan:account-changed", () => void charger());
    root.addEventListener("titan:adventure-updated", rendre);
    root.addEventListener("titan:flags-updated", () => { if (!pieces()) gains = null; rendre(); if (data && tient(contexte())) void lireGains(contexte()); });
  }
  let pret = false;
  function demarrer() {
    zone = document.getElementById("atelier");
    if (!zone || !root.state?.user || pret) return;
    pret = true;
    brancher();
    void charger();
  }
  // L'offre a déménagé dans le Profil : l'ancienne adresse y conduit, avec la provenance de l'application Android.
  if (location.hash === "#plus") return location.replace(`/profile${location.search}#titan-plus`);
  root.addEventListener("titan:history-updated", () => setTimeout(demarrer, 0));
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => setTimeout(demarrer, 0));
  else setTimeout(demarrer, 0);
})(window);
