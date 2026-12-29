/* La page d'essai : elle joue le rôle de TITAN. Un journal inventé, une image du jeu, et aucun lien qui mène ailleurs. Rien n'est gardé, rien n'est envoyé.
     ?debut   un seul souvenir   ·   ?liste   la version simple   ·   ?langue=en ou de   ·   ?film   le temps avance à la main (film.mjs) */
import ESSAI from "./souvenirs-essai.mjs";
import { ouvrirArbre, preparer } from "./vue.mjs";

const q = new URLSearchParams(location.search), $ = (id) => document.getElementById(id), langue = ESSAI[q.get("langue")] ? q.get("langue") : "fr";
const DITS = { fr: ["Dans TITAN : la séance s’ouvre.", "Dans TITAN : la page de l’album s’ouvre."], en: ["In TITAN: the session opens.", "In TITAN: the album page opens."], de: ["In TITAN: Die Einheit öffnet sich.", "In TITAN: Die Albumseite öffnet sich."] }[langue];
const entree = ESSAI[langue][q.has("debut") ? "debut" : "tout"], photo = document.querySelector("#village > img"), masques = new Set();
const CREUX = { x: 0.421, y: 0.474, r: 0.021 }; // le tronc de l'arbre de devant, sur cette image
let minuterie = 0, arbre = null;
const dire = (t) => { $("dit").textContent = t; clearTimeout(minuterie); minuterie = setTimeout(() => { $("dit").textContent = ""; }, 2500); };
document.documentElement.lang = langue; $("entrer").firstChild.textContent = entree.textes.titre;
function entrer() {
  if (arbre) return;
  arbre = ouvrirArbre($("village"), { ...entree, masques: [...masques] }, {
    village: () => ({ image: photo, creux: CREUX }), calme: q.has("liste") || matchMedia("(prefers-reduced-motion: reduce)").matches, piloter: q.has("film"),
    quand: { seance: () => dire(DITS[0]), page: () => dire(DITS[1]), masquer: (id) => masques.add(id), remettre: (ids) => ids.forEach((id) => masques.delete(id)), sorti: () => { arbre = null; $("entrer").focus({ preventScroll: true }); } },
  });
  if (q.has("film")) window.arbre = arbre;
}
$("entrer").onclick = entrer;
photo.decode().then(() => { preparer(); window.pret = true; });
