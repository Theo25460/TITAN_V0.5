// Les corps. Un squelette, des poses décrites en degrés dans le repère du personnage, un amorti par articulation : on ne passe jamais d'un geste à l'autre d'un coup.
// Le regard, le souffle, le clignement et les mains qui visent un point s'ajoutent par-dessus. Un clip venu de Blender peut remplacer la pose, articulation par articulation.
import * as T from "../lib/three.mjs";
import * as L from "./lumiere.mjs";

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), Q = () => new T.Quaternion(), R = Math.PI / 180, X = V(1), Y = V(0, 1), Z = V(0, 0, 1);
const a = V(), b = V(), c = V(), d = V(), q1 = Q(), q2 = Q(), q3 = Q(), eu = new T.Euler(0, 0, 0, "YXZ");
const borne = (v, m, M) => Math.max(m, Math.min(M, v));

export class Corps {
  constructor(racine, clips = [], { hauteur = 1.65 } = {}) {
    this.racine = racine; this.os = {}; this.ordre = []; this.haut = hauteur; this.t = Math.random() * 9;
    racine.traverse((o) => { if (o.isBone || o.userData.os) { this.os[o.name] = o; this.ordre.push(o); } });
    racine.updateMatrixWorld(true); const inv = racine.getWorldQuaternion(Q()).invert(), ri = racine.matrixWorld.clone().invert();
    this.repos = {}; this.pose = {}; this.cible = {}; this.plus = {};
    for (const o of this.ordre) { const m = inv.clone().multiply(o.getWorldQuaternion(Q())), p = o.parent ? inv.clone().multiply(o.parent.getWorldQuaternion(Q())) : Q(); this.repos[o.name] = { local: o.quaternion.clone(), pos: o.position.clone(), modele: m, parent: p, pi: p.clone().invert(), lieu: o.getWorldPosition(V()).applyMatrix4(ri), fixe: Q() }; this.pose[o.name] = [0, 0, 0]; this.cible[o.name] = [0, 0, 0]; }
    // les bras sont ramenés le long du corps, quelle que soit la pose de départ du modèle
    for (const s of ["_L", "_R"]) { const f = ["upper_arm", "forearm", "hand"].map((n) => this.repos[n + s]), mi = this.repos["fingers_1" + s] || this.repos["index_1" + s]; if (!f[0] || !f[1] || !f[2]) continue; const dir = [f[1].lieu.clone().sub(f[0].lieu), f[2].lieu.clone().sub(f[1].lieu)]; dir.push(mi ? mi.lieu.clone().sub(f[2].lieu) : dir[1].clone());
      let av = Q(); for (let i = 0; i < 3; i++) { const v = dir[i].normalize().applyQuaternion(av); const q = Q().setFromUnitVectors(v, V(0, -1, 0)); f[i].fixe.copy(q); av.premultiply(q); } }
    this.mixer = clips.length ? new T.AnimationMixer(racine) : null; this.clips = {}; for (const k of clips) { const n = this.mixer.clipAction(k); this.clips[k.name] = n; } this.poidsClip = 0; this.actuel = null; this.clip0 = {};
    this.vise = null; this.force = 0; this.forceV = 1; this.regardQ = Q(); this.oeilQ = Q(); this.vitesse = 6; this.souffleF = 1; this.main = {}; this.visage = {}; this.visageV = {}; this.parle = 0; this.clin = 2; this.brusque = 0;
    this.morphes = []; racine.traverse((o) => { if (o.morphTargetDictionary) this.morphes.push(o); });
    this.hanche = V(); this.hancheV = V(); this.ici = new T.Vector4(1, 1, 1, 1);
  }
  // ---- poses
  prendre(p, vite) { for (const k in this.cible) this.cible[k] = p[k] || p[k.replace(/_[LR]$/, "")] || [0, 0, 0]; const h = p.bassin || [0, 0, 0]; this.hancheV.set(h[0], h[1], h[2]); if (vite === 0) for (const k in this.pose) this.pose[k] = [...this.cible[k]], this.hanche.copy(this.hancheV); else if (vite) this.vitesse = vite; }
  jouer(nom, { fondu = 0.45, une = false, vitesse = 1, phase = null } = {}) {
    const n = this.clips[nom]; if (!n) { this.poidsVise = 0; return false; } this.poidsVise = 1; if (this.actuel === n) { n.timeScale = vitesse; return true; }
    n.reset(); if (phase !== null) n.time = (phase % 1) * n.getClip().duration; n.setLoop(une ? T.LoopOnce : T.LoopRepeat, une ? 1 : Infinity); n.clampWhenFinished = une; n.timeScale = vitesse; n.enabled = true; n.setEffectiveWeight(1); n.play(); if (this.actuel) this.actuel.crossFadeTo(n, fondu, false); this.actuel = n; return true;
  }
  lacher() { this.poidsVise = 0; }
  phase() { return this.actuel ? this.actuel.time / this.actuel.getClip().duration : 0; }
  point(nom, v = V()) { return this.os[nom] ? this.os[nom].getWorldPosition(v) : v.copy(this.racine.position).setY(this.racine.position.y + 1.4); }
  mainVers(s, p, f = 1) { this.main[s] ||= { p: V(), f: 0, v: 0 }; if (p) this.main[s].p.copy(p); this.main[s].v = p ? f : 0; }

