/* TITAN · Notifications (L1, NAV-24) : ce que la cloche ouvre. Une ligne par chose reçue, une action à droite.
   Les données viennent des lectures qui existent déjà : la vue d'ensemble de la Communauté, « ce qui s'est passé depuis ta dernière
   visite » (drapeau screens.digest, mots de js/core/social-digest.js) et l'espace coaching. Elles sont lues à l'ouverture de cet écran
   seulement ; le point de la cloche garde ensuite le compte (shell-nav.js, avis). Rien n'est envoyé, rien ne presse. */
(function (root) {
  "use strict";
  const UI = root.TitanUI;
  const { esc, ecrire, icone, bouton, vide, squelette } = UI;
  const t = (cle, v) => root.titanTexte(`notifications.${cle}`, v);
  const AVATARS = ["scout", "ranger", "keeper", "artisan", "navigator", "sentinel"];
  const ICONES = { celebrate: "medal", together: "route", circle: "heart", memory: "compass" };
  const UNITES = { distance_km: "km", effort_minutes: "min", active_days: "jours actifs", sessions: "séances" };
  const liste = (v) => (Array.isArray(v) ? v : []);
  const attend = (c) => c && c.my_status === "invited" && c.status !== "ended";
  const invites = (n) => liste(n?.cordees).filter((c) => c?.status === "active" && c.myStatus === "invited").length + (n?.duo?.status === "invited" ? 1 : 0);
  const duCoach = (coach) => liste(coach?.liens).flatMap((l) => [
    ...liste(l.taches).filter((x) => x?.status === "proposed").map((x) => ({ id: `seance-${x.id}`, titre: t("seance", { coach: l.coach_name, seance: x.title }) })),
    ...(liste(l.messages).some((m) => m && !m.mine && !m.read) ? [{ id: `message-${l.id}`, titre: t("message", { coach: l.coach_name }) }] : []),
  ]);

  /** Les lignes, dans l'ordre où l'on y répond : les personnes, les défis, le coach, puis les nouvelles. */
  function lignes({ vue = null, nouvelles = null, coach = null, now = Date.now() }) {
    const jour = (iso) => new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
    const voir = (href) => ({ libelle: t("voir"), href });
    const ailleurs = (href) => (String(href).startsWith("#") ? `/social${href}` : href);
    return [
      ...liste(vue?.requests_in).map((r) => ({ id: `ami-${r.id}`, avatar: AVATARS.includes(r.avatar) ? r.avatar : "scout", titre: t("ami", { nom: r.name }), nom: r.name, action: { libelle: t("accepter"), geste: "ami", cible: r.id, principal: true } })),
      ...liste(vue?.challenges).filter(attend).map((c) => ({ id: `defi-${c.id}`, icone: "target", titre: t("defi", { nom: c.title }), nom: c.title,
        detail: [Number.isFinite(Number(c.target)) && UNITES[c.metric] ? `${Number(c.target).toLocaleString("fr-FR")} ${UNITES[c.metric]}` : "", c.ends_at ? t("jusquau", { jour: jour(c.ends_at) }) : ""].filter(Boolean).join(", "),
        action: { libelle: t("relever"), geste: "defi", cible: c.id, principal: true } })),
      ...duCoach(coach).map((l) => ({ ...l, icone: "shield", action: voir("/coaching") })),
      // Les demandes d'ami sont déjà en tête ; une suggestion n'est pas une nouvelle.
      ...(nouvelles ? root.TitanSocialDigest.lines(nouvelles, now) : []).filter((l) => l.id !== "requests" && l.kind !== "suggest")
        .map((l) => ({ id: l.id, icone: ICONES[l.kind] || "bell", titre: l.text, action: voir(ailleurs(l.href)) })),
    ];
  }
  /** Ce qui attend une réponse. Une lecture manquée n'efface pas ce que la cloche savait. */
  function compte({ vue, nouvelles, coach }) {
    return { ...(vue ? { communaute: liste(vue.requests_in).length + liste(vue.challenges).filter(attend).length + invites(nouvelles) } : {}), coach: duCoach(coach).length };
  }
  if (typeof module !== "undefined") module.exports = { lignes, compte };
  if (typeof document === "undefined") return;

  let hote = null, etat = "attente", donnees = null, vuePour = null, sequence = 0, reponse = null, avecNouvelles = false;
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
  const cleVu = (owner) => `titan_social_seen_v1:${owner}`;
  const vu = (owner) => { try { const v = localStorage.getItem(cleVu(owner)); return v && !Number.isNaN(Date.parse(v)) ? v : null; } catch { return null; } };

  async function lireCoach(job) {
    const portail = (action, donnees = {}) => rpc(job, "titan_coach_portal", { p_action: action, p_data: donnees });
    const s = await portail("snapshot");
    // Même règle que l'espace coach (coaching.js, coachAccess) : une offre, ou un suivi actif où j'accompagne.
    if (s) root.titanShellNav?.coach?.(job.owner, Boolean(s.plan) || liste(s.links).some((l) => l.coach_id === job.owner && !l.paused));
    const liens = liste(s?.links).filter((l) => l.athlete_id === job.owner && !l.paused).slice(0, 3);
    return { liens: await Promise.all(liens.map(async (l) => {
      const [taches, messages] = await Promise.allSettled([portail("assignments", { link_id: l.id, offset: 0 }), rpc(job, "titan_coach_messages_v1", { p_link: l.id, p_before: null })]);
      return { ...l, taches: taches.value?.rows, messages: messages.value?.rows };
    })) };
  }
  async function charger() {
    const job = contexte(), n = ++sequence;
    if (!actuel(job)) return dessiner();
    if (!navigator.onLine) { etat = donnees ? "pret" : "horsLigne"; return dessiner(); }
    if (!donnees) { etat = "attente"; dessiner(); }
    avecNouvelles = nouvellesOuvertes();
    const [vue, nouvelles, coach] = await Promise.allSettled([rpc(job, "titan_social_overview"), avecNouvelles ? rpc(job, "titan_social_digest_v1", { p_since: vu(job.owner) }) : Promise.resolve(null), lireCoach(job)]);
    if (n !== sequence || !actuel(job)) return;
    const lu = (r) => (r.status === "fulfilled" ? r.value : null);
    donnees = { vue: lu(vue), nouvelles: lu(nouvelles), coach: lu(coach) };
    etat = donnees.vue ? "pret" : "erreur";
    vuePour = job.owner;
    if (donnees.nouvelles) try { localStorage.setItem(cleVu(job.owner), new Date().toISOString()); } catch { /* mémoire fermée : sept jours la prochaine fois */ }
    annoncer();
    dessiner();
  }
  const annoncer = () => { if (donnees && etat === "pret") root.titanShellNav?.avis?.(compte(donnees)); };

  function ligneHtml(l, _, toutes) {
    // Un seul bouton plein par écran : la première réponse attendue.
    const premiere = l === toutes.find((x) => x.action.principal);
    const occupe = reponse?.cible === l.action.cible && l.action.cible !== undefined;
    const visuel = l.avatar ? `<img class="av" src="/assets/renaissance/${esc(l.avatar)}-s.webp" alt="" width="44" height="44">` : `<span class="nt-icone">${icone(l.icone)}</span>`;
    const action = l.action.href
      ? bouton({ libelle: l.action.libelle, genre: "second", petit: true, href: l.action.href, attrs: { "aria-label": `${l.action.libelle} : ${l.titre}` } })
      : bouton({ libelle: l.action.libelle, genre: premiere ? "principal" : "second", petit: true, inactif: Boolean(reponse), attrs: { "data-geste": l.action.geste, "data-cible": l.action.cible, "data-nom": l.nom, "aria-label": `${l.action.libelle} : ${l.titre}`, "aria-busy": occupe ? "true" : null } });
    return `<li class="lig" data-notification="${esc(l.id)}">${visuel}<span class="c"><span class="t-ligne">${ecrire(l.titre)}</span>${l.detail ? `<span class="t-secondaire">${ecrire(l.detail)}</span>` : ""}</span>${action}</li>`;
  }
  function dessiner() {
    if (!hote) return;
    const reessayer = { libelle: root.titanTexte("commun.reessayer"), genre: "second", attrs: { "data-relire": true } };
    const l = etat === "pret" && donnees ? lignes(donnees) : [];
    const html = visiteur() ? vide({ phrase: t("visiteur"), bouton: { libelle: root.titanTexte("reglages.creer"), href: "/login?mode=signup&next=%2Fnotifications" } })
      : etat === "attente" ? squelette({ forme: "rangees", nombre: 3 })
      : etat === "horsLigne" || etat === "erreur" ? vide({ phrase: t(etat), bouton: reessayer })
      : l.length ? `<ul>${l.map(ligneHtml).join("")}</ul>` : vide({ phrase: t("vide"), bouton: { libelle: t("inviter"), genre: "second", href: "/social#inviter" } });
    if (hote.__html === html) return;
    const vise = hote.contains(document.activeElement) ? document.activeElement.closest("[data-notification]")?.dataset.notification : null;
    hote.__html = html;
    hote.innerHTML = html;
    hote.setAttribute("aria-busy", String(etat === "attente" && !visiteur()));
    // La ligne traitée a disparu : le clavier reste dans la liste, sur l'action suivante.
    if (vise && document.activeElement === document.body) (hote.querySelector(`[data-notification="${CSS.escape(vise)}"] .bt`) || hote.querySelector(".bt"))?.focus({ preventScroll: true });
  }

  async function repondre(b) {
    const job = contexte(), { geste, cible, nom } = b.dataset;
    if (reponse || !actuel(job)) return;
    reponse = { cible };
    dessiner();
    try {
      if (geste === "ami") await rpc(job, "titan_social_respond", { p_user: cible, p_accept: true });
      else await rpc(job, "titan_challenge_respond", { p_id: cible, p_action: "join" });
      retirer(geste, cible);
      UI.message({ texte: geste === "ami" ? t("amiFait", { nom }) : t("defiFait") });
    } catch (e) {
      if (!actuel(job)) return;
      const perdue = /REQUEST_NOT_FOUND|TRANSITION_INVALID/.test(String(e?.message || ""));
      if (perdue) retirer(geste, cible);
      UI.message({ texte: t(perdue ? "dejaFait" : "echec") });
    } finally {
      reponse = null;
      annoncer();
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
        else if (b?.hasAttribute("data-relire")) { etat = "attente"; dessiner(); charger(); }
      });
    }
    if (vuePour && vuePour !== contexte().owner) { donnees = null; vuePour = null; etat = "attente"; }
    dessiner();
    if (!donnees) charger();
  }
  root.addEventListener("titan:account-changing", () => { sequence++; donnees = null; vuePour = null; etat = "attente"; reponse = null; dessiner(); });
  root.addEventListener("titan:account-changed", start);
  // Le drapeau des nouvelles s'ouvre après la première lecture : une seule relecture. Le réseau revient : on relit ce qui manquait.
  root.addEventListener("titan:flags-updated", () => { if (hote && nouvellesOuvertes() && !avecNouvelles) charger(); });
  root.addEventListener("online", () => { if (hote && etat !== "pret") charger(); });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => setTimeout(start, 0));
  else setTimeout(start, 0);
})(typeof window === "undefined" ? globalThis : window);
