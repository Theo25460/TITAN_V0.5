// Les bruits de l'attaque, à l'endroit où ils se produisent. Le tirage des variantes, la hauteur, le volume et le nombre à la fois sont dans sons-attaque.mjs ; ici, on ne fait que dire qui parle et d'où.
import { SonsAttaque } from "./sons-attaque.mjs";
export class Bruits {
  constructor(sons) { this.s = sons; }
  // tout est prêt avant l'attaque : rien ne se télécharge pendant
  async charger() { if (this.a || !this.s.x) return; this.a = new SonsAttaque(this.s.x, this.s.tout, { seul: true }); await this.a.charger().catch((e) => console.warn("bruits :", e.message)); }
  // un bruit de la famille n, en (x, z). Rend le nom de la variante, ou rien si on ne l'a pas entendue
  jouer(n, { x, z, g = 1, haut = 1, retard = 0 } = {}) {
    if (!this.a || !this.s.actif || document.hidden) return null; if (x === undefined) return this.a.jouer(n, { g, haut, retard });
    const V = this.s.vue, o = V.film?.r || V, d = Math.hypot(x - o.x, z - o.z); return this.a.jouer(n, { g: g / (1 + (d / 17) ** 2), pan: (o.x - x) / 16, haut, retard });
  }
  // le fond grave de l'attaque
  fond(oui) { if (!oui) this.a?.ambiance(false, { fondu: 0.5 }); else if (this.s.actif) this.a?.ambiance(true, { fondu: 0.8 }); }
  silence() { this.a?.silence(); }
}
