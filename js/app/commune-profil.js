/* TITAN · Autour de la Cordée (mission N8 ; HUMAN DESIGN III, lot L6) : le profil sportif, privé tant qu'on ne l'ouvre pas à ses relations, la
   régularité entre volontaires, plafonnée à cinq jours par semaine, les avis du téléphone, et le refuge d'un club, qui grandit à chaque
   saison finie. Demandé avec js/app/commune.js. */
(function (root) {
  "use strict";
  const C = root.TitanCommunaute, G = root.TitanCommune, UI = root.TitanUI, K = root.TitanCordeeCommune, S = root.TitanSorties;
  if (!C || !G || !UI || !K || !S) return;
  const { rpc, faire, gestes, formes, portrait } = C;
  const { ecrire } = UI;
  const { bouton, DIALOGUE } = G;
  const T = (cle, v) => UI.texte(`commune.profil.${cle}`, v), R = (cle, v) => UI.texte(`commune.regularite.${cle}`, v), N = (cle, v) => UI.texte(`commune.avis.${cle}`, v);
  const objet = (r) => (r && typeof r === "object" && !Array.isArray(r) ? r : {});
  const mien = G.lire("titan_sport_profile_v1", objet), rythme = G.lire("titan_regularity_v1", objet), avis = G.lire("titan_notice_prefs_v1", objet, { params: () => ({ p: null }) });
  const NIVEAUX = ["debut", "regulier", "avance"], BUTS = ["compagnie", "progresser", "decouvrir", "reprendre"];

  /* ---------- Le profil d'une relation, dans sa fiche ---------- */
  const profils = new Map(), refuges = new Map();
  const parId = (table, nom, param, id) => { if (!table.has(id)) table.set(id, G.lire(nom, (r) => r || {}, { params: () => ({ [param]: id }), fraicheur: 300000 })); return table.get(id); };
  function personneHtml(id) {
    if (!G.ouverte() || !id) return "";
    const lu = parId(profils, "titan_sport_profile_v1", "p_user", id), p = lu.valeur() || {};
    if (!lu.lue() && !lu.enCours()) void lu.demander();
    const lignes = [(p.sports || []).map(S.sport).join(", "), [p.level ? T(`niveau.${p.level}`) : "", p.seeks ? S.minuscule(T(`but.${p.seeks}`)) : "", p.area || ""].filter(Boolean).join(", ")].filter(Boolean);
    return `${lignes.length ? `<div data-profil-sportif>${lignes.map((l) => `<p class="t-texte">${ecrire(l)}</p>`).join("")}</div>` : ""}${bouton(UI.texte("commune.fil.proposer"), "cv-proposer", { genre: "second", attrs: { "data-qui": id, "data-sport": p.sports?.[0] || "", ...DIALOGUE } })}`;
  }

  /* ---------- Le mien ---------- */
  let n = {};
  const redessiner = () => C.redessinerFeuilles();
  function profilHtml() {
    if (!mien.lue()) return mien.panne() ? `<p class="t-texte">${ecrire(mien.panne())}</p>` : UI.squelette({ nombre: 3 });
    const sports = [...new Set([...n.sports, ...S.siens("")])];
    return `<form class="cm-forme" data-forme="pf-profil" novalidate><p class="t-texte">${ecrire(T("phrase"))}</p>
      <div class="cm-groupe"><p class="t-secondaire">${ecrire(T("sports"))}</p><div class="puces" role="group" aria-label="${ecrire(T("sports"))}">${sports.map((id) => UI.filtre({ libelle: S.sport(id), actif: n.sports.includes(id), attrs: { "data-geste": "pf-sport", "data-id": id } })).join("")}${UI.filtre({ libelle: UI.texte("commune.sorties.autreSport"), attrs: { "data-geste": "pf-sport", "data-id": "autre" } })}</div></div>
      ${S.puces(T("rythme"), NIVEAUX.map((id) => ({ id, libelle: T(`niveau.${id}`) })), n.level, "pf-niveau")}${S.puces(T("cherche"), BUTS.map((id) => ({ id, libelle: T(`but.${id}`) })), n.seeks, "pf-but")}
      ${UI.champ({ id: "pf-region", libelle: T("region"), valeur: n.area, gris: T("regionGris"), taille: "texte", clavier: "text", attrs: { name: "region", maxlength: 40 } })}
      ${UI.interrupteur({ libelle: T("visible"), detail: T("visibleDetail"), coche: n.visible, attrs: { "data-geste": "pf-visible" } })}${C.REFUS}${UI.bouton({ libelle: C.T("equipe.enregistrer"), envoi: true })}</form>`;
  }
  const depart = () => { const p = mien.valeur() || {}; n = { sports: [...(p.sports || [])], level: p.level || "", seeks: p.seeks || "", area: p.area || "", page: p.page || "", visible: p.visible === true, regularity: p.regularity === true }; };
  async function ouvrir() {
    depart();
    C.feuille({ titre: T("titre"), attrs: { "data-profil": "" }, html: profilHtml });
    if (!mien.lue()) { await mien.demander(); depart(); redessiner(); }
  }
  gestes["pf-ouvrir"] = () => ouvrir();
  const basculer = (id) => { const i = n.sports.indexOf(id); if (i >= 0) n.sports.splice(i, 1); else if (n.sports.length < 6) n.sports.push(id); else UI.message({ texte: T("six") }); redessiner(); };
  gestes["pf-sport"] = async (b) => {
    if (b.dataset.id !== "autre") return basculer(b.dataset.id);
    const id = await S.tousLesSports();
    if (id && !n.sports.includes(id)) basculer(id);
  };
  gestes["pf-niveau"] = (b) => { n.level = n.level === b.dataset.id ? "" : b.dataset.id; redessiner(); };
  gestes["pf-but"] = (b) => { n.seeks = n.seeks === b.dataset.id ? "" : b.dataset.id; redessiner(); };
  gestes["pf-visible"] = () => { n.visible = !n.visible; };
  const garder = (b, suite) => faire(b, (j) => rpc("titan_sport_profile_save_v1", { p: n }, j), { relire: false, ...suite }).then((r) => { if (r.ok) mien.poser(objet(r.valeur)); return r; });
  formes["pf-profil"] = async (f, champ) => { n.area = champ("region"); const { ok } = await garder(f.querySelector("[type=submit]"), { dit: T("garde"), social: n.visible }); if (ok) C.fermer(f); };

  /* ---------- La régularité : face à soi, puis entre volontaires ---------- */
  function regulariteHtml() {
    if (!rythme.lue()) return rythme.panne() ? C.enPanne(R("erreur"), "regularite") : UI.squelette({ nombre: 3 });
    const v = rythme.valeur() || {}, m = v.mine || {}, liste = v.list;
    const jours = (x) => C.T("jours", { n: Number(x) || 0 });
    return `<div data-regularite><p class="t-section">${ecrire(R("mienne", { jours: jours(m.now) }))}</p><p class="t-secondaire">${ecrire(R("avant", { jours: jours(m.before) }))}</p></div>
      ${liste ? `<ol class="cm-liste">${liste.map((p) => `<li class="lig${p.me ? " moi" : ""}">${portrait(G.visage(p))}<span class="c"><span class="t-ligne">${ecrire(G.nomDe(p))}</span></span><span class="t-secondaire">${ecrire(jours(p.days))}</span></li>`).join("")}</ol>${liste.length < 2 ? `<p class="t-texte">${ecrire(R("seul"))}</p>` : ""}<p class="t-secondaire">${ecrire(R("calcul"))}</p>${bouton(R("quitter"), "pf-regularite", { genre: "texte", petit: true })}` : `<p class="t-texte">${ecrire(R("phrase"))}</p>${bouton(R("participer"), "pf-regularite", { genre: "second" })}`}`;
  }
  gestes["pf-regularite"] = async (b) => {
    const { ok } = await faire(b, async (j) => { await mien.demander(); if (!mien.lue()) throw new Error("PROFILE_UNREAD"); depart(); n.regularity = !n.regularity; const r = await rpc("titan_sport_profile_save_v1", { p: n }, j); mien.poser(objet(r)); await rythme.demander(true); return r; }, { relire: false, social: !rythme.valeur()?.list });
    if (ok) C.dessiner();
  };
  C.relectures.regularite = () => rythme.demander(true);

  /* ---------- Les avis du téléphone : cinq motifs, un par jour au plus, jamais la nuit ---------- */
  gestes["pf-avis"] = () => { void avis.demander().then(redessiner); C.feuille({ titre: N("titre"), attrs: { "data-avis": "" }, html: () => {
    const v = avis.valeur();
    if (!avis.lue()) return avis.panne() ? `<p class="t-texte">${ecrire(avis.panne())}</p>` : UI.squelette({ nombre: 4 });
    return `<p class="t-texte">${ecrire(v.devices ? N("phrase") : C.T("avisSansTelephone"))}</p>${K.MOTIFS.map((m) => UI.interrupteur({ libelle: N(`motif.${m}`), detail: N(`motifDetail.${m}`), coche: v[m] !== false, attrs: { "data-avis-motif": m } })).join("")}${S.puces(N("parJour"), [1, 2, 3].map((x) => ({ id: x, libelle: String(x) })), v.perDay, "pf-par-jour")}<p class="t-secondaire">${ecrire(N("nuit"))}</p>`;
  } }); };
  const reglerAvis = async (b, change) => {
    const { ok, valeur } = await faire(b, (j) => rpc("titan_notice_prefs_v1", { p: { ...avis.valeur(), ...change } }, j), { relire: false });
    if (ok) avis.poser(objet(valeur));
    redessiner();
    return ok;
  };
  gestes["pf-par-jour"] = (b) => reglerAvis(b, { perDay: Number(b.dataset.id) });
  document.addEventListener("change", (e) => {
    const i = e.target instanceof HTMLInputElement ? e.target : null, motif = i?.dataset.avisMotif;
    if (motif) void reglerAvis(i, { [motif]: i.checked }).then((ok) => { if (!ok && i.isConnected) i.checked = avis.valeur()?.[motif] !== false; });
  });

  /* ---------- Le refuge d'un club ---------- */
  function refugeHtml(club) {
    if (!G.ouverte()) return "";
    const lu = parId(refuges, "titan_club_refuge_v1", "p_club", club), v = lu.valeur();
    if (!lu.lue() && !lu.enCours()) void lu.demander();
    if (!v || v.seasons === undefined) return "";
    const s = Number(v.seasons) || 0;
    return `<section class="cv-refuge" data-refuge="${s}"><div class="cv-carte">${G.image(`${G.IMAGES}salle-${Math.min(3, s)}.webp`)}<span class="cv-sur"><span class="cv-bas"><span class="t-ligne">${ecrire(UI.texte("commune.refuge.titre"))}</span><span class="t-secondaire">${ecrire(s ? UI.texte("commune.refuge.saisons", { n: s }) : UI.texte("commune.refuge.debut"))}</span></span></span></div></section>`;
  }

  root.TitanProfilSportif = {
    personneHtml, refugeHtml, regulariteHtml, ouvrir, lireRegularite: (force) => rythme.demander(force),
    optionsHtml: () => (G.ouverte() ? `${UI.rangee({ titre: T("titre"), action: true, attrs: { "data-geste": "pf-ouvrir", ...DIALOGUE } })}${UI.rangee({ titre: N("titre"), action: true, attrs: { "data-geste": "pf-avis", ...DIALOGUE } })}` : ""),
    oublier: () => { [mien, rythme, avis, ...profils.values(), ...refuges.values()].forEach((l) => l.oublier()); profils.clear(); refuges.clear(); n = {}; },
  };
})(window);
