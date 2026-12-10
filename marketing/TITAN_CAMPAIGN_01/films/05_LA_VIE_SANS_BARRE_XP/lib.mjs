// Film 05 — sets, characters, poses and HUD pieces built on the shared engine (engine/kit.mjs, engine/rig.mjs).
// Everything is a pure function of time: builders run once, the film's update(t) only places things.
import { THREE, P, col, clamp, lerp, E, ss, inv, noise1, hash, V, el, RoundedBoxGeometry } from "../../engine/kit.mjs";
import { makeCharacter, resetPose, armIK, legIK, worldOf, std, mesh } from "../../engine/rig.mjs";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export const rnd = (i, s = 0) => hash(i * 7.31 + s * 13.17);

/* =========================================================================================================
   Text in space: a word drawn on a canvas, put on a plane (typography standing in the 3D world)
   ========================================================================================================= */
export function wordPlane(text, { h = 1, color = "#F1F3EF", stretch = "extra-condensed", weight = 900, gain = 1.7, outline = 0, px = 300, track = -0.01, opacity = 1, fog = false } = {}) {
  const cv = document.createElement("canvas"), g = cv.getContext("2d");
  const font = () => { g.font = `${weight} ${px}px Archivo`; g.fontStretch = stretch; g.letterSpacing = `${(track * px).toFixed(1)}px`; };
  font(); const m = g.measureText(text); const w = Math.ceil(m.width + px * 0.12);
  cv.width = w; cv.height = Math.ceil(px * 1.0);
  font(); g.textBaseline = "alphabetic";
  const base = px * 0.86;
  if (outline) { g.strokeStyle = color; g.lineWidth = outline; g.strokeText(text, px * 0.06, base); }
  else { g.fillStyle = color; g.fillText(text, px * 0.06, base); }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, fog, opacity, side: THREE.DoubleSide });
  mat.color.setScalar(gain);
  const aspect = cv.width / cv.height;
  const m3 = new THREE.Mesh(new THREE.PlaneGeometry(h * aspect, h), mat);
  m3.renderOrder = 1;
  return { mesh: m3, mat, aspect, width: h * aspect };
}

/* =========================================================================================================
   Sky dome: three-colour gradient with a sun glow (colours given in sRGB hex, converted to linear)
   ========================================================================================================= */
export function skyDome({ top, mid, bottom, sunDir = V(0, 0.1, -1), sunCol = 0xffffff, sunPow = 1, disc = 0, r = 380 }) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { cT: { value: col(top) }, cM: { value: col(mid) }, cB: { value: col(bottom) }, sD: { value: sunDir.clone().normalize() }, sC: { value: col(sunCol) }, sP: { value: sunPow }, disc: { value: disc } },
    vertexShader: `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform vec3 cT, cM, cB, sC, sD; uniform float sP, disc; varying vec3 vP;
      void main(){ vec3 d = normalize(vP); float h = d.y;
        vec3 c = mix(cB, cM, smoothstep(-0.08, 0.1, h)); c = mix(c, cT, smoothstep(0.1, 0.65, h));
        float s = max(dot(d, normalize(sD)), 0.);
        c += sC * (pow(s, 6.) * 0.35 + pow(s, 60.) * 0.6) * sP;
        c += sC * smoothstep(0.9993, 0.9996, s) * disc;
        gl_FragColor = vec4(c, 1.); }`,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 48, 24), mat); m.frustumCulled = false; m.renderOrder = -10;
  return m;
}

/* =========================================================================================================
   Canvas textures
   ========================================================================================================= */
function canvasTex(w, h, draw, { repeat = [1, 1], srgb = true } = {}) {
  const cv = document.createElement("canvas"); cv.width = w; cv.height = h; const g = cv.getContext("2d"); draw(g, w, h);
  const t = new THREE.CanvasTexture(cv); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); t.anisotropy = 8; return t;
}
function noiseFill(g, w, h, base, amp, n = 9000, seed = 1) {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < n; i++) { const v = (rnd(i, seed) - 0.5) * amp; g.fillStyle = v > 0 ? `rgba(255,255,255,${v})` : `rgba(0,0,0,${-v})`; g.fillRect(rnd(i, seed + 1) * w, rnd(i, seed + 2) * h, 1 + rnd(i, seed + 3) * 3, 1 + rnd(i, seed + 4) * 3); }
}
/** A 4×4-bay facade: windows with frames and sills, some lit (emissive map). */
function facadeTextures(seed, { lit = 0.12, shutters = 0.25 } = {}) {
  const N = 4, S = 256;
  const lights = [];
  for (let i = 0; i < N * N; i++) lights.push(rnd(i, seed) < lit);
  const map = canvasTex(N * S, N * S, (g, w, h) => {
    noiseFill(g, w, h, "#d8d4cc", 0.12, 26000, seed);
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
      const x = c * S + 70, y = r * S + 52, ww = 116, hh = 160;
      g.fillStyle = "rgba(0,0,0,.18)"; g.fillRect(x - 10, y - 8, ww + 20, 8); // lintel shadow
      g.fillStyle = "#efece6"; g.fillRect(x - 8, y + hh, ww + 16, 10); // sill
      g.fillStyle = "#3a3f44"; g.fillRect(x, y, ww, hh);
      const i = r * N + c;
      if (!lights[i] && rnd(i, seed + 9) < shutters) { g.fillStyle = "#8e8a80"; for (let k = 0; k < 16; k++) g.fillRect(x + 2, y + 4 + k * 10, ww - 4, 6); }
      else { g.fillStyle = "#59626b"; g.fillRect(x + 6, y + 6, ww / 2 - 9, hh - 12); g.fillRect(x + ww / 2 + 3, y + 6, ww / 2 - 9, hh - 12); g.fillStyle = "rgba(255,255,255,.08)"; g.fillRect(x + 6, y + 6, ww / 2 - 9, 40); }
      g.fillStyle = "#24282c"; g.fillRect(x - 6, y + hh * 0.55, ww + 12, 4); // railing
      for (let k = 0; k < 9; k++) g.fillRect(x - 4 + k * 15, y + hh * 0.55, 2, hh * 0.45);
    }
  });
  const emi = canvasTex(N * S, N * S, (g, w, h) => {
    g.fillStyle = "#000"; g.fillRect(0, 0, w, h);
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (lights[r * N + c]) { g.fillStyle = rnd(r * N + c, seed + 4) < 0.5 ? "#ffb870" : "#ffd9a6"; g.fillRect(c * S + 76, r * S + 58, 104, 148); }
  });
  return { map, emi };
}

/* =========================================================================================================
   Small props
   ========================================================================================================= */
function bareTree(seed, mat, h = 7) {
  const geos = [];
  const add = (a, b, r0, r1) => { const d = b.clone().sub(a), len = d.length(); const g = new THREE.CylinderGeometry(r1, r0, len, 6, 1); g.translate(0, len / 2, 0); const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()); g.applyQuaternion(q); g.translate(a.x, a.y, a.z); geos.push(g); };
  let k = 0;
  const branch = (p, dir, len, r, depth) => {
    const e = p.clone().add(dir.clone().multiplyScalar(len)); add(p, e, r, r * 0.62);
    if (depth === 0) return;
    const n = depth === 3 ? 3 : 2;
    for (let i = 0; i < n; i++) {
      k++; const a = rnd(k, seed) * Math.PI * 2, tilt = 0.35 + rnd(k, seed + 1) * 0.45;
      const d = dir.clone().multiplyScalar(Math.cos(tilt)).add(V(Math.cos(a), 0, Math.sin(a)).multiplyScalar(Math.sin(tilt))).normalize();
      branch(e, d, len * (0.62 + rnd(k, seed + 2) * 0.15), r * 0.6, depth - 1);
    }
  };
  branch(V(0, 0, 0), V(0, 1, 0), h * 0.42, 0.16, 3);
  const m = new THREE.Mesh(mergeGeometries(geos), mat); m.castShadow = true; return m;
}
function car(color, glass) {
  const g = new THREE.Group();
  const paint = std(color, 0.35, 0.5);
  mesh(new RoundedBoxGeometry(1.8, 0.62, 4.2, 3, 0.18), paint, g, 0, 0.55, 0);
  mesh(new RoundedBoxGeometry(1.55, 0.5, 2.2, 3, 0.16), glass, g, 0, 1.05, -0.2);
  const tire = std(0x151618, 0.9);
  for (const [x, z] of [[0.82, 1.35], [-0.82, 1.35], [0.82, -1.35], [-0.82, -1.35]]) { const w = mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.24, 14), tire, g, x, 0.33, z); w.rotation.z = Math.PI / 2; }
  return g;
}

