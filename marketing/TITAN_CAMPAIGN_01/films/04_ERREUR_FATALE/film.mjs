// Film 04 — L'ERREUR FATALE (20 s). POV comedy about two flatmates who install TITAN "just to get motivated" and end up
// in a ridiculous (but harmless) rivalry. Sets: the flat (evening, then night), the street, the gym. Real app screens in
// POV with a thumb (classement, défis), a generic messaging screen (not a TITAN feature), the kit's end card.
import { THREE, P, V, E, kf, clamp, lerp, inv, ss, spring, shake, noise1, hash, el, setO, tr, loadVoices, captions, endCard } from "../../engine/kit.mjs";
import { makeBike, ridePose, runPose, idlePose, armIK, worldOf } from "../../engine/rig.mjs";
import { makeToon, face, placedWords, mouthAt, makeHandPhone, makeBottle, makeDumbbell, pose, mixPose, SIT, SLUMP, STAND, holdPhone, makeFlat, makeStreet, makeGym, HEAD } from "./lib.mjs";
import { VO, SHOTS, K, B, BEAT, DURATION, shotAt, shotStart, shotEnd } from "./timeline.mjs";

const CSS = `
.f4-card { position:absolute; inset:0; background:#090C10; display:flex; align-items:center; justify-content:flex-start; padding:0 0 120px 30px; }
.f4-card b { display:block; font-weight:900; font-stretch:64%; font-size:118px; line-height:.86; text-transform:uppercase; color:#F1F3EF; text-align:left; letter-spacing:-.01em; transform-origin:0% 50%; }
.f4-freeze { position:absolute; left:24px; width:430px; top:150px; }
.f4-freeze b { display:inline; font-weight:900; font-stretch:64%; font-size:86px; line-height:.92; text-transform:uppercase; color:#F1F3EF; background:#090C10; box-decoration-break:clone; -webkit-box-decoration-break:clone; padding:2px 12px 0; }
.f4-tag { position:absolute; font-weight:850; font-stretch:80%; font-size:15px; letter-spacing:.16em; text-transform:uppercase; padding:5px 10px 4px; border-radius:4px; color:#090C10; }
.f4-split { position:absolute; left:0; right:0; top:478px; height:4px; background:#090C10; }
.pf { position:absolute; width:420px; height:908px; border-radius:58px; background:#0a0d10; padding:11px; box-shadow: 0 0 0 2px #2b333c, 0 40px 90px rgba(0,0,0,.65); transform-origin: 50% 50%; }
.pf .scr { position:relative; width:100%; height:100%; border-radius:48px; overflow:hidden; background:#0D1116; }
.pf .sb { position:absolute; left:0; right:0; top:0; height:30px; background:#0D1116; display:flex; align-items:center; justify-content:space-between; padding:0 30px; font-size:13px; font-weight:650; color:#e9edef; z-index:3; }
.pf .sb i { width:22px; height:10px; border:1.5px solid #e9edef; border-radius:3px; position:relative; }
.pf .sb i:after { content:""; position:absolute; left:1px; top:1px; bottom:1px; width:13px; background:#e9edef; border-radius:1px; }
.pf .cam { position:absolute; top:9px; left:50%; width:12px; height:12px; margin-left:-6px; border-radius:50%; background:#000; z-index:4; }
.pf img { position:absolute; left:0; top:30px; width:100%; display:block; }
.f4-thumb { position:absolute; width:150px; height:340px; transform-origin:78px 8px; filter: drop-shadow(-10px 14px 16px rgba(0,0,0,.45)); }
.msg { position:absolute; inset:30px 0 0 0; background:#0f1419; display:flex; flex-direction:column; }
.msg .mh { display:flex; align-items:center; gap:12px; padding:14px 18px; background:#151b21; border-bottom:1px solid #222a32; }
.msg .mh .bk { font-size:34px; line-height:1; color:#8ea0ad; font-weight:300; margin-top:-4px; }
.msg .mh .av { width:44px; height:44px; border-radius:50%; background:#D7F25A; color:#0b0e10; display:flex; align-items:center; justify-content:center; font-weight:900; font-size:21px; font-style:normal; }
.msg .mh b { display:block; font-size:21px; font-weight:800; } .msg .mh small { font-size:13px; color:#8ea0ad; font-weight:600; }
.msg .th { flex:1; display:flex; flex-direction:column; justify-content:flex-end; gap:10px; padding:18px 16px 22px; }
.msg .bb { max-width:80%; padding:11px 15px 12px; border-radius:20px; font-size:19px; font-weight:600; line-height:1.18; }
.msg .bb small { display:block; font-size:11px; font-weight:600; opacity:.6; margin-top:3px; text-align:right; }
.msg .in { align-self:flex-start; background:#222b34; color:#F1F3EF; border-bottom-left-radius:6px; }
.msg .out { align-self:flex-end; background:#F4BB54; color:#18120a; border-bottom-right-radius:6px; }
.msg .new { font-size:31px; font-weight:800; font-stretch:88%; padding:16px 20px 16px; transform-origin: 0% 100%; }
.msg .day { align-self:center; font-size:12px; font-weight:700; color:#71808b; letter-spacing:.08em; text-transform:uppercase; margin-bottom:4px; }
.msg .ib { margin:0 12px 16px; height:52px; border-radius:26px; background:#1b2229; display:flex; align-items:center; padding:0 20px; color:#6b7883; font-size:17px; font-weight:600; }
.f4-prodH { position:absolute; left:24px; width:420px; top:118px; font-weight:900; font-stretch:66%; font-size:62px; line-height:.88; text-transform:uppercase; color:#F1F3EF; }
.f4-prodH em { font-style:normal; color:#3DD9E8; }
.f4-grad { position:absolute; left:0; right:0; top:0; height:560px; background:linear-gradient(180deg, rgba(9,12,16,.96) 0%, rgba(9,12,16,.9) 55%, rgba(9,12,16,0) 100%); }
.f4-th { position:absolute; left:24px; width:440px; top:128px; }
.f4-th b { display:inline; font-weight:900; font-stretch:64%; font-size:104px; line-height:.9; text-transform:uppercase; color:#F1F3EF; background:#090C10; box-decoration-break:clone; -webkit-box-decoration-break:clone; padding:4px 14px 0; }
.f4-th b em { font-style:normal; color:#F4BB54; }
.cap.f4 .w { font-size:33px; }
`;

