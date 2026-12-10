// Film 01 « Dans ma ville » — the film's own toolkit, on top of engine/kit.mjs and engine/rig.mjs:
// the cubic town (static boxes merged in ONE vertex-coloured mesh + instanced window panes that can rattle), townsfolk
// (hairstyles, accessories, belly, hood), extra poses (walk, cheer, push-up, sit, hands on knees, cubic bike), pigeons,
// the game HUD (XP bar + level tag), a tilt-shift pass (diorama look) and the late-afternoon sky.
// Everything is a pure function of time.
import { THREE, RoundedBoxGeometry, clamp, lerp, hash, E, inv, noise1, el, V } from "../../engine/kit.mjs";
import { makeCharacter, resetPose, setFace, armIK, legIK, idlePose } from "../../engine/rig.mjs";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";

export { setFace, resetPose };
const TAU = Math.PI * 2;

/* ---------------- colour helpers ---------------- */
export const shade = (hex, k) => { const c = new THREE.Color(hex); c.multiplyScalar(k); return c.getHex(); };
export const PAL = {
  cream: 0xf0dcb8, terra: 0xd0714a, salmon: 0xe8957c, mustard: 0xdcab48, sage: 0x97b384, blue: 0x84a7c4, pink: 0xe5a6ad,
  mint: 0xa4d2b6, ochre: 0xc5873f, white: 0xece4d6, brick: 0xb05a3c, lilac: 0xb9a6c9,
};
const FACADES = [PAL.cream, PAL.terra, PAL.salmon, PAL.mustard, PAL.sage, PAL.blue, PAL.pink, PAL.mint, PAL.ochre, PAL.white, PAL.brick, PAL.lilac];
const TRIMS = [0xf4efe4, 0xe9dfcc, 0xfbf6ea];
const SHUTTERS = [0x5c8a69, 0x4b77a0, 0xb8683f, 0x7c6a9a, 0x3f6f78, null, null];
const ROOFS = [0xa9503a, 0x8f4535, 0x5c6572, 0xb8603f];

/* ---------------- static geometry batch: one merged, vertex-coloured mesh ---------------- */
export class Batch {
  constructor() { this.list = []; this.m = new THREE.Matrix4(); }
  add(g, color, local) {
    g = g.index ? g.toNonIndexed() : g;
    if (local) g.applyMatrix4(local);
    g.applyMatrix4(this.m);
    for (const k of Object.keys(g.attributes)) if (k !== "position" && k !== "normal") g.deleteAttribute(k);
    const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
    g.setAttribute("color", new THREE.BufferAttribute(a, 3));
    this.list.push(g); return g;
  }
  /** box centred at (x, y, z) */
  box(w, h, d, x, y, z, color, { rx = 0, ry = 0, rz = 0 } = {}) {
    const g = new THREE.BoxGeometry(w, h, d);
    if (rx || ry || rz) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)));
    g.translate(x, y, z); return this.add(g, color);
  }
  /** box standing on y0 */
  boxB(w, h, d, x, y0, z, color, o) { return this.box(w, h, d, x, y0 + h / 2, z, color, o); }
  mesh(mat) { const m = new THREE.Mesh(mergeGeometries(this.list), mat); m.castShadow = true; m.receiveShadow = true; return m; }
}
export const vcMat = (o = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.84, metalness: 0, ...o });

/* ---------------- sky dome + environment ---------------- */
export function makeSky(sunDir, { top = [0.36, 0.56, 0.86], hor = [1.0, 0.78, 0.56], ground = [0.62, 0.52, 0.42], k = 1.25 } = {}) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uSun: { value: sunDir.clone().normalize() }, uTop: { value: new THREE.Vector3(...top) }, uHor: { value: new THREE.Vector3(...hor) }, uGround: { value: new THREE.Vector3(...ground) }, uK: { value: k } },
    vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform vec3 uSun, uTop, uHor, uGround; uniform float uK; varying vec3 vD;
      void main(){ vec3 d = normalize(vD); float h = d.y;
        vec3 c = mix(uHor, uTop, smoothstep(0.0, 0.6, h));
        c = mix(c, uHor*vec3(1.0,0.92,0.85), smoothstep(0.0,-0.05,h));
        float s = max(dot(d, normalize(uSun)), 0.0);
        c += vec3(1.0,0.82,0.55)*pow(s, 40.0)*1.6 + vec3(1.0,0.72,0.45)*pow(s, 5.0)*0.35;
        if (h < -0.02) c = mix(c, uGround, smoothstep(-0.02,-0.2,h));
        gl_FragColor = vec4(pow(c, vec3(2.2))*uK, 1.0); }`,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), mat); m.frustumCulled = false; m.renderOrder = -10;
  return m;
}
export function envFrom(renderer, sky) {
  const s = new THREE.Scene(); const c = sky.clone(); c.material = sky.material; s.add(c);
  const pm = new THREE.PMREMGenerator(renderer); const tex = pm.fromScene(s, 0.04).texture; pm.dispose(); return tex;
}

/* ---------------- tilt-shift: separable gaussian whose radius grows away from a horizontal focus band ---------------- */
export function addTiltShift(stage) {
  const mk = dir => new ShaderPass({
    uniforms: { tDiffuse: { value: null }, uDir: { value: new THREE.Vector2(...dir) }, uFocus: { value: 0.5 }, uBand: { value: 0.12 }, uAmt: { value: 0 }, uSoft: { value: 0.32 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 uDir; uniform float uFocus, uBand, uAmt, uSoft; varying vec2 vUv;
      void main(){ float d = abs(vUv.y - uFocus); float k = smoothstep(uBand, uBand + uSoft, d) * uAmt;
        if (k < 0.02) { gl_FragColor = texture2D(tDiffuse, vUv); return; }
        vec2 st = uDir * k / vec2(540.0, 960.0); vec4 c = vec4(0.0); float ws = 0.0;
        for (int i = -6; i <= 6; i++) { float fi = float(i); float w = exp(-fi*fi/18.0); c += texture2D(tDiffuse, vUv + st*fi) * w; ws += w; }
        gl_FragColor = c / ws; }`,
  });
  const h = mk([1, 0]), v = mk([0, 1]);
  const idx = stage.composer.passes.length - 1; // before the OutputPass
  stage.composer.insertPass(h, idx); stage.composer.insertPass(v, idx + 1);
  return {
    /** set(amount in css px per tap (≈ radius/6), focus y in uv (0 bottom, 1 top), half band, softness) */
    set(amt = 0, focus = 0.5, band = 0.12, soft = 0.32) {
      for (const p of [h, v]) { p.enabled = amt > 0.02; p.uniforms.uAmt.value = amt; p.uniforms.uFocus.value = focus; p.uniforms.uBand.value = band; p.uniforms.uSoft.value = soft; }
    },
  };
}

