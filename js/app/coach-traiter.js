/* TITAN · « À traiter » et le tableau en une lecture (mission N9 ; drapeau screens.coach_board). En haut, les personnes qui attendent le
   coach : une raison, d'où elle vient, un geste. Dessous, tout le monde : sept jours, le temps et l'habitude, la dernière séance. Les règles
   sont dans js/core/coach-traiter.js ; ici, on montre et on agit sans quitter la liste. Drapeau fermé, ou serveur sans la fonction : ce
   module ne dit rien, et le tableau de js/app/coach-espace.js reste comme avant. */
(root => (root.TitanCoachModules ||= []).push((C) => {
  "use strict";
  const { T, F, UI, lectures: L } = C, P = root.TitanCoachUI, TB = root.TitanCoachTableau, R = root.TitanCoachTraiter;
  const { esc, ecrire } = UI;
  const FN = "titan_coach_board_v1", VU = "titan_coach_board_seen_v1", PERSONNES = 5, LIGNES = 10;
  const t = (cle, v) => T(`traiter.${cle}`, v);
  /** lignes : ce que le serveur a donné, par suivi. null : pas encore lu. Un serveur sans la fonction le dit une fois. */
  let lignes = null, panne = false, absent = false, serie = 0, montrees = PERSONNES, sorte = "";
  C.vider.push(() => { ++serie; lignes = null; panne = false; montrees = PERSONNES; sorte = ""; });
  C.relire.push((ids) => { if (lignes) for (const id of ids) delete lignes[id]; });
  const cacher = C.cacher;
  /** L'onglet passe derrière : ces séances quittent la mémoire, comme les autres. */
  C.cacher = () => { cacher?.(); lignes = null; };

  const ouvert = () => C.drapeau("screens.coach_board") && !absent && Boolean(R);
  const pret = () => Boolean(lignes) || panne;
  const passee = () => TB.passee();
  /** Une lecture pour tous les sportifs. Revenir à la liste relit : l'ancienne reste à l'écran en attendant. */
  async function lire({ j = C.job() } = {}) {
    if (!ouvert()) return;
    const n = ++serie;
    try {
      const r = await C.rpc("", { p_data: { days: R.bornes() } }, j, FN, true);
      if (n !== serie || !C.courant(j)) return;
      if (r?.owner !== j.owner || !r.rows || typeof r.rows !== "object") throw Error("UNAVAILABLE");
      lignes = r.rows;
      panne = false;
      if (L.outils()) L.donnerNonLus(Object.fromEntries(Object.entries(lignes).filter(([, x]) => x?.unread?.n).map(([id, x]) => [id, x.unread.n])));
    } catch (e) {
      if (n !== serie || !C.courant(j) || C.panneDe(e, j)) return;
      if (/Could not find the function|FEATURE_DISABLED/.test(e?.message || "")) absent = true; else panne = !lignes;
    }
  }
  const lus = () => { const now = new Date(), attendues = C.suivi.aDiscuter(); return C.mesLiens("coach").map((lien) => R.lire({ lien, ligne: lignes?.[lien.id], now, decision: attendues.get(lien.id) || null })); };

  /* ---------- Un fait, en mots : le chiffre et sa source ---------- */
  const nomDe = (l) => C.autre(l, "coach"), pageDe = (l) => C.adresse({ sportif: l.id });
  const enListe = (dits) => new Intl.ListFormat("fr-FR", { type: "conjunction" }).format(dits);
  const joursDits = (jours) => { const dits = [...new Set(jours)]; return dits.length > 3 ? t("depuis", { jour: P.jourLong(dits[0]) }) : enListe(dits.map((d) => P.quand(d).toLocaleDateString("fr-FR", { weekday: "long" }))); };
  const DITS = {
    message: (r) => t(r.n > 1 ? "messages" : "message", { n: r.n, jour: r.at ? P.passe(r.at) : t("recent") }),
    decision: (r) => t("decision", { seance: r.seance || T("seance.une") }),
    refus: (r) => (r.n > 1 ? t("refusPlusieurs", { n: r.n, jour: P.jour(r.jour) }) : t("refus", { seance: r.seance || T("seance.une"), jour: P.jourLong(r.jour) })),
    manquees: (r) => t("manquees", { n: r.n, jours: joursDits(r.jours) }),
    silence: (r) => (r.derniere ? T("tableau.silence", { n: r.n }) : t("jamais", { jour: P.jour(r.depuis) })),
    charge: (r) => t(passee() ? "chargePassee" : "charge", { duree: F().duration(r.minutes), habitude: F().duration(r.habitude) }),
    fin: (r) => t(r.jour < F().dateKey(new Date()) ? "finPassee" : "fin", { jour: P.jourLong(r.jour) }),
    nouveau: (r) => t("nouveau", { jour: P.jour(r.depuis) }),
  };
  const dire = (x) => DITS[x.raison.quoi]({ depuis: x.lien.accepted_at, ...x.raison });
  /** Le prénom seulement s'il est sûr : un pseudo ne se salue pas comme un prénom. */
  const bonjour = (nom) => { const prenom = R.prenom(nom); return prenom ? t("mots.bonjour", { prenom }) : t("mots.bonjourSans"); };
  /** Le message proposé : les faits du signal, une question. Le coach le relit, le change, et l'envoie lui-même. */
  function brouillon(x) {
    const r = x.raison, dits = {
      manquees: () => t("mots.manquees", { jours: joursDits(r.jours) }),
      silence: () => (r.derniere ? t("mots.silence", { jour: P.jourLong(r.derniere) }) : t("mots.jamais")),
      charge: () => t(passee() ? "mots.chargePassee" : "mots.charge", { duree: F().duration(r.minutes), habitude: F().duration(r.habitude) }),
    }[r.quoi];
    return dits ? `${bonjour(nomDe(x.lien))} ${dits()}` : "";
  }

  /* ---------- « À traiter » ---------- */
  const signalHtml = (x) => `<div class="co-signal" data-signal="${esc(x.raison.quoi)}" data-signal-de="${esc(x.lien.id)}"><a href="${esc(pageDe(x.lien))}">${P.portrait(nomDe(x.lien), "", C.autreId(x.lien, "coach"))}<span class="c"><span class="t-ligne">${ecrire(nomDe(x.lien))}</span><span class="t-secondaire">${ecrire(dire(x))}</span></span></a><div class="co-signal-gestes">${UI.bouton({ libelle: t(`gestes.${x.raison.geste}`), genre: "texte", petit: true, attrs: { "data-traiter": x.raison.geste, "data-pour": x.lien.id, "aria-label": T("actions.pour", { action: t(`gestes.${x.raison.geste}`), nom: nomDe(x.lien) }) } })}${x.raison.cle ? UI.bouton({ libelle: t("vu"), genre: "texte", petit: true, attrs: { "data-vu": x.lien.id, "aria-label": T("actions.pour", { action: t("vu"), nom: nomDe(x.lien) }) } }) : ""}</div></div>`;
  function sectionHtml() {
    const attrs = { "data-traiter-liste": true };
    if (!lignes) return P.section(t("titre"), panne ? P.panne(t("panne"), { "data-traiter-relire": true }) : P.sablier(3), { attrs });
    const gens = lus(), total = R.traiter(gens).length, comptes = total > PERSONNES ? R.compter(gens) : [], choix = comptes.length > 1;
    // Un compte par raison : rien n'est caché derrière « Voir les autres », ni derrière une raison plus pressante de la même personne.
    if (sorte && (!choix || !comptes.some(([k]) => k === sorte))) sorte = "";
    const tous = R.traiter(gens, sorte), vus = tous.slice(0, montrees), reste = tous.length - vus.length;
    const puces = choix ? `<div class="puces co-sortes" role="group" aria-label="${esc(t("filtrer"))}">${[["", total], ...comptes].map(([k, n]) => UI.filtre({ libelle: t(`sortes.${k || "tout"}`, { n }), actif: sorte === k, attrs: { "data-traiter-sorte": k } })).join("")}</div>` : "";
    const suite = `${reste ? P.petit(t("autres", { n: reste }), { "data-traiter-suite": true }, "texte") : ""}${P.petit(t("source"), { "data-traiter-source": true, "aria-haspopup": "dialog" }, "texte")}`;
    return P.section(total ? t("titreN", { n: total }) : t("titre"), `${puces}${tous.length ? P.liste(vus.map(signalHtml), { "data-signaux": true }) : P.phrase(t("rien"), { "data-traiter-rien": true })}<div class="co-signal-suite">${suite}</div>`, { attrs });
  }
  C.gestes["data-traiter-sorte"] = (_b, k) => { sorte = k || ""; montrees = PERSONNES; C.dessiner(); };
  C.gestes["data-traiter-suite"] = () => { montrees = Infinity; C.dessiner(); };
  C.gestes["data-traiter-relire"] = async (b) => { b.disabled = true; await lire(); C.dessiner(); };
  C.gestes["data-traiter-source"] = () => C.feuille({ titre: t("source"), attrs: { "data-feuille-source": true }, contenu: `<p class="t-texte">${ecrire(t("sourcePhrase"))}</p>${P.phrase(t("sourceOrdre"))}${P.valeurs(["message", ...(C.suivi.ouvert() ? ["decision"] : []), "refus", "manquees", "silence", "charge", "fin", "nouveau"].map((k) => [t(`regles.${k}.nom`), t(`regles.${k}.dit`, { n: TB.SILENCE })]), { "data-regles": true })}` });
  const trouver = (id) => R.traiter(lus(), sorte).find((x) => x.lien.id === id);
  /** Le signal quitte la liste ici tout de suite ; le serveur le retient pour les autres appareils. Il revient si les faits changent. */
  const noter = (id, cle, vu = true) => { const l = lignes?.[id]; if (l) l.seen = vu ? [...new Set([...(l.seen || []), cle])] : (l.seen || []).filter((k) => k !== cle); };
  const retenir = (x, j, vu = true) => C.rpc("", { p_link: x.lien.id, p_key: x.raison.cle, p_seen: vu }, j, VU, true);
  /** Après un geste réussi, ce signal est traité. Si le serveur ne l'apprend pas, il reviendra : rien n'est perdu. */
  function traite(x, j = C.job()) {
    if (!x.raison.cle) return;
    noter(x.lien.id, x.raison.cle);
    retenir(x, j).catch(() => {});
  }
  C.gestes["data-vu"] = async (b, id) => {
    const x = trouver(id);
    if (!x?.raison.cle) return;
    const { ok } = await C.faire(b, (j) => retenir(x, j), { relit: false });
    if (!ok) return;
    noter(id, x.raison.cle);
    C.dessiner();
    UI.message({ texte: t("ecarte", { nom: nomDe(x.lien) }), action: { libelle: UI.texte("commun.annuler"), faire: async () => {
      const { ok: remis } = await C.faire(null, (j) => retenir(x, j, false), { relit: false });
      if (remis) { noter(id, x.raison.cle, false); C.dessiner(); }
    } } });
  };
  C.gestes["data-traiter"] = (b, geste) => {
    const x = trouver(b.dataset.pour);
    if (!x) return C.dessiner();
    if (geste === "decision") return C.suivi.ouvrirDossier(x.raison.id, b);
    if (geste === "proposer") return C.proposer(x.lien, null, { jour: x.raison.quoi === "refus" ? x.raison.jour : "", apres: () => traite(x) });
    if (!L.outils()) return C.aller({ onglet: "sportifs", sportif: x.lien.id });
    ecrireA(x);
  };
  /** Répondre ou écrire, au-dessus de la liste : le fait, les derniers messages, le champ. Rien ne part sans le coach. */
  function ecrireA(x) {
    const l = x.lien, nom = nomDe(l), repond = x.raison.quoi === "message";
    const d = C.formulaire({
      titre: T("mot.titre", { nom }), oui: T("mot.envoyer"), dit: T("mot.envoye"), relit: false,
      corps: `<p class="t-ligne" data-signal-dit>${ecrire(dire(x))}</p><div data-fil>${P.sablier(1)}</div>${P.zone({ id: "co-mot", nom: "body", libelle: T("mot.libelle"), valeur: brouillon(x), max: 1000, requis: true, vide: T("mot.vide"), lignes: repond ? 3 : 5 })}${C.reponses.html()}${repond ? "" : P.phrase(T("mot.aide"))}`,
      avant: (f) => (String(f.get("body") || "").trim() ? "" : T("mot.vide")),
      envoyer: (f, _d, j) => C.outils.envoyerMot(l, String(f.get("body")).replace(/\r\n/g, "\n").trim(), j),
      apres: async (j) => { if (repond) lu(l); else traite(x, j); await L.messages(l, { force: true }); C.dessiner(); },
    });
    if (!d) return null;
    d.querySelector("form").setAttribute("data-ecrire-a", l.id);
    C.reponses.brancher(d.querySelector("form"), { nom: R.appeler(nomDe(l)) });
    const fil = () => { const z = d.querySelector("[data-fil]"); if (z && d.open) C.poser(z, C.outils.filHtml(l)); };
    const j = C.job();
    L.messages(l, { force: true, j }).then(() => {
      if (!C.courant(j) || !d.open) return;
      fil();
      // Ce qui est à l'écran est lu. Le signal ne quitte la liste qu'à la fermeture : rien ne bouge sous la feuille.
      if (L.connu(l.id)?.messages?.rows.some((m) => !m.mine && !m.read)) { L.lus(l, j, { entier: true }); d.addEventListener("close", () => { lu(l); C.dessiner(); }, { once: true }); }
    });
    d.addEventListener("titan:coach-redessine", fil);
    return d;
  }
  const lu = (l) => { if (lignes?.[l.id]) lignes[l.id].unread = null; };

  /* ---------- Tout le monde ---------- */
  /** Sept jours : plein, fait ; cercle, prévu ; tirets, accepté et pas noté ; point, rien. La forme parle avant la couleur. */
  const marque = (etat, i) => { const c = 10 + i * 20; return etat === "fait" ? `<circle class="fait" cx="${c}" cy="10" r="7.5"/>` : etat ? `<circle class="${etat}" cx="${c}" cy="10" r="6.75"/>` : `<circle class="rien" cx="${c}" cy="10" r="1.75"/>`; };
  function joursHtml(x) {
    if (!x.lu) return '<span class="co-attend" aria-hidden="true"></span>';
    const dits = x.jours.filter((j) => j.etat).map((j) => t("jourDit", { jour: P.quand(j.jour).toLocaleDateString("fr-FR", { weekday: "long" }), etat: t(`etats.${j.etat}`).toLocaleLowerCase("fr-FR") }));
    return `<svg class="co-jours" viewBox="0 0 140 20" aria-hidden="true" focusable="false">${x.jours.map((j, i) => marque(j.etat, i)).join("")}</svg><span class="hors-ecran">${esc(dits.length ? P.majuscule(dits.join(", ")) : t("semaineVide"))}</span>`;
  }
  const tempsDit = (x) => (!x.lu ? "…" : x.semaine.minutes ? F().duration(x.semaine.minutes) : x.semaine.seances ? T("bilan.seances", { n: x.semaine.seances }) : T("tableau.rien"));
  /** Avant la fin de la semaine, l'habitude s'arrête au même jour : le titre de la colonne, ou la légende, le dit une fois. Rien d'habitude avant ce jour-là : on dit la semaine, sans comparer. */
  const habitudeDite = (x) => (!x.repere || !x.habitude ? "" : x.repere.minutes ? t("habitude", { duree: F().duration(x.repere.minutes) }) : t("parSemaine", { duree: F().duration(x.habitude) }));
  /** L'habitude au milieu ; le point dit où en est la semaine face à elle, du même pas pour tout le monde. Orange : le signal « semaine longue ». */
  function jaugeHtml(x) {
    if (!x.repere?.minutes) return "";
    const p = Math.min(1, x.semaine.minutes / (2 * x.repere.minutes)), plus = x.depasse;
    return `<svg class="co-jauge${plus ? " plus" : ""}" viewBox="0 0 120 16" aria-hidden="true" focusable="false"><rect class="fil" x="0" y="6.5" width="120" height="3" rx="1.5"/><rect class="bande" x="50" y="3" width="20" height="10" rx="3"/><circle cx="${(6 + p * 108).toFixed(1)}" cy="8" r="5"/></svg>`;
  }
  const derniereDite = (x) => { const d = x.derniere; return !x.lu ? "…" : d ? `${[P.nomSport(d.sport), P.mesure(d).split(", ")[0]].filter(Boolean).join(" ")}, ${P.passe(d.date).replace(/ /g, "\u00A0")}` : T("tableau.aucune"); };
  const portee = (l) => (l.sport ? P.nomSport(l.sport) : "");
  const personne = (x) => `<a href="${esc(pageDe(x.lien))}">${P.portrait(nomDe(x.lien), "", C.autreId(x.lien, "coach"))}<span class="c"><span class="t-ligne">${ecrire(nomDe(x.lien))}</span>`;
  const coche = (x) => C.series.caseHtml(x);
  function tableauHtml(rows) {
    const choix = C.series.choisit(), titres = [T("tableau.sportif"), T(passee() ? "tableau.semainePassee" : "tableau.semaine"), t(passee() ? "temps" : "tempsJour"), T("tableau.derniere")];
    return `<table class="co-table co-tour" data-co-tableau data-tour><caption class="hors-ecran">${esc(T("tableau.nom"))}</caption><thead><tr>${choix ? `<td>${C.series.toutHtml()}</td>` : ""}${titres.map((dit) => `<th scope="col" class="t-legende">${ecrire(dit)}</th>`).join("")}</tr></thead><tbody>${rows.map((x) => `<tr data-sportif="${esc(x.lien.id)}">${choix ? `<td>${coche(x)}</td>` : ""}<th scope="row">${personne(x)}${portee(x.lien) ? `<span class="t-secondaire">${ecrire(portee(x.lien))}</span>` : ""}</span></a></th>${x.lien.paused ? `<td colspan="3" class="t-secondaire">${ecrire(T("tableau.enPause"))}</td>` : `<td>${joursHtml(x)}</td><td><span class="co-temps">${jaugeHtml(x)}<span><span class="t-texte">${ecrire(tempsDit(x))}</span>${habitudeDite(x) ? `<span class="t-secondaire">${ecrire(habitudeDite(x))}</span>` : ""}</span></span></td><td class="t-secondaire">${ecrire(derniereDite(x))}</td>`}</tr>`).join("")}</tbody></table>`;
  }
  /** Au téléphone : le nom, les sept jours, le temps et l'habitude. */
  const phraseDe = (x) => (x.lien.paused ? T("pause") : !x.lu ? "…" : [x.semaine.seances ? tempsDit(x) : t("rienEncore"), habitudeDite(x)].filter(Boolean).join(", "));
  const suiteDe = (x) => `<span class="t-secondaire">${ecrire(phraseDe(x))}</span></span>${x.lien.paused ? "" : `<span class="co-semaine">${joursHtml(x)}</span>`}`;
  function listeHtml(rows) {
    // Le mode « choisir » : toute la ligne coche, au lieu d'ouvrir le sportif.
    const mode = C.series.enMode(), dit = suiteDe;
    const ligne = (x) => (mode && !x.lien.paused ? `<label class="lig co-sportif co-choisir" data-sportif="${esc(x.lien.id)}">${coche(x).replace(/^<label/, "<span").replace(/label>$/, "span>")}${P.portrait(nomDe(x.lien), "", C.autreId(x.lien, "coach"))}<span class="c"><span class="t-ligne">${ecrire(nomDe(x.lien))}</span>${dit(x)}</label>` : `<div class="lig co-sportif" data-sportif="${esc(x.lien.id)}">${coche(x)}${personne(x)}${dit(x)}</a></div>`);
    return `<ul class="cm-liste" data-co-tableau data-tour>${rows.map((x) => `<li>${ligne(x)}</li>`).join("")}</ul>`;
  }
  /** Ce que veulent dire les formes, une fois, au-dessus de la liste. Chaque ligne dit déjà ses jours en mots à un lecteur d'écran. */
  const legendeHtml = () => `<ul class="co-legende t-legende" aria-label="${esc(t("legende"))}">${["fait", "prevu", "manque", ""].map((e) => `<li><svg viewBox="0 0 20 20" aria-hidden="true" focusable="false">${marque(e, 0)}</svg>${ecrire(t(`etats.${e || "rien"}`))}</li>`).join("")}<li class="repere">${ecrire(t(passee() ? "legendeRepere" : "legendeRepereJour"))}</li><li class="jauge"><svg viewBox="50 0 20 16" aria-hidden="true" focusable="false"><rect class="bande" x="50" y="3" width="20" height="10" rx="3"/></svg>${ecrire(t("legendeHabitude"))}</li></ul>`;

  /* ---------- Avant le premier sportif ---------- */
  /** Ce que le coach verra : une personne inventée, écrite comme les autres, marquée « Exemple ». Rien ne s'y touche. */
  function exempleHtml() {
    if (!C.drapeau("screens.coach_board") || !R) return "";
    const now = new Date(), hier = F().addDays(now, -1), lundi = R.lundi(now), etats = ["fait", "", "fait", "", "prevu", "", "prevu"];
    const x = { lien: { id: "exemple", athlete_id: "exemple", athlete_name: t("exemple.nom") }, lu: true, jours: etats.map((etat, i) => ({ jour: F().dateKey(F().addDays(lundi, i)), etat })), semaine: { minutes: 95, seances: 2, sansDuree: 0 }, habitude: 150, repere: { minutes: 90, entiere: passee() }, depasse: false, raison: { quoi: "message", geste: "repondre", cle: "", n: 1, at: hier.toISOString() }, raisons: [] };
    return `<section class="co-bloc" data-co-exemple><h2 class="t-section">${ecrire(t("exemple.titre"))}</h2>${P.phrase(t("exemple.phrase"))}<div class="co-exemple" inert><p class="t-legende co-exemple-mot">${ecrire(t("exemple.mot"))}</p><p class="t-ligne">${ecrire(t("titreN", { n: 1 }))}</p>${signalHtml(x)}<p class="t-ligne">${ecrire(t("tous"))}</p><div class="lig co-sportif">${personne(x)}${suiteDe(x)}</a></div></div></section>`;
  }

  C.traiter = { LIGNES, ouvert, pret, lire, lus, ranger: (rows) => R.ranger(rows), sectionHtml, tableauHtml, listeHtml, legendeHtml, exempleHtml, ecrireA };
}))(window);
