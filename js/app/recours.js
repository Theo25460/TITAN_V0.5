/* TITAN 300 — Recours: the player sees which of their sessions are excluded (or their account suspended), contests them
   with a reasoned message and reads the team's answer. Server rules: titan_my_review_state_v1, titan_appeal_submit_v1,
   titan_my_appeals_v1. Nothing is automatic and nothing is decided here. */
(function () {
  "use strict";
  const esc = (s) => window.titanEsc(s);
  const ERRORS = {
    MESSAGE_REQUIRED: "Écris entre 10 et 500 caractères.",
    NOT_EXCLUDED: "Cette séance n’est plus exclue : il n’y a plus rien à contester.",
    NOT_SUSPENDED: "Ton compte n’est pas suspendu.",
    SESSION_NOT_FOUND: "Cette séance n’existe plus.",
    APPEAL_ALREADY_OPEN: "Un recours est déjà en cours pour cela.",
    APPEAL_LIMIT: "Tu as déjà cinq recours en attente : attends une réponse.",
    APPEAL_COOLDOWN: "Ton dernier recours a été refusé il y a moins de 7 jours : tu pourras en déposer un nouveau ensuite.",
    AUTH_REQUIRED: "Connecte-toi pour déposer un recours.",
    ANSWER_REQUIRED: "Écris entre 3 et 500 caractères.",
    REQUEST_NOT_OPEN: "Cette demande n’attend plus de réponse (déjà répondue, ou close par l’équipe).",
    REQUEST_NOT_FOUND: "Cette demande n’existe plus.",
  };
  const VERIFY_STATUS = { open: "À traiter", answered: "Réponse envoyée", closed: "Clôturée" };
  const STATUS = { open: "En cours d’examen", accepted: "Accepté", declined: "Refusé" };
  const TIMEOUT_MS = 8000;
  const root = () => document.getElementById("recours");
  let token = 0;
  let busy = false;
  let sendId = 0;
  let loadedOnce = false;
  let opener = null;

  const context = () => ({ owner: window.state?.user?.id, client: window.titanClient, epoch: window.titanAccountTransition?.epoch });
  const same = (a, b) => !!a.owner && a.owner === b.owner && a.client === b.client && a.epoch === b.epoch;
  const isGuest = (id) => !id || String(id).startsWith("guest_");
  const errorText = (error, fallback = "Le recours n’a pas pu être envoyé. Réessaie dans un instant.") => {
    const message = String((error && error.message) || error || "");
    const code = Object.keys(ERRORS).find((key) => message.includes(key));
    return code ? ERRORS[code] : fallback;
  };
  const date = (value) => {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }).replace(/^1 /, "1er ");
  };
  const withTimeout = (promise) =>
    Promise.race([promise, new Promise((_, reject) => setTimeout(() => reject(new Error("TIMEOUT")), TIMEOUT_MS))]);

  const UI = window.TitanUI, ecrire = UI.ecrire;
  function show(html) {
    const el = root();
    if (!el) return;
    el.innerHTML = html;
    el.setAttribute("aria-busy", "false");
  }
  const section = (id, titre, corps, attrs = "") => `<section aria-labelledby="${id}"${attrs}><h2 class="t-section" id="${id}">${ecrire(titre)}</h2>${corps}</section>`;
  const phrase = (dit) => `<p class="t-texte">${ecrire(dit)}</p>`;
  const zone = ({ id, nom, libelle, lignes, aide = "", erreur }) => `<label class="t-secondaire" for="${id}">${ecrire(libelle)}</label>
      <textarea class="t-texte" id="${id}" name="${nom}" rows="${lignes}" maxlength="500" required aria-describedby="${aide ? `${id}-aide ` : ""}${id}-erreur"></textarea>
      ${aide ? `<p class="t-secondaire" id="${id}-aide">${ecrire(aide)}</p>` : ""}<p class="t-secondaire" id="${id}-erreur" role="alert" tabindex="-1" ${erreur} hidden></p>`;

  function sessionLine(s) {
    const S = window.TitanSports, contester = !s.hasOpenAppeal;
    const mesure = Number.isFinite(Number(s.value)) ? `, ${window.TitanFormat.number(Number(s.value), 2)} ${s.unit || ""}`.trimEnd() : "";
    return `<li>${UI.rangee({ visuel: UI.sport({ icone: S.iconOf(s.sport), famille: S.familyOf(s.sport) }), titre: S.label(s.sport), detail: `${date(s.date)}${mesure}`, complement: contester ? "Contester" : "Recours en cours", action: contester, attrs: contester ? { "data-appeal-open": "session", "data-session": s.id } : {} })}</li>`;
  }

  function appealLine(a) {
    return `<li>${UI.rangee({ titre: a.kind === "session" ? "Séance exclue" : "Compte suspendu", detail: date(a.createdAt), complement: STATUS[a.status] || a.status, attrs: { "data-status": a.status } })}${a.decisionNote ? phrase(`Réponse de l’équipe : ${a.decisionNote}`) : ""}</li>`;
  }

  function verifyLine(r) {
    const form = r.status === "open"
      ? `<form data-verify-send data-id="${esc(r.id)}" novalidate>${zone({ id: `verify-answer-${esc(r.id)}`, nom: "answer", libelle: "Ta réponse (3 à 500 caractères)", lignes: 4, erreur: "data-verify-error" })}
          ${UI.bouton({ libelle: "Envoyer ma réponse", genre: "second", envoi: true })}</form>`
      : "";
    return `<li>${UI.rangee({ titre: "Demande de l’équipe", detail: date(r.createdAt), complement: VERIFY_STATUS[r.status] || r.status, attrs: { "data-status": r.status } })}${phrase(r.message)}${r.answer ? phrase(`Ta réponse : ${r.answer}`) : ""}${form}</li>`;
  }

  function verifySection(verification) {
    const list = Array.isArray(verification?.requests) ? verification.requests : [];
    if (!list.length) return "";
    return section("rec-verif", "Vérifications demandées", `${phrase("Une personne de l’équipe te demande de confirmer quelque chose. Répondre ne déclenche aucune sanction automatique : ta réponse est relue par une personne de l’équipe.")}<ul>${list.map(verifyLine).join("")}</ul>`, ' id="verification"');
  }

  function render(state, appeals, verification) {
    const sessions = Array.isArray(state?.excludedSessions) ? state.excludedSessions : [];
    const list = Array.isArray(appeals?.appeals) ? appeals.appeals : [];
    const suspended = !!state?.account?.suspended;
    const hasOpenAccount = list.some((a) => a.kind === "account" && a.status === "open");
    const compte = !suspended ? phrase("Ton compte n’est pas suspendu.")
      : `${phrase(`Ton compte est actuellement ${state.account.banned ? "bloqué" : "suspendu"}.`)}${hasOpenAccount ? phrase("Recours en cours") : UI.bouton({ libelle: "Contester", genre: "second", attrs: { "data-appeal-open": "account" } })}`;
    show(`${verifySection(verification)}
      ${phrase("Une séance peut être mise à l’écart des classements et des défis le temps d’une vérification, et ton compte peut être suspendu. Si tu penses que c’est une erreur, explique-le ici : une personne de l’équipe relit ta demande et te répond. Rien n’est supprimé et aucune décision n’est automatique.")}
      ${section("rec-compte", "Ton compte", compte)}
      ${section("rec-seances", "Séances exclues", sessions.length ? `<ul>${sessions.map(sessionLine).join("")}</ul>` : phrase("Aucune de tes séances n’est exclue."))}
      <div data-appeal-form></div>
      ${section("rec-reponses", "Tes recours", list.length ? `<ul>${list.map(appealLine).join("")}</ul>` : phrase("Tu n’as déposé aucun recours."))}
      <p class="t-texte" role="status" tabindex="-1" data-appeal-live></p>`);
  }

  function formHtml(kind, session) {
    return `<form data-appeal-send data-kind="${esc(kind)}" data-session="${esc(session || "")}" novalidate>
      <h2 class="t-section">${ecrire(kind === "session" ? "Contester cette séance" : "Contester la suspension")}</h2>
      ${zone({ id: "appeal-message", nom: "message", libelle: "Ce qui s’est passé (10 à 500 caractères)", lignes: 5, aide: "Reste factuel : ton matériel, le contexte, ce qui explique la séance. Ne mets pas de données de santé.", erreur: "data-appeal-error" })}
      ${UI.bouton({ libelle: "Envoyer le recours", envoi: true })}${UI.bouton({ libelle: "Annuler", genre: "texte", attrs: { "data-appeal-cancel": true } })}
    </form>`;
  }

  async function load() {
    loadedOnce = true;
    const run = ++token;
    const ctx = context();
    const el = root();
    if (!el) return false;
    if (isGuest(ctx.owner) || !ctx.client) {
      show(UI.vide({ phrase: "Connecte-toi pour contester une décision.", bouton: { libelle: "Se connecter", href: "/login" } }));
      return false;
    }
    try {
      const [state, appeals] = await withTimeout(Promise.all([ctx.client.rpc("titan_my_review_state_v1"), ctx.client.rpc("titan_my_appeals_v1")]));
      if (run !== token || !same(ctx, context())) return false;
      if (state.error || appeals.error) throw state.error || appeals.error;
      // The verification list is optional: an older server without it shows the rest of the page as before.
      let verification = null;
      try {
        const v = await withTimeout(ctx.client.rpc("titan_my_verification_requests_v1"));
        if (!v.error) verification = v.data;
      } catch {}
      if (run !== token || !same(ctx, context())) return false;
      render(state.data, appeals.data, verification);
      if (location.hash === "#verification") root()?.querySelector("#verification")?.scrollIntoView?.();
      return true;
    } catch (error) {
      if (run !== token || !same(ctx, context())) return false;
      const old = /could not find the function|PGRST202/i.test(String(error?.message || "")) || error?.code === "PGRST202";
      show(`${old ? '<div class="vue-lac" aria-hidden="true"></div>' : ""}<div role="alert">${UI.vide({ phrase: old ? "Le service de recours n’est pas encore disponible." : "Impossible de charger tes recours pour le moment.", bouton: { libelle: "Réessayer", genre: "second", attrs: { "data-appeal-retry": true } } })}</div>`);
      return false;
    }
  }

  async function send(form) {
    if (busy) return;
    const ctx = context();
    const message = String(form.elements.message.value || "").trim();
    const error = form.querySelector("[data-appeal-error]");
    const button = form.querySelector('[type="submit"]');
    const mine = ++sendId;
    const fail = (text) => { error.textContent = text; error.hidden = false; error.focus(); };
    error.hidden = true;
    if (message.length < 10 || message.length > 500) { fail(ERRORS.MESSAGE_REQUIRED); form.elements.message.focus(); return; }
    busy = true;
    button.disabled = true;
    button.firstElementChild.textContent = "Envoi…";
    try {
      const kind = form.dataset.kind;
      const { error: rpcError } = await withTimeout(ctx.client.rpc("titan_appeal_submit_v1", { p_kind: kind, p_session: kind === "session" ? form.dataset.session : null, p_message: message }));
      if (!same(ctx, context())) return;
      if (rpcError) throw rpcError;
      busy = false;
      if (await load() && same(ctx, context())) {
        const live = root()?.querySelector("[data-appeal-live]");
        if (live) { live.textContent = "Recours envoyé. Tu verras la réponse ici."; live.focus(); }
      }
    } catch (e) {
      if (!same(ctx, context())) return;
      fail(e && e.message === "TIMEOUT" ? "Le serveur ne répond pas. Ton texte est conservé : réessaie." : errorText(e));
      button.disabled = false;
      button.firstElementChild.textContent = "Envoyer le recours";
    } finally {
      if (mine === sendId) busy = false;
    }
  }

  async function sendAnswer(form) {
    if (busy) return;
    const ctx = context();
    const answer = String(form.elements.answer.value || "").trim();
    const error = form.querySelector("[data-verify-error]");
    const button = form.querySelector('[type="submit"]');
    const mine = ++sendId;
    const fail = (text) => { error.textContent = text; error.hidden = false; error.focus(); };
    error.hidden = true;
    if (answer.length < 3 || answer.length > 500) { fail(ERRORS.ANSWER_REQUIRED); form.elements.answer.focus(); return; }
    busy = true;
    button.disabled = true;
    button.firstElementChild.textContent = "Envoi…";
    try {
      const { error: rpcError } = await withTimeout(ctx.client.rpc("titan_verification_answer_v1", { p_id: Number(form.dataset.id), p_answer: answer }));
      if (!same(ctx, context())) return;
      if (rpcError) throw rpcError;
      busy = false;
      if (typeof window.titanRefreshVerificationAlert === "function") window.titanRefreshVerificationAlert();
      if (await load() && same(ctx, context())) {
        const live = root()?.querySelector("[data-appeal-live]");
        if (live) { live.textContent = "Réponse envoyée. Merci."; live.focus(); }
      }
    } catch (e) {
      if (!same(ctx, context())) return;
      fail(e && e.message === "TIMEOUT" ? "Le serveur ne répond pas. Ton texte est conservé : réessaie." : errorText(e, "La réponse n’a pas pu être envoyée. Réessaie dans un instant."));
      button.disabled = false;
      button.firstElementChild.textContent = "Envoyer ma réponse";
    } finally {
      if (mine === sendId) busy = false;
    }
  }

  function start() {
    const el = root();
    if (!el) return;
    el.addEventListener("click", (event) => {
      const open = event.target.closest("[data-appeal-open]");
      if (open) {
        opener = open;
        const slot = el.querySelector("[data-appeal-form]");
        slot.innerHTML = formHtml(open.dataset.appealOpen, open.dataset.session);
        slot.querySelector("textarea").focus();
        return;
      }
      if (event.target.closest("[data-appeal-cancel]")) { el.querySelector("[data-appeal-form]").innerHTML = ""; if (opener && opener.isConnected) opener.focus(); return; }
      if (event.target.closest("[data-appeal-retry]")) load();
    });
    el.addEventListener("submit", (event) => {
      const answerForm = event.target.closest("[data-verify-send]");
      if (answerForm) { event.preventDefault(); sendAnswer(answerForm); return; }
      const form = event.target.closest("[data-appeal-send]");
      if (!form) return;
      event.preventDefault();
      send(form);
    });
    show(UI.ouverture(document.getElementById("recours"), { nombre: 3 }));
    el.setAttribute("aria-busy", "true");
    load();
  }

  window.addEventListener("titan:account-changing", () => { token++; sendId++; busy = false; loadedOnce = false; const el = root(); if (el) { el.innerHTML = ""; el.setAttribute("aria-busy", "true"); } });
  window.addEventListener("titan:account-changed", () => load());
  let first = true;
  window.addEventListener("titan:history-updated", () => { if (first) { first = false; if (!loadedOnce) load(); } });
  const boot = () => setTimeout(start, 0);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