/* =========================================================================================================
   THE CITY at grey dawn (real world). Road along X (z ∈ [-4, 4]); near sidewalk z ∈ [4, 7.4]; plaza across the road.
   ========================================================================================================= */
/** Front face of the bouldering wall (wall-local z) at a height y. */
export const wallZ = y => 0.18 + (y - 2.2) * 0.121;
export function buildCity() {
  const scene = new THREE.Scene();
  const fog = new THREE.Fog(0x8f989e, 14, 120); scene.fog = fog;
  const sky = skyDome({ top: 0x55626f, mid: 0x939ca2, bottom: 0xa7aaa6, sunDir: V(1, 0.02, -0.35), sunCol: 0xc9a58a, sunPow: 0.55 });
  scene.add(sky);
  const hemi = new THREE.HemisphereLight(0xaab6c1, 0x3a3f43, 1.75); scene.add(hemi);
  const dir = new THREE.DirectionalLight(0xc9d3dc, 1.3); dir.position.set(18, 26, -8); dir.castShadow = true;
  dir.shadow.mapSize.set(2048, 2048); Object.assign(dir.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 80 }); dir.shadow.bias = -0.0004; dir.shadow.radius = 4;
  scene.add(dir); scene.add(dir.target);

  // ground
  const asph = canvasTex(512, 512, (g, w, h) => { noiseFill(g, w, h, "#45484b", 0.22, 40000, 3); for (let i = 0; i < 30; i++) { g.strokeStyle = "rgba(20,22,24,.35)"; g.lineWidth = 1 + rnd(i, 5) * 2; g.beginPath(); let x = rnd(i, 6) * w, y = rnd(i, 7) * h; g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (rnd(i * 9 + k, 8) - 0.5) * 60; y += (rnd(i * 9 + k, 9) - 0.5) * 60; g.lineTo(x, y); } g.stroke(); } }, { repeat: [60, 1.6] });
  const road = mesh(new THREE.PlaneGeometry(300, 8), std(0xffffff, 0.78, 0, { map: asph }), scene); road.rotation.x = -Math.PI / 2; road.castShadow = false;
  const pave = canvasTex(512, 512, (g, w, h) => { noiseFill(g, w, h, "#9c9a94", 0.16, 30000, 11); g.strokeStyle = "rgba(40,40,40,.35)"; g.lineWidth = 2; for (let i = 0; i <= 8; i++) { g.beginPath(); g.moveTo(0, i * 64); g.lineTo(w, i * 64); g.stroke(); } for (let r = 0; r < 8; r++) for (let i = 0; i <= 4; i++) { const x = i * 128 + (r % 2) * 64; g.beginPath(); g.moveTo(x, r * 64); g.lineTo(x, r * 64 + 64); g.stroke(); } }, { repeat: [100, 1.1] });
  const paveMat = std(0xffffff, 0.82, 0, { map: pave });
  for (const s of [1, -1]) {
    const sw = mesh(new THREE.BoxGeometry(300, 0.14, 3.4), paveMat, scene, 0, 0.07, s * 5.7); sw.castShadow = false;
    mesh(new THREE.BoxGeometry(300, 0.16, 0.24), std(0xa4a39d, 0.7), scene, 0, 0.08, s * 4.0).castShadow = false;
  }
  const white = std(0xd9d9d2, 0.6);
  for (let x = -150; x < 150; x += 7) { const d = mesh(new THREE.PlaneGeometry(3.2, 0.14), white, scene, x, 0.012, 0); d.rotation.x = -Math.PI / 2; d.castShadow = false; }
  for (let i = 0; i < 9; i++) { const d = mesh(new THREE.PlaneGeometry(0.5, 7.6), white, scene, -16 + i * 0.95, 0.013, 0); d.rotation.x = -Math.PI / 2; d.castShadow = false; }

  // buildings: facades along both sides (gap on the far side for the plaza)
  const facades = [0, 1, 2].map(i => facadeTextures(20 + i * 7, { lit: [0.1, 0.16, 0.07][i] }));
  const tones = [0xb3aea4, 0x9a9b9b, 0xc0b5a3, 0x8a8e93, 0xa8a196];
  const buildings = [];
  const addBuilding = (x0, x1, side, h, depth, k, zBase) => {
    const w = x1 - x0, f = facades[k % 3];
    const map = f.map.clone(); map.needsUpdate = true; map.repeat.set(w / 12, h / 12.5); map.offset.set(rnd(k, 3), 0);
    const emi = f.emi.clone(); emi.needsUpdate = true; emi.repeat.copy(map.repeat); emi.offset.copy(map.offset);
    const m = std(tones[k % tones.length], 0.85, 0, { map, emissiveMap: emi, emissive: new THREE.Color(0xffb36b), emissiveIntensity: 0.9 });
    const z = side * (zBase + depth / 2);
    const b = mesh(new THREE.BoxGeometry(w, h, depth), m, scene, (x0 + x1) / 2, h / 2, z);
    // ground-floor shop band + cornice
    mesh(new THREE.BoxGeometry(w - 0.3, 3.4, 0.3), std([0x4a5258, 0x5a4f47, 0x3e474e][k % 3], 0.55, 0.2, { emissive: new THREE.Color(0xffc68a), emissiveIntensity: k % 4 === 1 ? 0.18 : 0 }), scene, (x0 + x1) / 2, 1.7, side * (zBase - 0.1));
    mesh(new THREE.BoxGeometry(w, 0.35, 0.5), std(0xcfc9be, 0.8), scene, (x0 + x1) / 2, h - 0.6, side * (zBase - 0.15));
    mesh(new THREE.BoxGeometry(w * 0.96, 1.6, depth * 0.8), std(0x59606a, 0.7, 0.3), scene, (x0 + x1) / 2, h + 0.7, z).castShadow = false; // zinc roof
    buildings.push(b);
  };
  for (const side of [1, -1]) {
    let x = -130, k = side > 0 ? 0 : 5;
    while (x < 130) {
      const w = 9 + rnd(k, side + 3) * 8;
      if (side < 0 && x + w > -31 && x < -17) { x = -17; continue; }
      addBuilding(x, x + w, side, 13 + rnd(k, side + 5) * 10, 12, k, 7.4); x += w + 0.05; k++;
    }
  }
  // plaza across the road: paving, a back row of buildings
  const plaza = mesh(new THREE.BoxGeometry(16, 0.14, 16), paveMat, scene, -24, 0.07, -15.4); plaza.castShadow = false;
  addBuilding(-32, -16, -1, 22, 10, 11, 23.5);

  // street lamps (sodium, still on at dawn) — some carry a real light
  const lamps = [];
  const pole = std(0x2a2f33, 0.5, 0.6);
  for (const s of [1, -1]) for (let x = -84; x <= 84; x += 14) {
    const g = new THREE.Group(); g.position.set(x + (s < 0 ? 7 : 0), 0, s * 4.45); scene.add(g);
    mesh(new THREE.CylinderGeometry(0.07, 0.1, 6.2, 8), pole, g, 0, 3.1, 0);
    const arm = mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.2, 6), pole, g, 0, 6.05, -s * 0.55); arm.rotation.x = Math.PI / 2;
    mesh(new RoundedBoxGeometry(0.55, 0.16, 0.32, 2, 0.05), pole, g, 0, 6.0, -s * 1.1);
    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffb46b }); bulbMat.color.multiplyScalar(2.2);
    const bulb = mesh(new THREE.BoxGeometry(0.42, 0.04, 0.22), bulbMat, g, 0, 5.91, -s * 1.1); bulb.castShadow = false;
    lamps.push({ g, bulb, x: g.position.x, z: g.position.z, s });
  }
  const lampLights = [];
  for (let i = 0; i < 4; i++) { const L = new THREE.PointLight(0xffb46b, 0, 16, 1.6); scene.add(L); lampLights.push(L); }

  // trees (bare in December), parked cars, street furniture
  const bark = std(0x5e5850, 0.95);
  for (const s of [1, -1]) for (let x = -77, i = 0; x < 80; x += 9.5, i++) {
    if (s < 0 && x > -35 && x < -17) continue;
    const t = bareTree(i + (s > 0 ? 0 : 50), bark, 7 + rnd(i, s) * 2); t.position.set(x + 3.5, 0.14, s * 6.6); t.rotation.y = rnd(i, 4) * 6; scene.add(t);
  }
  const glass = std(0x1d2328, 0.15, 0.6);
  const carCols = [0x3c4148, 0x8b8f93, 0x5a2e2a, 0x2a3646, 0xc9c9c4, 0x23262a];
  for (const [s, xs] of [[1, [-40, -30, -13, 16, 29, 47]], [-1, [-44, -27, -19, 26, 38, 55]]]) xs.forEach((x, i) => { const c = car(carCols[(i + (s > 0 ? 0 : 3)) % 6], glass); c.position.set(x, 0, s * 3.0); c.rotation.y = Math.PI / 2 * (s > 0 ? 1 : -1); scene.add(c); });
  const metal = std(0x30363b, 0.55, 0.5);
  for (const x of [-9, 11]) { const b = new THREE.Group(); b.position.set(x, 0.14, 6.9); scene.add(b); mesh(new THREE.BoxGeometry(1.8, 0.06, 0.45), std(0x6d5b49, 0.8), b, 0, 0.45, 0); mesh(new THREE.BoxGeometry(1.8, 0.4, 0.06), std(0x6d5b49, 0.8), b, 0, 0.72, -0.2); for (const xx of [-0.8, 0.8]) mesh(new THREE.BoxGeometry(0.06, 0.45, 0.45), metal, b, xx, 0.22, 0); }
  for (let x = -60; x < 60; x += 3.2) if (Math.abs(x) > 2.5) mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.75, 8), metal, scene, x, 0.5, 4.3);
  // pigeons on the sidewalk (they flinch at the end)
  const pigeons = [];
  for (let i = 0; i < 5; i++) { const p = new THREE.Group(); const body = mesh(new THREE.SphereGeometry(0.09, 10, 8), std(0x6e7277, 0.8), p, 0, 0.1, 0); body.scale.set(0.8, 0.75, 1.4); mesh(new THREE.SphereGeometry(0.045, 8, 6), std(0x4c5d5f, 0.7), p, 0, 0.18, 0.1); p.position.set(-8.6 + rnd(i, 1) * 2.2, 0.14, 6.0 + rnd(i, 2) * 1.0); p.rotation.y = rnd(i, 3) * 6; scene.add(p); pigeons.push(p); }

  // the plaza: bouldering wall + street-workout corner
  const wall = new THREE.Group(); wall.position.set(-27, 0.14, -18.5); scene.add(wall);
  const panel = mesh(new THREE.BoxGeometry(6.5, 4.4, 0.3), std(0x7a8a96, 0.8), wall, 0, 2.2, 0); panel.rotation.x = 0.12;
  mesh(new THREE.BoxGeometry(6.6, 0.3, 2.4), std(0x2a2e33, 0.95), wall, 0, 0.15, 1.4);
  const holdCols = [0xe4b23a, 0x3fa3b5, 0xd2574a, 0x5a9e4b, 0xe8e2d4];
  const holds = [];
  for (let i = 0; i < 36; i++) {
    const x = -2.9 + rnd(i, 21) * 5.8, y = 0.35 + rnd(i, 22) * 3.9;
    const h = mesh(new THREE.IcosahedronGeometry(0.07 + rnd(i, 23) * 0.06, 0), std(holdCols[i % 5], 0.6), wall, x, y, wallZ(y)); h.scale.z = 0.6; holds.push(h);
  }
  const gym = new THREE.Group(); gym.position.set(-20.5, 0.14, -12.0); scene.add(gym);
  mesh(new THREE.BoxGeometry(3, 0.04, 2.4), std(0x1c1f22, 0.95), gym, 0, 0.02, 0).castShadow = false;
  for (const x of [-1.6, 1.6]) mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.6, 8), metal, gym, x, 1.3, -1.3);
  const pb = mesh(new THREE.CylinderGeometry(0.03, 0.03, 3.3, 8), metal, gym, 0, 2.55, -1.3); pb.rotation.z = Math.PI / 2;
  const barbell = new THREE.Group(); gym.add(barbell);
  // the bar is the light of the shot: a polished shaft that glows, plates edged with a thin cyan line
  const barMat = std(0xd8e2e6, 0.2, 0.9, { emissive: new THREE.Color(0xcff4f8), emissiveIntensity: 0.9 });
  const bar = mesh(new THREE.CylinderGeometry(0.016, 0.016, 2.1, 12), barMat, barbell); bar.rotation.z = Math.PI / 2;
  const edgeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x3dd9e8).multiplyScalar(2.2) });
  for (const s of [1, -1]) { const pl = mesh(new THREE.CylinderGeometry(0.225, 0.225, 0.07, 32), std(0x16181a, 0.7), barbell, s * 0.72, 0, 0); pl.rotation.z = Math.PI / 2; const pl2 = mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.05, 32), std(0x1d2a33, 0.6), barbell, s * 0.79, 0, 0); pl2.rotation.z = Math.PI / 2;
    for (const dx of [-0.036, 0.036]) { const e = new THREE.Mesh(new THREE.TorusGeometry(0.224, 0.0035, 6, 48), edgeMat); e.position.set(s * 0.72 + dx, 0, 0); e.rotation.y = Math.PI / 2; barbell.add(e); } }

  return { scene, sky, fog, hemi, dir, lamps, lampLights, buildings, pigeons, wall, holds, gym, barbell, panel };
}

