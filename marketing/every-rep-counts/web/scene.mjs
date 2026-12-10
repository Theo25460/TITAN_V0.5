// TITAN — EVERY REP COUNTS. Every frame is a pure function of time: renderAt(t) draws the 3D scene and the typography for that
// instant, so any frame can be rendered alone, in any order (stills, preview, final render with motion blur).
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

const Q = new URLSearchParams(location.search);
const DPR = Number(Q.get("dpr") || 1);
const TL = await (await fetch("../timeline.json")).json();
const [H1, H2, H3] = TL.huss;
const REV = TL.reveal, SIG = TL.signature, LOGO = TL.logo, FIN = TL.finalHit, DUR = TL.duration;

/* ---------- maths ---------- */
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const inv = (a, b, x) => clamp((x - a) / (b - a));
const ss = (a, b, x) => { const t = inv(a, b, x); return t * t * (3 - 2 * t); };
const E = {
  lin: x => x, inQuad: x => x * x, inCub: x => x * x * x, outQuad: x => 1 - (1 - x) * (1 - x), outCub: x => 1 - (1 - x) ** 3,
  outQuint: x => 1 - (1 - x) ** 5, outExpo: x => (x >= 1 ? 1 : 1 - 2 ** (-10 * x)), inExpo: x => (x <= 0 ? 0 : 2 ** (10 * x - 10)),
  inOutCub: x => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2), inOutSine: x => -(Math.cos(Math.PI * x) - 1) / 2,
  inOutQuint: x => (x < 0.5 ? 16 * x ** 5 : 1 - (-2 * x + 2) ** 5 / 2),
  outBack: x => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * (x - 1) ** 3 + c1 * (x - 1) ** 2; },
  outBackS: x => { const c1 = 3.2, c3 = c1 + 1; return 1 + c3 * (x - 1) ** 3 + c1 * (x - 1) ** 2; },
};
function kf(keys) { // [[t, value|array, ease]] — piecewise eased keyframes
  return t => {
    if (t <= keys[0][0]) return keys[0][1];
    for (let i = 1; i < keys.length; i++) {
      const [t1, v1, e] = keys[i];
      if (t <= t1) {
        const [t0, v0] = keys[i - 1];
        const u = (E[e || "inOutCub"])((t - t0) / (t1 - t0));
        return Array.isArray(v0) ? v0.map((a, j) => lerp(a, v1[j], u)) : lerp(v0, v1, u);
      }
    }
    return keys[keys.length - 1][1];
  };
}
const hash = n => { const s = Math.sin(n * 12.9898 + 78.233) * 43758.5453; return s - Math.floor(s); };
const noise1 = (x, s = 0) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return lerp(hash(i + s * 131.7), hash(i + 1 + s * 131.7), u) * 2 - 1; };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const C = hex => new THREE.Color(hex);

/* ---------- palette (mobile/src/theme/tokens.ts) ---------- */
const P = { bg: 0x090c10, bg1: 0x0d1116, bg2: 0x131920, bg3: 0x1a222c, bg4: 0x232d39, cy: 0x3dd9e8, cy2: 0x8ceaf2, am: 0xf4bb54, tx: 0xf1f3ef, lime: 0xd7f25a };

/* ---------- renderer ---------- */
const canvas = document.getElementById("gl");
const W = 540, Hh = 960;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true, powerPreference: "high-performance" });
renderer.setPixelRatio(DPR);
renderer.setSize(W, Hh, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;

const scene = new THREE.Scene();
scene.background = C(P.bg);
scene.fog = new THREE.FogExp2(P.bg, 0.05);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.18;

const camera = new THREE.PerspectiveCamera(35, W / Hh, 0.05, 400);

// lights
const hemi = new THREE.HemisphereLight(0x2a3a48, 0x050608, 0.25);
scene.add(hemi);
const key = new THREE.SpotLight(0xfff1e2, 140, 30, 0.36, 0.6, 1.6);
key.position.set(0.8, 6.2, 1.6);
key.castShadow = true;
key.shadow.mapSize.set(1024, 1024);
key.shadow.bias = -0.0004;
key.shadow.camera.near = 1; key.shadow.camera.far = 20;
scene.add(key, key.target);
const rim = new THREE.DirectionalLight(P.cy, 0.9); rim.position.set(-3, 3, -4); scene.add(rim, rim.target);
const rim2 = new THREE.DirectionalLight(0xdbe6f0, 2.4); rim2.position.set(3, 3.5, -4); scene.add(rim2, rim2.target);
const amberLight = new THREE.PointLight(P.am, 0, 8, 1.5); scene.add(amberLight);
const cyanPop = new THREE.PointLight(P.cy, 0, 7, 1.6); scene.add(cyanPop);

/* ---------- materials ---------- */
const mBody = new THREE.MeshStandardMaterial({ color: 0x3a434d, roughness: 0.6, metalness: 0.25, flatShading: true });
const mJoint = new THREE.MeshStandardMaterial({ color: 0x161c22, roughness: 0.55, metalness: 0.35, flatShading: true });
const mSole = new THREE.MeshStandardMaterial({ color: 0x2a3008, emissive: C(P.lime), emissiveIntensity: 0.35, roughness: 0.5 });
const mVisor = new THREE.MeshStandardMaterial({ color: 0x0a1418, emissive: C(P.cy), emissiveIntensity: 0.6, roughness: 0.3, metalness: 0.2 });
const mGear = () => new THREE.MeshStandardMaterial({ color: 0x1e262f, roughness: 0.42, metalness: 0.8, flatShading: true, emissive: C(P.cy), emissiveIntensity: 0 });
const mEdge = () => new THREE.MeshStandardMaterial({ color: 0x0b1b1e, emissive: C(P.cy), emissiveIntensity: 0.75, roughness: 0.4 });
const mAmberEdge = () => new THREE.MeshStandardMaterial({ color: 0x1d1302, emissive: C(P.am), emissiveIntensity: 0, roughness: 0.4 });
const mDark = new THREE.MeshStandardMaterial({ color: 0x14191f, roughness: 0.5, metalness: 0.6, flatShading: true });
const mRubber = new THREE.MeshStandardMaterial({ color: 0x0c0f12, roughness: 0.85, metalness: 0.05, flatShading: true });
const mPlate = new THREE.MeshStandardMaterial({ color: 0x252c33, roughness: 0.42, metalness: 0.35 });
const mSteel = new THREE.MeshStandardMaterial({ color: 0x9aa4ad, roughness: 0.28, metalness: 1.0 });

/* ---------- character ---------- */
function limb(len, r0, r1, mat, sides = 7) {
  const g = new THREE.CylinderGeometry(r0, r1, len, sides, 1);
  g.translate(0, -len / 2, 0);
  const m = new THREE.Mesh(g, mat); m.castShadow = true; return m;
}
// a muscled limb: a lathe profile (thin at the joints, full at the belly), faceted
function musc(len, r0, rm, r1, mat, sides = 7, belly = 0.38) {
  const pts = [[0.001, -len * 1.04], [r1 * 0.72, -len], [r1, -len * 0.9], [lerp(rm, r1, 0.55), -len * 0.7], [rm, -len * belly], [r0, -len * 0.1], [r0 * 0.72, 0], [0.001, len * 0.04]].map(([x, y]) => new THREE.Vector2(x, y));
  const g = new THREE.LatheGeometry(pts, sides); g.rotateY(Math.PI / sides);
  const m = new THREE.Mesh(g, mat); m.castShadow = true; return m;
}
function ball(r, mat, detail = 0) { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, detail), mat); m.castShadow = true; return m; }
const L = { thigh: 0.44, shin: 0.43, ankle: 0.07, uarm: 0.29, farm: 0.27, hand: 0.07 };

function buildCharacter() {
  const root = new THREE.Group();
  const hips = new THREE.Group(); hips.position.y = 0.99; root.add(hips);
  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.125, 0.2, 7), mBody); pelvis.scale.z = 0.74; pelvis.position.y = 0.02; pelvis.castShadow = true; hips.add(pelvis);
  const spine = new THREE.Group(); spine.position.y = 0.08; hips.add(spine);
  const waist = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.135, 0.2, 7), mBody); waist.scale.z = 0.7; waist.position.y = 0.09; waist.castShadow = true; spine.add(waist);
  const chest = new THREE.Group(); chest.position.y = 0.2; spine.add(chest);
  // torso: a tapered faceted block (broad shoulders, narrow waist)
  const torsoG = new THREE.LatheGeometry([[0.001, -0.04], [0.135, -0.03], [0.16, 0.06], [0.205, 0.17], [0.225, 0.26], [0.19, 0.33], [0.09, 0.37], [0.001, 0.375]].map(([x, y]) => new THREE.Vector2(x, y)), 8);
  torsoG.rotateY(Math.PI / 8);
  const torso = new THREE.Mesh(torsoG, mBody); torso.scale.z = 0.64; torso.castShadow = true; chest.add(torso);
  const pecs = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.12, 0.06), mBody); pecs.position.set(0, 0.23, 0.105); pecs.rotation.x = -0.12; pecs.castShadow = true; chest.add(pecs);
  const hood = new THREE.Mesh(new THREE.SphereGeometry(0.15, 7, 4, 0, Math.PI * 2, 0, Math.PI * 0.55), mBody); hood.scale.set(1.05, 0.7, 0.9); hood.position.set(0, 0.3, -0.07); hood.rotation.x = -0.5; chest.add(hood);
  const neck = new THREE.Group(); neck.position.y = 0.345; chest.add(neck);
  const neckM = limb(0.09, 0.055, 0.065, mJoint, 6); neckM.rotation.x = Math.PI; neckM.position.y = 0; neck.add(neckM);
  const head = new THREE.Group(); head.position.y = 0.08; neck.add(head);
  const skull = ball(0.112, mBody, 1); skull.scale.set(0.9, 1.08, 1.0); skull.position.y = 0.105; head.add(skull);
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.022, 0.05), mVisor); visor.position.set(0, 0.12, 0.088); visor.rotation.x = -0.08; head.add(visor);
  const jaw = ball(0.075, mBody, 0); jaw.position.set(0, 0.04, 0.035); jaw.scale.set(1, 0.7, 1); head.add(jaw);

  const sides = {};
  for (const s of [1, -1]) {
    const S = {};
    S.shoulder = new THREE.Group(); S.shoulder.position.set(0.225 * s, 0.285, 0); chest.add(S.shoulder);
    const delt = ball(0.082, mBody, 1); delt.scale.set(1, 0.88, 0.95); S.shoulder.add(delt);
    S.uarm = new THREE.Group(); S.shoulder.add(S.uarm);
    S.uarm.add(musc(L.uarm, 0.068, 0.07, 0.048, mBody, 7, 0.4));
    S.elbow = new THREE.Group(); S.elbow.position.y = -L.uarm; S.uarm.add(S.elbow);
    S.elbow.add(musc(L.farm, 0.05, 0.056, 0.036, mBody, 7, 0.3));
    S.hand = new THREE.Group(); S.hand.position.y = -L.farm; S.elbow.add(S.hand);
    const fist = new THREE.Mesh(new THREE.DodecahedronGeometry(0.052, 0), mJoint); fist.scale.set(0.85, 1.1, 1); fist.position.y = -0.04; fist.castShadow = true; S.hand.add(fist);
    S.hip = new THREE.Group(); S.hip.position.set(0.098 * s, -0.05, 0); hips.add(S.hip);
    S.thigh = new THREE.Group(); S.hip.add(S.thigh);
    S.thigh.add(musc(L.thigh, 0.095, 0.098, 0.06, mBody, 7, 0.32));
    S.knee = new THREE.Group(); S.knee.position.y = -L.thigh; S.thigh.add(S.knee);
    S.knee.add(musc(L.shin, 0.062, 0.068, 0.04, mBody, 7, 0.28));
    S.ankle = new THREE.Group(); S.ankle.position.y = -L.shin; S.knee.add(S.ankle);
    const foot = new THREE.Mesh(new RoundedBoxGeometry(0.1, 0.075, 0.26, 2, 0.025), mJoint); foot.position.set(0, -0.03, 0.06); foot.castShadow = true; S.ankle.add(foot);
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.104, 0.016, 0.262), mSole); sole.position.set(0, -0.067, 0.06); S.ankle.add(sole);
    sides[s > 0 ? "L" : "R"] = S;
  }

  /* gear, forged in three steps */
  const gear = { g1: [], g2: [], g3: [] };
  const add = (list, parent, mesh, delay = 0) => { mesh.userData.delay = delay; mesh.userData.base = mesh.scale.clone(); parent.add(mesh); list.push(mesh); mesh.traverse(o => { o.castShadow = true; }); return mesh; };
  const bracer = s => {
    const g = new THREE.Group();
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.05, 0.15, 6), mGear()); b.position.y = -0.15; g.add(b);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.008, 4, 6), mEdge()); ring.rotation.x = Math.PI / 2; ring.position.y = -0.085; g.add(ring);
    const ring2 = ring.clone(); ring2.position.y = -0.215; ring2.scale.setScalar(0.9); g.add(ring2);
    return g;
  };
  add(gear.g1, sides.L.elbow, bracer(1), 0.0);
  add(gear.g1, sides.R.elbow, bracer(-1), 0.06);
  const pauldron = (s, big) => {
    const g = new THREE.Group();
    const p = new THREE.Mesh(new THREE.SphereGeometry(big ? 0.12 : 0.1, 6, 3, 0, Math.PI * 2, 0, Math.PI / 2), mGear()); p.scale.set(1.05, 0.8, 1); p.rotation.z = -0.35 * s; p.position.set(0.02 * s, 0.02, 0); g.add(p);
    const e = new THREE.Mesh(new THREE.TorusGeometry(big ? 0.118 : 0.098, 0.007, 4, 6), mEdge()); e.rotation.x = Math.PI / 2; e.rotation.y = -0.35 * s; e.position.set(0.02 * s, 0.02, 0); e.scale.set(1.05, 1, 1); g.add(e);
    return g;
  };
  add(gear.g1, sides.R.shoulder, pauldron(-1, false), 0.12);
  // g2: chest plate, belt, greaves; the body turns to dark metal
  const plateG = new THREE.CylinderGeometry(0.215, 0.15, 0.3, 7, 1, false, -Math.PI * 0.62, Math.PI * 1.24); plateG.translate(0, 0.15, 0);
  const plate = new THREE.Mesh(plateG, mGear()); plate.scale.z = 0.76; const plateGrp = new THREE.Group(); plateGrp.add(plate);
  const sternum = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.2, 0.02), mEdge()); sternum.position.set(0, 0.16, 0.112); plateGrp.add(sternum);
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.009, 4, 7, Math.PI), mEdge()); collar.position.set(0, 0.29, 0.0); collar.rotation.x = -Math.PI / 2 + 0.25; collar.scale.z = 0.7; plateGrp.add(collar);
  add(gear.g2, chest, plateGrp, 0);
  const greave = () => {
    const g = new THREE.Group();
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.05, 0.3, 6, 1, false, -Math.PI * 0.6, Math.PI * 1.2), mGear()); m.position.y = -0.2; g.add(m);
    const k = ball(0.064, mGear(), 0); k.scale.set(1, 0.8, 0.8); k.position.z = 0.02; g.add(k);
    const e = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.22, 0.012), mEdge()); e.position.set(0, -0.2, 0.066); g.add(e);
    return g;
  };
  add(gear.g2, sides.L.knee, greave(), 0.05);
  add(gear.g2, sides.R.knee, greave(), 0.1);
  add(gear.g2, sides.L.shoulder, pauldron(1, false), 0.14);
  // g3: big pauldrons with amber trims, helmet crest, back banner (cape)
  const bigP = s => { const g = pauldron(s, true); const a = new THREE.Mesh(new THREE.TorusGeometry(0.128, 0.009, 4, 6), mAmberEdge()); a.rotation.x = Math.PI / 2; a.rotation.y = -0.35 * s; a.position.set(0.02 * s, -0.005, 0); a.scale.set(1.05, 1, 1); g.add(a); g.scale.setScalar(1.25); g.position.y = 0.02; return g; };
  add(gear.g3, sides.L.shoulder, bigP(1), 0.0);
  add(gear.g3, sides.R.shoulder, bigP(-1), 0.04);
  const crest = new THREE.Group();
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.09, 0.2), mGear()); fin.position.set(0, 0.25, -0.01); fin.rotation.x = -0.25; crest.add(fin);
  const finE = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.012, 0.2), mAmberEdge()); finE.position.set(0, 0.295, -0.02); finE.rotation.x = -0.25; crest.add(finE);
  const helm = ball(0.135, mGear(), 1); helm.scale.set(0.95, 0.75, 1.05); helm.position.set(0, 0.16, -0.012); crest.add(helm);
  add(gear.g3, head, crest, 0.08);
  const beltA = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.012, 4, 7), mAmberEdge()); beltA.rotation.x = Math.PI / 2; beltA.scale.y = 0.72; beltA.position.y = 0.02;
  add(gear.g3, spine, beltA, 0.1);
  // cape: a strip of cloth deformed each frame
  const capeG = new THREE.PlaneGeometry(0.42, 0.9, 6, 14); capeG.translate(0, -0.45, 0);
  const cape = new THREE.Mesh(capeG, new THREE.MeshStandardMaterial({ color: 0x0b0f13, roughness: 0.92, metalness: 0.0, side: THREE.DoubleSide, flatShading: true, emissive: C(P.am), emissiveIntensity: 0 }));
  cape.position.set(0, 0.3, -0.135); cape.castShadow = true;
  const capeBase = capeG.attributes.position.array.slice();
  add(gear.g3, chest, cape, 0.16);

  return { root, hips, spine, chest, neck, head, sides, gear, cape, capeBase, visor };
}
const hero = buildCharacter();
scene.add(hero.root);

