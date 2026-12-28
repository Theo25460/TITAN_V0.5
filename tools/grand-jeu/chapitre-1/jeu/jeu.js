// Le chapitre : ce qui arrive, dans l'ordre. Chaque ligne se lit comme une indication de plateau.
import * as T from "../lib/three.js";
import { U, ronce } from "./lumiere.js";
import { options } from "./moteur.js";
import { Corps, POSES, poseMarche, attente, habiller } from "./gens.js";
import { Heron } from "./heron.js";
import { Objets } from "./objets.js";
import { Camera } from "./camera.js";
import { lireIci } from "./ici.js";
import { doux } from "./lieu.js";
import { T as DIT } from "./textes.js";
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), EAU = -1.25, borne = (v, a, b) => Math.max(a, Math.min(b, v));

// les gestes d'Isaure : la pose, et où vont ses mains (dans son repère : x à sa gauche, y en haut, z devant)
const A = POSES.assise, GESTES = {
  repos: { p: A },
  mains: { p: { ...A, spine: [20, 0, 0], chest: [14, 0, 0] }, L: [0.13, 0.62, 0.62], R: [-0.13, 0.60, 0.60] },
  raconte: { p: { ...A, spine: [11, -4, 0], chest: [9, -6, 0], hand_R: [-20, -70, 20] }, R: [-0.30, 0.86, 0.46], L: [0.12, 0.56, 0.36] },
  loin: { p: { ...A, spine: [6, 16, 0], chest: [4, 14, 0] }, L: [0.42, 1.18, 0.58], R: [-0.12, 0.54, 0.34] },
  fige: { p: { ...A, spine: [2, 10, 0], chest: [0, 8, 0], hand_R: [-60, 0, 0] }, R: [-0.26, 0.92, 0.50], L: [0.14, 0.54, 0.34] },
  paume: { p: { ...A, spine: [18, -8, 0], chest: [12, -8, 0], hand_R: [-10, -100, 0] }, R: [-0.06, 0.78, 0.58], L: [0.05, 0.62, 0.40] },
  remue: { p: { ...A, spine: [30, 12, 0], chest: [16, 8, 0] }, L: [0.36, 0.40, 0.62], R: [-0.14, 0.54, 0.36] },
  bol: { p: { ...A, spine: [16, 0, 0] }, L: [0.07, 0.68, 0.36], R: [-0.07, 0.68, 0.36] },
};
const GENOU = { bassin: [0, -0.50, 0.02], hips: [8, 0, 0], spine: [22, 0, 0], chest: [18, 0, 0], head: [-14, 0, 0], thigh_L: [-98, 6, 0], shin_L: [104, 0, 0], thigh_R: [-24, -6, 0], shin_R: [112, 0, 0], foot_R: [40, 0, 0], upper_arm_L: [-30, 0, 8], upper_arm_R: [-26, 0, -8], forearm_L: [-40, 0, 0], forearm_R: [-46, 0, 0] };

export class Jeu {
  constructor(moteur, lieu, feu, heure, sons, ui) {
    Object.assign(this, { m: moteur, l: lieu, f: feu, h: heure, s: sons, ui }); this.t = 0; this.attentes = []; this.saute = false; this.libre = false; this.manette = { x: 0, y: 0 }; this.etape = "";
    this.ici = lireIci(lieu.d); this.o = new Objets(moteur, lieu, this.ici); this.b = new Heron(moteur, lieu, this.ici, sons); this.cam = new Camera(moteur, lieu); this.vie = U.uVie.value; this.vieV = this.vie.map(() => null);
    this.b.surDepart = (p, d) => { const avant = 2.62 - d * 0.74; this.s.jouer(p.distanceTo(this.m.camera.position) > 22 ? "pas_geant_loin" : "pas_geant", { g: 1.1, ou: p, portee: 26, retard: Math.max(0, -avant), debut: Math.max(0, avant) }); };
    this.b.surPas = (p) => { this.cam.secousse = Math.max(this.cam.secousse, 0.9 * Math.exp(-p.distanceTo(this.m.camera.position) / 12)); };
    this.b.surSort = (p) => this.s.jouer("pas_eau_1", { g: 0.7, ou: p, portee: 20, vitesse: 0.6 });
    sons.ou = (p) => { const c = this.m.camera, v = V().copy(p).sub(c.position), d = v.length(); v.applyQuaternion(c.quaternion.clone().invert()); return { d, x: borne(v.x / Math.max(d, 0.5), -1, 1) }; };
    moteur.boucles.push((dt) => this.avance(dt));
  }
  // ---- les personnages
  async distribuer(charger) {
    const faire = async (f, opt, x, z, cap) => { const ici = new T.Vector4(1, 1, 1, 1); let c = null; try { const g = await charger(f); if (g) { habiller(g.scene, ici); c = new Corps(g.scene, g.animations, { hauteur: opt.hauteur }); } } catch (e) { console.warn(f, e.message); } if (!c) { c = new Corps(attente(ici, opt)); c.attente = true; } c.lumiere = ici; c.racine.position.set(x, this.l.pied(x, z), z); c.racine.rotation.y = cap; this.m.scene.add(c.racine); this.ici(x, z, ici); return c; };
    const I = (this.i = await faire("donnees/isaure.glb", { hauteur: 1.62 }, -1.10, -0.83, 0.93)), J = (this.c = await faire("donnees/joueur.glb", { femme: false, hauteur: 1.74 }, 1.35, 0.5, -1.9));
    this.j = { pos: J.racine.position, y: 0, cap: -1.9, allure: 0, v: 0, ph: 0, corps: J, pose: null, porte: 0 }; this.j.y = J.racine.position.y; this.geste("bol", 0); J.prendre(POSES.assise, 0); this.o.bol.visible = true; this.iMode = "assise"; I.vitesse = 4.2;
    this.o.lanterne.visible = false; return this;
  }
  geste(n, vite) {
    const g = GESTES[n], i = this.i, c = "assise_" + ({ mains: "repos", bol: "repos", loin: "montre" }[n] || n); this.gesteN = n; i.prendre(g.p, vite); this.gI = g;
    this.gClip = !!i.clips[c]; if (this.gClip) { i.jouer(c, { une: /montre|fige|paume/.test(c), fondu: vite === 0 ? 0.01 : 0.5 }); if (vite === 0) i.poidsClip = 1; } else i.lacher();
  }
  mainI(s, q) { return V(...q).multiplyScalar(this.i.haut / 1.65).applyAxisAngle(V(0, 1, 0), this.i.racine.rotation.y).add(this.i.racine.position); }
  tete() { return this.i.point("eye_L").lerp(this.i.point("eye_R"), 0.5); }
  // un plan autour de son visage : angle depuis son regard, hauteur, distance, focale
  pres(feu = 1, lune = 1) { U.uPres.value.set(feu, lune); }
  mains() { return this.i.point("hand_L").lerp(this.i.point("hand_R"), 0.5); }
  visage(angle, haut, d, f, dy = 0) { const p = this.tete(), T0 = (this.teteL ||= p.clone()); T0.copy(p); const q = typeof this.i.vise === "function" ? this.i.vise() : this.i.vise, c = (q ? Math.atan2(q.x - p.x, q.z - p.z) : this.i.racine.rotation.y) + angle; return [() => V(T0.x + Math.sin(c) * d, T0.y + haut, T0.z + Math.cos(c) * d), () => V(T0.x, T0.y + dy, T0.z), f]; }

