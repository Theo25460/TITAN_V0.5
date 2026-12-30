// Ce que l'on fait à chaque bâtiment. Les objets viennent de sa fiche (pieces) ; ils arrivent quand il est debout, et un geste ne se joue que s'il y a quelque chose à faire.
// Une fiche décrit un geste avec les mots d'ici : geste (l'outil que la personne a dans la main), balayer, montrer, placer, pousser, anime, plusTard.
import * as T from "../../chapitre-1/lib/three.mjs"; import { Moule, Choses, ecart, mat4, VIEUX, LIEN, PAILLE } from "./choses.mjs"; import { cadre, dev, gau, doux } from "./prises.mjs"; import { FICHES } from "./batiments.mjs"; import { LIEUX } from "./metiers.mjs";
const P = Math.PI, V3 = T.Vector3, CLAIR = [0.95, 0.76, 0.56], RETOURNE = new T.Quaternion().setFromAxisAngle(new V3(1, 0, 0), P);
export class Ouvrages {
  constructor(jeu) { Object.assign(this, { jeu, la: {}, roles: {} }); jeu.metiers.ouvrages = this; jeu.m.boucles.push((dt) => { for (const o of Object.values(this.la)) o.vit?.avance(dt); }); }
  // un bâtiment ouvre ou grandit : ses objets se posent, ses gestes entrent dans la vie du village
  ouvrir(n, niveau) {
    const f = FICHES[n]; if (!f.gestes) return; const o = this.fabriquer(n); o.niveau = niveau; o.poser(); if (f.vit && niveau) { o.vit ||= new f.vit(this.jeu); o.vit.ouvrir(niveau); }
    for (const q in this.roles) this.roles[q] = this.roles[q].filter((x) => x.n !== n); for (const [nom, g] of Object.entries(f.gestes)) { if ((g.des && niveau < g.des) || (g.jusque && niveau > g.jusque)) continue; LIEUX[nom] = g.place ? g.place(niveau) : f.modele.LIEUX[g.lieu || nom]; for (const q of g.qui) (this.roles[q] ||= []).push({ n, nom }); }
  }
  // tout ce qui l'entoure, encore caché : on peut le préparer d'avance
  fabriquer(n) { return (this.la[n] ||= FICHES[n].gestes && new Atelier(this.jeu, n, FICHES[n])); }
  // un bâtiment va être fini : ce qui bouge avec lui (les ailes du moulin) doit être prêt
  annoncer(n) { const f = FICHES[n]; if (f.vit?.avant) (this.la[n] ||= new Atelier(this.jeu, n, f)).vit ||= new f.vit(this.jeu); }
  // on n'y travaille ni pendant un chantier, ni quand il est ravagé
  ouvert(n) { const s = this.jeu.l.sites[n]; return !s.chantier && !s.abime && !this.jeu.vague?.toits?.reps[n]?.rangement; }
  casser(n, murs) { this.la[n]?.casser(murs); }
  de(qui) { return (this.roles[qui] || []).filter((x) => this.ouvert(x.n)).map((x) => x.nom); }
  // ce qui n'attend pas (presse, dans la fiche) : on y va dès que l'on a fini ce que l'on faisait
  presse(qui) { return (this.roles[qui] || []).filter((x) => FICHES[x.n].gestes[x.nom].presse && this.ouvert(x.n)).map((x) => x.nom); }
  plan(nom, p) { for (const [n, o] of Object.entries(this.la)) { const g = FICHES[n].gestes[nom]; if (g) { o.p = p; o.nom = nom; return this.ouvert(n) ? g.f(o, p, nom) : null; } } return null; }
  get lots() { return Object.values(this.la).map((o) => o.c); }
}
class Atelier {
  constructor(jeu, n, f) {
    Object.assign(this, { jeu, n, f, P: {}, m: jeu.metiers, sol: jeu.metiers.sol }); const moule = new Moule(7), L = (this.L = [...(f.modele.pieces?.(moule) || []), ...(f.abords?.(moule) || [])]); for (const q of L) (this.P[q.nom] ||= []).push(q.i);
    if (f.balai) { const i = moule.piece(); moule.barre([0, -0.26, 0], [0, 0.90, 0], 0.028, 0.028, CLAIR).tour([[0.03, 0.80], [0.062, 0.86], [0.075, 0.95], [0.135, 1.16], [0.02, 1.15]], [LIEN, PAILLE, PAILLE, [0.8, 0.66, 0.42]], { n: 10, mat: "chaume", ech: 2 }); this.P.balai_main = [i]; }
    const s = f.modele.SITE || jeu.l.sites[n]; let r = 3; for (const q of L) r = Math.max(r, Math.hypot(q.x - s.x, q.z - s.z) + 0.8); this.c = new Choses(jeu.m, jeu.l.im, moule, { x: s.x, z: s.z, r, loin: 34 }); this.par = Object.fromEntries(L.map((q) => [q.i, q])); this.vues = new Set();
  }
  place(q, { dx = 0, dy = 0, dz = 0, ry = 0, rx = 0, rz = 0 } = {}) { return mat4(q.x + dx, (q.y ?? this.sol(q.x, q.z) + q.h) + dy, q.z + dz, q.ry + ry, rx, rz); }
  poser() {
    const { ch } = this.jeu; for (const q of this.L) { const la = (!q.niveaux || q.niveaux.includes(this.niveau)) && !this.f.sans?.includes(q.nom); if (la && !this.vues.has(q.i)) { this.vues.add(q.i); if (!q.cache) this.c.mettre(q.i, this.place(q)); } else if (!la) { this.vues.delete(q.i); this.c.cacher(q.i); } }
    if (this.f.balai && !this.c.vus[this.P.balai_main[0]] && !this.prisBalai) this.c.mettre(this.P.balai_main[0], this.ouBalai());
    for (const b of this.clos || []) ch.bloquer(b, -1); this.clos = (this.f.clos?.(this.niveau) || []); for (const b of this.clos) ch.bloquer(b, 1);
  }
  montrer(...I) { for (const i of I) { const M = this.place(this.par[i]); if (this.brise?.has(i)) this.brise.set(i, M); else if (!this.c.vus[i]) this.c.mettre(i, M); } }
  // le bâtiment tombe : ce qui était posé dessus disparaît avec lui ; ce qui est par terre reste. murs : ses triangles, et s'ils tombent (degats.mjs). Sans murs : tout revient
  casser(murs) {
    const { c } = this; if (this.brise) for (const [i, M] of this.brise) if (M && !c.vus[i]) c.mettre(i, M); this.brise = null; if (!murs) return; const B = this.brise = new Map(), L_ = this.L.filter((q) => c.vus[q.i]).map((q) => ({ i: q.i, b: c.boite(q.i), en: 0 })).filter(({ b }) => b.min.y - this.sol((b.min.x + b.max.x) / 2, (b.min.z + b.max.z) / 2) > 0.12);
    for (const o of L_) { const b = o.b.clone().expandByScalar(0.05); let part = 0, tient = 0; for (const m of murs) if (m.intersectsBox(b)) m.tombe ? part++ : tient++; o.part = part > tient; o.seul = !part && !tient; }
    // ce qui est posé sur un objet qui disparaît disparaît aussi
    for (let k = 0; k < 3; k++) for (const o of L_) if (o.seul && !o.part) o.part = L_.some((q) => q.part && q.b.clone().expandByScalar(0.05).intersectsBox(o.b)); for (const o of L_) if (o.part) { B.set(o.i, c.ou[o.i].clone()); c.cacher(o.i); }
  }
  placer(nom, o) { for (const i of this.P[nom]) this.c.mettre(i, this.place(this.par[i], o)); }
  anime(d, f) { this.m.pousse.push({ t: 0, d, f }); }
  // quand personne ne regarde, et que personne n'est là ni en route pour y travailler ; sinon on attend encore
  plusTard(x, z, r, f) { if (this.attend) return; this.attend = 1; const q = { x, z, r, f: () => { if (this.jeu.h.tous.some((p) => this.vient(p, x, z, r + 0.6))) return this.m.perdus.push({ ...q }); this.attend = 0; f(); } }; this.m.perdus.push(q); }
  vient(p, x, z, r) { const la = (a) => Array.isArray(a) && Math.hypot(a[0] - x, a[1] - z) < r; return !p.absent && (la([p.x, p.z]) || [p.e, ...(p.file || [])].some((e) => e && (la(e.aller) || la(e.place)))); }
  son(n, p, o) { this.m.son(n, p, o); } souffler(x, y, z, o) { this.jeu.pou.souffler(x, y, z, o); }
  // un point devant la personne : à sa gauche, en haut, devant
  devant(p, a, y, d) { const g = gau(p.cap, a), v = dev(p.cap, d); return new V3(p.x + g.x + v.x, p.y + y, p.z + g.z + v.z); }
  // l'outil est dans sa main d'habitude (outils-gens.mjs). via : un point par où passer. tient : l'outil du début, quand le geste en change en route. contacts : { k : le tour du geste (ou s : l'instant, en secondes), tour : à quel tour du geste, d : la durée du regard, mesure : l'écart entre l'outil et ce qu'il touche, fait : ce qui change }
  geste(nom, { lieu = nom, contacts = [], tours = 1, dit = nom, outil = "soi", tient, via, ...plus } = {}) {
    const a = this.f.gestes[this.nom]?.place?.(this.niveau) || this.f.modele.LIEUX[lieu], E = this.etage(this.nom || nom), la = E && this.p.etage === E; return [...(la ? [] : E ? [{ aller: E.bas, dit: "marche" }, ...this.jeu.vie.monter(E)] : []), ...(via ? [{ aller: via, dit: "marche" }] : []), ...(E ? [] : [{ aller: [a.x, a.z], dit: "marche" }]), { haut: E && 1, faire: nom, outil, cap: a.cap, tours, dit, place: [a.x, a.z], touches: [...(tient ? [{ k: 0.004, avant: 0.01, apres: 0.01, fait: (p) => this.tenir(p, tient) }] : []), ...contacts.map(({ s, tour = 0, k = s / this.jeu.h.duree(this.p, nom) + tour, d = 0.2, mesure, fait, cible, sansSuite }) => ({ k, avant: d, apres: d, nom: dit, va: { cible: cible || ((p, v) => v.copy(this.devant(p, 0, 0.85, 0.55))), mesure: () => mesure(this.jeu.h.par[this.qui]) }, fait, preuve: sansSuite ? undefined : () => this.trace() }))], debut: (p) => { this.qui = p.nom; plus.debut?.(p); }, ...plus.etape }];
  }
  // par où l'on monte pour ce geste-là (etages, dans la fiche), au niveau où l'on est
  etage(nom) { const e = this.f.gestes[nom]?.etage, E = e && this.f.etages[e]; return E ? E[this.niveau] || E : null; }
  // l'objet que la personne tient, changé en plein geste : une pelle chargée devient une pelle vide
  tenir(p, nom) { const { outils } = this.jeu.h, k = p.tenus[0]?.noeud; if (!k || p.tenus[0].nom === nom) return; for (const q of p.tenus) outils.rendre(q); p.tenus = [outils.prendre(nom, k)]; p.tient = "en main " + nom; }
  // l'état de tout ce qui peut changer ici : un contact qui n'y change rien est un geste dans le vide
  trace() { let h = this.jeu.pou.i; for (let i = 0; i < this.c.n; i++) if (this.c.vus[i]) { const e = this.c.ou[i].elements; h += (i + 1) * (e[12] * 3 + e[13] * 5 + e[14] * 7 + e[0] + e[1]); } return h; }
  // des points tout le long de l'outil
  sommets(p, outil) { const o = p.tenus.find((q) => q.nom === outil)?.o, A = o?.geometry.attributes.position; if (!A) return []; o.updateMatrixWorld(true); const S = Array.from({ length: A.count }, (_, i) => new V3().fromBufferAttribute(A, i).applyMatrix4(o.matrixWorld)), I = o.geometry.index.array; for (let k = 0; k < I.length; k += 3) { const a = S[I[k]], b = S[I[k + 1]], l = Math.floor(a.distanceTo(b) / 0.03); for (let q = 1; q < l; q++) S.push(a.clone().lerp(b, q / l)); } return S; }
  ecart(p, outil, nom) { const S = this.sommets(p, outil); let d = 9; for (const i of this.P[nom]) if (this.c.vus[i]) for (const v of S) { if (d > 0.004) d = Math.min(d, this.c.distance(i, v)); } return d; }
  // les points de la main, doigts compris
  main(p, c) {
    const q = ((p.peaux ||= {})[c] ||= p.lods[0].pres.flatMap((o) => { const G = o.geometry.attributes, B = o.skeleton.bones.map((b) => /hand|thumb|index|middle|ring|pinky|finger/i.test(b.name) && new RegExp("[_.]" + c + "$", "i").test(b.name)), L = []; for (let i = 0; i < G.position.count; i++) { let w = 0; for (let k = 0; k < 4; k++) if (B[G.skinIndex.getComponent(i, k)]) w += G.skinWeight.getComponent(i, k); if (w > 0.6) L.push([o, i]); } return L; }));
    p.racine.updateMatrixWorld(true); for (const o of p.lods[0].pres) o.skeleton.update(); return q.map(([o, i]) => o.getVertexPosition(i, new V3()).applyMatrix4(o.matrixWorld));
  }
  ecartMain(p, c, nom) { let d = 9; for (const i of this.P[nom]) if (this.c.vus[i]) for (const v of this.main(p, c)) d = Math.min(d, this.c.distance(i, v)); return d; }
  ecartMainOutil(p, c, outil) { const S = this.sommets(p, outil); let d = 9; for (const v of this.main(p, c)) for (const w of S) d = Math.min(d, v.distanceTo(w)); return d; }
  ecartOutils(p, a, b) { const A = this.sommets(p, a), B = this.sommets(p, b), ta = boite(A), tb = boite(B); let d = 9; for (const v of B) d = Math.min(d, ta.distanceToPoint(v)); for (const v of A) d = Math.min(d, tb.distanceToPoint(v) > 0.05 ? 9 : Math.min(...B.map((w) => w.distanceTo(v)))); return d; }
  // la distance entre l'outil et le bâtiment lui-même
  ecartMur(p, outil) { const S = this.sommets(p, outil), o = this.jeu.l.sites[this.n].la, g = o.geometry, A = g.attributes.position, I = g.index.array, B = boite(S).expandByScalar(0.3), t = [new V3(), new V3(), new V3()], b = new T.Box3(); let d = 9; for (let k = 0; k < I.length; k += 3) { t.forEach((v, i) => v.fromBufferAttribute(A, I[k + i]).applyMatrix4(o.matrixWorld)); if (!b.setFromPoints(t).intersectsBox(B)) continue; for (const v of S) d = Math.min(d, ecart(v, ...t)); } return d; }
  // ------------------------------------------------------------------ balayer : le balai se prend, pousse ce qu'il touche, et se range
  ouBalai() { const { x, z, cap } = this.f.balai, g = gau(cap), a = dev(cap, -0.30); return cadre(x, this.sol(x, z) + 1.12, z, g, [a.x, -0.955, a.z]); }
  balayer(places, brins, dit) {
    const { c } = this, i = this.P.balai_main[0], b = this.f.balai, h = this.jeu.h, tenir = { sorte: "R", base: RETOURNE, R: [0, 0.10, 0] }, pres = [b.x - Math.sin(b.cap) * 0.62, b.z - Math.cos(b.cap) * 0.62], bout = (k) => new V3(0, k, 0).applyMatrix4(c.ou[i]), auSol = () => { const v = bout(1.16); return Math.abs(v.y - this.sol(v.x, v.z)); };
    const F = [{ aller: pres, dit: "marche" }, { faire: "ouvrage", tours: 1, vitesse: 1.1, pied: 0.5, cap: b.cap, dit, touches: [{ k: 0.35, nom: "balai", prend: { c, i, ...tenir, rentre: () => c.mettre(i, this.ouBalai()) } }] }]; let av = null;
    const pousser = () => { const v = bout(1.14), a = av || v.clone(), dx = v.x - a.x, dz = v.z - a.z, l = Math.hypot(dx, dz); av = v.clone(); if (l > 0.5 || l < 1e-4 || v.y > this.sol(v.x, v.z) + 0.10) return; for (const j of brins) { if (!c.vus[j]) continue; const e = c.ou[j].elements, ex = e[12] - v.x, ez = e[14] - v.z, d = Math.hypot(ex, ez); if (d > 0.26 || (ex * dx + ez * dz) / l < -0.12) continue; const k = 0.26 - d, X = e[12] + (dx / l) * (l * 0.9 + k * 0.3), Z = e[14] + (dz / l) * (l * 0.9 + k * 0.3), M = c.ou[j].clone(); M.elements[12] = X; M.elements[13] = this.sol(X, Z); M.elements[14] = Z; c.mettre(j, M); } };
    for (const { x, z, cap } of places) F.push({ aller: [x, z], dit }, { faire: "balayer", tours: 4, cap, dit, debut: () => { av = null; h.prises.changer(h.par[this.qui], i, { sorte: "manche", bout: -1, sol: [0, 1.16, 0], fondu: 0.4 }); }, pendant: pousser, touches: [1.6, 3.6].map((k) => ({ k, avant: 0.01, apres: 0.01, nom: dit, va: { c, i, ou: () => c.ou[i], mesure: auSol } })), fin: (q) => h.prises.changer(q, i, { ...tenir, fondu: 0.4 }) });
    F[0].debut = (p) => { this.qui = p.nom; }; F.push({ aller: pres, dit: "marche" }, { faire: "ouvrage", tours: 1, vitesse: 1.3, pied: 0.5, cap: b.cap, dit, touches: [{ k: 0.5, nom: "balai", pose: { c, i, R: [0, 0.10, 0], ou: () => this.ouBalai() } }] }); return F;
  }
}
const boite = (L) => new T.Box3().setFromPoints(L);