/* ---------- two-bone IK (works in the parent's space; picks the bend sign that lands on the target) ---------- */
const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion();
function ik2(upper, mid, endObj, L1, L2, target, pole) {
  const parent = upper.parent;
  parent.updateWorldMatrix(true, false);
  _m4.copy(parent.matrixWorld).invert();
  const T = target.clone().applyMatrix4(_m4), Pl = pole.clone().applyMatrix4(_m4);
  const Pp = upper.position.clone();
  const d = T.clone().sub(Pp);
  const dist = clamp(d.length(), Math.abs(L1 - L2) + 1e-3, L1 + L2 - 1e-4);
  const dir = d.normalize();
  const axis = new THREE.Vector3().crossVectors(dir, Pl.sub(Pp)).normalize();
  if (axis.lengthSq() < 1e-6) axis.set(1, 0, 0);
  const a1 = Math.acos(clamp((L1 * L1 + dist * dist - L2 * L2) / (2 * L1 * dist), -1, 1));
  const upDir = dir.clone().applyAxisAngle(axis, a1);
  const Y = upDir.clone().negate(), X = axis.clone(), Z = new THREE.Vector3().crossVectors(X, Y);
  _m4.makeBasis(X, Y, Z); upper.quaternion.setFromRotationMatrix(_m4);
  const a2 = Math.acos(clamp((L1 * L1 + L2 * L2 - dist * dist) / (2 * L1 * L2), -1, 1));
  const bend = Math.PI - a2;
  let best = 0, bestD = 1e9;
  for (const sgn of [1, -1]) {
    mid.rotation.set(sgn * bend, 0, 0);
    endObj.updateWorldMatrix(true, false);
    const e = new THREE.Vector3().setFromMatrixPosition(endObj.matrixWorld);
    const dd = e.distanceTo(target); if (dd < bestD) { bestD = dd; best = sgn; }
  }
  mid.rotation.set(best * bend, 0, 0);
}
const worldOf = o => { o.updateWorldMatrix(true, false); return new THREE.Vector3().setFromMatrixPosition(o.matrixWorld); };
function legIK(S, ankleW, poleFwd) {
  ik2(S.thigh, S.knee, S.ankle, L.thigh, L.shin, ankleW, poleFwd);
}
function armIK(S, handW, pole) { ik2(S.uarm, S.elbow, S.hand, L.uarm, L.farm, handW, pole); }

/* ---------- gym ---------- */
const gym = new THREE.Group(); scene.add(gym);
function floorTexture() {
  const c = document.createElement("canvas"); c.width = c.height = 1024; const g = c.getContext("2d");
  g.fillStyle = "#0f1317"; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 9000; i++) { const v = 14 + Math.floor(hash(i) * 10); g.fillStyle = `rgb(${v},${v + 3},${v + 6})`; g.fillRect(hash(i + 0.3) * 1024, hash(i + 0.7) * 1024, 2, 2); }
  g.strokeStyle = "rgba(226,234,236,0.07)"; g.lineWidth = 3;
  for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 256, 0); g.lineTo(i * 256, 1024); g.stroke(); g.beginPath(); g.moveTo(0, i * 256); g.lineTo(1024, i * 256); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(5, 5); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const WIPE = { r: { value: -1 }, c: { value: C(P.cy) } };
function wipeable(mat) { mat.onBeforeCompile = sh => { sh.uniforms.uWipe = WIPE.r; sh.uniforms.uWipeC = WIPE.c; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; uniform float uWipe; uniform vec3 uWipeC;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nfloat wd = length(vWP.xz - vec2(0.0, 0.6)); if (uWipe > 0.0 && wd < uWipe) discard; totalEmissiveRadiance += uWipeC * 3.0 * smoothstep(uWipe + 0.35, uWipe, wd) * step(0.0, uWipe);'); }; mat.customProgramCacheKey = () => 'wipe'; return mat; }
const gymFloor = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), wipeable(new THREE.MeshStandardMaterial({ map: floorTexture(), roughness: 0.68, metalness: 0.15, color: 0x8a8f94 })));
gymFloor.rotation.x = -Math.PI / 2; gymFloor.receiveShadow = true; gym.add(gymFloor);
// lifting platform
const platform = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.04, 2.4), wipeable(new THREE.MeshStandardMaterial({ color: 0x15191e, roughness: 0.7, metalness: 0.25 })));
platform.position.y = 0.02; platform.receiveShadow = true; gym.add(platform);
for (const s of [1, -1]) { const strip = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.042, 0.03), mEdge()); strip.material.emissiveIntensity = 0.9; strip.position.set(0, 0.021, 1.2 * s); gym.add(strip); }
// rack and plates in the dark
function box(w, h, d, mat, x, y, z, parent) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; }
const mGymDark = wipeable(mDark.clone());
for (const s of [1, -1]) { box(0.09, 2.6, 0.09, mGymDark, 1.4 * s, 1.3, -2.6, gym); box(0.09, 2.6, 0.09, mGymDark, 1.4 * s, 1.3, -3.6, gym); }
box(2.9, 0.09, 0.09, mGymDark, 0, 2.6, -2.6, gym); box(2.9, 0.09, 0.09, mGymDark, 0, 2.6, -3.6, gym);
for (let i = 0; i < 5; i++) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.225 - i * 0.02, 0.225 - i * 0.02, 0.05, 20), mRubber); p.rotation.z = Math.PI / 2; p.position.set(-2.6 + i * 0.06, 0.24, -1.8); p.castShadow = true; gym.add(p); }
for (let i = 0; i < 9; i++) { box(0.22, 0.12, 0.12, mGymDark, 2.3 + (i % 3) * 0.3, 0.6 + Math.floor(i / 3) * 0.35, -2.2 - (i % 2) * 0.05, gym); }
const mWall = wipeable(new THREE.MeshStandardMaterial({ color: 0x0e1216, roughness: 0.8 }));
for (let i = 0; i < 14; i++) box(0.5, 4.5, 0.06, mWall, -6.5 + i, 2.25, -6.5 - hash(i) * 0.4, gym);
// overhead light bar + soft volumetric cone
const lightBar = box(1.6, 0.05, 0.16, new THREE.MeshBasicMaterial({ color: C(0xfff3e4).multiplyScalar(4) }), 0.4, 4.3, 0.9, gym); lightBar.castShadow = false;
const coneMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  uniforms: { uO: { value: 0.11 }, uC: { value: C(0xdfe8ee) } },
  vertexShader: `varying float vY; varying vec3 vN; varying vec3 vV; void main(){ vY = uv.y; vec4 mv = modelViewMatrix*vec4(position,1.); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`,
  fragmentShader: `uniform float uO; uniform vec3 uC; varying float vY; varying vec3 vN; varying vec3 vV; void main(){ float f = pow(abs(dot(vN, vV)), 1.6); float a = uO * f * smoothstep(0.0, 0.9, vY) * (0.35 + 0.65*vY); gl_FragColor = vec4(uC*a, a); }`,
});
const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 2.1, 4.3, 32, 1, true), coneMat); cone.position.set(0.3, 2.15, 0.5); gym.add(cone);
// barbell
const barbell = new THREE.Group(); gym.add(barbell);
{ const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 2.1, 10), mSteel); bar.rotation.z = Math.PI / 2; bar.castShadow = true; barbell.add(bar);
  for (const s of [1, -1]) {
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.42, 12), mSteel); sleeve.rotation.z = Math.PI / 2; sleeve.position.x = 0.86 * s; barbell.add(sleeve);
    const ps = [[0.225, 0.06, 0.66], [0.225, 0.05, 0.72], [0.2, 0.04, 0.77], [0.16, 0.03, 0.81]];
    for (const [r, w, x] of ps) {
      const plate = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 28), mPlate); plate.rotation.z = Math.PI / 2; plate.position.x = x * s; plate.castShadow = true; barbell.add(plate);
      const rimE = new THREE.Mesh(new THREE.TorusGeometry(r - 0.004, 0.004, 4, 28), mEdge()); rimE.rotation.y = Math.PI / 2; rimE.position.x = (x - w / 2 - 0.001) * s; rimE.material.emissiveIntensity = 0.0; barbell.add(rimE); plate.userData.rim = rimE;
    }
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.05, 12), mSteel); collar.rotation.z = Math.PI / 2; collar.position.x = 0.6 * s; barbell.add(collar);
  }
}
const barPieces = barbell.children.slice();

/* ---------- run / ride world ---------- */
const world = new THREE.Group(); scene.add(world);
const pathX = z => 1.6 * Math.sin(z * 0.045) + 0.7 * Math.sin(z * 0.11 + 1.2);
const TERR_LEN = 260;
const terrMat = new THREE.ShaderMaterial({
  fog: true, lights: false,
  uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uCy: { value: C(P.cy) }, uBase: { value: C(0x10161c) }, uOn: { value: 0 }, uHead: { value: 0 } }]),
  vertexShader: `varying vec3 vW; varying vec3 vN; #include <fog_pars_vertex>
    void main(){ vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; vN = normalize(mat3(modelMatrix)*normal); vec4 mvPosition = viewMatrix*w; gl_Position = projectionMatrix*mvPosition; #include <fog_vertex> }`.replace(/#include <fog_pars_vertex>/, "\n#include <fog_pars_vertex>\n").replace(/#include <fog_vertex>/, "\n#include <fog_vertex>\n"),
  fragmentShader: `uniform vec3 uCy; uniform vec3 uBase; uniform float uOn; uniform float uHead; varying vec3 vW; varying vec3 vN;
    #include <fog_pars_fragment>
    void main(){
      float lam = clamp(dot(normalize(vN), normalize(vec3(-0.3,0.8,-0.5)))*0.5+0.5, 0., 1.);
      vec3 col = uBase*(0.35+0.9*lam);
      float h = vW.y*4.0; float f = abs(fract(h)-0.5); float line = smoothstep(0.06, 0.0, f/fwidth(h)*0.08);
      col += uCy*line*0.22*uOn*smoothstep(0.05,0.6,vW.y);
      gl_FragColor = vec4(col,1.);
      #include <fog_fragment>
    }`,
});
const terrG = new THREE.PlaneGeometry(90, TERR_LEN, 60, 160); terrG.rotateX(-Math.PI / 2);
{ const p = terrG.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i) + TERR_LEN / 2 - 20; // z from -20 to 240
    const dx = Math.abs(x - pathX(z));
    const hills = (Math.sin(x * 0.21 + z * 0.07) * 0.5 + 0.5) * 3.2 + noise1(x * 0.4 + 7, 1) * 0.9 + noise1(z * 0.3, 2) * 0.8;
    const y = ss(3.2, 14, dx) * hills * (0.6 + dx * 0.09) + (hash(i) - 0.5) * 0.08 * ss(2.5, 4, dx);
    p.setXYZ(i, x, y, z);
  }
  terrG.computeVertexNormals(); }