  // ---- le temps
  attends(s) { return this.saute ? Promise.resolve() : new Promise((ok) => this.attentes.push({ fin: this.t + s, ok, saut: true })); }
  jusqua(f) { return new Promise((ok) => this.attentes.push({ f, ok })); }
  async dit(l, { s = 0, quand = 0.25 } = {}) {
    if (quand) await this.attends(quand); if (this.saute) return; const n = (this.nDit = (this.nDit || 0) + 1), fin = this.t + (s || 1.35 + l.length * 0.052); this.ui.sousTitre(l); this.i.parle = 1; this.touche = false; this.finParole = this.t + (fin - this.t) * 0.8;
    await new Promise((ok) => this.attentes.push({ f: () => { if (this.t > this.finParole) this.i.parle = 0; return this.t > fin || this.touche; }, ok, saut: true })); this.touche = false; if (n === this.nDit) { this.i.parle = 0; this.ui.sousTitre(""); }
  }
  async couper(s = 0.5) { this.ui.voile(1, s); await this.attends(s); }
  ouvrir(s = 0.8) { this.ui.voile(0, s); }
  sauter() { if (this.sautable) { this.saute = true; for (const a of this.attentes.filter((a) => a.saut)) a.ok(); this.attentes = this.attentes.filter((a) => !a.saut && !a.plus); } }
  // une chose à faire : un anneau posé dessus, un mot, et c'est tout
  geste1({ ou, mot, tenir = 0, pres = 1.9, pendant = null, meme = false }) { return new Promise((ok) => { this.action = { ou, mot, tenir, pres, pendant, k: 0, ok, meme }; }); }
  vers(i, x, z, r, f = 1, s = 3) { const v = this.vie[i]; if (v.w === 0) { v.set(x, z, 0.01, f); } this.vieV[i] = { x, z, r, f, s, r0: v.z, f0: v.w, t: 0 }; v.x = x; v.y = z; }

  avance(dt) {
    this.t += dt; const t = this.t, j = this.j; if (!j) return;
    for (let k = 0; k < 6; k++) if (this.vieV[k]) { const v = this.vieV[k]; v.t += dt; const q = doux(v.t / v.s, 0, 1); this.vie[k].z = v.r0 + (v.r - v.r0) * q; this.vie[k].w = v.f0 + (v.f - v.f0) * Math.min(1, v.t / v.s * 2); if (v.t >= v.s) this.vieV[k] = null; }
    this.marcher(dt); this.jouerIsaure(dt); if (this.manette.x || this.manette.y) { if ((this.aMarche = (this.aMarche || 0) + dt) > 0.6 && this.ui.aider) this.ui.aide(false); } this.i.avance(dt); U.uTeteP.value.copy(this.tete()).y += 0.03; if (this.teteL) this.teteL.lerp(this.tete(), Math.min(1, dt * 3.2)); j.corps.avance(dt); this.tenir(); this.agir(dt); this.cam.avance(dt);
    for (const a of [...this.attentes]) if (a.fin !== undefined ? t >= a.fin : a.f(dt)) { this.attentes.splice(this.attentes.indexOf(a), 1); a.ok(); }
    for (const f of this.durees || []) f(dt); U.uPied.value.set(j.pos.x, j.y, j.pos.z);
    this.grenouilles(dt);
  }
  pendant(f) { (this.durees ||= []).push(f); return () => (this.durees = this.durees.filter((x) => x !== f)); }

  // ---- celui que l'on dirige
  marcher(dt) {
    const j = this.j, c = j.corps; let vx = 0, vz = 0, m = 0; if (this.libre) { const s = this.manette, l = Math.min(1, Math.hypot(s.x, s.y)); if (l > 0.12) { const a = this.cam.lacet + Math.PI + Math.atan2(-s.x, -s.y); m = l; vx = Math.sin(a); vz = Math.cos(a); } }
    const vise = m ? (m < 0.75 ? 1.25 + m * 0.7 : 1.75 + (m - 0.75) * 5.2) * (j.porte ? 0.72 : 1) : 0; j.v += (vise - j.v) * Math.min(1, dt * (vise > j.v ? 5 : 8)); if (m) { const d = Math.atan2(vx, vz); let e = Math.atan2(Math.sin(d - j.cap), Math.cos(d - j.cap)); j.cap += e * Math.min(1, dt * 9); j.vire = (j.vire || 0) + (e - (j.vire || 0)) * Math.min(1, dt * 6); }
    if (j.v > 0.05 && this.libre) { const x0 = j.pos.x, z0 = j.pos.z, p = { x: x0, z: z0 }; this.l.marcher(p, Math.sin(j.cap) * j.v * dt, Math.cos(j.cap) * j.v * dt); const r = Math.hypot(p.x - x0, p.z - z0) / dt; j.pos.x = p.x; j.pos.z = p.z; j.v = Math.min(j.v, r + 0.6); }
    const y = this.l.pied(j.pos.x, j.pos.z); j.y += (y - j.y) * Math.min(1, dt * 12); j.pos.y = j.y; j.allure = borne(j.v / 1.6, 0, 1); c.racine.rotation.y = j.cap; this.ici(j.pos.x, j.pos.z, c.lumiere, Math.min(1, dt * 5));
    const ph0 = j.ph; j.ph += dt * (j.v > 0.05 ? (2 * Math.PI * j.v) / (1.25 + 0.42 * j.v) : 0); if (j.v > 0.3 && Math.floor(ph0 / Math.PI) !== Math.floor(j.ph / Math.PI)) { const sol = this.l.surPonton(j.pos.x, j.pos.z) && this.l.sol(j.pos.x, j.pos.z) < this.l.d.ponton.y - 0.1 ? "bois" : this.l.sol(j.pos.x, j.pos.z) < EAU + 0.05 ? "eau" : "terre"; this.s.pas(sol); if (sol === "eau") this.l.rond(j.pos.x, j.pos.z, 0.35); }
    if (!this.libre && !j.pose) return; if (j.pose) { c.prendre(j.pose); c.vitesse = 5; return; }
    if (j.v > 0.15) { const p = poseMarche(j.ph, borne(j.v / 1.5, 0, 1), borne((j.v - 1.9) / 1.2, 0, 1)); if (!c.clips.marche || !c.jouer(j.v > 2.2 ? "course" : "marche", { vitesse: j.v / (j.v > 2.2 ? 2.9 : 1.35) })) c.prendre(p); c.vitesse = 16; }
    else { if (!c.clips.repos || !c.jouer("repos")) c.prendre(POSES.debout); c.vitesse = 7; }
  }
  // ce que l'on a dans les mains
  tenir() {
    const o = this.o, j = this.j, q = new T.Quaternion(); if (o.lanterne.visible) { const m = j.corps.point("prise_R"); if (!j.corps.os.prise_R) j.corps.point("hand_R", m); o.lanterne.position.copy(m).add(V(0, -0.27, 0)); o.lanterne.position.addScaledVector(V(Math.sin(j.cap), 0, Math.cos(j.cap)), 0.03); o.lanterne.rotation.set(Math.sin(j.ph) * 0.12 * j.allure, j.cap, Math.sin(this.t * 1.3) * 0.03); }
    if (o.bol.visible) { const a = this.i.point("hand_L").lerp(this.i.point("hand_R"), 0.5); o.bol.position.copy(a).add(V(0, 0.0, 0)).addScaledVector(V(Math.sin(this.i.racine.rotation.y), 0, Math.cos(this.i.racine.rotation.y)), 0.06); }
    if (j.porte) { const r = V(Math.sin(j.cap), 0, Math.cos(j.cap)), g = V(r.z, 0, -r.x), a = j.corps.point("upper_arm_L").addScaledVector(g, 0.02).addScaledVector(r, 0.10).add(V(0, 0.09, 0)); o.planches.forEach((p, i) => { p.position.copy(a).addScaledVector(g, (i % 2) * 0.03).addScaledVector(r, ((i * 3) % 4) * 0.035).add(V(0, i * 0.034, 0)); p.rotation.set(0, j.cap - Math.PI / 2 + ((i * 5) % 3 - 1) * 0.025, 0.06, "YXZ"); }); this.ici(j.pos.x, j.pos.z, o.vPl); j.corps.mainVers("L", a.clone().addScaledVector(r, 0.30).addScaledVector(g, 0.12).add(V(0, 0.03, 0))); }
  }
  jouerIsaure(dt) {
    const i = this.i, g = this.gI, r = i.racine; if (this.iMode === "assise") { for (const s of ["L", "R"]) i.mainVers(s, g[s] && !this.gClip ? this.mainI(s, g[s].map((x, k) => x + (this.gesteN === "remue" && s === "L" ? [Math.sin(this.t * 2.4) * 0.05, 0, Math.cos(this.t * 2.4) * 0.05][k] : Math.sin(this.t * (0.7 + k * 0.2) + (s === "L" ? 0 : 2)) * 0.012 + (i.parle && this.gesteN === "raconte" && s === "R" ? Math.sin(this.t * 2.1 + k) * 0.03 : 0)))) : null); }
    else if (this.iVa) { const p = r.position, d = V(this.iVa.x - p.x, 0, this.iVa.z - p.z), l = d.length(); if (l > 0.12) { const c = Math.atan2(d.x, d.z); r.rotation.y += Math.atan2(Math.sin(c - r.rotation.y), Math.cos(c - r.rotation.y)) * Math.min(1, dt * 5); const v = Math.min(this.iV || 1.4, l * 2); p.x += (d.x / l) * v * dt; p.z += (d.z / l) * v * dt; p.y = this.l.pied(p.x, p.z); this.iPh = (this.iPh || 0) + dt * (2 * Math.PI * v) / (1.2 + 0.4 * v); if (!i.clips.marche || !i.jouer("marche", { vitesse: v / 1.35 })) i.prendre(poseMarche(this.iPh, borne(v / 1.5, 0, 1), borne((v - 1.9) / 1.2, 0, 1))); i.vitesse = 14; } else { this.iVa = null; } } else { if (!i.clips.debout_repos || !i.jouer("debout_repos")) i.prendre(this.iPose || POSES.debout); i.vitesse = 6; if (this.iCap !== undefined) r.rotation.y += Math.atan2(Math.sin(this.iCap - r.rotation.y), Math.cos(this.iCap - r.rotation.y)) * Math.min(1, dt * 3.5); }
    this.ici(r.position.x, r.position.z, i.lumiere, Math.min(1, dt * 4)); if (this.libre && this.regardLibre !== false) { const d = this.j.pos.distanceTo(r.position); i.vise = d < 7 ? () => this.j.corps.point("head") : this.b.g.visible ? () => this.b.corps.position : () => U.uFeu.value; }
  }
  leverIsaure() { this.iMode = "debout"; this.i.mainVers("L", null); this.i.mainVers("R", null); this.i.vitesse = 3; const p = this.i.racine.position; this.i.racine.position.set(p.x + 0.28, p.y, p.z + 0.22); }

