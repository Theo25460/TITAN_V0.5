/* TITAN · « Pierre après pierre » (F15 ; HUMAN DESIGN III, lot L6) : chacun choisit une mesure de son sport, la noter pose une pierre, la même pour tous
   les résultats. Les autres lisent un mot, jamais un chiffre sans accord, personne par personne. L'ordre des gens est celui des prénoms, tous les mots
   ont la même couleur : rien ne désigne quelqu'un. Demandé par js/app/communaute.js quand « screens.cairn » est ouvert ; sur un serveur sans
   titan_cairn_v1, rien ne s'affiche. Les règles sont dans js/core/cairn.js, l'image dans js/core/cairn-image.js, les textes dans js/textes/cairn.js. */
(function (root) {
  "use strict";
  const C = root.TitanCommunaute, G = root.TitanCommune, UI = root.TitanUI, K = root.TitanCairn, S = root.TitanSorties, I = root.TitanCairnImage, Suivi = root.TitanCairnSuivi;
  if (!C || !G || !UI || !K || !S || !I || !Suivi) return;
  const { rpc, faire, gestes, portrait } = C;
  const { esc, ecrire } = UI;
  const { bouton, DIALOGUE } = G;
  const T = (cle, v) => UI.texte(`cairn.${cle}`, v);
  const F = () => root.TitanFormat;
  const IMAGES = "/assets/atlas/cairn/", PAGE = "/social?vue=cairn";

  /* ---------- La lecture, et ce qui part ---------- */
  const lu = G.lire("titan_cairn_v1", (r) => (r && typeof r === "object" && !Array.isArray(r) ? r : {}), { flag: "screens.cairn" });
  const ouverte = () => lu.ouverte();
  const cairn = () => lu.valeur()?.cairn || null;
  const mienne = () => cairn()?.mine || null;
  /** Le nombre de pierres vu avant la dernière réponse : la pierre qui arrive se pose, les autres sont déjà là. */
  let avant = null, pose = 0;
  const recevoir = (vue) => {
    const deja = cairn(), c = vue?.cairn;
    if (!c || deja?.id !== c.id) avant = null;
    else if (c.stones > deja.stones) avant ??= deja.stones; // relue aussitôt après, une pierre en train de se poser finit son geste
    lu.poser(vue); Suivi.retenir(vue);
  };
  /** Ce que le journal sait et que le serveur ignore encore. */
  async function mettreAJour() {
    if (!lu.lue() || !ouverte()) return;
    const neuve = await Suivi.envoyer(lu.valeur());
    if (!neuve || !ouverte()) return;
    recevoir(neuve);
    C.redessinerFeuilles(true); C.dessiner();
  }
  const demander = (force) => lu.demander(force).then((v) => { if (lu.lue()) Suivi.retenir(lu.valeur()); void mettreAJour(); return v; });
  /** Une action rend l'état entier. Un refus relit : l'autre appareil, ou le lendemain, a pu tout changer. */
  const agir = (b, action, p, o = {}) => faire(b, (j) => rpc("titan_cairn_act_v1", { p_action: action, p }, j), { relire: false, ...o }).then(async (r) => {
    if (r.ok) { Suivi.oublier(); recevoir(r.valeur || {}); void mettreAJour(); } else if (!r.ferme && root.navigator.onLine) await lu.demander(true);
    C.redessinerFeuilles(); C.dessiner();
    return r;
  });
  for (const code of ["CAIRN_GONE", "CAIRN_PERSON_GONE", "CAIRN_CLOSED", "CAIRN_INVALID"]) C.messages[code] = T(`refus.${code}`);

  /* ---------- Les mots ---------- */
  const jour = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "long" }).replace(/^1 /, "1er ");
  const mois = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString("fr-FR", { month: "long", year: "numeric" });
  const nomMesure = (m, nom = "") => (m === K.SEANCE ? T("seance") : nom ? UI.texte("progres.repere.avecNom", { nom, mesure: S.minuscule(UI.texte(`progres.repere.mesures.${m}`)) }) : S.minuscule(UI.texte(`progres.repere.mesures.${m}`)));
  /** « Escalade », sans la parenthèse du catalogue : la ligne dit déjà la mesure. */
  const nomSport = (id) => S.sport(id).replace(/ \([^)]*\)$/, "");
  const mesureDite = (p, nom = "") => T("mesure", { sport: nomSport(p.sport), mesure: nomMesure(p.measure, nom) });
  /** Avant sa première note : quoi faire, et quoi écrire dans la séance pour que la mesure s'y lise. */
  const geste = (m) => { const b = K.besoins({ sport: m.sport, mesure: m.measure, exercice: m.exercise }); return [T("geste", { sport: nomSport(m.sport) }), b.length ? T("gesteNoter", { champs: nomExercice(m) || champs(b, m.sport) }) : "", T("gesteTous")].filter(Boolean).join(" "); };
  const minSec = (min) => { const s = Math.round(min * 60); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
  const ALLURES = { "min/km": "/km", "min/100 m": "/100 m", "min/500 m": "/500 m" };
  const uniteDe = (sport, mesure) => (root.TitanRepere.regles(sport).find((r) => r.id === mesure) || {}).unite || "";
  /** « 1:52 /100 m », « 6a », « 82 kg ». */
  function valeur(sport, mesure, v, texte = "") {
    const u = uniteDe(sport, mesure);
    return texte || (u in ALLURES ? `${minSec(v)} ${ALLURES[u]}` : u === "km/h" ? `${F().number(v, 1)} km/h` : F().recordValue(u, v));
  }
  const champs = (ids, sport) => {
    const { progres, accents } = root.TITAN_TEXTES, dits = progres.repere.champs, ecrit = (id) => (root.SPORTS_CONFIG?.[sport]?.extraFields || []).find((f) => f?.id === id)?.label || id;
    return ids.map((id) => dits[`${id}_${sport}`] || dits[id] || S.minuscule(accents[ecrit(id)] || ecrit(id))).join(", ");
  };
  /** L'exercice garde le nom que la personne lui a donné. */
  const nomExercice = (m) => (m?.exercise ? K.mesures(m.sport, root.state?.history || []).find((x) => x.mesure === m.measure && x.exercice === m.exercise)?.nom || m.exercise : "");

  /* ---------- L'image ---------- */
  const enTrop = () => root.matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.dataset.motion === "reduced";
  function imageHtml(n) {
    const p = I.plan(n, I.lumiere());
    if (!p) return "";
    if (enTrop()) avant = null;
    const neuves = avant === null || n <= avant ? 0 : n - avant, src = (f) => `${IMAGES}${f}.webp`;
    if (neuves) { clearTimeout(pose); pose = root.setTimeout(() => { avant = null; }, 1200); } // redessinée ensuite, la même pierre est déjà là
    const morceau = (m) => `<g${neuves && !m.socle && m.pierre > n - neuves ? ' class="arrive"' : ""}><svg x="${m.x}" y="${m.y}" width="${m.l}" height="${m.h}" viewBox="${m.dx} ${m.dy} ${m.l} ${m.h}"><image href="${src(p.planche.fichier)}" width="${p.planche.l}" height="${p.planche.h}"/></svg></g>`;
    return `<div class="ca-vue"><svg viewBox="0 0 ${p.largeur} ${p.hauteur}" preserveAspectRatio="xMidYMax slice" role="img" aria-label="${esc(n ? T("image", { n }) : T("imageVide"))}"><image href="${src(p.fond)}" width="${p.largeur}" height="${p.hauteur}"/>${p.morceaux.map(morceau).join("")}</svg></div>`;
  }

  /* ---------- Les gens ---------- */
  const etat = (p) => (p.resting ? "" : T(`etat.${p.word ? { notee: "notee", egalee: "egalee", amelioree: "amelioree" }[p.word] || "notee" : "choisie"}`));
  function personneHtml(p) {
    const detail = p.resting ? T("auRefuge") : mesureDite(p, p.me ? nomExercice(mienne()) : ""), alerte = !p.me && p.figure ? T("partage", { valeur: valeur(p.sport, p.measure, p.figure.v, p.figure.text) }) : "";
    return `<li>${UI.rangee({ visuel: portrait(G.visage(p)), titre: G.nomDe(p), detail, alerte, complement: etat(p), action: p.me, attrs: p.me ? { "data-geste": "ca-mienne", ...DIALOGUE } : { "data-personne": p.id } })}</li>`;
  }
  const avantHtml = (c) => (c.before?.length ? `<section class="cm-groupe" aria-labelledby="ca-avant"><h2 class="t-section" id="ca-avant">${ecrire(T("avant.titre"))}</h2><div class="cm-liste">${c.before.map((x) => UI.rangee({ visuel: C.icone("cairn"), titre: T("pierres", { n: x.stones }), detail: T("avant.ligne", { mois: mois(x.endsOn) }) })).join("")}</div></section>` : "");

  /* ---------- La page ---------- */
  function pageHtml() {
    // Le serveur ne connaît pas encore le cairn, ou son drapeau vient d'être fermé.
    if (!ouverte()) return UI.vide({ phrase: T("pasEncore"), bouton: { libelle: C.T("vues.defis"), genre: "second", href: "/social?vue=defis" } });
    if (!lu.lue()) return lu.panne() ? C.enPanne(T("erreur"), "cairn") : UI.squelette({ nombre: 4 });
    const c = cairn(), groupe = lu.valeur()?.crew;
    if (!c) return `<div class="ca-page">${imageHtml(0)}<div class="ca-texte"><div class="ca-tete"><p class="t-texte">${ecrire(T("intro"))}</p><p class="t-secondaire">${ecrire(groupe ? T("introCordee", { cordee: groupe.name }) : T("introSeul"))}</p></div>${bouton(T("commencer"), "ca-choisir", { attrs: DIALOGUE })}</div></div>`;
    const moi = mienne(), gens = c.people || [];
    const suite = c.over ? bouton(T("recommencer"), "ca-choisir", { attrs: { "data-nouveau": true, ...DIALOGUE } }) : moi ? "" : bouton(T("choisir"), "ca-choisir", { attrs: DIALOGUE });
    return `<div class="ca-page" data-cairn="${esc(c.id)}">${imageHtml(c.stones)}<div class="ca-texte">
      <div class="ca-tete"><h2 class="t-titre" data-pierres="${c.stones}">${ecrire(c.stones || c.over ? T("pierres", { n: c.stones }) : T("debut"))}</h2><p class="t-secondaire">${ecrire(T(c.over ? "fini" : "jusquau", { jour: jour(c.endsOn) }))}</p>
      <p class="t-texte">${ecrire(c.over ? T("finiPhrase") : moi && !moi.days?.length ? geste(moi) : T("regle"))}</p>${c.over ? "" : `<p class="t-secondaire">${ecrire(T(c.alone ? "pourToi" : "autres"))}</p>`}</div>
      ${suite}
      ${gens.length ? `<section class="cm-groupe" aria-labelledby="ca-gens"><h2 class="t-section" id="ca-gens">${ecrire(T(c.alone ? "mienne.titre" : "gens"))}</h2><ul class="cm-liste ca-gens">${gens.map(personneHtml).join("")}</ul></section>` : ""}
      ${avantHtml(c)}</div></div>`;
  }

  /* ---------- Ma mesure ---------- */
  function miennesLignes(m, b) {
    const dit = (x) => valeur(m.sport, m.measure, x.v, x.texte), lignes = [];
    if (m.measure === K.SEANCE) lignes.push(T("mienne.sansChiffre"));
    else {
      if (!b.entier) lignes.push(T("mienne.partiel"));
      else if (b.depart?.pret) lignes.push(T("mienne.depart", { valeur: dit(b.depart) }));
      else lignes.push(T("mienne.attend", { n: K.REGLES.seances - (b.depart?.n || 0) }));
      if (b.derniere && b.derniere.v !== null) lignes.push(T("mienne.derniere", { valeur: dit(b.derniere), jour: F().relativeDay(`${b.derniere.jour}T12:00:00`) }));
      if (b.manque.length) lignes.push(T("mienne.noter", { champs: champs(b.manque, m.sport) }));
    }
    if (b.enAttente.length) lignes.push(T("mienne.reseau", { n: b.enAttente.length }));
    return lignes;
  }
  function mienneHtml() {
    const c = cairn(), m = mienne();
    if (!c || !m) return null;
    const { bilan } = Suivi.suivi(lu.valeur()), autres = (c.people || []).filter((p) => !p.me && !p.resting), montre = new Set(m.shows || []);
    const chiffre = m.measure !== K.SEANCE;
    const montrer = !chiffre || c.alone || (c.over && !montre.size) ? "" : `<section class="cm-groupe" data-montrer><h3 class="t-ligne">${ecrire(T("montrer.titre"))}</h3><p class="t-secondaire">${ecrire(autres.length ? T("montrer.phrase") : T("montrer.personne"))}</p>${autres.length ? `<div class="cm-liste">${autres.filter((p) => !c.over || montre.has(p.id)).map((p) => UI.interrupteur({ visuel: portrait(G.visage(p), "petit"), libelle: p.name || G.nomDe(p), coche: montre.has(p.id), attrs: { "data-geste": "ca-montrer", "data-id": p.id } })).join("")}</div>` : ""}${montre.size > 1 ? bouton(T("montrer.tous"), "ca-cacher", { genre: "texte", petit: true }) : ""}</section>`;
    return `<p class="t-ligne">${ecrire(mesureDite(m, nomExercice(m)))}</p>
      <ul class="cm-lignes t-texte">${miennesLignes(m, bilan).map((x) => `<li>${ecrire(x)}</li>`).join("")}</ul>
      ${chiffre ? `<p class="t-secondaire">${ecrire(T(montre.size ? "mienne.montre" : "mienne.pour"))}</p>` : ""}
      ${c.alone || !chiffre ? "" : `<p class="t-secondaire">${ecrire(T("mienne.mots"))}</p>`}${montrer}
      ${c.over ? "" : `<div class="cm-liste">${UI.rangee({ titre: T("changer.bouton"), action: true, attrs: { "data-geste": "ca-choisir", ...DIALOGUE } })}${UI.rangee({ titre: T("quitter.bouton"), action: true, chevron: false, attrs: { "data-geste": "ca-quitter" } })}</div>`}${C.REFUS}`;
  }
  gestes["ca-mienne"] = () => C.feuille({ titre: T("mienne.titre"), attrs: { "data-ma-mesure": "" }, html: mienneHtml });
  gestes["ca-montrer"] = (b) => { const voir = b.checked === true; return agir(b, voir ? "show" : "hide", { cairn: cairn()?.id, person: b.dataset.id }, { social: voir, dit: voir ? "" : T("montrer.retire") }).then((r) => { if (!r.ok) b.checked = !voir; }); };
  gestes["ca-cacher"] = (b) => agir(b, "hide", { cairn: cairn()?.id }, { dit: T("montrer.retire") });
  gestes["ca-quitter"] = async (b) => {
    const id = cairn()?.id, j = C.job(), d = b.closest("dialog");
    if (!id || (await UI.demander({ danger: true, titre: T("quitter.titre"), phrase: T("quitter.phrase"), oui: T("quitter.oui") })) !== true || !C.courant(j)) return;
    const { ok } = await agir(null, "leave", { cairn: id }, { dit: T("quitter.dit") });
    if (ok) d?.close();
  };

  /* ---------- Choisir ---------- */
  let n = { sport: "", cle: "" };
  const cleDe = (m) => (m.exercice ? `${m.mesure}:${m.exercice}` : m.mesure);
  const offres = () => K.mesures(n.sport, root.state?.history || []);
  function choixHtml() {
    const c = cairn(), m = c?.over ? null : mienne(), liste = offres();
    return `<p class="t-texte">${ecrire(T("choix.phrase"))}</p>${m ? `<p class="t-secondaire">${ecrire(T("changer.phrase"))}</p>` : ""}
      ${S.puces(T("choix.sport"), [...S.siens(n.sport).map((id) => ({ id, libelle: S.sport(id) })), { id: "autre", libelle: UI.texte("commune.sorties.autreSport") }], n.sport, "ca-sport")}
      <div class="cm-groupe"><p class="t-secondaire">${ecrire(T("choix.mesures"))}</p>${UI.choix({ nom: T("choix.mesures"), liste: true, cercles: true, actif: n.cle, options: liste.map((x) => ({ id: cleDe(x), libelle: x.mesure === K.SEANCE ? T("choix.seance") : S.majuscule(nomMesure(x.mesure, x.nom)), note: x.mesure === K.SEANCE ? T("choix.seanceDetail") : "" })) })}</div>`;
  }
  const premiere = () => { n.cle = cleDe(offres()[0]); };
  gestes["ca-choisir"] = (b) => {
    const c = cairn(), m = c?.over ? null : mienne();
    n = { sport: m?.sport || S.siens("")[0] || "running", cle: "", cairn: c && !c.over && !b.dataset.nouveau ? c.id : null };
    if (m) n.cle = m.exercise ? `${m.measure}:${m.exercise}` : m.measure; else premiere();
    const d = C.feuille({ titre: T("choix.titre"), attrs: { "data-choix-mesure": "" }, html: choixHtml, pied: () => `${C.REFUS}${bouton(T("choix.garder"), "ca-garder")}` });
    d?.addEventListener("titan:choix", (e) => { n.cle = /** @type {CustomEvent} */ (e).detail.choix; });
  };
  gestes["ca-sport"] = async (b) => {
    const id = b.dataset.id === "autre" ? await S.tousLesSports() : b.dataset.id;
    if (!id) return;
    n.sport = id; premiere();
    C.redessinerFeuilles();
  };
  gestes["ca-garder"] = async (b) => {
    const x = offres().find((o) => cleDe(o) === n.cle), groupe = Boolean(lu.valeur()?.crew);
    if (!x) return;
    const { ok } = await agir(b, "choose", { ...(n.cairn ? { cairn: n.cairn } : {}), sport: n.sport, measure: x.mesure, ...(x.exercice ? { exercise: x.exercice } : {}) }, { dit: T("rejoint"), social: groupe });
    if (ok) { C.fermer(b); if (C.ici().vue !== "cairn") C.aller("cairn"); }
  };

  /* ---------- Depuis la Cordée et les Défis ---------- */
  const detail = () => { const c = cairn(); return c ? (c.over ? T("rangee.fini", { n: c.stones }) : T("rangee.detail", { n: c.stones, jour: jour(c.endsOn) })) : T("rangee.rien"); };
  const rangHtml = () => (lu.lue() && ouverte() ? UI.rangee({ visuel: C.icone("cairn"), titre: T("titre"), detail: detail(), href: PAGE, attrs: { "data-cairn-rangee": true } }) : "");
  /** Dans les Défis : avec ceux en cours une fois sa mesure choisie, sinon avec ceux qui se lancent. */
  const enCours = () => Boolean(mienne()) && !cairn()?.over;

  C.relectures.cairn = () => demander(true);
  root.addEventListener("titan:history-updated", () => { if (C.etat() === "pret") void mettreAJour(); });
  // Seule sur la page : le volet d’à côté range les amis par nombre de jours, et ce défi ne désigne personne.
  G.vues.cairn = { titre: () => T("titre"), html: pageHtml, lire: demander, seule: true };
  root.TitanCairnVue = { rangHtml, enCours, demander, oublier: () => { lu.oublier(); Suivi.oublier(); avant = null; n = { sport: "", cle: "" }; } };
})(window);