const terrain = new THREE.Mesh(terrG.toNonIndexed(), terrMat); terrain.geometry.computeVertexNormals(); world.add(terrain);
// GPS ribbon
const gpsMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  uniforms: { uHead: { value: 0 }, uC: { value: C(P.cy) }, uC2: { value: C(P.cy2) }, uOn: { value: 0 }, uAhead: { value: 0 } },
  vertexShader: `varying vec2 vUv; varying float vZ; void main(){ vUv=uv; vZ = position.z; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `uniform float uHead; uniform vec3 uC; uniform vec3 uC2; uniform float uOn; uniform float uAhead; varying vec2 vUv; varying float vZ;
    void main(){ float across = 1.0 - abs(vUv.y*2.0-1.0); float core = smoothstep(0.35,1.0,across); float soft = pow(across, 2.0);
      float behind = step(vZ, uHead) * smoothstep(uHead-55.0, uHead-2.0, vZ);
      float ahead = step(uHead, vZ) * smoothstep(uHead+uAhead, uHead, vZ) * step(0.5, fract(vZ*0.9));
      float headGlow = exp(-pow((vZ-uHead)/1.2, 2.0));
      float a = (behind*(0.55*soft + 1.1*core) + ahead*0.5*core + headGlow*2.5*soft) * uOn;
      gl_FragColor = vec4(mix(uC, uC2, headGlow)*a, a); }`,
});
function ribbon(fn, z0, z1, width, n) {
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= n; i++) {
    const z = lerp(z0, z1, i / n), x = fn(z), dx = (fn(z + 0.1) - x) / 0.1;
    const nx = 1 / Math.hypot(1, dx), nz = -dx * nx;
    for (const s of [-1, 1]) { pos.push(x + s * width * nx, 0.03, z + s * width * nz); uv.push(i / n, s > 0 ? 1 : 0); }
    if (i < n) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}
const gps = new THREE.Mesh(ribbon(pathX, -20, 240, 0.16, 1400), gpsMat); world.add(gps);
// distance posts and far ridges
const posts = [];
for (let i = 0; i < 26; i++) {
  const z = 10 + i * 9, s = i % 2 ? 1 : -1, x = pathX(z) + s * (3.3 + hash(i) * 1.4);
  const g = new THREE.Group(); g.position.set(x, 0, z); world.add(g);
  const h = 1.6 + hash(i + 3) * 1.8;
  box(0.12, h, 0.12, mDark, 0, h / 2, 0, g);
  const tip = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.22, 0.13), mEdge()); tip.position.y = h - 0.1; g.add(tip);
  posts.push(g);
}
for (let i = 0; i < 8; i++) {
  const m = new THREE.Mesh(new THREE.ConeGeometry(8 + hash(i) * 10, 10 + hash(i + 2) * 14, 5), new THREE.MeshStandardMaterial({ color: 0x0f141a, roughness: 0.9, flatShading: true }));
  m.position.set((i % 2 ? 1 : -1) * (22 + hash(i + 5) * 25), 3, 80 + i * 22); m.rotation.y = hash(i) * 3; world.add(m);
}

/* ---------- procedural road bike ---------- */
const bike = new THREE.Group(); scene.add(bike);
const mCarbon = new THREE.MeshStandardMaterial({ color: 0x161c22, roughness: 0.25, metalness: 0.7, transparent: true, opacity: 1 });
const bikeParts = [];
function tube(a, b, r, mat = mCarbon, parent = bike, order = 0) {
  const d = b.clone().sub(a), len = d.length();
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 8), mat);
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
  m.castShadow = true; parent.add(m);
  const e = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry, 30), new THREE.LineBasicMaterial({ color: C(P.cy).multiplyScalar(3), transparent: true }));
  e.position.copy(m.position); e.quaternion.copy(m.quaternion); parent.add(e);
  bikeParts.push({ m, e, order }); return m;
}
const BK = { R: 0.34, rear: V(0, 0.34, -0.5), front: V(0, 0.34, 0.52), bb: V(0, 0.29, -0.08), seat: V(0, 0.9, -0.31), ht: V(0, 0.83, 0.4), hb: V(0, 0.68, 0.45), bar: V(0, 0.9, 0.5), crank: 0.17 };
tube(BK.bb, BK.seat, 0.022, mCarbon, bike, 1);
tube(BK.seat.clone().lerp(BK.bb, 0.12), BK.ht, 0.02, mCarbon, bike, 2);
tube(BK.bb, BK.hb, 0.028, mCarbon, bike, 1);
tube(BK.ht, BK.hb, 0.03, mCarbon, bike, 2);
for (const s of [1, -1]) {
  tube(BK.bb.clone().setX(0.03 * s), BK.rear.clone().setX(0.06 * s), 0.012, mCarbon, bike, 3);
  tube(BK.seat.clone().lerp(BK.bb, 0.16).setX(0.02 * s), BK.rear.clone().setX(0.06 * s), 0.011, mCarbon, bike, 3);
  tube(BK.hb.clone().setX(0.04 * s), BK.front.clone().setX(0.055 * s), 0.014, mCarbon, bike, 3);
}
tube(BK.ht, BK.bar.clone().setY(0.88), 0.016, mCarbon, bike, 4);
tube(V(-0.21, 0.9, 0.5), V(0.21, 0.9, 0.5), 0.013, mCarbon, bike, 4);
for (const s of [1, -1]) { tube(V(0.21 * s, 0.9, 0.5), V(0.2 * s, 0.82, 0.6), 0.012, mCarbon, bike, 5); tube(V(0.2 * s, 0.82, 0.6), V(0.2 * s, 0.74, 0.54), 0.012, mCarbon, bike, 5); }
const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.035, 0.27), mCarbon); saddle.position.set(0, 0.925, -0.33); saddle.castShadow = true; bike.add(saddle);
bikeParts.push({ m: saddle, e: null, order: 4 });
const wheels = [];
for (const c of [BK.rear, BK.front]) {
  const w = new THREE.Group(); w.position.copy(c); bike.add(w);
  const tire = new THREE.Mesh(new THREE.TorusGeometry(BK.R, 0.017, 6, 48), mRubber); tire.rotation.y = Math.PI / 2; tire.castShadow = true; w.add(tire);
  const rimM = new THREE.Mesh(new THREE.TorusGeometry(BK.R - 0.04, 0.026, 4, 48), mCarbon); rimM.rotation.y = Math.PI / 2; w.add(rimM);
  const strip = new THREE.Mesh(new THREE.TorusGeometry(BK.R - 0.012, 0.004, 3, 48), mEdge()); strip.rotation.y = Math.PI / 2; w.add(strip);
  const spokes = new THREE.Group(); w.add(spokes);
  for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2; const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.0025, 0.0025, BK.R - 0.05, 3), mSteel); sp.position.set(0, Math.cos(a) * (BK.R - 0.05) / 2, Math.sin(a) * (BK.R - 0.05) / 2); sp.rotation.x = a; spokes.add(sp); }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.1, 10), mSteel); hub.rotation.z = Math.PI / 2; w.add(hub);
  const e = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.TorusGeometry(BK.R, 0.017, 3, 32), 1), new THREE.LineBasicMaterial({ color: C(P.cy).multiplyScalar(3), transparent: true })); e.rotation.y = Math.PI / 2; w.add(e);
  bikeParts.push({ m: w, e, order: 0, wheel: true });
  wheels.push(w);
}
const crankset = new THREE.Group(); crankset.position.copy(BK.bb); bike.add(crankset);
const ring = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.008, 4, 36), mSteel); ring.rotation.y = Math.PI / 2; ring.position.x = 0.05; crankset.add(ring);
const cranks = [];
for (const s of [1, -1]) {
  const arm = new THREE.Group(); arm.position.x = 0.07 * s; crankset.add(arm);
  const a = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.03, BK.crank), mSteel); a.position.z = BK.crank / 2; arm.add(a);
  const pedal = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.018, 0.07), mDark); pedal.position.set(0.04 * s, 0, BK.crank); arm.add(pedal);
  arm.userData.s = s; cranks.push(arm);
}
bikeParts.push({ m: crankset, e: null, order: 3 });

/* ---------- phone with the real app screens ---------- */
const reveal = new THREE.Group(); scene.add(reveal);
const phone = new THREE.Group(); reveal.add(phone);
const phoneBody = new THREE.Mesh(new RoundedBoxGeometry(0.8, 1.66, 0.085, 6, 0.1), new THREE.MeshStandardMaterial({ color: 0x1b2229, roughness: 0.22, metalness: 0.95 }));
phone.add(phoneBody);
const bezel = new THREE.Mesh(new RoundedBoxGeometry(0.77, 1.63, 0.02, 4, 0.085), new THREE.MeshStandardMaterial({ color: 0x020304, roughness: 0.15, metalness: 0.2 })); bezel.position.z = 0.036; phone.add(bezel);
const scrCanvas = document.createElement("canvas"); scrCanvas.width = 780; scrCanvas.height = 1688;
const scrCtx = scrCanvas.getContext("2d");
const scrTex = new THREE.CanvasTexture(scrCanvas); scrTex.colorSpace = THREE.SRGBColorSpace; scrTex.anisotropy = 8;
const scrGeo = new RoundedBoxGeometry(0.72, 1.558, 0.002, 4, 0.07);
{ // planar UVs for the rounded screen
  const p = scrGeo.attributes.position, uv = scrGeo.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 0.72 + 0.5, p.getY(i) / 1.558 + 0.5);
}
const screen = new THREE.Mesh(scrGeo, new THREE.MeshBasicMaterial({ map: scrTex, toneMapped: false })); screen.position.z = 0.047; phone.add(screen);
const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 1.558), new THREE.MeshPhysicalMaterial({ color: 0x000000, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.18, clearcoat: 1, envMapIntensity: 1.2 }));
glass.position.z = 0.049; phone.add(glass);
const island = new THREE.Mesh(new THREE.CircleGeometry(0.0135, 20), new THREE.MeshBasicMaterial({ color: 0x000000 })); island.position.set(0, 0.758, 0.0505); phone.add(island); // Android punch-hole camera, above the app's top bar
for (const [x, y, h] of [[0.405, 0.38, 0.16], [-0.405, 0.42, 0.11], [-0.405, 0.25, 0.11]]) { const b = new THREE.Mesh(new RoundedBoxGeometry(0.014, h, 0.03, 2, 0.006), phoneBody.material); b.position.set(x, y, 0); phone.add(b); }
const screens = {};
await Promise.all(["qg", "progres", "aventure"].map(n => new Promise(res => { const im = new Image(); im.onload = () => { screens[n] = im; res(); }; im.src = `../assets/screens/${n}.webp`; })));

/* ---------- summit ---------- */
const summit = new THREE.Group(); scene.add(summit);
const TIERS = 11, tierH = 0.52;
const tierEdges = [];
for (let i = 0; i < TIERS; i++) {
  const r = 7.2 - i * 0.62;
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.97, r, tierH, 6, 1), new THREE.MeshStandardMaterial({ color: i % 2 ? 0x141a20 : 0x11161b, roughness: 0.55, metalness: 0.55, flatShading: true }));
  m.position.y = tierH * (i + 0.5); m.rotation.y = i * 0.06; m.receiveShadow = m.castShadow = true; summit.add(m);
  const e = new THREE.Mesh(new THREE.TorusGeometry(r * 0.97, 0.018, 3, 6), mEdge()); e.rotation.x = Math.PI / 2; e.rotation.z = i * 0.06 + Math.PI / 6 * 0; e.position.y = tierH * (i + 1) + 0.002;
  // align the hexagonal ring with the prism: CylinderGeometry starts at +z, torus at +x
  e.rotation.z = -(i * 0.06) + Math.PI / 2; e.material.emissiveIntensity = 0; summit.add(e); tierEdges.push(e);
}
const SUMMIT_Y = tierH * TIERS;
const halo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uO: { value: 0 }, uC: { value: C(P.cy) }, uA: { value: C(P.am) } },
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `uniform float uO; uniform vec3 uC; uniform vec3 uA; varying vec2 vUv; void main(){ float r = length(vUv-0.5)*2.0; float g = exp(-r*r*5.0)*0.9 + exp(-r*r*40.0)*1.2; vec3 c = mix(uA*1.2, uC, smoothstep(0.0,0.5,r)); gl_FragColor = vec4(c*g*uO, g*uO); }`,
}));
halo.scale.set(9, 9, 1); halo.position.set(0, SUMMIT_Y + 1.4, -6); summit.add(halo);
for (let i = 0; i < 10; i++) { // monumental pillars around the summit
  const a = (i / 10) * Math.PI * 2 + 0.3, r = 19 + hash(i) * 4, h = 5 + hash(i + 1) * 9;
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.9, h, 0.9), mDark); m.position.set(Math.cos(a) * r, h / 2 - 1, Math.sin(a) * r); m.rotation.y = a; summit.add(m);
}

/* ---------- particles ---------- */
class PSys {
  constructor(cap, additive) {
    this.cap = cap; const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(cap * 3); this.size = new Float32Array(cap); this.col = new Float32Array(cap * 4);
    g.setAttribute("position", new THREE.BufferAttribute(this.pos, 3)); g.setAttribute("size", new THREE.BufferAttribute(this.size, 1)); g.setAttribute("col", new THREE.BufferAttribute(this.col, 4));
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: { uScale: { value: Hh * DPR * 0.5 } },
      vertexShader: `attribute float size; attribute vec4 col; varying vec4 vC; uniform float uScale; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.); gl_Position = projectionMatrix*mv; gl_PointSize = max(1.5, size*uScale/(-mv.z) * projectionMatrix[1][1]); vC = col; }`,
      fragmentShader: additive
        ? `varying vec4 vC; void main(){ float d = length(gl_PointCoord-0.5)*2.0; float a = exp(-d*d*4.0) * step(d,1.0); gl_FragColor = vec4(vC.rgb*vC.a*a, vC.a*a); }`
        : `varying vec4 vC; void main(){ float d = length(gl_PointCoord-0.5)*2.0; float a = smoothstep(1.0,0.0,d); a*=a; gl_FragColor = vec4(vC.rgb, vC.a*a); }`,
    });
    this.points = new THREE.Points(g, this.mat); this.points.frustumCulled = false; scene.add(this.points); this.n = 0;
  }
  begin() { this.n = 0; }
  push(x, y, z, s, c, a) { if (this.n >= this.cap || a <= 0.002) return; const i = this.n++; this.pos.set([x, y, z], i * 3); this.size[i] = s; this.col.set([c.r, c.g, c.b, a], i * 4); }
  end() { const g = this.points.geometry; g.attributes.position.needsUpdate = g.attributes.size.needsUpdate = g.attributes.col.needsUpdate = true; g.setDrawRange(0, this.n); }
}
const glow = new PSys(9000, true), dust = new PSys(3000, false);
glow.points.renderOrder = 5; dust.points.renderOrder = 4;
const COL = { cy: C(P.cy), cy2: C(P.cy2), am: C(P.am), white: C(0xe9ede8), hot: C(0xffffff) };
function burst(ps, t, t0, o) {
  const dt = t - t0; if (dt < 0) return;
  const { n, seed = 1, origin, speed = [1, 3], dir = [0, 1, 0], spread = 1, life = [0.6, 1.4], g = 0, drag = 2, size = [0.02, 0.05], color = COL.cy, alpha = 1, grow = 0, intensity = 1, ring = 0 } = o;
  for (let i = 0; i < n; i++) {
    const h = k => hash(seed * 97.13 + i * 7.31 + k * 1.618);
    const lf = lerp(life[0], life[1], h(1)); if (dt > lf) continue;
    let rx, ry, rz;
    if (ring) { const a = h(2) * Math.PI * 2; rx = Math.cos(a); ry = (h(3) - 0.3) * ring; rz = Math.sin(a); }
    else { const u = h(2) * 2 - 1, th = h(3) * Math.PI * 2, q = Math.sqrt(1 - u * u); rx = q * Math.cos(th); ry = u; rz = q * Math.sin(th); }
    let vx = dir[0] * (1 - spread) + rx * spread, vy = dir[1] * (1 - spread) + ry * spread, vz = dir[2] * (1 - spread) + rz * spread;
    const vl = Math.hypot(vx, vy, vz) || 1, sp = lerp(speed[0], speed[1], h(4));
    vx *= sp / vl; vy *= sp / vl; vz *= sp / vl;
    const f = drag > 0 ? (1 - Math.exp(-drag * dt)) / drag : dt;
    const x = origin[0] + vx * f, y = origin[1] + vy * f + 0.5 * g * dt * dt, z = origin[2] + vz * f;
    const life01 = dt / lf, a = alpha * (1 - life01) ** 1.4 * Math.min(1, dt * 30);
    const c = Array.isArray(color) ? (h(5) < color[2] ? color[0] : color[1]) : color;
    ps.push(x, Math.max(0.01, y), z, lerp(size[0], size[1], h(6)) * (1 + grow * dt), c, a * intensity);
  }
}

/* ---------- shockwaves / pillar ---------- */
const ringMat = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uR: { value: 0 }, uO: { value: 0 }, uC: { value: C(P.cy) }, uW: { value: 0.05 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `uniform float uR; uniform float uO; uniform vec3 uC; uniform float uW; varying vec2 vUv; void main(){ float r = length(vUv-0.5)*2.0; float a = exp(-pow((r-uR)/uW,2.0)) + 0.25*smoothstep(uR,0.0,r)*step(r,uR)*uR; gl_FragColor = vec4(uC*a*uO*2.0, a*uO); }` });
const shock = []; for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), ringMat()); m.rotation.x = -Math.PI / 2; m.renderOrder = 3; scene.add(m); shock.push(m); }
const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 14, 32, 1, true), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uO: { value: 0 }, uC: { value: C(P.cy) } },
  vertexShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ vUv=uv; vec4 mv=modelViewMatrix*vec4(position,1.); vN=normalize(normalMatrix*normal); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }`,
  fragmentShader: `uniform float uO; uniform vec3 uC; varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ float f = pow(abs(dot(vN,vV)),2.0); float a = f*(1.0-vUv.y)*uO; gl_FragColor=vec4(uC*a*2.0,a); }` }));