  // ---- l'anneau d'action
  agir(dt) {
    const a = this.action; if (!a) { this.ui.anneau(null); return; } const p = typeof a.ou === "function" ? a.ou() : a.ou, d = a.meme ? 0 : Math.hypot(p.x - this.j.pos.x, p.z - this.j.pos.z); const pres = d < a.pres, e = V().copy(p).project(this.m.camera), vu = e.z < 1 && Math.abs(e.x) < 1.15 && Math.abs(e.y) < 1.1;
    if (pres && a.presse) { a.k = Math.min(1, a.k + (a.tenir ? dt / a.tenir : 1)); a.pendant?.(a.k, dt, true); } else if (a.tenir) { a.k = Math.max(0, a.k - dt * 0.35); a.pendant?.(a.k, dt, false); }
    this.ui.anneau(vu ? { x: e.x, y: e.y, k: a.k, mot: a.mot, pres, loin: d } : null); if (a.k >= 1) { this.action = null; this.ui.anneau(null); a.ok(); }
  }
  presse(oui) { if (this.action) this.action.presse = oui; }
  toucher() { this.touche = true; }

  // les grenouilles : on les entend de loin, elles plongent quand on approche
  grenouilles(dt) { if (!this.chant) return; this.plouf = (this.plouf || 0) - dt; const j = this.j.pos, eau = this.l.sol(j.x, j.z + 1.4) < EAU; if (eau && this.j.v > 1 && this.plouf < 0 && !this.l.surPonton(j.x, j.z)) { this.plouf = 1.6 + Math.random() * 2; const x = j.x + (Math.random() - 0.5) * 3, z = j.z + 2 + Math.random() * 1.6; this.l.rond(x, z, 0.6); this.s.jouer("pas_eau_2", { g: 0.5, ou: V(x, EAU, z), vitesse: 1.5 }); } }

  titre() { U.uVieG.value = 0.42; this.f.force = this.f.vise = 0; this.j.corps.racine.visible = false; this.geste("bol"); this.i.vise = V(0.1, 0.2, 0.1); }
  rester() { this.h.vise = 2; this.j.corps.racine.visible = true; this.j.pose = null; this.j.pos.set(1.4, 0, 1.4); this.j.cap = -2.2; this.regardLibre = true; this.libre = true; this.cam.suivre(this.j, { fondu: 1.5, lacet: 0.9 }); }

  // ================================================================= LE CHAPITRE
  async jouer() {
    const de = +(options.aller || 0);
    if (de < 1) await this.ouverture(); else { this.preparer(); }
    if (de < 2) await this.leFeu(); else { this.f.vise = this.f.force = 1; this.vers(0, 0, -0.6, 5.2, 1, 0.1); }
    if (de < 3) await this.lePuits(); else { this.o.treuil.position.copy(this.o.treuilHaut.p); this.o.treuil.rotation.set(0, 0, 0); this.poserSeau(0.62); this.vers(1, 9.4, 3.4, 9, 1, 0.1); this.donnerLanterne(); this.elanRestant(1); }
    if (de < 4) await this.leLac(); if (de < 5) await this.laLaine(); await this.fin();
  }
  preparer() { this.libre = true; this.j.corps.racine.visible = true; this.sautable = false; this.ui.passer(false); this.ouvrir(0.1); U.uVieG.value = 0.10; this.h.poser(0); this.h.vise = 0; this.j.pos.set(1.7, 0, 1.0); this.j.cap = -2.2; this.o.bol.visible = false; this.geste("mains"); this.cam.suivre(this.j, { fondu: 0, lacet: 0.95 }); this.b.g.visible = false; this.i.vise = null; this.s.nappe("vent", 0.8); this.s.nappe("grillons", 0.6); }

