// Film 02 — LES EFFORTS INVISIBLES : props, character and camera helpers of this film only.
// Everything is a pure function of time (no state carried from one frame to the next).
import { THREE, RoundedBoxGeometry, clamp, lerp, inv, ss, E, noise1, hash, V, el } from "../../engine/kit.mjs";
import { makeCharacter, resetPose, legIK, armIK, worldOf } from "../../engine/rig.mjs";
import { Reflector } from "three/addons/objects/Reflector.js";

export const std = (color, rough = 0.7, metal = 0, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra });
export function mk(geo, mat, parent, x = 0, y = 0, z = 0, { cast = true, recv = true } = {}) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = recv; if (parent) parent.add(m); return m;
}

/* ---------------- textures ---------------- */
const canvas = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return [c, c.getContext("2d")]; };
let _glow, _bokeh, _smoke;
export function glowTex() {
  if (_glow) return _glow; const [c, g] = canvas(128, 128);
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.12, "rgba(255,255,255,.6)"); gr.addColorStop(0.4, "rgba(255,255,255,.12)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return (_glow = new THREE.CanvasTexture(c));
}
/** Out-of-focus highlight: a soft disc with a slightly brighter rim (lens bokeh). */
export function bokehTex() {
  if (_bokeh) return _bokeh; const [c, g] = canvas(128, 128);
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 62);
  gr.addColorStop(0, "rgba(255,255,255,.55)"); gr.addColorStop(0.78, "rgba(255,255,255,.62)"); gr.addColorStop(0.9, "rgba(255,255,255,.75)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.beginPath(); g.arc(64, 64, 62, 0, Math.PI * 2); g.fill(); return (_bokeh = new THREE.CanvasTexture(c));
}
/** Soft cloudy puff (breath vapour). */
export function smokeTex() {
  if (_smoke) return _smoke; const [c, g] = canvas(128, 128);
  for (let i = 0; i < 40; i++) {
    const a = hash(i * 3.1) * Math.PI * 2, r = hash(i * 7.7) * 26, x = 64 + Math.cos(a) * r, y = 64 + Math.sin(a) * r, s = 14 + hash(i * 1.3) * 26;
    const gr = g.createRadialGradient(x, y, 0, x, y, s); gr.addColorStop(0, "rgba(255,255,255,.07)"); gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  }
  return (_smoke = new THREE.CanvasTexture(c));
}
export function sprite(tex, color, size, opacity = 1, additive = true) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color, transparent: true, opacity, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, fog: false }));
  s.scale.setScalar(size); return s;
}
/** Canvas texture from a draw callback. */
export function canvasTex(w, h, draw, { repeat, srgb = true } = {}) {
  const [c, g] = canvas(w, h); draw(g, w, h); const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  t.anisotropy = 8; return t;
}
export function noiseTex(w, h, base, amp, { repeat = [1, 1], blot = 0, seed = 1 } = {}) {
  return canvasTex(w, h, (g) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    const img = g.getImageData(0, 0, w, h), d = img.data;
    for (let i = 0; i < w * h; i++) { const n = (hash(i * 0.731 + seed) - 0.5) * amp; d[i * 4] += n; d[i * 4 + 1] += n; d[i * 4 + 2] += n; }
    g.putImageData(img, 0, 0);
    for (let i = 0; i < blot; i++) { const x = hash(i * 5.3 + seed) * w, y = hash(i * 9.1 + seed) * h, r = 4 + hash(i * 2.7 + seed) * w * 0.06; const gr = g.createRadialGradient(x, y, 0, x, y, r); const a = hash(i * 1.9) > 0.5 ? "rgba(0,0,0,.18)" : "rgba(255,255,255,.07)"; gr.addColorStop(0, a); gr.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gr; g.fillRect(0, 0, w, h); }
  }, { repeat });
}

/** Fabric normal map: soft creases and a fine weave (procedural height → normals). */
const _nm = {};
export function fabricNormal(kind = "nylon") {
  if (_nm[kind]) return _nm[kind];
  const N = 256, H = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let h = 0;
    if (kind === "knit") h = Math.sin(x / N * Math.PI * 2 * 40) * 0.5 + Math.sin(y / N * Math.PI * 2 * 60 + Math.sin(x / N * 6.28 * 40) * 0.8) * 0.25;
    else { for (let k = 0; k < 9; k++) { const a = 0.5 + hash(k * 3.1) * 2.1, f = 2 + Math.floor(hash(k * 7.3) * 5), ph = hash(k) * 6.28; h += Math.sin((x * Math.cos(a) + y * Math.sin(a)) / N * Math.PI * 2 * f + ph + Math.sin(y / N * 6.28 * (k % 3 + 1)) * 1.5) * (0.8 / (1 + k * 0.3)); }
      h += (hash(x * 0.37 + y * 1.91) - 0.5) * 0.08 + Math.sin(x * 1.3) * Math.sin(y * 1.3) * 0.04; }
    H[y * N + x] = h;
  }
  const t = canvasTex(N, N, (g) => { const img = g.createImageData(N, N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const hx = H[y * N + ((x + 1) % N)] - H[y * N + ((x + N - 1) % N)], hy = H[((y + 1) % N) * N + x] - H[((y + N - 1) % N) * N + x]; const nx = -hx * 1.5, ny = -hy * 1.5, nz = 1, l = Math.hypot(nx, ny, nz); const i = (y * N + x) * 4; img.data[i] = (nx / l * 0.5 + 0.5) * 255; img.data[i + 1] = (ny / l * 0.5 + 0.5) * 255; img.data[i + 2] = (nz / l * 0.5 + 0.5) * 255; img.data[i + 3] = 255; } g.putImageData(img, 0, 0); }, { repeat: kind === "knit" ? [2, 2] : [3, 3], srgb: false });
  return (_nm[kind] = t);
}

/* ---------------- camera ---------------- */
/** Hand-held camera noise: several octaves, returns position (m) and rotation (rad) offsets. */
export function handheld(t, amp = 1, seed = 0) {
  const n = (f, s) => noise1(t * f + s * 10.7, seed * 3.7 + s);
  const o = (s) => n(0.55, s) * 0.6 + n(1.6, s + 11) * 0.3 + n(4.3, s + 23) * 0.12;
  return { x: o(1) * 0.012 * amp, y: o(2) * 0.01 * amp, z: o(3) * 0.008 * amp, rx: o(4) * 0.007 * amp, ry: o(5) * 0.008 * amp, rz: o(6) * 0.006 * amp };
}
/** Place a camera: position, look-at, fov, roll, plus hand-held shake. */
export function aim(cam, pos, look, { fov = 40, roll = 0, t = 0, shake = 1, seed = 0 } = {}) {
  const h = handheld(t, shake, seed);
  cam.position.set(pos.x + h.x, pos.y + h.y, pos.z + h.z); cam.up.set(0, 1, 0); cam.lookAt(look);
  cam.rotateX(h.rx); cam.rotateY(h.ry); cam.rotateZ(h.rz + roll);
  if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix(); }
}

