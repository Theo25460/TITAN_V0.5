/* TITAN — contextual hints (UX08). A short note on the few screens where the action is not obvious, shown on the first visits only,
   dismissible for good, remembered on this device. Nothing is sent anywhere; text only. */
(function () {
  "use strict";
  const MAX_VISITS = 3;
  const HINTS = {
    "/records": ["records", "Un record compte seulement s’il bat ta marque précédente, pour le même sport et la même mesure. Chaque record garde la séance qui l’a établi."],
    "/objectifs": ["goals", "Choisis une mesure, une période et une cible. Tu pourras ensuite comparer ton rythme à celui de ton objectif."],
    "/prevoir": ["planner", "Les séances de ta semaine type apparaissent à l’accueil le jour prévu. Tu peux sauter un jour sans pénalité."],
    "/stats": ["week", "Compare cette semaine aux précédentes. La rubrique « Tes questions » précise les séances retenues pour chaque calcul."],
    "/journal": ["journal", "Tu peux corriger ou archiver une séance depuis son détail. Les archives restent consultables et ne comptent plus dans tes statistiques."],
  };
  const get = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
  const set = (k, v) => { try { localStorage.setItem(k, v); } catch { /* the hint may show again: harmless */ } };

  function show() {
    const path = location.pathname.replace(/\.html$/, "").replace(/\/$/, "") || "/";
    const entry = HINTS[path];
    const main = document.getElementById("contenu");
    if (!entry || !main || main.querySelector("[data-hint]")) return;
    const [id, text] = entry;
    if (get(`titan.hint.${id}.done`)) return;
    const visits = Number(get(`titan.hint.${id}.visits`)) || 0;
    if (visits >= MAX_VISITS) return;
    set(`titan.hint.${id}.visits`, String(visits + 1));
    const note = document.createElement("aside");
    note.className = "asc-note asc-hint";
    note.setAttribute("role", "note");
    note.setAttribute("data-hint", id);
    const p = document.createElement("p");
    p.textContent = text;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "asc-btn asc-btn-secondary asc-btn-sm";
    button.textContent = "Compris";
    button.addEventListener("click", () => { set(`titan.hint.${id}.done`, "1"); note.remove(); });
    note.append(p, button);
    const anchor = main.querySelector("[data-subnav]") || main.querySelector(".asc-page-head");
    if (anchor) anchor.after(note); else main.prepend(note);
  }

  /* The script sits right after the sub-navigation in the page, so the note is in the first paint: nothing below it ever moves. */
  show();
})();