  // ---- 1. Isaure raconte
  async ouverture() {
    const { cam, i, o, h, f, s, ui } = this, tete = () => this.tete(); this.sautable = true; ui.passer(true); this.libre = false; h.poser(0); f.vise = f.force = 0; U.uVieG.value = 0.42; this.j.corps.racine.visible = false; this.i.souffleF = 1;
    s.nappe("vent", 0.9, 1); s.nappe("grillons", 0.35, 2); s.nappe("feu", 0.35, 2);
    // la nuit, quatre murs, une braise
    cam.poser([[5.9, 3.1, 8.6], [-0.3, 1.5, -0.6], 50], [[4.4, 2.3, 6.6], [-0.5, 1.1, -0.6], 46], 7); this.ouvrir(1.6); s.jouer("motif_nuit", { g: 0.7, retard: 0.8 }); await this.attends(4.4);
    // de dos, une gamelle à la main
    this.geste("bol"); i.vise = V(0.1, 0.2, 0.1); cam.poser([[-2.15, 1.42, -1.72], [-0.3, 0.78, 0.6], 44], [[-1.95, 1.36, -1.80], [-0.2, 0.80, 0.8], 41], 6, { courbe: "net" }); await this.dit(DIT.isaure[0], { quand: 0.9 }); await this.attends(0.3);
    // de près : elle lève les yeux et raconte
    this.geste("raconte", 0); i.avance(0.02); o.bol.visible = false; f.rougeV = f.rouge = 0.42; this.pres(3.3, 0.75); const loin = V(3.2, 1.55, 5.2); i.vise = loin; cam.poser(this.visage(-0.62, -0.03, 0.98, 33, -0.08), this.visage(-0.48, -0.02, 0.86, 31, -0.06), 7, { courbe: "net" }); i.vise = V(0.4, 0.55, 0.4); this.i.visageV.triste = 0.35; setTimeout0(this, 0.9, () => (i.vise = loin));
    await this.dit(DIT.passeurs[0], { quand: 0.5 });
    // la file de lanternes monte vers la Cime, puis s'éteint
    this.geste("loin"); s.jouer("motif_laine", { g: 0.0 }); const cd = this.l.cime, mi = cd[14], tc = V(mi[0], mi[1], mi[2]); const pc = V(-1.6, 0.95, 5.4); this.o.uPa.uMonte.value = 0; this.o.uPa.uEteint.value = 0; const q1 = this.pendant((dt) => { const u = this.o.uPa; if (u.uMonte.value < 1.1) u.uMonte.value += dt * 0.42; else if (u.uEteint.value < 1.05 && this.cimeT > 3.6) { const e0 = Math.floor(u.uEteint.value * 30); u.uEteint.value += dt * 0.36; if (Math.floor(u.uEteint.value * 30) !== e0 && e0 % 3 === 0) s.jouer("lanterne", { g: 0.12, vitesse: 0.8 + Math.random() * 0.3 }); } this.cimeT = (this.cimeT || 0) + dt; });
    cam.poser([pc, pc.clone().addScaledVector(tc, 40).add(V(0, -3.4, 0)), 34], [pc.clone().add(V(0, 0.06, 0.1)), pc.clone().addScaledVector(tc, 40).add(V(0, 1.0, 0)), 25], 6.6); await this.dit(DIT.passeurs[1], { quand: 1.4 }); await this.attends(1.6); q1(); this.o.uPa.uEteint.value = 1.05;
    // les mains, la braise
    this.geste("mains", 0); f.rougeV = 0.5; i.vise = V(0.05, 0.1, 0.05); { i.avance(0.02); const m = this.mains(), c = i.racine.rotation.y - 0.75, d = V(Math.sin(c), 0, Math.cos(c)); cam.poser([m.clone().addScaledVector(d, 0.86).add(V(0, 0.20, 0)), m.clone().add(V(0, -0.05, 0)), 40], [m.clone().addScaledVector(d, 0.78).add(V(0, 0.24, 0)), m.clone().add(V(0, 0.02, 0)), 37], 5, { courbe: "net" }); } await this.dit(DIT.efface[0], { quand: 0.5 });
    // avant, il faisait jour : on voit la couleur s'en aller
    this.pres(); U.uVieG.value = 0; this.vers(5, 0, 6, 60, 1, 0.01); h.poser(3); f.force = f.vise = 0; this.i.racine.visible = false; cam.poser([[3.1, 0.75, 10.6], [0.6, 0.55, 2.2], 52], [[2.7, 0.85, 9.4], [0.3, 0.75, 0.4], 48], 6.5, { courbe: "net" }); s.jouer("efface", { g: 0.6, retard: 0.8 }); const q2 = this.pendant((dt) => { this.eff = (this.eff || 0) + dt; if (this.eff > 1.3) { const k = doux(this.eff, 1.3, 5.0); this.vie[5].z = 24 * (1 - k) + 0.01; this.vie[5].x = 0; this.vie[5].y = -3; h.poser(3 - 3 * doux(this.eff, 2.2, 5.6)); } }); await this.dit(DIT.efface[1], { quand: 0.7, s: 4.2 }); await this.attends(0.7); q2(); this.vie[5].w = 0; this.i.racine.visible = true; U.uVieG.value = 0.10; h.poser(0);
    // le silence. Quelque chose passe : on n'en voit que les pattes, et la brume garde le reste.
    s.nappe("grillons", 0, 0.4); s.nappe("vent", 0.25, 0.6); s.nappe("feu", 0.1, 0.4); const b = this.b; b.placer(7.2, 25.5, -Math.PI / 2 - 0.1); b.g.visible = true; b.aller(-16, 24, 3.0); b.regard.set(-8, 1, 14); b.oeil.set(-8, 1, 14); b.voile.set(-0.6, 1.6, 0.96); this.o.uBr.uF.value = 1.5; this.geste("fige", 0); f.rougeV = f.rouge = 0.1; i.vise = V(0.5, 2.0, 22); i.visageV.triste = 0; i.visageV.sourcils_haut = 0.6; i.souffleF = 0.15;
    cam.poser([[-1.75, 1.42, -2.0], [0.55, 1.35, 6], 46], [[-1.62, 1.44, -1.7], [0.2, 1.5, 8], 43], 6.5); await this.dit(DIT.bete[0], { quand: 1.3 }); await this.attends(0.5);
    // sa trace : l'eau qui bouge jusqu'aux joncs, et rien d'autre
    for (let k = 0; k < 3; k++) setTimeout0(this, k * 1.35, () => this.l.rond(1.2 - k * 0.6, 21.5, 1.7)); cam.poser([[-2.9, 0.42, 17.3], [1.0, -1.0, 23], 46], [[-2.8, 0.50, 17.6], [0.7, -0.9, 23], 43], 4.4, { courbe: "net" }); await this.attends(4.2);
    i.vise = V(1.6, 1.9, 9); f.rougeV = f.rouge = 0.42; this.pres(3.0, 0.85); cam.poser(this.visage(0.42, 0.0, 0.84, 30, -0.03), this.visage(0.32, 0.02, 0.74, 28, -0.02), 6, { courbe: "net" }); await this.dit(DIT.bete[1], { quand: 0.6 }); await this.attends(0.6);
    // elle se retourne enfin
    this.b.g.visible = false; this.o.uBr.uF.value = 1; i.souffleF = 1; s.nappe("grillons", 0.4, 3); s.nappe("vent", 0.8, 3); s.nappe("feu", 0.35, 2); this.geste("raconte"); f.rougeV = 0.35; i.visageV.sourcils_haut = 0.15; i.visageV.sourire = 0.35; { const p = V(1.05, 1.22, 0.75); i.vise = p; const t0 = this.tete(); cam.poser([p, V(t0.x, t0.y - 0.12, t0.z), 40], [p.clone().lerp(t0, 0.12), V(t0.x, t0.y - 0.07, t0.z), 37], 5, { courbe: "net" }); } await this.dit(DIT.atlas[0], { quand: 0.8 });
    // dans tes mains, la page, et son coin de couleur
    this.j.corps.racine.visible = true; this.j.pos.set(1.35, 0, 0.5); this.j.cap = -1.95; this.j.pose = POSES.assise; this.j.corps.prendre(POSES.assise, 0); o.atlas.visible = true; { const c = this.j.cap, d = V(Math.sin(c), 0, Math.cos(c)), p = V(1.35, this.j.y + 0.70, 0.5).addScaledVector(d, 0.36), g = V(d.z, 0, -d.x); o.atlas.position.copy(p); o.atlas.rotation.set(-1.02, c + Math.PI, 0, "YXZ"); this.j.corps.mainVers("L", p.clone().addScaledVector(g, 0.21).add(V(0, -0.02, 0))); this.j.corps.mainVers("R", p.clone().addScaledVector(g, -0.21).add(V(0, -0.02, 0))); cam.poser([p.clone().addScaledVector(d, -0.11).add(V(0, 0.42, 0)), p.clone().addScaledVector(d, 0.03), 54], [p.clone().addScaledVector(d, -0.12).addScaledVector(g, -0.15).add(V(0, 0.36, 0)), p.clone().addScaledVector(d, -0.03).addScaledVector(g, -0.17), 40], 5); this.j.corps.vise = p.clone().add(V(0, 0.1, 0)); } await this.dit(DIT.atlas[1], { quand: 1.2 }); await this.attends(0.4);
    // fin de la scène : quoi qu'il arrive, tout est en place
    o.atlas.visible = false; this.j.corps.mainVers("L", null); this.j.corps.mainVers("R", null); this.i.racine.visible = true; this.b.g.visible = false; this.vie[5].w = 0; this.vieV[5] = null; this.durees = []; o.uPa.uEteint.value = 1.05; U.uVieG.value = 0.10; h.poser(0); h.vise = 0; i.parle = 0; i.souffleF = 1; f.vise = f.rougeV = 0; this.pres(); o.uBr.uF.value = 1; ui.sousTitre(""); this.sautable = false; this.saute = false; ui.passer(false); s.nappe("grillons", 0.4); s.nappe("vent", 0.8); s.nappe("feu", 0.35);
  }

