/* TITAN — « Toutes les fonctions » (/fonctions, B2 SIM-01/02).
   The directory of js/core/directory.js, searchable with the player's own words, grouped, and with up to three functions pinned on
   this device (shown first here and, with the navigation of B1, on the QG). A function behind a closed flag is not listed. */
(function () {
  "use strict";
  const MAX_PINS = 3;
  const icon = (n) => (window.titanIcon ? window.titanIcon(n) : "");
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const DIR = () => window.TitanDirectory;
  const enabled = (key) => window.titanFlags?.enabled?.(key, false) === true;
  const owner = () => window.TitanData?.owner?.() || window.state?.user?.id || "anon";
  const pinsKey = () => "titan_pins_v1:" + owner();

  /* B2 C2-12 (Web): what is stored is every pin of this account on this device, including those of a function whose flag is closed
     for now; what is shown is filtered at display time (at most three, all still listed). A pin hidden by a closed flag is never
     erased by the next change: it comes back when the flag opens again. Only ids the directory does not know at all are dropped. */
  function stored() {
    try {
      const raw = JSON.parse(localStorage.getItem(pinsKey()) || "[]");
      const exists = new Set(DIR().list("web", () => true).map((e) => e.id));
      return Array.isArray(raw) ? [...new Set(raw.filter((id) => typeof id === "string" && exists.has(id)))] : [];
    } catch {
      return [];
    }
  }
  /** The pinned function ids shown for this account on this device, in the order they were pinned (at most three, all still listed). */
  function pins() {
    try {
      const known = new Set(DIR().list("web", enabled).map((e) => e.id));
      return stored().filter((id) => known.has(id)).slice(0, MAX_PINS);
    } catch {
      return [];
    }
  }
  function setPins(list) {
    try { localStorage.setItem(pinsKey(), JSON.stringify(list)); } catch {}
    window.dispatchEvent(new CustomEvent("titan:pins-updated"));
  }

  let query = "";
  let notice = "";

  /* B2 R-16 (C-15): a toggle keeps one name, its state is told by aria-pressed only (« Épingler “Records”, activé »). A changing name
     with aria-pressed read « Retirer Records des raccourcis, activé ». When three are pinned, the unpinned buttons say why they are
     unavailable through aria-describedby, the same sentence the status line gives when one is pressed. */
  function row(e, pinned, full) {
    const blocked = !pinned && full;
    return `<li class="fn-row"><a class="asc-row fn-link" href="${esc(e.web)}"><span class="asc-row-main"><span class="asc-row-title">${esc(e.label)}</span><span class="asc-row-sub">${esc(e.hint)}</span></span>${icon("chevron")}</a>
      <button type="button" class="asc-btn asc-btn-ghost asc-btn-icon fn-pin" data-pin="${esc(e.id)}" aria-pressed="${pinned}" aria-label="${esc(`Épingler « ${e.label} »`)}"${blocked ? ' aria-disabled="true" aria-describedby="fn-full"' : ""}>${icon(pinned ? "check" : "plus")}</button></li>`;
  }

  function render() {
    const box = document.getElementById("fonctions");
    if (!box || !DIR()) return;
    const mine = pins();
    const full = mine.length >= MAX_PINS;
    const found = DIR().search(query, "web", enabled);
    const byId = new Map(DIR().list("web", enabled).map((e) => [e.id, e]));
    let list = "";
    if (query.trim()) {
      list = found.length
        ? `<ul class="fn-list" aria-label="Résultats">${found.map((e) => row(e, mine.includes(e.id), full)).join("")}</ul>`
        : `<div class="asc-empty fn-empty"><p><strong>Aucune fonction ne répond à « ${esc(query.trim())} ».</strong></p><p class="asc-small asc-muted">Essaie un autre mot (« séance », « amis », « export »), ou demande à l’Assistance.</p><p><button type="button" class="asc-btn asc-btn-secondary" data-fn-clear>Effacer la recherche</button> <a class="asc-btn asc-btn-ghost" href="/service">Assistance</a></p></div>`;
    } else {
      const pinned = mine.map((id) => byId.get(id)).filter(Boolean);
      list = `<section class="asc-section fn-group" aria-labelledby="fn-pins"><div class="asc-section-head"><h2 id="fn-pins">Mes raccourcis</h2></div>${pinned.length ? `<ul class="fn-list">${pinned.map((e) => row(e, true, full)).join("")}</ul>` : `<p class="asc-small asc-muted">Facultatif : épingle jusqu’à trois fonctions avec le bouton + pour les retrouver ici${window.titanShellNav?.b1?.() ? " et à l’Accueil" : ""}.</p>`}</section>`;
      for (const g of DIR().GROUPS) {
        const items = found.filter((e) => e.group === g.id);
        if (!items.length) continue;
        list += `<section class="asc-section fn-group" aria-labelledby="fn-${g.id}"><div class="asc-section-head"><h2 id="fn-${g.id}">${esc(g.label)}</h2></div><ul class="fn-list">${items.map((e) => row(e, mine.includes(e.id), full)).join("")}</ul></section>`;
      }
    }
    const count = query.trim() ? (found.length ? `${found.length} fonction${found.length > 1 ? "s" : ""}` : "Aucune fonction") : "";
    if (!box.querySelector("#fn-q")) {
      box.innerHTML = `<div class="fn-search"><label class="asc-label" for="fn-q">Chercher une fonction</label><input class="asc-input" id="fn-q" type="search" autocomplete="off" enterkeyhint="search" placeholder="boutique, stats, export…" aria-describedby="fn-count"><p id="fn-count" class="asc-small asc-muted" role="status" aria-live="polite"></p></div><div data-fn-list></div>`;
      box.removeAttribute("aria-busy");
    }
    box.querySelector("#fn-count").textContent = notice || count;
    box.querySelector("[data-fn-list]").innerHTML = `${full ? '<p id="fn-full" class="sr-only">Trois raccourcis au plus : retire-en un pour en épingler un autre.</p>' : ""}${list}`;
  }

  document.addEventListener("input", (e) => {
    if (e.target.id !== "fn-q") return;
    query = e.target.value;
    notice = "";
    render();
  });
  document.addEventListener("click", (e) => {
    if (e.target.closest("[data-fn-clear]")) {
      const input = document.getElementById("fn-q");
      query = "";
      if (input) { input.value = ""; input.focus(); }
      return render();
    }
    const btn = e.target.closest("[data-pin]");
    if (!btn) return;
    const id = btn.dataset.pin;
    // Critique C-05: the focus stays on the copy that was pressed (its group), not on the one the « Mes raccourcis » block gains.
    const section = btn.closest(".fn-group")?.getAttribute("aria-labelledby");
    // The limit counts the pins shown; the change is written on the whole stored list, hidden pins included (C2-12).
    const mine = pins(), all = stored();
    if (mine.includes(id)) setPins(all.filter((x) => x !== id));
    else if (mine.length >= MAX_PINS) { notice = "Trois raccourcis au plus : retire-en un pour en épingler un autre."; return render(); }
    else setPins([...all.filter((x) => x !== id), id]);
    notice = "";
    render();
    const scope = (section && document.querySelector(`.fn-group[aria-labelledby="${CSS.escape(section)}"]`)) || document;
    (scope.querySelector(`[data-pin="${CSS.escape(id)}"]`) || document.querySelector(`[data-pin="${CSS.escape(id)}"]`))?.focus();
  });
  ["titan:flags-updated", "titan:account-changed"].forEach((ev) => window.addEventListener(ev, render));
  window.TitanPins = { list: pins, max: MAX_PINS };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", render);
  else render();
})();
