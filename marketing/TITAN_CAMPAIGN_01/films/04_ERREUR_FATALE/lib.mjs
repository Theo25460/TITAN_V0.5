// Film 04 — local library: the two characters (Zak, Léa) built on the engine's "toon" rig, their faces, hair, clothes,
// props (phone, water bottle, dumbbell), pose helpers (seated, flop, curls), lip sync from the word timestamps, and the
// three sets (flat at night, street, gym). Everything is a pure function of time.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { clamp, lerp, hash, noise1, V } from "../../engine/kit.mjs";
import { makeCharacter, resetPose, setFace, armIK, worldOf, std, mesh } from "../../engine/rig.mjs";

export const HEAD = 1.32; // cartoon head scale

/* ---------------------------------------------------------------- textures */
function canvasTex(w, h, draw, { repeat = [1, 1], srgb = true } = {}) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); t.anisotropy = 4; return t;
}
const rnd = (i, s = 0) => hash(i * 7.31 + s * 13.7);

/* ---------------------------------------------------------------- characters */
/**
 * makeToon("zak" | "lea") → rig with extra parts: R.extra = { arc, grin, teeth, sweat[], bigDrop, blush, hood… }.
 * Zak: amber hoodie, grey joggers, messy dark hair, thick brows. Léa: lime training jacket, dark leggings, chestnut high bun.
 */
export function makeToon(who) {
  const zak = who === "zak";
  const R = makeCharacter("toon", zak
    ? { skin: 0x9a6444, top: 0xb4601c, bottom: 0x4a5059, shoe: 0xeceee9, sole: 0xf4bb54, hair: 0x1b120d, sleeves: "long", longPants: true, hairStyle: "none", build: 1.07, height: 1.0 }
    : { skin: 0xe2ac88, top: 0xbfd645, bottom: 0x1d2229, shoe: 0xf1f3ef, sole: 0x3dd9e8, hair: 0x6a3520, sleeves: "long", longPants: true, hairStyle: "none", build: 0.93, height: 0.95 });
  R.who = who;
  for (const S of Object.values(R.sides)) for (const c of S.shoulder.children) if (c.isMesh) c.scale.multiplyScalar(0.86);
  // longer neck so the big head sits on the collar
  R.head.position.y = 0.06;
  R.head.scale.setScalar(HEAD);
  const M = R.M, F = R.face, ex = {};
  R.extra = ex;
  // bigger eyes with a catch-light, ears, nose
  for (const k of ["L", "R"]) {
    const e = F["eye" + k]; e.scale.setScalar(1); e.userData.s = zak ? 1.28 : 1.38; e.position.y += 0.004;
    const p = F["pupil" + k]; p.scale.setScalar(zak ? 1.25 : 1.35);
    const cl = mesh(new THREE.SphereGeometry(0.0055, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }), p, 0.006, 0.007, 0.012); cl.castShadow = false;
  }
  const nose = mesh(new THREE.SphereGeometry(zak ? 0.022 : 0.017, 12, 8), M.skin, R.head, 0, 0.098, 0.15); nose.scale.set(1, 0.9, 0.9);
  for (const s of [1, -1]) { const ear = mesh(new THREE.SphereGeometry(0.032, 12, 8), M.skin, R.head, 0.125 * s, 0.115, 0.0); ear.scale.set(0.45, 1, 0.75); }
  // brows: Zak thick and straight, Léa thinner and arched
  for (const k of ["L", "R"]) F["brow" + k].scale.set(zak ? 1.25 : 1.05, zak ? 2.1 : 1.25, 1);
  // mouth: a closed lip line (arc) used when the mouth is shut, the open ellipse of the engine, a grin and teeth
  const lipMat = std(zak ? 0x4a2516 : 0x8a3a35, 0.6);
  ex.arc = mesh(new THREE.TorusGeometry(0.026, 0.0045, 6, 18, Math.PI), lipMat, F.mouth, 0, 0, 0.004); ex.arc.castShadow = false;
  ex.teeth = mesh(new THREE.BoxGeometry(0.036, 0.008, 0.01), std(0xf4f1ea, 0.4), F.mouth, 0, 0.006, 0.006); ex.teeth.castShadow = false;
  F.mouthOpen.castShadow = false;
  // cheeks (Léa) / stubble shadow (Zak)
  if (!zak) {
    const bm = new THREE.MeshBasicMaterial({ color: 0xf08a7a, transparent: true, opacity: 0.35, depthWrite: false });
    for (const s of [1, -1]) { const b = mesh(new THREE.CircleGeometry(0.022, 16), bm, R.head, 0.075 * s, 0.085, 0.128); b.rotation.y = 0.5 * s; b.castShadow = false; }
  }
  // hair
  const H = M.hair;
  if (zak) {
    const cap = mesh(new THREE.SphereGeometry(0.146, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), H, R.head, 0, 0.13, -0.008); cap.scale.set(0.96, 1.0, 1.05); cap.rotation.x = -0.32;
    const back = mesh(new THREE.SphereGeometry(0.14, 18, 12), H, R.head, 0, 0.1, -0.03); back.scale.set(0.95, 0.85, 0.9);
    // messy tufts
    const tuftG = new THREE.ConeGeometry(0.042, 0.11, 7);
    const tufts = [[0, 0.27, 0.07, -0.9, 0], [0.05, 0.27, 0.05, -0.7, -0.4], [-0.05, 0.27, 0.05, -0.75, 0.45], [0.09, 0.24, 0.0, -0.3, -0.9], [-0.09, 0.245, 0.0, -0.3, 0.9], [0.02, 0.28, -0.03, -0.2, -0.2], [-0.03, 0.27, -0.07, 0.4, 0.3], [0.06, 0.25, -0.08, 0.6, -0.4], [0.0, 0.25, 0.115, -1.35, 0.1]];
    tufts.forEach(([x, y, z, rx, rz]) => { const m = mesh(tuftG, H, R.head, x, y, z); m.rotation.set(rx, 0, rz); });
    // hood behind the neck + drawstrings + kangaroo pocket
    ex.hood = mesh(new THREE.TorusGeometry(0.105, 0.05, 10, 20), M.top, R.chest, 0, 0.33, -0.075); ex.hood.rotation.x = -1.15; ex.hood.scale.set(1.15, 1, 1);
    const str = std(0xf1e7d6, 0.6);
    for (const s of [1, -1]) { const c = mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.13, 5), str, R.chest, 0.035 * s, 0.24, 0.135); c.rotation.x = -0.18; }
    const pocket = mesh(new RoundedBoxGeometry(0.22, 0.1, 0.03, 2, 0.012), std(0x9a5016, 0.85), R.spine, 0, 0.07, 0.093); pocket.scale.z = 1;
    // hoodie hem band
    const hem = mesh(new THREE.CylinderGeometry(0.152 * 1.07, 0.152 * 1.07, 0.04, 16), std(0x9a5016, 0.85), R.spine, 0, -0.02, 0); hem.scale.z = 0.72;
  } else {
    const cap = mesh(new THREE.SphereGeometry(0.146, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.56), H, R.head, 0, 0.125, -0.01); cap.scale.set(0.97, 1.03, 1.05); cap.rotation.x = -0.4;
    const back = mesh(new THREE.SphereGeometry(0.14, 18, 12), H, R.head, 0, 0.1, -0.035); back.scale.set(0.97, 0.95, 0.92);
    // bangs swept to one side
    const bang = mesh(new THREE.SphereGeometry(0.09, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), H, R.head, 0.035, 0.215, 0.085); bang.scale.set(1.2, 0.55, 0.75); bang.rotation.set(0.6, 0, -0.35);
    // side locks
    for (const s of [1, -1]) { const l = mesh(new THREE.CapsuleGeometry(0.026, 0.1, 4, 8), H, R.head, 0.122 * s, 0.07, 0.035); l.rotation.z = 0.12 * s; }
    // high bun + scrunchie
    ex.bun = mesh(new THREE.SphereGeometry(0.07, 16, 12), H, R.head, 0, 0.3, -0.06);
    const tie = mesh(new THREE.TorusGeometry(0.045, 0.014, 8, 18), std(0x3dd9e8, 0.5, 0, { emissive: new THREE.Color(0x3dd9e8), emissiveIntensity: 0.15 }), R.head, 0, 0.255, -0.045); tie.rotation.x = Math.PI / 2 - 0.4;
    // jacket: zip, collar, dark side panels
    mesh(new THREE.BoxGeometry(0.008, 0.33, 0.01), std(0x2a3010, 0.5), R.chest, 0, 0.16, 0.137);
    const collar = mesh(new THREE.TorusGeometry(0.068, 0.022, 8, 18), M.top, R.chest, 0, 0.345, 0.0); collar.rotation.x = Math.PI / 2;
    const band = mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.03, 16), std(0x1d2229, 0.8), R.spine, 0, 0.0, 0); band.scale.z = 0.72;
  }
  // comic sweat: 3 drops on the forehead/temples + one big anime drop
  const dropMat = new THREE.MeshStandardMaterial({ color: 0xd8f6ff, roughness: 0.05, metalness: 0.1, emissive: new THREE.Color(0x4fb7d0), emissiveIntensity: 0.35, transparent: true, opacity: 0.95 });
  const dropGeo = new THREE.SphereGeometry(0.011, 10, 8);
  ex.sweat = [];
  for (let i = 0; i < 4; i++) { const g = new THREE.Group(); const d = mesh(dropGeo, dropMat, g); d.scale.set(0.8, 1.25, 0.8); const tip = mesh(new THREE.ConeGeometry(0.0085, 0.016, 8), dropMat, g, 0, 0.014, 0); void tip; g.visible = false; R.head.add(g); ex.sweat.push(g); }
  { const g = new THREE.Group(); const d = mesh(new THREE.SphereGeometry(0.03, 14, 10), dropMat, g); d.scale.set(0.8, 1.15, 0.5); mesh(new THREE.ConeGeometry(0.023, 0.042, 10), dropMat, g, 0, 0.036, 0); g.position.set(0.145, 0.23, 0.04); g.rotation.z = -0.35; g.visible = false; R.head.add(g); ex.bigDrop = g; }
  return R;
}