/* =========================================================================================================
   THE GAME WORLD: stylised hills at golden hour, a stone path up to an altar with a banner.
   ========================================================================================================= */
export const gameH = (x, z) => {
  const r = Math.hypot(x, z);
  let h = 2.4 * Math.exp(-((r / 10) ** 2)) + 0.9 * Math.sin(x * 0.11 + 1) * Math.cos(z * 0.09) + 0.5 * Math.sin(x * 0.27 + z * 0.19);
  h -= 0.4 * Math.exp(-(((x - pathX(z)) / 1.4) ** 2)) * (z > 1 ? 1 : 0); // the path is a shallow groove
  const plat = 1 - ss(2.2, 3.6, r); // flat summit
  return h * (1 - plat) + plat * gameTop;
};
export const pathX = z => Math.sin(z * 0.16) * 1.6 * ss(2, 8, z);
export const gameTop = 2.4 + 0.9 * Math.sin(1);
export function buildGame() {
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xeeb47a, 45, 190);
  const sunDir = V(-0.25, 0.16, -1).normalize();
  scene.add(skyDome({ top: 0x2f6fb4, mid: 0x8fbde0, bottom: 0xf6c287, sunDir, sunCol: 0xffc06a, sunPow: 0.75, disc: 2.2 }));
  scene.add(new THREE.HemisphereLight(0xffe6bd, 0x4c6b2e, 1.2));
  const sun = new THREE.DirectionalLight(0xffc887, 2.5); sun.position.copy(sunDir.clone().multiplyScalar(40)); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 90 }); sun.shadow.bias = -0.0005;
  scene.add(sun); scene.add(sun.target);
  const fill = new THREE.DirectionalLight(0x9fc8ff, 1.6); fill.position.set(10, 8, 20); scene.add(fill);

  // terrain (vertex colours, flat shaded)
  const geo = new THREE.PlaneGeometry(220, 220, 110, 110); geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position, cols = new Float32Array(pos.count * 3);
  const cA = col(0x5fa83a), cB = col(0x9fd14b), cP = col(0xd9b77a), cD = col(0x3f7f35);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i); const y = gameH(x, z); pos.setY(i, y);
    const onPath = Math.exp(-(((x - pathX(z)) / 0.9) ** 2)) * (z > 1.5 && z < 40 ? 1 : 0) + (Math.hypot(x, z) < 2.4 ? 0.9 : 0);
    const c = cA.clone().lerp(cB, clamp(0.5 + 0.5 * Math.sin(x * 0.3 + z * 0.2) * rnd(i, 2))).lerp(cD, clamp(-y * 0.2 + 0.2)).lerp(cP, clamp(onPath));
    cols.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute("color", new THREE.BufferAttribute(cols, 3)); geo.computeVertexNormals();
  const ground = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, flatShading: true })); ground.receiveShadow = true; scene.add(ground);

  // path stones
  const stoneM = std(0xc9b48c, 0.85, 0, { flatShading: true });
  for (let z = 3; z < 34; z += 0.9) for (const o of [-0.55, 0.45]) { const x = pathX(z) + o + (rnd(z * 10, o) - 0.5) * 0.3; const s = mesh(new THREE.CylinderGeometry(0.28 + rnd(z, o + 1) * 0.12, 0.32, 0.1, 6), stoneM, scene, x, gameH(x, z) + 0.02, z); s.rotation.y = rnd(z, 3) * 3; s.castShadow = false; }

  // altar: steps, plinth, floating crystal, banner
  const rock = std(0xd8c7a3, 0.8, 0, { flatShading: true });
  const altar = new THREE.Group(); altar.position.set(0, gameTop, 0); scene.add(altar);
  mesh(new THREE.CylinderGeometry(2.1, 2.3, 0.25, 8), rock, altar, 0, 0.0, 0);
  mesh(new THREE.CylinderGeometry(1.5, 1.7, 0.25, 8), rock, altar, 0, 0.25, 0);
  mesh(new THREE.CylinderGeometry(0.45, 0.6, 1.0, 8), rock, altar, -0.9, 0.85, -0.5);
  const crystalMat = new THREE.MeshStandardMaterial({ color: 0xffc35a, emissive: 0xffa531, emissiveIntensity: 1.6, roughness: 0.2, flatShading: true });
  const crystal = mesh(new THREE.OctahedronGeometry(0.28, 0), crystalMat, altar, -0.9, 1.75, -0.5); crystal.scale.y = 1.5;
  const poleM = std(0x6b4a2a, 0.7);
  const pole = mesh(new THREE.CylinderGeometry(0.045, 0.05, 3.2, 8), poleM, altar, 0.75, 1.7, -0.2);
  mesh(new THREE.SphereGeometry(0.09, 10, 8), std(0xffd27a, 0.3, 0.8), altar, 0.75, 3.33, -0.2);
  const flagGeo = new THREE.PlaneGeometry(1.4, 0.9, 16, 8); flagGeo.translate(0.7, -0.45, 0);
  const flagBase = flagGeo.attributes.position.array.slice();
  const flag = mesh(flagGeo, std(0xf4bb54, 0.7, 0, { side: THREE.DoubleSide, emissive: 0x7a4a00, emissiveIntensity: 0.25 }), altar, 0.78, 3.2, -0.2);
  // trees, rocks, floating islands, a castle on the far ridge, clouds
  const leaf = [std(0x2f8a4a, 0.8, 0, { flatShading: true }), std(0x46a64b, 0.8, 0, { flatShading: true }), std(0x8cc14a, 0.8, 0, { flatShading: true })];
  const trunk = std(0x6e4b2b, 0.9, 0, { flatShading: true });
  for (let i = 0; i < 70; i++) {
    const a = rnd(i, 1) * Math.PI * 2, r = 9 + rnd(i, 2) * 45; const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (Math.abs(x - pathX(z)) < 3 && z > 0) continue;
    const t = new THREE.Group(); t.position.set(x, gameH(x, z) - 0.1, z); scene.add(t); const s = 0.8 + rnd(i, 3) * 1.1; t.scale.setScalar(s);
    mesh(new THREE.CylinderGeometry(0.12, 0.18, 1.0, 6), trunk, t, 0, 0.5, 0);
    if (i % 3) { mesh(new THREE.ConeGeometry(0.9, 1.6, 7), leaf[i % 3], t, 0, 1.6, 0); mesh(new THREE.ConeGeometry(0.7, 1.3, 7), leaf[(i + 1) % 3], t, 0, 2.3, 0); }
    else { mesh(new THREE.IcosahedronGeometry(0.95, 0), leaf[i % 3], t, 0, 1.7, 0); }
  }
  for (let i = 0; i < 26; i++) { const a = rnd(i, 7) * 6.28, r = 5 + rnd(i, 8) * 30; const x = Math.cos(a) * r, z = Math.sin(a) * r; if (Math.abs(x - pathX(z)) < 2 && z > 0) continue; const k = mesh(new THREE.DodecahedronGeometry(0.3 + rnd(i, 9) * 0.6, 0), rock, scene, x, gameH(x, z), z); k.rotation.set(rnd(i, 1) * 3, rnd(i, 2) * 3, 0); }
  const islands = [];
  for (let i = 0; i < 6; i++) {
    const g = new THREE.Group(); const a = -Math.PI / 2 + (i - 2.5) * 0.32; const r = 70 + rnd(i, 4) * 40;
    g.position.set(Math.cos(a) * r, 14 + rnd(i, 5) * 16, Math.sin(a) * r); g.scale.setScalar(2 + rnd(i, 6) * 3); scene.add(g);
    mesh(new THREE.ConeGeometry(1.6, 2.6, 7), std(0xb08b62, 0.9, 0, { flatShading: true }), g, 0, -1.3, 0).rotation.x = Math.PI;
    mesh(new THREE.CylinderGeometry(1.65, 1.6, 0.35, 7), leaf[1], g, 0, 0.1, 0);
    mesh(new THREE.ConeGeometry(0.4, 1.0, 6), leaf[0], g, 0.5, 0.75, 0.2); islands.push(g);
  }
  const castle = new THREE.Group(); castle.position.set(-38, gameH(-38, -70) + 2, -70); castle.scale.setScalar(2.2); scene.add(castle);
  const cs = std(0xe3d3b5, 0.8, 0, { flatShading: true }), roof = std(0x2f5f9e, 0.6, 0, { flatShading: true });
  for (const [x, z, h] of [[0, 0, 6], [-2.5, 1, 4], [2.4, 0.5, 4.5], [0.8, -2, 3.5]]) { mesh(new THREE.CylinderGeometry(0.7, 0.8, h, 8), cs, castle, x, h / 2, z); mesh(new THREE.ConeGeometry(0.95, 1.6, 8), roof, castle, x, h + 0.8, z); }
  mesh(new THREE.BoxGeometry(5, 2.5, 2), cs, castle, 0, 1.25, 0.6);
  const cloudM = std(0xfff1e0, 1, 0, { emissive: 0xffc890, emissiveIntensity: 0.35, flatShading: true });
  for (let i = 0; i < 9; i++) { const g = new THREE.Group(); g.position.set(-90 + i * 24 + rnd(i, 1) * 10, 30 + rnd(i, 2) * 18, -110 - rnd(i, 3) * 30); scene.add(g); for (let k = 0; k < 4; k++) { const c = mesh(new THREE.IcosahedronGeometry(3 + rnd(i * 5 + k, 4) * 3, 1), cloudM, g, k * 4 - 6, rnd(k, i) * 1.5, 0); c.scale.y = 0.55; c.castShadow = false; } }
  return { scene, sun, altar, crystal, flag, flagGeo, flagBase, pole, islands };
}
export function waveFlag(G, t, amp = 1) {
  const p = G.flagGeo.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = G.flagBase[i * 3], y = G.flagBase[i * 3 + 1]; p.setZ(i, Math.sin(x * 4 - t * 7 + y * 1.5) * 0.12 * (x / 1.4) * amp); }
  p.needsUpdate = true; G.flagGeo.computeVertexNormals();
}

