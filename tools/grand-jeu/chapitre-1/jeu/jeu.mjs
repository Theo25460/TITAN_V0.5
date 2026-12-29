// Le chapitre : ce qui arrive, dans l'ordre. Chaque ligne se lit comme une indication de plateau.
import { noter } from "./memoire.mjs";
import * as T from "../lib/three.mjs";
import { U, ronce } from "./lumiere.mjs";
import { options } from "./moteur.mjs";
import { Corps, POSES, poseMarche, attente, habiller } from "./gens.mjs";
import { Heron } from "./heron.mjs";
import { Objets } from "./objets.mjs";
import { Indices } from "./indices.mjs";
import { Camera } from "./camera.mjs";
import { lireIci } from "./ici.mjs";
import { doux } from "./lieu.mjs";
import { T as DIT } from "./textes.mjs";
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
export const TITRE = [[0.95, 0.60, 1.42], [-0.72, 0.62, -0.5], 50];                                // la première image : elle, la braise
const ACCROUPIE = { bassin: [0, -0.47, -0.04], hips: [2, 0, 0], spine: [11, 4, 0], chest: [9, 5, 0], head: [0, 0, 0], thigh_L: [-96, 8, 0], shin_L: [104, 0, 0], thigh_R: [-24, -6, 0], shin_R: [112, 0, 0], foot_R: [40, 0, 0], upper_arm_L: [-34, 0, 6], forearm_L: [-38, 0, 0], upper_arm_R: [-26, 0, -8], forearm_R: [-46, 0, 0] };
const GENOU = { bassin: [0, -0.50, 0.02], hips: [8, 0, 0], spine: [22, 0, 0], chest: [18, 0, 0], head: [-14, 0, 0], thigh_L: [-98, 6, 0], shin_L: [104, 0, 0], thigh_R: [-24, -6, 0], shin_R: [112, 0, 0], foot_R: [40, 0, 0], upper_arm_L: [-30, 0, 8], upper_arm_R: [-26, 0, -8], forearm_L: [-40, 0, 0], forearm_R: [-46, 0, 0] };

export class Jeu {
  constructor(moteur, lieu, feu, heure, sons, ui) {
    Object.assign(this, { m: moteur, l: lieu, f: feu, h: heure, s: sons, ui }); this.t = 0; this.attentes = []; this.saute = false; this.libre = false; this.manette = { x: 0, y: 0 }; this.etape = "";
    this.ici = lireIci(lieu.d); this.o = new Objets(moteur, lieu, this.ici); this.x = new Indices(this.o); this.b = new Heron(moteur, lieu, this.ici, sons); this.cam = new Camera(moteur, lieu); this.vie = U.uVie.value; this.vieV = this.vie.map(() => null);
    this.b.surDepart = (p, d) => { const avant = 2.62 - d * 0.74; this.s.jouer(p.distanceTo(this.m.camera.position) > 22 ? "pas_geant_loin" : "pas_geant", { g: 1.1, ou: p, portee: 26, retard: Math.max(0, -avant), debut: Math.max(0, avant) }); };
    this.b.surPas = (p) => { this.cam.secousse = Math.max(this.cam.secousse, 0.9 * Math.exp(-p.distanceTo(this.m.camera.position) / 12)); };
    this.b.surSort = (p) => this.s.jouer("pas_eau_1", { g: 0.7, ou: p, portee: 20, vitesse: 0.6 });
    sons.ou = (p) => { const c = this.m.camera, v = V().copy(p).sub(c.position), d = v.length(); v.applyQuaternion(c.quaternion.clone().invert()); return { d, x: borne(v.x / Math.max(d, 0.5), -1, 1) }; };
    moteur.boucles.push((dt) => this.avance(dt));
  }
  // ---- les personnages
  async distribuer(charger) {
    const faire = async (f, opt, x, z, cap) => { const ici = new T.Vector4(1, 1, 1, 1); let c = null; try { const g = f && (await charger(f)); if (g) { habiller(g.scene, ici); c = new Corps(g.scene, g.animations, { hauteur: opt.hauteur }); } } catch (e) { console.warn(f, e.message); } if (!c) { c = new Corps(attente(ici, opt)); c.attente = true; } c.lumiere = ici; c.racine.position.set(x, this.l.pied(x, z), z); c.racine.rotation.y = cap; this.m.scene.add(c.racine); this.ici(x, z, ici); this.m.gens.push({ racine: c.racine, milieu: 0.85, rayon: 1.25 }); return c; }; this.faire = faire; this.charger = charger;
    const I = (this.i = await faire("donnees/isaure.glb", { hauteur: 1.62 }, -1.10, -0.83, 0.93)), J = (this.c = await faire(null, { femme: false, hauteur: 1.74 }, 1.35, 0.5, -1.9));
    this.j = { pos: J.racine.position, y: 0, cap: -1.9, allure: 0, v: 0, ph: 0, corps: J, pose: null, porte: 0 }; this.j.y = J.racine.position.y; this.geste("bol", 0); J.prendre(POSES.assise, 0);  this.o.bol.visible = true; this.iMode = "assise"; I.vitesse = 4.2;
    this.o.lanterne.visible = false; return this;
  }
  // le geste de celui que l'on dirige : celui du modèle s'il existe, sinon une pose
  fais(nom, pose = null, { une = false, allant = 1, net = false } = {}) { const j = this.j, c = j.corps; Object.assign(j, { fait: nom, pose, une, allant }); if (net) { if (nom && c.jouer(nom, { fondu: 0.001, vitesse: allant })) c.poidsClip = 1; else if (pose) c.prendre(pose, 0); } }
  // ce qui peut attendre le titre : l'aube des montagnes, celui que l'on dirige
  suite() { return (this.suiteP ||= this.charger2()); }
  async charger2() {
    const encore = async (f) => { for (let k = 0; ; k++) try { return await f(); } catch (e) { console.warn(e.message); if (k > 1) this.ui.sousTitre("La connexion est lente. Un instant."); await new Promise((ok) => setTimeout(ok, 1500 + k * 1000)); } };
    encore(() => this.l.suite()); const g = await encore(() => this.charger("donnees/joueur.glb")), j = this.j, v = j.corps, ici = v.lumiere; habiller(g.scene, ici); const c = new Corps(g.scene, g.animations, { hauteur: 1.74 }); c.lumiere = ici; c.poidsClip = 1; c.racine.position.copy(j.pos); c.racine.rotation.y = j.cap; c.racine.visible = v.racine.visible; c.vise = v.vise; this.m.scene.remove(v.racine); this.m.scene.add(c.racine); this.m.gens = this.m.gens.filter((q) => q.racine !== v.racine); this.m.gens.push({ racine: c.racine, milieu: 0.9, rayon: 1.35 }); j.corps = this.c = c; j.pos = c.racine.position; this.cam.suivi && (this.cam.suivi = j); this.la = true; this.b.vetir(await encore(() => this.charger("donnees/heron.glb")));
  }
  geste(n, vite) {
    const g = GESTES[n], i = this.i, c = "assise_" + ({ mains: "repos", bol: "repos", loin: "montre" }[n] || n); this.gesteN = n; i.prendre(g.p, vite); this.gI = g;
    this.gClip = !!i.clips[c]; if (this.gClip) { i.jouer(c, { une: /montre|fige|paume/.test(c), fondu: vite === 0 ? 0.01 : 0.5 }); if (vite === 0) i.poidsClip = 1; } else i.lacher();
  }
  mainI(s, q) { return V(...q).multiplyScalar(this.i.haut / 1.65).applyAxisAngle(V(0, 1, 0), this.i.racine.rotation.y).add(this.i.racine.position); }
  tete() { return this.i.point("eye_L").lerp(this.i.point("eye_R"), 0.5); }
  // un plan autour de son visage : angle depuis son regard, hauteur, distance, focale
  pres(feu = 1, lune) { this.luneAuto = lune === undefined; U.uPres.value.set(feu, lune ?? 1); }
  mains() { return this.i.point("hand_L").lerp(this.i.point("hand_R"), 0.5); }
  visage(angle, haut, d, f, dy = 0) { const p = this.tete(), T0 = (this.teteL ||= p.clone()); T0.copy(p); const q = typeof this.i.vise === "function" ? this.i.vise() : this.i.vise, c = (q ? Math.atan2(q.x - p.x, q.z - p.z) : this.i.racine.rotation.y) + angle; d *= 1.62; dy -= 0.075; return [() => V(T0.x + Math.sin(c) * d, T0.y + haut, T0.z + Math.cos(c) * d), () => V(T0.x, T0.y + dy, T0.z), f]; }

