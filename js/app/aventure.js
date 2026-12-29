/* TITAN · Aventure (HUMAN DESIGN III, lot L5) : une carte plein écran, une mission, un bouton. Le reste est à un toucher : une balise,
   les mondes, les quêtes et les lieux dans une feuille ; le Carnet et les Rencontres sur leur page (js/app/aventure-carnet.js).
   Le serveur (ou, sans compte, js/renaissance-engine.js) décide de tout ; cette page montre et demande. Le départ se fait seul
   (js/app/aventure-depart.js), une balise réunie s'allume seule. Géométrie et mission : js/app/aventure-carte.js. */
(function (root) {
  "use strict";
  const UI = root.TitanUI, K = root.TitanCarte;
  const { esc, ecrire, icone, bouton, boutonIcone, rangee } = UI;
  const T = (cle, v) => UI.texte(`aventure.${cle}`, v);
  const A = () => root.TitanAdventure, F = () => root.TitanFormat, C = () => root.TitanCodex, SP = () => root.TitanSports;
  const Q = () => root.TitanPeriodicQuests, J = () => root.TitanJourneyPanel;
  const compte = () => root.state?.user?.id || "";
  const visiteur = () => String(compte()).startsWith("guest_");
  const enPassage = () => Boolean(root.titanAccountTransition?.active);
  const jourMois = (d) => new Date(d).toLocaleDateString("fr-FR", { day: "numeric", month: "long", ...(new Date(d).getFullYear() === new Date().getFullYear() ? {} : { year: "numeric" }) });

  /* ---------- Les pages : l'adresse dit laquelle, le retour du téléphone revient à la précédente ---------- */
  const PAGES = [["carnet", /^#(?:carnet|insignes|distinctions|saison|faction)$/], ["rencontres", /^#(?:rencontres|indices|chroniques|retour|quete-[a-z0-9-]+|partie-[a-z]+-\d+)$/]];
  const PARENT = { hameau: "", trouvailles: "#carnet", carnet: "", rencontres: "#carnet", personnage: "#carnet", sac: "#carnet", histoire: "#carnet", monde: "" };
  const parent = (nom) => (nom === "trouvailles" && root.titanTaniere?.() ? "" : PARENT[nom] || "");
  const pageDe = (hash) => (hash === "#hameau" && hameau.ouvert() ? "hameau" : hash === "#trouvailles" && trouvailles.ouvert() ? "trouvailles" : null) || PAGES.find(([, re]) => re.test(hash))?.[0] || (atlas.ouvert() && /^#(?:personnage|sac|histoire|monde)$/.test(hash) ? hash.slice(1) : "carte");

  /* ---------- L'Atlas (N5) : derrière le drapeau « screens.atlas », il prend la place de la carte et ajoute quatre pages ---------- */
  /** F24 : le hameau, chargé après l'écran quand son drapeau est ouvert. S'il ne vient pas (hors ligne, jamais vu), l'Aventure reste comme avant. */
  const hameau = {
    vue: null, rate: false,
    ouvert: () => !hameau.rate && root.titanFlags?.enabled?.("screens.hameau", false) === true,
    charger() { if (hameau.ouvert() && !hameau.vue) void root.titanHameau?.().then((v) => { hameau.vue = v; hameau.rate = !v; suivre(); }); },
    /** Le bouton qui y mène, à côté de ceux de la carte ; un point dit que quelque chose a changé. */
    lien() {
      if (!hameau.ouvert() || !hameau.vue) return "";
      const id = compte(), e = hameau.vue.lireEtat(id, root.TitanData?.logs?.() || []);
      return boutonIcone({ icone: "home", nom: hameau.vue.nomVillage(e), href: "#hameau", point: Boolean(hameau.vue.nouveau(id, e)), attrs: { "data-vers": "hameau" } });
    },
  };
  root.TitanHameauLien = () => hameau.lien();
  /** F25 : les trouvailles et le compagnon, de la même façon. Leur ligne est en haut du Carnet (js/app/aventure-carnet.js). */
  const trouvailles = {
    vue: null, rate: false,
    // Le village ouvert, elles sont à la tanière du renard : la page vient de lui, et le Carnet n'en parle pas.
    ouvert: () => !trouvailles.rate && (root.titanFlags?.enabled?.("screens.trouvailles", false) === true || root.titanTaniere?.() === true),
    charger() { if (trouvailles.ouvert() && !trouvailles.vue) void root.titanTrouvailles?.().then((v) => { trouvailles.vue = v; trouvailles.rate = !v; suivre(); }); },
    /** Sa ligne dans le Carnet, et s'il y a quelque chose que la personne n'a pas vu : { html, neuf }. */
    ligne() {
      if (!trouvailles.ouvert() || !trouvailles.vue || !compte() || root.titanTaniere?.()) return { html: "", neuf: false };
      const id = compte(), e = trouvailles.vue.lireEtat(id, root.TitanData?.logs?.() || []), n = trouvailles.vue.neuves(id, e);
      return { html: trouvailles.vue.ligneHtml(e, n, trouvailles.vue.attente(id), true), neuf: n.length > 0 };
    },
  };
  root.TitanTrouvaillesLigne = () => trouvailles.ligne();
  /** F23 : le personnage a sa ligne à côté, l'Accueil n'en montrant qu'une des trois. L'Atlas ouvert a déjà la sienne. */
  const personnage = {
    vue: null, rate: false,
    ouvert: () => !personnage.rate && !atlas.ouvert() && root.titanFlags?.enabled?.("screens.personnage", false) === true,
    charger() { if (personnage.ouvert() && !personnage.vue) void root.titanPersonnage?.().then((v) => { personnage.vue = v; personnage.rate = !v; suivre(); }); },
    ligne() {
      if (!personnage.ouvert() || !personnage.vue || !compte()) return "";
      const id = compte(), v = personnage.vue, e = v.lireEtat(id, root.TitanData?.logs?.() || []);
      return v.ligneHtml(e, v.apparence(id), v.nouvelle(id, e), v.attente(id), true);
    },
  };
  root.TitanPersonnageLigne = () => personnage.ligne();
  const atlas = {
    pret: false, vol: null, volCordee: null, rate: false,
    /** Le drapeau est ouvert, ses fichiers sont là et le serveur le connaît. Sinon l'Aventure garde sa carte. */
    ouvert: () => !atlas.rate && root.titanFlags?.enabled?.("screens.atlas", false) === true && (!atlas.pret || root.TitanAtlasEtat.ouvert()),
    script: (adresse) => new Promise((ok, non) => { const x = document.createElement("script"); x.src = adresse; x.onload = ok; x.onerror = non; document.head.append(x); }),
    /** Demandés tous d'un coup, exécutés l'un après l'autre : sur un téléphone, chaque attente en chaîne coûte un aller-retour. */
    demander(adresses) { for (const a of adresses) { const l = document.createElement("link"); l.rel = "preload"; l.as = "script"; l.href = a; document.head.append(l); } return adresses; },
    /** La Cordée sur la carte (N8), quand son drapeau est ouvert ; il peut arriver après la carte. Sans elle, rien ne manque à l'histoire. */
    cordee() {
      if (root.titanFlags?.enabled?.("screens.cordee_commune", false) !== true) return null;
      return atlas.volCordee ||= atlas.script("/js/textes/commune.js?v=1").then(() => atlas.script("/js/app/atlas-commune.js?v=1")).catch(() => { atlas.volCordee = null; });
    },
    charger() {
      const { script } = atlas;
      const style = new Promise((ok, non) => { const l = document.createElement("link"); l.rel = "stylesheet"; l.href = "/css/titan/atlas.css?v=1"; l.onload = ok; l.onerror = non; document.head.append(l); });
      // Dans l'ordre : les règles, les textes, ce que l'appareil garde, la carte, les écrans.
      atlas.vol ||= atlas.demander(["/js/core/atlas-moteur.js?v=1", "/js/core/atlas-aube.js?v=1", "/js/core/atlas-passage.js?v=1", "/js/core/atlas-partie.js?v=1", "/js/core/cordee-commune.js?v=1", "/js/textes/atlas.js?v=1", "/js/app/atlas-etat.js?v=1", "/js/app/atlas-carte.js?v=1", "/js/app/atlas.js?v=1"])
        .reduce((avant, adresse) => avant.then(() => script(adresse)), style).then(() => atlas.cordee()).then(() => { atlas.pret = true; root.TitanAtlasPage.ouvrir(); }, () => { atlas.rate = true; }).finally(() => { dessiner(); });
    },
  };
  /** Le village vu de dessus : derrière « screens.village », il prend la place de la carte. Fermé, ou serveur sans lui : rien ne change ici. */
  const village = {
    pret: false, vol: null, rate: false,
    ouvert: () => !village.rate && root.titanFlags?.enabled?.("screens.village", false) === true && (!village.pret || root.TitanVillageEtat.ouvert()),
    charger() {
      const style = new Promise((ok, non) => { const l = document.createElement("link"); l.rel = "stylesheet"; l.href = "/css/titan/village.css?v=1"; l.onload = ok; l.onerror = non; document.head.append(l); });
      village.vol ||= atlas.demander(["/js/core/atlas-moteur.js?v=1", "/js/core/village-moteur.js?v=1", "/js/core/village-vie.js?v=1", "/js/core/village-phrases.js?v=1", "/js/core/village-arbre.js?v=1", "/js/core/village-courrier.js?v=1", "/js/core/village-partie.js?v=1", "/js/core/village-liste.js?v=1", "/js/core/village-messages.js?v=1", "/js/textes/village.js?v=1", "/js/app/village-etat.js?v=1", "/js/app/village.js?v=1"])
        .reduce((avant, adresse) => avant.then(() => atlas.script(adresse)), style).then(() => { village.pret = true; }, () => { village.rate = true; }).finally(() => { dessiner(); });
    },
  };
  /** pas : les pages ouvertes depuis la carte ; clique : la prochaine vient d'un lien d'ici, pas du retour du téléphone. */
  let page = null, entete = null, vue = "", pas = 0, clique = false;
  let choisi = new URLSearchParams(location.search).get("world"), dessinee = "";

  /** Le relevé du compte ouvert. Pendant un changement de compte, ou avant son arrivée (js/avance.js), rien : jamais la carte d'un autre. */
  const releve = () => { const s = A()?.snapshot; return s && s.owner === compte() && !enPassage() && !root.titanAvance?.attendu(compte()) ? s : null; };
  const mondeDe = (id) => C().worlds.find((w) => w.id === id);
  const montre = (s) => mondeDe(choisi) || mondeDe(s?.selected_world) || C().worlds[0];
  const partie = (s, id) => s?.campaigns?.find((c) => c.id === id) || { id, chapter: 0, target: 0, evidence: { days: 0, source_ids: [] } };
  const acces = (s, id) => (visiteur() ? "open" : root.TitanAdventureAccess?.worldAccess(s, id).state || "unavailable");
  const lancee = (s) => (s?.campaigns || []).some((c) => c.chapter > 0);

  /** Remplace le contenu seulement s'il a changé ; le bouton qui avait le focus le garde. */
  const ecrits = new WeakMap();
  function poser(hote, html) {
    if (!hote || ecrits.get(hote) === html) return false;
    const actif = hote.contains(document.activeElement) ? document.activeElement : null;
    const repere = actif && [...actif.attributes].find((a) => a.name.startsWith("data-"));
    hote.innerHTML = html;
    ecrits.set(hote, html);
    if (repere) hote.querySelector(`[${repere.name}="${CSS.escape(repere.value)}"]`)?.focus({ preventScroll: true });
    return true;
  }

  /* ---------- La carte ---------- */
  const place = ([x, y]) => `--x:${Math.round((x / K.LARGEUR) * 1e4) / 100}%;--y:${Math.round((y / K.HAUTEUR) * 1e4) / 100}%`;
  function balisesHtml(w, p) {
    return `<ol class="cr-balises" aria-label="${esc(T("balises"))}">${K.balises(p).map((etat, i) => {
      const n = i + 1, nom = esc(T(`etats.${etat}`, { n, nom: w.chapters[i].name })), classe = `cr-balise${n === 9 ? " fin" : ""}`;
      return `<li style="${place(K.BALISES[i])}">${etat === "suite"
        ? `<span class="${classe}" data-etat="suite" role="img" aria-label="${nom}"><b aria-hidden="true">${n}</b></span>`
        : `<button type="button" class="${classe}" data-etat="${etat}" data-balise="${n}" aria-label="${nom}">${etat === "allumee" ? icone("check") : `<b>${n}</b>`}</button>`}</li>`;
    }).join("")}</ol>`;
  }
  function lieuxHtml(w) {
    const { trouves, prochain } = K.lieux(J()?.lire?.(), w.id);
    const nom = prochain ? T("lieux.bouton", { nom: prochain.name }) : T("lieux.boutonSeul");
    const bout = (ou) => `<button type="button" class="cr-lieu" data-ouvrir="sentiers" style="${place(ou)}" aria-label="${esc(nom)}">${icone("pin")}</button>`;
    const points = trouves.map((_, i) => (!prochain && i === trouves.length - 1 ? bout(K.LIEUX[i]) : `<i class="cr-lieu" aria-hidden="true" style="${place(K.LIEUX[i])}"></i>`)).join("");
    return points + (prochain ? bout(K.PROCHAIN) : "");
  }
  function carteHtml(w, p) {
    const faits = K.allumees(p);
    const chemins = K.CHEMINS.map((d, i) => `<path${i + 1 <= (p.chapter >= 1 && p.chapter <= 9 ? faits : faits - 1) ? ' class="fait"' : ""} d="${d}"/>`).join("");
    return `<div class="cr-plan"><img class="cr-fond" src="/image/relief/${w.image}.webp" srcset="/image/relief/${w.image}-small.webp 800w, /image/relief/${w.image}.webp 2400w" sizes="(min-width: 1100px) 130vw, (min-width: 700px) 240vw, 370vw" alt="" width="1600" height="900" decoding="async" fetchpriority="high" draggable="false">
      <div class="cr-sentier"><svg viewBox="0 0 ${K.LARGEUR} ${K.HAUTEUR}" preserveAspectRatio="none" aria-hidden="true">${chemins}</svg>${lieuxHtml(w)}${balisesHtml(w, p)}</div></div>`;
  }

  /** La carte s'ouvre sur la balise en cours, dans la bande laissée libre par le titre et la mission. */
  let centree = "", touchee = false;
  /** Le bas du titre du monde, ou du bandeau « Hors ligne » quand il est là, compté depuis le haut de la carte. */
  const basDuTitre = (carte) => Math.max(...[entete, document.querySelector(".coq-bandeau")].map((e) => (e ? e.getBoundingClientRect().bottom - carte.getBoundingClientRect().top : 0)));
  function centrer(carte) {
    const plan = carte.querySelector(".cr-plan"), sentier = carte.querySelector(".cr-sentier"), mission = page.querySelector("[data-mission]");
    if (!plan || !sentier || !carte.clientHeight) return;
    const large = window.innerWidth >= 700, boite = sentier.getBoundingClientRect(), sol = plan.getBoundingClientRect();
    carte.scrollLeft = boite.left - sol.left + boite.width / 2 - carte.clientWidth * (large ? 0.45 : 0.5);
    const ici = carte.querySelector('[data-etat="ici"]') || [...carte.querySelectorAll('[data-etat="allumee"]')].pop();
    const bas = carte.clientHeight - (large || !mission ? 0 : mission.offsetHeight + 12);
    const haut = basDuTitre(carte); // la balise en cours reste entre le titre et la mission
    let y = large ? plan.offsetHeight - carte.clientHeight : 0;
    if (ici) {
      const r = ici.getBoundingClientRect(), marge = r.height / 2 + 20, milieu = r.top - sol.top + r.height / 2;
      y = Math.max(y, milieu + marge - bas);
      y = Math.min(y, Math.max(0, milieu - marge - haut));
    }
    carte.scrollTop = y;
  }
  /** La place de la mission change la hauteur du monde : on recadre, sauf si la personne a déjà déplacé la carte. */
  function ajuster(carte, mission) {
    if (!mission.offsetHeight) return;
    // Texte agrandi : la mission s'arrête sous le titre et le bandeau, et défile s'il le faut.
    const tete = Math.round(basDuTitre(carte)), plan = carte.querySelector(".cr-plan"), fin = carte.querySelector(".cr-balise.fin");
    document.body.style.setProperty("--tete-h", `${tete}px`);
    // Au téléphone, si le titre agrandi ou le bandeau couvre la dernière balise, le sentier descend d'autant.
    const deja = parseFloat(document.body.style.getPropertyValue("--sous-tete")) || 0;
    const couvert = plan && fin && window.innerWidth < 700 ? tete - (fin.getBoundingClientRect().top - plan.getBoundingClientRect().top - deja) : 0;
    document.body.style.setProperty("--sous-tete", `${Math.max(0, Math.round(couvert))}px`);
    document.body.style.setProperty("--mission-h", `${mission.offsetHeight}px`);
    if (!touchee) centrer(carte);
  }
  /** À la souris, la carte se tire. Un clic au bout d'un déplacement n'ouvre rien. */
  function tirer(carte) {
    let depart = null;
    carte.addEventListener("pointerdown", (e) => { if (e.pointerType === "mouse" && e.button === 0) depart = { x: e.clientX, y: e.clientY, l: carte.scrollLeft, t: carte.scrollTop, bouge: false }; });
    root.addEventListener("pointermove", (e) => {
      if (!depart) return;
      const dx = e.clientX - depart.x, dy = e.clientY - depart.y;
      if (!depart.bouge && Math.hypot(dx, dy) < 5) return;
      depart.bouge = true;
      carte.classList.add("tire");
      carte.scrollLeft = depart.l - dx;
      carte.scrollTop = depart.t - dy;
    });
    root.addEventListener("pointerup", () => { depart = null; setTimeout(() => carte.classList.remove("tire"), 0); });
    carte.addEventListener("click", (e) => { if (carte.classList.contains("tire")) { e.stopPropagation(); e.preventDefault(); } }, true);
  }

  /* ---------- La mission ---------- */
  /** Ce qui part au serveur, et ce qu'il a refusé : une seule demande à la fois, une seule tentative d'elle-même par balise. */
  let envoi = "", refus = null, tentees = new Set(), depart = "";
  /** Les départs manqués de suite, et l'essai qui suivra tout seul. */
  let echecs = 0, reprise = 0;
  const REFUS = { LOCAL_STORAGE_UNAVAILABLE: "appareil", ADVENTURE_CONFLICT: "ailleurs", TITAN_PLUS_REQUIRED: "ferme", AUTH_REQUIRED: "compte", QUEST_INCOMPLETE: "pasFini", GUARDIAN_EFFORT_INCOMPLETE: "gardien" };
  const cleDe = (p) => `${compte()}:${p.id}:${p.chapter}`;
  const avancement = (m) => (m.segments
    ? `<div class="cr-segments" role="img" aria-label="${esc(T("mission.avance", { n: m.segments.fait, de: m.segments.total }))}">${Array.from({ length: m.segments.total }, (_, i) => `<i${i < m.segments.fait ? ' class="fait"' : ""}></i>`).join("")}</div>`
    : m.barre ? UI.barre({ valeur: m.barre.valeur, max: m.barre.max, nom: T("mission.avanceEffort", { n: F().number(m.barre.valeur), de: F().number(m.barre.max) }), ton: "espace" }) : "");
  const dit = (titre, phrase, portrait = "") => `<div class="cr-dit${portrait ? " avec" : ""}">${portrait ? `<img src="${esc(portrait)}" alt="" width="256" height="256" decoding="async">` : ""}<h2 class="t-section" tabindex="-1">${ecrire(titre)}</h2>${phrase ? `<p class="t-secondaire">${ecrire(phrase)}</p>` : ""}</div>`;
  const faire = () => bouton({ libelle: T("mission.faire"), seance: true, href: "/training" });
  function lienQuetes() {
    const n = K.ouvertes(quetes());
    return bouton({ libelle: n ? T("mission.quetes", { n }) : T("mission.toutes"), genre: "texte", attrs: { "data-ouvrir": "quetes" } });
  }
  const gardienDe = (w) => `/assets/renaissance/guardian-${w.id}-s.webp`;

  /** [état, contenu] de la mission du monde affiché. */
  function missionHtml(w, p, s) {
    const m = K.mission({ monde: w, p, acces: acces(s, w.id), lancee: lancee(s) });
    if (m.etat === "ferme") return ["ferme", dit(w.name, T("mission.ferme")) + bouton({ libelle: UI.texte("commun.reessayer"), genre: "second", attrs: { "data-relire": true } })];
    if (m.etat === "preparation") return ["preparation", dit(m.titre, T(echecs ? "mission.attente" : "preparation")) + faire() + (echecs ? bouton({ libelle: UI.texte("commun.reessayer"), genre: "second", inactif: depart !== "echec", attrs: { "data-repartir": true } }) : "") + lienQuetes()];
    const erreur = refus && refus.cle === cleDe(p) ? `<p class="t-secondaire cr-erreur" role="alert">${ecrire(refus.phrase)}</p>` : "";
    if (m.etat === "choix") {
      const choix = ["rhythm", "journal"].map((r) => `<button type="button" data-depart="${r}"${envoi ? " disabled" : ""}><span class="t-ligne">${ecrire(T(`suivant.${r}`))}</span><span class="t-secondaire">${ecrire(T(`suivant.${r}Note`))}</span></button>`).join("");
      return ["choix", `${dit(T("suivant.question"), "")}<div class="cr-choix">${choix}</div>${erreur}`];
    }
    if (m.etat === "fini") {
      const suivant = prochainMonde(s, w);
      return ["fini", dit(T("suivant.fini"), suivant ? T("suivant.prochain", { nom: minuscule(suivant.name) }) : T("suivant.tout"), gardienDe(w)) + (suivant ? bouton({ libelle: T("suivant.voir"), attrs: { "data-monde": suivant.id } }) : faire()) + lienQuetes()];
    }
    const phrase = T(`mission.${m.phrase}`, m.valeurs), portrait = m.gardien ? gardienDe(w) : "";
    // Une balise réunie s'allume seule ; le bouton ne revient que si la demande n'a pas abouti.
    const geste = m.etat === "pret" && erreur ? bouton({ libelle: T("mission.allumer"), inactif: Boolean(envoi), attrs: { "data-allumer": p.chapter } }) : faire();
    return [m.etat, dit(m.titre, phrase, portrait) + avancement(m) + erreur + geste + lienQuetes()];
  }
  const minuscule = (nom) => nom.charAt(0).toLocaleLowerCase("fr-FR") + nom.slice(1);
  /** Le monde à montrer ensuite : un monde déjà commencé, sinon le premier à découvrir. */
  function prochainMonde(s, w) {
    const autres = C().worlds.filter((x) => x.id !== w.id && partie(s, x.id).chapter < 10 && acces(s, x.id) === "open");
    return autres.find((x) => partie(s, x.id).chapter > 0) || autres[0] || null;
  }

  /* ---------- L'écran ---------- */
  function titre(nom, compteTexte, outils) {
    const h = entete.querySelector("h1");
    if (h.textContent !== nom) h.textContent = nom;
    const c = entete.querySelector("[data-compte]");
    c.hidden = !compteTexte;
    if (c.textContent !== compteTexte) c.textContent = compteTexte;
    poser(entete.querySelector("[data-outils]"), outils);
    document.title = `${nom} — TITAN`;
  }
  function montrerPage(nom) {
    const fille = nom !== "carte";
    if (vue !== nom) {
      const arrivee = vue !== "";
      vue = nom;
      page.dataset.vue = nom;
      document.body.toggleAttribute("data-fille", fille);
      entete.classList.toggle("fille", fille);
      entete.querySelector("[data-retour]")?.remove();
      if (fille) entete.insertAdjacentHTML("afterbegin", boutonIcone({ icone: "chevronLeft", nom: UI.texte("commun.retour"), href: `/adventure${parent(nom)}`, attrs: { "data-retour": true } }));
      for (const p of page.querySelectorAll("[data-page]")) p.hidden = p.dataset.page !== nom;
      if (arrivee) { root.scrollTo(0, 0); requestAnimationFrame(() => entete.querySelector("h1").focus({ preventScroll: true })); }
    }
    return page.querySelector(`[data-page="${nom}"]`);
  }

  /** Les rencontres du monde affiché, lues une fois : elles mettent un point sur l'icône du Carnet. */
  const lues = new Set();
  function rencontres(s, w) {
    if (visiteur() || !root.navigator.onLine || partie(s, w.id).chapter < 1) return;
    for (const [cle, lire] of [[`${compte()}:${w.id}`, () => root.TitanRpgPanel?.charger?.(w.id)], [compte(), () => root.TitanQuestPanel?.load?.().then(suivre, () => {})]]) if (!lues.has(cle)) { lues.add(cle); void lire(); }
  }

  /** Rend vrai si l'Atlas tient l'écran : ses pages, ou la carte à la place de l'ancienne. */
  function atlasDessine(nom, hote) {
    const la = atlas.ouvert(), zone = nom === "carte" ? hote.querySelector("[data-atlas]") : hote;
    page.toggleAttribute("data-atlas-ouvert", la);
    if (nom === "carte") { zone.hidden = !la; for (const x of hote.querySelectorAll("[data-carte], [data-mission]")) x.hidden = la; }
    if (!la) { root.TitanAtlasPage?.quitter(); return false; }
    page.querySelector("#aventure").setAttribute("aria-busy", String(!atlas.pret));
    if (!atlas.pret) { titre(T("titre"), "", ""); atlas.charger(); return true; }
    void atlas.cordee();
    root.TitanAtlasPage.dessiner(nom, zone, { page, titre });
    return true;
  }

  /** Rend vrai si le village tient l'écran, à la place de la carte. */
  function villageDessine(hote) {
    const la = village.ouvert(), zone = hote.querySelector("[data-village]");
    page.toggleAttribute("data-village-ouvert", la);
    zone.hidden = !la;
    if (!la) { root.TitanVillagePage?.quitter(); return false; }
    for (const x of hote.querySelectorAll("[data-carte], [data-mission], [data-atlas]")) x.hidden = true;
    page.removeAttribute("data-atlas-ouvert");
    root.TitanAtlasPage?.quitter();
    page.querySelector("#aventure").setAttribute("aria-busy", String(!village.pret));
    if (!village.pret) { titre(T("titre"), "", ""); village.charger(); return true; }
    root.TitanVillagePage.montrer(zone, titre);
    return true;
  }

  let recherche = "";
  function dessiner() {
    if (!page) return;
    recherche = location.search;
    const s = releve(), nom = pageDe(location.hash), hote = montrerPage(nom), attend = !s && A()?.status !== "error";
    page.querySelector("#aventure").setAttribute("aria-busy", String(attend));
    if (nom !== "carte") root.TitanVillagePage?.quitter(); else if (villageDessine(hote)) return;
    hameau.charger();
    trouvailles.charger();
    personnage.charger();
    if (nom !== "trouvailles") trouvailles.vue?.quitter();
    else {
      root.TitanAtlasPage?.quitter();
      hameau.vue?.quitter();
      page.querySelector("#aventure").setAttribute("aria-busy", String(!trouvailles.vue));
      if (trouvailles.vue) trouvailles.vue.dessiner(hote, titre); else { titre(T("titre"), "", ""); poser(hote, UI.squelette({ nombre: 2 })); }
      return;
    }
    if (nom !== "hameau") hameau.vue?.quitter();
    else {
      root.TitanAtlasPage?.quitter();
      // Les ouvrages bâtis et le village arrangé ailleurs viennent de l'Atlas : il se charge derrière la page, qui ne l'attend pas.
      if (hameau.vue && atlas.ouvert() && !atlas.pret) atlas.charger();
      page.querySelector("#aventure").setAttribute("aria-busy", String(!hameau.vue));
      if (hameau.vue) hameau.vue.dessiner(hote, titre); else { titre(T("titre"), "", ""); poser(hote, UI.squelette({ nombre: 2 })); }
      return;
    }
    if (nom === "carnet" || nom === "rencontres") { root.TitanAtlasPage?.quitter(); if (atlas.ouvert() && !atlas.pret) atlas.charger(); } else if (atlasDessine(nom, hote)) return;
    if (s && A().status === "ready") rencontres(s, montre(s));
    if (nom !== "carte") {
      titre(T(nom === "carnet" ? "carnet" : "page.rencontres"), "", "");
      root.TitanCarnet?.dessiner(nom, hote, { s, monde: montre(s), choisir });
      return;
    }
    const carte = hote.querySelector("[data-carte]"), mission = hote.querySelector("[data-mission]"), w = montre(s);
    if (!s) {
      titre(T("titre"), "", "");
      poser(carte, "");
      mission.dataset.mission = attend ? "attente" : "erreur";
      poser(mission, attend ? UI.squelette({ nombre: 2 }) : `<p class="t-texte" role="alert">${ecrire(T("absente"))}</p>${bouton({ libelle: UI.texte("commun.reessayer"), attrs: { "data-relire": true } })}`);
      return;
    }
    dessinee = compte();
    const p = partie(s, w.id), n = K.allumees(p), point = Boolean(root.TitanCarnet?.pret?.());
    titre(w.name, T("compte", { n }), hameau.lien() + boutonIcone({ icone: "map", nom: T("changer"), attrs: { "data-ouvrir": "mondes" } }) + boutonIcone({ icone: "journal", nom: T(point ? "carnetPoint" : "carnet"), href: "#carnet", point, attrs: { "data-vers": "carnet" } }));
    carte.setAttribute("aria-label", T("carte", { nom: w.name }));
    page.dataset.monde = w.id;
    const decor = root.titanShell?.look?.().map;
    if (decor) carte.dataset.ambiance = decor; else delete carte.dataset.ambiance;
    poser(carte, carteHtml(w, p));
    const [etat, contenu] = missionHtml(w, p, s);
    mission.dataset.mission = etat;
    mission.setAttribute("aria-busy", String(Boolean(envoi)));
    poser(mission, `${A().status === "cached" && root.navigator.onLine ? `<p class="t-legende" data-ancienne>${ecrire(T("ancienne"))}</p>` : ""}${contenu}`);
    const cadre = `${w.id}:${p.chapter}`;
    if (centree !== cadre) touchee = false;
    centree = cadre;
    ajuster(carte, mission);
    if (etat === "pret" && !tentees.has(cleDe(p))) void allumer(w, p);
  }

  /* ---------- Demander au serveur ---------- */
  async function demander(p, action, params) {
    if (envoi) return false;
    const id = compte();
    envoi = cleDe(p);
    refus = null;
    dessiner();
    try {
      await A().action(action, params);
      return compte() === id;
    } catch (e) {
      if (compte() !== id) return false;
      refus = { cle: cleDe(p), phrase: T(`refus.${REFUS[e?.message] || "autre"}`) };
      if (e?.message === "ADVENTURE_CONFLICT") await A().refresh({ force: true });
      return false;
    } finally { envoi = ""; dessiner(); }
  }
  async function allumer(w, p) {
    const index = p.chapter;
    tentees.add(cleDe(p));
    if (!(await demander(p, "claim", { world: w.id, chapter: index }))) return;
    root.TitanAnalytics?.track("campaign_progress", { world: w.id, chapter: index });
    // Balise vue avant la création du compte : elle se rallume sans rejouer son moment.
    if (!root.TitanDepart?.dejaVue(w.id, index)) celebrer(w.id, index);
  }
  async function commencer(route) {
    const s = releve(), w = montre(s);
    if (!s || !(await demander(partie(s, w.id), "start", { world: w.id, route }))) return;
    root.TitanAnalytics?.track("campaign_started", { world: w.id });
    page.querySelector("[data-mission] h2")?.focus({ preventScroll: true });
  }
  /** Le même moment qu'après une séance (js/app/balise.js) : il ne montre que ce que le serveur a confirmé. */
  const celebrer = (monde, index) => root.TitanBalise?.montrer({ monde, index });
  root.TitanAdventureMoment = { celebrate: (monde, index) => { if (mondeDe(monde)?.chapters[index - 1]) celebrer(monde, index); } };

  /** Changer de monde : la carte tout de suite ; le choix se garde pour l'Accueil et le résultat par l'action « select » du serveur. */
  function choisir(id, ou = "") {
    const s = releve(), w = mondeDe(id);
    if (!w || !s) return;
    choisi = w.id;
    refus = null;
    const p = partie(s, w.id);
    if (p.chapter > 0 && s.selected_world !== w.id && acces(s, w.id) === "open" && root.navigator.onLine) A().action("select", { world: w.id }).catch(() => {});
    UI.surLaPage(() => { const u = new URL(location.href); u.searchParams.set("world", w.id); u.hash = ou; history.replaceState(history.state, "", u); dessiner(); if (!ou) entete.querySelector("h1").focus({ preventScroll: true }); });
  }

  /* ---------- Les feuilles ---------- */
  let feuille = null;
  /** faire() rend le contenu ; la feuille ouverte se met à jour quand une réponse arrive. */
  function ouvrir(nom, { titre: t, faire: contenu, url = "", large = false }) {
    feuille?.d.close();
    const d = UI.feuille({ titre: t, contenu: `<div class="cr-feuille">${contenu()}</div>`, url, large, espace: "aventure", surFermeture: () => { if (feuille?.d === d) feuille = null; } });
    d.classList.add("titan");
    d.dataset.feuille = nom;
    feuille = { nom, d, contenu };
    d.addEventListener("click", surClic);
    return d;
  }
  const rafraichir = (nom) => { if (feuille?.nom === nom && feuille.d.open) poser(feuille.d.querySelector(".cr-feuille"), feuille.contenu()); };

  function mondes() {
    const lignes = () => {
      const s = releve(), ici = montre(s).id;
      const vus = C().worlds.map((w) => { const p = partie(s, w.id); return { w, p, etat: acces(s, w.id) !== "open" ? "ferme" : p.chapter >= 10 ? "fini" : p.chapter ? "encours" : "avenir" }; });
      return `<div class="cr-mondes">${[...vus.filter((v) => ["fini", "encours"].includes(v.etat)), ...vus.filter((v) => ["avenir", "ferme"].includes(v.etat))].map(({ w, p, etat }) => {
        const dedans = `<img src="/image/relief/${w.image}-small.webp" alt="" width="800" height="450" loading="lazy" decoding="async"><span class="t-section">${ecrire(w.name)}</span><span class="t-etiquette">${ecrire(T(`mondes.${etat}`, { n: K.allumees(p) }))}</span>`;
        return etat === "ferme" ? `<div class="cr-monde" data-etat="ferme">${dedans}</div>` : `<button type="button" class="cr-monde" data-etat="${etat}" data-monde="${w.id}"${w.id === ici ? ' aria-current="true"' : ""}>${dedans}</button>`;
      }).join("")}</div>`;
    };
    ouvrir("mondes", { titre: T("changer"), faire: lignes });
  }

  function baliseHtml(w, n) {
    const s = releve(), ch = w.chapters[n - 1], p = partie(s, w.id), allumee = p.chapter > n;
    if (!s) return "";
    const recu = (s.rewards || []).find((r) => r.world === w.id && r.chapter === n);
    const ids = (allumee ? recu?.source_ids : p.evidence?.source_ids) || [];
    const logs = [...(root.state?.history || []), ...(root.state?.archivedHistory || [])];
    const seances = ids.map((id) => {
      const l = logs.find((x) => String(x.id) === String(id) || x.client_event_id === id);
      return rangee({ visuel: l ? UI.sport({ icone: SP().iconOf(l.sport), famille: SP().familyOf(l.sport) }) : `<span class="sp">${icone("journal")}</span>`, titre: l ? SP().label(l.sport) : T("feuilleBalise.seance"), detail: l ? jourMois(l.date) : "", href: `/journal?session=${encodeURIComponent(id)}` });
    }).join("");
    const m = allumee ? null : K.mission({ monde: w, p, acces: "open", lancee: true });
    // Le gardien a deux conditions : la carte montre la plus en retard, la feuille dit les deux, chacune sur sa ligne.
    const deux = m && Number(p.effort_target) > 0 ? rangee({ titre: T("feuilleBalise.jours"), complement: T("mission.avance", { n: Math.min(p.evidence.days, p.target), de: p.target }) }) + rangee({ titre: T("feuilleBalise.effort"), complement: T("mission.avanceEffort", { n: F().number(Math.min(p.evidence.effort || 0, p.effort_target)), de: F().number(p.effort_target) }) }) : "";
    return `${ch.boss ? `<img class="gardien" src="/assets/renaissance/guardian-${w.id}-s.webp" alt="" width="96" height="96" decoding="async">` : ""}<p class="t-titre">${ecrire(ch.boss ? w.guardian : ch.name)}</p>${allumee ? (recu?.earned_at ? `<p class="t-secondaire">${ecrire(T("feuilleBalise.date", { date: jourMois(recu.earned_at) }))}</p>` : "") : `<p class="t-ligne">${ecrire(m.phrase ? T(`mission.${m.phrase}`, m.valeurs) : "")}</p>`}
      ${deux ? `<div data-conditions>${deux}</div>` : ""}<p class="t-texte">${ecrire(ch.story)}</p>
      ${seances ? `<h3 class="t-section">${ecrire(T(`feuilleBalise.${allumee ? "seances" : "encours"}`, { n: ids.length }))}</h3><div>${seances}</div>` : ""}
      ${allumee ? "" : eclats(p)}<h3 class="t-section">${ecrire(T("feuilleBalise.conseil"))}</h3><p class="t-secondaire">${ecrire(ch.practice)}</p>`;
  }
  function balise(n) {
    const w = montre(releve());
    if (w.chapters[n - 1]) ouvrir("balise", { titre: T("feuilleBalise.titre", { n }), faire: () => baliseHtml(w, n) });
  }
  /** Les trois éclats facultatifs de la balise en cours (js/core/campaign-quests.js) : ils se gardent tout seuls avec elle. */
  function eclats(p) {
    const s = releve();
    const plan = root.TitanCampaignQuests?.plan({ campaign: p, history: root.TitanData?.logs?.() || [], guest: visiteur(), owner: compte(), effortOf: (l) => root.TitanProgress.effortOf(l).effortMinutes, serverVersion: s?.version });
    if (!plan) return "";
    return `<h3 class="t-section">${ecrire(T("feuilleBalise.eclats"))}</h3><div data-eclats>${plan.quests.filter((q) => q.available).map((q) => rangee({
      titre: T(`feuilleBalise.eclat.${q.id}`, { n: F().number(q.target) }), detail: root.TitanCampaignQuests.rewardName(q.id), signe: q.complete ? { icone: "check", dit: T("feuilleBalise.trouve") } : null,
      complement: q.complete ? "" : `${F().number(q.value)} / ${F().number(q.target)}`, attrs: { "data-eclat": q.id, "data-complet": String(q.complete) },
    })).join("")}</div>`;
  }

  /* ---------- Les quêtes ---------- */
  function piste() {
    const u = root.state?.user, reglage = root.TitanData?.cadenceSettings?.();
    if (!u?.id || !releve() || !reglage || !A().weeklyQuestPaths) return null;
    const ici = new Date(), semaine = F().dateKey(F().weekStart(ici));
    return A().weeklyQuestPaths(root.TitanData.logs(), reglage.target ?? undefined, ici, { favoriteSports: u.favoriteSports, cadencePaused: reglage.pauses.includes(semaine) })?.main || null;
  }
  const quetes = () => { const q = Q()?.get?.(); return K.quetes({ semaine: q?.week, mois: q?.month, libre: piste() }); };
  const ICONES = { starter: "flag", return: "leaf", constancy: "route", progress: "clock", multisport: "compass", regularity: "calendar", perspective: "journal", context: "clock", rest: "leaf", "sport-rhythm": "flag" };
  function quetesHtml() {
    const lignes = quetes(), etat = Q()?.etat?.() || "absente";
    const html = lignes.map((l) => {
      const nom = l.recompense && l.genre === "return" ? T("quetes.reprise") : T(`quetes.genres.${l.genre}`, { sport: l.sport ? SP().label(l.sport) : "" });
      const unite = T(`quetes.unites.${l.unite}`, { n: l.max });
      const detail = [l.max ? T("quetes.avance", { n: F().number(l.valeur), de: F().number(l.max), unite }) : "", l.periode === "mois" ? T("quetes.ceMois") : ""].filter(Boolean).join(", ");
      const gain = l.etat === "gagnee" ? `<span class="cr-gain gagnee">${icone("check")}<span class="t-etiquette">${ecrire(T("quetes.gagnee"))}</span></span>` : l.recompense ? `<span class="cr-gain">${root.TitanCrest.signe(l.periode === "mois" ? "mois" : "semaine")}<span class="t-etiquette">${ecrire(T("quetes.insigne"))}</span></span>` : "";
      const visuel = `<span class="sp">${icone(l.sport ? SP().iconOf(l.sport) : ICONES[l.genre] || "flag")}</span>`, dedans = `${visuel}<span class="c"><span class="t-ligne">${ecrire(nom)}</span><span class="t-secondaire">${ecrire(detail)}</span></span>${gain}`;
      const attrs = UI.attributs({ "data-quete": l.recompense ? l.periode : "libre", "data-genre": l.genre, "data-etat": l.etat });
      return l.etat === "gagnee" ? `<div class="lig"${attrs}>${dedans}</div>` : `<a class="lig" href="${esc(l.href)}"${attrs}>${dedans}</a>`;
    }).join("");
    const mot = etat === "visiteur" ? T("quetes.visiteur") : etat === "erreur" ? T("quetes.erreur") : !lignes.length ? T("quetes.vide") : "";
    return `<div data-quetes>${html}</div>${etat === "attente" ? UI.squelette({ nombre: 2 }) : ""}${mot ? `<p class="t-secondaire" data-quetes-etat="${etat}">${ecrire(mot)}</p>` : ""}${etat === "erreur" ? bouton({ libelle: UI.texte("commun.reessayer"), genre: "second", attrs: { "data-relire-quetes": true } }) : ""}`;
  }
  const ouvrirQuetes = () => { ouvrir("quetes", { titre: T("quetes.titre"), faire: quetesHtml, url: "#quetes" }); void Q()?.reprendre?.(); };

  /* ---------- Les lieux ---------- */
  function lieuxFeuille() {
    const etat = J()?.etat?.() || "erreur", m = J()?.lire?.();
    if (!m) return etat === "attente" ? UI.squelette({ nombre: 3 }) : `<p class="t-texte" data-lieux-etat="${etat}">${ecrire(T(etat === "visiteur" ? "lieux.compte" : "lieux.erreur"))}</p>${etat === "visiteur" ? "" : bouton({ libelle: UI.texte("commun.reessayer"), genre: "second", attrs: { "data-relire-lieux": true } })}`;
    const suivant = m.next ? `<div class="bloc" data-lieu-prochain><p class="t-secondaire">${ecrire(T("lieux.prochain"))}</p><p class="t-section">${ecrire(m.next.name)}</p><p class="t-secondaire">${ecrire(m.remaining ? T("lieux.reste", { n: F().number(m.remaining) }) : T("lieux.arrive"))}</p>${UI.barre({ valeur: Math.round(m.segmentPercent), max: 100, nom: T("lieux.prochain"), ton: "espace" })}</div>` : `<p class="t-texte">${ecrire(T("lieux.tout"))}</p>`;
    const attente = m.snapshot.observedSteps > 0 ? `<p class="t-secondaire" data-pas-attente>${ecrire(T("lieux.verifier", { n: F().number(m.snapshot.observedSteps) }))}</p>` : "";
    const liste = m.earned.slice().reverse().map((d) => rangee({ visuel: `<span class="sp">${icone(d.kind === "discovery" ? "pin" : "compass")}</span>`, titre: d.name, detail: d.story, complement: "", attrs: { "data-lieu": d.id } })).join("");
    return `${suivant}${attente}${m.hasStepData ? "" : `<p class="t-secondaire">${ecrire(T("lieux.aucun"))}</p>`}<div>${liste}</div>${bouton({ libelle: T("lieux.sources"), genre: "second", href: "/reglages#sources" })}`;
  }
  const ouvrirLieux = () => { ouvrir("sentiers", { titre: T("lieux.titre"), faire: lieuxFeuille, url: "#sentiers" }); void J()?.charger?.(); };

  /* ---------- Toucher ---------- */
  const FEUILLES = { mondes, quetes: ouvrirQuetes, sentiers: ouvrirLieux };
  function surClic(e) {
    const b = e.target instanceof Element ? e.target.closest("button, a") : null;
    if (!b) return;
    const d = b.dataset;
    if (d.vi && root.TitanVillagePage?.toucher(b)) return;
    if (d.at && root.TitanAtlasPage?.toucher(b, e)) return;
    if (d.ha && hameau.vue?.toucher(b)) return;
    if (d.tr && trouvailles.vue?.toucher(b)) return;
    if (d.retour !== undefined) {
      if (e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      if (pas > 0) UI.reculer(); else UI.surLaPage(() => { history.replaceState(null, "", `${location.pathname}${location.search}${parent(vue)}`); dessiner(); });
    } else if (d.ouvrir) FEUILLES[d.ouvrir]?.();
    else if (d.balise) balise(Number(d.balise));
    else if (d.monde) { const id = d.monde; if (feuille) { feuille.d.close(); } choisir(id); }
    else if (d.depart) void commencer(d.depart);
    else if (d.allumer) { const s = releve(), w = montre(s); void allumer(w, partie(s, w.id)); }
    else if (d.repartir !== undefined) repartir();
    else if (d.relire !== undefined) void A().refresh({ force: true });
    else if (d.relireQuetes !== undefined) void Q().refresh(true);
    else if (d.relireLieux !== undefined) void J().charger(true);
    else if (b.matches('a[href^="#"]') && b.getAttribute("href").length > 1) clique = true;
  }

  /* ---------- Ouvrir, suivre ---------- */
  /** L'adresse peut nommer une feuille : /adventure#quetes et #sentiers au-dessus de la carte, #insignes, #distinctions, #saison et
      #faction au-dessus du Carnet. Le retour ferme la feuille. */
  function depuisAdresse() {
    const rang = /^#(insignes|distinctions|saison|faction)$/.exec(location.hash)?.[1];
    if (rang) { history.replaceState(history.state, "", `${location.pathname}${location.search}#carnet`); root.TitanCarnet?.arriver(rang); dessiner(); return; }
    const nom = /^#(quetes|sentiers)$/.exec(location.hash)?.[1];
    if (!nom) return;
    history.replaceState(history.state, "", location.pathname + location.search);
    FEUILLES[nom]();
  }
  /** Première ouverture de l'onglet : l'aventure démarre. Un compte déjà parti ne demande rien de plus. Après un échec, seuls le temps
      (K.attente), le retour du réseau ou un geste relancent : chaque réponse du serveur redessine la page, et repasse donc ici. */
  async function partir() {
    const s = releve(), id = compte();
    if (!s || A().status !== "ready" || lancee(s) || depart === "echec" || depart === `cours:${id}` || depart === `fait:${id}`) return;
    depart = `cours:${id}`;
    const r = await root.TitanDepart?.ouverture(id);
    if (compte() !== id) return;
    if (r === "atlas") { depart = ""; return; } // N6 : l'Atlas répond d'abord. S'il est fermé, la page se redessine et repasse ici.
    depart = r === "echec" || r === "indisponible" ? "echec" : `fait:${id}`;
    if (depart === "echec") reprise = setTimeout(repartir, K.attente(++echecs)); else echecs = 0;
    dessiner();
  }
  function repartir() {
    clearTimeout(reprise);
    if (depart !== "echec") return;
    depart = "";
    void partir();
    dessiner();
  }
  let demarre = false;
  function demarrer() {
    page = document.querySelector(".cr-main");
    if (!page || !root.state?.user || !A() || !C()) { page = null; return; }
    if (!demarre) {
      demarre = true;
      entete = page.querySelector("header");
      page.querySelector("#aventure").innerHTML = `<div class="cr-page" data-page="carte"><div data-village hidden></div><div class="cr-carte" data-carte role="group" aria-label="${esc(T("titre"))}"></div><section class="cr-mission" data-mission="attente"></section><div data-atlas hidden></div></div>${["hameau", "trouvailles", "carnet", "rencontres", "personnage", "sac", "histoire", "monde"].map((p) => `<div data-page="${p}" hidden></div>`).join("")}`;
      SP()?.ensure?.();
      page.addEventListener("click", surClic);
      const carte = page.querySelector("[data-carte]"), mission = page.querySelector("[data-mission]");
      tirer(carte);
      for (const geste of ["pointerdown", "wheel", "keydown"]) carte.addEventListener(geste, () => { touchee = true; }, { passive: true });
      const taille = new ResizeObserver(() => ajuster(carte, mission));
      taille.observe(mission);
      taille.observe(carte);
      new MutationObserver(() => ajuster(carte, mission)).observe(page, { childList: true }); // le bandeau « Hors ligne » vient ou s'en va
      Q()?.refresh();
      void J()?.charger?.();
      A().refresh?.();
      dessiner();
      depuisAdresse();
    } else { dessiner(); rafraichir("balise"); }
    void partir();
  }
  let prevu = false;
  const suivre = () => { if (prevu) return; prevu = true; requestAnimationFrame(() => { prevu = false; demarrer(); }); };
  for (const ev of ["titan:adventure-updated", "titan:history-updated", "titan:account-changed", "titan:carnet-updated", "titan:flags-updated", "titan:avance-finie"]) root.addEventListener(ev, suivre);
  // L'Atlas s'ouvre ou se ferme sur la réponse du serveur, qui peut arriver en dernier : la page change alors d'Aventure.
  root.addEventListener("titan:atlas-updated", () => { if (page && atlas.pret && page.hasAttribute("data-atlas-ouvert") !== atlas.ouvert()) suivre(); });
  root.addEventListener("titan:village-updated", () => { if (page && village.pret && page.hasAttribute("data-village-ouvert") !== village.ouvert() && vue === "carte") suivre(); });
  root.addEventListener("online", () => { repartir(); suivre(); });
  root.addEventListener("titan:periodic-quests-updated", (e) => {
    suivre();
    rafraichir("quetes");
    const periode = e.detail?.gagnee, q = periode && Q()?.get()?.[periode];
    if (q) UI.message({ texte: T("quetes.prise", { nom: T(q.kind === "return" ? "quetes.reprise" : `quetes.genres.${q.kind}`) }) });
  });
  root.addEventListener("titan:journey-updated", (e) => {
    suivre();
    rafraichir("sentiers");
    if (e.detail?.lieu) UI.message({ texte: T("lieux.nouveau", { nom: e.detail.lieu.name }) });
  });
  const arriver = () => {
    if (!demarre) return;
    if (/^#(quetes|sentiers|insignes|distinctions|saison|faction)$/.test(location.hash) && !feuille) { depuisAdresse(); return; }
    pas = clique ? pas + 1 : Math.max(0, pas - 1);
    clique = false;
    dessiner();
  };
  root.addEventListener("hashchange", arriver);
  // Quand le retour change aussi le monde de l'adresse, le navigateur ne prévient que par popstate.
  root.addEventListener("popstate", () => { if (location.search !== recherche) arriver(); });
  // Un autre compte arrive : la carte, la feuille et tout ce qui attendait une réponse disparaissent avec le premier.
  root.addEventListener("titan:account-changing", () => {
    feuille?.d.querySelector(".cr-feuille").replaceChildren();
    feuille?.d.close();
    clearTimeout(reprise);
    envoi = ""; refus = null; depart = ""; echecs = 0; tentees = new Set(); centree = ""; lues.clear();
    // Au premier chargement aucun compte n'a encore de carte : le monde nommé par l'adresse attend le sien.
    if (dessinee) choisi = null;
    dessinee = "";
    dessiner();
  });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => setTimeout(demarrer, 0));
  else setTimeout(demarrer, 0);
})(window);