  avance(dt) {
    this.t += dt; const t = this.t, k = 1 - Math.exp(-dt * this.vitesse), w = (this.poidsClip += ((this.poidsVise || 0) - this.poidsClip) * Math.min(1, dt * 4)); 
    // le regard et le souffle s'ajoutent par-dessus le geste : on repart chaque fois du geste nu, sinon ils s'accumulent
    if (this.mixer) { for (const o of this.ordre) { const z = (this.nu ||= new Map()).get(o); if (z) { o.quaternion.copy(z.q); o.position.copy(z.p); } } for (const m of this.morphes) if (m.userData.nu) m.morphTargetInfluences.splice(0, m.userData.nu.length, ...m.userData.nu); this.mixer.update(dt); for (const o of this.ordre) { let z = this.nu.get(o); if (!z) this.nu.set(o, (z = { q: Q(), p: V() })); z.q.copy(o.quaternion); z.p.copy(o.position); } for (const m of this.morphes) m.userData.nu = [...m.morphTargetInfluences]; }
    const sw = w > 0.01, r = Math.sin(t * 1.55) * this.souffleF, l = (f, p) => Math.sin(t * f + p) * 0.6 + Math.sin(t * f * 1.73 + p * 2.1) * 0.4;
    this.hanche.lerp(this.hancheV, k);
    for (const o of this.ordre) {
      const n = o.name, p = this.pose[n], g = this.cible[n], z = this.repos[n]; if (!z) continue; p[0] += (g[0] - p[0]) * k; p[1] += (g[1] - p[1]) * k; p[2] += (g[2] - p[2]) * k;
      let x = p[0], y = p[1], e = p[2]; const u = this.plus[n]; if (u) { x += u[0]; y += u[1]; e += u[2]; }
      if (n === "chest") { x -= r * 1.5; y += l(0.31, 1) * 1.1; } else if (n === "spine") { x += l(0.23, 2) * 0.8; e += l(0.19, 4) * 0.7; } else if (n.startsWith("shoulder")) e += (n.endsWith("L") ? 1 : -1) * r * 1.3; else if (n === "head") { x += r * 0.7 + l(0.41, 5) * 1.1; y += l(0.27, 3) * 1.4; e += l(0.33, 7) * 0.9; }
      eu.set(x * R, y * R, e * R); q1.setFromEuler(eu).multiply(z.fixe); q2.copy(z.pi).multiply(q1).multiply(z.parent).multiply(z.local);
      if (sw) o.quaternion.slerp(q2, 1 - w); else o.quaternion.copy(q2);
      if (n === "hips") { b.copy(this.hanche).multiplyScalar(this.haut / 1.65).applyQuaternion(z.pi); a.copy(z.pos).add(b); if (sw) o.position.lerp(a, 1 - w); else o.position.copy(a); } else if (!sw && !this.mixer) o.position.copy(z.pos);
    }
    this.racine.updateMatrixWorld(true);
    for (const s in this.main) { const m = this.main[s]; m.f += (m.v - m.f) * Math.min(1, dt * 5); if (m.f > 0.01) this.atteindre(s, m.p, m.f); }
    this.jointF = (this.jointF || 0) + ((this.joint ? 1 : 0) - (this.jointF || 0)) * Math.min(1, dt * 5); if (this.jointF > 0.01) for (const s of ["L", "R"]) this.poserMain(s, JOINTES[s], this.jointF);
    this.poingF = (this.poingF || 0) + ((this.poing ? 1 : 0) - (this.poingF || 0)) * Math.min(1, dt * 7); if (this.poingF > 0.01 && this.os.forearm_R) {   /* la main prolonge l'avant-bras ; plus il se lève, plus on voit le dos de la main et les doigts repliés */
      const u = this.os.hand_R.getWorldPosition(V()).sub(this.os.forearm_R.getWorldPosition(V())).normalize().applyQuaternion(this.racine.getWorldQuaternion(Q()).invert()), c = Math.hypot(u.x, u.z);
      this.poserMain("R", { ...POING, doigts: [u.x * 0.8 + 0.08, u.y * 0.8 - 0.30, u.z * 0.8], dos: [POING.dos[0], POING.dos[1] + POING.leve * c, 0.10] }, this.poingF);
    }
    this.voir(dt); this.figure(dt);
  }
  // la main elle-même : où vont les doigts, où regarde son dos, et de combien ils se plient (repère du corps : x à sa gauche, y en haut, z devant)
  poserMain(s, { doigts, dos, plie, index, pouce }, f) {
    const m = this.os["hand_" + s], d1 = this.os["fingers_1_" + s], po = this.os["thumb_1_" + s]; if (!m || !d1 || !po) return; const av = this.racine.getWorldQuaternion(Q()), O = m.getWorldPosition(V()), base = (u, w) => { u.normalize(); w.addScaledVector(u, -w.dot(u)).normalize(); return Q().setFromRotationMatrix(new T.Matrix4().makeBasis(u, w, V().crossVectors(u, w))); };
    const u = d1.getWorldPosition(V()).sub(O).normalize(), th = po.getWorldPosition(V()).sub(O), w = V().crossVectors(u, th).multiplyScalar(s === "L" ? -1 : 1).normalize(), q = base(V(...doigts).applyQuaternion(av), V(...dos).applyQuaternion(av)).multiply(base(u.clone(), w.clone()).invert());
    this.monde(m, Q().slerp(q, f)); m.updateMatrixWorld(true); const U = V(...doigts).applyQuaternion(av).normalize(), W = V(...dos).applyQuaternion(av), axe = V().crossVectors(U, W).normalize().negate();
    plie.forEach((g, k) => { const b = this.os[`fingers_${k + 1}_${s}`]; if (b) { this.monde(b, Q().setFromAxisAngle(axe, g * R * f)); b.updateMatrixWorld(true); } }); for (const [k, g] of (index || []).entries()) { const b = this.os[`index_${k + 1}_${s}`]; if (b) { this.monde(b, Q().setFromAxisAngle(axe, g * R * f)); b.updateMatrixWorld(true); } } if (pouce) { this.monde(po, Q().setFromAxisAngle(U, pouce * R * f)); po.updateMatrixWorld(true); }
  }
  // le bras va chercher un point : épaule, coude, main
  atteindre(s, but, f) {
    const h = this.os["upper_arm_" + s], v = this.os["forearm_" + s], m = this.os["hand_" + s]; if (!h || !v || !m) return;
    h.getWorldPosition(a); v.getWorldPosition(b); m.getWorldPosition(c); const l1 = a.distanceTo(b), l2 = b.distanceTo(c), B = d.copy(c).lerp(but, f).sub(a), D = borne(B.length(), 0.05, (l1 + l2) * 0.995); B.normalize();
    const av = this.racine.getWorldQuaternion(q3), pole = V(s === "L" ? 0.45 : -0.45, -0.75, -0.55).applyQuaternion(av); pole.addScaledVector(B, -pole.dot(B)).normalize();
    const A = (l1 * l1 + D * D - l2 * l2) / (2 * D), H = Math.sqrt(Math.max(0, l1 * l1 - A * A)), coude = a.clone().addScaledVector(B, A).addScaledVector(pole, H), fin = a.clone().addScaledVector(B, D);
    this.orienter(h, b.clone().sub(a), coude.clone().sub(a)); h.updateMatrixWorld(true); v.getWorldPosition(b); m.getWorldPosition(c); this.orienter(v, c.clone().sub(b), fin.sub(b)); v.updateMatrixWorld(true);
  }
  orienter(o, de, vers) { q1.setFromUnitVectors(de.normalize(), vers.normalize()); this.monde(o, q1); }
  monde(o, q) { o.parent.getWorldQuaternion(q2); q3.copy(q2).invert().multiply(q).multiply(q2); o.quaternion.premultiply(q3); }
  // le regard : les yeux d'abord, puis la tête, puis un peu le cou
  voir(dt) {
    const t = this.os.head; if (!t) return; const inv = this.racine.getWorldQuaternion(Q()), av = V(0, 0, 1).applyQuaternion(inv);
    this.force += ((this.vise ? this.forceV : 0) - this.force) * Math.min(1, dt * 3.2);
    const z = this.repos.head, dir = V(0, 0, 1).applyQuaternion(z.modele.clone().invert()).applyQuaternion(t.getWorldQuaternion(Q())); let but = Q();
    if (this.vise) this.viseP = (this.viseP || V()).copy(this.vise.isVector3 ? this.vise : this.vise());
    if (this.viseP && this.force > 0.005) {
      const o = this.point("eye_L", V()).add(this.point("eye_R", V())).multiplyScalar(0.5), w = this.viseP.clone().sub(o).normalize(), poitrine = V(0, 0, 1).applyQuaternion(this.repos.chest.modele.clone().invert()).applyQuaternion(this.os.chest.getWorldQuaternion(Q())); poitrine.y *= 0.3; poitrine.normalize();
      let lacet = Math.atan2(w.x, w.z) - Math.atan2(poitrine.x, poitrine.z); lacet = Math.atan2(Math.sin(lacet), Math.cos(lacet)); const lt = borne(lacet, -1.15, 1.15), pit = borne(Math.asin(borne(w.y, -1, 1)), -0.75, 0.6), base = Math.atan2(poitrine.x, poitrine.z) + lt;
      const g = V(Math.sin(base) * Math.cos(pit), Math.sin(pit), Math.cos(base) * Math.cos(pit)); but.setFromUnitVectors(dir, g); but = Q().slerp(but, this.force * 0.82);
    }
    this.regardQ.slerp(but, 1 - Math.exp(-dt * 4.5)); const n = this.os.neck; if (n) { this.monde(n, Q().slerp(this.regardQ, 0.35)); n.updateMatrixWorld(true); } this.monde(t, Q().slerp(this.regardQ, n ? 0.65 : 1)); t.updateMatrixWorld(true);
    for (const s of ["eye_L", "eye_R"]) { const e = this.os[s]; if (!e) continue; const u = V(0, 0, 1).applyQuaternion(this.repos[s].modele.clone().invert()).applyQuaternion(e.getWorldQuaternion(Q())); let q = Q(); if (this.viseP && this.vise) { const w = this.viseP.clone().add(this.saccade || (this.saccade = V())).sub(e.getWorldPosition(V())).normalize(); q.setFromUnitVectors(u, w); const an = 2 * Math.acos(borne(Math.abs(q.w), 0, 1)); if (an > 0.5) q = Q().slerp(q, 0.5 / an); } this.monde(e, q); e.updateMatrixWorld(true); }
    if (this.os.eye_L) { const e = V(0, 0, 1).applyQuaternion(this.repos.eye_L.modele.clone().invert()).applyQuaternion(this.os.eye_L.getWorldQuaternion(Q())), h = V(0, 1, 0).applyQuaternion(z.modele.clone().invert()).applyQuaternion(t.getWorldQuaternion(Q())); this.bas = (this.bas || 0) + (borne(-Math.asin(borne(e.dot(h), -1, 1)) / 0.40, 0, 1) - (this.bas || 0)) * Math.min(1, dt * 14); }   // la paupière suit l'œil qui descend
    if ((this.sac = (this.sac || 0) - dt) < 0) { this.sac = 0.5 + Math.random() * 1.9; this.saccade?.set((Math.random() - 0.5) * 0.09, (Math.random() - 0.5) * 0.06, (Math.random() - 0.5) * 0.09); }
  }
  // le visage : clignements, parole, humeur
  figure(dt) {
    this.clin -= dt; const cl = this.clin < 0.16 ? Math.sin((1 - Math.max(0, this.clin) / 0.16) * Math.PI) : 0; if (this.clin < 0) this.clin = Math.random() < 0.2 ? 0.28 : 1.8 + Math.random() * 3.6;
    this.voix = (this.voix || 0) + (this.parle - (this.voix || 0)) * Math.min(1, dt * 7);
    const t = this.t, bouche = this.parle * Math.max(0, 0.30 + 0.45 * Math.sin(t * 11.3) * Math.sin(t * 4.1 + 1) + 0.25 * Math.sin(t * 17.1)); this.bouche = (this.bouche || 0) + (bouche - (this.bouche || 0)) * Math.min(1, dt * 18);
    for (const k in this.visageV) this.visage[k] = (this.visage[k] || 0) + (this.visageV[k] - (this.visage[k] || 0)) * Math.min(1, dt * 2.6);
    let clip = 0; for (const m of this.morphes) { const c = m.morphTargetDictionary.cligne; if (c !== undefined) clip = Math.max(clip, this.poidsClip * (m.userData.nu?.[c] || 0)); }
    const ferme = Math.max(cl, clip, this.visage.cligne || 0, this.miclos || 0), M = { cligne: ferme, regard_bas: (this.bas || 0) * (1 - ferme), bouche_ouverte: this.bouche * 0.55 + (this.visage.bouche_ouverte || 0), souffle: Math.max(0, Math.sin(t * 1.55)) * 0.5 * this.souffleF }; for (const m of this.morphes) for (const n in m.morphTargetDictionary) {
      const c = m.morphTargetDictionary[n], geste = this.poidsClip * (m.userData.nu?.[c] || 0), mien = M[n] ?? this.visage[n] ?? 0;
      m.morphTargetInfluences[c] = n === "bouche_ouverte" ? Math.max(geste * this.voix, mien * 0.7) * 0.50 : n === "cligne" && this.poidsClip > 0.5 && this.actuel?.getClip().duration > 3 ? Math.max(geste, this.visage.cligne || 0, this.miclos || 0) : Math.max(geste, mien);
    }
    { let k = 0; for (const m of this.morphes) { const D = m.morphTargetDictionary, I = m.morphTargetInfluences; if (D.cligne !== undefined) k = Math.max(k, I[D.cligne] + 0.8 * (I[D.regard_bas] || 0)); } const f = (this.uFerme ||= this.racine.userData.ferme || this.racine.children.find((o) => o.userData.ferme)?.userData.ferme || { value: 0 }); f.value = Math.min(1, k); }
    if (this.os.jaw && !this.morphes.length) this.plus.jaw = [this.bouche * 7, 0, 0];
  }
}