/* ---------------- the town ---------------- */
/** Builds the whole town. Returns { mesh, glass, update(t, shakeAmp(i, pos) ), spots, doors, … } */
export function buildTown(scene, { kevinDoorX = -19.5 } = {}) {
  const B = new Batch();
  const glass = []; // { m: Matrix4 (world), base: {x,y,z}, lot }
  const spots = { balcony: [], roof: [], window: [] };
  const R = (n) => hash(n * 1.618 + 3.3);
  const tmp = new THREE.Matrix4();

  // ---- ground: grass, roads, sidewalks, curbs, markings ----
  const ROAD = 0x5f6672, WALK = 0xd5c8b2, CURB = 0xbfb19a, GRASS = 0x8fae5c;
  B.boxB(240, 0.1, 240, 0, -0.14, 0, GRASS);
  B.boxB(90, 0.02, 7, 0, -0.02, 0, ROAD);            // main street (E-W)  z ∈ [-3.5, 3.5]
  B.boxB(7, 0.02, 70, 0, -0.019, 0, ROAD);           // cross street (N-S)
  for (const z of [-17, 17]) B.boxB(90, 0.02, 5, 0, -0.02, z, ROAD); // back streets
  for (const s of [-1, 1]) {
    // sidewalks along main street (both sides, split at the cross street)
    for (const [x0, x1] of [[-45, -3.5], [3.5, 45]]) { B.boxB(x1 - x0, 0.12, 1.7, (x0 + x1) / 2, 0, s * 4.35, WALK); B.boxB(x1 - x0, 0.13, 0.16, (x0 + x1) / 2, 0, s * 3.55, CURB); }
    for (const [z0, z1] of [[-35, -3.5], [3.5, 35]]) { B.boxB(1.7, 0.12, z1 - z0, s * 4.35, 0, (z0 + z1) / 2, WALK); B.boxB(0.16, 0.13, z1 - z0, s * 3.55, 0, (z0 + z1) / 2, CURB); }
  }
  for (let x = -44; x < 44; x += 3) if (Math.abs(x) > 6) B.boxB(1.4, 0.025, 0.14, x, -0.01, 0, 0xf1ead8); // lane dashes
  for (let z = -34; z < 34; z += 3) if (Math.abs(z) > 6) B.boxB(0.14, 0.025, 1.4, 0, -0.01, z, 0xf1ead8);
  for (let i = -3; i <= 3; i++) for (const s of [-1, 1]) B.boxB(0.5, 0.025, 2.6, i * 0.9, -0.005, s * 5.0, 0xf3efe4); // crosswalks
  for (let i = -3; i <= 3; i++) for (const s of [-1, 1]) B.boxB(2.6, 0.025, 0.5, s * 5.0, -0.005, i * 0.9, 0xf3efe4);

  // ---- buildings: lots along the main street ----
  const lots = [];
  const widths = [6.2, 5.2, 7.0, 5.6, 6.6, 5.0, 6.0];
  let id = 0;
  function row(x0, x1, side, seed, opts = {}) {
    let x = x0, i = 0;
    while (x < x1 - 2.5) {
      let w = widths[(i + seed) % widths.length]; if (x1 - (x + w) < 3) w = x1 - x;
      const o = typeof opts === "function" ? opts(x, x + w) : opts;
      lots.push({ id: id++, x0: x, x1: x + w, side, seed: seed * 31 + i * 7, ...o }); x += w; i++;
    }
  }
  // north side (facades at z = -5.2 facing +z), south side (facades at z = +5.2 facing -z)
  row(-44, -22, -1, 1);
  row(-22, -16, -1, 0, { kevin: true, floors: 3, color: PAL.sage, shop: false });
  row(-16, -10.5, -1, 0, { hero: true, floors: 3, color: PAL.cream, balcAll: true, shop: false, roofType: "pitched" });
  row(-10.5, -5.2, -1, 0, { hero: true, floors: 3, color: PAL.terra, balcAll: true, shop: true, roofType: "flat" });
  row(5.2, 44, -1, 2);
  row(-44, -16, 1, 3);
  row(-16, -10.5, 1, 0, { roofHero: true, floors: 3, color: PAL.mustard, roofType: "flat", shop: true });
  row(-10.5, -5.2, 1, 0, { roofHero: true, floors: 2, color: PAL.blue, roofType: "flat", shop: true });
  row(20.5, 44, 1, 4);
  // back rows (seen from above only)
  for (const [x0, x1, z, side, sd, bd] of [[-44, -5.2, -14.4, 1, 5, 3.1], [5.2, 44, -14.4, 1, 6, 3.1], [-44, -5.2, 14.4, -1, 7, 3.1], [20.5, 44, 14.4, -1, 8, 3.1], [-44, -5.2, -19.6, -1, 9, 5], [5.2, 44, -19.6, -1, 10, 5], [-44, -5.2, 19.6, 1, 11, 5], [5.2, 44, 19.6, 1, 12, 5]]) {
    row(x0, x1, side, sd, { back: z, backD: bd });
  }

  for (const L of lots) {
    const r = k => R(L.seed * 13 + k);
    const w = L.x1 - L.x0;
    const floors = L.floors ?? (L.back !== undefined ? 2 + Math.floor(r(1) * 3) : 2 + Math.floor(r(1) * 3));
    const D = L.back !== undefined ? L.backD : 6;
    const color = L.color ?? FACADES[Math.floor(r(2) * FACADES.length)];
    const trim = TRIMS[Math.floor(r(3) * TRIMS.length)];
    const shutter = L.hero ? null : SHUTTERS[Math.floor(r(4) * SHUTTERS.length)];
    const roofType = L.roofType ?? (r(5) < 0.55 ? "pitched" : "flat");
    const shop = L.shop ?? (L.back === undefined && r(6) < 0.6);
    const fz = L.back !== undefined ? L.back : L.side * 5.2; // facade plane
    // local frame: facade at z = 0 facing +z, x ∈ [0, w]. North-facing-street (side -1): translate. Side +1: rotate π.
    if (L.side < 0) B.m.makeTranslation(L.x0, 0, fz); else B.m.makeRotationY(Math.PI).premultiply(tmp.makeTranslation(L.x1, 0, fz));
    L.m = B.m.clone();
    const gh = 2.5, fh = 1.95, H = gh + floors * fh + 0.25;
    L.H = H; L.floors = floors;
    B.boxB(w - 0.05, H, D, w / 2, 0, -D / 2, color);
    B.boxB(w, 0.45, 0.07, w / 2, 0, 0.03, shade(color, 0.78));                 // plinth
    B.boxB(w + 0.08, 0.26, 0.42, w / 2, H - 0.26, 0.12, trim);                 // cornice
    B.boxB(w, 0.12, 0.18, w / 2, gh - 0.06, 0.07, trim);                       // band
    if (r(7) < 0.5) for (let k = 1; k < floors; k++) B.boxB(w, 0.08, 0.1, w / 2, gh + k * fh - 0.04, 0.04, shade(color, 0.9));
    const nWin = Math.max(2, Math.floor((w - 0.5) / 1.8));
    const xs = Array.from({ length: nWin }, (_, i) => (w / nWin) * (i + 0.5));
    // ground floor
    if (L.kevin) {
      const dx = kevinDoorX - L.x0; // the door Kevin bursts through
      B.boxB(1.5, 2.35, 0.14, dx, 0, 0.05, trim); B.boxB(1.2, 0.18, 0.5, dx, 0, 0.3, 0xcfc4b0);
      L.doorLocal = [dx - 0.55, 0, 0.13];
      for (const xc of xs) if (Math.abs(xc - dx) > 1.3) { B.boxB(1.0, 1.25, 0.1, xc, 0.85, 0.03, trim); glass.push({ m: L.m, x: xc, y: 1.475, z: 0.085, w: 0.8, h: 1.05, lot: L.id }); }
    } else if (shop) {
      const sw = w - 1.9; const awn = [0xc4473a, 0x3d6f8f, 0x4f8a5b, 0xd59a2f, 0x9a4d6e][Math.floor(r(8) * 5)];
      B.boxB(sw + 0.2, 1.9, 0.1, 0.8 + sw / 2, 0.35, 0.03, shade(color, 0.55));
      glass.push({ m: L.m, x: 0.8 + sw / 2, y: 0.35 + 0.95, z: 0.09, w: sw, h: 1.7, lot: L.id, shop: true });
      B.boxB(0.9, 2.1, 0.12, w - 0.6, 0, 0.04, shade(color, 0.45));                // door
      // striped awning (sloped), sign board
      const n = Math.max(4, Math.round((sw + 0.6) / 0.42)), aw = (sw + 0.6) / n;
      for (let i = 0; i < n; i++) B.box(aw, 0.06, 1.25, 0.5 + aw * (i + 0.5), 2.18, 0.58, i % 2 ? 0xf3ede0 : awn, { rx: 0.38 });
      for (let i = 0; i < n; i++) B.box(aw, 0.22, 0.04, 0.5 + aw * (i + 0.5), 1.88, 1.16, i % 2 ? 0xf3ede0 : awn);
      B.boxB(sw * 0.7, 0.38, 0.06, 0.8 + sw / 2, gh - 0.05 - 0.38 - 0.06, 0.04, 0x2d3640);
      for (let i = 0; i < 5; i++) B.boxB(sw * 0.1, 0.12, 0.07, 0.8 + sw * 0.21 + i * sw * 0.07, gh - 0.4, 0.05, 0xf3e6c4);
    } else {
      const dx = xs[Math.floor(r(9) * xs.length)];
      B.boxB(1.4, 2.3, 0.14, dx, 0, 0.05, trim); B.boxB(1.05, 2.05, 0.14, dx, 0.05, 0.07, [0x6b4a33, 0x3d5a6e, 0x7a3b33][Math.floor(r(10) * 3)]);
      for (const xc of xs) if (Math.abs(xc - dx) > 1.0) { B.boxB(1.0, 1.25, 0.1, xc, 0.85, 0.03, trim); glass.push({ m: L.m, x: xc, y: 1.475, z: 0.085, w: 0.8, h: 1.05, lot: L.id }); }
    }
    // upper floors
    for (let k = 0; k < floors; k++) {
      const fy = gh + k * fh;
      for (const [j, xc] of xs.entries()) {
        const balc = L.balcAll ? true : L.back === undefined && r(20 + k * 7 + j) < 0.16;
        const french = !balc && L.back === undefined && r(40 + k * 5 + j) < 0.12;
        const wh = balc || french ? 1.62 : 1.15, ww = 0.84, yb = balc || french ? fy + 0.06 : fy + 0.42;
        B.boxB(ww + 0.18, wh + 0.16, 0.1, xc, yb - 0.08, 0.03, trim);
        glass.push({ m: L.m, x: xc, y: yb + wh / 2, z: 0.086, w: ww, h: wh, lot: L.id, open: balc && L.hero });
        if (!balc && !french) B.boxB(ww + 0.3, 0.08, 0.24, xc, yb - 0.12, 0.11, trim);
        if (shutter && !balc) { for (const s of [-1, 1]) B.boxB(0.4, wh + 0.04, 0.05, xc + s * (ww / 2 + 0.3), yb - 0.02, 0.05, shutter); }
        if (balc) {
          const bw = 1.55, bd = 0.9;
          B.boxB(bw, 0.12, bd, xc, fy - 0.06, bd / 2, trim);
          const rail = 0x2f3437;
          B.boxB(bw, 0.05, 0.05, xc, fy + 0.95, bd - 0.03, rail); B.boxB(bw, 0.04, 0.04, xc, fy + 0.12, bd - 0.03, rail);
          for (const s of [-1, 1]) B.boxB(0.05, 0.05, bd, xc + s * (bw / 2 - 0.03), fy + 0.95, bd / 2, rail);
          for (let i = 0; i < 9; i++) B.boxB(0.028, 0.86, 0.028, xc - bw / 2 + 0.1 + i * ((bw - 0.2) / 8), fy + 0.1, bd - 0.03, rail);
          if (r(60 + j + k) < 0.5) { B.boxB(0.3, 0.25, 0.3, xc + 0.55, fy + 0.06, 0.25, 0xb4593e); B.boxB(0.36, 0.3, 0.36, xc + 0.55, fy + 0.31, 0.25, 0x5f9a4a); }
          const p = new THREE.Vector3(xc - 0.1, fy + 0.06, 0.45).applyMatrix4(L.m);
          spots.balcony.push({ p, lot: L.id, k, j, facing: L.side < 0 ? 0 : Math.PI, hero: !!L.hero });
        } else if (french) {
          const rail = 0x2f3437; B.boxB(ww + 0.1, 0.05, 0.06, xc, fy + 0.9, 0.16, rail);
          for (let i = 0; i < 6; i++) B.boxB(0.025, 0.8, 0.025, xc - ww / 2 + 0.05 + i * (ww - 0.1) / 5, fy + 0.1, 0.16, rail);
        } else if (L.back === undefined && r(80 + k * 3 + j) < 0.3) {
          B.boxB(ww + 0.1, 0.2, 0.25, xc, yb - 0.02, 0.2, 0x9a5a3a);
          for (let i = 0; i < 5; i++) B.boxB(0.14, 0.14, 0.14, xc - ww / 2 + 0.1 + i * 0.17, yb + 0.12, 0.2, [0xe0485a, 0xf2d24b, 0xef8fb0, 0xe0485a, 0xffffff][(i + j) % 5]);
        }
      }
    }
    // roof
    if (roofType === "pitched") {
      const rh = 1.5 + r(11) * 0.6;
      const s = new THREE.Shape(); s.moveTo(-D / 2 - 0.35, 0); s.lineTo(D / 2 + 0.35, 0); s.lineTo(0, rh); s.closePath();
      const g = new THREE.ExtrudeGeometry(s, { depth: w + 0.1, bevelEnabled: false }); g.rotateY(Math.PI / 2); g.translate(-0.05, H, -D / 2);
      B.add(g, ROOFS[Math.floor(r(12) * ROOFS.length)]);
      if (r(13) < 0.8) B.boxB(0.45, rh + 0.6, 0.45, w * (0.2 + r(14) * 0.6), H, -D * 0.65, shade(color, 0.8));
      L.roofY = H + rh;
    } else {
      B.boxB(w - 0.3, 0.06, D - 0.3, w / 2, H, -D / 2, 0xb3aa9b);
      B.boxB(w, 0.5, 0.2, w / 2, H, 0.1, trim); B.boxB(w, 0.5, 0.2, w / 2, H, -D + 0.1, trim);
      for (const x of [0.1, w - 0.1]) B.boxB(0.2, 0.5, D, x, H, -D / 2, trim);
      if (r(15) < 0.6) { B.boxB(1.2, 1.1, 1.2, w * 0.7, H + 0.6, -D * 0.6, 0x8c8f93); for (const [a, b] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]) B.boxB(0.08, 0.6, 0.08, w * 0.7 + a, H, -D * 0.6 + b, 0x55595e); }
      if (r(16) < 0.7) B.boxB(0.5, 0.9, 0.5, w * 0.25, H, -D * 0.75, shade(color, 0.8));
      if (r(17) < 0.5) { B.boxB(0.04, 1.8, 0.04, w * 0.45, H, -D * 0.4, 0x444); B.box(0.8, 0.04, 0.04, w * 0.45, H + 1.6, -D * 0.4, 0x444); }
      L.roofY = H;
      if (L.roofHero) for (const fx of [0.22, 0.5, 0.78]) spots.roof.push({ p: new THREE.Vector3(w * fx, H + 0.03, -0.42).applyMatrix4(L.m), lot: L.id, facing: L.side < 0 ? 0 : Math.PI });
    }
  }
  B.m.identity();

  // ---- the park (south side, x ∈ [5.2, 20.5]) ----
  B.boxB(15.3, 0.16, 9, 12.85, 0, 9.7, 0x86b155);
  B.boxB(15.3, 0.3, 0.3, 12.85, 0, 5.35, 0x5f8d43);                        // low hedge
  B.boxB(1.6, 0.17, 9, 9.4, 0, 9.7, 0xd9c7a2);                             // path
  for (const [x, z] of [[17, 7.2], [18.6, 11.8], [7, 12.4]]) bench(B, x, z, 0);

  // ---- trees, lamps, bins, parked cars, finish line ----
  const trees = [[-38, 4.6], [-30, -4.6], [-31, 4.6], [-2.2, 12], [2.2, -12], [26, -4.6], [32, 4.6], [38, -4.6], [6.8, 7], [11.5, 12.8], [16, 12.2], [19.2, 8.2], [7.2, 10.4], [-34, -4.6],
    [-12, 15.5], [-25, -15.6], [12, -15.6], [24, 15.5], [-40, 15.5], [34, -15.6]];
  for (const [x, z] of trees) tree(B, x, z, hash(x * 3.1 + z));
  for (let x = -40; x <= 40; x += 9) for (const s of [-1, 1]) if (Math.abs(x) > 5) lamp(B, x + s * 2, s * 4.95, s);
  const cars = [[-35, 2.45, 0xc8423b], [-29, -2.45, 0x3f6fb5], [40.5, -2.45, 0xe7b43c], [36.5, 2.45, 0x8fcfb5], [33, -2.45, 0xefe9dc], [-2.45, 13, 0x6b8f3c, true], [2.45, -22, 0xd06a3a, true], [-40, -2.45, 0xe7b43c], [16, 2.45, 0x5a6fa8]];
  for (const [x, z, c, ns] of cars) car(B, x, 0, z, c, ns ? Math.PI / 2 : 0);
  // finish line arch (left over from the neighbourhood race): two posts and a banner
  for (const s of [-1, 1]) B.boxB(0.18, 3.3, 0.18, -16, 0, s * 3.35, 0xe8e2d6);

  const mesh = B.mesh(vcMat()); scene.add(mesh);

  // ---- window panes: one instanced mesh (they rattle on every HUSS) ----
  const gm = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.12, metalness: 0.55, envMapIntensity: 1.25 });
  const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 0.04), gm, glass.length);
  inst.castShadow = false; inst.receiveShadow = true;
  const cA = new THREE.Color(0x3c5470), cB = new THREE.Color(0x56708c), cLit = new THREE.Color(0xd9a868), cShop = new THREE.Color(0x2c3a46), cDark = new THREE.Color(0x1a2026);
  const base = [];
  glass.forEach((g, i) => {
    const lm = new THREE.Matrix4().compose(V(g.x, g.y, g.z), new THREE.Quaternion(), V(g.w, g.h, 1));
    const wm = g.m.clone().multiply(lm); base.push(wm);
    inst.setMatrixAt(i, wm);
    const c = g.open ? cDark : g.shop ? cShop : hash(i * 7.7) < 0.08 ? cLit : cA.clone().lerp(cB, hash(i * 3.3));
    inst.setColorAt(i, c);
    g.pos = new THREE.Vector3().setFromMatrixPosition(wm);
  });
  scene.add(inst);

  // ---- finish banner (canvas text) and ribbon ----
  const cv = document.createElement("canvas"); cv.width = 1024; cv.height = 160; const cx = cv.getContext("2d");
  cx.fillStyle = "#c63b33"; cx.fillRect(0, 0, 1024, 160); cx.fillStyle = "#f6efe2"; cx.fillRect(0, 10, 1024, 6); cx.fillRect(0, 144, 1024, 6);
  cx.font = "900 104px Archivo, sans-serif"; cx.textAlign = "center"; cx.textBaseline = "middle"; cx.fillText("ARRIVÉE", 512, 84);
  const btex = new THREE.CanvasTexture(cv); btex.colorSpace = THREE.SRGBColorSpace;
  const banner = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.9, 6.5), [0, 1, 2, 3, 4, 5].map(i => i < 2 ? new THREE.MeshStandardMaterial({ map: btex, roughness: 0.8 }) : new THREE.MeshStandardMaterial({ color: 0xc63b33 })));
  banner.position.set(-16, 2.95, 0); banner.castShadow = true; scene.add(banner);
  const ribbonMat = new THREE.MeshStandardMaterial({ color: 0xfff4c8, emissive: 0x332a10, roughness: 0.6, side: THREE.DoubleSide });
  const ribbon = [1, -1].map(s => { const g = new THREE.Group(); g.position.set(-16, 1.05, s * 3.3); const m = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.12, 3.3), ribbonMat); m.position.z = -s * 1.65; m.castShadow = true; g.add(m); scene.add(g); return { g, s }; });

  // ---- Kevin's front door (hinged) ----
  const kl = lots.find(l => l.kevin);
  const door = new THREE.Group(); const dp = new THREE.Vector3(...kl.doorLocal).applyMatrix4(kl.m); door.position.copy(dp); scene.add(door);
  const dm = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.1, 0.08), new THREE.MeshStandardMaterial({ color: 0x8a3b2f, roughness: 0.7 })); dm.position.set(0.55, 1.05, 0); dm.castShadow = true; door.add(dm);
  const knob = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.12), new THREE.MeshStandardMaterial({ color: 0xd6b35a, metalness: 0.8, roughness: 0.3 })); knob.position.set(0.95, 1.05, 0.06); door.add(knob);

  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), pv = new THREE.Vector3(), sv = new THREE.Vector3(), qv = new THREE.Quaternion();
  return {
    mesh, inst, glass, lots, spots, door, banner, ribbon,
    /** rattle(t, amp(pos) → 0..1): window panes jiggle in their frames. */
    rattle(t, amp) {
      for (let i = 0; i < glass.length; i++) {
        const a = amp ? amp(glass[i].pos, i) : 0;
        if (a < 0.002) { inst.setMatrixAt(i, base[i]); continue; }
        base[i].decompose(pv, qv, sv);
        const k = a * (0.6 + 0.4 * hash(i));
        pv.x += noise1(t * 60 + i, i) * 0.035 * k; pv.y += noise1(t * 55 + i * 2, i + 9) * 0.03 * k;
        e.set(noise1(t * 47, i + 3) * 0.05 * k, 0, noise1(t * 52, i + 5) * 0.06 * k); q.setFromEuler(e).premultiply(qv);
        inst.setMatrixAt(i, m4.compose(pv, q, sv));
      }
      inst.instanceMatrix.needsUpdate = true;
    },
    /** ribbon(t, tBreak): intact before, two halves swinging down to the posts after. */
    setRibbon(t, tBreak) {
      for (const { g, s } of ribbon) {
        const u = t - tBreak;
        if (u < 0) { g.rotation.set(0, 0, 0); g.children[0].rotation.set(0, 0, 0); continue; }
        const ang = 1.35 * (1 - Math.exp(-u * 3.2) * Math.cos(u * 9));
        g.rotation.set(-s * ang, 0, 0); g.children[0].rotation.set(0, 0, Math.sin(u * 13) * 0.3 * Math.exp(-u * 2));
      }
    },
  };
}
function bench(B, x, z, ry) { const c = 0x8a5a36, f = 0x33383c; B.boxB(1.6, 0.06, 0.45, x, 0.45, z, c); B.boxB(1.6, 0.35, 0.06, x, 0.55, z - 0.22, c); for (const s of [-1, 1]) B.boxB(0.06, 0.45, 0.42, x + s * 0.7, 0.0, z, f); void ry; }
function tree(B, x, z, h) {
  const sz = 1.2 + h * 0.6, y0 = 0.12;
  B.boxB(0.26, 1.5 + h * 0.6, 0.26, x, y0, z, 0x7a5636);
  const greens = [0x6d9a45, 0x82ad52, 0x5e8a3c, 0x93bb5c];
  B.box(sz * 1.6, sz * 1.25, sz * 1.6, x, y0 + 1.6 + h * 0.6 + sz * 0.55, z, greens[Math.floor(h * 4) % 4], { ry: h * 1.3 });
  B.box(sz * 1.15, sz, sz * 1.15, x + 0.35, y0 + 2.4 + h * 0.6 + sz * 0.7, z - 0.25, greens[(Math.floor(h * 4) + 1) % 4], { ry: h * 2.1 + 0.4 });
  B.box(sz * 0.8, sz * 0.7, sz * 0.8, x - 0.5, y0 + 1.9 + h * 0.6 + sz * 0.4, z + 0.45, greens[(Math.floor(h * 4) + 2) % 4], { ry: h * 0.7 });
  B.boxB(0.6, 0.12, 0.6, x, 0.06, z, 0x6e5440);
}
function lamp(B, x, z, s) { const c = 0x2e4740; B.boxB(0.14, 3.4, 0.14, x, 0.12, z, c); B.boxB(0.1, 0.1, 0.7, x, 3.4, z - s * 0.3, c); B.boxB(0.3, 0.22, 0.3, x, 3.22, z - s * 0.62, 0xf6e2b0); B.boxB(0.36, 0.06, 0.36, x, 3.44, z - s * 0.62, c); }
export function car(B, x, y, z, color, ry = 0) {
  const m0 = B.m.clone(); B.m.multiply(new THREE.Matrix4().makeTranslation(x, y, z)).multiply(new THREE.Matrix4().makeRotationY(ry));
  B.boxB(3.4, 0.62, 1.6, 0, 0.28, 0, color); B.boxB(1.9, 0.56, 1.44, -0.2, 0.9, 0, shade(color, 0.95));
  B.boxB(1.75, 0.42, 1.47, -0.2, 0.96, 0, 0x34404c); // windows band
  B.boxB(0.04, 0.2, 0.3, 1.71, 0.6, 0.5, 0xfff3d0); B.boxB(0.04, 0.2, 0.3, 1.71, 0.6, -0.5, 0xfff3d0);
  B.boxB(0.04, 0.16, 0.26, -1.71, 0.62, 0.52, 0xc23a2e); B.boxB(0.04, 0.16, 0.26, -1.71, 0.62, -0.52, 0xc23a2e);
  for (const [a, b] of [[1.05, 0.72], [1.05, -0.72], [-1.05, 0.72], [-1.05, -0.72]]) B.boxB(0.62, 0.56, 0.24, a, 0.02, b, 0x1d2125);
  B.m.copy(m0);
}

