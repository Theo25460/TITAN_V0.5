/* TITAN 300 — new password after a recovery e-mail. The reset session is isolated from the normal account session. */
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  let saving = false;
  let interacted = false;
  let localError = null;
  document.querySelectorAll("[data-mark]").forEach((el) => (el.innerHTML = window.titanMark?.() || ""));
  const reveal = document.querySelector("[data-reveal]");
  reveal.innerHTML = window.titanIcon?.("eye") || "";
  reveal.addEventListener("click", () => {
    if (saving || reveal.disabled) return;
    const show = $("pw").type === "password";
    $("pw").type = $("pw2").type = show ? "text" : "password";
    reveal.setAttribute("aria-label", show ? "Masquer le mot de passe" : "Afficher le mot de passe");
  });
  // B2 SIM-03: an expired or used link says what happened and gives the way out at once: a new link from the sign-in page.
  const renew = document.createElement("a");
  renew.className = "asc-btn asc-btn-secondary";
  renew.id = "pw-renew";
  renew.href = "/login?forgot=1";
  renew.hidden = true;
  renew.textContent = "Demander un nouveau lien";
  $("pw-msg").after(renew);
  const say = (text, type = "err") => {
    const m = $("pw-msg");
    m.hidden = !text;
    m.textContent = text || "";
    m.dataset.kind = type;
    renew.hidden = !/nouveau lien/.test(text || "");
  };
  // What the recovery service put in the address when the link could not be used; the address is cleaned.
  (() => {
    const h = new URLSearchParams(location.hash.replace(/^#/, "")), q = new URLSearchParams(location.search);
    const raw = [h.get("error"), h.get("error_code"), h.get("error_description"), q.get("error"), q.get("error_code"), q.get("error_description")].filter(Boolean).join(" ");
    if (!raw) return;
    try { history.replaceState(null, "", location.pathname); } catch {}
    say(/expired|otp|invalid/i.test(raw) ? "Ce lien a expiré ou a déjà servi. Demande un nouveau lien depuis « Mot de passe oublié »." : "Ce lien n’a pas pu être utilisé. Demande un nouveau lien depuis « Mot de passe oublié ».");
  })();
  function clearLocalError() {
    if (!localError) return;
    const field = localError.field;
    field.removeAttribute("aria-invalid");
    const refs = (field.getAttribute("aria-describedby") || "").split(/\s+/).filter(id => id && id !== "pw-msg");
    if (refs.length) field.setAttribute("aria-describedby", refs.join(" "));
    else field.removeAttribute("aria-describedby");
    localError = null;
  }
  function invalidField(id, text) {
    clearLocalError();
    say(text);
    const field = $(id);
    localError = { field, confirmation: id === "pw2" };
    field.setAttribute("aria-invalid", "true");
    const refs = new Set((field.getAttribute("aria-describedby") || "").split(/\s+/).filter(Boolean));
    refs.add("pw-msg");
    field.setAttribute("aria-describedby", [...refs].join(" "));
    field.focus();
  }
  for (const event of ["input", "change"]) $("pw-form").addEventListener(event, e => {
    if (saving || !localError) return;
    if (e.target !== localError.field && !(localError.confirmation && (e.target === $("pw") || e.target === $("pw2")))) return;
    clearLocalError();
    say("");
  });
  const client = () => window.initTitanRecoveryClient?.();
  const account = document.createElement("p");
  account.className = "asc-small asc-muted";
  account.hidden = true;
  $("pw-form").before(account);
  const showAccount = (session) => {
    const email = session?.user?.email;
    account.hidden = typeof email !== "string" || !email;
    account.textContent = account.hidden ? "" : `Compte concerné par ce lien : ${email}`;
  };

  let ready = false;
  client()?.auth.onAuthStateChange((event, session) => {
    ready = Boolean(session?.user?.id);
    showAccount(session);
  });

  // E1: a link that carries `token_hash` is not used up by opening the page. Mail scanners (Outlook Safe Links, company gateways)
  // open every link of an e-mail before its reader does; a link that signs in on arrival is then already spent when the person
  // touches it. Here the single-use token is only sent to the server when the person presses the button.
  const pending = (() => {
    const q = new URLSearchParams(location.search);
    const token = q.get("token_hash") || "";
    return q.get("type") === "recovery" && /^[\w-]{16,256}$/.test(token) ? token : "";
  })();
  let opening = false;
  if (pending) {
    const form = $("pw-form");
    form.hidden = true;
    const gate = document.createElement("div");
    gate.className = "asc-stack";
    gate.id = "pw-gate";
    gate.innerHTML = `<p>Ce lien est personnel et ne sert qu’une fois. Continue pour choisir ton nouveau mot de passe.</p>
      <button type="button" class="asc-btn asc-btn-primary" id="pw-open">Continuer</button>
      <p class="auth-msg" id="pw-gate-msg" role="alert" hidden></p>`;
    form.before(gate);
    const gateSay = (text, renewLink = false) => {
      const m = $("pw-gate-msg");
      m.hidden = !text;
      m.textContent = text || "";
      m.dataset.kind = "err";
      if (renewLink) { m.after(renew); renew.hidden = false; }
    };
    $("pw-open").addEventListener("click", async () => {
      if (opening) return;
      const c = client();
      if (!c) return gateSay("Le service de connexion est indisponible. Vérifie ton réseau puis réessaie.");
      opening = true;
      const button = $("pw-open");
      button.disabled = true;
      gate.setAttribute("aria-busy", "true");
      gateSay("");
      const notice = document.createElement("p");
      notice.className = "asc-small asc-muted";
      notice.setAttribute("role", "status");
      notice.textContent = "Vérification du lien…";
      gate.after(notice);
      let opened = false, spent = false;
      try {
        const { data, error } = await c.auth.verifyOtp({ token_hash: pending, type: "recovery" });
        if (error) throw error;
        if (!data?.session?.user?.id) throw new Error("expired");
        opened = true;
        ready = true;
        showAccount(data.session);
      } catch (err) {
        const m = String(err?.message || ""), status = Number(err?.status) || 0;
        // The server answered that the token is unknown, used or too old: only a new link helps. Anything else can be tried again.
        spent = /expired|invalid|otp/i.test(m) || (status >= 400 && status < 500 && status !== 429);
        gateSay(spent ? "Ce lien a expiré ou a déjà servi. Demande un nouveau lien depuis « Mot de passe oublié »."
          : navigator.onLine ? "Ce lien n’a pas pu être vérifié. Vérifie ton réseau puis réessaie." : "Pas de réseau. Réessaie une fois connecté.", spent);
      } finally {
        notice.remove();
        gate.removeAttribute("aria-busy");
        opening = false;
        // The token leaves the address once the server has answered about it, whatever the answer.
        if (opened || spent) { try { history.replaceState(null, "", location.pathname); } catch {} }
        if (opened) {
          gate.remove();
          form.hidden = false;
          $("pw").focus();
        } else if (spent) {
          button.remove();
          renew.focus();
        } else {
          button.disabled = false;
          button.focus();
        }
      }
    });
  }

  setTimeout(async () => {
    // A link waiting for its button has no session yet: nothing to diagnose until the person continues.
    if (pending) return;
    try {
      const c = client();
      if (!c) throw new Error("Auth unavailable");
      const result = await c.auth.getSession();
      if (result?.error) throw result.error;
      ready = ready || Boolean(result?.data?.session?.user?.id);
      if (!ready && !interacted) say("Ce lien a expiré ou a déjà servi. Demande un nouveau lien depuis « Mot de passe oublié ».");
    } catch {
      // This background diagnostic must not replace validation or an update result.
      if (!interacted) say(navigator.onLine ? "Ce lien n’a pas pu être vérifié. Vérifie ton réseau puis réessaie." : "Pas de réseau. Réessaie une fois connecté.");
    }
  }, 1200);

  $("pw-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (saving) return;
    interacted = true;
    clearLocalError();
    const pw = $("pw").value;
    if (pw.length < 8) return invalidField("pw", "Choisis un mot de passe d’au moins 8 caractères.");
    if (pw !== $("pw2").value) return invalidField("pw2", "Les deux mots de passe ne correspondent pas.");
    const c = client();
    if (!c) return say("Le service de connexion est indisponible. Vérifie ton réseau puis réessaie.");
    const form = $("pw-form");
    const btn = $("pw-save");
    saving = true;
    const controls = new Map();
    form.querySelectorAll("input, button").forEach(control => {
      controls.set(control, control.disabled);
      control.disabled = true;
    });
    const busy = form.getAttribute("aria-busy");
    form.setAttribute("aria-busy", "true");
    const notice = document.createElement("p");
    notice.className = "asc-small asc-muted";
    notice.setAttribute("role", "status");
    notice.textContent = "Enregistrement en cours…";
    form.after(notice);
    say("");
    let success = false;
    try {
      const receipt = await c.auth.getSession().catch(() => null);
      if (!receipt || receipt.error) return say("Ce lien n’a pas pu être vérifié. Vérifie ton réseau puis réessaie.");
      if (!receipt.data?.session?.user?.id) return say("Ce lien a expiré. Demande un nouveau lien depuis « Mot de passe oublié ».");
      const { error } = await c.auth.updateUser({ password: pw });
      if (error) throw error;
      success = true;
      window.clearTitanRecoverySession?.();
      say("Mot de passe enregistré. Connecte-toi avec ton nouveau mot de passe.", "ok");
      setTimeout(() => location.replace("/login"), 1200);
    } catch (err) {
      const m = String(err?.message || "");
      say(/same|different/i.test(m) ? "Choisis un mot de passe différent de l’ancien." : /session|expired|jwt/i.test(m) ? "Ce lien a expiré. Demande un nouveau lien depuis « Mot de passe oublié »." : navigator.onLine ? "Le mot de passe n’a pas pu être enregistré. Réessaie." : "Pas de réseau. Réessaie une fois connecté.");
    } finally {
      notice.remove();
      if (busy === null) form.removeAttribute("aria-busy");
      else form.setAttribute("aria-busy", busy);
      // Success stays reserved until navigation; a failure restores the draft and retry.
      if (!success) {
        saving = false;
        controls.forEach((disabled, control) => { control.disabled = disabled; });
        if (!btn.disabled && document.activeElement === document.body) btn.focus();
      }
    }
  });
})();