scene.add(pillar);
function setShock(m, t, t0, dur, rMax, pos, color, w = 0.04) {
  const u = (t - t0) / dur; m.visible = u > 0 && u < 1;
  if (!m.visible) return;
  m.position.set(pos[0], pos[1], pos[2]); m.scale.set(rMax * 2, rMax * 2, 1);
  m.material.uniforms.uR.value = E.outExpo(u); m.material.uniforms.uO.value = (1 - u) ** 1.5 * 0.7; m.material.uniforms.uW.value = w + u * 0.05; m.material.uniforms.uC.value.copy(color);
}

/* ---------- speed streaks ---------- */
const STREAKS = 140;
const streakGeo = new THREE.BufferGeometry(); const streakPos = new Float32Array(STREAKS * 6); const streakCol = new Float32Array(STREAKS * 6);
streakGeo.setAttribute("position", new THREE.BufferAttribute(streakPos, 3)); streakGeo.setAttribute("color", new THREE.BufferAttribute(streakCol, 3));
const streaks = new THREE.LineSegments(streakGeo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
streaks.frustumCulled = false; scene.add(streaks);

/* ---------- post: bloom, then motion-blur accumulation, then grade ---------- */
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(W * DPR, Hh * DPR, { type: THREE.HalfFloatType, samples: 4 }));
composer.renderToScreen = false;
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(W * DPR, Hh * DPR), 0.62, 0.5, 0.88); composer.addPass(bloom);
composer.addPass(new OutputPass());
const accum = new THREE.WebGLRenderTarget(W * DPR, Hh * DPR, { type: THREE.HalfFloatType });
const fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const fsGeo = new THREE.PlaneGeometry(2, 2);
const accMat = new THREE.ShaderMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, uniforms: { tex: { value: null }, w: { value: 1 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`, fragmentShader: `uniform sampler2D tex; uniform float w; varying vec2 vUv; void main(){ gl_FragColor = vec4(texture2D(tex,vUv).rgb*w, 1.0); }` });
const accScene = new THREE.Scene(); accScene.add(new THREE.Mesh(fsGeo, accMat));
const gradeMat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { tex: { value: accum.texture }, uT: { value: 0 }, uCA: { value: 0 }, uVig: { value: 1 }, uFade: { value: 1 }, uGrain: { value: 0.05 }, uRes: { value: new THREE.Vector2(W * DPR, Hh * DPR) } },
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`,
  fragmentShader: `uniform sampler2D tex; uniform float uT; uniform float uCA; uniform float uVig; uniform float uFade; uniform float uGrain; uniform vec2 uRes; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
    void main(){ vec2 d = vUv-0.5; vec2 o = d*uCA*0.012;
      vec3 c = vec3(texture2D(tex, vUv+o).r, texture2D(tex, vUv).g, texture2D(tex, vUv-o).b);
      float v = smoothstep(1.05, 0.25, length(d*vec2(1.0,0.82))); c *= mix(1.0, v, 0.55*uVig);
      float g = h(floor(vUv*uRes) + fract(uT*7.13)*vec2(91.7,37.3)) - 0.5; c += g*uGrain*(0.6+0.4*(1.0-dot(c,vec3(0.33))));
      c = mix(vec3(0.0353,0.047,0.0627), c, uFade);
      gl_FragColor = vec4(c,1.); }` });
const gradeScene = new THREE.Scene(); gradeScene.add(new THREE.Mesh(fsGeo, gradeMat));

/* ---------- DOM ---------- */
const $ = id => document.getElementById(id);
const ui = { hud: $("hud"), lvlnum: $("lvlnum"), lvlbar: $("lvlbar"), chip: $("chip"), chiptx: $("chiptx"), hook: $("hook"), levelup: $("levelup"), reveal: $("reveal"), fine: $("fine"), sig: $("sig"), brand: $("brand"), erc: $("erc"), cta: $("cta"), flash: $("flash"), labels: $("labels") };
const hookWords = [...document.querySelectorAll("#hook .w")], hookPov = document.querySelector("#hook .pov");
const luWords = [...document.querySelectorAll("#levelup .big span")], luSub = document.querySelector("#levelup .sub");
const revL = [...document.querySelectorAll("#reveal .l")];
const ercW = [...document.querySelectorAll("#erc .w")], ctaA = document.querySelector("#cta .a"), ctaB = document.querySelector("#cta .b");
function mkLabel(html, cls) { const d = document.createElement("div"); d.className = `abs ${cls}`; d.innerHTML = html; ui.labels.appendChild(d); return d; }
const labels = {
  xp1: mkLabel(`<span class="v fig">+120</span><span class="u">XP</span>`, "xp"),
  xp2: mkLabel(`<span class="v fig">+240</span><span class="u">XP</span>`, "xp"),
  xp3: mkLabel(`<span class="v fig">+410</span><span class="u">XP</span>`, "xp"),
  km: mkLabel(`<span class="k">Distance</span><div class="rule"></div><span class="v fig">5,02</span><span class="u">km</span>`, "data"),
  pace: mkLabel(`<span class="k">Allure</span><div class="rule"></div><span class="v fig">4'51"</span><span class="u">/km</span>`, "data"),
  hr: mkLabel(`<span class="k">Dénivelé</span><div class="rule"></div><span class="v fig">+86</span><span class="u">m</span>`, "data"),
  spd: mkLabel(`<span class="k">Vitesse</span><div class="rule"></div><span class="v fig">38,6</span><span class="u">km/h</span>`, "data"),
  pwr: mkLabel(`<span class="k">Distance</span><div class="rule"></div><span class="v fig">42,0</span><span class="u">km</span>`, "data"),
  set: mkLabel(`<span class="k">Soulevé de terre</span><div class="rule"></div><span class="v fig">140</span><span class="u">kg</span>`, "data"),
};
const chips = [
  ...["Musculation", "Course à pied", "Vélo"].map((s, i) => mkLabel(`<span class="v fig">+${[120, 240, 410][i]}</span><span class="u">XP</span><span class="u" style="color:#AEB7BD;font-weight:600;font-stretch:100%;font-size:15px;margin-left:8px">${s}</span>`, "xp")),
];
function place(el, worldPos, { o = 1, sc = 1, dx = 0, dy = 0, minScale = 0.45, maxScale = 1.4, ref = 4 } = {}) {
  if (o <= 0.001) { el.style.opacity = 0; return; }
  const p = worldPos.clone().project(camera);
  if (p.z > 1) { el.style.opacity = 0; return; }
  const dist = worldPos.distanceTo(camera.position);
  const s = clamp(ref / dist, minScale, maxScale) * sc;
  // keep every label inside the safe area of TikTok / Reels (top bar, right rail, caption)
  const w = el.offsetWidth * s, h = el.offsetHeight * s;
  const x = clamp((p.x * 0.5 + 0.5) * W + dx, 22, W - 78 - w), y = clamp((-p.y * 0.5 + 0.5) * Hh + dy - h / 2, 160, 740 - h);
  el.style.opacity = o; el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${s.toFixed(3)})`;
}
const setO = (el, o) => { el.style.opacity = o <= 0.001 ? 0 : o.toFixed(3); };
const tr = (el, x, y, s = 1, extra = "") => { el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${s.toFixed(3)}) ${extra}`; };
// a word that slams in: big → settled, with a short blur
function slam(el, t, t0, { from = 1.6, dur = 0.22, out = 1e9, outDur = 0.2, dy = 0, blur = 6 } = {}) {
  const u = inv(t0, t0 + dur, t), v = inv(out, out + outDur, t);
  if (t < t0 || v >= 1) { el.style.opacity = 0; return; }
  const s = lerp(from, 1, E.outCub(u)) * lerp(1, 0.92, v);
  el.style.opacity = (Math.min(1, u * 3) * (1 - v)).toFixed(3);
  el.style.transform = `translateY(${(dy * (1 - E.outCub(u)) - 26 * E.inCub(v)).toFixed(1)}px) scale(${s.toFixed(3)})`;
  el.style.filter = (1 - u) * blur + v * 8 > 0.2 ? `blur(${((1 - u) * blur + v * 8).toFixed(2)}px)` : "none";
}

