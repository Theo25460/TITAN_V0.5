// Film 01 « DANS MA VILLE » — trend « Dans ma ville » + « HUSS ! HUSS ! HUSS ! », cubic town, deadpan narrator.
// Two sets: the town (one merged diorama mesh, ~35 townsfolk, pigeons, confetti) and Kevin's living room.
// update(t) is a pure function of time: it picks the shot from timeline.SHOTS and places everything for that instant.
import { THREE, P, V, kf, E, ss, inv, clamp, lerp, hash, noise1, spring, shake, el, toScreen, loadVoices, captions, endCard, makePhone, burst } from "../../engine/kit.mjs";
import { runPose, idlePose, armIK } from "../../engine/rig.mjs";
import * as L from "./lib.mjs";
import { CLIPS, HUSS1, HUSS2, T, SHOTS, DURATION } from "./timeline.mjs";

const { resetPose, setFace } = L;

export default async function (stage) {
  const { renderer, ui, look } = stage;
  const st = document.createElement("style"); st.textContent = L.FILM_CSS; document.head.appendChild(st);
  const tilt = L.addTiltShift(stage);
  renderer.toneMappingExposure = 1.12; stage.bloom.strength = 0.22; stage.bloom.radius = 0.4; stage.bloom.threshold = 0.93;

  /* =========================== THE TOWN =========================== */
  const town = new THREE.Scene();
  const SUN = V(-0.7, 0.36, 0.62).normalize();
  const sky = L.makeSky(SUN); town.add(sky);
  town.environment = L.envFrom(renderer, sky); town.environmentIntensity = 0.62;
  town.fog = new THREE.Fog(0xf2c9a2, 60, 260);
  town.add(new THREE.HemisphereLight(0xb9d0f2, 0xd49d6e, 0.9));
  const sun = new THREE.DirectionalLight(0xffc48c, 3.6);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.035;
  town.add(sun, sun.target);
  const sunOn = (c, r) => { sun.target.position.copy(c); sun.position.copy(c).addScaledVector(SUN, 90); const sc = sun.shadow.camera; sc.left = -r; sc.right = r; sc.top = r; sc.bottom = -r; sc.near = 30; sc.far = 170; sc.updateProjectionMatrix(); sun.target.updateMatrixWorld(); };
  const TW = L.buildTown(town, { kevinDoorX: -19.5 });
  const camT = new THREE.PerspectiveCamera(40, 540 / 960, 0.05, 900);

  const cast = [];
  const addT = (o, parent = town) => { const R = L.makeTownie(o); parent.add(R.root); cast.push(R); return R; };
  const runner = addT({ top: 0xe0573a, bottom: 0x2b3550, hair: 0xbdb8b0, mustache: true, headband: 0xf4f1ea, skin: 0xe8b894, shoe: 0xf2f2f2, stripe: 0xf4f1ea });
  const pusher = addT({ top: 0xf1efe8, bottom: 0x6b6f78, skin: 0x8a5a3c, hairStyle: "bald", beard: true, hair: 0x2a1d16, build: 1.18, tank: true, shoe: 0x2b2f35 });
  const bike = L.makeCubeBike(0x3f86a8); town.add(bike.group);
  const cyclist = addT({ top: 0xe46a8c, bottom: 0x2a2d33, hair: 0x6b3f22, hairStyle: "helmet", capColor: 0xf2f0ea, skin: 0xf0c6a0, shoe: 0x2a2d33 }, bike.group);
  const finisher = addT({ top: 0x3c6fd1, bottom: 0xf1efe8, hair: 0x1d1512, hairStyle: "curly", skin: 0x92603f, shoe: 0xf05a46, height: 1.02 });
  const KEV = { top: 0x8e4a4a, bottom: 0x7d8087, hair: 0x5a3a22, hairStyle: "messy", stubble: true, belly: true, hood: true, build: 1.12, skin: 0xe9bb94, shoe: 0xd8453b };
  const kevinT = addT(KEV);

  // the crowd: balconies (north hero facades), rooftops (south hero roofs), street (around the finish line)
  const TOPS = [0x2f6f8f, 0xd2603f, 0x6a8f3a, 0xe0b23c, 0x8b4f8f, 0xf2efe6, 0x3b4a6b, 0xc9455a, 0x5aa58e, 0xe5875c, 0x7c5a3a, 0x9fb3c8];
  const BOTS = [0x2d3440, 0x55606e, 0x3d4a3a, 0x6e5a48, 0x24262b, 0x8a8f96, 0x3f4f75];
  const HAIRS = [0x2a1d16, 0x5a3a22, 0xb88a4a, 0x1a1412, 0xd9d6d0, 0x8a4a2a, 0x3a2a1e];
  const SKINS = [0xf0c8a8, 0xe0ab84, 0xc48a62, 0x8f5d3e, 0x6e4630, 0xf3d2b8];
  const STYLES = ["short", "long", "bun", "spiky", "curly", "fringe", "cap", "bald", "short", "long"];
  const townie = (i, extra = {}) => addT({ top: TOPS[(i * 5) % TOPS.length], bottom: BOTS[(i * 3) % BOTS.length], hair: HAIRS[(i * 7 + 1) % HAIRS.length], skin: SKINS[(i * 5 + 2) % SKINS.length],
    hairStyle: STYLES[(i * 3) % STYLES.length], capColor: [0xc8423b, 0x2e5e8c, 0xe0b23c][i % 3], mustache: i % 5 === 1, glasses: i % 4 === 2, beard: i % 7 === 3, belly: i % 6 === 4, height: 0.92 + hash(i * 4.1) * 0.16, build: 0.95 + hash(i * 2.3) * 0.2, ...extra });

  const balc = TW.spots.balcony.filter(s => s.hero).sort((a, b) => a.p.x - b.p.x || a.p.y - b.p.y);
  const granny = addT({ top: 0xd98aa8, bottom: 0x6c5b7b, hair: 0xdcd8d0, hairStyle: "bun", glasses: true, skin: 0xf0c8a8, height: 0.9, blush: true });
  const grannySpot = balc.find(s => s.p.x > -10.5 && s.k === 1) || balc[balc.length - 1];
  const balcony = [];
  balc.forEach((s, i) => { if (s === grannySpot) { balcony.push({ R: granny, s, lag: 0.03 }); return; } if (balcony.length >= 9 || i % 4 === 3) return; balcony.push({ R: townie(i + 1), s, lag: hash(i) * 0.06 }); });
  const roof = TW.spots.roof.slice(0, 5).map((s, i) => ({ R: townie(i + 20, { height: 1 }), s, lag: hash(i + 5) * 0.06 }));
  const bernard = addT({ top: 0x4d7c9a, bottom: 0x3b3f45, hair: 0x2b2018, hairStyle: "cap", capColor: 0xc8423b, mustache: true, belly: true, build: 1.22, skin: 0xe6b38e });
  const STREET = [[-14.2, 2.9], [-12.6, -3.0], [-11.4, 2.6], [-10.0, -2.7], [-8.6, 2.9], [-7.2, -2.9], [-9.4, 0.9, "bernard"], [-6.0, 0.4], [-13.4, 4.3], [-8.0, -4.3]];
  const street = STREET.map(([x, z, n], i) => ({ R: n === "bernard" ? bernard : townie(i + 40), x, z, y: Math.abs(z) > 3.5 ? 0.12 : 0, lag: hash(i * 3.3) * 0.07, i }));
  const WALK = [[8, 4.4, 1.2], [20, -4.4, -1.1], [2, -4.3, 1.0], [30, 4.4, -1.25], [13, -4.4, 1.15]];
  const walkers = WALK.map(([x, z, v], i) => ({ R: townie(i + 60), x, z, v, i }));
  const crowdAll = [...balcony.map(b => ({ R: b.R, lag: b.lag, kind: "balc", s: b.s })), ...roof.map(r => ({ R: r.R, lag: r.lag, kind: "roof", s: r.s })), ...street.map(s => ({ R: s.R, lag: s.lag, kind: "street", s }))];

  // pigeons
  const terra = TW.lots.find(l => l.hero && l.x0 > -11);
  const mustard = TW.lots.find(l => l.roofHero && l.x0 < -15);
  const flRoof = L.flock(town, Array.from({ length: 7 }, (_, i) => V(-15.2 + i * 1.5, mustard.H + 0.5, 5.12)), 10);
  const flStreet = L.flock(town, Array.from({ length: 6 }, (_, i) => V(-8.6 + (i % 3) * 0.55 + hash(i) * 0.3, 0.0, 1.9 + Math.floor(i / 3) * 0.6)), 30);
  const flGranny = L.flock(town, Array.from({ length: 6 }, (_, i) => V(-10.2 + i * 0.85, terra.H + 0.5, -5.15)), 50);

  // confetti
  const CONF = [0xff5a5f, 0xffd23f, 0x4f8fff, 0xff8fc7, 0xffffff, 0x8fd46b, 0xff9a3c];
  const conf = [0, 1, 2, 3].map(i => { const b = burst(320, { size: 0.13, colors: CONF, additive: false, seed: 7 + i * 3, texture: "square" }); town.add(b.points); return b; });
  const confOrigins = [V(-13.4, 5.2, -4.3), V(-11.0, 3.2, -4.3), V(-17.2, 1.0, -3.2), V(-14.9, 4.8, -1.0)];

  /* =========================== KEVIN'S LIVING ROOM =========================== */
  const room = new THREE.Scene(); room.background = new THREE.Color(0x15110e);
  const camR = new THREE.PerspectiveCamera(40, 540 / 960, 0.02, 60);
  room.add(new THREE.HemisphereLight(0xb7c3dc, 0x6b5240, 0.75));
  const sunR = new THREE.DirectionalLight(0xffae6a, 4.2); sunR.position.set(-7, 3.4, 0.9); sunR.target.position.set(0.2, 1.0, -1.45);
  sunR.castShadow = true; sunR.shadow.mapSize.set(1024, 1024); Object.assign(sunR.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 20 }); sunR.shadow.bias = -0.0006; sunR.shadow.normalBias = 0.02;
  room.add(sunR, sunR.target);
  const tvLight = new THREE.PointLight(0x86b4ff, 2.2, 7, 1.4); tvLight.position.set(0.15, 1.0, 1.6); room.add(tvLight);
  const lampL = new THREE.PointLight(0xffc27a, 2.6, 6, 1.4); lampL.position.set(2.3, 1.7, -1.9); room.add(lampL);
  const fillR = new THREE.PointLight(0xffd9b0, 1.4, 5, 1.5); fillR.position.set(0.9, 1.6, 0.6); room.add(fillR);
  const phoneLight = new THREE.PointLight(0xeef5e6, 0, 1.6, 2); room.add(phoneLight);
  const RB = new L.Batch();
  {
    const WOOD = 0x9a6c48, WALL = 0xcbb791, COUCH = 0x8a6a4e, COUCH2 = 0x76583f;
    RB.boxB(8, 0.1, 7, 0, -0.1, 0, WOOD); for (let i = -4; i <= 4; i++) RB.boxB(0.015, 0.003, 7, i * 0.42, 0, 0, 0x7f5737);
    RB.boxB(2.9, 0.02, 2.0, 0.1, 0, -0.45, 0x5d7488); RB.boxB(2.6, 0.022, 1.7, 0.1, 0, -0.45, 0x6f8799);
    RB.boxB(8, 3.2, 0.12, 0, 0, -2.66, WALL); RB.boxB(8, 0.12, 0.06, 0, 0, -2.58, 0xe8dcc4);
    for (let i = -9; i <= 9; i++) RB.boxB(0.04, 3.1, 0.01, i * 0.4, 0.1, -2.595, 0xc1ac86); // wallpaper stripes
    // left wall with the window (z ∈ [-1.5, 0.5], y ∈ [0.9, 2.35])
    RB.boxB(0.12, 0.9, 7, -3, 0, 0, WALL); RB.boxB(0.12, 0.85, 7, -3, 2.35, 0, WALL);
    RB.boxB(0.12, 1.45, 2.2, -3, 0.9, -2.6, WALL); RB.boxB(0.12, 1.45, 3.0, -3, 0.9, 2.0, WALL);
    RB.boxB(0.2, 0.08, 2.1, -2.95, 0.86, -0.5, 0xf0e8da); RB.boxB(0.1, 0.08, 2.0, -2.97, 2.32, -0.5, 0xf0e8da); RB.boxB(0.08, 1.46, 0.06, -2.97, 0.9, -0.5, 0xf0e8da);
    RB.boxB(0.08, 2.4, 0.5, -2.85, 0.2, -1.85, 0x9b3f3a); RB.boxB(0.08, 2.4, 0.42, -2.85, 0.2, 0.82, 0x9b3f3a); // curtains
    RB.boxB(0.12, 3.2, 7, 3, 0, 0, WALL);
    // sofa
    RB.boxB(2.5, 0.3, 1.0, 0.1, 0.04, -1.9, COUCH2); for (const s of [-1, 1]) RB.boxB(1.12, 0.15, 0.92, 0.1 + s * 0.58, 0.33, -1.86, COUCH);
    RB.boxB(2.5, 0.72, 0.3, 0.1, 0.32, -2.35, COUCH2); for (const s of [-1, 1]) RB.box(1.1, 0.52, 0.2, 0.1 + s * 0.58, 0.76, -2.15, COUCH, { rx: -0.16 });
    for (const s of [-1, 1]) RB.boxB(0.3, 0.64, 1.02, 0.1 + s * 1.31, 0.04, -1.9, COUCH2);
    RB.box(0.7, 0.05, 0.9, -0.75, 0.5, -1.7, 0x5a7a5f, { rz: 0.06, ry: 0.15 }); // crumpled plaid
    RB.box(0.42, 0.34, 0.14, -0.85, 0.66, -1.95, 0xd9b35a, { rx: -0.3, rz: 0.2 }); // cushion
    // coffee table, pizza box, cans, remote
    RB.boxB(1.3, 0.06, 0.72, 0.1, 0.36, -0.5, 0x6e4b32); for (const [a, b] of [[-0.58, -0.8], [0.58, -0.8], [-0.58, -0.2], [0.58, -0.2]]) RB.boxB(0.06, 0.36, 0.06, 0.1 + a, 0, b, 0x5d3f2a);
    RB.boxB(0.5, 0.05, 0.5, -0.15, 0.42, -0.45, 0xd8bb8a); RB.box(0.5, 0.02, 0.5, -0.15, 0.6, -0.72, 0xd8bb8a, { rx: 1.15 }); RB.boxB(0.12, 0.012, 0.18, -0.2, 0.47, -0.42, 0xe8c45a);
    for (const [x, z, c] of [[0.42, -0.35, 0xc23a32], [0.55, -0.55, 0xc23a32], [0.3, -0.7, 0x3a7ac2]]) RB.boxB(0.07, 0.13, 0.07, x, 0.42, z, c);
    RB.box(0.12, 0.04, 0.3, 0.62, 0.44, -0.4, 0x22262b, { rx: 1.5708, rz: 0.5 });
    RB.boxB(0.25, 0.05, 0.12, 0.75, 0.42, -0.62, 0x2b2f35);
    // TV + stand (facing -z), console, shelf, plant, lamp, poster
    RB.boxB(1.8, 0.5, 0.45, 0.15, 0, 2.3, 0x3b3330); RB.boxB(1.6, 0.92, 0.07, 0.15, 0.6, 2.28, 0x111316); RB.boxB(0.36, 0.08, 0.22, 0.6, 0.5, 2.2, 0xe9e9e9);
    RB.boxB(0.34, 0.28, 0.34, 2.4, 0, 1.6, 0xb4593e); for (let i = 0; i < 5; i++) RB.box(0.06, 0.5, 0.18, 2.4 + (i - 2) * 0.07, 0.4, 1.6, 0x8a8f4a, { rz: (i - 2) * 0.5, rx: 0.3 }); // wilted plant
    RB.boxB(0.06, 1.6, 0.06, 2.3, 0, -1.9, 0x2a2a2a); RB.boxB(0.4, 0.32, 0.4, 2.3, 1.55, -1.9, 0xf3dfb0);
    RB.boxB(0.9, 1.2, 0.04, 1.6, 1.3, -2.58, 0x2a2420); RB.boxB(0.8, 1.1, 0.02, 1.6, 1.35, -2.56, 0x3d6f8f); RB.boxB(0.8, 0.45, 0.025, 1.6, 1.35, -2.555, 0x8a6a4e);
    RB.boxB(1.0, 0.05, 0.25, -1.6, 1.85, -2.5, 0x6e4b32); RB.boxB(0.16, 0.26, 0.12, -1.9, 1.9, -2.48, 0xd8c35a); RB.boxB(0.3, 0.18, 0.2, -1.4, 1.9, -2.48, 0x4a4f56);
    // the dumbbell under the table (six months of dust)
    const DB = [1.55, 0, 1.05];
    const ry = -0.43, ca = Math.cos(ry), sa = Math.sin(ry);
    RB.box(0.46, 0.045, 0.045, DB[0], 0.1, DB[2], 0x9aa0a5, { ry });
    for (const s of [-1, 1]) for (const k of [0.15, 0.2]) { RB.box(0.045, k === 0.15 ? 0.2 : 0.16, k === 0.15 ? 0.2 : 0.16, DB[0] + s * k * ca, 0.1, DB[2] - s * k * sa, 0x4c5258, { ry }); }
    for (const s of [-1, 1]) RB.box(0.1, 0.01, 0.17, DB[0] + s * 0.17 * ca, 0.205, DB[2] - s * 0.17 * sa, 0xc4bcae, { ry });
    for (let i = 0; i < 14; i++) RB.boxB(0.012 + hash(i) * 0.02, 0.002, 0.012 + hash(i * 7) * 0.02, DB[0] - 0.3 + hash(i * 3) * 0.6, 0.0, DB[2] - 0.25 + hash(i * 5) * 0.5, 0xa89c88);
  }
  room.add(RB.mesh(L.vcMat({ roughness: 0.78 })));
  // TV picture (a match on the pitch), the window backdrop (the town in the sun), cobweb, spider
  const tvc = document.createElement("canvas"); tvc.width = 256; tvc.height = 144; const tx = tvc.getContext("2d");
  const tvTex = new THREE.CanvasTexture(tvc); tvTex.colorSpace = THREE.SRGBColorSpace;
  const tvScreen = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.82), new THREE.MeshBasicMaterial({ map: tvTex })); tvScreen.position.set(0.15, 1.06, 2.24); tvScreen.rotation.y = Math.PI; room.add(tvScreen);
  const drawTV = t => {
    tx.fillStyle = "#3d8a45"; tx.fillRect(0, 0, 256, 144); for (let i = 0; i < 8; i++) { tx.fillStyle = i % 2 ? "#3a8241" : "#44934c"; tx.fillRect(i * 32 - ((t * 40) % 64), 0, 32, 144); }
    tx.strokeStyle = "rgba(255,255,255,.7)"; tx.lineWidth = 2; tx.strokeRect(10 - ((t * 40) % 64), 20, 300, 110);
    for (let i = 0; i < 6; i++) { tx.fillStyle = i % 2 ? "#e8e8e8" : "#d63a3a"; tx.fillRect(40 + i * 35 + Math.sin(t * 3 + i) * 12, 60 + Math.cos(t * 2 + i * 2) * 20, 6, 12); }
    tx.fillStyle = "rgba(0,0,0,.55)"; tx.fillRect(8, 8, 64, 14); tx.fillStyle = "#fff"; tx.font = "bold 10px Archivo, sans-serif"; tx.fillText("1 - 0   72'", 12, 19);
    tvTex.needsUpdate = true;
  };
  const wc = document.createElement("canvas"); wc.width = 512; wc.height = 400; { const c = wc.getContext("2d"); const g = c.createLinearGradient(0, 0, 0, 400); g.addColorStop(0, "#f7c48a"); g.addColorStop(0.7, "#ffdcae"); g.addColorStop(1, "#f2b07a"); c.fillStyle = g; c.fillRect(0, 0, 512, 400); const cols = ["#d0714a", "#e8957c", "#dcab48", "#97b384", "#84a7c4", "#f0dcb8"]; for (let i = 0; i < 9; i++) { const h = 150 + hash(i) * 170, x = i * 62 - 20; c.fillStyle = cols[i % 6]; c.fillRect(x, 400 - h, 60, h); c.fillStyle = "rgba(60,80,110,.55)"; for (let k = 0; k < 6; k++) for (let j = 0; j < 2; j++) c.fillRect(x + 10 + j * 26, 400 - h + 18 + k * 34, 14, 20); } }
  const wTex = new THREE.CanvasTexture(wc); wTex.colorSpace = THREE.SRGBColorSpace;
  const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(5, 3.6), new THREE.MeshBasicMaterial({ map: wTex })); backdrop.position.set(-4.6, 1.6, -0.5); backdrop.rotation.y = Math.PI / 2; room.add(backdrop);
  const web = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints((() => { const pts = [], c = V(1.72, 0.2, 1.12); for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; pts.push(c, c.clone().add(V(Math.cos(a) * 0.2, Math.sin(a) * 0.17 - 0.05, Math.sin(a) * 0.05))); } for (let r = 1; r <= 3; r++) for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2, b = ((i + 1) / 9) * Math.PI * 2, k = r * 0.065; pts.push(c.clone().add(V(Math.cos(a) * k, Math.sin(a) * k * 0.85 - 0.02, Math.sin(a) * k * 0.25)), c.clone().add(V(Math.cos(b) * k, Math.sin(b) * k * 0.85 - 0.02, Math.sin(b) * k * 0.25))); } return pts; })()), new THREE.LineBasicMaterial({ color: 0xf4f1ea, transparent: true, opacity: 0.7 }));
  room.add(web);
  const spider = new THREE.Group(); { const m = new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.6 }); const b = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.03, 0.04), m); spider.add(b); for (let i = 0; i < 8; i++) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.004, 0.004), m); const s = i < 4 ? 1 : -1; l.position.set(s * 0.03, -0.005, -0.015 + (i % 4) * 0.01); l.rotation.z = s * -0.5; spider.add(l); } } room.add(spider);
  const thread = new THREE.Mesh(new THREE.BoxGeometry(0.002, 1, 0.002), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5 })); room.add(thread);
  const chips = new THREE.Group(); { const bag = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.36, 0.1), new THREE.MeshStandardMaterial({ color: 0xd8402c, roughness: 0.35, metalness: 0.3 })); bag.castShadow = true; chips.add(bag); const band = new THREE.Mesh(new THREE.BoxGeometry(0.285, 0.08, 0.105), new THREE.MeshStandardMaterial({ color: 0xf2c53d, roughness: 0.4 })); band.position.y = 0.04; chips.add(band); const top = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.04, 0.03), bag.material); top.position.y = 0.19; chips.add(top); } room.add(chips);
  const chip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.006, 0.04), new THREE.MeshStandardMaterial({ color: 0xf0c75a })); room.add(chip);
  const kevinR = L.makeTownie({ ...KEV, shoe: 0xeeeeea }); room.add(kevinR.root);
  const sneakerSoles = [kevinR.sides.L, kevinR.sides.R].map(S => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.035, 0.25), new THREE.MeshStandardMaterial({ color: 0xf4f1ea })); m.position.set(0, -0.08, 0.04); S.ankle.add(m); const lace = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.015, 0.12), new THREE.MeshStandardMaterial({ color: 0xffffff })); lace.position.set(0, 0.01, 0.06); S.ankle.add(lace); return [m, lace]; });
  const phone = await makePhone(["seance"]); phone.group.scale.setScalar(0.2); room.add(phone.group);

  /* =========================== DOM: captions, HUD, HUSS, phone, end card =========================== */
  const voices = await loadVoices();
  const cap = (c, y, extra = {}) => ({ key: c.key, at: c.origin, from: c.from, to: c.to, y, ...extra });
  const caps = captions(ui, voices, [
    cap(CLIPS.n1, 610), cap(CLIPS.n2a, 610), cap(CLIPS.sauf, 610), cap(CLIPS.kevinEst, 610), cap(CLIPS.kevin, 640, { hi: "#FFFFFF" }), cap(CLIPS.pire, 128), cap(CLIPS.cette, 128),
  ], { y: 610, maxChars: 20, hold: 0.3, cls: "tt", hi: "#FFE14A" });
  const hudRun = L.makeHud(ui, { from: "NIV. 8", to: "NIV. 9" });
  const hudPush = L.makeHud(ui, { from: "NIV. 6", to: "NIV. 7" });
  const hudBike = L.makeHud(ui, { from: "NIV. 11", to: "NIV. 12" });
  const hudFin = L.makeHud(ui, { from: "NIV. 3", to: "NIV. 4" });
  const hudKev = L.makeHud(ui, { from: "NIV. 1", to: "NIV. 2", dull: true });
  const huss = [0, 1, 2].map(i => el("div", "abs huss" + (i === 2 ? " y" : ""), ui, "HUSS !"));
  const phoneDom = el("div", "abs phoneDom", ui, `<div class="scr"><img src="/assets/screens/moment.webp" alt=""><div class="notch"></div></div>`);
  const card = endCard(ui, { tagline: "Et toi, t'es niveau combien&nbsp;?", sub: "Tes séances deviennent de l'XP.", ctaLead: "Découvre TITAN", cta: "titan-app.fr", top: 236, tagSize: 52 });
  const thumbEl = el("div", "abs thumbTxt", ui, "Sauf<br><span>Kevin.</span>");
  let thumbMode = false;

  /* =========================== helpers =========================== */
  const aim = (cam, pos, tgt, fov, roll = 0) => { cam.position.copy(pos); cam.up.set(0, 1, 0); cam.lookAt(tgt); if (roll) cam.rotateZ(roll); cam.fov = fov; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); };
  const hand = (t, s, a = 0.012) => V(noise1(t * 1.3, s) * a, noise1(t * 1.1, s + 4) * a, noise1(t * 0.9, s + 8) * a * 0.5); // handheld drift
  const faceTo = (R, x, z, tx, tz, clampA = 9) => { let a = Math.atan2(tx - x, tz - z); return a; };
  const huss1 = (t, lag) => L.hussDrive(t, HUSS1, lag);
  const huss2 = (t, lag) => L.hussDrive(t, HUSS2, lag, 0.6);
  const hussAmp = (t, hits) => hits.reduce((a, h) => a + (t >= h ? Math.exp(-(t - h) * 3.2) : 0), 0);
  const project = (p, cam) => toScreen(p, cam);
  const runnerX = t => 6 + 3.3 * t;
  const bikeX = t => 29 - 5.6 * (t - 3.9);
  const finX = t => (t < T.ribbon ? -16 + 4.6 * (t - T.ribbon) : -16 + 4.6 * 0.5 * (1 - Math.exp(-(t - T.ribbon) / 0.5)) * 1.0 * 1.0 + 0.0);
  // Kevin in the street: out of the door → across the road → over the line → stops
  const kevPath = kf([[T.door, [-19.0, 0.12, -5.0]], [15.85, [-18.6, 0.0, -3.5], "lin"], [16.3, [-16.0, 0, -1.0], "lin"], [16.5, [-14.9, 0, -1.0], "outCub"]]);
  const lipFlap = (t, clip) => { const take = voices[clip.key]; for (const w of take.words) { if (w.start < clip.from || w.start >= clip.to) continue; const a = clip.origin + w.start, b = clip.origin + w.end; if (t >= a && t < b) return 0.12 + 0.3 * Math.abs(Math.sin((t - a) * 17)); } return 0; };

  /* =========================== TOWN: everyone for instant t =========================== */
  function townCast(t, shot, camPos) {
    for (const R of cast) { resetPose(R); }
    // runner (east of the crossing, heading +x)
    { const x = runnerX(Math.min(t, 7)); runner.root.position.set(x, 0, -1.5); runner.root.rotation.y = Math.PI / 2; runPose(runner, t * 1.45, 0.62); setFace(runner, { brow: -0.3, mouth: 0.35 + 0.2 * Math.sin(t * 9), squint: 0.2, blink: (t % 2.7) < 0.08 ? 1 : 0 }); }
    // push-ups in the park
    { const ph = Math.max(0, t - 2.0) * 2.4; const frozen = t > T.lvlPush ? Math.floor((T.lvlPush - 2.0) * 2.4) + 0.0 : ph; const strain = L.pushupPose(pusher, 12.6, 9.2, -Math.PI / 2, t > T.lvlPush ? frozen : ph, 1, 0.16); const surprised = ss(T.lvlPush, T.lvlPush + 0.12, t);
      setFace(pusher, { brow: lerp(-0.8, 1, surprised), squint: lerp(0.5 * strain, 0, surprised), mouth: lerp(0.15 + strain * 0.3, 0.75, surprised), smile: lerp(-0.4, 0.6, surprised), look: [0, lerp(0, 1, surprised)] }); }
    // bike
    { const x = bikeX(clamp(t, 3.0, 6)); bike.group.position.set(x, 0, 1.6); bike.group.rotation.y = -Math.PI / 2; bike.set(-x, (x - 29) / 0.9); L.cubeRide(cyclist, bike, t, 0.6); const joy = ss(T.lvlBike, T.lvlBike + 0.12, t); setFace(cyclist, { brow: lerp(-0.2, 1, joy), mouth: lerp(0.2, 0.8, joy), smile: lerp(0.2, 1, joy), blink: (t % 3.1) < 0.08 ? 1 : 0, look: [0, lerp(0, 0.8, joy)] }); }
    // finisher
    { const x = finX(clamp(t, 3.0, 7.8)); finisher.root.position.set(x, 0, -1.0); finisher.root.rotation.y = Math.PI / 2; const after = t - T.ribbon;
      if (after < 0) runPose(finisher, t * 1.6, 0.85); else { L.cheerPose(finisher, E.outBack(clamp(after / 0.14))); finisher.root.position.y = Math.sin(clamp(after / 0.3) * Math.PI) * 0.12; }
      if (t > 5.4) { finisher.root.rotation.y = faceTo(finisher, x, -1, camPos.x, camPos.z); resetPose(finisher); const h = t < 6 ? null : huss1(t, 0.02); if (h) { L.cheerPose(finisher, h.arm); finisher.root.position.y = h.hop; } else L.inhalePose(finisher, ss(5.4, 5.8, t)); }
      setFace(finisher, { brow: after > 0 ? 0.8 : -0.5, mouth: after > 0 ? 0.8 : 0.4, smile: after > 0 ? 0.9 : 0, squint: after > 0 ? 0 : 0.3 }); }
    // for Kevin's return (t ≥ 15.5) the runner, the push-up guy, the finisher and the walkers stand around the finish line
    const EXTRA = [[-0.5, 4.0], [-1.1, 4.3], [-1.65, 4.1], [-2.2, 4.2], [1.2, 3.9], [1.7, 4.3], [2.25, 4.0], [0.05, 4.4]];
    const gather = (R, k, lag) => { const [a, rr] = EXTRA[k]; const x = -14.9 + Math.cos(a) * rr, z = -1 + Math.sin(a) * rr; resetPose(R); R.root.position.set(x, Math.abs(z) > 3.5 ? 0.12 : 0, z); R.root.rotation.set(0, Math.atan2(-14.9 - x, -1 - z) * (t < 16.45 ? 0.2 : 1), 0);
      if (t < HUSS2[0] - 0.25) { idlePose(R, t + k); setFace(R, { smile: 0.3, brow: 0.3 }); } else { const h = huss2(t, lag); L.cheerPose(R, h.arm, { bend: h.arm }); R.root.position.y += h.hop; setFace(R, { mouth: 0.15 + h.mouth * 0.85, brow: -0.5, squint: 0.35, smile: 0.3 }); } };
    const late = t >= 15.5;
    // walkers
    for (const w of walkers) { const tt = Math.min(t, 5.4); const x = w.x + w.v * tt; w.R.root.position.set(x, 0.12, w.z); w.R.root.rotation.y = w.v > 0 ? Math.PI / 2 : -Math.PI / 2; if (t < 5.4) L.walkPose(w.R, tt * 0.95 + w.i * 0.3); else idlePose(w.R, t + w.i); setFace(w.R, { blink: ((t + w.i) % 3.3) < 0.08 ? 1 : 0, smile: 0.3 }); if (late) gather(w.R, w.i, 0.02 + w.i * 0.015); }
    if (late) { gather(runner, 5, 0.03); gather(pusher, 6, 0.05); gather(finisher, 7, 0.01); }
    // the crowd
    const kevPos = V(-14.9, 0, -1.0);
    for (const c of crowdAll) {
      const R = c.R; let x, y, z, base;
      if (c.kind === "street") {
        x = c.s.x; y = c.s.y; z = c.s.z; base = z > 0 ? Math.PI : 0;
        if (t >= 15.5) { const RING = [-0.25, -0.8, -1.35, -1.9, -2.45, 0.95, 1.45, 1.95, 2.5, 3.0, -2.9]; const a = RING[c.s.i % RING.length], rr = 2.7 + hash(c.s.i * 5.1) * 1.0; x = -14.9 + Math.cos(a) * rr; z = -1.0 + Math.sin(a) * rr; y = Math.abs(z) > 3.5 ? 0.12 : 0; base = Math.atan2(-14.9 - x, -1 - z); }
      }
      else { x = c.s.p.x; y = c.s.p.y; z = c.s.p.z; base = c.s.facing; }
      R.root.position.set(x, y, z);
      let tgt = null, mode = "idle";
      if (t >= 5.4 && t < 7.8) { tgt = camPos; mode = t < 6.0 ? "inhale" : "huss1"; }
      else if (t >= 16.45) { tgt = kevPos; mode = t < HUSS2[0] - 0.25 ? "turn" : "huss2"; }
      else if (t >= 4.6 && t < 5.4 && c.kind === "street") { tgt = V(finX(t), 0, -1); mode = "clap"; }
      let yaw = base;
      if (tgt) { const want = Math.atan2(tgt.x - x, tgt.z - z); let d = ((want - base + Math.PI * 3) % (Math.PI * 2)) - Math.PI; if (c.kind !== "street") d = clamp(d, -1.1, 1.1); const k = mode === "turn" ? E.inOutCub(inv(16.45 + c.lag * 3, 16.75 + c.lag * 3, t)) : 1; yaw = base + d * k; }
      R.root.rotation.y = yaw;
      let mouth = 0, brow = 0, smile = 0.25, blink = ((t + c.lag * 40) % 3.7) < 0.08 ? 1 : 0;
      if (mode === "idle") { idlePose(R, t + c.lag * 30); R.head.rotation.y = noise1(t * 0.4, c.lag * 50) * 0.35; mouth = c.kind === "street" && Math.sin(t * 7 + c.lag * 90) > 0.4 && (c.lag * 100) % 3 < 1 ? 0.3 : 0; }
      else if (mode === "clap") { const cl = Math.abs(Math.sin((t + c.lag) * 11)); for (const [S, s] of [[R.sides.L, 1], [R.sides.R, -1]]) { S.uarm.rotation.set(-0.9, 0, 0.1 * s); S.elbow.rotation.set(-0.9, 0, 0); S.uarm.rotation.y = -s * (0.25 + 0.25 * cl); } smile = 0.8; mouth = 0.4; brow = 0.6; }
      else if (mode === "inhale") { const a = ss(5.4 + c.lag, 5.85, t); L.inhalePose(R, a); brow = 0.7 * a; mouth = 0.25 * a; smile = 0; }
      else if (mode === "turn") { idlePose(R, t); brow = 0.4; mouth = 0.2; }
      else { const h = mode === "huss1" ? huss1(t, c.lag) : huss2(t, c.lag); L.cheerPose(R, h.arm, { bend: h.arm }); R.root.position.y = y + h.hop; mouth = 0.15 + h.mouth * 0.85; brow = -0.6 + 0.2 * (1 - h.mouth); smile = 0.3; blink = 0; }
      setFace(R, { mouth, brow, smile, blink, squint: mode.startsWith("huss") ? 0.35 : 0 });
    }
    // Kevin outside (from the door on)
    kevinT.root.visible = t >= T.door - 0.05;
    if (kevinT.root.visible) {
      const p = kevPath(clamp(t, T.door, 30)); kevinT.root.position.set(p[0], p[1], p[2]);
      if (t < 16.5) { const dir = t < 15.85 ? Math.atan2(0.4, 1.5) : Math.atan2(2.6, 2.5); kevinT.root.rotation.y = t < 16.3 ? dir : Math.PI / 2; runPose(kevinT, t * 1.9, 1); for (const [S, s] of [[kevinT.sides.L, 1], [kevinT.sides.R, -1]]) S.uarm.rotation.z += s * 0.5 * Math.abs(Math.sin(t * 12 + s)); setFace(kevinT, { brow: -1, mouth: 0.55, squint: 0.4, smile: -0.3 }); }
      else if (t < HUSS2[1]) { kevinT.root.rotation.y = Math.PI / 2 + ss(16.9, 17.3, t) * 0.6; L.kneesPose(kevinT, t, ss(16.42, 16.6, t)); const look = ss(16.95, 17.2, t); kevinT.neck.rotation.x -= look * 0.25; setFace(kevinT, { brow: lerp(-0.4, 1, look), mouth: 0.45 + 0.25 * Math.sin(t * 15), squint: lerp(0.6, 0, look), look: [lerp(0, -0.5, look), lerp(0.2, 0.6, look)] }); }
      else { const u = ss(HUSS2[1], HUSS2[1] + 0.35, t); kevinT.root.rotation.y = lerp(Math.PI / 2 + 0.6, 1.07, ss(HUSS2[1] + 0.3, HUSS2[2], t)); L.kneesPose(kevinT, t, 1 - u); if (u > 0.01) { resetPose(kevinT); const h = huss2(t, 0); L.cheerPose(kevinT, Math.max(u * 0.75, h.arm), { bend: 0.3, lean: 0.35 }); kevinT.root.position.y += h.hop * 0.6; } const pride = ss(T.lvlKevin, T.lvlKevin + 0.15, t); setFace(kevinT, { brow: lerp(0.5, 1, pride), mouth: lerp(0.5, 0.9, pride), smile: lerp(0.4, 1, pride), squint: 0, look: [0, 0.3] }); }
    }
    // door, ribbon, windows, pigeons, confetti
    const du = t - T.door; TW.door.rotation.y = du < 0 ? 0 : -(1.95 * (1 - Math.exp(-du * 9) * Math.cos(du * 14))) ; // slams open
    TW.setRibbon(t, T.ribbon);
    const amp = t < 10 ? hussAmp(t, HUSS1) : hussAmp(t, HUSS2);
    TW.rattle(t, amp > 0.002 ? () => Math.min(1, amp) : null);
    flRoof.set(t, HUSS1[1] + 0.05, V(0.35, 0, -1), { show: t < 10 });
    flStreet.set(t, HUSS1[2] + 0.06, V(-1, 0, 0.25), { speed: 6, show: t < 10 });
    flGranny.set(t, t < 10 ? 99 : HUSS2[1] + 0.05, V(0.4, 0, 1), { show: true });
    conf.forEach((b, i) => b.set(t, T.confetti + (i === 3 ? 1.2 : i * 0.08), { origin: confOrigins[i], speed: i === 3 ? 4 : 6.5, up: i === 3 ? 0.4 : 2.4, gravity: 2.2, drag: 2.4, life: 3.2, spread: 1 }));
  }

  /* =========================== ROOM: Kevin for instant t =========================== */
  const KSEAT = V(0.12, 0, -1.38);
  function roomCast(t, shot) {
    resetPose(kevinR); const R = kevinR;
    R.root.position.copy(KSEAT); R.root.rotation.set(0, 0, 0);
    const slump = t < 15.0 ? 1 : 1 - ss(15.0, 15.25, t) * 0.8;
    L.sitPose(R, slump, 0.45);
    // eat a chip every ~2.4 s (the arm travels bag → mouth), frozen by the scratch
    const bag = V(0.62, 0.62, -1.55); chips.position.copy(bag); chips.rotation.set(-0.25, -0.4, 0.15);
    const tc = t < 8.35 && t >= T.scratch ? T.scratch : t;                       // freeze on the scratch
    const cyc = ((tc - 7.0) % 2.4 + 2.4) % 2.4, toMouth = ss(0.3, 0.75, cyc) * (1 - ss(1.25, 1.65, cyc));
    const eating = t < 11.7 ? 1 : 1 - ss(11.7, 11.9, t);
    R.root.updateMatrixWorld(true);
    const mouthW = V(0, 0.12, 0.3).applyMatrix4(R.head.matrixWorld);
    const handT = bag.clone().add(V(-0.02, 0.12, 0.05)).lerp(mouthW, toMouth * eating);
    let phoneOn = false;
    if (t >= T.notif) { // grabs the phone from the armrest
      const g = ss(T.notif + 0.02, T.notif + 0.2, t);
      const pPhone = V(0.25, 0.92, -0.92).lerp(V(0.18, 0.95, -0.86), g);
      handT.lerp(pPhone.clone().add(V(0.06, -0.12, 0)), g); phoneOn = true;
    }
    armIK(R, R.sides.R, handT, handT.clone().add(V(0.6, -0.2, -0.3)));
    // left hand on the belly, or a lazy wave on « ça va… »
    const wave = ss(13.55, 13.75, t) * (1 - ss(14.15, 14.3, t));
    const lh = V(-0.05, 0.78, -1.1).lerp(V(-0.42, 1.1, -0.9).add(V(0, Math.sin(t * 9) * 0.04 * wave, 0)), wave);
    armIK(R, R.sides.L, lh, lh.clone().add(V(-0.6, -0.2, -0.3)));
    chip.visible = toMouth > 0.05 && toMouth < 0.98 && eating > 0.5; chip.position.copy(new THREE.Vector3().setFromMatrixPosition(R.sides.R.hand.matrixWorld)).add(V(0, -0.02, 0.05));
    // head: watching TV (camera side), then the slow turn to the lens, the sigh, « ça va… »
    const turn = ss(T.lookCam, T.lookCam + 0.6, t), away = ss(13.45, 13.7, t) * (1 - ss(14.2, 14.3, t));
    R.neck.rotation.y = lerp(0.32, 0, turn) - away * 0.35 + (t >= T.notif ? ss(T.notif, T.notif + 0.12, t) * -0.25 : 0);
    const sigh = ss(12.3, 12.6, t) * (1 - ss(12.75, 13.1, t)); R.chest.rotation.x -= sigh * 0.08; R.sides.L.shoulder.position.y = 0.26 + sigh * 0.05; R.sides.R.shoulder.position.y = 0.26 + sigh * 0.05;
    const chew = t < 11.7 ? (Math.sin(t * 13) * 0.5 + 0.5) * 0.22 * (toMouth < 0.2 ? 1 : 0.3) : 0;
    const talk = lipFlap(t, CLIPS.kevin);
    const blink = (t > 12.05 && t < 12.15) || (t % 3.1) < 0.07 ? 1 : 0;
    let face = { blink: Math.max(blink, 0.42 * (1 - turn * 0.4)), brow: -0.15, mouth: chew + talk, smile: -0.2, look: [lerp(0.45, 0, turn), -0.1] };
    if (t > 12.3) face = { ...face, look: [lerp(0, -0.7, away), lerp(0.9 * sigh, 0, away)], brow: lerp(-0.1, 0.5, sigh) - away * 0.2, browTilt: 0.6 * away, smile: -0.4, blink: Math.max(blink, 0.3) };
    if (t >= T.notif) face = { blink: 0, brow: 0.6, mouth: 0.1, smile: 0, look: [0.4, -0.8] };
    if (t >= 15.0) { const r = ss(15.0, 15.08, t); face = { blink: 0, brow: lerp(0.6, 1.2, r), mouth: lerp(0.1, 0.85, r), smile: lerp(0, 0.5, r), look: [0, -0.2], squint: 0 }; }
    setFace(R, face);
    // the phone: on the armrest (face up), then in the hand
    if (!phoneOn) { phone.group.position.set(0.95, 0.715, -1.55); phone.group.rotation.set(-Math.PI / 2, 0, 0.3); }
    else { const g = ss(T.notif + 0.02, T.notif + 0.2, t); phone.group.position.copy(V(0.95, 0.715, -1.55).lerp(V(0.13, 1.0, -0.82), g)); phone.group.rotation.set(lerp(-Math.PI / 2, 0.42, g), Math.PI + lerp(0, 0.12, g), lerp(0.3, 0, g)); }
    const lit = t >= T.notif ? 1 : 0; phone.draw("seance", null, 0, { brightness: lit, time: "17:48" });
    phoneLight.intensity = lit * 0.9; phoneLight.position.copy(phone.group.position).add(V(0, 0.1, -0.15));
    // sneakers: socks → red sneakers in one go
    const on = t >= T.shoes; kevinR.M.shoe.color.setHex(on ? 0xd8453b : 0xeeeeea); for (const [s, l] of sneakerSoles) { s.visible = on; l.visible = on; }
    // spider coming down on its thread
    const sy = 0.62 - 0.36 * E.outCub(ss(10.6, 11.2, t)) + Math.sin(t * 2.3) * 0.006; spider.position.set(1.47, sy, 1.0); thread.position.set(1.47, (1.4 + sy) / 2, 1.0); thread.scale.y = 1.4 - sy; spider.rotation.y = t * 0.6;
    drawTV(t); tvLight.intensity = 2.0 + noise1(t * 6, 3) * 0.6;
  }

  /* =========================== SHOTS =========================== */
  const CAM = {};
  // 0 — aerial dive onto the runner (motion from frame 0: spiral + plunge)
  CAM.dive = (t) => {
    const u = clamp(t / 2.3), s = 0.2 * u + 0.8 * u * u * u;
    const rp = V(runnerX(t), 0.95, -1.5);
    const r = 60 * Math.pow(4.6 / 60, s), el_ = lerp(1.3, 0.14, E.inOutSine(s)), az = lerp(-0.7, 1.0, E.outQuad(s));
    const pos = rp.clone().add(V(Math.sin(az) * Math.cos(el_) * r, Math.sin(el_) * r, Math.cos(az) * Math.cos(el_) * r));
    const tgt = V(rp.x - 3, 0, -2).lerp(rp.clone().add(V(0, 0.35, 0)), E.inOutCub(clamp(s * 1.1)));
    const land = shake(t, [[2.3, 0.09, 0.45]]);
    pos.add(V(land[0], land[1], 0)).add(hand(t, 1, 0.02 * u));
    aim(camT, pos, tgt, lerp(44, 40, s), lerp(0.2, -0.04, s) + land[2] * 0.4);
    sunOn(V(rp.x - 2, 0, 0), lerp(34, 9, s));
    tilt.set(lerp(2.6, 0.9, s), 0.5, lerp(0.1, 0.17, s), 0.3);
    return { focusR: runner, hud: "run" };
  };
  CAM.pushup = (t) => {
    const u = inv(3.0, 3.9, t);
    const pos = V(8.2 + u * 0.3, 0.8, 7.75 + u * 0.12).add(hand(t, 2, 0.01)); const tgt = V(12.1, 0.55, 9.2);
    const kick = t > T.lvlPush ? Math.exp(-(t - T.lvlPush) * 7) : 0;
    aim(camT, pos, tgt, 40 - 7 * kick - u * 3, 0.07);
    sunOn(V(12, 0, 9), 6); tilt.set(1.4, 0.48, 0.14, 0.3);
    return { hud: "push" };
  };
  CAM.bike = (t) => {
    const x = bikeX(t);
    const pos = V(x - 2.6, 1.2, -3.4).add(hand(t, 3, 0.02)); const tgt = V(x - 0.15, 1.42, 1.6);
    aim(camT, pos, tgt, 36, 0.03);
    sunOn(V(x, 0, 0), 9); tilt.set(1.3, 0.5, 0.15, 0.3);
    return { hud: "bike" };
  };
  CAM.finish = (t) => {
    const u = inv(4.8, 5.4, t);
    const pos = V(-10.4 - u * 0.4, 1.05, 0.2).add(hand(t, 4, 0.02)); const tgt = V(-15.3, 1.35, -0.9);
    aim(camT, pos, tgt, 34 - u * 3, 0.02);
    sunOn(V(-14, 0, 0), 9); tilt.set(1.1, 0.5, 0.17, 0.3);
    return { hud: "fin" };
  };
  CAM.townWide = (t) => {
    const u = inv(5.4, 6.0, t);
    const pos = V(-3.0 - u * 0.8, 2.6, 3.3).add(hand(t, 5, 0.015)); const tgt = V(-11.6, 2.9, -3.3);
    aim(camT, pos, tgt, 54 - u * 6, 0);
    sunOn(V(-10, 0, -1), 13); tilt.set(1.6, 0.5, 0.13, 0.3);
    return {};
  };
  const hussKick = (t, h, k = 1) => (t >= h ? Math.exp(-(t - h) * 7) * k : 0);
  CAM.hussFacade = (t) => {
    const k = hussKick(t, HUSS1[0]); const sh = shake(t, [[HUSS1[0], 0.14, 0.45]]);
    const pos = V(-10.4 + sh[0], 1.7 + sh[1], 2.6); const tgt = V(-10.5, 5.3, -5.2);
    aim(camT, pos, tgt, 56 - 9 * k, sh[2] * 0.3);
    sunOn(V(-10.5, 4, -5), 10); tilt.set(0.9, 0.5, 0.2, 0.3);
    return {};
  };
  CAM.hussRoof = (t) => {
    const k = hussKick(t, HUSS1[1]); const sh = shake(t, [[HUSS1[1], 0.14, 0.45]]);
    const pos = V(-10.8 + sh[0], 1.1 + sh[1], -4.6); const tgt = V(-11.0, 8.3, 5.4);
    aim(camT, pos, tgt, 58 - 9 * k, 0.12 + sh[2] * 0.3);
    sunOn(V(-11, 6, 5), 12); tilt.set(0.8, 0.5, 0.22, 0.3);
    return {};
  };
  CAM.hussStreet = (t) => {
    const z = E.outExpo(inv(HUSS1[2] + 0.02, HUSS1[2] + 0.16, t)); const sh = shake(t, [[HUSS1[2], 0.1, 0.6]]);
    const head = L.headTop(bernard, 0.3);
    const pos = V(-5.2 + sh[0], 1.45 + sh[1], -1.0); const tgt = V(-9.0, 1.5, 0.5).lerp(head.clone().add(V(0, 0.12, 0)), z);
    aim(camT, pos, tgt, lerp(58, 27, z), sh[2] * 0.5);
    sunOn(V(-8, 0, 0), 9); tilt.set(lerp(1.0, 2.0, z), 0.5, 0.15, 0.3);
    return {};
  };
  CAM.door = (t) => {
    const k = kevPath(clamp(t, T.door, 30)); const kp = V(k[0], 1.0, k[2]);
    const u = ss(15.7, 16.15, t);
    const pos = V(-15.6, 0.45, -1.3).add(hand(t, 6, 0.02)); const tgt = V(-19.2, 1.2, -5.1).lerp(kp, u);
    const sh = shake(t, [[T.door, 0.06, 0.3]]);
    aim(camT, pos.add(V(sh[0], sh[1], 0)), tgt, 50, 0.08 + sh[2]);
    sunOn(V(-18.5, 0, -3), 7); tilt.set(1.0, 0.5, 0.16, 0.3);
    return {};
  };
  CAM.line = (t) => {
    const u = inv(16.2, 16.8, t);
    const pos = V(-11.4 - u * 0.5, 1.0, 0.45).add(hand(t, 7, 0.02)); const tgt = V(-15.3 + u * 0.4, 1.05, -1.0);
    aim(camT, pos, tgt, 48 - u * 5, -0.02);
    sunOn(V(-15, 0, -1), 7); tilt.set(1.1, 0.5, 0.16, 0.3);
    return { hud: "kev" };
  };
  CAM.huss2Wide = (t) => {
    const k = hussKick(t, HUSS2[0]); const sh = shake(t, [[HUSS2[0], 0.12, 0.45]]);
    const pos = V(-10.6 + sh[0], 3.4 + sh[1], 2.4); const tgt = V(-14.9, 1.1, -1.4);
    aim(camT, pos, tgt, 56 - 8 * k, sh[2] * 0.3);
    sunOn(V(-12, 0, -1), 12); tilt.set(1.4, 0.5, 0.15, 0.3);
    return { hud: "kev" };
  };
  CAM.huss2Granny = (t) => {
    const z = E.outExpo(inv(HUSS2[1] + 0.02, HUSS2[1] + 0.15, t)); const sh = shake(t, [[HUSS2[1], 0.1, 0.6]]);
    const head = L.headTop(granny, 0.3);
    const pos = V(-12.2 + sh[0], 3.3 + sh[1], -0.6); const tgt = head.clone().add(V(0, -0.9, 0)).lerp(head.clone().add(V(0, 0.08, 0)), z);
    aim(camT, pos, tgt, lerp(50, 19, z), sh[2] * 0.4);
    sunOn(head.clone().setY(3), 8); tilt.set(lerp(1.0, 2.0, z), 0.5, 0.16, 0.3);
    return {};
  };
  CAM.kevinHero = (t) => {
    const u = inv(18.0, 18.4, t); const sh = shake(t, [[HUSS2[2], 0.08, 0.4]]);
    const pos = V(-11.7 + sh[0] + u * 0.3, 0.6 + sh[1], 0.75 + u * 0.2); const tgt = V(-14.9, 1.25, -1.0);
    aim(camT, pos, tgt, 46 - 6 * hussKick(t, HUSS2[2]), -0.08 + sh[2] * 0.3);
    sunOn(V(-14.5, 0, -1), 8); tilt.set(0.9, 0.5, 0.2, 0.3);
    return { hud: "kev" };
  };
  CAM.app = (t) => {
    const u = inv(18.4, 19.8, t);
    aim(camT, V(-8.2 - u * 0.5, 2.8, 4.4), V(-14.2, 1.6, -1.6), 50, 0);
    sunOn(V(-12, 0, -1), 12); tilt.set(1.4, 0.5, 0.15, 0.3);
    return {};
  };
  CAM.end = (t) => {
    const u = inv(19.8, 22, t);
    aim(camT, V(-6 + u * 1.5, 46 - u * 3, 18), V(-9, 0, -2), 42, 0.12);
    sunOn(V(-9, 0, 0), 34); tilt.set(3, 0.5, 0.06, 0.3);
    return {};
  };
  // room shots
  const KH = () => V(0.1, 1.15, -1.3);
  CAM.kevinWide = (t) => {
    const u = inv(7.8, 9.15, t); const sh = shake(t, [[T.scratch, 0.05, 0.25]]);
    const punch = t < 7.95 ? 1 - E.outCub(inv(7.8, 7.95, t)) : 0;
    aim(camR, V(1.25 + sh[0], 1.2 + sh[1], 1.45 - u * 0.2), V(0.32, 0.88, -1.3), 46 + punch * 8, sh[2]);
    tilt.set(0.8, 0.5, 0.2, 0.3); return { hud: "kev" };
  };
  const kHead = () => L.headTop(kevinR, 0.22);
  CAM.kevinMed = (t) => {
    const u = inv(9.15, 10.5, t); const h = kHead();
    aim(camR, h.clone().add(V(0.75 - u * 0.12, 0.05, 2.25 - u * 0.2)).add(hand(t, 9, 0.008)), h.clone().add(V(0, -0.3, 0)), 40, 0.03);
    tilt.set(1.0, 0.52, 0.16, 0.3); return { hud: "kev" };
  };
  CAM.dumbbell = (t) => {
    const u = inv(10.5, 11.4, t);
    aim(camR, V(1.0 + u * 0.06, 0.36 - u * 0.03, 0.12 + u * 0.1), V(1.55, 0.16, 1.05), 38 - u * 5, 0.04);
    tilt.set(1.4, 0.48, 0.1, 0.25); return {};
  };
  CAM.kevinPush = (t) => {
    const u = E.inOutSine(inv(11.4, 14.35, t)); const h = kHead();
    const pos = h.clone().add(V(0.0, -0.05, 2.6)).lerp(h.clone().add(V(0.0, 0.0, 1.95)), u);
    aim(camR, pos, h.clone().add(V(0, lerp(-0.32, -0.16, u), 0)), lerp(42, 33, u), 0);
    tilt.set(lerp(0.9, 1.3, u), 0.52, lerp(0.18, 0.13, u), 0.3); return { hud: "kev" };
  };
  CAM.phone = (t) => {
    const u = inv(14.35, 15.0, t);
    phone.group.updateMatrixWorld(true);
    const p = new THREE.Vector3().setFromMatrixPosition(phone.screen.matrixWorld);
    const n = new THREE.Vector3(0, 0, 1).transformDirection(phone.group.matrixWorld);
    const upv = new THREE.Vector3(0, 1, 0).transformDirection(phone.group.matrixWorld);
    camR.up.copy(upv);
    camR.position.copy(p).addScaledVector(n, 0.62 - u * 0.06).addScaledVector(upv, -0.02); camR.lookAt(p.clone().addScaledVector(upv, -0.015)); camR.rotateZ(0.05);
    camR.fov = 38; camR.updateProjectionMatrix(); camR.updateMatrixWorld();
    tilt.set(0.9, 0.5, 0.3, 0.25); return {};
  };
  CAM.react = (t) => {
    const u = inv(15.0, 15.3, t); const h = kHead();
    aim(camR, h.clone().add(V(0.03, -0.02, 2.5 - u * 0.3)), h.clone().add(V(0, -0.16, 0)), 30, 0);
    tilt.set(1.0, 0.52, 0.14, 0.3); return {};
  };
  CAM.shoes = (t) => {
    const u = inv(15.3, 15.6, t); const sh = shake(t, [[T.shoes, 0.03, 0.3]]);
    kevinR.root.updateMatrixWorld(true);
    const f = new THREE.Vector3().setFromMatrixPosition(kevinR.sides.L.ankle.matrixWorld).add(new THREE.Vector3().setFromMatrixPosition(kevinR.sides.R.ankle.matrixWorld)).multiplyScalar(0.5);
    aim(camR, f.clone().add(V(0.42 + sh[0], 0.2 + sh[1], 0.95)), f.clone().add(V(0, 0.08, 0)), 38 - 5 * u, 0);
    tilt.set(1.0, 0.5, 0.16, 0.3); return {};
  };
  const ROOMSHOTS = new Set(["kevinWide", "kevinMed", "dumbbell", "kevinPush", "phone", "react", "shoes"]);

  /* =========================== update =========================== */
  const hideAll = () => { for (const h of [hudRun, hudPush, hudBike, hudFin, hudKev]) h.update(0, { show: 0 }); };
  function hussText(t) {
    const seq = t < 12 ? HUSS1 : HUSS2;
    const POS = seq === HUSS1 ? [[205, 214, -7, 1], [232, 250, 6, 1.12], [215, 232, -3, 1.28]] : [[205, 214, -7, 1], [232, 250, 6, 1.12], [660, 232, -3, 1.2]];
    huss.forEach((n, i) => {
      const h = seq[i], u = t - h, next = seq[i + 1] ?? seq[2] + 0.5;
      const vis = !thumbMode && u >= -0.02 && t < next + 0.1;
      n.style.display = vis ? "block" : "none"; if (!vis) return;
      const pop = E.outBackS(clamp((u + 0.02) / 0.14)); const decay = Math.exp(-Math.max(0, u) * 5);
      const out = ss(next - 0.02, next + 0.1, t);
      const jx = noise1(t * 40, i) * (2 + 10 * decay), jy = noise1(t * 43, i + 5) * (2 + 10 * decay);
      const [y, x, rot, sc] = POS[i];
      n.style.opacity = (1 - out).toFixed(3);
      n.style.transform = `translate(${(x + jx).toFixed(1)}px, ${(y + jy - out * 40).toFixed(1)}px) translate(-50%, -50%) rotate(${(rot + noise1(t * 30, i + 9) * 3 * decay).toFixed(2)}deg) scale(${(sc * lerp(2.4, 1, pop) * (1 + 0.08 * decay) * (1 - out * 0.3)).toFixed(3)})`;
    });
  }
  const shotAt = t => SHOTS.find(s => t >= s[0] && t < s[1]) || SHOTS[SHOTS.length - 1];

  function update(t) {
    const [t0, t1, name] = shotAt(t);
    hideAll();
    let info = {};
    if (ROOMSHOTS.has(name)) {
      stage.setShot(room, camR);
      roomCast(t, name);
      kevinR.head.visible = name !== "phone";
      info = CAM[name](t);
      look.gain = [1.0, 0.97, 1.0]; look.lift = [0.015, 0.01, 0.02]; look.sat = 0.95; look.contrast = 1.06; look.vig = 1.15; look.grain = 0.05; look.ca = 0.18;
      if (name === "kevinPush") { const sil = ss(11.4, 12.0, t) * (1 - ss(12.8, 13.2, t)); look.sat = 0.95 - 0.15 * sil; }
      if (name === "kevinWide" && t < T.scratch + 0.06) look.flash = 0.25 * (1 - inv(T.scratch, T.scratch + 0.06, t));
      if (name === "phone") { look.vig = 1.3; }
    } else {
      stage.setShot(town, camT);
      // the crowd faces the lens of the current shot: compute that shot's camera first with everyone in place
      const camFn = CAM[name];
      townCast(t, name, V(0, 0, 0));
      info = camFn(t);
      townCast(t, name, camT.position.clone());
      info = camFn(t);
      look.gain = [1.06, 1.0, 0.92]; look.lift = [0.02, 0.012, 0.0]; look.sat = 1.1; look.contrast = 1.05; look.vig = 0.75; look.grain = 0.035; look.ca = 0.15;
      if (name === "app") { look.blur = 3.5; look.gain = [0.55, 0.52, 0.5]; }
      if (name === "end") { look.blur = 4; look.fade = lerp(0.42, 0.3, inv(19.8, 21, t)); }
      if (name === "townWide") look.contrast = 1.08;
      if (name.startsWith("huss")) { const hits = t < 12 ? HUSS1 : HUSS2; look.flash = 0.12 * hussAmp(t, hits) * (hits.some(h => t >= h && t < h + 0.05) ? 1 : 0); look.flashColor = [1, 0.95, 0.85]; }
    }
    // cut flashes (whip) into the app and the end card
    if (name === "app" && t < 18.5) look.blur = lerp(12, 3.5, inv(18.4, 18.5, t));
    if (name === "end" && t < 19.9) look.flash = 0.0;

    // HUD over heads
    const cam = ROOMSHOTS.has(name) ? camR : camT;
    const headPx = (R, up = 0.62) => project(L.headTop(R, up), cam);
    if (info.hud === "run" && t >= T.xpRunner) { const p = headPx(runner); hudRun.update(t, { x: p.x, y: p.y, show: E.outCub(inv(T.xpRunner, T.xpRunner + 0.18, t)), fill: lerp(0.22, 0.48, inv(T.xpRunner, 3.0, t)), xpPulse: T.xpRunner + 0.12 }); }
    if (info.hud === "push") { const p = headPx(pusher, 0.7); hudPush.update(t, { x: clamp(p.x, 120, 380), y: clamp(Math.min(p.y, 215), 150, 700), show: 1, fill: lerp(0.55, 1, ss(3.0, T.lvlPush - 0.05, t)), lvlAt: T.lvlPush, xpPulse: 3.0 + Math.floor((t - 3.0) * 2.4) / 2.4 }); }
    if (info.hud === "bike") { const p = headPx(cyclist, 0.75); hudBike.update(t, { x: clamp(p.x, 110, 390), y: clamp(p.y, 220, 700), show: 1, fill: lerp(0.5, 1, ss(3.9, T.lvlBike - 0.04, t)), lvlAt: T.lvlBike }); }
    if (info.hud === "fin") { const p = headPx(finisher, 0.7); hudFin.update(t, { x: clamp(p.x, 110, 390), y: clamp(p.y, 220, 700), show: 1, fill: lerp(0.7, 1, ss(4.8, T.lvlFinish - 0.04, t)), lvlAt: T.lvlFinish }); }
    if (info.hud === "kev") {
      const R = ROOMSHOTS.has(name) ? kevinR : kevinT; const p = headPx(R, 0.62);
      const show = name === "kevinWide" ? E.outCub(inv(T.tagKevin, T.tagKevin + 0.2, t)) : 1;
      const fill = t < 16 ? 0.0 : ss(T.xpKevin0, T.xpKevin1, t);
      hudKev.update(t, { x: clamp(p.x, 100, 400), y: clamp(p.y, 200, 700), show, fill, lvlAt: T.lvlKevin, scale: name === "kevinPush" ? lerp(1.35, 1.6, inv(11.4, 14.3, t)) : 1.35, xpPulse: t > 16 ? T.xpKevin0 + 0.05 : -1 });
    }
    // app phone (DOM, the real capture)
    const appOn = name === "app";
    phoneDom.style.display = appOn ? "block" : "none";
    if (appOn) {
      const u = E.outBackS(clamp((t - 18.4) / 0.32)); const z = lerp(1, 1.05, inv(18.7, 19.8, t));
      phoneDom.style.transform = `translate(${89}px, ${lerp(980, 196, u).toFixed(1)}px) rotate(${lerp(-12, -2, u).toFixed(2)}deg) scale(${z.toFixed(3)})`;
    }
    const inHuss = (t > HUSS1[0] - 0.05 && t < HUSS1[2] + 0.6) || (t > HUSS2[0] - 0.05 && t < HUSS2[2] + 0.4);
    caps.update(t, { hidden: thumbMode || inHuss || name === "phone" });
    hussText(t);
    card.update(t, T.end + 0.12);
    thumbEl.style.display = thumbMode ? "block" : "none";
  }

  return {
    duration: DURATION, fps: 30,
    update,
    thumb() { thumbMode = true; stage.renderAt(12.25, 2); thumbMode = false; },
  };
}
