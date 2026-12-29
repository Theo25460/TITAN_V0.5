/* La page d'essai : elle joue le rôle de TITAN. Un journal inventé, le vrai arbre du village, filmé, et aucun lien qui mène ailleurs. Rien n'est gardé, rien n'est envoyé.
     ?debut   un seul souvenir   ·   ?liste   la version simple   ·   ?langue=en ou de   ·   ?film   le temps avance à la main (film.mjs) */
import ESSAI from "./souvenirs-essai.mjs";
import { ouvrirArbre, preparer } from "./vue.mjs";

const q = new URLSearchParams(location.search), $ = (id) => document.getElementById(id), langue = ESSAI[q.get("langue")] ? q.get("langue") : "fr";
const DITS = { fr: ["Dans TITAN : la séance s’ouvre.", "Dans TITAN : la page de l’album s’ouvre."], en: ["In TITAN: the session opens.", "In TITAN: the album page opens."], de: ["In TITAN: Die Einheit öffnet sich.", "In TITAN: Die Albumseite öffnet sich."] }[langue];
const entree = ESSAI[langue][q.has("debut") ? "debut" : "tout"], film = document.querySelector("#village > video"), masques = new Set(), image = new Image();
const calme = q.has("liste") || matchMedia("(prefers-reduced-motion: reduce)").matches, large = innerWidth > innerHeight, nom = large ? "village-essai-large" : "village-essai";
// Le film du village : la caméra plonge dans le creux, la lumière tient un instant, puis tout revient en arrière, plus vite. En secondes.
const PLEINE = 2.27, FIN = 3.6, CREUX = large ? { x: 0.49, y: 0.635, r: 0.016 } : { x: 0.483, y: 0.603, r: 0.03 };
let minuterie = 0, arbre = null, occupe = false;
const dire = (t) => { $("dit").textContent = t; clearTimeout(minuterie); minuterie = setTimeout(() => { $("dit").textContent = ""; }, 2500); };
document.documentElement.lang = langue; $("entrer").firstChild.textContent = entree.textes.titre;

/** Joue le film de l'instant de à l'instant a. Rend false s'il ne part pas : le passage se fait alors avec l'image fixe. */
const jouer = (de, a) => new Promise((ok) => {
  if (calme || q.has("film") || !film.duration) return ok(false);
  let t = 0; const debut = performance.now(), fini = (r) => { cancelAnimationFrame(t); film.pause(); ok(r); };
  const suivre = () => { if (film.currentTime >= a || film.ended) return fini(true); if (performance.now() - debut > (a - de) * 1000 + 1500) return fini(film.currentTime > de + 0.1); t = requestAnimationFrame(suivre); };
  film.currentTime = de; film.play().then(suivre, () => fini(false));
});
async function entrer() {
  if (arbre || occupe) return;
  occupe = true; $("entrer").classList.add("parti"); let filme = await jouer(0, PLEINE);
  arbre = ouvrirArbre($("village"), { ...entree, masques: [...masques] }, {
    village: () => (filme || q.has("film") ? "lumiere" : { image, creux: CREUX }), calme, piloter: q.has("film"),
    quand: {
      seance: () => dire(DITS[0]), page: () => dire(DITS[1]), masquer: (id) => masques.add(id), remettre: (ids) => ids.forEach((id) => masques.delete(id)),
      sorti: async () => { arbre = null; if (filme) await jouer(PLEINE + 0.1, FIN); film.currentTime = 0; occupe = false; $("entrer").classList.remove("parti"); $("entrer").focus({ preventScroll: true }); },
    },
  });
  if (q.has("film")) window.arbre = arbre;
}
$("entrer").onclick = entrer;
film.poster = image.src = `${nom}.jpg`;
// self.prendre : la page privée garde le film en mémoire, pour revenir à l'instant voulu même si son serveur n'envoie que des fichiers entiers.
if (!calme && !q.has("film")) Promise.resolve(self.prendre ? self.prendre(`${nom}.mp4`) : `${nom}.mp4`).then((u) => { film.src = u; }, () => {});
image.decode().then(() => { preparer(); window.pret = true; });
