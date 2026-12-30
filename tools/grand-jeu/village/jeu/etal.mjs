// Le coin de la forge où Thaïs montre ses pièges : le râtelier se dresse dès que la forge est reconstruite, et y reste. Il se remplit avec elle : deux pièges, puis trois, puis les trois renforcés.
export class Etal {
  constructor(jeu) { this.jeu = jeu; this.vite = jeu.l.sites.forge.niveau > 0; }
  ouvrir() {} placer() {}
  avance() { const p = this.jeu.vague?.pieges, n = this.jeu.l.sites.forge.niveau; if (!p?.exposer || n === (this.fait || 0)) return; if (!n) { this.fait = 0; p.exposer(false); return; } p.niveau(n); if (!this.fait) p.exposer(true, this.vite); this.fait = n; }
}
