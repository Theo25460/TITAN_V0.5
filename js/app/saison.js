/* V11-64 (COM-B3, COM-D3): the season of 28 days, a line of the Carnet (js/app/aventure-carnet.js), its closing screen and past seasons. Taking part is voluntary,
   nothing is owed and nothing is lost by resting; only totals and the player's own result are shown, never a ranking, and the results of a
   finished season are frozen by the server. Shown only when the server flag screens.seasons is on, to a signed-in account, and when the
   server has the function. Every answer is applied only if the account, the client and the epoch are still the ones that asked. */
(function () {
  "use strict";
  const esc = (s) => window.titanEsc(s);
  const UI = () => window.TitanUI;
  const T = (cle, v) => UI().texte(`aventure.saison.${cle}`, v);
  /** Un nombre écrit à la française (« 1 284 ») et accordé. */
  const nb = (cle, v) => T(cle, { n: Number(v) || 0 }).replace(String(Number(v) || 0), n(v));
  const FLAG = "screens.seasons";
  const TTL = 60 * 1000;

  let data = null;
  let at = 0;
  let owner = null;
  let flight = null;
  let missing = false;
  let busy = false;
  let notice = "";

  const context = () => ({ owner: window.state?.user?.id || null, client: window.titanClient || null, epoch: window.titanAccountTransition?.epoch });
  const same = (a, b) => a && b && a.owner === b.owner && a.client === b.client && a.epoch === b.epoch && !window.titanAccountTransition?.active;
  const guest = () => !context().owner || String(context().owner).startsWith("guest_");
  const on = () => !guest() && window.titanFlags?.enabled?.(FLAG, false) === true;
  const changed = () => window.dispatchEvent(new CustomEvent("titan:season-updated"));
  const n = (v) => window.TitanFormat.number(v);
  const day = (iso) => window.TitanFormat.longDate(new Date(`${iso}T12:00:00`));
  const failure = (error) => T(`erreurs.${["NOT_ELIGIBLE", "SEASON_ENDED", "RATE_LIMITED"].find((k) => String(error?.message || "").includes(k)) || "muet"}`);

  function reset() { data = null; at = 0; flight = null; missing = false; busy = false; notice = ""; }
  function sync() {
    const id = guest() ? null : context().owner;
    if (id !== owner) { owner = id; reset(); changed(); }
  }

  async function refresh(force = false) {
    sync();
    if (!on() || missing || !navigator.onLine) return data;
    if (flight) return flight;
    if (!force && data && Date.now() - at < TTL) return data;
    const ask = context();
    flight = (async () => {
      try {
        const { data: answer, error } = await ask.client.rpc("titan_season_v1");
        if (!same(ask, context())) return data;
        if (error) {
          if (error.code === "PGRST202" || /Could not find/.test(error.message || "")) missing = true; else notice = failure(error);
          return data;
        }
        if (answer && typeof answer === "object") { data = answer; at = Date.now(); notice = ""; }
        return data;
      } catch {
        if (same(ask, context())) notice = failure(null);
        return data;
      } finally { flight = null; if (same(ask, context())) changed(); }
    })();
    return flight;
  }

  async function join(on_) {
    sync();
    if (busy || !on() || !data?.current) return;
    const ask = context();
    busy = true; notice = ""; changed();
    try {
      const { error } = await ask.client.rpc("titan_season_join_v1", { p_season: data.current.id, p_join: on_ });
      if (!same(ask, context())) return;
      if (error) notice = failure(error);
    } catch (error) {
      if (same(ask, context())) notice = failure(error);
    } finally {
      if (same(ask, context())) { const message = notice; busy = false; await refresh(true); if (same(ask, context())) { notice = message || notice; changed(); } } else busy = false;
    }
  }

  const jours = (d) => nb("jours", d);
  const bouton = (o) => UI().bouton({ ...o, inactif: busy });
  function encoursHtml(c) {
    const { ecrire } = UI(), dates = { debut: day(c.startsOn), fin: day(c.endsOn) };
    return `<div class="cr-bloc" data-ss-current data-state="${esc(c.state)}"><p class="t-titre">${ecrire(c.name)}</p>
      <p class="t-secondaire">${ecrire([T(c.state === "upcoming" ? "bientot" : "dates", dates), nb("participants", c.participants)].join(", "))}</p>
      ${c.joined ? `<p class="t-ligne" data-ss-mine>${ecrire(T("part", { jours: jours(c.myDays), minutes: n(c.myMinutes) }))}</p>` : ""}
      ${c.rules ? `<p class="t-texte">${ecrire(c.rules)}</p>` : ""}
      ${bouton(c.joined ? { libelle: T("quitter"), genre: "second", attrs: { "data-ss-join": "false" } } : { libelle: T("rejoindre"), attrs: { "data-ss-join": "true" } })}
      <p class="t-secondaire">${ecrire(`${T("regle")} ${T("sansRang")}`)}</p></div>`;
  }

  function html() {
    sync();
    if (!on() || missing || !data) return notice ? `<p class="t-texte" role="status" data-ss-notice>${esc(notice)}</p>` : "";
    const { ecrire, rangee } = UI();
    const archive = Array.isArray(data.archive) ? data.archive : [];
    const last = archive[0];
    const justEnded = last && (Date.now() - new Date(`${last.endsOn}T23:59:59`).getTime()) < 8 * 86400000;
    if (!data.current && !archive.length) return "";
    const closing = justEnded
      ? `<div class="cr-bloc" data-ss-closing><p class="t-section">${ecrire(T("finie", { nom: last.name }))}</p>
          <p class="t-secondaire">${ecrire([nb("participants", last.participants), T("ensemble", { n: n(last.minutes) })].join(", "))}</p>
          <p class="t-texte">${ecrire(last.mine ? `${T("part", { jours: jours(last.mine.days), minutes: n(last.mine.minutes) })}. ${T("merci")}` : T("absent"))}</p>
          ${last.mine ? bouton({ libelle: T("partager"), genre: "second", icone: "share", attrs: { "data-ss-card": true } }) : ""}</div>`
      : "";
    const old = archive.length
      ? `<div data-ss-archive><h3 class="t-section">${ecrire(T("avant"))}</h3>${archive.map((s) => rangee({
        titre: s.name, detail: [T("dates", { debut: day(s.startsOn), fin: day(s.endsOn) }), nb("participants", s.participants), T("regles", { n: Number(s.rulesVersion) || 1 })].join(", "),
        complement: s.mine ? jours(s.mine.days) : T("sansToi"),
      })).join("")}</div>`
      : "";
    return `<div class="cr-feuille" data-ss>${notice ? `<p class="t-texte" role="status" data-ss-notice>${esc(notice)}</p>` : ""}${data.current ? encoursHtml(data.current) : ""}${closing}${old}</div>`;
  }

  /** Le partage charge son module seulement quand on le demande. */
  const carte = () => window.TitanCard ? Promise.resolve() : new Promise((ok, non) => { const s = document.createElement("script"); s.src = "/js/app/card.js?v=300.4-v12"; s.onload = ok; s.onerror = non; document.head.append(s); });
  document.addEventListener("click", async (e) => {
    const b = e.target.closest?.("[data-ss-join]");
    if (b) join(b.dataset.ssJoin === "true");
    else if (e.target.closest?.("[data-ss-card]") && data?.archive?.[0]?.mine) {
      const last = data.archive[0], ask = context();
      try { await carte(); } catch { return void UI().message({ texte: UI().texte("aventure.insignes.image") }); }
      if (!same(ask, context())) return;
      window.TitanCard.open({
        kind: "record", eyebrow: "Saison", title: last.name, value: `${n(last.mine.minutes)} min`, detail: jours(last.mine.days),
        date: T("dates", { debut: day(last.startsOn), fin: day(last.endsOn) }), context: `${nb("participants", last.participants)}. ${T("contexte")}.`,
        filename: "titan-saison", optIn: true, name: window.TitanCard.userName(), isCurrent: () => same(ask, context()),
      });
    }
  });
  window.addEventListener("titan:account-changing", () => { owner = null; reset(); });
  ["titan:account-changed", "titan:flags-updated", "titan:history-updated", "online"].forEach((ev) => window.addEventListener(ev, () => { sync(); if (at || !document.querySelector(".cr-main")) refresh(ev === "titan:history-updated"); }));
  /** Une ligne pour la rangée du Carnet (et de l'Accueil, jusqu'à sa reconstruction). */
  function brief() {
    sync();
    if (!on() || missing || !data) return "";
    const c = data.current, archive = Array.isArray(data.archive) ? data.archive : [];
    if (c) return `${c.name}, ${c.joined ? jours(c.myDays) : T("attend").toLowerCase()}`;
    return archive.length ? T("finie", { nom: archive[0].name }) : "";
  }
  window.TitanSeason = { html, brief, refresh };
  // Dans l'Aventure, la saison ne se lit qu'à l'ouverture du Carnet : aucune demande de plus au chargement de la carte.
  if (document.querySelector(".cr-main")) return;
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => setTimeout(() => refresh(), 0));
  else setTimeout(() => refresh(), 0);
})();