/* ---------- the film ---------- */
// world scroll: the hero stays near the origin, the world slides under him
const RUN_V = 7.0, BIKE_V = 13.0, RUN0 = 5.15;
function scrollAt(t) { // integral of speed
  const a1 = RUN0, a2 = RUN0 + 0.75; // accelerate to run speed
  const b1 = H3 - 0.55, b2 = H3 + 0.25; // accelerate to bike speed
  let s = 0;
  const seg = (t0, t1, v0, v1, tt) => { const u = clamp((tt - t0) / (t1 - t0)); const T = (t1 - t0) * u; return v0 * T + (v1 - v0) * (t1 - t0) * (u * u * u * (1 - u / 2) * 0 + (u * u) / 2); };
  if (t > a1) s += seg(a1, a2, 0, RUN_V, t);
  if (t > a2) s += RUN_V * (Math.min(t, b1) - a2);
  if (t > b1) s += seg(b1, b2, RUN_V, BIKE_V, t);
  if (t > b2) s += BIKE_V * (t - b2);
  return s;
}
const stageAt = t => (t < H1 + 0.9 ? 0 : t < H2 ? 1 : t < H3 ? 2 : 3);
function gearAt(t) { // 0..1 forge progress of each gear set
  return { g1: inv(H1 + 0.95, H1 + 1.45, t), g2: inv(H2 + 0.02, H2 + 0.5, t), g3: inv(H3 + 0.02, H3 + 0.5, t) };
}
const heroScale = t => lerp(1, 1.08, E.outBack(inv(H2, H2 + 0.45, t))) * lerp(1, 1.13, E.outBack(inv(H3, H3 + 0.5, t)));

function applyGear(t) {
  const g = gearAt(t);
  for (const [k, list] of Object.entries(hero.gear)) {
    for (const m of list) {
      const u = clamp((g[k] - m.userData.delay) / 0.55);
      m.visible = u > 0;
      const s = E.outBackS(u);
      m.scale.copy(m.userData.base).multiplyScalar(lerp(0.55, 1, s));
      const flash = (1 - u) * 2.5;
      m.traverse(o => { if (o.material && o.material.emissive && !o.userData.keep) { if (o.userData.e0 === undefined) o.userData.e0 = o.material.emissiveIntensity; o.material.emissiveIntensity = o.userData.e0 + flash * (u > 0 && u < 1 ? 1 : 0); } });
    }
  }
  // body material turns to forged dark metal with the second step
  const m2 = E.inOutCub(inv(H2, H2 + 0.5, t)), m3 = E.inOutCub(inv(H3, H3 + 0.5, t));
  mBody.color.setRGB(...[0x3a, 0x43, 0x4d].map((v, i) => lerp(v / 255, [0x1c, 0x23, 0x2b][i] / 255, m2))).convertSRGBToLinear();
  mBody.metalness = lerp(0.25, 0.75, m2); mBody.roughness = lerp(0.6, 0.36, m2);
  mVisor.emissiveIntensity = 0.7 + m2 * 0.5 + m3 * 0.7;
  for (const list of [hero.gear.g3]) for (const m of list) m.traverse(o => { if (o.material && o.material.emissive && o.material.emissive.getHex() === C(P.am).getHex()) o.material.emissiveIntensity = (1.0 + 2.0 * Math.exp(-Math.max(0, t - H3) * 3)) * clamp(g.g3 * 1.5) * (t > LOGO ? lerp(1, 0.55, ss(LOGO, LOGO + 0.6, t)) : 1); });
  hero.cape.material.emissiveIntensity = 0;
}

function capeWave(t, speed) {
  const p = hero.cape.geometry.attributes.position, b = hero.capeBase;
  for (let i = 0; i < p.count; i++) {
    const x = b[i * 3], y = b[i * 3 + 1];
    const d = -y; // 0 at shoulders → 0.9 at hem
    const wave = Math.sin(t * 9 + d * 7 + x * 3) * 0.05 * d + Math.sin(t * 5.3 + x * 6) * 0.02 * d;
    p.setXYZ(i, x * (1 + d * 0.25), y * (1 - speed * 0.25), -d * d * speed * 0.55 - d * 0.05 + wave * (0.5 + speed));
  }
  p.needsUpdate = true; hero.cape.geometry.computeVertexNormals();
}

/* pose helpers */
function resetPose() {
  for (const o of [hero.hips, hero.spine, hero.chest, hero.neck, hero.head]) o.rotation.set(0, 0, 0);
  for (const S of Object.values(hero.sides)) for (const o of [S.shoulder, S.uarm, S.elbow, S.hand, S.hip, S.thigh, S.knee, S.ankle]) o.rotation.set(0, 0, 0), o.quaternion.identity();
}
function lookAtCam(amount) { // the head turns toward the lens
  const hp = worldOf(hero.neck); const to = camera.position.clone().sub(hp); const parentQ = new THREE.Quaternion(); hero.neck.getWorldQuaternion(parentQ);
  to.applyQuaternion(parentQ.invert()).normalize();
  hero.head.rotation.y += Math.atan2(to.x, to.z) * amount; hero.head.rotation.x += -Math.asin(clamp(to.y, -1, 1)) * amount * 0.6;
}

function gymPose(t) {
  const r = hero.root; r.position.set(0, 0, 0); r.rotation.set(0, 0, 0);
  const { L: SL, R: SR } = hero.sides;
  // hips (y, z) and torso pitch through the hook and the lift
  const hipY = kf([[0, 0.985], [0.9, 0.975], [1.9, 0.54, "inOutCub"], [2.6, 0.56], [H1 - 0.06, 0.53, "inOutSine"], [H1 + 0.38, 0.995, "outCub"], [H1 + 0.5, 0.985, "outQuad"], [H1 + 1.5, 0.985], [H1 + 1.95, 0.8, "inOutCub"], [RUN0, 0.74, "inOutSine"]])(t);
  const hipZ = kf([[0, 0], [0.9, 0], [1.9, -0.25], [2.6, -0.24], [H1, -0.24], [H1 + 0.38, -0.02, "outCub"], [H1 + 1.5, -0.02], [H1 + 1.95, -0.12], [RUN0, -0.1]])(t);
  const pitch = kf([[0, 0.12], [0.5, 0.18], [0.9, 0.0], [1.9, 1.0], [2.6, 0.93], [H1, 0.94], [H1 + 0.38, -0.12, "outCub"], [H1 + 0.6, -0.04, "inOutSine"], [H1 + 1.5, -0.04], [H1 + 1.95, 0.55], [RUN0, 0.62]])(t);
  const breathe = Math.sin(t * 5.2) * 0.012 * (1 - inv(H1 + 1.5, H1 + 1.9, t));
  const shakeT = t > H1 - 0.3 && t < H1 + 0.05 ? noise1(t * 60, 3) * 0.006 : 0;
  hero.hips.position.set(0, hipY + breathe * 0.3, hipZ + shakeT);
  hero.spine.rotation.x = pitch * 0.55; hero.chest.rotation.x = pitch * 0.45 - breathe;
  hero.chest.scale.setScalar(1 + breathe * 0.6);
  // head: down to the hands, then up to the lens; exhale (« HUSS ») snaps it back at the lift
  hero.neck.rotation.x = kf([[0, 0.55], [0.45, 0.5], [0.85, -0.1, "outCub"], [1.9, -0.55], [H1, -0.7], [H1 + 0.18, -0.25, "outCub"], [H1 + 0.5, -0.05], [H1 + 1.5, 0], [H1 + 1.95, -0.3]])(t);
  hero.root.updateMatrixWorld(true);
  if (t < 1.05) lookAtCam(ss(0.5, 0.85, t) * (1 - ss(0.95, 1.05, t)) * 0.8);
  // feet planted
  for (const [S, s] of [[SL, 1], [SR, -1]]) {
    const ax = 0.13 * s + (t > H1 + 1.6 ? ss(H1 + 1.6, RUN0, t) * 0.0 : 0);
    const az = t > H1 + 1.6 ? lerp(0, s > 0 ? 0.12 : -0.22, ss(H1 + 1.6, RUN0, t)) : 0;
    legIK(S, V(ax, L.ankle, az), V(ax * 1.6, 0.6, 1.5));
  }
  // bar: on the floor until the pull, then held at the end of straight arms
  hero.root.updateMatrixWorld(true);
  const shL = worldOf(SL.shoulder), shR = worldOf(SR.shoulder);
  const sh = shL.clone().add(shR).multiplyScalar(0.5);
  const barZ = 0.07;
  const armLen = L.uarm + L.farm + 0.04;
  const hang = sh.y - Math.sqrt(Math.max(0, armLen * armLen - (barZ - sh.z) ** 2));
  let barY = 0.225;
  if (t >= H1) barY = Math.max(0.225, hang);
  if (t >= H1 + 1.1) barY = lerp(barY, 0.225, 0); // stays held while it turns to light
  barbell.position.set(0, barY, barZ);
  barbell.visible = t < H1 + 1.5;
  // hands
  const grip = 0.24;
  const clapX = kf([[0, 0.3], [0.15, 0.03, "inQuad"], [0.22, 0.03], [0.5, 0.16, "outCub"], [0.75, 0.12], [1.0, 0.26]])(t);
  const handsUp = [clapX, kf([[0, 1.18], [0.15, 1.24], [0.5, 1.2], [1.0, 0.86]])(t), kf([[0, 0.3], [0.15, 0.32], [0.5, 0.28], [1.0, 0.08]])(t)];
  const toBar = ss(1.0, 1.85, t), off = ss(H1 + 1.15, H1 + 1.5, t);
  for (const [S, s] of [[SL, 1], [SR, -1]]) {
    const free = V(handsUp[0] * s, handsUp[1], handsUp[2]);
    const onBar = V(grip * s, barY, barZ);
    const rest = V(0.27 * s, kf([[H1 + 1.3, 1.0], [H1 + 1.95, 1.1], [RUN0, 1.05]])(t), kf([[H1 + 1.3, 0.05], [H1 + 1.95, s > 0 ? -0.1 : 0.25]])(t));
    let target = free.lerp(onBar, toBar);
    if (off > 0) target = onBar.lerp(rest, E.inOutCub(off));
    armIK(S, target, V(0.9 * s, 1.0, -1.2));
    S.hand.rotation.x = 0;
  }
}

function runPhase(t) { return (t - H2) * 1.62 + 0.25; } // right foot strikes exactly at H2
function runPose(t, blend = 1) {
  const r = hero.root; r.position.set(0, 0, 0);
  const ph = runPhase(t) * Math.PI * 2;
  const { L: SL, R: SR } = hero.sides;
  const accel = ss(RUN0, RUN0 + 0.6, t);
  const bob = Math.abs(Math.cos(ph)) * 0.07;
  hero.hips.position.set(0, 0.9 + bob * 0.8 - 0.02 * accel, 0);
  hero.hips.rotation.y = Math.sin(ph) * 0.18;
  hero.spine.rotation.x = 0.16 + 0.12 * (1 - accel); hero.chest.rotation.x = 0.08; hero.chest.rotation.y = -Math.sin(ph) * 0.32;
  hero.neck.rotation.x = -0.18;
  for (const [S, s] of [[SR, 1], [SL, -1]]) {
    const p = ph + (s > 0 ? 0 : Math.PI);
    // hip angle: forward when sin(p) > 0; knee folds high during the swing
    const hipA = -0.75 * Math.sin(p) - 0.12;
    const swing = Math.max(0, Math.sin(p + 0.9));
    const knee = 0.18 + 1.75 * swing ** 1.6 + 0.25 * Math.max(0, -Math.sin(p));
    S.thigh.quaternion.identity(); S.thigh.rotation.set(hipA, 0, 0.04 * s);
    S.knee.rotation.set(knee, 0, 0);
    S.ankle.rotation.set(-0.3 * swing + 0.25 * Math.max(0, Math.cos(p)) * 0, 0, 0);
    // arms opposite to legs
    const armA = 0.85 * Math.sin(p);
    S.uarm.quaternion.identity(); S.uarm.rotation.set(-armA * (s > 0 ? -1 : -1) * -1, 0, -0.12 * (s > 0 ? -1 : 1));
    S.uarm.rotation.x = armA; // opposite side swings opposite
    S.elbow.rotation.set(-1.45 - 0.3 * Math.max(0, -Math.sin(p)), 0, 0);
  }
}

function bikePose(t) {
  const sc = heroScale(t);
  const r = hero.root; r.position.set(0, 0, 0);
  bike.scale.setScalar(sc); bike.position.set(0, 0, 0);
  const cad = (t - H3) * 1.9 * Math.PI * 2 + 0.6; // crank angle
  crankset.rotation.x = cad;
  for (const w of wheels) w.rotation.x = scrollAt(t) / BK.R;
  const sway = Math.sin(cad) * 0.05 * ss(H3, H3 + 0.4, t);
  bike.rotation.z = sway * 0.4;
  // hips on the saddle (world = bike local * scale)
  const saddleW = V(0, BK.seat.y + 0.075, BK.seat.z + 0.03).multiplyScalar(sc);
  hero.hips.position.set(0, saddleW.y / sc - 0.0, saddleW.z / sc + 0.03);
  hero.root.scale.setScalar(sc);
  hero.root.rotation.z = sway * 0.4;
  hero.spine.rotation.x = 0.78 + Math.sin(cad * 2) * 0.02; hero.chest.rotation.x = 0.28; hero.chest.rotation.y = Math.sin(cad) * 0.06;
  hero.neck.rotation.x = -0.85;
  hero.root.updateMatrixWorld(true);
  const { L: SL, R: SR } = hero.sides;
  for (const [S, s] of [[SL, 1], [SR, -1]]) {
    const a = cad + (s > 0 ? 0 : Math.PI);
    const pedal = V(0.09 * s, BK.bb.y + Math.sin(a) * -BK.crank, BK.bb.z + Math.cos(a) * BK.crank).multiplyScalar(sc).applyEuler(bike.rotation);
    legIK(S, pedal.clone().add(V(0, 0.07 * sc, -0.02)), V(0.15 * s, 1.6, 2.5));
    S.ankle.rotation.set(0.1 + Math.sin(a) * 0.25, 0, 0);
    const hood = V(0.2 * s, 0.86, 0.56).multiplyScalar(sc).applyEuler(bike.rotation);
    armIK(S, hood, V(0.6 * s, 0.8, -0.4));
  }
}

