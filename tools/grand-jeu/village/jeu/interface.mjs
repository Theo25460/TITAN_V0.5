// Ce que l'on lit : le compteur de pièces, le bouton d'essai de la séance, les étiquettes posées sur les ruines, la fiche d'un bâtiment.
import { Vector3 } from "../../chapitre-1/lib/three.mjs";
import { BATIMENTS, T } from "./textes.mjs";
const el = (h) => { const d = document.createElement("div"); d.innerHTML = h.trim(); return d.firstElementChild; };
export const PIECE = `<svg class="piece" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="#B97A1E"/><circle cx="12" cy="11.2" r="10.3" fill="#F4BB54"/><circle cx="12" cy="11.2" r="7.6" fill="none" stroke="#C98B2C" stroke-width="1.3"/><path d="M12 5.6l4.6 8.8h-2.7L12 10.6l-1.9 3.8H7.4z" fill="#8A5510"/></svg>`;
export class Interface {
  constructor(m, lieu) {
    this.m = m; this.l = lieu; this.pieces = 200; this.larg = {}; const r = (this.r = document.getElementById("jeu")); this.v = new Vector3();
    r.append(this.bourse = el(`<div class="bourse" role="status">${PIECE}<b></b><span>${T.pieces}</span></div>`), this.seance = el(`<button class="seance" type="button">${T.seance}</button>`), this.fiche = el(`<section class="fiche" aria-live="polite" hidden></section>`));
    this.etiquettes = Object.fromEntries(["puits", "auberge", "tour"].map((n) => { const e = el(`<button class="etiquette" type="button"><span>${BATIMENTS[n].nom}</span></button>`); r.append(e); return [n, e]; })); this.compter();
  }
  compter() { this.bourse.querySelector("b").textContent = this.pieces; }
  ouvrir(n) {
    const b = BATIMENTS[n], reste = this.pieces - b.prix; this.ouverte = n; this.seance.hidden = true;
    this.fiche.innerHTML = `<img src="donnees/vignette-${n}.webp" alt="${b.image}" width="132" height="132"><div class="dit"><h2>${b.nom}</h2><p>${b.apporte}</p></div><p class="compte"><span class="prix">${PIECE}<b>${b.prix}</b> ${T.pieces}</span><span class="reste">${T.reste(reste)}</span></p><button class="construire" type="button">${T.construire}</button><button class="fermer" type="button" aria-label="${T.fermer}"><svg viewBox="0 0 24 24" width="22" height="22"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg></button>`; this.fiche.hidden = false;
  }
  fermer() { this.ouverte = null; this.fiche.hidden = true; this.seance.hidden = false; }
  suivre() { const c = this.m.camera, L = innerWidth, H = innerHeight; for (const [n, e] of Object.entries(this.etiquettes)) { const s = this.l.sites[n], h = { puits: 2.0, auberge: 4.6, tour: 3.6 }[n]; this.v.set(s.x, s.y + h, s.z).project(c); const vu = !s.bati && this.v.z < 1 && Math.abs(this.v.x) < 1.05 && Math.abs(this.v.y) < 1 && !this.ouverte && !this.muet; e.hidden = !vu; if (vu) { const d = (this.larg[n] ||= e.offsetWidth) / 2 + 8, x0 = (this.v.x * 0.5 + 0.5) * L, x = Math.min(L - d, Math.max(d, x0)); e.style.setProperty("--p", (x0 - x).toFixed(1) + "px"); e.style.transform = `translate(${x.toFixed(1)}px, ${((-this.v.y * 0.5 + 0.5) * H).toFixed(1)}px) translate(-50%, -100%)`; } } }
}
