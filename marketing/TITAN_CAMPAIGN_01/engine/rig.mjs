// Procedural articulated characters, two-bone IK, a running cycle, a road bike with a pedalling rider.
// Styles: "block" (cubic townsfolk, big head, expressive face), "athlete" (smooth sportswear figure, faceless or with a simple
// face), "toon" (stylised young adult with an expressive face: eyes, brows, mouth), "armor" (faceted RPG hero).
// Joint names: root › hips › spine › chest › neck › head; sides.L / sides.R › shoulder › uarm › elbow › hand,
// hip › thigh › knee › ankle. Rest pose: arms down, +Z is the character's front.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { clamp, lerp, V } from "./kit.mjs";

const std = (color, rough = 0.7, metal = 0, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra });
const mesh = (geo, mat, parent, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; if (parent) parent.add(m); return m; };
function lathe(profile, sides, mat) { const g = new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), sides); return new THREE.Mesh(g, mat); }
/** A limb hanging down from its joint: lathe profile thin at the joints, full at the belly. */
function limbMesh(len, r0, rm, r1, mat, sides = 10, belly = 0.38) {
  const m = lathe([[0.001, -len * 1.03], [r1 * 0.75, -len], [r1, -len * 0.9], [lerp(rm, r1, 0.55), -len * 0.7], [rm, -len * belly], [r0, -len * 0.1], [r0 * 0.75, 0], [0.001, len * 0.04]], sides, mat);
  m.castShadow = true; return m;
}

/**
 * makeCharacter(style, opts) → rig
 * opts: { skin, top, bottom, shoe, accent, hair, height = 1, build = 1, face = true, flat = false }
 */