/* ---------------- townsfolk ---------------- */
const rb = (w, h, d, r = 0.03) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.2, h / 2.2, d / 2.2));
const smat = c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 });
/**
 * makeTownie({ skin, top, bottom, shoe, hair, hairStyle, height, build, mustache, beard, glasses, headband, cap, belly, hood, stubble, headScale })
 * hairStyle: short | bald | long | bun | spiky | curly | fringe | cap | helmet | messy
 */
export function makeTownie(o = {}) {
  const R = makeCharacter("block", { skin: o.skin ?? 0xe0b08a, top: o.top, bottom: o.bottom, shoe: o.shoe ?? 0xf0eee8, hair: o.hair ?? 0x3a2a1e, height: o.height ?? 1, build: o.build ?? 1 });
  const H = R.head, M = R.M;
  const add = (parent, w, h, d, x, y, z, mat, r) => { const m = new THREE.Mesh(rb(w, h, d, r), mat); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m; };
  const hs = o.hairStyle ?? "short";
  if (["bald", "cap", "helmet"].includes(hs)) R.hairMesh.visible = false;
  if (hs === "long") { add(H, 0.45, 0.4, 0.08, 0, 0.25, -0.2, M.hair); for (const s of [-1, 1]) add(H, 0.06, 0.34, 0.3, s * 0.215, 0.27, -0.05, M.hair); }
  if (hs === "bun") { add(H, 0.2, 0.17, 0.2, 0, 0.54, -0.1, M.hair, 0.05); }
  if (hs === "fringe") add(H, 0.43, 0.1, 0.07, 0, 0.385, 0.19, M.hair);
  if (hs === "spiky" || hs === "messy") for (let i = 0; i < (hs === "messy" ? 7 : 5); i++) { const m = add(H, 0.12, 0.14, 0.12, -0.16 + (i % 4) * 0.105 + (i > 3 ? 0.05 : 0), 0.5 + (i % 2) * 0.03, -0.12 + Math.floor(i / 4) * 0.18, M.hair, 0.02); m.rotation.set(hash(i + 3) - 0.5, hash(i) * 1.5, (hash(i * 2) - 0.5) * 0.9); }
  if (hs === "curly") for (let i = 0; i < 9; i++) add(H, 0.15, 0.13, 0.15, -0.15 + (i % 3) * 0.15, 0.46 + hash(i) * 0.04, -0.15 + Math.floor(i / 3) * 0.15, M.hair, 0.05);
  if (hs === "cap") { const cm = smat(o.capColor ?? 0x2e5e8c); add(H, 0.46, 0.15, 0.44, 0, 0.47, 0, cm, 0.04); add(H, 0.4, 0.035, 0.2, 0, 0.405, 0.28, cm, 0.01); }
  if (hs === "helmet") { const cm = smat(o.capColor ?? 0xf2f0ea); add(H, 0.5, 0.18, 0.5, 0, 0.47, -0.01, cm, 0.07); for (const s of [-1, 0, 1]) add(H, 0.06, 0.04, 0.4, s * 0.12, 0.565, -0.01, smat(0x30353a), 0.01); }
  if (o.headband) add(H, 0.44, 0.065, 0.43, 0, 0.37, 0, smat(o.headband), 0.02);
  if (o.mustache) add(H, 0.2, 0.05, 0.04, 0, 0.165, 0.215, M.hair, 0.015);
  if (o.beard) { add(H, 0.4, 0.13, 0.06, 0, 0.065, 0.2, M.hair, 0.03); for (const s of [-1, 1]) add(H, 0.06, 0.2, 0.2, s * 0.2, 0.13, 0.1, M.hair, 0.02); }
  if (o.stubble) { const sm = smat(shade(o.skin ?? 0xe0b08a, 0.8)); add(H, 0.24, 0.05, 0.015, 0, 0.045, 0.203, sm, 0.006); for (const s of [-1, 1]) add(H, 0.05, 0.1, 0.015, s * 0.15, 0.08, 0.203, sm, 0.006); }
  if (o.glasses) { const gm = smat(0x23272b); for (const s of [-1, 1]) { add(H, 0.13, 0.025, 0.02, s * 0.085, 0.3, 0.222, gm, 0.005); add(H, 0.13, 0.02, 0.02, s * 0.085, 0.185, 0.222, gm, 0.005); add(H, 0.02, 0.13, 0.02, s * 0.15, 0.243, 0.222, gm, 0.005); add(H, 0.02, 0.13, 0.02, s * 0.02, 0.243, 0.222, gm, 0.005); } }
  if (o.blush) for (const s of [-1, 1]) add(H, 0.07, 0.035, 0.01, s * 0.13, 0.16, 0.205, smat(0xe88a8a), 0.005);
  if (o.belly) add(R.chest, 0.36, 0.24, 0.12, 0, 0.0, 0.11, M.top, 0.05);
  if (o.hood) { add(R.chest, 0.42, 0.16, 0.16, 0, 0.32, -0.15, M.top, 0.05); for (const s of [-1, 1]) add(R.chest, 0.02, 0.16, 0.02, s * 0.06, 0.2, 0.125, smat(0xeeeeee), 0.005); }
  if (o.stripe) add(R.chest, 0.39, 0.07, 0.25, 0, 0.13, 0, smat(o.stripe), 0.02);
  if (o.tank) { for (const s of [-1, 1]) { R.sides[s > 0 ? "L" : "R"].uarm.children[0].material = M.skin; } }
  if (o.apron) add(R.chest, 0.34, 0.5, 0.02, 0, -0.08, 0.13, smat(o.apron), 0.01);
  if (o.skirt) add(R.hips, 0.4, 0.26, 0.28, 0, -0.08, 0, M.bottom, 0.04);
  H.scale.setScalar(o.headScale ?? 1.1);
  // faces: no shadow from the tiny parts (cheaper and cleaner)
  H.traverse(m => { if (m.isMesh && m.geometry.parameters && Math.max(m.geometry.parameters.width || 0, m.geometry.parameters.height || 0) < 0.12) m.castShadow = false; });
  for (const k of ["eyeL", "eyeR", "mouth"]) R.face[k].traverse(m => { m.castShadow = false; });
  R.opts = o;
  return R;
}
/** world position of the top of the head */
export function headTop(R, up = 0.62) { R.root.updateMatrixWorld(true); return new THREE.Vector3(0, 0.22, 0).applyMatrix4(R.head.matrixWorld).add(new THREE.Vector3(0, (up - 0.22) * 1.05 * R.height, 0)); }