/* ---------------- a human hand (wrist at the origin, fingers along -Y, palm towards -Z) ---------------- */
export function makeHand(mat, { side = 1, scale = 1 } = {}) {
  const root = new THREE.Group(); root.scale.setScalar(scale);
  const pg = new RoundedBoxGeometry(0.076, 0.088, 0.021, 3, 0.009);
  { const p = pg.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); const k = lerp(0.86, 1, inv(0.045, -0.045, y)); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * (p.getZ(i) < 0 ? 1.15 : 1)); } pg.computeVertexNormals(); }
  mk(pg, mat, root, 0, -0.046, 0);
  const wrist = mk(new THREE.CylinderGeometry(0.025, 0.029, 0.05, 14), mat, root, 0, 0.012, 0); wrist.scale.z = 0.62;
  const fingers = [];
  const spec = [[-0.027, 0.072], [-0.009, 0.081], [0.009, 0.076], [0.026, 0.06]];
  for (const [x, len] of spec) {
    const segs = [0.46, 0.3, 0.24].map(f => f * len), rads = [0.0086, 0.0079, 0.0071].map(r => r * (len > 0.065 ? 1 : 0.9));
    const joints = []; let parent = root, y = -0.088;
    segs.forEach((L, i) => {
      const j = new THREE.Group(); j.position.set(i === 0 ? x * side : 0, i === 0 ? y : -segs[i - 1], 0); parent.add(j);
      const c = mk(new THREE.CapsuleGeometry(rads[i], Math.max(0.001, L - rads[i] * 1.2), 3, 8), mat, j, 0, -L / 2, 0); c.scale.z = 0.92;
      joints.push(j); parent = j;
    });
    fingers.push(joints);
  }
  const thumb = []; {
    const base = new THREE.Group(); base.position.set(-0.034 * side, -0.016, -0.008); root.add(base); let parent = base;
    [0.04, 0.03, 0.026].forEach((L, i) => {
      const j = new THREE.Group(); if (i) j.position.y = -[0.04, 0.03][i - 1]; (i ? parent : base).add(j);
      mk(new THREE.CapsuleGeometry([0.0118, 0.0098, 0.0088][i], L - 0.012, 3, 8), mat, j, 0, -L / 2, 0);
      thumb.push(j); parent = j;
    });
  }
  return {
    root, fingers, thumb, side,
    /** curl 0 (flat) … 1 (fist) per finger or one value; spread; thumb: 0 along the palm … 1 across it. */
    set({ curl = 0.25, spread = 0.04, thumb: th = 0.3, tips = 1 } = {}) {
      fingers.forEach((J, i) => {
        const c = Array.isArray(curl) ? curl[i] : curl;
        J[0].rotation.set(c * 1.35, 0, (i - 1.5) * spread * side); J[1].rotation.set(c * 1.55, 0, 0); J[2].rotation.set(c * 1.1 * tips, 0, 0);
      });
      thumb[0].parent.rotation.set(0.35 + th * 0.5, -0.5 * side * th, (0.55 - th * 0.35) * side);
      thumb[1].rotation.set(0.2 + th * 0.4, 0, 0); thumb[2].rotation.set(0.25 + th * 0.5, 0, 0);
    },
  };
}
/** Forearm in a sleeve with a hand: elbow at the origin, wrist at -len along Y. aimArm() orients it. */
export function makeForearm(skin, sleeve, { side = 1, len = 0.27, sleeveLen = 0.2, cuff = 0.05, sleeveR = 0.05 } = {}) {
  const g = new THREE.Group();
  const fore = mk(new THREE.CylinderGeometry(0.026, 0.038, len, 14), skin, g, 0, -len / 2, 0); fore.scale.z = 0.8;
  const sl = mk(new THREE.CylinderGeometry(sleeveR * 0.86, sleeveR, sleeveLen, 16, 1, true), sleeve, g, 0, -sleeveLen / 2, 0); sl.material.side = THREE.DoubleSide;
  // folds of the sleeve: a few soft rings
  for (let i = 0; i < 3; i++) { const r = mk(new THREE.TorusGeometry(sleeveR * (0.93 - i * 0.03), 0.009, 6, 20), sleeve, g, 0, -sleeveLen * (0.3 + i * 0.25), 0); r.rotation.x = Math.PI / 2 + (hash(i + side) - 0.5) * 0.3; }
  const cf = mk(new THREE.TorusGeometry(sleeveR * 0.83, cuff * 0.22, 6, 20), sleeve, g, 0, -sleeveLen, 0); cf.rotation.x = Math.PI / 2;
  const hand = makeHand(skin, { side }); hand.root.position.y = -len; g.add(hand.root);
  return { group: g, hand, len };
}
/** Orient a forearm: elbow at `elbow`, wrist towards `wrist`, rolled by `roll` around its own axis. */
export function aimArm(f, elbow, wrist, roll = 0) {
  f.group.position.copy(elbow);
  const d = wrist.clone().sub(elbow).normalize();
  f.group.quaternion.setFromUnitVectors(V(0, -1, 0), d);
  f.group.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(d, roll));
}