/* =========================================================================================================
   THE STUDIO: graphite space for the product inserts (environment reflections, coloured rim per feature)
   ========================================================================================================= */
export async function buildStudio(renderer) {
  const { RoomEnvironment } = await import("three/addons/environments/RoomEnvironment.js");
  const scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.35;
  scene.background = col(0x07090c);
  scene.fog = new THREE.Fog(0x07090c, 6, 22);
  const floorTex = canvasTex(512, 512, (g, w, h) => noiseFill(g, w, h, "#15191e", 0.08, 20000, 31), { repeat: [8, 8] });
  const floor = mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshStandardMaterial({ color: 0xffffff, map: floorTex, roughness: 0.32, metalness: 0.5 }), scene); floor.rotation.x = -Math.PI / 2; floor.castShadow = false;
  const key = new THREE.SpotLight(0xffffff, 40, 20, 0.5, 0.6, 1.5); key.position.set(-2, 5, 4); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); scene.add(key); scene.add(key.target);
  const rim = new THREE.PointLight(0x3dd9e8, 18, 10, 1.6); rim.position.set(1.5, 2, -1.6); scene.add(rim);
  const rim2 = new THREE.PointLight(0x3dd9e8, 6, 10, 1.6); rim2.position.set(-2, 0.4, -1); scene.add(rim2);
  // a long light strip (its reflection runs over the phone body)
  const stripMat = new THREE.MeshBasicMaterial({ color: 0x3dd9e8 }); stripMat.color.multiplyScalar(2.5);
  const strip = mesh(new THREE.BoxGeometry(14, 0.025, 0.025), stripMat, scene, 0, 0.012, -3.2); strip.castShadow = false;
  return { scene, floor, key, rim, rim2, strip, stripMat };
}

