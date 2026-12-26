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
  /** La lecture des traces : une seule à la fois. etat : « prepare », « liste », « lit », « rate ». */
  let lecture = { cle: "", etat: "", liste: [], n: 0, arret: null };
  const adresse = (sport, analyse = "") => `${PAGE}&sport=${sport || "tous"}${analyse ? `&analyse=${analyse}` : ""}`;

  function commencer() {
    pour = compte();
    lecture.arret?.abort();
    lecture = { cle: "", etat: "", liste: [], n: 0, arret: null };
    const faits = L.sports(logs()), voulu = demande.get("sport"), filtre = V.lireFiltre(compte(), "").sport, analyse = demande.get("analyse") || "";
    const sport = voulu === "tous" ? null : voulu && S().conf(voulu) ? voulu : faits.includes(filtre) ? filtre : faits[0] || null;
    vue = { sport, analyse: Object.prototype.hasOwnProperty.call(L.ANALYSES, analyse) || UUID.test(analyse) || analyse === NEUVE ? analyse : "", comparer: false, options: {}, def: null };
    void DO.accorder();
  }
  const plus = () => DO.plus();
  const ouverte = (id) => plus() || L.ANALYSES[id].acces === "libre";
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
    const arret = new AbortController();
    lecture = { cle, etat: "prepare", liste: [], n: 0, arret };
    try {
      const liste = await DO.preparer(ctx, arret);
      if (!vivante(cle)) return;
      lecture = { ...lecture, etat: liste.length ? "liste" : "", liste };
      if (liste.length && liste.length <= DO.SEULES) return void lire();
    } catch (e) {
      if (!vivante(cle) || e?.message === "ANNULE") return;
      lecture.etat = e?.message === "INVITE" ? "" : "rate";
    }
    redessiner();
  }
  async function lire() {
    const cle = lecture.cle, arret = new AbortController();
    lecture = { ...lecture, etat: "lit", n: 0, arret };
    redessiner();
    try {
      await DO.lireTraces(lecture.liste, { arret, surUne: (n, total) => {
        if (!vivante(cle)) return arret.abort();
        lecture.n = n;
        const zone = page?.querySelector("[data-lecture]");
        if (zone) zone.innerHTML = avance(n, total);
      } });
      if (!vivante(cle)) return;
      const reste = lecture.liste.slice(lecture.n);
      lecture = { ...lecture, etat: reste.length ? "liste" : "", liste: reste };
    } catch {
      if (!vivante(cle)) return;
      lecture = { ...lecture, etat: "rate", liste: lecture.liste.slice(lecture.n) };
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
  function reponse(r, lit = true) {
    const d = M.dire(r), lecture_ = lit && d.manque?.action !== "accord" ? etatLecture(r.id) : "", vide = r.etat === "rien" || r.etat === "refus";
    return `<div class="lab-rep" data-etat="${esc(r.etat)}">${d.chiffre ? `<p class="t-chiffre lab-chiffre">${ecrire(d.chiffre)}</p>` : ""}${p(d.phrase, vide ? "t-texte" : "t-ligne")}
      ${p([...d.suite, d.base].filter(Boolean).join(" "))}${vide ? "" : p([d.manque?.phrase, d.detailManque].filter(Boolean).join(" "))}${lecture_ || action(d.manque)}
      ${comparaison(d.comparaison)}${p(d.prudence.join(" "), "t-legende")}</div>`;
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

  const marque = (ferme) => (ferme ? T("plus") : "");
  function liste(courante) {
    const d = DO.disposition(), ids = R.ordre(d, vue.sport, { plus: plus() });
    const ligne = (id, nom, ferme) => UI.rangee({ titre: nom, complement: marque(ferme), href: adresse(vue.sport, id), attrs: { "data-une": id, "aria-current": id === courante ? "page" : null } });
    return `<nav class="lab-liste" aria-labelledby="lab-liste-titre"><div class="lab-tete"><h2 class="t-section" id="lab-liste-titre">${ecrire(T("tesAnalyses"))}</h2>${UI.boutonIcone({ icone: "edit", nom: T("rangerTitre"), attrs: { "data-labo": "ranger", "aria-haspopup": "dialog" } })}</div>
      ${ids.map((id) => ligne(id, M.nomAnalyse(id), !ouverte(id))).join("")}${d.compositions.map((c) => ligne(c.id, c.nom, !plus())).join("")}
      <div class="lab-outils">${UI.rangee({ titre: T("composer.titre"), complement: marque(!plus()), href: adresse(vue.sport, NEUVE), attrs: { "data-une": NEUVE, "aria-current": courante === NEUVE ? "page" : null } })}
      ${UI.rangee({ titre: T("bilan.titre"), detail: T("bilan.detail"), complement: marque(!plus()), action: true, attrs: { "data-labo": "bilan", "aria-haspopup": "dialog" } })}</div></nav>`;
  }

  /* ---------- L'accueil d'un sport ---------- */
  /** La question principale et ses deux voisines. Un ordre choisi est respecté tel quel. Sinon, ce qui a déjà une réponse passe devant,
      puis ce qui attend une lecture ou un accord, puis ce qui n'a rien à dire. Des sorties à lire gardent toujours une place : sans elle, personne
      ne saurait qu'elles ont quelque chose à dire. */
  function trois() {
    const d = DO.disposition(), ids = R.ordre(d, vue.sport, { plus: plus() }).filter(ouverte);
    if (d.sports[vue.sport || "tous"]?.ordre.length) return ids.slice(0, 3).map((id) => calculer(id));
    const rang = (r) => (r.etat !== "rien" ? 0 : ["a_lire", "accord_sante"].includes(r.manque?.cle) ? 1 : 2);
    const tous = ids.map((id, k) => ({ r: calculer(id), k })).sort((a, b) => rang(a.r) - rang(b.r) || a.k - b.k).map((x) => x.r), vues = tous.slice(0, 3), attend = tous.find((r) => r.manque?.cle === "a_lire");
    return attend && !vues.includes(attend) ? [...vues.slice(0, 2), attend] : vues;
  }
  function accueil() {
    const [r, ...autres] = trois(), premiere = r.id, lit = [r, ...autres].find((x) => L.ANALYSES[x.id].trace && x.manque?.cle !== "accord_sante")?.id;
    if (lit) void preparer(lit);
    return `${sports()}${puces(pucePeriode())}<div class="lab"><section class="reponse lab-fig" data-analyse="${premiere}">${figure(r, { ouvrir: adresse(vue.sport, premiere) })}</section>${reponse(r, lit === premiere)}
      <div class="lab-comp">${autres.map((x) => autre(x, x.id === lit)).join("")}</div>${repere()}${liste(premiere)}</div>`;
  }
  /** F6 : le repère de progrès propre à chaque sport prend sa place ici, sous les réponses, dès que js/core/repere.js existe. */
  function repere() {
    const x = vue.sport ? L.repere(vue.sport, logs()) : { etat: "absent" };
    return x.etat === "absent" || !x.phrase ? "" : `<section class="lab-repere" data-repere><h2 class="t-section">${ecrire(T("repere.titre"))}</h2>${p(x.phrase, "t-texte")}</section>`;
  }

  /* ---------- La page d'une analyse ---------- */
  const offre = (question, detail) => `<section class="reponse lab-fig"><div class="gr"><h2 class="t-section">${ecrire(question)}</h2>${p(detail)}</div></section>
    <div class="lab-rep" data-offre>${p(T("offre.titre"), "t-ligne")}${p(T("offre.rassure"))}${UI.bouton({ libelle: T("voirPlus"), genre: "second", href: PLUS })}</div>`;
  /** Ce qu'une analyse laisse choisir : son exercice, son échelle, sa séance, son cycle. */
  function choixDe(r) {
    const d = r.dessin || {}, o = [], puce = (id, libelle) => o.push(UI.filtre({ libelle, choix: true, attrs: { "data-labo": `option:${id}` } }));
    if (r.id === "force" && d.exercices?.length > 1) puce("exercice", d.choix.nom);
    if (r.id === "force" && d.reps?.length > 1) puce("reps", T("options.reps", { n: d.choix.reps }));
    if (r.id === "efforts" && d.mesures?.length > 1) puce("mesure", T(`options.${d.mesure}`));
    if (r.id === "cotations" && d.echelles?.length > 1) puce("echelle", nomEchelle(d.echelle));
    if (r.id === "nage" && d.seancesDetaillees?.length > 1) puce("seance", M.jourDe(d.seancesDetaillees.find((s) => s.id === d.seance).date));
    if (r.id === "cycle") { const liste_ = DO.cycles(new Date()); if (liste_.length > 1) puce("cycle", liste_.find((c) => c.id === vue.options.cycle)?.title || liste_[0].title); if (d.contres?.length > 1) puce("contre", T(`options.contre.${d.contre}`)); }
    return o.join("");
  }
  const nomEchelle = (cle) => cle.split("|").filter(Boolean).join(", ");
  function base(r) {
    const d = M.dire(r);
    const lignes = d.ecartees.map((e) => [e.nom, root.TitanFormat.number(e.n)]);
    const comparer = L.ANALYSES[r.id].comparer && !plus() ? UI.rangee({ titre: T("comparaison.plus"), href: PLUS }) : "";
    const premiere = R.ordre(DO.disposition(), vue.sport, { plus: plus() })[0] === r.id;
    const repose = [p(points(r)), lignes.length ? `<h3 class="t-ligne">${ecrire(T("base.ecartees", { n: d.ecartees.reduce((n, e) => n + e.n, 0) }))}</h3>${V.lignesValeurs(T("base.ecartees", { n: 2 }), lignes, T("base.raison"))}` : "",
      r.dessin ? UI.rangee({ titre: T("valeurs"), action: true, attrs: { "data-labo": "valeurs", "aria-haspopup": "dialog" } }) : "", V.versListe({ du: r.du, au: root.TitanFormat.dateKey(new Date()), sport: r.id === "charge" ? "" : vue.sport || "", comptees: r.n })].filter(Boolean);
    return `<section class="lab-base">${repose.length ? `<h2 class="t-section">${ecrire(T("base.titre"))}</h2>` : ""}${repose.join("")}
      ${comparer}${premiere ? "" : UI.rangee({ titre: T("premier"), action: true, chevron: false, attrs: { "data-labo": "premier" } })}</section>`;
  }
  const points = (r) => { const m = M.modele(r); return m?.forme === "nuage" ? T(m.bande ? "base.points" : "base.pointsSeuls") : m?.forme === "groupes" ? T("base.groupes") : m?.forme === "croise" && r.id !== "sommeil" ? T("base.pointsSeuls") : ""; };
  function uneAnalyse(id) {
    if (!L.pour(vue.sport).includes(id)) return `${sports()}${UI.vide({ phrase: T("pasIci"), bouton: { libelle: T("titre"), genre: "second", href: adresse(vue.sport) } })}`;
    if (!ouverte(id)) return `${sports()}<div class="lab lab-page">${offre(T(`analyses.${id}.question`), T(`analyses.${id}.court`))}${liste(id)}</div>`;
    const r = calculer(id, true);
    void preparer(id);
    const comparer = compare(id) && (vue.comparer || r.etat !== "rien") ? UI.filtre({ libelle: T("comparer"), actif: vue.comparer, attrs: { "data-labo": "comparer" } }) : "", fixe = id === "rythme" ? "" : pucePeriode();
    return `${sports()}${puces(`${fixe}${choixDe(r)}${comparer}`)}<div class="lab lab-page"><section class="reponse lab-fig" data-analyse="${id}">${figure(r)}</section>${reponse(r)}${base(r)}${liste(id)}</div>`;
  }

  /* ---------- Composer ---------- */
  const titreDe = () => { const c = maComposition(); return c?.nom || nomPropose(vue.def); };
  const nomMesure = (x) => (L.MESURES.includes(x) ? T(`composer.mesures.${x}`) : T(`composer.groupes.${x}`));
  const nomPropose = (def) => (def.x === "temps" ? T("composer.nomTemps", { y: nomMesure(def.y) }) : T("composer.nomPropose", { y: nomMesure(def.y), x: V.minuscule(nomMesure(def.x)) }));
  const maComposition = () => DO.disposition().compositions.find((c) => c.id === vue.analyse) || null;
  function composer() {
    const c = maComposition();
    if (vue.analyse !== NEUVE && !c) return UI.vide({ phrase: T("reponses.refus.inconnu"), bouton: { libelle: T("titre"), genre: "second", href: adresse(vue.sport) } });
    if (!plus()) return `<div class="lab lab-page">${offre(c?.nom || T("composer.quoi"), T("composer.offre"))}${c ? `<div class="lab-base">${bouton("composer.supprimer", "supprimer")}</div>` : ""}${liste(vue.analyse)}</div>`;
    vue.def ||= c ? structuredClone(c.def) : { x: "temps", y: "duree", filtres: vue.sport ? { sport: vue.sport } : {}, semaines: semaines() };
    const def = vue.def, f = def.filtres, r = L.composer(def, DO.contexte({ sport: null, semaines: def.semaines })), d = M.dire(r);
    const puce = (id, libelle, actif = false) => UI.filtre({ libelle, actif, choix: true, attrs: { "data-labo": `champ:${id}` } });
    const possible = r.etat !== "refus", change = !c || JSON.stringify(c.def) !== JSON.stringify(def);
    return `<div class="lab-choix">${rangChoix("y", "composer.mesure", nomMesure(def.y))}${rangChoix("x", "composer.selon", nomMesure(def.x))}</div>
      <p class="t-secondaire lab-seulement">${ecrire(T("composer.filtres"))}</p>${puces([puce("sport", f.sport ? nomCourt(f.sport) : T("composer.sport"), Boolean(f.sport)), puce("semaines", T(`periodes.${def.semaines}`)), puce("duree", f.duree ? T(`composer.durees.${f.duree}`) : T("composer.duree"), Boolean(f.duree)),
      ...(terrains().length || f.terrain ? [puce("terrain", f.terrain ? M.accents(f.terrain) : T("composer.terrain"), Boolean(f.terrain))] : []), ...(DO.cycles(new Date()).length ? [puce("cycle", f.cycle ? DO.cycles(new Date()).find((b) => b.id === f.cycle)?.title || T("composer.cycle") : T("composer.cycle"), Boolean(f.cycle))] : []), puce("jour", Number.isInteger(f.jour) ? T(`jours.${f.jour}`) : T("composer.jour"), Number.isInteger(f.jour))].join(""))}
      <div class="lab lab-page"><section class="reponse lab-fig" data-analyse="composer">${possible ? figure(r) : `<div class="gr"><h2 class="t-section">${ecrire(T("composer.impossible"))}</h2></div>`}</section>${reponse(r)}
      <section class="lab-base">${possible && change ? bouton("composer.garder", "garder", "principal") : ""}${r.dessin ? UI.rangee({ titre: T("valeurs"), action: true, attrs: { "data-labo": "valeurs", "aria-haspopup": "dialog" } }) : ""}
      ${d.ecartees.length ? V.lignesValeurs(T("base.ecartees", { n: 2 }), d.ecartees.map((e) => [e.nom, root.TitanFormat.number(e.n)]), T("base.raison")) : ""}${c ? bouton("composer.supprimer", "supprimer") : ""}</section>${liste(vue.analyse)}</div>`;
  }
  const rangChoix = (id, cle, valeur) => UI.rangee({ titre: T(cle), complement: valeur, action: true, attrs: { "data-labo": `champ:${id}`, "aria-haspopup": "dialog" } });
  const terrains = () => [...new Set(logs().map((l) => l.details?.extras?.surface || l.details?.extras?.terrain).filter((x) => typeof x === "string" && x.trim()))].slice(0, 20);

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
      return `<div class="vue lab-rang" data-rang="${id}">${UI.rangee({ titre: nom, complement: marque(!ouverte(id)) })}${UI.boutonIcone({ icone: "up", nom: T("monter", { nom }), attrs: { "data-monter": id, disabled: i === 0 } })}${UI.boutonIcone({ icone: "down", nom: T("descendre", { nom }), attrs: { "data-descendre": id, disabled: i === tous.length - 1 } })}</div>`; }).join("")}`;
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

  async function option(id) {
    const r = calculer(vue.analyse, true), d = r.dessin || {};
    const listes = {
      exercice: () => [T("options.choisirExercice"), d.exercices.map((x) => ({ id: x.cle, libelle: x.nom, note: x.variante || "" })), d.choix.exercice],
      reps: () => [T("options.choisirReps"), d.reps.map((x) => ({ id: String(x.reps), libelle: T("options.reps", { n: x.reps }), note: V.valeur("seances", x.n) })), String(d.choix.reps)],
      mesure: () => [T("options.choisirMesure"), d.mesures.map((x) => ({ id: x, libelle: T(`options.${x}`) })), d.mesure],
      echelle: () => [T("options.choisirEchelle"), d.echelles.map((x) => ({ id: x.cle, libelle: nomEchelle(x.cle), note: V.valeur("seances", x.n) })), d.echelle],
      seance: () => [T("options.choisirSeance"), [...d.seancesDetaillees].reverse().map((x) => ({ id: x.id, libelle: M.jourDe(x.date, { day: "numeric", month: "long", year: "numeric" }) })), d.seance],
      cycle: () => { const l = DO.cycles(new Date()); return [T("options.choisirCycle"), l.map((x) => ({ id: x.id, libelle: x.title, note: T("bilan.du", { du: M.jourDe(`${x.start}T12:00:00`), au: M.jourDe(`${x.end}T12:00:00`) }) })), vue.options.cycle || l[0].id]; },
      contre: () => [T("options.choisirContre"), d.contres.map((x) => ({ id: x, libelle: T(`options.contre.${x}`) })), d.contre],
    };
    const choix = await choisirPour(...listes[id]());
    if (choix === null) return;
    vue.options = { ...vue.options, [id]: id === "reps" ? Number(choix) : choix, ...(id === "exercice" ? { reps: undefined } : {}) };
    redessiner();
  }

  /** Une mesure de la composition. Un croisement impossible reste choisissable : l'écran dit pourquoi il ne dit rien. */
  async function champ(id) {
    const f = vue.def.filtres, tous = (cle) => ({ id: "", libelle: T(`composer.${cle}`) });
    const listes = {
      y: () => [T("composer.quoi"), L.MESURES.filter((m) => m !== "sommeil").map((m) => ({ id: m, libelle: nomMesure(m) })), vue.def.y],
      x: () => [T("composer.contreQuoi"), [...L.REGROUPEMENTS, ...L.MESURES].filter((m) => m !== vue.def.y).map((m) => ({ id: m, libelle: nomMesure(m) })), vue.def.x],
      sport: () => [T("choisirSport"), [tous("sport"), ...L.sports(logs()).map((s) => ({ id: s, libelle: S().label(s), visuel: UI.sport({ icone: S().iconOf(s), famille: S().familyOf(s) }) }))], f.sport || ""],
      semaines: () => [T("choisirPeriode"), L.PERIODES.map((n) => ({ id: String(n), libelle: T(`periodes.${n}`) })), String(vue.def.semaines)],
      duree: () => [T("composer.choisirDuree"), [tous("duree"), ...L.DUREES.map((d) => ({ id: d, libelle: T(`composer.durees.${d}`) }))], f.duree || ""],
      terrain: () => [T("composer.choisirTerrain"), [tous("terrain"), ...terrains().map((t) => ({ id: t, libelle: M.accents(t) }))], f.terrain || ""],
      cycle: () => [T("composer.choisirCycle"), [tous("cycle"), ...DO.cycles(new Date()).map((c) => ({ id: c.id, libelle: c.title }))], f.cycle || ""],
      jour: () => [T("composer.choisirJour"), [tous("jour"), ...[0, 1, 2, 3, 4, 5, 6].map((n) => ({ id: String(n), libelle: T(`jours.${n}`) }))], Number.isInteger(f.jour) ? String(f.jour) : ""],
    };
    const choix = await choisirPour(...listes[id]());
    if (choix === null) return;
    if (id === "x" || id === "y") vue.def[id] = choix;
    else if (id === "semaines") vue.def.semaines = Number(choix);
    else if (choix === "") delete f[id];
    else f[id] = id === "jour" ? Number(choix) : choix;
    redessiner();
  }
  function garder() {
    const c = maComposition(), de = compte(), def = structuredClone(vue.def);
    if (!c && DO.disposition().compositions.length >= L.MAX.compositions) return UI.message({ texte: T("composer.limite") });
    const d = UI.feuille({ titre: T("composer.garder"), contenu: `<form novalidate>${UI.champ({ id: "nom-analyse", libelle: T("composer.nom"), valeur: c?.nom || nomPropose(def), taille: "texte", clavier: "text", attrs: { maxlength: L.MAX.nom, autocomplete: "off", enterkeyhint: "done" } })}<p class="t-texte" role="alert" data-panne></p>${UI.bouton({ libelle: T("composer.garderCourt"), envoi: true })}</form>` });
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
  }

  root.TitanLabo = { html, brancher, adresse };
  if (typeof module !== "undefined") module.exports = root.TitanLabo;
})(window);
