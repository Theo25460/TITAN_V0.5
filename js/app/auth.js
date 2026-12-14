/* TITAN 300 — sign in, create an account, recover access, or try without an account.
   The profile row is created by the server (auth trigger); the browser never sets XP, level or credits. */
(function () {
  "use strict";
  const SITE = "https://titan-app.fr";
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const icon = (n) => window.titanIcon(n);
  const $ = (s) => document.querySelector(s);
  let mode = new URLSearchParams(location.search).get("mode") === "signup" ? "signup" : "signin";
  // B2 SIM-03: coming from an expired password link (`/login?forgot=1`), the way to get a new one is said above the form.
  const forgotHint = new URLSearchParams(location.search).has("forgot");
  let operation = null;
  let lastEmail = "";
  let validationField = null;
  // Google sign-in is shown only when the server flag auth.google is on (it also needs the provider switched on in the Supabase dashboard).
  let googleOn = false;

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

  const MESSAGES = [
    [/invalid login|invalid credentials/i, "E-mail ou mot de passe incorrect."],
    [/email not confirmed/i, "Ton adresse n’est pas encore confirmée. Ouvre le lien de l’e-mail de bienvenue ; s’il a expiré, demande-en un nouveau ci-dessous."],
    [/already registered|already exists/i, "Un compte existe déjà avec cet e-mail. Connecte-toi ou réinitialise ton mot de passe."],
    [/password.*(6|8)|weak password/i, "Choisis un mot de passe d’au moins 8 caractères."],
    [/rate limit|too many/i, "Trop de tentatives. Patiente une minute avant de réessayer."],
    [/fetch|network|failed to/i, "Connexion impossible. Vérifie ton réseau puis réessaie."],
  ];
  // E1: the server refuses a second e-mail to the same address within a minute ("For security purposes, you can only request this
  // after N seconds") — only for an address that has an account. Saying so would tell who has one, and an e-mail did leave less than
  // a minute ago: the forgotten-password screens answer this refusal like an accepted request.
  const recentlyAsked = (e) => /security purposes|only request this after/i.test(String(e?.message || e));
  const human = (e) => MESSAGES.find(([re]) => re.test(String(e?.message || e)))?.[1] || "Action impossible pour le moment. Réessaie dans un instant.";

  function view() {
    const signup = mode === "signup";
    return `
      <div class="auth-tabs asc-seg" role="group" aria-label="Connexion ou inscription">
        <button type="button" data-mode="signin" aria-pressed="${!signup}">Se connecter</button>
        <button type="button" data-mode="signup" aria-pressed="${signup}">Créer un compte</button>
      </div>
      ${forgotHint && !signup ? `<p class="asc-note auth-forgot-hint">${icon("info")}<span>Pour recevoir un nouveau lien, indique ton e-mail puis touche « Mot de passe oublié ? ».</span></p>` : ""}
      <form id="auth-form" class="asc-stack" novalidate>
        ${signup ? `<label class="asc-field"><span>Nom affiché</span><input class="asc-input" name="name" autocomplete="nickname" maxlength="24" minlength="2" required placeholder="Ton prénom ou un pseudo"><small>Visible seulement si tu partages quelque chose. Ton profil est privé par défaut.</small></label>` : ""}
        <label class="asc-field"><span>E-mail</span><input class="asc-input" name="email" type="email" autocomplete="email" inputmode="email" required value="${esc(lastEmail)}"></label>
        <label class="asc-field"><span>Mot de passe</span><span class="auth-pass"><input class="asc-input" name="password" type="password" autocomplete="${signup ? "new-password" : "current-password"}" minlength="${signup ? 8 : 1}" required><button type="button" class="asc-btn asc-btn-ghost asc-btn-icon" data-reveal aria-label="Afficher le mot de passe">${icon("eye")}</button></span>${signup ? "<small>8 caractères minimum. Une phrase courte est plus sûre qu’un mot compliqué.</small>" : ""}</label>
        ${
          signup
            ? `<label class="auth-check"><input type="checkbox" name="terms" required><span><strong>Obligatoire</strong>J’accepte les <a href="/legal_cgu" target="_blank" rel="noopener">conditions d’utilisation</a> et la <a href="/legal_privacy" target="_blank" rel="noopener">politique de confidentialité</a>.</span></label>
               <label class="auth-check"><input type="checkbox" name="analytics"><span><strong>Facultatif</strong>J’aide à améliorer TITAN avec des statistiques d’usage. Jamais de santé, de poids, de GPS ni de notes. <small class="asc-faint">Modifiable à tout moment.</small></span></label>`
            : ""
        }
        <p id="auth-validation-error" class="auth-msg" role="alert" aria-live="assertive"></p>
        <button type="submit" class="asc-btn asc-btn-primary asc-btn-block auth-submit">${signup ? "Créer mon compte" : "Se connecter"}</button>
        ${signup ? "" : `<button type="button" class="asc-btn asc-btn-ghost asc-btn-sm auth-forgot" data-forgot>Mot de passe oublié ?</button>`}
      </form>
      <div class="auth-or"><span>ou</span></div>
      ${googleOn ? `<button type="button" class="asc-btn asc-btn-secondary asc-btn-block" data-google>Continuer avec Google</button>
      <p class="asc-small asc-faint auth-google-note">En continuant avec Google, tu acceptes les <a href="/legal_cgu" target="_blank" rel="noopener">conditions d’utilisation</a> et la <a href="/legal_privacy" target="_blank" rel="noopener">politique de confidentialité</a>. TITAN reçoit ton nom et ton adresse e-mail, rien d’autre.</p>` : ""}
      <button type="button" class="asc-btn asc-btn-secondary asc-btn-block" data-guest>${icon("offline")} Essayer sans compte</button>
      <p class="asc-small asc-faint auth-guest-note">Mode découverte : tes séances restent sur cet appareil. Tu pourras les rattacher à un compte plus tard.</p>`;
  }

  // A notice told at load (a refusal from Google) must survive the re-render that follows when the feature flags arrive.
  let carried = null;
  function render() {
    clearValidation();
    $("#auth").innerHTML = view();
    $("#auth-title").textContent = mode === "signup" ? "Commence ton ascension." : "Content de te revoir.";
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
    if (error) field.closest("label")?.after(error);
    validationField = field;
    field.setAttribute("aria-invalid", "true");
    const refs = new Set((field.getAttribute("aria-describedby") || "").split(/\s+/).filter(Boolean));
    refs.add("auth-validation-error");
    field.setAttribute("aria-describedby", [...refs].join(" "));
    field.focus();
  }

  for (const event of ["input", "change"]) document.addEventListener(event, e => {
    if (operation || e.target !== validationField) return;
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
    notice.className = "asc-small asc-muted";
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
    $("#auth").innerHTML = `<div class="asc-stack auth-sent">
      <span class="auth-sent-icon">${icon("send")}</span>
      <h2 class="asc-h3" tabindex="-1">Vérifie ta boîte mail</h2>
      ${reset
        ? `<p>Si un compte TITAN existe pour <strong>${esc(email)}</strong>, un lien pour choisir un nouveau mot de passe vient de partir. Il ne sert qu’une fois.</p>
      <ul class="auth-sent-help asc-small">
        <li>Rien reçu après deux minutes ? Regarde dans les indésirables${urls.authSenderEmail ? ` : l’expéditeur est <strong>${esc(urls.authSenderEmail)}</strong>` : ""}.</li>
        <li>Aucun e-mail ne part pour une adresse sans compte : vérifie que c’est bien celle de ton inscription.</li>
        ${googleOn ? "<li>Inscrit avec Google ? Reviens à la connexion et utilise « Continuer avec Google ».</li>" : ""}
      </ul>`
        : `<p>Un lien de confirmation part vers <strong>${esc(email)}</strong>. Ouvre-le sur cet appareil pour activer ton compte.</p>
      <p class="asc-small asc-muted">Rien reçu après quelques minutes ? Regarde dans les indésirables.</p>`}
      <button type="button" class="asc-btn asc-btn-secondary" data-resend="${esc(email)}" data-resend-kind="${reset ? "reset" : "signup"}" aria-describedby="auth-resend-wait">${reset ? "Renvoyer le lien" : "Renvoyer l’e-mail"}</button>
      <p class="asc-small asc-muted" id="auth-resend-wait" hidden></p>
      <button type="button" class="asc-btn asc-btn-ghost" data-mode="signin">Retour à la connexion</button>
      ${reset ? `<p class="asc-small asc-muted">Toujours rien ? Écris à <a href="mailto:${esc(support)}">${esc(support)}</a>.</p>` : ""}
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
    button.className = "asc-btn asc-btn-secondary asc-btn-block";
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
    const name = String(fd.get("name") || "").replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, 24);
    if (mode === "signin" && !password) return invalidField("password", "Indique ton mot de passe.");
    if (mode === "signup") {
      if (name.length < 2) return invalidField("name", "Choisis un nom de 2 caractères minimum.");
      if (password.length < 8) return invalidField("password", "Choisis un mot de passe d’au moins 8 caractères.");
      if (!fd.get("terms")) return invalidField("terms", "Accepte les conditions pour créer ton compte.");
    }
    const c = await ready();
    if (!c) return message("Le service de connexion est indisponible. Vérifie ton réseau puis réessaie.");
    const btn = form.querySelector(".auth-submit");
    const task = begin(mode === "signin" ? "Connexion en cours…" : "Création du compte en cours…", btn);
    if (!task) return;
    let failed = false;
    try {
      if (mode === "signin") {
        const { error } = await c.auth.signInWithPassword({ email, password });
        if (error) throw error;
        location.href = nextUrl();
        return;
      }
      const consentSaved = window.TitanAnalytics?.setConsent(Boolean(fd.get("analytics"))) === true;
      const { data, error } = await c.auth.signUp({ email, password, options: { emailRedirectTo: `${SITE}/onboarding`, data: { full_name: name, username: name } } });
      if (error) throw error;
      window.TitanAnalytics?.track("signup", {}, { owner: data?.user?.id || data?.session?.user?.id || null });
      if (data?.user) window.TitanGa4?.conversion("sign_up"); // the server accepted the account; GA4 itself only acts with its own consent
      if (data?.session) {
        if (!consentSaved) {
          $("#auth").innerHTML = `<div class="asc-stack"><h2 class="asc-h3">Ton compte est créé</h2><p role="alert">Ton choix de statistiques n’a pas été enregistré. Il vaut pour cette page ; après navigation ou rechargement, l’ancien réglage peut revenir. Vérifie-le dans Profil.</p><a class="asc-btn asc-btn-primary" href="${esc(nextUrl("/onboarding"))}">Continuer</a></div>`;
          return;
        }
        // M1: back to what the person was doing when they chose to create the account (`next`, same site only, as for sign-in and
        // Google); without it, the first screen as before. A confirmation e-mail still opens /onboarding (Supabase redirect list).
        location.href = nextUrl("/onboarding");
        return;
      }
      sent(email, "signup");
      if (!consentSaved) message("Ton choix de statistiques n’a pas été enregistré. Il vaut pour cette page ; après navigation ou rechargement, l’ancien réglage peut revenir. Vérifie-le dans Profil.");
    } catch (error) {
      failed = true;
      // An account created with Google has no password: say so instead of leaving the person guessing one.
      const wrong = mode === "signin" && /invalid login|invalid credentials/i.test(String(error?.message || error));
      message(wrong && googleOn ? `${human(error)} Si tu t’es inscrit avec Google, utilise « Continuer avec Google ».` : human(error));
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
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return invalidField("email", "Indique ton e-mail ci-dessus, puis touche « Mot de passe oublié ? ».");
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
    if (!c) return message("Le service de connexion est indisponible. Vérifie ton réseau puis réessaie.");
    const task = begin("Ouverture de Google…", button);
    if (!task) return;
    let failed = false;
    try {
      // The player comes back on the page they asked for; a new account goes through the first-launch steps like any other.
      // The player comes back HERE (not on the target page): a refusal or an error from Google is then told on the form, and a success continues to the target.
      const { error } = await c.auth.signInWithOAuth({ provider: "google", options: { redirectTo: `${SITE}/login?via=google&next=${encodeURIComponent(nextUrl("/onboarding"))}` } });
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
      if (on !== googleOn) { googleOn = on; if (!operation) render(); }
    } catch { /* the form simply stays without the button */ }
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
      location.href = "/onboarding";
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
      message(error?.message === "SUPABASE_CLIENT_UNAVAILABLE" ? "Le service de connexion est indisponible. Vérifie ton réseau puis réessaie." : human(error));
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
      document.querySelector("[name=" + (mode === "signup" ? "name" : "email") + "]")?.focus();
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
    if (b.dataset.resend) return resend(b);
  });
  document.addEventListener("submit", (e) => {
    if (e.target.id !== "auth-form") return;
    e.preventDefault();
    submit(e.target);
  });

  function paint() {
    for (const id of ["auth-mark", "auth-mark-m"]) {
      const el = document.getElementById(id);
      if (el && window.titanMark) el.innerHTML = window.titanMark();
    }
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
        location.replace(nextUrl("/onboarding"));
        return;
      }
      if (session?.user) {
        $("#auth").insertAdjacentHTML("afterbegin", `<p class="asc-note">${icon("check")}<span>Tu es déjà connecté. <a href="${esc(nextUrl())}">Continuer</a></span></p>`);
      }
    } catch {}
  }
  // This script sits after the form: paint it now, without waiting for the SDK below it.
  if (document.getElementById("auth")) paint();
  else document.addEventListener("DOMContentLoaded", paint);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
  // Inside the Android app (Trusted Web Activity) the application is already installed: the store badges are not shown (GP14).
  try {
    if (new URLSearchParams(location.search).get("source") === "twa" || document.referrer.startsWith("android-app://") || localStorage.getItem("titan_twa") === "1") {
      document.querySelectorAll("[data-store-badges]").forEach((el) => el.remove());
    }
  } catch (_) {}
})();