/**
 * face(R, f) — setFace plus the film's extras.
 * f: { blink, brow, browTilt, browL, browR, mouth (0..1 open), smile (-1..1), look [x,y], squint, grin (0..1 open smile), sweat (0..1), bigDrop (0..1), t }
 */
export function face(R, f = {}) {
  setFace(R, f);
  const F = R.face, ex = R.extra;
  for (const k of ["L", "R"]) {
    const e = F["eye" + k], s = e.userData.s; const sq = f.squint ?? 0;
    e.scale.set(s, s * Math.max(0.06, 1 - (f.blink ?? 0)) * (1 - sq * 0.62), s);
    const bOff = k === "L" ? (f.browL ?? 0) : (f.browR ?? 0);
    F["brow" + k].position.y += bOff * 0.018;
  }
  const m = f.mouth ?? 0, sm = f.smile ?? 0, grin = f.grin ?? 0;
  // open mouth: ellipse; a grin widens it and flattens the top
  F.mouthOpen.visible = m > 0.04 || grin > 0.04;
  F.mouthOpen.scale.set(1.15 + grin * 0.9 - m * 0.2, 0.15 + m * 1.35 + grin * 0.55, 0.32);
  F.mouthOpen.position.y = -grin * 0.006;
  ex.teeth.visible = grin > 0.25 || m > 0.45; ex.teeth.scale.x = 0.8 + grin * 0.8; ex.teeth.position.y = 0.005 + m * 0.012 + grin * 0.002;
  ex.arc.visible = m < 0.12 && grin < 0.1;
  ex.arc.rotation.z = sm >= 0 ? Math.PI : 0; ex.arc.scale.set(1, Math.max(0.08, Math.abs(sm)) * 0.9, 1);
  ex.arc.position.y = sm >= 0 ? 0.004 : -0.006;
  // sweat
  const sw = f.sweat ?? 0, t = f.t ?? 0;
  ex.sweat.forEach((g, i) => {
    const on = sw > i * 0.24 + 0.02; g.visible = on; if (!on) return;
    const ph = (t * 0.9 + i * 0.31) % 1, side = i % 2 ? 1 : -1;
    g.position.set(side * (0.06 + 0.05 * (i >> 1)), 0.235 - ph * 0.13 - (i >> 1) * 0.03, 0.118 - (i >> 1) * 0.03 + ph * 0.02);
    g.scale.setScalar(0.8 + 0.4 * Math.sin(Math.PI * ph));
  });
  ex.bigDrop.visible = (f.bigDrop ?? 0) > 0.02; ex.bigDrop.scale.setScalar(clamp(f.bigDrop ?? 0) * (1 + 0.04 * Math.sin(t * 9)));
}

