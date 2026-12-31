/* TITAN · Le laboratoire de performances (mission N7, écrans HUMAN DESIGN III). Une question à la fois : sa réponse, sur combien de séances
   elle repose, ce qui peut la fausser. Un écran par sport, une page par analyse, un éditeur simple. Il se charge à la demande depuis
   js/app/statistiques.js, qui garde le compte, l'attente des séances et le moment de redessiner. Les nombres viennent de
   js/core/laboratoire.js, les mots de js/core/laboratoire-mots.js, la lecture et la garde de js/app/laboratoire-donnees.js. */
(function (root) {
  "use strict";
  const UI = root.TitanUI, V = root.TitanProgres, M = root.TitanLaboMots, DO = root.TitanLaboDonnees, L = root.TitanLaboratoire, R = L.disposition;
  const { esc, ecrire, texte } = UI;
  const T = (cle, v) => texte(`laboratoire.${cle}`, v);
  const S = () => root.TitanSports;
  const PAGE = "/stats?mesure=laboratoire", PLUS = "/profile#titan-plus", UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/, NEUVE = "composer";
  const logs = () => root.state?.history || [], compte = () => String(root.state?.user?.id || "");
  const demande = new URLSearchParams(location.search);

  /** @type {{ sport: string | null, analyse: string, comparer: boolean, options: Record<string, any>, def: any } | null} */
  let vue = null;
  let pour = null, page = null, redessiner = () => {};
  /** La lecture des traces : une seule à la fois. etat : « prepare », « liste », « lit », « rate ». voulue : elle a commencé, une panne ne la fait pas redemander. */
  const RIEN = { cle: "", etat: "", liste: [], n: 0, arret: null, voulue: false };
  let lecture = RIEN;
  const adresse = (sport, analyse = "") => `${PAGE}&sport=${sport || "tous"}${analyse ? `&analyse=${analyse}` : ""}`;

  function commencer() {
    pour = compte();
    lecture.arret?.abort();
    lecture = RIEN;
    const faits = L.sports(logs()), voulu = demande.get("sport"), filtre = V.lireFiltre(compte(), "").sport, analyse = demande.get("analyse") || "";
    const sport = voulu === "tous" ? null : voulu && S().conf(voulu) ? voulu : faits.includes(filtre) ? filtre : faits[0] || null;
    vue = { sport, analyse: Object.prototype.hasOwnProperty.call(L.ANALYSES, analyse) || UUID.test(analyse) || analyse === NEUVE ? analyse : "", comparer: false, options: {}, def: null };
    // L'accord a pu être retiré sur un autre appareil.
    DO.oublierCoeur();
    void DO.accorder();
  }
  const plus = () => DO.plus();
  /** N10 : hors TITAN+, une seule analyse fermée s'essaie, un jour, sur ses propres séances. */
  const essaie = (id) => !plus() && L.ANALYSES[id]?.acces !== "libre" && DO.essai.ouvre(id);
  const ouverte = (id) => plus() || L.ANALYSES[id].acces === "libre" || essaie(id);
  const semaines = () => R.periodeDe(DO.disposition(), vue.sport);
  const contexte = (id, o = {}) => DO.contexte({ sport: vue.sport, semaines: semaines(), pour: id, ...o });
  const compare = (id) => plus() && L.ANALYSES[id]?.comparer === true;
  const calculer = (id, page_ = false) => L.analyser(id, contexte(id, page_ ? { options: vue.options, cycle: vue.options.cycle, comparer: vue.comparer && compare(id) } : {}));

  /* ---------- Les traces ---------- */
  const vivante = (c) => pour === compte() && lecture.cle === c;
  /** Ce qu'une analyse attend des traces. Peu de sorties se lisent toutes seules ; au-delà, la personne choisit le moment. */
  async function preparer(id) {
    if (!L.ANALYSES[id]?.trace || !ouverte(id)) return;
    const ctx = contexte(id, { comparer: vue.comparer && compare(id) });
    const attendues = L.aLire(ctx).length, cle = [compte(), vue.sport, semaines(), ctx.comparer, ctx.sante, logs().length].join("|");
    if (!attendues || lecture.cle === cle) return;
    lecture.arret?.abort();
    const arret = new AbortController(), voulue = lecture.cle === "" && lecture.voulue;
    lecture = { ...RIEN, cle, etat: "prepare", arret, voulue };
    try {
      const liste = await DO.preparer(ctx, arret);
      if (!vivante(cle)) return;
      lecture = { ...lecture, etat: liste.length ? "liste" : "", liste };
      if (liste.length && (voulue || liste.length <= DO.SEULES)) return void lire();
    } catch (e) {
      if (!vivante(cle) || e?.message === "ANNULE") return;
      lecture.etat = e?.message === "INVITE" ? "" : "rate";
    }
    redessiner();
  }
  async function lire() {
    const cle = lecture.cle, arret = new AbortController();
    lecture = { ...lecture, etat: "lit", n: 0, arret, voulue: true };
    redessiner();
    try {
      const { restent } = await DO.lireTraces(lecture.liste, { arret, surUne: (n, total) => {
        if (!vivante(cle)) return arret.abort();
        lecture.n = n;
        const zone = page?.querySelector("[data-lecture]");
        if (zone) zone.innerHTML = avance(n, total);
      } });
      if (!vivante(cle)) return;
      // Arrêtée, la suite attend un toucher. Finie, ce qui n'a pas pu être lu se dit.
      lecture = { ...lecture, etat: !restent.length ? "" : arret.signal.aborted ? "liste" : "rate", liste: restent, voulue: !arret.signal.aborted };
    } catch {
      if (!vivante(cle)) return;
      lecture = { ...lecture, etat: "rate" };
    }
    redessiner();
  }
  const avance = (n, total) => { const nom = T("lecture.encours", { n, total }); return `<p class="t-secondaire">${ecrire(nom)}</p>${UI.barre({ valeur: n, max: total, nom, ton: "espace" })}`; };
  /** Où en est la lecture, et le bouton qui va avec. */
  function etatLecture(id) {
    if (!L.ANALYSES[id]?.trace || !ouverte(id)) return "";
    if (lecture.etat === "lit") return `<div class="lab-lecture"><div data-lecture>${avance(lecture.n, lecture.liste.length)}</div>${bouton("action.arreter", "arreter")}</div>`;
    if (lecture.etat === "prepare") return `<p class="t-secondaire" role="status">${ecrire(T("chargement"))}</p>`;
    if (lecture.etat === "rate") return `<p class="t-secondaire" role="status">${ecrire(T(root.navigator.onLine === false ? "lecture.horsLigne" : "lecture.rate"))}</p>${bouton("reessayer", "relire")}`;
    return lecture.etat === "liste" ? UI.bouton({ libelle: T("action.lire", { n: lecture.liste.length }), genre: "second", attrs: { "data-labo": "lire" } }) : "";
  }

  /* ---------- Les morceaux de l'écran ---------- */
  const bouton = (cle, geste, genre = "second") => UI.bouton({ libelle: T(cle), genre, attrs: { "data-labo": geste } });
  const p = (phrase, classe = "t-secondaire") => (phrase ? `<p class="${classe}">${ecrire(phrase)}</p>` : "");
  const nomCourt = (sport) => (sport ? S().label(sport) : T("tous"));

  /** Trois entrées au plus : tous les sports, le plus pratiqué, et le reste dans une feuille. */
  function sports() {
    const faits = L.sports(logs());
    if (!faits.length) return "";
    // Au téléphone, le sport regardé et le reste derrière un bouton ; à l'ordinateur, quatre sports ont leur place.
    const court = faits.length <= 2 ? faits : [vue.sport || faits[0]], large = faits.length <= 4 ? faits : vue.sport && !faits.slice(0, 4).includes(vue.sport) ? [...faits.slice(0, 3), vue.sport] : faits.slice(0, 4), vus = large.length ? large : court;
    const lien = (s) => `<a href="${esc(adresse(s))}"${s === vue.sport ? ' aria-current="page"' : ""}${s && !court.includes(s) ? " data-large" : ""}>${ecrire(nomCourt(s))}</a>`;
    return `<nav class="seg lab-sports" aria-label="${esc(T("sports"))}">${[...vus, null].map(lien).join("")}${faits.length > court.length ? `<button type="button" data-labo="sports" aria-haspopup="dialog"${faits.length > vus.length ? "" : " data-court"}>${ecrire(T("autres"))}</button>` : ""}</nav>`;
  }
  const puces = (dedans) => `<div class="puces">${dedans}</div>`;
  const pucePeriode = () => UI.filtre({ libelle: T(`periodes.${semaines()}`), choix: true, attrs: { "data-labo": "periode" } });

  /** La question, son dessin, et ce qui les ouvre. Sans dessin, la question reste. */
  function figure(r, { niveau = 2, ouvrir = "" } = {}) {
    const d = M.dire(r), dessin = M.dessiner(r, { niveau, phrase: d.question || titreDe(), legende: d.detail, tableau: false, cycles: reperesCycle(r) });
    const tete = dessin || `<div class="gr"><h${niveau} class="t-section">${ecrire(d.question || titreDe())}</h${niveau}>${p(d.detail)}</div>`;
    return `${tete}${ouvrir ? UI.boutonIcone({ icone: "chevron", nom: T("ouvrir", { nom: M.nomAnalyse(r.id) }), href: ouvrir }) : ""}`;
  }
  const reperesCycle = (r) => (["coeur", "force", "nage"].includes(r.id) ? DO.cycles(new Date()) : []);

  function action(manque) {
    if (!manque?.action) return "";
    if (manque.action === "accord") return bouton("action.accord", "accord");
    if (manque.action === "noter") return UI.bouton({ libelle: T("action.noter"), genre: "second", href: "/seance" });
    if (manque.action === "planning") return UI.bouton({ libelle: T("action.planning"), genre: "second", href: "/planning" });
    return "";
  }
  /** La réponse : un chiffre, une phrase, sa base, ce qui manque et ce qui peut la fausser. */
  function reponse(r, lit = true, suite = "") {
    const d = M.dire(r), lecture_ = lit && !L.SANS_SANTE.includes(d.manque?.cle) ? etatLecture(r.id) : "", vide = r.etat === "rien" || r.etat === "refus";
    return `<div class="lab-rep" data-etat="${esc(r.etat)}">${d.chiffre ? `<p class="t-chiffre lab-chiffre">${ecrire(d.chiffre)}</p>` : ""}${p(d.phrase, vide ? "t-texte" : "t-ligne")}
      ${p([...d.suite, d.base].filter(Boolean).join(" "))}${vide ? "" : p([d.manque?.phrase, d.detailManque].filter(Boolean).join(" "))}${lecture_ || action(d.manque)}
      ${comparaison(d.comparaison)}${p(d.prudence.join(" "), "t-legende")}${suite}</div>`;
  }
  function comparaison(c) {
    if (!c) return "";
    const lignes = c.lignes.length ? `<table class="valeurs"><tbody>${c.lignes.map(([a, b]) => `<tr><th scope="row">${ecrire(a)}</th><td class="n">${ecrire(b)}</td></tr>`).join("")}</tbody></table>` : "";
    return `<section class="lab-contre"><h3 class="t-ligne">${ecrire(T("comparaison.titre"))}</h3>${lignes}${p(c.phrase)}</section>`;
  }
  /** Une analyse complémentaire : sa question, son dessin, sa réponse en une ligne. */
  function autre(r, lit) {
    const { id } = r, d = M.dire(r);
    return `<section class="reponse lab-autre" data-analyse="${id}">${figure(r, { niveau: 3, ouvrir: adresse(vue.sport, id) })}<p class="lab-ligne">${d.chiffre ? `<b class="t-ligne">${ecrire(d.chiffre)}</b> ` : ""}<span class="t-secondaire">${ecrire(d.phrase)}</span></p>${lit ? etatLecture(id) : ""}</section>`;
  }

  const marque = (ferme) => (ferme ? T("plus") : ""), marqueDe = (id) => (essaie(id) ? T("essai.marque") : marque(!ouverte(id)));
  function liste(courante) {
    const d = DO.disposition(), ids = R.ordre(d, vue.sport, { plus: plus() });
    const ligne = (id, nom, ferme) => UI.rangee({ titre: nom, complement: ferme, href: adresse(vue.sport, id), attrs: { "data-une": id, "aria-current": id === courante ? "page" : null } });
    return `<nav class="lab-liste" aria-labelledby="lab-liste-titre"><div class="lab-tete"><h2 class="t-section" id="lab-liste-titre">${ecrire(T("tesAnalyses"))}</h2>${UI.boutonIcone({ icone: "edit", nom: T("rangerTitre"), attrs: { "data-labo": "ranger", "aria-haspopup": "dialog" } })}</div>
      ${ids.map((id) => ligne(id, M.nomAnalyse(id), marqueDe(id))).join("")}${d.compositions.map((c) => ligne(c.id, c.nom, marque(!plus()))).join("")}
      <div class="lab-outils">${UI.rangee({ titre: T("composer.titre"), complement: marque(!plus()), href: adresse(vue.sport, NEUVE), attrs: { "data-une": NEUVE, "aria-current": courante === NEUVE ? "page" : null } })}
      ${UI.rangee({ titre: T("bilan.titre"), detail: T("bilan.detail"), complement: marque(!plus()), action: true, attrs: { "data-labo": "bilan", "aria-haspopup": "dialog" } })}</div></nav>`;
  }

  /* ---------- L'accueil d'un sport ---------- */
  const trois = () => R.trois(DO.disposition(), vue.sport, { plus: plus(), calculer });
  function accueil() {
    const [r, ...autres] = trois(), premiere = r.id, lit = [r, ...autres].find((x) => L.ANALYSES[x.id].trace && !L.SANS_SANTE.includes(x.manque?.cle))?.id;
    if (lit) void preparer(lit);
    return `${sports()}${puces(pucePeriode())}<div class="lab"><section class="reponse lab-fig" data-analyse="${premiere}">${figure(r, { ouvrir: adresse(vue.sport, premiere) })}</section>${reponse(r, lit === premiere)}
      <div class="lab-comp">${autres.map((x) => autre(x, x.id === lit)).join("")}</div>${repere()}${liste(premiere)}</div>`;
  }
  /** F6 : le repère de progrès propre à chaque sport (js/core/repere.js), dans les mots de Progrès. Il dit aussi pourquoi un sport ne se compare pas. */
  function repere() {
    const x = vue.sport ? V.direRepere(L.repere(vue.sport, logs()), vue.sport) : null;
    return x ? `<section class="lab-repere" data-repere><h2 class="t-section">${ecrire(T("repere.titre"))}</h2>${p(x.titre, "t-ligne")}${p(x.detail)}</section>` : "";
  }

  /* ---------- La page d'une analyse ---------- */
  /** Une analyse fermée montre à quoi elle ressemble, sur des séances inventées : rien du compte n'est lu, aucune sortie n'est demandée. */
  const offre = (id, question, detail) => `<section class="reponse lab-fig"><div class="gr"><h2 class="t-section">${ecrire(question)}</h2>${p(detail)}</div>${M.exemple(id, { sport: vue.sport })}</section>
    <div class="lab-rep" data-offre>${p(T("offre.titre"), "t-ligne")}${p(T("offre.rassure"))}${id !== "composer" && DO.essai.possible() ? `${p(T("essai.regle"))}${bouton("essai.bouton", "essayer", "principal")}` : ""}${UI.bouton({ libelle: T("voirPlus"), genre: "second", href: PLUS })}</div>`;
  /** Où en est l'essai : sa fin, ou ce qui le fera commencer. */
  function ditEssai(id) {
    if (!essaie(id)) return "";
    const fin = DO.essai.fin(), F = root.TitanFormat;
    return `<div class="lab-essai" data-essai>${p(fin ? T("essai.encours", { jour: new Date(fin).toLocaleDateString("fr-FR", { day: "numeric", month: "long" }), heure: F.time(new Date(fin)) }) : T("essai.attente"))}${UI.bouton({ libelle: T("voirPlus"), genre: "texte", href: PLUS })}</div>`;
  }
  /** Ce qu'une analyse laisse choisir : son exercice, son échelle, sa séance, son cycle. */
  const choixDe = (r) => M.choix(r, { cycles: r.id === "cycle" ? DO.cycles(new Date()) : [], cycle: vue.options.cycle });
  const puces_ = (genre, liste) => liste.map((c) => UI.filtre({ libelle: c.libelle, actif: c.rempli === true, choix: true, attrs: { "data-labo": `${genre}:${c.id}` } })).join("");
  function base(r) {
    const d = M.dire(r);
    const lignes = d.ecartees.map((e) => [e.nom, root.TitanFormat.number(e.n)]);
    const comparer = L.ANALYSES[r.id].comparer && !plus() ? UI.rangee({ titre: T("comparaison.plus"), href: PLUS }) : "";
    const premiere = R.ordre(DO.disposition(), vue.sport, { plus: plus() })[0] === r.id;
    const repose = [p(M.points(r)), lignes.length ? `<h3 class="t-ligne">${ecrire(d.titreEcartees)}</h3>${V.lignesValeurs(d.titreEcartees, lignes, T("base.raison"))}` : "",
      r.dessin ? UI.rangee({ titre: T("valeurs"), action: true, attrs: { "data-labo": "valeurs", "aria-haspopup": "dialog" } }) : "", V.versListe({ du: r.du, au: root.TitanFormat.dateKey(new Date()), sport: r.id === "charge" ? "" : vue.sport || "", comptees: r.n })].filter(Boolean);
    return `<section class="lab-base">${repose.length ? `<h2 class="t-section">${ecrire(T("base.titre"))}</h2>` : ""}${repose.join("")}
      ${comparer}${premiere || essaie(r.id) ? "" : UI.rangee({ titre: T("premier"), action: true, chevron: false, attrs: { "data-labo": "premier" } })}</section>`;
  }
  function uneAnalyse(id) {
    if (!L.pour(vue.sport).includes(id)) return `${sports()}${UI.vide({ phrase: T("pasIci"), bouton: { libelle: T("titre"), genre: "second", href: adresse(vue.sport) } })}`;
    if (!ouverte(id)) return `${sports()}<div class="lab lab-page">${offre(id, T(`analyses.${id}.question`), T(`analyses.${id}.court`))}${liste(id)}</div>`;
    const r = calculer(id, true);
    if (essaie(id) && r.etat !== "rien" && r.etat !== "refus") DO.essai.constater(id);
    void preparer(id);
    const comparer = compare(id) && (vue.comparer || r.etat !== "rien") ? UI.filtre({ libelle: T("comparer"), actif: vue.comparer, attrs: { "data-labo": "comparer" } }) : "", fixe = id === "rythme" ? "" : pucePeriode();
    return `${sports()}${puces(`${fixe}${puces_("option", choixDe(r))}${comparer}`)}<div class="lab lab-page"><section class="reponse lab-fig" data-analyse="${id}">${figure(r)}</section>${reponse(r, true, ditEssai(id))}${base(r)}${liste(id)}</div>`;
  }

  /* ---------- Composer ---------- */
  const titreDe = () => maComposition()?.nom || M.nomPropose(vue.def);
  const maComposition = () => DO.disposition().compositions.find((c) => c.id === vue.analyse) || null;
  function composer() {
    const c = maComposition();
    if (vue.analyse !== NEUVE && !c) return UI.vide({ phrase: T("reponses.refus.inconnu"), bouton: { libelle: T("titre"), genre: "second", href: adresse(vue.sport) } });
    if (!plus()) return `<div class="lab lab-page">${offre("composer", c?.nom || T("composer.quoi"), T("composer.offre"))}${c ? `<div class="lab-base">${bouton("composer.supprimer", "supprimer")}</div>` : ""}${liste(vue.analyse)}</div>`;
    vue.def ||= c ? structuredClone(c.def) : { x: "temps", y: "duree", filtres: vue.sport ? { sport: vue.sport } : {}, semaines: semaines() };
    const def = vue.def, r = L.composer(def, DO.contexte({ sport: null, semaines: def.semaines })), d = M.dire(r), [y, x, ...filtres] = champs();
    const possible = r.etat !== "refus", change = !c || JSON.stringify(c.def) !== JSON.stringify(def);
    return `<div class="lab-choix">${rangChoix(y)}${rangChoix(x)}</div>
      <p class="t-secondaire lab-seulement">${ecrire(T("composer.filtres"))}</p>${puces(puces_("champ", filtres))}
      <div class="lab lab-page"><section class="reponse lab-fig" data-analyse="composer">${possible ? figure(r) : `<div class="gr"><h2 class="t-section">${ecrire(T("composer.impossible"))}</h2></div>`}</section>${reponse(r)}
      <section class="lab-base">${possible && change ? bouton("composer.garder", "garder", "principal") : ""}${r.dessin ? UI.rangee({ titre: T("valeurs"), action: true, attrs: { "data-labo": "valeurs", "aria-haspopup": "dialog" } }) : ""}
      ${d.ecartees.length ? V.lignesValeurs(d.titreEcartees, d.ecartees.map((e) => [e.nom, root.TitanFormat.number(e.n)]), T("base.raison")) : ""}${c ? bouton("composer.supprimer", "supprimer") : ""}</section>${liste(vue.analyse)}</div>`;
  }
  const rangChoix = (c) => UI.rangee({ titre: c.nom, complement: c.libelle, action: true, attrs: { "data-labo": `champ:${c.id}`, "aria-haspopup": "dialog" } });
  const champs = () => M.champs(vue.def, { sports: L.sports(logs()), terrains: L.terrains(logs()), cycles: DO.cycles(new Date()) });

  /* ---------- Les gestes ---------- */
  const garderReglage = (faire) => { try { DO.changer(faire); return true; } catch (e) { UI.message({ texte: T(e?.message === "TROP_DE_VUES" ? "composer.limite" : "garde.rate") }); return false; } };
  async function choisirPour(titre, options, actif) {
    const de = compte(), choix = await UI.choisir({ titre, options, actif });
    return choix === null || de !== compte() ? null : choix;
  }
  const GESTES = {
    async sports() {
      const faits = L.sports(logs()), choix = await choisirPour(T("choisirSport"), [...faits.map((id) => ({ id, libelle: S().label(id), visuel: UI.sport({ icone: S().iconOf(id), famille: S().familyOf(id) }) })), { id: "tous", libelle: T("tousSports"), visuel: UI.sport({ icone: "layers" }) }], vue.sport || "tous");
      if (choix) UI.quitter(() => location.assign(adresse(choix === "tous" ? null : choix)));
    },
    async periode() {
      const choix = await choisirPour(T("choisirPeriode"), L.PERIODES.map((n) => ({ id: String(n), libelle: T(`periodes.${n}`) })), String(semaines()));
      if (choix && garderReglage((d) => R.choisirPeriode(d, vue.sport, Number(choix)))) redessiner();
    },
    comparer() { vue.comparer = !vue.comparer; redessiner(); },
    lire() { void lire(); },
    arreter() { lecture.arret?.abort(); },
    relire() { lecture = { ...lecture, cle: "", etat: "" }; redessiner(); },
    async accord() { if (await root.TitanAccordsCompte.demanderSante()) redessiner(); },
    essayer() { if (!DO.essai.commencer(vue.analyse)) return UI.message({ texte: T("garde.rate") }); redessiner(); const suite = /** @type {HTMLElement | null} */ (page.querySelector("[data-analyse]")); if (suite) { suite.tabIndex = -1; suite.focus({ preventScroll: true }); } },
    ranger,
    premier() { if (garderReglage((d) => R.placer(d, vue.sport, vue.analyse, "epingler", { plus: plus() }))) { UI.message({ texte: T("epinglee", { nom: M.nomAnalyse(vue.analyse) }) }); redessiner(); } },
    valeurs() {
      const compose = !Object.prototype.hasOwnProperty.call(L.ANALYSES, vue.analyse), r = compose ? L.composer(vue.def, DO.contexte({ sport: null, semaines: vue.def.semaines })) : calculer(vue.analyse, true);
      const nom = compose ? titreDe() : M.nomAnalyse(r.id);
      UI.feuille({ titre: T("valeurs"), contenu: V.lignesValeurs(T("valeursDe", { nom }), M.rangs(r)) });
    },
    garder, supprimer,
    async bilan() {
      try { await root.TitanNouvelle.charger({ TitanPdf: "/js/core/pdf.js?v=1", TitanBilanPdf: "/js/core/bilan-pdf.js?v=1", TitanLaboBilanCommun: "/js/core/laboratoire-bilan.js?v=1", TitanLaboBilan: "/js/app/laboratoire-bilan.js?v=1" }); } catch { return UI.message({ texte: T("rate") }); }
      root.TitanLaboBilan.ouvrir({ sport: vue.sport, ids: plus() ? trois().map((r) => r.id) : [] });
    },
  };

  /** L'ordre des analyses de ce sport. Les trois premières sont à l'écran. */
  function ranger() {
    const contenu = () => `<p class="t-secondaire">${ecrire(T("rangerAide"))}</p>${R.ordre(DO.disposition(), vue.sport, { plus: plus() }).map((id, i, tous) => { const nom = M.nomAnalyse(id);
      return `<div class="vue lab-rang" data-rang="${id}">${UI.rangee({ titre: nom, complement: marqueDe(id) })}${UI.boutonIcone({ icone: "up", nom: T("monter", { nom }), attrs: { "data-monter": id, disabled: i === 0 } })}${UI.boutonIcone({ icone: "down", nom: T("descendre", { nom }), attrs: { "data-descendre": id, disabled: i === tous.length - 1 } })}</div>`; }).join("")}`;
    const d = UI.feuille({ titre: T("rangerTitre"), contenu: `<div data-corps>${contenu()}</div>`, surFermeture: () => redessiner() }), de = compte();
    d.addEventListener("click", (e) => {
      const b = e.target instanceof Element ? e.target.closest("[data-monter], [data-descendre]") : null;
      if (!(b instanceof HTMLElement)) return;
      if (de !== compte()) return d.close();
      const monte = "monter" in b.dataset, id = b.dataset.monter || b.dataset.descendre;
      if (!garderReglage((x) => R.placer(x, vue.sport, id, monte ? "monter" : "descendre", { plus: plus() }))) return;
      d.querySelector("[data-corps]").innerHTML = contenu();
      const la = d.querySelector(`[data-rang="${id}"]`), memes = /** @type {HTMLButtonElement[]} */ ([...la.querySelectorAll("button")]);
      (memes[monte ? 0 : 1].disabled ? memes[monte ? 1 : 0] : memes[monte ? 0 : 1]).focus({ preventScroll: true });
    });
  }

  /** Une étiquette ouvre ses choix, qu'elle règle une analyse ou une composition. */
  const demander = async (c) => (c ? choisirPour(c.titre, c.options.map((o) => ({ ...o, visuel: o.sport ? UI.sport({ icone: S().iconOf(o.sport), famille: S().familyOf(o.sport) }) : undefined })), c.actif) : null);
  async function option(id) {
    const choix = await demander(choixDe(calculer(vue.analyse, true)).find((c) => c.id === id));
    if (choix === null) return;
    vue.options = M.choisir(vue.options, id, choix);
    redessiner();
  }
  async function champ(id) {
    const choix = await demander(champs().find((c) => c.id === id));
    if (choix === null) return;
    vue.def = M.remplir(vue.def, id, choix);
    redessiner();
  }
  function garder() {
    const c = maComposition(), de = compte(), def = structuredClone(vue.def);
    if (!c && DO.disposition().compositions.length >= L.MAX.compositions) return UI.message({ texte: T("composer.limite") });
    const d = UI.feuille({ titre: T("composer.garder"), contenu: `<form novalidate>${UI.champ({ id: "nom-analyse", libelle: T("composer.nom"), valeur: c?.nom || M.nomPropose(def), taille: "texte", clavier: "text", attrs: { maxlength: L.MAX.nom, autocomplete: "off", enterkeyhint: "done" } })}<p class="t-texte" role="alert" data-panne></p>${UI.bouton({ libelle: T("composer.garderCourt"), envoi: true })}</form>` });
    const entree = /** @type {HTMLInputElement} */ (d.querySelector("input"));
    entree.focus(); entree.select();
    d.querySelector("form").addEventListener("submit", (e) => {
      e.preventDefault();
      if (de !== compte()) return d.close();
      if (!entree.value.trim()) { d.querySelector("[data-panne]").textContent = UI.insecables(T("composer.nomErreur")); return entree.focus(); }
      const id = c?.id || root.crypto.randomUUID();
      if (!garderReglage((x) => R.garder(x, { id, nom: entree.value, def }, { quand: Date.now() }))) return;
      vue.analyse = id;
      d.close();
      UI.surLaPage(() => { history.replaceState(history.state, "", adresse(vue.sport, id)); redessiner(); });
      UI.message({ texte: T("composer.gardee") });
    });
  }
  async function supprimer() {
    const c = maComposition();
    if (!c || !(await UI.demander({ titre: T("composer.supprimerTitre", { nom: c.nom }), oui: T("composer.supprimerOui"), danger: true }))) return;
    if (garderReglage((d) => R.oublier(d, c.id))) UI.quitter(() => location.replace(adresse(vue.sport)));
  }

  /* ---------- Le lien avec la page des Statistiques ---------- */
  function html() {
    if (pour !== compte() || !vue) commencer();
    if (!logs().length) return UI.vide({ phrase: T("manque.seance"), bouton: { libelle: T("action.noter"), href: "/seance" } });
    entete();
    return `${V.couverture()}<div data-laboratoire>${!vue.analyse ? accueil() : Object.prototype.hasOwnProperty.call(L.ANALYSES, vue.analyse) ? uneAnalyse(vue.analyse) : composer()}</div>`;
  }
  function entete() {
    const seule = vue.analyse && (Object.prototype.hasOwnProperty.call(L.ANALYSES, vue.analyse) ? M.nomAnalyse(vue.analyse) : maComposition()?.nom || T("composer.titre"));
    V.entete(page, { vue: "laboratoire", titre: seule || T("titre"), retour: seule ? adresse(vue.sport) : "/stats" });
    document.title = T("onglet", { nom: seule || T("titre") });
  }
  /** Branche l'écran une fois. surChangement redessine la page des Statistiques. */
  function brancher(hote, surChangement) {
    page = hote; redessiner = surChangement;
    hote.addEventListener("click", (e) => {
      const b = e.target instanceof Element ? e.target.closest("[data-labo]") : null;
      if (!(b instanceof HTMLElement)) return;
      const [geste, quoi] = b.dataset.labo.split(":"), revenir = () => /** @type {HTMLElement | null} */ (hote.querySelector(`[data-labo="${b.dataset.labo}"]`))?.focus({ preventScroll: true });
      if (geste === "option") void option(quoi).then(revenir);
      else if (geste === "champ") void champ(quoi).then(revenir);
      else void Promise.resolve(GESTES[geste]?.()).then(geste === "periode" ? revenir : undefined);
    });
    for (const ev of ["titan:laboratoire", "titan:accords", "titan:library-updated"]) root.addEventListener(ev, () => redessiner());
    // « La lecture reprendra avec le réseau » : elle reprend. Sans lui, la phrase change.
    root.addEventListener("online", () => { if (lecture.etat === "rate") GESTES.relire(); });
    root.addEventListener("offline", () => { if (lecture.etat === "rate") redessiner(); });
  }

  root.TitanLabo = { html, brancher, adresse };
  if (typeof module !== "undefined") module.exports = root.TitanLabo;
})(window);
