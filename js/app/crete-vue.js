/* TITAN · La crête du plan (F20), sur la page d'un objectif : une montagne par semaine, des séances du coach ou du programme de la personne.
   Chargé seulement quand le drapeau « screens.crete_plan » est ouvert. Ce fichier lit et montre ; js/core/crete-plan.js compte et choisit les mots,
   js/core/chaine.js dessine. Rien de ce que dit le coach n'est gardé sur l'appareil : fermée, la page oublie. */
(function (root) {
  "use strict";
  const UI = root.TitanUI, C = root.TitanCretePlan, F = () => root.TitanFormat, D = () => root.TitanData;
  const { ecrire, texte } = UI;
  const T = (cle, v) => texte(`crete.${cle}`, v);
  const phrase = ([cle, v]) => T(cle, Object.fromEntries(Object.entries(v).map(([k, x]) => [k, Array.isArray(x) ? phrase(x) : x])));
  const jourCourt = (k) => new Date(`${k}T12:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "short" }).replace(/^1 /, "1er ");
  const fuseau = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || null; } catch { return null; } };

  /** Trois repères au plus. La semaine en cours se lit toujours ; une date trop près d'elle s'efface. */
  function reperes(c, position) {
    const fin = c.semaines.length - 1, ici = c.ici, loin = (k) => ici < 0 || Math.abs(position(k) - position(ici)) > 28;
    return [...(loin(0) ? [{ index: 0, texte: jourCourt(c.debut) }] : []), ...(ici >= 0 ? [{ index: ici, texte: T("numero", { n: ici + 1 }) }] : []), ...(loin(fin) ? [{ index: fin, texte: jourCourt(c.fin) }] : [])];
  }
  const dessiner = (d) => `<svg viewBox="0 0 ${d.largeur} ${d.hauteur}" width="${d.largeur}" height="${d.hauteur}" aria-hidden="true" focusable="false">${d.formes.map((f) => (f.trait ? `<path class="ch-${f.trait}${f.pale ? " ch-pale" : ""}" stroke-width="${f.epais}" d="${f.d}"/>`
    : f.plein === "fond" ? `<path class="ch-fond" d="${f.d}"/>` : `<path fill="${f.plein}" d="${f.d}"/>`)).join("")}<path class="ch-sol" d="M0 ${d.sol + 0.5}H${d.largeur}"/></svg>`;

  /** La crête d'une page, ou "" : pas d'objectif daté, ni coach ni programme, rien à montrer. lu : ce que lireCoach a rendu, ou null.
      largeur : la place, en pixels. */
  function html(objectif, logs, { lu = null, schedule = {}, pauses = [], journalEntier = false, now = new Date(), largeur = 350, niveau = 2 } = {}) {
    const today = F().dateKey(new Date(now)), bornes = C.periode(objectif);
    if (!bornes) return "";
    const c = C.crete(objectif, { today, coach: C.duCoach(lu?.rows, logs, { today, liens: lu?.liens, journalEntier }), plan: C.duPlan(schedule, logs, { objectif, today, zone: fuseau(), pauses }) });
    if (!c) return "";
    const d = root.TitanChaine.dessin(c.semaines, largeur), mots = C.dire(c, lu?.noms), position = (k) => (d.cimes[k].x / d.largeur) * 100;
    const figure = UI.cadreGraphique({ forme: "chaine", phrase: phrase(mots.titre), detail: phrase(mots.detail), niveau, dessin: dessiner(d), position, reperes: reperes({ ...c, ...bornes }, position),
      libelles: c.semaines.map((s) => T("dates", { n: s.n, debut: jourCourt(s.lundi), fin: jourCourt(s.dimanche) })), valeurs: mots.semaines.map(phrase), lu: true, depart: c.ici >= 0 ? c.ici : c.reste ? 0 : c.semaines.length - 1 });
    return `<section class="oj-crete" data-crete="${c.source}">${figure}<p class="t-legende">${T("legende").match(/[^.]+\./g).map((x) => `<span>${ecrire(x.trim())}</span>`).join(" ")}</p></section>`;
  }

  /** Les séances du coach, lues maintenant. Un visiteur n'a pas de coach. */
  async function lire({ moi, visiteur, client }) {
    if (visiteur) return { rows: [], liens: {}, noms: {} };
    if (!client?.rpc) throw new Error("UNAVAILABLE");
    const appeler = async (fonction, action, data) => { const r = await client.rpc(fonction, { p_action: action, p_data: data }); if (r?.error) throw r.error; return r?.data; };
    return C.lireCoach(appeler, { moi, suivi: root.titanFlags?.enabled?.("screens.coach_followup", false) === true });
  }
  /** La crête de la page ouverte, avec ce que l'appareil sait. */
  const page = (objectif, logs, { lu, largeur }) => html(objectif, logs, { lu, largeur, schedule: root.state?.user?.schedule || {}, pauses: D()?.cadenceSettings?.().pauses || [], journalEntier: root.titanHistoryCoverageOf?.(D()?.owner?.())?.complete === true });

  const api = { html, lire, page };
  root.TitanCreteVue = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window === "undefined" ? globalThis : window);
