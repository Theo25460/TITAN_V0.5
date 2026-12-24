/* V11-74 (COM-D4): the Pantheon of the Titans, « Distinctions » in the Carnet. A gallery of dated distinctions that come from rules (pioneer, a season taken
   part in until its close, a friendly challenge taken up), never from a ranking: most recent first. A player appears only after opting in, with a
   public profile, and can leave at once. No XP, credit or prize. Shown only when the server flag screens.pantheon is on, to a signed-in account,
   and when the server has the functions. Every answer is applied only if the account, the client and the epoch are still the ones that asked.
   Every name is escaped. */
(function () {
  "use strict";
  const UI = () => window.TitanUI;
  const T = (cle, v) => UI().texte(`aventure.distinctions.${cle}`, v);
  const FLAG = "screens.pantheon";
  const CODES = ["NOT_ELIGIBLE", "RATE_LIMITED"];

  let data = null;
  let owner = null;
  let flight = null;
  let missing = false;
  let busy = false;
  let notice = "";

  const context = () => ({ owner: window.state?.user?.id || null, client: window.titanClient || null, epoch: window.titanAccountTransition?.epoch });
  const same = (a, b) => a && b && a.owner === b.owner && a.client === b.client && a.epoch === b.epoch && !window.titanAccountTransition?.active;
  const guest = () => !context().owner || String(context().owner).startsWith("guest_");
  const on = () => !guest() && window.titanFlags?.enabled?.(FLAG, false) === true;
  const failure = (error) => T(`erreurs.${CODES.find((k) => String(error?.message || "").includes(k)) || "muet"}`);
  const when = (iso) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }); };

  function reset() { data = null; flight = null; missing = false; busy = false; notice = ""; }
  function sync() {
    const id = guest() ? null : context().owner;
    if (id !== owner) { owner = id; reset(); render(); }
  }

  async function refresh() {
    sync();
    if (!on() || missing || !navigator.onLine) return render();
    if (flight) return flight;
    const ask = context();
    flight = (async () => {
      try {
        const { data: answer, error } = await ask.client.rpc("titan_pantheon_v1");
        if (!same(ask, context())) return;
        if (error) { if (error.code === "PGRST202" || /Could not find/.test(error.message || "")) missing = true; else notice = failure(error); return; }
        if (answer && typeof answer === "object") { data = answer; notice = ""; }
      } catch { if (same(ask, context())) notice = failure(null); }
      finally { flight = null; if (same(ask, context())) render(); }
    })();
    return flight;
  }

  async function setOptIn(value) {
    sync();
    if (busy || !on()) return;
    const ask = context();
    busy = true; notice = ""; render();
    try {
      const { error } = await ask.client.rpc("titan_pantheon_set_v1", { p_on: value });
      if (!same(ask, context())) return;
      if (error) notice = failure(error);
    } catch (error) {
      if (same(ask, context())) notice = failure(error);
    } finally {
      if (same(ask, context())) { const message = notice; busy = false; await refresh(); if (same(ask, context())) { notice = message || notice; render(); } } else busy = false;
    }
  }

  const render = () => window.dispatchEvent(new CustomEvent("titan:carnet-updated", { detail: "distinctions" }));
  /** La ligne du Carnet existe dès que le serveur a répondu. */
  const la = () => on() && !missing && Boolean(data);

  function html() {
    const { ecrire, bouton, rangee } = UI();
    if (!la()) return `<p class="t-texte" role="status" data-pantheon-notice>${ecrire(notice || T("erreurs.muet"))}</p>`;
    const entries = (Array.isArray(data.entries) ? data.entries.slice() : []).sort((x, y) => new Date(y.at).getTime() - new Date(x.at).getTime());   // most recent first, whatever the order received
    const moi = data.mine ? T(data.hiddenByTeam ? "masque" : data.profilePublic ? "dedans" : "prive") : T("dehors");
    return `<div class="cr-feuille" data-pantheon>${notice ? `<p class="t-texte" role="status" data-pantheon-notice>${ecrire(notice)}</p>` : ""}
      ${entries.length ? `<div data-pantheon-list>${entries.map((e) => rangee({ titre: e.me ? T("toi", { nom: e.name }) : e.name, detail: `${e.label}, ${when(e.at)}` })).join("")}</div>` : `<p class="t-texte">${ecrire(T("vide"))}</p>`}
      <p class="t-secondaire">${ecrire(moi)}</p>
      ${bouton(data.mine ? { libelle: T("retirer"), genre: "second", inactif: busy, attrs: { "data-pantheon-off": true } } : { libelle: T("paraitre"), genre: "second", inactif: busy, attrs: { "data-pantheon-on": true } })}</div>`;
  }

  document.addEventListener("click", (e) => {
    const t = e.target.closest?.("[data-pantheon-on], [data-pantheon-off]");
    if (t && !t.disabled) setOptIn(t.matches("[data-pantheon-on]"));
  });
  window.addEventListener("titan:account-changing", () => { owner = null; reset(); render(); });
  ["titan:account-changed", "titan:flags-updated", "online"].forEach((ev) => window.addEventListener(ev, () => { sync(); if (data) refresh(); }));
  // Lues à l'ouverture du Carnet seulement (js/app/aventure-carnet.js).
  window.TitanPantheon = { refresh, la, html };
})();
