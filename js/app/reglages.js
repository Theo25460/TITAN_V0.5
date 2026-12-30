/* TITAN · Réglages (L1 : NAV-03, NAV-19, PRF-04, PRF-06, PRF-07). Quatre groupes ; la valeur est écrite en face de chaque ligne ;
   une ligne ouvre une feuille. Sur un ordinateur, les groupes sont à gauche et leur contenu à droite.
   Rien n'est deviné : l'abonnement et les sources disent ce que le serveur a répondu. Chaque lecture et chaque écriture reste liée au
   compte, à la session et à l'époque qui l'ont demandée (« bits ») : un changement de compte en cours de route annule le résultat. */
(function (root) {
  "use strict";
  const UI = root.TitanUI;
  const { esc, ecrire, icone, rangee, bouton, interrupteur, choix } = UI;
  const t = (cle, v) => root.titanTexte(`reglages.${cle}`, v);
  const NOMS = { garmin: "Garmin", health_connect: "Santé Connect" };

  /* ---------- Le plan de l'écran : des valeurs entrent, des lignes sortent ---------- */
  /** « Garmin », « Garmin, à terminer », « Aucune » : une source n'est nommée que si son accès est donné. */
  function valeurSources({ lu, erreur = false, sources = [], garmin = null }) {
    if (!lu) return t(erreur ? "sourcesIndisponibles" : "sourcesLecture");
    const noms = sources.filter((s) => s.granted).map((s) => `${NOMS[s.source] || s.source}${s.source === "garmin" && garmin === false ? ", à terminer" : ""}`);
    return noms.join(", ") || t("sourcesAucune");
  }
  function groupes(c) {
    const ligne = (id, icon, titre, valeur = "", plus = {}) => ({ id, icon, titre, valeur, ...plus });
    const vu = (l) => l.filter(Boolean);
    return [
      { id: "sport", titre: t("sport"), lignes: vu([
        ligne("sports", "run", t("sports"), c.sports.length ? t("sportsNombre", { n: c.sports.length }) : t("sportsVide")),
        ligne("cadence", "calendar", t("jours"), c.jours ? t("joursValeur", { n: c.jours }) : t("joursVide")),
        !c.invite && ligne("sources", "link", t("sources"), c.sources.valeur),
      ]) },
      { id: "donnees", titre: t("donnees"), lignes: vu([
        ligne("importer", "upload", t("importer")),
        ligne("exporter", "download", t("exporter")),
        c.envois > 0 && ligne("envois", "cloudUp", t("envois"), t("envoisNombre", { n: c.envois })),
        ligne("confidentialite", "shield", t("confidentialite"), c.invite ? "" : t(c.prive ? "confidentialitePrive" : "confidentialiteAmis")),
      ]) },
      { id: "compte", titre: t("compte"), lignes: c.invite ? [
        ligne("creer", "user", t("creer"), "", { href: "/login?mode=signup&next=%2Freglages" }),
        ligne("connexion", "lock", t("connexion"), "", { href: "/login?next=%2Freglages" }),
        ligne("animations", "sparkle", t("animations"), "", { coche: c.animations }),
        ligne("aide", "help", t("aide"), "", { href: "/service" }),
        ligne("legal", "info", t("legal"), "", { href: "/legal_hub" }),
        ligne("effacer", "trash", t("effacer"), "", { danger: true }),
      ] : [
        ligne("identite", "user", t("identite"), c.nom),
        ligne("motdepasse", "lock", t("motDePasse")),
        ligne("abonnement", "star", t("abonnement"), t(c.plus === true ? "abonnementActif" : c.plus === false ? "abonnementGratuit" : "abonnementInconnu"), { href: "/profile#titan-plus" }),
        ligne("animations", "sparkle", t("animations"), "", { coche: c.animations }),
        ligne("aide", "help", t("aide"), "", { href: "/service" }),
        ligne("legal", "info", t("legal"), "", { href: "/legal_hub" }),
        ligne("deconnexion", "logout", t("deconnexion"), "", { seul: true }),
        ligne("supprimer", "trash", t("supprimer"), "", { danger: true }),
      ] },
    ];
  }
  /** « Mes sports » : les siens d'abord, ceux du carnet, ou ce que la recherche trouve. Un favori sorti du catalogue garde sa place et son
      nom : il se voit et se retire. */
  function sportsHtml({ favoris = [], logs = [], cherche = "" } = {}) {
    const S = root.TitanSports, miens = favoris.filter((id) => id && typeof id === "string"), pratiques = logs.map((l) => l.sport).filter((id) => root.SPORTS_CONFIG?.[id]);
    const trouves = cherche.trim() ? S.search(cherche, { limit: 8 }).map((s) => s.id) : [...new Set([...miens, ...pratiques])].slice(0, 12);
    return trouves.map((id) => interrupteur({ libelle: S.label(id), coche: miens.includes(id), attrs: { "data-sport": id } })).join("") || `<p class="t-secondaire">${ecrire(t("sportsRien"))}</p>`;
  }

  if (typeof module !== "undefined") module.exports = { groupes, valeurSources, sportsHtml };
  if (typeof document === "undefined") return;

  /* ---------- Ce que la page sait ---------- */
  const D = () => root.TitanData;
  const SP = () => root.TitanSports;
  const guest = () => D().isGuest();
  const envois = () => root.TitanQueue?.list?.() || [];
  const dire = (texte, action = null) => UI.message({ texte, action });
  /** Change de page depuis une feuille : elle se ferme d'abord, sinon son retrait de l'historique annule le départ sur iPhone. */
  const partir = (faire) => UI.quitter(faire);
  let hote = null;
  let demande = ""; // le réglage que l'adresse demande et qui n'a pas encore pu s'ouvrir (voir satisfaire)
  let feuille = null; // { id, corps, dessiner } : la feuille ouverte, redessinée quand ce qu'elle montre change

  /* ---------- Compte, session, époque : la même garde que le Profil ---------- */
  let bitsContext = null;
  let bitsTask = null;
  let lu = false, luErreur = false;
  let sources = null; // titan_sources_v1
  let center = null; // titan_source_center_v1 (null : le serveur n'offre pas encore le centre)
  let sourcesTask = null, garminTask = null, exportTask = null, deleteTask = null, deleteDialog = null;
  let garminLinked = null; // vrai ou faux quand titan_garmin_status_v1 a répondu : une source autorisée n'est pas forcément reliée
  let garminDailiesAuthorized = false;
  let garminWithdrawal; // ce que Garmin a répondu au retrait ; undefined : rien demandé
  let email = "";
  const serverBitsContext = () => ({ owner: root.state?.user?.id, client: root.titanClient, epoch: root.titanAccountTransition?.epoch });
  const sameBitsContext = (a, b) => a && b && a.owner === b.owner && a.client === b.client && a.epoch === b.epoch;
  const bitsCurrent = (job) => job && job.context === bitsContext && sameBitsContext(job.context, serverBitsContext()) && !root.titanAccountTransition?.active && !guest();
  function resetServerBits() {
    bitsContext = null; bitsTask = null; lu = false; luErreur = false; sources = null; center = null; sourcesTask = null; garminTask = null;
    deleteTask = null; deleteDialog = null; garminLinked = null; garminDailiesAuthorized = false; garminWithdrawal = undefined; email = "";
  }
  function syncServerBits() {
    const next = serverBitsContext();
    if (sameBitsContext(bitsContext, next)) return;
    resetServerBits();
    bitsContext = next;
  }
  async function readBitsSession(job) {
    const { data, error } = await job.context.client.auth.getSession();
    if (!bitsCurrent(job)) throw new Error("SETTINGS_CONTEXT_CHANGED");
    const session = data?.session;
    if (error || !session?.access_token || session.user?.id !== job.context.owner) throw new Error("SETTINGS_SESSION_CHANGED");
    return session;
  }
  const within = (p, ms = 8000) => {
    let timer;
    return Promise.race([p, new Promise((_, no) => { timer = setTimeout(() => no(new Error("timeout")), ms); })]).finally(() => clearTimeout(timer));
  };
  async function loadServerBits() {
    if (bitsTask || lu || guest() || !root.titanClient || !navigator.onLine || root.titanAccountTransition?.active) return;
    const job = { context: bitsContext };
    bitsTask = job;
    try {
      const session = await readBitsSession(job);
      email = typeof session.user?.email === "string" ? session.user.email : "";
      const rpc = (name) => within(job.context.client.rpc(name).setHeader("Authorization", `Bearer ${session.access_token}`));
      const [liste, centre] = await Promise.allSettled([rpc("titan_sources_v1"), rpc("titan_source_center_v1")]);
      if (!bitsCurrent(job)) return;
      await readBitsSession(job);
      if (liste.status === "fulfilled" && !liste.value.error && Array.isArray(liste.value.data)) sources = liste.value.data.filter((x) => x && typeof x.source === "string");
      center = centre.status === "fulfilled" && !centre.value.error && Array.isArray(centre.value.data?.sources) ? centre.value.data : null;
      // Le consentement est donné avant l'écran de Garmin : quitter cet écran laisse une source autorisée mais pas reliée.
      if ((sources || []).some((x) => x.source === "garmin" && x.granted)) {
        const g = await rpc("titan_garmin_status_v1");
        if (!bitsCurrent(job)) return;
        await readBitsSession(job);
        if (!g.error && typeof g.data?.linked === "boolean") {
          garminLinked = g.data.linked;
          garminDailiesAuthorized = garminLinked && g.data.dailies_authorized === true;
        }
      }
      if (!bitsCurrent(job)) return;
      lu = sources !== null;
      luErreur = !lu;
    } catch {
      if (bitsCurrent(job)) { lu = sources !== null; luErreur = !lu; }
    } finally {
      // La fin d'une lecture de l'ancien compte ne débloque ni ne repeint celle du nouveau.
      if (bitsTask === job) {
        bitsTask = null;
        if (bitsCurrent(job)) render();
      }
    }
  }

  /* ---------- Une action sur une source ---------- */
  const garminOn = () => !guest() && root.titanFlags?.enabled?.("screens.garmin", false) === true;
  const garminDailiesOn = () => garminOn() && root.titanFlags?.enabled?.("screens.garmin_dailies", false) === true;
  const GARMIN_WITHDRAWN = "TITAN est retiré de ton compte Garmin. Plus aucune activité n’est importée. Les séances déjà importées restent dans ton journal.";
  const GARMIN_UNCONFIRMED = "TITAN n’importe plus aucune activité Garmin. Garmin n’a pas confirmé le retrait de son côté. Pour finir, ouvre Garmin Connect et retire TITAN des applications connectées. Les séances déjà importées restent dans ton journal.";
  const garminWithdrawalMessage = (provider) => (provider === "withdrawn" ? GARMIN_WITHDRAWN : GARMIN_UNCONFIRMED);
  /** Après une réponse du serveur : tout redessiner, puis rendre le clavier à la commande qui l'avait. */
  function finir(job, liberer) {
    const current = bitsCurrent(job);
    liberer();
    if (!current) return;
    const perdu = document.activeElement === document.body || document.activeElement?.tagName === "DIALOG";
    render();
    if (perdu) (feuille?.corps || hote).querySelector(job.focus)?.focus({ preventScroll: true });
  }
  /* Arrêter une source, ou archiver ce qu'elle a apporté. Le serveur n'agit que sur les lignes du compte appelant. */
  async function sourceAction(kind, source) {
    if (sourcesTask || !sources || !bitsCurrent({ context: bitsContext })) return false;
    const context = bitsContext;
    const job = { context, focus: `[data-source-${kind}="${CSS.escape(source)}"]`, kind };
    sourcesTask = job;
    render();
    try {
      const session = await readBitsSession(job);
      if (sourcesTask !== job || !bitsCurrent(job)) return false;
      const ici = `Bearer ${session.access_token}`;
      // Garmin : TITAN se retire d'abord chez Garmin, au mieux ; le consentement tombe dans tous les cas, on peut toujours partir.
      if (kind === "revoke" && source === "garmin") {
        let provider = null;
        try {
          const response = await fetch("/.netlify/functions/garmin?action=disconnect", { method: "POST", headers: { Authorization: ici }, signal: AbortSignal.timeout(10000) });
          const data = response.ok ? await response.json().catch(() => null) : null;
          provider = typeof data?.provider === "string" ? data.provider : null;
        } catch { /* le retrait du consentement ci-dessous met fin à l'import ; la personne apprend que Garmin n'a pas confirmé */ }
        if (sourcesTask !== job || !bitsCurrent(job)) return false;
        job.provider = provider;
      }
      const call = kind === "revoke" ? context.client.rpc("titan_set_source_consent_v1", { p_source: source, p_granted: false }) : context.client.rpc("titan_archive_imported_v1", { p_source: source });
      const { error } = await call.setHeader("Authorization", ici);
      if (sourcesTask !== job || !bitsCurrent(job)) return false;
      if (error) throw error;
      const fresh = await context.client.rpc("titan_sources_v1").setHeader("Authorization", ici);
      if (sourcesTask !== job || !bitsCurrent(job)) return false;
      if (!fresh.error && Array.isArray(fresh.data)) sources = fresh.data.filter((x) => x && typeof x.source === "string");
      if (center) {
        const again = await context.client.rpc("titan_source_center_v1").setHeader("Authorization", ici);
        if (sourcesTask !== job || !bitsCurrent(job)) return false;
        if (!again.error && Array.isArray(again.data?.sources)) center = again.data;
      }
      if (kind === "revoke" && source === "garmin") {
        garminLinked = false;
        garminDailiesAuthorized = false;
        garminWithdrawal = job.provider;
      }
      return true;
    } catch (error) {
      if (sourcesTask === job && bitsCurrent(job)) throw error;
      return false;
    } finally {
      if (sourcesTask === job) finir(job, () => { sourcesTask = null; });
    }
  }
  /* « Connecter Garmin » est derrière le drapeau serveur screens.garmin. Le consentement d'abord, puis le serveur construit l'adresse
     de l'écran de Garmin (PKCE) et la personne y va. */
  async function connectGarmin(dailies) {
    if (garminTask || sourcesTask || !bitsCurrent({ context: bitsContext }) || (dailies && !garminDailiesOn())) return false;
    const context = bitsContext;
    const job = { context, focus: dailies ? '[data-garmin-connect="dailies"]' : '[data-garmin-connect=""]' };
    garminTask = job;
    render();
    try {
      const session = await readBitsSession(job);
      if (garminTask !== job || !bitsCurrent(job)) return false;
      if (!(dailies && garminLinked === true)) {
        const consent = await context.client.rpc("titan_set_source_consent_v1", { p_source: "garmin", p_granted: true }).setHeader("Authorization", `Bearer ${session.access_token}`);
        if (garminTask !== job || !bitsCurrent(job)) return false;
        if (consent.error) throw consent.error;
      }
      const response = await fetch(`/.netlify/functions/garmin?action=start${dailies ? "&dailies=1" : ""}`, { method: "POST", headers: { Authorization: `Bearer ${session.access_token}` }, signal: AbortSignal.timeout(10000) });
      if (garminTask !== job || !bitsCurrent(job)) return false;
      const data = response.ok ? await response.json().catch(() => null) : null;
      if (!data || typeof data.url !== "string" || !/^https:\/\//.test(data.url)) throw new Error("GARMIN_UNAVAILABLE");
      await readBitsSession(job);
      if (garminTask !== job || !bitsCurrent(job)) return false;
      partir(() => location.assign(data.url));
      return true;
    } catch (error) {
      if (garminTask === job && bitsCurrent(job)) throw error;
      return false;
    } finally {
      if (garminTask === job) finir(job, () => { garminTask = null; });
    }
  }

  function garminHtml() {
    if (!garminOn()) return "";
    const relier = !(sources || []).some((x) => x.source === "garmin" && x.granted) || garminLinked === false;
    const pas = garminDailiesOn();
    if (!relier && !pas) return "";
    const occupe = Boolean(garminTask);
    const b = (libelle, quoi) => bouton({ libelle, genre: "second", inactif: occupe, attrs: { "data-garmin-connect": quoi, "aria-busy": occupe ? "true" : null } });
    return `<div class="rg-garmin" data-garmin-block>${relier ? `<p class="t-secondaire">${ecrire("Tes séances Garmin arrivent dans ton journal. Tu peux tout retirer ici.")}</p>${b("Connecter Garmin", "")}` : ""}
      ${pas ? (garminDailiesAuthorized ? `<p class="t-secondaire">${ecrire("Pas Garmin autorisés")}</p>` : `<p class="t-secondaire">${ecrire("Seul ton total de pas par jour est reçu.")}</p>${b(relier ? "Connecter Garmin et autoriser les pas" : "Autoriser les pas Garmin", "dailies")}`) : ""}</div>`;
  }
  /** Une source : son état en un mot, ce qu'elle a apporté, et les deux gestes qui lui restent. */
  function sourceHtml(s) {
    const occupe = Boolean(sourcesTask);
    const gestes = [
      s.revoir ? bouton({ libelle: s.revoir.libelle, genre: "second", petit: true, href: "/journal", attrs: { "data-source-review": s.id } }) : "",
      s.reprendre ? bouton({ libelle: s.reprendre, genre: "second", petit: true, attrs: { "data-source-import": true } }) : "",
      s.donne ? bouton({ libelle: "Retirer l’accès", genre: "second", petit: true, inactif: occupe, attrs: { "data-source-revoke": s.id } }) : "",
      s.recues > 0 && s.id !== "archive" ? bouton({ libelle: "Archiver ses séances", genre: "texte", petit: true, inactif: occupe, attrs: { "data-source-archive": s.id, "aria-label": `Archiver les séances de ${s.nom}` } }) : "",
    ].join("");
    return `<section class="rg-source" data-source="${esc(s.id)}" data-source-state="${esc(s.etat)}" aria-label="${esc(s.nom)}">${rangee({ visuel: icone(s.id === "archive" ? "upload" : "link"), titre: s.nom, detail: s.detail, complement: s.mot })}
      ${s.raison ? `<p class="t-secondaire" data-source-raison>${ecrire(s.raison)}</p>` : ""}
      ${s.exclues ? `<p class="t-secondaire" data-source-exclusions>${ecrire(s.exclues)}</p>` : ""}${gestes ? `<div class="rg-gestes">${gestes}</div>` : ""}</section>`;
  }
  function sourcesLignes() {
    const seances = (n) => (n > 0 ? `${n} séance${n > 1 ? "s" : ""} reçue${n > 1 ? "s" : ""}` : "Aucune séance reçue");
    const TS = root.TitanSources;
    if (!center || !TS) return (sources || []).map((x) => ({ id: x.source, nom: NOMS[x.source] || x.source, etat: x.granted ? "granted" : "withdrawn", donne: x.granted, recues: Number(x.imported) || 0,
      mot: x.granted ? (x.source === "garmin" && garminLinked === false ? "À terminer" : "Autorisée") : "Retirée", detail: seances(Number(x.imported) || 0),
      raison: x.granted && x.source === "garmin" && garminLinked === false ? "La liaison avec Garmin n’est pas terminée." : "" }));
    const connues = center.sources.map((x) => x.source);
    const ordre = [...["health_connect", "garmin"].filter((x) => connues.includes(x)), ...(center.batch ? ["archive"] : [])];
    return TS.center(center, { now: Date.now(), here: false, order: ordre }).map((d) => {
      const entree = center.sources.find((x) => x.source === d.source) || null;
      const revoir = d.actions.find((a) => a.id === "review"), reprendre = d.actions.find((a) => a.id === "resume_batch" || a.id === "open_import");
      return { id: d.source, nom: d.name, etat: d.state, mot: d.label, donne: entree?.consent?.granted === true, recues: d.counts.imported,
        detail: d.lastSuccessText ? `Dernière séance : ${d.lastSuccessText}` : seances(d.counts.imported),
        // Une source qui ne reçoit plus rien dit pourquoi, avec les mots communs au site et à l'application.
        // Retirée : la même phrase dit aussi que ses séances restent.
        raison: d.tone === "warn" || d.tone === "err" || d.state === "withdrawn" ? d.detail : "",
        exclues: d.exclusions.length ? `Non reprises : ${d.exclusions.map((x) => `${x.n} ${x.label}`).join(", ")}` : "",
        revoir: revoir ? { libelle: `${revoir.label} (${revoir.n})` } : null, reprendre: reprendre?.label || "" };
    });
  }
  function sourcesHtml() {
    if (!lu) return `<p class="t-secondaire" role="status">${ecrire(t(luErreur || !navigator.onLine ? "sourcesErreur" : "sourcesLecture"))}</p>${luErreur && navigator.onLine ? bouton({ libelle: root.titanTexte("commun.reessayer"), genre: "second", attrs: { "data-sources-relire": true } }) : ""}`;
    const lignes = sourcesLignes();
    return `${garminWithdrawal !== undefined ? `<p class="rg-note" role="status" data-garmin-withdrawal="${esc(garminWithdrawal || "unconfirmed")}">${ecrire(garminWithdrawalMessage(garminWithdrawal))}</p>` : ""}
      <div data-sources-block${center ? " data-source-center" : ""}>${lignes.map(sourceHtml).join("") || `<p class="t-texte">${ecrire(t("sourcesVide"))}</p>`}</div>${garminHtml()}`;
  }

  /* ---------- Export ---------- */
  const exportContextCurrent = (job) => job && job === exportTask && job.owner === root.state?.user?.id && job.client === root.titanClient
    && job.epoch === root.titanAccountTransition?.epoch && !root.titanAccountTransition?.active;
  async function exportJson() {
    if (root.titanAccountTransition?.active || exportContextCurrent(exportTask)) return;
    const job = { owner: root.state?.user?.id, client: root.titanClient, epoch: root.titanAccountTransition?.epoch, startedOnline: navigator.onLine };
    exportTask = job;
    render();
    try {
      // La part de l'appareil est figée avant la première attente : une modification faite ensuite appartient à l'export suivant.
      let payload = JSON.parse(JSON.stringify({ exportedAt: new Date().toISOString(), source: "device", pendingSessions: envois(), localState: root.state }));
      const discovery = !job.owner || String(job.owner).startsWith("guest_");
      let localOnly = !discovery;
      const verifier = async () => {
        const { data: auth, error } = await job.client.auth.getSession();
        if (!exportContextCurrent(job)) return null;
        if (error || !auth?.session?.access_token || auth.session.user?.id !== job.owner) throw new Error("PROFILE_EXPORT_SESSION_CHANGED");
        return auth.session;
      };
      if (!discovery && job.client && job.startedOnline) {
        const session = await verifier();
        if (!session) return;
        try {
          // La session lue plus tard par le SDK ne doit pas changer le propriétaire de cette demande.
          const { data, error } = await job.client.rpc("export_own_data").setHeader("Authorization", `Bearer ${session.access_token}`);
          if (!exportContextCurrent(job)) return;
          if (error) throw error;
          if (!data || data.userId !== job.owner) throw new Error("PROFILE_EXPORT_OWNER_CHANGED");
          payload = { ...payload, source: "account", cloud: data };
          localOnly = false;
        } catch (error) {
          if (error?.message === "PROFILE_EXPORT_OWNER_CHANGED") throw error;
          // Réseau ou serveur en panne : la part figée de l'appareil reste utile, après la vérification de session ci-dessous.
        }
        if (!exportContextCurrent(job) || !(await verifier())) return;
      }
      if (!exportContextCurrent(job)) return;
      const url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = `titan-export-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      dire(localOnly ? "Export local prêt. Il contient seulement les données de cet appareil." : "Export prêt.");
    } catch {
      if (exportContextCurrent(job)) dire("L’export s’est interrompu. Vérifie ta connexion, puis réessaie.");
    } finally {
      // Une réponse dépassée ne débloque pas l'export commencé par le compte suivant.
      if (exportTask === job) { exportTask = null; render(); }
    }
  }
  /* L'export du journal promet toutes les séances seulement quand cet appareil tient l'historique entier du compte. */
  function csvPortee() {
    const all = (root.state?.history || []).length + (root.state?.archivedHistory || []).length, owner = root.state?.user?.id;
    const cov = guest() || !owner ? null : root.titanHistoryCoverageOf?.(owner) || null;
    return { all, complete: guest() || !owner || Boolean(cov && root.TitanHistoryWindow?.covers?.(cov)) };
  }

  /* ---------- Suppression du compte ---------- */
  const deletionCurrent = (job) => deleteTask === job && bitsCurrent(job);
  function deleteAccount() {
    if (!bitsCurrent({ context: bitsContext }) || (deleteDialog && bitsCurrent(deleteDialog))) return;
    const dialog = { context: bitsContext };
    deleteDialog = dialog;
    let pending = false, serverDeleted = false;
    const body = document.createElement("form");
    body.className = "asc-stack";
    const plusActive = Boolean(root.TitanAdventure?.snapshot?.plus || root.state?.user?.is_elite);
    body.innerHTML = `<p>Ton compte, tes séances, tes objectifs et ta progression seront supprimés définitivement. Exporte d’abord tes données si tu veux les garder.</p>
      ${plusActive ? `<p class="asc-note" data-delete-plus>${icone("info")}<span>Supprimer ton compte ne résilie pas un abonnement TITAN+ payant. Résilie-le d’abord, pour ne plus être facturé. Le lien est dans ton reçu Paddle, ou dans Google Play.</span></p>` : ""}
      <label class="asc-field"><span>Écris SUPPRIMER pour confirmer</span><input class="asc-input" name="confirm" autocomplete="off" autocapitalize="characters"></label>
      <p class="asc-small jr-edit-error" role="alert"></p>
      <p class="asc-small asc-muted" role="status" data-delete-progress></p>
      <div class="asc-confirm-actions"><button type="button" class="asc-btn asc-btn-secondary" data-cancel>Annuler</button><button type="submit" class="asc-btn asc-btn-danger">Supprimer</button></div>`;
    const d = root.titanShell.sheet({ title: "Supprimer mon compte ?", body, onClose: () => { if (deleteDialog === dialog) deleteDialog = null; } });
    const input = body.querySelector("[name=confirm]"), btn = body.querySelector("[type=submit]");
    const cancel = body.querySelector("[data-cancel]"), close = d.querySelector("[data-close]");
    const err = body.querySelector(".jr-edit-error"), progress = body.querySelector("[data-delete-progress]");
    const changed = "Le compte a changé. Ferme cette fenêtre, puis réessaie depuis le compte voulu.";
    const setPending = value => {
      pending = value;
      const current = bitsCurrent(dialog);
      input.disabled = value || serverDeleted || !current;
      btn.disabled = value || !current;
      btn.textContent = serverDeleted ? value ? "Nettoyage en cours…" : "Réessayer le nettoyage" : "Supprimer";
      cancel.disabled = close.disabled = value;
      progress.textContent = value ? serverDeleted ? "Nettoyage de cet appareil…" : "Suppression en cours…" : "";
    };
    cancel.addEventListener("click", () => d.close());
    d.addEventListener("cancel", e => { if (pending) e.preventDefault(); });
    d.addEventListener("click", e => {
      if (pending && (e.target === d || e.target.closest?.("[data-close], [data-cancel]"))) {
        e.preventDefault(); e.stopImmediatePropagation();
      }
    }, true);
    body.addEventListener("submit", async e => {
      e.preventDefault();
      if (pending || deleteTask || !d.open) return;
      if (!bitsCurrent(dialog)) { err.textContent = changed; setPending(false); return; }
      if (!serverDeleted && input.value.trim().toUpperCase() !== "SUPPRIMER") {
        err.textContent = "Écris SUPPRIMER pour confirmer.";
        input.focus();
        return;
      }
      const job = { context: dialog.context };
      deleteTask = job;
      err.textContent = "";
      setPending(true);
      try {
        if (!serverDeleted) {
          const session = await readBitsSession(job);
          if (!deletionCurrent(job)) return;
          // A Garmin link is withdrawn at Garmin first, on a best-effort basis: it never blocks the deletion (GAR-12).
          if ((sources || []).some((x) => x.source === "garmin" && x.granted)) {
            try {
              await fetch("/.netlify/functions/garmin?action=disconnect", { method: "POST", headers: { Authorization: `Bearer ${session.access_token}` }, signal: AbortSignal.timeout(8000) });
            } catch { /* Garmin unreachable: the account is deleted anyway, the link dies with it */ }
            if (!deletionCurrent(job)) return;
          }
          const { data, error } = await job.context.client.rpc("delete_own_account")
            .setHeader("Authorization", `Bearer ${session.access_token}`);
          if (error) throw error;
          if (data?.userId !== job.context.owner || ![0, 1].includes(data.deleted?.auth_users)) throw new Error("DELETE_OWNER_UNCONFIRMED");
          serverDeleted = true;
          if (deletionCurrent(job)) setPending(true);
        }
        // A verified receipt authorizes erasure even after the deleted owner's credentials disappear.
        await root.TitanQueue?.deleteOwner(job.context.owner);
        try {
          const saved = JSON.parse(localStorage.getItem(root.STATE_KEY) || "null");
          if (saved?.user?.id === job.context.owner) localStorage.removeItem(root.STATE_KEY);
        } catch { /* The shared cache may be unreadable. */ }
        if (!deletionCurrent(job)) return;
        const { data: auth, error: authError } = await job.context.client.auth.getSession();
        if (!deletionCurrent(job)) return;
        const session = auth?.session;
        const removedSession = session === null && (!authError || ["refresh_token_not_found", "session_not_found", "user_not_found"].includes(authError.code));
        if (!removedSession && (authError || !session?.access_token || session.user?.id !== job.context.owner)) throw new Error("PROFILE_READ_SESSION_CHANGED");
        // Shared cache and navigation still require the same context and no foreign session.
        if (typeof root.titanSafeClearCache !== "function") throw new Error("DELETE_CACHE_UNAVAILABLE");
        root.titanSafeClearCache();
        location.href = "/";
      } catch {
        if (deletionCurrent(job)) err.textContent = serverDeleted
          ? "Compte supprimé. Le nettoyage de cet appareil n’a pas été confirmé. Vérifie le compte actif, puis réessaie."
          : "La suppression n’a pas pu être confirmée. Vérifie ta connexion et réessaie ; rien n’a été supprimé localement.";
      } finally {
        if (deleteTask === job) deleteTask = null;
        if (d.open) {
          if (!bitsCurrent(dialog)) err.textContent = changed;
          setPending(false);
        }
      }
    });
  }

  /* ---------- Cet appareil : cache et séances de découverte ---------- */
  let cacheConfirmation = null;
  const cacheContextCurrent = (c) => c && cacheConfirmation === c && c.context === bitsContext && sameBitsContext(c.context, serverBitsContext())
    && c.guest === guest() && !root.titanAccountTransition?.active;
  function clearCache() {
    if (!bitsContext || root.titanAccountTransition?.active || cacheContextCurrent(cacheConfirmation)) return;
    const confirmation = { context: bitsContext, guest: guest() };
    cacheConfirmation = confirmation;
    return root.titanShell.confirm({
      title: "Vider le cache ?",
      message: "Les préférences locales sont effacées et la page se recharge. Les séances en attente et ton compte ne sont pas touchés.",
      confirmLabel: "Vider",
      action: () => {
        if (!cacheContextCurrent(confirmation)) throw new Error("Le compte a changé. Ferme cette fenêtre, puis réessaie.");
        try {
          if (typeof root.titanSafeClearCache !== "function") throw new Error("CACHE_UNAVAILABLE");
          root.titanSafeClearCache({ only: root.state?.user?.id });
        } catch {
          throw new Error("Le nettoyage du cache n’a pas pu être terminé. Réessaie ou recharge la page.");
        }
        partir(() => location.reload());
      },
    }).finally(() => { if (cacheConfirmation === confirmation) cacheConfirmation = null; });
  }
  /* Effacer ce que la découverte a gardé ici : les séances (TitanQueue.deleteOwner ne laisse qu'une marque qui refuse les écritures
     tardives), les brouillons, les préférences et l'identité de découverte de l'appareil. Rien n'est envoyé. */
  function eraseDiscovery() {
    if (!guest() || root.titanAccountTransition?.active) return;
    const guestId = root.state?.user?.id;
    return root.titanShell.confirm({
      title: "Effacer la découverte ?",
      message: "Tes séances, objectifs et préférences de découverte sont effacés de cet appareil. Ce n’est pas réversible, et rien n’en existe ailleurs.",
      confirmLabel: "Effacer",
      danger: true,
      action: async () => {
        if (!guest() || root.state?.user?.id !== guestId) throw new Error("Le mode a changé. Ferme cette fenêtre, puis réessaie.");
        try {
          if (!root.TitanQueue?.deleteOwner || typeof root.titanSafeClearCache !== "function") throw new Error("ERASE_UNAVAILABLE");
          await root.TitanQueue.deleteOwner(guestId);
          root.titanSafeClearCache();
          for (const key of ["titan_guest_device_id_v1", "titan_guest_imported_v1"]) localStorage.removeItem(key);
        } catch {
          throw new Error("L’effacement n’a pas pu être terminé. Réessaie, ou efface les données du site dans ton navigateur.");
        }
        partir(() => location.replace("/"));
      },
    });
  }
  /** R6 (F5) : ferme cet appareil seulement ; sans « local », le client ferme aussi la session du téléphone. La fin de session vide les
      autres onglets (js/state.js) : ce qui n'existe qu'ici reste, voir titanQuitterAppareil. */
  async function fermerIci() {
    await root.titanClient?.auth.signOut({ scope: "local" }).catch(() => {});
    await root.titanQuitterAppareil?.();
    partir(() => { location.href = "/login"; });
  }
  function signOut() {
    return root.titanShell.confirm({
      title: "Se déconnecter ?",
      message: envois().length ? "Des séances attendent encore l’envoi. Elles restent sur cet appareil et partiront à ta prochaine connexion." : t("deconnexionAide"),
      confirmLabel: "Se déconnecter",
      action: fermerIci,
    });
  }
  /** Un téléphone perdu, un ordinateur prêté : toutes les sessions du compte se ferment. Les autres d'abord : une déconnexion « global »
      refusée par le réseau fermerait quand même celle-ci, et laisserait croire que c'est fait partout. */
  function signOutEverywhere() {
    return root.titanShell.confirm({
      title: t("partoutTitre"),
      message: t("partoutMessage"),
      confirmLabel: t("partoutOui"),
      action: async () => {
        const { error } = await root.titanClient.auth.signOut({ scope: "others" }).catch((e) => ({ error: e }));
        if (error) throw new Error(t("partoutErreur"));
        await fermerIci();
      },
    });
  }

  /* ---------- Les feuilles ---------- */
  const mesSports = () => (Array.isArray(root.state?.user?.favoriteSports) ? root.state.user.favoriteSports : []);
  let cherche = "";
  const sportsAffiches = () => sportsHtml({ favoris: mesSports(), logs: root.state?.history || [], cherche });
  function envoisHtml() {
    const items = envois(), refusees = items.filter((i) => i.status === "error"), enCours = Boolean(envoiTask);
    const etat = enCours ? "Envoi en cours…" : refusees.length ? `${refusees.length} refusée${refusees.length > 1 ? "s" : ""} : ${refusees[0].reason || "données invalides"}.`
      : navigator.onLine ? "Elles partent toutes seules dès que possible." : "Elles partiront quand le réseau reviendra.";
    return `<p class="t-texte" role="status">${ecrire(items.length ? `${t("envoisNombre", { n: items.length })} sur cet appareil. ${etat}` : "Tout est envoyé.")}</p>${items.length ? `<div class="rg-pile">
      ${bouton({ libelle: "Réessayer l’envoi", genre: "second", inactif: enCours || !navigator.onLine, attrs: { "data-retry": true, "aria-busy": enCours ? "true" : null } })}
      ${refusees.length ? bouton({ libelle: "Corriger dans les séances", genre: "second", href: "/journal#attente" }) : ""}
      ${bouton({ libelle: "Exporter une copie", genre: "texte", attrs: { "data-export-pending": true } })}</div>` : ""}`;
  }
  let envoiTask = null;
  async function reessayer() {
    if (envoiTask || !root.flushPendingTrainingLogs) return;
    const owner = root.state?.user?.id, job = {};
    envoiTask = job;
    render();
    try {
      const r = await root.flushPendingTrainingLogs({ retry: true });
      if (owner === root.state?.user?.id) dire(r?.remaining ? "Envoi incomplet. Tes séances restent sur cet appareil." : "Tes séances sont dans ton compte.");
    } catch {
      if (owner === root.state?.user?.id) dire("L’envoi n’a pas abouti. Tes séances restent sur cet appareil.");
    } finally {
      if (envoiTask === job) { envoiTask = null; render(); }
    }
  }
  const PRIVACY = [
    ["publicProfile", "Être trouvable par mon code ami", "Sans cela, personne ne peut te demander en ami."],
    ["socialPresence", "Mes amis voient quand je suis actif", "Le jour seulement, jamais l’heure ni le lieu."],
    ["showStats", "Mes amis voient mes statistiques", "Jamais ta santé, ton poids, ton GPS ni tes notes."],
    ["friendRankings", "Apparaître dans les classements entre amis", ""],
  ];
  /* R7 : l'âge déclaré et l'accord sur les données de santé (js/app/accords-compte.js). */
  const A = (cle, valeurs) => root.titanTexte(`accords.${cle}`, valeurs);
  const AGES = () => ({ "15+": A("age.adulte"), "13-14": A("age.jeune") });
  function santeDetail() {
    const r = root.TitanAccords.santeDe(root.TitanAccordsCompte.reponse());
    return `${A("sante.reglageAide")}${r ? ` ${A(r.granted ? "sante.accepte" : "sante.refuse", { jour: new Date(r.at).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }) })}` : ""}`;
  }
  /** Lot K : la date de la convalescence, quand il y en a une. La retirer, c'est reprendre. */
  let soin = null;
  root.addEventListener("titan:convalescence", () => render());
  const demanderSoin = () => void root.titanConvalescence?.().then((c) => { if (c && !soin) { soin = c; if (c.depuis()) render(); } });
  const memeCompte = () => { const id = root.state?.user?.id; return () => root.state?.user?.id === id && !root.titanAccountTransition?.active; };
  async function changerAge() {
    const la = memeCompte();
    const tranche = await root.TitanUI.choisir({ titre: A("age.titre"), options: Object.entries(AGES()).map(([id, libelle]) => ({ id, libelle })), actif: root.TitanAccordsCompte.age() });
    if (!tranche || !la()) return;
    try { await root.TitanAccordsCompte.declarerAge(tranche); if (la()) dire(A("age.fait")); } catch { if (la()) dire(A("age.echec")); }
    if (la()) render();
  }
  let parcours = null;
  const chargerParcours = () => (parcours ||= root.TitanRoutes?.cardio ? Promise.resolve() : new Promise((ok, non) => { const s = document.createElement("script"); s.src = "/js/app/parcours.js?v=302.0"; s.onload = () => ok(null); s.onerror = () => { s.remove(); parcours = null; non(new Error("parcours")); }; document.head.append(s); }));
  /** N4 : les zones privées. Leur module, et celui de la carte, ne se chargent qu'à l'ouverture. */
  const zonesOuvertes = () => !guest() && root.titanFlags?.enabled?.("screens.carte", false) === true;
  async function ouvrirZones() {
    if (!zonesOuvertes()) return;
    try { await chargerParcours(); await root.TitanRoutes.zonesPrivees(); } catch { dire(root.titanTexte("carte.zones.refus.horsLigne")); }
  }
  /** F21 : le Carnet scellé. Le drapeau peut arriver après la page : la rangée apparaît alors dans la feuille déjà ouverte. */
  const carnetOuvert = () => root.titanFlags?.enabled?.("screens.carnet", false) === true;
  async function ouvrirCarnet() {
    if (!carnetOuvert()) return;
    const la = memeCompte();
    try { await root.titanChargerCarnet(); if (la()) await root.TitanCarnet.ouvrir(); } catch { if (la()) dire(t("carnetEchec")); }
  }
  /** Combien de tracés portent une fréquence cardiaque, null si le compte n'a pas répondu ; effacer : la retire et garde les tracés. Le module se
      charge à cet instant seulement. */
  async function cardioDesTraces(effacer) {
    if (guest()) return 0;
    void chargerParcours().catch(() => {});
    if (effacer) { await parcours; return root.TitanRoutes.cardio(true); }
    return parcours.then(() => root.TitanRoutes.cardio(false)).catch(() => null);
  }
  /** Le choix d'abord ; ce qui est déjà noté ensuite, seulement s'il y en a. */
  async function changerSante(accord) {
    const la = memeCompte(), C = root.TitanAccordsCompte;
    if (accord) { await C.demanderSante(); if (la()) render(); return; }
    try { await C.repondreSante(false); } catch { dire(A("sante.echec")); return render(); }
    if (!la()) return;
    render();
    dire(A("sante.retire"));
    const notees = () => [...(root.state?.history || []), ...(root.state?.archivedHistory || [])].filter((l) => root.TitanAccords.effacerSante(l.details) && (guest() || !l.syncStatus || l.syncStatus === "confirmed"));
    // N3 : un tracé gardé peut porter la fréquence cardiaque point par point. Un compte d'essai n'en a pas dans TITAN.
    const n = notees().length, traces = await cardioDesTraces(false);
    if (!la()) return;
    let tracesRestent = traces === null && root.titanFlags?.enabled?.("screens.traces", false) === true;
    if (!n && tracesRestent) return void dire(A("sante.tracesRestent"));
    const phrase = n ? [A(n > 1 ? "sante.effacerPhrase" : "sante.effacerPhraseUne", { n }), traces ? A("sante.effacerTraces", { n: traces }) : ""].filter(Boolean).join(" ") : A("sante.effacerTracesSeules", { n: traces });
    if (!(n || traces) || !(await root.TitanUI.demander({ titre: A("sante.effacerTitre"), phrase, oui: A("sante.effacerOui"), non: A("sante.effacerNon"), danger: true })) || !la()) return;
    try { for (const l of notees()) { await root.TitanSessions.update(l, root.TitanAccords.effacerSante(l.details)); if (!la()) return; } } catch { /* une panne : le compte de ce qui reste est dit ci-dessous */ }
    if (traces) { try { await cardioDesTraces(true); } catch { tracesRestent = true; } if (!la()) return; }
    const reste = notees().length;
    if (tracesRestent && !reste) return void dire(A("sante.tracesRestent"));
    dire(reste ? A("sante.effaceEnPartie", { n: reste }) : A("sante.efface"));
  }
  function confidentialiteHtml() {
    const privacy = root.state?.user?.privacy || {};
    return `<div class="pf-privacy">${guest() ? `<p class="t-secondaire">${ecrire("Rien ne quitte cet appareil.")}</p>` : PRIVACY.map(([k, libelle, detail]) => interrupteur({ libelle, detail, coche: privacy[k] === true, attrs: { "data-privacy": k } })).join("")}
      ${(root.TitanCoachMemoire?.coachs(root.state?.user?.id) || []).map((c) => rangee({ titre: t("coachVoit"), detail: c.nom, href: `/coaching#partage=${encodeURIComponent(c.id)}`, attrs: { "data-coach-voit": c.id } })).join("")}
      ${guest() ? "" : rangee({ titre: root.titanTexte("coach.mien"), href: "/coaching", attrs: { "data-mon-coach": true } })}
      ${guest() ? "" : rangee({ titre: A("age.titre"), detail: AGES()[root.TitanAccordsCompte.age()] || A("age.aDire"), action: true, attrs: { "data-age": true, "aria-haspopup": "dialog" } })}
      ${zonesOuvertes() ? rangee({ titre: root.titanTexte("carte.zones.titre"), detail: root.titanTexte("carte.zones.rangee"), action: true, attrs: { "data-zones-privees": true, "aria-haspopup": "dialog" } }) : ""}
      ${interrupteur({ libelle: A("sante.reglage"), detail: santeDetail(), coche: root.TitanAccordsCompte.accordee(), attrs: { "data-sante": true } })}
      ${soin?.depuis() ? rangee({ titre: root.titanTexte("convalescence.reglage.titre"), detail: root.titanTexte("convalescence.reglage.depuis", { jour: soin.jourDit(soin.depuis()) }), action: true, attrs: { "data-cv-ouvrir": true, "aria-haspopup": "dialog" } }) : ""}
      ${interrupteur({ libelle: "Statistiques d’usage", detail: "Jamais ta santé, ton poids, ton GPS ni tes notes.", coche: root.TitanAnalytics?.consent() === "granted", attrs: { "data-analytics": true } })}
      ${rangee({ titre: t("frequentation"), detail: t("frequentationDetail"), action: true, attrs: { "data-ga4-open": true } })}
      ${rangee({ titre: t("cache"), detail: t("cacheDetail"), action: true, attrs: { "data-clear-cache": true } })}</div>`;
  }
  const FEUILLES = {
    sports: { titre: () => t("sports"), fixe: true, dessiner: () => `<p class="t-secondaire">${ecrire(t("sportsAide"))}</p>
      <label class="rg-cherche"><span class="t-etiquette">${ecrire(t("sportsCherche"))}</span><input type="search" class="asc-input" data-sport-recherche autocomplete="off" autocapitalize="off" spellcheck="false" value=""></label><div data-sports-liste>${sportsAffiches()}</div>`, ouvrir: () => { cherche = ""; SP().ensure(); } },
    cadence: { titre: () => t("jours"), fixe: true, dessiner: () => `${choix({ nom: t("jours"), options: [1, 2, 3, 4, 5, 6, 7].map((n) => ({ id: n, libelle: n })), actif: D().cadenceSettings().target, attrs: { "data-cadence-choix": true } })}<p class="t-secondaire rg-aide">${ecrire(t("joursAide"))}</p>` },
    sources: { titre: () => t("sources"), dessiner: sourcesHtml },
    importer: { titre: () => t("importer"), dessiner: () => `${rangee({ visuel: icone("route"), titre: t("importerSortie"), detail: t("importerSortieDetail"), href: "/training?mode=import", attrs: { "data-import-sortie": true } })}${guest() ? "" : rangee({ visuel: icone("journal"), titre: t("importerHistorique"), detail: t("importerHistoriqueDetail"), action: true, attrs: { "data-source-import": true } })}` },
    exporter: { titre: () => t("exporter"), dessiner: () => { const c = csvPortee(), n = c.all; return `${carnetOuvert() ? rangee({ visuel: icone("shield"), titre: t("carnet"), detail: t("carnetDetail"), action: true, attrs: { "data-carnet-ouvrir": true, "aria-haspopup": "dialog" } }) : ""}${rangee({ visuel: icone("download"), titre: t("exporterTout"), detail: t(guest() ? "exporterToutLocal" : "exporterToutDetail"), action: true, attrs: { "data-export-json": true, disabled: Boolean(exportTask) } })}
      ${rangee({ visuel: icone("journal"), titre: t("exporterSeances"), detail: `${n} séance${n > 1 ? "s" : ""}, fichier CSV`, action: true, attrs: { "data-export-csv": true, "data-export-csv-scope": c.complete ? "complete" : "partial" } })}
      ${c.complete ? "" : `<p class="t-secondaire">${ecrire("Ton historique n’est pas entier sur cet appareil. Laisse-le se charger d’abord.")}</p>`}
      ${exportTask ? `<p class="t-secondaire" role="status" data-export-progress>${ecrire(t("exportEnCours"))}</p>` : ""}`; } },
    envois: { titre: () => t("envois"), dessiner: envoisHtml },
    confidentialite: { titre: () => t("confidentialite"), dessiner: confidentialiteHtml },
    identite: { titre: () => t("identite"), fixe: true, dessiner: () => `<form class="rg-pile" data-form-nom novalidate><label class="asc-field"><span>${ecrire(t("identiteNom"))}</span><input class="asc-input" id="pf-name" maxlength="24" value="${esc(root.state?.user?.name || "")}" autocomplete="nickname" aria-describedby="pf-name-erreur"></label>
      <p class="rg-erreur" id="pf-name-erreur" role="alert"></p>${email ? `<p class="t-secondaire">${ecrire(t("identiteEmail"))}<br><span class="t-texte" data-email>${esc(email).replace("@", "@<wbr>")}</span></p>` : ""}<button type="submit" class="bt j" data-save-name>${ecrire(t("enregistrer"))}</button></form>` },
    motdepasse: { titre: () => t("motDePasse"), dessiner: () => `<p class="t-texte">${ecrire(t("motDePasseAide"))}</p>${email ? `<p class="t-secondaire">${esc(email)}</p>` : ""}<div class="rg-pile">${bouton({ libelle: t("motDePasseBouton"), inactif: !email || Boolean(motDePasseTask), attrs: { "data-mot-de-passe": true } })}</div>
      <p class="t-secondaire">${ecrire(t("partoutAide"))}</p><div class="rg-pile">${bouton({ libelle: t("partout"), genre: "second", attrs: { "data-partout": true } })}</div>` },
  };
  let motDePasseTask = null;
  async function lienMotDePasse() {
    const job = { context: bitsContext };
    if (motDePasseTask || !email || !bitsCurrent(job)) return;
    motDePasseTask = job;
    render();
    try {
      // Le même client que « Mot de passe oublié ? » (auth.js) : le lien s'ouvre dans n'importe quel navigateur, pas seulement ici.
      const { error } = await root.initTitanRecoveryClient().auth.resetPasswordForEmail(email, { redirectTo: "https://titan-app.fr/update-password" });
      // Redemandé trop vite : le premier lien est bien parti.
      if (error && !/security purposes|only request this after/i.test(String(error.message))) throw error;
      if (bitsCurrent(job)) { feuille?.d.close(); dire(t("motDePasseFait")); }
    } catch {
      if (bitsCurrent(job)) dire(t("motDePasseErreur"));
    } finally {
      motDePasseTask = null;
      render();
    }
  }
  function ouvrir(id) {
    const f = FEUILLES[id];
    if (!f || feuille?.id === id) return;
    f.ouvrir?.();
    const corps = document.createElement("div");
    corps.className = "rg-corps";
    corps.innerHTML = f.dessiner();
    const d = UI.feuille({ titre: f.titre(), contenu: corps, surFermeture: () => {
      if (feuille?.corps === corps) { if (!feuille.parLeCompte) demande = ""; feuille = null; }
      // Le clavier revient sur la rangée, sauf si la feuille a laissé la place à une question (fréquentation).
      if (document.activeElement === document.body) hote.querySelector(`[data-reglage="${id}"]`)?.focus({ preventScroll: true });
      render();
    } });
    feuille = { id, d, corps, fixe: f.fixe === true, dessiner: f.dessiner };
    corps.addEventListener("click", onClick);
    corps.addEventListener("change", onChange);
    corps.addEventListener("input", onInput);
    corps.addEventListener("submit", onSubmit);
    corps.addEventListener("titan:choix", (e) => {
      const n = Number(e.detail.choix);
      D().setCadenceTarget(n);
      render();
    });
  }

  /* ---------- Redessiner seulement ce qui change : un lien lu ou visé ne disparaît pas sous le doigt ---------- */
  function patcher(actuel, voulu) {
    const avant = [...actuel.childNodes], apres = [...voulu.childNodes];
    if (avant.length !== apres.length) return actuel.replaceChildren(...apres);
    avant.forEach((n, i) => {
      const v = apres[i];
      const regle = (e) => e.nodeType === 1 && [e, ...e.querySelectorAll("input")].some((c) => c.type === "checkbox" && c.checked !== c.defaultChecked);
      if (n.isEqualNode(v) && !regle(n)) return;
      if (n.nodeType === 3 && v.nodeType === 3) { n.nodeValue = v.nodeValue; return; }
      const pareil = n.nodeType === 1 && v.nodeType === 1 && n.tagName === v.tagName && !n.matches("input") && n.attributes.length === v.attributes.length && [...n.attributes].every((a) => v.getAttribute(a.name) === a.value);
      if (pareil) patcher(n, v); else n.replaceWith(v);
    });
  }
  function poser(el, html) {
    const cle = (e) => [...(e?.attributes || [])].filter((a) => a.name.startsWith("data-")).map((a) => `[${a.name}="${CSS.escape(a.value)}"]`).join("");
    const vise = el.contains(document.activeElement) ? cle(document.activeElement) : "";
    const m = document.createElement("template");
    m.innerHTML = html;
    patcher(el, m.content);
    if (vise && !el.contains(document.activeElement)) el.querySelector(vise)?.focus({ preventScroll: true });
  }
  function ligneHtml(l) {
    if (l.coche !== undefined) return interrupteur({ visuel: icone(l.icon), libelle: l.titre, coche: l.coche, attrs: { "data-reglage": l.id } });
    return rangee({ visuel: icone(l.icon), titre: l.titre, complement: l.valeur, href: l.href || "", action: !l.href, chevron: !l.danger && !l.seul, attrs: { "data-reglage": l.id, class: null, ...(l.danger ? { "data-danger": true } : {}) } });
  }
  function render() {
    if (!hote || !root.state?.user) return;
    demanderSoin();
    const s = root.TitanAdventure?.snapshot, privacy = root.state.user.privacy || {}, invite = guest();
    const plan = groupes({
      invite, sports: mesSports(), jours: D().cadenceSettings().target,
      sources: { valeur: valeurSources({ lu, erreur: luErreur || !navigator.onLine, sources: sources || [], garmin: garminLinked }) },
      animations: root.titanShell.motion.reduced(), envois: envois().length,
      prive: !PRIVACY.some(([k]) => privacy[k] === true), nom: root.state.user.name || "",
      plus: s && !s.local && s.owner === root.state.user.id && typeof s.plus === "boolean" ? s.plus : null,
    });
    poser(hote, `<div class="rg-groupes">${plan.map((g) => `<section id="${g.id}" class="rg-groupe" data-groupe="${g.id}" aria-labelledby="rg-${g.id}"><h2 class="t-section" id="rg-${g.id}">${ecrire(g.titre)}</h2>${g.id === "compte" && invite ? `<p class="t-secondaire">${ecrire(t("decouverte"))}</p>` : ""}${g.lignes.map(ligneHtml).join("")}</section>`).join("")}</div>`);
    hote.setAttribute("aria-busy", "false");
    if (feuille && !feuille.fixe) poser(feuille.corps, feuille.dessiner());
  }

  /* ---------- Les gestes ---------- */
  function onSource(b) {
    const kind = b.dataset.sourceRevoke !== undefined ? "revoke" : "archive", source = kind === "revoke" ? b.dataset.sourceRevoke : b.dataset.sourceArchive;
    // Un retrait dit ce qui s'arrête, ce qui reste et comment archiver, avant d'avoir lieu.
    const entry = (center?.sources || []).find((x) => x.source === source) || (sources || []).find((x) => x.source === source) || null;
    const lines = kind === "revoke" ? root.TitanSources?.withdrawText?.(source, entry ? { counts: entry.counts || { imported: entry.imported } } : null) || [] : [];
    const asked = lines.length ? root.titanShell.confirm({ title: `Retirer ${NOMS[source] || source} ?`, message: lines[0], detail: lines.slice(1).join(" "), confirmLabel: "Retirer l’accès", danger: true }) : Promise.resolve(true);
    return asked.then((yes) => (yes ? sourceAction(kind, source) : false)).then((done) => {
      if (!done) return;
      const garmin = kind === "revoke" && source === "garmin";
      dire(garmin ? (garminWithdrawal === "withdrawn" ? "Accès retiré, chez Garmin aussi." : "Accès retiré dans TITAN. Garmin n’a pas confirmé le retrait.") : kind === "revoke" ? "Accès retiré. Plus aucune séance ne sera reçue." : "Séances archivées.");
      if (kind === "archive") setTimeout(() => location.reload(), 1200);
    }).catch(() => dire("Cette action n’a pas abouti. Réessaie."));
  }
  function onClick(e) {
    const ici = e.target.closest("a[href^='/']");
    if (ici && feuille?.corps.contains(ici) && !e.defaultPrevented && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.button) {
      e.preventDefault();
      return partir(() => location.assign(ici.getAttribute("href")));
    }
    const b = e.target.closest("button");
    if (!b || b.disabled) return;
    demande = "";
    if (b.hasAttribute("data-age")) return void changerAge();
    if (b.hasAttribute("data-zones-privees")) return void ouvrirZones();
    // La question s'affiche en bas de la page (ga4-consent.js) : sous une feuille ouverte, elle ne pourrait pas recevoir de réponse.
    if (b.hasAttribute("data-ga4-open")) return feuille?.d.close();
    const reglage = b.dataset.reglage;
    if (reglage === "deconnexion") return signOut();
    if (reglage === "supprimer") return deleteAccount();
    if (reglage === "effacer") return eraseDiscovery();
    if (reglage) return ouvrir(reglage);
    if (b.hasAttribute("data-source-import")) { feuille?.d.close(); return root.titanHistoryMigration?.open(); }
    if (b.hasAttribute("data-carnet-ouvrir")) return void ouvrirCarnet();
    if (b.hasAttribute("data-export-json")) return exportJson();
    if (b.hasAttribute("data-export-csv")) return root.titanExportSessionsCSV?.([...(root.state?.history || []), ...(root.state?.archivedHistory || [])]);
    if (b.hasAttribute("data-export-pending")) return root.titanExportPending?.();
    if (b.hasAttribute("data-retry")) return reessayer();
    if (b.hasAttribute("data-clear-cache")) return clearCache();
    if (b.hasAttribute("data-mot-de-passe")) return lienMotDePasse();
    if (b.hasAttribute("data-partout")) return signOutEverywhere();
    if (b.hasAttribute("data-sources-relire")) { luErreur = false; loadServerBits(); return render(); }
    if (b.hasAttribute("data-garmin-connect")) return connectGarmin(b.dataset.garminConnect === "dailies").catch(() => dire("Garmin n’est pas disponible pour le moment. Réessaie plus tard."));
    if (b.dataset.sourceRevoke !== undefined || b.dataset.sourceArchive !== undefined) return onSource(b);
  }
  function onChange(e) {
    const c = e.target;
    if (c.dataset.reglage === "animations") { root.titanShell.motion.set(c.checked); return render(); }
    if (c.dataset.sport) {
      const liste = Array.isArray(root.state.user.favoriteSports) ? root.state.user.favoriteSports : [];
      root.state.user.favoriteSports = c.checked ? [...new Set([...liste, c.dataset.sport])] : liste.filter((x) => x !== c.dataset.sport);
      root.saveState?.({ forceCloud: true });
      return render();
    }
    if (c.dataset.privacy) {
      root.state.user.privacy = { ...(root.state.user.privacy || {}), [c.dataset.privacy]: c.checked };
      root.saveState?.({ forceCloud: true });
      return render();
    }
    if (c.matches("[data-sante]")) return void changerSante(c.checked);
    if (c.matches("[data-analytics]") && root.TitanAnalytics?.setConsent(c.checked) !== true) dire("Ton choix n’est pas enregistré. Réessaie avant de quitter la page.");
  }
  function onInput(e) {
    if (!e.target.matches("[data-sport-recherche]")) return;
    cherche = e.target.value;
    poser(feuille.corps.querySelector("[data-sports-liste]"), sportsAffiches());
  }
  function onSubmit(e) {
    if (!e.target.matches("[data-form-nom]")) return;
    e.preventDefault();
    const champ = e.target.querySelector("#pf-name"), nom = root.titanCleanProfileName?.(champ.value) || "", erreur = e.target.querySelector("#pf-name-erreur");
    const court = nom.length < 2;
    erreur.textContent = court ? t("identiteCourt") : "";
    champ.toggleAttribute("aria-invalid", court);
    if (court) return champ.focus();
    root.state.user.name = nom;
    root.saveState?.({ forceCloud: true });
    root.titanShell.refresh();
    feuille?.d.close();
    dire(t("identiteFait"));
  }

  /* GAR-03: the return from Garmin lands here with ?garmin=<result>. Said once in words, then the address is cleaned. */
  const GARMIN_RESULTS = {
    ok: ["info", "Garmin : confirmation requise", "Connecte-toi à ton compte TITAN pour vérifier la liaison dans Réglages, Sources."],
    refused: ["warn", "Liaison annulée", "Tu as refusé l’accès sur l’écran Garmin : rien n’a été relié."],
    permission: ["warn", "Accès aux activités manquant", "Garmin n’a pas accordé l’accès aux activités. Coche-le sur l’écran Garmin et réessaie."],
    conflict: ["warn", "Compte Garmin déjà relié", "Ce compte Garmin est déjà relié à un autre compte TITAN. Retire d’abord la liaison de l’autre compte."],
    consent: ["warn", "Autorisation manquante", "Autorise d’abord Garmin dans TITAN, puis recommence la liaison."],
    error: ["warn", "Liaison impossible", "La liaison avec Garmin n’a pas abouti. Réessaie dans un moment."],
  };
  const GARMIN_REASONS = {
    state: "Cette autorisation a expiré ou ne peut plus être vérifiée. Recommence depuis Réglages, Sources et termine sous dix minutes. Assistance : GARMIN_STATE.",
    code: "Le code d’autorisation Garmin manque. Recommence la connexion et termine tous les écrans Garmin. Assistance : GARMIN_CODE.",
    token: "L’échange d’autorisation Garmin a échoué. Recommence une fois. Si cela persiste, contacte l’assistance avec GARMIN_TOKEN.",
    identity: "Le compte Garmin n’a pas pu être identifié. Vérifie le compte connecté chez Garmin, puis réessaie. Assistance : GARMIN_IDENTITY.",
    permissions: "L’accès aux activités Garmin manque. Recommence et autorise les activités sur l’écran Garmin. Assistance : GARMIN_PERMISSIONS.",
    link: "La liaison n’a pas pu être enregistrée dans TITAN. Actualise Réglages, Sources avant de réessayer. Assistance : GARMIN_LINK.",
    storage: "L’autorisation n’a pas pu être enregistrée de façon sécurisée. Actualise Réglages, Sources avant de réessayer. Assistance : GARMIN_STORAGE.",
  };
  let garminReturnController = null;

  async function garminReturn() {
    const query = new URLSearchParams(location.search);
    const status = query.get("garmin");
    if (!status) return;
    const job = { context: bitsContext };
    if (status === "complete" && (guest() || !bitsCurrent(job) || !job.context.client)) return;
    const reason = query.get("garmin_reason");
    try { history.replaceState(null, "", location.pathname + location.hash); } catch { /* the notice still shows */ }
    const notice = ([type, title, message]) => root.titanShell?.toast?.({ type, title, message });
    const tellOutcome = (value, stage) => {
      if (value === "error" && Object.hasOwn(GARMIN_REASONS, stage)) {
        return notice(["warn", "Liaison Garmin à reprendre", GARMIN_REASONS[stage]]);
      }
      return notice(Object.hasOwn(GARMIN_RESULTS, value) ? GARMIN_RESULTS[value] : GARMIN_RESULTS.error);
    };
    if (status !== "ok" && status !== "complete") return tellOutcome(status, reason);

    if (guest() || !bitsCurrent(job) || !job.context.client) return notice(GARMIN_RESULTS.ok);
    let timer;
    try {
      const session = await readBitsSession(job);
      if (!bitsCurrent(job)) return;
      if (status === "complete") {
        const controller = new AbortController();
        garminReturnController = controller;
        const deadline = setTimeout(() => controller.abort(), 20_000);
        try {
          const completion = await fetch("/.netlify/functions/garmin?action=complete", { method: "POST", credentials: "same-origin", headers: { Authorization: `Bearer ${session.access_token}` }, signal: controller.signal });
          const result = await completion.json().catch(() => null);
          if (!bitsCurrent(job)) return;
          if (!completion.ok || result?.garmin !== "ok") return tellOutcome(result?.garmin, result?.garmin_reason);
        } finally {
          clearTimeout(deadline);
          if (garminReturnController === controller) garminReturnController = null;
        }
      }
      const response = await Promise.race([
        job.context.client.rpc("titan_garmin_status_v1").setHeader("Authorization", `Bearer ${session.access_token}`),
        new Promise((_, reject) => { timer = setTimeout(() => reject(new Error("GARMIN_STATUS_TIMEOUT")), 8000); }),
      ]);
      if (!bitsCurrent(job)) return;
      await readBitsSession(job);
      if (!bitsCurrent(job)) return;
      if (response.error || typeof response.data?.linked !== "boolean") throw new Error("GARMIN_STATUS_UNCONFIRMED");
      garminLinked = response.data.linked;
      garminDailiesAuthorized = garminLinked && response.data.dailies_authorized === true;
      render();
      notice(garminLinked
        ? ["ok", "Garmin relié", "Le serveur confirme la liaison. Tes prochaines séances Garmin arriveront dans ton journal."]
        : ["warn", "Liaison Garmin non confirmée", "Le serveur ne confirme aucune liaison. Ouvre Réglages, Sources, puis relance la connexion Garmin."]);
    } catch {
      if (bitsCurrent(job)) notice(["warn", "Liaison Garmin à vérifier", "La liaison n’a pas pu être vérifiée. Actualise Réglages, Sources avec une connexion réseau avant de recommencer."]);
    } finally {
      clearTimeout(timer);
    }
  }

  /* ---------- Adresses : /reglages#sources ouvre la feuille, /reglages#compte montre le groupe ---------- */
  function suivreAdresse() {
    const id = location.hash.slice(1);
    if (!id) return;
    if (id === "zones-privees") { zonesVoulues = true; return void satisfaire(); }
    const groupe = { sport: "sport", application: "compte", donnees: "donnees", compte: "compte", sports: "sport", cadence: "sport", sources: "sport", importer: "donnees", exporter: "donnees", envois: "donnees", confidentialite: "donnees", identite: "compte", motdepasse: "compte" }[id];
    if (!groupe) return;
    demande = FEUILLES[id] ? id : "";
    if (!satisfaire()) document.getElementById(groupe)?.scrollIntoView();
  }
  /* Ce que l'adresse demande attend que le compte et la file d'envoi soient lus : la rangée peut arriver après la page, et l'arrivée
     du compte ferme les feuilles du visiteur. Un geste de la personne met fin à l'attente. */
  let zonesVoulues = false;
  function satisfaire() {
    if (zonesVoulues && zonesOuvertes() && !feuille && !root.titanAccountTransition?.active) {
      zonesVoulues = false;
      history.replaceState(history.state, "", location.pathname);
      return void ouvrirZones();
    }
    if (!demande || feuille || root.titanAccountTransition?.active || !hote.querySelector(`[data-reglage="${demande}"]`)) return false;
    // La feuille ouverte par une adresse laisse derrière elle l'écran Réglages, pas la même adresse.
    if (location.hash) history.replaceState(history.state, "", location.pathname);
    ouvrir(demande);
    return true;
  }
  let pret = false;
  function start() {
    hote = document.getElementById("reglages");
    if (!hote || !root.state?.user || !SP()) return;
    syncServerBits();
    if (exportTask && !exportContextCurrent(exportTask)) exportTask = null;
    if (!pret) {
      hote.addEventListener("click", onClick);
      hote.addEventListener("change", onChange);
      root.addEventListener("hashchange", suivreAdresse);
      root.TitanAdventure?.refresh?.();
    }
    garminReturn();
    render();
    loadServerBits();
    if (!pret) { pret = true; suivreAdresse(); } else satisfaire();
  }
  let queued = false;
  const queue = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; start(); });
  };
  ["titan:account-changed", "titan:history-updated", "titan:adventure-updated", "titan:pending-changed", "titan:flags-updated", "online", "offline"].forEach((ev) => root.addEventListener(ev, queue));
  root.addEventListener("titan:account-changing", () => {
    // Seul un visiteur qui devient son compte garde sa demande ; d'un compte à l'autre, tout se ferme.
    if (!guest()) demande = "";
    garminReturnController?.abort(); exportTask = null; resetServerBits();
    if (feuille) { feuille.parLeCompte = true; feuille.d.close(); }
    render();
  });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => setTimeout(start, 0));
  else setTimeout(start, 0);
})(typeof window === "undefined" ? globalThis : window);