// ---- les poses, en degrés : x pique du nez, y tourne à gauche, z penche. Bras le long du corps à zéro.
// les deux mains posées l'une sur l'autre
// le poing fermé sur l'anse de la lanterne
const POING = { dos: [-1, -0.10], leve: 0.3, plie: [-58, 36], index: [-50, 30], pouce: 0 };
const JOINTES = { L: { doigts: [-0.80, -0.42, 0.42], dos: [0.10, 0.55, 0.80], plie: [16, 20, 14] }, R: { doigts: [0.78, -0.50, 0.36], dos: [-0.12, 0.62, 0.76], plie: [22, 26, 18] } };
export const POSES = {
  debout: { spine: [2, 0, 0], chest: [2, 0, 0], upper_arm_L: [4, 0, 9], upper_arm_R: [4, 0, -9], forearm_L: [-14, 0, 0], forearm_R: [-14, 0, 0], thigh_L: [0, 6, 2], thigh_R: [0, -6, -2], fingers_1: [-14, 0, 0], fingers_2: [-18, 0, 0], index_1: [-8, 0, 0] },
  assise: { bassin: [0, -0.40, 0], hips: [-6, 0, 0], spine: [14, 0, 0], chest: [12, 0, 0], neck: [-4, 0, 0], head: [-6, 0, 0], thigh_L: [-82, 10, 0], thigh_R: [-86, -10, 0], shin_L: [92, 0, 0], shin_R: [84, 0, 0], foot_L: [-6, 0, 0], foot_R: [4, 0, 0], upper_arm_L: [-34, 0, 7], upper_arm_R: [-32, 0, -7], forearm_L: [-52, 24, 0], forearm_R: [-56, -24, 0], hand: [-4, 0, 0], fingers_1: [-18, 0, 0], fingers_2: [-22, 0, 0] },
};
export function poseMarche(ph, v, course = 0) {
  const s = Math.sin(ph), k = Math.cos(ph), A = (17 + 16 * course) * Math.min(1, v), g = (x) => Math.max(0, x);
  return { bassin: [Math.sin(ph) * 0.012, -0.012 - 0.022 * Math.abs(s) * v - course * 0.03, 0], hips: [2 + course * 5, -s * 5 * v, k * 1.6 * v], spine: [3 + course * 5, s * 4 * v, 0], chest: [2 + course * 3, s * 5 * v, 0], head: [-3 - course * 4, -s * 4 * v, 0],
    thigh_L: [-s * A - 4 * v, 2, 0], thigh_R: [s * A - 4 * v, -2, 0], shin_L: [6 + g(k) * (34 + 30 * course) * v, 0, 0], shin_R: [6 + g(-k) * (34 + 30 * course) * v, 0, 0], foot_L: [-6 * v + g(-s) * 16 * v, 0, 0], foot_R: [-6 * v + g(s) * 16 * v, 0, 0],
    upper_arm_L: [s * A * 0.75 + 2, 0, 8], upper_arm_R: [-s * A * 0.75 + 2, 0, -8], forearm_L: [-16 - 50 * course - g(-s) * 12 * v, 0, 0], forearm_R: [-16 - 50 * course - g(s) * 12 * v, 0, 0], fingers_1: [-16, 0, 0], fingers_2: [-20, 0, 0] };
}