const AMBER = "#F4BB54", LIME = "#D7F25A";
const SKIN_Z = ["#7a4a30", "#a86f4d", "#6a3d27", "#d4a089"];
const THUMB_SVG = (c) => `<svg viewBox="0 0 150 340" width="150" height="340"><defs><linearGradient id="thg${c[0].slice(1)}" x1="0" x2="1"><stop offset="0" stop-color="${c[0]}"/><stop offset=".45" stop-color="${c[1]}"/><stop offset="1" stop-color="${c[2]}"/></linearGradient></defs>
<path d="M28 340 L20 122 C18 52 44 8 78 8 C112 8 134 52 130 122 L122 340 Z" fill="url(#thg${c[0].slice(1)})"/>
<path d="M50 62 C50 36 62 22 78 22 C94 22 106 36 106 62 L103 104 C92 112 63 112 53 104 Z" fill="${c[3]}" opacity=".92"/>
<path d="M60 40 C66 31 75 29 84 31" stroke="#f6dccf" stroke-width="5" fill="none" opacity=".55" stroke-linecap="round"/>
<path d="M38 206 C60 216 96 216 116 205" stroke="#4e2b18" stroke-width="3" fill="none" opacity=".45"/>
<path d="M44 226 C64 233 92 233 110 225" stroke="#4e2b18" stroke-width="2" fill="none" opacity=".3"/></svg>`;