/* ---------------- a running shoe (ankle space of the rig: heel z -0.075, toe z 0.2, sole bottom y -0.079) ---------------- */
const hw = z => { const u = inv(-0.078, 0.2, z); return lerp(0.033, 0.049, ss(0.12, 0.62, u)) * Math.sqrt(clamp(u / 0.09)) * Math.sqrt(clamp((1 - u) / 0.16)) ; };
const upH = z => lerp(0.07, 0.03, ss(-0.03, 0.2, z)) * (1 - 0.35 * ss(0.16, 0.2, z));
export function makeShoe({ upper = 0x2a2e33, mid = 0x7f837f, out = 0x15171a, lace = 0xc9ccc8, accent = 0x8a9096, laceEnds = false } = {}) {
  const g = new THREE.Group();
  const Mu = std(upper, 0.78), Mm = std(mid, 0.6), Mo = std(out, 0.9), Ml = std(lace, 0.7), Ma = std(accent, 0.35, 0.5);
  const sb = -0.079, midT = 0.026, soleTop = sb + 0.008 + midT;
  const outline = (scaleW = 1) => { const s = new THREE.Shape(); const N = 28; const pts = [];
    for (let i = 0; i <= N; i++) { const z = lerp(-0.078, 0.2, i / N); pts.push([hw(z) * scaleW, z]); }
    for (let i = N; i >= 0; i--) { const z = lerp(-0.078, 0.2, i / N); pts.push([-hw(z) * scaleW, z]); }
    s.moveTo(pts[0][0], pts[0][1]); for (const [x, y] of pts.slice(1)) s.lineTo(x, y); return s; };
  const slab = (shape, depth, mat, y0) => { const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 2, curveSegments: 4 }); geo.rotateX(Math.PI / 2); geo.translate(0, y0 + depth, 0); return mk(geo, mat, g); };
  slab(outline(1.02), 0.006, Mo, sb + 0.001);
  const midM = slab(outline(1.04), midT, Mm, sb + 0.008);
  // heel lift: the midsole is thicker at the heel
  { const p = midM.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i), y = p.getY(i); if (y > sb + 0.02) p.setY(i, y + 0.012 * (1 - ss(-0.06, 0.12, z))); } midM.geometry.computeVertexNormals(); }
  const ug = new THREE.SphereGeometry(1, 40, 24); ug.rotateX(Math.PI / 2);
  { const p = ug.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const Z = lerp(-0.074, 0.196, (z + 1) / 2); const st = soleTop + 0.012 * (1 - ss(-0.06, 0.12, Z)) - 0.004;
    p.setXYZ(i, x * hw(Z) * 0.97, y > 0 ? st + y * upH(Z) : st + y * 0.006, Z); } ug.computeVertexNormals(); }
  mk(ug, Mu, g);
  // heel counter and a reflective tab
  const hc = mk(new THREE.CylinderGeometry(0.036, 0.038, 0.05, 16, 1, true, Math.PI * 0.62, Math.PI * 0.76), std(0x1d2024, 0.6), g, 0, soleTop + 0.022, -0.04); hc.material.side = THREE.DoubleSide; hc.scale.z = 0.95;
  mk(new THREE.BoxGeometry(0.018, 0.03, 0.006), Ma, g, 0, soleTop + 0.06, -0.077);
  // tongue
  const tg = mk(new THREE.BoxGeometry(0.04, 0.006, 0.09), std(upper, 0.85), g, 0, soleTop + upH(0.0) + 0.006, 0.005); tg.rotation.x = -0.45;
  // laces: crossings between eyelets
  const eye = []; for (let k = 0; k < 5; k++) { const z = lerp(0.02, 0.125, k / 4); const y = soleTop + upH(z) * 0.93 + 0.012 * (1 - ss(-0.06, 0.12, z)); const x = hw(z) * 0.4; eye.push([V(x, y, z), V(-x, y, z)]); }
  const tube = (a, b, r = 0.0026) => { const geo = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, a.clone().add(b).multiplyScalar(0.5).add(V(0, 0.005, 0)), b), 6, r, 5); return mk(geo, Ml, g); };
  for (let k = 0; k < 4; k++) { tube(eye[k][0], eye[k + 1][1]); tube(eye[k][1], eye[k + 1][0]); }
  tube(eye[0][0], eye[0][1]);
  for (const [a, b] of eye) for (const p of [a, b]) mk(new THREE.TorusGeometry(0.0042, 0.0013, 4, 10), Ma, g, p.x, p.y + 0.001, p.z).rotation.x = Math.PI / 2;
  const top = eye[4];
  return { group: g, top, soleTop, Ml, Mu };
}
/** A lace end: tube from an eyelet to a point, with sag. Rebuilt each frame (cheap: 10 segments). */
export function laceEnd(mat, parent) {
  const m = new THREE.Mesh(new THREE.BufferGeometry(), mat); m.castShadow = true; parent.add(m);
  return { mesh: m, set(a, b, sag = 0.02) { const mid = a.clone().lerp(b, 0.5).add(V(0, -sag, 0)); m.geometry.dispose(); m.geometry = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, mid, b), 12, 0.0027, 5); } };
}

/* ---------------- a sculpted head (radii: 0.077 wide, 0.115 tall, 0.1 deep; +Z is the face) ---------------- */
export function makeHead(skin, { female = true } = {}) {
  const geo = new THREE.SphereGeometry(1, 72, 54), p = geo.attributes.position;
  const col = new Float32Array(p.count * 3);
  const G = (x, y, z, cx, cy, cz, sx, sy, sz) => Math.exp(-(((x - cx) / sx) ** 2 + ((y - cy) / sy) ** 2 + ((z - cz) / sz) ** 2));
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    let X = x * 0.074, Y = y * 0.104, Z = z * 0.097;
    const low = ss(-0.15, -0.95, y);
    X *= lerp(1, female ? 0.68 : 0.74, low);
    if (z < 0) Z *= lerp(1.07, 0.8, low);
    else Z *= lerp(1, 0.9, low * 0.7);
    if (y < -0.55) Z += 0.01 * ss(0.1, 0.7, z) * ss(-0.55, -0.85, y);       // chin
    Z += 0.006 * ss(0.3, 0.9, z) * G(x, y, z, 0, 0.42, 0.9, 0.7, 0.3, 0.5); // a rounder forehead
    // nose: a short straight bridge and a soft tip
    const nx = Math.exp(-((x / 0.07) ** 2));
    const prof = y > -0.3 ? 0.017 * ss(0.1, -0.24, y) : 0.017 * (1 - ss(-0.3, -0.38, y));
    Z += prof * nx * ss(0.8, 0.96, z);
    Z += 0.0035 * (G(x, y, z, 0.11, -0.28, 0.96, 0.07, 0.06, 0.2) + G(x, y, z, -0.11, -0.28, 0.96, 0.07, 0.06, 0.2));
    Z += 0.003 * G(x, y, z, 0, 0.2, 0.95, 0.5, 0.08, 0.3);
    Z -= 0.008 * (G(x, y, z, 0.32, 0.05, 0.92, 0.15, 0.1, 0.3) + G(x, y, z, -0.32, 0.05, 0.92, 0.15, 0.1, 0.3));
    const cb = 0.004 * (G(x, y, z, 0.58, -0.12, 0.75, 0.2, 0.14, 0.3) + G(x, y, z, -0.58, -0.12, 0.75, 0.2, 0.14, 0.3)); X += Math.sign(x) * cb * 0.6; Z += cb * 0.5;
    Z += 0.0035 * G(x, y, z, 0, -0.47, 0.95, 0.2, 0.05, 0.2) + 0.003 * G(x, y, z, 0, -0.57, 0.95, 0.17, 0.045, 0.2);
    Z -= 0.002 * G(x, y, z, 0, -0.52, 0.95, 0.25, 0.016, 0.2);
    p.setXYZ(i, X, Y, Z);
    // discreet features painted in the skin: brows, closed-ish lash line in the sockets, lips, cold cheeks
    let r = 1, g = 1, b = 1;
    const brow = Math.max(G(x, y, z, 0.32, 0.2, 0.93, 0.15, 0.035, 0.3), G(x, y, z, -0.32, 0.2, 0.93, 0.15, 0.035, 0.3));
    const sock = Math.max(G(x, y, z, 0.32, 0.05, 0.93, 0.13, 0.08, 0.3), G(x, y, z, -0.32, 0.05, 0.93, 0.13, 0.08, 0.3));
    const lash = Math.max(G(x, y, z, 0.32, 0.03, 0.93, 0.1, 0.018, 0.3), G(x, y, z, -0.32, 0.03, 0.93, 0.1, 0.018, 0.3));
    const lip = G(x, y, z, 0, -0.52, 0.95, 0.17, 0.06, 0.25), cheek = Math.max(G(x, y, z, 0.5, -0.2, 0.8, 0.18, 0.15, 0.3), G(x, y, z, -0.5, -0.2, 0.8, 0.18, 0.15, 0.3));
    const k = 1 - 0.25 * sock - 0.55 * lash - 0.7 * brow;
    r = k * (1 + 0.06 * lip + 0.05 * cheek); g = k * (1 - 0.12 * lip - 0.04 * cheek); b = k * (1 - 0.1 * lip - 0.03 * cheek);
    col[i * 3] = r; col[i * 3 + 1] = g; col[i * 3 + 2] = b;
  }
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  geo.computeVertexNormals();
  const faceM = skin.clone(); faceM.vertexColors = true;
  const g = new THREE.Group();
  const head = mk(geo, faceM, g);
  for (const s of [1, -1]) { const e = mk(new THREE.SphereGeometry(0.022, 12, 10), skin, g, 0.069 * s, -0.008, -0.012); e.scale.set(0.3, 1, 0.6); e.rotation.y = 0.3 * s; }
  return { group: g, head, mat: faceM };
}

