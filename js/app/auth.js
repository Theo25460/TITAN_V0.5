/* TITAN — sign in, create an account, recover access, or try without an account (L9 : ENT-01, ENT-02, ENT-07).
   The browser never sets XP, level or credits. Styles: css/titan/entree.css. */
(function () {
  "use strict";
  const SITE = "https://titan-app.fr";
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const icon = (n) => window.titanIcon(n, "i");
  const $ = (s) => document.querySelector(s);
  let mode = new URLSearchParams(location.search).get("mode") === "signup" ? "signup" : "signin";
  // B2 SIM-03: coming from an expired password link (`/login?forgot=1`), the way to get a new one is said above the form.
  const forgotHint = new URLSearchParams(location.search).has("forgot");
  let operation = null;
  let lastEmail = "";
  let validationField = null;
  const REFUS_NON_ECRIT = "Ton choix de statistiques n’a pas été enregistré. Après un rechargement, l’ancien réglage peut revenir. Vérifie-le dans les Réglages.";
  // Google sign-in is shown only when the server flag auth.google is on (it also needs the provider switched on in the Supabase dashboard).
  // null: the server has not answered yet, the place of the button is kept.
  let googleOn = null;
  // ENT-02 : le nom se demande après la première séance. En attendant, le compte porte le même nom provisoire que l'essai sans compte
  // de l'application (mobile/src/data/auth.tsx) ; sans lui, le serveur écrirait « Recrue Titan »
  // (handle_new_user). La liste de ces noms est dans js/app/nom.js. Deux comptes peuvent porter le même nom : aucune contrainte sur profiles.username.
  const NOM_PROVISOIRE = "Athlète";

  const client = () => window.titanClient || window.initTitanSupabaseClient?.();
  // The Supabase SDK loads after this script so the form paints first (measured: mobile LCP 2.7 s -> 1.7 s); actions wait for the client (10 s at most).
  const ready = async () => client() || (await window.waitForTitanSupabase?.(10000)) || null;

  function nextUrl(fallback = "/aujourdhui") {
    const requested = new URLSearchParams(location.search).get("next");
    if (!requested) return fallback;
    try {
      const t = new URL(requested, location.origin);
      // E4.1 (REPO-B3-32): « next » never points back to the sign-in page itself (a loop after signing in).
      if (/^\/(login|connexion)(\.html)?\/?$/i.test(t.pathname)) return fallback;
      return t.origin === location.origin && !t.pathname.startsWith("//") ? t.pathname + t.search + t.hash : fallback;
    } catch {
      return fallback;
    }
  }

  /** Où mène une connexion réussie : la page demandée, sinon l'invitation gardée à l'inscription (js/app/invitation.js), qui part alors. */
  function apresConnexion(fallback) {
    const invitation = window.TitanSuite?.invitation() || "", vers = nextUrl(invitation || fallback);
    if (invitation && vers === invitation) window.TitanSuite.partir(vers);
    return vers;
  }

  /* R10 : la provenance de la visite (« ?utm_source=club ») suit la personne dans l'adresse, jamais sur l'appareil (js/passage.js). */
  const avecSource = (adresse) => window.titanAvecSource?.(adresse) || adresse;
  /** La même, pour le retour de Google. Un point s'écrit « %2E » : dans la liste des retours permis de Supabase, il séparerait deux parties. */
  function provenance() {
    const source = new URL(avecSource("/login"), location.origin).searchParams.get("utm_source");
    return source ? `&utm_source=${source.replaceAll(".", "%2E")}` : "";
  }
  /** Le retour de Google n'est une inscription que si le compte vient de naître. L'envoi a une seconde, puis la page suivante s'ouvre. */
  async function inscritAvecGoogle(session) {
    if (!(Math.abs(Date.now() - Date.parse(session.user.created_at)) < 300000)) return;
    window.TitanGa4?.signupResponse?.({ user: session.user, session });
    const envoi = window.TitanAnalytics?.track("signup", {}, { owner: session.user.id });
    await Promise.race([envoi, new Promise((r) => setTimeout(r, 1000))]);
  }

  const UNAVAILABLE = "Le service de connexion est indisponible. Vérifie ton réseau puis réessaie.";
  const MESSAGES = [
    [/invalid login|invalid credentials/i, "E-mail ou mot de passe incorrect."],
    [/email not confirmed/i, "Ton adresse n’est pas encore confirmée. Ouvre le lien reçu par e-mail. S’il a expiré, demandes-en un autre."],
    [/already registered|already exists/i, "Un compte existe déjà avec cet e-mail. Connecte-toi ou réinitialise ton mot de passe."],
    [/password.*(6|8)|weak password/i, "Choisis un mot de passe d’au moins 8 caractères."],
    [/rate limit|too many/i, "Trop de tentatives. Patiente une minute avant de réessayer."],
    [/fetch|network|failed to/i, "Connexion impossible. Vérifie ton réseau puis réessaie."],
  ];
  // E1: the server refuses a second e-mail to the same address within a minute ("For security purposes, you can only request this
  // after N seconds") — only for an address that has an account. Saying so would tell who has one, and an e-mail did leave less than
  // a minute ago: the forgotten-password screens answer this refusal like an accepted request.
  const recentlyAsked = (e) => /security purposes|only request this after/i.test(String(e?.message || e));
  // Audit 05, F2: the e-mails of the whole service are refused, by the hourly limit of Supabase or by the sending service. The wait can last
  // an hour, not a minute, and an account made with Google, or none at all, needs no e-mail: the sign-up form names the two buttons it shows.
  const emailLimit = (e) => !recentlyAsked(e) && (/email rate limit/i.test(String(e?.message || e)) || e?.code === "over_email_send_rate_limit");
  const emailRefused = (e) => emailLimit(e) || /error sending .*email/i.test(String(e?.message || e));
  const human = (e, from = "") => {
    if (emailRefused(e)) {
      if (from !== "signup") return `${emailLimit(e) ? "Trop de tentatives en ce moment : l" : "L"}’e-mail n’est pas parti. Réessaie dans une heure.`;
      const sans = globalThis.document?.querySelector("[data-guest]")?.textContent || "Essayer sans compte"; // le bouton tel qu'il est écrit
      return `Beaucoup d’inscriptions en ce moment : l’e-mail de confirmation n’est pas parti. ${googleOn ? `Continue avec Google, ou touche « ${sans} ».` : `Touche « ${sans} », ou reviens dans une heure.`}`;
    }
    return MESSAGES.find(([re]) => re.test(String(e?.message || e)))?.[1] || "Action impossible pour le moment. Réessaie dans un instant.";
  };

  /* ENT-07 — ce que la personne a noté sans compte sur cet appareil, lu dans la copie locale de son essai (js/state.js). Rien ne part. */
  const SEANCES = { running: "ta course", trail: "ton trail", walking: "ta marche", hiking: "ta randonnée", cycling: "ta sortie à vélo", swimming: "ta natation", muscu_gym: "ta séance de musculation", bouldering: "ta séance d’escalade", climbing_route: "ta séance d’escalade", yoga: "ta séance de yoga", football: "ton football", tennis: "ton tennis" };
  function aGarder() {
    try {
      const etat = JSON.parse(localStorage.getItem(window.STATE_KEY) || "null");
      if (!String(etat?.user?.id || "").startsWith("guest_")) return "";
      const seances = (Array.isArray(etat.history) ? etat.history : []).filter((l) => l && !l.archived && Number(l.val) > 0);
      if (seances.length > 1) return `Crée ton compte pour garder tes ${seances.length} séances.`;
      if (!seances.length) return "";
      const [{ sport, val, unit }] = seances, nombre = (n, u) => ` de ${Number(n).toLocaleString("fr-FR", { maximumFractionDigits: 2 })}\u00a0${u}`;
      return `Crée ton compte pour garder ${SEANCES[sport] || "ta séance"}${unit === "km" || unit === "m" ? nombre(val, unit) : ""}.`;
    } catch { return ""; }
  }

  /* R7 — l'âge : le champ est écrit dans login.html, les règles dans js/core/accords.js. */
  const morceau = (id) => document.getElementById(id)?.innerHTML || "";
  const ageManquant = () => $(".auth-age")?.dataset.manque || "";

  const lien = (href, mot) => `<a href="${href}" target="_blank" rel="noopener">${mot}</a>`;
  /** Le signe officiel de Google, dans ses couleurs : sans lui, le bouton ne se reconnaît pas. */
  const SIGNE_GOOGLE = `<svg class="g" viewBox="0 0 48 48" width="20" height="20" aria-hidden="true" focusable="false"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>`;
  const googleHtml = () => `<button type="button" class="bt c" data-google>${SIGNE_GOOGLE}Continuer avec Google</button>
      <p class="t-secondaire auth-google-note">Avec Google, tu acceptes les ${lien("/legal_cgu", "conditions")} et la ${lien("/legal_privacy", "politique de confidentialité")}. TITAN reçoit seulement ton nom et ton <span class="n">e-mail</span>.</p>`;

  function view() {
    const signup = mode === "signup", garder = signup ? aGarder() : "";
    return `${garder ? `<p class="t-texte" data-a-garder>${esc(garder)}</p>` : ""}
      ${forgotHint && !signup ? `<p class="auth-note t-secondaire auth-forgot-hint">Indique ton e-mail, puis touche « Mot de passe oublié\u202f? ».</p>` : ""}
      ${googleOn === false ? "" : `<div class="auth-google"${googleOn ? "" : " data-attente"}>${googleHtml()}</div>`}
      <form id="auth-form" novalidate>
        <label class="auth-champ"><span class="t-etiquette">E-mail</span><input name="email" type="email" autocomplete="email" inputmode="email" required value="${esc(lastEmail)}"></label>
        <label class="auth-champ"><span class="t-etiquette">Mot de passe</span><span class="auth-pass"><input name="password" type="password" autocomplete="${signup ? "new-password" : "current-password"}" minlength="${signup ? 8 : 1}" required><button type="button" class="ib" data-reveal aria-label="Afficher le mot de passe">${icon("eye")}</button></span>${signup ? '<small class="t-secondaire">8 caractères au moins.</small>' : ""}</label>
        ${signup ? `${morceau("age-champ")}<label class="auth-accord"><input type="checkbox" name="terms" required><span>J’accepte les ${lien("/legal_cgu", "conditions d’utilisation")} et la ${lien("/legal_privacy", "politique de confidentialité")}.</span></label>` : ""}
        <p id="auth-validation-error" class="auth-msg" role="alert" aria-live="assertive"></p>
        <button type="submit" class="bt j auth-submit">${signup ? "Créer mon compte" : "Se connecter"}</button>
      </form>
      <div class="auth-liens">${signup
        ? `<button type="button" class="bt t" data-mode="signin">J’ai déjà un compte</button><button type="button" class="bt t" data-guest>${garder ? "Continuer sans compte" : "Essayer sans compte"}</button>`
        : `<button type="button" class="bt t" data-forgot>Mot de passe oublié\u202f?</button><button type="button" class="bt t" data-mode="signup">Créer un compte</button>`}</div>`;
  }

  // A notice told at load (a refusal from Google) must survive the re-render that follows when the feature flags arrive.
  let carried = null;
  function render() {
    clearValidation();
    $("#auth").innerHTML = view();
    $("#auth-title").textContent = mode === "signup" ? "Créer un compte" : "Connexion";
    if (carried) message(carried);
  }

  function message(text, kind = "err") {
    if (text !== carried) carried = null;
    const el = $(".auth-msg");
    if (!el) return;
    el.textContent = text;
    el.dataset.kind = kind;
  }

  function clearValidation() {
    if (!validationField) return;
    validationField.removeAttribute("aria-invalid");
    const refs = (validationField.getAttribute("aria-describedby") || "").split(/\s+/).filter(id => id && id !== "auth-validation-error");
    if (refs.length) validationField.setAttribute("aria-describedby", refs.join(" "));
    else validationField.removeAttribute("aria-describedby");
    validationField = null;
  }

  function invalidField(name, text) {
    clearValidation();
    message(text);
    const field = document.querySelector(`#auth-form [name="${name}"]`);
    if (!field) return;
    const error = document.getElementById("auth-validation-error");
    if (error) (field.closest("fieldset") || field.closest("label"))?.after(error);
    validationField = field;
    field.setAttribute("aria-invalid", "true");
    const refs = new Set((field.getAttribute("aria-describedby") || "").split(/\s+/).filter(Boolean));
    refs.add("auth-validation-error");
    field.setAttribute("aria-describedby", [...refs].join(" "));
    field.focus();
  }

  for (const event of ["input", "change"]) document.addEventListener(event, e => {
    if (operation || !validationField || (e.target !== validationField && !(e.target.type === "radio" && e.target.name === validationField.name))) return;
    clearValidation();
    message("");
  });

  function begin(label, source) {
    if (operation) return null;
    const form = $("#auth-form"), busyNode = form || source;
    const task = { source, controls: new Map(), busyNode, busy: busyNode?.getAttribute("aria-busy") };
    operation = task;
    message("");
    $("#auth").querySelectorAll("button, input, select, textarea").forEach(control => {
      task.controls.set(control, control.disabled);
      control.disabled = true;
    });
    busyNode?.setAttribute("aria-busy", "true");
    const notice = document.createElement("p");
    notice.className = "t-secondaire";
    notice.setAttribute("role", "status");
    notice.textContent = label;
    // Announce outside the busy form/button, close to the action being sent.
    if (form) form.after(notice);
    else source.after(notice);
    task.notice = notice;
    return task;
  }

  function finish(task, restoreFocus = false) {
    task.controls.forEach((disabled, control) => { control.disabled = disabled; });
    if (task.busyNode) {
      if (task.busy === null) task.busyNode.removeAttribute("aria-busy");
      else task.busyNode.setAttribute("aria-busy", task.busy);
    }
    task.notice.remove();
    if (operation === task) operation = null;
    if (restoreFocus && task.source?.isConnected && !task.source.disabled && document.activeElement === document.body) task.source.focus();
  }

  // E1: the wait before a link can be asked again. The server refuses a second e-mail to the same address within a minute.
  const RESEND_WAIT_S = 60;

  /**
   * The screen after a request that sends an e-mail. For a forgotten password the server answers the same thing whether the address
   * has an account or not, so the screen never says an e-mail was sent: it says when one is, and what to check when nothing arrives.
   */
  function sent(email, kind) {
    const reset = kind === "reset";
    const urls = window.TITAN_EXTERNAL_URLS || {};
    const support = urls.supportEmail || "titanteam.app@gmail.com";
    $("#auth").innerHTML = `<div class="auth-sent">
      <h2 class="t-section" tabindex="-1">Vérifie ta boîte mail</h2>
      ${reset
        ? `<p>Si un compte TITAN existe pour <strong>${esc(email)}</strong>, un lien vient de partir. Il ne sert qu’une fois.</p>
      <ul class="t-secondaire">
        <li>Rien reçu après deux minutes\u202f? Regarde dans les indésirables.</li>
        ${urls.authSenderEmail ? `<li>L’expéditeur est <strong>${esc(urls.authSenderEmail)}</strong>.</li>` : ""}
        <li>Aucun e-mail ne part pour une adresse sans compte.</li>
        ${googleOn ? "<li>Inscrit avec Google\u202f? Reviens, puis touche « Continuer avec Google ».</li>" : ""}
      </ul>`
        : `<p>Un lien de confirmation part vers <strong>${esc(email)}</strong>. Ouvre-le sur cet appareil pour activer ton compte.</p>
      <p class="t-secondaire">Rien reçu après quelques minutes\u202f? Regarde dans les indésirables.</p>`}
      <button type="button" class="bt c" data-resend="${esc(email)}" data-resend-kind="${reset ? "reset" : "signup"}" aria-describedby="auth-resend-wait">${reset ? "Renvoyer le lien" : "Renvoyer l’e-mail"}</button>
      <p class="t-secondaire" id="auth-resend-wait" hidden></p>
      <button type="button" class="bt t" data-mode="signin">Retour à la connexion</button>
      ${reset ? `<p class="t-secondaire">Toujours rien\u202f? Écris à <a href="mailto:${esc(support)}">${esc(support)}</a>.</p>` : ""}
      <p class="auth-msg" role="alert"></p></div>`;
    // The form is gone: the title takes the focus so a screen reader says what happened.
    $("#auth .auth-sent h2")?.focus();
    if (reset) holdResend($("#auth [data-resend]"));
  }

  /** Keeps the "send again" button on hold for the minute the server asks for, and says how long is left next to it. */
  function holdResend(button, seconds = RESEND_WAIT_S) {
    if (!button) return;
    const wait = document.getElementById(button.getAttribute("aria-describedby") || "");
    const until = Date.now() + seconds * 1000;
    button.setAttribute("aria-disabled", "true");
    const tick = () => {
      if (!button.isConnected) return clearInterval(timer);
      const left = Math.ceil((until - Date.now()) / 1000);
      if (left > 0) {
        if (wait) { wait.hidden = false; wait.textContent = `Nouvel envoi possible dans ${left} s.`; }
        return;
      }
      clearInterval(timer);
      button.removeAttribute("aria-disabled");
      if (wait) { wait.hidden = true; wait.textContent = ""; }
    };
    const timer = setInterval(tick, 1000);
    tick();
  }

  /** A button to send the confirmation link again, under the message that says the address is not confirmed yet. */
  function offerResend(email) {
    const anchor = document.getElementById("auth-validation-error");
    if (!anchor || document.querySelector("#auth-form [data-resend]")) return;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "bt c";
    button.dataset.resend = email;
    button.textContent = "Renvoyer le lien de confirmation";
    anchor.after(button);
  }

  async function submit(form) {
    if (operation) return;
    clearValidation();
    const fd = new FormData(form);
    const email = String(fd.get("email") || "").trim().toLowerCase();
    const password = String(fd.get("password") || "");
    lastEmail = email;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return invalidField("email", "Indique une adresse e-mail valide.");
    if (mode === "signin" && !password) return invalidField("password", "Indique ton mot de passe.");
    if (mode === "signup") {
      if (password.length < 8) return invalidField("password", "Choisis un mot de passe d’au moins 8 caractères.");
      if (!fd.get("age")) return invalidField("age", ageManquant());
      if (!fd.get("terms")) return invalidField("terms", "Accepte les conditions pour créer ton compte.");
    }
    const c = await ready();
    if (!c) return message(UNAVAILABLE);
    const btn = form.querySelector(".auth-submit");
    const task = begin(mode === "signin" ? "Connexion en cours…" : "Création du compte en cours…", btn);
    if (!task) return;
    let failed = false;
    try {
      if (mode === "signin") {
        const { error } = await c.auth.signInWithPassword({ email, password });
        if (error) throw error;
        location.href = apresConnexion("/aujourdhui");
        return;
      }
      // La case facultative « statistiques d'usage » a quitté l'inscription : sans elle, l'envoi reste celui d'une case laissée vide, un
      // refus écrit sur cet appareil. Le choix se fait dans Réglages, et il tient.
      const consentSaved = window.TitanAnalytics?.setConsent(false) === true;
      const { data, error } = await c.auth.signUp({ email, password, options: { emailRedirectTo: `${SITE}/onboarding`, data: { full_name: NOM_PROVISOIRE, username: NOM_PROVISOIRE, ...window.TitanAccords.declarerAge(String(fd.get("age"))), ...window.TitanAccords.accepterConditions() } } });
      if (error) throw error;
      // Une adresse déjà inscrite : le serveur répond comme pour un compte neuf, sans « identities ». Ce n'est pas une inscription.
      const deja = Array.isArray(data?.user?.identities) && !data.user.identities.length;
      if (!deja) window.TitanAnalytics?.track("signup", {}, { owner: data?.user?.id || data?.session?.user?.id || null });
      window.TitanGa4?.signupResponse?.(data);
      if (data?.session) {
        if (!consentSaved) {
          $("#auth").innerHTML = `<div class="auth-sent"><h2 class="t-section">Ton compte est créé</h2><p role="alert">${REFUS_NON_ECRIT}</p><a class="bt j" href="${esc(avecSource(nextUrl("/onboarding")))}">Continuer</a></div>`;
          return;
        }
        // M1: back to what the person was doing when they chose to create the account (`next`, same site only, as for sign-in and
        // Google); without it, the first screen as before. A confirmation e-mail still opens /onboarding (Supabase redirect list).
        location.href = avecSource(nextUrl("/onboarding"));
        return;
      }
      // Le lien de l'e-mail ouvre /onboarding, sans la page demandée : elle attend ici, dans ce navigateur (js/app/onboarding.js la reprend).
      window.TitanSuite?.garder(nextUrl(""));
      sent(email, "signup");
      if (!consentSaved) message(REFUS_NON_ECRIT);
    } catch (error) {
      failed = true;
      // An account created with Google has no password: say so instead of leaving the person guessing one.
      const wrong = mode === "signin" && /invalid login|invalid credentials/i.test(String(error?.message || error));
      message(wrong && googleOn ? `${human(error)} Si tu t’es inscrit avec Google, utilise « Continuer avec Google ».` : human(error, mode));
      // B2 SIM-03: an address never confirmed (the link expired or was lost) gets its way out on the spot: a new link.
      if (mode === "signin" && /email not confirmed/i.test(String(error?.message || error))) offerResend(email);
    } finally {
      finish(task, failed);
    }
  }

  async function forgot(button) {
    if (operation) return;
    clearValidation();
    const email = String(document.querySelector("[name=email]")?.value || "").trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return invalidField("email", "Indique ton e-mail, puis touche « Mot de passe oublié ? ».");
    await ready();
    const c = window.initTitanRecoveryClient?.();
    if (!c) return message("Le service de connexion est indisponible.");
    lastEmail = email;
    const task = begin("Envoi en cours…", button);
    if (!task) return;
    let failed = false;
    try {
      const { error } = await c.auth.resetPasswordForEmail(email, { redirectTo: `${SITE}/update-password` });
      if (error && !recentlyAsked(error)) throw error;
      sent(email, "reset");
    } catch (error) {
      failed = true;
      message(human(error));
    } finally {
      finish(task, failed);
    }
  }

  async function google(button) {
    if (operation) return;
    clearValidation();
    const c = await ready();
    if (!c) return message(UNAVAILABLE);
    const task = begin("Ouverture de Google…", button);
    if (!task) return;
    let failed = false;
    try {
      // The player comes back on the page they asked for; a new account goes through the first-launch steps like any other.
      // The player comes back HERE (not on the target page): a refusal or an error from Google is then told on the form, and a success continues to the target.
      const { error } = await c.auth.signInWithOAuth({ provider: "google", options: { redirectTo: `${SITE}/login?via=google&next=${encodeURIComponent(nextUrl("/onboarding"))}${provenance()}` } });
      if (error) throw error;
    } catch (error) {
      failed = true;
      message(human(error));
    } finally {
      finish(task, failed);
    }
  }

  async function loadFlags() {
    try {
      const c = await ready();
      const { data } = (await c?.rpc("titan_feature_flags_v1")) || {};
      const on = data?.flags?.["auth.google"] === true;
      googleOn = on;
    } catch { googleOn = false; /* the form simply stays without the button */ }
    // Only the place of the button changes: what is being typed stays.
    const place = $(".auth-google");
    if (googleOn) place?.removeAttribute("data-attente");
    // Une personne écrit : la place vide reste jusqu'au prochain écran, pour que rien ne bouge sous son doigt.
    else if (place && !$("#auth-form")?.contains(document.activeElement)) place.remove();
  }

  async function guest(button) {
    const task = begin("Ouverture du mode découverte…", button);
    if (!task) return;
    try {
      try {
        await (await ready())?.auth.signOut({ scope: "local" });
      } catch {}
      try {
        // Discovery keeps its stable device id: earlier local sessions come back.
        sessionStorage.setItem("titan_enter_discovery", "1");
      } catch {}
      location.href = avecSource("/onboarding");
    } finally {
      finish(task);
    }
  }

  async function resend(button) {
    if (operation || button.disabled || button.getAttribute("aria-disabled") === "true") return;
    const reset = button.dataset.resendKind === "reset";
    const task = begin("Envoi en cours…", button);
    if (!task) return;
    let sent = false;
    try {
      await ready();
      const c = reset ? window.initTitanRecoveryClient?.() : client();
      if (!c) throw new Error("SUPABASE_CLIENT_UNAVAILABLE");
      const { error } = reset
        ? await c.auth.resetPasswordForEmail(button.dataset.resend, { redirectTo: `${SITE}/update-password` })
        : await c.auth.resend({ type: "signup", email: button.dataset.resend, options: { emailRedirectTo: `${SITE}/onboarding` } });
      if (error && !(reset && recentlyAsked(error))) throw error;
      // Same neutral answer as the first request: nothing here tells whether the address has an account.
      message(reset ? "Demande prise en compte. Si un e-mail arrive, utilise le lien le plus récent." : "E-mail renvoyé.", "ok");
      sent = true;
    } catch (error) {
      message(error?.message === "SUPABASE_CLIENT_UNAVAILABLE" ? UNAVAILABLE : human(error));
    } finally {
      // The button stays focusable while on hold (aria-disabled), so the keyboard keeps its place.
      finish(task, true);
      if (sent) holdResend(button);
    }
  }

  document.addEventListener("click", async (e) => {
    const b = e.target.closest("button");
    if (!b || b.disabled || b.getAttribute("aria-disabled") === "true" || operation) return;
    if (b.dataset.mode) {
      // Keep only the address in page memory; passwords and checkbox choices stay form-local.
      lastEmail = document.querySelector("#auth-form [name=email]")?.value ?? lastEmail;
      mode = b.dataset.mode;
      render();
      document.querySelector("#auth-form [name=email]")?.focus();
      return;
    }
    if (b.hasAttribute("data-reveal")) {
      const input = b.parentElement.querySelector("input");
      const show = input.type === "password";
      input.type = show ? "text" : "password";
      b.setAttribute("aria-label", show ? "Masquer le mot de passe" : "Afficher le mot de passe");
      b.innerHTML = icon(show ? "eyeOff" : "eye");
      return;
    }
    if (b.hasAttribute("data-forgot")) return forgot(b);
    if (b.hasAttribute("data-google")) return google(b);
    if (b.hasAttribute("data-guest")) return guest(b);
    if (b.hasAttribute("data-sortir")) {
      await client()?.auth.signOut({ scope: "local" }).catch(() => {});
      return void location.replace("/login");
    }
    if (b.dataset.resend) return resend(b);
  });
  document.addEventListener("submit", (e) => {
    if (e.target.id === "age-form") { e.preventDefault(); return void envoyerAge(e.target); }
    if (e.target.id !== "auth-form") return;
    e.preventDefault();
    submit(e.target);
  });

  /* R7 — la question de l'âge pour un compte déjà ouvert sans elle : le retour de Google, ou une inscription interrompue. */
  let suiteAge = null;
  function demanderAge(suite, google = false) {
    suiteAge = { suite, google };
    $("#auth").innerHTML = `<form id="age-form" novalidate>${morceau("age-champ")}<p id="auth-validation-error" class="auth-msg" role="alert" aria-live="assertive"></p>${morceau("age-suite")}</form>`;
    $("#auth-title").textContent = $("#age-form legend").firstChild.textContent;
    $("#age-form input")?.focus();
  }
  async function envoyerAge(form) {
    if (operation) return;
    const tranche = String(new FormData(form).get("age") || ""), A = window.TitanAccords;
    if (!tranche) return message(ageManquant());
    const bouton = form.querySelector(".auth-submit"), task = begin(bouton.dataset.envoi, bouton);
    if (!task) return;
    try {
      const { error } = await client().auth.updateUser({ data: { ...A.declarerAge(tranche), ...(suiteAge.google ? A.accepterConditions() : {}) } });
      if (error) throw error;
      location.replace(suiteAge.suite());
    } catch (error) {
      message(human(error));
    } finally {
      finish(task, true);
    }
  }

  function paint() {
    const marque = document.getElementById("auth-mark");
    if (marque && window.titanMark) marque.innerHTML = window.titanMark("");
    render();
  }

  /** What Google (through Supabase) put in the address when the player refused or the sign-in failed; the address is cleaned afterwards. */
  function oauthError() {
    const q = new URLSearchParams(location.search);
    const h = new URLSearchParams(location.hash.replace(/^#/, ""));
    const raw = [q.get("error"), q.get("error_description"), h.get("error"), h.get("error_description")].filter(Boolean).join(" ");
    if (!raw) return null;
    try { history.replaceState(null, "", `${location.pathname}${q.get("next") ? `?next=${encodeURIComponent(q.get("next"))}` : ""}`); } catch {}
    return /access_denied|denied|cancel/i.test(raw) ? "Connexion avec Google annulée. Tu peux réessayer ou utiliser ton e-mail." : "La connexion avec Google n’a pas abouti. Réessaie, ou utilise ton e-mail.";
  }

  async function boot() {
    loadFlags();
    const refused = oauthError();
    if (refused) { carried = refused; message(refused); }
    // Already signed in: go straight on.
    try {
      const session = (await (await ready())?.auth.getSession())?.data?.session;
      if (session?.user && !refused && new URLSearchParams(location.search).get("via") === "google") {
        await inscritAvecGoogle(session);
        // R7 : Google ne donne pas l'âge. Un compte neuf répond avant d'aller plus loin ; un compte plus ancien le dit dans Réglages.
        if (window.TitanAccords.ageObligatoire(session.user)) return demanderAge(() => avecSource(apresConnexion("/onboarding")), true);
        location.replace(avecSource(apresConnexion("/onboarding")));
        return;
      }
      // Une page de l'application a vu un compte neuf sans âge (js/app/accords-compte.js) : elle envoie ici, puis on y retourne.
      if (window.TitanAccords.ageObligatoire(session?.user)) return demanderAge(() => nextUrl());
      if (session?.user) {
        $("#auth").insertAdjacentHTML("afterbegin", `<p class="auth-note">Tu es déjà connecté. <a href="${esc(nextUrl())}">Continuer</a></p>`);
      }
    } catch {}
  }
  // This script sits after the form: paint it now, without waiting for the SDK below it.
  if (document.getElementById("auth")) paint();
  else document.addEventListener("DOMContentLoaded", paint);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
