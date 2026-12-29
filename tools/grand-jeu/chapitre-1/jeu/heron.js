// Le Grand Héron. Quatre fois la taille d'une personne, sans couleur. Il pêchait au ponton ; le ponton s'est effacé ; il cherche où se poser.
// On l'entend, on voit l'eau bouger, une patte sort de la brume. Il marche lentement : entre deux pas, on a le temps d'avoir un doute.
// Le corps vient de Blender (squelette, plumes au vent, paupières). Ici : où il pose les pattes, ce qu'il regarde, et comment son cou y va.
import * as T from "../lib/three.js";
import * as L from "./lumiere.js";
import { habiller } from "./gens.js";
import { doux } from "./lieu.js";
const { U } = L, u = L.morceaux.u, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), Q = () => new T.Quaternion(), HAUT = V(0, 1, 0), E = 1.55;   // E : l'échelle de la bête
const COU = ["neck_1", "neck_2", "neck_3", "neck_4", "neck_5", "neck_6", "head"], borne = (v, m, M) => Math.max(m, Math.min(M, v));

export class Heron {
  constructor(moteur, lieu, ici, sons) {
    this.l = lieu; this.sons = sons; this.lire = ici; this.ici = new T.Vector4(1, 1, 1, 1); this.p = V(14, 0, 40); this.cap = -Math.PI / 2; this.but = null; this.pasT = 1; this.duree = 2.7; this.pied = 0; this.regard = V(); this.oeil = V(); this.penche = 0; this.pencheV = 0; this.nezV = null; this.nez = V(0, 4, 0); this.t = 0; this.gris = 0; this.grisV = 0; this.rayon = 1.9; this.calme = 0; this.profil = 0; this.taille = 1; this.corps = { position: V() };
    this.g = new T.Group(); this.g.visible = false; moteur.scene.add(this.g); this.voile = V(0.2, 1.7, 0.94); this.pattes = [1, -1].map((c) => ({ c, a: V(), o: V(), va: V(), leve: 0 })); moteur.boucles.push((dt) => this.avance(dt));
  }
  // le corps arrive après le titre
  vetir(gltf) {
    const m = (this.m = gltf.scene), voile = this.voile; this.os = {}; m.traverse((o) => { if (o.isBone) this.os[o.name] = o; }); m.updateMatrixWorld(true); this.repos = {}; for (const n in this.os) this.repos[n] = { q: this.os[n].getWorldQuaternion(Q()), p: this.os[n].getWorldPosition(V()) };
    habiller(m, this.ici, { voile }); m.traverse((o) => { if (o.isMesh && /yeux/.test(o.name)) o.visible = false; if (o.morphTargetDictionary) this.plumes = o; });
    const d = (a, b) => this.repos[a].p.distanceTo(this.repos[b].p) * E; this.l1 = d("thigh_L", "shin_L"); this.l2 = d("shin_L", "foot_L"); this.hanche = this.repos.hips.p.y * E; this.brins = COU.slice(1).map((n, k) => d(COU[k], n));
    this.uOe = { uVoile: u(voile), uCo: u(V(0.55, 0.62, 0.66)), uF: u(1) }; const oeil = L.morceaux.matiere(`varying vec3 vN, vQ; void main(){ vec4 P = modelMatrix * vec4(position, 1.); vQ = normalize(position); vN = normalize(mat3(modelMatrix) * normal); sortie(P.xyz); gl_Position = projectionMatrix * viewMatrix * P; }`, `uniform vec3 uCo, uVoile; uniform float uF; varying vec3 vN, vQ; void main(){ float d = length(vQ.yz); float pup = smoothstep(.40, .50, d); float bord = smoothstep(.98, .80, d); vec3 c = mix(vec3(.004), uCo * (.10 + .26 * smoothstep(.95, .5, d)), pup) * mix(.05, 1., bord) * uF; vec3 V = normalize(cameraPosition - vP); c += vec3(.9, .95, 1.) * pow(max(dot(reflect(-uLuneD, vN), V), 0.), 60.) * .8 + uFeuC * .3 * pow(max(dot(reflect(-normalize(uFeu - vP), vN), V), 0.), 40.) + uLantC * pow(max(dot(reflect(-normalize(uLant - vP), vN), V), 0.), 60.) * .6; gl_FragColor = vec4(finir(c), 1. - min(1., uVoile.z * 1.06) * smoothstep(uVoile.x, uVoile.y, vP.y)); }`, this.uOe, {}, { transparent: true });
    for (const s of ["L", "R"]) { const b = this.os["eye_" + s], o = new T.Mesh(new T.SphereGeometry(0.0225, 18, 14), oeil); o.frustumCulled = false; o.quaternion.copy(this.repos["eye_" + s].q).invert().multiply(Q().setFromAxisAngle(HAUT, s === "L" ? -0.30 : 0.30)); b.add(o); }
    m.scale.setScalar(E); this.g.add(m); this.mixer = new T.AnimationMixer(m); this.clips = {}; for (const c of gltf.animations) this.clips[c.name] = this.mixer.clipAction(c); this.clip("repos", 0); if (this.taille < 1) this.clip("patte_levee", 0); this.la = true;
  }
  clip(n, fondu = 0.6) { const c = this.clips?.[n]; if (!c || this.actuel === c) return; c.reset(); const une = n === "patte_levee" || n === "envol"; c.setLoop(une ? T.LoopOnce : T.LoopRepeat, une ? 1 : Infinity); c.clampWhenFinished = une; c.play(); if (this.actuel) { if (fondu) this.actuel.crossFadeTo(c, fondu, false); else this.actuel.stop(); } this.actuel = c; }
  // apaisé, il retrouve sa taille : un oiseau d'un mètre, sur une patte, au bout du ponton
  petit(x, z, cap) { this.placer(x, z, cap); this.taille = 0.15; this.sol = this.fond(x, z); this.g.visible = true; this.voile.set(-9, -8, 0); this.nezV = null; this.pencheV = this.penche = 0; this.profil = 0; this.fige = true; this.clip("patte_levee", 0); }
  placer(x, z, cap) { this.taille = 1; this.fige = false; this.p.set(x, 0, z); this.cap = cap; for (const s of this.pattes) { const q = this.sousHanche(s, 0); s.o.copy(q); s.va.copy(q); s.a.copy(q); s.leve = 0; } this.but = null; this.pasT = 1; this.net = true; this.clip("repos", 0); }
  sousHanche(s, avant) { const f = V(Math.sin(this.cap), 0, Math.cos(this.cap)), r = V(f.z, 0, -f.x), q = V(this.p.x, 0, this.p.z).addScaledVector(r, s.c * 0.16 * E).addScaledVector(f, avant); q.y = this.fond(q.x, q.z); return q; }
  fond(x, z) { return Math.max(this.l.pied(x, z), U.uAir.value.w - 1.1); }
  aller(x, z, duree = 2.7) { this.but = V(x, 0, z); this.duree = duree; return this; }
  tete(v = V()) { return this.la ? this.os.head.getWorldPosition(v) : v.copy(this.nez); }
  loin() { return this.but ? Math.hypot(this.but.x - this.p.x, this.but.z - this.p.z) : 0; }
  // tourner un os, dans le repère du monde
  monde(o, q) { const p = o.parent.getWorldQuaternion(Q()); o.quaternion.premultiply(p.clone().invert().multiply(q).multiply(p)); o.updateMatrixWorld(true); }
  viser(o, bout, vers) { const a = o.getWorldPosition(V()); this.monde(o, Q().setFromUnitVectors(bout.getWorldPosition(V()).sub(a).normalize(), vers.clone().sub(a).normalize())); }
  tenir(o, q) { o.quaternion.copy(o.parent.getWorldQuaternion(Q()).invert().multiply(q)); o.updateMatrixWorld(true); }

