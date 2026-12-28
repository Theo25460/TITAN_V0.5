/* TITAN · Les écrans de l'Atlas des passeurs sur le site (mission N5) : la carte d'une région, une scène, une épreuve, le monde, le personnage,
   le sac et l'histoire. Chargés par js/app/aventure.js quand le drapeau « screens.atlas » est ouvert. Aucune règle n'est écrite ici :
   js/core/atlas-moteur.js dit ce qui est possible, js/core/atlas-partie.js ce qu'il y a à montrer, js/app/atlas-etat.js garde et envoie. */
(function (root) {
  "use strict";
  const UI = root.TitanUI;
  const { esc, ecrire, icone, bouton, boutonIcone, rangee, poser } = UI;
  const T = (cle, v) => UI.texte(`atlas.${cle}`, v);
  /** La Cordée sur la carte (N8) : présent seulement quand son drapeau est ouvert. */
  const CM = () => root.TitanAtlasCommune;
  const VE = () => root.TitanAtlasVersions;
  const A = () => root.TitanAtlas, P = () => root.TitanAtlasPartie, E = () => root.TitanAtlasEtat, C = () => root.TitanAtlasCarte, F = () => root.TitanFormat;
  const existe = (cle) => { let v = root.TITAN_TEXTES?.atlas; for (const k of cle.split(".")) v = v?.[k]; return v !== undefined; };
  const DOSSIER = "/assets/atlas/";
  const compte = () => root.state?.user?.id || "";
  const enLigne = () => root.navigator.onLine;
  const jourMois = (cle) => new Date(`${cle}T12:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "long" });
  /** Un jour d'avant l'Atlas : avec l'année quand ce n'est pas celle-ci. */
  const jourAn = (cle) => (cle.slice(0, 4) === E().aujourdhui().slice(0, 4) ? jourMois(cle) : `${jourMois(cle)} ${cle.slice(0, 4)}`);

  let page = null, titrer = () => {}, carte = null, feuille = null, choisi = "", objetVu = "", occupe = false, faitHalte = "", chroniqueLongue = false, objectifs = null, accueilli = "";

  /* ---------- Jouer ---------- */
  /** Joue une action et rend ses événements, ou null : l'écran dit alors pourquoi. */
  function jouer(action) {
    try { return E().agir(action).evenements; } catch (e) {
      UI.message({ texte: e?.message === "LOCAL_STORAGE_UNAVAILABLE" ? UI.texte("aventure.refus.appareil") : String(e?.code || "").startsWith("ATLAS_") ? T("fait.annule") : T("fait.erreur") });
      return null;
    }
  }
  /** Ce qui vient de changer, en une phrase au plus : le chapitre d'abord, puis l'objet, puis la balise. */
  function annoncer(evenements) {
    const de = (t) => evenements.filter((e) => e.t === t);
    if (de("chapitre").length) UI.message({ texte: T("fait.chapitre"), action: { libelle: T("fait.savoir"), faire: () => aller("personnage") }, duree: 9000 });
    else if (de("objet").length) UI.message({ texte: T("fait.objet", { objet: de("objet").map((e) => T(`objet.${e.id}`)).join(", ") }) });
    else if (de("balise").length) UI.message({ texte: T("fait.balise") });
  }
  /** Ce qu'est un lieu maintenant, puis ce que tes choix y ont laissé. */
  const phrases = (pack, etat, lieu) => P().decrire(pack, etat, lieu).map((k) => T(k)).join(" ");
  const aller = (hash) => { const a = document.createElement("a"); a.href = `#${hash}`; page.append(a); a.click(); a.remove(); };

  /* ---------- La carte ---------- */
  const elan = (n) => (n > 0 ? T("feuilleBas.cout", { n }) : T("feuilleBas.gratuit"));
  /** Un coût : le nombre, puis « Élan » en petit. */
  const prix = (n) => (n > 0 ? UI.chiffre({ valeur: n, unite: T("feuilleBas.cout", { n: "" }).trim() }) : "");
  /** Le bouton vert de la feuille : ce qu'il fait à gauche, ce qu'il coûte à droite. */
  const grand = ({ libelle, cout = null, inactif = false, attrs }) =>
    `<button type="button" class="bt j at-grand"${inactif ? " disabled" : ""}${UI.attributs(attrs)}><span>${ecrire(libelle)}</span>${cout ? prix(cout) : ""}</button>`;
  const ligne = ({ libelle, cout = null, detail = "", inactif = false, attrs }) => (inactif
    ? `<div class="lig at-ferme"${UI.attributs(attrs)}><span class="c"><span class="t-ligne">${ecrire(libelle)}</span><span class="t-secondaire">${ecrire(detail)}</span></span></div>`
    : `<button type="button" class="lig"${UI.attributs(attrs)}><span class="c"><span class="t-ligne">${ecrire(libelle)}</span>${detail ? `<span class="t-secondaire">${ecrire(detail)}</span>` : ""}</span>${cout ? `<span class="at-cout">${prix(cout)}</span>` : ""}</button>`);
  const nommerChose = (x, pack) => ({
    scene: () => (x.qui ? T(`parler.${x.qui}`) : T("feuilleBas.regarder")), epreuve: () => T("feuilleBas.tenter"), balise: () => T("feuilleBas.allumer"), ouvrage: () => (x.refaire ? T("feuilleBas.refaire") : T(`ouvrage.${x.id}`)),
    libre: () => T("feuilleBas.libre"), raccourci: () => T("feuilleBas.raccourci"), serment: () => T(x.id ? "serment.enCours" : "serment.graver", { nom: nomObjectif(x.id) }),
  })[x.k](pack);
  /** Ce qu'il manque : l'Élan, puis ce que donne le prochain jour actif, et de quoi noter une séance. */
  function manque(n) {
    const s = E().semaine();
    return `<p class="t-secondaire" data-at-manque>${ecrire(`${T("ferme.elan", { n })} ${s && s.prochain ? T("carte.jourSuivant", { n: s.prochain }) : T("carte.jourPlein")}`)}</p>`;
  }

  function iciHtml(v) {
    const { pack, etat } = v, lieu = A().ici(pack, etat).lieu, liste = P().choses(pack, etat), repos = E().halte();
    const tete = `<h2 class="t-section" tabindex="-1">${ecrire(T(`lieu.${lieu}`))}</h2><p class="t-texte">${ecrire(phrases(pack, etat, lieu))}</p>`;
    const [premiere] = liste, suite = premiere && premiere.ok && ["scene", "epreuve", "ouvrage", "balise"].includes(premiere.k) && !premiere.refaire ? premiere : null;
    const bivouac = repos && faitHalte !== E().aujourdhui() ? repos : null;
    const lignes = [];
    if (bivouac && !bivouac.dabord) lignes.push(ligne({ libelle: T("halte.ouvrir"), attrs: { "data-at": "halte" } }));
    for (const x of liste) if (x !== suite) lignes.push(ligne({ libelle: nommerChose(x), cout: x.cout, detail: x.ok ? (x.riche ? "" : T("ferme.elan", { n: x.cout - etat.elan })) : P().pourquoi(pack, etat, x.raison, T), inactif: !x.ok || !x.riche, attrs: { "data-at": x.k, "data-id": x.id || null } }));
    const geste = bivouac?.dabord ? `<p class="t-secondaire">${ecrire(T("halte.charge"))}</p>${grand({ libelle: T("halte.ouvrir"), attrs: { "data-at": "halte" } })}` : "";
    const vert = suite ? grand({ libelle: nommerChose(suite), cout: suite.cout || null, inactif: !suite.riche, attrs: { "data-at": suite.k, "data-id": suite.id || null } }) + (suite.riche ? "" : manque(suite.cout - etat.elan)) : "";
    const suggestion = !suite && !bivouac?.dabord ? sansAction(v) : "";
    return `${tete}${geste}${vert}${suggestion}${lignes.length ? `<div class="at-lignes">${lignes.join("")}</div>` : ""}${CM()?.lieuHtml(v, lieu) || ""}${VE()?.lieuHtml(v, lieu) || ""}`;
  }
  /** Rien à faire dans ce lieu : le chemin suivant, s'il y en a un à portée ; sinon ce qu'il manque d'Élan. */
  function sansAction({ pack, etat }) {
    const neufs = A().sorties(pack, etat).filter((s) => s.ok && !s.ouvert);
    if (!neufs.length) return `<p class="t-secondaire">${ecrire(T("feuilleBas.rien"))}</p>`;
    const moins = Math.min(...neufs.map((s) => s.cout));
    return moins > etat.elan ? manque(moins - etat.elan) : `<p class="t-secondaire">${ecrire(T("feuilleBas.sorties"))}</p>`;
  }
  function ailleursHtml(v) {
    const { pack, etat } = v, s = A().sorties(pack, etat).find((x) => x.vers === choisi), vu = A().vrai(pack, etat, `vu.${choisi}`), relais = A().relais(pack, etat).includes(choisi);
    const nom = vu ? T(`lieu.${choisi}`) : T(`type.${pack.lieux[choisi].type}`);
    const phrase = vu ? phrases(pack, etat, choisi) : s && !s.ok ? P().pourquoi(pack, etat, s.raisons[0], T) : T("carte.inconnu");
    const geste = s?.ok ? grand({ libelle: T(s.ouvert ? "feuilleBas.aller" : "feuilleBas.ouvrir"), cout: s.ouvert ? null : s.cout, inactif: s.cout > etat.elan, attrs: { "data-at": "voyager", "data-id": s.id } }) + (s.cout > etat.elan ? manque(s.cout - etat.elan) : "")
      : relais ? grand({ libelle: T("feuilleBas.rejoindre"), attrs: { "data-at": "rejoindre", "data-id": choisi } }) : "";
    return `<div class="at-tete"><h2 class="t-section" tabindex="-1">${ecrire(nom)}</h2>${boutonIcone({ icone: "close", nom: T("feuilleBas.fermer"), attrs: { "data-at": "ici" } })}</div><p class="t-texte">${ecrire(phrase)}</p>
      ${vu && s && !s.ok ? `<p class="t-secondaire">${ecrire(P().pourquoi(pack, etat, s.raisons[0], T))}</p>` : ""}${geste}${CM()?.lieuHtml(v, choisi) || ""}${VE()?.lieuHtml(v, choisi) || ""}`;
  }

  function outilsHtml(etat) {
    return `<button type="button" class="at-elan" data-at="elan" aria-label="${esc(T("carte.elan", { n: etat.elan }))}"><span class="n t-chiffre" aria-hidden="true">${F().number(etat.elan)}</span><span class="t-etiquette" aria-hidden="true">${ecrire(T("carte.elan", { n: "" }).trim())}</span></button>`
      + (root.TitanHameauLien?.() || "") + boutonIcone({ icone: "map", nom: T("carte.monde"), href: "#monde" }) + boutonIcone({ icone: "journal", nom: T("carte.carnet"), href: "#carnet", point: A().rangsLibres(etat) > 0 });
  }
  const avancee = ({ pack, etat }) => (A().vrai(pack, etat, `balise.${pack.porte}`) ? T("carte.finie") : A().balises(pack, etat) >= pack.balisesPorte ? T("carte.porteOuverte") : T("carte.balises", { n: A().balises(pack, etat) }));

  function carteHtml(hote) {
    hote.innerHTML = `<div class="at-carte" data-at-carte role="group" aria-label="${esc(T("carte.a11y"))}"></div>
      <div class="at-loupe">${boutonIcone({ icone: "target", nom: T("carte.recentrer"), attrs: { "data-at": "recentrer" } })}${boutonIcone({ icone: "plus", nom: T("carte.approcher"), attrs: { "data-at": "plus" } })}${boutonIcone({ icone: "minus", nom: T("carte.eloigner"), attrs: { "data-at": "moins" } })}</div>
      <section class="cr-mission at-feuille" data-at-feuille></section>`;
    feuille = hote.querySelector("[data-at-feuille]");
    const place = hote.querySelector("[data-at-carte]"), entete = page.querySelector("header");
    const cadre = () => {
      const large = root.innerWidth >= 700, haut = Math.max(0, entete.getBoundingClientRect().bottom - place.getBoundingClientRect().top);
      return { haut, bas: large ? 0 : feuille.offsetHeight + 12, gauche: large ? feuille.offsetWidth + 24 : 0 };
    };
    carte = C().creer(place, { pack: E().vue().pack, cadre, surLieu: regarder });
    // Le titre et la feuille changent de hauteur : le fond du titre et la carte suivent.
    const suivre = new ResizeObserver(() => {
      document.body.style.setProperty("--mission-h", `${feuille.offsetHeight}px`);
      document.body.style.setProperty("--at-tete-h", `${Math.ceil(cadre().haut)}px`);
      carte?.placer();
    });
    suivre.observe(feuille);
    suivre.observe(entete);
  }
  function dessinerCarte(hote) {
    const v = E().vue();
    if (!v) {
      carte = null; choisi = "";
      titrer(T("carnet.titre"), "", "");
      const panne = { appareil: UI.texte("aventure.refus.appareil"), erreur: T("fait.erreur") }[E().statut()];
      poser(hote, `<section class="cr-mission at-feuille" data-at-feuille>${panne ? `<p class="t-texte" role="alert">${ecrire(panne)}</p>${bouton({ libelle: UI.texte("commun.reessayer"), attrs: { "data-at": "relire" } })}` : UI.squelette({ nombre: 2 })}</section>`);
      return;
    }
    if (!hote.querySelector("[data-at-carte]")) carteHtml(hote);
    titrer(T(`feuille.${v.pack.id}`), avancee(v), outilsHtml(v.etat));
    if (choisi === A().ici(v.pack, v.etat).lieu) choisi = "";
    poser(feuille, `${v.attend && !enLigne() ? `<p class="t-legende" data-at-attente>${ecrire(T("fait.attente"))}</p>` : ""}${choisi ? ailleursHtml(v) : iciHtml(v)}`);
    carte.dessiner(v.etat, { choisi, signes: CM()?.signes(v) || [] });
    // Une épreuve passée pour un défi s'ouvre d'abord ; l'accueil attend qu'elle se ferme.
    const defi = document.querySelector("dialog[open]") ? null : CM()?.prendreDefi(v);
    if (defi) { epreuve(defi); return; }
    if (accueilli !== compte() && !document.querySelector("dialog[open]")) { accueilli = compte(); racontees.clear(); accueillir(v); }
  }
  function regarder(lieu) {
    const v = E().vue();
    if (!v || occupe) return;
    const ici = A().ici(v.pack, v.etat).lieu;
    choisi = lieu === ici ? "" : lieu;
    dessiner();
    if (choisi) carte.montrer(ici, choisi); else carte.allerA(ici);
    feuille.querySelector("h2")?.focus({ preventScroll: true });
  }
  async function voyager(action, vers, chemin) {
    const neuf = P().aRaconter(E().vue().pack, E().vue().etat, vers);
    choisi = "";
    occupe = true;
    try {
      const ev = jouer(action);
      if (!ev) return;
      await carte.marcher(chemin, vers);
      dessiner();
      annoncer(ev);
      if (neuf) feuille.querySelector("h2")?.focus({ preventScroll: true });
    } finally { occupe = false; }
    if (neuf) raconter();
  }
  /** Une histoire qui commence seule, une fois par visite : remise à plus tard, elle attend dans la feuille du lieu. */
  const racontees = new Set();
  function raconter() {
    const v = E().vue(), id = v && A().scenesDe(v.pack, v.etat, A().ici(v.pack, v.etat).lieu).find((x) => v.pack.scenes[x].auto && !racontees.has(x));
    if (id && !document.querySelector("dialog[open]")) scene(id);
  }
  /** Première ouverture : ce qui vient de l'ancienne Aventure s'il y en a, qui porte l'Atlas, puis la première scène. Tout se change plus tard. */
  function accueillir(v) {
    const p = E().passage();
    if (p) passage(v, p); else if (!v.journal.length) creation();
  }

  /* ---------- Une scène plein écran ---------- */
  function pleinEcran(nom, titre) {
    const d = document.createElement("dialog");
    d.className = "titan at-plein";
    d.dataset.space = "aventure";
    d.dataset.test = `atlas-${nom}`;
    if (titre) d.setAttribute("aria-label", titre);
    document.body.append(d);
    d.showModal();
    UI.suivreRetour(d);
    const fermer = () => { if (d.open) d.close(); };
    root.addEventListener("titan:account-changing", fermer);
    d.addEventListener("close", () => { root.removeEventListener("titan:account-changing", fermer); d.remove(); dessiner(); });
    return d;
  }
  /** Le passage (N6), une seule fois : la vallée où brûlent déjà ses balises, deux phrases, et ce qui attend sa région. */
  function passage(v, p) {
    const g = P().gardes(p, v.pack.id), id = compte(), d = pleinEcran("passage", T(g.titre.cle, g.titre.valeurs));
    const ailleurs = g.ailleurs.map((m) => `<li data-garde="${m.region}"><img src="${DOSSIER}monde/${m.region}.webp" alt="" width="640" height="486" decoding="async"><span class="t-ligne">${ecrire(T(`feuille.${m.region}`))}</span><span class="t-secondaire">${ecrire(T(m.dit.cle, m.dit.valeurs))}</span></li>`).join("");
    const elans = g.elan ? `<li data-garde="elan"><b class="n t-chiffre-rangee">+${F().number(g.elan)}</b><span class="t-secondaire">${ecrire(T("passage.elan", { n: g.chapitres, count: g.chapitres }))}</span></li>` : "";
    d.innerHTML = `<div class="at-vallee" aria-hidden="true"></div><div class="at-passage"><h2 class="t-ouverture" tabindex="-1">${ecrire(T(g.titre.cle, g.titre.valeurs))}</h2>
      ${g.phrases.map((x) => `<p class="t-texte" data-phrase>${ecrire(T(x.cle, x.valeurs))}</p>`).join("")}${ailleurs || elans ? `<ul class="at-gardes">${ailleurs}${elans}</ul>` : ""}</div>
      <footer class="at-pied">${bouton({ libelle: T("passage.voir"), attrs: { "data-fin": true } })}</footer>`;
    const etapes = root.TitanAtlasPassage.ETAPES[v.pack.id].slice(0, g.ici).map((e) => e.balise);
    C().apercu(d.querySelector(".at-vallee"), { pack: v.pack, etat: v.etat, feux: etapes });
    d.addEventListener("click", (e) => { if (e.target instanceof Element && e.target.closest("[data-fin]")) d.close(); });
    d.addEventListener("close", () => {
      if (compte() !== id || root.titanAccountTransition?.active) return; // un autre compte est là : rien n'a été lu
      E().passageLu();
      if (!E().vue()?.journal.length) creation();
    });
    d.querySelector("h2").focus({ preventScroll: true });
  }
  const fond = (chemin) => `<img class="at-fond" src="${DOSSIER}${chemin}.webp" alt="" width="780" height="1688" decoding="async">`;
  const qui = (id) => { if (!id) return ""; const [nom, ...role] = T(`qui.${id}`).split(", "); return `<p class="at-qui"><b>${ecrire(nom)}</b>${role.length ? `<span>${ecrire(role.join(", "))}</span>` : ""}</p>`; };
  /** Une réplique, puis la suivante ; les réponses avec la dernière ; ce que la réponse a changé, puis la carte. */
  function scene(id, relire = false) {
    const v = E().vue(), dire = (cle) => P().parole(v.pack, v.etat, id, cle), s = v.pack.scenes[id], lignes = ["l1", "l2", "l3"].filter((k) => existe(`scene.${id}.${k}`)), d = pleinEcran("scene", T(`scene.${id}.titre`));
    let rang = 0;
    if (!relire) racontees.add(id);
    d.innerHTML = `${fond(`scenes/${s.image}`)}<div class="at-dit" data-at-dit></div>`;
    const zone = d.querySelector("[data-at-dit]");
    const ecrireDit = (texte, suite) => {
      zone.innerHTML = `${qui(s.qui)}<p class="at-parole" tabindex="-1">${ecrire(texte)}</p>${suite}`;
      zone.querySelector(".at-parole").focus({ preventScroll: true });
    };
    const montrer = () => {
      const fin = rang === lignes.length - 1, w = E().vue();
      const suite = fin && relire ? bouton({ libelle: UI.texte("commun.fermer"), attrs: { "data-fin": true } }) : fin ? `<div class="at-reponses">${A().reponses(w.pack, w.etat, id).map((r) => { const pauvre = r.cout > w.etat.elan; return `<button type="button" class="lig" data-reponse="${r.id}"${pauvre ? " disabled" : ""}><span class="c"><span class="t-ligne">${ecrire(T(`scene.${id}.${r.id}`))}</span>${pauvre ? `<span class="t-secondaire">${ecrire(T("ferme.elan", { n: r.cout - w.etat.elan }))}</span>` : ""}</span>${r.cout ? `<span class="at-cout">${prix(r.cout)}</span>` : icone("chevron")}</button>`; }).join("")}</div>`
        : bouton({ libelle: T("duel.continuer"), attrs: { "data-suite": true } });
      ecrireDit(T(dire(lignes[rang])), suite);
    };
    d.addEventListener("click", (e) => {
      const b = e.target instanceof Element ? e.target.closest("button") : null;
      if (!b) return;
      if (b.dataset.suite !== undefined) { rang++; montrer(); return; }
      if (b.dataset.fin !== undefined) { d.close(); return; }
      const r = A().reponses(E().vue().pack, E().vue().etat, id).find((x) => x.id === b.dataset.reponse);
      if (!r) return;
      if (r.attendre) { d.close(); return; }
      const ev = jouer(r.construire ? { v: "construire", ouvrage: r.construire[0], choix: r.construire[1] } : { v: "parler", scene: id, choix: r.id });
      if (!ev) { d.close(); return; }
      const suite = dire(`${r.id}Suite`);
      const recus = ev.filter((x) => x.t === "objet").map((x) => `<div class="at-recu"><img src="${DOSSIER}objets/${x.id}.webp" alt="" width="72" height="72"><p class="t-secondaire">${ecrire(T("fait.objet", { objet: T(`objet.${x.id}`) }))}</p></div>`).join("");
      if (!existe(suite) && !recus) d.close();
      else ecrireDit(existe(suite) ? T(suite) : T(`scene.${id}.${r.id}`), recus + bouton({ libelle: T("duel.quitter"), attrs: { "data-fin": true } }));
      annoncer(ev.filter((x) => x.t === "chapitre"));
    });
    montrer();
  }
  /** Le bivouac d'un jour sans séance : deux phrases, rien à gagner. */
  function bivouac() {
    const h = E().halte();
    if (!h) return;
    const d = pleinEcran("halte", T("halte.titre"));
    let rang = 1;
    d.innerHTML = `${fond("scenes/bivouac")}<div class="at-dit" data-at-dit></div>`;
    const montrer = () => {
      d.querySelector("[data-at-dit]").innerHTML = `<p class="at-parole" tabindex="-1">${ecrire(T(`halte.${h.scene}-${rang}`))}</p>${rang === 1 ? bouton({ libelle: T("halte.rester"), genre: "second", attrs: { "data-rester": true } }) : ""}${bouton({ libelle: T("halte.partir"), genre: rang === 1 ? "texte" : "principal", attrs: { "data-fin": true } })}`;
      d.querySelector(".at-parole").focus({ preventScroll: true });
    };
    d.addEventListener("click", (e) => {
      const b = e.target instanceof Element ? e.target.closest("button") : null;
      if (b?.dataset.rester !== undefined) { rang = 2; montrer(); } else if (b) d.close();
    });
    faitHalte = E().aujourdhui();
    montrer();
  }

  /* ---------- Une épreuve ---------- */
  const signe = (n) => `${n > 0 ? "+" : "−"}${Math.abs(n)}`;
  const jauge = (nom, n, total, classe, appui = 0) => `<div class="at-jauge ${classe}" role="img" aria-label="${esc(T("duel.jauge", { nom: T(`duel.${nom}`), n, total }))}"><span class="t-etiquette" aria-hidden="true">${ecrire(T(`duel.${nom}`))}</span><span class="at-pas" aria-hidden="true">${Array.from({ length: total }, (_, i) => `<i class="${i < n ? "fait" : ""}${i === appui - 1 ? " appui" : ""}"></i>`).join("")}</span></div>`;
  /** defi : la même épreuve, jouée pour un défi entre relations. Le personnage ne bouge pas et rien ne se gagne ; le serveur rejoue les gestes. */
  function epreuve(defi = null) {
    const v = E().vue(), lieu = A().ici(v.pack, v.etat).lieu, id = defi?.epreuve || v.pack.lieux[lieu].epreuve, ep = v.pack.epreuves[id], outil = v.etat.outil;
    const d = pleinEcran("epreuve", T(`epreuve.${id}`)), loin = A().vrai(v.pack, v.etat, "savoir.reperage.3") ? 3 : 2;
    let e, gestes;
    const recommencer = () => { e = A().epreuveDebut(ep, outil); gestes = []; montrer(); };
    d.innerHTML = `<div class="at-cadre" style="--y:${v.pack.carte.cadres[id] * 100}%">${fond(`epreuves/${id}`)}<img class="at-fond at-regard" src="${DOSSIER}epreuves/${id}-regard.webp" alt="" width="780" height="1688" decoding="async"></div><div class="at-duel" data-at-duel></div>`;
    const zone = d.querySelector("[data-at-duel]");
    function montrer(dit = "") {
      const g = A().annonce(ep, e.tour), actif = zone.contains(document.activeElement) ? document.activeElement.dataset.coup : "";
      d.toggleAttribute("data-regard", g === "regard");
      const effet = (c) => { const x = P().effets(ep, e, c), dits = [["pas", x.pas], ["confiance", x.confiance], ["souffle", x.souffle]].filter(([, n]) => n).map(([k, n]) => T(`duel.effet${k === "pas" && Math.abs(n) === 1 ? "PasUn" : `${k[0].toUpperCase()}${k.slice(1)}`}`, { n: signe(n) })); return dits.join(", ") || T("duel.effetRien"); };
      const coups = ["avancer", "tenir", "souffler", ...(outil ? ["outil"] : [])].map((c) => { const ok = A().permis(ep, e, c); return `<button type="button" data-coup="${c}"${ok ? "" : " disabled"}><span class="t-ligne">${ecrire(c === "outil" ? T(`objet.${outil}`) : T(`coup.${c}`))}</span><span class="t-secondaire">${ok ? ecrire(effet(c)) : ""}</span></button>`; }).join("");
      const apres = Array.from({ length: loin - 1 }, (_, i) => (e.tour + 1 + i < ep.tours ? T(i ? "duel.puis" : "duel.ensuite", { geste: T(`geste.${A().annonce(ep, e.tour + 1 + i)}`) }) : "")).filter(Boolean);
      zone.innerHTML = `<header><h2 class="t-section">${ecrire(T(`epreuve.${id}`))}</h2><p class="t-secondaire">${ecrire(T("duel.tour", { n: e.tour + 1, total: ep.tours }))}</p></header>
        <div class="at-bas"><div class="at-geste" aria-live="polite"><p class="hors-ecran">${esc(dit)}</p><p class="t-ouverture">${ecrire(T(`geste.${g}`))}</p><p class="t-texte">${ecrire([T(`gesteAide.${g}`), P().consigne(ep, e, T)].filter(Boolean).join(" "))}</p><p class="t-secondaire">${apres.map(ecrire).join("<br>")}</p></div>
        ${jauge("pas", e.pas, ep.pas, "pas", ep.appui)}<div class="at-jauges">${jauge("souffle", e.souffle, ep.souffle, "")}${jauge("confiance", e.confiance, ep.confiance, "confiance")}</div><div class="at-coups">${coups}</div></div>`;
      const b = (actif && zone.querySelector(`[data-coup="${actif}"]:not(:disabled)`)) || (gestes.length ? zone.querySelector("[data-coup]:not(:disabled)") : null);
      b?.focus({ preventScroll: true });
    }
    async function finirDefi(fin) {
      const r = fin === "rate" ? null : await CM().envoyer(defi, [...gestes], outil);
      if (!d.open) return;
      zone.innerHTML = `<div class="at-bas at-fin"><h2 class="t-ouverture" tabindex="-1">${ecrire(T(`duel.${fin}`))}</h2><p class="t-texte" role="status">${ecrire(r ? r.texte : T("duel.rateSuite"))}</p>
        ${r?.ok ? CM().voirDefi() : ""}${r && !r.ok ? bouton({ libelle: UI.texte("commun.reessayer"), attrs: { "data-renvoyer": fin } }) : ""}${r ? "" : bouton({ libelle: T("duel.recommencer"), attrs: { "data-recommencer": true } })}${bouton({ libelle: T("duel.quitter"), genre: "texte", attrs: { "data-fin": true } })}</div>`;
      zone.querySelector("h2").focus({ preventScroll: true });
    }
    function finir(fin) {
      d.removeAttribute("data-regard");
      if (defi) { void finirDefi(fin); return; }
      const gagne = fin !== "rate", ev = gagne ? jouer({ v: "tenter", gestes }) : [];
      if (!ev) { d.close(); return; }
      zone.innerHTML = `<div class="at-bas at-fin"><h2 class="t-ouverture" tabindex="-1">${ecrire(T(`duel.${fin}`))}</h2><p class="t-texte">${ecrire(T(`duel.${fin}Suite`))}</p>
        ${ev.filter((x) => x.t === "objet").map((x) => `<div class="at-recu"><img src="${DOSSIER}objets/${x.id}.webp" alt="" width="72" height="72"><p class="t-secondaire">${ecrire(T("fait.objet", { objet: T(`objet.${x.id}`) }))}</p></div>`).join("")}
        ${gagne ? "" : bouton({ libelle: T("duel.recommencer"), attrs: { "data-recommencer": true } })}${bouton({ libelle: T("duel.quitter"), genre: gagne ? "principal" : "texte", attrs: { "data-fin": true } })}${gagne ? CM()?.laisser(id) || "" : ""}</div>`;
      zone.querySelector("h2").focus({ preventScroll: true });
    }
    d.addEventListener("click", (x) => {
      const b = x.target instanceof Element ? x.target.closest("button") : null;
      if (!b) return;
      if (b.dataset.fin !== undefined) { d.close(); if (E().vue() && !defi) raconter(); return; }
      if (b.dataset.renvoyer !== undefined) { b.setAttribute("aria-busy", "true"); void finirDefi(b.dataset.renvoyer); return; }
      if (b.dataset.recommencer !== undefined) { recommencer(); return; }
      const c = b.dataset.coup;
      e = A().epreuveTour(ep, e, c);
      gestes.push(c);
      const fin = A().issue(ep, e);
      if (fin) finir(fin); else montrer();
    });
    recommencer();
  }

  /* ---------- Choisir dans une feuille ---------- */
  function choisirDans(titre, lignes, faire) {
    const d = UI.feuille({ titre, contenu: `<div class="cr-feuille"><div>${lignes.join("")}</div></div>`, espace: "aventure" });
    d.dataset.feuille = "atlas-choix";
    d.addEventListener("click", (e) => { const b = e.target instanceof Element ? e.target.closest("[data-choix-atlas]") : null; if (b) { d.close(); faire(b.dataset.choixAtlas); } });
  }
  const option = (id, titre, detail = "") => rangee({ titre, detail, action: true, attrs: { "data-choix-atlas": id } });
  function batir(id) {
    const v = E().vue(), o = v.pack.ouvrages[id], fait = A().faits(v.pack, v.etat)[`ouvrage.${id}`];
    if (!o.choix) { finirGeste(jouer({ v: "construire", ouvrage: id })); return; }
    const noms = Object.keys(o.choix).filter((c) => c !== fait && A().si(v.pack, v.etat, o.choix[c].si));
    choisirDans(T("feuilleBas.maniere"), noms.map((c) => option(c, T(`maniere.${id}-${c}`), elan(fait ? v.pack.couts.refaire : o.cout))), (c) => finirGeste(jouer({ v: "construire", ouvrage: id, choix: c })));
  }
  function finirGeste(ev) {
    if (!ev) return;
    const b = ev.find((x) => x.t === "balise");
    if (b) carte?.eclairer(b.lieu);
    annoncer(ev);
    feuille?.querySelector("h2")?.focus({ preventScroll: true });
    raconter();
  }

  /* ---------- Un serment : un vrai objectif, gravé quand il est tenu ---------- */
  async function lireObjectifs() {
    try { objectifs = (await root.TitanData?.goals?.()) || []; } catch { objectifs = []; }
    dessiner();
  }
  const nomObjectif = (id) => (id ? objectifs?.find((g) => String(g.id) === id)?.title || "" : "");
  const tenu = (g) => { const p = root.TitanInsights?.goalProgress?.(g, root.TitanData?.logs?.() || []); return Boolean(p && p.value >= Number(g.target)); };
  function serment(id) {
    // Un serment ne demande jamais plus de cinq jours par semaine : le repos ne se négocie pas.
    const permis = (g) => root.TitanCordeeCommune?.sermentPermis(g) !== false;
    const v = E().vue(), gravables = (objectifs || []).filter((g) => !g.archived_at && !Object.entries(A().faits(v.pack, v.etat)).some(([k, x]) => k.startsWith("serment.") && x === String(g.id))), libres = gravables.filter(permis), trop = libres.length < gravables.length;
    if (id) { const g = objectifs?.find((x) => String(x.id) === id); choisirDans(g && tenu(g) ? T("serment.tenu", { nom: g.title }) : T("serment.enCours", { nom: nomObjectif(id) }), [option("effacer", T("serment.effacer"))], () => jouer({ v: "construire", serment: "" })); return; }
    if (!libres.length) { UI.message({ texte: T(trop ? "serment.cinq" : "serment.aucun"), action: { libelle: UI.texte("objectifs.titre"), faire: () => { location.href = "/objectifs"; } } }); return; }
    choisirDans(T("serment.graver"), [`<p class="t-secondaire">${ecrire(`${T("serment.aide")}${trop ? ` ${T("serment.cinq")}` : ""}`)}</p>`, ...libres.map((g) => option(String(g.id), g.title))], (x) => finirGeste(jouer({ v: "construire", serment: x })));
  }
  /** Les pierres gravées : les lieux dont le serment est tenu. */
  const gravees = ({ pack, etat }) => Object.entries(A().faits(pack, etat)).filter(([k]) => k.startsWith("serment.")).map(([k, x]) => ({ lieu: k.slice(8), g: objectifs?.find((y) => String(y.id) === x) })).filter((x) => x.g && tenu(x.g));

  /* ---------- Le personnage ---------- */
  const nomDe = (perso) => perso.nom || T("perso.anonyme");
  /** Les capes que l'on peut mettre. Les autres attendent dessous, chacune avec sa condition. */
  const capesHtml = ({ pack, etat }) => `<div class="at-capes" role="group" aria-label="${esc(T("perso.capes"))}">${A().capes(pack, etat).filter((c) => c.ouverte).map((c) => `<button type="button" data-cape="${c.id}" aria-pressed="${c.id === etat.perso.cape}" style="--cape:${c.couleur}"><i aria-hidden="true"></i><span class="t-secondaire">${ecrire(T(`cape.${c.id}`))}</span></button>`).join("")}</div>`;
  const aidesHtml = ({ etat }) => UI.choix({ nom: T("perso.aides"), options: A().AIDES.map((a) => ({ id: a, libelle: T(`aide.${a}`) })), actif: etat.perso.aide, attrs: { "data-aides": true } });
  const nomHtml = ({ etat }) => `<form class="at-nom-champ" data-nom>${UI.champ({ id: "at-nom", libelle: `${T("perso.nom")}. ${T("perso.nomAide")}`, valeur: etat.perso.nom, taille: "texte", clavier: "text", attrs: { maxlength: A().NOM_MAX } })}</form>`;
  const portraitHtml = ({ pack, etat }) => `<div class="at-portrait" role="img" aria-label="${esc(T("perso.portrait", { nom: nomDe(etat.perso), cape: T(`cape.${etat.perso.cape}`).toLocaleLowerCase("fr-FR") }))}${etat.compagnon ? `, ${esc(T(`objet.${etat.compagnon}`))}` : ""}">${C().porteur(etat.perso, pack, "perso", etat.compagnon || "")}</div>`;
  function savoirsHtml({ etat }) {
    const libres = A().rangsLibres(etat);
    return `<section class="at-savoirs"><h2 class="t-section">${ecrire(T("perso.savoirs"))}</h2>${libres ? `<p class="t-secondaire">${ecrire(T("perso.rangs", { n: libres }))}</p>` : ""}${A().SAVOIRS.map((s) => {
      const n = etat.savoirs[s] || 0, suite = n < A().RANG_MAX ? T(`savoirRang.${s}-${n + 1}`) : T(`savoirRang.${s}-${n}`);
      return `<div class="lig at-savoir" data-savoir="${s}"><span class="c"><span class="t-ligne">${ecrire(T(`savoir.${s}`))}</span><span class="t-secondaire">${ecrire(suite)}</span></span><span class="at-rangs" role="img" aria-label="${esc(T("perso.rang", { n }))}">${[1, 2, 3].map((i) => `<i${i <= n ? ' class="fait"' : ""}></i>`).join("")}</span>${libres && n < A().RANG_MAX ? bouton({ libelle: T("perso.placer"), genre: "second", petit: true, attrs: { "data-placer": s, "aria-label": `${T("perso.placer")} : ${T(`savoir.${s}`)}` } }) : ""}</div>`;
    }).join("")}</section>`;
  }
  const choisie = ({ pack, etat }) => { const c = pack.capes[etat.perso.cape]; return `<p class="t-secondaire">${ecrire(`${T(`cape.${etat.perso.cape}`)}${c.motif ? `. ${T("perso.motif", { famille: T(`cape.${etat.perso.cape}`).toLocaleLowerCase("fr-FR") })}` : ""}`)}</p>`; };
  const fermees = ({ pack, etat }) => A().capes(pack, etat).filter((c) => !c.ouverte).map((c) => rangee({ visuel: `<span class="at-pastille" style="--cape:${c.couleur}">${icone("lock")}</span>`, titre: T(`cape.${c.id}`), detail: T(`capeAide.${c.id}`), attrs: { "data-cape-fermee": c.id } })).join("");
  function persoHtml(v) {
    return `<div class="at-page at-perso">${portraitHtml(v)}<div class="at-colonne"><p class="t-titre">${ecrire(nomDe(v.etat.perso))}</p>${savoirsHtml(v)}
      <section><h2 class="t-section">${ecrire(T("perso.capes"))}</h2>${choisie(v)}${capesHtml(v)}${fermees(v)}</section><section><h2 class="t-section">${ecrire(T("perso.aides"))}</h2>${aidesHtml(v)}</section><section>${nomHtml(v)}</section></div></div>`;
  }
  /** Les gestes du personnage, sur sa page comme à la première ouverture. */
  function surPerso(e, apres) {
    const b = e.target instanceof Element ? e.target.closest("button") : null;
    if (b?.dataset.cape) { jouer({ v: "equiper", cape: b.dataset.cape }); apres(); }
    else if (b?.dataset.placer) { jouer({ v: "equiper", savoir: b.dataset.placer }); apres(); }
  }
  const surAide = (e, apres) => { const a = e.target.closest?.("[data-aides]") && e.detail?.choix; if (a && a !== E().vue().etat.perso.aide) { jouer({ v: "equiper", aide: a }); apres(); } };
  function garderNom(champ) {
    const nom = A().nomPropre(champ.value);
    if (nom !== E().vue().etat.perso.nom) jouer({ v: "equiper", nom });
    champ.value = nom;
  }
  function creation() {
    const d = pleinEcran("creation", T("perso.creation"));
    const contenu = () => { const v = E().vue(); return `<div class="at-creation">${portraitHtml(v)}<h2 class="t-ouverture" tabindex="-1">${ecrire(T("perso.creation"))}</h2><p class="t-secondaire">${ecrire(T("perso.plusTard"))}</p>${capesOuvertes(v)}${aidesHtml(v)}</div>`; };
    const capesOuvertes = (v) => capesHtml({ pack: { ...v.pack, capes: Object.fromEntries(Object.entries(v.pack.capes).filter(([, c]) => !c.si)) }, etat: v.etat });
    d.innerHTML = `<div data-at-creation></div><footer class="at-pied">${bouton({ libelle: T("perso.commencer"), attrs: { "data-fin": true } })}</footer>`;
    const zone = d.querySelector("[data-at-creation]"), refaire = () => poser(zone, contenu());
    d.addEventListener("click", (e) => { if (e.target instanceof Element && e.target.closest("[data-fin]")) { d.close(); raconter(); } else surPerso(e, refaire); });
    d.addEventListener("titan:choix", (e) => surAide(e, refaire));
    refaire();
    zone.querySelector("h2").focus({ preventScroll: true });
  }

  /* ---------- Le sac ---------- */
  function sacHtml(v) {
    const { pack, etat } = v, siens = etat.objets;
    if (!siens.length) return `<div class="at-page"><p class="t-texte">${ecrire(T("sac.vide"))}</p></div>`;
    if (!siens.includes(objetVu)) objetVu = etat.talisman || etat.outil || siens[0];
    const pris = [etat.outil, etat.talisman, etat.compagnon], genre = pack.objets[objetVu].genre, porte = etat[genre] === objetVu, prenable = genre !== "trouvaille";
    const detail = `<div class="at-objet"><img src="${DOSSIER}objets/${objetVu}.webp" alt="" width="240" height="240" decoding="async"><h2 class="t-titre" tabindex="-1">${ecrire(T(`objet.${objetVu}`))}</h2><p class="t-texte">${ecrire(T(`objetAide.${objetVu}`))}</p>
      ${prenable ? bouton({ libelle: T(porte ? "sac.poser" : "sac.prendre"), genre: porte ? "second" : "principal", attrs: { "data-prendre": genre, "data-objet-id": porte ? "" : objetVu } }) : ""}</div>`;
    const porter = (g, titre, aide = "") => { const id = etat[g]; return siens.some((o) => pack.objets[o].genre === g) ? rangee({ titre: T(titre), detail: id ? T(`objet.${id}`) : aide ? T(aide) : "", attrs: { "data-emplacement": g } }) : ""; };
    const grille = `<div class="at-grille">${siens.map((o) => `<button type="button" data-voir="${o}" aria-pressed="${o === objetVu}" aria-label="${esc(`${T(`objet.${o}`)}${pris.includes(o) ? `, ${T("sac.enMain")}` : ""}`)}"${pris.includes(o) ? " data-porte" : ""}><img src="${DOSSIER}objets/${o}.webp" alt="" width="96" height="96" decoding="async" loading="lazy"></button>`).join("")}</div>`;
    return `<div class="at-page at-sac">${detail}<div class="at-colonne">${grille}<div>${porter("outil", "sac.outil", "sac.outilAide")}${porter("talisman", "sac.talisman", "sac.talismanAide")}${porter("compagnon", "sac.compagnon")}</div></div></div>`;
  }

  /* ---------- L'histoire ---------- */
  /** « Avant l'Atlas » (N6) : les balises reprises, les fins des anciennes histoires, et les scènes des lieux déjà franchis. */
  function avantHtml({ pack, etat, passage: p }) {
    const a = P().avant(pack, etat, p);
    if (!a) return "";
    const mondes = a.mondes.map((m) => rangee({ visuel: `<img class="at-vignette" src="${DOSSIER}monde/${m.region}.webp" alt="" width="640" height="486" loading="lazy" decoding="async">`, titre: T(`feuille.${m.region}`), detail: T("monde.gardees", { n: m.n }), action: true, attrs: { "data-at": "avant-monde", "data-id": m.monde, "data-avant-monde": m.monde } }));
    const fins = a.fins.map((x) => rangee({ visuel: `<span class="sp">${icone("medal")}</span>`, titre: T(`avant.fin.${x.issue}`), detail: [x.region ? T(`feuille.${x.region}`) : "", x.le ? jourAn(x.le) : ""].filter(Boolean).join(", "), href: "#rencontres", attrs: { "data-avant-fin": x.issue } }));
    const scenes = a.scenes.map((id) => rangee({ visuel: `<span class="sp">${icone("journal")}</span>`, titre: T(`scene.${id}.titre`), detail: T(`lieu.${pack.scenes[id].lieu}`), action: true, attrs: { "data-at": "avant-scene", "data-id": id, "data-avant-scene": id } }));
    return `<section data-avant><h2 class="t-section">${ecrire(T("avant.titre"))}</h2>${[...mondes, ...fins, ...scenes].join("")}</section>`;
  }
  /** Les anciennes balises d'un monde, chacune avec son nom et son jour. */
  function avantMonde(id) {
    const v = E().vue(), m = P().avant(v.pack, v.etat, v.passage)?.mondes.find((x) => x.monde === id), w = root.TitanCodex?.worlds.find((x) => x.id === id);
    if (m && w) UI.feuille({ titre: T(`feuille.${m.region}`), contenu: `<div class="cr-feuille"><div>${w.chapters.slice(0, m.n).map((c, i) => rangee({ titre: c.name, complement: m.dates[i] ? jourAn(m.dates[i]) : "", attrs: { "data-balise": i + 1 } })).join("")}</div></div>`, espace: "aventure" });
  }
  function histoireHtml(v) {
    const { pack, etat, journal } = v, toutes = A().quetes(pack, etat), encours = toutes.filter((q) => !q.faite), finies = toutes.filter((q) => q.faite);
    const quete = (q) => { const suite = q.etapes.find((x) => !x.fait); return rangee({ visuel: `<span class="sp">${icone(q.faite ? "check" : q.genre === "principale" ? "compass" : "flag")}</span>`, titre: T(`quete.${q.id}`), detail: suite ? T(`etape.${q.id}-${suite.id}`) : "", attrs: { "data-quete-atlas": q.id } }); };
    const seances = new Map((root.state?.history || []).map((l) => [root.TitanTraining.dayOf(l), l.sport])), pierres = gravees(v);
    const lignes = (chroniqueLongue ? journal : journal.slice(0, 12)).map((x) => { const sport = seances.get(x.le); return `<li><p class="t-ligne">${ecrire(P().dire(pack, x, T))}</p><p class="t-secondaire">${ecrire(jourMois(x.le))}${sport && x.t !== "vu" ? `<br>${ecrire(T("histoire.seance", { sport: root.TitanSports.label(sport) }))}` : ""}</p></li>`; }).join("");
    return `<div class="at-page at-histoire">${encours.length ? `<section><h2 class="t-section">${ecrire(T("histoire.quetes"))}</h2>${encours.map(quete).join("")}</section>` : ""}
      ${finies.length ? `<section><h2 class="t-section">${ecrire(T("histoire.finies"))}</h2>${finies.map(quete).join("")}</section>` : ""}
      ${pierres.length ? `<section>${pierres.map((p) => rangee({ visuel: `<span class="sp">${icone("medal")}</span>`, titre: T("serment.tenu", { nom: p.g.title }), detail: T(`lieu.${p.lieu}`), attrs: { "data-pierre": p.lieu } })).join("")}</section>` : ""}
      <section><h2 class="t-section">${ecrire(T("histoire.chronique"))}</h2>${lignes ? `<ol class="at-chronique">${lignes}</ol>${journal.length > 12 && !chroniqueLongue ? bouton({ libelle: T("histoire.plus"), genre: "texte", attrs: { "data-at": "plus-chronique" } }) : ""}${bouton({ libelle: T("histoire.image"), genre: "second", icone: "download", attrs: { "data-at": "image" } })}` : `<p class="t-secondaire">${ecrire(T("histoire.vide"))}</p>`}</section>${VE()?.histoireHtml() || ""}${avantHtml(v)}</div>`;
  }
  /** La chronique en image : les jours et les phrases, sans séance ni donnée du corps. */
  async function exporter() {
    const v = E().vue(), lignes = v.journal.slice(0, 14).reverse(), L = 1080, c = document.createElement("canvas"), css = getComputedStyle(page), teinte = (n) => css.getPropertyValue(n).trim();
    await document.fonts.ready;
    const g = c.getContext("2d"), police = (poids, px) => `${poids} ${px}px Archivo, sans-serif`;
    const plier = (texte, max) => { const out = [""]; for (const mot of texte.split(" ")) { const t = `${out[out.length - 1]} ${mot}`.trim(); if (g.measureText(t).width > max && out[out.length - 1]) out.push(mot); else out[out.length - 1] = t; } return out; };
    g.font = police(600, 34);
    const blocs = lignes.map((x) => ({ jour: jourMois(x.le), dit: plier(P().dire(v.pack, x, T), L - 160) }));
    c.width = L; c.height = 300 + blocs.reduce((n, b) => n + 66 + b.dit.length * 44, 0) + 90;
    g.fillStyle = teinte("--fond"); g.fillRect(0, 0, c.width, c.height);
    g.textBaseline = "alphabetic";
    g.fillStyle = teinte("--encre"); g.font = police(800, 64); g.fillText(T(`feuille.${v.pack.id}`), 80, 140);
    g.fillStyle = teinte("--encre-2"); g.font = police(500, 34); g.fillText(avancee(v), 80, 196);
    let y = 290;
    for (const b of blocs) {
      g.fillStyle = teinte("--espace"); g.font = police(600, 28); g.fillText(b.jour, 80, y);
      g.fillStyle = teinte("--encre"); g.font = police(600, 34);
      for (const t of b.dit) { y += 44; g.fillText(t, 80, y); }
      y += 66;
    }
    const blob = await new Promise((ok) => { c.toBlob(ok, "image/png"); });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = "titan-atlas-chronique.png";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    UI.message({ texte: T("histoire.imageFaite") });
  }

  /* ---------- Le monde ---------- */
  function mondeHtml(v) {
    const garde = new Map((P().avant(v.pack, v.etat, v.passage)?.mondes || []).map((m) => [m.region, m.n]));
    const ferme = (id) => (P().publiee(id) ? T("monde.nuit") : [T("monde.bientot"), ...(garde.has(id) ? [T("monde.gardees", { n: garde.get(id) })] : [])].join(", "));
    return `<div class="at-page at-monde">${P().REGIONS.map((id) => {
      const ouverte = id === v.pack.id, finie = ouverte && A().vrai(v.pack, v.etat, `balise.${v.pack.porte}`), n = ouverte ? A().balises(v.pack, v.etat) : 0;
      const dedans = `<img src="${DOSSIER}monde/${id}.webp" alt="" width="500" height="380" decoding="async"><span class="t-section">${ecrire(T(`feuille.${id}`))}</span><span class="t-secondaire">${ecrire(ouverte ? `${T(finie ? "monde.finie" : "monde.ouverte")}, ${T("monde.balises", { n })}` : ferme(id))}</span>`;
      return ouverte ? `<a class="at-region" href="#" data-at="region" aria-label="${esc(`${T("monde.aller")} : ${T(`feuille.${id}`)}`)}">${dedans}</a>` : `<div class="at-region nuit">${dedans}</div>`;
    }).join("")}<p class="t-legende at-sources">${ecrire(T("sources"))}</p></div>`;
  }

  /* ---------- Le Carnet : trois lignes en haut ---------- */
  function carnetHtml() {
    const v = E()?.vue?.();
    if (!v) return "";
    const libres = A().rangsLibres(v.etat), suite = A().quetes(v.pack, v.etat).find((q) => !q.faite);
    return `<section data-atlas-carnet>${rangee({ visuel: `<span class="sp">${icone("user")}</span>`, titre: T("perso.titre"), detail: libres ? T("perso.rangs", { n: libres }) : nomDe(v.etat.perso), href: "#personnage", attrs: { "data-ligne": "personnage" } })}
      ${rangee({ visuel: `<span class="sp">${icone("archive")}</span>`, titre: T("sac.titre"), detail: v.etat.talisman ? T(`objet.${v.etat.talisman}`) : "", complement: F().number(v.etat.objets.length), href: "#sac", attrs: { "data-ligne": "sac" } })}
      ${rangee({ visuel: `<span class="sp">${icone("journal")}</span>`, titre: T("histoire.titre"), detail: suite ? T(`quete.${suite.id}`) : "", href: "#histoire", attrs: { "data-ligne": "histoire" } })}
      ${rangee({ visuel: `<span class="sp">${icone("flag")}</span>`, titre: UI.texte("aventure.quetes.titre"), action: true, attrs: { "data-ouvrir": "quetes", "data-ligne": "quetes" } })}</section>`;
  }

  /* ---------- Ouvrir, suivre ---------- */
  const PAGES = { personnage: ["perso.titre", persoHtml], sac: ["sac.titre", sacHtml], histoire: ["histoire.titre", histoireHtml], monde: ["monde.titre", mondeHtml] };
  let nomVu = "", hoteVu = null;
  function dessiner(nom = nomVu, hote = hoteVu, contexte = null) {
    if (contexte) { page = contexte.page; titrer = contexte.titre; }
    if (!nom || !hote) return;
    nomVu = nom; hoteVu = hote;
    if (nom === "carte") { dessinerCarte(hote); return; }
    const [titre, faire] = PAGES[nom], v = E().vue();
    titrer(T(titre), "", "");
    if (!hote.dataset.suivi) { hote.dataset.suivi = "oui"; suivrePage(hote); }
    poser(hote, v ? faire(v) : UI.squelette({ nombre: 4 }));
  }
  /** Une page quittée ne se redessine plus. */
  const quitter = () => { nomVu = ""; hoteVu = null; };
  function suivrePage(hote) {
    hote.addEventListener("click", (e) => {
      surPerso(e, () => {});
      const b = e.target instanceof Element ? e.target.closest("button") : null;
      if (b?.dataset.voir) { objetVu = b.dataset.voir; dessiner(); }
      else if (b?.dataset.prendre) jouer({ v: "equiper", [b.dataset.prendre]: b.dataset.objetId });
    });
    hote.addEventListener("titan:choix", (e) => surAide(e, () => {}));
    hote.addEventListener("submit", (e) => { e.preventDefault(); garderNom(e.target.querySelector("input")); });
    hote.addEventListener("change", (e) => { if (e.target.id === "at-nom") garderNom(e.target); else if (e.target.dataset.versions !== undefined) void VE()?.montrer(e.target); });
  }
  /** Un bouton de l'Atlas a été touché : rend vrai s'il est à nous. */
  function toucher(b, e) {
    const quoi = b.dataset.at, id = b.dataset.id || "";
    if (!quoi) return false;
    if (occupe) return true;
    const v = E().vue(), ici = v && A().ici(v.pack, v.etat).lieu;
    const faire = {
      ici: () => { choisi = ""; dessiner(); carte.allerA(ici); feuille.querySelector("h2")?.focus({ preventScroll: true }); },
      recentrer: () => carte.allerA(ici, 1.05), plus: () => carte.rapprocher(1.35), moins: () => carte.rapprocher(1 / 1.35),
      elan: () => { const s = E().semaine(); const d = UI.feuille({ titre: T("carte.semaine"), contenu: `<div class="cr-feuille"><p class="t-texte">${ecrire(s.prochain ? T("carte.jourSuivant", { n: s.prochain }) : T("carte.jourPlein"))}</p>${barreSemaine(s)}<p class="t-secondaire">${ecrire(T("carte.elanAide"))}</p>${bouton({ libelle: UI.texte("aventure.mission.faire"), seance: true, href: "/training" })}</div>`, espace: "aventure" }); d.dataset.feuille = "atlas-elan"; },
      voyager: () => { const s = A().sorties(v.pack, v.etat).find((x) => x.id === id); if (s) voyager({ v: "voyager", chemin: id }, s.vers, id); },
      rejoindre: () => voyager({ v: "voyager", vers: id }, id, ""),
      scene: () => scene(id), epreuve: () => epreuve(), halte: () => bivouac(),
      balise: () => finirGeste(jouer({ v: "allumer" })), ouvrage: () => batir(id), serment: () => serment(id),
      libre: () => choisirDans(T("feuilleBas.libre"), v.pack.libres.map((x) => option(x, T(`libre.${x}`))), (x) => { const ev = jouer({ v: "construire", libre: x }); finirGeste(ev); if (ev && x === "cairn") CM()?.choisirMot(ici); }),
      raccourci: () => choisirDans(T("feuilleBas.raccourci"), A().gestes(v.pack, v.etat).raccourcis.map((x) => option(x, T("feuilleBas.raccourciVers", { lieu: T(`lieu.${x}`) }))), (x) => finirGeste(jouer({ v: "construire", raccourci: x }))),
      relire: () => { void E().relire(); }, image: () => { void exporter(); }, "plus-chronique": () => { chroniqueLongue = true; dessiner(); },
      "avant-monde": () => avantMonde(id), "avant-scene": () => scene(id, true),
      region: () => { e.preventDefault(); page.querySelector("[data-retour]")?.click(); },
    }[quoi];
    if (faire) faire(); else (CM()?.gestes[quoi] || VE()?.gestes[quoi])?.(id);
    return true;
  }
  const barreSemaine = (s) => `<ol class="at-semaine">${A().SEMAINE.map((n, i) => `<li${i < s.jours ? ' class="fait"' : ""}><span class="n t-chiffre-rangee">+${n}</span></li>`).join("")}</ol>`;

  root.addEventListener("titan:atlas-updated", (e) => {
    if (e.detail?.annule) UI.message({ texte: T("fait.annule") });
    if (!occupe || !carte) dessiner(); else requestAnimationFrame(() => dessiner());
  });
  root.addEventListener("titan:account-changing", () => { carte = null; choisi = ""; objetVu = ""; accueilli = ""; objectifs = null; chroniqueLongue = false; if (hoteVu) hoteVu.innerHTML = ""; });

  root.TitanAtlasPage = { PAGES: Object.keys(PAGES), pleinEcran, qui, dessiner, quitter, toucher, carnetHtml, ouvrir: () => { void E().relire(); void lireObjectifs(); } };
})(window);