/* ---------------- poses (call resetPose first) ---------------- */
export function walkPose(R, phase, k = 1) {
  const p = phase * TAU;
  R.hips.position.y = R.L.hipY + (Math.abs(Math.cos(p)) - 0.5) * 0.025 * k;
  R.hips.rotation.y = Math.sin(p) * 0.08 * k; R.chest.rotation.y = -Math.sin(p) * 0.1 * k;
  for (const [S, s] of [[R.sides.R, 1], [R.sides.L, -1]]) {
    const q = p + (s > 0 ? 0 : Math.PI);
    S.thigh.rotation.set(-0.42 * Math.sin(q) * k, 0, 0.02 * s);
    S.knee.rotation.set((0.08 + 0.6 * Math.max(0, Math.sin(q + 1.3)) ** 1.5) * k, 0, 0);
    S.ankle.rotation.set(-0.15 * Math.max(0, Math.sin(q + 0.6)) * k, 0, 0);
    S.uarm.rotation.set(0.38 * Math.sin(q) * k, 0, 0.1 * s);
    S.elbow.rotation.set(-0.25 - 0.15 * Math.max(0, Math.sin(q)), 0, 0);
  }
}
/** a: 0 rest → 1 both fists punched up. lean: chest back. */
export function cheerPose(R, a, { lean = 1, spread = 1, bend = 0 } = {}) {
  R.spine.rotation.x = -0.1 * a * lean; R.chest.rotation.x = -0.14 * a * lean; R.neck.rotation.x = -0.22 * a * lean;
  R.hips.position.y = R.L.hipY - 0.03 * bend;
  for (const [S, s] of [[R.sides.L, 1], [R.sides.R, -1]]) {
    S.uarm.quaternion.identity(); S.uarm.rotation.set(lerp(0.04, -2.72, a), 0, lerp(0.12, 0.45 * spread, a) * s);
    S.elbow.quaternion.identity(); S.elbow.rotation.set(lerp(-0.2, -0.32, a), 0, 0);
    S.thigh.rotation.set(-0.12 * bend, 0, 0.05 * s); S.knee.rotation.set(0.24 * bend, 0, 0); S.ankle.rotation.set(-0.12 * bend, 0, 0);
  }
}
/** "fait…": everyone takes a breath before the shout: shoulders up, arms cocked back. */
export function inhalePose(R, a) {
  R.chest.rotation.x = -0.12 * a; R.neck.rotation.x = -0.1 * a; R.hips.position.y = R.L.hipY - 0.05 * a;
  for (const [S, s] of [[R.sides.L, 1], [R.sides.R, -1]]) {
    S.shoulder.position.y = 0.26 + 0.05 * a;
    S.uarm.rotation.set(0.35 * a, 0, (0.12 + 0.25 * a) * s); S.elbow.rotation.set(-1.4 * a - 0.15, 0, 0);
    S.thigh.rotation.set(-0.15 * a, 0, 0.05 * s); S.knee.rotation.set(0.3 * a, 0, 0); S.ankle.rotation.set(-0.15 * a, 0, 0);
  }
}
/**
 * HUSS arm drive from the hit list: anticipation dip just before each hit, punch up on the hit, relax to `rest` between.
 * Returns { arm, mouth, hop } for time t; `lag` delays this character a little (organic crowd).
 */