export function makeCharacter(style = "athlete", o = {}) {
  const flat = o.flat ?? (style === "block" || style === "armor");
  const M = {
    skin: std(o.skin ?? 0xc68e6a, 0.62, 0, { flatShading: flat }),
    top: std(o.top ?? 0x1c242c, 0.8, 0, { flatShading: flat }),
    bottom: std(o.bottom ?? 0x12171c, 0.85, 0, { flatShading: flat }),
    shoe: std(o.shoe ?? 0xe8ece9, 0.55, 0, { flatShading: flat }),
    sole: std(o.sole ?? 0xd7f25a, 0.5, 0, { emissive: new THREE.Color(o.sole ?? 0xd7f25a), emissiveIntensity: 0.12 }),
    hair: std(o.hair ?? 0x1a1310, 0.9, 0, { flatShading: flat }),
    accent: std(o.accent ?? 0x3dd9e8, 0.45, 0.1, { emissive: new THREE.Color(o.accent ?? 0x3dd9e8), emissiveIntensity: 0.25 }),
    eye: std(0xf6f7f4, 0.35), pupil: std(0x0b0d10, 0.3), brow: std(o.hair ?? 0x1a1310, 0.9), mouth: std(0x3a1414, 0.7),
  };
  const b = o.build ?? 1;
  const L = style === "block"
    ? { thigh: 0.3, shin: 0.28, uarm: 0.24, farm: 0.22, hipY: 0.66 }
    : { thigh: 0.44, shin: 0.43, uarm: 0.29, farm: 0.27, hipY: 0.99 };
  const R = { root: new THREE.Group(), style, M, L, sides: {} };
  const root = R.root;
  const hips = new THREE.Group(); hips.position.y = L.hipY; root.add(hips); R.hips = hips;
  const spine = new THREE.Group(); spine.position.y = 0.06; hips.add(spine); R.spine = spine;
  const chest = new THREE.Group(); chest.position.y = style === "block" ? 0.2 : 0.22; spine.add(chest); R.chest = chest;
  const neck = new THREE.Group(); chest.add(neck); R.neck = neck;
  const head = new THREE.Group(); neck.add(head); R.head = head;

  if (style === "block") {
    mesh(new RoundedBoxGeometry(0.34 * b, 0.2, 0.22, 2, 0.04), M.bottom, hips, 0, 0.0, 0);
    mesh(new RoundedBoxGeometry(0.38 * b, 0.42, 0.24, 2, 0.05), M.top, chest, 0, 0.1, 0);
    neck.position.y = 0.33;
    head.position.y = 0.02;
    mesh(new RoundedBoxGeometry(0.42, 0.42, 0.4, 3, 0.07), M.skin, head, 0, 0.22, 0);
    const hair = mesh(new RoundedBoxGeometry(0.44, 0.12, 0.42, 2, 0.05), M.hair, head, 0, 0.42, -0.01);
    R.hairMesh = hair;
  } else if (style === "armor") {
    const metal = std(o.top ?? 0x1e262f, 0.42, 0.8, { flatShading: true });
    M.top = metal; M.bottom = metal;
    mesh(new THREE.CylinderGeometry(0.155, 0.125, 0.2, 7), metal, hips, 0, 0.02, 0).scale.z = 0.74;
    const torso = lathe([[0.001, -0.04], [0.135, -0.03], [0.16, 0.06], [0.205, 0.17], [0.225, 0.26], [0.19, 0.33], [0.09, 0.37], [0.001, 0.375]], 8, metal);
    torso.scale.set(b, 1, 0.64); torso.castShadow = true; chest.add(torso);
    neck.position.y = 0.345; head.position.y = 0.08;
    const skull = mesh(new THREE.IcosahedronGeometry(0.112, 1), metal, head, 0, 0.105, 0); skull.scale.set(0.9, 1.08, 1);
    R.visor = mesh(new THREE.BoxGeometry(0.15, 0.022, 0.05), M.accent, head, 0, 0.12, 0.088);
  } else {
    // athlete / toon: smooth torso, shirt over the chest, shorts on the hips
    const hipM = mesh(new THREE.CylinderGeometry(0.15 * b, 0.135 * b, 0.2, 14), M.bottom, hips, 0, 0.0, 0); hipM.scale.z = 0.72;
    const waist = mesh(new THREE.CylinderGeometry(0.13 * b, 0.14 * b, 0.2, 14), M.top, spine, 0, 0.08, 0); waist.scale.z = 0.7;
    const torso = lathe([[0.001, -0.05], [0.13, -0.04], [0.15, 0.06], [0.19, 0.17], [0.205, 0.25], [0.18, 0.32], [0.08, 0.36], [0.001, 0.365]], 16, M.top);
    torso.scale.set(b, 1, 0.66); torso.castShadow = true; chest.add(torso);
    neck.position.y = 0.34;
    const neckM = mesh(new THREE.CylinderGeometry(0.05, 0.058, 0.1, 10), M.skin, neck, 0, 0.03, 0);
    head.position.y = 0.08;
    const toon = style === "toon";
    const skull = mesh(new THREE.SphereGeometry(toon ? 0.135 : 0.108, 24, 18), M.skin, head, 0, toon ? 0.12 : 0.1, toon ? 0.01 : 0); skull.scale.set(0.92, 1.06, 1.0);
    R.skull = skull; void neckM;
    if (o.hairStyle !== "none") {
      const hairR = toon ? 0.142 : 0.113;
      const hair = mesh(new THREE.SphereGeometry(hairR, 24, 12, 0, Math.PI * 2, 0, Math.PI * (o.hairStyle === "long" ? 0.62 : 0.5)), M.hair, head, 0, toon ? 0.135 : 0.11, -0.005);
      hair.scale.set(0.95, 1.05, 1.04); hair.rotation.x = -0.25; R.hairMesh = hair;
      if (o.hairStyle === "long") { const tail = mesh(new THREE.CapsuleGeometry(0.045, 0.16, 4, 10), M.hair, head, 0, 0.02, -0.12); tail.rotation.x = 0.35; R.ponytail = tail; }
    }
  }

  // face (eyes, pupils, brows, mouth) — expressive for block and toon, discreet for athlete
  if (o.face !== false && style !== "armor") {
    const F = (R.face = {});
    const toon = style === "toon", block = style === "block";
    const fz = block ? 0.205 : toon ? 0.138 : 0.1, fy = block ? 0.24 : toon ? 0.14 : 0.115, ex = block ? 0.085 : toon ? 0.05 : 0.036;
    const er = block ? 0.05 : toon ? 0.032 : 0.014;
    for (const s of [1, -1]) {
      const eye = new THREE.Group(); eye.position.set(ex * s, fy, fz); head.add(eye);
      const white = mesh(block ? new THREE.BoxGeometry(er * 1.5, er * 1.9, 0.02) : new THREE.SphereGeometry(er, 14, 10), toon || block ? M.eye : M.pupil, eye); white.scale.z = block ? 1 : 0.5;
      const pupil = mesh(block ? new THREE.BoxGeometry(er * 0.75, er * 1.0, 0.02) : new THREE.SphereGeometry(er * 0.55, 12, 8), M.pupil, eye, 0, 0, block ? 0.012 : er * 0.42);
      if (!toon && !block) pupil.visible = false;
      const brow = mesh(new THREE.BoxGeometry(block ? 0.11 : toon ? 0.065 : 0.045, block ? 0.025 : 0.014, 0.02), M.brow, head, ex * s, fy + (block ? 0.085 : toon ? 0.055 : 0.035), fz + 0.005);
      F[s > 0 ? "eyeL" : "eyeR"] = eye; F[s > 0 ? "pupilL" : "pupilR"] = pupil; F[s > 0 ? "browL" : "browR"] = brow;
    }
    const mouth = new THREE.Group(); mouth.position.set(0, fy - (block ? 0.12 : toon ? 0.075 : 0.06), fz - (toon ? 0.006 : 0)); head.add(mouth); F.mouth = mouth;
    F.mouthOpen = mesh(new THREE.SphereGeometry(block ? 0.05 : toon ? 0.028 : 0.018, 14, 10), M.mouth, mouth); F.mouthOpen.scale.set(1.3, 0.2, 0.3);
    F.base = { fy, fz, ex, block, toon };
  }

  for (const s of [1, -1]) {
    const S = {};
    const sx = style === "block" ? 0.235 * b : 0.215 * b;
    S.shoulder = new THREE.Group(); S.shoulder.position.set(sx * s, style === "block" ? 0.26 : 0.285, 0); chest.add(S.shoulder);
    S.uarm = new THREE.Group(); S.shoulder.add(S.uarm);
    S.elbow = new THREE.Group(); S.elbow.position.y = -L.uarm; S.uarm.add(S.elbow);
    S.hand = new THREE.Group(); S.hand.position.y = -L.farm; S.elbow.add(S.hand);
    S.hip = new THREE.Group(); S.hip.position.set((style === "block" ? 0.09 : 0.095) * s * b, -0.05, 0); hips.add(S.hip);
    S.thigh = new THREE.Group(); S.hip.add(S.thigh);
    S.knee = new THREE.Group(); S.knee.position.y = -L.thigh; S.thigh.add(S.knee);
    S.ankle = new THREE.Group(); S.ankle.position.y = -L.shin; S.knee.add(S.ankle);
    if (style === "block") {
      mesh(new RoundedBoxGeometry(0.11, L.uarm, 0.11, 2, 0.03), M.top, S.uarm, 0, -L.uarm / 2, 0);
      mesh(new RoundedBoxGeometry(0.1, L.farm, 0.1, 2, 0.03), M.skin, S.elbow, 0, -L.farm / 2, 0);
      mesh(new RoundedBoxGeometry(0.1, 0.09, 0.1, 2, 0.03), M.skin, S.hand, 0, -0.04, 0);
      mesh(new RoundedBoxGeometry(0.14, L.thigh, 0.14, 2, 0.03), M.bottom, S.thigh, 0, -L.thigh / 2, 0);
      mesh(new RoundedBoxGeometry(0.12, L.shin, 0.12, 2, 0.03), M.bottom, S.knee, 0, -L.shin / 2, 0);
      mesh(new RoundedBoxGeometry(0.13, 0.08, 0.22, 2, 0.03), M.shoe, S.ankle, 0, -0.035, 0.04);
    } else {
      const armM = style === "armor" ? M.top : (o.sleeves === "long" ? M.top : M.skin);
      if (style !== "armor") { const sl = mesh(new THREE.SphereGeometry(0.075 * b, 14, 10), M.top, S.shoulder); sl.scale.set(1, 0.9, 0.95); }
      S.uarm.add(limbMesh(L.uarm, 0.062 * b, 0.064 * b, 0.046, o.sleeves === "short" ? M.top : armM, 12, 0.4));
      S.elbow.add(limbMesh(L.farm, 0.046, 0.05, 0.034, armM, 12, 0.3));
      const fist = mesh(new THREE.SphereGeometry(0.045, 12, 10), style === "armor" ? M.top : M.skin, S.hand, 0, -0.04, 0); fist.scale.set(0.8, 1.15, 0.95);
      S.thigh.add(limbMesh(L.thigh, 0.09 * b, 0.092 * b, 0.058, o.longPants ? M.bottom : M.bottom, 12, 0.32));
      S.knee.add(limbMesh(L.shin, 0.058, 0.064, 0.038, o.longPants ? M.bottom : M.skin, 12, 0.28));
      const foot = mesh(new RoundedBoxGeometry(0.1, 0.075, 0.27, 3, 0.03), M.shoe, S.ankle, 0, -0.035, 0.06);
      mesh(new THREE.BoxGeometry(0.104, 0.018, 0.272), M.sole, S.ankle, 0, -0.07, 0.06);
      S.foot = foot;
    }
    R.sides[s > 0 ? "L" : "R"] = S;
  }
  R.height = o.height ?? 1; root.scale.setScalar(R.height);
  return R;
}