  avance(dt) {
    this.gris += (this.grisV - this.gris) * Math.min(1, dt * 1.6); this.oeil.lerp(this.regard, 1 - Math.exp(-dt * 1.7)); U.uGris.value.set(this.oeil.x, this.oeil.z, this.rayon, this.gris); if (!this.g.visible) return; this.t += dt; const t = this.t, eau = U.uAir.value.w; this.lire(this.p.x, this.p.z, this.ici, 1); this.ici.x = 1; this.ici.y = 0.9;
    // la marche : une patte après l'autre
    if (this.but && this.pasT >= 1 && this.loin() > 0.5 && !this.fige) { const d = Math.atan2(this.but.x - this.p.x, this.but.z - this.p.z); let e = Math.atan2(Math.sin(d - this.cap), Math.cos(d - this.cap)); this.capD = this.cap; this.capV = this.cap + borne(e, -0.5, 0.5); const L0 = Math.min(1.45 * E, this.loin()) * Math.max(0.15, Math.cos(e)); this.pD = this.p.clone(); this.pV = this.p.clone().add(V(Math.sin(this.capV) * L0, 0, Math.cos(this.capV) * L0)); this.pied ^= 1; this.pasT = 0; this.sorti = this.entre = false; const s = this.pattes[this.pied], k = this.cap, q = this.p.clone(); s.o.copy(s.va); this.cap = this.capV; this.p.copy(this.pV); s.va.copy(this.sousHanche(s, L0 * 0.42)); this.cap = k; this.p.copy(q); this.surDepart?.(s.va, this.duree); }
    const s1 = this.pattes[this.pied];
    if (this.pasT < 1) { const av = this.pasT; if (!(this.fige && av > 0.42)) this.pasT = Math.min(this.fige ? 0.46 : 1, av + dt / this.duree); const k = this.pasT; this.p.lerpVectors(this.pD, this.pV, doux(k, 0.12, 1)); this.cap = this.capD + (this.capV - this.capD) * doux(k, 0.1, 0.9); s1.a.lerpVectors(s1.o, s1.va, doux(k, 0.22, 0.84)); s1.leve = Math.sin(Math.PI * doux(k, 0.06, 0.92)); s1.a.y += s1.leve * 0.98 * E;
      if (!this.sorti && s1.a.y > eau - 0.05) { this.sorti = true; if (s1.o.y < eau) this.l.rond(s1.a.x, s1.a.z, 0.55); this.surSort?.(s1.a); } if (!this.entre && k > 0.6 && s1.a.y < eau + 0.02) { this.entre = true; this.l.rond(s1.a.x, s1.a.z, 1.5); this.surPas?.(s1.a); } if (this.pasT >= 1) { s1.a.copy(s1.va); s1.leve = 0; } }
    for (const s of this.pattes) if (s !== s1 || this.pasT >= 1) { s.a.lerp(s.va, Math.min(1, dt * 6)); s.leve = 0; }
    this.penche += (this.pencheV - this.penche) * Math.min(1, dt * 0.9); if (!this.la) return; const m = this.m, o = this.os;
    const f = V(Math.sin(this.cap), 0, Math.cos(this.cap)), r = V(f.z, 0, -f.x), bal = Math.sin(this.pasT < 1 ? this.pasT * Math.PI : 0) * (this.pied ? -1 : 1);
    this.g.scale.setScalar(1); this.g.position.set(0, 0, 0); this.mixer.update(dt); m.rotation.set(0, this.cap, 0);
    // le cou et la tête : du geste nu, vers ce qu'il regarde
    const tourner = (vers) => { const w = this.oeil.clone().sub(vers); if (this.taille < 1) w.copy(this.oeil).sub(V(this.p.x, this.sol + 0.8, this.p.z)); if (w.lengthSq() < 0.01) w.copy(f); w.normalize(); let l = Math.atan2(w.x, w.z) - this.cap; l = borne(Math.atan2(Math.sin(l), Math.cos(l)), -1.9, 1.9) + (this.profil || 0); const h = borne(Math.asin(w.y), -0.95, 0.35), q = Q().setFromEuler(new T.Euler(-h, this.cap + l, 0, "YXZ")).multiply(this.repos.head.q); this.teteQ = this.teteQ && !this.net ? this.teteQ.slerp(q, 1 - Math.exp(-dt * 2.2)) : q; this.tenir(o.head, this.teteQ); };
    if (this.taille < 1) { m.position.set(this.p.x, this.sol, this.p.z); m.updateMatrixWorld(true); this.corps.position.copy(this.p); tourner(o.head.getWorldPosition(V())); const s = this.taille; this.nez.set(this.p.x, this.sol + 5 * E * s, this.p.z); this.g.scale.setScalar(s); this.g.position.set(this.p.x * (1 - s), this.sol * (1 - s), this.p.z * (1 - s)); this.cils(dt); this.net = false; return; }
    // la hanche descend juste assez pour que les deux pattes touchent le fond
    let y = this.fond(this.p.x, this.p.z) + this.hanche; const C = V(this.p.x, 0, this.p.z).addScaledVector(r, bal * -0.07 * E); for (const s of this.pattes) { const h = Math.hypot(s.a.x - C.x, s.a.z - C.z), M = this.l1 + this.l2 - 0.05; if (s.leve < 0.2) y = Math.min(y, s.a.y + Math.sqrt(Math.max(1, M * M - h * h)) - 0.03 * E); } y += Math.sin(t * 0.9) * 0.015 - this.penche * 0.30 - 0.06; this.hy = this.hy === undefined || this.net ? y : this.hy + (y - this.hy) * Math.min(1, dt * 5);
    m.position.set(C.x, this.hy - this.hanche, C.z); m.updateMatrixWorld(true); this.corps.position.set(C.x, this.hy + 0.3, C.z); this.monde(o.hips, Q().setFromAxisAngle(r, this.penche * 0.34 + Math.sin(this.pasT * Math.PI) * 0.035)); this.monde(o.hips, Q().setFromAxisAngle(f, bal * 0.03));
    for (const s of this.pattes) { const n = s.c > 0 ? "_L" : "_R", cu = o["thigh" + n], ge = o["shin" + n], pi = o["foot" + n], h = cu.getWorldPosition(V()), a = s.a.clone(); a.y += 0.034 * E; const B = a.sub(h), D = Math.min(B.length(), this.l1 + this.l2 - 0.02); B.normalize(); const pl = f.clone().multiplyScalar(-1); pl.addScaledVector(B, -pl.dot(B)).normalize(); const A = (this.l1 ** 2 + D * D - this.l2 ** 2) / (2 * D), H = Math.sqrt(Math.max(0, this.l1 ** 2 - A * A)), k = h.clone().addScaledVector(B, A).addScaledVector(pl, H), z = h.clone().addScaledVector(B, D);
      this.viser(cu, ge, k); this.viser(ge, pi, z); const plie = s === s1 && this.pasT < 1 ? Math.sin(Math.PI * Math.min(1, this.pasT * 1.25)) : 0; this.tenir(pi, Q().setFromAxisAngle(HAUT, this.cap).multiply(Q().setFromAxisAngle(V(1), plie * 1.05)).multiply(this.repos["foot" + n].q)); if (o["toes" + n]) this.monde(o["toes" + n], Q().setFromAxisAngle(r, plie * 0.5)); }
    // la tête a toujours un temps de retard
    const P = COU.map((n) => o[n].getWorldPosition(V())), haut = P[6].clone().addScaledVector(f, Math.sin(t * 0.5) * 0.05).addScaledVector(r, Math.sin(t * 0.31) * 0.12), cible = this.nezV ? haut.clone().lerp(typeof this.nezV === "function" ? this.nezV() : this.nezV, doux(this.penche, 0, 1)) : haut; if (this.net || this.nez.distanceTo(cible) > 6) this.nez.copy(cible); this.nez.lerp(cible, 1 - Math.exp(-dt * 1.8));
    const b0 = P[0].clone(), but = this.nez.clone(); for (let k = 0; k < 7; k++) { P[6].copy(but); for (let i = 5; i >= 0; i--) P[i].sub(P[i + 1]).setLength(this.brins[i]).add(P[i + 1]); P[0].copy(b0); for (let i = 1; i < 7; i++) P[i].sub(P[i - 1]).setLength(this.brins[i - 1]).add(P[i - 1]); } for (let i = 0; i < 6; i++) this.viser(o[COU[i]], o[COU[i + 1]], P[i + 1]);
    tourner(o.head.getWorldPosition(V())); this.cils(dt); this.net = false;
  }
  // il cligne, lentement ; calmé, la paupière descend un peu et l'œil prend la couleur de l'ambre
  cils(dt) { this.cil = (this.cil ?? 3) - dt; if (this.cil < 0) this.cil = 3.4 + Math.random() * 3; const cl = this.cil < 0.5 ? Math.sin((Math.PI * this.cil) / 0.5) : 0, m = this.plumes, n = m?.morphTargetDictionary.cligne; if (n !== undefined) m.morphTargetInfluences[n] = Math.max(cl, this.calme * 0.18); this.uOe.uCo.value.lerpVectors(V(0.55, 0.62, 0.66), V(1.5, 0.72, 0.12), this.calme); }
}