/* =========================================================================================================
   Phone dressing: a glass sheen that slides with the angle, and a hand (in phone units: the phone is 0.8 × 1.66)
   ========================================================================================================= */
export function addGlass(phone) {
  const cv = document.createElement("canvas"); cv.width = 64; cv.height = 256; const g = cv.getContext("2d");
  const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, "rgba(255,255,255,0)"); gr.addColorStop(0.42, "rgba(255,255,255,0)"); gr.addColorStop(0.5, "rgba(255,255,255,.55)"); gr.addColorStop(0.58, "rgba(255,255,255,0)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 64, 256);
  const tex = new THREE.CanvasTexture(cv); tex.wrapT = THREE.RepeatWrapping;
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.12, depthWrite: false, blending: THREE.AdditiveBlending });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 1.56), mat); m.position.z = 0.05; m.rotation.z = 0.5; phone.group.add(m);
  phone.screenMat.color.setScalar(1.0);
  return { mesh: m, mat, set(offset, op = 0.12) { tex.offset.y = offset; mat.opacity = op; } };
}
export function makeHand({ glove = 0x1b2126, trim = 0x3a4650, side = 1, sleeve = true } = {}) {
  // A dark running glove (phone units: the phone is 0.8 × 1.66, screen toward +Z). side 1 = right hand: the palm cradles
  // the back, the thumb lies along the right edge, four fingertips curl over the left edge. Articulated capsules, no balls.
  const g = new THREE.Group();
  const gl = std(glove, 0.78, 0, { normalMap: fabricNormal(), normalScale: new THREE.Vector2(0.5, 0.5) }), tr = std(trim, 0.6);
  const cap = (a, b, r, mat = gl) => { // a capsule from a to b (phone units)
    const A = V(a[0] * side, a[1], a[2]), B = V(b[0] * side, b[1], b[2]); const L = A.distanceTo(B);
    const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, Math.max(0.001, L), 6, 12), mat); m.position.copy(A).lerp(B, 0.5);
    m.quaternion.setFromUnitVectors(V(0, 1, 0), B.clone().sub(A).normalize()); m.castShadow = true; g.add(m); return m; };
  const chain = (pts, rs) => { for (let i = 0; i < pts.length - 1; i++) cap(pts[i], pts[i + 1], rs[i]); };
  // palm: a flattened rounded block behind the phone, heel toward the lower right
  const palm = mesh(new RoundedBoxGeometry(0.62, 0.8, 0.2, 3, 0.09), gl, g, 0.18 * side, -0.45, -0.2); palm.rotation.z = -0.3 * side;
  // fingers: knuckle (behind) → round the left edge → fingertip resting on the bezel, flattened against the glass
  [[0.02, 0.07], [-0.18, 0.072], [-0.38, 0.068], [-0.56, 0.058]].forEach(([y, r], i) => {
    const tip = 0.06 - i * 0.012;
    chain([[0.1, y - 0.05, -0.2], [-0.3, y, -0.17], [-0.43, y + 0.01, -0.07], [-0.41 + tip * 0.2, y + 0.02, 0.035], [-0.36 + tip, y + 0.025, 0.06]], [r, r * 0.95, r * 0.9, r * 0.85]);
  });
  // thumb: from the heel of the hand up the right edge, its tip on the bezel (never on the screen)
  chain([[0.34, -0.86, -0.18], [0.45, -0.62, -0.06], [0.45, -0.4, 0.04], [0.42, -0.22, 0.06]], [0.085, 0.078, 0.07]);
  // wrist and sleeve cuff, out of frame to the lower right
  const wrist = mesh(new THREE.CylinderGeometry(0.22, 0.26, 1.2, 16), gl, g, 0.3 * side, -1.25, -0.3); wrist.rotation.z = -0.35 * side; wrist.rotation.x = 0.35;
  const band = mesh(new THREE.CylinderGeometry(0.265, 0.27, 0.08, 18), tr, g, 0.38 * side, -1.45, -0.36); band.rotation.z = -0.35 * side; band.rotation.x = 0.35;
  wrist.scale.y = sleeve ? 1 : 0.55; wrist.position.y += sleeve ? 0 : 0.27; band.visible = sleeve;
  if (!sleeve) return g;
  const cuff = mesh(new THREE.CylinderGeometry(0.31, 0.34, 1.6, 16), std(0x262f37, 0.8, 0, { normalMap: fabricNormal(), normalScale: new THREE.Vector2(0.7, 0.7) }), g, 0.62 * side, -2.25, -0.55); cuff.rotation.z = -0.35 * side; cuff.rotation.x = 0.35;
  return g;
}