  // ---- 2. le feu
  async leFeu() {
    const { cam, i, f, s, j } = this; this.libre = false; j.pose = GENOU; j.corps.racine.visible = true; j.pos.set(0.86, 0, 0.62); j.cap = -2.2; j.corps.vise = V(0, 0.15, 0); this.geste("mains"); i.vise = V(0, 0.15, 0); this.o.bol.visible = false;
    cam.poser([[-1.72, 1.40, -1.80], [0.22, 0.42, 0.20], 46], [[-1.62, 1.30, -1.66], [0.22, 0.42, 0.20], 42], 9, { fondu: 0 }); const L0 = this.dit(DIT.feu[0], { quand: 0.6 });
    let bruit = 0; await this.geste1({ ou: V(0, 0.16, 0), mot: "Souffler", tenir: 2.6, meme: true, pendant: (k, dt, oui) => { f.souffle += ((oui ? 0.35 + k * 0.9 : 0) - f.souffle) * Math.min(1, dt * 5); f.vise = k * 0.25; if (oui && (bruit -= dt) < 0) { bruit = 1.5; s.jouer("souffle", { g: 0.9 }); } j.corps.visageV.bouche_ouverte = oui ? 0.5 : 0; } }); await L0;
    f.vise = 1; f.souffle = 0.9; s.jouer("embrase", { g: 1 }); s.nappe("feu", 1, 0.8); this.vers(0, 0, -0.6, 5.2, 1, 3.4); setTimeout0(this, 0.4, () => (f.souffle = 0)); this.ui.vibre(30);
    j.corps.vise = () => this.tete(); this.geste("raconte"); i.visageV.sourire = 0.55; cam.poser([[1.95, 1.02, 0.55], [-0.75, 0.82, -0.62], 44], [[2.30, 1.22, 0.95], [-0.7, 0.98, -0.75], 45], 6.5, { courbe: "part" }); await this.dit(DIT.feuApres[0], { quand: 1.6 });
    i.vise = V(1.5, 1.5, 9); i.visageV.sourire = 0.1; cam.poser(this.visage(-0.36, -0.03, 0.95, 33, -0.07), this.visage(-0.26, -0.02, 0.86, 31, -0.05), 5, { courbe: "net" }); await this.dit(DIT.feuApres[1], { quand: 0.5 }); await this.attends(0.3);
  }

  elanRestant(n) { this.o.elan.forEach((e, i) => { if (i < n) { if (!e.o.visible) { e.o.visible = true; e.p.copy(this.j.corps.point("chest")); } e.but = (t, k) => { const j = this.j, A = this.action; if (k === 0 && A && !A.meme) { const q = typeof A.ou === "function" ? A.ou() : A.ou, dx = q.x - j.pos.x, dz = q.z - j.pos.z, d = Math.hypot(dx, dz); if (d > 2.6) { const m = 1.9 + Math.sin(t * 1.6) * 0.45; return V(j.pos.x + dx / d * m, j.y + 1.05 + Math.sin(t * 2.3) * 0.12, j.pos.z + dz / d * m); } } const a = t * 0.9 + k * 1.571, r = 0.42; return V(j.pos.x + Math.cos(a) * r, j.y + 1.32 + Math.sin(t * 1.7 + k) * 0.10, j.pos.z + Math.sin(a) * r); }; e.force = 11; } }); this.reste = n; }
  donnerLanterne() { this.o.lanterne.visible = true; this.o.lantV = 1; }
  poserSeau(y) { const s = this.o.seau; s.rotation.set(0, 0.3, 0); s.position.set(9.4, y - 0.27, 3.4); this.o.corde.visible = true; const h = 1.08 - y; this.o.corde.scale.y = Math.max(0.05, h); this.o.corde.position.set(9.4, 1.08 - h / 2, 3.4); }