/** Reset every joint to the rest pose. */
export function resetPose(R) {
  for (const o of [R.hips, R.spine, R.chest, R.neck, R.head]) o.rotation.set(0, 0, 0);
  R.hips.position.set(0, R.L.hipY, 0); R.root.rotation.set(0, 0, 0);
  for (const S of Object.values(R.sides)) for (const j of [S.shoulder, S.uarm, S.elbow, S.hand, S.hip, S.thigh, S.knee, S.ankle]) { j.quaternion.identity(); }
}

/**
 * setFace(R, { blink 0..1, brow -1 (angry) … +1 (surprised), browTilt, mouth 0..1 (open), smile -1..1, look [x, y] })
 */
export function setFace(R, f = {}) {
  const F = R.face; if (!F) return;
  const { blink = 0, brow = 0, browTilt = 0, mouth = 0, smile = 0, look = [0, 0], squint = 0 } = f;
  const bs = F.base.block ? 1.6 : 1;
  for (const [k, s] of [["L", 1], ["R", -1]]) {
    const eye = F["eye" + k]; eye.scale.y = Math.max(0.06, 1 - blink) * (1 - squint * 0.45);
    const p = F["pupil" + k]; p.position.x = look[0] * 0.012 * bs; p.position.y = look[1] * 0.01 * bs;
    const br = F["brow" + k]; br.position.y = F.base.fy + (F.base.block ? 0.085 : F.base.toon ? 0.055 : 0.035) + brow * 0.018 * bs; br.rotation.z = (browTilt * 0.5 + brow * -0.15) * s;
  }
  F.mouthOpen.scale.set(1.3 + smile * 0.5 - mouth * 0.3, 0.2 + mouth * 1.6, 0.3);
  F.mouth.rotation.z = 0; F.mouth.position.y = F.base.fy - (F.base.block ? 0.12 : F.base.toon ? 0.075 : 0.06) + smile * 0.006;
}

