/* V11-74 (COM-D2): the three factions, a line of the Carnet for the players who have one. A player may join one on purpose; the first choice can be corrected once, then a
   change waits thirty days. A faction shows its number of members and its effort of the week only from five members, never a name. Distinct
   from the personal guild and from clubs. No XP, credit or advantage. Shown only when the server flag screens.factions is on, to a signed-in
   account, and when the server has the functions. Every answer is applied only if the account, the client and the epoch are still the ones
   that asked. */
(function () {
  "use strict";
  const UI = () => window.TitanUI;
  const T = (cle, v) => UI().texte(`aventure.faction.${cle}`, v);
  /** Un nombre écrit à la française (« 1 284 ») et accordé. */
  const nb = (cle, v) => T(cle, { n: Number(v) || 0 }).replace(String(Number(v) || 0), n(v));
  const FLAG = "screens.factions";
  const CODES = ["NOT_ELIGIBLE", "FACTION_CHANGE_LOCKED", "FACTION_NOT_FOUND", "RATE_LIMITED"];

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
  const n = (v) => window.TitanFormat.number(v);
  const failure = (error) => T(`erreurs.${CODES.find((k) => String(error?.message || "").includes(k)) || "muet"}`);
  const when = (iso) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("fr-FR", { day: "numeric", month: "long" }); };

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
        const { data: answer, error } = await ask.client.rpc("titan_faction_v1");
        if (!same(ask, context())) return;
        if (error) { if (error.code === "PGRST202" || /Could not find/.test(error.message || "")) missing = true; else notice = failure(error); return; }
        if (answer && typeof answer === "object") { data = answer; notice = ""; }
      } catch { if (same(ask, context())) notice = failure(null); }
      finally { flight = null; if (same(ask, context())) render(); }
    })();
    return flight;
  }

  async function choose(key) {
    sync();
    if (busy || !on()) return;
    const ask = context();
    busy = true; notice = ""; render();
    try {
      const { error } = await ask.client.rpc("titan_faction_choose_v1", { p_key: key });
      if (!same(ask, context())) return;
      if (error) notice = failure(error);
    } catch (error) {
      if (same(ask, context())) notice = failure(error);
    } finally {
      if (same(ask, context())) { const message = notice; busy = false; await refresh(); if (same(ask, context())) { notice = message || notice; render(); } } else busy = false;
    }
  }

  const render = () => window.dispatchEvent(new CustomEvent("titan:carnet-updated", { detail: "faction" }));
  const mienne = () => (on() && !missing && Array.isArray(data?.factions) ? data.factions.find((f) => f.key === data.mine) || null : null);
  const chiffres = (f) => (f.members === null || f.members === undefined ? T("peu") : `${nb("membres", f.members)}, ${T("effort", { n: n(f.minutes) })}`);

  /** La feuille d'une faction : la sienne, ses chiffres, puis les deux autres. Sans faction, le Carnet n'en parle pas. */
  function html() {
    const f = mienne(), { ecrire, bouton, rangee } = UI();
    // Faction quittée : la feuille n'a plus rien à dire et se ferme (js/app/aventure-carnet.js).
    if (!f) return data && !notice ? "" : `<p class="t-texte" role="status" data-faction-notice>${ecrire(notice || T("erreurs.muet"))}</p>`;
    const libre = !data.canChangeAt || new Date(data.canChangeAt).getTime() <= Date.now() + 1000;
    const inactif = busy || !libre;
    return `<div class="cr-feuille" data-faction="${UI().esc(f.key)}" data-mine="true"><p class="t-titre">${ecrire(f.name)}</p><p class="t-texte">${ecrire(f.motto)}</p><p class="t-secondaire">${ecrire(chiffres(f))}</p>
      ${notice ? `<p class="t-texte" role="status" data-faction-notice>${ecrire(notice)}</p>` : ""}${libre ? "" : `<p class="t-secondaire" data-faction-lock>${ecrire(T("verrou", { date: when(data.canChangeAt) }))}</p>`}
      <p class="t-secondaire">${ecrire(T("regle"))}</p>
      <h3 class="t-section">${ecrire(T("autres"))}</h3>${data.factions.filter((x) => x.key !== f.key).map((x) => `<div data-faction="${UI().esc(x.key)}">${rangee({ titre: x.name, detail: `${x.motto} ${chiffres(x)}.` })}${bouton({ libelle: T("changer", { nom: x.name }), genre: "second", inactif, attrs: { "data-faction-join": x.key } })}</div>`).join("")}
      ${bouton({ libelle: T("quitter"), genre: "texte", inactif, attrs: { "data-faction-leave": true } })}</div>`;
  }

  document.addEventListener("click", async (e) => {
    const t = e.target.closest?.("[data-faction-join], [data-faction-leave]");
    if (!t || t.disabled) return;
    if (t.dataset.factionJoin) return void choose(t.dataset.factionJoin);
    const ask = context();
    if (await UI().demander({ titre: T("question"), phrase: T("attente"), oui: T("oui"), danger: true, espace: "aventure" }) && same(ask, context())) choose(null);
  });
  window.addEventListener("titan:account-changing", () => { owner = null; reset(); render(); });
  ["titan:account-changed", "titan:flags-updated", "online"].forEach((ev) => window.addEventListener(ev, () => { sync(); if (data) refresh(); }));
  // Lue à l'ouverture du Carnet seulement (js/app/aventure-carnet.js).
  window.TitanFactions = { refresh, mienne, html };
})();
