/* TITAN · À côté de la saisie, sur un ordinateur (F39) : la séance telle qu'elle se lira, au fil des mesures tapées. Avant la première, la
   dernière du même sport : on voit ce qu'on a à battre. Rien n'est enregistré ni envoyé ici. Le formulaire dit déjà tout : un
   lecteur d'écran et le clavier passent à côté. Le fichier et ses dépendances n'arrivent que sur un grand écran (js/app/seance.js). */
(function (root) {
  "use strict";
  const UI = root.TitanUI, { ecrire, texte } = UI;
  const T = (cle) => texte(`saisie.apercu.${cle}`);
  let hote = null, dessin = "";

  /** Ce que `build` rassemble, écrit comme une séance du journal. null : rien de mesuré encore. */
  function enSeance(b) {
    const { data: d, unit, val, at, sport } = b || {};
    if (!sport || !(val > 0 || d.duration > 0)) return null;
    return { id: "apercu", sport, unit, val, date: (at || new Date()).toISOString(), details: { ...d, duration: d.duration ?? null, bio: d.bio || {}, extras: d.extras || {} } };
  }
  function corps({ brouillon, avant, qui }) {
    const log = enSeance(brouillon) || avant, P = root.TitanPublication;
    if (!log) return `<div class="ap-vide">${P.departHtml({ large: true })}<p class="t-texte">${ecrire(T("vide"))}</p></div>`;
    // Le tracé reste au journal : ici, le dessin des mesures. Aucune carte ne se charge pendant une saisie.
    const sans = { ...log, details: { ...log.details, gps: undefined, gpxStats: undefined } };
    return `<p class="t-ligne ap-quoi">${ecrire(T(log === avant ? "avant" : "maintenant"))}</p><div class="ap-carte">${P.html(sans, { qui, large: true })}</div>`;
  }
  /** @param {HTMLElement} page @param {{ brouillon: any, avant: any, qui: any }} o */
  function montrer(page, o) {
    if (!hote?.isConnected) {
      hote = document.createElement("aside");
      hote.className = "apercu"; hote.inert = true; hote.setAttribute("aria-hidden", "true"); dessin = "";
      page.append(hote);
    }
    document.body.toggleAttribute("data-apercu", true);
    const html = corps(o);
    if (html !== dessin) hote.innerHTML = dessin = html;
  }
  function retirer() { document.body.removeAttribute("data-apercu"); hote?.remove(); hote = null; dessin = ""; }

  const api = { montrer, retirer, enSeance, corps };
  root.TitanApercu = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window === "undefined" ? globalThis : window);