export function hussDrive(t, hits, lag = 0, rest = 0.55) {
  const tt = t - lag; let arm = 0, mouth = 0, hop = 0;
  const first = hits[0], last = hits[hits.length - 1];
  if (tt < first - 0.25) return { arm: 0, mouth: 0, hop: 0, on: false };
  arm = tt < first ? E.outCub(inv(first - 0.25, first - 0.08, tt)) * 0.25 * (1 - inv(first - 0.08, first, tt)) : rest;
  for (const h of hits) {
    const u = tt - h;
    if (u >= -0.1 && u < 0) arm = Math.min(arm, rest * (1 + u / 0.1 * 0.6)); // cock back
    if (u >= 0 && u < 0.6) { const pk = Math.exp(-u * 3.2) * Math.min(1, u / 0.05); arm = Math.max(arm, rest + (1 - rest) * pk); mouth = Math.max(mouth, u < 0.42 ? Math.min(1, u / 0.04) * (1 - Math.max(0, u - 0.3) / 0.12) : 0); hop = Math.max(hop, Math.sin(Math.min(1, u / 0.3) * Math.PI) * 0.09); }
  }
  if (tt > last + 0.55) arm *= Math.max(0, 1 - (tt - last - 0.55) / 0.5);
  return { arm: clamp(arm), mouth: clamp(mouth), hop, on: true };
}
/** Push-up. phase in reps; returns the hand targets used. Root at the feet; heading: rotation around Y. */
export function pushupPose(R, x, z, heading, phase, effort = 1, y0 = 0) {
  const h = R.height;
  const down = Math.sin(phase * TAU - Math.PI / 2) * 0.5 + 0.5; // 0 up → 1 down
  const Ls = (R.L.hipY + 0.06 + 0.2 + 0.26) * h, La = (0.24 + 0.22 + 0.04) * h;
  const aUp = Math.asin(Math.min(0.95, (La + 0.02) / Ls)), aDn = 0.13;
  const a = lerp(aUp, aDn, down);
  R.root.rotation.order = "YXZ"; R.root.rotation.set(Math.PI / 2 - a, heading, 0); R.root.position.set(x, y0 + 0.07, z);
  R.neck.rotation.x = -0.75; R.head.rotation.x = -0.15;
  for (const S of Object.values(R.sides)) { S.ankle.rotation.x = -0.9; }
  R.root.updateMatrixWorld(true);
  const fwd = new THREE.Vector3(Math.sin(heading), 0, Math.cos(heading)), side = new THREE.Vector3(Math.cos(heading), 0, -Math.sin(heading));
  for (const [S, s] of [[R.sides.L, 1], [R.sides.R, -1]]) {
    const hand = new THREE.Vector3(x, y0 + 0.08, z).addScaledVector(fwd, Ls * Math.cos(aUp) - 0.02).addScaledVector(side, s * 0.3 * h);
    const pole = hand.clone().addScaledVector(side, s * 0.6).addScaledVector(fwd, -0.6).add(V(0, 0.3, 0));
    armIK(R, S, hand, pole);
  }
  return down * effort;
}
/** Sitting on a sofa: root at the seat front, hips back on the cushion. slump 0..1 */
export function sitPose(R, slump = 1, seatH = 0.42) {
  R.hips.position.set(0, seatH + 0.06, -0.2);
  R.hips.rotation.x = -0.25 * slump; R.spine.rotation.x = -0.25 * slump; R.chest.rotation.x = -0.05; R.neck.rotation.x = 0.42 * slump; R.head.rotation.x = 0.06;
  for (const [S, s] of [[R.sides.L, 1], [R.sides.R, -1]]) {
    S.thigh.rotation.set(-1.45 + 0.25 * slump, 0, 0.1 * s); S.knee.rotation.set(1.2 + 0.25 * slump, 0, 0); S.ankle.rotation.set(-0.2, 0, 0);
    S.uarm.rotation.set(0.15, 0, 0.2 * s); S.elbow.rotation.set(-0.6, 0, 0);
  }
}
/** Bent over, hands on the knees, panting. */
export function kneesPose(R, t, k = 1) {
  const pant = Math.sin(t * 15) * 0.03 * k;
  R.hips.position.y = R.L.hipY - 0.07 * k; R.hips.rotation.x = 0.25 * k;
  R.spine.rotation.x = 0.45 * k + pant; R.chest.rotation.x = 0.15 * k; R.neck.rotation.x = -0.75 * k;
  for (const [S, s] of [[R.sides.L, 1], [R.sides.R, -1]]) {
    S.thigh.rotation.set(-0.55 * k, 0, 0.08 * s); S.knee.rotation.set(0.6 * k, 0, 0); S.ankle.rotation.set(-0.08 * k, 0, 0);
  }
  R.root.updateMatrixWorld(true);
  for (const [S, s] of [[R.sides.L, 1], [R.sides.R, -1]]) {
    const knee = new THREE.Vector3().setFromMatrixPosition(S.knee.matrixWorld);
    const fwd = new THREE.Vector3(0, 0, 1).transformDirection(R.root.matrixWorld);
    const sideV = new THREE.Vector3(1, 0, 0).transformDirection(R.root.matrixWorld);
    const tgt = knee.clone().addScaledVector(fwd, 0.08).add(V(0, 0.1, 0));
    const cur = new THREE.Vector3().setFromMatrixPosition(S.hand.matrixWorld);
    armIK(R, S, cur.lerp(tgt, k), tgt.clone().addScaledVector(sideV, s * 0.6).add(V(0, 0.2, 0)));
  }
}