function jumpPose(t) {
  // run → leap (tuck) → land on the saddle exactly at H3
  const u = inv(H3 - 0.62, H3, t);
  const y = Math.sin(Math.PI * Math.min(1, u * 1.08)) * 0.42;
  runPose(t);
  const k = ss(0, 0.35, u) * (1 - ss(0.75, 1, u));
  hero.root.position.y = y;
  for (const S of Object.values(hero.sides)) {
    S.thigh.rotation.x = lerp(S.thigh.rotation.x, -1.3, k);
    S.knee.rotation.x = lerp(S.knee.rotation.x, 1.9, k);
    S.uarm.rotation.x = lerp(S.uarm.rotation.x, -0.6, k);
    S.uarm.rotation.z = lerp(S.uarm.rotation.z, 0, k);
  }
  hero.spine.rotation.x = lerp(hero.spine.rotation.x, 0.45, k);
}

function summitPose(t) {
  const sc = heroScale(t);
  hero.root.scale.setScalar(sc);
  hero.root.position.set(0, SUMMIT_Y, 0); hero.root.rotation.set(0, 0, 0);
  const { L: SL, R: SR } = hero.sides;
  const raise = E.outBack(inv(SIG - 0.05, SIG + 0.35, t));
  const breath = Math.sin(t * 2.4) * 0.008;
  hero.hips.position.set(0, 0.95 - 0.04 * raise + breath, 0);
  hero.spine.rotation.x = -0.05; hero.chest.rotation.x = -0.08 - breath;
  hero.neck.rotation.x = lerp(-0.05, -0.35, raise);
  hero.root.updateMatrixWorld(true);
  for (const [S, s] of [[SL, 1], [SR, -1]]) legIK(S, V(0.22 * s * sc, SUMMIT_Y + L.ankle * sc, (s > 0 ? 0.05 : -0.08) * sc), V(0.5 * s, SUMMIT_Y + 1, 3));
  // left fist rises to the sky at the signature beat, right hand by the hip
  armIK(SL, V(lerp(0.32, 0.26, raise) * sc, SUMMIT_Y + lerp(0.95, 2.02, raise) * sc, lerp(0.08, 0.05, raise) * sc), V(1.5, SUMMIT_Y + 0.8, -1));
  armIK(SR, V(-0.3 * sc, SUMMIT_Y + 0.92 * sc, 0.06 * sc), V(-1, SUMMIT_Y + 1.2, -1.5));
}

/* camera rig: [position, target, fov] keyed in hero space */
const camKeys = kf([
  [0.0, [0.45, 1.45, 1.75, 0.0, 1.82, 0.1, 46]],
  [0.85, [0.6, 1.3, 2.3, 0.0, 1.66, 0.05, 44], "inOutSine"],
  [1.9, [1.9, 0.85, 3.3, 0.0, 1.22, 0.0, 44], "inOutCub"],
  [H1 - 0.02, [1.6, 0.72, 2.85, 0.0, 1.0, 0.0, 43], "inOutSine"],
  [H1 + 0.25, [1.5, 0.8, 2.95, 0.0, 1.1, 0.0, 40], "outCub"],
]);
function orbit(t, t0, t1, a0, a1, r0, r1, y0, y1, ty, fov, ease = "inOutCub") {
  const u = E[ease](inv(t0, t1, t)); const a = lerp(a0, a1, u), r = lerp(r0, r1, u);
  return [Math.sin(a) * r, lerp(y0, y1, u), Math.cos(a) * r, 0, ty, 0, fov];
}
const polarKeys = kf([
  [H1 + 0.25, [0.62, 3.9, 0.8, 1.12, 42, 0]],
  [H1 + 0.75, [-0.35, 3.8, 1.0, 1.15, 40, 0], "outCub"],      // the fast orbit as the bar locks out
  [H1 + 1.6, [-0.12, 3.7, 1.1, 1.2, 40, 0], "inOutSine"],    // the gear forms, seen from the front
  [RUN0 + 0.05, [-1.35, 4.2, 0.75, 1.0, 42, 0.2], "inOutCub"], // to his left side as he drops into the start
  [H2, [-1.0, 4.6, 0.6, 1.0, 42, 0.8], "inOutSine"],          // tracking the sprint, low
  [H2 + 1.4, [-1.85, 5.0, 1.0, 1.1, 42, 0], "inOutSine"],
  [H3 - 0.62, [0.35, 5.0, 0.5, 1.1, 42, 0.3], "inOutCub"],    // sweeps in front of him, low
  [H3 + 0.3, [0.6, 5.4, 0.8, 1.75, 44, 0.2], "inOutSine"],
  [REV - 0.8, [-0.75, 5.0, 0.55, 1.9, 42, 0.2], "inOutSine"],
]);
function cameraAt(t) {
  let c;
  if (t < H1 + 0.25) c = camKeys(t);
  else if (t < REV - 0.8) {
    // one continuous rig around the hero, in polar coordinates (angle, radius, height, target height, fov, target z)
    const p = polarKeys(t);
    c = [Math.sin(p[0]) * p[1], p[2], Math.cos(p[0]) * p[1], 0, p[3], p[5], p[4]];
  }
  else if (t < REV) { const u = E.inExpo(inv(REV - 0.8, REV, t)); const p = polarKeys(REV - 0.8); c = [lerp(Math.sin(p[0]) * p[1], -0.4, u), lerp(p[2], 1.7, u), lerp(Math.cos(p[0]) * p[1], 9, u), 0, lerp(p[3], 1.6, u), lerp(p[5], 16, u), lerp(p[4], 55, u)]; }
  else if (t < SIG - 0.5) { // reveal space, phone at (0, 1.6, 0)
    const u = E.outExpo(inv(REV, REV + 1.0, t)), w = inv(REV + 1, SIG - 0.5, t);
    c = [lerp(0.6, 0.2, u) + Math.sin(w * 2.2) * 0.06, lerp(1.9, 1.76, u), lerp(-0.4, 3.82, u) - w * 0.25, 0, 1.71, lerp(-6, 0, u), lerp(60, 37, u)];
  } else { // summit: vertical whip up, then a slow push on the hero
    const w = inv(SIG - 0.5, SIG + 0.15, t), u = E.outCub(inv(SIG - 0.15, SIG + 1.6, t)), v = E.inOutSine(inv(SIG + 1.6, DUR, t));
    const top = SUMMIT_Y;
    const wide = E.inOutCub(inv(LOGO - 0.15, LOGO + 0.75, t)), push = E.inOutSine(inv(LOGO + 0.75, DUR, t));
    c = [lerp(1.6, 1.0, u), lerp(top - 6.5, top - 2.4, u), lerp(14, 9.8, u), 0, lerp(top + 2.8, top + 1.5, u), 0, lerp(44, 40, u)];
    c = [lerp(c[0], 0.7, wide), lerp(c[1], top - 1.2, wide) + push * 0.25, lerp(c[2], 14.5, wide) - push * 0.9, 0, lerp(c[4], top + 1.45, wide), 0, lerp(c[6], 40, wide)];
    void v;
    if (w < 1) { c[4] += (1 - E.outCub(w)) * 6; }
  }
  return c;
}
function shakeAt(t) {
  let a = 0;
  for (const [t0, amp, d] of [[0.15, 0.25, 0.25], [H1, 1.0, 0.5], [H2, 0.8, 0.45], [H3, 1.2, 0.6], [SIG, 0.6, 0.5], [FIN, 0.7, 0.4]]) if (t >= t0) a += amp * Math.exp(-(t - t0) / d * 3) * (t - t0 < d * 3 ? 1 : 0);
  return a;
}

/* visibility & lighting per act */
function env(t) {
  const inGym = t < H2 + 0.1, inWorld = t > RUN0 - 0.1 && t < REV, inBike = t > H3 - 0.75 && t < REV, inRev = t >= REV && t < SIG - 0.15, inSum = t >= SIG - 0.5;
  gym.visible = inGym; world.visible = inWorld; bike.visible = inBike; reveal.visible = inRev; summit.visible = inSum;
  hero.root.visible = t < REV || t >= SIG - 0.5;
  // world scroll
  const s = scrollAt(t);
  gym.position.z = -s; world.position.z = -s;
  WIPE.r.value = t < RUN0 + 0.2 ? -1 : lerp(0.01, 26, E.inCub(inv(RUN0 + 0.2, H2 + 0.05, t)));
  const xOff = t > RUN0 ? pathX(s) * ss(RUN0, H2, t) : 0;
  world.position.x = -xOff; gym.position.x = 0;
  gpsMat.uniforms.uHead.value = s; gpsMat.uniforms.uOn.value = ss(RUN0 + 0.2, H2 - 0.05, t) * (1 - ss(REV - 0.3, REV, t)) + (t >= H2 && t < H2 + 0.3 ? 1.5 * (1 - inv(H2, H2 + 0.3, t)) : 0);
  gpsMat.uniforms.uAhead.value = lerp(0, 40, ss(RUN0 + 0.3, H2, t));
  terrMat.uniforms.uOn.value = ss(H2 - 0.3, H2 + 0.3, t);
  scene.fog.color.setHex(P.bg);
  scene.fog.density = t < RUN0 ? 0.075 : t < REV ? lerp(0.075, 0.03, ss(RUN0, H2, t)) : t < SIG - 0.5 ? 0.08 : lerp(0.035, 0.055, ss(LOGO, LOGO + 0.8, t));
  // lights
  const gymL = 1 - ss(RUN0 + 0.2, H2, t);
  key.intensity = (t < REV ? lerp(30, 170, ss(0, 0.12, t)) * gymL + 34 * (1 - gymL) : t < SIG - 0.5 ? 60 : lerp(120, 25, ss(LOGO, LOGO + 0.6, t)));
  key.position.set(0.8, 6.2, 1.6); key.target.position.set(0, 0.8, 0);
  if (t >= SIG - 0.5) { key.position.set(2.5, SUMMIT_Y + 6, 4); key.target.position.set(0, SUMMIT_Y + 1, 0); }
  if (t > RUN0 && t < REV) { key.position.set(2, 7, 4); key.target.position.set(0, 0.8, 0); }
  coneMat.uniforms.uO.value = 0.12 * ss(0, 0.12, t) * gymL;
  rim.intensity = t < SIG - 0.5 ? lerp(0.35, 0.9, ss(RUN0, H2, t)) + 0.6 * ss(H2, H3, t) : lerp(2.2, 3.4, ss(LOGO, LOGO + 0.6, t));
  rim.position.set(-3, 3, -4); rim.target.position.set(0, 1, 0);
  if (t >= SIG - 0.5) { rim.position.set(-2, SUMMIT_Y + 4, -6); rim.target.position.set(0, SUMMIT_Y + 1, 0); }
  rim2.intensity = t < SIG - 0.5 ? lerp(2.4, 3.4, ss(RUN0, H2, t)) : lerp(2.4, 1.2, ss(LOGO, LOGO + 0.6, t));
  hemi.intensity = t < SIG - 0.5 ? lerp(0.15, 0.6, ss(RUN0, H2, t)) : lerp(0.45, 0.1, ss(LOGO, LOGO + 0.8, t));
  scene.environmentIntensity = t < SIG - 0.5 ? 0.18 : lerp(0.2, 0.08, ss(LOGO, LOGO + 0.8, t));
  // impact light pops
  const pop = (t0, d) => (t >= t0 ? Math.exp(-(t - t0) / d) : 0);
  cyanPop.intensity = 14 * pop(H1, 0.25) + 14 * pop(H2, 0.25) + 22 * pop(H3, 0.35) + 8 * pop(H1 + 0.95, 0.3);
  cyanPop.position.set(0, t < H2 ? 0.4 : 1, 0.6);
  amberLight.intensity = 22 * pop(H3, 0.5) + (t > H3 && t < REV ? 6 : 0) + (t >= SIG - 0.5 ? 20 * ss(SIG - 0.2, SIG + 0.3, t) * (1 - ss(LOGO, LOGO + 1, t) * 0.6) : 0);
  amberLight.position.set(0, t >= SIG - 0.5 ? SUMMIT_Y + 2.5 : 1.4, t >= SIG - 0.5 ? -1.2 : 0.4);
  // summit ascension lines light up tier by tier
  tierEdges.forEach((e, i) => { e.material.emissiveIntensity = 1.3 * ss(SIG - 0.45 + i * 0.05, SIG - 0.25 + i * 0.05, t) * (1 - 0.65 * ss(LOGO, LOGO + 0.6, t)); });
  halo.material.uniforms.uO.value = ss(SIG - 0.3, SIG + 0.4, t) * lerp(1, 0.55, ss(LOGO, LOGO + 0.8, t));
  // bike build
  const bb = inv(H3 - 0.6, H3 - 0.12, t), solid = ss(H3 - 0.3, H3, t);
  for (const p of bikeParts) {
    const u = clamp(bb * 1.6 - p.order * 0.12);
    if (p.e) { p.e.visible = u > 0; p.e.material.opacity = u * (1 - solid * 0.85); }
    p.m.visible = solid > 0.01 || false;
    p.m.traverse(o => { if (o.material && o.material !== mEdge && o.material.transparent !== undefined && o.isMesh) { o.material.transparent = solid < 1; o.material.opacity = solid; } });
  }
  return { s };
}