/* ---------------------------------------------------------------- lip sync */
const VOW = /[aeiouyàâäéèêëîïôöûüù]+/gi;
/** words in film time for a placement { key, from, to, at } of the manifest */
export function placedWords(voices, P) {
  const take = voices[P.key];
  return take.words.filter(w => w.start >= P.from && w.start < P.to && /[\p{L}]/u.test(w.text)).map(w => ({ text: w.text, start: P.at + w.start - P.from, end: P.at + w.end - P.from, syl: Math.max(1, (w.text.match(VOW) || []).length) }));
}
/** mouth opening 0..1 at time t from a word list (syllable pulses), plus panting for breath segments */
export function mouthAt(t, words, breaths = []) {
  let m = 0;
  for (const w of words) {
    const s = w.start - 0.03, e = w.end + 0.04;
    if (t < s - 0.1 || t > e + 0.12) continue;
    if (t >= s && t <= e) { const ph = ((t - s) / (e - s)) * w.syl; const p = Math.sin(Math.PI * (ph % 1)); m = Math.max(m, 0.22 + 0.78 * p ** 0.7 * (w.text === w.text.toUpperCase() && w.text.length > 2 ? 1.2 : 1)); }
    else m = Math.max(m, 0.12 * (1 - Math.min(Math.abs(t - s), Math.abs(t - e)) / 0.12));
  }
  for (const [a, b] of breaths) if (t >= a && t <= b) m = Math.max(m, 0.35 + 0.25 * Math.sin((t - a) * 22));
  return clamp(m, 0, 1);
}

/* ---------------------------------------------------------------- props */
export function makeHandPhone(glow = 0xcfefff) {
  const g = new THREE.Group();
  const body = mesh(new RoundedBoxGeometry(0.078, 0.162, 0.011, 2, 0.008), std(0x15191e, 0.3, 0.6), g);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.15), new THREE.MeshBasicMaterial({ color: glow, toneMapped: true })); scr.position.z = 0.0058; g.add(scr);
  return { group: g, body, screen: scr };
}
export function makeBottle(color = 0xd7f25a) {
  const g = new THREE.Group();
  mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.19, 16), std(color, 0.35, 0.2), g, 0, 0, 0);
  mesh(new THREE.CylinderGeometry(0.025, 0.033, 0.03, 14), std(0x20262c, 0.5), g, 0, 0.11, 0);
  mesh(new THREE.TorusGeometry(0.016, 0.004, 6, 12), std(0x20262c, 0.5), g, 0, 0.135, 0);
  return g;
}
export function makeDumbbell() {
  const g = new THREE.Group(); const iron = std(0x2a2f35, 0.45, 0.6), chrome = std(0xa8b0b6, 0.25, 0.9);
  const h = mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.16, 10), chrome, g); h.rotation.z = Math.PI / 2;
  for (const s of [1, -1]) { const p = mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 6), iron, g, 0.105 * s, 0, 0); p.rotation.z = Math.PI / 2; }
  return g;
}

/* ---------------------------------------------------------------- poses */
const setRot = (o, x = 0, y = 0, z = 0) => { o.quaternion.identity(); o.rotation.set(x, y, z); };
/**
 * pose(R, p) — a full-body pose from scalar parameters (radians). Missing values = rest.
 * p: { hy (hips height), hz, hx, ry (root yaw), spine, chest, chestY, chestZ, neck, neckY, head, headY, headZ,
 *      thL, thR, thLz, thRz, knL, knR, anL, anR, uaL:[x,y,z], uaR:[x,y,z], elL, elR }
 */
export function pose(R, p) {
  resetPose(R);
  R.hips.position.set(p.hx ?? 0, (p.hy ?? R.L.hipY), p.hz ?? 0);
  R.hips.rotation.set(p.hipsX ?? 0, p.hipsY ?? 0, p.hipsZ ?? 0);
  R.spine.rotation.set(p.spine ?? 0, p.spineY ?? 0, p.spineZ ?? 0);
  R.chest.rotation.set(p.chest ?? 0, p.chestY ?? 0, p.chestZ ?? 0);
  R.neck.rotation.set(p.neck ?? 0, p.neckY ?? 0, 0);
  R.head.rotation.set(p.head ?? 0, p.headY ?? 0, p.headZ ?? 0);
  const L = R.sides.L, Rr = R.sides.R;
  setRot(L.thigh, p.thL ?? 0, 0, p.thLz ?? 0.03); setRot(Rr.thigh, p.thR ?? 0, 0, p.thRz ?? -0.03);
  setRot(L.knee, p.knL ?? 0.03); setRot(Rr.knee, p.knR ?? 0.03);
  setRot(L.ankle, p.anL ?? 0); setRot(Rr.ankle, p.anR ?? 0);
  const ua = p.uaL ?? [0.05, 0, 0.1], ub = p.uaR ?? [0.05, 0, -0.1];
  setRot(L.uarm, ...ua); setRot(Rr.uarm, ...ub);
  setRot(L.elbow, p.elL ?? -0.2); setRot(Rr.elbow, p.elR ?? -0.2);
}
export function mixPose(a, b, u) {
  const o = {};
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const x = a[k], y = b[k];
    if (x === undefined) o[k] = y; else if (y === undefined) o[k] = x;
    else if (Array.isArray(x)) o[k] = x.map((v, i) => lerp(v, y[i], u)); else o[k] = lerp(x, y, u);
  }
  return o;
}
/** seated on a seat whose top is at 0.47 (root on the floor below the hips) */
export const SIT = { hy: 0.56, hz: 0, spine: -0.2, chest: 0.05, neck: 0.1, head: 0.15, thL: -1.48, thR: -1.48, thLz: 0.1, thRz: -0.1, knL: 1.5, knR: 1.5, anL: -0.05, anR: -0.05, uaL: [-0.2, 0, 0.15], uaR: [-0.2, 0, -0.15], elL: -1.2, elR: -1.2 };
export const SLUMP = { hy: 0.53, hz: 0.06, spine: -0.48, chest: -0.1, neck: 0.18, head: 0.18, thL: -1.25, thR: -1.3, thLz: 0.28, thRz: -0.3, knL: 1.05, knR: 1.1, anL: -0.3, anR: -0.3, uaL: [0.05, 0, 0.55], uaR: [0.05, 0, -0.55], elL: -0.4, elR: -0.5 };
export const STAND = { hy: 0.99, spine: 0.02, chest: -0.02, uaL: [0.05, 0, 0.12], uaR: [0.05, 0, -0.12], elL: -0.2, elR: -0.2 };

