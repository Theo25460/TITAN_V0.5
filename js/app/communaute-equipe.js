/* TITAN · Clubs, première partie (HUMAN DESIGN III, lot L6) : « Ton équipe », une seule, où chacun se voit : l'effort de la semaine, la part de
   chacun, la discussion et ses réglages. « Tes clubs » suivent (clubs.js) : là, un membre n'en voit jamais un autre. */
(function (root) {
  "use strict";
  const C = root.TitanCommunaute, UI = root.TitanUI;
  if (!C || !UI) return;
  const { rpc, faire, gestes, formes, vues, portrait } = C;
  const T = (cle, v) => C.T(`equipe.${cle}`, v);
  const { esc, ecrire } = UI;
  const F = () => root.TitanFormat;
  const lu = C.lecture({ nom: "titan_get_my_guild", recevoir: (r) => (r && typeof r === "object" && r.id ? r : null) });
  const semaine = () => C.donnees()?.guild || null;
  const equipe = () => (semaine() ? lu.valeur() : null);
  const duree = (min) => (Number(min) >= 1 ? F().duration(Number(min)) : "0 min");
  const dirige = () => Boolean(equipe()) && equipe().owner_id === C.compte();

  /* ---------- Les messages ---------- */
  const messages = () => (equipe()?.messages || []).slice(-30);
  const demoi = (m) => (m.sender_id ? m.sender_id === C.compte() : m.sender_name && m.sender_name === (semaine()?.members || []).find((x) => x.id === C.compte())?.name);
  const auteur = (m) => { if (demoi(m)) return C.moiMeme(); const id = m.sender_id || (semaine()?.members || []).find((x) => x.name === m.sender_name)?.id; return C.connue(id) || { id, name: m.sender_name }; };

  const autres = () => membres().filter((m) => m.id !== C.compte()).map((m) => ({ type: "profile", id: m.id, nom: m.name }));
  C.signalables.equipe = () => [...(equipe() && !dirige() ? [{ type: "guild", id: equipe().id }] : []), ...autres()];
  C.signalables.message = (id) => messages().filter((m) => String(m.id) === id && !demoi(m)).flatMap((m) => [{ type: "message", id }, { type: "profile", id: m.sender_id, nom: m.sender_name }]);

  /* ---------- Le bloc de l'équipe ---------- */
  const visage = (m) => (m.id === C.compte() ? C.moiMeme() : C.connue(m.id) || m);
  /** Le prénom suffit dans le bloc, sauf si deux personnes ont le même. */
  const court = (m) => (membres().filter((x) => C.prenom(x.name) === C.prenom(m.name)).length > 1 ? m.name : C.prenom(m.name));
  function partHtml(m, plus, entier = false) {
    const moi = m.id === C.compte();
    return `<li class="cm-part-equipe${moi ? " moi" : ""}">${portrait(visage(m), "petit")}<span class="t-texte">${ecrire(moi ? C.T("toi") : entier ? m.name : court(m))}</span>${UI.barre({ valeur: m.minutes, max: plus, nom: T("partDe", { nom: moi ? C.T("toi") : m.name }), ton: moi ? "espace" : "autre" })}<span class="t-secondaire">${ecrire(duree(m.minutes))}</span></li>`;
  }
  const membres = () => [...(semaine()?.members || [])];
  const plusHaut = () => Math.max(1, ...membres().map((m) => Number(m.minutes) || 0));
  /** Les quatre premières parts ; la mienne en fait toujours partie. */
  function montrees() {
    const tous = membres(), quatre = tous.slice(0, 4), moi = tous.find((m) => m.id === C.compte());
    return moi && !quatre.includes(moi) ? [...quatre.slice(0, 3), moi] : quatre;
  }
  function equipeHtml() {
    const s = semaine();
    if (!s) return `<section class="cm-vues" aria-labelledby="cm-equipe" data-ancre="guilde">${root.TitanPublication?.departHtml({ large: root.matchMedia("(min-width: 1000px)").matches, amis: true }) || ""}<h2 class="t-section" id="cm-equipe">${ecrire(T("nom"))}</h2><p class="t-texte">${ecrire(T("creerPhrase"))}</p><div class="cm-boutons">${UI.bouton({ libelle: T("creer"), attrs: { "data-geste": "equipe-creer", "aria-haspopup": "dialog" } })}${UI.bouton({ libelle: T("jai"), genre: "second", attrs: { "data-geste": "equipe-rejoindre", "aria-haspopup": "dialog" } })}</div></section>`;
    const e = equipe(), tous = membres(), dernier = messages().at(-1);
    const entete = `<header class="cm-equipe-tete"><div><h2 class="t-section" id="cm-equipe">${ecrire(e?.name || T("nom"))}</h2><p class="t-secondaire">${ecrire(e ? T("detail", { n: tous.length }) : C.T("personnes", { n: tous.length }))}</p></div>${e ? UI.boutonIcone({ icone: "settings", nom: T("reglages"), attrs: { "data-geste": "equipe-reglages", "aria-haspopup": "dialog" } }) : ""}</header>`;
    const bloc = `<div class="bloc cm-equipe-bloc"><p class="t-texte">${ecrire(T("objectif", { objectif: duree(s.target) }))}</p>${UI.chiffre({ valeur: duree(s.minutes), taille: "grand" })}${UI.barre({ valeur: s.minutes, max: s.target, nom: T("barre"), ton: "espace" })}<ul>${montrees().map((m) => partHtml(m, plusHaut())).join("")}</ul>${tous.length > 4 ? UI.bouton({ libelle: T("tout", { n: tous.length }), genre: "texte", petit: true, attrs: { "data-geste": "equipe-membres", "aria-haspopup": "dialog" } }) : ""}</div>`;
    const discussion = e ? `<div class="cm-liste">${dernier ? UI.rangee({ visuel: portrait(auteur(dernier)), titre: demoi(dernier) ? C.T("toi") : dernier.sender_name, detail: C.debut(dernier.content), href: "/social?vue=equipe", attrs: { "data-dernier": true } }) : UI.rangee({ visuel: C.icone("send"), titre: T("discussion"), detail: T("aucun"), href: "/social?vue=equipe" })}</div>` : lu.panne() ? C.enPanne(T("erreur"), "equipe") : "";
    return `<section class="cm-vues" aria-labelledby="cm-equipe" data-ancre="guilde">${entete}${bloc}${discussion}</section>`;
  }
  gestes["equipe-membres"] = () => C.feuille({ titre: T("membres"), html: () => (semaine() ? `<ul class="cm-liste cm-parts">${membres().map((m) => partHtml(m, plusHaut(), true)).join("")}</ul>` : null) });

  /* ---------- Créer, rejoindre ---------- */
  const formulaire = (forme, champ, oui, phrase = "") => `<form class="cm-forme" data-forme="${forme}" novalidate>${phrase ? `<p class="t-texte">${ecrire(phrase)}</p>` : ""}${UI.champ(champ)}<p class="t-secondaire e" role="alert" data-erreur></p>${UI.bouton({ libelle: oui, envoi: true })}</form><p class="t-secondaire">${ecrire(T("voient"))}</p>`;
  gestes["equipe-creer"] = () => C.feuille({ titre: T("creer"), html: () => (semaine() ? null : formulaire("equipe-creer", { id: "cm-equipe-nom", libelle: T("nomChamp"), taille: "texte", clavier: "text", attrs: { name: "nom", maxlength: 28 } }, T("creerOui"), T("creerPhrase"))) });
  const rejoindre = (code = "") => C.feuille({ titre: T("jai"), html: () => (semaine() ? null : formulaire("equipe-rejoindre", { id: "cm-equipe-code", libelle: T("codeChamp"), valeur: code, gris: T("codeGris"), taille: "texte", clavier: "text", attrs: { name: "code", maxlength: 16, autocapitalize: "characters" } }, T("rejoindre"))) });
  gestes["equipe-rejoindre"] = () => rejoindre();
  const vide = (f, nom) => { f.querySelector("[data-erreur]").textContent = ""; f.elements.namedItem(nom).focus(); };
  formes["equipe-creer"] = (f, lire) => (lire("nom") ? faire(f.querySelector("[type=submit]"), (j) => rpc("titan_create_guild", { p_name: lire("nom"), p_motto: "" }, j).then((r) => { lu.oublier(); return r; }), { dit: T("creee"), social: true }).then(({ ok }) => ok && lu.demander(true)) : vide(f, "nom"));
  formes["equipe-rejoindre"] = (f, lire) => (lire("code") ? faire(f.querySelector("[type=submit]"), (j) => rpc("titan_join_guild", { p_code: lire("code").toUpperCase() }, j).then((r) => { lu.oublier(); return r; }), { dit: T("bienvenue"), social: true }).then(({ ok }) => ok && lu.demander(true)) : vide(f, "code"));

  /* ---------- Les réglages : le code, l'objectif, ce que l'équipe voit, combien de temps vivent les messages ---------- */
  gestes["equipe-reglages"] = () => C.feuille({ titre: T("reglages"), attrs: { "data-equipe-reglages": "" }, html: () => {
    const e = equipe(), s = semaine();
    if (!e || !s) return null;
    return `<div class="cm-liste"><div class="lig"><span class="c"><span class="t-secondaire">${ecrire(T("code"))}</span><span class="t-chiffre-rangee" data-equipe-code>${esc(e.code || "—")}</span></span>${UI.boutonIcone({ icone: "copy", nom: T("copierCode"), attrs: { "data-geste": "equipe-copier" } })}${UI.boutonIcone({ icone: "share", nom: C.T("inviter.lien"), attrs: { "data-geste": "equipe-inviter" } })}</div></div><div data-lien-pret hidden></div>
      ${dirige() ? `<form class="cm-forme" data-forme="equipe-objectif" novalidate>${UI.champ({ id: "cm-equipe-objectif", libelle: T("regler"), valeur: s.target, unite: T("minutes"), clavier: "numeric", attrs: { name: "minutes" } })}<p class="t-secondaire e" role="alert" data-erreur></p>${UI.bouton({ libelle: T("enregistrer"), genre: "second", envoi: true })}</form>` : ""}
      <ul class="cm-lignes t-secondaire"><li data-conservation>${ecrire(T("conservation"))}</li><li>${ecrire(T("voient"))}</li></ul>${C.signalerRangee("equipe", e.id)}${UI.bouton({ libelle: T("quitter"), genre: "texte", petit: true, attrs: { "data-geste": "equipe-quitter" } })}`;
  } });
  gestes["equipe-copier"] = async () => { const code = equipe()?.code || ""; try { await navigator.clipboard.writeText(code); UI.message({ texte: T("codeCopie") }); } catch { UI.message({ texte: C.T("inviter.copieImpossible", { code }) }); } };
  gestes["equipe-inviter"] = (b) => C.transmettre({ texte: T("inviter"), url: `${location.origin}/social?guilde=${encodeURIComponent(equipe()?.code || "")}` }, b.closest("dialog"));
  formes["equipe-objectif"] = (f, lire) => faire(f.querySelector("[type=submit]"), (j) => rpc("titan_guild_set_effort_target", { p_minutes: Number(lire("minutes").replace(/\s/g, "")) }, j), { dit: T("regle") });
  gestes["equipe-quitter"] = async () => {
    const { ok } = await C.confirmer({ titre: T("quitterTitre", { nom: equipe()?.name || "" }), phrase: T("quitterPhrase"), oui: T("quitterOui") }, (j) => rpc("titan_leave_guild", {}, j).then((r) => { lu.oublier(); return r; }), { dit: T("quittee") });
    if (ok && C.ici().vue === "equipe") C.aller("clubs", "", { remplacer: true });
  };

  /* ---------- La discussion ---------- */
  let brouillon = "";
  function fil() {
    const liste = messages();
    let jour = "";
    return liste.map((m, i) => {
      const moi = demoi(m), nouveauJour = F().relativeDay(m.created_at), suite = i > 0 && liste[i - 1].sender_name === m.sender_name && nouveauJour === jour;
      const titre = nouveauJour === jour ? "" : `<li class="cm-jour t-secondaire">${ecrire(nouveauJour.replace(/^./, (l) => l.toUpperCase()))}</li>`;
      jour = nouveauJour;
      return `${titre}<li class="cm-message${moi ? " moi" : ""}${suite ? " suite" : ""}">${moi || suite ? "" : portrait(auteur(m), "petit")}<div>${suite ? "" : `<p class="t-secondaire">${ecrire(moi ? C.T("toi") : m.sender_name)}, <time datetime="${esc(m.created_at)}">${ecrire(F().time(m.created_at).replace(/^0/, ""))}</time></p>`}<p class="t-texte cm-bulle">${ecrire(m.content)}</p></div>${moi || !m.id ? "" : C.signalerBouton("message", m.id, m.sender_name)}</li>`;
    }).join("");
  }
  function discussionHtml() {
    if (!semaine()) return UI.vide({ phrase: T("creerPhrase"), bouton: { libelle: T("creer"), attrs: { "data-geste": "equipe-creer", "aria-haspopup": "dialog" } } });
    if (!equipe()) return lu.panne() ? C.enPanne(T("erreur"), "equipe") : UI.squelette({ nombre: 4 });
    const liste = fil();
    return `<div class="cm-discussion" role="log" aria-label="${esc(T("discussion"))}">${liste ? `<ol>${liste}</ol>` : `<p class="t-texte">${ecrire(T("aucun"))}</p>`}</div><form class="cm-ecrire" data-forme="message" novalidate><label class="hors-ecran" for="cm-message">${ecrire(T("message"))}</label><input id="cm-message" class="t-texte" name="contenu" maxlength="280" autocomplete="off" enterkeyhint="send" placeholder="${esc(T("message"))}" value="${esc(brouillon)}">${UI.boutonIcone({ icone: "send", nom: T("envoyerMessage"), attrs: { "data-envoyer": true } }).replace('type="button"', 'type="submit"')}</form>`;
  }
  document.addEventListener("input", (e) => { if (e.target.id === "cm-message") brouillon = e.target.value; });
  const enBas = () => { const d = document.querySelector(".cm-discussion"); if (d) root.scrollTo(0, document.documentElement.scrollHeight); };
  formes.message = async (f, lire) => {
    const texte = lire("contenu"), champ = f.elements.namedItem("contenu");
    if (!texte) return champ.focus();
    const { ok } = await faire(f.querySelector("[type=submit]"), (j) => rpc("titan_send_guild_message", { p_content: texte }, j).then(() => { brouillon = ""; champ.value = ""; return lu.demander(true); }), { relire: false });
    C.dessiner();
    document.getElementById("cm-message")?.focus({ preventScroll: true });
    if (ok) enBas();
  };
  C.relectures.equipe = () => lu.demander(true);

  /** La Cordée commune (N8) prend cette place quand son drapeau est ouvert et que le serveur la connaît. */
  const commune = () => (root.TitanProfilSportif && root.TitanCommune?.ouverte() ? root.TitanCommune : null);
  vues.clubs = {
    html: () => `${commune() ? `${commune().blocHtml()}${root.TitanSorties?.sectionHtml?.() || ""}` : equipeHtml()}${root.TitanClubs?.html?.() || ""}`,
    lire: (force) => { if (commune()) commune().lireClubs(force); else if (semaine()) lu.demander(force); root.TitanClubs?.lire?.(force); },
    ouvrir: (quoi, code) => (quoi === "equipe" ? (commune() && !semaine() ? commune().parCode(code) : semaine() ? UI.message({ texte: T("dejaUne") }) : rejoindre(code)) : null),
    oublier: () => { brouillon = ""; },
  };
  vues.equipe = {
    titre: () => equipe()?.name || T("discussion"),
    outils: () => (equipe() ? UI.boutonIcone({ icone: "settings", nom: T("reglages"), attrs: { "data-geste": "equipe-reglages", "aria-haspopup": "dialog" } }) : ""),
    html: discussionHtml,
    lire: (force) => lu.demander(force).then(enBas),
  };
})(window);