/* ---------- two-bone IK (works in the parent's space; picks the bend sign that lands on the target) ---------- */
const _m4 = new THREE.Matrix4();
export const worldOf = o => { o.updateWorldMatrix(true, false); return new THREE.Vector3().setFromMatrixPosition(o.matrixWorld); };
export function ik2(upper, mid, endObj, L1, L2, target, pole) {
  const parent = upper.parent; parent.updateWorldMatrix(true, false);
  _m4.copy(parent.matrixWorld).invert();
  const sc = new THREE.Vector3(); parent.matrixWorld.decompose(new THREE.Vector3(), new THREE.Quaternion(), sc);
  const T = target.clone().applyMatrix4(_m4), Pl = pole.clone().applyMatrix4(_m4);
  const Pp = upper.position.clone(), d = T.clone().sub(Pp);
  const dist = clamp(d.length(), Math.abs(L1 - L2) + 1e-3, L1 + L2 - 1e-4), dir = d.normalize();
  const axis = new THREE.Vector3().crossVectors(dir, Pl.sub(Pp)).normalize(); if (axis.lengthSq() < 1e-6) axis.set(1, 0, 0);
  const a1 = Math.acos(clamp((L1 * L1 + dist * dist - L2 * L2) / (2 * L1 * dist), -1, 1));
  const upDir = dir.clone().applyAxisAngle(axis, a1);
  const Y = upDir.clone().negate(), X = axis.clone(), Z = new THREE.Vector3().crossVectors(X, Y);
  _m4.makeBasis(X, Y, Z); upper.quaternion.setFromRotationMatrix(_m4);
  const bend = Math.PI - Math.acos(clamp((L1 * L1 + L2 * L2 - dist * dist) / (2 * L1 * L2), -1, 1));
  let best = 0, bestD = 1e9;
  for (const sgn of [1, -1]) { mid.rotation.set(sgn * bend, 0, 0); const e = worldOf(endObj); const dd = e.distanceTo(target); if (dd < bestD) { bestD = dd; best = sgn; } }
  mid.rotation.set(best * bend, 0, 0);
}
export const legIK = (R, S, ankleW, poleW) => ik2(S.thigh, S.knee, S.ankle, R.L.thigh * R.height, R.L.shin * R.height, ankleW, poleW);
export const armIK = (R, S, handW, poleW) => ik2(S.uarm, S.elbow, S.hand, R.L.uarm * R.height, R.L.farm * R.height, handW, poleW);

