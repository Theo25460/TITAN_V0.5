// Le coin de la forge où Thaïs montre ses pièges : le râtelier se dresse dès que la forge est reconstruite, et y reste.
export class Etal {
  constructor(jeu) { this.jeu = jeu; this.vite = jeu.l.sites.forge.niveau > 0; }
  ouvrir() {}
  avance() { const p = this.jeu.vague?.pieges; if (this.fait || !p?.exposer || !this.jeu.l.sites.forge.niveau) return; this.fait = true; p.exposer(true, this.vite); }
}
