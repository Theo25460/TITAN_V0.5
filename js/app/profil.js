/* TITAN · Le Profil (L7 : PRF-01, 02, 03, 05, AVE-16 ; F39). La carte de ses sorties, la personne, son année en trois chiffres, ses séances
   en images (js/app/profil-seances.js), son niveau, sa vitrine, puis quatre rangées.
   Le niveau, le titre et la vitrine s'ouvrent dans une feuille. La Carte publique (js/app/carte-publique.js) et TITAN+
   (js/app/titan-plus.js) sont deux vues de la même page, à leur ancienne adresse : /profile#public et /profile#titan-plus.
   Les réglages sont derrière la roue (/reglages). Le journal est sur la page, le reste vient de profil-serveur.js. */
(function (root) {
  "use strict";
  const SEMAINES = 52;
  const F = () => root.TitanFormat;
  const P = () => root.TitanProgress;
  const SP = () => root.TitanSports;

  /* ---------- Des séances à l'année : une montagne par semaine et trois chiffres ---------- */
  /** @param {any[]} logs @param {Date} [now] */
  function annee(logs, now = new Date()) {
    const lundi = F().weekStart(now), debuts = Array.from({ length: SEMAINES }, (_, k) => F().addDays(lundi, 7 * (k + 1 - SEMAINES)));
    const rang = new Map(debuts.map((d, k) => [F().dateKey(d), k])), minutes = debuts.map(() => 0), pleines = new Set();
    let seances = 0;
    for (const l of P().activeLogs(logs, now)) {
      const k = rang.get(F().dateKey(F().weekStart(root.TitanTraining.at(l))));
      if (k === undefined) continue;
      seances++; pleines.add(k);
      minutes[k] += P().minutesOf(l).minutes || 0;
    }
    return { debuts, minutes: minutes.map(Math.round), seances, total: Math.round(minutes.reduce((a, b) => a + b, 0)), actives: pleines.size };
  }
  if (typeof module !== "undefined") module.exports = { annee, SEMAINES };
  if (typeof document === "undefined") return;

  const UI = root.TitanUI, S = root.TitanProfilServeur;
  const { esc, ecrire, texte, icone, rangee, bouton } = UI;
  const T = (cle, v) => texte(`profil.${cle}`, v);
  const D = () => root.TitanData, C = () => root.TitanCodex, A = () => root.TitanAdventure;
  const guest = () => D().isGuest();
  const logs = () => root.state?.history || [];
  const VUES = /** @type {Record<string, any>} */ ({ "#public": () => root.TitanCartePublique, "#titan-plus": () => root.TitanPlus });
  let page = null, zone = null;
  /** Les séances ne sont pas arrivées dans ce compte : dit à l'écran, jamais « ton année commence ». */
  let panne = false;

  /* ---------- Ce que la page sait ---------- */
  /** L'aventure de cette personne, confirmée par le serveur ; null tant qu'elle n'est pas lue. */
  const aventure = () => { const s = A()?.snapshot; return s && !s.local && s.owner === root.state?.user?.id ? s : null; };
  const gagnes = () => (guest() || !root.TitanTitles ? [] : root.TitanTitles.earned({ rewards: aventure()?.rewards || A()?.snapshot?.rewards || [], expeditionTitles: S.etat().titres || [], catalog: C() }));
  const nomTitre = (x) => (x?.key ? insigne(x).nom : "");
  /** Sans compte, le niveau est calculé sur l'appareil : il se dit estimé. */
  const nomNiveau = (p) => (p.guest ? T("niveauEstime", { n: p.level }) : T("niveau", { n: p.level, grade: p.rank.name }));
  const dire = (phrase) => UI.message({ texte: phrase });
  /** Pourquoi une écriture n'est pas passée, avec les mots de l'écran. */
  const refus = (e, sinon = T("refuse")) => {
    const m = String(e?.message || "");
    dire(m.includes("RATE_LIMITED") ? T("trop") : m.includes("NOT_EARNED") ? T("pasGagne") : S.absente(e) ? T("indisponible") : sinon);
  };

  /* ---------- L'écran ---------- */
  function moiHtml(p) {
    const u = root.titanShell.user(), e = S.etat(), porte = nomTitre(e.porte);
    const titre = !guest() && e.porte && (porte || gagnes().length)
      ? `<button type="button" class="pf-porte" data-titre aria-haspopup="dialog"${porte ? ` aria-label="${esc(T("porte", { titre: porte }))}"` : ""}${S.occupe("porte") ? " disabled" : ""}><span>${ecrire(porte ? T("titreCourt", { titre: porte }) : T("porterTitre"))}</span>${icone("chevronDown")}</button>` : "";
    const pionnier = e.pionnier?.cohort ? `<p class="t-secondaire" data-pionnier>${ecrire(T("pionnier", { cohorte: e.pionnier.cohort }))}</p>` : "";
    return `<section class="pf-moi" aria-label="${esc(T("moi"))}">${portrait(u.avatar, u.frame, 104, guest() ? null : u.id)}
      <div><h2 class="t-titre">${ecrire(guest() ? T("sansCompte") : root.state.user.name || T("nomVide"))}</h2>${guest() ? `<p class="t-secondaire">${ecrire(T("surAppareil"))}</p>` : `${titre}${pionnier}`}</div></section>`;
  }
  const niveauLigne = (p) => `<button type="button" class="lig pf-niveau" data-niveau aria-haspopup="dialog"><span aria-hidden="true">${root.TitanCrest?.grade(root.TitanCrest.rankIdOf(p.level), 52) || ""}</span><span class="c"><span class="t-ligne">${ecrire(nomNiveau(p))}</span>${p.guest || p.confirmed ? UI.barre({ valeur: p.xp, max: p.next, nom: T("vers", { n: p.level + 1 }) }) : ""}</span>${icone("chevron", "fin")}</button>`;

  /* ---------- Ses séances en images : js/app/profil-seances.js et ce qu'il lit, après l'écran ---------- */
  const IMAGES = { TitanMoment: "/js/app/moment.js?v=400", TitanProgres: "/js/app/progres.js?v=1", TitanFiche: "/js/app/fiche.js?v=1", TitanImage: "/js/core/image-seance.js?v=1", TitanPublication: "/js/app/publication.js?v=1", TitanProfilSeances: "/js/app/profil-seances.js?v=1" };
  const G = () => root.TitanProfilSeances;
  let images = null;
  const chargerImages = () => { images ||= Promise.all([root.TitanNouvelle.charger(IMAGES), root.TitanNouvelle.style("/css/titan/publication.css?v=1")]).then(() => plusTard(), () => { images = null; }); };
  const couvertureHtml = () => (G() ? G().couverture(logs()) : `<div class="pf-couv" data-couverture="attente"></div>`);
  /** La place des cases est gardée dès la première image : rien ne descend quand elles arrivent. */
  const attendJournal = () => !logs().length && !guest() && !root.titanCloudHistoryLoadedAt && !panne && navigator.onLine;
  const tuilesHtml = () => { const n = attendJournal() ? 12 : Math.min(12, P().activeLogs(logs()).length); return !n ? "" : G() && logs().length ? G().html(logs()) : `<section class="pf-tuiles" aria-hidden="true"><ul>${"<li><span></span></li>".repeat(n)}</ul></section>`; };
  const preparerImages = () => { const el = /** @type {HTMLElement | null} */ (zone.querySelector(".pf-couv")); if (el && G()) void G().preparer({ logs: logs(), el, encore: () => zone.isConnected && !vue(), dire: plusTard }); };

  const EXEMPLE = [30, 55, 0, 70, 45, 90, 60, 110, 80, 0, 95, 130];
  const mois = (d) => d.toLocaleDateString("fr-FR", { month: "short" });
  /** Trois mois sous la crête, assez loin l'un de l'autre pour se lire. */
  const reperes = (debuts) => { const m = debuts.flatMap((d, index) => (index && debuts[index - 1].getMonth() !== d.getMonth() ? [{ index, texte: mois(d) }] : [])); return [1, 5, 9].flatMap((k) => (m[k] ? [m[k]] : [])); };
  /** Les trois chiffres de l'année : leur valeur, puis leur nom. */
  const temps = (minutes) => (minutes ? F().duration(minutes) : "0 min");
  const chiffres = (a) => [
    ["seances", F().number(a.seances), T("seances", { n: a.seances })],
    ["temps", temps(a.total), T("heures")],
    ["semaines", F().number(a.actives), T("actives", { n: a.actives })]];
  function anneeHtml() {
    const tete = (lien) => `<header><h2 class="t-section" id="pf-annee">${ecrire(T("annee"))}</h2>${lien ? `<a class="pf-lien" href="/stats">${ecrire(T("anneeVoir"))}</a>` : ""}</header>`;
    const cadre = (corps, lien = false, occupe = false) => `<section class="pf-sec" data-annee aria-labelledby="pf-annee"${occupe ? ' aria-busy="true"' : ""}>${tete(lien)}${corps}</section>`;
    if (!logs().length && !guest() && !root.titanCloudHistoryLoadedAt) {
      return panne || !navigator.onLine
        ? cadre(`<p class="t-texte" role="status">${ecrire(T("anneeErreur"))}</p>${bouton({ libelle: texte("commun.reessayer"), genre: "second", petit: true, attrs: { "data-recharger": true } })}`)
        : cadre(UI.squelette({ forme: "graphique" }), false, true);
    }
    const a = annee(logs());
    if (!a.seances) return cadre(UI.vide({ image: `<p class="t-legende">${ecrire(T("exemple"))}</p>${UI.crete({ nom: T("exemple"), minutes: EXEMPLE, tableau: false })}`, phrase: T("anneeVide"), bouton: { libelle: T("noter"), seance: true, icone: "plus", href: "/training" } }), logs().length > 0);
    const c = root.TitanHistoryWindow?.describe?.(root.titanHistoryCoverageOf?.(root.state?.user?.id || ""), { online: navigator.onLine, loading: root.titanHistoryLoading === true });
    const partielle = c && c.state !== "complete" ? `<p class="t-secondaire" data-coverage="${esc(c.state)}">${ecrire(texte("progres.partielle"))}</p>` : "";
    return cadre(`${partielle}${UI.crete({ nom: T("anneeNom"), minutes: a.minutes, libelles: a.debuts.map((d) => T("semaineDu", { jour: d.toLocaleDateString("fr-FR", { day: "numeric", month: "long" }) })), reperes: reperes(a.debuts), format: (m) => (m ? F().duration(m) : "0 min"), tableau: false })}`, true);
  }

  /** L'année en trois chiffres, sous le nom. */
  function chiffresHtml() {
    const a = annee(logs());
    if (attendJournal()) return `<ul class="pf-chiffres attend" aria-hidden="true">${chiffres(a).map(([, v, nom]) => `<li>${UI.chiffre({ valeur: v })} <span class="t-secondaire">${ecrire(nom)}</span></li>`).join("")}</ul>`;
    return a.seances ? `<ul class="pf-chiffres" aria-label="${esc(T("anneeImage"))}">${chiffres(a).map(([id, v, nom]) => `<li data-chiffre="${id}">${UI.chiffre({ valeur: v })} <span class="t-secondaire">${ecrire(nom)}</span></li>`).join("")}</ul>` : "";
  }

  const { insigne, medaille, trio, portrait } = root.TitanCarteAthlete;
  function vitrineHtml() {
    const e = S.etat();
    if (guest()) return "";
    const cadre = (corps, action = "") => `<section class="pf-sec" data-vitrine aria-labelledby="pf-vitrine"><header><h2 class="t-section" id="pf-vitrine">${ecrire(T("vitrine"))}</h2>${action ? `<button type="button" class="pf-lien" data-vitrine-choisir aria-haspopup="dialog">${ecrire(T(action))}</button>` : ""}</header>${corps}</section>`;
    if (e.vitrineEnPanne) return cadre(`<p class="t-texte" role="status">${ecrire(T("vitrinePanne"))}</p>${bouton({ libelle: texte("commun.reessayer"), genre: "second", petit: true, attrs: { "data-vitrine-relire": true } })}`);
    if (!e.vitrine) return e.lu || !navigator.onLine ? "" : cadre(`<div class="pf-trio" aria-busy="true">${"<div class=\"bloc sq-bloc\"></div>".repeat(3)}</div>`);
    const choisis = trio(e.vitrine);
    if (choisis) return cadre(choisis, "vitrineModifier");
    return gagnes().length ? cadre(`<p class="t-secondaire">${ecrire(T("vitrineVide"))}</p>`, "vitrineChoisir")
      : cadre(`<p class="t-secondaire">${ecrire(T("vitrineAucun"))}</p>`, enduranceHtml() ? "vitrineChoisir" : "");
  }

  function rangeesHtml() {
    const s = aventure(), carte = S.etat().carte, coach = root.titanShellNav?.estCoach?.(root.state?.user) === true;
    // Cet appareil a lu qu'il n'y a pas de coach (js/app/coach-memoire.js) : la ligne propose d'en inviter un. Sans lecture, elle garde son nom.
    const sansCoach = root.TitanCoachMemoire?.lire(root.state?.user?.id)?.coachs.length === 0;
    const ligne = (id, dessin, titre, href, valeur = "") => rangee({ visuel: icone(dessin), titre, complement: valeur, href, attrs: { "data-rangee": id } });
    const credits = s && Number.isFinite(Number(s.credits)) ? T(root.titanFlags?.enabled?.("screens.village", false) === true ? "pieces" : "credits", { n: Number(s.credits) }).replace(/^-?\d+/, F().number(Number(s.credits))) : "";
    const lignes = guest() ? [ligne("personnaliser", "sparkle", T("personnaliser"), "/boutique")]
      : [ligne("coach", "shield", T(sansCoach ? "inviterCoach" : "coach"), "/coaching"), ...(coach ? [ligne("espace-coach", "group", T("espaceCoach"), "/coaching?vue=coach")] : []),
        ligne("personnaliser", "sparkle", T("personnaliser"), "/boutique", credits),
        ...(S.etat().carteAbsente ? [] : [ligne("public", "eye", T("carte"), "#public", carte ? T(carte.enabled ? "carteActive" : "carteInactive") : "")]),
        ligne("titan-plus", "star", T("plus"), "#titan-plus", s?.plus === true ? T("plusActif") : "")];
    if (soin?.propose()) lignes.push(rangee({ visuel: icone("pansement"), titre: root.TitanUI.texte("convalescence.rangee"), complement: soin.depuis() ? root.TitanUI.texte("convalescence.auRepos") : "", action: true, attrs: { "data-rangee": "blessure", "data-cv-ouvrir": true, "aria-haspopup": "dialog" } }));
    return `<nav class="pf-rangees" aria-label="${esc(T("titre"))}">${lignes.join("")}</nav>`;
  }
  const compteHtml = () => (guest() ? `<div class="duo pf-compte">${bouton({ libelle: T("creer"), href: "/login?mode=signup&next=%2Fprofile", attrs: { "data-rangee": "creer" } })}${bouton({ libelle: T("connexion"), genre: "second", href: "/login?next=%2Fprofile", attrs: { "data-rangee": "connexion" } })}</div>` : "");
  /** F23 : le personnage, en haut. Son écran se charge après le Profil, drapeau ouvert seulement ; sans lui, la page reste comme avant. */
  let perso = null;
  function personnageHtml() {
    if (!perso || root.titanFlags?.enabled?.("screens.personnage", false) !== true) { void root.titanPersonnage?.().then((v) => { if (v && !perso) { perso = v; plusTard(); } }); return ""; }
    return perso.profil(root.state.user.id, logs());
  }
  /** Lot K : « Une blessure ? », tout en bas ; pendant la convalescence, le personnage plâtré et « Je reprends », en haut. */
  let soin = null;
  const demanderSoin = () => void root.titanConvalescence?.().then((c) => { if (c && !soin) { soin = c; plusTard(); } });
  function soinHtml() {
    if (!soin) { demanderSoin(); return ""; }
    return soin.ligneHtml();
  }
  /** À gauche d'un ordinateur, ce qui se regarde ; à droite, ce qui s'ouvre. Au téléphone, l'un après l'autre. */
  const profilHtml = () => { const p = D().progression(); return `${couvertureHtml()}${moiHtml(p)}<div class="pf-vu">${chiffresHtml()}${tuilesHtml()}${anneeHtml()}</div><div class="pf-ouvre">${compteHtml()}${soinHtml()}${personnageHtml()}${niveauLigne(p)}${vitrineHtml()}${rangeesHtml()}</div>`; };

  /* ---------- Redessiner sans rien déplacer ----------
     Le Profil se redessine à chaque nouvelle du compte, une dizaine de fois pendant qu'il se charge. Seul ce qui diffère change : un
     lien qu'on lit, qu'on touche ou qui a le curseur reste le même nœud. Une case dont l'état ne suit plus la page est remise. */
  const CASE = "input, select, textarea";
  function derive(el) {
    if (el.nodeType !== 1) return false;
    return (el.matches(CASE) ? [el] : [...el.querySelectorAll(CASE)]).some((c) => (c.type === "checkbox" || c.type === "radio" ? c.checked !== c.defaultChecked : c.type !== "range" && c.value !== c.defaultValue));
  }
  function memeBoite(a, b) {
    if (a.nodeType !== 1 || b.nodeType !== 1 || a.tagName !== b.tagName || a.matches(CASE) || a.attributes.length !== b.attributes.length) return false;
    return [...a.attributes].every(({ name, value }) => b.getAttribute(name) === value);
  }
  function rapiecer(la, neuf) {
    const avant = [...la.childNodes], apres = [...neuf.childNodes];
    if (avant.length !== apres.length) return la.replaceChildren(...apres);
    avant.forEach((n, i) => {
      const voulu = apres[i];
      if (n.isEqualNode(voulu) && !derive(n)) return;
      if (n.nodeType === 3 && voulu.nodeType === 3) { n.nodeValue = voulu.nodeValue; return; }
      if (memeBoite(n, voulu)) return rapiecer(n, voulu);
      n.replaceWith(voulu);
    });
  }
  /** Où est le curseur : l'élément, ses attributs stables, son rang parmi ses semblables. De quoi le retrouver, ou renoncer. */
  function place(dans, el) {
    const stables = [...el.attributes].filter((a) => a.name.startsWith("data-") || ["id", "href", "name", "type", "role"].includes(a.name));
    const motif = el.tagName.toLowerCase() + stables.map((a) => `[${a.name}="${CSS.escape(a.value)}"]`).join("");
    const rang = [...dans.querySelectorAll(motif)].indexOf(el);
    return rang < 0 ? null : { motif, rang };
  }
  /** Pose du HTML dans une zone ; le curseur reste sur la même commande. */
  function poser(dans, html) {
    const actif = document.activeElement, garde = actif && dans.contains(actif) ? place(dans, actif) : null;
    const t = document.createElement("template");
    t.innerHTML = html;
    rapiecer(dans, t.content);
    if (garde && document.activeElement === document.body) dans.querySelectorAll(garde.motif)[garde.rang]?.focus({ preventScroll: true });
  }

  /* ---------- L'en-tête et les vues ---------- */
  const vue = () => { const v = !guest() || location.hash === "#titan-plus" ? VUES[location.hash]?.() : null; return v || null; };
  let enTete = null, outilsDits = "";
  function tete(v) {
    const h = page.querySelector("header"), outils = h.querySelector("[data-outils]");
    const cle = v ? v.id : "";
    const partage = v ? v.outils?.() || "" : root.TitanCard && annee(logs()).seances ? UI.boutonIcone({ icone: "share", nom: T("partager"), attrs: { "data-partager": true, "aria-haspopup": "dialog" } }) : "";
    if (outilsDits !== partage) { outils.innerHTML = partage; outilsDits = partage; }
    if (enTete === cle) return;
    enTete = cle;
    h.querySelector("h1").textContent = v ? v.titre() : T("titre");
    document.title = `${v ? `${v.titre()}, ` : ""}${T("titre")} — TITAN`;
    const retour = h.querySelector("[data-retour]");
    retour.setAttribute("href", v ? "/profile" : "/aujourdhui");
    retour.classList.toggle("coq-etroit", !v);
    page.dataset.vue = cle;
    document.body.toggleAttribute("data-fille", Boolean(v));
  }
  let dessine = null;
  function rendre() {
    if (!zone || !root.state?.user || root.titanAccountTransition?.active) return;
    const v = vue(), cle = v ? v.id : "";
    tete(v);
    if (dessine !== cle) { zone.replaceChildren(); }
    poser(zone, v ? v.html() : profilHtml());
    zone.setAttribute("aria-busy", "false");
    if (!v) { if (G()) preparerImages(); else if (logs().length || guest() || root.titanCloudHistoryLoadedAt) chargerImages(); }
    if (dessine !== cle) { dessine = cle; v?.ouvrir?.(); }
    feuille?.dessiner();
  }
  /** Change de vue dans la page. Le retour ramène au Profil, à la même place. */
  function aller(ancre) {
    if (location.hash === ancre) return;
    UI.surLaPage(() => { history.pushState({ etape: ancre }, "", ancre || "/profile"); changeVue(true); });
  }
  function changeVue(haut) {
    rendre();
    ouvrirAdresse();
    if (!haut) return;
    root.scrollTo(0, 0);
    if (document.activeElement === document.body) { const h1 = page.querySelector("h1"); h1.tabIndex = -1; h1.focus({ preventScroll: true }); }
  }

  /* ---------- Les feuilles du Profil ---------- */
  /** La feuille ouverte, redessinée quand ce qu'elle montre change. */
  let feuille = null;
  function ouvrirFeuille(titre, contenu, { pied = "", toucher = null, changer = null } = {}) {
    const corps = document.createElement("div"), ferme = document.activeElement;
    corps.className = "pf-corps";
    corps.innerHTML = contenu();
    const d = UI.feuille({ titre, contenu: corps, pied, surFermeture: () => { if (feuille?.d === d) feuille = null; if (document.activeElement === document.body && ferme?.isConnected) ferme.focus({ preventScroll: true }); } });
    feuille = { d, dessiner: () => poser(corps, contenu()) };
    if (toucher) d.addEventListener("click", toucher);
    if (changer) d.addEventListener("change", changer);
    return d;
  }

  /** Le niveau : où j'en suis, le grade qui vient, puis un niveau pour chaque sport. */
  function niveauHtml() {
    const p = D().progression(), n = (x) => F().number(x), depuis = !guest() && root.state.user.created_at ? new Date(root.state.user.created_at) : null;
    const avancee = p.guest || p.confirmed
      ? `<p class="t-ligne">${ecrire(T("encoreXp", { xp: n(Math.max(0, p.next - p.xp)), n: p.level + 1 }))}</p>${UI.barre({ valeur: p.xp, max: p.next, nom: T("vers", { n: p.level + 1 }) })}<p class="t-secondaire">${ecrire(T("surXp", { xp: n(p.xp), total: n(p.next) }))}</p>`
      : `<p class="t-secondaire">${ecrire(T("niveauAttente"))}</p>`;
    const sports = P().mastery(logs());
    const liste = sports.length ? `<ul>${sports.map((m) => `<li class="lig pf-sport" data-sport="${esc(m.sport)}">${UI.sport({ icone: SP().iconOf(m.sport), famille: m.family })}<div class="c"><span class="t-ligne">${ecrire(m.label)}</span><span class="t-secondaire">${ecrire(T("pratique", { duree: F().duration(m.minutes), semaines: T("semaines", { n: m.weeks }) }))}</span>${UI.barre({ valeur: Math.round(m.progress * 100), max: 100, nom: T(m.next ? "sportVers" : "sportMax", { sport: m.label, n: m.level + 1 }) })}</div><span class="d t-ligne">${ecrire(T("sport", { n: m.level }))}</span></li>`).join("")}</ul>
      <section><h3 class="t-section">${ecrire(T("paliers"))}</h3><p class="t-secondaire">${ecrire(T("paliersAide"))}</p><table class="valeurs pf-paliers"><thead><tr>${["niveau", "heures", "semaines"].map((c) => `<th scope="col">${ecrire(T(`colonnes.${c}`))}</th>`).join("")}</tr></thead><tbody>${P().MASTERY.slice(1).map((m) => `<tr><th scope="row">${m.level}</th><td>${m.hours} h</td><td>${m.weeks}</td></tr>`).join("")}</tbody></table></section>`
      : `<p class="t-secondaire">${ecrire(T("parSportVide"))}</p>`;
    return `<section class="pf-avancee">${avancee}<p class="t-texte">${ecrire(p.nextRank ? T("gradeSuivant", { grade: p.nextRank.name, n: p.nextRank.level }) : T("gradeDernier"))}</p>${depuis && Number.isFinite(depuis.getTime()) ? `<p class="t-secondaire">${ecrire(T("membre", { mois: depuis.toLocaleDateString("fr-FR", { month: "long", year: "numeric" }) }))}</p>` : ""}</section>
      <section><h3 class="t-section">${ecrire(T("parSport"))}</h3>${liste}</section>`;
  }
  const ouvrirNiveau = () => ouvrirFeuille(nomNiveau(D().progression()), niveauHtml);

  /** Porter un titre gagné, ou n'en porter aucun. Le serveur vérifie qu'il est gagné. */
  async function choisirTitre() {
    const contexte = S.contexte(), actuel = S.etat().porte?.key || "";
    const options = [{ id: "", libelle: T("sansTitre") }, ...gagnes().map((x) => { const i = insigne(x); return { id: x.key, libelle: i.nom || x.label, visuel: medaille(i), note: "" }; })];
    const choix = await UI.choisir({ titre: T("titres"), options, actif: actuel });
    if (choix === null || choix === actuel || !S.encore(contexte)) return;
    if (!navigator.onLine) return dire(T("reseau"));
    try {
      if (await S.porter(choix || null)) dire(choix ? T("titreMis", { titre: nomTitre(S.etat().porte) || "" }) : T("titreRetire"));
    } catch (e) { refus(e); }
    /** @type {HTMLElement | null} */ (zone.querySelector("[data-titre]"))?.focus({ preventScroll: true });
  }

  /* Les longues sorties : des souvenirs, sans XP ni crédits. */
  function enduranceHtml() {
    const h = root.TitanEndurance?.highlights(logs());
    if (!h || !h.earned.length) return "";
    return `<section data-endurance><h3 class="t-section">${ecrire(T("endurance"))}</h3>${h.earned.map((e) => rangee({ visuel: medaille({ dessin: root.TitanInsignes.cle(e.key) }), titre: e.label, attrs: { "data-exploit": e.key } })).join("")}${h.next.length ? `<p class="t-secondaire">${ecrire(T("enduranceSuite", { nom: h.next[0].label }))}</p>` : ""}${root.TitanCard ? bouton({ libelle: T("enduranceImage"), genre: "second", icone: "share", attrs: { "data-exploit-image": true } }) : ""}</section>`;
  }
  function vitrineFeuilleHtml() {
    const e = S.etat(), pris = new Set((e.vitrine || []).map((x) => x.key)), liste = gagnes();
    const lignes = liste.map((x) => { const i = insigne(x); return UI.interrupteur({ visuel: medaille(i), libelle: i.nom || x.label, detail: x.detail?.split(" · ")[0] || "", coche: pris.has(x.key), inactif: S.occupe("vitrine") || (pris.size >= 3 && !pris.has(x.key)), attrs: { "data-vitrine-cle": x.key } }); }).join("");
    return `${lignes ? `<p class="t-secondaire">${ecrire(T("vitrineAide"))}</p><div>${lignes}</div>` : `<p class="t-texte">${ecrire(T("vitrineAucun"))}</p>${bouton({ libelle: T("aventure"), genre: "second", href: "/adventure" })}`}${enduranceHtml()}`;
  }
  const ouvrirVitrine = () => ouvrirFeuille(T("vitrine"), vitrineFeuilleHtml, {
    toucher: (e) => { if (e.target.closest?.("[data-exploit-image]")) imageExploit(); },
    changer: async (e) => {
      const cle = e.target.dataset?.vitrineCle;
      if (!cle) return;
      try {
        if (!navigator.onLine) dire(T("reseau")); else await S.vitrine(cle);
      } catch (erreur) { refus(erreur, T("vitrineErreur")); }
      rendre();
    },
  });

  /* ---------- Les images à partager ---------- */
  const image = (o) => root.TitanCard.open({ name: root.TitanCard.userName(), ...o }).catch(() => dire(T("imageRatee")));
  function imageAnnee() {
    const a = annee(logs()), [seances, temps, semaines] = chiffres(a);
    image({ kind: "year", eyebrow: T("anneeImage"), title: T("annee"), minutes: a.minutes, filename: "titan-annee",
      stats: [seances, temps, semaines].map(([, v, nom]) => [nom.charAt(0).toLocaleUpperCase("fr-FR") + nom.slice(1), v]) });
  }
  function imageExploit() {
    const h = root.TitanEndurance?.highlights(logs()), beau = h?.earned?.[0];
    if (!beau) return;
    image({ kind: "record", eyebrow: T("enduranceImageTitre"), title: T(`enduranceImageNoms.${beau.family}`), value: beau.label, insigne: root.TitanInsignes.cle(beau.key), detail: h.bests.distanceKm > 0 ? T("plusLongue", { distance: F().distance(h.bests.distanceKm) }) : "", filename: "titan-exploit" });
  }

  /* ---------- Toucher ---------- */
  function toucher(e) {
    const b = e.target instanceof Element ? e.target.closest("a, button") : null;
    if (!(b instanceof HTMLElement) || !page.contains(b)) return;
    const simple = !(e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey), d = b.dataset;
    if (b instanceof HTMLAnchorElement) {
      const ancre = b.getAttribute("href");
      if (simple && VUES[ancre]) { e.preventDefault(); aller(ancre); }
      else if (simple && "retour" in d && vue()) {
        e.preventDefault();
        if (history.state?.etape) UI.reculer();
        else { history.replaceState(null, "", "/profile"); changeVue(true); }
      }
      return;
    }
    if (perso?.toucherProfil(e, root.state?.user?.id, logs(), rendre)) return;
    if ("titre" in d) void choisirTitre();
    else if ("niveau" in d) ouvrirNiveau();
    else if ("vitrineChoisir" in d) ouvrirVitrine();
    else if ("partager" in d) imageAnnee();
    else if ("vitrineRelire" in d) void S.relire();
    else if ("recharger" in d) location.reload();
    else vue()?.toucher?.(b, e);
  }

  /** #maitrise, dans un lien déjà partagé, ouvre le niveau par sport. Les autres anciennes ancres : profil-adresses.js. */
  function ouvrirAdresse() {
    if (location.hash !== "#maitrise") return;
    history.replaceState(history.state, "", "/profile");
    ouvrirNiveau();
  }

  /* ---------- Départ ---------- */
  let parti = false;
  function partir() {
    page = document.getElementById("contenu"); zone = document.getElementById("profil");
    if (!zone || !root.state?.user || !SP()) return;
    if (!parti) {
      parti = true;
      SP().ensure();
      page.addEventListener("click", toucher);
      zone.addEventListener("change", (e) => vue()?.changer?.(e));
      zone.addEventListener("titan:choix", (e) => { perso?.choisirDate(e, rendre); });
      A()?.refresh?.();
      rendre();
      ouvrirAdresse();
    } else rendre();
    // Un appareil neuf ne sait pas si la personne accompagne des sportifs : une lecture, une seule fois, après les autres (coach-memoire.js).
    void Promise.resolve(S.lire()).then(() => root.TitanCoachMemoire?.apprendre()).then((su) => { if (su) plusTard(); });
  }
  let prevu = false;
  const plusTard = () => { if (prevu) return; prevu = true; requestAnimationFrame(() => { prevu = false; partir(); }); };
  /** Entre deux comptes, rien de l'ancien ne reste : ni feuille, ni chiffre, ni réponse en retard. */
  function effacer() {
    panne = false;
    for (const d of [...document.querySelectorAll("dialog[open]")].reverse()) /** @type {HTMLDialogElement} */ (d).close();
    if (!zone) return;
    zone.innerHTML = UI.ouverture(zone);
    zone.setAttribute("aria-busy", "true");
    dessine = null;
  }
  root.addEventListener("titan:account-changing", effacer);
  for (const ev of ["titan:account-changed", "titan:adventure-updated", "titan:pending-changed", "titan:profil-serveur", "titan:flags-updated", "titan:convalescence", "titan:journal-attente", "online", "offline"]) root.addEventListener(ev, plusTard);
  root.addEventListener("titan:history-updated", () => { panne = false; plusTard(); });
  root.addEventListener("titan:history-error", () => { panne = true; plusTard(); });
  root.addEventListener("popstate", () => { if (parti) changeVue(false); });
  root.addEventListener("hashchange", () => { if (parti) changeVue(false); });
  root.TitanProfil = { rendre, dire, refus, aventure, annee: () => annee(logs()) };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => setTimeout(partir, 0)); else setTimeout(partir, 0);
})(typeof window === "undefined" ? globalThis : window);