  // ---- le temps
  attends(s) { return this.saute ? Promise.resolve() : new Promise((ok) => this.attentes.push({ fin: this.t + s, ok, saut: true })); }
  jusqua(f) { return new Promise((ok) => this.attentes.push({ f, ok })); }
  async dit(l, { s = 0, quand = 0.25 } = {}) {
    if (quand) await this.attends(quand); if (this.saute) return; const n = (this.nDit = (this.nDit || 0) + 1), fin = this.t + (s || 1.35 + l.length * 0.052); this.ui.sousTitre(l); this.i.parle = 1; this.touche = false; this.finParole = this.t + (fin - this.t) * 0.8;
    await new Promise((ok) => this.attentes.push({ f: () => { if (this.t > this.finParole) this.i.parle = 0; return this.t > fin || this.touche; }, ok, saut: true })); this.touche = false; if (n === this.nDit) { this.i.parle = 0; this.ui.sousTitre(""); }
  }
  tais() { this.nDit = (this.nDit || 0) + 1; this.i.parle = 0; this.ui.sousTitre(""); }      // l'image change : la phrase ne traîne pas dessus
  async couper(s = 0.5) { this.ui.voile(1, s); await this.attends(s); }
  ouvrir(s = 0.8) { this.ui.voile(0, s); }
  sauter() { if (this.sautable) { this.saute = true; for (const a of this.attentes.filter((a) => a.saut)) a.ok(); this.attentes = this.attentes.filter((a) => !a.saut && !a.plus); } }
  // une chose à faire : un anneau posé dessus, un mot, et c'est tout
  // `geste` : "tourne" (le doigt fait des ronds) ou "tire" (il descend) ; garder le doigt posé suffit aussi, en plus lent
  geste1({ ou, mot, tenir = 0, pres = 1.9, pendant = null, meme = false, geste = null }) { return new Promise((ok) => { this.action = { ou, mot, tenir, pres, pendant, k: 0, ok, meme, geste, elan: 0 }; }); }
  glisser(angle, bas) { const a = this.action; if (!a?.presse || !a.geste) return; if (a.geste === "tourne") a.elan += Math.abs(angle) / 6.283; else a.elan += Math.max(0, bas) / 95; }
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
    const ph0 = j.ph, court = !!c.clips.marche; if (court) { if (j.v > 0.15 && j.pas) j.ph += dt * 2 * Math.PI * (j.pas === "course" ? j.v / 3.45 / 0.7 : j.v / 1.32); } else j.ph += dt * (j.v > 0.05 ? (2 * Math.PI * j.v) / (1.25 + 0.42 * j.v) : 0); if (j.v > 0.3 && Math.floor(ph0 / Math.PI) !== Math.floor(j.ph / Math.PI)) { const sol = this.l.surPonton(j.pos.x, j.pos.z) && this.l.sol(j.pos.x, j.pos.z) < this.l.d.ponton.y - 0.1 ? "bois" : this.l.sol(j.pos.x, j.pos.z) < EAU + 0.05 ? "eau" : "terre"; this.s.pas(sol); if (sol === "eau") this.l.rond(j.pos.x, j.pos.z, 0.35); }
    if (j.fait && c.clips[j.fait]) { c.jouer(j.fait, { une: j.une, vitesse: j.allant ?? 1, fondu: 0.35 }); return; } if (j.pose) { c.lacher(); c.prendre(j.pose); c.vitesse = 5; return; }
    if (j.v > 0.15) { const p = poseMarche(j.ph, borne(j.v / 1.5, 0, 1), borne((j.v - 1.9) / 1.2, 0, 1)); j.pas = j.v > (j.pas === "course" ? 2.0 : 2.35) && c.clips.course ? "course" : "marche"; if (!c.jouer(j.pas, { vitesse: j.v / (j.pas === "course" ? 3.45 : 1.32), fondu: 0.28, phase: (j.ph / (2 * Math.PI)) % 1 })) c.prendre(p); c.vitesse = 16; }
    else { j.pas = null; if (!c.jouer("repos", { fondu: 0.35 })) c.prendre(POSES.debout); c.vitesse = 7; }
  }
  // ce que l'on a dans les mains
  tenir() {
    if (this.luneAuto !== false) U.uPres.value.y = 1.06 - 0.06 * doux(this.h.h, 0.6, 1.7);                              // la nuit, un liseré de lune sur les gens
    const o = this.o, j = this.j, q = new T.Quaternion(); if (o.lanterne.visible && !this.lantPosee) { const m = j.corps.point("prise_R"); if (!j.corps.os.prise_R) j.corps.point("hand_R", m); o.lanterne.position.copy(m).add(V(0, -0.27, 0)); o.lanterne.position.addScaledVector(V(Math.sin(j.cap), 0, Math.cos(j.cap)), 0.03); o.lanterne.rotation.set(Math.sin(j.ph) * 0.12 * j.allure, j.cap, Math.sin(this.t * 1.3) * 0.03); if (!j.corps.racine.visible) o.lanterne.position.y = -40; }
    if (o.bol.visible) { const a = this.i.point("hand_L").lerp(this.i.point("hand_R"), 0.5); o.bol.position.copy(a).add(V(0, 0.0, 0)).addScaledVector(V(Math.sin(this.i.racine.rotation.y), 0, Math.cos(this.i.racine.rotation.y)), 0.06); }
    if (j.porte) { const r = V(Math.sin(j.cap), 0, Math.cos(j.cap)), g = V(r.z, 0, -r.x), a = j.corps.point("hips").addScaledVector(g, 0.33).addScaledVector(r, 0.16).add(V(0, 0.10, 0)); o.planches.forEach((p, i) => { p.visible = i < 3; p.position.copy(a).addScaledVector(g, i * 0.036).addScaledVector(r, ((i * 3) % 4) * 0.05).add(V(0, (i % 2) * 0.02, 0)); p.rotation.set(Math.PI / 2 - 0.12, j.cap - Math.PI / 2 + ((i * 5) % 3 - 1) * 0.02, 0.05, "YXZ"); }); this.ici(j.pos.x, j.pos.z, o.vPl); j.corps.mainVers("L", a.clone().addScaledVector(r, 0.06).addScaledVector(g, 0.10).add(V(0, -0.10, 0))); }
  }
  jouerIsaure(dt) {
    const i = this.i, g = this.gI, r = i.racine; if (this.iMode === "assise") { for (const s of ["L", "R"]) i.mainVers(s, g[s] && !this.gClip ? this.mainI(s, g[s].map((x, k) => x + (this.gesteN === "remue" && s === "L" ? [Math.sin(this.t * 2.4) * 0.05, 0, Math.cos(this.t * 2.4) * 0.05][k] : Math.sin(this.t * (0.7 + k * 0.2) + (s === "L" ? 0 : 2)) * 0.012 + (i.parle && this.gesteN === "raconte" && s === "R" ? Math.sin(this.t * 2.1 + k) * 0.03 : 0)))) : null); }
    else if (this.iVa) { const p = r.position, d = V(this.iVa.x - p.x, 0, this.iVa.z - p.z), l = d.length(); if (l > 0.12) { const c = Math.atan2(d.x, d.z); r.rotation.y += Math.atan2(Math.sin(c - r.rotation.y), Math.cos(c - r.rotation.y)) * Math.min(1, dt * 5); const v = Math.min(this.iV || 1.4, l * 2); p.x += (d.x / l) * v * dt; p.z += (d.z / l) * v * dt; p.y = this.l.pied(p.x, p.z); this.iPh = (this.iPh || 0) + dt * (2 * Math.PI * v) / (1.2 + 0.4 * v); if (!i.clips.marche || !i.jouer("marche", { vitesse: v / 1.35 })) i.lacher(), i.prendre(poseMarche(this.iPh, borne(v / 1.5, 0, 1), borne((v - 1.9) / 1.2, 0, 1))); i.vitesse = 14; } else { this.iVa = null; } } else if (this.iMode === "genou") { i.lacher(); i.prendre(ACCROUPIE); i.vitesse = 6; } else { if (!i.clips.debout_repos || !i.jouer("debout_repos")) { i.lacher(); i.prendre(this.iPose || POSES.debout); } i.vitesse = 6; if (this.iCap !== undefined) r.rotation.y += Math.atan2(Math.sin(this.iCap - r.rotation.y), Math.cos(this.iCap - r.rotation.y)) * Math.min(1, dt * 3.5); }
    this.ici(r.position.x, r.position.z, i.lumiere, Math.min(1, dt * 4)); i.lumiere.w = Math.min(i.lumiere.w, 0.62); if (this.libre && this.regardLibre !== false) { const d = this.j.pos.distanceTo(r.position); i.vise = d < 7 ? () => this.j.corps.point("head") : this.b.g.visible ? () => this.b.corps.position : () => U.uFeu.value; }
  }
  assise() { const i = this.i, p = i.racine.position; this.iMode = "assise"; this.iVa = null; p.set(-1.10, this.l.pied(-1.10, -0.83), -0.83); i.racine.rotation.y = this.iCap = 0.93; i.racine.visible = true; this.geste("mains", 0); i.avance(0.02); }
  leverIsaure() { this.iMode = "debout"; this.i.mainVers("L", null); this.i.mainVers("R", null); this.i.vitesse = 3; const p = this.i.racine.position; this.i.racine.position.set(p.x + 0.28, p.y, p.z + 0.22); }

  // par où passer : la porte de la ruine, l'entrée du ponton. Sinon, tout droit.
  passage(p) {
    const P = this.j.pos, dedans = (q) => Math.abs(q.x) < 3.4 && Math.abs(q.z) < 3.05, h = (x, z) => V(x, this.l.pied(x, z) + 0.9, z);
    if (dedans(P) !== dedans(p)) return dedans(P) && P.z < 2.1 && Math.abs(P.x - 1.95) > 0.45 ? h(1.95, 2.5) : dedans(P) ? h(1.95, 4.3) : Math.abs(P.x - 1.95) > 0.6 || P.z > 4.6 ? h(1.95, 4.1) : h(1.95, 2.2);
    if (p.z > 16.5 && P.z < 15.2) return h(-3, 15.7); if (P.z > 15.3 && Math.abs(P.x + 3) < 1.4 && p.z < 15) return h(-3, 14.3);
    return p;
  }

  // ---- l'anneau d'action
  agir(dt) {
    const a = this.action; if (!a) { this.ui.anneau(null); this.cam.but = null; return; } const p = typeof a.ou === "function" ? a.ou() : a.ou; const d = a.meme ? 0 : Math.hypot(p.x - this.j.pos.x, p.z - this.j.pos.z); const pres = d < a.pres, w = a.meme || pres ? p : this.passage(p), e = V().copy(w).project(this.m.camera), vu = e.z < 1 && Math.abs(e.x) < 1.15 && Math.abs(e.y) < 1.1;
    if (pres && a.presse) { const e = Math.min(a.elan, dt * (a.geste === "tourne" ? 1.6 : 6)); a.elan -= e; a.vit = (a.vit ?? 0.6) + ((e > 0 ? 1.5 : 0.6) - (a.vit ?? 0.6)) * Math.min(1, dt * 6); a.k = Math.min(1, a.k + (a.geste === "tourne" ? (dt * 0.55) / a.tenir + e / 5.2 : a.geste === "tire" ? (dt * 0.55) / a.tenir + e : a.tenir ? dt / a.tenir : 1)); a.pendant?.(a.k, dt, true, a.vit); } else if (a.tenir) { a.k = Math.max(0, a.k - dt * 0.35); a.pendant?.(a.k, dt, false); }
    this.cam.but = a.meme ? null : w; let bord = null; if (!vu) { const c = V().copy(w).applyMatrix4(this.m.camera.matrixWorldInverse), x = c.x, y = c.y, z = Math.max(0.2, -c.z); bord = Math.atan2(c.z > 0 ? -Math.abs(c.z) : y, x || 0.01); const m = Math.max(Math.abs(Math.cos(bord)), Math.abs(Math.sin(bord))); e.set(Math.cos(bord) / m, Math.sin(bord) / m * 0.9, 0); if (c.z > 0) e.set(Math.sign(x || 1), -0.25, 0), bord = x < 0 ? Math.PI : 0; void z; }
    if ((a.vues = (a.vues || 0) + 1) < 3) return; this.ui.anneau({ x: e.x, y: e.y, k: a.k, mot: w === p ? a.mot : "", pres, loin: d, bord, geste: a.geste, bas: pres && a.tenir ? 92 : 0 }); if (a.k >= 1) { this.action = null; this.ui.anneau(null); this.touche = true; a.ok(); }
  }
  presse(oui) { if (this.action) this.action.presse = oui; }
  toucher() { this.touche = true; }

  // les grenouilles : on les entend de loin, elles plongent quand on approche
  grenouilles(dt) { if (!this.chant) return; this.plouf = (this.plouf || 0) - dt; const j = this.j.pos, eau = this.l.sol(j.x, j.z + 1.4) < EAU; if (eau && this.j.v > 1 && this.plouf < 0 && !this.l.surPonton(j.x, j.z)) { this.plouf = 1.6 + Math.random() * 2; const x = j.x + (Math.random() - 0.5) * 3, z = j.z + 2 + Math.random() * 1.6; this.l.rond(x, z, 0.6); this.s.jouer("pas_eau_2", { g: 0.5, ou: V(x, EAU, z), vitesse: 1.5 }); } }

  titre() { U.uVieG.value = 0.42; this.f.force = this.f.vise = 0; this.f.rouge = this.f.rougeV = 0.6; this.pres(3.6, 1.1); this.ronce0 = ronce.value; this.j.corps.racine.visible = false; this.o.bol.visible = false; this.geste("mains", 0); this.i.vise = V(0.05, 0.15, 0.05); this.cam.poser(TITRE); this.i.avance(0.02); this.cam.avance(0.001); }
  rester() { this.assise(); this.i.miclos = 0; this.f.force = this.f.vise = 0.62; this.pres(); this.s.nappe("feu", 0.8, 1); this.h.vise = 2; this.j.corps.racine.visible = true; this.fais(null); this.j.pos.set(1.4, 0, 1.4); this.j.cap = -2.2; this.regardLibre = true; this.libre = true; this.cam.suivre(this.j, { fondu: 1.5, lacet: 0.9 }); }

  // ================================================================= LE CHAPITRE
  async jouer() {
    this.suite();
    const de = +(options.aller || this.reprise || 0), a = (n) => { if (!options.pas) noter({ etape: n }); };
    if (de < 1) await this.ouverture(); else { await this.jusqua(() => this.la && this.b.la); this.preparer(); }
    a(1); if (de < 2) await this.leFeu(); else { this.f.vise = this.f.force = 1; this.vers(0, 0, -0.6, 5.2, 1, 0.1); }
    a(2); if (de < 3) await this.lePuits(); else { this.o.treuil.position.copy(this.o.treuilHaut.p); this.o.treuil.rotation.set(0, 0, 0); this.poserSeau(0.62); this.vers(1, 9.4, 3.4, 9, 1, 0.1); this.donnerLanterne(); this.elanRestant(1); }
    a(3); if (de < 4) await this.leLac(); a(4); if (de < 5) await this.laBarque(); else this.preparer(); a(5); if (de < 6) await this.leChemin(); else this.preparer(); await this.fin(); a(0);
  }
  preparer() { this.pres(); this.f.rouge = this.f.rougeV = 0; this.libre = true; this.j.corps.racine.visible = true; this.sautable = false; this.ui.passer(false); this.ouvrir(0.1); U.uVieG.value = 0.10; this.h.poser(0); this.h.vise = 0; this.j.pos.set(1.7, 0, 1.0); this.j.cap = -2.2; this.o.bol.visible = false; this.geste("mains"); this.cam.suivre(this.j, { fondu: 0, lacet: 0.95 }); this.b.g.visible = false; this.i.vise = null; this.s.nappe("vent", 0.8); this.s.nappe("grillons", 0.6); }

  // ---- 1. Isaure raconte
  async ouverture() {
    const { cam, i, o, h, f, s, ui } = this, tete = () => this.tete(); this.sautable = true; ui.passer(true); this.libre = false; h.poser(0); f.vise = f.force = 0; U.uVieG.value = 0.42; this.j.corps.racine.visible = false; this.i.souffleF = 1; o.bol.visible = false;
    s.nappe("vent", 0.9, 1); s.nappe("grillons", 0.35, 2); s.nappe("feu", 0.35, 2);
    // la braise, elle, puis l'on s'élève : quatre murs, et rien d'autre
    this.geste("mains"); f.vise = f.force = 0; f.rougeV = 0.6; this.pres(3.6, 1.1); this.ouvrir(0.9); i.vise = V(0.05, 0.15, 0.05); s.jouer("motif_nuit", { g: 0.7, retard: 0.6 }); const A0 = V(...TITRE[0]), monte = (t) => { const k = doux(t, 1.3, 7.2); return V(A0.x - 1.1 * k, A0.y + 5.3 * Math.pow(k, 0.8), A0.z + 4.1 * Math.pow(k, 1.5)); }; cam.poser([monte, V(...TITRE[1]), TITRE[2]], [monte, V(-0.25, 0.35, -0.35), 58], 7.2);
    setTimeout0(this, 0.9, () => (i.vise = () => cam.P)); setTimeout0(this, 3.6, () => (i.vise = V(0.05, 0.15, 0.05))); await this.dit(DIT.isaure[0], { quand: 0.8, s: 4.2 }); await this.attends(0.6);
    // de près : elle lève les yeux et raconte
    this.geste("raconte", 0); if (i.actuel) i.actuel.time = 2.6; i.avance(0.02); this.pres(3.9, 1.0); const loin = V(3.2, 1.55, 5.2); i.vise = loin; cam.poser(this.visage(0.44, -0.03, 0.98, 33, -0.07), this.visage(0.30, -0.02, 0.88, 32, -0.055), 6, { courbe: "net" }); i.vise = V(0.4, 0.55, 0.4); i.visageV.triste = 0.35; setTimeout0(this, 0.9, () => (i.vise = loin));
    { const d = this.dit(DIT.passeurs[0], { quand: 0.3, s: 4.5 }); await this.attends(2.0);
      // un passeur : la lanterne à la main, il s'en va par le ponton, à l'heure bleue
      if (this.la && !this.saute) { const j = this.j, G = ["marche", 1]; h.poser(1.12); this.vers(5, -2, 14, 60, 1, 0.01); this.pres(); U.uVieG.value = 0.5; j.corps.racine.visible = true; j.pos.set(-3.0, 0, 15.6); j.y = this.l.pied(-3, 15.6); j.cap = 0.0; this.fais(G[0]); j.corps.jouer("marche", { fondu: 0.001 }); o.lanterne.visible = true; o.lant = o.lantV = 1; j.corps.vise = null; let n = 0; const q = this.pendant((dt) => { j.pos.z += 1.32 * dt; if (Math.floor(j.pos.z / 0.66) !== n) { n = Math.floor(j.pos.z / 0.66); s.pas("bois"); } }); cam.poser([V(-4.5, 0.42, 10.6), V(-2.45, 2.15, 18), 56], [V(-4.3, 0.50, 11.2), V(-2.45, 2.35, 18), 52], 6); s.nappe("vent", 1.1, 1); await d; await this.attends(0.8); q(); this.fais(null); j.corps.racine.visible = false; o.lanterne.visible = false; o.lantV = o.lant = 0; this.vie[5].w = 0; this.vieV[5] = null; h.poser(0); U.uVieG.value = 0.42; } else await d; }
    // la file de lanternes monte vers la Cime
    this.geste("loin"); const cd = this.l.cime, mi = cd[17], tc = V(mi[0], mi[1], mi[2]), pc = V(-1.6, 0.95, 5.4), P0 = o.uPa; P0.uMonte.value = 0; P0.uEteint.value = 0; const q1 = this.pendant((dt) => { if (P0.uMonte.value < 1.1) P0.uMonte.value += dt * 0.38; });
    cam.poser([pc, pc.clone().addScaledVector(tc, 40).add(V(0, -3.4, 0)), 34], [pc.clone().add(V(0, 0.06, 0.1)), pc.clone().addScaledVector(tc, 40).add(V(0, 1.0, 0)), 26], 5.4); await this.dit(DIT.passeurs[1], { quand: 0.5 }); await this.attends(0.5); q1(); P0.uMonte.value = 1.1;
    // personne n'est revenu : une lanterne oubliée au bord du ponton, et là-haut les autres qui s'éteignent
    { const L0 = o.lanterne; this.lantPosee = true; L0.visible = true; o.lant = o.lantV = 0.9; L0.position.set(-3.25, -0.655, 16.9); L0.rotation.set(0.2, 0.7, 1.42, "YXZ"); const q = this.pendant((dt) => { const e0 = Math.floor(P0.uEteint.value * 30); if (P0.uEteint.value < 1.05) P0.uEteint.value += dt * 0.38; if (Math.floor(P0.uEteint.value * 30) !== e0 && e0 % 4 === 0) s.jouer("lanterne", { g: 0.12, vitesse: 0.8 + Math.random() * 0.3 }); }); setTimeout0(this, 2.3, () => { o.lantV = 0; s.jouer("lanterne", { g: 0.3, vitesse: 0.6 }); });
      cam.poser([V(-4.5, 0.42, 10.6), V(-2.45, 2.10, 18), 56], [V(-4.36, 0.40, 11.2), V(-2.5, 1.85, 18), 53], 5, { courbe: "net" }); const d = this.dit(DIT.efface[0], { quand: 0.4, s: 3.9 }); await this.attends(2.9); q(); P0.uEteint.value = 1.05; L0.visible = false; this.lantPosee = false; o.lant = o.lantV = 0;
      // et son regard qui tombe
      this.geste("mains", 0); i.avance(0.02); this.pres(3.7, 1.0); f.rougeV = f.rouge = 0.5; i.vise = loin; cam.poser(this.visage(0.10, -0.05, 1.02, 32, -0.06), this.visage(0.04, -0.06, 0.94, 31, -0.07), 4, { courbe: "net" }); setTimeout0(this, 0.7, () => { i.vise = V(0.1, 0.1, 0.1); i.visageV.triste = 0.6; }); await d; await this.attends(0.5); }
    // un chemin, en plein jour ; les ronces le mangent, et la couleur s'en va
    this.pres(); U.uVieG.value = 0; this.vers(5, -11, 7, 60, 1, 0.01); h.poser(3); f.force = f.vise = 0; i.racine.visible = false; const r0 = ronce.value; ronce.value = -30; o.volee.visible = true; o.uOi.uDepart.value = U.uTemps.value - 4; o.partir(0.7); cam.poser([V(-6.0, 1.30, 7.1), V(-15, 0.45, 5.5), 54], [V(-6.6, 1.20, 6.95), V(-15, 0.40, 5.45), 51], 6, { courbe: "net" }); s.nappe("oiseaux", 0.8, 0.3); s.jouer("efface", { g: 0.6, retard: 1.4 }); let eff = 0; const q2 = this.pendant((dt) => { eff += dt; if (eff > 0.9) { const k = doux(eff, 0.9, 4.4); this.vie[5].z = 26 * (1 - k) + 0.01; this.vie[5].x = -9 + 4 * k; this.vie[5].y = 9; ronce.value = -26 + 18 * doux(eff, 1.9, 4.6); h.poser(3 - 3 * doux(eff, 2.6, 6.0)); } }); setTimeout0(this, 2.0, () => s.nappe("oiseaux", 0, 1.2)); await this.dit(DIT.efface[1], { quand: 0.4, s: 3.9 }); await this.attends(0.6); q2(); this.vie[5].w = 0; ronce.value = r0; o.volee.visible = false; i.racine.visible = true; U.uVieG.value = 0.10; h.poser(0);
    // le silence. Elle s'arrête au milieu d'un geste.
    s.nappe("grillons", 0, 0.4); s.nappe("vent", 0.25, 0.6); s.nappe("feu", 0.1, 0.4); const b = this.b; this.geste("fige", 0); f.rougeV = f.rouge = 0.30; this.pres(4.2, 1.7); i.vise = V(0.4, 0.6, 0.6); i.visageV.triste = 0; i.visageV.sourcils_haut = 0.6; i.souffleF = 0.15; i.avance(0.02); setTimeout0(this, 0.7, () => { i.vise = V(1.5, 2.0, 22); s.jouer("pas_geant_loin", { g: 0.9 }); }); cam.poser(this.visage(0.35, 0.0, 1.0, 34, -0.05), this.visage(0.30, 0.01, 0.92, 32, -0.04), 4, { courbe: "net" }); const bd = this.dit(DIT.bete[0], { quand: 1.1, s: 4.6 }); await this.attends(2.6);
    // quelque chose passe derrière la cloche : deux pattes plus hautes qu'elle, la brume garde le reste
    b.placer(3.2, 27.5, -Math.PI / 2 - 0.05); b.g.visible = true; b.aller(-14, 27, 3.0); b.regard.set(-8, 1, 24); b.oeil.set(-8, 1, 24); b.voile.set(3.4, 7.4, 0.95); b.noir = 0.22; b.clair = 0.9; o.uBr.uF.value = 1.2; this.pres(); cam.poser([() => V(1.2, 0.30, 15.2), () => V(b.p.x + 0.35, 0.05, 27.5), 29], [() => V(0.9, 0.36, 15.6), () => V(b.p.x + 0.1, 0.35, 27.5), 27], 5); await bd; await this.attends(0.6);
    // sa trace : l'eau qui bouge jusqu'aux joncs, et rien d'autre
    for (let k = 0; k < 2; k++) setTimeout0(this, k * 1.2, () => this.l.rond(1.2 - k * 0.6, 21.5, 1.7)); cam.poser([[-2.9, 0.42, 17.3], [1.0, -1.0, 23], 46], [[-2.8, 0.50, 17.6], [0.7, -0.9, 23], 43], 3.2, { courbe: "net" }); await this.attends(1.6);
    this.geste("mains"); i.vise = V(1.6, 1.9, 9); f.rougeV = f.rouge = 0.5; this.pres(4.0, 1.2); cam.poser(this.visage(0.42, 0.0, 0.84, 30, -0.03), this.visage(0.32, 0.02, 0.74, 28, -0.02), 6, { courbe: "net" }); await this.dit(DIT.bete[1], { quand: 0.6 }); await this.attends(0.6);
    // elle se retourne enfin
    this.b.g.visible = false; this.o.uBr.uF.value = 1; i.souffleF = 1; s.nappe("grillons", 0.4, 3); s.nappe("vent", 0.8, 3); s.nappe("feu", 0.35, 2); this.geste("raconte"); f.rougeV = 0.5; this.pres(3.6, 0.9); i.visageV.sourcils_haut = 0.15; i.visageV.sourire = 0.35; i.vise = V(0.55, 1.12, 0.62); i.avance(0.02); this.teteL = null; cam.poser(this.visage(0.05, 0.02, 0.98, 33, -0.05), this.visage(0.02, 0.02, 0.88, 31, -0.04), 4, { courbe: "net" }); await this.dit(DIT.atlas[0], { quand: 0.8 });
    // dans tes mains, la page, et son coin de couleur
    await this.jusqua(() => this.la);
    { const p = V(0.62, this.l.sol(0.62, 0.62) + 0.035, 0.62); o.atlas.visible = true; o.atlas.position.copy(p); o.atlas.rotation.set(-Math.PI / 2 + 0.04, 0.785, 0, "YXZ"); f.rougeV = 0.55; cam.poser([V(p.x + 0.26, p.y + 0.84, p.z + 0.24), V(p.x + 0.01, p.y, p.z - 0.01), 42], [V(p.x + 0.26, p.y + 0.36, p.z + 0.10), V(p.x + 0.125, p.y, p.z - 0.03), 36], 4.6); } await this.dit(DIT.atlas[1], { quand: 1.2 }); await this.attends(0.2); await this.couper(0.35);
    // fin de la scène : quoi qu'il arrive, tout est en place
    o.atlas.visible = false; this.j.corps.mainVers("L", null); this.j.corps.mainVers("R", null); this.i.racine.visible = true; this.b.g.visible = false; this.vie[5].w = 0; this.vieV[5] = null; this.durees = []; o.uPa.uEteint.value = 1.05; U.uVieG.value = 0.10; h.poser(0); h.vise = 0; i.parle = 0; this.lantPosee = false; o.lanterne.visible = false; o.lant = o.lantV = 0; o.volee.visible = false; ronce.value = this.ronce0; this.fais(null); i.visageV.triste = 0; this.pres(); i.souffleF = 1; f.vise = f.rougeV = 0; o.uBr.uF.value = 1; ui.sousTitre(""); this.sautable = false; this.saute = false; ui.passer(false); s.nappe("grillons", 0.4); s.nappe("vent", 0.8); s.nappe("feu", 0.35);
  }

  // ---- 2. le feu
  async leFeu() {
    const { cam, i, f, s, j } = this; this.libre = false; this.fais("souffle", GENOU, { net: true, allant: 0.12 }); j.corps.racine.visible = true; j.pos.set(0.74, 0, 0.54); j.cap = -2.2; this.pres(2.6, 1.1); f.rougeV = f.rouge = 0.6; j.corps.vise = V(0, 0.15, 0); this.geste("mains"); i.vise = V(0, 0.15, 0); this.o.bol.visible = false;
    j.corps.racine.visible = false; this.ouvrir(0.5); cam.poser([V(1.42, 0.86, 0.62), V(0.02, 0.24, 0.02), 46], [V(1.12, 0.62, 0.50), V(0, 0.20, 0), 44], 7, { fondu: 0 }); const L0 = this.dit(DIT.feu[0], { quand: 0.6 });
    let bruit = 0; await this.geste1({ ou: V(0, 0.16, 0), mot: "Souffler", tenir: 2.6, meme: true, pendant: (k, dt, oui) => { f.souffle += ((oui ? 0.35 + k * 0.9 : 0) - f.souffle) * Math.min(1, dt * 5); f.vise = k * 0.25; if (oui && (bruit -= dt) < 0) { bruit = 1.5; s.jouer("souffle", { g: 0.9 }); } j.corps.visageV.bouche_ouverte = oui ? 0.5 : 0; j.allant = oui ? 1 : 0.12; } }); await L0;
    this.pres(); f.vise = 1; f.souffle = 0.9; s.jouer("embrase", { g: 1 }); s.nappe("feu", 1, 0.8); this.vers(0, 0, -0.6, 5.2, 1, 3.4); setTimeout0(this, 0.4, () => (f.souffle = 0)); this.ui.vibre(30);
    j.corps.vise = () => this.tete(); this.geste("mains"); i.visageV.sourire = 0.55; cam.poser([V(0.62, 1.42, 3.9), V(-0.46, 0.82, -0.2), 42], [V(1.70, 1.55, 9.0), V(-0.30, 0.80, 0), 30], 6.5, { courbe: "part" }); await this.dit(DIT.feuApres[0], { quand: 1.6 });
    i.vise = V(1.5, 1.5, 9); i.visageV.sourire = 0.1; cam.poser(this.visage(-0.36, -0.03, 0.95, 33, -0.07), this.visage(-0.26, -0.02, 0.86, 31, -0.05), 5, { courbe: "net" }); await this.dit(DIT.feuApres[1], { quand: 0.5 }); await this.attends(0.3); j.corps.racine.visible = true;
  }

  elanRestant(n) { this.o.elan.forEach((e, i) => { if (i < n) { if (!e.o.visible) { e.o.visible = true; e.p.copy(this.j.corps.point("chest")); } e.but = (t, k) => { const j = this.j, A = this.action; if (k === 0 && A && !A.meme) { const q = typeof A.ou === "function" ? A.ou() : A.ou, dx = q.x - j.pos.x, dz = q.z - j.pos.z, d = Math.hypot(dx, dz); if (d > 2.6) { const m = 1.9 + Math.sin(t * 1.6) * 0.45; return V(j.pos.x + dx / d * m, j.y + 1.05 + Math.sin(t * 2.3) * 0.12, j.pos.z + dz / d * m); } } const a = t * 0.9 + k * 1.571, r = 0.42; return V(j.pos.x + Math.cos(a) * r, j.y + 1.32 + Math.sin(t * 1.7 + k) * 0.10, j.pos.z + Math.sin(a) * r); }; e.force = 11; } }); this.reste = n; }
  donnerLanterne() { this.o.lanterne.visible = true; this.o.lantV = 1; }
  tendreCorde(a, b) { const c = this.o.corde, d = b.clone().sub(a), h = d.length(); c.visible = true; c.position.copy(a).addScaledVector(d, 0.5); c.scale.y = Math.max(0.05, h); c.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); }
  poserSeau(y) { this.o.corde.quaternion.identity(); const s = this.o.seau; s.rotation.set(0, 0.3, 0); s.position.set(9.4, y - 0.27, 3.4); this.o.corde.visible = true; const h = 1.08 - y; this.o.corde.scale.y = Math.max(0.05, h); this.o.corde.position.set(9.4, 1.08 - h / 2, 3.4); }

  // ---- 3. le puits
  async lePuits() {
    const { cam, i, f, s, j, o } = this; this.fais(null); j.corps.vise = () => this.tete(); this.geste("paume"); i.vise = () => j.corps.point("head"); j.corps.prendre(POSES.debout);
    j.pos.set(1.15, 0, 1.0); j.cap = -2.3; cam.poser([[-0.22, 1.20, 1.55], [-0.98, 0.90, -0.62], 44], [[-0.36, 1.15, 1.30], [-0.96, 0.90, -0.58], 40], 6, { courbe: "net" }); await this.dit(DIT.puits[0], { quand: 0.4 });
    // l'Élan dans sa paume
    const main = () => i.point("hand_R").lerp(i.point("index_1_R"), 0.85).add(V(0, 0.055, 0)), m = main(); o.elan.forEach((e, k) => { e.o.visible = true; e.vie = -k * 0.25; e.p.copy(m); e.v.set(0, 0, 0); e.force = 60; e.but = (t) => main().add(V(Math.cos(t * 1.3 + k * 1.571) * 0.034, 0.016 * k + Math.sin(t * 2 + k) * 0.010, Math.sin(t * 1.3 + k * 1.571) * 0.034)); }); s.jouer("piece", { g: 0.7 }); i.vise = m; cam.poser([V(m.x + 0.36, m.y + 0.42, m.z + 0.62), V(m.x - 0.02, m.y + 0.07, m.z - 0.02), 43], [V(m.x + 0.28, m.y + 0.36, m.z + 0.52), V(m.x - 0.04, m.y + 0.14, m.z - 0.05), 43], 5, { courbe: "net" }); await this.dit(DIT.puits[1], { quand: 0.7 });
    i.vise = () => j.corps.point("head"); this.elanRestant(4); s.jouer("lanterne", { g: 0.5 }); this.donnerLanterne(); o.lant = 0; await this.attends(0.25);
    // à toi
    j.pos.set(2.15, 0, 4.35); j.cap = Math.atan2(9.4 - 2.15, 3.4 - 4.35); this.libre = true; this.geste("mains"); j.corps.vise = null; cam.suivre(j, { fondu: 0, lacet: Math.atan2(j.pos.x - 9.4, j.pos.z - 3.4) }); s.nappe("grillons", 0.7); o.uLu.uI.value = 0.5; this.ui.aide(true); this.etape = "puits";
    const pl = this.jusqua(() => Math.hypot(j.pos.x - 9.4, j.pos.z - 3.4) < 3.0).then(async () => { if (this.etape !== "puits") return; const A = this.action; this.action = null; this.libre = false; j.v = 0; j.corps.racine.visible = false; j.corps.vise = o.plume.position; s.jouer("motif_nuit", { g: 0.35 }); this.lantPosee = true; o.lanterne.visible = false; o.lampe = V(10.9, 1.35, 3.9); o.lant = 0; o.lantV = 1.3; cam.poser([V(11.35, 2.75, 5.95), V(9.35, 0.92, 3.38), 46], [V(11.15, 2.45, 5.70), V(9.38, 0.92, 3.36), 44], 3.8, { courbe: "net" }); await this.dit(DIT.plume[0], { quand: 0.3, s: 3.2 }); this.lantPosee = false; o.lampe = null; o.lantV = o.lant = 1; o.lanterne.visible = true; j.corps.racine.visible = true; j.corps.vise = null; this.libre = true; cam.suivre(j, { fondu: 0, lacet: Math.atan2(j.pos.x - 9.4, j.pos.z - 3.4) }); this.action = A; }); await this.geste1({ ou: V(9.4, 1.0, 3.4), mot: "Relever", tenir: 1.1, pres: 2.4 });
    // trois lueurs entrent dans la pierre, le treuil se remet en place
    this.etape = "puits2"; this.libre = false; j.v = 0; j.corps.vise = V(9.4, 1.1, 3.4); s.jouer("puits", { g: 1 }); cam.poser([V(12.2, 1.55, 6.5), V(9.5, 1.10, 3.45), 48], [V(11.7, 1.80, 6.7), V(9.35, 0.98, 3.4), 45], 5);
    for (let k = 1; k < 4; k++) { const e = o.elan[k]; e.force = 26; e.but = V(9.4 + (k - 2) * 0.5, 0.95, 3.4); setTimeout0(this, 0.7 + k * 0.12, () => (e.fin = 0)); setTimeout0(this, 1.4, () => { e.o.visible = false; e.fin = 1; }); } this.reste = 1;
    { const T0 = o.treuil, a = T0.position.clone(), qa = T0.quaternion.clone(), qb = new T.Quaternion(), S = o.seau, sa = S.position.clone(), sq = S.quaternion.clone(), pp = o.plume.position.clone(); let k = 0; const q = this.pendant((dt) => { k = Math.min(1, k + dt / 2.6); const u = doux(k, 0.12, 0.75); T0.position.lerpVectors(a, o.treuilHaut.p, u).add(V(0, Math.sin(u * Math.PI) * 0.75, 0)); T0.quaternion.slerpQuaternions(qa, qb, doux(k, 0.1, 0.8)); const w = doux(k, 0.42, 0.98); S.position.lerpVectors(sa, V(9.4, 0.85, 3.4), w).add(V(0, Math.sin(w * Math.PI) * 0.8, 0)); S.quaternion.slerpQuaternions(sq, qb, doux(k, 0.3, 0.62)); this.tendreCorde(T0.position, V(0, 0.41, 0).applyQuaternion(S.quaternion).add(S.position)); o.plume.position.set(pp.x - doux(k, 0, 0.5) * 1.0, pp.y - doux(k, 0.1, 0.6) * 0.90, pp.z + doux(k, 0, 0.5) * 1.35); }); await this.attends(2.8); q(); this.poserSeau(0.98); }
    s.jouer("ramasse"); this.cam.secousse = 0.25;
    // tourner la manivelle : le seau descend, l'eau, le seau remonte
    const cote = V(11.12, 0, 3.52); j.pos.set(cote.x, 0, cote.z); j.cap = -1.62; j.corps.vise = V(9.4, 0.7, 3.4); this.lantPosee = true; o.lanterne.visible = true; o.lanterne.position.set(10.95, this.l.sol(10.95, 2.55) + 0.02, 2.55); o.lanterne.rotation.set(0, 0.6, 0); j.corps.racine.visible = true; cam.poser([V(12.75, 1.95, 5.75), V(10.05, 0.90, 3.25), 47], [V(12.45, 1.90, 6.0), V(9.95, 0.78, 3.25), 45], 12); let tour = 0, son = 0, bas = false; const eau = -0.9;
    this.manivelle = this.pendant(() => { const a = o.treuil.rotation.x, A = j.corps.clips.tourne_manivelle; if (A && j.corps.actuel === A) A.time = (((a / (2 * Math.PI)) % 1) + 1) % 1 * A.getClip().duration; const p = V(9.4 + 1.34, 1.18 + 0.35 * Math.cos(a), 3.4 + 0.35 * Math.sin(a)); j.corps.mainVers("R", p); j.corps.mainVers("L", p.clone().add(V(-0.12, 0, 0))); }); this.fais("tourne_manivelle", { ...POSES.debout, spine: [16, 0, 0], chest: [12, 0, 0] }, { allant: 0 });
    await this.geste1({ ou: () => V(10.72, 1.18, 3.4), mot: "Tourner", geste: "tourne", tenir: 4.2, meme: true, pendant: (k, dt, oui, vit) => { const y = k < 0.45 ? 0.98 + (eau - 0.98) * doux(k, 0, 0.45) : eau + (0.98 - eau) * doux(k, 0.5, 1); const v = oui ? vit : 0; tour += dt * 5.2 * v * (k < 0.47 ? -1 : 1); o.treuil.rotation.x = tour; this.poserSeau(y); if (v && (son -= dt) < 0) { son = 1.1; s.jouer("manivelle", { g: 0.7 }); } if (!bas && k > 0.45) { bas = true; s.jouer("seau", { g: 1 }); o.eauSeau.visible = true; } } });
    this.manivelle(); j.corps.racine.visible = true; setTimeout0(this, 2.0, () => (this.lantPosee = false)); j.corps.mainVers("L", null); j.corps.mainVers("R", null); this.fais(null); s.jouer("apaisement", { g: 0.55 }); this.vers(1, 9.4, 3.4, 10, 1, 4); this.vers(2, 4.5, 6.5, 9, 1, 5.5); this.chant = true; s.nappe("grenouilles", 0.9, 4); s.nappe("grillons", 0.8, 3); this.ui.vibre(20); cam.poser([V(11.2, 1.75, 5.4), V(9.6, 0.75, 3.4), 45], [V(12.9, 2.2, 5.2), V(5.5, 0.9, 2.2), 52], 6.5, { fondu: 0.6 }); await this.attends(1.4); i.vise = V(9.4, 1.1, 3.4); await this.dit(DIT.puitsApres[0], { quand: 0 }); await this.attends(1.2);
  }

  // ---- 4. le lac
  async leLac() {
    const { cam, i, s, j, o, b } = this; this.etape = "lac"; this.libre = true; j.corps.vise = null; if (cam.plan) cam.suivre(j, { fondu: 1.6, lacet: Math.atan2(j.pos.x + 2, j.pos.z - 10) }); await this.attends(1.8);
    // les grenouilles se taisent
    s.nappe("grenouilles", 0, 0.15); this.chant = false; s.nappe("grillons", 0, 0.5); s.nappe("vent", 0.35, 1); this.regardLibre = false; i.vise = V(0, 1, 22); await this.attends(1.3); this.leverIsaure(); this.iCap = 0.15; this.libre = false; j.v = 0; const p = i.racine.position; await this.attends(0.5);
    this.pres(1.7, 0.62); cam.poser([V(p.x + 0.62, 1.5, p.z + 1.35), V(p.x, 1.50, p.z), 36], [V(p.x + 0.55, 1.5, p.z + 1.2), V(p.x, 1.52, p.z), 33], 5, { courbe: "net" }); i.visageV.sourcils_haut = 0.6; i.visageV.sourire = 0; await this.dit(DIT.silence[0], { quand: 0.5 });
    b.placer(10.5, 33, -2.2); b.g.visible = true; b.regard.set(0, 1, 0); b.oeil.set(0, 1, 0); b.aller(2.5, 27, 3.1); b.voile.set(3.6, 7.2, 0.72); b.noir = 0.22; b.clair = 1; this.o.uBr.uF.value = 1.3; this.pres(); cam.poser([() => V(1.8, 0.35, 15.2), () => V(b.p.x * 0.8 + 0.6, 0.5, 30), 42], [() => V(1.6, 0.45, 15.8), () => V(b.p.x * 0.8 + 0.6, 0.8, 30), 32], 8); await this.dit(DIT.silence[1], { quand: 1.8 }); await this.attends(1.4);
    { j.corps.racine.visible = false; i.racine.visible = false; b.placer(3.5, -6.0, -Math.PI / 2); b.penche = 0; b.aller(-16, -6.0, 3.4); b.voile.set(4.6, 8.5, 0.25); b.noir = 0.10; b.regard.set(1.2, 1.4, -3); b.oeil.copy(b.regard); cam.poser([V(0.75, 1.42, 0.55), V(1.25, 1.72, -3.1), 42], [V(1.02, 1.44, -0.15), V(1.25, 1.74, -3.1), 44], 5.5, { courbe: "net" }); s.jouer("pas_geant_loin", { g: 0.9, retard: 0.8 }); s.jouer("souffle", { g: 0.3, vitesse: 0.45, retard: 2.2 }); await this.dit(DIT.lac[0], { quand: 0.5, s: 4.2 }); b.ouvertV = 0; j.corps.racine.visible = i.racine.visible = true; } this.pres(1.45, 0.62); i.vise = V(2.2, 2.4, 26); cam.poser(this.visage(0.42, 0, 0.98, 33, -0.05), this.visage(0.34, 0, 0.92, 32, -0.04), 6, { courbe: "net" }); await this.attends(0.5); i.vise = () => cam.P; await this.dit(DIT.lac[1], { quand: 0.3 });
    this.regardLibre = true; this.libre = true; this.iMode = "debout"; this.iVa = V(1.7, 0, 3.7); this.iV = 1.2; this.iCap = 0.1; this.pres(); j.pos.set(-0.7, 0, 5.4); j.cap = -0.24; cam.suivre(j, { fondu: 0, lacet: Math.atan2(j.pos.x + 3, j.pos.z - 15) }); this.bete();
    // le trou du ponton : trois planches près de la barque
    let dit = false; const trou = this.jusqua(() => this.pontonFait || (this.l.surPonton(j.pos.x, j.pos.z) && j.pos.z > 21.4)).then(() => { if (!this.pontonFait && !j.porte && !dit) { dit = true; return this.dit(DIT.trou[0], { quand: 0 }); } });
    const pb = o.planchesBas; await this.geste1({ ou: V(pb.x, this.l.sol(pb.x, pb.z) + 0.45, pb.z), mot: "Porter", pres: 1.9 }); if (j.corps.clips.ramasse) { this.libre = false; j.v = 0; this.fais("ramasse", null, { une: true, allant: 1.25 }); await this.attends(0.55); setTimeout0(this, 0.4, () => { this.fais(null); this.libre = !this.pris; }); } s.jouer("planche"); j.porte = 1; this.ui.vibre(15);
    await this.geste1({ ou: V(-3, EAU + 0.7, 23.5), mot: "Poser", pres: 2.6 }); j.porte = 0; j.corps.mainVers("L", null); this.pontonFait = true; this.l.troubouche = true; o.planches.forEach((q, k) => { q.visible = true; const d = V(-3 + ((k * 7) % 3 - 1) * 0.04, EAU + 0.545, 22.86 + k * 0.262), a = q.position.clone(), r0 = q.rotation.y; let u = 0; const fin = this.pendant((dt) => { u = Math.min(1, u + dt / 0.5 - (u === 0 ? k * 0.0 : 0)); const e = doux(u, 0, 1); q.position.lerpVectors(a, d, e).add(V(0, Math.sin(e * Math.PI) * 0.4, 0)); q.rotation.set(0, r0 * (1 - e) + (k % 2 ? 0.03 : -0.02) * e, 0); if (u >= 1) fin(); }); setTimeout0(this, 0.12 + k * 0.11, () => s.jouer("planche", { g: 0.8, vitesse: 0.9 + k * 0.05 })); }); this.ici(-3, 23.5, o.vPl);
    // jusqu'au bout : la cloche
    await this.geste1({ ou: V(-2.44, EAU + 1.75, 30.3), mot: "Sonner", geste: "tire", tenir: 0.9, pres: 1.7 }); this.arret = true; this.cam.haut = 0; this.libre = false; j.v = 0; j.pos.set(-2.75, 0, 29.75); j.cap = 0.45; o.lantV = 0.9;
    // elle sonne ; il s'arrête, une patte en l'air
    b.grisV = 0; j.corps.vise = () => b.nez; this.fais("tire_corde", null, { une: true }); setTimeout0(this, 1.15, () => this.fais(null)); { const c = V(-2.44, EAU + 1.8, 30.3); j.corps.mainVers("R", c); j.corps.mainVers("L", c.clone().add(V(0, -0.15, 0))); setTimeout0(this, 0.7, () => { j.corps.mainVers("R", null); j.corps.mainVers("L", null); }); } s.jouer("corde", { g: 0.8 }); setTimeout0(this, 0.25, () => { o.sonner(1); s.jouer("cloche", { g: 1.15 }); this.ui.vibre([40, 60, 40]); });
    b.placer(1.9, 30.7, -Math.PI / 2 - 0.18); b.aller(-3, 30.0, 2.6); b.pied = 1; b.regard.set(-2.75, 1, 29.75); b.g.visible = true; b.voile.set(5.2, 9.0, 0.35); b.noir = 0.20; b.clair = 1; cam.poser([V(-4.7, EAU + 0.95, 26.4), V(-1.7, EAU + 2.1, 30.5), 56], [V(-5.1, EAU + 0.72, 26.0), V(-1.3, EAU + 3.1, 30.5), 60], 5, { courbe: "part" }); setTimeout0(this, 0.9, () => (b.fige = true)); await this.attends(3.0); s.jouer("cloche", { g: 0.9 }); o.sonner(0.7); await this.attends(1.3);
    // il se penche vers le pieu : une ombre qui descend, un seul regard, bref, et l'amarre qui ne tient plus rien
    const A = this.x.A; b.nezV = () => V(A.x + 0.62, A.y + 1.02, A.z + 0.1); b.pencheV = 1; b.profil = 0.35; b.noir = 0.10; b.clair = 1.15; b.voile.set(5.5, 8.5, 0.5); b.regard.set(A.x, A.y, A.z); this.vie[4].set(A.x, A.z, 3.4, 0); s.jouer("aile", { g: 0.4 }); this.fais(null); j.pos.set(-2.2, 0, 27.6); j.cap = 0.1; j.corps.racine.visible = false; cam.poser([V(-5.9, EAU + 1.05, 25.4), V(-2.85, EAU + 2.75, 30.0), 47], [V(-5.6, EAU + 1.10, 25.8), V(-3.05, EAU + 2.15, 29.8), 41], 6.6, { courbe: "net" }); await this.attends(3.1); b.pres = true; b.ouvertV = 1; s.jouer("bec", { g: 0.5 });
    await this.attends(0.7); { let k = 0; const fin = this.pendant((dt) => { k = Math.min(1, k + dt / 2.2); b.calme = k; this.vie[4].w = k; if (k >= 1) fin(); }); } s.jouer("souffle", { g: 0.35, vitesse: 0.5 }); await this.attends(1.5); b.ouvertV = 0; await this.attends(0.8); b.pres = false;
    s.jouer("corde", { g: 0.5 }); b.g.visible = false; o.tomber(V(A.x - 0.62, A.y + 1.25, A.z - 0.75), A.y - 0.62); b.grisV = 0; b.regard.set(-9.2, EAU, 13.6); this.lantPosee = true; o.lanterne.visible = false; o.lampe = V(-7.2, 1.15, 12.4); o.lant = 0; o.lantV = 2.6; cam.poser([V(-6.05, 0.66, 11.85), V(-8.80, 0.50, 13.50), 47], [V(-6.35, 0.62, 12.0), V(-8.90, 0.50, 13.45), 44], 3.4, { courbe: "net" });
    // puis son regard traverse l'eau, et s'arrête sur la vieille barque
    this.vie[4].w = 0; await this.dit(DIT.poser[0], { quand: 0.5, s: 2.9 }); this.lantPosee = false; o.lampe = null; o.lantV = o.lant = 0; b.g.visible = true;
    // c'est l'heure : il repart, et le jour se lève
    b.grisV = 0; b.nezV = null; b.pencheV = b.penche = 0; b.profil = 0; b.fige = false; b.voile.set(3.0, 7.0, 0.7); b.noir = 0.3; this.o.uBr.uF.value = 1.4; b.regard.set(16, 5.5, 66); b.placer(1.2, 33.6, 0.45); b.oeil.copy(b.regard); b.aller(11, 60, 2.4); this.h.vise = 2; this.h.vite = 0.13; s.jouer("aube", { g: 0.9, retard: 0.8 }); this.o.uLu.uI.value = 0; cam.poser([V(-3.9, EAU + 1.5, 26.2), V(1.4, EAU + 3.2, 38), 55], [V(-4.3, EAU + 1.7, 25.2), V(2.6, EAU + 3.7, 40), 52], 11); await this.dit(DIT.cloche[0], { quand: 2.4 }); await this.attends(3.2);
  }
  // la bête et son œil. Fermé, on avance. Ouvert, on ne bouge plus : immobile, on n'existe pas.
  bete() {
    const { b, j, s, o } = this, poste = [V(-0.2, 0, 38.5), V(1.6, 0, 37.5), V(0.6, 0, 40.0), V(2.0, 0, 38.8)]; let n = 0, c = 2.6, ouvre = false, vu = 0, pas = 0, fois = 0; b.placer(3.4, 38.5, -Math.PI / 2); b.aller(poste[0].x, poste[0].z, 2.7); b.voile.set(5.0, 9.0, 0.25); b.noir = 0.16; b.clair = 1; this.arret = false; b.regard.set(-3, EAU + 1, 26); b.ouvertV = b.ouvert = 0;
    const fin = this.pendant((dt) => {
      if (this.arret) { b.grisV = 0; b.ouvertV = 0; o.lantV = 1; this.ui.gris(0); fin(); return; }
      const pres = this.l.surPonton(j.pos.x, j.pos.z) && j.pos.z > 15.2; c -= dt; pas += dt; this.cam.haut = pres ? doux(j.pos.z, 24.5, 29.2) : 0; if (!ouvre && b.loin() < 0.6 && b.pasT >= 1 && pas > 7) { pas = 0; n = (n + 1) % poste.length; b.aller(poste[n].x, poste[n].z, 2.7); }
      if (c < 0) { ouvre = !ouvre; if (ouvre) { fois += pres ? 1 : 0; c = fois === 1 && pres ? 4.2 : 2.6 + Math.random() * 0.6; s.jouer("bec", { g: 0.6, ou: b.nez, portee: 30 }); s.jouer("gris", { g: 0.4, retard: 0.3 }); } else c = 3.8 + Math.random() * 1.2; }
      b.profil += ((pres ? 1.12 : 0) - b.profil) * Math.min(1, dt * 1.6); b.ouvertV = ouvre ? 1 : 0; b.rayon = 2.1; b.grisV = ouvre && b.ouvert > 0.5 ? 0.95 : 0; if (pres) b.regard.set(j.pos.x, EAU + 1.2, j.pos.z); else b.regard.set(-3 + Math.sin(this.t * 0.3) * 4, EAU + 0.5, 21);
      const dedans = pres && ouvre && b.gris > 0.45 && Math.hypot(b.oeil.x - j.pos.x, b.oeil.z - j.pos.z) < b.rayon; if (pres && ouvre && !this.prevenu) { this.prevenu = true; this.dit(DIT.immobile[0], { quand: 0 }); }
      vu = dedans && j.v > 0.35 ? vu + dt : Math.max(0, vu - dt * 0.9); o.lantV = dedans ? 0.6 : 1; this.ui.gris(borne(vu / 0.9, 0, 1) * 0.8 + (dedans ? 0.12 : 0)); this.dedans = dedans; if (vu > 0.9 && !this.pris) { this.pris = true; vu = 0; ouvre = false; c = 4.5; this.perdre(); }
    });
  }
  // il t'a vu : tout devient gris, la lanterne s'éteint, on se réveille au bord. On ne perd rien.
  async perdre() { const { s, j, o, b } = this; this.libre = false; j.v = 0; this.fais("sursaut", null, { une: true }); s.jouer("cri", { g: 0.8 }); o.lantV = 0; this.cam.secousse = 0.8; this.ui.gris(1); await this.attends(0.5); this.ui.voile(1, 0.5); await this.attends(1.1); const x = this.pontonFait ? -3 : j.porte ? -3 : -3; j.pos.set(x, 0, this.pontonFait ? 24.9 : 15.3); j.y = this.l.pied(j.pos.x, j.pos.z); j.cap = 0; this.fais(null); this.cam.lacet = Math.PI; this.ui.gris(0); this.ui.voile(0, 0.9); o.lantV = 1; this.libre = true; await this.attends(1.2); this.pris = false; }

  // ---- 5. la barque
  async laBarque() {
    const { cam, i, s, j, o, b, x } = this; this.etape = "barque"; j.corps.racine.visible = true; b.grisV = 0; b.g.visible = false; b.fige = false; b.nezV = null; this.h.vise = 2; if (this.h.h < 0.5) { this.h.poser(1.2); j.pos.set(-3, 0, 29.2); this.l.troubouche = true; this.pontonFait = true; } this.poserPlanches(); o.volee.visible = true; o.uOi.uDepart.value = U.uTemps.value + 1.5; s.nappe("oiseaux", 0.8, 5); s.nappe("vent", 0.7, 3); s.nappe("grenouilles", 0.35, 6); this.chant = true; o.lantV = 0; this.vers(3, -3, 20, 14, 1, 5); this.vers(4, 0, 32, 16, 1, 5); this.ui.gris(0); setTimeout0(this, 5, () => { U.uVieG.value = 0.55; });
    i.racine.position.set(-2.9, this.l.pied(-2.9, 13.6), 13.6); this.iMode = "debout"; this.iCap = 0.05; this.iVa = V(-6.0, 0, 11.5); this.iV = 1.25; this.regardLibre = true; if (this.reste !== 1) this.elanRestant(1); o.elan[0].o.visible = true;
    this.libre = true; j.cap = Math.atan2(-9.3 - j.pos.x, 13.2 - j.pos.z); cam.suivre(j, { fondu: 0, lacet: Math.atan2(j.pos.x + 9.3, j.pos.z - 13.2) }); const B = V(-8.6, x.p0.y + 0.55, 13.5);
    this.dit(DIT.poser[1], { quand: 1.6 });
    // la dernière lueur entre dans le bois
    let dedans = false; await this.geste1({ ou: B, mot: "Réparer", tenir: 1.8, pres: 2.3, pendant: (k, dt, oui) => { const e = o.elan[0]; if (oui && !dedans) { dedans = true; e.force = 26; e.but = B; s.jouer("lanterne", { g: 0.4 }); } if (!oui && dedans && k < 0.05) { dedans = false; this.elanRestant(1); } x.reparer(k * 0.35); } }); this.libre = false; j.v = 0; j.fait = null; j.corps.racine.visible = false; this.reste = 0; { const E = o.elan[0]; E.o.visible = true; E.fin = 1; E.force = 30; E.but = () => { const q = x.bouts.find((m, i) => doux(x.repare, i * 0.2, 0.5 + i * 0.2) < 1) || x.bouts[2]; return q.position.clone().add(V(0.12, 0.10, 0.10)); }; setTimeout0(this, 2.8, () => (E.fin = 0)); setTimeout0(this, 3.05, () => { E.o.visible = false; E.fin = 1; }); }
    o.lanterne.visible = false; cam.poser([V(-5.95, x.p0.y + 1.95, 11.9), V(-8.72, x.p0.y + 0.22, 13.40), 48], [V(-6.20, x.p0.y + 1.80, 12.05), V(-8.75, x.p0.y + 0.26, 13.38), 45], 4); s.jouer("apaisement", { g: 0.5 }); { let k = 0.35, n = 0; const fin = this.pendant((dt) => { k = Math.min(1, k + dt / 2.3); x.reparer(k); if (k > 0.55 + n * 0.17) { n++; s.jouer("planche", { g: 0.9, vitesse: 0.9 + n * 0.08 }); this.cam.secousse = 0.12; } if (k >= 1) fin(); }); } this.vers(5, -9.3, 13.3, 9, 1, 4); await this.attends(3.1);
    // on la pousse à l'eau
    this.libre = false; j.corps.racine.visible = true; const poupe = V(-9.14, x.p0.y + 0.50, 11.36); j.pos.set(-8.92, 0, 10.65); j.cap = -0.38; j.corps.mainVers("R", poupe.clone().add(V(0.10, 0.02, 0.06))); j.corps.mainVers("L", poupe.clone().add(V(-0.14, 0.02, 0.02))); j.corps.vise = V(-9.6, x.p0.y + 0.4, 13.6); j.fait = null; j.pose = { ...POSES.debout, spine: [27, 0, 0], chest: [11, 0, 0], upper_arm_L: [-52, 0, 8], upper_arm_R: [-52, 0, -8], thigh_L: [-26, 0, 0], shin_L: [22, 0, 0], thigh_R: [12, 0, 0] }; cam.poser([V(-5.9, x.p0.y + 1.75, 6.5), V(-9.35, x.p0.y + 0.75, 13.0), 46], [V(-6.05, x.p0.y + 1.75, 6.75), V(-9.35, x.p0.y + 0.75, 13.0), 44], 6); let g = 0;
    await this.geste1({ ou: V(-9.75, x.p0.y + 0.75, 12.9), mot: "Pousser", tenir: 1.5, meme: true, pendant: (k, dt, oui) => { x.g.position.y = x.p0.y + (oui ? Math.sin(this.t * 34) * 0.006 : 0); if (oui && (g -= dt) < 0) { g = 0.7; s.jouer("planche", { g: 0.35, vitesse: 0.5 }); } } }); s.jouer("seau", { g: 0.9, vitesse: 0.6, retard: 0.9 }); this.ui.vibre(25); let finG; { let k = 0.001; const fin = finG = this.pendant((dt) => { k = Math.min(1, k + dt / 13); x.glisser(k); if (k < 0.085) { const D = x.g.position.clone().sub(x.p0); j.pos.x = -8.92 + D.x; j.pos.z = 10.65 + D.z; j.corps.mainVers("R", poupe.clone().add(V(0.10, 0.02, 0.06)).add(D)); j.corps.mainVers("L", poupe.clone().add(V(-0.14, 0.02, 0.02)).add(D)); } if (k >= 1) fin(); }); setTimeout0(this, 1.2, () => { this.fais(null); j.corps.mainVers("L", null); j.corps.mainVers("R", null); }); }
    { const B = x.g.position, q = () => V(B.x - 0.25, B.y + 0.35, B.z - 0.2); const q2 = () => q().lerp(V(-9.0, x.p0.y + 1.1, 11.4), 0.42); await this.attends(0.9); cam.poser([V(-6.05, x.p0.y + 1.75, 6.75), q2, 44], [V(-6.35, x.p0.y + 2.05, 6.3), q2, 43], 5.4, { fondu: 1.2 }); } await this.attends(4.5);
    // au bout du ponton : un oiseau ordinaire
    this.vers(4, -3, 30, 18, 1, 3); finG(); x.glisser(1); b.petit(-4.78, 29.06, -1.04); this.pendant(() => { if (!b.vol) { b.sol = x.pont(); } }); b.noirPetit = 0.42; b.calme = 1; b.regard.set(-10.8, EAU + 1.2, 34.6); s.nappe("grenouilles", 0.8, 3); cam.poser([V(-8.6, EAU + 1.25, 23.4), V(-4.35, EAU + 0.95, 29.1), 34], [V(-8.3, EAU + 1.15, 23.8), V(-4.45, EAU + 0.98, 29.1), 30], 4.4, { courbe: "net" }); await this.attends(1.7); b.regard.set(-7, EAU + 0.8, 20); await this.attends(2.2);
    { const p = i.racine.position; this.iVa = null; j.corps.racine.visible = false; p.set(-6.4, this.l.pied(-6.4, 14.0), 14.0); i.racine.rotation.y = 0.35; this.iCap = 0.25; } this.regardLibre = false; i.vise = V(-3, EAU + 1, 30); i.visageV.triste = 0; i.visageV.sourire = 0.2; { const p = i.racine.position, d = V(-3.05 - p.x, 0, 30 - p.z).normalize(), g = V(d.z, 0, -d.x), y = p.y; this.iCap = i.racine.rotation.y = Math.atan2(d.x, d.z) - 0.25; cam.poser([p.clone().addScaledVector(d, 1.2).addScaledVector(g, -0.60).setY(y + 2.02), p.clone().addScaledVector(d, 14).addScaledVector(g, 1.0).setY(y + 1.25), 32], [p.clone().addScaledVector(d, 1.8).addScaledVector(g, -0.64).setY(y + 2.04), p.clone().addScaledVector(d, 14).addScaledVector(g, 1.0).setY(y + 1.75), 32], 6, { courbe: "net" }); } i.racine.visible = false; setTimeout0(this, 2.6, () => { b.envoler(V(0.35, 0, 2.6), 0.95); s.jouer("aile", { g: 0.7 }); }); await this.dit(DIT.petit[0], { quand: 0.4 }); await this.attends(3.4); i.racine.visible = true;
  }

  // ---- 6. le chemin du pont : on le reprend en marchant
  async leChemin() {
    const { cam, i, s, j, o, x, l } = this; this.etape = "chemin"; j.corps.racine.visible = true; if (x.k < 1) { x.glisser(1); this.poserPlanches(); l.troubouche = this.pontonFait = true; this.h.poser(1.8); this.b.petit(-3.05, 30.0, 0.55); this.vers(3, -3, 20, 14, 1, 0.1); this.vers(4, -3, 30, 18, 1, 0.1); i.racine.position.set(-6.4, l.pied(-6.4, 14.0), 14.0); this.iMode = "debout"; } o.lantV = 0; this.h.vise = 2; this.h.vite = 0.2; U.uVieG.value = Math.max(U.uVieG.value, 0.45); this.fais(null); j.corps.vise = null;
    j.pos.set(-7.6, 0, 11.4); j.cap = -2.3; this.iCap = -2.2; s.jouer("apaisement", { g: 0.4 }); this.dit(DIT.chemin[0], { quand: 0.7 });
    // chaque pas rouvre le chemin et lui rend sa couleur
    l.cheminOuvert = true; let loin = -8.2, n = 0; const ou = this.pendant(() => { loin = Math.min(loin, j.pos.x - 1.9); ronce.value += (loin - ronce.value) * 0.06; if (j.pos.x < -8.5 - n * 3.6 && n < 4) { this.vers([2, 1, 0, 5][n], j.pos.x - 1.6, 5.2 + 3 * doux(j.pos.x, -17, -6), 6.5, 1, 2.6); s.jouer("lanterne", { g: 0.16, vitesse: 0.8 + n * 0.12 }); n++; } }); ronce.value = -8.2;
    this.libre = true; cam.suivre(j, { fondu: 0, lacet: Math.atan2(j.pos.x + 14, j.pos.z - 6.2) }); this.regardLibre = true; const F = x.F; await this.geste1({ ou: V(F.x + 0.2, F.y + 0.75, F.z), mot: "Regarder", pres: 2.5 }); this.libre = false; j.v = 0; ou(); ronce.value = -30; this.tais();
    // un feu tout prêt, que personne n'a allumé
    j.pos.set(F.x + 1.5, 0, F.z + 1.15); j.cap = -2.2; j.y = l.pied(j.pos.x, j.pos.z); j.corps.vise = F.clone(); this.fais(null, GENOU); j.corps.racine.visible = false; s.nappe("oiseaux", 0.25, 2); cam.poser([V(F.x + 2.05, F.y + 1.45, F.z + 1.75), V(F.x + 0.02, F.y + 0.12, F.z + 0.02), 44], [V(F.x + 1.60, F.y + 1.10, F.z + 1.50), V(F.x + 0.12, F.y + 0.14, F.z - 0.02), 40], 6.5, { fondu: 0 }); await this.dit(DIT.foyer[0], { quand: 1.4 }); await this.attends(0.4);
    { const p = i.racine.position; p.set(-21.40, l.pied(-21.40, 5.35), 5.35); this.iMode = "genou"; this.iVa = null; i.racine.rotation.y = this.iCap = 1.32; i.prendre(ACCROUPIE, 0); i.poidsClip = 0; i.mainVers("R", null); if (i.main.R) i.main.R.f = 0; i.miclos = 0.32; i.avance(0.02); this.regardLibre = false; i.vise = F.clone(); i.visageV.sourire = 0; i.visageV.triste = 0.35; await this.attends(0.05); cam.poser([V(-18.92, F.y + 0.74, 6.30), V(-21.20, F.y + 0.84, 5.42), 44], [V(-19.10, F.y + 0.84, 6.22), V(-21.22, F.y + 0.92, 5.42), 40], 6, { courbe: "net" }); setTimeout0(this, 1.9, () => { i.vise = V(F.x + 7, F.y + 1.9, F.z + 9); i.visageV.sourcils_haut = 0.45; }); } await this.dit(DIT.foyer[1], { quand: 0.4 });
  }

  // ---- 7. on se quitte : chacun son feu, et les pas que personne n'a vus
  async fin() {
    const { cam, i, s, j, l, x, h, f } = this; this.etape = "fin"; this.libre = false; this.b.g.visible = false; x.glisser(1); l.cheminOuvert = true; ronce.value = -30; if (h.h < 1.5) h.poser(1.9); h.vise = 2; h.vite = 0.05; U.uVieG.value = Math.max(U.uVieG.value, 0.6); this.o.lantV = 0; this.o.lanterne.visible = false; [2, 1, 0, 5].forEach((k, n) => { if (this.vie[k].w === 0 || this.vie[k].x > -9) this.vers(k, -11 - n * 3.6, 5.8, 7, 1, 0.1); });
    this.iMode = "debout"; this.iVa = null; this.regardLibre = false; const p = i.racine.position; this.iMode = "debout"; i.mainVers("R", null); i.main.R && (i.main.R.f = 0); p.set(-19.35, l.pied(-19.35, 6.55), 6.55); i.racine.rotation.y = this.iCap = 0.95; i.vise = V(-17.9, 1.62, 6.9); i.visageV.triste = 0; i.visageV.sourcils_haut = 0; i.visageV.sourire = 0.4; i.miclos = 0.22; j.corps.racine.visible = false; this.fais(null); await this.attends(0.05); const y = p.y;
    cam.poser([V(-17.55, y + 1.60, 7.95), V(-19.72, y + 1.42, 6.56), 46], [V(-17.70, y + 1.60, 7.90), V(-19.77, y + 1.43, 6.56), 43], 5.5, { courbe: "net" }); setTimeout0(this, 2.6, () => { i.vise = V(-18.55, 1.60, 8.35); i.visageV.sourire = 0.55; }); await this.dit(DIT.chemin[1], { quand: 0.5 });
    // il part vers le pont ; la lampe d'Osmin est allumée
    j.corps.racine.visible = true; j.pos.set(-21.7, 0, 5.75); j.y = l.pied(j.pos.x, j.pos.z); j.cap = -1.66; const pas = this.pendant((dt) => { j.v = 1.35; j.pos.x += Math.sin(j.cap) * 1.25 * dt; j.pos.z += Math.cos(j.cap) * 1.25 * dt; }); p.set(-19.15, l.pied(-19.15, 5.75), 5.75); i.racine.rotation.y = this.iCap = -1.75; i.vise = () => j.corps.point("head"); i.visageV.sourire = 0.2; s.nappe("vent", 0.9, 2); s.jouer("motif_nuit", { g: 0.5, retard: 1.6 });
    cam.poser([V(-19.0, y + 1.60, 7.20), V(-23.2, y + 1.36, 5.55), 50], [V(-19.2, y + 1.80, 7.10), V(-25.0, y + 1.42, 4.8), 45], 7, { courbe: "net" }); await this.attends(4.6); pas(); j.v = 0; j.corps.racine.visible = false;
    // elle, elle garde le feu : le sien, dans les quatre murs, et la soupe à côté
    this.assise(); f.force = f.vise = 0.62; f.rougeV = 0.7; s.nappe("feu", 0.8, 0.5); this.pres(1.5, 1); i.vise = V(0.1, 0.25, 0.1); i.miclos = 0; i.visageV.sourire = 0.35; this.vers(0, 0, -0.6, 5.2, 1, 0.1); cam.poser([V(1.55, 1.30, 2.75), V(-0.52, 0.66, -0.35), 50], [V(1.95, 1.62, 3.55), V(-0.45, 0.86, -0.35), 50], 6, { courbe: "net" }); await this.dit(DIT.chemin[2], { quand: 0.5 }); await this.attends(0.6); i.racine.visible = false; f.force = f.vise = 0; s.nappe("feu", 0, 1);
    // il n'y a que nous pour voir les pas
    h.poser(1.72); h.vise = 1.5; h.vite = 0.012; const e = x.pasOu.getPointAt(0.30); e.y = l.sol(e.x, e.z); s.nappe("oiseaux", 0.15, 3);
    cam.poser([V(e.x + 0.10, e.y + 0.62, e.z - 1.15), V(e.x + 0.02, e.y + 0.04, e.z + 0.12), 40], [V(...VUE[0]), V(...VUE[1]), VUE[2]], 5.6, { courbe: "part" }); await this.attends(5.6); cam.poser([V(...VUE[0]), V(...VUE[1]), VUE[2]], [V(VUE[0][0] + 0.12, VUE[0][1] - 0.10, VUE[0][2] + 0.45), V(...VUE[1]), VUE[2] - 2], 14); await this.attends(0.8); this.ui.final();
  }
  poserPlanches() { if (this.l.troubouche) this.o.planches.forEach((q, k) => { q.position.set(-3 + ((k * 7) % 3 - 1) * 0.04, EAU + 0.545, 22.86 + k * 0.262); q.rotation.set(0, (k % 2 ? 0.03 : -0.02), 0); }); }
}
const VUE = [[-22.0, 1.66, 0.35], [-20.30, 0.42, 9.0], 75];      // le foyer inconnu, les pas, le lac et la Cime : l'image sur laquelle on se quitte
// plus tard, sans attendre ; oublié si la personne passe la scène
function setTimeout0(jeu, s, f) { if (!jeu.saute) jeu.attentes.push({ fin: jeu.t + s, ok: f, plus: true }); }