/* ---------------- the athlete: rig + sculpted head, beanie, ponytail, jacket details, real hands and shoes ---------------- */
export function makeAthlete(o = {}) {
  const skinC = o.skin ?? 0xb98066;
  const R = makeCharacter("athlete", { skin: skinC, top: o.top ?? 0x22272d, bottom: o.bottom ?? 0x111316, sleeves: "long", longPants: true, hairStyle: "none", face: false, height: o.height ?? 0.93, build: o.build ?? 0.92 });
  const skin = R.M.skin; skin.roughness = 0.52; skin.color.setHex(skinC);
  // wet nylon jacket and matte leggings: replace the rig materials everywhere
  const jacket = new THREE.MeshPhysicalMaterial({ color: o.top ?? 0x16191d, roughness: 0.8, sheen: 0.3, sheenRoughness: 0.7, sheenColor: new THREE.Color(0x4a5056), normalMap: fabricNormal("nylon"), normalScale: new THREE.Vector2(0.6, 0.6) });
  const tights = new THREE.MeshStandardMaterial({ color: o.bottom ?? 0x070809, roughness: 0.6 });
  R.root.traverse(m => { if (!m.isMesh) return; if (m.material === R.M.top) m.material = jacket; else if (m.material === R.M.bottom) m.material = tights; });
  R.M.top = jacket; R.M.bottom = tights;
  // garment shapes instead of the rig's ball-jointed limbs: a fitted jacket torso, bulky sleeves that hide the shoulder
  // joints, knee caps under the tights
  const lathe = (pts, sides = 20) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), sides);
  for (const c of [...R.chest.children]) if (c.isMesh && c.geometry.type === "LatheGeometry") c.visible = false;
  const torso = mk(lathe([[0.001, -0.07], [0.135, -0.06], [0.14, 0.03], [0.145, 0.11], [0.172, 0.19], [0.183, 0.25], [0.172, 0.3], [0.12, 0.345], [0.065, 0.365], [0.001, 0.37]]), jacket, R.chest);
  torso.scale.set(o.build ?? 0.92, 1, 0.62);
  const L = R.L;
  for (const k of ["L", "R"]) {
    const S = R.sides[k];
    for (const c of [...S.shoulder.children, ...S.uarm.children, ...S.elbow.children]) if (c.isMesh) c.visible = false;
    const up = mk(new THREE.CapsuleGeometry(0.046, L.uarm - 0.02, 4, 14), jacket, S.uarm, 0, -L.uarm / 2 + 0.005, 0); up.scale.z = 0.92;
    const delt = mk(new THREE.SphereGeometry(1, 18, 12), jacket, S.uarm, 0, -0.035, 0); delt.scale.set(0.054, 0.085, 0.052);
    const fa = mk(new THREE.CylinderGeometry(0.045, 0.039, L.farm * 0.8, 16), jacket, S.elbow, 0, -L.farm * 0.4, 0); fa.scale.z = 0.92;
    mk(new THREE.SphereGeometry(0.045, 14, 10), jacket, S.elbow);
    const cuff = mk(new THREE.TorusGeometry(0.039, 0.008, 6, 18), jacket, S.elbow, 0, -L.farm * 0.8, 0); cuff.rotation.x = Math.PI / 2;
    mk(new THREE.CylinderGeometry(0.026, 0.03, L.farm * 0.3, 12), skin, S.elbow, 0, -L.farm * 0.86, 0).scale.z = 0.75;
    mk(new THREE.SphereGeometry(0.058, 14, 10), tights, S.knee).scale.set(1, 1.15, 1);
  }
  R.skull.visible = false;
  const H = makeHead(skin, { female: true }); H.group.position.set(0, 0.07, 0.006); R.head.add(H.group); R.headSculpt = H;
  const hairM = std(o.hair ?? 0x17110d, 0.75);
  // hair: a cap of hair over the skull (hairline on the forehead), a low ponytail
  const hairCap = mk(new THREE.SphereGeometry(1, 40, 20, 0, Math.PI * 2, 0, Math.PI * 0.45), hairM, H.group, 0, 0.004, -0.004);
  hairCap.scale.set(0.079, 0.111, 0.104); hairCap.rotation.x = -0.42;
  const nape = mk(new THREE.SphereGeometry(1, 24, 12), hairM, H.group, 0, -0.03, -0.045); nape.scale.set(0.072, 0.07, 0.06);
  if (o.beanie !== false) {
    const bm = new THREE.MeshStandardMaterial({ color: o.beanieColor ?? 0x24272a, roughness: 1, normalMap: fabricNormal("knit"), normalScale: new THREE.Vector2(1.2, 1.2) });
    const bean = mk(new THREE.SphereGeometry(1, 32, 14, 0, Math.PI * 2, 0, Math.PI * 0.5), bm, H.group, 0, 0.03, -0.006); bean.scale.set(0.085, 0.104, 0.108); bean.rotation.x = -0.2;
    const cuff = mk(new THREE.CylinderGeometry(1, 1.02, 1, 32, 1, true), bm, H.group, 0, 0.043, -0.004); cuff.scale.set(0.086, 0.034, 0.109); cuff.rotation.x = -0.2; cuff.material.side = THREE.DoubleSide;
    R.beanie = bean;
  }
  if (o.helmet) {
    const hm = std(o.helmetColor ?? 0x1e2125, 0.55, 0.05);
    const hel = mk(new THREE.SphereGeometry(0.1, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), hm, H.group, 0, 0.03, -0.012); hel.scale.set(1.0, 0.95, 1.25); hel.rotation.x = -0.2;
    for (let i = -2; i <= 2; i++) { const v = mk(new THREE.BoxGeometry(0.012, 0.004, 0.13), std(0x0b0c0e, 0.9), H.group, i * 0.03, 0.123 - Math.abs(i) * 0.012, -0.01); v.rotation.x = -0.2; }
    mk(new THREE.TorusGeometry(0.075, 0.004, 4, 20, Math.PI), std(0x0b0c0e, 0.9), H.group, 0, 0.0, 0.0).rotation.set(0, Math.PI / 2, Math.PI / 2);
    const gl = mk(new THREE.CylinderGeometry(0.084, 0.084, 0.032, 24, 1, true, -1.15, 2.3), std(0x0a0c0e, 0.08, 0.6), H.group, 0, 0.008, 0.0); gl.material.side = THREE.DoubleSide; gl.scale.set(1, 1, 1.2);
  }
  const tail = new THREE.Group(); tail.position.set(0, -0.015, -0.1); H.group.add(tail);
  const tail2 = new THREE.Group(); tail2.position.y = -0.065; tail.add(tail2);
  mk(new THREE.CapsuleGeometry(0.014, 0.05, 4, 10), hairM, tail, 0, -0.032, 0).scale.set(1.2, 1, 0.7);
  mk(new THREE.CapsuleGeometry(0.009, 0.06, 4, 10), hairM, tail2, 0, -0.035, 0).scale.set(1.3, 1, 0.7);
  tail.visible = o.ponytail !== false;
  R.tail = [tail, tail2];
  // jacket: collar, zip, hem, folded hood, reflective bands
  const top = R.M.top;
  const collar = mk(new THREE.CylinderGeometry(0.056, 0.07, 0.1, 18, 1, true), top, R.chest, 0, 0.36, -0.008); collar.material.side = THREE.DoubleSide; collar.scale.z = 0.9;
  if (o.hood !== false) { const hood = mk(new THREE.TorusGeometry(0.07, 0.03, 8, 16, Math.PI * 1.1), top, R.chest, 0, 0.31, -0.06); hood.rotation.set(Math.PI / 2 - 0.5, 0, Math.PI * 0.95 + Math.PI); hood.scale.set(1.2, 1, 0.8); }
  mk(new THREE.BoxGeometry(0.006, 0.36, 0.006), std(0x55595d, 0.4, 0.6), R.chest, 0, 0.16, 0.135);
  if (o.hoodUp) {
    // hood (rain): a shell around the head, open on the face, with a soft point at the back; a drape hides the neck.
    // R.setHood(false) lowers it (beanie and ponytail come back).
    const hs = mk(new THREE.SphereGeometry(1, 36, 18, Math.PI / 2 + 0.95, Math.PI * 2 - 1.9, 0, Math.PI * 0.8), top, H.group, 0, 0.012, -0.014);
    hs.scale.set(0.104, 0.132, 0.124); hs.rotation.x = -0.12;
    const tip = mk(new THREE.ConeGeometry(0.06, 0.11, 16), top, H.group, 0, 0.07, -0.1); tip.rotation.x = -2.2; tip.scale.set(1.3, 1, 0.8);
    top.side = THREE.DoubleSide;
    const drape = mk(new THREE.CylinderGeometry(0.07, 0.086, 0.17, 24, 1, true, 0.55, Math.PI * 2 - 1.1), top, R.chest, 0, 0.4, -0.018); drape.scale.z = 0.95;
    R.setHood = (up) => { hs.visible = tip.visible = drape.visible = up; tail.visible = !up && o.ponytail !== false; if (R.beanie) R.beanie.parent.children.forEach(c => { if (c.material === R.beanie.material) c.visible = !up; }); };
    R.setHood(true);
  } else R.setHood = () => {};
  if (o.yoke) {
    // loose shoulders of the jacket: one soft volume over the shoulder line so the arm joints never read as balls
    const yk = mk(new THREE.SphereGeometry(1, 28, 14), top, R.chest, 0, 0.29, -0.012); yk.scale.set(0.218, 0.085, 0.13); R.yoke = yk;
  }
  if (o.gaiter) {
    // neck gaiter pulled over the chin and mouth (cycling in the cold)
    const gm = new THREE.MeshStandardMaterial({ color: 0x15181b, roughness: 1, normalMap: fabricNormal("knit"), normalScale: new THREE.Vector2(0.8, 0.8) });
    const ga = mk(new THREE.CylinderGeometry(0.074, 0.08, 0.11, 28, 1, true), gm, H.group, 0, -0.066, 0.004); ga.scale.z = 1.3; gm.side = THREE.DoubleSide;
    mk(new THREE.CylinderGeometry(0.066, 0.075, 0.12, 24, 1, true), gm, R.chest, 0, 0.4, -0.008).scale.z = 0.95;
  }
  if (o.reflective !== false) { const rf = std(0x7d8286, 0.45, 0.5, { emissive: new THREE.Color(0x30343a), emissiveIntensity: 0.25 }); for (const y of [0.17, 0.2]) mk(new THREE.BoxGeometry(0.2, 0.008, 0.004), rf, R.chest, 0, y, -0.134); R.refl = rf; }
  // real hands and shoes
  R.hands = {};
  for (const k of ["L", "R"]) {
    const S = R.sides[k], s = k === "L" ? 1 : -1;
    for (const c of [...S.hand.children]) if (c.isMesh) c.visible = false;
    const h = makeHand(skin, { side: s, scale: 0.94 }); h.root.rotation.y = s > 0 ? Math.PI / 2 : -Math.PI / 2; S.hand.add(h.root); h.set({ curl: 0.35, thumb: 0.3 }); R.hands[k] = h;
    for (const c of [...S.ankle.children]) if (c.isMesh) c.visible = false;
    const sh = makeShoe(o.shoe || {}); S.ankle.add(sh.group); S.shoe = sh;
    // cuff of the leggings over the ankle
    mk(new THREE.CylinderGeometry(0.04, 0.043, 0.05, 12), R.M.bottom, S.ankle, 0, 0.005, -0.005);
  }
  return R;
}