/** Two hands on a phone held in front of the chest/face (world position + facing), elbows out and down. */
export function holdPhone(R, phone, { hands = "both", spread = 0.045 } = {}) {
  phone.updateWorldMatrix(true, false);
  const q = new THREE.Quaternion(); phone.getWorldQuaternion(q);
  const right = V(1, 0, 0).applyQuaternion(q), up = V(0, 1, 0).applyQuaternion(q), back = V(0, 0, -1).applyQuaternion(q);
  const c = worldOf(phone);
  R.root.updateWorldMatrix(true, true);
  const rootQ = new THREE.Quaternion(); R.root.getWorldQuaternion(rootQ);
  const out = s => V(0.5 * s, -0.55, -0.35).applyQuaternion(rootQ);
  for (const [k, s] of [["L", 1], ["R", -1]]) {
    if (hands !== "both" && hands !== k) continue;
    const S = R.sides[k];
    // the wrist sits behind and below the phone edge so the fist wraps it
    const tgt = c.clone().add(right.clone().multiplyScalar(spread * s * (R.who === "lea" ? 1 : 1))).add(up.clone().multiplyScalar(-0.06)).add(back.clone().multiplyScalar(0.03));
    const sh = worldOf(S.shoulder);
    armIK(R, S, tgt, sh.clone().add(out(s)));
  }
}