export default async function (stage) {
  const { renderer, ui, look } = stage;
  const style = document.createElement("style"); style.textContent = CSS; document.head.appendChild(style);
  const voices = await loadVoices();

  /* ---------- sets ---------- */
  const flat = makeFlat(), street = makeStreet(), gym = makeGym();
  const empty = new THREE.Scene(); empty.background = new THREE.Color(P.bg);
  const camF = new THREE.PerspectiveCamera(40, 540 / 960, 0.03, 80), camS = new THREE.PerspectiveCamera(40, 540 / 960, 0.05, 120), camG = new THREE.PerspectiveCamera(40, 540 / 960, 0.03, 60);
  const camE = new THREE.PerspectiveCamera(40, 540 / 960, 0.1, 10);

  /* ---------- characters ---------- */
  const zakF = makeToon("zak"), leaF = makeToon("lea"); flat.scene.add(zakF.root, leaF.root);
  const zakS = makeToon("zak"); street.scene.add(zakS.root);
  const leaS = makeToon("lea");
  const bike = makeBike({ frame: 0x1b2a33, accent: 0xd7f25a }); street.scene.add(bike.group); bike.group.add(leaS.root);
  const zakG = makeToon("zak"); gym.scene.add(zakG.root);
  // props
  const phZ = makeHandPhone(), phL = makeHandPhone(); flat.scene.add(phZ.group, phL.group);
  const phS = makeHandPhone(); street.scene.add(phS.group);
  const phB = makeHandPhone(); bike.group.add(phB.group); phB.group.position.set(0, 0.9, 0.42); phB.group.rotation.x = -0.9; phB.group.scale.setScalar(1.1);
  const phG = makeHandPhone(); gym.scene.add(phG.group);
  const botZ = makeBottle(0xf4bb54), botL = makeBottle(0xd7f25a);
  zakF.sides.L.hand.add(botZ); botZ.position.set(0, -0.06, 0.02); botZ.rotation.x = 0.0;
  leaF.sides.R.hand.add(botL); botL.position.set(0, -0.06, 0.02);
  const dumb = makeDumbbell(); zakG.sides.R.hand.add(dumb); dumb.position.set(0, -0.05, 0.0);
  const glowB = new THREE.PointLight(0xbfe6ff, 0.7, 0.9, 1.6); bike.group.add(glowB); glowB.position.set(0, 1.05, 0.38);

  /* ---------- split-screen: two render targets shown on an orthographic card ---------- */
  const dpr = stage.dpr || 1;
  const rtOpts = { type: THREE.HalfFloatType, samples: 4 };
  const rtTop = new THREE.WebGLRenderTarget(540 * dpr, 480 * dpr, rtOpts), rtBot = new THREE.WebGLRenderTarget(540 * dpr, 480 * dpr, rtOpts);
  const splitScene = new THREE.Scene(), splitCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 2); splitCam.position.z = 1;
  const pTop = new THREE.Mesh(new THREE.PlaneGeometry(2, 1), new THREE.MeshBasicMaterial({ map: rtTop.texture })); pTop.position.y = 0.5; splitScene.add(pTop);
  const pBot = new THREE.Mesh(new THREE.PlaneGeometry(2, 1), new THREE.MeshBasicMaterial({ map: rtBot.texture })); pBot.position.y = -0.5; splitScene.add(pBot);
  const camS2 = new THREE.PerspectiveCamera(36, 540 / 480, 0.05, 120), camG2 = new THREE.PerspectiveCamera(36, 540 / 480, 0.03, 60);

  /* ---------- voices → lip sync ---------- */
  const W = {}; for (const [k, p] of Object.entries(VO)) W[k] = placedWords(voices, p);
  const zakWords = [...W.zakA, ...W.zakB, ...W.zak2, ...W.zak3], leaWords = [...W.lea1, ...W.lea2];
  const zakBreaths = [[VO.zakBreath.at + 0.05, VO.zakBreath.at + (VO.zakBreath.to - VO.zakBreath.from)]];
  const mZ = t => mouthAt(t, zakWords, zakBreaths), mL = t => mouthAt(t, leaWords);
  const blink = (t, seed) => { const p = 2.7 + hash(seed) * 1.2; const u = ((t + hash(seed + 1) * p) % p); return u < 0.11 ? Math.sin(Math.PI * u / 0.11) : 0; };

  /* ---------- DOM ---------- */
  const cap = captions(ui, voices, [
    { key: "v4_zak", at: VO.zakA.at - VO.zakA.from, from: VO.zakA.from, to: VO.zakA.to, speaker: "Zak", hi: AMBER, cls: "f4" },
    { key: "v4_zak", at: VO.zakB.at - VO.zakB.from, from: VO.zakB.from, to: VO.zakB.to, speaker: "Zak", hi: AMBER, cls: "f4" },
    { key: "v4_lea", at: VO.lea1.at - VO.lea1.from, from: VO.lea1.from, to: VO.lea1.to, speaker: "Léa", hi: LIME, cls: "f4" },
    { key: "v4_zak", at: VO.zak2.at - VO.zak2.from, from: VO.zak2.from, to: VO.zak2.to, speaker: "Zak", hi: AMBER, cls: "f4" },
    { key: "v4_zak", at: VO.zak3.at - VO.zak3.from, from: VO.zak3.from, to: VO.zak3.to, speaker: "Zak", hi: AMBER, cls: "f4" },
  ], { y: 600, maxChars: 20, hold: 0.3 });
  const freezeTxt = el("div", "f4-freeze", ui, `<b>Leur plus grosse erreur.</b>`);
  const card = el("div", "f4-card", ui, `<b>3 jours<br>plus<br>tard.</b>`); const cardB = card.querySelector("b");
  const splitLine = el("div", "f4-split", ui);
  const tagL = el("div", "f4-tag", ui, "Léa"); tagL.style.cssText += `left:24px;top:128px;background:${LIME};`;
  const tagZ = el("div", "f4-tag", ui, "Zak"); tagZ.style.cssText += `left:24px;top:500px;background:${AMBER};`;
  // POV phone (classement)
  const mkPhone = (inner) => { const f = el("div", "pf", ui); const s = el("div", "scr", f); el("div", "sb", s, `<span>21:47</span><i></i>`); el("div", "cam", f); s.insertAdjacentHTML("beforeend", inner); return { f, s }; };
  const pov = mkPhone(`<img src="/assets/screens/classement.webp" alt="">`); pov.img = pov.s.querySelector("img");
  const thumb = el("div", "f4-thumb", ui, THUMB_SVG(SKIN_Z));
  // POV phone (messages)
  const msg = mkPhone(`<div class="msg"><div class="mh"><span class="bk">‹</span><i class="av">L</i><div><b>Léa</b><small>en ligne</small></div></div>
    <div class="th"><div class="day">Aujourd'hui</div>
    <div class="bb in">Séance vélo faite.<small>18:52</small></div>
    <div class="bb out">Course faite. Et une séance muscu.<small>19:40</small></div>
    <div class="bb in">Ok.<small>19:41</small></div>
    <div class="bb in new">On fait une pause demain ?<small>21:47</small></div></div>
    <div class="ib">Message</div></div>`);
  const bubble = msg.s.querySelector(".new");
  // product
  const prodH = el("div", "f4-prodH", ui, `L'amitié, c'était avant <em>le classement.</em>`);
  const prod = mkPhone(`<img class="a" src="/assets/screens/classement.webp" alt=""><img class="b" src="/assets/screens/defis.webp" alt="">`);
  const prodA = prod.s.querySelector(".a"), prodB = prod.s.querySelector(".b");
  const grad = el("div", "f4-grad", ui);
  const card2 = endCard(ui, { tagline: "Envoie ça à ton rival.", sub: "Classement et défis entre amis.", cta: "titan-app.fr", top: 150, tagSize: 58 });
  const thTxt = el("div", "f4-th", ui, `<b>Leur plus <em>grosse</em> erreur.</b>`); setO(thTxt, 0);
  await Promise.all([...ui.querySelectorAll("img")].map(i => i.decode().catch(() => {})));

  /* ---------- helpers ---------- */
  const aim = (cam, p, tg, fov, roll = 0) => { cam.position.set(...p); cam.up.set(0, 1, 0); cam.lookAt(...tg); if (roll) cam.rotateZ(roll); if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix(); } };
  const hh = (t, a, s = 0) => [noise1(t * 1.7, s) * a, noise1(t * 1.3, s + 4) * a, noise1(t * 1.1, s + 9) * a * 0.6];
  const add3 = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
  const twitch = (t, t0) => (t < t0 ? 0 : Math.exp(-(t - t0) * 14) * Math.sin((t - t0) * 70));
  const headPt = (R, x = 0, y = 0.14, z = 0.14) => R.head.localToWorld(V(x, y, z));
  const lookAtWorld = (obj, p) => { obj.lookAt(p); };

  /** seated character in the flat: pose + face + optional phone held in front of the face */
  function seat(R, t, o = {}) {
    const p = mixPose(SIT, o.slump ? SLUMP : SIT, o.slump ?? 0);
    p.spine += o.lean ?? 0; p.chestY = o.twist ?? 0; p.neckY = (o.headY ?? 0) * 0.5; p.headY = (o.headY ?? 0) * 0.5; p.head = (o.nod ?? 0.15); p.headZ = o.tilt ?? 0;
    p.chest += Math.sin(t * 2.1 + (R.who === "zak" ? 0 : 1.3)) * 0.012 * (o.breath ?? 1);
    if (o.pose) Object.assign(p, o.pose);
    pose(R, p);
    if (o.shrug) for (const S of Object.values(R.sides)) S.shoulder.position.y = 0.285 + o.shrug * 0.045;
    R.root.updateWorldMatrix(true, true);
  }
  function phoneInFront(R, ph, local, { faceTo = null, hands = "both", tiltX = 0, buzz = 0 } = {}) {
    const p = R.root.localToWorld(V(...local));
    ph.group.position.copy(p); ph.group.visible = true;
    lookAtWorld(ph.group, faceTo || headPt(R)); ph.group.rotateX(tiltX);
    if (buzz) { ph.group.position.x += Math.sin(buzz * 230) * 0.004; ph.group.rotateZ(Math.sin(buzz * 190) * 0.05); }
    if (hands) holdPhone(R, ph.group, { hands });
  }

  /* ---------- the film ---------- */
  function update(t, isSample) {
    const [shot, t0] = shotAt(t); const st = t - t0, sEnd = shotEnd(shot);
    // reset per-frame visibility
    for (const n of [freezeTxt, card, splitLine, tagL, tagZ, pov.f, thumb, msg.f, prodH, prod.f, grad, thTxt]) setO(n, 0);
    phZ.group.visible = phL.group.visible = false; botZ.visible = botL.visible = false;
    flat.glowZ.intensity = flat.glowL.intensity = 0;
    street.fill.intensity = 0;
    stage.bloom.strength = 0.45; stage.bloom.threshold = 0.85; stage.bloom.radius = 0.5;
    let capHidden = false;

    // flat lighting: evening (lamp) vs night (screens only)
    const night = ["povRank", "eyes", "end"].includes(shot);
    flat.key.intensity = night ? (shot === "end" ? 2.5 : 0.0) : 9; flat.lampGlow.intensity = night ? 0 : 2.2; flat.shadeMat.emissiveIntensity = night ? 0.05 : 1.2;
    flat.tvLight.intensity = night ? 0.5 : 1.4; flat.hemi.intensity = night ? 0.12 : 0.35;

    // pillow rest position (middle seat, against the back)
    const pillowRest = () => { flat.pillow.position.set(0, 0.66, -0.2); flat.pillow.rotation.set(-0.22, 0.1, 0.05); };
    pillowRest();

    /* ===== 1A — the sofa, evening ===== */
    if (shot === "sofaWide" || shot === "sofaTwo" || shot === "freeze") {
      stage.setShot(flat.scene, camF);
      const tt = shot === "freeze" ? Math.min(t, K.freeze - 0.01) : t; // freeze frame: the scene stops, the camera punches in
      zakF.root.position.set(0.37, 0, 0.02); leaF.root.position.set(-0.37, 0, 0.02);
      zakF.root.rotation.y = -0.12; leaF.root.rotation.y = 0.12;
      // Zak: phone → turns to Léa, shows the phone (0.25–1.0) → back to his phone, nodding
      const zTurn = ss(0.2, 0.55, tt) * (1 - ss(1.35, 1.75, tt));
      const zLift = ss(0.3, 0.6, tt) * (1 - ss(1.25, 1.6, tt));
      const zakHeadY = lerp(0, -0.7, zTurn) + (tt > 2.95 ? -0.35 * ss(2.95, 3.15, tt) : 0);
      seat(zakF, tt, { twist: -0.35 * zTurn, headY: zakHeadY, nod: lerp(0.38, 0.05, Math.max(zTurn, ss(2.95, 3.15, tt))) + Math.sin(tt * 9) * 0.03 * ss(1.0, 1.3, tt) * (1 - ss(1.7, 1.9, tt)), lean: 0.08 * zLift, shrug: 0.6 * Math.sin(Math.PI * inv(1.05, 1.6, tt)) });
      const zPh = [lerp(-0.03, -0.34, zLift), lerp(0.98, 1.08, zLift), lerp(0.3, 0.42, zLift)];
      phoneInFront(zakF, phZ, zPh, { faceTo: zLift > 0.5 ? headPt(leaF) : headPt(zakF), hands: zLift > 0.3 ? "R" : "both" });
      // Léa: scrolling → glances at his phone (0.6) → shrug « Ouais, tranquille » → taps "install" → looks up at Zak (2.95)
      const lLook = ss(0.55, 0.8, tt) * (1 - ss(1.55, 1.8, tt));
      const lUp = ss(2.92, 3.12, tt);
      seat(leaF, tt, { headY: lerp(0, 0.55, Math.max(lLook, lUp * 0.8)), nod: lerp(0.36, 0.0, Math.max(lLook, lUp)), tilt: 0.12 * lLook - 0.1 * lUp, shrug: 0.9 * Math.sin(Math.PI * inv(2.0, 2.6, tt)), lean: -0.04 });
      phoneInFront(leaF, phL, [0.03, 0.96 + 0.01 * Math.sin(tt * 3), 0.3], { faceTo: headPt(leaF) });
      // faces
      const zTalk = mZ(tt), lTalk = mL(tt);
      face(zakF, { t: tt, mouth: zTalk, smile: 0.5 + 0.4 * ss(2.9, 3.1, tt), grin: 0.7 * ss(2.95, 3.15, tt), brow: lerp(0.2, 0.85, zTurn), blink: blink(tt, 1), look: [zTurn > 0.5 ? -0.8 : 0, zTurn > 0.5 || tt > 3 ? 0 : -0.8] });
      face(leaF, { t: tt, mouth: lTalk, smile: lerp(0.15, 0.6, ss(2.1, 2.5, tt)), grin: 0.55 * ss(2.95, 3.15, tt), brow: lLook ? -0.1 + 0.6 * ss(2.0, 2.3, tt) : 0, browTilt: 0.5 * lLook, blink: blink(tt, 2), look: [Math.max(lLook, lUp) > 0.5 ? 0.9 : 0, Math.max(lLook, lUp) > 0.5 ? 0 : -0.8] });
      flat.glowZ.position.copy(phZ.group.position).add(V(0, 0.08, 0.06)); flat.glowZ.intensity = 0.25;
      flat.glowL.position.copy(phL.group.position).add(V(0, 0.08, 0.06)); flat.glowL.intensity = 0.25;
      // cameras
      if (shot === "sofaWide") {
        const u = st / (sEnd - t0);
        aim(camF, add3([1.0 - 0.1 * u, 1.38 - 0.03 * u, 3.4 - 0.3 * u], hh(t, 0.012, 1)), add3([-0.08, 1.12, 0], hh(t, 0.01, 2)), 42);
      } else {
        const u = (tt - shotStart("sofaTwo")) / 1.4;
        let fov = 40 - 2.5 * u;
        if (shot === "freeze") { const k = E.outBackS(inv(0, 0.14, st)); fov = lerp(fov, 33, k) - st * 1.6; }
        const sh = shot === "freeze" ? shake(t, [[K.freeze, 0.04, 0.3]]) : [0, 0, 0];
        aim(camF, add3([(shot === "freeze" ? 0.02 : -0.25 + 0.05 * u) + sh[0], 1.42 + sh[1], 2.85 - 0.15 * u], shot === "freeze" ? [0, 0, 0] : hh(t, 0.01, 3)), [0.02, shot === "freeze" ? 1.38 : 1.2, 0.05], fov, sh[2] * 0.3);
      }
      look.gain = [1.07, 1.0, 0.9]; look.lift = [0.025, 0.017, 0.01]; look.sat = 1.06; look.contrast = 1.06; look.vig = 1.15;
      if (shot === "freeze") {
        look.sat = 0.32; look.contrast = 1.22; look.grain = 0.1; look.grainSize = 1.5; look.vig = 1.6; look.gain = [1.08, 1.02, 0.92];
        look.flash = 0.5 * Math.exp(-st * 18); capHidden = true;
        setO(freezeTxt, 1); const k = E.outBackS(inv(0.02, 0.2, st)); tr(freezeTxt, 0, (1 - k) * -30, lerp(1.25, 1, k), `rotate(${lerp(-5, -2.5, k).toFixed(2)}deg)`);
        // tape stop into the card: the last 0.2 s slows and darkens
        look.fade = 1 - ss(sEnd - t0 - 0.16, sEnd - t0, st) * 0.9;
      }
    }

    /* ===== card « 3 jours plus tard. » ===== */
    else if (shot === "card") {
      stage.setShot(empty, camE); capHidden = true; setO(card, 1);
      const k = E.outExpo(inv(0, 0.18, st)); tr(cardB, 0, 0, lerp(0.86, 0.97, k) + 0.03 * inv(0, 0.7, st)); // grows into place from the left: never wider than its final size
      look.grain = 0.06;
    }

    /* ===== POV: classement entre amis ===== */
    else if (shot === "povRank") {
      stage.setShot(flat.scene, camF); capHidden = true;
      zakF.root.position.set(0.37, 0, 0.02); leaF.root.position.set(-0.37, 0, 0.02); zakF.root.rotation.y = -0.12; leaF.root.rotation.y = 0.12;
      seat(zakF, t, {}); seat(leaF, t, { nod: 0.4 }); phoneInFront(leaF, phL, [0.03, 0.96, 0.3]);
      face(leaF, { t, look: [0, -0.8], blink: blink(t, 4) }); face(zakF, { t });
      flat.glowL.position.copy(phL.group.position).add(V(0, 0.08, 0.06)); flat.glowL.intensity = 0.4;
      // the camera = Zak's eyes looking down past the phone at the dark room (TV, table)
      aim(camF, add3([0.42, 1.36, 0.18], hh(t, 0.01, 5)), [0.25, 0.55, 1.6], 50);
      look.blur = 5; look.fade = 0.55; look.vig = 1.6; look.gain = [0.85, 0.95, 1.1];
      // phone, handheld; slow push in
      const u = st / (sEnd - t0);
      const sw = [noise1(t * 1.4, 11) * 5, noise1(t * 1.1, 12) * 6];
      const s = lerp(1.0, 1.1, E.inOutSine(u)) + 0.06 * (1 - E.outCub(inv(0, 0.25, st)));
      setO(pov.f, 1); pov.f.style.left = "60px"; pov.f.style.top = "24px";
      tr(pov.f, sw[0] + lerp(0, -10, u), sw[1] + lerp(40, 70, u) * (1 - E.outCub(inv(0, 0.25, st))) + lerp(0, 60, E.inOutSine(u)), s, `rotate(${(-2 + noise1(t, 13) * 1.2).toFixed(2)}deg)`);
      // thumb: rests near « 3. Camille R. (toi) », then drags up to the top of the list
      setO(thumb, 1);
      const ty = kf([[0, 520], [0.25, 470], [0.55, 470], [0.9, 330], [1.17, 322]])(st);
      const tx = kf([[0, 320], [0.25, 290], [0.55, 290], [0.9, 300]])(st);
      const press = 1 - 0.04 * Math.sin(Math.PI * inv(0.38, 0.5, st));
      thumb.style.left = "0px"; thumb.style.top = "0px";
      tr(thumb, tx - 78 + sw[0], ty - 8 + sw[1] + lerp(0, 60, E.inOutSine(u)), press, `rotate(-28deg)`);
    }

    /* ===== crash zoom on Zak's eyes ===== */
    else if (shot === "eyes") {
      stage.setShot(flat.scene, camF); capHidden = false;
      zakF.root.position.set(0.37, 0, 0.02); zakF.root.rotation.y = -0.12; leaF.root.position.set(-0.37, 0, 0.02); leaF.root.rotation.y = 0.12;
      seat(leaF, t, { nod: 0.4 }); face(leaF, { t });
      seat(zakF, t, { nod: 0.28, lean: 0.12 });
      phoneInFront(zakF, phZ, [-0.02, 1.02, 0.28], { hands: "both" });
      const sq = ss(K.squint, K.squint + 0.12, t);
      face(zakF, { t, squint: 0.75 * sq, brow: -0.9 * sq, browR: 0.9 * (twitch(t, K.twitch1) + twitch(t, K.twitch2)) + 0.5 * sq, browL: -0.2 * sq, look: [0, -0.9], smile: -0.4 * sq, bigDrop: ss(6.75, 6.9, t), sweat: 0 });
      flat.glowZ.position.copy(phZ.group.position).add(V(0, 0.08, 0.06)); flat.glowZ.intensity = 0.55;
      // crash zoom: MCU → eyes at 6.094 (dramatic), shaken
      const eyeC = headPt(zakF, 0, 0.14, 0.12);
      const dir = V(-0.15, 0.12, 1).normalize();
      const k = E.outExpo(inv(0, 0.16, st));
      const dist = lerp(2.4, 1.05, k) - st * 0.08;
      const fov = 30;
      const sh = shake(t, [[K.dramatic, 0.025, 0.4], [K.twitch1, 0.008, 0.2], [K.twitch2, 0.008, 0.2]]);
      const cp = eyeC.clone().add(dir.multiplyScalar(dist));
      aim(camF, [cp.x + sh[0], cp.y + sh[1], cp.z], [eyeC.x, eyeC.y - 0.01, eyeC.z], fov, sh[2] * 0.6);
      look.gain = [0.88, 0.97, 1.12]; look.contrast = 1.25; look.vig = 1.9; look.sat = 0.9; look.ca = 0.6 + 2.0 * Math.exp(-st * 8);
      look.blur = 3 * Math.exp(-st * 14); look.flash = 0.25 * Math.exp(-st * 20); look.flashColor = [0.6, 0.85, 1];
    }

    /* ===== montage: street (Zak runs) ===== */
    else if (shot === "run" || shot === "runPhone") {
      stage.setShot(street.scene, camS);
      const x = 4.4 * (t - K.run) - 2;
      zakS.root.position.set(x, 0.14, -1.5); zakS.root.rotation.y = Math.PI / 2; zakS.root.visible = true;
      runPose(zakS, (t - K.run) * 1.45, 0.7);
      zakS.head.rotation.set(-0.05, 0, 0);
      const withPhone = shot === "runPhone";
      if (withPhone) {
        zakS.root.updateWorldMatrix(true, true);
        const pp = zakS.root.localToWorld(V(0.05, 1.42 + 0.015 * Math.sin((t - K.run) * 1.45 * Math.PI * 4), 0.36));
        phS.group.visible = true; phS.group.position.copy(pp); phS.group.lookAt(headPt(zakS));
        armIK(zakS, zakS.sides.L, pp.clone().add(V(0, -0.07, 0).applyQuaternion(phS.group.quaternion)).add(V(-0.03, 0, 0)), worldOf(zakS.sides.L.shoulder).add(V(0, -0.6, 0.4)));
        zakS.neck.rotation.x = 0.1; zakS.head.rotation.x = 0.25;
      } else phS.group.visible = false;
      leaS.root.visible = false; bike.group.visible = false;
      const talk = mZ(t);
      face(zakS, { t, brow: withPhone ? -0.7 + 0.9 * ss(9.9, 10.0, t) : -0.6, squint: withPhone ? 0.2 : 0.25, mouth: withPhone ? Math.max(talk, 0.18) : 0.3 + 0.15 * Math.sin(t * 18), smile: -0.3, look: withPhone ? [0, -0.6] : [0, 0], sweat: withPhone ? 1 : 0.5, bigDrop: withPhone ? 1 : 0 });
      street.lightNear(x);
      street.fill.intensity = 3.5; street.fill.position.set(x + 1.6, 1.9, -2.2);
      if (!withPhone) {
        // low tracking shot from ahead; whip pan into the shot
        const whip = (1 - E.outCub(inv(0, 0.2, st))) * 1.1;
        const cp = [x + 2.7 - st * 0.7, 0.5, -1.75];
        const tg = V(x, 1.3, -1.45);
        const fw = V(tg.x - cp[0], tg.y - cp[1], tg.z - cp[2]).applyAxisAngle(V(0, 1, 0), whip);
        aim(camS, add3(cp, hh(t, 0.03, 21)), [cp[0] + fw.x, cp[1] + fw.y, cp[2] + fw.z], 56, -0.06);
        look.blur = whip * 5;
      } else {
        // close tracking from ahead at face height, shaky
        const hc = headPt(zakS, 0, 0.12, 0.1);
        const sh = hh(t * 3, 0.02, 22);
        aim(camS, [hc.x + 1.55 + sh[0], hc.y + 0.05 + sh[1], hc.z + 0.55], [hc.x, hc.y - 0.12, hc.z], 34, noise1(t * 2, 23) * 0.04);
        look.blur = 2.5 * (1 - E.outCub(inv(0, 0.12, st)));
      }
      look.gain = [1.05, 0.98, 1.0]; look.lift = [0.0, 0.01, 0.03]; look.contrast = 1.12; look.sat = 1.1; look.vig = 1.4;
      stage.bloom.strength = 0.6;
    }

    /* ===== montage: Léa on her bike ===== */
    else if (shot === "bike" || shot === "leaEyes") {
      stage.setShot(street.scene, camS); zakS.root.visible = false; phS.group.visible = false;
      placeBike(t);
      const smug = shot === "bike" ? ss(8.25, 8.45, t) : 1;
      if (shot === "bike") {
        const bx = bike.group.position.x;
        aim(camS, add3([bx + 2.7 - st * 0.5, 0.5, 3.1], hh(t, 0.015, 31)), [bx - 0.05, 1.12, 2.0], 46);
        face(leaS, { t, brow: -0.35, smile: 0.25 + 0.5 * smug, look: [0, smug > 0.5 && smug < 1 ? -0.8 : -0.2], blink: blink(t, 5), sweat: 0.3 });
        leaS.head.rotation.x += 0.35 * Math.sin(Math.PI * inv(8.2, 8.75, t));
      } else {
        // ECU of her eyes narrowing at the handlebar phone
        const hc = headPt(leaS, 0, 0.14, 0.12);
        const k = E.outExpo(inv(0, 0.12, st));
        aim(camS, [hc.x + lerp(2.6, 1.45, k), hc.y + 0.14, hc.z + 0.3], [hc.x, hc.y - 0.02, hc.z], 30, noise1(t * 3, 33) * 0.03);
        leaS.head.rotation.x += 0.3;
        face(leaS, { t, squint: 0.7 * ss(0.05, 0.18, st), brow: -0.8, browTilt: -0.4, smile: 0.5, look: [0, -0.9], sweat: 0.6 });
        glowB.intensity = 1.6;
      }
      street.lightNear(bike.group.position.x);
      look.gain = [1.03, 1.0, 1.02]; look.lift = [0.0, 0.01, 0.03]; look.contrast = 1.12; look.sat = 1.1; look.vig = 1.35;
      look.blur = 4 * (1 - E.outCub(inv(0, 0.16, st)));
      stage.bloom.strength = 0.6;
    }

    /* ===== split-screen: Léa rides (top) / Zak curls at the gym (bottom) ===== */
    else if (shot === "split") {
      stage.setShot(splitScene, splitCam);
      // top — Léa, front 3/4, smug, her phone pings at leaDing
      zakS.root.visible = false; phS.group.visible = false;
      placeBike(t);
      const bx = bike.group.position.x;
      const ding = ss(K.leaDing, K.leaDing + 0.1, t) * (1 - ss(K.leaDing + 0.7, K.leaDing + 0.9, t));
      leaS.head.rotation.x += 0.35 * ding;
      face(leaS, { t, brow: -0.2, smile: 0.4 + 0.5 * ding, grin: 0.4 * ding, look: [0, ding > 0.5 ? -0.9 : 0], blink: blink(t, 6), sweat: 0.4 });
      glowB.intensity = 0.6 + 1.4 * ding;
      street.lightNear(bx);
      aim(camS2, add3([bx + 3.4, 1.3, 3.3], hh(t, 0.02, 41)), [bx + 0.1, 1.15, 2.0], 36);
      // bottom — Zak, curls with the right arm, phone in the left hand, shouting at it
      const cur = (t - K.split) * 1.6;
      const curl = 0.5 - 0.5 * Math.cos(cur * Math.PI * 2);
      pose(zakG, { ...STAND, spine: 0.05, chest: -0.05 + 0.03 * curl, neck: 0.12, head: 0.2, uaR: [-0.12, 0, -0.12], elR: -0.25 - 1.95 * curl, thLz: 0.1, thRz: -0.1 });
      zakG.root.position.set(0, 0, 0); zakG.root.rotation.y = 0;
      zakG.root.updateWorldMatrix(true, true);
      const pp = zakG.root.localToWorld(V(0.06, 1.42, 0.36));
      phG.group.position.copy(pp); phG.group.lookAt(headPt(zakG)); phG.group.rotateX(0.1);
      holdPhone(zakG, phG.group, { hands: "L" });
      const talk = mZ(t);
      face(zakG, { t, brow: -0.9 + 0.6 * ss(10.0, 10.08, t) * (1 - ss(10.45, 10.6, t)), mouth: talk, squint: 0.15, look: [0, -0.7], smile: -0.5, sweat: 1, bigDrop: 1 });
      gym.glow.position.copy(pp).add(V(0, 0.05, 0.1));
      const sh = shake(t, [[10.0, 0.02, 0.3], [11.45, 0.02, 0.3]]);
      aim(camG2, add3([0.4 + sh[0], 1.32 + sh[1], 1.85], hh(t, 0.01, 42)), [0.05, 1.3, 0], 40, sh[2] * 0.5);
      if (isSample) {
        renderer.setRenderTarget(rtTop); renderer.render(street.scene, camS2);
        renderer.setRenderTarget(rtBot); renderer.render(gym.scene, camG2);
      }
      setO(splitLine, 1); setO(tagL, 1); setO(tagZ, 1);
      const inK = E.outCub(inv(0, 0.18, st));
      pTop.position.x = lerp(-2, 0, inK); pBot.position.x = lerp(2, 0, inK);
      look.contrast = 1.1; look.sat = 1.08; look.vig = 1.2;
    }

    /* ===== the flop on the sofa ===== */
    else if (["flop", "overLea", "povMsg", "zakNo"].includes(shot)) {
      stage.setShot(flat.scene, camF);
      zakF.root.rotation.y = -0.08; leaF.root.rotation.y = 0.1;
      const fall = E.inQuad(inv(K.flopStart, K.flopLand, t));
      const land = t - K.flopLand;
      const bounce = land > 0 ? Math.exp(-land * 9) * Math.sin(land * 30) : 0;
      const ZS = { ...SLUMP, uaR: [0.35, 0, -1.25], elR: -0.35, uaL: [-0.35, 0, 0.3], elL: -1.6 }, LS = { ...SLUMP, uaL: [0.35, 0, 1.25], elL: -0.35, uaR: [-0.3, 0, -0.3], elR: -1.5 };
      const zp = mixPose(STAND, ZS, fall), lp = mixPose(STAND, LS, inv(K.flopStart + 0.04, K.flopLand + 0.03, t) ** 2);
      // arms fling up during the fall, flop down after
      const fling = Math.sin(Math.PI * inv(K.flopStart, K.flopLand + 0.25, t));
      for (const [pp, s] of [[zp, 1], [lp, 1]]) { pp.uaL = [lerp(pp.uaL[0], -2.2, fling), 0, lerp(pp.uaL[2], 0.6, fling)]; pp.uaR = [lerp(pp.uaR[0], -2.0, fling * s), 0, lerp(pp.uaR[2], -0.5, fling)]; pp.hy += bounce * -0.05; pp.spine += bounce * 0.1; }
      const zz = lerp(0.42, 0.02, fall), lz = lerp(0.44, 0.02, inv(K.flopStart + 0.04, K.flopLand + 0.03, t) ** 2);
      zakF.root.position.set(0.4, 0, zz); leaF.root.position.set(-0.4, 0, lz);
      if (shot === "flop") {
        pose(zakF, zp); pose(leaF, lp);
        // Léa drinks at 12.85
        const drink = Math.sin(Math.PI * inv(12.75, 13.3, t));
        if (drink > 0) { leaF.sides.R.uarm.rotation.set(-1.2 * drink, 0, -0.35); leaF.sides.R.elbow.rotation.x = -2.2 * drink - 0.4; leaF.head.rotation.x = -0.35 * drink; }
        botZ.visible = botL.visible = true;
      } else {
        pose(zakF, ZS);
        // Léa: sits up, types next to him (both hands on the phone)
        const lSit = mixPose(LS, SIT, 0.6); pose(leaF, { ...lSit, head: 0.3, headY: 0.12 });
        leaF.root.updateWorldMatrix(true, true);
        phoneInFront(leaF, phL, [0.05, 0.98, 0.3]);
        botZ.visible = true;
      }
      zakF.root.updateWorldMatrix(true, true); leaF.root.updateWorldMatrix(true, true);
      // pillow: jumps at the landing, lands on Zak's head at cushionLand
      const top = zakF.head.localToWorld(V(0, 0.33, -0.02));
      if (t >= K.flopLand) {
        const u = inv(K.flopLand, K.cushionLand, t);
        const p0 = V(0, 0.66, -0.2), p1 = top.clone().add(V(0, 0.06, 0));
        if (u < 1) {
          const p = p0.clone().lerp(p1, E.outQuad(u)); p.y += 0.75 * 4 * u * (1 - u);
          flat.pillow.position.copy(p); flat.pillow.rotation.set(-0.22 - u * Math.PI * 1.5 + (-Math.PI / 2 + 0.22) * u, u * 1.2, 0.3 * u);
        } else {
          const q = new THREE.Quaternion(); zakF.head.getWorldQuaternion(q);
          flat.pillow.position.copy(p1); flat.pillow.quaternion.copy(q); flat.pillow.rotateX(-Math.PI / 2 + 0.12); flat.pillow.rotateY(0.25);
          const sq = Math.exp(-(t - K.cushionLand) * 10) * Math.sin((t - K.cushionLand) * 40);
          flat.pillow.scale.set(1 + sq * 0.12, 1 + sq * 0.12, 1 - sq * 0.25);
        }
      }
      if (t < K.cushionLand) flat.pillow.scale.set(1, 1, 1);
      // faces: tired, happy, sweaty, panting
      const zTalk = mZ(t), lTalk = mL(t);
      const hit = ss(K.cushionLand, K.cushionLand + 0.05, t);
      face(zakF, { t, mouth: Math.max(zTalk, shot === "flop" ? 0.25 + 0.2 * Math.sin(t * 16) : 0), smile: shot === "zakNo" ? -0.15 : 0.5, blink: shot === "flop" ? (hit > 0 && t < K.cushionLand + 0.25 ? 1 : blink(t, 7)) : 0, brow: shot === "zakNo" ? -0.25 : 0.2, squint: shot === "zakNo" ? 0.35 : 0.1, sweat: shot === "flop" ? 0.8 : 0.4, look: shot === "flop" ? [0, 0.4] : [0, -0.9] });
      face(leaF, { t, mouth: Math.max(lTalk, shot === "flop" ? 0.2 + 0.15 * Math.sin(t * 14 + 1) : 0), smile: shot === "zakNo" ? -0.2 : 0.55, grin: shot === "flop" ? 0.4 * (1 - ss(12.7, 12.9, t)) : 0, blink: blink(t, 8), brow: shot === "zakNo" ? 0.95 : 0.1, browTilt: shot === "overLea" ? -0.5 : 0, look: shot === "overLea" ? [0, -0.9] : shot === "zakNo" ? [-0.9, 0] : [0, 0.2], sweat: shot === "flop" ? 0.7 : 0.3 });
      look.gain = [1.07, 1.0, 0.9]; look.lift = [0.025, 0.017, 0.01]; look.sat = 1.06; look.contrast = 1.06; look.vig = 1.2;

      if (shot === "flop") {
        const sh = shake(t, [[K.flopLand, 0.05, 0.45], [K.cushionLand, 0.02, 0.3]]);
        const ty = lerp(1.38, 1.0, ss(K.flopStart + 0.05, K.flopLand + 0.2, t)); // follows the faces down as they fall
        aim(camF, add3([0.85 + sh[0], ty + 0.12 + sh[1], 2.7], hh(t, 0.01, 51)), [0.0, ty, 0.1], 50, sh[2] * 0.4);
      } else if (shot === "overLea") {
        // over Zak's shoulder on Léa typing; his phone lights up on his thigh at notif
        const buzz = t > K.notif ? (t - K.notif) : 0;
        const zp2 = zakF.root.localToWorld(V(-0.08, 0.62, 0.32));
        phZ.group.visible = true; phZ.group.position.copy(zp2); phZ.group.rotation.set(-Math.PI / 2 + 0.25, 0, 0.3);
        if (buzz > 0 && buzz < 0.45) { phZ.group.position.x += Math.sin(buzz * 260) * 0.006; phZ.group.rotation.z += Math.sin(buzz * 200) * 0.06; }
        phZ.screen.material.color.setHex(buzz > 0 ? 0xdff6ff : 0x10161c);
        flat.glowZ.position.copy(zp2).add(V(0, 0.12, 0)); flat.glowZ.intensity = buzz > 0 ? 0.9 : 0;
        flat.glowL.position.copy(phL.group.position).add(V(0, 0.08, 0.06)); flat.glowL.intensity = 0.4;
        aim(camF, add3([-0.12, 1.22, 2.35], hh(t, 0.008, 52)), [0.0, 1.12, 0.0], 46);
      } else if (shot === "povMsg") {
        capHidden = true;
        aim(camF, add3([0.4, 1.32, 0.2], hh(t, 0.01, 53)), [0.1, 0.5, 1.6], 50);
        look.blur = 5; look.fade = 0.55; look.vig = 1.5;
        setO(msg.f, 1); msg.f.style.left = "60px"; msg.f.style.top = "26px";
        const sw = [noise1(t * 1.4, 54) * 5, noise1(t * 1.1, 55) * 6];
        const inK = E.outCub(inv(0, 0.2, st));
        tr(msg.f, sw[0], sw[1] + (1 - inK) * 120 + 40, lerp(1.08, 1.0, inK), `rotate(${(1.5 + noise1(t, 56)).toFixed(2)}deg)`);
        const bk = E.outBackS(inv(K.bubble, K.bubble + 0.22, t));
        bubble.style.opacity = clamp(bk * 3).toFixed(3); bubble.style.transform = `scale(${lerp(0.4, 1, bk).toFixed(3)})`;
        setO(thumb, 1); thumb.style.left = "0px"; thumb.style.top = "0px";
        tr(thumb, 330 - 78 + sw[0], 860 - 8 + sw[1] + (1 - inK) * 160, 1, "rotate(-24deg)");
      } else if (shot === "zakNo") {
        // Zak deadpan, pillow on his head, eyes on his phone; Léa leans in behind him, outraged
        const zl = phoneInFront.bind(null);
        pose(zakF, { ...ZS, head: 0.32, neck: 0.15 });
        zakF.root.updateWorldMatrix(true, true);
        zl(zakF, phZ, [-0.02, 0.92, 0.32], { hands: "L" });
        phZ.screen.material.color.setHex(0xdff6ff);
        // recompute pillow on the posed head
        const q = new THREE.Quaternion(); zakF.head.getWorldQuaternion(q);
        flat.pillow.position.copy(zakF.head.localToWorld(V(0, 0.33, -0.02))).add(V(0, 0.06, 0)); flat.pillow.quaternion.copy(q); flat.pillow.rotateX(-Math.PI / 2 + 0.12); flat.pillow.rotateY(0.25); flat.pillow.scale.set(1, 1, 1);
        const lean = ss(15.3, 15.6, t);
        pose(leaF, { ...mixPose(SIT, SLUMP, 0.3), spineZ: -0.32 * lean, hx: 0.12 * lean, chestY: 0.3, headY: 0.45, head: 0.05, headZ: -0.15 * lean });
        leaF.root.position.set(-0.32, 0, 0.0);
        leaF.root.updateWorldMatrix(true, true);
        face(leaF, { t, mouth: 0.75 * ss(15.85, 15.95, t), brow: lerp(0.95, -0.6, ss(16.1, 16.25, t)), squint: 0.5 * ss(16.1, 16.25, t), look: [0.9, 0], smile: -0.3 });
        face(zakF, { t, mouth: mZ(t), squint: 0.4, brow: -0.15, look: [0, -0.9], smile: -0.1, sweat: 0.3 });
        flat.glowZ.position.copy(phZ.group.position).add(V(0, 0.06, 0.1)); flat.glowZ.intensity = 0.9;
        const hz = headPt(zakF, 0, 0.12, 0.1);
        aim(camF, add3([hz.x + 0.75, hz.y + 0.02, hz.z + 1.75], hh(t, 0.006, 57)), [hz.x - 0.2, hz.y - 0.12, hz.z - 0.1], 34);
      }
    }

    /* ===== product: the real app ===== */
    else if (shot === "product") {
      stage.setShot(empty, camE); capHidden = true;
      setO(prodH, 1); const hk = E.outCub(inv(0, 0.3, st)); tr(prodH, 0, (1 - hk) * 26, 1); prodH.style.opacity = hk.toFixed(3);
      setO(prod.f, 1); prod.f.style.left = "60px"; prod.f.style.top = "300px";
      const pk = E.outExpo(inv(0.05, 0.4, st));
      tr(prod.f, 0, (1 - pk) * 500, 0.94, `rotate(${lerp(6, -1.5, pk).toFixed(2)}deg)`);
      const sw = E.inOutCub(inv(K.swipe, K.swipe + 0.24, t));
      prodA.style.transform = `translateX(${(-sw * 100).toFixed(2)}%)`; prodB.style.transform = `translateX(${((1 - sw) * 100).toFixed(2)}%)`;
      setO(thumb, 1); thumb.style.left = "0px"; thumb.style.top = "0px";
      const tx = kf([[0, 470], [0.4, 420], [0.7, 420], [0.95, 210], [1.4, 200]])(t - K.product);
      tr(thumb, tx - 78, 760 + (1 - pk) * 400 - 8, 0.94, "rotate(-26deg)");
      look.grain = 0.05;
    }

    /* ===== end card over the sofa: each on a far end, side-eyeing ===== */
    else if (shot === "end") {
      stage.setShot(flat.scene, camF); capHidden = true;
      zakF.root.position.set(0.56, 0, 0.02); leaF.root.position.set(-0.56, 0, 0.02); zakF.root.rotation.y = -0.3; leaF.root.rotation.y = 0.3;
      seat(zakF, t, { nod: 0.3, lean: 0.05 }); seat(leaF, t, { nod: 0.3, lean: 0.05 });
      phoneInFront(zakF, phZ, [-0.02, 0.98, 0.3]); phoneInFront(leaF, phL, [0.03, 0.96, 0.3]);
      phZ.screen.material.color.setHex(0xdff6ff);
      const side1 = ss(18.55, 18.65, t) * (1 - ss(19.0, 19.1, t)), side2 = ss(19.25, 19.35, t);
      face(zakF, { t, look: [-0.95 * side1, -0.6 * (1 - side1)], squint: 0.45, brow: -0.5, smile: -0.1, blink: blink(t, 9) });
      face(leaF, { t, look: [0.95 * side2, -0.6 * (1 - side2)], squint: 0.45, brow: -0.5, smile: 0.1, blink: blink(t, 10) });
      flat.pillow.position.set(0, 0.68, -0.15); flat.pillow.rotation.set(-0.1, 0, 0); flat.pillow.scale.set(1, 1, 1);
      flat.glowZ.position.copy(phZ.group.position).add(V(0, 0.06, 0.1)); flat.glowZ.intensity = 1.3;
      flat.glowL.position.copy(phL.group.position).add(V(0, 0.06, 0.1)); flat.glowL.intensity = 1.3;
      flat.tvLight.intensity = 1.0;
      aim(camF, add3([0, 1.0, 2.75 - st * 0.08], hh(t, 0.004, 61)), [0, 1.95, 0], 58);
      look.gain = [0.9, 0.97, 1.08]; look.contrast = 1.1; look.vig = 1.4;
      look.fade = 0.25 + 0.75 * E.outCub(inv(0, 0.35, st));
      setO(grad, 1);
      card2.update(t, K.end + 0.1);
    }
    if (shot !== "end") card2.update(t, 99);

    // phones in the flat: screens lit (they are on), except where set
    if (!["overLea"].includes(shot)) phZ.screen.material.color.setHex(0xdff6ff);
    phL.screen.material.color.setHex(0xdff6ff);
    cap.update(t, { hidden: capHidden, dy: shot === "split" ? 60 : shot === "leaEyes" ? 120 : 0 });
  }

  function placeBike(t) {
    bike.group.visible = true; leaS.root.visible = true;
    const d = 7.0 * (t - K.bike) - 4;
    bike.group.position.set(d, 0, 2.0); bike.group.rotation.y = Math.PI / 2;
    bike.set(d, d * 1.6);
    bike.group.updateWorldMatrix(true, true);
    ridePose(leaS, bike, { lean: 0.6, effort: 0.6, t });
    leaS.head.rotation.set(-0.15, 0, 0);
    glowB.intensity = 0.6;
  }

  return {
    duration: DURATION, fps: 30,
    update,
    thumb() {
      stage.renderAt(6.62, 1);
      for (const n of ui.querySelectorAll(".cap")) n.style.display = "none";
      setO(thTxt, 1); thTxt.style.top = "128px";
    },
  };
}