/** Ponytail swing, pure function of a phase and an amount. */
export function swingTail(R, phase, amt = 1, lean = 0) {
  if (!R.tail) return;
  R.tail[0].rotation.set(0.5 + lean + Math.sin(phase * Math.PI * 4) * 0.12 * amt, Math.sin(phase * Math.PI * 2) * 0.25 * amt, 0);
  R.tail[1].rotation.set(0.15 + Math.sin(phase * Math.PI * 4 - 0.8) * 0.2 * amt, Math.sin(phase * Math.PI * 2 - 0.9) * 0.3 * amt, 0);
}

/* ---------------- pose snapshots and blending ---------------- */
const JOINTS = R => [R.root, R.hips, R.spine, R.chest, R.neck, R.head, ...Object.values(R.sides).flatMap(S => [S.shoulder, S.uarm, S.elbow, S.hand, S.hip, S.thigh, S.knee, S.ankle])];
export function snap(R) { return { q: JOINTS(R).map(j => j.quaternion.clone()), hp: R.hips.position.clone(), rp: R.root.position.clone() }; }
export function applyBlend(R, A, B, k) {
  JOINTS(R).forEach((j, i) => j.quaternion.copy(A.q[i]).slerp(B.q[i], k));
  R.hips.position.copy(A.hp).lerp(B.hp, k); R.root.position.copy(A.rp).lerp(B.rp, k);
}