  // ---- 3. le puits
  async lePuits() {
    const { cam, i, f, s, j, o } = this; j.pose = null; j.corps.vise = () => this.tete(); this.geste("paume"); i.vise = () => j.corps.point("head"); j.corps.prendre(POSES.debout);
    j.pos.set(1.15, 0, 1.0); j.cap = -2.3; cam.poser([[0.75, 1.15, 1.05], [-0.95, 0.92, -0.62], 42], [[0.6, 1.12, 0.9], [-0.9, 0.9, -0.55], 38], 6, { courbe: "net" }); await this.dit(DIT.puits[0], { quand: 0.4 });
    // l'Élan dans sa paume
    const m = this.mainI("R", [-0.06, 0.84, 0.58]); o.elan.forEach((e, k) => { e.o.visible = true; e.vie = -k * 0.25; e.p.copy(m); e.v.set(0, 0, 0); e.force = 16; e.but = (t) => V(m.x + Math.cos(t * 1.3 + k * 1.571) * 0.055, m.y + 0.05 + 0.02 * k + Math.sin(t * 2 + k) * 0.012, m.z + Math.sin(t * 1.3 + k * 1.571) * 0.055); }); s.jouer("piece", { g: 0.7 }); i.vise = m; cam.poser([V(m.x + 0.52, m.y + 0.24, m.z + 0.30), V(m.x - 0.06, m.y + 0.06, m.z - 0.05), 40], [V(m.x + 0.46, m.y + 0.2, m.z + 0.28), V(m.x - 0.06, m.y + 0.09, m.z - 0.05), 37], 5, { courbe: "net" }); await this.dit(DIT.puits[1], { quand: 0.7 });
    i.vise = () => j.corps.point("head"); this.elanRestant(4); s.jouer("lanterne", { g: 0.5 }); this.donnerLanterne(); o.lant = 0; await this.attends(0.25);
    // à toi
    this.libre = true; this.geste("mains"); j.corps.vise = null; cam.suivre(j, { fondu: 1.7, lacet: Math.atan2(j.pos.x - 9.4, j.pos.z - 3.4) }); s.nappe("grillons", 0.7); o.uLu.uI.value = 0.5; this.ui.aide(true); this.etape = "puits";
    const pl = this.jusqua(() => Math.hypot(j.pos.x - 9.4, j.pos.z - 3.4) < 3.0).then(async () => { if (this.etape === "puits") await this.dit(DIT.plume[0], { quand: 0 }); }); await this.geste1({ ou: V(9.4, 1.0, 3.4), mot: "Relever", tenir: 1.1, pres: 2.4 });
    // trois lueurs entrent dans la pierre, le treuil se remet en place
    this.etape = "puits2"; this.libre = false; j.v = 0; j.corps.vise = V(9.4, 1.1, 3.4); s.jouer("puits", { g: 1 }); cam.poser([cam.P.clone(), V(9.4, 1.05, 3.4), 50], [V(11.7, 1.75, 6.6), V(9.35, 0.95, 3.4), 46], 5, { fondu: 0.4 });
    for (let k = 1; k < 4; k++) { const e = o.elan[k]; e.force = 26; e.but = V(9.4 + (k - 2) * 0.5, 0.95, 3.4); setTimeout0(this, 0.7 + k * 0.12, () => (e.fin = 0)); setTimeout0(this, 1.4, () => { e.o.visible = false; e.fin = 1; }); } this.reste = 1;
    { const T0 = o.treuil, a = T0.position.clone(), qa = T0.quaternion.clone(), qb = new T.Quaternion(), S = o.seau, sa = S.position.clone(), sq = S.quaternion.clone(), pp = o.plume.position.clone(); let k = 0; const q = this.pendant((dt) => { k = Math.min(1, k + dt / 2.6); const u = doux(k, 0.12, 0.75); T0.position.lerpVectors(a, o.treuilHaut.p, u).add(V(0, Math.sin(u * Math.PI) * 0.75, 0)); T0.quaternion.slerpQuaternions(qa, qb, doux(k, 0.1, 0.8)); const w = doux(k, 0.35, 0.95); S.position.lerpVectors(sa, V(9.4, 0.85, 3.4), w).add(V(0, Math.sin(w * Math.PI) * 0.8, 0)); S.quaternion.slerpQuaternions(sq, qb, w); o.plume.position.set(pp.x + doux(k, 0, 0.5) * 1.35, pp.y - doux(k, 0.1, 0.6) * 0.93, pp.z + doux(k, 0, 0.5) * 1.0); }); await this.attends(2.8); q(); this.poserSeau(0.98); }
    s.jouer("ramasse"); this.cam.secousse = 0.25;
    // tourner la manivelle : le seau descend, l'eau, le seau remonte
    const cote = V(10.95, 0, 3.95); j.pos.set(cote.x, 0, cote.z); j.cap = -2.05; j.corps.vise = V(9.4, 0.7, 3.4); cam.poser([V(12.0, 1.9, 5.5), V(9.9, 0.95, 3.5), 46], [V(11.2, 1.75, 5.4), V(9.6, 0.75, 3.4), 45], 12, { fondu: 1.2 }); let tour = 0, son = 0, bas = false; const eau = -0.9;
    this.manivelle = this.pendant(() => { const a = o.treuil.rotation.x, p = V(9.4 + 1.34, 1.18 + 0.35 * Math.cos(a), 3.4 + 0.35 * Math.sin(a)); j.corps.mainVers("R", p); j.corps.mainVers("L", p.clone().add(V(-0.12, 0, 0))); }); j.pose = { ...POSES.debout, spine: [16, 0, 0], chest: [12, 0, 0] };
    await this.geste1({ ou: () => V(10.72, 1.18, 3.4), mot: "Tourner", tenir: 4.2, meme: true, pendant: (k, dt, oui) => { const y = k < 0.45 ? 0.98 + (eau - 0.98) * doux(k, 0, 0.45) : eau + (0.98 - eau) * doux(k, 0.5, 1); const v = oui ? 1 : 0; tour += dt * 5.2 * v * (k < 0.47 ? -1 : 1); o.treuil.rotation.x = tour; this.poserSeau(y); if (v && (son -= dt) < 0) { son = 1.1; s.jouer("manivelle", { g: 0.7 }); } if (!bas && k > 0.45) { bas = true; s.jouer("seau", { g: 1 }); o.eauSeau.visible = true; } } });
    this.manivelle(); j.corps.mainVers("L", null); j.corps.mainVers("R", null); j.pose = null; s.jouer("apaisement", { g: 0.55 }); this.vers(1, 9.4, 3.4, 10, 1, 4); this.vers(2, 4.5, 6.5, 9, 1, 5.5); this.chant = true; s.nappe("grenouilles", 0.9, 4); s.nappe("grillons", 0.8, 3); this.ui.vibre(20); cam.poser([V(11.2, 1.75, 5.4), V(9.6, 0.75, 3.4), 45], [V(12.9, 2.2, 5.2), V(5.5, 0.9, 2.2), 52], 6.5, { fondu: 0.6 }); await this.attends(1.4); i.vise = V(9.4, 1.1, 3.4); await this.dit(DIT.puitsApres[0], { quand: 0 }); await this.attends(1.2);
  }