/* ---------------------------------------------------------------- set: the flat (living room) */
export function makeFlat() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x120e0c);
  const g = scene;
  const S = {};
  // floor: warm wood planks
  const wood = canvasTex(512, 512, (c, w, h) => {
    c.fillStyle = "#5a3a25"; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 8; i++) { const y = i * 64; c.fillStyle = `hsl(24, ${38 + rnd(i) * 10}%, ${20 + rnd(i, 2) * 8}%)`; c.fillRect(0, y, w, 62); c.fillStyle = "rgba(0,0,0,.35)"; c.fillRect(0, y + 62, w, 2); const off = rnd(i, 3) * w; c.fillRect(off, y, 2, 62);
      for (let k = 0; k < 14; k++) { c.strokeStyle = `rgba(30,15,5,${0.08 + rnd(i * 20 + k) * 0.1})`; c.beginPath(); const yy = y + 4 + rnd(i * 31 + k) * 56; c.moveTo(0, yy); c.bezierCurveTo(w * 0.3, yy + 3, w * 0.6, yy - 3, w, yy + 1); c.stroke(); } }
  }, { repeat: [4, 4] });
  const floor = mesh(new THREE.PlaneGeometry(12, 12), new THREE.MeshStandardMaterial({ map: wood, roughness: 0.55 }), g); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
  // walls: plaster
  const plaster = canvasTex(256, 256, (c, w, h) => { c.fillStyle = "#8c8479"; c.fillRect(0, 0, w, h); for (let i = 0; i < 2000; i++) { c.fillStyle = `rgba(${rnd(i) > 0.5 ? "255,240,220" : "0,0,0"},${0.03 * rnd(i, 1)})`; c.fillRect(rnd(i, 2) * w, rnd(i, 3) * h, 2, 2); } }, { repeat: [3, 2] });
  const wallM = new THREE.MeshStandardMaterial({ map: plaster, roughness: 0.92 });
  const back = mesh(new THREE.PlaneGeometry(9, 4.2), wallM, g, 0, 2.1, -0.95); back.receiveShadow = true;
  const left = mesh(new THREE.PlaneGeometry(7, 4.2), wallM, g, -3.2, 2.1, 2.5); left.rotation.y = Math.PI / 2;
  const right = mesh(new THREE.PlaneGeometry(7, 4.2), wallM, g, 3.2, 2.1, 2.5); right.rotation.y = -Math.PI / 2;
  const front = mesh(new THREE.PlaneGeometry(9, 4.2), wallM, g, 0, 2.1, 4.4); front.rotation.y = Math.PI;
  mesh(new THREE.BoxGeometry(9, 0.1, 0.02), std(0x2a211b, 0.7), g, 0, 0.05, -0.94); // skirting
  // window on the back wall (night city)
  const city = canvasTex(512, 640, (c, w, h) => {
    const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, "#0b1426"); gr.addColorStop(0.7, "#1d2a44"); gr.addColorStop(1, "#3a3046"); c.fillStyle = gr; c.fillRect(0, 0, w, h);
    for (let b = 0; b < 9; b++) { const bx = b * 60 - 20 + rnd(b) * 20, bw = 50 + rnd(b, 1) * 40, bh = 180 + rnd(b, 2) * 300; c.fillStyle = `hsl(220, 25%, ${7 + rnd(b, 3) * 6}%)`; c.fillRect(bx, h - bh, bw, bh);
      for (let yy = h - bh + 12; yy < h - 8; yy += 18) for (let xx = bx + 6; xx < bx + bw - 8; xx += 13) if (rnd(xx * 3.1 + yy, b) > 0.58) { c.fillStyle = rnd(xx + yy, 7) > 0.3 ? "#f2c27a" : "#9fd4ff"; c.globalAlpha = 0.55 + rnd(xx, yy) * 0.45; c.fillRect(xx, yy, 7, 9); c.globalAlpha = 1; } }
  });
  const win = new THREE.Group(); win.position.set(-1.9, 1.75, -0.93); g.add(win);
  mesh(new THREE.PlaneGeometry(1.1, 1.45), new THREE.MeshBasicMaterial({ map: city, toneMapped: true, color: 0x9aa4b4 }), win);
  const frameM = std(0xe8e2d6, 0.6);
  for (const [x, y, w_, h_] of [[0, 0.75, 1.2, 0.06], [0, -0.75, 1.2, 0.06], [-0.58, 0, 0.06, 1.55], [0.58, 0, 0.06, 1.55], [0, 0, 0.04, 1.45], [0, 0.1, 1.1, 0.035]]) mesh(new THREE.BoxGeometry(w_, h_, 0.06), frameM, win, x, y, 0.03);
  // curtain
  const curtain = mesh(new THREE.BoxGeometry(0.35, 2.1, 0.05), std(0x7a3f2c, 0.95), g, -1.18, 1.6, -0.86); void curtain;
  // posters / frames above the sofa
  const poster = (hue, seed) => canvasTex(256, 340, (c, w, h) => { c.fillStyle = `hsl(${hue}, 25%, 82%)`; c.fillRect(0, 0, w, h); c.fillStyle = `hsl(${hue + 160}, 45%, 42%)`; c.beginPath(); c.arc(w * 0.5, h * 0.42, w * 0.28, 0, Math.PI * 2); c.fill(); c.fillStyle = `hsl(${hue + 20}, 55%, 52%)`; c.fillRect(w * 0.18, h * (0.6 + rnd(seed) * 0.1), w * 0.64, h * 0.08); c.fillStyle = "rgba(0,0,0,.65)"; c.fillRect(w * 0.18, h * 0.82, w * 0.4, 6); });
  for (const [x, y, w_, h_, hue] of [[0.15, 1.72, 0.52, 0.68, 20], [0.86, 1.62, 0.38, 0.5, 190], [-0.48, 1.56, 0.32, 0.42, 80]]) {
    mesh(new THREE.BoxGeometry(w_ + 0.05, h_ + 0.05, 0.03), std(0x1c1612, 0.5), g, x, y, -0.93);
    mesh(new THREE.PlaneGeometry(w_, h_), new THREE.MeshStandardMaterial({ map: poster(hue, x), roughness: 0.6 }), g, x, y, -0.913);
  }
  // shelf with books on the right wall section
  const shelf = new THREE.Group(); shelf.position.set(1.75, 1.25, -0.82); g.add(shelf);
  mesh(new THREE.BoxGeometry(0.9, 0.03, 0.22), std(0x3a2a1e, 0.6), shelf);
  for (let i = 0; i < 9; i++) { const h_ = 0.17 + rnd(i, 4) * 0.08; const b = mesh(new THREE.BoxGeometry(0.035 + rnd(i, 5) * 0.02, h_, 0.16), std(new THREE.Color().setHSL(rnd(i, 6), 0.35, 0.3 + rnd(i, 7) * 0.2), 0.8), shelf, -0.38 + i * 0.065, h_ / 2 + 0.015, 0); b.rotation.z = i === 7 ? 0.25 : 0; }
  mesh(new THREE.SphereGeometry(0.06, 12, 10), std(0xd9c7a8, 0.6), shelf, 0.32, 0.075, 0);
  // the sofa
  const sofa = new THREE.Group(); g.add(sofa); S.sofa = sofa;
  const fab = std(0x3f5566, 0.95), fab2 = std(0x4a6273, 0.95);
  mesh(new RoundedBoxGeometry(2.3, 0.3, 0.95, 3, 0.05), fab, sofa, 0, 0.2, -0.1);
  for (let i = 0; i < 3; i++) { const c = mesh(new RoundedBoxGeometry(0.72, 0.14, 0.8, 4, 0.06), fab2, sofa, -0.74 + i * 0.74, 0.4, 0.0); c.receiveShadow = true; }
  S.backCushions = [];
  for (let i = 0; i < 3; i++) { const c = mesh(new RoundedBoxGeometry(0.72, 0.52, 0.2, 4, 0.08), fab2, sofa, -0.74 + i * 0.74, 0.74, -0.4); c.rotation.x = -0.12; S.backCushions.push(c); }
  mesh(new RoundedBoxGeometry(2.3, 0.72, 0.18, 3, 0.06), fab, sofa, 0, 0.62, -0.5);
  for (const s of [1, -1]) mesh(new RoundedBoxGeometry(0.2, 0.62, 0.95, 3, 0.08), fab, sofa, 1.2 * s, 0.4, -0.1);
  for (const [x, z] of [[-1.05, 0.28], [1.05, 0.28], [-1.05, -0.48], [1.05, -0.48]]) mesh(new THREE.CylinderGeometry(0.025, 0.02, 0.06, 8), std(0x1a1310, 0.5), sofa, x, 0.03, z);
  // throw pillow (it jumps)
  const pillowTex = canvasTex(128, 128, (c, w, h) => { c.fillStyle = "#e7d8bc"; c.fillRect(0, 0, w, h); c.strokeStyle = "#c46a3c"; c.lineWidth = 9; for (let i = -2; i < 6; i++) { c.beginPath(); c.moveTo(i * 30, 0); c.lineTo(i * 30 + 60, h); c.stroke(); } });
  S.pillow = mesh(new RoundedBoxGeometry(0.36, 0.36, 0.13, 5, 0.06), new THREE.MeshStandardMaterial({ map: pillowTex, roughness: 0.95 }), g);
  // rug
  const rugT = canvasTex(512, 384, (c, w, h) => { c.fillStyle = "#7d4532"; c.fillRect(0, 0, w, h); c.strokeStyle = "#e4c9a0"; c.lineWidth = 10; c.strokeRect(24, 24, w - 48, h - 48); c.lineWidth = 4; c.strokeRect(48, 48, w - 96, h - 96); c.fillStyle = "#2f4a55"; for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(w / 2, 80 + i * 40); c.lineTo(w / 2 + 60, 100 + i * 40); c.lineTo(w / 2, 120 + i * 40); c.lineTo(w / 2 - 60, 100 + i * 40); c.fill(); } for (let i = 0; i < 4000; i++) { c.fillStyle = `rgba(0,0,0,${0.06 * rnd(i, 9)})`; c.fillRect(rnd(i, 1) * w, rnd(i, 2) * h, 2, 2); } });
  const rug = mesh(new RoundedBoxGeometry(2.6, 0.015, 1.9, 2, 0.006), new THREE.MeshStandardMaterial({ map: rugT, roughness: 1 }), g, 0, 0.008, 1.05); rug.receiveShadow = true;
  // coffee table + props
  const table = new THREE.Group(); table.position.set(0, 0, 1.05); g.add(table);
  const oak = std(0x8a6340, 0.5);
  mesh(new RoundedBoxGeometry(1.1, 0.05, 0.55, 2, 0.02), oak, table, 0, 0.4, 0);
  for (const [x, z] of [[-0.5, -0.22], [0.5, -0.22], [-0.5, 0.22], [0.5, 0.22]]) mesh(new THREE.CylinderGeometry(0.022, 0.018, 0.38, 8), oak, table, x, 0.19, z);
  const mug = (x, z, c) => { const m = new THREE.Group(); m.position.set(x, 0.425, z); table.add(m); mesh(new THREE.CylinderGeometry(0.04, 0.036, 0.09, 14), std(c, 0.4), m, 0, 0.045, 0); const h = mesh(new THREE.TorusGeometry(0.025, 0.007, 6, 12), std(c, 0.4), m, 0.045, 0.05, 0); h.rotation.y = 0; };
  mug(-0.3, 0.05, 0xe9e2d3); mug(0.22, -0.08, 0xd06a3e);
  const bowl = mesh(new THREE.SphereGeometry(0.11, 18, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), std(0x2f4a55, 0.5), table, -0.02, 0.53, 0.06); bowl.rotation.x = Math.PI;
  for (let i = 0; i < 9; i++) mesh(new RoundedBoxGeometry(0.05, 0.008, 0.04, 1, 0.003), std(0xe6b24f, 0.7), table, -0.02 + (rnd(i) - 0.5) * 0.12, 0.49 + rnd(i, 1) * 0.03, 0.06 + (rnd(i, 2) - 0.5) * 0.12).rotation.set(rnd(i, 3), rnd(i, 4) * 3, rnd(i, 5));
  mesh(new RoundedBoxGeometry(0.05, 0.02, 0.17, 1, 0.008), std(0x15191e, 0.5), table, 0.38, 0.435, 0.1).rotation.y = 0.4;
  // floor lamp (left of the sofa) — the motivated key light
  const lamp = new THREE.Group(); lamp.position.set(-1.55, 0, -0.35); g.add(lamp); S.lamp = lamp;
  mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.03, 20), std(0x1c1c1c, 0.4, 0.6), lamp, 0, 0.015, 0);
  mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.55, 8), std(0x1c1c1c, 0.4, 0.6), lamp, 0, 0.78, 0);
  S.shadeMat = new THREE.MeshStandardMaterial({ color: 0xf1dcb6, roughness: 0.9, side: THREE.DoubleSide, emissive: new THREE.Color(0xffb46a), emissiveIntensity: 1.2 });
  mesh(new THREE.CylinderGeometry(0.17, 0.25, 0.3, 24, 1, true), S.shadeMat, lamp, 0, 1.62, 0).castShadow = false;
  S.key = new THREE.SpotLight(0xffc690, 9, 9, 1.05, 0.75, 1.3); S.key.position.set(-1.5, 1.66, -0.25); S.key.target.position.set(0.1, 0.65, 0.45); g.add(S.key, S.key.target);
  S.key.castShadow = true; S.key.shadow.mapSize.set(1024, 1024); S.key.shadow.bias = -0.0004; S.key.shadow.radius = 4; S.key.shadow.camera.near = 0.2; S.key.shadow.camera.far = 8;
  S.lampGlow = new THREE.PointLight(0xffc488, 2.2, 6, 1.4); S.lampGlow.position.set(-1.55, 1.75, -0.3); g.add(S.lampGlow);
  // plant (right of the sofa)
  const plant = new THREE.Group(); plant.position.set(1.62, 0, -0.45); g.add(plant);
  mesh(new THREE.CylinderGeometry(0.17, 0.13, 0.36, 16), std(0xc9b79a, 0.8), plant, 0, 0.18, 0);
  const leafM = std(0x3d6b3a, 0.7, 0, { side: THREE.DoubleSide });
  for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2 + rnd(i) * 0.4, len = 0.45 + rnd(i, 1) * 0.45, tilt = 0.35 + rnd(i, 2) * 0.6;
    const stem = new THREE.Group(); stem.position.set(0, 0.34, 0); stem.rotation.set(0, a, 0); plant.add(stem);
    const leaf = mesh(new THREE.SphereGeometry(0.1, 10, 6), leafM, stem, 0, 0, 0); leaf.scale.set(0.55, 0.06, 1); leaf.position.set(0, len * Math.cos(tilt) * 0.9, len * Math.sin(tilt) * 0.7); leaf.rotation.x = tilt - 0.4;
    const st = mesh(new THREE.CylinderGeometry(0.006, 0.008, len, 4), std(0x2f4f2a, 0.8), stem, 0, len * Math.cos(tilt) * 0.45, len * Math.sin(tilt) * 0.35); st.rotation.x = tilt; }
  // TV unit in front of the sofa (seen in reverse shots); its glow is the cool fill
  const tv = new THREE.Group(); tv.position.set(0.2, 0, 3.0); tv.rotation.y = Math.PI; g.add(tv); S.tv = tv;
  mesh(new RoundedBoxGeometry(1.7, 0.42, 0.4, 2, 0.02), std(0x2a2420, 0.6), tv, 0, 0.21, 0);
  mesh(new RoundedBoxGeometry(1.2, 0.7, 0.04, 2, 0.01), std(0x0c0d0e, 0.3, 0.5), tv, 0, 0.85, 0);
  S.tvScreen = mesh(new THREE.PlaneGeometry(1.15, 0.65), new THREE.MeshBasicMaterial({ color: 0x24406a }), tv, 0, 0.85, 0.022);
  S.tvLight = new THREE.PointLight(0x8fb0ff, 2.4, 7, 1.2); S.tvLight.position.set(0.2, 0.95, 2.7); g.add(S.tvLight);
  S.hemi = new THREE.HemisphereLight(0x8a7a6a, 0x1a120c, 0.35); g.add(S.hemi);
  // phone glows (face light), one per character, positioned per frame
  S.glowZ = new THREE.PointLight(0xbfe6ff, 0, 1.1, 1.6); S.glowL = new THREE.PointLight(0xbfe6ff, 0, 1.1, 1.6); g.add(S.glowZ, S.glowL);
  return { scene, ...S };
}