/** Lowest point of the shoes in world space (after the pose). */
export function soleMin(R) {
  let m = 1e9; for (const S of Object.values(R.sides)) { S.ankle.updateWorldMatrix(true, false); for (const p of [V(0, -0.079, -0.07), V(0, -0.079, 0.17), V(0, -0.079, 0.05)]) m = Math.min(m, p.applyMatrix4(S.ankle.matrixWorld).y); } return m;
}

/* ---------------- breath vapour ---------------- */
export function makeBreath(parent, n = 14, color = 0xc9d3da) {
  const tex = smokeTex(); const pool = [];
  for (let i = 0; i < n; i++) { const s = sprite(tex, color, 0.1, 0, false); s.material.depthWrite = false; s.renderOrder = 5; parent.add(s); pool.push(s); }
  return {
    pool,
    /** set(t, exhales: [t0…], mouth(t) → world pos, dir (world, normalised), { strength, light }) */
    set(t, exhales, mouth, dir, { strength = 1, life = 1.4, spread = 1 } = {}) {
      let k = 0; for (const s of pool) s.visible = false;
      for (const t0 of exhales) {
        for (let j = 0; j < 3; j++) {
          const tj = t0 + j * 0.11, u = (t - tj) / life; if (u < 0 || u > 1 || k >= pool.length) continue;
          const s = pool[k++]; s.visible = true;
          const m = mouth(tj), d = 0.32 * (1 - Math.exp(-u * 3.2)) * spread;
          const sx = (hash(tj * 13.1 + j) - 0.5) * 0.08, sy = (hash(tj * 7.3 + j) - 0.5) * 0.05;
          s.position.set(m.x + dir.x * d + sx * u, m.y + dir.y * d + 0.06 * u + sy * u, m.z + dir.z * d + sx * u * 0.5);
          s.scale.setScalar((0.06 + 0.42 * Math.sqrt(u)) * spread);
          s.material.rotation = hash(tj + j) * 6 + u * 0.6;
          s.material.opacity = strength * 0.26 * Math.min(1, u * 6) * (1 - u) ** 1.3;
        }
      }
    },
  };
}

/* ---------------- rain: camera-facing streak quads, lit by the street lamps ---------------- */
export function makeRain(parent, { n = 2600, W = 14, Hh = 9, D = 16, len = 0.34, width = 0.0045, speed = 9.5, seed = 2 } = {}) {
  const pos = new Float32Array(n * 12), colr = new Float32Array(n * 12);
  const idx = []; for (let i = 0; i < n; i++) { const b = i * 4; idx.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  const geo = new THREE.BufferGeometry(); geo.setIndex(idx);
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3)); geo.setAttribute("color", new THREE.BufferAttribute(colr, 3));
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: true, fog: false });
  const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; parent.add(mesh);
  const R = Array.from({ length: n }, (_, i) => [hash(i * 1.17 + seed), hash(i * 2.31 + seed), hash(i * 3.77 + seed), hash(i * 5.13 + seed)]);
  const a = V(), b = V(), side = V(), view = V(), tmp = V();
  const wrap = (v, c, w) => c + ((((v - c) % w) + w * 1.5) % w) - w / 2;
  return {
    mesh,
    /** set(t, cam, lamps: [{p: Vector3, i, r}], { ambient, wind, intensity, center }) */
    set(t, cam, lamps, { ambient = 0.05, wind = 0.12, intensity = 1, center, tint = [1, 1, 1] } = {}) {
      mesh.visible = intensity > 0.001; if (!mesh.visible) return;
      const c = center || cam.position;
      for (let i = 0; i < n; i++) {
        const r = R[i], sp = speed * (0.85 + r[3] * 0.3);
        const x = wrap(r[0] * 997, c.x, W), z = wrap(r[2] * 991, c.z, D);
        const y = c.y + Hh / 2 - ((t * sp + r[1] * Hh * 7) % Hh);
        a.set(x, y, z); b.set(x - wind * len, y + len, z - wind * 0.3 * len);
        view.copy(a).sub(cam.position);
        const dist0 = view.length(); side.crossVectors(tmp.copy(b).sub(a), view).normalize().multiplyScalar(width * (0.6 + r[3] * 0.8) * Math.min(1, dist0 / 3));
        const o = i * 12;
        pos[o] = a.x - side.x; pos[o + 1] = a.y - side.y; pos[o + 2] = a.z - side.z;
        pos[o + 3] = a.x + side.x; pos[o + 4] = a.y + side.y; pos[o + 5] = a.z + side.z;
        pos[o + 6] = b.x + side.x; pos[o + 7] = b.y + side.y; pos[o + 8] = b.z + side.z;
        pos[o + 9] = b.x - side.x; pos[o + 10] = b.y - side.y; pos[o + 11] = b.z - side.z;
        let L = ambient;
        for (const l of lamps) { const dx = x - l.p.x, dz = z - l.p.z, dy = l.p.y - y; if (dy < -0.3) continue; const rr = l.r * (0.35 + 0.65 * clamp(dy / l.p.y)); L += l.i * Math.exp(-(dx * dx + dz * dz) / (rr * rr)) * (0.6 + 0.4 * clamp(1 - dy / (l.p.y + 1))); }
        const dist = dist0; L *= intensity * clamp(1.4 - dist / 16) * clamp((dist - 1.4) / 3.0);
        for (let k = 0; k < 4; k++) { const f = k < 2 ? 0.25 : 1; colr[o + k * 3] = L * f * tint[0]; colr[o + k * 3 + 1] = L * f * tint[1]; colr[o + k * 3 + 2] = L * f * tint[2]; }
      }
      geo.attributes.position.needsUpdate = true; geo.attributes.color.needsUpdate = true;
    },
  };
}