/** Running cycle. phase in cycles (1 = one stride pair); intensity 0 (jog) … 1 (sprint). */
export function runPose(R, phase, intensity = 0.6) {
  const ph = phase * Math.PI * 2, k = intensity;
  const bob = Math.abs(Math.cos(ph)) * lerp(0.04, 0.08, k);
  R.hips.position.y = R.L.hipY * lerp(0.94, 0.9, k) + bob;
  R.hips.rotation.y = Math.sin(ph) * 0.16;
  R.spine.rotation.x = lerp(0.08, 0.2, k); R.chest.rotation.x = 0.06; R.chest.rotation.y = -Math.sin(ph) * 0.28;
  R.neck.rotation.x = -lerp(0.06, 0.2, k);
  for (const [S, s] of [[R.sides.R, 1], [R.sides.L, -1]]) {
    const p = ph + (s > 0 ? 0 : Math.PI);
    const hipA = -lerp(0.55, 0.85, k) * Math.sin(p) - 0.1;
    const swing = Math.max(0, Math.sin(p + 0.9));
    S.thigh.quaternion.identity(); S.thigh.rotation.set(hipA, 0, 0.03 * s);
    S.knee.quaternion.identity(); S.knee.rotation.set(0.2 + lerp(1.2, 1.85, k) * swing ** 1.6 + 0.22 * Math.max(0, -Math.sin(p)), 0, 0);
    S.ankle.quaternion.identity(); S.ankle.rotation.set(-0.3 * swing, 0, 0);
    S.uarm.quaternion.identity(); S.uarm.rotation.set(lerp(0.6, 0.95, k) * Math.sin(p), 0, 0.1 * s);
    S.elbow.quaternion.identity(); S.elbow.rotation.set(-1.4 - 0.25 * Math.max(0, -Math.sin(p)), 0, 0);
  }
}
/** A relaxed standing pose with breathing. */
export function idlePose(R, t, { breath = 1 } = {}) {
  const b = Math.sin(t * 2.1) * 0.012 * breath;
  R.chest.rotation.x = -0.02 + b; R.spine.rotation.x = 0.02;
  for (const [S, s] of [[R.sides.L, 1], [R.sides.R, -1]]) {
    S.uarm.quaternion.identity(); S.uarm.rotation.set(0.05, 0, 0.12 * s + b * s);
    S.elbow.quaternion.identity(); S.elbow.rotation.set(-0.18, 0, 0);
    S.thigh.quaternion.identity(); S.thigh.rotation.set(0, 0, 0.03 * s);
    S.knee.quaternion.identity(); S.knee.rotation.set(0.03, 0, 0);
  }
}