/* ---------------- cubic bike ---------------- */
export function makeCubeBike(color = 0x2c7a8c) {
  const g = new THREE.Group();
  const fm = smat(color), dk = smat(0x1c1f22), mt = new THREE.MeshStandardMaterial({ color: 0xb9bec3, metalness: 0.7, roughness: 0.35 });
  const bar = (a, b, r, m = fm) => { const d = b.clone().sub(a); const mm = new THREE.Mesh(new THREE.BoxGeometry(r, d.length(), r), m); mm.position.copy(a).add(b).multiplyScalar(0.5); mm.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); mm.castShadow = true; g.add(mm); return mm; };
  const BK = { R: 0.3, rear: V(0, 0.3, -0.5), front: V(0, 0.3, 0.52), bb: V(0, 0.3, 0.0), seat: V(0, 0.8, -0.2), head: V(0, 0.82, 0.42), bars: V(0, 0.92, 0.45), crank: 0.13 };
  bar(BK.bb, BK.seat, 0.05); bar(BK.seat.clone().add(V(0, -0.08, 0.03)), BK.head, 0.05); bar(BK.bb, BK.head.clone().add(V(0, -0.1, 0)), 0.055);
  bar(BK.bb, BK.rear, 0.03); bar(BK.seat.clone().add(V(0, -0.06, 0)), BK.rear, 0.03); bar(BK.head, BK.front, 0.04); bar(BK.head, BK.bars, 0.04);
  const hb = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.04, 0.04), dk); hb.position.copy(BK.bars); g.add(hb);
  const saddle = new THREE.Mesh(rb(0.12, 0.05, 0.26, 0.02), dk); saddle.position.copy(BK.seat).add(V(0, 0.03, -0.02)); g.add(saddle);
  const basket = new THREE.Mesh(rb(0.34, 0.22, 0.26, 0.02), smat(0x9b6b3e)); basket.position.copy(BK.bars).add(V(0, -0.12, 0.2)); g.add(basket);
  const wheels = [BK.rear, BK.front].map(c => {
    const w = new THREE.Group(); w.position.copy(c); g.add(w);
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(BK.R, BK.R, 0.07, 10), dk); tire.rotation.z = Math.PI / 2; tire.castShadow = true; w.add(tire);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(BK.R - 0.06, BK.R - 0.06, 0.075, 10), mt); rim.rotation.z = Math.PI / 2; w.add(rim);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(BK.R - 0.1, BK.R - 0.1, 0.08, 10), smat(0x30363a)); hub.rotation.z = Math.PI / 2; w.add(hub);
    for (let i = 0; i < 3; i++) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.03, (BK.R - 0.07) * 2), mt); s.rotation.x = (i / 3) * Math.PI; w.add(s); }
    return w;
  });
  const crank = new THREE.Group(); crank.position.copy(BK.bb); g.add(crank);
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.02, 8), mt); ring.rotation.z = Math.PI / 2; ring.position.x = 0.05; crank.add(ring);
  const arms = [1, -1].map(s => { const a = new THREE.Group(); a.position.x = 0.08 * s; crank.add(a); const m = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.03, BK.crank), mt); m.position.z = BK.crank / 2; a.add(m); const p = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.02, 0.06), dk); p.position.set(0.045 * s, 0, BK.crank); a.add(p); a.rotation.x = s > 0 ? 0 : Math.PI; return a; });
  return {
    group: g, BK, wheels, crank,
    set(dist, ang) { for (const w of wheels) w.rotation.x = dist / BK.R; crank.rotation.x = ang; },
    pedalW(s) { g.updateMatrixWorld(true); const a = arms[s > 0 ? 0 : 1]; return new THREE.Vector3(0.05 * s, 0, BK.crank).applyMatrix4(a.matrixWorld); },
    gripW(s) { g.updateMatrixWorld(true); return new THREE.Vector3(0.22 * s, 0, 0).applyMatrix4(hb.matrixWorld); },
  };
}
/** Rider (child of bike.group, at its origin, facing +z). */
export function cubeRide(R, bike, t, effort = 0.5) {
  R.root.position.set(0, 0, 0); R.root.rotation.set(0, 0, 0);
  R.hips.position.set(0, 0.79, -0.24 + 0.0);
  R.spine.rotation.x = 0.42 + Math.sin(t * 9) * 0.02 * effort; R.chest.rotation.x = 0.12; R.chest.rotation.z = Math.sin(t * 9) * 0.05 * effort; R.neck.rotation.x = -0.55;
  bike.group.updateMatrixWorld(true); R.root.updateMatrixWorld(true);
  const fwd = new THREE.Vector3(0, 0, 1).transformDirection(bike.group.matrixWorld), up = new THREE.Vector3(0, 1, 0);
  for (const s of [1, -1]) {
    const S = R.sides[s > 0 ? "L" : "R"];
    const p = bike.pedalW(s).add(up.clone().multiplyScalar(0.075));
    legIK(R, S, p, p.clone().addScaledVector(fwd, 1.2).addScaledVector(up, 0.6));
    const gp = bike.gripW(s);
    armIK(R, S, gp, gp.clone().addScaledVector(up, 0.3).addScaledVector(fwd, -0.4).add(new THREE.Vector3(s * 0.4, 0, 0).transformDirection(bike.group.matrixWorld)));
  }
}

