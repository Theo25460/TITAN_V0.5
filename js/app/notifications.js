/* TITAN · Notifications (L1, NAV-24) : ce que la cloche ouvre. Une ligne par chose reçue, une action à droite.
   Les données viennent des lectures qui existent déjà : la vue d'ensemble de la Communauté, « ce qui s'est passé depuis ta dernière
   visite » (drapeau screens.digest, mots de js/core/social-digest.js) et l'espace coaching. Elles sont lues à l'ouverture de cet écran
   seulement ; le point de la cloche garde ensuite le compte (shell-nav.js, avis). Rien n'est envoyé, rien ne presse. */
(function (root) {
  "use strict";
  const UI = root.TitanUI;
  const { esc, ecrire, icone, bouton, vide, squelette } = UI;
  const t = (cle, v) => root.titanTexte(`notifications.${cle}`, v);
  const CORDEE = [["invites", "cordee", "flag", () => "/social?vue=clubs"], ["outings", "sortie", "pin", (x) => `/social?vue=sortie&id=${encodeURIComponent(x.id)}`], ["proposals", "proposition", "calendar", () => "/social"], ["defis", "defiDe", "target", () => "/social?vue=defis"], ["shapes", "meme", "group", () => "/social?vue=defis"]];
  const ICONES = { celebrate: "medal", together: "route", circle: "heart", memory: "compass" };
  const UNITES = { distance_km: "km", effort_minutes: "min", active_days: "jours actifs", sessions: "séances" };
  const liste = (v) => (Array.isArray(v) ? v : []);
  const attend = (c) => c && c.my_status === "invited" && c.status !== "ended";
  const invites = (n) => liste(n?.cordees).filter((c) => c?.status === "active" && c.myStatus === "invited").length + (n?.duo?.status === "invited" ? 1 : 0);
  const seances = (coach) => liste(coach?.liens).flatMap((l) => liste(l.taches).filter((x) => x?.status === "proposed").map((x) => ({ id: `seance-${x.id}`, lien: l.id, titre: t("seance", { coach: l.coach_name, seance: x.title }) })));
  const ecrits = (coach) => liste(coach?.liens).filter((l) => liste(l.messages).some((m) => m && !m.mine && !m.read)).map((l) => ({ id: `message-${l.id}`, lien: l.id, titre: t("message", { coach: l.coach_name }) }));
  /** Côté sportif : par coach, ses séances puis son message. Côté coach (F3) : le nom de celui qui a écrit, ou combien ils sont. */
  function duCoach(coach) {
    const s = liste(coach?.sportifs), MESSAGES = "/coaching?vue=coach&onglet=messages";
    const siens = [...seances(coach), ...ecrits(coach)], ordre = liste(coach?.liens).map((l) => l.id);
    return [...siens.sort((a, b) => ordre.indexOf(a.lien) - ordre.indexOf(b.lien)).map(({ id, titre }) => ({ id, titre, href: "/coaching" })),
      ...(s.length === 1 ? [{ id: `sportif-${s[0].id}`, titre: t("message", { coach: s[0].nom }), href: `${MESSAGES}&sportif=${encodeURIComponent(s[0].id)}` }] : s.length ? [{ id: "sportifs", titre: t("sportifs", { n: s.length }), href: MESSAGES }] : [])];
  }

  /** Ce que la Cordée attend (N8, titan_waiting_v1) : une invitation, une sortie, une séance proposée, un défi, la même séance (F18). On y répond sur leur page. */
  const deLaCordee = (r) => CORDEE.flatMap(([cle, mot, icone, href]) => liste(r?.[cle]).map((x) => ({ id: `${mot}-${x.id || x.crew}`, icone, titre: t(mot, { nom: (x.who || x.from)?.name || t("quelquun"), cordee: x.name || "" }), href: href(x) })));

  /** Les lignes, dans l'ordre où l'on y répond : les personnes, la Cordée, les défis, le coach, puis les nouvelles. */
  function lignes({ vue = null, nouvelles = null, coach = null, cordee = null, annonces = [], now = Date.now() }) {
    const jour = (iso) => new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
    const voir = (href) => ({ libelle: t("voir"), href });
    const ailleurs = (href) => (String(href).startsWith("#") ? `/social${href}` : href);
    // Les annonces (js/core/annonces.js) : une maintenance passe devant, les autres après tout le reste. Elles n'attendent rien : le point de la cloche les ignore.
    const dites = (maintenance) => annonces.filter((a) => a.cloche && a.maintenance === maintenance).map((a) => ({ id: a.id, icone: "info", titre: a.titre, detail: a.texte, action: a.lien }));
    return [
      ...dites(true),
      ...liste(vue?.requests_in).map((r) => ({ id: `ami-${r.id}`, portrait: root.TitanCime.adresse(r.avatar, r.id), titre: t("ami", { nom: r.name }), nom: r.name, action: { libelle: t("accepter"), geste: "ami", cible: r.id, principal: true } })),
      ...deLaCordee(cordee).map(({ href, ...l }) => ({ ...l, action: voir(href) })),
      ...liste(vue?.challenges).filter(attend).map((c) => ({ id: `defi-${c.id}`, icone: "target", titre: t("defi", { nom: c.title }), nom: c.title,
        detail: [Number.isFinite(Number(c.target)) && UNITES[c.metric] ? `${Number(c.target).toLocaleString("fr-FR")} ${UNITES[c.metric]}` : "", c.ends_at ? t("jusquau", { jour: jour(c.ends_at) }) : ""].filter(Boolean).join(", "),
        action: { libelle: t("relever"), geste: "defi", cible: c.id, principal: true } })),
      ...duCoach(coach).map(({ href, ...l }) => ({ ...l, icone: "shield", action: voir(href) })),
      // Les demandes d'ami sont déjà en tête ; une suggestion n'est pas une nouvelle.
      ...(nouvelles ? root.TitanSocialDigest.lines(nouvelles, now) : []).filter((l) => l.id !== "requests" && l.kind !== "suggest")
        .map((l) => ({ id: l.id, icone: ICONES[l.kind] || "bell", ...(l.id.startsWith("summit-") ? { dessin: "expedition" } : {}), titre: l.text, action: voir(ailleurs(l.href)) })),
      ...dites(false),
    ];
  }
  /** Ce qui attend une réponse. Une lecture manquée (`manques`) n'est pas zéro : la cloche garde ce qu'elle savait. */
  function compte({ vue, nouvelles, coach, cordee }, manques = []) {
    const lu = (nom) => !manques.includes(nom);
    return { ...(vue && lu("vue") && lu("nouvelles") && lu("cordee") ? { communaute: liste(vue.requests_in).length + liste(vue.challenges).filter(attend).length + invites(nouvelles) + deLaCordee(cordee).length } : {}),
      ...(coach && lu("coach") ? { coach: seances(coach).length, messages: ecrits(coach).length + liste(coach.sportifs).length } : {}) };
  }
  if (typeof module !== "undefined") module.exports = { lignes, compte };
  if (typeof document === "undefined") return;

  const PATIENCE = 12000, VISITE = 30 * 60000;
  let hote = null, donnees = {}, manques = [], enCours = false, horsLigne = false, vuePour = null, sequence = 0, reponse = null, avecNouvelles = false, avecCordee = false;
  const cordeeOuverte = () => root.titanFlags?.enabled?.("screens.cordee_commune", false) === true;
  const nouvellesOuvertes = () => root.titanFlags?.enabled?.("screens.digest", false) === true;
  const contexte = () => ({ owner: root.state?.user?.id || null, client: root.titanClient || null, epoch: root.titanAccountTransition?.epoch });
  const visiteur = () => !contexte().owner || String(contexte().owner).startsWith("guest_");
  const actuel = (job) => { const c = contexte(); return Boolean(job) && !visiteur() && !root.titanAccountTransition?.active && job.owner === c.owner && job.client === c.client && job.epoch === c.epoch; };
  async function rpc(job, nom, args = {}) {
    if (!actuel(job)) throw new Error("NOTIFICATIONS_SESSION_CHANGED");
    const { data: auth, error: refus } = await job.client.auth.getSession();
    const session = auth?.session;
    if (!actuel(job) || refus || !session?.access_token || session.user?.id !== job.owner) throw new Error("NOTIFICATIONS_SESSION_CHANGED");
    const { data, error } = await job.client.rpc(nom, args).setHeader("Authorization", `Bearer ${session.access_token}`);
    if (!actuel(job)) throw new Error("NOTIFICATIONS_SESSION_CHANGED");
    if (error) throw error;
    return data;
  }
  const inconnue = (e) => e?.code === "PGRST202" || /FEATURE_DISABLED/.test(String(e?.message));
  const cleVu = (owner) => `titan_social_seen_v1:${owner}`;
  const vu = (owner) => { try { const v = localStorage.getItem(cleVu(owner)); return v && !Number.isNaN(Date.parse(v)) ? v : null; } catch { return null; } };
  /* Une visite dure trente minutes : ouvrir une nouvelle puis revenir montre encore les autres. L'onglet retient d'où la visite est partie. */
  function depuis(owner) {
    const cle = `titan_social_visite_v1:${owner}`;
    try {
      const v = JSON.parse(sessionStorage.getItem(cle) || "null");
      if (v && Date.now() - v.le < VISITE && v.le <= Date.now()) return v.depuis || null;
      sessionStorage.setItem(cle, JSON.stringify({ le: Date.now(), depuis: vu(owner) }));
    } catch { /* mémoire fermée : la date de la dernière visite suffit */ }
    return vu(owner);
  }
  /** Une lecture qui ne répond pas compte comme manquée : elle ne retient pas les autres. */
  const bornee = (p) => { let m; return Promise.race([p, new Promise((_, non) => { m = setTimeout(() => non(new Error("NOTIFICATIONS_TIMEOUT")), PATIENCE); })]).finally(() => clearTimeout(m)); };

  async function lireCoach(job) {
    const portail = (action, donnees = {}) => rpc(job, "titan_coach_portal", { p_action: action, p_data: donnees });
    const s = await portail("snapshot");
    // Même règle que l'espace coach (coaching.js) : une offre, ou un suivi où j'accompagne, même en pause : l'espace dit pourquoi.
    if (s) root.titanShellNav?.coach?.(job.owner, Boolean(s.plan) || liste(s.links).some((l) => l.coach_id === job.owner));
    // Les messages de ses sportifs : un nombre par suivi, en une lecture, jamais leur texte.
    const accompagnes = liste(s?.links).filter((l) => l.coach_id === job.owner && !l.paused);
    const attendus = accompagnes.length && root.titanFlags?.enabled?.("screens.coachtools", false) === true ? rpc(job, "titan_coach_unread_v1").then((r) => ({ lu: r || {} }), () => ({ rate: true })) : Promise.resolve({ lu: {} });
    const liens = liste(s?.links).filter((l) => l.athlete_id === job.owner && !l.paused).slice(0, 3);
    const suivis = await Promise.all(liens.map(async (l) => {
      const [taches, messages] = await Promise.allSettled([portail("assignments", { link_id: l.id, offset: 0 }), rpc(job, "titan_coach_messages_v1", { p_link: l.id, p_before: null })]);
      return { ...l, taches: taches.value?.rows, messages: messages.value?.rows, manque: taches.status === "rejected" || messages.status === "rejected" };
    }));
    // Le Planning et le Profil savent qui est le coach sans relire : js/app/coach-memoire.js (L8).
    // Un compte parti pendant les lectures n'y laisse rien.
    if (s && actuel(job)) root.TitanCoachMemoire?.retenir(job.owner, { liens: liste(s.links).filter((l) => l.athlete_id === job.owner), seances: Object.fromEntries(suivis.filter((l) => l.taches).map((l) => [l.id, l.taches])) });
    const { lu, rate } = await attendus;
    return { liens: suivis, sportifs: rate ? [] : accompagnes.filter((l) => Number(lu[l.id]) > 0).map((l) => ({ id: l.id, nom: l.athlete_name || UI.texte("coach.personne") })), manque: rate === true };
  }
  /* Les lignes arrivent toujours par le bas : les personnes et les défis, le coach, puis les nouvelles. Rien ne bouge sous le doigt. */
  const LECTURES = {
    vue: (job) => rpc(job, "titan_social_overview"),
    // Un serveur qui ne connaît pas encore la Cordée n'est pas une panne : il n'y a rien à en dire.
    cordee: (job) => (avecCordee ? rpc(job, "titan_waiting_v1").catch((e) => { if (inconnue(e)) return null; throw e; }) : Promise.resolve(null)),
    coach: (job) => lireCoach(job),
    nouvelles: (job) => (avecNouvelles ? rpc(job, "titan_social_digest_v1", { p_since: depuis(job.owner) }) : Promise.resolve(null)),
  };
  async function charger() {
    const job = contexte(), n = ++sequence;
    if (!actuel(job)) return dessiner();
    horsLigne = !navigator.onLine;
    if (horsLigne) { enCours = false; if (vuePour !== job.owner) manques = Object.keys(LECTURES); return dessiner(); }
    enCours = true;
    manques = [];
    avecNouvelles = nouvellesOuvertes();
    avecCordee = cordeeOuverte();
    dessiner();
    const lectures = Object.entries(LECTURES).map(([nom, lire]) => [nom, bornee(lire(job)).then((valeur) => ({ lu: true, valeur }), () => ({ lu: false }))]);
    for (const [nom, lecture] of lectures) {
      const { lu, valeur } = await lecture;
      if (n !== sequence || !actuel(job)) return;
      vuePour = job.owner;
      if (lu) donnees = { ...donnees, [nom]: valeur };
      if (!lu || (nom === "coach" && (valeur.manque || valeur.liens.some((l) => l.manque)))) manques = [...manques, nom];
      if (nom === "nouvelles" && valeur) try { localStorage.setItem(cleVu(job.owner), new Date().toISOString()); } catch { /* mémoire fermée : sept jours la prochaine fois */ }
      dessiner();
    }
    enCours = false;
    annoncer(job.owner);
    dessiner();
  }
  const annoncer = (owner) => root.titanShellNav?.avis?.(owner, compte(donnees, manques));

  function ligneHtml(l, _, toutes) {
    // Un seul bouton plein par écran : la première réponse attendue.
    const premiere = l === toutes.find((x) => x.action?.principal);
    const occupe = l.action && reponse?.cible === l.action.cible && l.action.cible !== undefined;
    const visuel = l.portrait ? `<img class="av" src="${esc(l.portrait)}" alt="" width="44" height="44">` : `<span class="nt-icone">${l.dessin ? root.TitanCrest.signe(l.dessin) : icone(l.icone)}</span>`;
    const action = !l.action ? "" : l.action.href
      ? bouton({ libelle: l.action.libelle, genre: "second", petit: true, href: l.action.href, attrs: { "aria-label": `${l.action.libelle} : ${l.titre}` } })
      : bouton({ libelle: l.action.libelle, genre: premiere ? "principal" : "second", petit: true, inactif: Boolean(reponse), attrs: { "data-geste": l.action.geste, "data-cible": l.action.cible, "data-nom": l.nom, "aria-label": `${l.action.libelle} : ${l.titre}`, "aria-busy": occupe ? "true" : null } });
    return `<li class="lig" data-notification="${esc(l.id)}">${visuel}<span class="c"><span class="t-ligne">${ecrire(l.titre)}</span>${l.detail ? `<span class="t-secondaire">${ecrire(l.detail)}</span>` : ""}</span>${action}</li>`;
  }
  function dessiner() {
    if (!hote) return;
    const reessayer = { libelle: root.titanTexte("commun.reessayer"), genre: "second", attrs: { "data-relire": true } };
    const annonces = root.TitanAnnoncesPage?.toutes() || [], l = lignes({ ...(visiteur() ? {} : donnees), annonces }), phrase = t(horsLigne ? "horsLigne" : l.length ? "partie" : "erreur"), manque = !enCours && manques.length > 0;
    const liste = l.length ? `<ul>${l.map(ligneHtml).join("")}</ul>` : "";
    const html = visiteur() ? liste + vide({ phrase: t("visiteur"), bouton: { libelle: root.titanTexte("reglages.creer"), href: "/login?mode=signup&next=%2Fnotifications" } })
      : enCours ? (liste ? liste + squelette({ nombre: 1 }) : UI.ouverture(hote, { nombre: 3 }))
      : manque && liste ? `<div class="nt-manque"><p class="t-secondaire" role="status">${ecrire(phrase)}</p>${bouton({ ...reessayer, petit: true })}</div>${liste}`
      : manque ? vide({ phrase, bouton: reessayer })
      : liste || vide({ phrase: t("vide"), bouton: { libelle: t("inviter"), genre: "second", href: "/social#inviter" } });
    if (hote.__html === html) return;
    const dedans = hote.contains(document.activeElement), vise = dedans ? document.activeElement.closest("[data-notification]")?.dataset.notification : null;
    hote.__html = html;
    hote.innerHTML = html;
    hote.setAttribute("aria-busy", String(enCours && !visiteur()));
    // La ligne traitée a disparu : le clavier reste dans la liste, sur l'action suivante.
    if (!dedans || document.activeElement !== document.body) return;
    hote.tabIndex = -1;
    ((vise && hote.querySelector(`[data-notification="${CSS.escape(vise)}"] .bt`)) || hote.querySelector(".bt") || hote).focus({ preventScroll: true });
  }

  async function repondre(b) {
    const job = contexte(), { geste, cible, nom } = b.dataset;
    if (reponse || !actuel(job)) return;
    const nomme = root.TitanNom.avant();
    if (nomme !== true && (!(await nomme) || reponse || !actuel(job))) return;
    reponse = { cible };
    dessiner();
    try {
      if (geste === "ami") await rpc(job, "titan_social_respond", { p_user: cible, p_accept: true });
      else await rpc(job, "titan_challenge_respond", { p_id: cible, p_action: "join" });
      retirer(geste, cible);
      UI.message({ texte: geste === "ami" ? t("amiFait", { nom }) : t("defiFait") });
    } catch (e) {
      if (!actuel(job)) return;
      const perdue = /REQUEST_NOT_FOUND|CHALLENGE_NOT_FOUND|TRANSITION_INVALID/.test(String(e?.message || ""));
      if (perdue) retirer(geste, cible);
      UI.message({ texte: t(perdue ? "dejaFait" : "echec") });
    } finally {
      reponse = null;
      if (actuel(job)) annoncer(job.owner);
      dessiner();
    }
  }
  function retirer(geste, cible) {
    const v = donnees?.vue;
    if (!v) return;
    donnees = { ...donnees, vue: geste === "ami" ? { ...v, requests_in: liste(v.requests_in).filter((r) => String(r.id) !== cible) } : { ...v, challenges: liste(v.challenges).filter((c) => String(c.id) !== cible) } };
  }

  function start() {
    hote = document.getElementById("notifications");
    if (!hote || !root.state?.user) return;
    if (!hote.__pret) {
      hote.__pret = true;
      hote.addEventListener("click", (e) => {
        const b = e.target.closest("button");
        if (b?.dataset.geste) repondre(b);
        else if (b?.hasAttribute("data-relire")) charger();
      });
    }
    if (vuePour && vuePour !== contexte().owner) oublier();
    if (!vuePour) charger(); else dessiner();
    void root.titanAnnonces?.().then((a) => { if (a) dessiner(); });
  }
  function oublier() { sequence++; donnees = {}; manques = []; enCours = false; horsLigne = false; vuePour = null; reponse = null; }
  root.addEventListener("titan:account-changing", () => { oublier(); enCours = true; dessiner(); });
  root.addEventListener("titan:account-changed", start);
  // Le drapeau des nouvelles s'ouvre après la première lecture : une seule relecture. Le réseau revient : on relit ce qui manquait.
  root.addEventListener("titan:flags-updated", () => { if (hote && ((nouvellesOuvertes() && !avecNouvelles) || (cordeeOuverte() && !avecCordee))) charger(); });
  root.addEventListener("titan:annonces", () => dessiner());
  root.addEventListener("online", () => { if (hote && !enCours && manques.length) charger(); });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => setTimeout(start, 0));
  else setTimeout(start, 0);
})(typeof window === "undefined" ? globalThis : window);
