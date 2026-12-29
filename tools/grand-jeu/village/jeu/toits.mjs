// Les toits troués et leur réparation : un morceau tombe, il reste par terre, les habitants le remontent (reparation.mjs), ou bouchent le trou en attendant.
import * as T from "../../chapitre-1/lib/three.mjs"; import * as L from "./lumiere.mjs"; import { Reparation } from "./reparation.mjs";
// Les prix, recopiés de regles.mjs (claude/grand-jeu-economie) : ne pas les changer ici.
export const REPARER = 50, PLUS_TARD = 2;
// le trou de chaque toit
const TROUS = { auberge: { ou: [-6.15, 3.72, 7.75], r: 1.7 }, tour: { ou: [10.3, 8.3, 22.4], r: 1.5 } };
export class Toits {
  constructor(jeu) { this.jeu = jeu; this.trous = {}; this.reps = {}; this.attente = 0; }
  // on prépare tout en avance, pendant un chantier : rien ne s'arrête quand la vague arrive
  async charger() { const { l } = this.jeu; let g = 41; for (const [n, q] of Object.entries(TROUS)) { const o = l.sites[n].e[1], uT = { uTrou: L.u(new T.Vector4(...q.ou, q.r)), uRefait: L.u(new T.Vector2(1, 0)) }, t = (this.trous[n] = { ...q, ...uT, sain: o.material, perce: L.decor(l.im, o.userData.pose, true, uT) }); this.reps[n] = new Reparation(this.jeu, n, t, g++); this.reps[n].refait = () => this.guerir(n, 0); await new Promise((f) => setTimeout(f, 0)); } }
  get enCours() { return Object.values(this.reps).find((r) => ["batir", "joie"].includes(r.etape)); }
  // un toit perd un morceau, qui tombe devant
  abimer(n) { const s = this.jeu.l.sites[n], t = this.trous[n]; if (s.abime) return false; s.abime = true; t.uRefait.value.set(0, 0); this.peindre(n, t.perce); this.reps[n].tomber(); this.jeu.sons.jouer("planche", { g: 1.5, x: t.ou[0], z: t.ou[2], vitesse: 0.6 }); return true; }
  peindre(n, mat) { const o = this.jeu.l.sites[n].e[1]; o.material = mat; for (const q of o.children) if (q.isMesh) q.material = mat; }
  vue(n) { const { x, z, zoom } = this.reps[n].plan.vue; return [x, z, zoom]; }
  reparer(n, fin) { this.reps[n].commencer(this.jeu.l.sites[n].bord, fin); }
  // le toit est refait ; « bord » : par les habitants, avec ce qu'ils avaient, en attendant mieux
  guerir(n, bord) { const s = this.jeu.l.sites[n], t = this.trous[n]; s.abime = false; s.bord = !!bord; t.uRefait.value.set(1, bord); this.peindre(n, bord ? t.perce : t.sain); if (bord) this.reps[n].attendreNeuf(); }
  // dresser : le mât de levage se met en place quand personne ne regarde
  avance(dt, dresser) { for (const r of Object.values(this.reps)) r.avance(dt); if (!dresser || (this.attente -= dt) > 0) return; this.attente = 0.4; for (const [n, r] of Object.entries(this.reps)) if (this.jeu.l.sites[n].abime && !this.jeu.l.sites[n].laisse) r.dresser(); }
}