/* ---------------- pigeons ---------------- */
export function makePigeon(seed = 0) {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const grey = smat(0x8d95a6), dark = smat(0x5f6678), neck = smat(0x5f8a80), beak = smat(0xd9a64a), leg = smat(0xd8888a);
  const box = (w, h, d, x, y, z, m, p = body) => { const mm = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); mm.position.set(x, y, z); mm.castShadow = true; p.add(mm); return mm; };
  box(0.2, 0.17, 0.32, 0, 0.17, 0, grey); box(0.16, 0.12, 0.1, 0, 0.23, 0.13, neck); box(0.12, 0.04, 0.16, 0, 0.13, -0.2, dark);
  const head = new THREE.Group(); head.position.set(0, 0.3, 0.17); body.add(head);
  box(0.12, 0.11, 0.12, 0, 0, 0, dark, head); box(0.04, 0.03, 0.06, 0, -0.01, 0.08, beak, head); box(0.13, 0.025, 0.025, 0, 0.015, 0.03, smat(0xe08a30), head);
  for (const s of [-1, 1]) box(0.02, 0.09, 0.02, s * 0.05, 0.05, 0.02, leg);
  const wings = [1, -1].map(s => { const w = new THREE.Group(); w.position.set(s * 0.09, 0.22, 0); body.add(w); const m = box(0.26, 0.025, 0.24, s * 0.13, 0, -0.02, grey, w); m.castShadow = true; return w; });
  return {
    group: g, head, wings, body,
    /** idle: pecking / bobbing on a ledge */
    idle(t) { const ph = t * 1.7 + seed * 3.1; const peck = Math.max(0, Math.sin(ph * 2.1)) ** 6; head.position.z = 0.17 + Math.sin(t * 6 + seed) * 0.02; body.rotation.x = peck * 0.6; for (const [i, w] of wings.entries()) w.rotation.z = (i ? -1 : 1) * 0.05; g.rotation.y = noise1(t * 0.3, seed) * 1.5; },
    /** flying: wings beating */
    flap(t, k = 1) { const a = Math.sin(t * 38 + seed * 5) * 1.0 * k; wings[0].rotation.z = a; wings[1].rotation.z = -a; body.rotation.x = -0.35; head.position.z = 0.19; },
  };
}
/** Flock that takes off at tFly from ledge positions, flying along dir (+ up). Pure in t. */
export function flock(scene, ledges, seedBase = 0) {
  const birds = ledges.map((p, i) => { const b = makePigeon(seedBase + i); b.group.position.copy(p); scene.add(b.group); return { b, p0: p.clone(), i }; });
  return {
    birds,
    set(t, tFly, dir = V(1, 0, 0), { speed = 5.5, show = true } = {}) {
      for (const { b, p0, i } of birds) {
        b.group.visible = show; if (!show) continue;
        const delay = hash(i * 3.7 + seedBase) * 0.22, u = t - tFly - delay;
        if (u < 0) { b.group.position.copy(p0); b.idle(t); continue; }
        const d = dir.clone().normalize(); const sp = speed * (0.8 + 0.4 * hash(i * 1.3));
        const side = new THREE.Vector3(-d.z, 0, d.x).multiplyScalar((hash(i * 9.1) - 0.5) * 2.2);
        const pos = p0.clone().addScaledVector(d, sp * u * Math.min(1, 0.4 + u)).addScaledVector(side, u * 0.8).add(V(0, 2.6 * u + 1.2 * u * u * 0.3 + 0.3 * Math.min(1, u * 5), 0));
        b.group.position.copy(pos); b.group.rotation.set(0, Math.atan2(d.x + side.x * 0.1, d.z + side.z * 0.1), 0); b.flap(t);
      }
    },
  };
}

