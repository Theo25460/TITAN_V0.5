/* TITAN · Provisoire (L7, demande C). Les jalons, les insignes gagnés, les titres d'expédition et l'échelle des grades vont au Carnet de
   l'aventure avec le lot L5. En attendant, ils restent en bas du Profil. Ce fichier part avec le dernier commit du lot L7. */
(function (root) {
  "use strict";
  const { esc, ecrire, rangee, icone } = root.TitanUI;
  const T = (cle, v) => root.titanTexte(`profil.collection.${cle}`, v);
  const SEANCES = [1, 10, 25, 50, 100, 200, 365, 500, 1000], HEURES = [10, 25, 50, 100, 250, 500, 1000];
  function html() {
    const D = root.TitanData, P = root.TitanProgress, liste = P.activeLogs(root.state?.history || []);
    const heures = liste.reduce((n, l) => n + (P.minutesOf(l).minutes || 0), 0) / 60, reglages = D.cadenceSettings();
    const tenues = P.cadence(root.state?.history || [], { target: reglages.target, pauses: reglages.pauses }).lifetimeHeld;
    const { medaille, insigne } = root.TitanCarteAthlete, aventure = root.TitanAdventure?.snapshot?.rewards || [];
    const insignes = aventure.map((r) => insigne({ key: `chapter:${r.world}:${r.chapter}` })).filter((i) => i.nom).map((i) => rangee({ visuel: medaille(i), titre: i.nom }));
    const titres = (root.TitanProfilServeur.etat().titres || []).map((t) => rangee({ visuel: icone("mountain"), titre: t.title, detail: t.expedition || "" }));
    const jalons = [...SEANCES.filter((n) => liste.length >= n).map((n) => T("seances", { n })), ...HEURES.filter((n) => heures >= n).map((n) => `${n} h`), ...(tenues ? [T("tenues", { n: tenues })] : [])];
    const rien = !insignes.length && !titres.length && !jalons.length;
    return rien ? "<div data-profile-career></div>" : `<section class="pf-sec" id="collection"><h2 class="t-section">${ecrire(T("titre"))}</h2>${insignes.join("")}${titres.join("")}${jalons.length ? `<p class="t-secondaire">${esc(jalons.join(", "))}</p>` : ""}</section><div data-profile-career></div>`;
  }
  root.TitanProfilCollection = { html, monter: (zone) => root.TitanJourneyPanel?.mount(zone.querySelector("[data-profile-career]"), "career") };
})(window);
