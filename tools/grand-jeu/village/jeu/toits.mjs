// Les toits troués et leur réparation : un morceau tombe, il reste par terre, les habitants le remontent (reparation.mjs), ou bouchent le trou en attendant.
import * as T from "../../chapitre-1/lib/three.mjs"; import * as L from "./lumiere.mjs"; import { Reparation } from "./reparation.mjs"; import { trouDe } from "./batiments.mjs";
export class Toits {
  constructor(jeu) { this.jeu = jeu; this.trous = {}; this.reps = {}; this.attente = 0; }
  // de quoi trouer et réparer ces bâtiments, au niveau où ils sont : juste avant la vague, pour ceux qui seront touchés
  preparer(noms) {
    const { l } = this.jeu; for (const n of noms) {
      const s = l.sites[n], q = s && trouDe(n, s.niveau), av = this.trous[n]; if (!q || (av?.niveau === s.niveau && av.o === s.la)) continue; this.reps[n]?.fermer(); av?.perce.dispose();
      const o = s.la, uT = { uTrou: L.u(new T.Vector4(...q.ou, q.r)), uRefait: L.u(new T.Vector2(1, 0)) }, t = (this.trous[n] = { ...q, ...uT, niveau: s.niveau, o, sain: o.material, perce: L.decor(l.im, o.userData.pose, true, uT) }); this.reps[n] = new Reparation(this.jeu, n, t, 41); this.reps[n].refait = () => this.guerir(n, 0);
    }
  }
  get enCours() { return Object.values(this.reps).find((r) => ["batir", "joie"].includes(r.etape)); }
  // un toit perd un morceau, qui tombe devant
  // vite : on ne regarde pas, les morceaux sont déjà par terre
  abimer(n, vite) { const s = this.jeu.l.sites[n], t = this.trous[n]; if (s.abime) return false; s.abime = true; s.bord = s.laisse = false; t.uRefait.value.set(0, 0); this.peindre(n, t.perce); this.reps[n].tomber(vite); return true; }
  peindre(n, mat) { const o = this.jeu.l.sites[n].la; o.material = mat; for (const q of o.children) if (q.isMesh) q.material = mat; }
  vue(n) { const { x, z, zoom } = this.reps[n].plan.vue; return [x, z, zoom]; }
  // large : plusieurs toits à la fois, la vue ne va pas sur celui-ci
  reparer(n, fin, large) { this.reps[n].commencer(this.jeu.l.sites[n].bord, fin, large); }
  // le toit est refait ; « bord » : par les habitants, avec ce qu'ils avaient, en attendant mieux
  guerir(n, bord) { const s = this.jeu.l.sites[n], t = this.trous[n]; s.abime = false; s.bord = !!bord; t.uRefait.value.set(1, bord); this.peindre(n, bord ? t.perce : t.sain); if (bord) this.reps[n].attendreNeuf(); }
  // dresser : le mât de levage se met en place quand personne ne regarde
  avance(dt, dresser) { for (const r of Object.values(this.reps)) r.avance(dt); if (!dresser || (this.attente -= dt) > 0) return; this.attente = 0.4; for (const [n, r] of Object.entries(this.reps)) if (this.jeu.l.sites[n].abime && !this.jeu.l.sites[n].laisse) r.dresser(); }
}
