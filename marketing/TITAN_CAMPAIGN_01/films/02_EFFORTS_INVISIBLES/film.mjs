// Film 02 — LES EFFORTS INVISIBLES (22 s). Five sets: bedroom, hall, quay (night rain → blue hour → sunrise),
// country road (bike, frost), empty gym. Shots, voice and hits come from timeline.mjs.
import { P, loadVoices, endCard, makePhone, burst, kf, RoundedBoxGeometry } from "../../engine/kit.mjs";
import { runPose, makeBike, ridePose } from "../../engine/rig.mjs";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import {
  THREE, V, clamp, lerp, inv, ss, E, noise1, hash, resetPose, legIK, armIK, worldOf, std, mk, glowTex, bokehTex, sprite, canvasTex, noiseTex, aim, handheld,
  makeHand, makeForearm, aimArm, makeShoe, laceEnd, makeAthlete, swingTail, snap, applyBlend, soleMin, makeBreath, makeRain, makeWetGround, makeWater, makeSky, makeCone, quietCaptions,
} from "./lib.mjs";
import { DURATION, SHOTS, shotAt, T, VO, K, beat } from "./timeline.mjs";

const CSS = `
.cap02 { position:absolute; left:34px; right:104px; display:flex; flex-wrap:wrap; justify-content:center; gap:0 .26em; text-align:center;
  font-family:Archivo, sans-serif; font-weight:600; font-stretch:100%; font-size:25px; line-height:1.25; letter-spacing:.005em; color:rgba(241,240,235,.97);
  text-shadow:0 1px 2px rgba(0,0,0,.95), 0 2px 8px rgba(0,0,0,.9), 0 0 18px rgba(0,0,0,.75), 0 0 40px rgba(0,0,0,.55); }
.cap02 .w { display:inline-block; opacity:0; }
.thumb02 { position:absolute; left:30px; right:100px; top:540px; text-align:left; }
.thumb02 b { display:block; font-weight:900; font-stretch:72%; font-size:66px; line-height:.9; letter-spacing:.005em; text-transform:uppercase; color:#F1F3EF; text-shadow:0 2px 24px rgba(0,0,0,.6); }
.thumb02 small { display:block; margin-top:14px; font-weight:600; font-size:16px; letter-spacing:.2em; text-transform:uppercase; color:rgba(241,243,239,.8); }
.endcard .disp { text-transform:none !important; font-size:40px !important; max-width:400px !important; }
`;

const SODIUM = 0xffa04a, SKIN = 0xb98066;

