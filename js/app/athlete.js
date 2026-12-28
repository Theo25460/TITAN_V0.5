/* TITAN · La carte publique d'un athlète (/u/<lien>), lisible sans compte. Elle montre ce que la personne a choisi dans Profil, Carte
   publique (L7 : le même dessin que l'aperçu du Profil, js/app/carte-athlete.js). Le serveur ne rend jamais de notes, de santé, de poids, de
   traces GPS ni de dates de séance. */
(function () {
  "use strict";
  const UI = window.TitanUI, Carte = window.TitanCarteAthlete;
  const { bouton, ecrire, texte } = UI;
  const T = (cle, v) => texte(`profil.visite.${cle}`, v);

  const slug = () => {
    const m = location.pathname.match(/^\/u\/([a-z0-9]{10})\/?$/i);
    return (m ? m[1] : new URLSearchParams(location.search).get("c") || "").toLowerCase();
  };
  const decouvrir = (genre) => bouton({ libelle: T("decouvrir"), genre, href: "/" });

  function missing(root, offline, notYet, temporary = false) {
    const cas = offline ? "horsLigne" : notYet ? "fermees" : temporary ? "panne" : "absente";
    root.innerHTML = `<div class="vue-lac" aria-hidden="true"></div><section class="pf-absente"><h1 class="t-titre">${ecrire(T(`${cas}.titre`))}</h1><p class="t-texte">${ecrire(T(`${cas}.phrase`))}</p>
      ${offline || temporary ? bouton({ libelle: texte("commun.reessayer"), attrs: { id: "athlete-retry" } }) : ""}${decouvrir(offline || temporary ? "second" : "principal")}</section>`;
    root.setAttribute("aria-busy", "false");
  }

  function render(root, c) {
    document.title = `${c.name} — ${T("onglet")}`;
    root.innerHTML = `${Carte.html({ ...c, graine: slug() })}
      <p class="t-secondaire">${ecrire(T("choix", { nom: c.name }))} <a href="mailto:${UI.esc(window.TITAN_EXTERNAL_URLS?.supportEmail || "titanteam.app@gmail.com")}">${ecrire(T("signaler"))}</a></p>
      ${decouvrir("second")}`;
    root.setAttribute("aria-busy", "false");
  }

  function start() {
    const root = document.getElementById("athlete"), status = document.getElementById("athlete-status");
    if (!root || !status) return;
    document.querySelectorAll("[data-mark]").forEach((el) => (el.innerHTML = window.titanMark?.() || ""));
    const attente = root.innerHTML; // la silhouette écrite dans la page
    let pending = null, sequence = 0, recoverable = false;
    function cancel() {
      sequence++;
      if (pending) { clearTimeout(pending.timer); pending.controller.abort(); pending = null; }
    }
    function unavailable(offline = false, notYet = false, temporary = false, message = "") {
      const focused = document.activeElement;
      recoverable = offline || temporary;
      missing(root, offline, notYet, temporary);
      status.textContent = message || T(offline ? "horsLigne.dit" : temporary ? "panne.dit" : notYet ? "fermees.titre" : "absente.titre");
      if (focused?.id === "athlete-retry" && !document.querySelector('dialog[open]')
        && [focused, document.body, root].includes(document.activeElement)) root.querySelector("#athlete-retry")?.focus();
    }
    /* The worn title is a second, best-effort read: a card is complete without it and an older server simply has none. */
    async function showTitle(client, s) {
      try {
        const { data, error } = await client.rpc("titan_public_card_title", { p_slug: s });
        if (error || !data?.key || slug() !== s || window.titanClient !== client) return;
        const { nom } = Carte.insigne(data);
        const heading = root.querySelector("[data-carte-nom]");
        if (nom && heading && !root.querySelector("[data-carte-titre]")) heading.insertAdjacentHTML("afterend", `<p class="t-secondaire" data-carte-titre>${ecrire(nom)}</p>`);
      } catch {}
    }
    /* V11-23: the showcase, another best-effort read after the card. */
    async function showShowcase(client, s) {
      try {
        const { data, error } = await client.rpc("titan_public_card_showcase", { p_slug: s });
        if (error || !Array.isArray(data) || !data.length || slug() !== s || window.titanClient !== client) return;
        const vitrine = Carte.trio(data);
        if (vitrine && !root.querySelector("[data-carte-vitrine]")) (root.querySelector("[data-carte-totaux]") || root.querySelector(".pf-moi")).insertAdjacentHTML("afterend", vitrine);
      } catch {}
    }
    async function load(user = false) {
      if (pending) return;
      const s = slug(), client = window.titanClient;
      document.title = T("titre");
      if (!/^[a-z0-9]{10}$/.test(s)) return unavailable();
      if (!navigator.onLine) return unavailable(true);
      if (!client) return unavailable(false, false, true);
      const focused = document.activeElement, restoreFocus = user && focused?.id === "athlete-retry";
      const request = ++sequence;
      const job = { controller: new AbortController(), timer: null }; pending = job; recoverable = false;
      const current = () => pending === job && sequence === request && slug() === s && window.titanClient === client && navigator.onLine;
      root.setAttribute("aria-busy", "true");
      const retry = root.querySelector("#athlete-retry"); if (retry) retry.disabled = true;
      status.textContent = T("lecture");
      try {
        let call = client.rpc("titan_public_card", { p_slug: s });
        if (typeof call?.abortSignal === "function") call = call.abortSignal(job.controller.signal);
        const expiry = new Promise((resolve, reject) => {
          job.controller.signal.addEventListener("abort", () => reject(new Error("ATHLETE_CANCELLED")), { once: true });
          job.timer = setTimeout(() => { reject(new Error("ATHLETE_TIMEOUT")); job.controller.abort(); }, 12000);
        });
        const { data, error } = await Promise.race([Promise.resolve(call), expiry]);
        if (!current()) return;
        if (error?.code === "PGRST202") unavailable(false, true);
        else if (error) throw error;
        else if (!data) unavailable();
        else { render(root, data); status.textContent = T("lue"); showTitle(client, s).then(() => showShowcase(client, s)); }
      } catch (error) {
        if (!current()) return;
        unavailable(false, false, true, T(error?.message === "ATHLETE_TIMEOUT" ? "panne.lente" : "panne.dit"));
      } finally {
        clearTimeout(job.timer);
        const valid = current();
        if (pending === job) {
          pending = null; root.setAttribute("aria-busy", "false");
          const button = root.querySelector("#athlete-retry"); if (button) button.disabled = false;
        }
        if (valid && restoreFocus && !document.querySelector('dialog[open]')
          && [focused, document.body, root].includes(document.activeElement)) {
          const target = root.querySelector("#athlete-retry") || root.querySelector("h1");
          if (target) { if (target.tagName === "H1") target.tabIndex = -1; target.focus(); }
        }
      }
    }
    root.addEventListener("click", event => { if (event.target.closest("#athlete-retry")) load(true); });
    window.addEventListener("online", () => { if (recoverable) load(); });
    window.addEventListener("offline", () => { if (pending || recoverable) { cancel(); unavailable(true); } });
    window.addEventListener("popstate", () => {
      cancel(); root.innerHTML = attente; load();
    });
    load();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
