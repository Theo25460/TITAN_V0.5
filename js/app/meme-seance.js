/* TITAN · La même séance, chacun son sport (mission F18) : une forme d'effort, envoyée à des relations, que chacun fait dans son sport et à
   son moment, en trois jours. On voit qui l'a faite et dans quel sport, jamais une allure, une charge, un lieu ni un retard.
   Demandé par js/app/defis-communs.js quand le drapeau « screens.meme_seance » est ouvert ; un serveur qui ne connaît pas
   titan_meme_seance_v1 ne montre rien. Les règles sont dans js/core/meme-seance.js, les textes dans js/textes/commune.js. */
(function (root) {
  "use strict";
  const C = root.TitanCommunaute, G = root.TitanCommune, UI = root.TitanUI, M = root.TitanMemeSeance;
  if (!C || !G || !UI || !M) return;
  const { rpc, faire, gestes, portrait } = C, { esc, ecrire } = UI, { bouton, DIALOGUE } = G;
  const T = (cle, v) => UI.texte(`commune.meme.${cle}`, v), D = (cle, v) => UI.texte(`commune.defis.${cle}`, v);
  const SP = () => root.TitanSports, N = () => root.TitanNouvelle, F = () => root.TitanFormat;
  const FLAG = "screens.meme_seance";
  const recevoir = (r) => (Array.isArray(r) ? r : []).map(M.lire).filter(Boolean);
  const lu = G.lire("titan_meme_seance_v1", recevoir, { flag: FLAG });
  const toutes = () => lu.valeur() || [], trouver = (id) => toutes().find((d) => d.id === id) || null;
  const rangees = () => M.ranger(toutes(), Date.now()), etape = (d) => M.etape(d, Date.now());

  /* ---------- Les mots ---------- */
  const dire = (f) => (f.times ? T("forme", { min: f.min, fois: f.times, n: f.seconds / 60 }) : T("facile", { min: f.min }));
  const entre = (f) => (f.times ? T("entre", { n: f.rest / 60 }) : T("sansForcer"));
  const visuel = (sport, cadre = false) => UI.sport({ icone: SP().iconOf(sport), famille: SP().familyOf(sport), cadre });
  const temps = (d) => (etape(d) === "encore" ? T("toujours") : D("encore", { n: M.joursRestants(d, Date.now()) }));
  /** « 4 sur 6 l'ont faite », puis « Vous l'avez tous faite ». Personne encore : combien on est, sans zéro. */
  const compte = (d) => (d.done && d.done === d.total ? T(d.total === 1 ? "tienne" : d.total === 2 ? "deux" : "toutes") : d.done ? T("faites", { n: d.done, total: d.total }) : d.total > 1 ? T("commence") : T("envoyeeA", { n: d.sent.length || 1 }));

  /* ---------- Le dessin de la forme ---------- */
  const L = 350, H = 150;
  let numero = 0;
  /** Le même sentier pour tout le monde : un trait épais monte, c'est un moment difficile. Tout le monde l'a faite : un cairn au sommet. */
  function sentier(f, fini = false) {
    const s = M.sentier(f, L, H), n = `ms${++numero % 1000}`, C4 = M.TEINTES;
    const teinte = (nom, arrets) => `<linearGradient id="${n}${nom}" x1="0" y1="0" x2="0" y2="1">${arrets.map(([o, c, plus = ""]) => `<stop offset="${o}"${c ? ` stop-color="${c}"` : ""}${plus}/>`).join("")}</linearGradient>`;
    return `<span class="ms-sentier" aria-hidden="true"><svg viewBox="0 0 ${L} ${H}" preserveAspectRatio="none" focusable="false"><defs>${teinte("c", [[0, C4.ciel[0], ' stop-opacity="0"'], [0.3, C4.ciel[0]], [0.62, C4.ciel[1]], [0.82, C4.ciel[2]]])}${teinte("l", C4.loin.map((c, i) => [[0.1, 0.62, 1][i], c]))}${teinte("m", C4.milieu.map((c, i) => [[0, 0.7, 1][i], c]))}${teinte("p", [[0, C4.colline[0]], [0.55, C4.colline[1]], [0.96, "", ' class="ms-sol"']])}</defs>
      <path fill="url(#${n}c)" d="M0 0H${L}V${H * 0.96}H0Z"/><path fill="url(#${n}l)" d="${s.loin}"/><path fill="url(#${n}m)" d="${s.milieu}"/><path fill="url(#${n}p)" d="${s.pres}"/><path class="ms-doux" d="${s.chemin}"/>${s.durs.map((d) => `<path class="ms-dur" d="${d}"/>`).join("")}</svg>${fini
      ? `<svg class="ms-cairn" viewBox="0 0 24 22" width="24" height="22" focusable="false" style="left:${(s.sommet.x * 100).toFixed(1)}%;top:${(s.sommet.y * 100).toFixed(1)}%"><ellipse cx="12" cy="18.5" rx="9" ry="3.5"/><ellipse cx="12.6" cy="11.6" rx="6.2" ry="3.1"/><ellipse cx="11.6" cy="5.4" rx="3.7" ry="2.6"/></svg>` : ""}</span>`;
  }
  const tous = (d) => d.me !== "invited" && d.done > 1 && d.done === d.total;

  /* ---------- Qui l'a faite ---------- */
  const lieu = (q) => (q.sport ? visuel(q.sport) : "");
  /** Les visages, et le sport de chacun. Le nom et le sport sont dits à un lecteur d'écran. */
  const visages = (d) => (d.people.length ? `<ul class="ms-gens">${d.people.slice(0, 6).map((q) => `<li><span class="ms-qui">${portrait(G.visage(q))}${lieu(q)}</span><span class="hors-ecran">${ecrire(G.nomDe(q))}${q.sport ? `, ${ecrire(SP().label(q.sport))}` : ""}</span></li>`).join("")}${d.done > Math.min(6, d.people.length) ? `<li class="t-ligne ms-plus" aria-label="${esc(T(d.people.length > 6 ? "autres" : "inconnus", { n: d.done - Math.min(6, d.people.length) }))}">+${d.done - Math.min(6, d.people.length)}</li>` : ""}</ul>` : "");
  const gensHtml = (d) => {
    const autres = d.done - d.people.length;
    return d.people.length ? `<ul class="cm-liste">${d.people.map((q) => `<li class="lig cm-part${q.me ? " moi" : ""}">${portrait(G.visage(q), "petit")}<span class="c"><span class="t-ligne">${ecrire(G.nomDe(q))}</span></span>${q.sport ? `<span class="t-secondaire ms-sport">${visuel(q.sport)}${ecrire(SP().label(q.sport))}</span>` : ""}</li>`).join("")}</ul>${autres > 0 ? `<p class="t-secondaire">${ecrire(T("inconnus", { n: autres }))}</p>` : ""}` : "";
  };

  /* ---------- Dans la vue Défis ---------- */
  const choisirSport = (d) => bouton(T("choisir"), "ms-sport", { seance: true, attrs: { "data-id": d.id, ...DIALOGUE } });
  const aFaire = (d) => ["aFaire", "encore"].includes(etape(d));
  function carteHtml() {
    const { carte: d } = rangees();
    if (!d) return "";
    return `<article class="bloc cm-bloc ms-carte" data-meme="${esc(d.id)}"><button type="button" class="ms-ouvrir" data-geste="ms-ouvrir" data-id="${esc(d.id)}" aria-haspopup="dialog"><span class="cm-bloc-tete"><span class="t-section">${ecrire(T("titre"))}</span><span class="t-secondaire">${ecrire(temps(d))}</span></span><span class="t-secondaire">${ecrire(dire(d))}</span>${sentier(d, tous(d))}</button>
      <div class="ms-faites"><p class="t-section">${ecrire(compte(d))}</p>${visages(d)}</div>${aFaire(d) ? choisirSport(d) : ""}</article>`;
  }
  const rang = (d) => UI.rangee({ visuel: C.icone("group"), titre: T("titre"), detail: [dire(d), etape(d) === "passee" ? compte(d) : etape(d) === "faite" ? T("tienne") : temps(d)].join(". "), action: true, attrs: { "data-geste": "ms-ouvrir", "data-id": d.id, ...DIALOGUE } });
  const repondre = (d, premier) => `<div class="duo">${bouton(T("oui"), "ms-repondre", { genre: premier ? "principal" : "second", petit: true, attrs: { "data-id": d.id, "data-action": "join" } })}${bouton(T("non"), "ms-repondre", { genre: "second", petit: true, attrs: { "data-id": d.id, "data-action": "decline" } })}</div>`;
  const recuesHtml = (premier) => rangees().recues.map((d, i) => `<div class="cm-demande ms-recue" data-meme-recue="${esc(d.id)}"><button type="button" class="ms-ouvrir" data-geste="ms-ouvrir" data-id="${esc(d.id)}" aria-haspopup="dialog"><span class="lig">${portrait(G.visage(d.from))}<span class="c"><span class="t-ligne">${ecrire(T("recue", { nom: C.prenom(d.from?.name) }))}</span><span class="t-secondaire">${ecrire(dire(d))}</span></span></span>${sentier(d)}</button>${repondre(d, premier && i === 0)}</div>`).join("");
  const entreeHtml = () => UI.rangee({ visuel: C.icone("group"), titre: T("titre"), detail: T("entree"), action: true, attrs: { "data-geste": "ms-nouvelle", ...DIALOGUE } });

  /* ---------- Une séance, dans sa feuille ---------- */
  const relire = () => { C.redessinerFeuilles(); C.dessiner(); };
  gestes["ms-repondre"] = async (b) => {
    const { id, action } = b.dataset;
    if (action === "leave" && (await UI.demander({ danger: true, titre: T("quitterTitre"), phrase: T("quitterPhrase"), oui: C.T("defis.quitterOui") })) !== true) return;
    await faire(action === "leave" ? null : b, (j) => rpc("titan_challenge_respond", { p_id: id, p_action: action }, j).then((r) => lu.demander(true).then(() => r)), { relire: false, social: action === "join", dit: T({ join: "acceptee", decline: "refusee", leave: "quittee" }[action]) });
    relire();
  };
  const sienneHtml = (d, l) => UI.rangee({ visuel: visuel(l.sport), titre: SP().label(l.sport), detail: root.TitanSorties.majuscule(F().relativeDay(l.date)), action: true, attrs: { "data-geste": "ms-associer", "data-id": d.id, "data-log": l.id } });
  function dejaHtml(d) {
    const l = aFaire(d) || d.linked ? M.siennes(root.state?.history, d, Date.now()) : [];
    return l.length ? `<section class="cm-groupe" data-deja><h3 class="t-ligne">${ecrire(T(d.linked ? "autre" : "deja"))}</h3><p class="t-secondaire">${ecrire(T("dejaPhrase"))}</p><div class="cm-liste">${l.map((x) => sienneHtml(d, x)).join("")}</div></section>` : "";
  }
  gestes["ms-ouvrir"] = (b) => {
    const id = b.dataset.id;
    C.feuille({ titre: T("titre"), attrs: { "data-meme-feuille": id }, html: () => {
      const d = trouver(id);
      if (!d) return null;
      const invitee = d.me === "invited", quand = etape(d) === "passee" ? "" : temps(d);
      return `<div class="ms-forme">${sentier(d, tous(d))}<p class="t-section">${ecrire(dire(d))}</p><p class="t-secondaire">${ecrire(entre(d))}</p></div>
        ${invitee ? `<p class="t-texte">${ecrire(T("regle"))} ${ecrire(T("voient"))}</p>${repondre(d, true)}`
    : `<section class="cm-groupe"><div class="cm-ligne-tete"><h3 class="t-ligne">${ecrire(compte(d))}</h3>${quand ? `<span class="t-secondaire">${ecrire(quand)}</span>` : ""}</div>${gensHtml(d)}${!d.done && d.total > 1 ? `<p class="t-secondaire">${ecrire(T("vous", { n: d.total }))}</p>` : ""}</section>${aFaire(d) ? choisirSport(d) : ""}${dejaHtml(d)}`}
        ${d.mine ? "" : C.signalerRangee?.("meme", id) || ""}${!invitee && etape(d) !== "passee" ? bouton(C.T("defis.quitter"), "ms-repondre", { genre: "texte", petit: true, attrs: { "data-id": id, "data-action": "leave" } }) : ""}`;
    } });
  };
  gestes["ms-associer"] = async (b) => {
    const { ok, valeur } = await faire(b, (j) => rpc("titan_meme_seance_done_v1", { p_challenge: b.dataset.id, p_log: b.dataset.log }, j), { relire: false, dit: D("associee") });
    if (ok) { lu.poser(valeur); relire(); }
  };
  C.signalables.meme = (id) => { const d = trouver(id); return d && !d.mine ? [{ type: "challenge", id }, ...(d.from?.id ? [{ type: "profile", id: d.from.id, nom: d.from.name }] : [])] : []; };

  /* ---------- Choisir son sport, puis partir ---------- */
  let courte = false;
  /** La saisie s'ouvre avec la forme pour cible, dans ce sport, et le lien vers cette séance. */
  function partir(d, sport) {
    const f = courte ? M.plusCourte(d) : M.forme(d);
    sessionStorage.setItem("titan_duplicate_session", JSON.stringify({ ownerId: root.state?.user?.id, ensemble: { id: d.id, dit: `${T("titre")} : ${dire(f)}`, structure: M.pourSport(f, sport) } }));
    root.location.assign("/training");
  }
  gestes["ms-sport"] = (b) => {
    const id = b.dataset.id;
    courte = false;
    C.feuille({ titre: T("sport"), attrs: { "data-meme-sport": id }, html: () => {
      const d = trouver(id);
      if (!d) return null;
      const c = M.plusCourte(d), puce = (v, libelle) => UI.filtre({ libelle, actif: courte === v, attrs: { id: `ms-${v ? "courte" : "entiere"}`, "data-geste": "ms-longueur", "data-courte": String(v) } });
      return `<div class="ms-forme">${sentier(courte ? c : d)}<p class="t-ligne">${ecrire(dire(courte ? c : d))}</p></div>
        <div class="cm-groupe"><div class="puces" role="group" aria-label="${esc(T("longueur"))}">${puce(false, T("entiere", { min: d.min }))}${puce(true, T("courte", { min: c.min }))}</div><p class="t-secondaire">${ecrire(T("pareil"))}</p></div>
        <ul class="grille4 ms-sports">${N().huitSports(N().etat()).map((s) => `<li><button type="button" data-geste="ms-partir" data-id="${esc(id)}" data-sport="${esc(s)}">${visuel(s, true)}<span class="t-etiquette">${ecrire(N().nomCourt(s))}</span></button></li>`).join("")}</ul>
        ${bouton(T("tous"), "ms-tous", { genre: "second", icone: "search", attrs: { "data-id": id, ...DIALOGUE } })}`;
    } });
  };
  gestes["ms-longueur"] = (b) => { courte = b.dataset.courte === "true"; C.redessinerFeuilles(); };
  gestes["ms-partir"] = (b) => { const d = trouver(b.dataset.id); if (d) partir(d, b.dataset.sport); };
  gestes["ms-tous"] = (b) => { const id = b.dataset.id; N().tous({ choisir: (sport) => { const d = trouver(id); if (d) partir(d, sport); } }); };

  /* ---------- L'envoyer ---------- */
  let n = null;
  function formulaire() {
    const amis = C.donnees()?.friends || [], f = n.forme;
    const puces = (nom, cle, valeurs, libelle) => `<div class="cm-groupe"><p class="t-secondaire">${ecrire(nom)}</p><div class="puces" role="group" aria-label="${esc(nom)}">${valeurs.map((v) => UI.filtre({ libelle: libelle(v), actif: f[cle] === v, attrs: { id: `ms-${cle}-${v}`, "data-geste": "ms-regler", "data-cle": cle, "data-v": v } })).join("")}</div></div>`;
    // Le dessin, sa phrase, avec qui : le reste attend « Modifier ». L'envoi est dans le pied de la feuille, toujours visible.
    return `<div class="cm-forme"><div class="ms-forme">${sentier(f)}<div class="ms-dite"><div><p class="t-section" aria-live="polite">${ecrire(dire(f))}</p><p class="t-secondaire">${ecrire(entre(f))}</p></div>${bouton(T(n.regle ? "fini" : "modifier"), "ms-modifier", { genre: "second", petit: true, attrs: { id: "ms-modifier", "aria-expanded": String(n.regle), "aria-controls": "ms-reglages" } })}</div></div>
      <div id="ms-reglages" class="cm-forme"${n.regle ? "" : " hidden"}>${n.regle ? `${puces(T("enTout"), "min", M.MINUTES, (v) => T("minutes", { n: v }))}
      ${puces(T("fois"), "times", M.FOIS.filter((x) => !x || M.CHACUN.some((s) => M.tient({ min: f.min, times: x, seconds: s }))), (v) => (v ? String(v) : T("aucun")))}
      ${f.times ? puces(T("chacun"), "seconds", M.CHACUN.filter((s) => M.tient({ ...f, seconds: s })), (v) => T("minutes", { n: v / 60 })) : ""}` : ""}</div>
      <div class="cm-groupe"><h3 class="t-ligne">${ecrire(D("avecQui"))}</h3><div class="puces" role="group" aria-label="${esc(D("avecQui"))}">${amis.map((a) => UI.filtre({ libelle: C.prenom(a.name), actif: n.amis.has(a.id), attrs: { id: `ms-ami-${a.id}`, "data-geste": "ms-ami", "data-id": a.id, "aria-label": a.name } })).join("")}</div></div>
      <p class="t-secondaire">${ecrire(T("regle"))} ${ecrire(T("voient"))}</p></div>`;
  }
  gestes["ms-nouvelle"] = () => {
    n = { forme: M.forme(M.DEPART), chacun: M.DEPART.seconds, amis: new Set(), regle: false };
    C.feuille({ titre: T("titre"), attrs: { "data-meme-nouvelle": "" }, html: () => (n ? formulaire() : null), pied: () => `${C.REFUS}${bouton(T("envoyer"), "ms-envoyer")}` });
  };
  gestes["ms-modifier"] = () => { n.regle = !n.regle; C.redessinerFeuilles(); };
  gestes["ms-regler"] = (b) => {
    const { cle, v } = b.dataset, f = { ...n.forme, [cle]: Number(v) };
    // La durée de chacun voulue se retrouve dès qu'elle tient à nouveau : « Aucun », puis « 5 », puis moins de fois.
    if (cle === "seconds") n.chacun = Number(v);
    n.forme = M.regler({ ...f, seconds: cle === "times" ? n.chacun : f.seconds || n.chacun }, cle);
    C.redessinerFeuilles();
  };
  gestes["ms-ami"] = (b) => { if (n.amis.has(b.dataset.id)) n.amis.delete(b.dataset.id); else n.amis.add(b.dataset.id); C.redessinerFeuilles(); };
  gestes["ms-envoyer"] = async (b) => {
    const refus = !n.amis.size ? D("autreAmi") : n.amis.size > M.REGLES.inviter ? T("dix") : "";
    b.closest("dialog").querySelector("[data-erreur]").textContent = refus;
    if (refus) return;
    const { min, times, seconds } = n.forme, p = { min, times, seconds, friends: [...n.amis] };
    const { ok, valeur } = await faire(b, (j) => rpc("titan_meme_seance_create_v1", { p }, j), { relire: false, social: true, dit: T("envoyee") });
    if (ok) { lu.poser(valeur); C.fermer(b); C.dessiner(); }
  };

  C.relectures.memes = () => lu.demander(true);
  root.TitanMemes = { ouverte: () => lu.ouverte(), prete: () => !lu.ouverte() || lu.lue() || Boolean(lu.panne()), panne: () => (lu.panne() ? C.enPanne(T("erreur"), "memes") : ""), demander: (force) => lu.demander(force),
    recuesHtml, carteHtml, rangs: () => rangees().rangs.map(rang), finies: () => rangees().passees.map(rang), entreeHtml, attend: () => rangees().recues.length, sentier, dire, oublier: () => { lu.oublier(); n = null; courte = false; } };
})(window);