/* particles per frame */
function particles(t) {
  glow.begin(); dust.begin();
  const hs = heroScale(t);
  // ambient dust in the light cone
  if (t < RUN0 + 1.2) {
    for (let i = 0; i < 260; i++) { const x = (hash(i) - 0.5) * 3.4 + 0.3, y = hash(i + 0.5) * 3.8, z = (hash(i + 0.25) - 0.5) * 3 + 0.5 - scrollAt(t);
      const k = 1 - Math.min(1, Math.hypot(x - 0.3, z + scrollAt(t) - 0.5) / (0.4 + y * 0.45));
      dust.push(x + Math.sin(t * 0.7 + i) * 0.05, y + Math.sin(t * 0.4 + i * 3) * 0.06, z, 0.006, COL.white, 0.55 * k * ss(0, 0.2, t)); }
  }
  // chalk clap
  burst(dust, t, 0.15, { n: 260, seed: 3, origin: [0, 1.24, 0.32], speed: [0.3, 1.8], spread: 1, life: [1.0, 2.4], g: -0.05, drag: 3.0, size: [0.012, 0.035], grow: 1.2, color: COL.white, alpha: 0.32 });
  burst(dust, t, 0.15, { n: 90, seed: 4, origin: [0, 1.24, 0.32], speed: [1.5, 3.6], dir: [0, 0.2, 1], spread: 0.85, life: [0.4, 0.9], drag: 5, size: [0.004, 0.01], color: COL.white, alpha: 0.85 });
  // H1: floor dust under the plates + cyan shock sparks
  for (const s of [1, -1]) burst(dust, t, H1, { n: 70, seed: 10 + s, origin: [0.74 * s, 0.05, 0.07], speed: [0.6, 2.2], dir: [s * 0.6, 0.3, 0], spread: 0.9, life: [0.6, 1.6], g: -0.2, drag: 3, size: [0.03, 0.08], grow: 1.2, color: COL.white, alpha: 0.35 });
  burst(glow, t, H1, { n: 160, seed: 12, origin: [0, 0.06, 0.05], speed: [2, 5.5], dir: [0, 0.15, 0], spread: 1, ring: 0.25, life: [0.3, 0.9], g: -2, drag: 2.5, size: [0.012, 0.03], color: [COL.cy, COL.cy2, 0.6], intensity: 2.5 });
  // the barbell turns into light that streams into the forearms
  if (t > H1 + 0.6 && t < H1 + 1.9) {
    const u = inv(H1 + 0.7, H1 + 1.45, t);
    const handL = worldOf(hero.sides.L.elbow), handR = worldOf(hero.sides.R.elbow), shR = worldOf(hero.sides.R.shoulder);
    for (let i = 0; i < 700; i++) {
      const px = (hash(i) - 0.5) * 2.0, py = barbell.position.y + (hash(i + 0.1) - 0.5) * 0.45 * ss(0.62, 0.9, Math.abs(px)) + (hash(i + 0.2) - 0.5) * 0.03, pz = barbell.position.z + (hash(i + 0.3) - 0.5) * 0.45 * ss(0.62, 0.9, Math.abs(px));
      const start = Math.abs(px) > 0.55 ? (1 - (Math.abs(px) - 0.55) / 0.5) * 0.35 : 0.35 + (0.55 - Math.abs(px)) * 0.3; // plates first, from the outside in
      const k = E.inOutCub(clamp((u - start * 0.9) / 0.5));
      if (k <= 0) continue;
      const dest = i % 3 === 0 ? shR : px > 0 ? handL : handR;
      const mid = V(lerp(px, dest.x, 0.5), lerp(py, dest.y, 0.5) + 0.35 + hash(i + 0.4) * 0.3, lerp(pz, dest.z, 0.5) + 0.2);
      const a = V(px, py, pz), b = mid, c = dest.clone().add(V((hash(i + 0.6) - 0.5) * 0.05, -0.1, (hash(i + 0.7) - 0.5) * 0.05));
      const q = a.clone().multiplyScalar((1 - k) ** 2).add(b.clone().multiplyScalar(2 * (1 - k) * k)).add(c.clone().multiplyScalar(k * k));
      glow.push(q.x, q.y, q.z, lerp(0.02, 0.012, k), hash(i + 0.9) < 0.75 ? COL.cy : COL.cy2, 2.2 * (k < 0.97 ? 1 : (1 - k) * 30));
    }
  }
  // bar pieces fade out as the light leaves them
  { const u = inv(H1 + 0.7, H1 + 1.45, t);
    for (const p of barPieces) { const x = Math.abs(p.position.x); const start = x > 0.55 ? (1 - (x - 0.55) / 0.5) * 0.35 : 0.35 + (0.55 - x) * 0.3; const k = clamp((u - start * 0.9) / 0.25); p.visible = k < 1; p.scale.setScalar(1 - k * 0.6); if (p.userData.rim) p.userData.rim.material.emissiveIntensity = 3 * Math.sin(Math.PI * Math.min(1, k * 1.5)); } }
  // forge sparks on each gear step
  const sparkAt = (t0, obj, seed, n = 60) => { if (t >= t0 && t < t0 + 1.2) { const p = worldOf(obj); burst(glow, t, t0, { n, seed, origin: [p.x, p.y, p.z], speed: [0.8, 2.8], life: [0.25, 0.7], g: -3, drag: 2, size: [0.008, 0.02], color: [COL.cy2, COL.hot, 0.7], intensity: 3 }); } };
  sparkAt(H1 + 0.95, hero.sides.L.elbow, 20); sparkAt(H1 + 1.0, hero.sides.R.elbow, 21); sparkAt(H1 + 1.08, hero.sides.R.shoulder, 22);
  sparkAt(H2 + 0.02, hero.chest, 30, 120); sparkAt(H2 + 0.08, hero.sides.L.knee, 31); sparkAt(H2 + 0.12, hero.sides.R.knee, 32);
  // H2: foot strike on the GPS line
  if (t >= H2 && t < H2 + 1.5) burst(glow, t, H2, { n: 200, seed: 40, origin: [0, 0.05, 0.1], speed: [2.5, 6], dir: [0, 0.3, -1], spread: 0.85, ring: 0.2, life: [0.3, 0.9], g: -3, drag: 2.2, size: [0.012, 0.03], color: [COL.cy, COL.cy2, 0.6], intensity: 2.5 });
  // H3: LEVEL UP — controlled explosion, cyan and amber
  if (t >= H3 && t < H3 + 2.5) {
    burst(glow, t, H3, { n: 700, seed: 50, origin: [0, 1.15 * hs, 0], speed: [2.5, 9], spread: 1, life: [0.5, 1.6], g: -1.2, drag: 1.6, size: [0.008, 0.022], color: [COL.cy, COL.am, 0.6], intensity: 1.6 });
    burst(glow, t, H3, { n: 260, seed: 51, origin: [0, 0.1, 0], speed: [6, 12], ring: 0.08, spread: 1, life: [0.3, 0.8], drag: 2.5, size: [0.01, 0.022], color: [COL.cy2, COL.am, 0.5], intensity: 1.8 });
  }
  // speed: the trail streams off the hero during the ride
  if (t > H3 - 0.2 && t < REV) {
    for (let i = 0; i < 260; i++) { const life = 0.5 + hash(i) * 0.6; const t0 = H3 - 0.2 + (i / 260) * (REV - H3 + 0.2); const dt = t - t0; if (dt < 0 || dt > life) continue;
      const x = (hash(i + 1) - 0.5) * 0.7 * hs, y = (0.3 + hash(i + 2) * 1.4) * hs, z = -0.3 - dt * 9 - hash(i + 3);
      glow.push(x, y, z, 0.012, hash(i + 4) < 0.7 ? COL.cy : COL.am, 1.6 * (1 - dt / life)); }
  }
  // flythrough field (end of the ride → the reveal)
  if (t > REV - 1.0 && t < SIG - 0.3) {
    const k = ss(REV - 1.0, REV - 0.4, t) * (1 - ss(SIG - 0.8, SIG - 0.3, t));
    for (let i = 0; i < 1500; i++) {
      const z = -8 + hash(i) * 26, ang = hash(i + 0.5) * Math.PI * 2, rad = 0.6 + hash(i + 0.7) ** 0.6 * 5;
      const x = Math.cos(ang) * rad, y = 1.6 + Math.sin(ang) * rad * 1.3;
      const drift = t >= REV ? (t - REV) * 0.25 : 0;
      glow.push(x + Math.sin(t * 0.3 + i) * 0.1, y + drift * (hash(i + 2) - 0.5), z, 0.01 + hash(i + 3) * 0.018, hash(i + 4) < 0.78 ? COL.cy : COL.am, (t < REV ? 1.6 : 0.7) * k);
    }
  }
  // summit: motes rising
  if (t > SIG - 0.6) {
    for (let i = 0; i < 400; i++) { const a = hash(i) * Math.PI * 2, r = 1.5 + hash(i + 1) * 9; const y = ((hash(i + 2) * 10 + (t - SIG) * (0.3 + hash(i + 3) * 0.5)) % 10);
      glow.push(Math.cos(a) * r, SUMMIT_Y - 3 + y, Math.sin(a) * r - 2, 0.012 + hash(i + 4) * 0.02, hash(i + 5) < 0.7 ? COL.cy : COL.am, 0.9 * ss(SIG - 0.6, SIG, t) * (1 - ss(FIN, DUR - 0.1, t))); }
    burst(glow, t, SIG, { n: 260, seed: 70, origin: [0.28 * heroScale(t), SUMMIT_Y + 2.1 * heroScale(t), 0.05], speed: [1, 5], spread: 1, life: [0.4, 1.4], g: -1, drag: 1.5, size: [0.012, 0.03], color: [COL.cy2, COL.am, 0.5], intensity: 2.5 });
    burst(glow, t, FIN, { n: 500, seed: 71, origin: [0, SUMMIT_Y + 1.2, 0], speed: [3, 10], spread: 1, life: [0.3, 0.9], drag: 2, size: [0.012, 0.03], color: [COL.cy, COL.cy2, 0.5], intensity: 2.2 });
  }
  glow.end(); dust.end();

  // streaks (speed lines) in the run and ride
  const sp = t < RUN0 ? 0 : t < REV ? (t < H3 - 0.5 ? 0.6 * ss(RUN0, H2, t) : 1) : 0;
  let n = 0;
  for (let i = 0; i < STREAKS; i++) {
    const side = i % 2 ? 1 : -1; const x = side * (0.8 + hash(i) * 3.5), y = 0.05 + hash(i + 1) * 2.2;
    const period = 24, z = ((hash(i + 2) * period - (scrollAt(t) * 1.0) % period) + period) % period - 8;
    const len = (t < H3 ? 0.5 : 1.4) * sp;
    const c = (hash(i + 3) < 0.8 ? COL.cy : COL.am), a = 0.55 * sp * ss(-8, -5, z) * (1 - ss(10, 16, z));
    streakPos.set([x, y, z, x, y, z + len], n * 6); streakCol.set([c.r * a, c.g * a, c.b * a, 0, 0, 0], n * 6); n++;
  }
  streakGeo.attributes.position.needsUpdate = streakGeo.attributes.color.needsUpdate = true; streakGeo.setDrawRange(0, n * 2);

  // shockwaves & pillar
  setShock(shock[0], t, H1, 0.75, 3.2, [0, 0.05, 0.07], COL.cy);
  setShock(shock[1], t, H2, 0.8, 4.0, [0, 0.06, 0.15], COL.cy);
  setShock(shock[2], t, H3 >= t ? H3 : (t < SIG ? H3 : FIN), t < SIG ? 0.9 : 0.8, t < SIG ? 6 : 7, t < SIG ? [0, 0.05, 0] : [0, SUMMIT_Y + 0.02, 0], t < SIG ? COL.am : COL.cy);
  pillar.visible = (t >= H3 && t < H3 + 1.2) || (t >= SIG && t < SIG + 1.6);
  if (pillar.visible) { const t0 = t < SIG ? H3 : SIG; const u = inv(t0, t0 + (t < SIG ? 1.2 : 1.6), t); pillar.position.set(0, (t < SIG ? 0 : SUMMIT_Y) + 7, 0); pillar.scale.set(lerp(0.3, 1.6, E.outExpo(u)), 1, lerp(0.3, 1.6, E.outExpo(u))); pillar.material.uniforms.uO.value = (1 - u) ** 2 * (t < SIG ? 0.45 : 0.4); pillar.material.uniforms.uC.value.copy(t < SIG ? COL.am : COL.cy); }
}

/* the phone's screen: the real app pages, scrolled and switched like the app does */
function drawScreen(t) {
  const g = scrCtx, Wc = 780, Hc = 1688;
  const order = ["qg", "progres", "aventure"];
  const t0 = REV + 0.2, step = 1.3;
  const idx = clamp((t - t0) / step, 0, 2.999);
  const i = Math.floor(idx), f = idx - i;
  const sw = E.inOutCub(inv(0.78, 1.0, f));
  const drawPage = (name, x, local) => {
    const im = screens[name]; if (!im) return;
    const scale = Wc / im.naturalWidth;
    const scroll = 0; void local;
    // the top bar and tab bar of the app stay; the page in between scrolls
    g.save(); g.beginPath(); g.rect(x, 0, Wc, Hc); g.clip();
    const inset = 34; // system status bar
    g.drawImage(im, 0, scroll / scale, im.naturalWidth, (Hc - inset) / scale, x, inset, Wc, Hc - inset);
    g.fillStyle = "#090C10"; g.fillRect(x, 0, Wc, inset);
    g.fillStyle = "#AEB7BD"; g.font = '600 19px "Archivo"'; g.fillText("18:42", x + 34, 25);
    g.fillRect(x + Wc - 66, 11, 30, 14); g.fillRect(x + Wc - 35, 15, 3, 6);
    g.restore();
  };
  g.fillStyle = "#090C10"; g.fillRect(0, 0, Wc, Hc);
  drawPage(order[i], -sw * Wc, f);
  if (i < 2 && sw > 0) drawPage(order[i + 1], (1 - sw) * Wc, 0);
  // XP arrivals pulse on the level bar of the QG
  const pulse = [0, 1, 2].reduce((a, k) => a + Math.exp(-Math.max(0, t - (REV + 0.95 + k * 0.16)) * 6) * (t >= REV + 0.95 + k * 0.16 ? 1 : 0), 0);
  if (i === 0 && pulse > 0.01) { g.fillStyle = `rgba(61,217,232,${(0.22 * pulse).toFixed(3)})`; g.fillRect(40, 470, 700, 250); }
  scrTex.needsUpdate = true;
}