// ce qui, dans un corps, appartient aux bras et aux jambes : de dos, la cape doit toujours passer devant
function brasDe(o) {
  const g = o.geometry, I = g.attributes.skinIndex, P = g.attributes.skinWeight, B = o.skeleton?.bones.map((b) => /arm|hand|index|middle|ring|pinky|thumb|finger/i.test(b.name)); if (!I || !P || !B?.some(Boolean)) return false; const a = new Float32Array(I.count), J = o.skeleton.bones.map((b) => /thigh|shin/i.test(b.name)), Y = g.attributes.position; let n = 0, y0 = 1e9, y1 = -1e9; for (let i = 0; i < I.count; i++) { const y = Y.getY(i); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  for (let i = 0; i < I.count; i++) { let s = 0, j = 0; for (let k = 0; k < 4; k++) { const b = I.getComponent(i, k), w = P.getComponent(i, k); if (B[b]) s += w; if (J[b]) j += w; } a[i] = s > 0.35 || (j > 0.6 && (Y.getY(i) - y0) / (y1 - y0) > 0.12) ? 1 : 0; n += a[i]; } if (!n) return false; g.setAttribute("aBras", new T.BufferAttribute(a, 1)); return true;
}

// ---- les matières d'un modèle venu de Blender
export function habiller(racine, ici, { voile = null, noir = null, cape = false } = {}) {
  const blanc = new T.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); blanc.needsUpdate = true; const face = { value: new T.Vector2(0, 1) }, front = V(0, 0, 0); front.ferme = racine.userData.ferme = { value: 0 }; const souffle = racine.userData.souffle = { value: 0 }; racine.traverse((o) => { if (o.isSkinnedMesh && !front.y) { const B = o.skeleton.bones, a = B.findIndex((b) => b.name === "eye_L"), b = B.findIndex((q) => q.name === "eye_R"); if (a >= 0 && b >= 0) { const M = o.skeleton.boneInverses, e = M[a].clone().invert().elements, f = M[b].clone().invert().elements; front.set((e[12] + f[12]) / 2, (e[13] + f[13]) / 2, (e[14] + f[14]) / 2); } } });
  racine.traverse((o) => {
    if (!o.isMesh) return; const bras = !voile && o.isSkinnedMesh && brasDe(o); const m = o.material, n = (m.name || "").toLowerCase(), tete = /^tete|^head/.test(n), peau = tete || /peau|skin|main|visage/.test(n) ? 1 : 0, oeil = /oeil|yeux|eye|iris|cornee/.test(n), poil = /cheveu|hair|sourcil|cil|barbe/.test(n);
    const carte = m.map || blanc, dec = m.alphaTest > 0 || m.transparent || poil && !!m.map;
    o.material = L.gens({ carte, normale: m.normalMap, deux2: !!m.normalMap?.isCompressedTexture, tete, poil, peau, rude: oeil ? 0.1 : peau ? 0.62 : poil ? 0.85 : 0.92, decoupe: dec, seuil: m.alphaTest || 0.45, couleur: V(m.color.r, m.color.g, m.color.b), oeil, voile, noir, teintes: !!o.geometry.attributes.color, ici: { value: ici }, deux: m.side === T.DoubleSide, lin: !tete && !poil && !oeil && !voile, vraie: poil ? 0.7 : 0, face: bras ? face : null, front, souffle: cape && !tete && bras && m.map ? souffle : null }); if (bras) o.onBeforeRender = () => { const e = racine.matrixWorld.elements; face.value.set(e[8], e[10]).normalize(); };
    o.frustumCulled = false; o.userData.ombre = !tete && !oeil && !poil;      // la capuche suffit à l'ombre de la tête
  });
}