/* ---------------- game HUD (the only TITAN colours before the end) ---------------- */
export function makeHud(ui, { from = "NIV. 6", to = "NIV. 7", dull = false } = {}) {
  const root = el("div", "abs hud" + (dull ? " dull" : ""), ui);
  const lv = el("b", "lv", root, from);
  const bar = el("div", "xpbar", root); const fill = el("i", "", bar);
  const xp = el("span", "plus", root, "+XP");
  const ring = el("div", "abs hudring", ui);
  const pop = el("div", "abs hudpop", ui, to);
  return {
    root,
    /** update(t, { x, y, show, fill, lvlAt, scale }) — the level switches at lvlAt with a pop. */
    update(t, { x = 270, y = 300, show = 1, fill: f = 0, lvlAt = 1e9, scale = 1, xpPulse = -1 } = {}) {
      const vis = show > 0.001; root.style.display = vis ? "flex" : "none";
      const pu = t - lvlAt;
      const popOn = vis && pu >= 0 && pu < 0.9;
      ring.style.display = popOn ? "block" : "none"; pop.style.display = popOn ? "block" : "none";
      if (!vis) return;
      const s = scale * lerp(0.6, 1, E.outBackS(Math.min(1, show))) * (pu >= 0 && pu < 0.35 ? 1 + 0.25 * Math.sin(pu / 0.35 * Math.PI) : 1);
      root.style.opacity = Math.min(1, show * 2).toFixed(3);
      root.style.transform = `translate(${(x).toFixed(1)}px, ${(y).toFixed(1)}px) translate(-50%, -100%) scale(${s.toFixed(3)})`;
      fill.style.width = (clamp(pu >= 0 ? (pu < 0.15 ? 1 : 0.12) : f) * 100).toFixed(1) + "%";
      root.classList.toggle("full", f >= 0.999 && pu < 0); root.classList.toggle("up", pu >= 0);
      lv.textContent = pu >= 0 ? to : from;
      const xu = t - xpPulse; xp.style.opacity = xu >= 0 && xu < 0.6 ? (1 - xu / 0.6).toFixed(3) : "0"; xp.style.transform = `translateY(${(-xu * 22).toFixed(1)}px)`;
      if (popOn) {
        const r = E.outCub(Math.min(1, pu / 0.45));
        ring.style.transform = `translate(${x.toFixed(1)}px, ${(y - 18).toFixed(1)}px) translate(-50%, -50%) scale(${lerp(0.3, 2.6, r).toFixed(3)})`; ring.style.opacity = (1 - r).toFixed(3);
        const pp = E.outBackS(Math.min(1, pu / 0.3));
        pop.style.transform = `translate(${x.toFixed(1)}px, ${(y - 62 - pu * 30).toFixed(1)}px) translate(-50%, -100%) scale(${lerp(0.3, 1, pp).toFixed(3)}) rotate(-4deg)`; pop.style.opacity = (1 - ss01(pu, 0.65, 0.9)).toFixed(3);
      }
    },
  };
}
const ss01 = (x, a, b) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

export const FILM_CSS = `
.hud { left:0; top:0; display:flex; align-items:center; gap:8px; padding:6px 11px 6px 10px; border-radius:10px; background:rgba(9,12,16,.88); border:1.5px solid rgba(61,217,232,.65); box-shadow:0 3px 0 rgba(9,12,16,.35); transform-origin:50% 100%; white-space:nowrap; }
.hud .lv { font-weight:900; font-stretch:68%; font-size:23px; letter-spacing:.01em; color:#F4BB54; line-height:1; }
.hud .xpbar { width:92px; height:11px; }
.hud.full .xpbar > i { background:#fff; }
.hud.up { border-color:#F4BB54; box-shadow:0 0 18px rgba(244,187,84,.55); }
.hud .plus { position:absolute; right:-6px; top:-20px; font-weight:900; font-stretch:70%; font-size:15px; color:#8CEAF2; -webkit-text-stroke:4px rgba(9,12,16,.9); paint-order:stroke fill; opacity:0; }
.hud.dull { border-color:rgba(241,243,239,.28); }
.hud.dull .lv { color:#c9ccc7; }
.hud.dull.up { border-color:#F4BB54; }
.hud.dull.up .lv { color:#F4BB54; }
.hudring { left:0; top:0; width:60px; height:60px; border-radius:50%; border:4px solid #F4BB54; }
.hudpop { left:0; top:0; font-weight:900; font-stretch:66%; font-size:50px; line-height:1; color:#F4BB54; -webkit-text-stroke:7px rgba(9,12,16,.92); paint-order:stroke fill; white-space:nowrap; text-shadow:0 0 16px rgba(244,187,84,.45); }
.cap.tt .w { font-size:33px; font-weight:880; font-stretch:78%; -webkit-text-stroke:8px rgba(9,12,16,.95); }
.cap.tt .w.on { color:var(--cap-hi); }
.huss { left:0; top:0; font-weight:900; font-stretch:72%; font-size:116px; line-height:.9; color:#fff; -webkit-text-stroke:13px #0b0d10; paint-order:stroke fill; text-shadow:0 7px 0 rgba(9,12,16,.6); white-space:nowrap; letter-spacing:-.01em; transform-origin:50% 60%; }
.huss.y { color:#FFE14A; }
.chipgo { left:0; top:0; display:flex; align-items:center; gap:8px; padding:7px 13px; border-radius:999px; background:rgba(9,12,16,.9); border:1.5px solid rgba(215,242,90,.7); font-weight:800; font-size:16px; letter-spacing:.02em; color:#F1F3EF; white-space:nowrap; }
.chipgo i { width:9px; height:9px; border-radius:50%; background:#D7F25A; }
.phoneDom { left:0; top:0; width:290px; height:628px; border-radius:38px; background:#0b0e12; padding:9px; box-shadow:0 0 0 2px #2a3038, 0 30px 60px rgba(0,0,0,.6); }
.phoneDom .scr { width:100%; height:100%; border-radius:30px; overflow:hidden; position:relative; background:#0d1116; }
.phoneDom img { width:100%; display:block; position:absolute; left:0; top:0; }
.phoneDom .notch { position:absolute; left:50%; top:16px; width:12px; height:12px; margin-left:-6px; border-radius:50%; background:#000; z-index:2; }
.thumbTxt { left:24px; right:96px; top:618px; text-align:center; font-weight:900; font-stretch:72%; font-size:84px; line-height:.9; color:#fff; -webkit-text-stroke:12px #0b0d10; paint-order:stroke fill; text-transform:uppercase; }
.thumbTxt span { color:#FFE14A; }
`;
