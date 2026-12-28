/* TITAN · La cordée (serveur : titan_cordees_v1 ; HUMAN DESIGN III, lot L6) : une route à plusieurs, chacun son sport, dans les défis
   « Ensemble ». Le serveur compte les longueurs, le sommet et le titre ; js/core/cordee.js ne fait que les dire. Un membre que je ne connais
   pas s'appelle « Membre de la cordée » : le serveur n'envoie rien de personnel. Ni XP, ni crédit. Drapeaux : screens.cordee, et
   screens.cordee_suite pour proposer une suite. */
(function (root) {
  "use strict";
  const C = root.TitanCommunaute, UI = root.TitanUI;
  if (!C || !UI) return;
  const { rpc, faire, gestes, formes, vues, portrait } = C;
  const T = (cle, v) => C.T(`cordee.${cle}`, v);
  const { esc, ecrire } = UI;
  const K = () => root.TitanCordee;
  const CODES = {
    CORDEE_INVALID: "Choisis une route, une allure et une durée.", CORDEE_INVITEES: "Sept amis au plus. Un lien suffit pour les autres.", CORDEE_LIMIT_3: "Tu mènes déjà trois cordées.",
    FEATURE_DISABLED: "Les cordées ne sont pas ouvertes sur ton compte.", NOT_EARNED: "Ce titre n’est pas encore acquis.",
  };
  Object.assign(C.messages, CODES);
  const appeler = (nom, params, j) => rpc(nom, params, j).catch((e) => { const dit = K()?.relayMessage?.(e) || K()?.suiteMessage?.(e); throw dit ? Object.assign(new Error(e.message || "CORDEE"), { dit, code: e.code }) : e; });
  const lu = C.lecture({ nom: "titan_cordees_v1", flag: "screens.cordee", evenement: "titan:cordee-updated", recevoir: (r) => (r && Array.isArray(r.cordees) ? r : { cordees: [], titles: [] }) });
  // Quand la Cordée commune (N8) est ouverte, ces routes vont à leur fin et aucune nouvelle ne part : l'ouvrage prend leur suite.
  const suiteOuverte = () => C.drapeau("screens.cordee_suite") && !root.TitanCommune?.ouverte?.();
  const cordees = () => lu.valeur()?.cordees || [];
  const trouver = (id) => cordees().find((c) => c.id === id) || null;
  const n = (v) => root.TitanFormat.number(Number(v) || 0);
  const jour = (iso) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("fr-FR", { day: "numeric", month: "long" }); };
  /** Les phrases du cœur séparent par des points ; à l'écran, une virgule. */
  const phrase = (x) => ecrire(String(x || "").replace(/ · /g, ", "));
  const jours = (iso) => Math.max(0, Math.ceil((new Date(iso) - Date.now()) / 86400000));
  const reste = (iso) => { const x = jours(iso); return x <= 1 ? C.T("defis.dernier") : C.T("defis.reste", { n: x }); };
  /** Chaque route traverse un monde de l'Aventure : son paysage est la vue de la route. */
  const VUES = { aube: "valley", marees: "archipelago", forge: "forge", aurores: "aurora" };
  const paysage = (route) => VUES[route] || "valley";
  const jouer = (b, action, dit = "", social = false) => { let recue = null; return faire(b, (j) => action(j).then((r) => { recue = r; return lu.demander(true).then(() => r); }), { relire: false, social, dit: typeof dit === "string" ? dit : "" }).then((r) => { if (r.ok && typeof dit === "function") { const m = dit(recue); if (m) UI.message({ texte: m.message ? `${m.title}. ${m.message}` : m.title }); }
    // Un refus veut souvent dire qu'un autre membre vient d'agir : on relit la cordée, l'écran montre où elle en est.
    if (!r.ok && !r.ferme && navigator.onLine) void lu.demander(true); C.dessiner(); return r; }); };

  /* ---------- Dans la vue Défis ---------- */
  const adresse = (id) => `/social?vue=cordee&id=${encodeURIComponent(id)}`;
  const image = (c) => `<span class="cm-vignette"><img src="/assets/renaissance/${paysage(c.route)}-xs.webp" alt="" width="44" height="44" loading="lazy" decoding="async"></span>`;
  const repart = (c) => c.status !== "active" && suiteOuverte() && Boolean(K()?.suite?.(c)?.proposals.some((p) => p.actions.some((a) => a.action === "accept")));
  const longueurs = (c) => T("longueurs", { n: n(c.total), total: n(c.target) });
  function rangee(c) {
    return UI.rangee({ visuel: image(c), titre: K().explain(c).route.name, detail: repart(c) ? T("repart") : `${longueurs(c)}, ${reste(c.endsAt).toLowerCase()}`, href: adresse(c.id), attrs: { "data-cordee-lien": c.id } });
  }
  const recues = () => cordees().filter((c) => c.status === "active" && c.myStatus === "invited").map((c) => ({ id: c.id, qui: [], icone: "route", titre: T("invitation"), detail: `${K().explain(c).route.name}, ${reste(c.endsAt).toLowerCase()}`,
    boutons: (premier) => `${UI.bouton({ libelle: T("rejoindre"), genre: premier ? "principal" : "second", petit: true, attrs: { "data-geste": "cordee-repondre", "data-id": c.id, "data-action": "join" } })}${UI.bouton({ libelle: T("refuser"), genre: "second", petit: true, attrs: { "data-geste": "cordee-repondre", "data-id": c.id, "data-action": "decline" } })}` }));
  const rangees = () => (K() ? cordees().filter((c) => (c.status === "active" && c.myStatus === "joined") || repart(c)).map(rangee) : []);
  const finies = () => (K() ? cordees().filter((c) => c.status !== "active" && !repart(c)).map((c) => ({ le: c.endsAt, html: UI.rangee({ visuel: C.icone(c.status === "summited" ? "trophy" : "flag"), titre: K().explain(c).route.name, detail: c.status === "summited" ? T("sommet") : longueurs(c), href: adresse(c.id), attrs: { "data-cordee-lien": c.id } }) })) : []);
  gestes["cordee-repondre"] = (b) => jouer(b, (j) => appeler("titan_challenge_respond", { p_id: b.dataset.id, p_action: b.dataset.action }, j), b.dataset.action === "join" ? T("encordee") : C.T("defis.refuse"), b.dataset.action === "join");

  /* ---------- La page d'une cordée ---------- */
  function campsHtml(c, mots) {
    const faits = Number(c.camps) || 0;
    return `<ol class="cm-camps" aria-label="${esc(T("camps"))}">${mots.route.camps.map(([nom], i) => `<li data-reached="${i < faits}"${i === faits ? ' data-next="true"' : ""}><span class="cm-camp" aria-hidden="true">${i < faits ? UI.icone("check") : i === 3 ? UI.icone("flag") : i + 1}</span><span class="t-texte">${ecrire(nom)}${i < faits ? `<span class="hors-ecran">, ${esc(T("atteint"))}</span>` : ""}</span><span class="t-secondaire">${n(Math.ceil((Number(c.target) * (i + 1)) / 4))}</span></li>`).join("")}</ol>`;
  }
  const visage = (m) => (m.me ? C.moiMeme() : C.connue(m.id) || { id: m.id, name: m.name });
  C.signalables.cordee = (id) => (trouver(id)?.members || []).filter((m) => !m.me).map((m) => ({ type: "profile", id: m.id, nom: m.name }));
  function membresHtml(c) {
    return `<ul class="cm-liste" data-cordee-membres>${(c.members || []).map((m) => {
      const nom = m.me ? C.T("toi") : m.name || T("membre"), connu = m.status === "joined" && m.pitches !== null && m.pitches !== undefined;
      return `<li class="lig cm-part${m.me ? " moi" : ""}"${m.me ? ' data-me="true"' : ""}>${portrait(visage({ ...m, name: nom }))}<span class="c"><span class="t-ligne">${ecrire(nom)}</span>${m.status === "invited" ? `<span class="t-secondaire">${ecrire(T("invite"))}</span>` : connu ? UI.barre({ valeur: m.pitches, max: Math.max(1, Number(c.share)), nom: C.T("defis.progression", { nom }), ton: m.me ? "espace" : "autre" }) : ""}</span>${connu ? `<span class="t-secondaire">${n(m.pitches)}</span>` : ""}</li>`;
    }).join("")}</ul>`;
  }
  /** Le relais de la route pilote : ce que tout le monde lit, ce que je peux faire. */
  function relaisHtml(c) {
    const r = K().relay?.(c);
    if (!r) return "";
    const tours = r.turns.map((t) => UI.bouton({ libelle: t.label, genre: "second", petit: true, attrs: { "data-geste": "cordee-tour", "data-id": c.id, "data-action": t.action } })).join("");
    return `<section class="cm-vues" data-cordee-relay-step="${esc(r.status)}" aria-labelledby="cm-relais"><h2 class="t-section" id="cm-relais">${ecrire(r.name)}</h2><p class="t-texte" data-cordee-relay-shared>${ecrire(r.shared)}</p>${r.holder ? `<p class="t-texte" data-cordee-relay-holder>${ecrire(r.holder)}</p>` : ""}${r.handover ? `<p class="t-texte" data-cordee-relay-handover>${ecrire(r.handover)}</p>` : ""}<p class="t-secondaire" data-cordee-relay-mine>${ecrire(r.mine)}</p>${r.turns.some((t) => t.action === "take") ? `<p class="t-secondaire" data-cordee-relay-optional>${ecrire(T("facultatif", { heures: K().RULE.holdHours }))}</p>` : ""}${r.can || tours ? `<div class="cm-boutons">${r.can ? UI.bouton({ libelle: r.label, attrs: { "data-geste": "cordee-relais", "data-id": c.id, "data-action": r.can } }) : ""}${tours}</div>` : ""}</section>`;
  }
  const histoire = (c) => (c.status === "active" ? [] : K().story?.(c) || []);
  /** Repartir ensemble : les itinéraires proposés, qui a accepté, ce que je peux répondre. Un refus est un nombre, jamais un nom. */
  function suiteHtml(c) {
    const s = c.status === "active" ? null : K().suite?.(c);
    if (!s) return "";
    // Drapeau fermé : seule ma propre proposition ouverte peut encore se retirer, rien d'autre n'est offert.
    const ouverte = suiteOuverte(), liste = ouverte ? s.proposals : s.proposals.filter((p) => p.actions.some((a) => a.action === "withdraw"));
    if (!ouverte && !liste.length) return "";
    const premiere = liste.find((p) => p.actions.some((a) => a.action === "accept"));
    return `<section class="cm-vues" data-cordee-suite="${esc(c.id)}" aria-labelledby="cm-suite"><h2 class="t-section" id="cm-suite">${ecrire(T("suite"))}</h2>${ouverte ? `<p class="t-texte" data-cordee-suite-hint>${phrase(s.hint)}</p>` : ""}${ouverte && s.choice ? `<p class="t-texte" data-cordee-suite-choice>${phrase(s.choice)}</p>` : ""}
      ${liste.length ? `<ul class="cm-liste">${liste.map((p) => `<li class="cm-proposition" data-suite="${esc(p.id)}" data-suite-status="${esc(p.status)}"><p class="t-ligne">${phrase(p.title)}</p><p class="t-secondaire">${phrase(p.by)}</p><p class="t-secondaire" data-suite-counts>${phrase(p.counts)}</p>${p.accepted ? `<p class="t-secondaire" data-suite-accepted>${phrase(p.accepted)}</p>` : ""}${p.mine ? `<p class="t-secondaire" data-suite-mine>${phrase(p.mine)}</p>` : ""}${p.expiresAt ? `<p class="t-secondaire">${ecrire(T("jusquau", { jour: jour(p.expiresAt) }))}</p>` : ""}${p.actions.length ? `<div class="cm-boutons">${p.actions.map((a) => UI.bouton({ libelle: a.label, genre: a.action === "accept" && p === premiere ? "principal" : "second", petit: true, attrs: { "data-geste": "cordee-suite", "data-id": c.id, "data-suite-id": p.id, "data-action": a.action } })).join("")}</div>` : ""}</li>`).join("")}</ul>` : ""}
      ${ouverte && s.can ? UI.bouton({ libelle: s.label, genre: premiere ? "second" : "principal", attrs: { "data-geste": "cordee-proposer", "data-id": c.id, "aria-haspopup": "dialog" } }) : ""}</section>`;
  }
  /** Le lien qui vient d'être créé, montré une fois quand les liens de défi sont fermés. */
  let frais = null;
  function liensHtml(c) {
    const liens = root.TitanDuels?.html?.(c.id) || "";
    if (liens) return liens;
    return `${frais?.id === c.id ? `<div class="cm-lien"><input class="t-texte" readonly value="${esc(frais.url)}" aria-label="${esc(C.T("liens.nom"))}" data-lien-url>${UI.boutonIcone({ icone: "copy", nom: C.T("liens.copier"), attrs: { "data-geste": "copier-lien" } })}</div>` : ""}${UI.bouton({ libelle: T("lien"), genre: "second", icone: "link", attrs: { "data-geste": "cordee-lien", "data-id": c.id } })}`;
  }
  function pageHtml({ id }) {
    const c = trouver(id);
    if (!c || !K()) return !lu.lue() && lu.ouverte() ? (lu.panne() ? C.enPanne(T("erreur"), "cordee") : UI.squelette({ nombre: 4 })) : UI.vide({ vue: true, phrase: C.dire("CHALLENGE_NOT_FOUND"), bouton: { libelle: C.T("vues.defis"), genre: "second", href: "/social?vue=defis" } });
    const mots = K().explain(c), actif = c.status === "active", dedans = c.myStatus === "joined", invite = actif && c.myStatus === "invited";
    const etat = c.status === "summited" ? T("sommet") : actif ? reste(c.endsAt) : T("terminee");
    const repondre = invite ? `<div class="duo">${recues().find((x) => x.id === id)?.boutons(true) || ""}</div>` : "";
    const repartir = suiteHtml(c);
    // Un seul bouton plein par écran : repartir ensemble passe avant partager.
    const fierte = c.status === "summited" && c.earned ? `<div class="cm-boutons">${UI.bouton({ libelle: T("partager"), icone: "share", genre: /class="bt j/.test(repartir) ? "second" : "principal", attrs: { "data-geste": "cordee-partager", "data-id": id } })}${UI.bouton({ libelle: T("porter", { titre: mots.title }), genre: "second", icone: "medal", attrs: { "data-geste": "cordee-porter", "data-route": c.route } })}</div>` : "";
    return `<article class="cm-cordee" data-cordee="${esc(id)}" data-status="${esc(c.status)}" data-route="${esc(mots.route.id)}">
      <img class="cm-paysage" src="/assets/renaissance/${paysage(c.route)}-small.webp" srcset="/assets/renaissance/${paysage(c.route)}-xs.webp 480w, /assets/renaissance/${paysage(c.route)}-small.webp 800w" sizes="(min-width: 1100px) 640px, 100vw" alt="" width="800" height="450" decoding="async">
      ${repondre}<section class="cm-vues"><p class="cm-ligne-tete"><span class="t-section">${ecrire(longueurs(c))}</span><span class="t-secondaire">${ecrire(etat)}</span></p>${UI.barre({ valeur: c.total, max: c.target, nom: T("progression"), ton: "espace" })}${actif ? `<p class="t-texte" data-cordee-goal>${ecrire(mots.goal)}</p><p class="t-texte" data-cordee-mine>${ecrire(mots.mine)}</p>` : ""}${mots.kept ? `<p class="t-secondaire" data-cordee-kept>${ecrire(mots.kept)}</p>` : ""}${mots.together ? `<p class="t-secondaire" data-cordee-alone>${ecrire(mots.together)}</p>` : ""}${campsHtml(c, mots)}</section>
      ${repartir}${fierte}
      <section class="cm-vues" aria-labelledby="cm-membres"><h2 class="t-section" id="cm-membres">${ecrire(T("membres"))}</h2>${membresHtml(c)}${C.signalerRangee("cordee", id)}${actif && dedans && c.mine ? liensHtml(c) : ""}</section>
      ${relaisHtml(c)}
      <div class="cm-suite">${histoire(c).length ? UI.bouton({ libelle: T("histoire"), genre: "texte", petit: true, attrs: { "data-geste": "cordee-histoire", "data-id": id, "aria-haspopup": "dialog" } }) : ""}${UI.bouton({ libelle: T("compter"), genre: "texte", petit: true, attrs: { "data-geste": "cordee-regles", "data-id": id, "aria-haspopup": "dialog" } })}${actif && dedans ? UI.bouton({ libelle: T("quitter"), genre: "texte", petit: true, attrs: { "data-geste": "cordee-quitter", "data-id": id } }) : ""}</div></article>`;
  }
  vues.cordee = {
    titre: ({ id }) => (trouver(id) && K() ? K().explain(trouver(id)).route.name : T("nom")),
    html: pageHtml,
    lire: (force) => { lu.demander(force); if (trouver(C.ici().id)?.mine) root.TitanDuels?.demander?.(force); },
    oublier: () => { frais = null; },
  };
  gestes["cordee-histoire"] = (b) => { const id = b.dataset.id; C.feuille({ titre: T("histoire"), attrs: { "data-cordee-story": "" }, html: () => { const c = trouver(id); return c ? `<ol class="cm-liste">${histoire(c).map((l) => `<li class="lig" data-kind="${esc(l.kind)}"><span class="c"><span class="t-texte">${phrase(l.text)}</span>${l.at ? `<span class="t-secondaire">${ecrire(jour(l.at))}</span>` : ""}</span></li>`).join("")}</ol>` : null; } }); };
  gestes["cordee-regles"] = (b) => {
    const c = trouver(b.dataset.id), suit = c && K().follows?.(c);
    C.feuille({ titre: T("compter"), html: () => `<ul class="cm-lignes t-texte">${["compterJour", "compterDeux", "compterSports", "compterAmis", "compterAutres"].map((x) => `<li>${ecrire(T(x))}</li>`).join("")}</ul>${c && Number(c.variety) ? `<p class="t-secondaire" data-cordee-group>${ecrire(T("variete", { n: Number(c.variety) }))}</p>` : ""}${suit ? `<p class="t-secondaire" data-cordee-follows>${ecrire(suit)}</p>` : ""}` });
  };
  gestes["cordee-relais"] = (b) => { const action = b.dataset.action === "confirm" ? "confirm" : "transmit"; return jouer(b, (j) => appeler("titan_cordee_relay_v1", { p_id: b.dataset.id, p_action: action }, j), (r) => K().relayResult(r, action)); };
  gestes["cordee-tour"] = (b) => {
    const { id, action } = b.dataset;
    return action === "handover" ? passer(id) : ["take", "withdraw", "accept"].includes(action) ? jouer(b, (j) => appeler("titan_cordee_relay_turn_v1", { p_id: id, p_action: action }, j), (r) => K().turnResult(r, action)) : null;
  };
  /** Passer la main : à un membre que le serveur permet, ou à toute la cordée. Aucune raison n'est demandée. */
  async function passer(id) {
    const j = C.job(), choix = K().relay(trouver(id))?.choices || [];
    const a = await UI.choisir({ titre: T("passer"), options: [{ id: "tous", libelle: T("toute"), note: T("passerPhrase") }, ...choix.map((m) => ({ id: m.id, libelle: m.name }))], actif: "tous" });
    if (a && C.courant(j)) return jouer(null, (k) => appeler("titan_cordee_relay_turn_v1", { p_id: id, p_action: "handover", p_to: a === "tous" ? null : a }, k), (r) => K().turnResult(r, "handover"));
    return null;
  }
  gestes["cordee-suite"] = (b) => {
    const { id, suiteId, action } = b.dataset;
    return ["accept", "decline", "withdraw"].includes(action) ? jouer(b, (j) => appeler("titan_cordee_suite_v1", { p_from: id, p_action: action, p_suite: suiteId }, j), (r) => K().suiteResult(r, action), action === "accept") : null;
  };
  gestes["cordee-lien"] = async (b) => {
    const id = b.dataset.id, { ok, valeur } = await faire(b, (j) => appeler("titan_challenge_link_create_v1", { p_challenge: id }, j), { relire: false, social: true });
    if (!ok || !valeur?.token) return;
    frais = { id, url: `${location.origin}/defi?t=${valeur.token}` };
    C.dessiner();
    C.transmettre({ texte: T("lienTexte"), url: frais.url });
  };
  gestes["cordee-porter"] = (b) => jouer(b, (j) => appeler("titan_set_displayed_title", { p_key: `cordee:${b.dataset.route}` }, j), T("titrePorte"));
  gestes["cordee-partager"] = (b) => {
    const c = trouver(b.dataset.id);
    if (!c) return null;
    const ici = (c.members || []).filter((m) => m.status === "joined").length;
    return faire(b, (j) => appeler("titan_moment_share", { p_kind: "challenge", p_title: T("partageTitre", { route: K().explain(c).route.name }), p_detail: T("partageDetail", { n: ici, longueurs: n(c.total) }), p_sport: null, p_log_id: null, p_visibility: "friends" }, j), { dit: T("partagee"), social: true });
  };
  gestes["cordee-quitter"] = async (b) => {
    const id = b.dataset.id;
    const { ok } = await C.confirmer({ titre: T("quitterTitre"), phrase: K().LEAVE, oui: T("quitterOui") }, (j) => appeler("titan_challenge_respond", { p_id: id, p_action: "leave" }, j).then(() => lu.demander(true)), { relire: false, dit: T("quittee") });
    if (ok && C.ici().vue === "cordee") C.aller("defis", "", { remplacer: true }); else C.dessiner();
  };

  /* ---------- Former une cordée, ou repartir : la route, l'allure, la durée ---------- */
  let forme = null;
  const routes = () => UI.choix({ nom: T("route"), liste: true, actif: forme.route, options: Object.values(K().ROUTES).map((r) => ({ id: r.id, libelle: r.name })), attrs: { "data-cordee-choix": "route" } });
  const allures = (conseillee) => UI.choix({ nom: T("allure"), liste: true, actif: forme.pace, options: Object.values(K().PACES).map((p) => ({ id: p.id, libelle: p.label, note: [T("parSemaine", { n: p.perWeek }), p.id === conseillee ? T("conseillee") : ""].filter(Boolean).join(", ") })), attrs: { "data-cordee-choix": "pace" } });
  const durees = () => UI.choix({ nom: T("duree"), actif: String(forme.days), options: K().DAYS.map((d) => ({ id: String(d), libelle: C.T("nouveau.jour", { n: d }) })), attrs: { "data-cordee-choix": "days", "data-moyen": true } });
  const groupe = (titre, corps) => `<section class="cm-groupe"><h3 class="t-ligne">${ecrire(titre)}</h3>${corps}</section>`;
  const ecouter = (d) => d?.addEventListener("titan:choix", (e) => { const nom = e.target.dataset.cordeeChoix; if (nom) { forme[nom] = nom === "days" ? Number(e.detail.choix) : e.detail.choix; C.redessinerFeuilles(); } });
  gestes["cordee-former"] = (b) => {
    b?.closest?.("dialog")?.close();
    const allure = root.TitanCordeeView.suggestedPace || "reguliere";
    forme = { route: "aube", pace: allure, days: 14, amis: new Set(), suite: "" };
    ecouter(C.feuille({ titre: T("former"), attrs: { "data-cordee-former": "" }, html: () => {
      const amis = C.amis();
      return `<div class="cm-forme">${amis.length ? groupe(T("inviter"), `<div class="puces" role="group" aria-label="${esc(T("inviter"))}">${amis.map((f) => UI.filtre({ libelle: f.name, actif: forme.amis.has(f.id), attrs: { "data-geste": "cordee-ami", "data-id": f.id } })).join("")}</div><p class="t-secondaire">${ecrire(T("septAmis"))}</p>`) : ""}${groupe(T("route"), routes())}${groupe(T("allure"), allures(root.TitanCordeeView.suggestedPace))}${groupe(T("duree"), durees())}<p class="t-secondaire" data-cordee-preview>${ecrire(T("chacun", { n: K().share(forme.pace, forme.days) }))}</p></div>`;
    }, pied: () => `${C.REFUS}${UI.bouton({ libelle: T("former"), attrs: { "data-geste": "cordee-creer" } })}` }));
  };
  gestes["cordee-ami"] = (b) => { if (forme.amis.has(b.dataset.id)) forme.amis.delete(b.dataset.id); else forme.amis.add(b.dataset.id); C.redessinerFeuilles(); };
  gestes["cordee-creer"] = async (b) => {
    const d = b.closest("dialog");
    if (forme.amis.size > 7) { d.querySelector("[data-erreur]").textContent = CODES.CORDEE_INVITEES; return; }
    const { ok } = await jouer(b, (j) => appeler("titan_cordee_create_v1", { p_route: forme.route, p_pace: forme.pace, p_days: forme.days, p_invitees: [...forme.amis] }, j), T("formee"), true);
    if (ok) d.close();
  };
  /** Une route différente et une allure tenue sont proposées ; chacun accepte ou refuse, et tout repart de zéro. */
  gestes["cordee-proposer"] = (b) => {
    const c = trouver(b.dataset.id), s = c && K().suite(c), avant = s?.previous || {};
    if (!s) return;
    forme = { route: c.route === "aube" ? "marees" : "aube", pace: s.pace, days: Number(avant.days) || 14, amis: new Set(), suite: c.id };
    ecouter(C.feuille({ titre: T("suite"), attrs: { "data-cordee-proposer": "" }, html: () => `<div class="cm-forme"><p class="t-texte">${ecrire(T("suitePhrase"))}</p><p class="t-secondaire" data-derniere>${ecrire(T("derniere", { route: K().ROUTES[c.route]?.name || c.title, allure: (K().PACES[avant.pace]?.label || "").toLowerCase() }))}</p>${groupe(T("route"), routes())}${groupe(T("allure"), allures(s.pace))}${groupe(T("duree"), durees())}</div>`, pied: () => `${C.REFUS}${UI.bouton({ libelle: T("proposer"), attrs: { "data-geste": "cordee-envoyer-suite" } })}` }));
  };
  gestes["cordee-envoyer-suite"] = async (b) => {
    const d = b.closest("dialog");
    const { ok } = await jouer(b, (j) => appeler("titan_cordee_suite_v1", { p_from: forme.suite, p_action: "propose", p_suite: null, p_route: forme.route, p_pace: forme.pace, p_days: forme.days }, j), (r) => K().suiteResult(r, "propose"), true);
    if (ok) d.close();
  };
  C.relectures.cordee = () => lu.demander(true);

  /** Ce que la cloche et la vue Défis lisent : si la cordée est ouverte à ce compte, et la dernière réponse du serveur. */
  root.TitanCordeeView = { suggestedPace: null, state: () => ({ on: lu.ouverte() && (lu.lue() || Boolean(lu.panne())), cordees: cordees() }), ready: () => lu.demander(), refresh: () => lu.demander(true), demander: (force) => lu.demander(force === true),
    ouverte: () => lu.ouverte() && Boolean(K()), recues: () => (K() ? recues() : []), rangees, finies, panne: () => (lu.ouverte() && lu.panne() ? C.enPanne(T("erreur"), "cordee") : "") };
})(window);