/** Procedural fabric normal map: a fine weave plus soft folds (shared, built once). */
let _fabric = null;
export function fabricNormal() {
  if (_fabric) return _fabric;
  const N = 512, h = new Float32Array(N * N);
  const rnd = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const folds = []; for (let i = 0; i < 14; i++) folds.push({ y: rnd(i) * N, a: 0.5 + rnd(i + 50) * 0.8, w: 7 + rnd(i + 90) * 14, f: 0.002 + rnd(i + 20) * 0.004, ph: rnd(i + 70) * 6.28, amp: 2 + rnd(i + 30) * 5, x0: rnd(i + 40) * N, len: 140 + rnd(i + 60) * 260 });
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let v = 0.05 * Math.sin(x * Math.PI * 2 * 96 / N) * Math.sin(y * Math.PI * 2 * 96 / N) + 0.03 * Math.sin((x + y) * Math.PI * 2 * 128 / N);
    for (const F of folds) { const dx = Math.min(Math.abs(x - F.x0), N - Math.abs(x - F.x0)); const env = Math.exp(-(dx * dx) / (F.len * F.len)); const yy = F.y + F.amp * Math.sin(x * F.f * 6.28 + F.ph); let d = Math.abs(y - yy); d = Math.min(d, N - d); v += F.a * env * Math.exp(-(d * d) / (F.w * F.w)); }
    h[y * N + x] = v;
  }
  const cv = document.createElement("canvas"); cv.width = cv.height = N; const g = cv.getContext("2d"); const img = g.createImageData(N, N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const hx = h[y * N + ((x + 1) % N)] - h[y * N + ((x + N - 1) % N)], hy = h[((y + 1) % N) * N + x] - h[((y + N - 1) % N) * N + x];
    let nx = -hx * 2.2, ny = hy * 2.2, nz = 1; const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
    const i = (y * N + x) * 4; img.data[i] = (nx * 0.5 + 0.5) * 255; img.data[i + 1] = (ny * 0.5 + 0.5) * 255; img.data[i + 2] = (nz * 0.5 + 0.5) * 255; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  _fabric = new THREE.CanvasTexture(cv); _fabric.wrapS = _fabric.wrapT = THREE.RepeatWrapping; _fabric.repeat.set(2, 2);
  return _fabric;
}

/* =========================================================================================================
   CHARACTERS
   ========================================================================================================= */
