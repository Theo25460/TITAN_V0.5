/* TITAN · Le bilan de la semaine dernière (HUMAN DESIGN III, lot L4 : PLA-07). Le lundi seulement, une ligne du Planning l'ouvre : deux
   nombres, trois choix pour la semaine qui commence. js/core/week-review.js calcule et écrit, comme avant ; fermer la feuille n'écrit rien. */
(function (root) {
  "use strict";
  const UI = root.TitanUI;
  const { esc, ecrire, texte } = UI;
  const T = (cle, v) => texte(`planning.bilan.${cle}`, v);
  const D = () => root.TitanData, W = () => root.TitanWeekPlan, F = () => root.TitanFormat, N = () => root.TitanNouvelle;
  const majuscule = (s) => s.charAt(0).toLocaleUpperCase("fr-FR") + s.slice(1);
  const jour = (i) => W().DAY_NAMES[i];
  const seance = (sport) => N().nomCourt(sport);

  /** Une phrase, et seulement si une séance de la semaine change de jour ou manque plusieurs fois. */
  function constat(o) {
    const s = o.slot;
    if (!s || !["moved", "missed"].includes(o.kind)) return "";
    return T(o.kind === "moved" ? "bougee" : "manquee", { seance: seance(s.sport), jour: jour(s.index), n: o.kind === "moved" ? s.moved : s.missed, semaines: o.followed });
  }
  /** Le choix tel qu'il s'ouvre : la proposition du constat si elle tient, sinon le premier jour libre. */
  function depart(r, kind) {
    if (kind !== "move") return { kind };
    const m = r.actions.move, s = r.observation.suggestion, propose = s?.kind === "move" && m.from.includes(s.from);
    return { kind, from: propose ? s.from : m.from[0], to: propose && m.to.includes(s.to) ? s.to : m.to[0], scope: propose && s.scope === "type" ? "type" : "next" };
  }
  const puces = (nom, titre, liste) => `<div class="pv-groupe"><p class="t-ligne">${ecrire(titre)}</p><div class="puces" role="group" aria-label="${esc(titre)}">${liste.map(([i, libelle, actif]) => UI.filtre({ libelle, actif, attrs: { [`data-${nom}`]: i } })).join("")}</div></div>`;

  function contenu(r, nombres, choix, { jours, apercu = "" }) {
    const a = r.actions, phrase = constat(r.observation), suite = r.followUp && !r.followUp.undone ? r.followUp.state : "";
    const options = [a.keep && "garder", a.move && "deplacer", a.pause && "pause"].filter(Boolean), actif = { keep: "garder", move: "deplacer", pause: "pause" }[choix.kind] || "";
    const entete = `<div class="bs-nombres"><p><span class="t-chiffre">${ecrire(nombres.sur > nombres.faites ? texte("planning.sur", { n: nombres.faites, de: nombres.sur }) : F().number(nombres.faites))}</span> <span class="t-secondaire">${ecrire(T("faites", { n: nombres.faites }))}</span></p>${nombres.minutes ? `<p><span class="t-chiffre">${ecrire(F().duration(nombres.minutes))}</span> <span class="t-secondaire">${ecrire(T("temps"))}</span></p>` : ""}</div>${suite && ["done", "kept", "elsewhere"].includes(suite) ? `<p class="t-secondaire" data-suite>${ecrire(T(`suite.${suite}`))}</p>` : ""}${phrase ? `<p class="t-corps" data-constat>${ecrire(phrase)}</p>` : ""}`;
    if (!a.open || (a.decided && !a.decided.undone)) return entete;
    const deplacer = choix.kind !== "move" ? "" : `${puces("de", T("seance"), a.move.from.map((i) => [i, `${seance(jours[i]?.sport || "")}, ${jour(i)}`, i === choix.from]))}${puces("vers", T("vers"), a.move.to.map((i) => [i, majuscule(jour(i)), i === choix.to]))}${UI.interrupteur({ libelle: texte("planning.chaque"), coche: choix.scope === "type", attrs: { "data-type": true } })}`;
    return `${entete}<h3 class="t-ligne">${ecrire(T("question"))}</h3>${UI.choix({ nom: T("question"), liste: true, actif, options: options.map((id) => ({ id, libelle: T(id) })) })}<div data-deplacer>${deplacer}</div><p class="t-secondaire" role="status" data-apercu>${apercu ? ecrire(apercu) : ""}</p>`;
  }

  const api = { constat, depart, contenu };
  root.TitanBilanSemaine = api;
  if (typeof module !== "undefined") module.exports = api;
  if (typeof document === "undefined") return;

  let ouverte = null;
  const KIND = { garder: "keep", deplacer: "move", pause: "pause" };
  const long = (k) => new Date(`${k}T12:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "long" });

  /** Ce que le choix va changer, en une phrase ; « » quand il n'est pas possible. */
  function apercu(r, choix, jours) {
    if (!choix.kind) return "";
    let p;
    try { p = D().previewAdjustment(r.week, choix); } catch { return ""; }
    if (choix.kind === "keep") return T("apercuGarder");
    if (choix.kind === "pause") return T("apercuPause");
    const v = { seance: seance(jours[choix.from]?.sport || ""), de: jour(choix.from), vers: jour(choix.to) };
    if (p.block) return T("apercuProgramme", v);
    return choix.scope === "next" ? T("apercuUne", v) : p.appliesFrom > p.target ? T("apercuTypeApres", { ...v, jour: long(p.appliesFrom) }) : T("apercuType", v);
  }

  /** week : le lundi de la semaine terminée. */
  function ouvrir(week, { nombres, surFin = null }) {
    if (ouverte?.open) return null;
    const r = D().weekReview(week), compte = D().owner(), epoque = root.titanAccountTransition?.epoch;
    if (!r) return null;
    const courant = () => compte === D().owner() && epoque === root.titanAccountTransition?.epoch && !root.titanAccountTransition?.active;
    const jours = W().reference(root.state?.user?.schedule || {}, r.target, { current: W().weekOf(F().dateKey(new Date())) }).days;
    let choix = { kind: "" };
    const libre = r.actions.open && !(r.actions.decided && !r.actions.decided.undone);
    const d = UI.feuille({
      titre: T("titre"), espace: "planning", surFermeture: () => { if (ouverte === d) ouverte = null; surFin?.(); },
      contenu: `<div class="bs">${contenu(r, nombres, choix, { jours })}</div>`,
      pied: `${libre ? UI.bouton({ libelle: texte("planning.enregistrer"), inactif: true, attrs: { "data-garder": true } }) : ""}${UI.bouton({ libelle: T("voir"), genre: "texte", href: "/prevoir?vue=semaine&semaine=1" })}`,
    });
    d.classList.add("titan");
    ouverte = d;
    const corps = d.querySelector(".bs"), bouton = /** @type {HTMLButtonElement | null} */ (d.querySelector("[data-garder]"));
    const dessiner = () => {
      const dit = apercu(r, choix, jours);
      UI.poser(corps, contenu(r, nombres, choix, { jours, apercu: dit || (choix.kind ? T("impossible") : "") }));
      if (bouton) bouton.disabled = !dit;
    };
    corps.addEventListener("titan:choix", (e) => { choix = depart(r, KIND[/** @type {CustomEvent} */ (e).detail.choix]); dessiner(); });
    corps.addEventListener("change", (e) => { if (e.target instanceof HTMLInputElement && e.target.matches("[data-type]")) { choix = { ...choix, scope: e.target.checked ? "type" : "next" }; dessiner(); } });
    d.addEventListener("click", (e) => {
      const b = e.target instanceof Element ? e.target.closest("[data-de], [data-vers], [data-garder]") : null;
      if (!(b instanceof HTMLElement)) return;
      if (!courant()) return d.close();
      if (b.dataset.de) { choix = { ...choix, from: Number(b.dataset.de) }; return dessiner(); }
      if (b.dataset.vers) { choix = { ...choix, to: Number(b.dataset.vers) }; return dessiner(); }
      try { D().applyAdjustment(r.week, choix); } catch { corps.querySelector("[data-apercu]").textContent = UI.insecables(T("impossible")); return; }
      d.close();
      UI.message({ texte: T("enregistre") });
    });
    return d;
  }

  /** Les séances déplacées par un bilan, dans la semaine qu'elles changent, avec de quoi revenir en arrière. */
  function choixHtml(week) {
    const today = F().dateKey(new Date());
    return (D().adjustments?.(week) || []).filter((x) => x.action.kind === "move").map((x) => {
      const type = x.action.scope === "type", ref = W().reference(root.state?.user?.schedule || {}, type ? x.applied?.from || x.target : x.target, { current: W().weekOf(today) }).days;
      const sport = ref[type ? x.action.to : x.action.from]?.sport || (x.observation?.slot?.index === x.action.from ? x.observation.slot.sport : ""), nom = sport ? seance(sport) : T("seance");
      return `<div class="lig pl-choix" data-choix-de="${esc(x.week)}"><span class="c"><span class="t-ligne">${ecrire(T("choix", { seance: nom, vers: jour(x.action.to), de: jour(x.action.from) }))}</span><span class="t-secondaire">${ecrire(T(type ? "choisiType" : "choisi"))}</span></span>${W().addDays(x.target, 6) >= today ? UI.bouton({ libelle: T("annuler"), genre: "second", petit: true, attrs: { "data-choix-bilan": x.week } }) : ""}</div>`;
    }).join("");
  }
  function annuler(week) {
    try { D().undoAdjustment(week); } catch { return void UI.message({ texte: T("fini") }); }
    UI.message({ texte: T("annule") });
  }

  root.addEventListener("titan:account-changing", () => ouverte?.close());
  Object.assign(api, { ouvrir, choixHtml, annuler });
})(typeof window === "undefined" ? globalThis : window);
