// Les bâtiments que la finition visuelle a dessinés abîmés, puis ravagés (nom-N-degats.glb, eclats.mjs, « degats » de places.mjs) : au premier coup, des planches partent et le toit s'ouvre ; si l'on s'acharne, il s'effondre. Des morceaux volent jusqu'à leur place par terre. Réparer remet les pièces une à une.
// Un seul dessin de plus par bâtiment touché, et seulement tant qu'il l'est.
import * as T from "../../chapitre-1/lib/three.mjs"; import * as L from "./lumiere.mjs"; import { degats } from "./places.mjs"; import { ECLATS } from "./eclats.mjs"; import { FICHES } from "./batiments.mjs"; import { modele } from "./charge.mjs";
const V3 = T.Vector3, G = 13, UN = new V3(1, 1, 1), PAS = 20, MOITIE = 0.5;                     // MOITIE : ce que les habitants remettent avec ce qu'ils ont, en attendant mieux
export const eclats = (n, niveau) => ECLATS[FICHES[n].fichier]?.[niveau];
export class Degats {
  // la forme se télécharge pendant qu'on lit la fiche de l'attaque : une douzaine à une quarantaine de Ko
  static async lire(n, niveau) {
    const g = await modele(`${FICHES[n].fichier}-${niveau}-degats`); g.scene.updateMatrixWorld(true); let x = null; g.scene.traverse((o) => { if (o.isMesh) x = o; }); const geo = x.geometry, a = geo.attributes.uv, U = new Float32Array(a.count * 2); for (let i = 0; i < a.count; i++) { U[i * 2] = a.getX(i) * 24; U[i * 2 + 1] = a.getY(i) * 24; }
    geo.setAttribute("uv", new T.BufferAttribute(U, 2)); geo.setAttribute("_o", geo.attributes._piece); return { geo, place: x.matrixWorld.clone() };
  }
  constructor(jeu, n, s, { geo, place }) {
    this.jeu = jeu; this.la = s.la; this.repos = s.la.position.clone(); this.place = place; this.E = eclats(n, s.niveau); this.etat = 0; this.base = 0; this.vols = []; this.dec = new V3(); this.d = new Float32Array(6 * 12); this.tex = new T.DataTexture(this.d, 3, 6, T.RGBAFormat, T.FloatType); const u = { value: this.tex }, o = (this.o = new T.Mesh(geo, L.choses(jeu.l.im, u)));
    place.decompose(o.position, o.quaternion, o.scale); o.userData.ombre = L.profondeur.choses(u); o.visible = false; jeu.m.scene.add(o); jeu.m.porteurs.push(o); this.poser();
    // le milieu de ce qui cède en premier : c'est là qu'ils frappent, et que l'on regarde
    const P = this.E.filter((q) => q.etat === 1); this.vise = [0, 1, 2].map((k) => P.reduce((a, q) => a + q.de[k], 0) / P.length);
  }
  // les pièces à leur place par terre ; M : le chemin d'un morceau qui vole
  poser(i = -1, M) { const A = this.A ||= new T.Matrix4(); for (let k = i < 0 ? 0 : i; k < (i < 0 ? 6 : i + 1); k++) { A.copy(this.place); if (M && k === i) A.premultiply(M); const e = A.elements, D = this.dec; for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) this.d[k * 12 + r * 4 + c] = e[c * 4 + r] + (c === 3 ? D.getComponent(r) : 0); } this.tex.needsUpdate = true; }
  // « degats » écrit une nouvelle liste de triangles à chaque fois : on la recopie toujours au même endroit de la mémoire de l'écran
  montrer(etat, refait = 0) {
    this.etat = etat; this.o.visible = etat > 0; for (const o of [this.la, this.o]) { degats(o, etat, refait); o.traverse((x) => { const D = x.userData.degats, g = x.geometry; if (!D?.un || g.index === D.sain || g.index === x.userData.liste) return; const q = g.index, t = (x.userData.liste ||= new T.BufferAttribute(new q.array.constructor(D.sain.array.length), 1)); t.array.set(q.array); t.count = q.count; t.needsUpdate = true; g.setIndex(t); }); }
  }
  // un coup : le bâtiment passe à cet état, et ce qui cède vole jusqu'à terre. vite : on ne regarde pas, tout est déjà par terre
  frapper(etat, vite) {
    const av = this.base ? 0 : this.etat; if (etat <= av) return []; this.base = 0; this.montrer(etat); const L_ = this.E.filter((q) => q.etat > av && q.etat <= etat); if (vite) { this.vols = []; this.poser(); return L_; }
    for (const q of L_) { const vy = 2.6 + Math.random() * 1.6, h = Math.max(0.1, q.de[1] - q.vers[1]), v = { q, t: 0, vy, d: (vy + Math.sqrt(vy * vy + 2 * G * h)) / G, axe: new V3(Math.random() - 0.5, (Math.random() - 0.5) * 0.4, Math.random() - 0.5).normalize(), a: (Math.random() < 0.5 ? -1 : 1) * (2.4 + Math.random() * 2.6), M: new T.Matrix4(), Q: new T.Quaternion() }; this.vols.push(v); this.voler(v); } return L_;
  }
  voler(v) { const { de, vers, piece } = v.q, u = Math.min(1, v.t / v.d), p = new V3(de[0] + (vers[0] - de[0]) * u, u < 1 ? de[1] + v.vy * v.t - (G * v.t * v.t) / 2 : vers[1], de[2] + (vers[2] - de[2]) * u); v.M.compose(p, v.Q.setFromAxisAngle(v.axe, v.a * (1 - u)), UN).multiply(new T.Matrix4().makeTranslation(-vers[0], -vers[1], -vers[2])); this.poser(piece, v.M); return u >= 1; }
  // bord : refait à moitié par les habitants. k, de 0 à 1 : où en est la réparation
  refaire(k, bord) { this.base = bord ? MOITIE : 0; const q = Math.round((this.base + (1 - this.base) * k) * PAS) / PAS; if (q === this.q && this.etat) return; this.q = q; q >= 1 ? this.montrer(0) : this.montrer(bord ? 1 : this.etat || 2, q); }
  guerir(bord) { this.vols = []; this.poser(); this.q = null; if (bord) this.refaire(0, true); else { this.base = 0; this.montrer(0); } }
  avance(dt) {
    const p = this.la.position, D = this.dec; if (this.etat && (Math.abs(p.x - this.repos.x - D.x) > 1e-4 || Math.abs(p.z - this.repos.z - D.z) > 1e-4)) { D.subVectors(p, this.repos); this.poser(); for (const v of this.vols) this.voler(v); }
    if (this.vols.length) this.vols = this.vols.filter((v) => { v.t += dt; if (!this.voler(v)) return true; const [x, y, z] = v.q.vers; this.jeu.pou.souffler(x, y, z, { n: 3, r: 0.5, t: 0.9, v: 0.8, ton: [0.44, 0.38, 0.30] }); return false; });
  }
  fermer() { this.montrer(0); const L_ = this.jeu.m.porteurs, i = L_.indexOf(this.o); if (i >= 0) L_.splice(i, 1); this.o.removeFromParent(); this.o.geometry.dispose(); this.o.material.dispose(); this.o.userData.ombre.dispose(); this.tex.dispose(); }
}