/** Camille: the runner of the film (watch on the left wrist, phone in the right hand, ponytail, long tights). */
export function makeCamille() {
  const R = makeCharacter("athlete", { skin: 0xd2a07c, top: 0x5b6e7c, bottom: 0x15181c, shoe: 0xdfe3e2, sole: 0x9aa3a8, hair: 0x2a1c14, hairStyle: "long", sleeves: "long", longPants: true, build: 0.9, height: 0.96, accent: 0x3b4a57 });
  // a reflective stripe and a vest line, a watch
  const S = R.sides.L;
  const watch = new THREE.Group(); watch.position.set(0, -R.L.farm * 0.82, 0); S.elbow.add(watch);
  mesh(new THREE.CylinderGeometry(0.047, 0.047, 0.022, 24, 1, true), std(0x111315, 0.55, 0.1, { side: THREE.DoubleSide }), watch).scale.z = 0.95; // strap
  const caseM = std(0x22272b, 0.3, 0.75);
  const wcase = mesh(new THREE.CylinderGeometry(0.03, 0.032, 0.012, 32), caseM, watch, 0, 0, 0.047); wcase.rotation.x = Math.PI / 2;
  const bezel = mesh(new THREE.TorusGeometry(0.029, 0.0028, 8, 40), std(0x2a2f34, 0.45, 0.6), watch, 0, 0, 0.0535); void bezel;
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.0268, 40), new THREE.MeshBasicMaterial({ map: watchTex(), toneMapped: false })); face.position.set(0, 0, 0.0535); face.rotation.set(0, 0, -Math.PI / 2); watch.add(face); // reads across the forearm
  const btn = mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.008, 10), caseM, watch, 0.033, 0.008, 0.047); btn.rotation.z = Math.PI / 2;
  face.rotation.y = 0; watch.rotation.set(0, 0, 0);
  // the face sits on the outside of the forearm: turn the watch so its dial looks away from the body (+Z of the forearm)
  R.watch = watch; R.watchFace = face;
  // collar
  mesh(new THREE.TorusGeometry(0.06, 0.012, 6, 16), std(0x2c3742, 0.8), R.neck, 0, 0.0, 0).rotation.x = Math.PI / 2;
  // nose & ears for the close-ups
  mesh(new THREE.ConeGeometry(0.014, 0.035, 6), R.M.skin, R.head, 0, 0.095, 0.105).rotation.x = Math.PI / 2;
  for (const s of [1, -1]) mesh(new THREE.SphereGeometry(0.022, 8, 6), R.M.skin, R.head, s * 0.1, 0.1, 0).scale.set(0.5, 1, 0.8);
  if (R.ponytail) { R.ponytail.scale.set(0.9, 1.3, 0.9); }
  // hair: a cap pushed back over the crown (the rig's long-hair cap hides the face), tied back in the ponytail
  if (R.hairMesh) { R.hairMesh.geometry.dispose(); R.hairMesh.geometry = new THREE.SphereGeometry(0.116, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.55); R.hairMesh.rotation.x = -0.78; R.hairMesh.position.set(0, 0.11, -0.016); R.hairMesh.material = std(0x3b2619, 0.75); }
  if (R.ponytail) R.ponytail.material = std(0x3b2619, 0.75);
  if (R.face) { for (const k of ["browL", "browR"]) { R.face[k].scale.set(0.8, 0.6, 1); R.face[k].material = std(0x4a3326, 0.9); } for (const k of ["eyeL", "eyeR"]) R.face[k].scale.set(0.8, 0.8, 0.8); }
  // a technical running jacket: woven shell with folds, zip, stand-up collar, a rolled hood, seams, cuffs and hem
  const jk = R.M.top; jk.color.set(0x2c3946); jk.roughness = 0.62; jk.normalMap = fabricNormal(); jk.normalScale = new THREE.Vector2(0.45, 0.45); jk.needsUpdate = true;
  const dark = std(0x161c22, 0.7), zipM = std(0x0d1013, 0.35, 0.6), refl = std(0x8d989c, 0.4, 0.3);
  const b = 0.9, prof = [[-0.05, 0.13], [-0.04, 0.13], [0.06, 0.15], [0.17, 0.19], [0.25, 0.205], [0.32, 0.18], [0.36, 0.08]];
  const rAt = y => { for (let i = 0; i < prof.length - 1; i++) { const [y0, r0] = prof[i], [y1, r1] = prof[i + 1]; if (y <= y1) return lerp(r0, r1, clamp((y - y0) / (y1 - y0))); } return prof[prof.length - 1][1]; };
  const onTorso = (th, y, out = 0.004) => { const r = rAt(y) + out; return V(Math.sin(th) * r * b, y, Math.cos(th) * r * 0.66); }; // th 0 = front centre
  const tube = (pts, r, mat, parent = R.chest) => { const c = new THREE.CatmullRomCurve3(pts); const m = new THREE.Mesh(new THREE.TubeGeometry(c, 40, r, 6, false), mat); m.castShadow = true; parent.add(m); return m; };
  // zip: front centre, from the hem to the collar, with its puller
  const zp = []; for (let y = -0.04; y <= 0.335; y += 0.015) zp.push(onTorso(0, y, 0.003)); tube(zp, 0.0042, zipM);
  const pull = mesh(new THREE.BoxGeometry(0.012, 0.03, 0.006), zipM, R.chest, 0, 0.3, onTorso(0, 0.3).z + 0.006); pull.rotation.x = 0.15;
  // zip flap shadow line and the lower zip on the waist
  tube([V(0, -0.02, 0.083), V(0, 0.08, 0.086), V(0, 0.18, 0.084)], 0.0035, zipM, R.spine);
  // stand-up collar (open, slightly flared) and the rolled hood behind the neck
  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.088, 0.085, 20, 1, true, 0.35, Math.PI * 2 - 0.7), jk); col.material.side = THREE.FrontSide; col.position.set(0, 0.37, -0.005); col.scale.z = 0.9; col.rotation.y = Math.PI; col.castShadow = true; R.chest.add(col);
  const colIn = new THREE.Mesh(col.geometry, std(0x1a2128, 0.8, 0, { side: THREE.BackSide })); colIn.position.copy(col.position); colIn.scale.copy(col.scale); colIn.rotation.copy(col.rotation); R.chest.add(colIn);
  const hood = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.03, 10, 24, Math.PI * 1.05), jk); hood.position.set(0, 0.33, -0.035); hood.rotation.set(-Math.PI / 2 - 0.25, 0, -0.075 * Math.PI); hood.scale.set(1.05, 1.15, 0.75); hood.castShadow = true; R.chest.add(hood);
  const hoodBack = mesh(new THREE.SphereGeometry(0.11, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), jk, R.chest, 0, 0.3, -0.1); hoodBack.scale.set(1.15, 0.5, 0.55); hoodBack.rotation.x = -1.2;
  // yoke seams (front and back) and shoulder seams; a reflective piping across the back and on the chest
  for (const [y, z0] of [[0.255, 1], [0.235, -1]]) { const pts = []; for (let th = -1.25; th <= 1.25; th += 0.08) pts.push(onTorso(z0 > 0 ? th : Math.PI + th, y + 0.03 * Math.cos(th * 1.3), 0.003)); tube(pts, 0.0026, dark); }
  for (const s of [1, -1]) { const pts = []; for (let k = 0; k <= 1.0001; k += 0.1) { const x = lerp(0.07, 0.18, k) * s * b; pts.push(V(x, lerp(0.355, 0.3, k), lerp(0.0, 0.0, k) + 0.012)); } tube(pts, 0.003, dark); }
  for (const s of [1, -1]) { const pts = []; for (let th = 0.55; th <= 1.45; th += 0.08) pts.push(onTorso(th * s, 0.18 - (th - 0.55) * 0.05, 0.004)); tube(pts, 0.0035, refl); }
  { const pts = []; for (let th = -1.0; th <= 1.0; th += 0.08) pts.push(onTorso(Math.PI + th, 0.16, 0.004)); tube(pts, 0.004, refl); }
  // hem band on the waist and ribbed cuffs at the wrists
  const hem = mesh(new THREE.CylinderGeometry(0.128 * b, 0.13 * b, 0.035, 20, 1, true), dark, R.spine, 0, 0.005, 0); hem.scale.z = 0.72;
  for (const S of Object.values(R.sides)) { const cf = mesh(new THREE.CylinderGeometry(0.05, 0.052, 0.045, 14), dark, S.elbow, 0, -R.L.farm * 0.86, 0); void cf; }
  R.jacket = jk;
  return R;
}
function watchTex() {
  const cv = document.createElement("canvas"); cv.width = cv.height = 512; const g = cv.getContext("2d");
  g.fillStyle = "#040506"; g.fillRect(0, 0, 512, 512);
  g.strokeStyle = "#1c2226"; g.lineWidth = 6; g.beginPath(); g.arc(256, 256, 236, 0, Math.PI * 2); g.stroke();
  g.textAlign = "center"; g.fillStyle = "#8e979c"; g.font = "700 34px Archivo"; g.fillText("COURSE · FIN", 256, 150);
  g.fillStyle = "#eef1ef"; g.font = "800 150px Archivo"; g.fillText("8,40", 256, 290);
  g.fillStyle = "#b9c1c4"; g.font = "700 44px Archivo"; g.fillText("KM", 256, 340);
  g.fillStyle = "#8e979c"; g.font = "600 42px Archivo"; g.fillText("46:12   5:29/km", 256, 410);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
/** The game hero: armour, amber trim, a cape; a bracer that appears on the left forearm (the new equipment). */
export function makeHero() {
  const R = makeCharacter("armor", { top: 0x8296ab, accent: 0xf4bb54, shoe: 0x2a2f36, sole: 0xf4bb54 });
  const gold = std(0xe0a94a, 0.3, 0.85, { flatShading: true });
  for (const s of [1, -1]) { const p = mesh(new THREE.SphereGeometry(0.095, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2), gold, R.sides[s > 0 ? "L" : "R"].shoulder, 0.01 * s, 0.0, 0); p.scale.set(0.95, 0.75, 0.95); p.rotation.z = -0.35 * s; }
  mesh(new THREE.TorusGeometry(0.15, 0.025, 6, 12), gold, R.hips, 0, 0.06, 0).rotation.x = Math.PI / 2;
  // cape: a plane hanging from the shoulders (waves in update)
  const capeGeo = new THREE.PlaneGeometry(0.42, 0.95, 6, 10); capeGeo.translate(0, -0.47, 0);
  const cape = mesh(capeGeo, std(0x9b2f2a, 0.8, 0, { side: THREE.DoubleSide, flatShading: true }), R.chest, 0, 0.33, -0.16);
  R.cape = cape; R.capeBase = capeGeo.attributes.position.array.slice();
  // the new bracer (hidden until it materialises)
  const br = new THREE.Group(); br.position.set(0, -R.L.farm * 0.55, 0); R.sides.L.elbow.add(br);
  const brMat = new THREE.MeshStandardMaterial({ color: 0xffcf6e, emissive: 0xffa531, emissiveIntensity: 0.9, roughness: 0.25, metalness: 0.8, flatShading: true });
  mesh(new THREE.CylinderGeometry(0.062, 0.055, 0.2, 8), brMat, br);
  const gem = mesh(new THREE.OctahedronGeometry(0.03, 0), new THREE.MeshStandardMaterial({ color: 0x8ff5ff, emissive: 0x3dd9e8, emissiveIntensity: 2 }), br, 0, 0, 0.06); gem.scale.y = 1.4;
  R.bracer = br; R.bracerMat = brMat;
  // a sword on the back (hidden in the match frame: the blade reads as a stick behind the head)
  const sw = new THREE.Group(); sw.position.set(0.08, 0.05, -0.2); sw.rotation.z = 0.9; R.chest.add(sw); sw.visible = false;
  mesh(new THREE.BoxGeometry(0.05, 0.75, 0.015), std(0xdfe6ea, 0.2, 0.95), sw, 0, 0.25, 0);
  mesh(new THREE.BoxGeometry(0.2, 0.03, 0.04), gold, sw, 0, -0.13, 0);
  mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.16, 6), std(0x4a2f1c, 0.8), sw, 0, -0.22, 0);
  return R;
}
export function waveCape(R, t, amp = 1, lift = 0) {
  const p = R.cape.geometry.attributes.position, b = R.capeBase;
  for (let i = 0; i < p.count; i++) { const x = b[i * 3], y = b[i * 3 + 1]; const k = -y; p.setZ(i, -k * k * (0.25 + lift) - Math.sin(x * 9 + t * 8 + k * 6) * 0.04 * k * amp); p.setY(i, y + k * k * lift * 0.3); }
  p.needsUpdate = true; R.cape.geometry.computeVertexNormals();
}
export function makeCyclist() {
  const R = makeCharacter("athlete", { skin: 0xa77a5e, top: 0x1d4c57, bottom: 0x101214, shoe: 0x22262a, sole: 0x3dd9e8, hair: 0x2a2420, build: 1.0, height: 1.0, sleeves: "long", longPants: true });
  const jer = R.M.top; jer.normalMap = fabricNormal(); jer.normalScale = new THREE.Vector2(0.45, 0.45); jer.roughness = 0.55; jer.needsUpdate = true;
  // matte dark helmet with vents, wrap glasses, a neck gaiter pulled over the chin, dark gloves: no face to read
  const hm = std(0x15191c, 0.92);
  const helmet = mesh(new THREE.SphereGeometry(0.135, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), hm, R.head, 0, 0.12, -0.01); helmet.scale.set(0.95, 0.9, 1.25);
  for (const x of [-0.05, 0, 0.05]) { const v = mesh(new THREE.BoxGeometry(0.018, 0.012, 0.12), std(0x050607, 0.9), R.head, x, 0.235, 0.0); v.rotation.x = -0.15; }
  const glasses = mesh(new THREE.TorusGeometry(0.106, 0.019, 8, 24, Math.PI * 0.75), std(0x07090b, 0.08, 0.6), R.head, 0, 0.115, 0.0); glasses.rotation.set(Math.PI / 2, 0, Math.PI * 0.125); glasses.scale.set(1, 1.05, 1.1);
  const gaiter = mesh(new THREE.CylinderGeometry(0.085, 0.07, 0.13, 18), std(0x1b2228, 0.85, 0, { normalMap: fabricNormal(), normalScale: new THREE.Vector2(0.6, 0.6) }), R.head, 0, 0.01, 0.012); gaiter.scale.z = 1.05;
  const glove = std(0x111417, 0.8);
  for (const S of Object.values(R.sides)) for (const m of S.hand.children) m.material = glove;
  if (R.hairMesh) R.hairMesh.visible = false;
  return R;
}
export function makeLifter() {
  const R = makeCharacter("athlete", { skin: 0x5a3a2a, top: 0x2a3036, bottom: 0x1c242c, shoe: 0x111214, sole: 0xd7f25a, hair: 0x0f0c0b, build: 1.22, height: 1.02, sleeves: "short", hairStyle: "none" });
  const tee = R.M.top; tee.normalMap = fabricNormal(); tee.normalScale = new THREE.Vector2(0.55, 0.55); tee.roughness = 0.85; tee.needsUpdate = true; // a worn cotton t-shirt
  mesh(new THREE.SphereGeometry(0.112, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.42), std(0x0f0c0b, 0.95), R.head, 0, 0.112, -0.005); // short hair
  // a dark cap turned backwards (crown + brim at the back) and a beard line
  const capM = std(0x16191c, 0.9, 0, { normalMap: fabricNormal(), normalScale: new THREE.Vector2(0.4, 0.4) });
  const crown = mesh(new THREE.SphereGeometry(0.118, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), capM, R.head, 0, 0.13, -0.004); crown.scale.set(1, 0.85, 1.05);
  const brim = mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.008, 20, 1, false, 0, Math.PI), capM, R.head, 0, 0.135, -0.09); brim.rotation.set(-0.12, Math.PI / 2, 0); brim.scale.set(1, 1, 1.4);
  const beard = mesh(new THREE.SphereGeometry(0.1, 16, 8, Math.PI * 0.15, Math.PI * 0.7, Math.PI * 0.55, Math.PI * 0.3), std(0x120d0a, 0.95), R.head, 0, 0.1, 0.006); beard.scale.set(0.95, 1.05, 1.05);
  mesh(new THREE.TorusGeometry(0.16, 0.035, 6, 16), std(0x3a2a1c, 0.8), R.spine, 0, 0.0, 0).rotation.x = Math.PI / 2; // belt
  return R;
}
export function makeClimber() {
  const R = makeCharacter("athlete", { skin: 0xe6c2a0, top: 0xc9663f, bottom: 0x3b4450, shoe: 0x6b2f2a, sole: 0x2a2a2a, hair: 0x14110f, build: 0.86, height: 0.93, sleeves: "short", longPants: true });
  const bag = mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.12, 10), std(0xe8e2d4, 0.8), R.hips, 0, -0.02, -0.15); bag.rotation.x = 0.2;
  return R;
}