/* ---------------- wet ground: a planar mirror, blurred vertically (wet asphalt streaks), with rain ripples ---------------- */
const WetShader = {
  name: "WetGround",
  uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, tBase: { value: null }, uTime: { value: 0 }, uRain: { value: 1 }, uWet: { value: 1 },
    uRepeat: { value: new THREE.Vector2(1, 1) }, uFogCol: { value: new THREE.Color(0x0b0f14) }, uFogD: { value: 0.03 }, uAmb: { value: new THREE.Color(0x0e1216) }, uSpread: { value: 0.018 }, uRefl: { value: 1 }, uPud: { value: new THREE.Vector3(0, 0, 0) } },
  vertexShader: `uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vW; varying float vD;
    void main(){ vUv = textureMatrix * vec4(position,1.0); vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; vec4 mv = viewMatrix*w; vD = -mv.z; gl_Position = projectionMatrix*mv; }`,
  fragmentShader: `uniform vec3 color; uniform sampler2D tDiffuse, tBase; uniform float uTime, uRain, uWet, uFogD, uSpread, uRefl; uniform vec2 uRepeat; uniform vec3 uFogCol, uAmb, uPud;
    varying vec4 vUv; varying vec3 vW; varying float vD;
    float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
    float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
    vec2 ripples(vec2 p, float t){ vec2 acc = vec2(0.); for(int k=0;k<2;k++){ vec2 q = p*(k==0?3.1:5.3) + float(k)*7.1; vec2 i = floor(q), f = fract(q)-.5;
        float r = h21(i+float(k)); float ph = fract(t*(0.9+r*0.6) + r*13.); vec2 c = vec2(h21(i*1.7)-.5, h21(i*2.3)-.5)*0.5; vec2 d = f-c; float L = length(d);
        float ring = sin((L - ph*0.45)*55.)*(1.0-smoothstep(0.0,0.08,abs(L-ph*0.45)))*(1.-ph); acc += d/(L+1e-3)*ring; } return acc; }
    void main(){
      vec2 p = vW.xz;
      vec3 base = texture2D(tBase, p*uRepeat).rgb;
      float puddle = smoothstep(0.48, 0.66, vn(p*0.55) * 0.7 + vn(p*2.1)*0.3);
      if (uPud.z > 0.) puddle = max(puddle, 1.0 - smoothstep(uPud.z*0.55, uPud.z, length(p - uPud.xy) + (vn(p*7.0)-0.5)*0.12));
      float wet = uWet * mix(0.55, 1.0, puddle);
      vec2 rip = ripples(p, uTime) * uRain * (0.004 + 0.006*puddle);
      vec2 uv = vUv.xy / vUv.w + rip;
      float sp = uSpread * mix(1.0, 0.25, puddle) * clamp(vD*0.08, 0.25, 1.6);
      vec3 r = vec3(0.);
      for (int k=-5;k<=5;k++){ float fk=float(k); float w = exp(-fk*fk/12.); r += texture2D(tDiffuse, uv + vec2(0., fk*sp*0.2)).rgb*w; }
      r /= 7.6;
      float fres = mix(0.35, 0.9, pow(1.0 - clamp(abs(normalize(cameraPosition - vW).y),0.,1.), 2.));
      vec3 c = base*uAmb*mix(1.0, 0.55, wet) + r*wet*fres*uRefl*color;
      float f = 1.0 - exp(-vD*uFogD); c = mix(c, uFogCol, f);
      gl_FragColor = vec4(c, 1.0);
    }`,
};
export function makeWetGround(w, d, { res = [270, 480], base, repeat = [0.25, 0.25] } = {}) {
  const geo = new THREE.PlaneGeometry(w, d);
  const r = new Reflector(geo, { textureWidth: res[0], textureHeight: res[1], color: 0xffffff, shader: WetShader, multisample: 0, clipBias: 0.003 });
  r.rotation.x = -Math.PI / 2;
  r.material.uniforms.tBase.value = base; r.material.uniforms.uRepeat.value.set(...repeat);
  r.receiveShadow = false;
  return r;
}