/* ---------- road bike: frame, spoked wheels, crankset; rider legs follow the pedals by IK ---------- */
export function makeBike({ frame = 0x161c22, accent = 0x3dd9e8 } = {}) {
  const g = new THREE.Group();
  const mF = std(frame, 0.28, 0.7), mS = std(0x9aa5ad, 0.3, 0.9), mR = std(0x0c0e10, 0.85), mA = std(accent, 0.4, 0.2, { emissive: new THREE.Color(accent), emissiveIntensity: 0.35 });
  const tube = (a, b, r, m = mF) => { const d = b.clone().sub(a), len = d.length(); const t = mesh(new THREE.CylinderGeometry(r, r, len, 10), m, g); t.position.copy(a).add(b).multiplyScalar(0.5); t.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); return t; };
  const BK = { R: 0.34, rear: V(0, 0.34, -0.5), front: V(0, 0.34, 0.52), bb: V(0, 0.29, -0.08), seat: V(0, 0.9, -0.31), ht: V(0, 0.83, 0.4), hb: V(0, 0.68, 0.45), crank: 0.17 };
  tube(BK.bb, BK.seat, 0.022); tube(BK.seat.clone().lerp(BK.bb, 0.12), BK.ht, 0.02); tube(BK.bb, BK.hb, 0.028); tube(BK.ht, BK.hb, 0.03);
  for (const s of [1, -1]) { tube(BK.bb.clone().setX(0.03 * s), BK.rear.clone().setX(0.06 * s), 0.012); tube(BK.seat.clone().lerp(BK.bb, 0.16).setX(0.02 * s), BK.rear.clone().setX(0.06 * s), 0.011); tube(BK.hb.clone().setX(0.04 * s), BK.front.clone().setX(0.055 * s), 0.014); }
  tube(BK.ht, V(0, 0.88, 0.5), 0.016); tube(V(-0.21, 0.9, 0.5), V(0.21, 0.9, 0.5), 0.013);
  for (const s of [1, -1]) { tube(V(0.21 * s, 0.9, 0.5), V(0.2 * s, 0.82, 0.6), 0.012); tube(V(0.2 * s, 0.82, 0.6), V(0.2 * s, 0.74, 0.54), 0.012); }
  mesh(new RoundedBoxGeometry(0.13, 0.04, 0.27, 2, 0.015), mR, g, 0, 0.925, -0.33);
  const wheels = [];
  for (const c of [BK.rear, BK.front]) {
    const w = new THREE.Group(); w.position.copy(c); g.add(w);
    const tire = mesh(new THREE.TorusGeometry(BK.R, 0.018, 8, 56), mR, w); tire.rotation.y = Math.PI / 2;
    const rim = mesh(new THREE.TorusGeometry(BK.R - 0.035, 0.022, 6, 56), mF, w); rim.rotation.y = Math.PI / 2;
    const strip = mesh(new THREE.TorusGeometry(BK.R - 0.012, 0.0035, 4, 56), mA, w); strip.rotation.y = Math.PI / 2;
    for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2; const sp = mesh(new THREE.CylinderGeometry(0.0022, 0.0022, BK.R - 0.05, 3), mS, w); sp.position.set(0, Math.cos(a) * (BK.R - 0.05) / 2, Math.sin(a) * (BK.R - 0.05) / 2); sp.rotation.x = a; }
    const hub = mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.1, 12), mS, w); hub.rotation.z = Math.PI / 2;
    wheels.push(w);
  }
  const crankset = new THREE.Group(); crankset.position.copy(BK.bb); g.add(crankset);
  const ring = mesh(new THREE.TorusGeometry(0.1, 0.008, 4, 36), mS, crankset); ring.rotation.y = Math.PI / 2; ring.position.x = 0.05;
  const cranks = [];
  for (const s of [1, -1]) { const arm = new THREE.Group(); arm.position.x = 0.07 * s; crankset.add(arm); mesh(new THREE.BoxGeometry(0.02, 0.03, BK.crank), mS, arm, 0, 0, BK.crank / 2); mesh(new THREE.BoxGeometry(0.09, 0.018, 0.07), mR, arm, 0.04 * s, 0, BK.crank); arm.userData.s = s; cranks.push(arm); }
  return {
    group: g, wheels, crankset, cranks, BK,
    /** set(distance travelled, crank angle): wheels roll, crankset turns. */
    set(dist, crankA) { for (const w of wheels) w.rotation.x = dist / BK.R; crankset.rotation.x = crankA; },
    /** pedal positions in world space (after set) */
    pedalW(s) { const arm = cranks.find(c => c.userData.s === s); return worldOf(arm).add(new THREE.Vector3(0, 0, 0)).add(new THREE.Vector3(0, -Math.sin(crankset.rotation.x + (s > 0 ? 0 : Math.PI)) * BK.crank * 0, 0)).copy(new THREE.Vector3(0.11 * s, 0, BK.crank).applyMatrix4(arm.matrixWorld)); },
  };
}
/** Seat a rider on a bike (both in the same parent): hips on the saddle, hands on the hoods, feet on the pedals. */
export function ridePose(R, bike, { lean = 0.75, effort = 0, t = 0 } = {}) {
  resetPose(R);
  const h = R.height;
  R.root.position.set(0, 0, 0);
  R.hips.position.set(0, (0.96 + 0.01 * Math.sin(t * 10)) / h, -0.33 / h);
  R.spine.rotation.x = lean * 0.62 + effort * 0.12; R.chest.rotation.x = lean * 0.38; R.chest.rotation.z = Math.sin(t * 9) * 0.04 * effort;
  R.neck.rotation.x = -lean * 0.75;
  bike.group.updateWorldMatrix(true, true); R.root.updateWorldMatrix(true, true);
  for (const s of [1, -1]) {
    const S = R.sides[s > 0 ? "L" : "R"];
    const pedal = bike.pedalW(s);
    legIK(R, S, pedal.clone().add(new THREE.Vector3(0, 0.07, -0.04)), pedal.clone().add(new THREE.Vector3(0, 0.5, 1.2)));
    S.ankle.rotation.x += 0.25;
    const hood = new THREE.Vector3(0.2 * s, 0.86, 0.58).applyMatrix4(bike.group.matrixWorld);
    armIK(R, S, hood, hood.clone().add(new THREE.Vector3(0.4 * s, 0.3, -0.3)));
  }
}

export { std, mesh };
