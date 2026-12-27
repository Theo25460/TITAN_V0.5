/* TITAN — partager une séance ou un record dans le Fil de ses amis, exprès. Rien ne part tout seul.
   Avec un compte seulement ; le serveur vérifie que la séance est à soi et limite le nombre de partages par jour. */
(function () {
  "use strict";
  const root = /** @type {any} */ (window), ui = () => root.TitanUI, t = (cle, vars) => ui().texte(`communaute.partage.${cle}`, vars);
  const owner = () => root.state?.user?.id || null;
  const isGuest = () => !owner() || String(owner()).startsWith("guest_");
  const context = () => ({ owner: owner(), client: root.titanClient, epoch: root.titanAccountTransition?.epoch });
  const current = (job) => job.owner === owner() && job.client === root.titanClient && job.epoch === root.titanAccountTransition?.epoch && !isGuest() && !root.titanAccountTransition?.active;
  const failure = (code) => Object.assign(new Error(code), { code });
  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const TITRE = 90, DETAIL = 140;
  let opened = null;

  function available() {
    return !isGuest() && Boolean(root.titanClient) && !root.titanAccountTransition?.active;
  }

  /* ---------- Ce que la feuille propose déjà ---------- */
  /** Coupe à un mot entier : le serveur refuse 90 et 140 caractères dépassés. */
  function couper(texte, max) {
    const s = String(texte || "").trim();
    if (s.length <= max) return s;
    const debut = s.slice(0, max), espace = debut.lastIndexOf(" ");
    return (espace > max / 2 ? debut.slice(0, espace) : debut).replace(/[\s,.:;]+$/, "");
  }
  /** « 62 km en 2 h 41, 1 180 m de dénivelé » : les chiffres de la séance, dans une phrase. */
  function chiffres(log) {
    const m = new Map(root.TitanMoment.metrics(log)), v = (nom) => (m.get(nom) && m.get(nom) !== "—" ? String(m.get(nom)) : ""), duree = v("Durée"), n = (nom) => Number(String(m.get(nom) || "").replace(/\D/g, ""));
    if (v("Distance")) return [duree ? t("en", { quoi: v("Distance"), duree }) : v("Distance"), v("Dénivelé") && t("denivele", { valeur: v("Dénivelé").replace(/^\+/, "") })].filter(Boolean).join(", ");
    const [reussis, essais] = v("Réussites").split("/");
    const faits = [v("Exercices") && t("exercices", { n: n("Exercices") }), v("Volume") && t("volume", { valeur: v("Volume") }), v("Répétitions") && t("repetitions", { n: n("Répétitions") }), v("Meilleure"), v("Sauts") && root.TitanFormat.quantity(log.val, log.unit), reussis && (essais ? t("reussites", { reussis, essais }) : t("reussis", { n: Number(reussis) })), !duree && v("Valeur")].filter(Boolean);
    return faits.length ? (duree ? t("en", { quoi: faits.join(", "), duree }) : faits.join(", ")) : duree;
  }
  /** Titre et détail d'une séance, ou du record qu'elle vient d'établir. Tout reste modifiable dans la feuille. */
  function preparer(log, record = null) {
    const F = root.TitanFormat, nom = root.TitanSports.label(log.sport), dit = chiffres(log);
    if (!record) return { kind: "session", title: couper(nom, TITRE), detail: couper(dit, DETAIL) };
    const avant = record.previous ? t("avant", { valeur: F.recordValue(record.unit, record.previous.value) }) : "";
    return { kind: "record", title: couper(`${nom} : ${record.label.toLowerCase()} ${F.recordValue(record.unit, record.value)}`, TITRE), detail: couper(avant || dit, DETAIL) };
  }

  /** Ouvre la feuille ; la promesse vaut vrai quand le partage est confirmé par le serveur. */
  function open({ kind = "session", title = "", detail = "", sport = null, logId = null } = {}) {
    if (opened && !current(opened.job)) opened.dialog.close();
    if (!available()) {
      ui().message({ texte: t("compte") });
      return Promise.resolve(false);
    }
    if (opened?.dialog.open) {
      opened.dialog.querySelector("[name=title]")?.focus();
      return opened.promise;
    }
    const job = context(), UI = ui();
    /** @type {any} */ let d;
    const promise = new Promise((resolve) => {
      let done = false, pending = false, closed = false, uncertain = false, attempt = null;
      const cancelForAccount = () => d.close();
      d = UI.feuille({
        titre: t("titre"),
        contenu: `<form class="reglages-seance" id="partage-form" data-partage-fil aria-busy="false">${UI.champ({ id: "partage-titre", libelle: t("champTitre"), valeur: couper(title, TITRE), taille: "texte", clavier: "text", attrs: { name: "title", maxlength: TITRE } })}${UI.champ({ id: "partage-detail", libelle: t("champDetail"), valeur: couper(detail, DETAIL), taille: "texte", clavier: "text", attrs: { name: "detail", maxlength: DETAIL } })}<p class="t-secondaire">${UI.ecrire(t("visible"))}</p></form>`,
        // Un refus se lit au-dessus du bouton : dans le contenu, le bouton collé en bas le couvrait.
        pied: `<div role="alert" data-partage-erreur></div>${UI.bouton({ libelle: t("bouton"), envoi: true, attrs: { form: "partage-form", "data-partage-envoyer": "" } })}`,
        surFermeture: () => {
          closed = true;
          if (attempt) { attempt.expired = true; clearTimeout(attempt.timer); attempt.controller.abort(); }
          window.removeEventListener("titan:account-changing", cancelForAccount);
          window.removeEventListener("titan:account-changed", cancelForAccount);
          if (opened?.dialog === d) opened = null;
          if (!done) resolve(false); // Sans confirmation, on ne sait pas si l'envoi déjà parti a été reçu.
        },
      });
      window.addEventListener("titan:account-changing", cancelForAccount);
      window.addEventListener("titan:account-changed", cancelForAccount);
      const body = d.querySelector("[data-partage-fil]"), err = d.querySelector("[data-partage-erreur]"), btn = d.querySelector("[data-partage-envoyer]"), libelle = btn.innerHTML;
      // Partage incertain : le lien mène au Fil, où l'on voit s'il y est.
      const refus = (cle) => { err.innerHTML = cle ? UI.bandeau({ texte: t(cle), ton: "erreur" }) + (cle === "incertain" ? UI.bouton({ libelle: t("verifier"), genre: "texte", href: "/social" }) : "") : ""; };
      const live = () => !closed && d.isConnected && d.open && current(job);
      body.addEventListener("submit", async (e) => {
        e.preventDefault();
        if (pending || uncertain || done || closed || !d.open || !d.isConnected) return;
        if (!current(job)) { d.close(); return; }
        const titleField = body.querySelector("[name=title]"), texte = titleField.value.trim();
        refus("");
        if (!texte) { refus("sansTitre"); titleField.focus(); return; }
        if (!navigator.onLine) { refus("horsLigne"); return; }
        const nomme = root.TitanNom.avant();
        if (nomme !== true && (!(await nomme) || pending || !live())) return;
        const params = {
          p_kind: kind, p_title: texte,
          p_detail: body.querySelector("[name=detail]").value.trim() || null,
          p_sport: sport || null,
          p_log_id: UUID.test(String(logId || "")) ? logId : null,
          p_visibility: "friends",
        };
        pending = true;
        const focused = /** @type {any} */ (document.activeElement);
        const controls = [...d.querySelectorAll("button,input")].map((el) => [el, el.disabled]);
        controls.forEach(([el]) => { el.disabled = true; });
        body.setAttribute("aria-busy", "true");
        d.setAttribute("aria-busy", "true"); // La feuille reste ouverte tant que la réponse n'est pas là.
        btn.textContent = t("envoi");
        const task = { expired: false, sent: false, controller: new AbortController(), timer: /** @type {any} */ (null) };
        attempt = task;
        try {
          const work = (async () => {
            const { data: auth, error: authError } = await job.client.auth.getSession();
            if (task.expired || !live()) throw failure("SHARE_SESSION_CHANGED");
            if (authError) throw authError;
            const session = auth?.session;
            if (!session?.access_token || session.user?.id !== job.owner) throw failure("SHARE_SESSION_CHANGED");
            task.sent = true;
            // Le SDK relit la session au moment d'envoyer : le jeton du compte qui a écrit ce brouillon est imposé ici.
            const { data, error, status: httpStatus } = await job.client.rpc("titan_moment_share", params)
              .setHeader("Authorization", `Bearer ${session.access_token}`).abortSignal(task.controller.signal);
            if (error) throw Object.assign(new Error(error.message || "Share failed"), {
              code: error.code,
              confirmedRejection: httpStatus >= 400 && httpStatus < 500 && /^(?:[0-9A-Z]{5}|PGRST\d{3})$/.test(error.code || ""),
            });
            if (!UUID.test(String(data?.id || "")) || data.user_id !== job.owner) throw failure("SHARE_UNCONFIRMED");
          })();
          const timeout = new Promise((_, reject) => {
            task.timer = setTimeout(() => { task.expired = true; task.controller.abort(); reject(failure("SHARE_TIMEOUT")); }, 15000);
          });
          await Promise.race([work, timeout]);
          if (task.expired || !live()) { if (!closed) d.close(); return; }
          done = true;
          resolve(true);
          d.removeAttribute("aria-busy");
          d.close();
          ui().message({ texte: t("fait") });
        } catch (error) {
          if (!live()) { if (!closed) d.close(); return; }
          if (error?.code === "SHARE_SESSION_CHANGED") { d.close(); return; }
          // Aucune clé d'unicité côté serveur : une réponse perdue ne doit pas inviter à renvoyer à l'aveugle.
          uncertain = task.sent && !error?.confirmedRejection;
          const m = String(error?.message || "");
          refus(uncertain ? "incertain" : m.includes("SOCIAL_RATE_LIMIT") ? "tropDePartages" : m.includes("Could not find") || error?.code === "PGRST202" ? "indisponible" : "rate");
        } finally {
          clearTimeout(task.timer);
          task.expired = true;
          if (attempt === task) attempt = null;
          pending = false;
          controls.forEach(([el, disabled]) => { el.disabled = disabled; });
          btn.innerHTML = libelle;
          btn.disabled = uncertain;
          body.setAttribute("aria-busy", "false");
          d.removeAttribute("aria-busy");
          if (live() && [document.body, d].includes(document.activeElement) && [...document.querySelectorAll("dialog[open]")].at(-1) === d) {
            (focused?.isConnected && !focused.disabled ? focused : body.querySelector("[name=title]")).focus({ preventScroll: true });
          }
        }
      });
    });
    opened = { dialog: d, promise, job };
    return promise;
  }

  root.TitanShare = { open, available, preparer };
})();