/* ---------------------------------------------------------------- set: the street at night */
export function makeStreet() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0a1220); scene.fog = new THREE.Fog(0x0e1828, 14, 46);
  const S = {};
  const asphalt = canvasTex(256, 256, (c, w, h) => { c.fillStyle = "#24282d"; c.fillRect(0, 0, w, h); for (let i = 0; i < 5000; i++) { c.fillStyle = `rgba(${rnd(i) > 0.5 ? "255,255,255" : "0,0,0"},${0.06 * rnd(i, 1)})`; c.fillRect(rnd(i, 2) * w, rnd(i, 3) * h, 2, 2); } }, { repeat: [30, 4] });
  const road = mesh(new THREE.PlaneGeometry(120, 9), new THREE.MeshStandardMaterial({ map: asphalt, roughness: 0.75, metalness: 0.05 }), scene, 20, 0, 3.5); road.rotation.x = -Math.PI / 2; road.receiveShadow = true;
  for (let x = -40; x < 80; x += 4) { const d = mesh(new THREE.PlaneGeometry(2, 0.12), std(0xd9d6c8, 0.6), scene, x, 0.003, 3.2); d.rotation.x = -Math.PI / 2; }
  const pave = canvasTex(256, 256, (c, w, h) => { c.fillStyle = "#4a4743"; c.fillRect(0, 0, w, h); c.strokeStyle = "rgba(0,0,0,.35)"; c.lineWidth = 3; for (let i = 0; i <= 4; i++) { c.beginPath(); c.moveTo(i * 64, 0); c.lineTo(i * 64, h); c.stroke(); c.beginPath(); c.moveTo(0, i * 64); c.lineTo(w, i * 64); c.stroke(); } }, { repeat: [60, 1.5] });
  const walk = mesh(new THREE.BoxGeometry(120, 0.14, 3), new THREE.MeshStandardMaterial({ map: pave, roughness: 0.85 }), scene, 20, 0.07, -1.5); walk.receiveShadow = true;
  mesh(new THREE.BoxGeometry(120, 0.15, 0.14), std(0x6d6a64, 0.8), scene, 20, 0.075, 0.0);
  // facades
  const facade = (seed, hue) => canvasTex(256, 512, (c, w, h) => {
    c.fillStyle = `hsl(${hue}, 14%, ${14 + rnd(seed) * 8}%)`; c.fillRect(0, 0, w, h);
    for (let yy = 30; yy < h - 120; yy += 70) for (let xx = 22; xx < w - 40; xx += 74) { const lit = rnd(xx + yy * 3, seed) > 0.45; c.fillStyle = lit ? (rnd(xx, yy + seed) > 0.25 ? "#e9b46a" : "#9cc8ee") : "#111820"; c.fillRect(xx, yy, 44, 50); c.fillStyle = "rgba(0,0,0,.4)"; c.fillRect(xx, yy + 24, 44, 3); c.fillRect(xx + 21, yy, 3, 50); }
    c.fillStyle = rnd(seed, 2) > 0.5 ? "#d9a35a" : "#6f9cc2"; c.globalAlpha = 0.85; c.fillRect(16, h - 100, w - 32, 80); c.globalAlpha = 1; c.fillStyle = "#121212"; c.fillRect(16, h - 108, w - 32, 10);
  });
  for (let i = 0; i < 14; i++) {
    const w_ = 5 + rnd(i) * 3, h_ = 8 + rnd(i, 1) * 9, x = -16 + i * 6.6;
    const m = new THREE.MeshStandardMaterial({ map: facade(i, 20 + rnd(i, 3) * 200), roughness: 0.9, emissive: new THREE.Color(0xffffff), emissiveIntensity: 0.55 });
    m.emissiveMap = m.map;
    const b = mesh(new THREE.BoxGeometry(w_, h_, 3), m, scene, x, h_ / 2, -4.6); b.receiveShadow = true;
  }
  // street lamps
  S.lamps = [];
  for (let i = 0; i < 9; i++) {
    const x = -6 + i * 8; const g = new THREE.Group(); g.position.set(x, 0, -0.4); scene.add(g);
    mesh(new THREE.CylinderGeometry(0.06, 0.08, 4.6, 8), std(0x2a2f35, 0.5, 0.6), g, 0, 2.3, 0);
    mesh(new THREE.BoxGeometry(0.08, 0.08, 0.9), std(0x2a2f35, 0.5, 0.6), g, 0, 4.6, 0.45);
    mesh(new THREE.BoxGeometry(0.34, 0.08, 0.2), new THREE.MeshStandardMaterial({ color: 0xffd9a0, emissive: new THREE.Color(0xffc070), emissiveIntensity: 3 }), g, 0, 4.55, 0.85);
    S.lamps.push(x);
  }
  S.lampLights = [0, 1, 2].map(() => { const l = new THREE.PointLight(0xffb96a, 18, 13, 1.5); scene.add(l); return l; });
  S.fill = new THREE.PointLight(0xffd2a0, 0, 6, 1.4); scene.add(S.fill); // shop-window fill on faces, placed per shot
  S.moon = new THREE.DirectionalLight(0x8fb2ff, 0.55); S.moon.position.set(-6, 10, 8); scene.add(S.moon, S.moon.target);
  S.moon.castShadow = true; S.moon.shadow.mapSize.set(1024, 1024); Object.assign(S.moon.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 40 });
  S.hemi = new THREE.HemisphereLight(0x4a6a9a, 0x1a1410, 0.5); scene.add(S.hemi);
  // parked cars (simple)
  for (const [x, c] of [[3, 0x7a2e2a], [17, 0x2d4a5e], [29, 0xb9b4a8]]) { const car = new THREE.Group(); car.position.set(x, 0, 0.95); scene.add(car); mesh(new RoundedBoxGeometry(3.8, 0.7, 1.7, 3, 0.2), std(c, 0.35, 0.4), car, 0, 0.55, 0); mesh(new RoundedBoxGeometry(2.1, 0.55, 1.5, 3, 0.2), std(0x101418, 0.1, 0.6), car, -0.2, 1.1, 0); for (const [wx, wz] of [[-1.25, 0.8], [1.25, 0.8], [-1.25, -0.8], [1.25, -0.8]]) { const w = mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.22, 14), std(0x0d0d0d, 0.8), car, wx, 0.32, wz); w.rotation.x = Math.PI / 2; } }
  /** place the 3 lamp lights on the lamps nearest to x */
  S.lightNear = x => { const near = [...S.lamps].sort((a, b) => Math.abs(a - x) - Math.abs(b - x)).slice(0, 3); near.forEach((lx, i) => S.lampLights[i].position.set(lx, 4.3, 0.45)); };
  return { scene, ...S };
}