/* =========================================================================================================
   POSES (pure: they reset then set the rig for a time). Targets are given in the character's local space.
   ========================================================================================================= */
const JOINTS = R => [R.hips, R.spine, R.chest, R.neck, R.head, ...["L", "R"].flatMap(k => { const S = R.sides[k]; return [S.shoulder, S.uarm, S.elbow, S.hand, S.hip, S.thigh, S.knee, S.ankle]; })];
export function snap(R) { return { q: JOINTS(R).map(j => j.quaternion.clone()), hp: R.hips.position.clone() }; }
export function blendPose(R, A, B, u) { JOINTS(R).forEach((j, i) => j.quaternion.slerpQuaternions(A.q[i], B.q[i], u)); R.hips.position.lerpVectors(A.hp, B.hp, u); }
export function place(R, x, y, z, ry) { resetPose(R); R.root.position.set(x, y, z); R.root.rotation.set(0, ry, 0); R.root.updateMatrixWorld(true); }
const LW = (R, x, y, z) => { R.root.updateMatrixWorld(true); return V(x, y, z).applyMatrix4(R.root.matrixWorld); };

/** Breathing stance after effort; heavy = 0..1. */
export function stance(R, t, { heavy = 0.6, headDown = 0.1 } = {}) {
  const f = lerp(0.3, 0.7, heavy), b = Math.sin(t * Math.PI * 2 * f);
  R.hips.position.y = R.L.hipY * 0.995;
  R.spine.rotation.x = 0.04 + heavy * 0.06; R.chest.rotation.x = -0.03 - b * 0.035 * (0.4 + heavy);
  R.neck.rotation.x = headDown + b * 0.02; R.head.rotation.x = 0.0;
  for (const [S, s] of [[R.sides.L, 1], [R.sides.R, -1]]) {
    S.shoulder.position.y = 0.285 + b * 0.008 * heavy;
    S.uarm.rotation.set(0.06, 0, 0.14 * s); S.elbow.rotation.set(-0.35, 0, 0);
    S.thigh.rotation.set(-0.02, 0, 0.06 * s); S.knee.rotation.set(0.06, 0, 0); S.ankle.rotation.set(-0.02, 0, 0);
  }
}
/** Left forearm raised across the chest, eyes on the wrist (the match-cut gesture). u 0..1. */
export function wristLook(R, t, u, { heavy = 0.6 } = {}) {
  stance(R, t, { heavy, headDown: 0.1 });
  if (u <= 0.001) return;
  const L = R.sides.L, e = E.inOutCub(clamp(u));
  const rest = snap(R);
  armIK(R, L, LW(R, 0.03, 1.36, 0.27), LW(R, 0.75, 1.05, -0.1));
  L.hand.rotation.set(0, 0, 0);
  // turn the forearm so the dial faces the eyes
  L.elbow.rotateY(-1.25);
  R.neck.rotation.x = 0.1 + 0.32; R.head.rotation.set(0.12, 0.22, -0.05);
  R.chest.rotation.y = 0.12; R.spine.rotation.y = 0.04;
  const up = snap(R); blendPose(R, rest, up, e);
}
/** Hands on hips, head dropping, catching breath. */
export function handsOnHips(R, t, { heavy = 0.8 } = {}) {
  stance(R, t, { heavy, headDown: 0.28 });
  for (const [S, s] of [[R.sides.L, 1], [R.sides.R, -1]]) armIK(R, S, LW(R, 0.165 * s, 0.97, -0.02), LW(R, 0.8 * s, 1.15, -0.45));
}
/** Phone held in the right hand at chest height, eyes on it; the left hand on the hip. lift 0..1. */
export function phoneLook(R, t, lift, { heavy = 0.5, look = 1 } = {}) {
  stance(R, t, { heavy, headDown: 0.2 });
  const base = snap(R);
  armIK(R, R.sides.L, LW(R, 0.165, 0.97, -0.02), LW(R, 0.8, 1.15, -0.45));
  armIK(R, R.sides.R, LW(R, -0.07, 1.22, 0.3), LW(R, -0.6, 0.8, 0.2));
  R.neck.rotation.x = lerp(0.2, 0.5, look); R.head.rotation.set(0.15 * look, -0.08 * look, 0);
  const up = snap(R); blendPose(R, base, up, E.inOutCub(clamp(lift)));
}
/** Deadlift: u 0 = bar on the floor, 1 = lock-out. Bar height returned (local). */
export function deadlift(R, t, u) {
  const k = E.inOutCub(clamp(u));
  R.hips.position.set(0, lerp(0.6, 1.0, k), lerp(-0.2, 0, k));
  R.spine.rotation.x = lerp(0.75, 0.0, k); R.chest.rotation.x = lerp(0.15, -0.05, k); R.neck.rotation.x = lerp(-0.55, 0.0, k);
  const barY = lerp(0.225, 0.8, k), barZ = lerp(0.16, 0.06, k);
  for (const [S, s] of [[R.sides.L, 1], [R.sides.R, -1]]) {
    legIK(R, S, LW(R, 0.15 * s, 0.075, 0.02), LW(R, 0.3 * s, 0.6, 1.2));
    armIK(R, S, LW(R, 0.25 * s, barY, barZ), LW(R, 0.6 * s, barY + 0.2, -0.5));
  }
  return { barY, barZ };
}
export { LW };