/* ---------------- river: dark water with analytic reflections (lights as vertical streaks, sun glitter path) ---------------- */
export function makeWater(w, d) {
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uSky: { value: new THREE.Color(0x101820) }, uDeep: { value: new THREE.Color(0x05080b) }, uLights: { value: Array.from({ length: 10 }, () => new THREE.Vector4()) }, uLCol: { value: new THREE.Color(0xffa75a) },
      uSun: { value: new THREE.Vector3(0, 0.05, -1) }, uSunCol: { value: new THREE.Color(0) }, uFogCol: { value: new THREE.Color(0x0b0f14) }, uFogD: { value: 0.004 } },
    vertexShader: `varying vec3 vW; varying float vD; void main(){ vec4 w = modelMatrix*vec4(position,1.); vW=w.xyz; vec4 mv=viewMatrix*w; vD=-mv.z; gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `uniform float uTime, uFogD; uniform vec3 uSky, uDeep, uLCol, uSun, uSunCol, uFogCol; uniform vec4 uLights[10]; varying vec3 vW; varying float vD;
      float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
      float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
      void main(){
        vec3 v = normalize(vW - cameraPosition);
        float az = atan(v.x, v.z);
        float wave = vn(vec2(vW.x*0.9, vW.z*0.25 + uTime*0.4))*0.6 + vn(vec2(vW.x*3.1 - uTime*0.5, vW.z*1.3))*0.4;
        float fres = pow(1.0 - clamp(-v.y, 0., 1.), 4.);
        vec3 c = mix(uDeep, uSky, 0.25 + 0.75*fres) * (0.8 + 0.4*wave);
        for (int i=0;i<10;i++){ vec4 L = uLights[i]; if (L.w <= 0.) continue; vec3 m = vec3(L.x, -L.y + 2.0*vW.y, L.z); vec3 lv = normalize(m - cameraPosition);
          float daz = atan(lv.x, lv.z) - az; float s = exp(-daz*daz/(0.00006 + 0.0004*wave)); float vert = smoothstep(-0.02, 0.06, v.y - lv.y + 0.08) ;
          c += uLCol * L.w * s * vert * (0.4 + 1.2*wave*wave); }
        float sa = atan(uSun.x, uSun.z), dz = sa - az; float sun = exp(-dz*dz/0.004) * smoothstep(-0.45, -0.02, v.y);
        float sparkle = pow(vn(vec2(vW.x*5.0, vW.z*2.0 + uTime*1.3)), 6.0) * 18.0;
        c += uSunCol * sun * (0.4 + sparkle);
        float f = 1.0 - exp(-vD*uFogD); c = mix(c, uFogCol, f);
        gl_FragColor = vec4(c, 1.); }`,
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d, 1, 1), mat); m.rotation.x = -Math.PI / 2; return m;
}

/* ---------------- sky dome: vertical gradient + sun glow ---------------- */
export function makeSky(r = 400) {
  const mat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uTop: { value: new THREE.Color(0x0a0f16) }, uHor: { value: new THREE.Color(0x1a2430) }, uLow: { value: new THREE.Color(0x0b0f14) }, uSun: { value: new THREE.Vector3(-1, 0, 0) }, uSunCol: { value: new THREE.Color(0) }, uGlow: { value: new THREE.Color(0) }, uClouds: { value: 0.5 }, uTime: { value: 0 } },
    vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform vec3 uTop, uHor, uLow, uSun, uSunCol, uGlow; uniform float uClouds, uTime; varying vec3 vD;
      float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
      float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
      void main(){ vec3 d = normalize(vD); float y = d.y;
        vec3 c = y > 0. ? mix(uHor, uTop, pow(clamp(y,0.,1.), 0.55)) : mix(uHor, uLow, clamp(-y*6.,0.,1.));
        float sd = max(dot(d, normalize(uSun)), 0.);
        c += uGlow * (pow(sd, 6.) * 0.8 + pow(sd, 40.) * 1.2) * smoothstep(-0.1, 0.05, y + 0.05);
        c += uSunCol * smoothstep(0.9993, 0.9997, sd);
        vec2 cp = d.xz / max(y + 0.12, 0.05);
        float cl = vn(cp*0.9 + vec2(uTime*0.02, 0.)) * 0.6 + vn(cp*2.3) * 0.4; cl = smoothstep(0.45, 0.85, cl) * uClouds * smoothstep(0.0, 0.25, y);
        c = mix(c, c*0.55 + uGlow*0.25*pow(sd,3.), cl);
        gl_FragColor = vec4(c, 1.); }` });
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 16), mat); m.renderOrder = -10; return m;
}

/* ---------------- volumetric lamp cone (additive, soft edges) ---------------- */
export function makeCone(h, r, color) {
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
    uniforms: { uCol: { value: new THREE.Color(color) }, uO: { value: 1 } },
    vertexShader: `varying float vY; varying vec3 vN, vV; void main(){ vY = position.y; vec4 mv = modelViewMatrix*vec4(position,1.); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `uniform vec3 uCol; uniform float uO; varying float vY; varying vec3 vN, vV; void main(){ float e = pow(abs(dot(vN, vV)), 1.6); float k = clamp(-vY / ${h.toFixed(2)}, 0., 1.); float a = e * (1.0 - k) * (1.0 - k) * smoothstep(0.0, 0.06, k); gl_FragColor = vec4(uCol*a*0.11*uO, 1.); }` });
  const geo = new THREE.ConeGeometry(r, h, 24, 1, true); geo.translate(0, -h / 2, 0);
  return new THREE.Mesh(geo, mat);
}

/* ---------------- quiet word-by-word captions (small capitals, wide spacing, no pop) ---------------- */
export function quietCaptions(ui, voices, lines, { y = 640, hold = 0.5, maxChars = 24 } = {}) {
  const phrases = [];
  for (const L of lines) {
    const take = voices[L.key]; const off = L.at - (L.from ?? 0);
    const words = take.words.filter(w => w.start >= (L.from ?? -1) && w.start < (L.to ?? 1e9) && w.text.trim());
    let cur = null;
    words.forEach((w, i) => {
      const prev = words[i - 1];
      if (!cur || (prev && (/[.?!…]$/.test(prev.text) || w.start - prev.end > 0.5 || cur.chars + w.text.length > maxChars))) { cur = { words: [], chars: 0, y: L.y ?? y }; phrases.push(cur); }
      cur.words.push({ text: w.text, start: w.start + off, end: w.end + off }); cur.chars += w.text.length + 1;
    });
  }
  phrases.sort((a, b) => a.words[0].start - b.words[0].start);
  phrases.forEach((p, i) => {
    const last = p.words[p.words.length - 1], next = phrases[i + 1];
    p.t0 = p.words[0].start - 0.08;
    const nt0 = next ? next.words[0].start - 0.08 : 1e9;
    p.t1 = Math.min(last.end + hold, Math.max(last.end, nt0 - 0.3)); p.fade = clamp(nt0 - p.t1, 0, 0.3); // never two phrases on screen
    p.node = el("div", "cap02", ui); p.node.style.top = p.y + "px";
    p.ws = p.words.map(w => { const s = el("span", "w", p.node); s.textContent = w.text.replace(/…$/, "…"); return s; });
  });
  return {
    phrases,
    update(t, { hidden = false, dim = 1 } = {}) {
      for (const p of phrases) {
        const vis = !hidden && t >= p.t0 && t < p.t1 + p.fade;
        p.node.style.display = vis ? "flex" : "none"; if (!vis) continue;
        const out = p.fade > 0.01 ? 1 - ss(p.t1, p.t1 + p.fade, t) : 1;
        p.node.style.opacity = (out * dim).toFixed(3);
        p.words.forEach((w, i) => { const u = E.outCub(clamp((t - (w.start - 0.06)) / 0.22)); const s = p.ws[i]; s.style.opacity = u.toFixed(3); s.style.transform = `translateY(${((1 - u) * 5).toFixed(1)}px)`; s.style.filter = u < 1 ? `blur(${((1 - u) * 2.5).toFixed(2)}px)` : "none"; });
      }
    },
  };
}

export { THREE, V, clamp, lerp, inv, ss, E, noise1, hash, resetPose, legIK, armIK, worldOf };
