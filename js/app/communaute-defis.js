/* TITAN · Les défis (HUMAN DESIGN III, lot L6) : ceux qui courent, ceux que l'on reçoit, en lancer un. « Ensemble » et « Face à face » passent
   par la même fonction du serveur ; seul l'affichage change : additionner, ou comparer. Un défi « Ensemble » se reconnaît au début de son
   nom, dans les trois langues de l'application. Aucun calcul ici : les progrès viennent du serveur. */
(function (root) {
  "use strict";
  const C = root.TitanCommunaute, UI = root.TitanUI;
  if (!C || !UI) return;
  const { rpc, faire, gestes, formes, vues, portrait } = C;
  const T = (cle, v) => C.T(`defis.${cle}`, v), N = (cle, v) => C.T(`nouveau.${cle}`, v), K = (cle, v) => C.T(`commun.${cle}`, v);
  const { esc, ecrire } = UI;
  const F = () => root.TitanFormat, SP = () => root.TitanSports;
  const JOUR = 86400000, ENSEMBLE = /^(Ensemble|Together|Gemeinsam)(?!\p{L})/u;
  const MESURES = ["effort_minutes", "active_days", "sessions", "distance_km"], SPORTS = ["running", "cycling", "walking", "hiking", "trail", "swimming"];
  const DEPART = { effort_minutes: 300, active_days: 4, sessions: 4, distance_km: 30 }, UNITES = { effort_minutes: "minutes", active_days: "jours", sessions: "seances", distance_km: "km" };
  const Duo = () => root.TitanBuddy, Corde = () => root.TitanCordeeView, Liens = () => root.TitanDuels;

  /* ---------- Les mots d'un défi ---------- */
  const valeur = (mesure, n) => {
    const v = Math.max(0, Number(n) || 0);
    return mesure === "effort_minutes" ? (v < 1 ? "0 min" : F().duration(v)) : mesure === "distance_km" ? `${F().number(v, v % 1 && v < 100 ? 1 : 0)} km` : C.T(mesure === "sessions" ? "seances" : "jours", { n: v });
  };
  const reste = (iso) => { const n = Math.max(0, Math.ceil((new Date(iso) - Date.now()) / JOUR)); return n <= 1 ? T("dernier") : T("reste", { n }); };
  function fin(iso) {
    const d = new Date(iso);
    return d - Date.now() < 7 * JOUR ? T("jusqua", { jour: d.toLocaleDateString("fr-FR", { weekday: "long" }) }) : T("jusquau", { jour: d.toLocaleDateString("fr-FR", { day: "numeric", month: "long" }) });
  }
  const estEnsemble = (c) => ENSEMBLE.test(c.title || "");
  const membres = (c) => (c.members || []).filter((m) => m.status === "joined");
  const moi = (c) => (c.members || []).find((m) => m.id && m.id === C.compte()) || null;
  const autres = (c) => membres(c).filter((m) => m.id && m.id !== C.compte());
  const somme = (c) => membres(c).reduce((s, m) => s + (Number(m.progress) || 0), 0);
  /** Une personne que je ne connais pas compte pour le serveur, mais je ne vois pas sa part : la somme est alors un minimum. */
  const partielle = (c) => membres(c).some((m) => m.progress === null || m.progress === undefined);
  const visage = (m) => (m?.id === C.compte() ? C.moiMeme() : C.connue(m?.id) || m || { name: "?" });
  const nomDe = (m) => (m.id && m.id === C.compte() ? C.T("toi") : m.id ? m.name : T("nonNomme"));
  const atteint = (c) => (estEnsemble(c) ? somme(c) : Number(moi(c)?.progress) || 0) >= Number(c.target);
  const defis = () => C.donnees()?.challenges || [];
  const defi = (id) => defis().find((c) => c.id === id) || null;
  const recus = () => defis().filter((c) => c.status !== "ended" && c.my_status === "invited");
  const enCours = () => defis().filter((c) => c.status !== "ended" && c.my_status === "joined").sort((a, b) => new Date(a.ends_at) - new Date(b.ends_at));

  /* ---------- Les morceaux ---------- */
  const visages = (liste) => `<span class="cm-visages">${liste.slice(0, 3).map((p) => portrait(p)).join("")}</span>`;
  /** Une barre découpée quand les pas se comptent, pleine sinon. */
  const avance = (v, max, nom) => (max > 14 || max % 1 ? UI.barre({ valeur: v, max, nom, ton: "espace" }) : `<div class="cm-pas" role="progressbar" aria-label="${esc(nom)}" aria-valuemin="0" aria-valuemax="${max}" aria-valuenow="${Math.min(max, Math.floor(v))}">${Array.from({ length: max }, (_, i) => `<i${i < Math.floor(v) ? ' class="on"' : ""}></i>`).join("")}</div>`);
  const blocHtml = ({ titre, jours, qui, fait, but, barre, phrase, geste, id = "" }) => `<button type="button" class="bloc cm-bloc" data-geste="${geste}"${id ? ` data-id="${esc(id)}"` : ""} aria-haspopup="dialog"><span class="cm-bloc-tete"><span class="t-section">${ecrire(titre)}</span><span class="t-secondaire">${ecrire(jours)}</span></span><span class="cm-bloc-corps">${visages(qui)}${avance(fait, but, barre)}</span><span class="t-texte">${ecrire(phrase)}</span></button>`;
  function ensembleCarte(c) {
    const fait = somme(c), but = Number(c.target);
    return { titre: String(c.title).replace(/^(?:Ensemble|Together|Gemeinsam)[, :]*/u, "").replace(/^./u, (l) => l.toUpperCase()) || c.title, jours: reste(c.ends_at), qui: membres(c).map(visage), fait, but, barre: T("progressionEnsemble"),
      phrase: fait >= but ? T("atteint") : partielle(c) ? T("auMoins", { valeur: valeur(c.metric, fait) }) : !autres(c).length ? T("attendReponses") : T("manque", { valeur: valeur(c.metric, but - fait) }), geste: "defi", id: c.id };
  }
  /** « Toi 34 km, Inès 29 km » : moi, puis le plus avancé des autres. Deux nombres, jamais plus. */
  function rangDefi(c) {
    const m = moi(c), face = autres(c).sort((a, b) => (Number(b.progress) || 0) - (Number(a.progress) || 0))[0];
    const titre = estEnsemble(c) ? c.title : `${C.T("toi")} ${valeur(c.metric, m?.progress)}${face ? `, ${C.prenom(face.name)} ${valeur(c.metric, face.progress)}` : ""}`;
    const qui = face || (c.members || []).find((x) => x.id && x.id !== C.compte());
    return UI.rangee({ visuel: qui ? portrait(visage(qui)) : UI.sport({ icone: "bolt", famille: "", cadre: true }), titre, detail: estEnsemble(c) ? `${valeur(c.metric, somme(c))}, ${fin(c.ends_at)}` : `${c.title}, ${fin(c.ends_at)}`, action: true, attrs: { "data-geste": "defi", "data-id": c.id, "aria-haspopup": "dialog" } });
  }
  const icone = (nom) => `<span class="sp cadre">${UI.icone(nom)}</span>`;

  /* ---------- Ce que l'on reçoit : une réponse, deux boutons ---------- */
  function recuDefi(c) {
    const de = autres(c)[0] || (c.members || []).find((m) => m.id && m.id !== C.compte());
    return { id: c.id, qui: de ? [visage(de)] : [], titre: de ? T(estEnsemble(c) ? "recuEnsemble" : "recu", { nom: C.prenom(de.name) }) : T("recuDe"), detail: `${T("objectif", { valeur: `${valeur(c.metric, c.target)}${c.sport ? ` (${(SP()?.label?.(c.sport) || c.sport).toLowerCase()})` : ""}` })}, ${reste(c.ends_at).toLowerCase()}`,
      boutons: (premier) => `${UI.bouton({ libelle: T("relever"), genre: premier ? "principal" : "second", petit: true, attrs: { "data-geste": "defi-repondre", "data-id": c.id, "data-action": "join" } })}${UI.bouton({ libelle: T("refuser"), genre: "second", petit: true, attrs: { "data-geste": "defi-repondre", "data-id": c.id, "data-action": "decline" } })}` };
  }
  function recusHtml() {
    const tous = [Duo()?.recu?.(), ...recus().map(recuDefi), ...(Corde()?.recues?.() || [])].filter(Boolean);
    return tous.map((r, i) => `<div class="cm-demande" data-recu="${esc(r.id || "duo")}"><div class="lig">${r.qui.length ? portrait(r.qui[0]) : r.icone ? icone(r.icone) : ""}<span class="c"><span class="t-ligne">${ecrire(r.titre)}</span><span class="t-secondaire">${ecrire(r.detail)}</span></span></div><div class="duo">${r.boutons(i === 0)}</div></div>`).join("");
  }
  gestes["defi-repondre"] = async (b) => {
    const { id, action } = b.dataset;
    if (action === "leave") {
      const c = defi(id);
      return c && C.confirmer({ titre: T("quitterTitre", { titre: c.title }), phrase: T("quitterPhrase"), oui: T("quitterOui") }, (j) => rpc("titan_challenge_respond", { p_id: id, p_action: "leave" }, j), { dit: T("quitte") });
    }
    return faire(b, (j) => rpc("titan_challenge_respond", { p_id: id, p_action: action }, j).then((r) => { if (action === "join" && C.courant(j)) root.TitanAnalytics?.track("challenge_joined"); return r; }), { dit: T(action === "join" ? "releve" : "refuse"), social: action === "join" });
  };

  /* ---------- Avec tout TITAN : la quête de la semaine, l'objectif collectif, le défi du moment ---------- */
  function expedition() {
    const x = C.donnees()?.expedition;
    if (!x) return null;
    const m = x.me || {}, date = (iso) => new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "long" });
    return { id: "expedition", titre: x.title, detail: x.story || "", valeur: Number(x.collective_minutes) || 0, but: Number(x.collective_goal) || 0, membres: Number(x.participants) || 0, dedans: m.joined === true, part: Number(m.minutes) || 0, ouvert: x.status !== "ended", fait: Number(x.collective_minutes) >= Number(x.collective_goal),
      note: x.status === "upcoming" ? K("commence", { jour: date(x.starts_at) }) : x.status === "ended" ? K("fini") : K("jusquau", { jour: date(x.ends_at) }),
      plus: x.reward_title ? (m.personal_done ? T("titreAcquis", { titre: x.reward_title }) : T("titrePossible", { titre: x.reward_title, jours: C.T("jours", { n: Number(x.personal_days) || 0 }), effort: F().duration(x.personal_minutes) })) : "",
      sansSortie: true, participer: (j) => rpc("titan_expedition_join", { p_id: x.id }, j) };
  }
  const tousCommuns = () => [root.TitanCommonQuest?.carte?.(), root.TitanWorldGoal?.carte?.(), expedition()].filter(Boolean);
  /** F11 : à moins de cinquante personnes, un seul objectif avance mieux que trois (js/core/semaine-amis.js). */
  const communs = () => root.TitanSemaineAmis.communs(tousCommuns());
  const PARTS = [0.001, 0.15, 0.29, 0.42, 0.58, 0.71, 0.85, 1];
  const chemin = (v, but) => root.TITAN_TEXTES.communaute.part[PARTS.filter((x) => (but > 0 ? v / but : 0) >= x).length];
  const resume = (k) => T("chemin", { personnes: C.T("personnes", { n: k.membres }).replace(String(k.membres), F().number(k.membres)), part: chemin(k.valeur, k.but) });
  /** La rangée dit l'essentiel : celui auquel je participe, sinon le premier ouvert. */
  function communRangee() {
    const liste = communs(), k = liste.find((x) => x.dedans && x.ouvert) || liste.find((x) => x.ouvert) || liste[0];
    return k ? UI.rangee({ visuel: icone("globe"), titre: T("avecTous"), detail: resume(k), action: true, attrs: { "data-geste": "communs", "data-ancre": "expedition", "aria-haspopup": "dialog" } }) : "";
  }
  function communHtml(k, plein) {
    const boutons = [
      k.ouvert && !k.dedans ? UI.bouton({ libelle: K("rejoindre"), genre: plein ? "principal" : "second", attrs: { "data-geste": "commun-participer", "data-id": k.id, "data-oui": "true", "aria-label": `${K("rejoindre")} : ${k.titre}` } }) : "",
      k.partage && root.TitanCard ? UI.bouton({ libelle: C.T("partager"), genre: "second", icone: "share", attrs: { "data-geste": "commun-partager", "data-id": k.id } }) : "",
      k.ouvert && k.dedans && !k.sansSortie ? UI.bouton({ libelle: K("quitter"), genre: "texte", petit: true, attrs: { "data-geste": "commun-participer", "data-id": k.id, "data-oui": "false", "aria-label": `${K("quitter")} : ${k.titre}` } }) : "",
    ].join("");
    return `<section class="cm-commun" data-commun="${k.id}" aria-labelledby="commun-${k.id}"><h3 class="t-section" id="commun-${k.id}">${ecrire(k.titre)}</h3><p class="t-texte">${ecrire(resume(k))}</p>${UI.barre({ valeur: k.valeur, max: k.but, nom: K("progression"), ton: "espace" })}<p class="t-secondaire">${ecrire([k.note, k.dedans ? K("tapart", { valeur: valeur("effort_minutes", k.part) }) : ""].filter(Boolean).join(". "))}</p>${k.plus ? `<p class="t-secondaire">${ecrire(k.plus)}</p>` : ""}${boutons ? `<div class="cm-boutons">${boutons}</div>` : ""}</section>`;
  }
  gestes.communs = () => C.feuille({ titre: T("avecTous"), attrs: { "data-communs": "" }, html: () => {
    const liste = communs(), premier = liste.find((k) => k.ouvert && !k.dedans);
    if (!liste.length) return null;
    const panne = root.TitanCommonQuest?.panne?.() || root.TitanWorldGoal?.panne?.() ? C.enPanne(K("erreur"), "communs") : "";
    return `${liste.map((k) => communHtml(k, k === premier)).join("")}${panne}<ul class="cm-lignes t-secondaire"><li>${ecrire(N("limite"))}</li><li>${ecrire(K("sienne"))}</li></ul>`;
  } });
  gestes["commun-participer"] = (b) => {
    const k = communs().find((x) => x.id === b.dataset.id), oui = b.dataset.oui === "true";
    if (!k) return null;
    const lu = { quete: root.TitanCommonQuest, objectif: root.TitanWorldGoal }[k.id];
    return faire(b, (j) => k.participer(j, oui).then((r) => (lu ? lu.demander(true).then(() => r) : r)), { relire: !lu, dit: K(oui ? "rejointe" : "quittee") }).then(() => C.dessiner());
  };
  gestes["commun-partager"] = (b) => {
    const p = communs().find((x) => x.id === b.dataset.id)?.partage, j = C.job();
    if (p) root.TitanCard?.open({ kind: "record", eyebrow: p.eyebrow, title: p.title, value: `${F().number(p.value)} min`, detail: C.T("personnes", { n: p.members }), date: p.date, context: p.mine > 0 ? K("tapart", { valeur: valeur("effort_minutes", p.mine) }) : "", filename: p.filename, optIn: true, name: root.TitanCard.userName(), isCurrent: () => C.courant(j) });
  };
  C.relectures.communs = () => { root.TitanCommonQuest?.demander?.(true); root.TitanWorldGoal?.demander?.(true); };
  /** Sans ami : un défi que l'on peut rejoindre tout de suite. */
  function ouvertATous() {
    const x = expedition();
    if (x && x.ouvert) return `<section class="cm-vues" aria-labelledby="cm-ouvert"><h2 class="t-section" id="cm-ouvert">${ecrire(C.T("fil.ouvert"))}</h2><div class="cm-liste">${UI.rangee({ visuel: icone("globe"), titre: x.titre, detail: resume(x), action: true, attrs: { "data-geste": "communs", "aria-haspopup": "dialog" } })}</div>${x.dedans ? "" : UI.bouton({ libelle: K("rejoindre"), genre: "second", attrs: { "data-geste": "commun-participer", "data-id": "expedition", "data-oui": "true" } })}</section>`;
    return `<section class="cm-vues" aria-labelledby="cm-ouvert"><h2 class="t-section" id="cm-ouvert">${ecrire(T("lancer"))}</h2><div class="cm-liste">${lancerRangee("lien")}</div></section>`;
  }

  /* ---------- Terminés ---------- */
  /** Les défis finis depuis quatorze jours : ceux de la Communauté, ceux des liens, le dernier duo, les cordées. */
  function finis() {
    const liste = defis().filter((c) => c.status === "ended" && c.my_status === "joined").map((c) => {
      const ok = atteint(c), fait = estEnsemble(c) ? somme(c) : Number(moi(c)?.progress) || 0;
      return { le: c.ends_at, html: UI.rangee({ visuel: icone(ok ? "trophy" : "flag"), titre: ok ? T("reussi", { titre: c.title }) : c.title, detail: T("detailResultat", { valeur: valeur(c.metric, fait), objectif: valeur(c.metric, c.target) }), action: true, attrs: { "data-geste": "defi", "data-id": c.id, "aria-haspopup": "dialog" } }) };
    });
    const vus = new Set(defis().map((c) => c.id));
    for (const c of Liens()?.finis?.() || []) if (!vus.has(c.id)) liste.push({ le: c.endedAt, html: UI.rangee({ visuel: icone("flag"), titre: c.title, detail: F().relativeDay(c.endedAt), action: true, attrs: { "data-geste": "defi-resultat", "data-id": c.id, "aria-haspopup": "dialog" } }) });
    for (const c of Corde()?.finies?.() || []) liste.push(c);
    liste.sort((a, b) => new Date(b.le) - new Date(a.le));
    const duo = Duo()?.fini?.();
    if (duo) liste.unshift({ html: `${UI.rangee({ visuel: icone(duo.reussi ? "trophy" : "flag"), titre: duo.titre, detail: duo.detail, attrs: { "data-duo-fini": true } })}${duo.suite}` });
    return liste;
  }
  gestes.termines = () => {
    Liens()?.demander?.();
    C.feuille({ titre: T("termines"), attrs: { "data-termines": "" }, html: () => { const liste = finis(); return liste.length ? `<div class="cm-liste">${liste.map((x) => x.html).join("")}</div>` : `<p class="t-texte">${ecrire(T("rien"))}</p>`; } });
  };

  /* ---------- Un défi, dans sa feuille ---------- */
  function partHtml(c, m) {
    const mien = m.id && m.id === C.compte(), connu = m.progress !== null && m.progress !== undefined && m.status === "joined";
    return `<li class="lig cm-part${mien ? " moi" : ""}">${portrait(m.id ? visage(m) : { name: T("nonNomme") })}<span class="c"><span class="t-ligne">${ecrire(nomDe(m))}</span>${connu ? UI.barre({ valeur: m.progress, max: c.target, nom: T("progression", { nom: nomDe(m) }), ton: mien ? "espace" : "autre" }) : m.status === "invited" ? `<span class="t-secondaire">${ecrire(T("invite"))}</span>` : ""}</span>${connu ? `<span class="t-secondaire">${ecrire(valeur(c.metric, m.progress))}</span>` : ""}</li>`;
  }
  C.signalables.defi = (id) => { const c = defi(id); return c ? [...(c.mine ? [] : [{ type: "challenge", id }]), ...(c.members || []).filter((m) => m.id !== C.compte()).map((m) => ({ type: "profile", id: m.id, nom: m.name }))] : []; };
  gestes.defi = (b) => ouvrirDefi(b.dataset.id);
  function ouvrirDefi(id) {
    const c0 = defi(id);
    if (!c0) return null;
    if (c0.status === "ended") Liens()?.lireResultat?.(id); else if (c0.mine) Liens()?.demander?.();
    return C.feuille({ titre: c0.title, attrs: { "data-defi": id }, html: () => {
      const c = defi(id);
      if (!c || !["joined", "invited"].includes(c.my_status)) return null;
      const fini = c.status === "ended", liste = [...(c.members || [])].sort((a, b2) => (b2.id === C.compte()) - (a.id === C.compte()) || (Number(b2.progress) || 0) - (Number(a.progress) || 0));
      const but = `${T("objectif", { valeur: valeur(c.metric, c.target) })}${c.sport ? `, ${(SP()?.label?.(c.sport) || c.sport).toLowerCase()}` : ""}${fini ? "" : `, ${fin(c.ends_at)}`}`;
      const total = estEnsemble(c) ? `${avance(somme(c), Number(c.target), T("progressionEnsemble"))}<p class="t-texte">${ecrire(ensembleCarte(c).phrase)}</p>` : "";
      const fige = fini ? Liens()?.resultat?.(id)?.valeur : null, partager = fige && root.TitanCard ? UI.bouton({ libelle: C.T("partager"), genre: "second", icone: "share", attrs: { "data-geste": "resultat-partager", "data-id": id } }) : "";
      const reponse = !fini && c.my_status === "invited" ? `<div class="duo">${recuDefi(c).boutons(true)}</div>` : "";
      return `<p class="t-texte">${ecrire(but)}</p>${total}<ul class="cm-liste">${fige ? resultatHtml(fige) : liste.map((m) => partHtml(c, m)).join("")}</ul>${reponse}${partager}${!fini && c.mine ? Liens()?.html?.(id) || "" : ""}${!fini && c.my_status === "joined" ? UI.bouton({ libelle: T("quitter"), genre: "texte", petit: true, attrs: { "data-geste": "defi-repondre", "data-id": id, "data-action": "leave" } }) : ""}${C.signalerRangee("defi", id)}`;
    } });
  }
  /** Le résultat figé par le serveur à la fin du défi : lui seul fait foi. */
  const resultatHtml = (v) => `${(v.results || []).map((m) => `<li class="lig cm-part${m.me ? " moi" : ""}"><span class="c"><span class="t-ligne">${ecrire(m.me ? C.T("toi") : m.name)}${m.reached ? `<span class="signe">${UI.icone("check")}<span class="hors-ecran">, ${esc(T("atteint"))}</span></span>` : ""}</span>${UI.barre({ valeur: m.progress, max: v.target, nom: T("progression", { nom: m.me ? C.T("toi") : m.name }), ton: m.me ? "espace" : "autre" })}</span><span class="t-secondaire">${ecrire(valeur(v.metric, m.progress))}</span></li>`).join("")}`;
  /** Le résultat figé d'un défi qui n'est plus dans la lecture de la Communauté. */
  gestes["defi-resultat"] = (b) => {
    const id = b.dataset.id, c = (Liens()?.finis?.() || []).find((x) => x.id === id);
    if (!c) return;
    Liens().lireResultat(id);
    C.feuille({ titre: c.title, attrs: { "data-resultat": id }, html: () => {
      const r = Liens().resultat(id);
      if (r?.erreur) return C.enPanne(C.T("liens.erreurResultat"), "resultat");
      if (!r?.valeur) return UI.squelette({ nombre: 2 });
      const v = r.valeur;
      return `<p class="t-texte">${ecrire(T("objectif", { valeur: valeur(v.metric, v.target) }))}</p><ul class="cm-liste">${resultatHtml(v)}</ul>${root.TitanCard && (v.results || []).some((x) => x.me) ? UI.bouton({ libelle: C.T("partager"), genre: "second", icone: "share", attrs: { "data-geste": "resultat-partager", "data-id": id } }) : ""}`;
    } });
  };

  /* ---------- Lancer un défi : cinq touches depuis l'Accueil, l'objectif est déjà proposé ---------- */
  let n = null;
  const facteur = () => (jours() / 7) * (n.sorte === "ensemble" ? n.amis.size + 1 : 1);
  const jours = () => (n.duree === "autre" ? Math.round(Number(n.libre)) || 0 : Number(n.duree));
  function propose() {
    const brut = DEPART[n.mesure] * facteur(), pas = n.mesure === "effort_minutes" ? 10 : n.mesure === "distance_km" ? 5 : 1;
    const plafond = n.mesure === "active_days" ? jours() * (n.sorte === "ensemble" ? n.amis.size + 1 : 1) : 100000;
    return Math.max(1, Math.min(plafond || 100000, Math.round(brut / pas) * pas || pas));
  }
  const objectif = () => (n.ecrit === null ? String(propose()) : n.ecrit);
  const lisible = (x) => Number(String(x).replace(/\s/g, "").replace(",", "."));
  const sports = () => SPORTS.filter((s) => root.SPORTS_CONFIG?.[s]);
  function nouveau(sorte, choisi = "") {
    n = { sorte, amis: new Set(choisi ? [choisi] : []), mesure: "effort_minutes", sport: "running", duree: "7", libre: "10", ecrit: null, tous: Boolean(choisi) && C.amis().findIndex((f) => f.id === choisi) > 7 };
    const d = C.feuille({ titre: N(sorte), attrs: { "data-nouveau": sorte }, html: () => nouveauHtml(), pied: () => (sorte === "lien" || C.amis().length ? `${C.REFUS}${UI.bouton({ libelle: N(sorte === "lien" ? "creer" : "lancer"), attrs: { "data-geste": "defi-lancer" } })}` : "") });
    d?.addEventListener("titan:choix", (e) => {
      const g = e.target.dataset.groupe, v = e.detail.choix;
      if (g === "mesure") { n.mesure = v; n.ecrit = null; } else if (g === "duree") n.duree = v;
      const o = d.querySelector("#cm-objectif");
      if (o && n.ecrit === null) o.value = o.defaultValue;
      C.redessinerFeuilles();
    });
    d?.addEventListener("input", (e) => { if (e.target.id === "cm-objectif") n.ecrit = e.target.value; if (e.target.id === "cm-jours") n.libre = e.target.value; });
    return d;
  }
  function nouveauHtml() {
    const liste = C.amis(), groupe = (titre, corps, id) => `<section class="cm-groupe"${id ? ` data-groupe-de="${id}"` : ""}><h3 class="t-ligne">${ecrire(titre)}</h3>${corps}</section>`;
    if (n.sorte !== "lien" && !liste.length) return `<p class="t-texte">${ecrire(N("sansAmi"))}</p>${UI.bouton({ libelle: C.T("amiPage.inviterQuelquun"), attrs: { "data-geste": "defi-inviter", "aria-haspopup": "dialog" } })}${UI.bouton({ libelle: N("lien"), genre: "second", icone: "link", attrs: { "data-geste": "nouveau", "data-sorte": "lien" } })}${rythmes()}`;
    const montres = n.tous ? liste : liste.slice(0, 8);
    const qui = n.sorte === "lien" ? "" : groupe(N(n.sorte === "face" ? "contre" : "qui"), `<div class="puces" role="group" aria-label="${esc(N(n.sorte === "face" ? "contre" : "qui"))}">${montres.map((f) => UI.filtre({ libelle: f.name, actif: n.amis.has(f.id), attrs: { "data-geste": "defi-ami", "data-id": f.id } })).join("")}${montres.length < liste.length ? UI.bouton({ libelle: C.T("amiPage.tous", { n: liste.length }), genre: "texte", petit: true, attrs: { "data-geste": "defi-tous-amis" } }) : ""}</div>`, "amis");
    const mots = n.sorte === "ensemble" ? "total" : "choix";
    const quoi = groupe(N("quoi"), UI.choix({ nom: N("quoi"), actif: n.mesure, options: MESURES.map((m) => ({ id: m, libelle: T(`${mots}.${m}`) })), attrs: { "data-groupe": "mesure", "data-large": true } }));
    const sport = n.mesure === "distance_km" ? groupe(N("sport"), `<div class="puces" role="group" aria-label="${esc(N("sport"))}">${sports().map((s) => UI.filtre({ libelle: SP().label(s), actif: s === n.sport, attrs: { "data-geste": "defi-sport", "data-id": s } })).join("")}</div>`) : "";
    const but = UI.champ({ id: "cm-objectif", libelle: N("objectif"), valeur: objectif(), unite: N(UNITES[n.mesure]), clavier: n.mesure === "distance_km" ? "decimal" : "numeric" });
    const pendant = groupe(N("duree"), `${UI.choix({ nom: N("duree"), actif: n.duree, options: [...["7", "14", "30"].map((x) => ({ id: x, libelle: N("jour", { n: x }) })), { id: "autre", libelle: N("autre") }], attrs: { "data-groupe": "duree", "data-moyen": true } })}${n.duree === "autre" ? UI.champ({ id: "cm-jours", libelle: N("nombreJours"), valeur: n.libre, unite: N("jours"), clavier: "numeric" }) : ""}`);
    return `<div class="cm-forme">${qui}${quoi}${sport}${but}${pendant}${n.mesure === "effort_minutes" ? `<p class="t-secondaire">${ecrire(N("limite"))}</p>` : ""}</div>${n.sorte === "ensemble" ? rythmes() : ""}`;
  }
  /** Les deux autres façons d'avancer ensemble : le duo de quatorze jours et la cordée. */
  function rythmes() {
    if (n.sorte !== "ensemble") return "";
    const duo = Duo()?.possible?.() ? UI.rangee({ visuel: icone("group"), titre: C.T("duo.nom"), detail: C.T("duo.detail"), action: true, attrs: { "data-geste": "duo-choisir", "aria-haspopup": "dialog" } }) : "";
    const corde = Corde()?.ouverte?.() ? UI.rangee({ visuel: icone("route"), titre: C.T("cordee.nom"), detail: C.T("cordee.detail"), action: true, attrs: { "data-geste": "cordee-former", "aria-haspopup": "dialog" } }) : "";
    return duo || corde ? `<section class="cm-groupe"><h3 class="t-ligne">${ecrire(N("autres"))}</h3><div class="cm-liste">${duo}${corde}</div></section>` : "";
  }
  gestes.nouveau = (b) => { C.fermer(b); nouveau(b.dataset.sorte, b.dataset.id || ""); };
  gestes["defi-inviter"] = (b) => { C.fermer(b); C.inviter(); };
  const change = () => { const o = document.getElementById("cm-objectif"); if (o && n.ecrit === null) o.value = o.defaultValue; C.redessinerFeuilles(); };
  gestes["defi-ami"] = (b) => { if (n.amis.has(b.dataset.id)) n.amis.delete(b.dataset.id); else n.amis.add(b.dataset.id); change(); };
  gestes["defi-tous-amis"] = () => { n.tous = true; change(); };
  gestes["defi-sport"] = (b) => { n.sport = b.dataset.id; change(); };
  function titreDefi(but) {
    const v = valeur(n.mesure, but), sport = n.mesure === "distance_km" ? (SP()?.label?.(n.sport) || n.sport).toLowerCase() : "";
    return (n.sorte === "ensemble" ? T(sport ? "nomEnsembleSport" : "nomEnsemble", { valeur: v, sport }) : T(`nomFace.${n.mesure}`, { valeur: v, sport })).replace(/\s+/g, " ").slice(0, 60);
  }
  gestes["defi-lancer"] = async (b) => {
    const d = b.closest("dialog"), ligne = d.querySelector("[data-erreur]"), but = lisible(objectif()), duree = jours();
    const refus = n.sorte !== "lien" && !n.amis.size ? N("autreAmi") : n.amis.size > 10 ? N("dix") : !(but > 0) ? N("nombre") : duree < 1 || duree > 31 ? N("jusqua31") : "";
    ligne.textContent = refus;
    if (refus) return;
    const params = { p_title: titreDefi(but), p_metric: n.mesure, p_sport: n.mesure === "distance_km" ? n.sport : null, p_target: but, p_days: duree };
    const lien = n.sorte === "lien", j = C.job();
    const { ok, valeur: r } = await faire(b, (k) => (lien ? rpc("titan_challenge_open_create_v1", params, k) : rpc("titan_challenge_create", { ...params, p_invitees: [...n.amis] }, k)), { dit: lien ? "" : N("lance"), social: true });
    if (!ok || !C.courant(j)) return;
    if (!lien || !r?.token) return d.close();
    // Le lien se montre une fois : la feuille reste ouverte avec lui, même si le partage est annulé.
    const url = `${location.origin}/defi?t=${r.token}`;
    d.close();
    let dit = C.T("liens.pret");
    const f = C.feuille({ titre: N("lien"), attrs: { "data-lien-defi": "" }, html: () => `<p class="t-texte" role="status" data-lien-dit>${ecrire(dit)}</p><div class="cm-lien"><input class="t-texte" readonly value="${esc(url)}" aria-label="${esc(C.T("liens.nom"))}" data-lien-url>${UI.boutonIcone({ icone: "copy", nom: C.T("liens.copier"), attrs: { "data-geste": "copier-lien" } })}</div>` });
    C.transmettre({ texte: C.T("liens.partage"), url }, f, (phrase) => { dit = `${phrase} ${C.T("liens.unique")}`; C.redessinerFeuilles(); });
  };

  /* ---------- La vue ---------- */
  const SORTES = { ensemble: ["group", "ensemble", "ensembleDetail"], face: ["bolt", "face", "faceDetail"], lien: ["link", "lien", "lienDetail"] };
  const lancerRangee = (s) => UI.rangee({ visuel: `<span class="sp">${UI.icone(SORTES[s][0])}</span>`, titre: T(SORTES[s][1]), detail: T(SORTES[s][2]), action: true, attrs: { "data-geste": "nouveau", "data-sorte": s, "aria-haspopup": "dialog" } });
  function encoursHtml() {
    const duo = Duo()?.carte?.(), courent = enCours(), ensemble = courent.filter(estEnsemble), corde = Corde()?.rangees?.() || [];
    const attend = Boolean(recusHtml());
    // Un seul bloc : le duo, sinon le défi « Ensemble » qui finit le plus tôt. Une invitation qui attend passe devant : le reste est en rangées.
    const bloc = duo ? blocHtml({ ...duo, jours: T(duo.jours > 1 ? "reste" : "dernier", { n: duo.jours }), geste: "duo-ouvrir" }) : ensemble.length && !attend ? blocHtml(ensembleCarte(ensemble[0])) : "";
    const reste_ = courent.filter((c) => !(bloc && !duo && c === ensemble[0])).map(rangDefi);
    const rangees = [Duo()?.rangee?.() || "", ...corde, ...reste_].filter(Boolean), montrees = rangees.slice(0, 3);
    return { bloc, montrees, total: rangees.length, vide: !bloc && !rangees.length && !attend };
  }
  /** Le dernier défi fini est en clair quand rien n'attend de réponse ; « Tout voir » ouvre les autres. */
  function terminesHtml(attente) {
    const liste = finis();
    return liste.length ? `<section class="cm-vues" aria-labelledby="cm-termines"><header class="cm-ligne-tete"><h2 class="t-section" id="cm-termines">${ecrire(T("termines"))}</h2>${UI.bouton({ libelle: T("toutVoir"), genre: "texte", petit: true, attrs: { "data-geste": "termines", "aria-haspopup": "dialog" } })}</header>${attente ? "" : `<div class="cm-liste">${liste[0].html}</div>`}</section>` : "";
  }
  function html() {
    const e = encoursHtml(), attente = recusHtml(), commun = communRangee(), panne = `${Duo()?.panne?.() || ""}${Corde()?.panne?.() || ""}`;
    const rangees = `${e.montrees.join("")}${commun}`;
    return `${attente ? `<section class="cm-demandes" aria-label="${esc(T("recus"))}">${attente}</section>` : ""}
      <section class="cm-encours" aria-label="${esc(T("encours"))}" data-ancre="defis">${e.bloc}${e.vide ? `${root.TitanPublication?.departHtml({ large: root.matchMedia("(min-width: 1000px)").matches }) || ""}<p class="t-texte">${ecrire(T("vide"))}</p>` : ""}${rangees ? `<div class="cm-liste">${rangees}</div>` : ""}${panne}${e.total > e.montrees.length ? UI.bouton({ libelle: T("voirTous", { n: e.total }), genre: "texte", petit: true, attrs: { "data-geste": "tous-defis", "aria-haspopup": "dialog" } }) : ""}</section>
      <section aria-labelledby="cm-lancer"><h2 class="t-section" id="cm-lancer">${ecrire(T("lancer"))}</h2><div class="cm-liste">${["ensemble", "face", "lien"].map(lancerRangee).join("")}</div></section>${terminesHtml(attente)}`;
  }
  gestes["tous-defis"] = () => C.feuille({ titre: T("tes"), html: () => `<div class="cm-liste">${[Duo()?.rangee?.() || "", ...(Corde()?.rangees?.() || []), ...enCours().map(rangDefi)].join("")}</div>` });
  function lire(force = false) { root.TitanCommonQuest?.demander?.(force); root.TitanWorldGoal?.demander?.(force); }
  /** Ce que la vue des trois défis (js/app/defis-communs.js) reprend : ce qui courait avant elle va jusqu'à sa fin, le reste devient une archive. */
  const anciens = {
    recus: recusHtml, finis,
    courants: () => { const duo = Duo()?.carte?.(), x = expedition(); return { bloc: duo ? blocHtml({ ...duo, jours: T(duo.jours > 1 ? "reste" : "dernier", { n: duo.jours }), geste: "duo-ouvrir" }) : "", rangees: [Duo()?.rangee?.() || "", ...(Corde()?.rangees?.() || []), ...enCours().map(rangDefi), x?.dedans && x.ouvert ? communRangee() : ""].filter(Boolean) }; },
    archives: () => communs().filter((k) => k.dedans && (k.id !== "expedition" || !k.ouvert)).map((k) => UI.rangee({ visuel: icone("globe"), titre: k.titre, detail: `${resume(k)}. ${K("tapart", { valeur: valeur("effort_minutes", k.part) })}`, attrs: { "data-archive": k.id } })),
  };
  vues.defis = {
    html, lire, nouveau, ouvertATous, anciens,
    veiller: (force) => { Duo()?.demander?.(force); Corde()?.demander?.(force); },
    cote: () => { const e = encoursHtml(), attente = recusHtml(); return e.vide && !attente ? "" : `<section class="cm-encours" aria-labelledby="cm-tes-defis"><h2 class="t-section" id="cm-tes-defis">${ecrire(T("tes"))}</h2>${e.bloc}${e.montrees.length ? `<div class="cm-liste">${e.montrees.join("")}</div>` : ""}${attente ? UI.bouton({ libelle: T("voirRecus"), genre: "second", href: "/social?vue=defis" }) : ""}</section>`; },
  };
  Object.assign(C, { valeurDefi: valeur, icone, ouvrirDefi });
})(window);