/* ---------------------------------------------------------------- set: the gym */
export function makeGym() {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x0e1216);
  const S = {};
  const rubber = canvasTex(256, 256, (c, w, h) => { c.fillStyle = "#1b1e21"; c.fillRect(0, 0, w, h); for (let i = 0; i < 3000; i++) { c.fillStyle = `rgba(${rnd(i) > 0.7 ? "120,140,150" : "0,0,0"},${0.12 * rnd(i, 1)})`; c.fillRect(rnd(i, 2) * w, rnd(i, 3) * h, 2, 2); } c.strokeStyle = "rgba(0,0,0,.6)"; c.lineWidth = 3; c.strokeRect(0, 0, w, h); }, { repeat: [10, 10] });
  const floor = mesh(new THREE.PlaneGeometry(14, 14), new THREE.MeshStandardMaterial({ map: rubber, roughness: 0.9 }), scene); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
  const wallT = canvasTex(256, 256, (c, w, h) => { c.fillStyle = "#2b3138"; c.fillRect(0, 0, w, h); c.fillStyle = "#d7f25a"; c.fillRect(0, h * 0.62, w, 10); c.fillStyle = "#3a424b"; for (let y = 0; y < h; y += 32) c.fillRect(0, y, w, 2); }, { repeat: [6, 1] });
  const wall = mesh(new THREE.PlaneGeometry(14, 4), new THREE.MeshStandardMaterial({ map: wallT, roughness: 0.85 }), scene, 0, 2, -2.2); wall.receiveShadow = true;
  const sideW = mesh(new THREE.PlaneGeometry(10, 4), new THREE.MeshStandardMaterial({ color: 0x252b31, roughness: 0.9 }), scene, -3.5, 2, 2); sideW.rotation.y = Math.PI / 2;
  // mirror strip
  mesh(new THREE.PlaneGeometry(4.2, 1.6), new THREE.MeshStandardMaterial({ color: 0x6f8794, roughness: 0.08, metalness: 0.95 }), scene, 1.0, 1.35, -2.18);
  // rack + dumbbell rack + bench + plates
  const steel = std(0x1f2429, 0.4, 0.7), red = std(0xb23a2c, 0.5, 0.3);
  const rack = new THREE.Group(); rack.position.set(-1.8, 0, -1.4); scene.add(rack);
  for (const [x, z] of [[-0.6, -0.4], [0.6, -0.4], [-0.6, 0.4], [0.6, 0.4]]) mesh(new THREE.BoxGeometry(0.07, 2.3, 0.07), steel, rack, x, 1.15, z);
  for (const y of [2.28, 0.05]) for (const z of [-0.4, 0.4]) mesh(new THREE.BoxGeometry(1.27, 0.07, 0.07), steel, rack, 0, y, z);
  const bar = mesh(new THREE.CylinderGeometry(0.018, 0.018, 2.0, 10), std(0xb0b6ba, 0.25, 0.9), rack, 0, 1.4, 0.4); bar.rotation.z = Math.PI / 2;
  for (const s of [1, -1]) { const p = mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.05, 20), red, rack, 0.8 * s, 1.4, 0.4); p.rotation.z = Math.PI / 2; }
  const drack = new THREE.Group(); drack.position.set(1.6, 0, -1.6); scene.add(drack);
  mesh(new THREE.BoxGeometry(1.8, 0.06, 0.4), steel, drack, 0, 0.55, 0); mesh(new THREE.BoxGeometry(1.8, 0.06, 0.4), steel, drack, 0, 0.85, -0.1);
  for (const s of [1, -1]) mesh(new THREE.BoxGeometry(0.06, 0.9, 0.06), steel, drack, 0.85 * s, 0.45, 0);
  for (let i = 0; i < 6; i++) for (const [y, z] of [[0.62, 0], [0.92, -0.1]]) { const d = makeDumbbell(); d.position.set(-0.7 + i * 0.28, y, z); d.rotation.y = Math.PI / 2; d.scale.setScalar(0.7 + i * 0.05); drack.add(d); }
  const bench = new THREE.Group(); bench.position.set(0.9, 0, 0.1); bench.rotation.y = 0.3; scene.add(bench); S.bench = bench;
  mesh(new RoundedBoxGeometry(0.32, 0.08, 1.2, 2, 0.03), std(0x15181b, 0.6), bench, 0, 0.45, 0);
  for (const z of [-0.45, 0.45]) mesh(new THREE.BoxGeometry(0.06, 0.42, 0.06), steel, bench, 0, 0.21, z);
  // fluorescent tubes
  const tubeM = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: new THREE.Color(0xe6f4ff), emissiveIntensity: 2.5 });
  for (const x of [-1.5, 1.5]) mesh(new THREE.BoxGeometry(1.6, 0.04, 0.08), tubeM, scene, x, 3.4, -1.0);
  S.top = new THREE.SpotLight(0xe9f3ff, 26, 10, 1.0, 0.8, 1.1); S.top.position.set(0.6, 3.4, 1.4); S.top.target.position.set(0, 0.8, 0.2); scene.add(S.top, S.top.target);
  S.top.castShadow = true; S.top.shadow.mapSize.set(1024, 1024); S.top.shadow.bias = -0.0004;
  S.rim = new THREE.PointLight(0xd7f25a, 3, 6, 1.5); S.rim.position.set(-1.6, 1.8, -1.2); scene.add(S.rim);
  S.hemi = new THREE.HemisphereLight(0x9fb4c8, 0x14171a, 1.1); scene.add(S.hemi);
  S.glow = new THREE.PointLight(0xbfe6ff, 0.6, 1.0, 1.6); scene.add(S.glow);
  return { scene, ...S };
}

export { canvasTex, noise1, V };