  // ---- 4. le lac
  async leLac() {
    const { cam, i, s, j, o, b } = this; this.etape = "lac"; this.libre = true; j.corps.vise = null; if (cam.plan) cam.suivre(j, { fondu: 1.6, lacet: Math.atan2(j.pos.x + 2, j.pos.z - 10) }); await this.attends(3.2);
    // les grenouilles se taisent
    s.nappe("grenouilles", 0, 0.15); this.chant = false; s.nappe("grillons", 0, 0.5); s.nappe("vent", 0.35, 1); this.regardLibre = false; i.vise = V(0, 1, 22); await this.attends(1.8); this.leverIsaure(); this.iCap = 0.15; this.libre = false; j.v = 0; const p = i.racine.position; await this.attends(0.5);
    cam.poser([V(p.x + 0.75, 1.5, p.z + 1.7), V(p.x, 1.38, p.z), 40], [V(p.x + 0.65, 1.5, p.z + 1.45), V(p.x, 1.42, p.z), 36], 5, { courbe: "net" }); i.visageV.sourcils_haut = 0.6; i.visageV.sourire = 0; await this.dit(DIT.silence[0], { quand: 0.5 });
    b.placer(10.5, 33, -2.2); b.g.visible = true; b.regard.set(0, 1, 0); b.oeil.set(0, 1, 0); b.aller(2.5, 27, 3.1); b.voile.set(-0.4, 2.6, 0.90); this.o.uBr.uF.value = 1.45; cam.poser([() => V(1.8, 0.35, 15.2), () => V(b.p.x * 0.8 + 0.6, 0.5, 30), 42], [() => V(1.6, 0.45, 15.8), () => V(b.p.x * 0.8 + 0.6, 0.8, 30), 32], 8); await this.dit(DIT.silence[1], { quand: 1.8 }); await this.attends(1.4);
    i.vise = V(2.2, 2.4, 26); cam.poser(this.visage(0.42, 0, 0.98, 33, -0.05), this.visage(0.32, 0, 0.9, 31, -0.04), 9, { courbe: "net" }); await this.dit(DIT.lac[0], { quand: 0.4 }); i.vise = () => cam.P; await this.dit(DIT.lac[1], { quand: 0.3 });
    this.regardLibre = true; this.libre = true; this.iMode = "debout"; this.iVa = V(1.7, 0, 3.7); this.iV = 1.2; this.iCap = 0.1; cam.suivre(j, { fondu: 1.4, lacet: Math.atan2(j.pos.x + 3, j.pos.z - 15) }); this.bete();
    b.voile.set(0.2, 2.2, 0.94); // le trou du ponton : trois planches près de la barque
    let dit = false; const trou = this.jusqua(() => this.pontonFait || (this.l.surPonton(j.pos.x, j.pos.z) && j.pos.z > 21.4)).then(() => { if (!this.pontonFait && !j.porte && !dit) { dit = true; return this.dit(DIT.trou[0], { quand: 0 }); } });
    const pb = o.planchesBas; await this.geste1({ ou: V(pb.x, this.l.sol(pb.x, pb.z) + 0.45, pb.z), mot: "Porter", pres: 1.9 }); s.jouer("planche"); j.porte = 1; this.ui.vibre(15);
    await this.geste1({ ou: V(-3, EAU + 0.7, 23.5), mot: "Poser", pres: 2.6 }); j.porte = 0; j.corps.mainVers("L", null); this.pontonFait = true; this.l.troubouche = true; o.planches.forEach((q, k) => { const d = V(-3 + ((k * 7) % 3 - 1) * 0.04, EAU + 0.545, 22.86 + k * 0.262), a = q.position.clone(), r0 = q.rotation.y; let u = 0; const fin = this.pendant((dt) => { u = Math.min(1, u + dt / 0.5 - (u === 0 ? k * 0.0 : 0)); const e = doux(u, 0, 1); q.position.lerpVectors(a, d, e).add(V(0, Math.sin(e * Math.PI) * 0.4, 0)); q.rotation.set(0, r0 * (1 - e) + (k % 2 ? 0.03 : -0.02) * e, 0); if (u >= 1) fin(); }); setTimeout0(this, 0.12 + k * 0.11, () => s.jouer("planche", { g: 0.8, vitesse: 0.9 + k * 0.05 })); }); this.ici(-3, 23.5, o.vPl);
    // jusqu'au bout : la cloche
    await this.geste1({ ou: V(-2.44, EAU + 1.75, 30.3), mot: "Sonner", tenir: 0.8, pres: 1.7 }); this.arret = true; this.libre = false; j.v = 0; j.pos.set(-2.75, 0, 29.75); j.cap = 0.45; o.lantV = 0.9;
    // elle sonne ; il s'arrête, une patte en l'air
    b.grisV = 0; j.corps.vise = () => b.nez; { const c = V(-2.44, EAU + 1.8, 30.3); j.corps.mainVers("R", c); j.corps.mainVers("L", c.clone().add(V(0, -0.15, 0))); setTimeout0(this, 0.7, () => { j.corps.mainVers("R", null); j.corps.mainVers("L", null); }); } s.jouer("corde", { g: 0.8 }); setTimeout0(this, 0.25, () => { o.sonner(1); s.jouer("cloche", { g: 1.15 }); this.ui.vibre([40, 60, 40]); });
    b.placer(3.1, 30.6, -Math.PI / 2 - 0.1); b.aller(-3, 30.3, 2.6); b.pied = 1; b.regard.set(-2.75, 1, 29.75); b.g.visible = true; b.voile.set(0.9, 2.4, 0.97); cam.poser([V(-6.6, EAU + 0.85, 28.2), V(-1.6, EAU + 2.0, 30.3), 50], [V(-7.0, EAU + 0.70, 28.0), V(-1.4, EAU + 2.75, 30.3), 56], 5, { courbe: "part" }); setTimeout0(this, 0.9, () => (b.fige = true)); await this.attends(3.0); s.jouer("cloche", { g: 0.9 }); o.sonner(0.7); await this.attends(1.3);
    // la seule fois où on le voit de près : il se penche, un œil, puis la laine rouge
    b.nezV = () => V(-0.38, EAU + 2.35, 30.32); b.pencheV = 1; b.profil = 0.35; b.voile.set(1.6, 3.0, 0.97); this.vie[4].set(-0.6, 30.4, 3.4, 0); s.jouer("aile", { g: 0.4 }); cam.poser([V(-4.9, EAU + 1.75, 28.6), V(-1.9, EAU + 2.65, 30.1), 46], [V(-4.4, EAU + 1.80, 28.7), V(-1.8, EAU + 2.25, 30.1), 40], 4.6, { fondu: 1.2 }); await this.attends(4.2); cam.poser([V(-1.95, EAU + 2.05, 29.15), V(-0.46, EAU + 2.36, 30.32), 38], [V(-1.75, EAU + 2.12, 29.22), V(-0.43, EAU + 2.36, 30.32), 32], 4.6, { courbe: "net" }); await this.attends(1.0); { let k = 0; const fin = this.pendant((dt) => { k = Math.min(1, k + dt / 2.2); b.calme = k; this.vie[4].w = k; if (k >= 1) fin(); }); } s.jouer("motif_laine", { g: 0.9 }); await this.attends(2.4);
    const lp = b.lainePos; cam.poser([V(lp.x - 1.45, lp.y + 0.36, lp.z - 1.05), V(lp.x, lp.y + 0.14, lp.z), 36], [V(lp.x - 1.10, lp.y + 0.24, lp.z - 0.82), V(lp.x, lp.y, lp.z), 30], 4.4, { courbe: "net" }); await this.attends(3.8);
    // c'est l'heure : il repart, et le jour se lève
    b.pencheV = 0; b.profil = 0; b.fige = false; b.voile.set(0.2, 3.3, 0.9); this.o.uBr.uF.value = 1.5; b.regard.set(10, 2, 46); b.placer(1.2, 33.6, 0.45); b.aller(11, 60, 2.4); this.h.vise = 2; this.h.vite = 0.13; s.jouer("aube", { g: 0.9, retard: 0.8 }); this.o.uLu.uI.value = 0; cam.poser([V(-3.9, EAU + 1.5, 26.2), V(1.4, EAU + 3.2, 38), 55], [V(-4.3, EAU + 1.7, 25.2), V(2.6, EAU + 3.7, 40), 52], 11); await this.dit(DIT.cloche[0], { quand: 2.4 }); await this.attends(3.2);
  }
  // la bête et son œil : un rond de jour froid qui cherche. Immobile, on n'existe pas.
  bete() {
    const { b, j, s, o } = this; let phase = 0, vu = 0, cycle = 0, bec = 4; const poste = [V(4.4, 0, 27.5), V(3.0, 0, 23.6), V(3.8, 0, 30.5), V(2.6, 0, 26.5)]; let n = 0; b.aller(4.4, 27.5, 2.7); this.arret = false; b.regard.set(-3, 1, 27);
    const fin = this.pendant((dt) => {
      if (this.arret) { b.grisV = 0; fin(); return; } const pres = this.l.surPonton(j.pos.x, j.pos.z) && j.pos.z > 16.5; phase += dt; cycle += dt; if (b.loin() < 0.6 && b.pasT >= 1 && cycle > 6.5) { cycle = 0; n = (n + 1) % poste.length; b.aller(poste[n].x, poste[n].z, 2.7); }
      b.grisV = pres || j.pos.z > 13 ? 0.95 : 0.35; const L0 = this.l.d.ponton; const z = pres ? 24.2 + Math.sin(phase * 0.46) * 5.4 : 15 + Math.sin(phase * 0.35) * 5, x = -3 + Math.sin(phase * 0.93 + 1) * 0.7 + (pres ? 0 : Math.sin(phase * 0.27) * 6); b.regard.set(x, EAU + 0.5, z); b.rayon = 1.75;
      const d = Math.hypot(b.oeil.x - j.pos.x, b.oeil.z - j.pos.z), dedans = d < b.rayon * 0.92 && b.gris > 0.5; if (dedans && !this.prevenu) { this.prevenu = true; this.dit(DIT.immobile[0], { quand: 0 }); } vu = dedans && j.v > 0.35 ? vu + dt : Math.max(0, vu - dt * 0.7); o.lantV = dedans ? 0.35 : 1; this.ui.gris(borne(vu / 0.9, 0, 1) * 0.8 + (dedans ? 0.15 : 0)); if (dedans && !this.dedans) s.jouer("gris", { g: 0.5 }); this.dedans = dedans; if ((bec -= dt) < 0) { bec = 7 + Math.random() * 6; s.jouer("bec", { g: 0.35, ou: b.nez, portee: 22 }); }
      if (vu > 0.9 && !this.pris) { this.pris = true; vu = 0; this.perdre(); }
    });
  }
  // il t'a vu : tout devient gris, la lanterne s'éteint, on se réveille au bord. On ne perd rien.
  async perdre() { const { s, j, o, b } = this; this.libre = false; s.jouer("cri", { g: 0.8 }); o.lantV = 0; this.cam.secousse = 0.8; this.ui.gris(1); await this.attends(0.5); this.ui.voile(1, 0.5); await this.attends(1.1); const x = this.pontonFait ? -3 : j.porte ? -3 : -3; j.pos.set(x, 0, this.pontonFait ? 24.9 : 15.3); j.y = this.l.pied(j.pos.x, j.pos.z); j.cap = 0; this.cam.lacet = Math.PI; this.ui.gris(0); this.ui.voile(0, 0.9); o.lantV = 1; this.libre = true; await this.attends(1.2); this.pris = false; }