export default async function (stage) {
  const { renderer, bloom, look, ui } = stage;
  const st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  /* =========================================================== ROOM: the alarm clock =========================================================== */
  const room = (() => {
    const scene = new THREE.Scene(); scene.background = new THREE.Color(0x020304);
    const cam = new THREE.PerspectiveCamera(32, 540 / 960, 0.02, 40);
    scene.add(new THREE.HemisphereLight(0x223040, 0x050505, 0.12));
    const moon = new THREE.DirectionalLight(0x7f9fc4, 0.35); moon.position.set(-2, 2.5, -2.5); scene.add(moon);
    const wood = canvasTex(512, 256, (g, w, h) => { g.fillStyle = "#2a1f18"; g.fillRect(0, 0, w, h); for (let i = 0; i < 140; i++) { const y = hash(i * 3.3) * h; g.strokeStyle = `rgba(${hash(i) > 0.5 ? "0,0,0" : "90,70,55"},${0.08 + hash(i * 1.7) * 0.18})`; g.lineWidth = 1 + hash(i * 2.1) * 3; g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= w; x += 32) g.lineTo(x, y + Math.sin(x * 0.01 + i) * 4); g.stroke(); } });
    const woodM = std(0xffffff, 0.62, 0, { map: wood });
    mk(new RoundedBoxGeometry(0.62, 0.035, 0.42, 2, 0.008), woodM, scene, 0, 0.6, 0);
    mk(new THREE.BoxGeometry(0.6, 0.58, 0.4), std(0x1a1410, 0.6), scene, 0, 0.3, -0.005);
    mk(new THREE.BoxGeometry(0.5, 0.004, 0.01), std(0x3a3a3a, 0.3, 0.8), scene, 0, 0.5, 0.2);
    // bed and sheet on the left
    const sg = new THREE.PlaneGeometry(1.6, 2.2, 60, 60); { const p = sg.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, Math.sin(x * 7 + y * 3) * 0.02 + noise1(x * 5 + 3, 2) * 0.025 + noise1(y * 4, 5) * 0.02); } sg.computeVertexNormals(); }
    const sheet = mk(sg, std(0x8a9096, 0.95), scene, -1.15, 0.62, -0.2); sheet.rotation.x = -Math.PI / 2 + 0.03;
    // alarm clock
    const clock = new THREE.Group(); clock.position.set(0.04, 0.6175, -0.02); clock.rotation.y = -0.22; scene.add(clock);
    mk(new RoundedBoxGeometry(0.18, 0.085, 0.08, 4, 0.014), std(0x0c0d0e, 0.55), clock, 0, 0.0425, 0);
    mk(new RoundedBoxGeometry(0.1, 0.012, 0.03, 2, 0.005), std(0x1a1b1c, 0.5), clock, 0, 0.088, -0.005);
    mk(new THREE.PlaneGeometry(0.16, 0.064), std(0x050505, 0.4, 0.1), clock, 0, 0.0425, 0.0405);
    const led = canvasTex(512, 200, () => {});
    const ledCtx = led.image.getContext("2d");
    const SEG = { 0: "abcdef", 1: "bc", 2: "abged", 6: "afedcg" };
    function drawLED(on, dim) {
      const g = ledCtx; g.clearRect(0, 0, 512, 200); g.fillStyle = "#000"; g.fillRect(0, 0, 512, 200);
      const digit = (x, d) => { const segs = { a: [x + 14, 24, 72, 14], b: [x + 86, 34, 14, 66], c: [x + 86, 110, 14, 66], d: [x + 14, 172, 72, 14], e: [x, 110, 14, 66], f: [x, 34, 14, 66], g: [x + 14, 98, 72, 14] };
        for (const [k, r] of Object.entries(segs)) { const lit = SEG[d].includes(k); g.fillStyle = lit && on ? `rgba(255,${40 + 20 * dim},${30},${0.95 * dim})` : "rgba(255,40,30,.07)"; g.beginPath(); g.roundRect(r[0], r[1], r[2], r[3], 6); g.fill(); } };
      digit(40, "6"); g.fillStyle = on ? `rgba(255,50,30,${0.9 * dim})` : "rgba(255,40,30,.07)"; g.beginPath(); g.arc(178, 70, 8, 0, 7); g.fill(); g.beginPath(); g.arc(178, 140, 8, 0, 7); g.fill();
      digit(214, "1"); digit(350, "2"); led.needsUpdate = true;
    }
    const ledM = new THREE.MeshBasicMaterial({ map: led, toneMapped: false, transparent: true, blending: THREE.AdditiveBlending, color: new THREE.Color(1.5, 1.5, 1.5) });
    mk(new THREE.PlaneGeometry(0.15, 0.0586), ledM, clock, 0, 0.0425, 0.0415, { cast: false });
    const ledLight = new THREE.PointLight(0xff3020, 0.5, 1.6, 2); ledLight.position.set(0, 0.03, 0.06); clock.add(ledLight);
    // a glass of water, a book, a charger cable
    const glass = mk(new THREE.CylinderGeometry(0.034, 0.03, 0.11, 24, 1, true), new THREE.MeshStandardMaterial({ color: 0x9aa4aa, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.28, side: THREE.DoubleSide }), scene, -0.14, 0.672, -0.1);
    mk(new THREE.CylinderGeometry(0.031, 0.029, 0.06, 24), new THREE.MeshStandardMaterial({ color: 0x6a7a85, roughness: 0.05, transparent: true, opacity: 0.25 }), scene, -0.14, 0.648, -0.1);
    void glass;
    const book = mk(new RoundedBoxGeometry(0.16, 0.025, 0.22, 2, 0.004), std(0x2b3036, 0.8), scene, 0.2, 0.63, -0.08); book.rotation.y = -0.2;
    // window far behind: soft vertical blinds of blue night light
    const blinds = canvasTex(256, 256, (g) => { g.fillStyle = "#000"; g.fillRect(0, 0, 256, 256); for (let x = 0; x < 256; x += 22) { const gr = g.createLinearGradient(x, 0, x + 22, 0); gr.addColorStop(0, "rgba(120,150,190,.0)"); gr.addColorStop(0.5, "rgba(120,150,190,.5)"); gr.addColorStop(1, "rgba(120,150,190,0)"); g.fillStyle = gr; g.fillRect(x, 0, 22, 256); } g.filter = "blur(6px)"; });
    const win = mk(new THREE.PlaneGeometry(1.4, 1.8), new THREE.MeshBasicMaterial({ map: blinds, color: 0x4a5e78, transparent: true, blending: THREE.AdditiveBlending }), scene, -0.6, 1.2, -2.6, { cast: false });
    void win;
    // the arm that stops it
    const sleeve = std(0x30353b, 0.95);
    const skin = std(SKIN, 0.55);
    const arm = makeForearm(skin, sleeve, { side: -1, sleeveLen: 0.22, sleeveR: 0.052 }); scene.add(arm.group);
    const upper = mk(new THREE.CylinderGeometry(0.06, 0.052, 0.32, 14), sleeve, scene);
    const handPath = kf([[1.12, [0.55, 0.95, 0.42]], [1.5, [0.09, 0.735, 0.02], "outCub"], [1.6, [0.07, 0.705, 0.0], "inQuad"], [1.72, [0.075, 0.712, 0.005], "outQuad"], [2.0, [0.085, 0.708, 0.01], "inOutSine"]]);
    return {
      scene, cam,
      update(t) {
        const ringing = t >= K.alarmOn && t < K.slap;
        const blink = ringing ? ((t - K.alarmOn) % 0.5) < 0.3 : true;
        drawLED(blink, t >= K.slap ? 0.8 : 1);
        ledLight.intensity = blink ? (t >= K.slap ? 0.16 : 0.2) : 0.03;
        const vis = t > 1.1; arm.group.visible = upper.visible = vis;
        if (vis) {
          const w = V(...handPath(t)); const press = 1 - ss(K.slap - 0.04, K.slap + 0.06, t) * 0 ;
          const elbow = w.clone().add(V(0.22, 0.12, 0.17));
          aimArm(arm, elbow, w, -1.4);
          arm.hand.set({ curl: lerp(0.15, 0.32, ss(K.slap, 2.0, t)), spread: 0.06, thumb: 0.15 });
          const sh = elbow.clone().add(V(0.12, 0.28, 0.1)); upper.position.copy(elbow).lerp(sh, 0.5); upper.quaternion.setFromUnitVectors(V(0, 1, 0), sh.clone().sub(elbow).normalize());
          void press;
        }
        // camera: low at the table, a slow breathing drift; a tiny jolt on the slap
        const j = t > K.slap && t < K.slap + 0.25 ? Math.sin((t - K.slap) * 60) * 0.0015 * (1 - (t - K.slap) / 0.25) : 0;
        aim(cam, V(-0.1 + t * 0.01, 0.8 + j, 0.56 - t * 0.02), V(0.04, 0.67, -0.02), { fov: 36, t, shake: 0.35, seed: 1 });
      },
      grade(t) {
        Object.assign(look, { lift: [0.0, 0.004, 0.012], gamma: [0.96, 1, 1.05], gain: [1.0, 1.0, 1.06], sat: 0.6, contrast: 1.14, grain: 0.075, grainSize: 1.7, vig: 1.35, ca: 0.25 });
        look.fade = ss(0.0, 0.5, t);
        bloom.strength = 0.55; bloom.radius = 0.55; bloom.threshold = 0.9; renderer.toneMappingExposure = 1.0;
      },
    };
  })();

  /* =========================================================== HALL: lacing the shoes =========================================================== */
  const hall = (() => {
    const scene = new THREE.Scene(); scene.background = new THREE.Color(0x05070a);
    const cam = new THREE.PerspectiveCamera(30, 540 / 960, 0.02, 40);
    scene.add(new THREE.HemisphereLight(0x3a4a5c, 0x080706, 0.25));
    const win = new THREE.DirectionalLight(0xa8bcd2, 2.6); win.position.set(-0.6, 1.5, 1.7);
    const rim = new THREE.DirectionalLight(0x6f8cae, 1.6); rim.position.set(1.2, 0.8, -1.6); scene.add(rim); win.castShadow = true; win.shadow.mapSize.set(1024, 1024);
    Object.assign(win.shadow.camera, { left: -0.6, right: 0.6, top: 0.6, bottom: -0.6, near: 0.5, far: 6 }); win.shadow.bias = -0.0004; win.shadow.radius = 3; scene.add(win);
    const planks = canvasTex(1024, 1024, (g, w, h) => { for (let i = 0; i < 8; i++) { const c = 40 + hash(i * 3.1) * 22; g.fillStyle = `rgb(${c + 8},${c},${c - 6})`; g.fillRect(i * 128, 0, 128, h); for (let k = 0; k < 60; k++) { g.strokeStyle = `rgba(0,0,0,${0.05 + hash(i * 99 + k) * 0.12})`; g.lineWidth = 1 + hash(k + i) * 2; const x = i * 128 + hash(k * 7.7 + i) * 128; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + 6, h * 0.3, x - 6, h * 0.6, x + 3, h); g.stroke(); } g.fillStyle = "rgba(0,0,0,.65)"; g.fillRect(i * 128, 0, 3, h); g.fillRect(i * 128, hash(i * 5.1) * h, 128, 3); } });
    planks.wrapS = planks.wrapT = THREE.RepeatWrapping; planks.repeat.set(1.5, 1.5);
    const floor = mk(new THREE.PlaneGeometry(4, 4), std(0xffffff, 0.55, 0, { map: planks }), scene); floor.rotation.x = -Math.PI / 2;
    const wall = mk(new THREE.PlaneGeometry(4, 2.4), std(0x3a3e42, 0.95), scene, 0, 1.2, -0.7); void wall;
    mk(new THREE.BoxGeometry(4, 0.08, 0.015), std(0x2a2c2e, 0.6), scene, 0, 0.04, -0.69);
    // the other shoe, waiting, and a doormat
    const other = makeShoe(); other.group.position.set(-0.32, 0.079, -0.28); other.group.rotation.y = 0.5; scene.add(other.group);
    const mat = mk(new THREE.BoxGeometry(0.7, 0.012, 0.45), std(0x26282a, 1), scene, 0.25, 0.006, -0.42); void mat;
    // the shoe being laced, the foot in it, the shin
    const shoe = makeShoe(); shoe.group.position.set(0, 0.079, 0); scene.add(shoe.group);
    const legM = std(0x101214, 0.85);
    const shin = mk(new THREE.CylinderGeometry(0.052, 0.04, 0.46, 16), legM, scene); shin.position.set(0, 0.1 + 0.21, 0.07); shin.rotation.x = 0.32;
    mk(new THREE.CylinderGeometry(0.04, 0.043, 0.06, 12), legM, scene, 0, 0.09, -0.012);
    const skin = std(SKIN, 0.55), sleeve = std(0x22272d, 0.9);
    const armL = makeForearm(skin, sleeve, { side: 1, sleeveLen: 0.2 }), armR = makeForearm(skin, sleeve, { side: -1, sleeveLen: 0.2 });
    scene.add(armL.group, armR.group);
    const endL = laceEnd(shoe.Ml, scene), endR = laceEnd(shoe.Ml, scene);
    const loopL = laceEnd(shoe.Ml, scene), loopR = laceEnd(shoe.Ml, scene);
    const tip = (arm) => { const j = arm.hand.fingers[0][2]; j.updateWorldMatrix(true, false); return V(0, -0.014, -0.006).applyMatrix4(j.matrixWorld); };
    return {
      scene, cam,
      update(t, id) {
        const knot = shoe.top[0].clone().lerp(shoe.top[1], 0.5).add(V(0, 0.006, 0.0)).add(shoe.group.position);
        let pL, pR, sag;
        if (id === "laceSide") {
          // first pull: lace ends lifted, pulled tight at pull1, a small re-grip
          const u = E.outExpo(inv(K.pull1 - 0.12, K.pull1 + 0.08, t)), r = ss(K.pull1 + 0.35, 2.95, t);
          pL = V(0.035 + 0.075 * u - 0.015 * r, 0.15 + 0.06 * u - 0.015 * r, 0.05 + 0.015 * u); pR = V(-0.035 - 0.075 * u + 0.015 * r, 0.15 + 0.06 * u - 0.015 * r, 0.05 + 0.015 * u);
          sag = lerp(0.04, 0.0, u) + 0.008 * r;
        } else {
          // the bow: two loops pulled tight at pull2, then the hands let go
          const u = E.outExpo(inv(K.pull2 - 0.1, K.pull2 + 0.1, t)), away = E.inOutCub(inv(3.55, 3.95, t));
          pL = V(0.045 + 0.035 * u + 0.1 * away, 0.125 + 0.01 * u + 0.3 * away, 0.05); pR = V(-0.045 - 0.035 * u - 0.1 * away, 0.125 + 0.01 * u + 0.3 * away, 0.05);
          sag = 0;
        }
        for (const [arm, p, s] of [[armL, pL, 1], [armR, pR, -1]]) {
          const elbow = p.clone().add(V(0.13 * s, 0.24, 0.17));
          aimArm(arm, elbow, p.clone().add(V(0.0, 0.07, 0.04)), s * 1.25);
          arm.hand.set({ curl: [0.42, 0.7, 0.82, 0.9], spread: 0.02, thumb: 0.8 });
          arm.group.updateMatrixWorld(true);
          arm.group.position.add(p.clone().sub(tip(arm)));
        }
        const tL = tip(armL), tR = tip(armR);
        if (id === "laceSide") {
          endL.mesh.visible = endR.mesh.visible = true; loopL.mesh.visible = loopR.mesh.visible = false;
          endL.set(shoe.top[0].clone().add(shoe.group.position), tL, sag); endR.set(shoe.top[1].clone().add(shoe.group.position), tR, sag);
        } else {
          const away = inv(3.5, 3.7, t);
          loopL.mesh.visible = loopR.mesh.visible = true; endL.mesh.visible = endR.mesh.visible = true;
          const lp = (end) => { const tgt = away > 0 ? knot.clone().add(V(Math.sign(end.x - knot.x) * 0.035, 0.004, 0.012)) : end; return tgt; };
          const a = lp(tL), b = lp(tR);
          loopL.set(knot, a, -0.012); loopR.set(knot, b, -0.012);
          endL.set(knot, knot.clone().add(V(0.03, -0.03, 0.05)), 0.01); endR.set(knot, knot.clone().add(V(-0.03, -0.03, 0.06)), 0.01);
        }
        if (id === "laceSide") aim(cam, V(0.4, 0.17, 0.42), V(0, 0.14, 0.03), { fov: 32, t, shake: 0.5, seed: 2 });
        else aim(cam, V(0.05, 0.56, 0.2), V(0, 0.1, 0.06), { fov: 30, t, shake: 0.45, seed: 3, roll: 0.25 });
      },
      grade(t, id) {
        Object.assign(look, { lift: [0.0, 0.006, 0.016], gamma: [0.95, 1, 1.06], gain: [0.95, 1.0, 1.1], sat: 0.45, contrast: 1.16, grain: 0.075, grainSize: 1.7, vig: 1.3, ca: 0.25 });
        bloom.strength = 0.4; bloom.radius = 0.6; bloom.threshold = 0.85; renderer.toneMappingExposure = id === "laceTop" ? 0.95 : 1.05;
      },
    };
  })();

  /* =========================================================== QUAY: the river path, lamps, rain, dawn =========================================================== */
  const quay = await (async () => {
    const scene = new THREE.Scene();
    const cam = new THREE.PerspectiveCamera(40, 540 / 960, 0.03, 900);
    scene.fog = new THREE.FogExp2(0x0b0f14, 0.03);
    const sky = makeSky(600); scene.add(sky);
    const hemi = new THREE.HemisphereLight(0x2a3a4c, 0x0a0c0e, 0.4); scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xffb060, 0); sun.position.set(-60, 6, -30); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 200 }); sun.shadow.bias = -0.0005; scene.add(sun, sun.target);
    // ground: wet reflective asphalt (x −2.6 … 11.4)
    const asph = noiseTex(512, 512, "#3a3c3e", 34, { repeat: [1, 1], blot: 90, seed: 3 }); asph.wrapS = asph.wrapT = THREE.RepeatWrapping;
    const ground = makeWetGround(14, 320, { base: asph, repeat: [0.22, 0.22], res: [270, 480] }); ground.position.set(4.4, 0, -100); scene.add(ground);
    const GU = ground.material.uniforms;
    // curb, road line, quay edge stones
    const conc = std(0x4a4c4e, 0.8);
    mk(new THREE.BoxGeometry(0.22, 0.12, 320), conc, scene, 3.5, 0.06, -100);
    mk(new THREE.BoxGeometry(0.4, 0.14, 320), std(0x55575a, 0.7), scene, -2.55, 0.07, -100);
    for (let z = 20; z > -200; z -= 6) mk(new THREE.BoxGeometry(0.12, 0.004, 3), std(0xbfc2c0, 0.5, 0, { emissive: new THREE.Color(0x202020) }), scene, 7.4, 0.003, z, { cast: false });
    // railing (instanced posts) and rails
    const metal = std(0x2a2f34, 0.38, 0.75);
    const posts = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.022, 0.026, 1.05, 8), metal, 150);
    for (let i = 0; i < 150; i++) { const m = new THREE.Matrix4().makeTranslation(-2.55, 0.66, 30 - i * 1.6); posts.setMatrixAt(i, m); } posts.castShadow = true; scene.add(posts);
    for (const y of [1.17, 0.62]) { const r = mk(new THREE.CylinderGeometry(y > 1 ? 0.03 : 0.012, y > 1 ? 0.03 : 0.012, 240, 10), metal, scene, -2.55, y, -90); r.rotation.x = Math.PI / 2; }
    // quay wall down to the river, the water, the far bank
    mk(new THREE.PlaneGeometry(320, 2.2), std(0x2a2c2d, 0.9), scene, -2.75, -1.1, -100).rotation.y = -Math.PI / 2;
    const water = makeWater(700, 700); water.position.set(-240, -2.1, -100); scene.add(water); const WU = water.material.uniforms;
    // skyline across the river (x ≈ −190), with a bridge further down the river
    const skyWin = canvasTex(64, 128, (g) => { g.fillStyle = "#000"; g.fillRect(0, 0, 64, 128); for (let y = 2; y < 128; y += 6) for (let x = 2; x < 64; x += 5) if (hash(x * 13 + y * 7) > 0.72) { g.fillStyle = hash(x + y) > 0.5 ? "#e0e6ea" : "#ffc58a"; g.fillRect(x, y, 2, 3); } }, { repeat: [2, 2] });
    skyWin.wrapS = skyWin.wrapT = THREE.RepeatWrapping;
    const farM = new THREE.MeshStandardMaterial({ color: 0x0c1016, roughness: 0.9, emissive: 0xffffff, emissiveMap: skyWin, emissiveIntensity: 0.4 });
    const farGeo = []; for (let i = 0; i < 60; i++) { const w = 8 + hash(i * 3.3) * 18, h = 8 + hash(i * 5.1) ** 1.6 * 48, z = -280 + i * 7.5 + hash(i) * 4; const g = new THREE.BoxGeometry(w, h, 6 + hash(i * 2) * 10); g.translate(-190 - hash(i * 9) * 25, h / 2 - 2.1, z); farGeo.push(g); }
    const far = mk(mergeGeometries(farGeo), farM, scene, 0, 0, 0, { cast: false, recv: false }); void far;
    const bridgeM = std(0x0e1116, 0.85);
    mk(new THREE.BoxGeometry(200, 1.2, 9), bridgeM, scene, -100, 6, -150, { cast: false });
    for (let i = 0; i < 6; i++) { mk(new THREE.BoxGeometry(3, 8.2, 8), bridgeM, scene, -20 - i * 34, 1.9, -150, { cast: false }); }
    const bLights = []; for (let i = 0; i < 14; i++) { const s = sprite(glowTex(), SODIUM, 2.2, 0.8); s.position.set(-8 - i * 14, 7.6, -146); scene.add(s); bLights.push(s); }
    // city side: facades with windows, parked cars, bare trees
    const facWin = canvasTex(256, 512, (g) => { g.fillStyle = "#000"; g.fillRect(0, 0, 256, 512); for (let y = 0; y < 16; y++) for (let x = 0; x < 6; x++) { const lit = hash(x * 31 + y * 17) > 0.86; g.fillStyle = lit ? (hash(x + y * 3) > 0.4 ? "#ffd2a0" : "#d8e2ea") : "#0a0d10"; g.fillRect(12 + x * 41, 14 + y * 31, 22, 18); } });
    const facCol = canvasTex(256, 512, (g) => { g.fillStyle = "#3a3936"; g.fillRect(0, 0, 256, 512); for (let y = 0; y < 16; y++) for (let x = 0; x < 6; x++) { g.fillStyle = "#121416"; g.fillRect(12 + x * 41, 14 + y * 31, 22, 18); } });
    const facM = new THREE.MeshStandardMaterial({ map: facCol, roughness: 0.9, emissive: 0xffffff, emissiveMap: facWin, emissiveIntensity: 0.6 });
    for (let i = 0; i < 16; i++) { const w = 14 + hash(i * 4.4) * 8, h = 16 + hash(i * 2.2) * 10, z = 26 - i * 16; const b = mk(new THREE.BoxGeometry(6, h, w), facM, scene, 15, h / 2, z, { cast: false }); const uv = b.geometry.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * w / 9, uv.getY(k) * h / 16); }
    const carCols = [0x2a3036, 0x4a4f55, 0x1a1d22, 0x5b5e61, 0x23262b];
    for (let i = 0; i < 9; i++) {
      const c = new THREE.Group(); const z = 10 - i * 11 - hash(i) * 4; c.position.set(5.0, 0, z); scene.add(c);
      const paint = std(carCols[i % 5], 0.32, 0.55);
      mk(new RoundedBoxGeometry(1.8, 0.62, 4.3, 3, 0.16), paint, c, 0, 0.58, 0);
      mk(new RoundedBoxGeometry(1.6, 0.5, 2.2, 3, 0.16), std(0x07090b, 0.1, 0.6), c, 0, 1.05, -0.2);
      for (const [x, zz] of [[0.82, 1.35], [-0.82, 1.35], [0.82, -1.35], [-0.82, -1.35]]) mk(new THREE.CylinderGeometry(0.32, 0.32, 0.22, 16), std(0x0b0b0c, 0.9), c, x, 0.32, zz).rotation.z = Math.PI / 2;
    }
    const barkM = std(0x1d1b19, 0.95);
    const treeGeo = (() => { const parts = []; const branch = (p, dir, len, r, d) => { const e = p.clone().add(dir.clone().multiplyScalar(len)); const g = new THREE.CylinderGeometry(r * 0.7, r, len, 6); g.translate(0, len / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dir)); g.translate(p.x, p.y, p.z); parts.push(g); if (d > 0) for (let k = 0; k < 3; k++) { const a = hash(d * 7 + k * 3 + p.y) * 6.28; const nd = dir.clone().add(V(Math.cos(a) * 0.7, 0.25 + hash(k + d) * 0.4, Math.sin(a) * 0.7)).normalize(); branch(e, nd, len * 0.68, r * 0.62, d - 1); } }; branch(V(), V(0, 1, 0), 2.6, 0.14, 4); return mergeGeometries(parts); })();
    for (let i = 0; i < 14; i++) { const tr = mk(treeGeo, barkM, scene, 3.1, 0, 14 - i * 15 - hash(i * 2) * 3); tr.rotation.y = hash(i) * 6; tr.scale.setScalar(0.9 + hash(i * 3) * 0.3); }
    // bench and bin by the railing
    const bench = new THREE.Group(); bench.position.set(-2.0, 0, -36); scene.add(bench);
    mk(new THREE.BoxGeometry(0.45, 0.05, 1.8), std(0x2b2520, 0.8), bench, 0, 0.45, 0); mk(new THREE.BoxGeometry(0.05, 0.4, 1.8), std(0x2b2520, 0.8), bench, -0.22, 0.75, 0);
    for (const z of [-0.8, 0.8]) mk(new THREE.BoxGeometry(0.4, 0.45, 0.05), metal, bench, 0, 0.22, z);
    // lamps along the railing every 14 m: post, arm, head; light cones; a few real spot lights follow the camera
    const lampZ = []; for (let z = 22; z > -200; z -= 14) lampZ.push(z);
    const headM = new THREE.MeshBasicMaterial({ color: new THREE.Color(SODIUM).multiplyScalar(4), toneMapped: false });
    const lampObjs = lampZ.map(z => {
      const g = new THREE.Group(); g.position.set(-2.2, 0, z); scene.add(g);
      mk(new THREE.CylinderGeometry(0.06, 0.09, 5.2, 10), metal, g, 0, 2.6, 0);
      const arm = mk(new THREE.CylinderGeometry(0.035, 0.035, 1.2, 8), metal, g, 0.55, 5.15, 0); arm.rotation.z = Math.PI / 2 + 0.12;
      mk(new THREE.BoxGeometry(0.5, 0.12, 0.26), metal, g, 1.1, 5.16, 0);
      const hd = mk(new THREE.BoxGeometry(0.42, 0.02, 0.2), headM, g, 1.1, 5.09, 0, { cast: false });
      const glow = sprite(glowTex(), SODIUM, 2.4, 0.55); glow.position.set(1.1, 5.0, 0); g.add(glow);
      const cone = makeCone(5.0, 2.3, SODIUM); cone.position.set(1.1, 5.08, 0); g.add(cone);
      return { g, head: hd, glow, cone, pos: V(-1.1, 5.05, z) };
    });
    const spots = [0, 1, 2].map(i => { const s = new THREE.SpotLight(SODIUM, 0, 24, 0.8, 0.55, 1.7); s.castShadow = i === 0; if (i === 0) { s.shadow.mapSize.set(1024, 1024); s.shadow.bias = -0.0006; s.shadow.camera.near = 0.5; } scene.add(s, s.target); return s; });
    // the phone glow (first cyan of the film) and a fill that follows the athlete
    const phoneLight = new THREE.PointLight(0x7fe3ee, 0, 1.4, 2); scene.add(phoneLight);
    const heldPP = V(), heldEye = V(0, 1.6, 0);
    const phoneGlow = sprite(glowTex(), 0x39d6e4, 0.3, 0); scene.add(phoneGlow); // screen spill, seen mostly in the puddle
    const rainRig = makeRain(scene, { n: 2600 });
    // the athlete
    const R = makeAthlete({ top: 0x0a0c0f, bottom: 0x08090a, hood: false, hoodUp: true, yoke: true, reflective: false }); scene.add(R.root);
    R.M.top.sheen = 0.06; R.M.top.roughness = 0.95; R.M.top.normalScale.set(0.12, 0.12); R.M.bottom.roughness = 0.92; // near-black matte shell: a silhouette under the sodium lamps, never beige
    const breath = makeBreath(scene, 15);
    const splashes = [0, 1, 2].map(i => { const b = burst(26, { size: 0.03, colors: [0xa9b4bc, 0xe0e6ea], additive: true, seed: 3 + i }); scene.add(b.points); return b; });
    const phone = await makePhone(["moment"], { color: 0x15191d }); phone.group.scale.setScalar(0.092); scene.add(phone.group);
    phone.draw("moment", null, 0, { time: "06:58" });
    const phoneHand = R.hands.R; void phoneHand;
    const gripArm = makeForearm(std(SKIN, 0.55), R.M.top, { side: -1, sleeveLen: 0.2, sleeveR: 0.05 }); scene.add(gripArm.group); gripArm.group.visible = false;

    /* ---- running kinematics: cadence 1.42 cycles/s; speed calibrated so the stance foot does not slide ---- */
    const CAD = 1.42, INT = 0.55;
    R.root.position.set(0, 0, 0); R.root.rotation.set(0, 0, 0);
    let minY = 1e9; const stance = [];
    for (let i = 0; i < 40; i++) { resetPose(R); runPose(R, i / 40, INT); R.root.updateMatrixWorld(true); minY = Math.min(minY, soleMin(R)); }
    const RUN_Y = -minY;
    for (let i = 0; i < 80; i++) { resetPose(R); runPose(R, i / 80, INT); R.root.position.y = RUN_Y; R.root.updateMatrixWorld(true); const S = R.sides.R; S.ankle.updateWorldMatrix(true, false); const p = V(0, -0.079, 0.05).applyMatrix4(S.ankle.matrixWorld); stance.push([i / 80, p.y, p.z]); }
    // stride speed: slope of the lowest-foot z over the stance part of the cycle
    const st0 = stance.filter(s => s[1] < 0.02); let slope = 0; if (st0.length > 2) slope = (st0[st0.length - 1][2] - st0[0][2]) / (st0[st0.length - 1][0] - st0[0][0]);
    const STRIDE = Math.min(2.6, Math.max(1.4, Math.abs(slope)));
    const SPEED = STRIDE * CAD;
    const contactR = (stance.find((s, i) => i > 0 && s[1] < 0.012 && stance[i - 1][1] >= 0.012) || [0.75])[0];
    console.log(`quay run: stride ${STRIDE.toFixed(2)} m/cycle, speed ${SPEED.toFixed(2)} m/s, contact ${contactR.toFixed(2)}`);

    function placeRun(x, z, heading, phase, intensity = INT, lean = 0) {
      resetPose(R); R.root.position.set(x, RUN_Y, z); R.root.rotation.y = heading; runPose(R, phase, intensity);
      R.spine.rotation.x += lean; swingTail(R, phase, 1, lean);
      R.hands.L.set({ curl: 0.6, thumb: 0.6 }); R.hands.R.set({ curl: 0.6, thumb: 0.6 });
      R.root.updateMatrixWorld(true);
    }
    function placeStand(x, z, heading, t, { hipsHands = 0, bend = 0, lookUp = 0, phone: ph = 0, breathAmp = 1, head = 0 } = {}) {
      resetPose(R); R.root.position.set(x, 0, z); R.root.rotation.y = heading;
      const br = Math.sin(t * Math.PI * 2 * 0.62) * breathAmp;
      R.hips.position.y = R.L.hipY * (1 - 0.13 * bend) - 0.004 * br; R.hips.position.z = -0.12 * bend;
      R.spine.rotation.x = 0.85 * bend + 0.02 * br; R.chest.rotation.x = 0.25 * bend - 0.03 * br;
      R.neck.rotation.x = -0.45 * bend + 0.35 * ph - 0.15 * lookUp; R.head.rotation.x = -0.15 * bend + 0.3 * ph - 0.2 * lookUp; R.head.rotation.y = head;
      R.root.updateMatrixWorld(true);
      const fw = V(Math.sin(heading), 0, Math.cos(heading)), lf = V(Math.cos(heading), 0, -Math.sin(heading)); // lf: the character's left
      const base = V(x, 0, z), AH = 0.079 * R.height;
      for (const [k, s] of [["L", 1], ["R", -1]]) {
        const S = R.sides[k];
        const foot = base.clone().add(lf.clone().multiplyScalar(0.11 * s * (1 + 0.4 * bend))).add(fw.clone().multiplyScalar(0.02 + (s > 0 ? 0.08 : -0.04) * bend)).setY(AH);
        legIK(R, S, foot, foot.clone().add(fw.clone().multiplyScalar(1.2)).add(V(0, 0.6, 0)).add(lf.clone().multiplyScalar(0.15 * s)));
      }
      R.root.updateMatrixWorld(true);
      for (const [k, s] of [["L", 1], ["R", -1]]) {
        const S = R.sides[k];
        let target, pole;
        if (bend > 0.01) { const kn = worldOf(R.sides[k].knee); target = kn.clone().add(fw.clone().multiplyScalar(0.05)).add(V(0, 0.08, 0)).add(lf.clone().multiplyScalar(0.03 * s)); pole = target.clone().add(lf.clone().multiplyScalar(0.6 * s)).add(V(0, 0.3, 0)).add(fw.clone().multiplyScalar(-0.3)); }
        else if (ph > 0 && k === "R") { target = phonePos(base, fw, lf, t).add(lf.clone().multiplyScalar(-0.03)).add(V(0, -0.075, 0)); pole = target.clone().add(lf.clone().multiplyScalar(-0.5)).add(V(0, -0.5, 0)); }
        else { const hip = worldOf(R.hips).add(lf.clone().multiplyScalar(0.19 * s)).add(V(0, 0.1, 0)).add(fw.clone().multiplyScalar(-0.02)); const hang = worldOf(S.shoulder).add(V(0, -0.56, 0)).add(lf.clone().multiplyScalar(0.04 * s)); target = hang.lerp(hip, hipsHands); pole = target.clone().add(lf.clone().multiplyScalar(0.5 * s)).add(fw.clone().multiplyScalar(-0.4)); }
        if (target) armIK(R, S, target, pole);
        R.hands[k].set({ curl: bend > 0.01 ? 0.45 : ph > 0 && k === "R" ? 0.55 : 0.3, thumb: 0.5 });
      }
      swingTail(R, t * 0.3, 0.15, bend * 0.8);
      R.root.updateMatrixWorld(true);
    }
    // the phone in front of the chest, its screen turned to her eyes (lf: her left)
    function phonePos(base, fw, lf, t) { return base.clone().add(fw.clone().multiplyScalar(0.3)).add(V(0, 1.16 + Math.sin(t * 3.9) * 0.002, 0)).add(lf.clone().multiplyScalar(-0.03)); }
    const mouthW = () => { const h = R.headSculpt.group; h.updateWorldMatrix(true, false); return V(0, -0.06, 0.1).applyMatrix4(h.matrixWorld); };
    const faceDir = () => { const h = R.headSculpt.group; h.updateWorldMatrix(true, false); return V(0, -0.2, 1).transformDirection(h.matrixWorld); };

    // story positions
    const Z0 = -16.4, ZS = Z0 - SPEED * (K.slowFrom - 4.0) - SPEED * (K.stopAt - K.slowFrom) / 2; // rain stop z
    const zRain = t => { if (t < K.slowFrom) return Z0 - SPEED * (t - 4.0); const d = Math.min(t, K.stopAt) - K.slowFrom, D = K.stopAt - K.slowFrom; return Z0 - SPEED * (K.slowFrom - 4.0) - SPEED * (d - d * d / (2 * D)); };
    const phRain = t => { const c = CAD; if (t < K.slowFrom) return (t - 4.0) * c; const d = Math.min(t, K.stopAt) - K.slowFrom, D = K.stopAt - K.slowFrom; return (K.slowFrom - 4.0) * c + c * (d - d * d / (2 * D)) * 0.9; };
    const ZF = -60; // final stop by the railing (blue hour)

    function setTOD(t, mode, s = 0, focusZ = null) {
      // mode: night | grey | blue | sunrise (s 0..1)
      const C = (a, b, k) => new THREE.Color(a).lerp(new THREE.Color(b), k);
      let top, hor, low, fog, fogD, lamps, rain, wet, win, hemiS, hemiG, hemiI;
      if (mode === "night") { top = 0x05080c; hor = 0x161d26; low = 0x0a0d10; fog = 0x0b1016; fogD = 0.03; lamps = 1; rain = 1; wet = 1; win = 0.55; hemiS = 0x2a3a4c; hemiG = 0x08090a; hemiI = 0.7; }
      else if (mode === "grey") { top = 0x56636f; hor = 0x8a949c; low = 0x3a3f44; fog = 0x6a747c; fogD = 0.018; lamps = 0.4; rain = 0; wet = 0.5; win = 0.25; hemiS = 0xa8b6c2; hemiG = 0x2a2d30; hemiI = 2.6; }
      else { // blue hour → sunrise
        const k = s;
        // steel blue-grey → neutral grey → amber: three stops, so the sky never passes through mauve
        const C3 = (a, m, b) => (k < 0.5 ? C(a, m, k * 2) : C(m, b, k * 2 - 1)).getHex();
        top = C3(0x0a1424, 0x1c2630, 0x3a3532); hor = C3(0x2a3a50, 0x5e6468, 0xc0783a); low = C3(0x0c121a, 0x161a1e, 0x241a14); fog = C3(0x18222e, 0x262a2e, 0x30291f); fogD = lerp(0.02, 0.008, k);
        lamps = 1 - ss(K.lampOff, K.lampOff + 0.12, t) * (mode === "sunrise" ? 1 : 0); rain = 0; wet = 0.9; win = lerp(0.35, 0.08, k); hemiS = C(0x2c4058, 0x5a6c80, k).getHex(); hemiG = C(0x0c0e10, 0x2a221c, k).getHex(); hemiI = lerp(0.6, 0.8, k);
      }
      const U = sky.material.uniforms; U.uTop.value.setHex(top); U.uHor.value.setHex(hor); U.uLow.value.setHex(low); U.uTime.value = t;
      U.uClouds.value = mode === "grey" ? 0.9 : 0.55;
      const sunEl = mode === "sunrise" || mode === "blue" ? lerp(-0.08, 0.06, ss(K.sunRim - 0.6, 21.5, t)) : -0.3;
      const sd = V(-1, sunEl, -0.32).normalize(); U.uSun.value.copy(sd);
      const sk = mode === "sunrise" ? s : mode === "blue" ? s * 0.6 : 0;
      U.uGlow.value.setRGB(1.0 * sk, 0.5 * sk, 0.18 * sk).multiplyScalar(mode === "sunrise" ? 0.9 : 0.4);
      U.uSunCol.value.setRGB(3.2, 2.0, 0.9).multiplyScalar(mode === "sunrise" ? ss(K.sunRim - 0.2, K.sunRim + 0.5, t) : 0);
      scene.fog.color.setHex(fog); scene.fog.density = fogD;
      hemi.color.setHex(hemiS); hemi.groundColor.setHex(hemiG); hemi.intensity = hemiI;
      GU.uFogCol.value.setHex(fog); GU.uFogD.value = fogD * 0.9; GU.uRain.value = rain; GU.uWet.value = wet; GU.uTime.value = t; GU.uAmb.value.setHex(mode === "grey" ? 0xb0b8c0 : mode === "night" ? 0x1a1e22 : new THREE.Color(0x1c232c).lerp(new THREE.Color(0x6a5a4e), s).getHex());
      WU.uTime.value = t; WU.uSky.value.setHex(hor); WU.uDeep.value.setHex(low); WU.uFogCol.value.setHex(fog); WU.uFogD.value = fogD * 0.12;
      WU.uSun.value.copy(sd); WU.uSunCol.value.setRGB(1.4, 0.7, 0.28).multiplyScalar(mode === "sunrise" ? ss(K.sunRim - 0.4, K.sunRim + 1.2, t) * 0.7 : 0);
      WU.uLCol.value.setHex(SODIUM).multiplyScalar(0.7 * (mode === "sunrise" ? 1 - s : 1));
      // reflections of the bridge lamps
      for (let i = 0; i < 10; i++) WU.uLights.value[i].set(-8 - i * 14, 7.6, -146, mode === "grey" ? 0.2 : 0.6 * (1 - 0.7 * sk));
      farM.emissiveIntensity = win; facM.emissiveIntensity = win * 1.2;
      for (const b of bLights) b.material.opacity = 0.8 * (1 - sk * 0.8) * (mode === "grey" ? 0.4 : 1);
      // street lamps
      for (const L of lampObjs) { L.head.material.color.setHex(SODIUM).multiplyScalar(lamps > 0.5 ? 4 : 0.2); L.glow.material.opacity = 0.55 * lamps; L.cone.material.uniforms.uO.value = lamps * (rain > 0 ? 1.3 : 0.55); }
      // real lights for the three lamps nearest to the camera
      const fz = focusZ ?? cam.position.z - 4;
      const near = [...lampObjs].sort((a, b) => Math.abs(a.pos.z - fz) - Math.abs(b.pos.z - fz)).slice(0, 3);
      near.forEach((L, i) => { const sp = spots[i]; sp.position.copy(L.pos); sp.target.position.copy(L.pos).setY(0).add(V(0.3, 0, 0)); sp.intensity = 125 * lamps; sp.color.setHex(SODIUM); });
      sun.intensity = mode === "sunrise" ? 3.2 * ss(K.sunRim - 0.3, K.sunRim + 1.5, t) : 0;
      sun.position.copy(sd.clone().multiplyScalar(60).add(V(0, 0, ZF))); sun.target.position.set(0, 0, ZF);
      return { lamps, rain, near };
    }

    return {
      scene, cam, R, phone,
      update(t, id, isSample) {
        let mode = "night", s = 0;
        if (id === "m4RunGrey" || id === "m7Feet") mode = "grey";
        else if (["m9RunFront", "arrive", "phone", "puddle"].includes(id)) { mode = "blue"; s = ss(14.5, 16.8, t) * 0.25; }
        else if (["sunrise", "faceSun", "end"].includes(id)) { mode = "sunrise"; s = ss(16.0, 19.5, t); }
        // athlete wardrobe per day
        R.M.top.color.setHex(mode === "grey" ? 0x434a52 : 0x1f242a);
        if (R.refl) R.refl.emissiveIntensity = mode === "night" ? 0.2 : 0.1;
        GU.uPud.value.set(0, 0, 0); phone.group.visible = false; phoneLight.intensity = 0; phoneGlow.material.opacity = 0; gripArm.group.visible = false; R.sides.R.elbow.visible = true; for (const b of splashes) b.points.visible = false;
        let exhales = [], bStrength = 0.9;
        R.setHood(["rainFeet", "rainBack", "rainStop", "rainKnees", "m1Restart"].includes(id)); // hood up in the rain only
        if (R.yoke) R.yoke.visible = id !== "phone" && id !== "puddle"; // close to the lens in the phone shots

        if (["rainFeet", "rainBack", "rainStop", "rainKnees", "m1Restart"].includes(id)) {
          // ---- night rain: one continuous action from 4.0 to 8.67 ----
          const x = 0.2;
          if (t < K.stopAt - 0.25) {
            const slow = ss(K.slowFrom, K.stopAt, t);
            placeRun(x, zRain(t), Math.PI, phRain(t), lerp(INT, 0.25, slow), 0.05 * slow);
          } else if (t < K.montage) {
            // stop → bend over, hands on knees (blend), heaving; straightens a little at upAt
            const z = zRain(t);
            placeRun(x, z, Math.PI, phRain(K.stopAt - 0.25), 0.3, 0); const A = snap(R);
            const bend = ss(K.stopAt - 0.25, K.kneesAt + 0.25, t) * (1 - 0.35 * ss(K.upAt, K.upAt + 0.4, t));
            placeStand(x, z, Math.PI, t, { bend: Math.max(bend, 0.02), breathAmp: 2.2, lookUp: ss(K.upAt, K.upAt + 0.3, t) }); const B = snap(R);
            applyBlend(R, A, B, ss(K.stopAt - 0.25, K.stopAt + 0.2, t)); R.root.updateMatrixWorld(true);
          } else {
            // pushes off again, accelerating away
            const d = t - K.montage, zz = zRain(K.stopAt) - SPEED * (d * d / 0.9) * 0.5 * (d < 0.45 ? 1 : 1) ;
            const ph = phRain(K.stopAt) + 0.25 + CAD * d * 1.1;
            placeRun(x, zz, Math.PI, ph, lerp(0.3, 0.7, ss(0, 0.5, d)), 0.12 * (1 - ss(0, 0.5, d))); const A = snap(R);
            placeStand(x, zRain(K.stopAt), Math.PI, t, { bend: 0.6, breathAmp: 1 }); const B = snap(R);
            applyBlend(R, B, A, ss(0, 0.22, d)); R.root.updateMatrixWorld(true);
          }
          const pace = t < K.slowFrom ? 0.36 : t < K.kneesAt ? 0.42 : 0.62;
          for (let k = 4.1; k < t + 0.01; k += pace) exhales.push(k);
          bStrength = 0.28;
          const rp = R.root.position;
          // cameras
          if (id === "rainFeet") {
            aim(cam, V(rp.x + 0.15, 0.32, rp.z + 1.9), V(rp.x, 0.22, rp.z - 2.5), { fov: 34, t, shake: 1.3, seed: 4, roll: -0.03 });
            // splashes at the foot strikes
            const ph = phRain(t);
            [["R", contactR], ["L", contactR + 0.5]].forEach(([k, c], i) => {
              const n = Math.floor(ph - c); const phs = n + c; const ts = 4.0 + phs / CAD; if (ts < 4.0) return;
              const zs = zRain(ts); const S = R.sides[k];
              const footX = rp.x + (k === "L" ? -0.1 : 0.1) * -1; const b = splashes[i]; b.points.visible = true;
              b.set(t, ts, { origin: V(footX, 0.01, zs - 0.12), speed: 0.9, up: 1.2, gravity: 9, life: 0.32, spread: 0.5, drag: 3, opacity: 0.7 }); void S;
            });
          } else if (id === "rainBack") {
            aim(cam, V(rp.x + 0.35, 1.38, rp.z + 2.4 + (t - 5.333) * 0.2), V(rp.x, 1.15, rp.z - 3), { fov: 40, t, shake: 1.6, seed: 5 });
          } else if (id === "rainStop") {
            aim(cam, V(rp.x + 2.6, 1.15, rp.z - 0.6), V(rp.x, 1.05, rp.z - 0.1), { fov: 38, t, shake: 1.2, seed: 6 });
          } else if (id === "rainKnees") {
            const hd = worldOf(R.headSculpt.group);
            aim(cam, V(rp.x + 1.7, 0.62, rp.z - 2.1), V(rp.x + 0.0, 0.78, rp.z - 0.05), { fov: 34, t, shake: 1.0, seed: 7, roll: 0.04 }); void hd;
          } else {
            aim(cam, V(rp.x + 0.8, 0.55, zRain(K.stopAt) + 3.4), V(rp.x, 1.0, rp.z - 3), { fov: 38, t, shake: 1.5, seed: 8 });
          }
          var env = setTOD(t, "night", 0, R.root.position.z - (id === "rainFeet" ? 3 : 5));
        } else if (id === "m4RunGrey" || id === "m7Feet") {
          const t0 = id === "m4RunGrey" ? T.m4RunGrey : T.m7Feet, z = -100 - SPEED * 1.08 * (t - t0), ph = (t - t0) * CAD * 1.08 + (id === "m7Feet" ? 0.3 : 0);
          placeRun(0.4, z, Math.PI, ph, 0.62);
          const rp = R.root.position;
          if (id === "m4RunGrey") aim(cam, V(rp.x - 2.8, 0.9, rp.z - 0.4), V(rp.x, 0.95, rp.z - 0.2), { fov: 40, t, shake: 1.4, seed: 9 });
          else aim(cam, V(rp.x - 1.8, 0.35, rp.z + 0.3), V(rp.x, 0.6, rp.z - 0.2), { fov: 40, t, shake: 1.6, seed: 10 });
          exhales = []; var env = setTOD(t, "grey", 0, R.root.position.z - 4);
        } else if (id === "m9RunFront") {
          const z = ZF + 9 - SPEED * (t - T.m9RunFront); placeRun(0.3, z, Math.PI, (t - T.m9RunFront) * CAD + 0.1, 0.62);
          const rp = R.root.position;
          aim(cam, V(rp.x - 0.3, 0.55, rp.z - 2.2), V(rp.x, 1.25, rp.z), { fov: 40, t, shake: 1.6, seed: 11 });
          for (let k = 11.5; k < t; k += 0.35) exhales.push(k);
          var env = setTOD(t, "blue", 0, R.root.position.z + 4);
        } else {
          // ---- final: arrives, stops at the railing, the phone, the sunrise ----
          const stopX = -1.85;
          // arrival: runs in along the path, slows, turns to the railing
          if (t < K.stopAt + 6 && t < K.stopFinal + 0.05 && id === "arrive") {
            const d = t - T.arrive, D = K.stopFinal - T.arrive, u = d / D;
            const zz = ZF + 3.6 - 3.6 * (1 - (1 - u) ** 2), xx = lerp(0.3, stopX + 0.2, ss(0.3, 1, u));
            placeRun(xx, zz, Math.PI - 0.9 * ss(0.5, 1, u), CAD * (d - d * d / (2 * D)) * 0.95 + 0.2, lerp(0.45, 0.22, u));
            const A = snap(R); placeStand(stopX, ZF, -Math.PI / 2, t, { hipsHands: 1, breathAmp: 2 }); const B = snap(R);
            applyBlend(R, A, B, ss(0.62, 1, u)); R.root.updateMatrixWorld(true);
          } else {
            const ph = id === "phone" || id === "puddle" ? (1 - ss(K.headUp - 0.25, K.headUp + 0.25, t)) * ss(K.phoneUp - 0.5, K.phoneUp, t) : 0;
            const hips = id === "arrive" ? 1 : ss(K.headUp + 0.2, K.headUp + 0.9, t) * 0.0;
            placeStand(stopX, ZF, -Math.PI / 2, t, { hipsHands: hips, phone: ph, lookUp: ss(K.headUp - 0.1, K.headUp + 0.6, t) * 0.5, breathAmp: lerp(2, 0.8, ss(12.5, 19, t)), head: 0 });
            if (ph > 0.01) {
              const fw = V(-1, 0, 0), lf = V(0, 0, 1), base = V(stopX, 0, ZF);
              const pp = phonePos(base, fw, lf, t).add(V(0, -0.35 * (1 - ph), 0)); heldPP.copy(phonePos(base, fw, lf, t));
              phone.group.visible = true; phone.group.position.copy(pp);
              const eye = worldOf(R.headSculpt.group).add(V(-0.06, 0.02, 0)); heldEye.copy(eye);
              phone.group.lookAt(eye); phone.group.rotateZ(0.04);
              phone.draw("moment", null, 0, { time: "06:58", brightness: lerp(0.1, 0.86, ss(K.phoneUp - 0.2, K.phoneUp + 0.25, t)) });
              phoneLight.position.copy(pp).add(eye.clone().sub(pp).normalize().multiplyScalar(0.3)); phoneLight.intensity = (id === "puddle" ? 0.16 : 0.12) * ss(K.phoneUp - 0.2, K.phoneUp + 0.25, t) * ph;
              if (id === "puddle") { phoneGlow.position.copy(pp).add(eye.clone().sub(pp).normalize().multiplyScalar(0.05)); phoneGlow.material.opacity = 0.18 * ph; }
              // in the insert, a dedicated hand grips the phone: palm behind its lower half, thumb along the right edge
              if (id === "phone" || id === "puddle") {
                phone.group.updateMatrixWorld(true);
                const L2W = (x, y, z) => V(x, y, z).applyMatrix4(phone.group.matrixWorld);
                const wrist = L2W(0.62, -0.95, -0.35), elbow = L2W(1.6, -3.4, -1.2);
                gripArm.group.visible = true; R.sides.R.elbow.visible = false;
                aimArm(gripArm, elbow, wrist, 0); gripArm.group.updateMatrixWorld(true);
                gripArm.group.position.add(wrist.clone().sub(V(0, -gripArm.len, 0).applyMatrix4(gripArm.group.matrixWorld)));
                const q = new THREE.Quaternion(); phone.group.getWorldQuaternion(q);
                const hq = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.2, Math.PI + 0.25, 0.55)); // palm towards the phone back
                gripArm.group.updateMatrixWorld(true);
                const parentQ = new THREE.Quaternion(); gripArm.group.getWorldQuaternion(parentQ);
                gripArm.hand.root.quaternion.copy(parentQ.invert().multiply(q).multiply(hq));
                gripArm.hand.set({ curl: [0.55, 0.6, 0.7, 0.8], spread: 0.03, thumb: 0.2 });
              }
            }
          }
          const rp = R.root.position;
          const pace = lerp(0.42, 1.0, ss(12.5, 19, t));
          for (let k = 11.9; k < t; k += pace) exhales.push(k);
          bStrength = lerp(0.45, 0.25, ss(16, 20, t));
          if (id === "arrive") aim(cam, V(1.2, 1.45, ZF + 3.1 - (t - 12) * 0.12), V(-1.6, 1.05, ZF - 0.3), { fov: 42, t, shake: 1.1, seed: 12 });
          else if (id === "phone") {
            const head = worldOf(R.headSculpt.group), pp = phone.group.position.clone();
            const push = E.inOutSine(inv(T.phone, T.puddle, t));
            const from = head.clone().add(V(0.1, 0.05, -0.13)), to = pp.clone().add(head.clone().sub(pp).multiplyScalar(0.6)).add(V(0.02, 0.0, -0.06));
            aim(cam, from.lerp(to, push * 0.75), pp.clone().add(V(0, 0.03, 0)), { fov: 32, t, shake: 0.6, seed: 13 });
          } else if (id === "puddle") {
            // second angle on the screen, lower and closer; when she lowers the phone the dawn appears behind it
            const k = E.inOutSine(inv(T.puddle, T.sunrise, t));
            const from = heldPP.clone().add(heldEye.clone().sub(heldPP).multiplyScalar(0.42)).add(V(0.02, -0.1 - 0.02 * k, 0.12 - 0.03 * k));
            const up = E.inOutSine(ss(K.headUp - 0.15, K.headUp + 0.55, t)); // she looks up: the camera follows her gaze to the horizon
            const look = heldPP.clone().add(V(-0.01, 0.01, -0.01)).lerp(from.clone().add(V(-6, 1.2, 0.4)), up);
            aim(cam, from, look, { fov: 33, t, shake: 0.5 + up * 0.4, seed: 14, roll: -0.05 * (1 - up) });
          } else if (id === "sunrise") {
            const k = E.inOutSine(inv(T.sunrise, T.faceSun, t));
            aim(cam, V(2.6 - k * 0.5, 0.95 + k * 0.08, ZF + 2.9 - k * 0.6), V(-40, 6, ZF - 14), { fov: 46, t, shake: 0.6, seed: 15 });
          } else if (id === "faceSun") {
            const head = worldOf(R.headSculpt.group);
            const k = E.inOutSine(inv(T.faceSun, T.end, t));
            aim(cam, head.clone().add(V(0.95 - 0.12 * k, -0.02, 0.6)), head.clone().add(V(-1.0, 0.1, -0.5)), { fov: 40, t, shake: 0.5, seed: 16 });
          } else {
            const k = E.inOutSine(inv(T.end, DURATION, t));
            aim(cam, V(3.4, 1.6 + k * 0.2, ZF + 4.6 + k * 0.4), V(-40, 8, ZF - 12), { fov: 48, t, shake: 0.4, seed: 17 });
          }
          GU.uPud.value.set(stopX + 0.6, ZF + 0.25, 0.75);
          var env = setTOD(t, mode, s); void rp;
        }
        // rain and breath
        const lampsL = env.near.map(L => ({ p: L.pos, i: 1.25 * env.lamps, r: 2.0 }));
        rainRig.set(t, cam, lampsL, { ambient: 0.04, wind: 0.14, intensity: env.rain, tint: [1.0, 0.82, 0.62] });
        breath.set(t, exhales, (tt) => mouthW(), faceDir(), { strength: bStrength, spread: 1 });
        void isSample;
      },
      grade(t, id) {
        const base = { lift: [0.004, 0.01, 0.022], gamma: [0.95, 1.0, 1.06], gain: [0.92, 1.0, 1.12], sat: 0.42, contrast: 1.18, grain: 0.07, grainSize: 1.7, vig: 1.3, ca: 0.3 };
        Object.assign(look, base);
        bloom.strength = 0.75; bloom.radius = 0.65; bloom.threshold = 0.72; renderer.toneMappingExposure = 1.05;
        if (id === "m4RunGrey" || id === "m7Feet") Object.assign(look, { sat: 0.3, gain: [0.95, 1.0, 1.06], lift: [0.02, 0.025, 0.035], contrast: 1.1 });
        if (["m9RunFront", "arrive", "phone", "puddle"].includes(id)) Object.assign(look, { sat: id === "phone" || id === "puddle" ? 0.92 : 0.55, gain: id === "phone" || id === "puddle" ? [0.97, 1.0, 1.04] : [0.9, 1.0, 1.14] });
        if (id === "phone" || id === "puddle") { bloom.threshold = 1.05; bloom.strength = 0.35; }
        if (["sunrise", "faceSun", "end"].includes(id)) {
          const s = ss(16.6, 19.5, t);
          Object.assign(look, { sat: lerp(0.5, 0.8, s), gain: [lerp(0.92, 1.06, s), 1.0, lerp(1.12, 0.9, s)], lift: [lerp(0.004, 0.008, s), 0.008, lerp(0.022, 0.014, s)], contrast: 1.2 });
          bloom.strength = lerp(0.7, 0.8, s); bloom.threshold = 0.82; renderer.toneMappingExposure = 0.95;
        }
      },
    };
  })();

  /* =========================================================== ROAD: cycling in the frost =========================================================== */
  const road = (() => {
    const scene = new THREE.Scene(); const cam = new THREE.PerspectiveCamera(40, 540 / 960, 0.03, 600);
    scene.fog = new THREE.FogExp2(0x7d8a96, 0.045);
    const sky = makeSky(500); scene.add(sky); const U = sky.material.uniforms; U.uTop.value.setHex(0x55677a); U.uHor.value.setHex(0x9aa6b0); U.uLow.value.setHex(0x7d8a96); U.uClouds.value = 0.7;
    scene.add(new THREE.HemisphereLight(0xb4c4d4, 0x3a4048, 1.3));
    const key = new THREE.DirectionalLight(0xc8d4e0, 1.1); key.position.set(-8, 10, -12); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 40 }); scene.add(key, key.target);
    const frost = noiseTex(512, 512, "#8e979e", 40, { blot: 120, seed: 9 }); frost.wrapS = frost.wrapT = THREE.RepeatWrapping; frost.repeat.set(60, 60);
    const field = mk(new THREE.PlaneGeometry(600, 600), std(0xffffff, 0.95, 0, { map: frost }), scene, 0, -0.02, -200); field.rotation.x = -Math.PI / 2;
    const asph = noiseTex(256, 256, "#3c3f42", 30, { seed: 5 }); asph.wrapS = asph.wrapT = THREE.RepeatWrapping; asph.repeat.set(2, 200);
    const rd = mk(new THREE.PlaneGeometry(6, 600), std(0xffffff, 0.55, 0, { map: asph }), scene, 0, 0, -200); rd.rotation.x = -Math.PI / 2;
    for (let z = 50; z > -450; z -= 9) mk(new THREE.PlaneGeometry(0.1, 3), std(0xd8dbd6, 0.6), scene, 0, 0.004, z).rotation.x = -Math.PI / 2;
    for (let z = 50; z > -450; z -= 3.2) for (const x of [-3.6, 3.6]) mk(new THREE.CylinderGeometry(0.04, 0.05, 1.1, 6), std(0x3a342e, 0.95), scene, x, 0.55, z + hash(z) * 0.3);
    for (const x of [-3.6, 3.6]) for (const y of [0.5, 0.9]) { const w = mk(new THREE.CylinderGeometry(0.004, 0.004, 500, 3), std(0x2a2a2a, 0.6, 0.6), scene, x, y, -200); w.rotation.x = Math.PI / 2; }
    const barkM = std(0x26231f, 0.95);
    const treeGeo = (() => { const parts = []; const branch = (p, dir, len, r, d) => { const e = p.clone().add(dir.clone().multiplyScalar(len)); const g = new THREE.CylinderGeometry(r * 0.7, r, len, 5); g.translate(0, len / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dir)); g.translate(p.x, p.y, p.z); parts.push(g); if (d > 0) for (let k = 0; k < 3; k++) { const a = hash(d * 5 + k * 7 + p.x) * 6.28; const nd = dir.clone().add(V(Math.cos(a) * 0.8, 0.3, Math.sin(a) * 0.8)).normalize(); branch(e, nd, len * 0.7, r * 0.6, d - 1); } }; branch(V(), V(0, 1, 0), 3.4, 0.2, 4); return mergeGeometries(parts); })();
    for (let i = 0; i < 40; i++) { const side = i % 2 ? 1 : -1; const tr = mk(treeGeo, barkM, scene, side * (6 + hash(i) * 10), 0, 30 - i * 12); tr.scale.setScalar(0.8 + hash(i * 3) * 0.7); tr.rotation.y = hash(i * 7) * 6; }
    const bike = makeBike({ frame: 0x1b2026, accent: 0x6d7378 }); scene.add(bike.group);
    const R = makeAthlete({ top: 0x1c2126, bottom: 0x0e1012, beanie: false, helmet: true, gaiter: true, ponytail: true, hood: false, reflective: false }); bike.group.add(R.root);
    R.headSculpt.mat.color.multiplyScalar(0.45); R.M.top.sheen = 0.1; // face in the shade of the helmet, gaiter over the mouth
    const breath = makeBreath(scene, 12, 0xd8e0e6);
    const V0 = 7.5;
    return {
      scene, cam,
      update(t, id) {
        const z = -V0 * (t - 8.6) - 10, crank = (t - 8) * 9.2;
        bike.group.position.set(0.9, 0, z); bike.group.rotation.y = Math.PI; bike.set(V0 * (t - 8), crank);
        ridePose(R, bike, { lean: 1.0, effort: 0.8, t });
        R.neck.rotation.x -= 0.15; swingTail(R, t * 1.4, 0.4, 0.6);
        R.hands.L.set({ curl: 0.7, thumb: 0.7 }); R.hands.R.set({ curl: 0.7, thumb: 0.7 });
        R.root.updateMatrixWorld(true);
        const bp = bike.group.position;
        if (id === "m2Bike") aim(cam, V(bp.x - 1.0, 0.55, bp.z - 3.0 + (t - T.m2Bike) * 1.5), V(bp.x, 0.95, bp.z), { fov: 40, t, shake: 1.2, seed: 21 });
        else if (id === "m5BikeLegs") aim(cam, V(bp.x + 0.45, 0.22, bp.z - 2.3), V(bp.x, 0.95, bp.z), { fov: 38, t, shake: 1.4, seed: 22, roll: -0.04 });
        else aim(cam, V(bp.x - 0.4, 1.2, bp.z + 2.6 + (t - T.m8BikeBack) * 2.5), V(bp.x, 0.9, bp.z - 6), { fov: 42, t, shake: 1.2, seed: 23 });
        const ex = []; for (let k = 8.4; k < t; k += 0.4) ex.push(k);
        const h = R.headSculpt.group; h.updateWorldMatrix(true, false);
        breath.set(t, ex, () => V(0, -0.06, 0.1).applyMatrix4(h.matrixWorld), V(0, -0.1, 1).transformDirection(h.matrixWorld).add(V(0, 0, 0.8)).normalize(), { strength: 0.35 });
        key.position.set(bp.x - 8, 10, bp.z - 12); key.target.position.copy(bp);
      },
      grade() {
        Object.assign(look, { lift: [0.02, 0.028, 0.04], gamma: [0.95, 1.0, 1.05], gain: [0.9, 0.98, 1.08], sat: 0.32, contrast: 1.12, grain: 0.08, grainSize: 1.7, vig: 1.25, ca: 0.25 });
        bloom.strength = 0.3; bloom.radius = 0.5; bloom.threshold = 0.95; renderer.toneMappingExposure = 0.95;
      },
    };
  })();

  /* =========================================================== GYM: an empty room under one tube =========================================================== */
  const gym = (() => {
    const scene = new THREE.Scene(); scene.background = new THREE.Color(0x030405);
    const cam = new THREE.PerspectiveCamera(40, 540 / 960, 0.03, 100);
    scene.fog = new THREE.FogExp2(0x05070a, 0.06);
    const amb = new THREE.HemisphereLight(0x3a4650, 0x050505, 0.35); scene.add(amb);
    const winRim = new THREE.DirectionalLight(0x5a7898, 1.2); winRim.position.set(1.5, 3.5, -5); scene.add(winRim);
    const tubeL = new THREE.SpotLight(0xdff0e8, 60, 14, 1.2, 0.85, 1.5); tubeL.position.set(0, 3.3, 0.2); tubeL.target.position.set(0, 0, 0.2); tubeL.castShadow = true; tubeL.shadow.mapSize.set(1024, 1024); tubeL.shadow.bias = -0.0005; scene.add(tubeL, tubeL.target);
    const tubeM = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xe6f4ee).multiplyScalar(3), toneMapped: false });
    mk(new THREE.CylinderGeometry(0.025, 0.025, 1.5, 10), tubeM, scene, 0, 3.32, 0.2, { cast: false }).rotation.z = Math.PI / 2;
    mk(new THREE.BoxGeometry(1.6, 0.05, 0.12), std(0x2a2d30, 0.6, 0.5), scene, 0, 3.38, 0.2);
    const tubeGlow = sprite(glowTex(), 0xd8eee6, 2.2, 0.35); tubeGlow.position.set(0, 3.3, 0.2); scene.add(tubeGlow);
    const dead = mk(new THREE.CylinderGeometry(0.025, 0.025, 1.5, 10), std(0x8a9090, 0.3), scene, 0, 3.32, -3.2); dead.rotation.z = Math.PI / 2;
    const rubber = noiseTex(256, 256, "#1c1d1e", 22, { seed: 11 }); rubber.wrapS = rubber.wrapT = THREE.RepeatWrapping; rubber.repeat.set(8, 8);
    const floor = mk(new THREE.PlaneGeometry(14, 14), std(0xffffff, 0.85, 0, { map: rubber }), scene); floor.rotation.x = -Math.PI / 2;
    const platform = mk(new THREE.BoxGeometry(2.4, 0.03, 2.4), std(0x3a2c22, 0.7), scene, 0, 0.015, 0.2); void platform;
    const wallT = noiseTex(512, 256, "#4a4c4d", 30, { blot: 60, seed: 13 });
    const wM = std(0xffffff, 0.95, 0, { map: wallT });
    mk(new THREE.PlaneGeometry(14, 5), wM, scene, 0, 2.5, -4.5); const sw = mk(new THREE.PlaneGeometry(14, 5), wM, scene, -4.5, 2.5, 0); sw.rotation.y = Math.PI / 2;
    // high window with blue night
    mk(new THREE.PlaneGeometry(2.6, 0.7), new THREE.MeshBasicMaterial({ color: 0x1a2a3e }), scene, 1.2, 3.6, -4.49, { cast: false });
    // a rack, a bench, plates on the wall, dumbbells
    const steel = std(0x30353a, 0.35, 0.8);
    for (const x of [-1.6, -0.6]) for (const z of [-3.6, -2.8]) mk(new THREE.BoxGeometry(0.07, 2.3, 0.07), steel, scene, x - 1.2, 1.15, z);
    mk(new THREE.BoxGeometry(1.1, 0.07, 0.07), steel, scene, -2.3, 2.3, -3.6); mk(new THREE.BoxGeometry(1.1, 0.07, 0.07), steel, scene, -2.3, 2.3, -2.8);
    mk(new RoundedBoxGeometry(0.3, 0.1, 1.2, 2, 0.03), std(0x15171a, 0.7), scene, 2.0, 0.45, -1.5); mk(new THREE.BoxGeometry(0.06, 0.4, 0.06), steel, scene, 2.0, 0.2, -1.1); mk(new THREE.BoxGeometry(0.06, 0.4, 0.06), steel, scene, 2.0, 0.2, -1.9);
    const plateM = std(0x111213, 0.7, 0.1);
    for (let i = 0; i < 5; i++) { const p = mk(new THREE.CylinderGeometry(0.225 - i * 0.02, 0.225 - i * 0.02, 0.05, 28), plateM, scene, 3.4 + i * 0.07, 0.24 - i * 0.02, -3.9); p.rotation.z = Math.PI / 2; }
    for (let i = 0; i < 6; i++) { const d = new THREE.Group(); d.position.set(-4.0, 0.62, -2 + i * 0.4); scene.add(d); mk(new THREE.CylinderGeometry(0.014, 0.014, 0.3, 8), steel, d).rotation.x = Math.PI / 2; for (const z of [-0.12, 0.12]) mk(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 6), plateM, d, 0, 0, z).rotation.x = Math.PI / 2; }
    mk(new THREE.BoxGeometry(0.4, 0.06, 2.6), steel, scene, -4.0, 0.55, -1.0);
    // the barbell
    const bar = new THREE.Group(); scene.add(bar);
    mk(new THREE.CylinderGeometry(0.014, 0.014, 2.2, 12), std(0x9aa0a4, 0.28, 0.9), bar).rotation.z = Math.PI / 2;
    for (const s of [1, -1]) { for (let i = 0; i < 2; i++) mk(new THREE.CylinderGeometry(0.225, 0.225, 0.045, 32), plateM, bar, s * (0.72 + i * 0.05), 0, 0).rotation.z = Math.PI / 2; mk(new THREE.CylinderGeometry(0.04, 0.04, 0.08, 12), steel, bar, s * 0.64, 0, 0).rotation.z = Math.PI / 2; }
    // chalk dust on the hands (particles)
    const chalk = burst(40, { size: 0.012, colors: [0xe8ecea], additive: false, seed: 31 }); scene.add(chalk.points);
    const R = makeAthlete({ top: 0x3b4047, bottom: 0x101214, beanie: false, hood: true, reflective: false }); scene.add(R.root);
    // deadlift: bottom → lockout. lift(u) places hips, spine and arms; the bar follows the hands.
    function lift(u, t) {
      resetPose(R); R.root.position.set(0, 0, 0.2); R.root.rotation.y = 0; // facing +Z (towards the camera side)
      const AH = 0.079 * R.height;
      const hipY = lerp(0.62, 0.99, u), hipZ = lerp(-0.2, -0.01, u);
      R.hips.position.set(0, hipY, hipZ);
      R.spine.rotation.x = lerp(0.95, 0.0, E.inOutSine(u)) - 0.05 * u; R.chest.rotation.x = lerp(0.18, -0.06, u); R.neck.rotation.x = lerp(-0.7, 0.05, u); R.head.rotation.x = lerp(-0.2, 0, u);
      R.root.updateMatrixWorld(true);
      for (const [k, s] of [["L", 1], ["R", -1]]) { const foot = V(0.13 * s, AH, 0.2 + 0.03); legIK(R, R.sides[k], foot, foot.clone().add(V(0.25 * s, 0.6, 1))); }
      R.root.updateMatrixWorld(true);
      // bar height from the shoulders: arms hang straight
      const shL = worldOf(R.sides.L.shoulder), shR = worldOf(R.sides.R.shoulder);
      const armLen = (R.L.uarm + R.L.farm) * R.height * 0.985 + 0.07;
      const barY = Math.max(0.225, (shL.y + shR.y) / 2 - armLen), barZ = 0.2 + 0.07;
      bar.position.set(0, barY, barZ);
      for (const [k, s] of [["L", 1], ["R", -1]]) { const g = V(0.23 * s, barY + 0.04, barZ); armIK(R, R.sides[k], g, g.clone().add(V(0.4 * s, 0.2, -0.5))); R.hands[k].set({ curl: 0.85, thumb: 0.9 }); }
      swingTail(R, t * 0.5, 0.2, -0.3);
      R.root.updateMatrixWorld(true);
      return barY;
    }
    return {
      scene, cam,
      update(t, id) {
        const flick = (noise1(t * 22, 3) > 0.72 ? 0.35 : 1) * (hash(Math.floor(t * 15)) > 0.93 ? 0.5 : 1);
        tubeL.intensity = 150 * flick; tubeM.color.setRGB(0.9, 0.96, 0.93).multiplyScalar(3 * flick); tubeGlow.material.opacity = 0.35 * flick;
        if (id === "m3Gym") {
          const u = E.inOutSine(inv(T.m3Gym + 0.05, T.m4RunGrey - 0.05, t)); lift(u, t);
          aim(cam, V(1.5, 0.45, 2.5), V(0, 0.95, 0.15), { fov: 42, t, shake: 1.2, seed: 31, roll: 0.03 });
          chalk.points.visible = false;
        } else {
          const u = 0.15 + 0.5 * E.inOutSine(inv(T.m6GymHands, T.m7Feet, t)); const by = lift(u, t);
          aim(cam, V(-1.5, 0.3, 1.35), V(0, 0.95, 0), { fov: 40, t, shake: 1.3, seed: 32, roll: -0.03 });
          chalk.set(t, T.m6GymHands + 0.12, { origin: V(0.23, by + 0.05, 0.27), speed: 0.35, up: 0.6, gravity: 0.25, life: 0.6, drag: 3, opacity: 0.55 });
        }
      },
      grade(t) {
        Object.assign(look, { lift: [0.004, 0.01, 0.014], gamma: [0.95, 1.0, 1.0], gain: [0.93, 1.02, 1.0], sat: 0.32, contrast: 1.22, grain: 0.08, grainSize: 1.7, vig: 1.45, ca: 0.25 });
        bloom.strength = 0.6; bloom.radius = 0.6; bloom.threshold = 0.8; renderer.toneMappingExposure = 1.05;
      },
    };
  })();

  /* =========================================================== words and end card =========================================================== */
  const voices = await loadVoices();
  const caps = quietCaptions(ui, voices, VO, { y: 650, hold: 0.45, maxChars: 44 });
  const card = endCard(ui, { tagline: "Transforme tes efforts en progression.", cta: "titan-app.fr", top: 300, tagSize: 40, upper: false });
  const thumbNode = document.createElement("div"); thumbNode.className = "thumb02"; thumbNode.style.display = "none";
  thumbNode.innerHTML = "<b>Personne<br>n'a vu.</b><small>Les efforts invisibles</small>"; ui.appendChild(thumbNode);

  const setOf = id => (id === "alarm" ? room : id === "laceSide" || id === "laceTop" ? hall : ["m2Bike", "m5BikeLegs", "m8BikeBack"].includes(id) ? road : ["m3Gym", "m6GymHands"].includes(id) ? gym : quay);

  const film = {
    duration: DURATION, fps: 30,
    update(t, isSample = true) {
      const sh = shotAt(t), set = setOf(sh.id);
      stage.setShot(set.scene, set.cam);
      set.update(t, sh.id, isSample);
      set.grade(t, sh.id);
      // cut accents: one frame of slightly lifted exposure on the montage cuts (film splice feel)
      if (t >= K.montage && t < 12 && t - sh.t0 < 1 / 30) look.gain = look.gain.map(g => g * 1.06);
      // end card: the sunrise image dims and softens
      if (t >= T.end) { const k = ss(T.end, T.end + 0.6, t); look.fade = 1 - 0.72 * k; look.blur = 3 * k; }
      if (t > DURATION - 0.25) look.fade *= 1 - ss(DURATION - 0.25, DURATION, t) * 0.3;
      caps.update(t, { hidden: t >= T.end + 0.05 });
      card.update(t, K.logo + 0.1);
      thumbNode.style.display = "none";
    },
    thumb() {
      stage.renderAt(5.5, 2);
      thumbNode.style.display = "block";
      for (const p of caps.phrases) p.node.style.display = "none";
      card.root.style.display = "none";
    },
  };
  return film;
}