function overlay(t, hs) {
  // HUD: level climbs with each huss (each effort skips a stretch of training)
  const lvl = kf([[0, 1.18], [H1, 1.2], [H1 + 0.9, 5.42, "outCub"], [H2, 5.45], [H2 + 0.9, 9.55, "outCub"], [H3, 9.6], [H3 + 0.7, 14.32, "outCub"]])(t);
  ui.lvlnum.textContent = String(Math.floor(lvl));
  ui.lvlbar.style.width = `${((lvl % 1) * 100).toFixed(1)}%`;
  const hudO = ss(0.05, 0.3, t) * (1 - ss(REV - 0.5, REV - 0.2, t));
  setO(ui.hud, hudO); tr(ui.hud, 0, 0, 1 + 0.08 * Math.exp(-Math.max(0, t - Math.max(...[H1, H2, H3].filter(x => x <= t), -9)) * 8) * (t > H1 ? 1 : 0));
  ui.chiptx.textContent = t < RUN0 + 0.3 ? "Séance · Musculation" : t < H3 - 0.3 ? "Séance · Course à pied" : "Séance · Vélo";
  const chipIn = [[H1 - 0.05, RUN0 + 0.15], [RUN0 + 0.4, H3 - 0.45], [H3 - 0.2, REV - 0.5]].reduce((a, [a0, a1]) => Math.max(a, ss(a0, a0 + 0.15, t) * (1 - ss(a1, a1 + 0.12, t))), 0);
  setO(ui.chip, chipIn);
  // hook — words land one after another, all read by 0.9 s
  setO(hookPov, ss(0.02, 0.1, t) * (1 - ss(H1 - 0.3, H1 - 0.05, t)));
  hookWords.forEach((w, i) => slam(w, t, 0.08 + i * 0.075, { from: 1.5, dur: 0.18, out: H1 - 0.32 + i * 0.015, outDur: 0.22, dy: 10 }));
  // XP pops anchored in space
  const hp = worldOf(hero.chest);
  const pop = (el, t0, anchor, dx, dy0 = 0) => { const u = inv(t0, t0 + 0.25, t), v = inv(t0 + 1.25, t0 + 1.6, t); place(el, anchor, { o: Math.min(1, u * 3) * (1 - v), sc: lerp(1.35, 1, E.outBack(u)), dx, dy: dy0 - lerp(0, 34, E.outCub(inv(t0, t0 + 1.6, t))), ref: 3.0, minScale: 0.8, maxScale: 1.15 }); };
  pop(labels.xp1, H1 + 0.05, hp.clone().add(V(0.45, 0.25, 0)), 0);
  pop(labels.xp2, H2 + 0.05, hp.clone(), -230, -150);
  pop(labels.xp3, H3 + 0.55, hp.clone(), -230, 70);
  // data in space
  const s = scrollAt(t), wx = world.position.x;
  const dat = (el, t0, t1, wpos) => { const o = ss(t0, t0 + 0.2, t) * (1 - ss(t1 - 0.2, t1, t)); place(el, wpos, { o, ref: 4.5, minScale: 0.5, maxScale: 1.1 }); };
  dat(labels.set, H1 + 0.35, H1 + 1.6, V(-0.75, 1.75, -0.3));
  dat(labels.km, H2 + 0.15, H2 + 2.2, V(-1.6, 2.0, 2.5));
  dat(labels.pace, H2 + 0.45, H2 + 2.4, V(1.4, 1.75, 0.8));
  dat(labels.hr, H2 + 1.2, H3 - 0.6, V(-1.6, 1.35, -1.2));
  dat(labels.spd, H3 + 1.1, REV - 0.75, V(1.4 * hs, 1.9 * hs, 0.6));
  dat(labels.pwr, H3 + 1.4, REV - 0.75, V(-1.3 * hs, 1.6 * hs, -0.4));
  void s; void wx;
  // LEVEL UP
  luWords.forEach((w, i) => slam(w, t, H3 + 0.02 + i * 0.09, { from: 2.4, dur: 0.24, out: H3 + 1.5, outDur: 0.25, blur: 10 }));
  slam(luSub, t, H3 + 0.3, { from: 1.2, dur: 0.25, out: H3 + 1.45, outDur: 0.25 });
  ui.levelup.style.opacity = 1;
  // reveal
  slam(revL[0], t, REV + 1.35, { from: 1.4, dur: 0.22, out: SIG - 0.55, outDur: 0.2, dy: 8 });
  slam(revL[1], t, REV + 2.05, { from: 1.4, dur: 0.22, out: SIG - 0.5, outDur: 0.2, dy: 8 });
  setO(ui.fine, ss(REV + 0.6, REV + 1.0, t) * (1 - ss(SIG - 0.6, SIG - 0.4, t)));
  // XP of the three sports flies into the phone
  const phoneP = phone.getWorldPosition(V());
  chips.forEach((el, k) => {
    const t0 = REV + 0.35 + k * 0.16, t1 = REV + 0.95 + k * 0.16, u = E.inOutCub(inv(t0, t1, t));
    const from = V([-1.15, 1.2, -1.0][k], 1.6 + [0.75, 0.05, -0.65][k], 0.3), to = phoneP.clone().add(V(-0.12, 0.38, 0.1));
    place(el, from.lerp(to, u), { o: ss(t0 - 0.1, t0 + 0.05, t) * (1 - ss(t1 - 0.12, t1, t)), sc: lerp(0.62, 0.25, u), ref: 3.2, minScale: 0.2, maxScale: 1.2, dx: -40 });
  });
  // signature
  const so = ss(LOGO - 0.05, LOGO + 0.2, t);
  setO(ui.sig, 1);
  { const u = inv(LOGO, LOGO + 0.45, t); setO(ui.brand, so * (1 - ss(DUR - 0.25, DUR - 0.05, t) * 0)); ui.brand.style.transform = `translateX(-50%) scale(${lerp(0.84, 1, E.outCub(u)).toFixed(3)})`;
    const d1 = document.getElementById("ch1"), d2 = document.getElementById("ch2"); d1.style.strokeDasharray = d2.style.strokeDasharray = "20"; d1.style.strokeDashoffset = (20 * (1 - E.outCub(inv(LOGO, LOGO + 0.35, t)))).toFixed(2); d2.style.strokeDashoffset = (20 * (1 - E.outCub(inv(LOGO + 0.1, LOGO + 0.45, t)))).toFixed(2); }
  const beat = 60 / TL.bpm / 2;
  ercW.forEach((w, i) => slam(w, t, LOGO + beat * (1 + i), { from: 1.9, dur: 0.2, blur: 8, dy: 0 }));
  slam(ctaA, t, LOGO + beat * 4 + 0.05, { from: 1.15, dur: 0.25, blur: 4 });
  slam(ctaB, t, LOGO + beat * 4 + 0.35, { from: 1.15, dur: 0.25, blur: 3 });
  // end: everything resolves to the mark, then night (the loop starts in the dark gym)
  const clear = ss(FIN + 0.03, FIN + 0.2, t), end = E.inOutCub(inv(FIN + 0.08, DUR - 0.1, t));
  ui.erc.style.opacity = (1 - clear).toFixed(3); ui.cta.style.opacity = (1 - clear).toFixed(3);
  if (t > FIN) ui.brand.style.transform = `translateX(-50%) translateY(${(end * 300).toFixed(1)}px) scale(${lerp(1, 1.45, end).toFixed(3)})`;
  ui.brand.style.opacity = (so * (1 - ss(DUR - 0.3, DUR - 0.02, t))).toFixed(3);
  // flashes on the hits
  const fl = (t0, a, d) => (t >= t0 ? a * Math.exp(-(t - t0) / d) : 0);
  setO(ui.flash, Math.min(0.8, fl(H1, 0.16, 0.05) + fl(H2, 0.14, 0.05) + fl(H3, 0.3, 0.07) + fl(REV - 0.04, 0.22, 0.08) + fl(SIG - 0.12, 0.25, 0.08) + fl(FIN, 0.3, 0.08)));
}

/* ---------- renderAt ---------- */
function sceneAt(t) {
  resetPose();
  hero.root.scale.setScalar(1); hero.root.rotation.set(0, 0, 0); hero.hips.rotation.set(0, 0, 0);
  const { s } = env(t);
  const hs = heroScale(t);
  if (t < RUN0) gymPose(t);
  else if (t < H3 - 0.62) {
    // sprint start: blend the set-down crouch into the run cycle
    runPose(t);
    hero.root.scale.setScalar(hs);
    if (t < RUN0 + 0.35) { const k = 1 - ss(RUN0, RUN0 + 0.35, t); hero.spine.rotation.x = lerp(hero.spine.rotation.x, 0.6, k); hero.hips.position.y = lerp(hero.hips.position.y, 0.74, k); }
  } else if (t < H3) { hero.root.scale.setScalar(hs); jumpPose(t); }
  else if (t < REV) bikePose(t);
  else summitPose(t);
  if (t >= SIG - 0.5) summitPose(t);
  if (t >= H2 - 0.1 && t < REV) hero.root.scale.setScalar(heroScale(t));
  applyGear(t);
  capeWave(t, t < REV ? (t > H3 ? 0.55 : 0.3) : 0.15 + 0.1 * Math.sin(t));
  bike.position.y = 0;
  // camera
  const c = cameraAt(t), sh = shakeAt(t);
  const base = t >= SIG - 0.5 || (t >= REV && t < SIG - 0.5) ? V() : V(0, 0, 0);
  camera.position.set(c[0], c[1], c[2]).add(base);
  camera.position.x += noise1(t * 14, 1) * 0.03 * sh + noise1(t * 0.6, 5) * 0.015;
  camera.position.y += noise1(t * 15, 2) * 0.03 * sh + noise1(t * 0.5, 6) * 0.012;
  const tgt = V(c[3], c[4], c[5]);
  camera.fov = c[6] - sh * 1.2; camera.updateProjectionMatrix();
  camera.lookAt(tgt);
  camera.rotation.z += noise1(t * 11, 3) * 0.006 * sh;
  // reveal: the phone
  if (reveal.visible) {
    const u = E.outExpo(inv(REV - 0.1, REV + 1.1, t)), w = inv(REV + 1.1, SIG - 0.5, t);
    phone.position.set(lerp(0.8, 0, u), 1.42 + Math.sin(t * 1.3) * 0.015, lerp(-4, 0, u));
    phone.rotation.set(lerp(-0.5, 0.05, u) + Math.sin(t * 0.9) * 0.02, lerp(1.4, -0.16, u) + w * 0.24, lerp(0.35, 0.0, u));
    const out = E.inCub(inv(SIG - 0.75, SIG - 0.5, t)); phone.position.y += out * 2.5;
    drawScreen(t);
  }
  particles(t);
  overlay(t, hs);
  void s;
}

function renderAt(t, sub = 1, shutter = 0.5) {
  const fps = TL.fps;
  renderer.setRenderTarget(accum); renderer.setClearColor(0x000000, 0); renderer.clear();
  for (let i = 0; i < sub; i++) {
    const ts = sub === 1 ? t : t + ((i + 0.5) / sub - 0.5) * shutter / fps;
    sceneAt(Math.max(0, Math.min(DUR - 1e-4, ts)));
    composer.render();
    accMat.uniforms.tex.value = composer.readBuffer.texture; accMat.uniforms.w.value = 1 / sub;
    renderer.setRenderTarget(accum); renderer.autoClear = false; renderer.render(accScene, fsCam); renderer.autoClear = true;
  }
  sceneAt(t); // DOM and state for the exact instant
  const sh = shakeAt(t);
  gradeMat.uniforms.uT.value = t; gradeMat.uniforms.uCA.value = 0.25 + sh * 1.6; gradeMat.uniforms.uGrain.value = 0.045;
  gradeMat.uniforms.uFade.value = lerp(0.3, 1, ss(0, 0.1, t)) * (1 - ss(FIN + 0.1, DUR - 0.05, t) * 0.92);
  renderer.setRenderTarget(null); renderer.render(gradeScene, fsCam);
}

await document.fonts.load('900 60px "Archivo"'); await document.fonts.load('300 60px "Archivo"'); await document.fonts.ready;
window.renderAt = renderAt;
window.TL = TL;
window.ready = true;
// cover for TikTok / Reels: the evolved hero with the hook line
window.thumb = () => {
  renderAt(10.8, 3);
  for (const el of [ui.levelup, ui.chip, ...Object.values(labels)]) el.style.opacity = 0;
  ui.hook.style.opacity = 1; hookPov.style.opacity = 1;
  for (const w of hookWords) { w.style.opacity = 1; w.style.transform = "none"; w.style.filter = "none"; }
  ui.lvlnum.textContent = "14"; ui.lvlbar.style.width = "32%";
};
if (Q.has("t")) renderAt(Number(Q.get("t")), Number(Q.get("sub") || 1));