  // ---- 5. la laine
  async laLaine() {
    const { cam, i, s, j, o, b } = this; this.etape = "laine"; b.grisV = 0; this.h.vise = 2; if (this.h.h < 0.5) { this.h.poser(1.2); j.pos.set(-3, 0, 29.6); this.l.troubouche = true; this.pontonFait = true; } o.volee.visible = true; o.uOi.uDepart.value = U.uTemps.value + 1.5; s.nappe("oiseaux", 0.8, 5); s.nappe("vent", 0.7, 3); s.nappe("grenouilles", 0.35, 6); this.chant = true; o.lantV = 0; this.vers(3, -3, 20, 14, 1, 5); this.vers(4, 0, 32, 16, 1, 5); this.vers(5, -6, 6, 17, 1, 9); this.ui.gris(0); setTimeout0(this, 5, () => { U.uVieG.value = 0.55; });
    o.laine.position.set(-2.32, EAU + 0.57, 29.1); o.laine.visible = true; i.racine.position.set(-2.7, this.l.pied(-2.7, 14.4), 14.4); this.iMode = "debout"; this.iCap = 0.05; this.iVa = V(-3, 0, 17.2); this.iV = 1.1;
    this.libre = true; cam.suivre(j, { fondu: 2.2, lacet: 2.6 }); await this.geste1({ ou: V(-2.32, EAU + 0.62, 29.1), mot: "Ramasser", pres: 1.7 }); s.jouer("ramasse"); this.libre = false; j.v = 0; j.pose = GENOU; j.corps.mainVers("R", o.laine.position.clone()); o.elan[0].o.visible = false; cam.poser([V(-3.3, EAU + 1.15, 28.1), V(-2.4, EAU + 0.62, 29.1), 40], [V(-3.0, EAU + 1.05, 28.3), V(-2.36, EAU + 0.60, 29.08), 32], 3, { fondu: 0.7 }); await this.attends(1.6); j.corps.mainVers("R", null); j.pose = null; o.laine.visible = false; o.elan[0].o.visible = true; this.libre = true; cam.suivre(j, { fondu: 1.2, lacet: 0.1 });
    // la rapporter à Isaure
    await this.geste1({ ou: () => i.point("chest").add(V(0, 0.1, 0)), mot: "Montrer", pres: 2.0 }); this.libre = false; j.v = 0; { const p = i.racine.position; j.pos.set(p.x + 0.1, 0, p.z + 1.05); j.y = this.l.pied(j.pos.x, j.pos.z); j.cap = Math.PI; this.iCap = 0; const c = V(p.x, p.y + 1.10, p.z + 0.48); o.laine.visible = true; o.laine.scale.setScalar(0.72); o.laine.position.copy(c); i.mainVers("L", c.clone().add(V(0.07, -0.03, 0))); i.mainVers("R", c.clone().add(V(-0.07, -0.03, 0))); i.vise = c; this.regardLibre = false; j.corps.vise = c; cam.poser([V(p.x + 0.55, c.y + 0.38, c.z + 0.42), V(c.x, c.y, c.z), 34], [V(p.x + 0.42, c.y + 0.30, c.z + 0.36), V(c.x, c.y + 0.02, c.z), 29], 5, { courbe: "net" }); s.jouer("motif_laine", { g: 0.6 }); await this.dit(DIT.laine[0], { quand: 1.1 });
      i.visageV.triste = 0.4; i.visageV.sourire = 0; { const g = i.vise; i.vise = V(p.x + 0.1, p.y + 1.3, p.z + 4); cam.poser(this.visage(0.42, -0.04, 1.0, 33, -0.05), this.visage(0.30, -0.02, 0.86, 30, -0.03), 9, { courbe: "net" }); i.vise = g; } await this.dit(DIT.laine[1], { quand: 0.5 }); i.vise = () => j.corps.point("head"); i.visageV.sourcils_haut = 0.5; await this.dit(DIT.laine[2], { quand: 0.4 }); await this.attends(0.5); }
    // là-haut, une lanterne
    const mi = this.l.cime[16], tc = V(mi[0], mi[1], mi[2]), pc = i.racine.position.clone().add(V(0.35, 1.5, -1.5)); i.mainVers("L", null); i.mainVers("R", null); i.vise = pc.clone().addScaledVector(tc, 60); this.iCap = 0.05; o.laine.visible = false; j.cap = 0; j.corps.vise = pc.clone().addScaledVector(tc, 60); this.h.vite = 0.4; this.h.vise = 1.25; cam.poser([pc, pc.clone().addScaledVector(tc, 40).add(V(0, -5, 0)), 40], [pc.clone().add(V(0, 0.05, 0.2)), pc.clone().addScaledVector(tc, 40), 25], 6); { let k = 0; const fin = this.pendant((dt) => { k += dt; o.uPa.uDeux.value = doux(k, 2.2, 3.4); if (k > 4) fin(); }); } setTimeout0(this, 2.3, () => s.jouer("lanterne", { g: 0.7 })); await this.attends(3.8); await this.dit(DIT.cime[0], { quand: 0 }); await this.attends(1.0);
  }

  // ---- 6. le chemin du pont
  async fin() {
    const { cam, i, s, j, o } = this; this.etape = "fin"; this.libre = false; this.h.vise = 2; this.h.vite = 0.3; const e = o.elan[0]; e.o.visible = true; this.b.g.visible = false; const P = [V(-7, 0, 8.2), V(-12, 0, 6.4), V(-17, 0, 5.4), V(-22.5, 0, 5.2)]; P.forEach((p) => (p.y = this.l.sol(p.x, p.z) + 1.0)); e.p.set(-4.4, 0.6, 10.5); let k = 0; this.vers(2, -7, 8, 6, 1, 1.5); this.vers(1, -12, 6.4, 7, 1, 3.5); this.vers(0, -20, 5.3, 9, 1, 6); const q = this.pendant((dt) => { k = Math.min(3, k + dt * 0.62); const a = Math.min(2, Math.floor(k)); e.but = P[a].clone().lerp(P[a + 1], k - a); e.force = 20; ronce.value = e.p.x - 1.4; }); s.jouer("apaisement", { g: 0.6 });
    cam.poser([[-4.6, 1.35, 9.6], [-11, 0.35, 6.9], 52], [[-9.6, 1.45, 7.7], [-20, 0.7, 5.3], 46], 8); await this.dit(DIT.chemin[0], { quand: 1.0 }); await this.attends(1.4); await this.dit(DIT.chemin[1], { quand: 0 }); q(); e.o.visible = false; await this.couper(0.8); this.h.vise = 0.7; this.h.poser(0.7); this.vers(0, 0, -0.6, 13, 1, 0.1); U.uVieG.value = 0.6; s.nappe("oiseaux", 0, 1); s.nappe("grillons", 0.6, 1); s.nappe("grenouilles", 0.4, 1); s.nappe("feu", 1, 1); setTimeout0(this, 0.1, () => this.ouvrir(1.2));
    // le feu, la soupe, et celle qui reste
    this.iMode = "assise"; this.iVa = null; i.racine.position.set(-1.10, this.l.pied(-1.1, -0.83), -0.83); i.racine.rotation.y = 0.93; this.geste("remue", 0); i.vise = V(-0.5, 0.2, 0.4); i.visageV.triste = 0; i.visageV.sourire = 0.45; j.corps.racine.visible = false; this.regardLibre = false; cam.poser([[-0.20, 1.05, 1.70], [-0.72, 0.72, -0.7], 48], [[0.05, 1.35, 2.35], [-0.62, 0.95, -0.9], 50], 9); await this.dit(DIT.chemin[2], { quand: 0.8 }); setTimeout0(this, 0.5, () => { this.geste("mains"); i.vise = () => this.m.camera.position; }); await this.attends(2.2); this.ui.final(); }
}
// plus tard, sans attendre ; oublié si la personne passe la scène
function setTimeout0(jeu, s, f) { if (!jeu.saute) jeu.attentes.push({ fin: jeu.t + s, ok: f, plus: true }); }
