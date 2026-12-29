import { Moteur, options, NIVEAUX } from "./moteur.js";
import { Lieu } from "./lieu.js";
import { preparer, modele, poids } from "./charge.js";
import { Feu } from "./feu.js";
import { Heure } from "./heure.js";
import { Sons } from "./sons.js";
import { Ui } from "./ui.js";
import { Jeu } from "./jeu.js";
import { lire, noter } from "./memoire.js";
const $ = (n) => document.getElementById(n), ui = new Ui(), m = new Moteur($("toile"));
if (options.ips) { $("ips").hidden = false; m.surIps = () => ($("ips").textContent = `${m.ips.toFixed(0)} i/s  ${NIVEAUX[m.niveau].nom} ×${m.rendu.getPixelRatio().toFixed(2)}\n${m.mesures.appels} dessins\n${Math.round(m.mesures.triangles / 1000)} k triangles\n${(poids.octets / 1048576).toFixed(1)} Mo`); }
try {
  preparer(m.rendu, (k) => { const b = $("barre"); if (b) b.firstElementChild.style.transform = `scaleX(${k})`; }, 5.4e6);
  const l = await new Lieu().charger(m), f = new Feu(m, l.feuImage), h = new Heure(m, l), s = new Sons(), j = new Jeu(m, l, f, h, s, ui); await j.distribuer(modele); ui.brancher(j);
  // derrière le titre, le lieu est déjà là
  j.titre(); m.demarrer(); ui.voile(0, 1.2); $("barre").hidden = true; $("avec").hidden = $("sans").hidden = false; window.J = { m, l, f, h, s, j, ui, poids }; window.PRET = true; poids.titre = poids.octets;      // la suite (joueur, bête, montagnes à l'aube) se charge pendant l'ouverture, dès que l'on commence
  const partir = (son) => { if (window.PARTI) return; window.PARTI = true; s.ouvrir(son); ui.son(son); $("titre").classList.add("fini"); $("son").hidden = false; setTimeout(() => $("titre").remove(), 900); if (!j.reprise && !options.aller) return j.jouer(); ui.voile(1, 0.7); j.attends(0.8).then(() => j.jouer()); }; const vu = lire(), reprend = vu.etape > 0 && !options.aller;
  if (reprend) { $("avec").textContent = "Reprendre"; $("sans").textContent = "Depuis le début"; }
  $("avec").onclick = () => { if (reprend) j.reprise = vu.etape; else noter({ son: true }); partir(reprend ? vu.son !== false : true); };
  $("sans").onclick = () => { if (reprend) noter({ etape: 0 }); else noter({ son: false }); partir(reprend ? vu.son !== false : false); }; $("avec").focus({ preventScroll: true });
  setTimeout(() => l.relief(m), 400);
} catch (e) { console.error(e); window.RATE = true; $("barre").hidden = true; $("titre").querySelector("h1").textContent = "Le jeu n’a pas pu se charger."; const b = $("avec"); b.hidden = false; b.textContent = "Réessayer"; b.onclick = () => location.reload(); }
