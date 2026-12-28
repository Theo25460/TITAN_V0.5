/* Les personnes : une planche d'images par corps (couleur + relief), une position, un geste, et ce qu'elles ont à dire. */
'use strict';
const Planches = {};
async function chargerPlanche(nom) {
  if (!Planches[nom]) Planches[nom] = (async () => {
    const j = await Rendu.lire(`images/gens/${nom}.json`, 'json');
    [j.tex, j.relief] = await Promise.all([Rendu.image(`images/gens/${nom}.webp`, true), Rendu.image(`images/gens/${nom}-relief.webp`, true)]);
    return j;
  })();
  return Planches[nom];
}

const VITESSE = { marcher: 1.75, courir: 3.7 }, FOULEE = { marcher: 1.36, courir: 2.5 };
const DUREE = { debout: 3.6, parler: 1.9, frapper: 1.05, pencher: 2.6, sonner: 1.7, assis: 4.2, tisonner: 3.4, lever: 2.4 };
const FINIS = new Set(['lever']);                             // ces gestes ne tournent pas en boucle

class Personne {
  constructor(id, planche, x, y, o = {}) { Object.assign(this, { id, planche, x, y, z: 0, cap: 45, cycle: 'debout', phase: Math.random(), chemin: [], alpha: 1, ech: 1, clair: 0, visible: true, spectre: 0, pressee: 1 }, o); }
  async charger() { this.at = await chargerPlanche(this.planche); return this; }
  regarder(x, y) { const dx = x - this.x, dy = y - this.y; if (Math.hypot(dx, dy) > .05) this.vise = Math.atan2(dx, -dy) * 180 / Math.PI; }
  geste(c, unefois) { if (this.cycle !== c) { this.cycle = c; this.phase = 0; } this.apres = unefois || null; this.chemin = []; }
  /* aller quelque part : rend une promesse tenue à l'arrivée (true) ou si un autre ordre l'annule (false) */
  aller(x, y, o = {}) {
    if (this.fin) { const f = this.fin; this.fin = null; f(false); }
    this.apres = null;
    this.chemin = o.libre ? [[x, y]] : monde.scene.chemin(this.x, this.y, x, y);
    let d = 0, p = [this.x, this.y];
    for (const q of this.chemin) { d += Math.hypot(q[0] - p[0], q[1] - p[1]); p = q; }
    this.allure = o.allure || (this.id === 'joueur' && d > 4.2 ? 'courir' : 'marcher');
    if (!this.at || !this.at.cycles[this.allure]) this.allure = 'marcher';
    this.reste = d;
    if (d < .06) { this.chemin = []; this.arret(); return Promise.resolve(true); }
    return new Promise((f) => { this.fin = f; });
  }
  arret() { if (this.cycle === 'marcher' || this.cycle === 'courir') { this.cycle = 'debout'; this.phase = 0; } }
  stop() { this.chemin = []; this.arret(); if (this.fin) { const f = this.fin; this.fin = null; f(false); } }
  avancer(dt) {
    if (this.chemin.length) {
      let v = (this.vit ?? 0);
      const but = VITESSE[this.allure] * this.pressee;
      v += (but - v) * Math.min(1, dt * 9); this.vit = v;
      let pas = v * dt;
      while (pas > 0 && this.chemin.length) {
        const [x, y] = this.chemin[0], dx = x - this.x, dy = y - this.y, d = Math.hypot(dx, dy);
        if (d > .01) this.vise = Math.atan2(dx, -dy) * 180 / Math.PI;
        if (d <= pas) { this.x = x; this.y = y; pas -= d; this.chemin.shift(); } else { this.x += dx / d * pas; this.y += dy / d * pas; pas = 0; }
      }
      if (this.cycle !== this.allure) { this.cycle = this.allure; this.phase = .1; }
      const av = v * dt / (FOULEE[this.allure] * this.ech * (this.foulee || 1)), p0 = this.phase;
      this.phase = (this.phase + av) % 1;
      if (this.id === 'joueur' && ((p0 < .02 && this.phase >= .02) || (p0 < .52 && this.phase >= .52) || this.phase < p0)) monde.pas(this);
      if (!this.chemin.length) { this.vit = 0; this.arret(); if (this.fin) { const f = this.fin; this.fin = null; f(true); } }
    } else {
      this.vit = 0;
      const p = this.phase + dt / (DUREE[this.cycle] || 2) * (monde.calme && this.cycle === 'debout' ? .5 : 1);
      if (this.cycle === 'frapper' && this.phase < .71 && p >= .71) monde.coup(this);
      if (p >= 1 && this.apres) { this.cycle = this.apres; this.apres = null; this.phase = 0; } else this.phase = p >= 1 ? (FINIS.has(this.cycle) ? .999 : p % 1) : p;
    }
    if (this.vise !== undefined) { let e = ((this.vise - this.cap + 540) % 360) - 180; const m = dt * 620; this.cap += Math.abs(e) < m ? e : Math.sign(e) * m; if (Math.abs(e) < 1) this.vise = undefined; }
    this.clair = Math.max(0, this.clair - dt * 2.4);
    if (!this.fixe) this.z = monde.scene.hauteur(this.x, this.y);
  }
  image() {
    if (!this.at) return null;
    const C = this.at.cycles[this.cycle] || this.at.cycles.debout;
    let a = ((this.cap % 360) + 540) % 360 - 180; const miroir = a < 0; a = Math.abs(a);
    let k = null, m = 1e9;
    for (const v in C) { const e = Math.abs(v - a); if (e < m) { m = e; k = v; } }
    const F = C[k];
    return { f: F[Math.min(F.length - 1, Math.floor(this.phase * F.length))], miroir };
  }
  dessiner(part = 1) { const q = this.visible && this.alpha > .01 && this.image(); if (q) Rendu.personne(this.at, q.f, [this.x, this.y, this.z + (this.dz || 0)], { miroir: q.miroir, alpha: this.alpha * part, ech: this.ech, clair: this.clair, spectre: this.spectre }); }
  ombrer() { const q = this.visible && this.alpha > .3 && !this.sansOmbre && this.image(); if (q) Rendu.ombre(this.at, q.f, [this.x, this.y, this.z], { miroir: q.miroir, alpha: this.alpha, ech: this.ech }); }
  boite() { const q = this.image(); if (!q) return null; const [x, y, k] = Rendu.versEcran(this.x, this.y, this.z), e = k * this.ech / this.at.ppm, sol = this.at.cel[1] - this.at.pied; const h = (sol - q.f[5]) * e, w = Math.max(q.f[2] * e, 34); return [x - w / 2, y - h, x + w / 2, y + 6]; }
}
