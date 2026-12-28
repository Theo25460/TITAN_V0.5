/* La page d'écoute : une rangée par son, et la scène. Les règles du son sont dans moteur.mjs. */
import { creerSon } from "./moteur.mjs";
import { SCENE } from "./scene.mjs";

const QUOI = {
  vent: "Des rafales, et les murs percés qui sifflent.", feu: "Un petit foyer, des braises qui claquent.", forge: "Trois coups de marteau, puis le soufflet.", pluie: "Sur l’herbe et sur les tuiles.",
  mer: "Trois lames qui se brisent. Pour l’archipel des Marées.", aube: "La musique de la première région, quatre accords.", puits: "La poulie grince, le seau touche l’eau, trois gouttes.",
  cloche: "Six coups pressés, la vallée répond.", efface: "Des pas, une voix fausse, puis tout s’efface d’un coup.", impact: "Le bois craque, des pierres retombent.",
  apaisement: "La note fausse glisse et devient juste.", piece: "Deux tintements, très courts.",
};
const $ = (id) => document.getElementById(id), scene = $("scene"), lancer = $("lancer");
for (const i of document.querySelectorAll("[data-repli]")) { const repli = () => { if (!i.src.includes("assets")) i.src = "../../../assets/atlas/hameau/automne-jour-1.webp"; }; i.onerror = repli; if (i.complete && !i.naturalWidth) repli(); }

let sons;
try { sons = (await (await fetch("palette/palette.json")).json()).sons; } catch { $("souci").textContent = "Les sons n’ont pas pu être chargés. Recharge la page."; throw new Error("palette absente"); }
const son = creerSon({ sons, dossier: "palette/" });
/** Ce qui joue : { id, debut, duree, tourne } ou { scene, debut, fait } */
let joue = null;

for (const s of sons) {
  const b = document.createElement("button");
  b.className = "son"; b.id = `son-${s.id}`; b.setAttribute("aria-pressed", "false");
  const duree = Math.max(1, Math.round(s.fin ? s.fin - s.debut : s.duree));
  b.innerHTML = `<span class="rond" aria-hidden="true"></span><strong></strong><small>${duree} s</small><span class="quoi"></span><span class="forme" aria-hidden="true">${s.forme.map((h) => `<i style="height:${Math.max(6, Math.min(99, Number(h)))}%"></i>`).join("")}</span>`;
  b.querySelector("strong").textContent = s.nom; b.querySelector(".quoi").textContent = QUOI[s.id];
  b.onclick = () => basculer(s);
  $(s.fin ? "fonds" : "moments").append(b);
}

function arreter() {
  if (!joue) return;
  son.taire(0.25);
  if (joue.scene) { lancer.setAttribute("aria-pressed", "false"); lancer.lastChild.textContent = "Rejouer la scène, 1 minute"; scene.style.setProperty("--e", 0); scene.classList.remove("choc"); peindreTemps(0); }
  else { const b = $(`son-${joue.id}`); b.setAttribute("aria-pressed", "false"); for (const i of b.querySelectorAll(".lu")) i.classList.remove("lu"); }
  joue = null;
}
async function basculer(s) {
  const meme = joue?.id === s.id;
  arreter();
  if (meme) return;
  son.activer();
  const moi = joue = { id: s.id, tourne: Boolean(s.fin), duree: s.fin ? s.fin - s.debut : s.duree, debut: Infinity };
  $(`son-${s.id}`).setAttribute("aria-pressed", "true");
  const pret = await son.preparer([s.id]);
  if (joue !== moi) return;
  if (!pret) { arreter(); $("souci").textContent = "Ce son n’a pas pu être chargé. Appuie encore pour réessayer."; return; }
  $("souci").textContent = "";
  moi.debut = son.temps;
  if (moi.tourne) son.ambiance(s.id, 1, 0.3); else son.jouer(s.id);
  requestAnimationFrame(suivre);
}

lancer.onclick = async () => {
  const meme = joue?.scene;
  arreter();
  if (meme) { $("dit").textContent = "Le village en ruine, au bord du lac."; return; }
  son.activer();
  const moi = joue = { scene: true, debut: Infinity, fait: new Set() };
  lancer.setAttribute("aria-pressed", "true"); lancer.lastChild.textContent = "Arrêter la scène";
  const pret = await son.preparer([...new Set([...SCENE.fonds, ...SCENE.gestes].map((x) => x[1]))]);
  if (joue !== moi) return;
  if (!pret) { arreter(); $("souci").textContent = "La scène n’a pas pu être chargée. Appuie encore pour réessayer."; $("souci").scrollIntoView({ block: "center" }); return; }
  moi.debut = son.temps + 0.1;
  requestAnimationFrame(suivre);
};
const PARTS = [0, 18, 26, 45.5, SCENE.duree], barres = document.querySelectorAll(".temps b");
const peindreTemps = (t) => barres.forEach((b, i) => { b.style.width = `${100 * Math.min(1, Math.max(0, (t - PARTS[i]) / (PARTS[i + 1] - PARTS[i])))}%`; });

/** L'horloge est celle du son : si la page passe derrière, la scène attend avec lui. */
function suivre() {
  if (!joue) return;
  const t = son.temps - joue.debut;
  if (joue.scene) {
    const une = (cle, a, f) => { if (t >= a && !joue.fait.has(cle)) { joue.fait.add(cle); f(); } };
    SCENE.fonds.forEach(([a, id, g, f], i) => une(`f${i}`, a, () => son.ambiance(id, g, f)));
    SCENE.gestes.forEach(([a, id, g], i) => une(`g${i}`, a, () => { son.jouer(id, g); if (id === "impact") { scene.classList.remove("choc"); void scene.offsetWidth; scene.classList.add("choc"); } }));
    SCENE.moments.forEach((m, i) => une(`m${i}`, m.a, () => { $("dit").textContent = m.texte; }));
    une("gris", 27, () => scene.style.setProperty("--e", 0.55)); une("gris2", 32.5, () => scene.style.setProperty("--e", 0.8)); une("couleur", 47, () => scene.style.setProperty("--e", 0));
    peindreTemps(t);
    if (t > SCENE.duree) return arreter();
  } else {
    if (!joue.tourne && t > joue.duree) return arreter();
    const part = (Math.max(0, t) % joue.duree) / joue.duree;
    document.querySelectorAll(`#son-${joue.id} .forme i`).forEach((i, k) => i.classList.toggle("lu", k / 48 <= part));
  }
  requestAnimationFrame(suivre);
}
