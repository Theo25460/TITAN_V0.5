/* TITAN · Le village dans l'onglet Aventure : le jeu dans son cadre isolé, ou la même chose en liste, avec de vrais boutons.
   Chargé par js/app/aventure.js quand « screens.village » est ouvert. La partie est dans js/app/village-etat.js, ce qu'il y a à faire dans
   js/core/village-liste.js, le contrat du cadre dans js/core/village-messages.js.
   La liste n'est pas un dépannage : lecteur d'écran, clavier, hors ligne ou téléphone trop faible, tout se joue depuis elle. */
(function (root) {
  "use strict";
  const UI = root.TitanUI, { ecrire, bouton, boutonIcone, rangee } = UI;
  const T = (cle, v) => { const dit = UI.texte(`village.${cle}`, v); return v?.n >= 1000 ? dit.replace(String(v.n), root.TitanFormat.number(v.n)) : dit; }, E = () => root.TitanVillageEtat, L = () => root.TitanVillageListe, M = () => root.TitanVillageMessages, W = () => root.TitanVillageVie;
  const ADRESSE = "/village/", DONNEES = "/village/donnees.bin", LOTS = "/village/lots/", ATTENTE = 12000, SILENCE = 4000, LENT = 25000, DEBOUT = 45000, CLE_LISTE = "titan_village_liste", TEXTES = ["/js/core/village-souvenirs.js?v=1", "/js/core/village-lettres.js?v=1"];
  const nom = (id) => T(`nom.${id}`), piege = (id) => T(`piege.${id}`), gens = (id) => W().HABITANTS[id].nom, liste = (ids) => ids.map((id) => nom(id).toLocaleLowerCase("fr-FR")).join(", ");
  /** Une phrase commence par une majuscule, un métier aussi. */
  const grand = (t) => t.charAt(0).toLocaleUpperCase("fr-FR") + t.slice(1), metier = (id) => grand(W().HABITANTS[id].metier);
  /** Dans la semaine qui vient, le nom du jour suffit. */
  /** « le 3 janvier » : le retour des pièces se dit par sa date, comme dans js/app/convalescence.js. */
  const leJour = (j) => `le ${new Date(`${j}T12:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "long" }).replace(/^1 /, "1er ")}`;
  const jourProche = (j, depuis) => (root.TitanVillageMoteur.nombre(j) - root.TitanVillageMoteur.nombre(depuis) < 7 ? new Date(`${j}T12:00:00`).toLocaleDateString("fr-FR", { weekday: "long" }) : jourDit(j));
  const jourDit = (j) => new Date(`${j}T12:00:00`).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });

  let hote = null, cadre = null, casse = false, arret = false, dites = null, feuille = null, arbre = null, mots = null, tanier = null;
  /** Hors ligne, le navigateur ne sert pas un cadre isolé depuis le cache du site : la liste prend le relais. Un jeu déjà ouvert continue. */
  const enListe = () => { if (casse || (!cadre && root.navigator.onLine === false)) return true; try { return root.localStorage.getItem(CLE_LISTE) === "1"; } catch { return false; } };
  const AR = () => root.TitanVillageArbre, C = () => root.TitanVillageCourrier, LE = () => root.TitanVillageLettres;
  /** Les textes de la mémoire du village (l'arbre, le courrier, l'album) : demandés une fois, quand quelque chose les lit. */
  const lesTextes = () => (mots ||= Promise.all(TEXTES.map((src) => new Promise((ok, non) => {
    const s = document.createElement("script");
    Object.assign(s, { src, async: false, onload: ok, onerror: () => { mots = null; s.remove(); non(new Error("reseau")); } });
    document.head.append(s);
  }))));
  const dateDe = (j, depuis) => new Date(`${j}T12:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "long", ...(j.slice(0, 4) !== depuis.slice(0, 4) && { year: "numeric" }) }).replace(/^1 /, "1er ");
  const calme = () => root.matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.dataset.motion === "reduced";

  /** Ce que l'écran montre aujourd'hui, ou null. */
  function lire() {
    const v = E().vue();
    return v && { ...v, vie: E().aVoir(), ecran: L().ecran(v.etat, v.jour, { moment: E().aVoir()?.moment }) };
  }

  const etape = (b) => T("bati.etape", { phase: T(`bati.phase.${b.phase}`), n: b.etape, de: b.sur }), presage = (a) => { const p = L().presage(a); return T(p.cle, p.n && { n: p.n }); };

  /* ---------- Jouer ---------- */
  const refusDit = (code) => T(code === "PIECES" ? "non.PIECES" : "non.autre");
  /** Joue un geste depuis la page. Rend ses événements, ou null : la raison est alors dite. */
  function jouer(action) {
    try { return E().agir(action); } catch (e) { UI.message({ texte: refusDit(e.code) }); return null; }
  }
  const annuler = { libelle: T("bati.annuler"), faire: () => { if (jouer({ v: "annuler" })) UI.message({ texte: T("bati.annule") }); } };
  /** Ce que le jeu montre lui-même, avec ses mots : le redire par-dessus le cacherait. Le début d'un chantier, lui, garde ici son bouton « Annuler ». */
  const MONTRES = ["regarder", "poser", "parer", "retirer", "reparer", "finir", "laisser"];
  function raconter(evenements) {
    for (const e of evenements || []) {
      if (cadre?.dessine.length && MONTRES.includes(e.type)) continue;
      if (e.type === "batir") UI.message({ texte: e.fini && cadre?.dessine.includes(e.id) ? T("bati.leur", { le: T(`le.${e.id}`) }) : T(e.fini ? "bati.leve" : "bati.pose", { nom: nom(e.id), n: e.fini ? e.niveau : e.etape, de: e.sur }), action: annuler });
      else if (e.type === "regarder") { const x = L().apres(e, E().vue().etat); UI.message({ texte: T(x.cle, x.choses ? { choses: liste(x.choses) } : { n: x.n }) }); }
      else if (e.type === "poser") UI.message({ texte: T("vague.pose", { nom: piege(e.piege) }), action: { libelle: T("bati.annuler"), faire: () => raconter(jouer({ v: "retirer", piege: e.piege })) } });
      else if (e.type === "parer") UI.message({ texte: e.casses ? T("vague.pareReste", { n: e.casses }) : T("vague.pare") });
      else if (e.type === "retirer") UI.message({ texte: T("vague.rendu") });
      else if (e.type === "pause") UI.message({ texte: T("repos.pose"), action: { libelle: T("bati.annuler"), faire: () => raconter(jouer({ v: "reprendre" })) } });
      else if (e.type === "reprendre") { const { jour } = E().vue(); UI.message({ texte: L().retour(e, jour).map((x) => T(x.cle, x.jour && { jour: x.cle === "repos.pieces" ? leJour(x.jour) : jourProche(x.jour, jour) })).join(" ") }); }
      else if (["reparer", "finir"].includes(e.type)) UI.message({ texte: T("reparer.fait") });
      else if (e.type === "laisser") UI.message({ texte: T("reparer.laisse") });
      else if (e.type === "partir") UI.message({ texte: T("partir.fait") });
    }
    return evenements;
  }

  /* ---------- Les feuilles ---------- */
  function ouvrir(cle, titre, contenu) {
    feuille?.d.close();
    const d = UI.feuille({ titre, espace: "aventure", contenu: contenu(), surFermeture: () => { if (feuille?.d === d) feuille = null; } });
    d.dataset.feuille = `village-${cle}`;
    feuille = { d, contenu };
    d.addEventListener("click", (e) => { const b = e.target instanceof Element ? e.target.closest("[data-vi]") : null; if (b) toucher(b); });
    return d;
  }
  /** Un geste depuis une feuille : elle se ferme d'abord, pour que son message reste sous les yeux. */
  function depuisFeuille(action) { feuille?.d.close(); return raconter(jouer(action)); }

  function batimentDetail(b) {
    if (!b.vers) return T("bati.fini");
    const ou = b.sur > 1 && b.etape > 1 ? etape(b) : b.niveau ? T("bati.niveau", { n: b.niveau }) : T(`sert.${b.id}`);
    if (b.attend) return b.attend.habitant ? T("bati.habitant") : b.attend.batiment ? T("bati.apres", { nom: nom(b.attend.batiment) }) : T("bati.niveaux", { n: b.attend.niveaux });
    return ou;
  }
  /** « Environ deux semaines à ton rythme », ou rien : le rythme ne se dit que s'il est connu, sur tout le carnet. */
  function tempsDe(id) {
    const d = E().dossier();
    return (d?.complet && LE().tempsDeConstruction(E().vue().etat, id, d.seances)) || "";
  }
  /** Ce que dit la fiche d'un bâtiment, dans la feuille comme dans le jeu. bouton : le seul qui dépense, ou null. */
  function ficheDe(id, x) {
    const b = x.batiments.find((y) => y.id === id), petit = root.TitanVillageMoteur.BATIMENTS[id].prix.length === 1;
    return {
      titre: nom(id), dit: T(L().effet(id, b.vers || b.niveau)), prix: b.vers && !b.attend ? b.prix : 0,
      // Construit ou non se lit d'abord ; un bâtiment debout dit de quel niveau parle la phrase du dessus.
      ou: (b.vers ? [b.niveau ? T("bati.debout", { n: b.niveau, vers: b.vers }) : T("bati.aConstruire"), b.sur > 1 ? etape(b) : ""] : [petit ? "" : T("bati.niveau", { n: b.niveau }), T("bati.fini")]).filter(Boolean).join(". "),
      bouton: b.non === null ? T(L().verbe(b), { le: T(`le.${id}`), n: b.prix }) : null,
      manque: b.non === null || !b.vers ? "" : b.non === "PIECES" ? T("bati.manque", { n: b.manque }) : b.non === "BOUGER" ? T("bati.bouger") : b.attend ? batimentDetail(b) : T(b.non === "ABIME" ? "bati.apresReparer" : "bati.vague"),
      alerte: b.fragile ? T("bati.fragile") : "", temps: b.vers && !b.attend ? tempsDe(id) : "",
    };
  }
  /** Ce qu'un piège change, comme sous son image dans le jeu. */
  const effet = ({ effet: { cle, n } }) => T(`vague.${cle}`, { n });
  /** « deux fois des clochettes, des braises ». */
  /** Un nombre en lettres, et des pièges : « un piège à clochettes et deux pièges à braises ». */
  const enLettres = (n) => (n > 1 ? T(`nombre.${n}`) : ""), pieges = (ids) => { const mots = [...new Set(ids)].map((id) => { const n = ids.filter((x) => x === id).length; return T(`vague.${id}`, { n, nb: enLettres(n) }); }), fin = mots.pop(); return mots.length ? T("vague.et", { debut: mots.join(", "), fin }) : fin; };
  /** Ce qu'il faut acheter, son prix, et ce qui restera abîmé : la même phrase et le même bouton dans le jeu, ici et dans l'application. */
  const parade = ({ parade: x, pieges: la }) => x && { dit: T((x.casses ? "vague.sauver" : "vague.parer") + (la.length ? "Encore" : ""), { pieges: pieges(x.pieges), n: x.prix, ...(x.casses && { reste: T("vague.reste", { n: x.casses, nb: enLettres(x.casses) }) }) }), bouton: T("vague.acheter", { n: x.pieges.length, nb: enLettres(x.pieges.length) }), manque: x.manque ? T("bati.manque", { n: x.manque }) : "" };
  const plusTard = (x) => x.batiments.filter((b) => b.non !== null && b.attend?.habitant);
  const ligneBatiment = (b, dit) => rangee({
    titre: nom(b.id), detail: typeof dit === "string" ? dit : b.non === "PIECES" ? T("bati.manque", { n: b.manque }) : b.non === "BOUGER" ? T("bati.bouger") : batimentDetail(b),
    complement: b.vers && !b.attend ? T("pieces", { n: b.prix }) : "", action: true, attrs: { "data-batiment": b.id, "data-vi": "fiche", "data-id": b.id },
  });
  const FEUILLES = {
    batir: () => ouvrir("batir", T("rang.batiments"), () => {
      const { ecran: x } = lire(), rang = (b) => (b.non === null ? 0 : b.attend ? 2 : b.vers ? 1 : 3);
      const tous = [...x.batiments].sort((a, b) => rang(a) - rang(b) || Number(b.commence) - Number(a.commence)), lointains = plusTard(x), lignes = lointains.length > 1 ? tous.filter((b) => !lointains.includes(b)) : tous;
      return `<div>${x.finir.map((r) => rangee({ titre: nom(r.id), detail: r.manque ? T("bati.manque", { n: r.manque }) : T("bati.finir"), complement: T("pieces", { n: r.prix }), action: !r.manque, attrs: r.manque ? {} : { "data-vi": "payer", "data-id": `finir.${r.id}` } })).join("")}${lignes.map(ligneBatiment).join("")}${lointains.length > 1 ? rangee({ titre: T("bati.autres", { n: lointains.length }), detail: T("bati.autresDetail"), action: true, attrs: { "data-vi": "ouvrir", "data-id": "autresBatiments" } }) : ""}</div>`;
    }),
    /** Ceux qui attendent un habitant : la même raison pour tous, dite une fois. */
    autresBatiments: () => ouvrir("autresBatiments", T("bati.autresDetail"), () => `<div>${plusTard(lire().ecran).map((b) => ligneBatiment(b, T(`sert.${b.id}`))).join("")}</div>`),
    /** Un bâtiment : ce qu'apporte le niveau qui vient, où il en est, et le seul bouton qui dépense. Toucher une ligne par erreur ne coûte rien. */
    fiche: (id) => ouvrir("fiche", nom(id), () => {
      const f = ficheDe(id, lire().ecran);
      return `<p class="t-titre">${ecrire(f.dit)}</p><p class="t-secondaire">${ecrire(f.ou)}</p>${f.alerte ? `<p class="t-secondaire" data-alerte>${ecrire(f.alerte)}</p>` : ""}${f.manque ? `<p class="t-secondaire" data-manque>${ecrire([f.prix && T("pieces", { n: f.prix }), f.manque].filter(Boolean).join(". "))}</p>` : ""}${f.temps ? `<p class="t-secondaire" data-delai>${ecrire(f.temps)}</p>` : ""}${f.bouton ? `<div class="vi-gestes">${bouton({ libelle: f.bouton, attrs: { "data-vi": "batir", "data-id": id } })}</div>` : ""}${id === "renard" && lire().etat.batiments.renard ? `<div class="vi-gestes">${bouton({ libelle: T("bati.trouvailles"), genre: "second", attrs: { "data-vi": "ouvrir", "data-id": "taniere" } })}</div>` : ""}`;
    }),
    /** Une réparation se paie en deux touches : la ligne, puis ce bouton qui redit le prix. quoi : « finir.tour », « reparer.tour », « reparer. » pour tout, ou « poser.lanternes ». */
    payer: (quoi) => {
      const [v, id] = quoi.split("."), { ecran: x } = lire(), offre = v === "poser" && x.attaque?.offres.find((o) => o.id === id);
      if (offre) return ouvrir("payer", piege(id), () => `<p class="t-titre">${ecrire(effet(offre))}</p><p class="t-secondaire">${ecrire(T("geste.restera", { n: x.pieces - offre.prix }))}</p><div class="vi-gestes">${bouton({ libelle: T("geste.payer", { n: offre.prix }), attrs: { "data-vi": "poser", "data-id": id } })}</div>`);
      const prix = v === "finir" ? x.finir.find((r) => r.id === id).prix : id ? x.degats.choses.find((c) => c.id === id).prix : x.degats.tout.prix;
      return ouvrir("payer", id ? nom(id) : T(x.degats.tout.n < x.degats.choses.length ? "reparer.peux" : "reparer.tout"), () => `<p class="t-titre">${ecrire(T(v === "finir" ? "bati.finir" : "reparer.titre"))}</p><p class="t-secondaire">${ecrire(T("geste.restera", { n: x.pieces - prix }))}</p><div class="vi-gestes">${bouton({ libelle: T("geste.payer", { n: prix }), attrs: { "data-vi": v, ...(id && { "data-id": id }) } })}</div>`);
    },
    /** La vague annoncée : ce qui vient, ce que cela donnera, et trois pièges qui ne s'offrent que s'ils servent. Un piège se reprend à son prix. */
    vague: () => ouvrir("vague", T("vague.titre"), () => {
      const { attaque: a } = lire().ecran;
      if (!a) return `<p class="t-texte">${ecrire(T("non.autre"))}</p>`;
      const complet = a.offres.some((o) => o.non === "COMPLET"), x = parade(a);
      return `<p class="t-titre">${ecrire(presage(a))}</p><p class="t-secondaire">${ecrire([T("vague.nombre", { n: a.ombres }), a.cout && T("vague.cout", { n: a.cout }), complet ? T("vague.complet") : a.passent && !a.vente ? T("vague.thais") : ""].filter(Boolean).join(" "))}</p>${x ? `<p class="t-texte" data-parade>${ecrire(x.dit)}</p>${x.manque ? `<p class="t-secondaire">${ecrire(x.manque)}</p>` : `<div class="vi-gestes">${bouton({ libelle: x.bouton, attrs: { "data-vi": "parer", "data-id": a.parade.pieges.join() } })}</div>`}` : ""}<div>${complet ? "" : a.offres.map((o) => rangee({
        titre: piege(o.id), detail: o.manque && !["peu", "forge"].includes(o.effet.cle) ? T("bati.manque", { n: o.manque }) : effet(o), complement: T("pieces", { n: o.prix }), action: !o.non, attrs: o.non ? {} : { "data-vi": "payer", "data-id": `poser.${o.id}` },
      })).join("")}${a.pieges.map((id) => rangee({ titre: T("vague.reprendre", { nom: piege(id).toLocaleLowerCase("fr-FR") }), complement: T("pieces", { n: root.TitanVillageMoteur.PIEGES[id].prix }), action: true, chevron: false, attrs: { "data-vi": "retirer", "data-id": id } })).join("")}</div>`;
    }),
    reparer: () => ouvrir("reparer", T("reparer.titre"), () => {
      const { degats: d } = lire().ecran;
      if (!d) return `<p class="t-texte">${ecrire(T("reparer.fait"))}</p>`;
      const ligne = (titre, prix, manque, attrs) => rangee({ titre, detail: manque ? T("bati.manque", { n: manque }) : "", complement: T("pieces", { n: prix }), action: !manque, attrs: manque ? {} : { "data-vi": "payer", ...attrs } });
      const suite = `${T("reparer.ouvert", { n: d.aide })}${d.plusTard ? ` ${T("reparer.plusTard", { n: d.plusTard })}` : ""}`;
      return `<div>${d.dabord ? rangee({ titre: T("reparer.dabord"), detail: T("reparer.dabordDetail"), action: true, attrs: { "data-vi": "fiche", "data-id": d.dabord } }) : ""}${d.tout?.n > 1 ? rangee({ titre: T(d.tout.n < d.choses.length ? "reparer.peux" : "reparer.tout"), detail: d.tout.garde ? T("reparer.garde", { n: d.tout.garde }) : d.tout.n < d.choses.length ? T("reparer.sur", { n: d.tout.n, de: d.choses.length }) : "", complement: T("pieces", { n: d.tout.prix }), action: true, attrs: { "data-vi": "payer", "data-id": "reparer." } }) : ""}${d.choses.map((c) => ligne(nom(c.id), c.prix, c.manque, { "data-id": `reparer.${c.id}` })).join("")}${d.laisse ? "" : rangee({ titre: T("reparer.laisser"), detail: suite, action: true, chevron: false, attrs: { "data-vi": "laisser" } })}</div>`;
    }),
    gens: () => ouvrir("gens", T("rang.gens"), () => {
      const { ecran: x } = lire();
      return `<div>${x.gens.map((id) => rangee({ titre: gens(id), detail: metier(id), alerte: x.moment?.qui === id ? T("rang.moment", { nom: gens(id) }) : "", action: true, attrs: { "data-vi": "parler", "data-id": id } })).join("")}</div>`;
    }),
    quete: () => ouvrir("quete", T("rang.quete"), () => {
      const { quete: q } = lire().ecran;
      return q?.etat !== "offerte" ? `<p class="t-texte">${ecrire(T("non.autre"))}</p>` : `<p class="t-titre">${ecrire(T("quete.phrase", { n: q.but }))}</p><p class="t-secondaire">${ecrire(T("quete.aide"))}</p><div class="vi-gestes">${bouton({ libelle: T("quete.oui"), attrs: { "data-vi": "accepter" } })}${bouton({ libelle: T("quete.non"), genre: "texte", attrs: { "data-vi": "refuser" } })}</div>`;
    }),
    souvenirs: () => void entrerDansArbre(),
    boite: () => void ouvrirBoite(),
    /** La tanière est une page de l'Aventure (js/app/trouvailles.js) : ce que le renard a rapporté. */
    taniere: () => { if (lire()?.etat.batiments.renard) UI.quitter(() => { root.location.hash = "trouvailles"; }); },
    autres: () => ouvrir("autres", T("rang.autres"), () => {
      const { ecran: x } = lire(), l = (cle, geste) => rangee({ titre: T(`autres.${cle}`), detail: T(`autres.${cle}Detail`), action: true, chevron: false, attrs: { "data-vi": geste } });
      return `<div>${x.malus?.quoi === "pacte" ? l("rompre", "lever") : x.pacte ? l("pacte", "pactiser") : ""}${x.pause ? "" : l("pause", "pause")}</div>`;
    }),
  };

  /** Ce que dit un habitant. S'il a quelque chose à montrer, c'est cela : le moment se vit une fois. Le jeu ne reçoit que la phrase, jamais une séance. */
  function motDe(id) {
    const { ecran: x, vie, vu, jour } = lire(), P = root.TitanVillagePhrases;
    let dit = "";
    if (x.moment?.qui === id && jouer({ v: "vivre", id: x.moment.id })) dit = vie.moment.texte;
    else {
      const d = soin() ? null : E().dossier(), long = d && C().long({ habitant: id, ...d }); // en convalescence, personne ne remonte le temps
      if (long) { E().retenir({ longs: [{ id: long.id, jour }] }); return long.texte; }
      const seances = (root.TitanData?.logs?.() || []).map(P.seanceDeTitan).filter(Boolean), p = P.phrase({ habitant: id, derniere: seances[0] || null, historique: seances.slice(1), jour, dites: vu.dites });
      dit = p.texte;
      E().aVu({ dite: p.id });
    }
    return dit;
  }
  function parler(id) {
    const dit = motDe(id);
    ouvrir("parler", gens(id), () => {
      const d = E().dossier(), r = d && LE().registre(d.v, d.jour).find((x) => x.id === id); // le registre : gratuit, et seulement pour qui est arrivé
      return `<p class="t-secondaire">${ecrire(metier(id))}</p><p class="t-titre">${ecrire(dit)}</p>${r ? `<p class="t-secondaire" data-registre>${ecrire(`${r.nom} ${r.caractere}. ${r.depuis}.`)}</p><div>${r.evenements.map((e) => rangee({ titre: e.titre, complement: dateDe(e.jour, d.jour) })).join("")}</div>` : ""}`;
    });
  }

  /* ---------- La boîte aux lettres ---------- */
  const titreCourrier = (c) => { if (c.titre) return c.titre; const n = { nom: gens(c.qui) }; return c.genre === "mot" ? T("courrier.mot", n) : c.genre === "lettre" ? T("courrier.lettre", n) : T("courrier.bilan", n); };
  let anciens = false;
  /** Un seul toucher, une seule feuille : le courrier des deux dernières semaines ; le reste derrière « Plus anciens ». */
  async function ouvrirBoite() {
    const moi = hote;
    anciens &&= feuille?.d.dataset.feuille === "village-courrier"; // revenir d'un vieux courrier les retrouve ; sinon, ils restent rangés
    try { await E().relever(lesTextes, { tout: true }); } catch { if (hote === moi && !E().courrier().length) { UI.message({ texte: T("courrier.non") }); return; } }
    if (!hote || hote !== moi) return;
    ouvrir("boite", T("rang.boite"), () => {
      const { jour } = lire(), la = E().courrier(), vieux = la.filter((c) => !c.recent);
      const lignes = (xs) => `<div>${xs.map((c) => rangee({ titre: titreCourrier(c), detail: c.neuf ? "" : dateDe(c.jour, jour), alerte: c.neuf ? T("courrier.neuf") : "", complement: c.neuf ? dateDe(c.jour, jour) : "", action: true, attrs: { "data-vi": "courrier", "data-id": c.id } })).join("")}</div>`;
      if (anciens || !vieux.length) return la.length ? lignes(la) : `<p class="t-texte">${ecrire(T("courrier.vide"))}</p>`;
      return `${la.length > vieux.length ? lignes(la.filter((c) => c.recent)) : `<p class="t-texte">${ecrire(T("rang.boiteRien"))}</p>`}<div class="vi-gestes">${bouton({ libelle: T("courrier.anciens"), genre: "texte", attrs: { "data-vi": "anciens" } })}</div>`;
    });
  }
  function montrerAnciens() {
    const n = feuille.d.querySelectorAll('[data-vi="courrier"]').length;
    anciens = true;
    feuille.d.querySelector(".feuille-corps").innerHTML = feuille.contenu();
    feuille.d.querySelectorAll('[data-vi="courrier"]')[n]?.focus();
  }
  function lireCourrier(nom) {
    const c = E().courrier().find((x) => x.id === nom);
    if (!c) return;
    ouvrir("courrier", titreCourrier(c), () => {
      const x = E().courrier().find((y) => y.id === nom) || c, choisi = x.choix?.find((r) => r.id === x.choisi);
      const suite = choisi ? `<p class="t-secondaire" data-choisi tabindex="-1">${ecrire(T("courrier.reponse", { texte: choisi.texte }))}</p>` : x.choix?.length ? x.choix.map((r) => bouton({ libelle: r.texte, genre: "second", attrs: { "data-vi": "repondre", "data-id": `${x.lettre} ${r.id}` } })).join("") : x.lien ? bouton({ libelle: x.lien.libelle, href: x.lien.href }) : "";
      return `<p class="t-secondaire">${ecrire(dateDe(x.jour, lire().jour))}</p>${x.texte.split(/\n+/).map((p) => `<p class="t-texte">${ecrire(p)}</p>`).join("")}<div class="vi-gestes">${suite}${bouton({ libelle: T("courrier.tout"), genre: "texte", attrs: { "data-vi": "ouvrir", "data-id": "boite" } })}</div>`;
    });
    E().courrierVu(nom);
  }
  /** Une réponse se donne une fois. L'habitant s'en souviendra. */
  function repondre(quoi) {
    const [lettre, choix] = quoi.split(" "), jour = E().courrier().find((x) => x.lettre === lettre)?.jour;
    if (!jour) return;
    E().retenir({ lettres: [{ id: lettre, jour, choix }] });
    if (feuille?.d.dataset.feuille === "village-courrier") { feuille.d.querySelector(".feuille-corps").innerHTML = feuille.contenu(); feuille.d.querySelector("[data-choisi]")?.focus(); }
  }

  /* ---------- L'album ---------- */
  /** Une page : ce jour-là au village, et la séance de ce jour. Une seule invitation à TITAN+, ici et nulle part ailleurs au village. */
  function ouvrirPage(jour) {
    const pages = E().album(), i = pages.findIndex((p) => p.jour === jour), p = pages[i];
    if (!p) return;
    const aller = (libelle, x) => (x ? bouton({ libelle, genre: "texte", attrs: { "data-vi": "page", "data-id": x.jour } }) : "");
    ouvrir("page", p.ouverte ? p.titre : T("album.titre"), () => {
      const voisines = `<div class="vi-pages">${aller(T("album.avant"), pages[i - 1])}${p.ouverte ? aller(T("album.apres"), pages[i + 1]) : ""}</div>`;
      if (!p.ouverte) return `<p class="t-titre">${ecrire(T("album.plus"))}</p><p class="t-secondaire">${ecrire(T("album.plusDetail"))}</p><div class="vi-gestes">${bouton({ libelle: T("album.voirPlus"), href: "/profile#titan-plus" })}</div>${voisines}`;
      return `<p class="t-secondaire">${ecrire(dateDe(p.jour, lire().jour))}</p><p class="t-titre">${ecrire(p.phrase)}</p>${p.seance ? `<div class="vi-gestes">${bouton({ libelle: T("album.seance"), genre: "second", attrs: { "data-vi": "seance", "data-id": p.seance } })}</div>` : ""}${voisines}`;
    });
    if (p.ouverte && i > 0) E().retenir({ pages: [p.jour] }); // une page ouverte le reste, même sans abonnement ; la première est à tout le monde
  }
  /** Une séance du carnet, et elle seule. */
  function ouvrirSeance(id) { const l = AR().seance(root.TitanData?.logs?.() || [], id); if (l) UI.quitter(() => root.location.assign(`/journal?session=${encodeURIComponent(l.id)}`)); }

  /* ---------- La liste ---------- */
  /** Lot K : le repos du village vient d'une convalescence (js/app/convalescence.js, en mémoire seulement). Le même bouton y met fin. */
  const soin = () => root.TitanConvalescence?.depuis() || null;
  function gesteHtml(x) {
    const g = x.geste, bloc = (titre, phrase, b) => `<section class="vi-geste" data-geste="${g.genre}"><h2 class="t-section" tabindex="-1">${ecrire(titre)}</h2><p class="t-secondaire">${ecrire(phrase)}</p>${b}</section>`;
    const seance = () => bouton({ libelle: T("seance"), seance: true, href: "/training" });
    switch (g.genre) {
      case "batir": return bloc(nom(g.id), g.sur > 1 ? etape(g) : T(`sert.${g.id}`), bouton({ libelle: T(g.verbe, { le: T(`le.${g.id}`), n: g.prix }), attrs: { "data-vi": "batir", "data-id": g.id } }));
      case "choisir": return bloc(T("geste.choisir"), T("geste.choisirPhrase", { n: x.etapes }), bouton({ libelle: T("geste.choisirBouton"), attrs: { "data-vi": "ouvrir", "data-id": "batir" } }));
      case "defendre": return bloc(T(x.attaque.grande ? "geste.defendreGrande" : "geste.defendre"), T("geste.defendrePhrase"), bouton({ libelle: T("geste.defendreBouton"), attrs: { "data-vi": "regarder" } }));
      case "reprendre": return bloc(soin() ? UI.texte("convalescence.ligne") : T("geste.reprendre"), T("geste.reprendrePhrase"), bouton({ libelle: soin() ? UI.texte("convalescence.reprendre") : T("geste.reprendreBouton"), attrs: { "data-vi": "reprendre" } }));
      default: return g.id ? bloc(T("geste.manque", { nom: nom(g.id) }), T("geste.manquePhrase", { n: g.manque }), seance()) : bloc(T("geste.seance"), T("geste.seancePhrase"), seance());
    }
  }
  /** Ce qui a changé depuis la dernière fois : trois lignes au plus, dites une fois par visite. */
  function nouvellesDe(v) {
    const n = v.nouvelles, m = v.ecran.malus;
    return [v.ecran.sansPieces && T("repos.pieces", { jour: leJour(v.ecran.sansPieces) }), ...n.arrivees.slice(-2).map((id) => T("nouvelle.arrivee", { nom: gens(id) })), n.gain && T("nouvelle.gain", { n: n.gain }), n.reparees.length && T("nouvelle.reparees", { choses: liste(n.reparees) }), v.vie?.change && T("nouvelle.vie", { nom: v.vie.change.nom || T("nouvelle.auVillage"), texte: v.vie.change.texte }),
      m?.quoi === "pacte" && T("malus.pacte", { jour: m.fin ? jourDit(m.fin) : "" })].filter(Boolean).slice(0, 3);
  }
  /** Ce que la tanière garde : la dernière trouvaille pas encore vue, sinon le compte. Rien avant que ses règles soient là, ni avec un journal incomplet. */
  function taniereDit() {
    if (!tanier) { void root.titanTrouvailles?.().then((t) => { if (t && !tanier) { tanier = t; dessiner(); } }); return {}; }
    const id = root.state?.user?.id, e = tanier.lireEtat(id, root.TitanData?.logs?.() || []), neuve = tanier.neuves(id, e).at(-1);
    return tanier.attente(id) || !e.carnet.entier ? {} : neuve ? { alerte: T("rang.taniereNeuve", { nom: tanier.nom(neuve) }) } : { detail: T("rang.taniere", { n: e.carnet.total, sur: e.carnet.sur }) };
  }
  function listeHtml(v) {
    const x = v.ecran, neufs = E().courriersNeufs(), l = ({ attrs, ...o }) => rangee({ action: true, ...o, attrs: { "data-rang": attrs["data-id"] || attrs["data-vi"], ...attrs } }), lignes = [
      x.attaque && (!x.attaque.la || x.attaque.passent > 0 || x.attaque.pieges.length > 0) && l({ titre: x.attaque.la ? T("vague.titre") : T(x.attaque.grande ? "rang.approcheGrande" : "rang.approche", { jour: jourProche(x.attaque.arrive, v.jour) }), detail: presage(x.attaque), attrs: { "data-vi": "ouvrir", "data-id": "vague" } }),
      x.degats && l({ titre: T("reparer.titre"), detail: x.degats.choses.length > L().ENTIERS ? T("reparer.nombre", { n: x.degats.choses.length }) : liste(x.degats.choses.map((c) => c.id)), attrs: { "data-vi": "ouvrir", "data-id": "reparer" } }),
      x.quete && (x.quete.etat === "offerte" ? l({ titre: T("rang.quete"), detail: T("quete.phrase", { n: x.quete.but }), attrs: { "data-vi": "ouvrir", "data-id": "quete" } }) : rangee({ titre: T("rang.quetePrise"), detail: T("rang.queteFait", { n: x.quete.fait, de: x.quete.but }) })),
      x.expedition?.dehors.length ? rangee({ titre: T("rang.dehors"), detail: T("rang.dehorsDetail", { n: x.expedition.dehors[0] }) }) : "",
      x.expedition?.libre && l({ titre: T("rang.partir"), detail: T("rang.partirDetail", { n: root.TitanVillageMoteur.EXPEDITION_JOURS }), chevron: false, attrs: { "data-vi": "partir" } }),
      l({ titre: T("rang.boite"), detail: neufs ? "" : T("rang.boiteRien"), alerte: neufs ? T("rang.boiteNeuf", { n: neufs }) : "", attrs: { "data-vi": "ouvrir", "data-id": "boite" } }),
      l({ titre: T("rang.gens"), detail: x.moment ? "" : T("rang.gensNombre", { n: x.gens.length }), alerte: x.moment ? T("rang.moment", { nom: gens(x.moment.qui) }) : "", attrs: { "data-vi": "ouvrir", "data-id": "gens" } }),
      l({ titre: T("rang.arbre"), detail: T("rang.arbreDetail"), attrs: { "data-vi": "ouvrir", "data-id": "souvenirs" } }),
      v.etat.batiments.renard > 0 && l({ titre: nom("renard"), ...taniereDit(), attrs: { "data-vi": "ouvrir", "data-id": "taniere" } }),
      x.geste.genre !== "choisir" && l({ titre: T("rang.batiments"), detail: T("rang.batimentsDetail", { n: x.batiments.filter((b) => b.niveau).length, de: x.batiments.length }), attrs: { "data-vi": "ouvrir", "data-id": "batir" } }),
      !(x.pause && x.malus?.quoi !== "pacte") && l({ titre: T("rang.autres"), detail: T(x.pacte || x.malus?.quoi === "pacte" ? "rang.autresPacte" : "rang.autresPause"), attrs: { "data-vi": "ouvrir", "data-id": "autres" } }),
    ].filter(Boolean).join("");
    return `<div class="vi-liste"><div class="vi-colonne">${arret ? `<div role="status">${l({ titre: T("rang.rouvrir"), detail: T("rang.rouvrirDetail"), attrs: { "data-vi": "basculer", "data-id": "jeu" } })}</div>` : ""}${dites?.length ? `<div class="vi-nouvelles" data-nouvelles>${dites.map((t) => `<p class="t-texte">${ecrire(t)}</p>`).join("")}</div>` : ""}${gesteHtml(x)}<div class="vi-rangs">${lignes}</div>${v.attend ? `<p class="t-legende" role="status" data-attend="${v.attend}">${ecrire(T("attend", { n: v.attend }))}</p>` : ""}<p class="t-legende"><a href="/credits">${ecrire(UI.texte("commun.licences"))}</a></p></div></div>`;
  }

  /* ---------- Le cadre isolé ---------- */
  /** Pose le jeu. sandbox sans « allow-same-origin » : pour le navigateur, il vient d'une autre origine. Il n'atteint ni la page, ni la session,
      ni le stockage, et la page ne lui répond que par messages. */
  function poserCadre(zone, seul = false) {
    const f = document.createElement("iframe"), passe = M().debit();
    f.className = "vi-cadre";
    f.title = T(seul ? "arbre.titre" : "cadre");
    f.setAttribute("sandbox", "allow-scripts");
    f.setAttribute("allow", "");
    f.referrerPolicy = "no-referrer";
    const fin = new AbortController();
    let pret = false, charges = 0;
    // seul : le cadre ne porte que l'arbre à souvenirs. Il ne reçoit alors ni les données du jeu, ni l'état du village.
    const abandonner = () => { if (seul) return finArbre(true); casse = arret = true; if (sansDessin()) return; quitterCadre(); arbre?.sortir(); arbre = null; dessiner(); };
    let minuterie = setTimeout(abandonner, ATTENTE);
    const attendre = (ms) => { clearTimeout(minuterie); minuterie = setTimeout(abandonner, ms); };
    const dire = (type, corps, dons) => f.contentWindow?.postMessage(M().ecrire(type, corps), "*", dons); // une origine isolée n'a pas de nom ; seul ce cadre reçoit
    /** Le cadre n'a aucun réseau : c'est la page qui va chercher ses fichiers et les lui donne, morceau par morceau. D'abord la base, puis les lots qu'il demande,
        chacun son tour. Avant que le village ne soit debout, un silence trop long l'abandonne ; après, un lot qui manque ne fait que manquer. */
    const patienter = (ms) => { if (!("pret" in f.dataset)) attendre(ms); };
    async function lireFichier(adresse, lot) {
      patienter(LENT);
      const r = await fetch(adresse, { signal: fin.signal });
      if (!r.ok) throw new Error(String(r.status));
      for (const lecteur = r.body.getReader(); ;) {
        const { done, value } = await lecteur.read();
        if (done) break;
        patienter(LENT);
        const { buffer: octets } = value.byteLength === value.buffer.byteLength ? value : value.slice();
        dire("donnees", { ...lot, octets }, [octets]);
      }
      patienter(DEBOUT);
      dire("donnees", { ...lot, fin: true });
    }
    let suite = null;
    const nourrir = () => { suite = lireFichier(DONNEES).catch(() => { if (!fin.signal.aborted) abandonner(); }); };
    function apporter(lots) {
      for (const lot of lots) suite = suite.then(() => (fin.signal.aborted ? null : lireFichier(`${LOTS}${lot}.bin`, { lot }).catch(() => { if (!fin.signal.aborted) dire("donnees", { lot, absent: true }); })));
    }
    function entendre(e) {
      if (e.source !== f.contentWindow || e.origin !== "null") return;
      const m = M().lire(e.data);
      if (!m || !passe(performance.now())) return;
      if (m.type === "pret") { if (!pret) { pret = true; if (seul) { attendre(ATTENTE); envoyerArbre(); } else { envoyer(); nourrir(); } } return; }
      if (m.type === "debout") { clearTimeout(minuterie); f.dataset.pret = ""; cadre.dessine = m.dessine; return; }
      if (m.type === "panne") { abandonner(); return; }
      if (!pret) return;
      if (m.type === "besoin") { if (suite) apporter(m.lots); return; }
      if (entendreArbre(m, () => clearTimeout(minuterie)) || seul) return;
      if (m.type === "geste") {
        try { raconter(E().agir(m.action)); } catch (x) { dire("refus", { n: m.n, code: String(x.code || "INCONNU"), phrase: refusDit(x.code) }); }
      } else if (m.type === "parler") {
        if (lire().ecran.gens.includes(m.id)) dire("parole", { id: m.id, texte: motDe(m.id) });
      } else if (m.type === "ouvrir") {
        if (m.quoi === "seance") root.location.assign("/training"); else if (m.quoi === "liste") basculer(true); else FEUILLES[m.quoi]();
      } else if (m.type === "vu") {
        const vie = E().aVoir();
        if (m.nouvelles) E().raconte();
        E().aVu({ change: vie?.change?.id === m.change ? vie.change : undefined, surprises: m.surprises && (vie?.surprises || []).filter((s) => m.surprises.includes(s.id)), dite: m.dite });
      }
    }
    function envoyer(evenements = []) {
      const v = pret && !seul && lire();
      if (!v) return;
      dire("etat", { etat: v.etat, jour: v.jour, ecran: v.ecran, vie: v.vie, evenements, calme: calme(), langue: "fr", textes: textesDuJeu(v), courrier: E().courriersNeufs() });
    }
    // Un cadre qui se recharge ou qui part ailleurs n'est plus le nôtre.
    f.addEventListener("load", () => {
      if (++charges > 1) { abandonner(); return; }
      if (!pret) { clearTimeout(minuterie); minuterie = setTimeout(abandonner, SILENCE); } // la page du jeu est là : il se présente tout de suite, ou jamais
    });
    root.addEventListener("message", entendre);
    const tete = sousLaTete(zone);
    f.src = ADRESSE;
    zone.append(f);
    cadre = { f, envoyer, dessine: [], dire, pret: () => pret, retirer: () => { fin.abort(); tete.disconnect(); clearTimeout(minuterie); root.removeEventListener("message", entendre); f.remove(); } };
  }
  /* ---------- L'arbre à souvenirs ---------- */
  /** Il s'ouvre dans le même cadre isolé, par-dessus le jeu ou seul depuis la liste. Les bulles sont à tout le monde. Il ne reçoit ses souvenirs qu'au moment
      où la personne y entre, et n'ouvre rien lui-même : il dit ce qui est touché. */
  async function entrerDansArbre() {
    if (arbre || !hote) return;
    const moi = (arbre = { dernier: "", la: false, minuterie: 0, sortir: () => {} }), encore = () => arbre === moi && hote;
    try {
      await Promise.all([lesTextes(), E().lireMemoire()]);
    } catch { if (encore()) { arbre = null; cadre?.dire("souvenirs", { entree: null }); UI.message({ texte: T("arbre.non") }); } return; } // le jeu attend au pied de l'arbre : lui rendre la main
    if (!encore()) return;
    moi.sortir = UI.empiler({ fermer: () => finArbre(), vivante: () => arbre === moi });
    if (cadre) { moi.minuterie = setTimeout(() => finArbre(true), ATTENTE); envoyerArbre(); return; }
    moi.seul = true;
    dessiner();
  }
  /** Rejoué à chaque changement du carnet : l'arbre garde sa place et sa bulle ouverte. Rien ne part si rien n'a changé. */
  function envoyerArbre() {
    const entree = E().entreeArbre(), dit = entree && JSON.stringify([entree.souvenirs, entree.attend, entree.masques]);
    if (!entree || !cadre?.pret() || dit === arbre.dernier) return; // avant « pret », personne n'écoute : le message serait perdu
    arbre.dernier = dit;
    cadre.dire("souvenirs", { entree, calme: calme() || arbre.simple === true });
  }
  /** L'arbre dessiné n'a pas pu s'ouvrir : les mêmes souvenirs en liste, dans un cadre neuf et sans carte graphique. Une seule fois. */
  function sansDessin() {
    if (!arbre || arbre.simple || calme()) return false;
    clearTimeout(arbre.minuterie);
    Object.assign(arbre, { simple: true, seul: true, la: false, dernier: "" });
    quitterCadre();
    dessiner();
    return true;
  }
  /** rate : il ne s'est pas ouvert. */
  function finArbre(rate = false) {
    const a = arbre;
    if (!a || (rate && sansDessin())) return;
    arbre = null;
    clearTimeout(a.minuterie);
    a.sortir();
    if (a.seul) quitterCadre(); else cadre?.dire("souvenirs", { entree: null });
    if (rate) UI.message({ texte: T("arbre.non") });
    dessiner();
    if (a.seul) hote?.zone.querySelector('[data-rang="souvenirs"]')?.focus({ preventScroll: true }); else cadre?.f.focus({ preventScroll: true });
  }
  /** Rend vrai si le message venait de l'arbre. */
  function entendreArbre(m, ouvert) {
    if (!["arbre", "seance", "page", "masquer", "remettre"].includes(m.type)) return false;
    if (!arbre) return true;
    if (m.type === "arbre") { if (m.ouvert) { arbre.la = true; hote?.titre(T("arbre.titre"), "", ""); clearTimeout(arbre.minuterie); if (arbre.seul) { ouvert(); cadre.f.dataset.pret = ""; } } else finArbre(m.echec === true); return true; }
    if (m.type === "masquer" || m.type === "remettre") E().cacher(m.type === "masquer" ? [m.id] : m.ids, m.type === "masquer");
    else if (m.type === "seance") ouvrirSeance(m.id);
    else ouvrirPage(m.jour);
    return true;
  }
  const quitterCadre = () => { cadre?.retirer(); cadre = null; };
  /** Le jeu commence où finit l'en-tête, dont la hauteur change avec la taille du texte et le bandeau. */
  function sousLaTete(zone) {
    const page = zone.closest(".cr-main"), tete = [...page.children].filter((x) => x.matches(".asc-page-head, .coq-bandeau"));
    const mesurer = () => zone.style.setProperty("--vi-tete", `${Math.max(0, ...tete.map((x) => Math.ceil(x.getBoundingClientRect().bottom - page.getBoundingClientRect().top)))}px`);
    const vue = new ResizeObserver(mesurer);
    for (const x of tete) vue.observe(x);
    mesurer();
    return vue;
  }
  /** Les mots du jeu : le bouton du moment, la fiche de chaque bâtiment, et ce qui a changé, dit une fois par visite. */
  function textesDuJeu(v) {
    const x = v.ecran, h = document.createElement("div"), nouvelles = (dites ??= nouvellesDe(v));
    h.innerHTML = gesteHtml(x);
    return {
      titre: h.querySelector("h2").textContent, phrase: h.querySelector(x.geste.genre === "reprendre" && soin() ? "h2" : "p").textContent, bouton: h.querySelector(".bt").textContent, nouvelles,
      noms: Object.fromEntries(x.batiments.map((b) => [b.id, nom(b.id)])), fiches: Object.fromEntries(x.batiments.map((b) => [b.id, ficheDe(b.id, x)])),
      parade: (x.attaque && parade(x.attaque)) || null, thais: T("vague.thais"),
      faits: Object.fromEntries(x.batiments.map((b) => [b.id, T("bati.leve", { nom: nom(b.id), n: Math.max(1, b.niveau) })])),
    };
  }

  /* ---------- L'écran ---------- */
  function basculer(enListeVoulue) {
    arret = false;
    if (!enListeVoulue) casse = false;
    try { if (enListeVoulue) root.localStorage.setItem(CLE_LISTE, "1"); else root.localStorage.removeItem(CLE_LISTE); } catch { casse = enListeVoulue; }
    dessiner();
    hote?.zone.querySelector(enListeVoulue ? ".vi-geste > h2" : ".vi-cadre")?.focus({ preventScroll: true });
  }
  function dessiner() {
    if (!hote?.zone.isConnected || hote.zone.hidden) return;
    const { zone, titre } = hote, v = lire(), statut = E().statut();
    const carnet = boutonIcone({ icone: "journal", nom: UI.texte("aventure.carnet"), href: "#carnet", attrs: { "data-vers": "carnet" } });
    if (!v) {
      quitterCadre();
      titre(T("titre"), "", carnet);
      UI.poser(zone, `<div class="vi-liste"><div class="vi-colonne">${["erreur", "appareil"].includes(statut) ? `<p class="t-texte" role="alert">${ecrire(T(statut === "appareil" ? "place" : "absent"))}</p>${bouton({ libelle: UI.texte("commun.reessayer"), attrs: { "data-vi": "relire" } })}` : UI.squelette({ nombre: 3 })}</div></div>`);
      return;
    }
    if (arbre?.seul) {
      titre(T("arbre.titre"), "", "");
      if (cadre?.f.isConnected) envoyerArbre(); else { UI.poser(zone, ""); poserCadre(zone, true); }
      return;
    }
    const la = enListe();
    // Dans le jeu, le compteur de pièces est à l'image : une seule fois sur l'écran.
    titre(T("titre"), la ? T("pieces", { n: v.ecran.pieces }) : "", boutonIcone({ icone: la ? "map" : "menu", nom: T(la ? "versJeu" : "versListe"), attrs: { "data-vi": "basculer", "data-id": la ? "jeu" : "liste" } }) + carnet);
    if (la) {
      quitterCadre();
      if (!dites) { dites = nouvellesDe(v); if (v.vie?.change) E().aVu({ change: v.vie.change }); E().raconte(); }
      UI.poser(zone, listeHtml(v));
    } else if (cadre?.f.isConnected) { cadre.envoyer(); if (arbre) envoyerArbre(); }
    else { UI.poser(zone, ""); poserCadre(zone); }
  }

  const GESTES = { batir: (id) => ({ v: "batir", id }), finir: (id) => ({ v: "finir", id }), reparer: (id) => ({ v: "reparer", ...(id && { id }) }), poser: (piege) => ({ v: "poser", piege }), parer: (l) => ({ v: "parer", pieges: l.split(",") }), retirer: (piege) => ({ v: "retirer", piege }) };
  /** Rend vrai si le bouton est à nous. */
  function toucher(b) {
    const { vi, id } = b.dataset;
    if (!vi) return false;
    if (vi === "ouvrir") FEUILLES[id]();
    else if (vi === "fiche" || vi === "payer") FEUILLES[vi](id);
    else if (vi === "parler") parler(id);
    else if (vi === "courrier") lireCourrier(id);
    else if (vi === "anciens") montrerAnciens();
    else if (vi === "repondre") repondre(id);
    else if (vi === "page") ouvrirPage(id);
    else if (vi === "seance") ouvrirSeance(id);
    else if (vi === "basculer") basculer(id === "liste");
    else if (vi === "relire") void E().relire();
    else depuisFeuille(GESTES[vi]?.(id) || { v: vi });
    return true;
  }
  /** Appelé par l'onglet Aventure à chaque dessin. titre(nom, compte, outils) écrit l'en-tête commun. */
  function montrer(zone, titre) {
    const arrivee = hote?.zone !== zone;
    hote = { zone, titre };
    dessiner();
    if (arrivee) void E().relire().then(releve);
  }
  /** Le courrier du jour arrive sans rien ouvrir : le drapeau de la boîte se lève, c'est tout. */
  const releve = () => { if (hote) void E().relever(lesTextes).catch(() => {}); };
  function quitter() { const a = arbre; arbre = null; clearTimeout(a?.minuterie); a?.sortir(); quitterCadre(); feuille?.d.close(); hote = null; dites = null; }

  root.addEventListener("titan:village-updated", (e) => {
    if (e.detail?.refuses?.length) UI.message({ texte: T("refuse") });
    if (cadre && e.detail?.evenements && hote) { cadre.envoyer(e.detail.evenements); if (arbre) envoyerArbre(); } else dessiner();
  });
  root.addEventListener("titan:village-updated", (e) => { if (e.detail?.evenements) releve(); }); // un nouvel habitant laisse un mot
  for (const ev of ["online", "titan:convalescence", "titan:annonces"]) root.addEventListener(ev, () => { if (hote) dessiner(); });
  void root.titanConvalescence?.();
  root.addEventListener("titan:account-changing", quitter);
  root.TitanVillagePage = { montrer, quitter, toucher };
})(window);