// ---- un corps d'attente, pour régler la caméra et les gestes. Il n'est jamais montré.
export function attente(ici, { hauteur = 1.62, manteau = [0.10, 0.12, 0.14], peau = [0.55, 0.36, 0.27], cheveux = [0.05, 0.035, 0.03], femme = true } = {}) {
  const g = new T.Group(), O = {}, k = hauteur / 1.65, os = (n, p, x, y, z) => { const o = new T.Bone(); o.name = n; o.position.set(x * k, y * k, z * k); (p ? O[p] : g).add(o); O[n] = o; return o; };
  os("root", null, 0, 0, 0); os("hips", "root", 0, 0.92, 0); os("spine", "hips", 0, 0.12, 0); os("chest", "spine", 0, 0.18, 0); os("neck", "chest", 0, 0.24, -0.01); os("head", "neck", 0, 0.09, 0.01); os("jaw", "head", 0, 0.02, 0.03);
  for (const [s, i] of [["_L", 1], ["_R", -1]]) { os("eye" + s, "head", 0.031 * i, 0.075, 0.085); os("shoulder" + s, "chest", 0.05 * i, 0.19, 0); os("upper_arm" + s, "shoulder" + s, 0.12 * i, 0, 0); os("forearm" + s, "upper_arm" + s, 0, -0.27, 0); os("hand" + s, "forearm" + s, 0, -0.245, 0); os("fingers_1" + s, "hand" + s, 0, -0.09, 0); os("thigh" + s, "hips", 0.09 * i, -0.02, 0); os("shin" + s, "thigh" + s, 0, -0.43, 0); os("foot" + s, "shin" + s, 0, -0.41, 0); os("toe" + s, "foot" + s, 0, -0.05, 0.13); }
  const blanc = new T.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); blanc.needsUpdate = true; const M = {}, mat = (n, c, p = 0) => (M[n] ||= L.gens({ carte: blanc, couleur: V(...c), peau: p, rude: 0.85, ici: { value: ici } }));
  const met = (o, r1, r2, L0, x, y, z, m, ex = 1, ez = 1) => { const h = new T.Mesh(new T.CylinderGeometry(r1 * k, r2 * k, L0 * k, 12, 3), m); h.position.set(x * k, y * k, z * k); h.scale.set(ex, 1, ez); O[o].add(h); h.frustumCulled = false; h.layers.enable(1); return h; };
  const boule = (o, r, x, y, z, m, ex = 1, ey = 1, ez = 1) => { const h = new T.Mesh(new T.SphereGeometry(r * k, 18, 14), m); h.position.set(x * k, y * k, z * k); h.scale.set(ex, ey, ez); O[o].add(h); h.frustumCulled = false; h.layers.enable(1); return h; };
  const MA = mat("m", manteau), PE = mat("p", peau, 1), CH = mat("c", cheveux), PA = mat("q", [0.07, 0.065, 0.06]);
  met("hips", 0.15, 0.19, 0.24, 0, -0.02, 0, MA, 1.1, 0.85); met("spine", 0.15, 0.15, 0.22, 0, 0.06, 0, MA, 1.1, 0.8); met("chest", 0.13, 0.16, 0.26, 0, 0.09, 0, MA, 1.25, 0.8); boule("chest", 0.13, 0, 0.2, 0, MA, 1.35, 0.6, 0.85); met("neck", 0.045, 0.05, 0.12, 0, 0.04, 0, PE);
  boule("head", 0.1, 0, 0.075, 0.012, PE, 0.86, 1.18, 0.98); boule("head", 0.112, 0, 0.1, -0.018, CH, 0.92, 1.1, 0.96); boule("head", 0.016, 0, 0.055, 0.108, PE, 1, 1.4, 1);
  for (const s of ["_L", "_R"]) { met("upper_arm" + s, 0.052, 0.045, 0.29, 0, -0.13, 0, MA); met("forearm" + s, 0.046, 0.04, 0.25, 0, -0.12, 0, MA); boule("hand" + s, 0.042, 0, -0.05, 0, PE, 0.7, 1.35, 0.5); met("thigh" + s, 0.08, 0.06, 0.45, 0, -0.21, 0, PA); met("shin" + s, 0.058, 0.042, 0.42, 0, -0.2, 0, PA); boule("foot" + s, 0.06, 0, -0.035, 0.05, PA, 0.75, 0.6, 1.9); boule("eye" + s, 0.013, 0, 0, 0, mat("o", [0.7, 0.7, 0.7])); }
  if (femme) { met("hips", 0.16, 0.3, 0.42, 0, -0.22, 0.02, MA, 1, 1); boule("head", 0.06, 0, 0.06, -0.12, CH); } else met("chest", 0.12, 0.26, 0.62, 0, -0.1, -0.09, mat("k", [0.05, 0.13, 0.16]), 1.2, 0.4);
  return g;
}
