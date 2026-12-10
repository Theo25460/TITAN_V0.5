// Film 05 — LA VIE N'A PAS DE BARRE D'XP (23 s). Brand manifesto: game world → match cut → grey real world → the TITAN HUD
// writes itself into the street → montage of the real app on the 120 BPM grid → athletes of four disciplines → signature.
import { THREE, P, col, clamp, lerp, E, ss, inv, kf, noise1, shake, V, el, setO, tr, toScreen, loadVoices, captions, endCard, makePhone, shockRing, burst } from "../../engine/kit.mjs";
import { resetPose, runPose, setFace, makeBike, ridePose, armIK, legIK, worldOf } from "../../engine/rig.mjs";
import { buildCity, buildGame, buildStudio, makeCamille, makeHero, makeCyclist, makeLifter, makeClimber, makeHand, addGlass, wordPlane,
  wristLook, handsOnHips, phoneLook, stance, deadlift, snap, blendPose, place, LW, waveCape, waveFlag, gameH, pathX, gameTop, wallZ } from "./lib.mjs";
import { DURATION, VOICE, T } from "./timeline.mjs";

const CSS = `
.cap.f5 { left: 34px; right: 100px; gap: 0 7px; z-index: 5; }
.cap.f5 .w { font-weight: 700; font-stretch: 88%; font-size: 25px; line-height: 1.14; letter-spacing: .003em; color: #F1F3EF;
  -webkit-text-stroke: 0; text-shadow: 0 1px 2px rgba(0,0,0,.55), 0 0 16px rgba(0,0,0,.5); }
.cap.f5 .w.on { color: var(--cap-hi, #F1F3EF); }
/* game HUD (amber, wide) */
.ghud { position: absolute; font-stretch: 112%; color: #fff4dc; text-shadow: 0 1px 0 rgba(60,30,0,.6), 0 0 10px rgba(80,40,0,.35); }
.gq { left: 24px; top: 124px; width: 250px; padding: 10px 12px 11px; background: linear-gradient(90deg, rgba(40,22,4,.62), rgba(40,22,4,0)); border-left: 2px solid #F4BB54; }
.gq small { display: block; font-weight: 800; font-size: 10px; letter-spacing: .2em; color: #F4BB54; }
.gq b { display: block; font-weight: 750; font-size: 15px; margin-top: 3px; letter-spacing: .01em; }
.gq .st { display: flex; align-items: center; gap: 6px; margin-top: 6px; font-weight: 700; font-size: 11px; letter-spacing: .12em; color: #ffe3a8; }
.gq .st i { width: 10px; height: 10px; border: 1.5px solid #F4BB54; transform: rotate(45deg); display: inline-block; }
.gq.done .st i { background: #F4BB54; }
.gxp { left: 24px; top: 640px; width: 400px; }
.gxp .row { display: flex; justify-content: space-between; align-items: baseline; font-weight: 800; font-size: 12px; letter-spacing: .18em; color: #F4BB54; }
.gxp .row span:last-child { color: #fff4dc; letter-spacing: .08em; }
.gxp .bar { height: 7px; margin-top: 5px; background: rgba(30,16,0,.55); border: 1px solid rgba(244,187,84,.55); transform: skewX(-20deg); overflow: hidden; }
.gxp .bar i { display: block; height: 100%; background: linear-gradient(90deg, #ffcf6e, #F4BB54 70%, #fff1c9); }
.glvl { left: 24px; top: 300px; text-align: left; transform-origin: 0 50%; }
.glvl small { display: block; font-weight: 800; font-size: 13px; letter-spacing: .34em; color: #F4BB54; }
.glvl b { display: block; font-weight: 900; font-stretch: 100%; font-size: 112px; line-height: .9; color: #ffe1a0; text-shadow: 0 0 24px rgba(244,160,40,.75), 0 4px 0 rgba(90,45,0,.7); }
.gitem { left: 24px; top: 232px; width: 186px; padding: 9px 11px; background: rgba(36,20,4,.72); border: 1px solid rgba(244,187,84,.8); box-shadow: 0 0 18px rgba(244,170,60,.35); }
.gitem small { display: block; font-weight: 800; font-size: 9px; letter-spacing: .2em; color: #F4BB54; }
.gitem b { display: block; font-weight: 750; font-size: 14px; margin: 3px 0 2px; }
.gitem em { font-style: normal; font-weight: 700; font-size: 10px; letter-spacing: .16em; color: #ffcf6e; }
.gplus { font-weight: 900; font-size: 22px; color: #ffe1a0; letter-spacing: .04em; }
/* TITAN HUD in the real world (cyan, fine, precise) */
.thud { position: absolute; color: #8CEAF2; }
.brk { position: absolute; }
.brk i { position: absolute; width: 16px; height: 16px; border: 0 solid #3DD9E8; }
.brk i:nth-child(1) { left: 0; top: 0; border-left-width: 1.5px; border-top-width: 1.5px; }
.brk i:nth-child(2) { right: 0; top: 0; border-right-width: 1.5px; border-top-width: 1.5px; }
.brk i:nth-child(3) { left: 0; bottom: 0; border-left-width: 1.5px; border-bottom-width: 1.5px; }
.brk i:nth-child(4) { right: 0; bottom: 0; border-right-width: 1.5px; border-bottom-width: 1.5px; }
.tag { position: absolute; white-space: nowrap; }
.tag .ln { position: absolute; left: 0; top: 0; height: 1px; background: #3DD9E8; transform-origin: 0 0; }
.tag .tx { position: absolute; left: 0; top: 0; padding-left: 6px; font-weight: 700; font-stretch: 100%; font-size: 10.5px; letter-spacing: .2em; color: #8CEAF2; text-shadow: 0 0 8px rgba(0,0,0,.6); }
.tag .tx b { display: block; font-weight: 800; font-stretch: 78%; font-size: 17px; letter-spacing: .04em; color: #F1F3EF; margin-top: 1px; }
.hline { position: absolute; left: 0; height: 1px; background: linear-gradient(90deg, rgba(61,217,232,0), #3DD9E8 12%, #3DD9E8 88%, rgba(61,217,232,0)); }
.ticks { position: absolute; height: 7px; background: repeating-linear-gradient(90deg, #3DD9E8 0 1px, transparent 1px 27px); opacity: .8; }
.dot { position: absolute; width: 5px; height: 5px; margin: -2.5px 0 0 -2.5px; background: #3DD9E8; box-shadow: 0 0 8px #3DD9E8; }
/* montage keyword: one massive word per feature, above the phone, never over the screen */
.kw { position: absolute; left: 24px; top: 112px; width: 420px; z-index: 3; }
.kw small { display: flex; align-items: center; gap: 8px; font-weight: 750; font-size: 11px; letter-spacing: .24em; text-transform: uppercase; color: #3DD9E8; }
.kw small::before { content: ""; width: 18px; height: 1.5px; background: #3DD9E8; }
.kw .wd { display: block; overflow: hidden; height: 104px; margin-top: 2px; }
.kw .wd b { display: inline-block; font-weight: 900; font-stretch: 62%; font-size: 118px; line-height: 104px; letter-spacing: -.005em; color: #F1F3EF; text-transform: uppercase; }
.kw .wd b.cy { color: #3DD9E8; }
.kw span { display: block; margin-top: 4px; font-weight: 620; font-size: 14px; letter-spacing: .01em; color: #AEB7BD; }
/* the brand block */
.xpline { position: absolute; left: 70px; width: 400px; height: 2px; background: rgba(61,217,232,.18); }
.xpline i { display: block; height: 100%; background: #3DD9E8; box-shadow: 0 0 12px rgba(61,217,232,.9); }
.endcard .disp { color: #F1F3EF; }
.capband { position: absolute; left: 0; right: 0; top: 0; height: 330px; background: linear-gradient(180deg, rgba(9,12,16,.55), rgba(9,12,16,.42) 62%, rgba(9,12,16,0)); }
/* montage: the caption sits in the free band between the keyword and the phone, never on the interface */
.cap.f5.mt { left: 24px; right: 40px; justify-content: flex-start; text-align: left; }
.cap.f5.mt .w { font-size: 24px; }
.th5 { position:absolute; left:24px; top:128px; width:470px; opacity:0; z-index:6; }
.th5 small { display:block; font-weight:800; font-stretch:88%; font-size:25px; letter-spacing:.01em; color:#F1F3EF; margin-bottom:10px; text-shadow:0 2px 14px rgba(0,0,0,.6); }
.th5 small i { font-style:normal; color:#8CEAF2; }
.th5 b { display:block; font-weight:900; font-stretch:64%; font-size:82px; line-height:.88; text-transform:uppercase; color:#F1F3EF; letter-spacing:-.01em; text-shadow:0 6px 30px rgba(0,0,0,.45); }
.th5 b em { font-style:normal; color:#3DD9E8; }
`;

/* ---------- small helpers ---------- */
const cam0 = () => new THREE.PerspectiveCamera(40, 540 / 960, 0.03, 600);
function aim(cam, p, tgt, fov = 40, roll = 0, up = null) { cam.position.copy(p); if (up) cam.up.copy(up); else cam.up.set(0, 1, 0); cam.lookAt(tgt); if (roll) cam.rotateZ(roll); if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix(); } }
/** Hand-held: slow drift + breathing micro-shake (metres / radians). */
const hh = (t, a = 1, s = 0) => [noise1(t * 0.9, s) * 0.03 * a + noise1(t * 6.5, s + 3) * 0.004 * a, noise1(t * 0.8, s + 1) * 0.02 * a + noise1(t * 7.1, s + 5) * 0.004 * a, noise1(t * 0.6, s + 2) * 0.012 * a];
const seg = (t, a, b) => t >= a && t < b;

export default async function (stage) {
  const { renderer, ui, look, bloom } = stage;
  await document.fonts.load('900 100px "Archivo"'); await document.fonts.load('700 40px "Archivo"'); await document.fonts.load('600 40px "Archivo"');
  el("style", "", document.head, CSS);
  renderer.shadowMap.enabled = true;

  /* ================= sets ================= */
  const city = buildCity(), game = buildGame(), studio = await buildStudio(renderer);
  const black = new THREE.Scene(); black.background = col(P.bg);
  const camG = cam0(), camC = cam0(), camS = cam0(), camI = cam0();
  city.scene.add(camI);

  /* ================= characters ================= */
  const hero = makeHero(); game.scene.add(hero.root);
  const cam = makeCamille(); city.scene.add(cam.root);
  const cyc = makeCyclist(), bike = makeBike({ frame: 0x2b3238, accent: 0x3dd9e8 }); bike.group.add(cyc.root); city.scene.add(bike.group);
  const lif = makeLifter(); city.scene.add(lif.root);
  const clb = makeClimber(); city.scene.add(clb.root);

  /* ================= phones ================= */
  const SCREENS = ["seance", "moment", "defis", "classement", "aventure", "quetes", "progres", "qg"];
  const phoneC = await makePhone(SCREENS); phoneC.group.scale.setScalar(0.092); city.scene.add(phoneC.group); // in Camille's hand
  const glow = new THREE.PointLight(0x5fe3ef, 0, 0.9, 1.8); city.scene.add(glow);
  const handC = makeHand({ sleeve: false }); handC.visible = false; phoneC.group.add(handC); // her gloved hand round the phone (close shots)
  const fistR = () => cam.sides.R.hand.children;
  const shotLight = new THREE.PointLight(0xd5e6ea, 0, 14, 1.4); city.scene.add(shotLight); // per-shot fill (a lamp off-frame)
  // backlight for the real-world close shots: the dawn sky behind her, a cut light on the shoulder and the profile
  const rim = new THREE.DirectionalLight(0xf3e6d6, 0); city.scene.add(rim); city.scene.add(rim.target);
  const spill = new THREE.PointLight(0x4fdcea, 0, 3.2, 1.6); city.scene.add(spill); // the screen's light on the street
  const CITY_HEMI = city.hemi.intensity, CITY_DIR = city.dir.intensity, FOG0 = { c: city.fog.color.clone(), n: city.fog.near, f: city.fog.far };
  function backlight(camPos, subj, { i = 5.5, side = 0.55, up = 0.42, hemi = 0.42, dir = 0.15, mist = 1 } = {}) {
    city.fog.color.copy(FOG0.c).lerp(col(0xb3bbc0), mist); city.fog.near = lerp(FOG0.n, 2.5, mist); city.fog.far = lerp(FOG0.f, 42, mist); // dawn mist: the street behind her goes luminous
    const d = subj.clone().sub(camPos); d.y = 0; d.normalize(); const sv = V(-d.z, 0, d.x);
    rim.position.copy(subj).add(d.clone().multiplyScalar(10)).add(sv.multiplyScalar(side * 10)).add(V(0, up * 10, 0)); rim.target.position.copy(subj); rim.intensity = i;
    city.hemi.intensity = hemi; city.dir.intensity = dir; for (const L of city.lampLights) L.intensity *= 0.25;
  }
  const phoneI = await makePhone(SCREENS); const glassI = addGlass(phoneI); // the insert (city, parented to the camera)
  const insert = new THREE.Group(); insert.add(phoneI.group); const hand = makeHand({}); hand.visible = false; insert.add(hand); insert.scale.setScalar(0.092); camI.add(insert); // no hand: the screen is posed like the studio ones
  const phoneS = await makePhone(SCREENS); const glassS = addGlass(phoneS); studio.scene.add(phoneS.group);

  /* ================= TITAN in the street: the XP bar in space, curb lines, lamps ================= */
  const cyM = new THREE.MeshBasicMaterial({ color: P.cy, transparent: true, fog: false }); cyM.color.multiplyScalar(2.2);
  const cyFill = new THREE.MeshBasicMaterial({ color: P.cy, transparent: true, opacity: 0.85, fog: false }); cyFill.color.multiplyScalar(1.6);
  const C0 = V(-5, 0.14, 5.4);
  const xpBar = new THREE.Group(); xpBar.position.set(-18, 4.2, 3.2); city.scene.add(xpBar);
  const BW = 8, BH = 0.66; // spans the street ahead of her (along z), like a finish banner
  const frameParts = [[0, BH / 2, 0, 0.05, 0.05, BW], [0, -BH / 2, 0, 0.05, 0.05, BW], [0, 0, BW / 2, 0.05, BH, 0.05], [0, 0, -BW / 2, 0.05, BH, 0.05]].map(([x, y, z, w, h, d]) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), cyM); m.position.set(x, y, z); xpBar.add(m); return m; });
  const fillGeo = new THREE.BoxGeometry(0.02, BH - 0.12, 1); fillGeo.translate(0, 0, -0.5);
  const fill = new THREE.Mesh(fillGeo, cyFill); fill.position.set(0, 0, BW / 2 - 0.06); xpBar.add(fill);
  const ticks = []; for (let i = 1; i < 10; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.14, 0.02), cyM); m.position.set(0, -BH / 2 - 0.11, BW / 2 - (BW * i) / 10); xpBar.add(m); ticks.push(m); }
  const xpWord = wordPlane("XP", { h: 0.62, color: "#3DD9E8", gain: 2.2 }); xpWord.mesh.position.set(0, BH / 2 + 0.42, BW / 2 - 0.45); xpWord.mesh.rotation.y = Math.PI / 2; xpBar.add(xpWord.mesh);
  const backPanel = new THREE.Mesh(new THREE.PlaneGeometry(BW, BH), new THREE.MeshBasicMaterial({ color: 0x061014, transparent: true, opacity: 0.55, fog: false, depthWrite: false })); backPanel.rotation.y = Math.PI / 2; backPanel.position.x = -0.02; xpBar.add(backPanel);
  // curb lines that draw themselves down the street, and a dashed route on the road (graphic motif, not the app)
  const curbs = [4.12, -4.12].map(z => { const g = new THREE.BoxGeometry(1, 0.02, 0.03); g.translate(-0.5, 0, 0); const m = new THREE.Mesh(g, cyM); m.position.set(C0.x + 3, 0.17, z); city.scene.add(m); return m; });
  const route = []; for (let i = 0; i < 40; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.01, 0.06), cyM); const x = C0.x + 1 - i * 1.6; m.position.set(x, 0.02, 2.6 - 1.4 * Math.sin(x * 0.05)); m.rotation.y = Math.atan(1.4 * 0.05 * Math.cos(x * 0.05)); city.scene.add(m); route.push(m); }
  /* ================= montage keywords (DOM, crisp): index · word · what the screen really says ================= */
  const KW = {
    seance: ["01 · Séance", "Séance", "260 sports · saisie manuelle ou GPX / Garmin", 118],
    moment: ["02 · Expérience", "XP", "Chaque séance enregistrée rapporte de l'XP", 118, "cy"],
    defis: ["03 · Défis", "Défis", "Entre amis · une mesure commune, aucune mise", 118],
    classement: ["04 · Classement", "Entre amis", "Régularité et progrès sur 28 jours", 92],
    aventure: ["05 · Aventure", "Aventure", "L'archipel des Marées", 100],
    quetes: ["06 · Quêtes", "Quêtes", "Tes quêtes de la semaine", 118],
    progres: ["07 · Statistiques", "Progrès", "Ta semaine : séances, temps, jours actifs", 118],
    qg: ["08 · Niveau", "Niveau", "Des niveaux et des rangs à gravir", 118],
  };
  const kws = {};
  for (const [k, [idx, word, sub, size, cls]] of Object.entries(KW)) {
    const d = el("div", "kw", ui, `<small>${idx}</small><div class="wd"><b class="${cls || ""}" style="font-size:${size}px">${[...word].map(c => `<i style="display:inline-block;font-style:normal">${c === " " ? "&nbsp;" : c}</i>`).join("")}</b></div><span>${sub}</span>`);
    kws[k] = { d, letters: [...d.querySelectorAll(".wd i")], small: d.querySelector("small"), sub: d.querySelector("span") };
  }
  function showKw(k, t, t0) {
    const K = kws[k]; setO(K.d, 1);
    const n = K.letters.length;
    K.letters.forEach((c, i) => { const u = E.outExpo(inv(t0 + i * 0.022, t0 + 0.26 + i * 0.022, t)); c.style.transform = `translateY(${((1 - u) * 104).toFixed(1)}px)`; });
    const us = E.outCub(inv(t0 + 0.05, t0 + 0.3, t)); K.small.style.opacity = us.toFixed(3); K.small.style.transform = `translateX(${((1 - us) * -12).toFixed(1)}px)`;
    const ub = E.outCub(inv(t0 + 0.14, t0 + 0.42, t)); K.sub.style.opacity = ub.toFixed(3);
    K.d.style.transform = `translateX(${(-(t - t0) * 7).toFixed(1)}px)`; void n;
  }

  /* ================= game FX ================= */
  const ringG = shockRing(P.am); game.scene.add(ringG.mesh);
  const burstG = burst(90, { size: 0.09, colors: [0xffd27a, 0xffb33a, 0xfff1c9], seed: 3 }); game.scene.add(burstG.points);
  const burstB = burst(50, { size: 0.05, colors: [0xffe1a0, 0x8ff5ff], seed: 7 }); game.scene.add(burstB.points);
  const colMat = new THREE.MeshBasicMaterial({ color: 0xffc35a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const column = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.9, 6, 24, 1, true), colMat); game.scene.add(column);

  /* ================= DOM ================= */
  const voices = await loadVoices();
  const capLines = VOICE.filter(v => v.id !== "regles").map(v => ({ key: "v5_voice", at: v.at - v.from, from: v.from, to: v.to, y: 694, cls: "f5",
    hi: v.id === "jeu" ? "#FFD27A" : ["vraie"].includes(v.id) ? "#F1F3EF" : "#8CEAF2" }));
  const MT = ["seance", "defi", "histoire"]; // phrases spoken over app screens: top band, left-aligned
  const cap = captions(ui, voices, capLines.filter((L, i) => !MT.includes(VOICE.filter(v => v.id !== "regles")[i].id)), { maxChars: 27, hold: 0.45 });
  const mtLine = id => { const v = VOICE.find(x => x.id === id); return { key: "v5_voice", at: v.at - v.from, from: v.from, to: v.to, y: 258, cls: "f5 mt", hi: "#8CEAF2" }; };
  const capM1 = captions(ui, voices, [mtLine("seance"), mtLine("defi")], { maxChars: 34, hold: 0.45 });
  const capM2 = captions(ui, voices, [mtLine("histoire")], { maxChars: 28, hold: 0.45 });
  const caps = [cap, capM1, capM2];
  { // the three caption sets share one timeline: a phrase leaves when the next one (from any set) arrives
    const all = caps.flatMap(C => C.phrases).sort((a, b) => a.t0 - b.t0);
    for (let i = 0; i < all.length - 1; i++) all[i].t1 = Math.min(all[i].t1, all[i + 1].t0); }

  // game HUD
  const gq = el("div", "ghud gq", ui, `<small>Quête principale</small><b>Atteindre l'autel du sommet</b><div class="st"><i></i><span>Objectif 2 / 3</span></div>`);
  const gqSt = gq.querySelector(".st span");
  const gxp = el("div", "ghud gxp", ui, `<div class="row"><span class="lv">NIV 12</span><span class="pl"></span></div><div class="bar"><i></i></div>`);
  const gxpFill = gxp.querySelector(".bar i"), gxpLv = gxp.querySelector(".lv"), gxpPl = gxp.querySelector(".pl");
  const glvl = el("div", "ghud glvl", ui, `<small>Niveau supérieur</small><b>13</b>`);
  const gitem = el("div", "ghud gitem", ui, `<small>Nouvel équipement</small><b>Brassard de l'aube</b><em>Épique · +12 endurance</em>`);
  const gplus = el("div", "ghud gplus abs", ui, "+150 XP");

  // TITAN HUD (real world)
  const mkBrk = () => { const d = el("div", "thud brk", ui, "<i></i><i></i><i></i><i></i>"); return { d, c: [...d.children] }; };
  const brk = [mkBrk(), mkBrk(), mkBrk(), mkBrk()];
  const mkTag = (top, main) => { const d = el("div", "thud tag", ui, `<div class="ln"></div><div class="tx">${top}<b>${main}</b></div>`); return { d, ln: d.querySelector(".ln"), tx: d.querySelector(".tx") }; };
  const tagRun = mkTag("Course à pied", "8,4 km · 46 min");
  const tags = { bike: mkTag("Vélo", "Sortie du matin"), lift: mkTag("Musculation", "Soulevé de terre"), climb: mkTag("Escalade", "Bloc"), run: mkTag("Course à pied", "Camille"),
    allBike: mkTag("Vélo", ""), allLift: mkTag("Musculation", ""), allClimb: mkTag("Escalade", ""), allRun: mkTag("Course", "") };
  const hline = el("div", "thud hline", ui); const tk = el("div", "thud ticks", ui); const dots = [el("div", "dot", ui), el("div", "dot", ui)];
  const capband = el("div", "capband", ui);
  const xpline = el("div", "xpline", ui, "<i></i>"); const xplineFill = xpline.firstChild;
  const th5 = el("div", "th5", ui, `<small>La vie n'a pas de barre d'XP.</small><b>Maintenant,<br><em>si.</em></b>`);
  const card = endCard(ui, { tagline: "Change les règles du jeu.", tagSize: 96, ctaLead: "Commence gratuitement", cta: "titan-app.fr", legal: "Application web · le cœur de TITAN est gratuit", top: 300 });
  const tagEl = card.root.querySelector(".disp"); tagEl.style.maxWidth = "500px"; tagEl.style.fontStretch = "66%"; tagEl.style.lineHeight = ".9";

  /* ---------- HUD helpers ---------- */
  function showBrk(b, box, u, o = 1) {
    if (!box || u <= 0) { setO(b.d, 0); return; }
    setO(b.d, o); const [x0, y0, x1, y1] = box; b.d.style.left = x0.toFixed(1) + "px"; b.d.style.top = y0.toFixed(1) + "px"; b.d.style.width = (x1 - x0).toFixed(1) + "px"; b.d.style.height = (y1 - y0).toFixed(1) + "px";
    const a = (3 + 15 * E.outCub(clamp(u))).toFixed(1) + "px"; for (const c of b.c) { c.style.width = a; c.style.height = a; }
  }
  function showTag(g, x, y, u, { len = 46, dx = 1, o = 1 } = {}) {
    if (u <= 0) { setO(g.d, 0); return; }
    setO(g.d, o); g.d.style.left = x.toFixed(1) + "px"; g.d.style.top = y.toFixed(1) + "px";
    const a = E.outCub(clamp(u / 0.5)), b = E.outCub(clamp((u - 0.35) / 0.65));
    g.ln.style.width = (len * a).toFixed(1) + "px"; g.ln.style.transform = `rotate(${dx > 0 ? -38 : -142}deg)`;
    const ex = Math.cos(38 * Math.PI / 180) * len * dx, ey = -Math.sin(38 * Math.PI / 180) * len;
    g.tx.style.transform = `translate(${(ex + (dx > 0 ? 0 : -120)).toFixed(1)}px, ${(ey - 30).toFixed(1)}px)`; g.tx.style.opacity = b.toFixed(3);
    g.tx.style.clipPath = `inset(0 ${(100 - 100 * b).toFixed(1)}% 0 0)`;
  }
  /** Screen box of a character (feet → top of head), with a margin. */
  function charBox(R, camera, m = 0.12) {
    const head = worldOf(R.head).add(V(0, 0.28 * R.height, 0)), feet = R.root.position.clone();
    const a = toScreen(head, camera), b = toScreen(feet, camera); const h = Math.abs(b.y - a.y); const w = h * 0.42;
    const cx = (a.x + b.x) / 2; return [cx - w / 2 - h * m * 0.5, a.y - h * m * 0.3, cx + w / 2 + h * m * 0.5, b.y + h * m * 0.15];
  }

  /* ================= grades ================= */
  const gradeGame = () => { renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.92; Object.assign(look, { lift: [0.015, 0.008, 0], gain: [1.06, 1.0, 0.9], gamma: [1.02, 1, 0.98], sat: 1.16, contrast: 1.05, vig: 0.85, grain: 0.02, ca: 0.15 }); bloom.strength = 0.32; bloom.threshold = 0.95; bloom.radius = 0.5; };
  const gradeReal = (k = 0) => { // k: 0 grey dawn → 1 TITAN light
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.35;
    Object.assign(look, { lift: [lerp(0.012, 0.0, k), lerp(0.016, 0.02, k), lerp(0.026, 0.03, k)], gain: [lerp(0.94, 0.96, k), lerp(0.99, 1.0, k), lerp(1.05, 1.04, k)], gamma: [1, 1, 1],
      sat: lerp(0.5, 0.72, k), contrast: lerp(1.04, 1.12, k), vig: 1.15, grain: lerp(0.075, 0.055, k), grainSize: 1.4, ca: 0.25 });
    bloom.strength = lerp(0.2, 0.75, k); bloom.threshold = lerp(0.95, 0.88, k); bloom.radius = 0.5;
  };
  const gradeStudio = () => { renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.0; Object.assign(look, { lift: [0, 0.005, 0.01], gain: [1, 1, 1], sat: 1.04, contrast: 1.06, vig: 1.25, grain: 0.035, grainSize: 1.2, ca: 0.2 }); bloom.strength = 0.35; bloom.threshold = 1.3; bloom.radius = 0.6; };

  /* ================= the city state shared by several shots ================= */
  const CRY = -Math.PI / 2; // Camille's stop (C0, declared with the bar): near sidewalk, between two lamps, facing -X
  function cityTitan(t) { // how far the TITAN layer has taken the street (0..1) + per-element progress
    const k = ss(T.hud1, T.barDraw[1], t);
    // the XP bar
    const draw = E.inOutCub(inv(T.barDraw[0], T.barDraw[0] + 0.5, t));
    const show = t >= T.barDraw[0];
    xpBar.visible = show;
    frameParts.forEach((m, i) => { m.scale.set(1, 1, 1); m.visible = show; });
    frameParts[0].scale.z = Math.max(0.001, draw); frameParts[0].position.z = BW / 2 * (1 - draw);
    frameParts[1].scale.z = Math.max(0.001, draw); frameParts[1].position.z = BW / 2 * (1 - draw);
    frameParts[3].visible = draw > 0.98; backPanel.visible = show; backPanel.material.opacity = 0.55 * draw; backPanel.scale.x = Math.max(0.001, draw); backPanel.position.z = BW / 2 * (1 - draw);
    let p = 0.31 * E.outCub(inv(T.barDraw[0] + 0.45, T.barDraw[1], t)); // 31 % = 4 797 / 15 450 XP (the QG screen)
    p = lerp(p, 1, E.inOutCub(inv(18.45, 19.4, t))); // the final rise
    fill.scale.z = Math.max(0.001, (BW - 0.1) * p); fill.visible = show && p > 0.002;
    ticks.forEach((m, i) => { m.visible = show && draw > (i + 1) / 10; });
    xpWord.mesh.visible = true; xpWord.mat.opacity = ss(T.barDraw[0] + 0.3, T.barDraw[0] + 0.7, t);
    // curb lines + route
    const run = E.outCub(inv(T.hud1 + 0.2, T.barDraw[1] + 0.3, t)) * 90;
    curbs.forEach(m => { m.visible = run > 0.05; m.scale.x = Math.max(0.01, run); });
    route.forEach((m, i) => { m.visible = i * 1.6 < run * 0.9 - 2; });
    // lamps: sodium → cyan, sweeping away from Camille
    city.lamps.forEach(L => {
      const d = Math.abs(L.x - C0.x) + (L.s < 0 ? 4 : 0); const u = ss(T.lamps + d * 0.012, T.lamps + d * 0.012 + 0.12, t);
      L.bulb.material.color.copy(col(0xffb46b)).lerp(col(0x8ceaf2), u).multiplyScalar(lerp(2.2, 3.2, u));
    });
    return k;
  }
  function lampLightsNear(x0, t) {
    const near = [...city.lamps].sort((a, b) => Math.abs(a.x - x0) - Math.abs(b.x - x0)).slice(0, 4);
    near.forEach((L, i) => { const Lt = city.lampLights[i]; Lt.position.set(L.x, 5.7, L.z - L.s * 1.1); const d = Math.abs(L.x - C0.x) + (L.s < 0 ? 4 : 0); const u = ss(T.lamps + d * 0.012, T.lamps + d * 0.012 + 0.12, t); Lt.color.copy(col(0xffb46b)).lerp(col(0x3dd9e8), u); Lt.intensity = lerp(6, 10, u); });
  }
  function cityShadowAt(p) { city.dir.target.position.copy(p); city.dir.position.copy(p).add(V(14, 24, -8)); }

  /* ================= update ================= */
  function hideAll() {
    for (const n of [gq, gxp, glvl, gitem, gplus, hline, tk, ...dots, xpline, capband]) setO(n, 0);
    for (const b of brk) setO(b.d, 0); setO(tagRun.d, 0); for (const g of Object.values(tags)) setO(g.d, 0);
    for (const K of Object.values(kws)) setO(K.d, 0);
    insert.visible = false; phoneC.group.visible = true; glow.intensity = 0; shotLight.intensity = 0; rim.intensity = 0; spill.intensity = 0; city.hemi.intensity = CITY_HEMI; city.dir.intensity = CITY_DIR; city.fog.color.copy(FOG0.c); city.fog.near = FOG0.n; city.fog.far = FOG0.f; cam.watchFace.material.color.setScalar(1); handC.visible = false; for (const m of fistR()) m.visible = true; for (const p of city.pigeons) p.visible = false; // (state-free: only the real-world shots show them)
    bike.group.visible = cyc.root.visible = true;
  }

  /* ---------- 1. THE GAME (0–3 s) ---------- */
  const HERO_STOP = V(0.15, gameTop + 0.24, 0.3);
  function heroAt(t) {
    // run from z 14 up the path, decelerate onto the summit by 1.36, slap the banner pole at 1.4, turn at the cut (2.0)
    const z = lerp(14.5, HERO_STOP.z, E.outQuad(inv(0, 1.38, t)) * 0.35 + inv(0, 1.38, t) * 0.65);
    const x = lerp(pathX(z), HERO_STOP.x, ss(3, 0.3, z));
    const y = Math.max(gameH(x, z), Math.hypot(x, z) < 2.3 ? gameTop + 0.24 : 0);
    return V(x, y, z);
  }
  function updateGame(t) {
    stage.setShot(game.scene, camG); gradeGame();
    waveFlag(game, t, 1 + 0.6 * ss(T.touch, T.touch + 0.2, t)); game.crystal.rotation.y = t * 1.4; game.crystal.position.y = 1.75 + Math.sin(t * 2.2) * 0.06;
    game.islands.forEach((g, i) => { g.position.y += Math.sin(t * 0.6 + i) * 0.004; });
    const R = hero;
    if (t < T.g3) {
      const p = heroAt(t), running = t < 1.36;
      place(R, p.x, p.y, p.z, Math.PI);
      if (running) runPose(R, t * 1.55, lerp(0.85, 0.5, ss(1.0, 1.36, t)));
      else { stance(R, t, { heavy: 0.9, headDown: -0.05 }); }
      if (t > 1.2) { // reach and slap the pole with the right hand
        const u = E.outCub(inv(1.22, 1.4, t)) * (1 - ss(1.75, 2.0, t) * 0.0);
        const pre = snap(R); armIK(R, R.sides.R, game.altar.localToWorld(V(0.75, 1.45, -0.2)), V(p.x - 1.5, p.y + 0.5, p.z + 0.5)); const post = snap(R); blendPose(R, pre, post, u);
        R.neck.rotation.x = -0.25 * u;
      }
      waveCape(R, t, running ? 1.4 : 0.7, running ? 0.35 : 0.05);
      R.bracer.visible = false;
    } else {
      place(R, HERO_STOP.x, HERO_STOP.y, HERO_STOP.z, 0.0); // turned to face down the hill (+Z)
      const u = inv(T.raise, T.raise + 0.32, t);
      wristLook(R, t, u, { heavy: 0.75 });
      waveCape(R, t, 0.6, 0.05);
      const b = inv(T.gear, T.gear + 0.3, t); R.bracer.visible = b > 0; R.bracer.scale.setScalar(Math.max(0.001, 0.82 * E.outBackS(clamp(b)))); R.bracerMat.emissiveIntensity = 0.45 + 2.5 * (1 - ss(T.gear, T.gear + 0.45, t));
    }
    // cameras
    if (t < T.g2) { // behind, low, the hero runs up toward the altar and the sun
      const p = heroAt(t); aim(camG, V(p.x + 1.6, p.y + 0.9, p.z + 5.6 - t * 0.6), V(0.2, gameTop + 1.6, -1), 40, -0.03);
    } else if (t < T.g3) { // side tracking: the slap
      const p = heroAt(Math.min(t, 1.38)); const k = ss(T.g2, 2.0, t);
      aim(camG, V(p.x + 6.2 - k * 0.4, p.y + 1.1, p.z + 1.4), V(p.x + 0.1, p.y + 1.3, p.z - 0.3), 32);
    } else matchCam(camG, R, t, 0);
    // FX
    ringG.mesh.position.set(HERO_STOP.x, HERO_STOP.y + 0.02, HERO_STOP.z); ringG.set(t, T.levelUp, 0.9, 3.2, 0.12);
    burstG.set(t, T.touch, { origin: game.altar.localToWorld(V(0.75, 2.4, -0.2)), speed: 4, up: 3, gravity: 3, life: 1.3 });
    burstB.set(t, T.gear, { origin: worldOf(R.bracer), speed: 1.2, up: 1.5, gravity: 0.5, life: 0.7, drag: 2.5 });
    column.position.set(HERO_STOP.x, HERO_STOP.y + 3, HERO_STOP.z); column.scale.set(0.7, 1, 0.7); colMat.opacity = 0.08 * Math.sin(Math.PI * clamp(inv(T.levelUp - 0.05, T.levelUp + 0.6, t)));
    look.flash = 0.22 * Math.exp(-Math.max(0, t - T.touch) * 9) * (t >= T.touch ? 1 : 0) + 0.07 * Math.exp(-Math.max(0, t - T.levelUp) * 8) * (t >= T.levelUp ? 1 : 0); look.flashColor = [1, 0.8, 0.45];
    // HUD
    setO(gq, ss(0.1, 0.35, t)); gq.classList.toggle("done", t >= T.touch); gqSt.textContent = t >= T.touch ? "Quête accomplie" : "Objectif 2 / 3";
    tr(gq, (1 - E.outCub(inv(0.1, 0.4, t))) * -20, 0);
    setO(gxp, ss(0.15, 0.4, t));
    const xp = t < T.xpFill[0] ? 0.62 : t < T.levelUp ? lerp(0.62, 1, E.outCub(inv(T.xpFill[0], T.levelUp - 0.05, t))) : lerp(0, 0.18, E.outCub(inv(T.levelUp, T.levelUp + 0.5, t)));
    gxpFill.style.width = (xp * 100).toFixed(1) + "%"; gxpLv.textContent = t >= T.levelUp ? "NIV 13" : "NIV 12"; gxpPl.textContent = t >= T.touch ? "+150 XP" : "";
    const lv = inv(T.levelUp, T.levelUp + 0.25, t); setO(glvl, t < T.levelUp ? 0 : 1 - ss(2.9, 3.0, t) * 0); glvl.style.transform = `scale(${lerp(1.5, 1, E.outExpo(lv)).toFixed(3)})`; glvl.style.opacity = (t >= T.levelUp ? E.outCub(lv) * (1 - ss(2.75, 2.95, t)) : 0).toFixed(3);
    const it = inv(T.gear + 0.08, T.gear + 0.3, t); setO(gitem, E.outCub(it)); tr(gitem, (1 - E.outCub(it)) * 24, 0);
    // "+150 XP" rises from the pole
    if (t > T.touch && t < T.touch + 0.9) { const s = toScreen(game.altar.localToWorld(V(0.75, 2.2, -0.2)), camG); const u = inv(T.touch, T.touch + 0.9, t); setO(gplus, Math.min(1, Math.sin(Math.PI * u) * 1.4)); tr(gplus, clamp(s.x - 20, 24, 330), Math.max(250, s.y - 60 * E.outCub(u))); } else setO(gplus, 0);
  }

  /* the match-cut framing: identical in both worlds (character-local), one continuous push-in from 2.0 to 4.5 s */
  function matchCam(camera, R, t, handheld) {
    const k = E.inOutSine(inv(2.0, 4.5, t)); const d = lerp(1.18, 1.0, k);
    R.root.updateMatrixWorld(true);
    const [hx, hy, hr] = hh(t, handheld, 11);
    const p = LW(R, 0.68 * d + hx * 3, 1.5 + hy * 3, 2.1 * d), tg = LW(R, -0.12, 1.3, 0.1);
    aim(camera, p, tg, 33, hr * 0.5);
  }

  /* ---------- 2–3. THE REAL WORLD (3–9 s) ---------- */
  function camillePose(t, raise = 0) {
    const re = () => place(cam, C0.x, C0.y, C0.z, CRY); // resetPose also resets the root: always re-place
    re();
    if (t < T.armDown) wristLook(cam, t, 1, { heavy: 0.85 });
    else if (t < T.phoneUp - 0.25) { // lower the arm → left hand on the hip, right arm hanging (phone in it)
      wristLook(cam, t, 1, { heavy: 0.85 }); const A = snap(cam); re(); handsOnHips(cam, t, { heavy: 0.9 }); armIK(cam, cam.sides.R, LW(cam, -0.24, 0.8, 0.08), LW(cam, -0.4, 1.0, -0.5)); const B = snap(cam);
      blendPose(cam, A, B, E.inOutCub(inv(T.armDown, T.armDown + 0.45, t)));
    } else {
      const lift = inv(T.phoneUp - 0.25, T.phoneShot + 0.3, t) - ss(T.hero, T.hero + 0.4, t) * 0.55;
      handsOnHips(cam, t, { heavy: 0.9 }); armIK(cam, cam.sides.R, LW(cam, -0.24, 0.8, 0.08), LW(cam, -0.4, 1.0, -0.5)); const A = snap(cam); re();
      phoneLook(cam, t, 1, { heavy: lerp(0.7, 0.4, ss(6, 8, t)), look: 1 - ss(T.hero, T.hero + 0.5, t) }); const B = snap(cam);
      blendPose(cam, A, B, E.inOutCub(clamp(lift)));
      if (t > T.hero) { cam.neck.rotation.x -= 0.35 * ss(T.hero + 0.1, T.hero + 0.6, t); cam.head.rotation.y += 0.25 * Math.sin(Math.PI * inv(T.hero + 0.4, 8.9, t)); } // she looks up at the street
    }
    setFace(cam, { blink: (t % 2.7) < 0.09 ? 1 : 0 });
    if (raise > 0) { // the phone comes up to chest height, her head bows over it (the close shots of 5.7–7.3 s)
      const A = snap(cam); armIK(cam, cam.sides.R, LW(cam, -0.05, 1.28, 0.36), LW(cam, -0.55, 0.9, -0.2)); cam.neck.rotation.x += 0.28; cam.head.rotation.x += 0.12; const B = snap(cam); blendPose(cam, A, B, E.inOutCub(raise));
    }
    if (cam.ponytail) { // the tail hangs with gravity from the back of the head, whatever the head does
      cam.root.updateMatrixWorld(true); const q = new THREE.Quaternion(); cam.head.getWorldQuaternion(q); q.invert();
      const back = LW(cam, 0, 0, -1).sub(LW(cam, 0, 0, 0)); const d = V(0, -1, 0).add(back.multiplyScalar(0.35)).normalize().applyQuaternion(q);
      cam.ponytail.quaternion.setFromUnitVectors(V(0, -1, 0), d); cam.ponytail.position.set(0, 0.1, -0.1).add(d.clone().multiplyScalar(0.14));
    }
    // phone in the right hand, screen toward her face
    cam.root.updateMatrixWorld(true); const hand = worldOf(cam.sides.R.hand); const eye = worldOf(cam.head).add(V(0, 0.1, 0));
    phoneC.group.position.copy(hand).add(V(0, -0.02, 0)); phoneC.group.lookAt(eye);
    phoneC.group.rotateX(-0.1);
    const on = ss(T.screenOn, T.screenOn + 0.25, t);
    phoneC.draw("qg", null, 0, { brightness: Math.max(0.02, on), time: "07:42" });
    glow.position.copy(LW(cam, 0.02, 1.47, 0.42)); glow.distance = 0.7; glow.intensity = on * 0.3;
    return { hand, eye };
  }
  function hudHorizon(t) { // the first TITAN line: the horizon down the street, at her eye level
    const s = toScreen(LW(cam, 0, 1.6, 40), camC); const y = clamp(s.y, 150, 700);
    const lu = E.inOutCub(inv(T.hud1, T.hud1 + 0.55, t)); setO(hline, lu > 0 ? 0.85 : 0); hline.style.top = y.toFixed(1) + "px"; hline.style.width = (540 * lu).toFixed(1) + "px";
    setO(tk, lu * 0.75); tk.style.left = "24px"; tk.style.top = (y - 8).toFixed(1) + "px"; tk.style.width = (400 * lu).toFixed(1) + "px";
  }
  function updateReal(t) {
    stage.setShot(city.scene, camC);
    const k = cityTitan(t); gradeReal(k * 0.9);
    lampLightsNear(C0.x, t); cityShadowAt(C0);
    const { eye } = camillePose(t, ss(5.55, 5.85, t) * (1 - ss(T.hero, T.hero + 0.35, t)));
    city.pigeons.forEach((p, i) => { // pecking, then they take off when the lamps turn
      const b = p.userData.base || (p.userData.base = p.position.clone()); const f = Math.max(0, t - (T.lamps + 0.05 + i * 0.04));
      p.position.set(b.x - f * f * 5 * (0.6 + i * 0.1), b.y + f * f * 7 + f * 1.5, b.z - f * 3 * (i % 2 ? 1 : -0.4)); p.rotation.x = f > 0 ? -0.5 : Math.max(0, Math.sin(t * (5 + i) + i * 2)) ** 8 * 0.5;
      p.scale.set(f > 0 ? 1 + 0.6 * Math.abs(Math.sin(t * 40 + i)) : 1, 1, 1); p.visible = f < 1.2; });
    bike.group.visible = false;
    const WATCH = 3.6, OTS = 6.5;
    if (t < WATCH) { // R1 — the match: same pose, same frame, same push; hand-held now, and in silhouette against the dawn
      matchCam(camC, cam, t, 1);
      backlight(camC.position, LW(cam, 0, 1.3, 0), { i: 6.5, side: -0.5, up: 0.5, hemi: 0.22, dir: 0.06 });
    } else if (t < T.wide) { // R1b — insert on the watch: 8,40 km, 46:12. The screen just goes dark. Nothing else.
      camillePose(3.5); phoneC.group.visible = false;
      const fc = cam.watchFace; const fp = worldOf(fc); const n = new THREE.Vector3(); fc.getWorldDirection(n);
      const upW = V(0, 1, 0).transformDirection(fc.matrixWorld); const sideW = n.clone().cross(upW).normalize();
      const u = E.inOutSine(inv(WATCH, T.wide, t)); const [hx, hy, hr] = hh(t, 0.35, 17);
      const p = fp.clone().add(n.clone().multiplyScalar(lerp(0.27, 0.22, u))).add(sideW.clone().multiplyScalar(0.012 + hx * 0.3)).add(upW.clone().multiplyScalar(-0.045 + hy * 0.3));
      aim(camC, p, fp.clone().add(upW.clone().multiplyScalar(-0.018)), 30, hr * 0.3, upW);
      backlight(p, fp, { i: 4.5, side: 0.7, up: 0.6, hemi: 0.35, dir: 0.15, mist: 0.6 });
      fc.material.color.setScalar(lerp(1, 0.12, ss(4.12, 4.3, t)));
    } else if (t < T.phoneShot) { // R2 — long lens down the sidewalk: alone, breathing, silence
      const [hx, hy, hr] = hh(t, 0.5, 4);
      aim(camC, V(C0.x - 7.5 + hx * 2, 7.2 + hy, 1.6), V(C0.x + 0.6, 0.35 + hy * 0.5, 5.7), 30, hr * 0.3);
    } else if (t < OTS) { // R3a — over her right shoulder: the screen lights up, its cyan on her cheek and on the pavement
      const [hx, hy, hr] = hh(t, 0.5, 6);
      const k = E.inOutSine(inv(T.phoneShot, OTS, t));
      const ph = phoneC.group.position.clone();
      const p = LW(cam, -0.5 + hx * 0.5, 2.28 + hy * 0.5 - k * 0.05, -0.3 + k * 0.05); aim(camC, p, ph.clone().lerp(LW(cam, 0.0, 1.66, 0.1), 0.22), 22, hr * 0.4 - 0.08);
      phoneC.group.lookAt(camC.position.clone().lerp(LW(cam, 0, 1.75, 0.12), 0.35)); handC.visible = true; for (const m of fistR()) m.visible = false; // the screen turns to us a little (a film cheat), her glove round it
      backlight(p, LW(cam, 0, 1.4, 0), { i: 4.2, side: -0.6, up: 0.45, hemi: 0.3, dir: 0.1, mist: 0.7 });
      const on = ss(T.screenOn, T.screenOn + 0.25, t);
      spill.position.copy(ph).add(LW(cam, 0, 0, 0.45).sub(LW(cam, 0, 0, 0))).add(V(0, -0.35, 0)); spill.distance = 3.5; spill.intensity = on * 5;
      glow.position.copy(LW(cam, 0.02, 1.42, 0.26)); glow.distance = 0.6; glow.intensity = on * 0.45;
      hudHorizon(t);
    } else if (t < T.hero) { // R3b — three-quarter back, low: she is a silhouette on the sky, a cut light on the shoulder and the profile
      const [hx, hy, hr] = hh(t, 0.6, 9);
      const k = E.inOutSine(inv(OTS, T.hero, t));
      const p = LW(cam, 1.55 + hx, 0.8 + hy + k * 0.05, -1.15 + k * 0.1); aim(camC, p, LW(cam, -0.1, 1.28, 0.3), 42, hr * 0.4 + 0.03);
      backlight(p, LW(cam, 0, 1.45, 0), { i: 7, side: -0.35, up: 0.38, hemi: 0.25, dir: 0.06 });
      const on = ss(T.screenOn, T.screenOn + 0.25, t); spill.position.copy(phoneC.group.position).add(V(-0.3, 0, 0)); spill.intensity = on * 2.0;
      hudHorizon(t);
      const hd = toScreen(LW(cam, 0, 1.62, 0.05), camC); const dx = hd.x > 270 ? -1 : 1;
      showTag(tagRun, clamp(hd.x + dx * 40, 150, 400), hd.y - 30, inv(6.8, 7.2, t), { len: 46, dx });
    } else { // R4 — low angle, the street turns: XP bar in space, lamps to cyan, lines down the curbs
      const [hx, hy, hr] = hh(t, 0.8, 8);
      const u = E.inOutSine(inv(T.hero, 9.0, t));
      aim(camC, V(C0.x + 5 - u * 0.8 + hx, 0.5 + u * 0.12 + hy, 6.7), V(C0.x - 14, 3.7 + u * 0.2, 3.6), 55, hr * 0.4 + 0.02);
      const b = charBox(cam, camC); showBrk(brk[0], b, inv(T.hero + 0.2, T.hero + 0.6, t), 0.9);
      const s = toScreen(worldOf(cam.head), camC); showTag(tagRun, Math.min(s.x + 30, 290), s.y - 10, inv(T.hero + 0.35, T.hero + 0.8, t), { len: 38 });
    }
  }

  /* ---------- 4. THE MONTAGE (9–17 s) ---------- */
  // Montage framing: the keyword sits at the top (y 112–250), the phone below it (top ≈ 262 px, ≈ 600 px tall), the caption at
  // the bottom over the dark lower part of the screens.
  // insert in the street (POV over her right shoulder): the phone + hand ride with the camera
  function updateInsert(t, screen, t0, t1) {
    stage.setShot(city.scene, camI); cityTitan(t); gradeReal(0.95); renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.05; lampLightsNear(C0.x - 4, t); cityShadowAt(V(C0.x - 4, 0, 5));
    camillePose(8.9); cam.root.visible = false; phoneC.group.visible = false; xpWord.mesh.visible = false;
    bike.group.visible = false;
    insert.visible = true;
    const u = inv(t0, t1, t); const [hx, hy, hr] = hh(t, 0.5, 21);
    const push = E.inOutSine(u);
    const out = screen === "qg" ? E.inOutCub(inv(16.0, 16.5, t)) : 0; // she lowers the phone: the street (and the bar) take the frame
    const run = Math.max(0, t - 16.55); // she sets off: the point of view starts running
    aim(camI, V(C0.x - 0.2 - push * 0.35 - out * 1.2 - run * run * 3 + hx, 1.52 + hy + out * 0.1 + Math.abs(Math.sin(run * 9)) * 0.035 * Math.min(1, run * 4), 5.45), V(C0.x - 14, lerp(1.25, 3.6, out), lerp(4.9, 4.2, out)), 40, hr * 0.5);
    insert.position.set(0.004, -0.0315 - out * 0.2, -0.335 + push * 0.025); insert.rotation.set(-0.1 + out * 0.5, 0.07, 0.025 + Math.sin(t * 1.3) * 0.008);
    phoneI.draw(screen, null, 0, { time: "07:43" }); glassI.set(0.15 + push * 0.25, 0.08);
    showKw(screen, t, t0); if (out > 0) setO(kws[screen].d, 1 - ss(16.0, 16.25, t));
  }
  function studioShot(t, { screen, rim, phone, camera, fov = 36, scroll = 0, t0 }) {
    stage.setShot(studio.scene, camS); gradeStudio();
    phoneS.draw(screen, null, 0, { time: "07:44", scrollA: scroll });
    phoneS.group.position.copy(phone.p); phoneS.group.rotation.set(...phone.r);
    studio.rim.color.set(rim); studio.rim2.color.set(rim); studio.stripMat.color.set(rim).multiplyScalar(2.5);
    studio.rim.position.copy(phone.p).add(V(1.3, 1.1, -1.3)); studio.rim2.position.copy(phone.p).add(V(-1.6, -0.6, -1.0)); studio.key.target.position.copy(phone.p);
    aim(camS, camera.p, camera.tg, fov, camera.roll || 0, camera.up);
    showKw(screen, t, t0);
    glassS.set(0.2 + phone.r[1] * 0.6 + phone.r[0] * 0.4, 0.1);
  }
  /** Camera that frames the studio phone (1.66 tall at the origin height y0) with its top at ~262 px and ~600 px tall, from a direction. */
  function frameCam(dir, { y0 = 1.0, size = 600, top = 262, fov = 34, shiftX = 0 } = {}) {
    const Hf = (1.66 * 960) / size, d = Hf / (2 * Math.tan((fov * Math.PI) / 360));
    const cy = (top + size / 2 - 480) * Hf / 960; // phone centre below the frame centre → aim above it
    const n = dir.clone().normalize(); const tg = V(shiftX, y0 + cy, 0);
    return { p: tg.clone().add(n.multiplyScalar(d)), tg };
  }
  function updateMontage(t) {
    const M = T.m;
    if (t < M.moment) return updateInsert(t, "seance", M.seance, M.moment);
    if (t < M.defis) { // XP — tight on the recap, the screen scrolls to the reward, the camera eases back
      const u = E.outQuint(inv(M.moment, M.defis - 0.1, t));
      const c = frameCam(V(lerp(0.05, 0.28, u), lerp(-0.02, 0.05, u), 1), { size: lerp(900, 640, u), top: lerp(300, 300, u) });
      return studioShot(t, { screen: "moment", rim: P.cy, t0: M.moment, scroll: 150 * E.inOutCub(inv(M.moment + 0.15, M.moment + 0.7, t)),
        phone: { p: V(0, 1.0, 0), r: [0, lerp(-0.18, -0.06, u), 0] }, camera: c, fov: 34 });
    }
    if (t < M.classement) { // DÉFIS — low angle, phone leaning back, coral light (the screen's own colour)
      const u = E.inOutSine(inv(M.defis, M.classement, t));
      const c = frameCam(V(lerp(-0.34, -0.22, u), -0.22, 1), { size: 590, top: 304 });
      return studioShot(t, { screen: "defis", rim: 0xf79a84, t0: M.defis, phone: { p: V(0, 1.0, 0), r: [-0.08, lerp(0.2, 0.12, u), 0.02] }, camera: { ...c, roll: 0.025 }, fov: 34 });
    }
    if (t < M.aventure) { // ENTRE AMIS — the camera cranes down the ranking to « Camille R. (toi) »
      const u = E.inOutCub(inv(M.classement, M.aventure, t));
      const c = frameCam(V(0.22, lerp(0.3, -0.02, u), 1), { size: lerp(600, 660, u), top: 302 });
      return studioShot(t, { screen: "classement", rim: P.cy, t0: M.classement, phone: { p: V(0, 1.0, 0), r: [0.06, -0.24, 0] }, camera: c, fov: 34 });
    }
    if (t < M.quetes) { // AVENTURE — top shot, the phone lies on the floor and turns under the lens
      const u = E.inOutSine(inv(M.aventure, M.quetes, t));
      const c = frameCam(V(0, 1, 0.001), { y0: 0, size: lerp(600, 640, u), top: 306, fov: 34 });
      const h = c.p.y - c.tg.y + 0.045, off = c.tg.y; // camera straight above, frame top = -Z (the phone's top)
      return studioShot(t, { screen: "aventure", rim: 0x7fe0a8, t0: M.aventure, phone: { p: V(0, 0.045, 0), r: [-Math.PI / 2, 0, lerp(0.1, -0.06, u)] },
        camera: { p: V(0, h, -off), tg: V(0, 0, -off), up: V(0, 0, -1), roll: lerp(0.05, -0.02, u) }, fov: 34 });
    }
    if (t < M.progres) { // QUÊTES — the phone swings in from the right
      const u = E.outCub(inv(M.quetes, M.progres, t));
      const c = frameCam(V(0.15, 0.05, 1), { size: 620, top: 304 });
      return studioShot(t, { screen: "quetes", rim: 0x7fe0a8, t0: M.quetes, phone: { p: V(lerp(0.9, 0, u), 1.0, 0), r: [0.03, lerp(-1.05, -0.16, u), 0] }, camera: c, fov: 34 });
    }
    if (t < M.qg) { // PROGRÈS — straight on, fast push
      const u = E.outExpo(inv(M.progres, M.qg, t));
      const c = frameCam(V(-0.08, 0.06, 1), { size: lerp(560, 620, u), top: 306 });
      return studioShot(t, { screen: "progres", rim: 0x9cc2fe, t0: M.progres, phone: { p: V(0, 1.0, 0), r: [0, 0.1, 0] }, camera: c, fov: 34 });
    }
    return updateInsert(t, "qg", M.qg, 17.0);
  }

  /* ---------- 5. THE ATHLETES (17–19.5 s) ---------- */
  const WALL = city.wall, GYM = city.gym;
  const climbHolds = { LH: [-0.3, 2.45], RH0: [0.28, 2.2], RH1: [0.42, 2.95], LF: [-0.28, 0.85], RF: [0.3, 1.05] };
  for (const [k, [x, y]] of Object.entries(climbHolds)) { const h = new THREE.Mesh(new THREE.IcosahedronGeometry(0.075, 0), new THREE.MeshStandardMaterial({ color: k === "RH1" ? 0xe4b23a : 0x3fa3b5, roughness: 0.6 })); h.position.set(x, y, wallZ(y) + 0.02); h.scale.z = 0.6; WALL.add(h); }
  const wallW = (x, y, dz = 0) => WALL.localToWorld(V(x, y, wallZ(y) + dz));
  function posAthletes(t) {
    // cyclist: along the road toward -X (in the last shot he overtakes Camille)
    const cxx = C0.x - (t - 16.9) * 4.5;
    const bx = t < T.a.all ? 11 - (t - 17) * 8 : cxx + 2.5 - (t - T.a.all) * 7.5; bike.group.position.set(bx, 0, t < T.a.all ? 1.7 : 2.4); bike.group.rotation.y = -Math.PI / 2; bike.set(-bx, -bx * 2.2); ridePose(cyc, bike, { t, effort: 0.7 });
    // lifter: a rep every 1.6 s, lock-out at 17.78
    const ph = ((t - 17.78) / 1.6 + 10) % 1; const lift = ph < 0.18 ? 1 : ph < 0.55 ? 1 - E.inOutCub(inv(0.18, 0.55, ph)) : ph < 0.72 ? 0 : E.inOutCub(inv(0.72, 1, ph));
    const gp = GYM.position; place(lif, gp.x, gp.y, gp.z + 0.2, 0);
    const { barY, barZ } = deadlift(lif, t, lift); city.barbell.position.set(0, barY * lif.height, 0.2 + barZ * lif.height);
    setFace(lif, { blink: 0, mouth: lift > 0.2 && lift < 0.9 ? 0.3 : 0 });
    // climber: reach with the right hand (18.12 → 18.4)
    const r = E.inOutCub(inv(18.1, 18.42, t));
    const wp = WALL.position; const hipY = 1.18 + 0.12 * r;
    place(clb, wp.x + 0.02 + 0.05 * r, wp.y + hipY - clb.L.hipY * clb.height, wp.z + wallZ(hipY) + 0.42, Math.PI);
    clb.spine.rotation.x = -0.12; clb.chest.rotation.x = -0.1; clb.neck.rotation.x = -0.35 - 0.25 * r; clb.chest.rotation.z = -0.08 * r;
    const rh = new THREE.Vector3().lerpVectors(V(...climbHolds.RH0, 0), V(...climbHolds.RH1, 0), r); const lift2 = Math.sin(Math.PI * r) * 0.18;
    armIK(clb, clb.sides.L, wallW(...climbHolds.LH, 0.06), wallW(-0.8, 1.9, 0.5));
    armIK(clb, clb.sides.R, wallW(rh.x, rh.y, 0.06 + lift2), wallW(0.9, 1.9 + r * 0.5, 0.5));
    legIK(clb, clb.sides.L, wallW(...climbHolds.LF, 0.1), wallW(-0.9, 1.3, 0.6));
    legIK(clb, clb.sides.R, wallW(...climbHolds.RF, 0.1), wallW(0.9, 1.5, 0.6));
  }
  function updateAthletes(t) {
    stage.setShot(city.scene, camC); cityTitan(t); gradeReal(1);
    posAthletes(t); phoneC.group.visible = false;
    const A = T.a;
    // Camille runs the sidewalk toward +X
    const cx = C0.x - (t - 16.9) * 4.5; place(cam, cx, C0.y, 5.3, -Math.PI / 2); runPose(cam, t * 1.45, 0.7); setFace(cam, {});
    cam.root.visible = true;
    const tagAt = (g, R, cam_, u, o) => { const s = toScreen(worldOf(R.head).add(V(0, 0.2, 0)), cam_); showTag(g, clamp(s.x + 10, 24, 330), clamp(s.y - 4, 150, 640), u, o); };
    if (t < A.lift) { // bike: low side tracking
      const bx = bike.group.position.x; lampLightsNear(bx, t); cityShadowAt(V(bx, 0, 2));
      const [hx, hy, hr] = hh(t, 0.4, 31);
      aim(camC, V(bx - 2.8, 0.55 + hy, -1.2 + hx), V(bx + 0.2, 1.05, 1.8), 38, hr * 0.4 - 0.04);
      backlight(camC.position, V(bx, 1.2, 1.8), { i: 8, side: -0.4, up: 0.5, hemi: 1.0, dir: 0.4, mist: 0.4 });
      showBrk(brk[0], charBox(cyc, camC, 0.18), inv(A.bike + 0.03, A.bike + 0.25, t)); tagAt(tags.bike, cyc, camC, inv(A.bike + 0.08, A.bike + 0.4, t));
    } else if (t < A.climb) { // lifter: low 3/4 front, slight push
      lampLightsNear(GYM.position.x, t); cityShadowAt(GYM.position);
      const u = inv(A.lift, A.climb, t); const g = GYM.position; const [hx, hy, hr] = hh(t, 0.4, 33);
      aim(camC, V(g.x - 2.2 + u * 0.25 + hx, 0.55 + hy, g.z + 3.9 - u * 0.35), V(g.x + 0.1, 1.0, g.z + 0.2), 40, hr * 0.4 + 0.03);
      shotLight.position.set(g.x - 2.5, 3.2, g.z + 3); shotLight.intensity = 1.2; shotLight.color.set(0xcfeef2);
      backlight(camC.position, V(g.x, 1.1, g.z + 0.2), { i: 13, side: 0.55, up: 0.5, hemi: 0.5, dir: 0.08, mist: 0.75 }); // near-silhouette: a cut light on the outline, the bar glows
      showBrk(brk[0], charBox(lif, camC, 0.16), inv(A.lift + 0.03, A.lift + 0.25, t)); tagAt(tags.lift, lif, camC, inv(A.lift + 0.08, A.lift + 0.4, t));
    } else if (t < A.all) { // climber: from below, the reach
      lampLightsNear(WALL.position.x, t); cityShadowAt(WALL.position);
      const w = WALL.position; const [hx, hy, hr] = hh(t, 0.4, 35);
      aim(camC, V(w.x - 1.5 + hx, 0.4 + hy, w.z + 3.1), V(w.x + 0.1, 2.0, w.z + 0.3), 44, hr * 0.4);
      showBrk(brk[0], charBox(clb, camC, 0.12), inv(A.climb + 0.03, A.climb + 0.25, t)); tagAt(tags.climb, clb, camC, inv(A.climb + 0.08, A.climb + 0.4, t));
    } else { // all of them in one frame: following Camille toward the bar; the cyclist overtakes; the plaza ahead
      lampLightsNear(cx - 8, t); cityShadowAt(V(cx - 8, 0, 0));
      const u = E.inOutSine(inv(A.all, T.black, t)); const [hx, hy, hr] = hh(t, 0.5, 37);
      const bob = Math.abs(Math.sin(t * Math.PI * 2.9)) * 0.03;
      aim(camC, V(cx + 3.4 - u * 0.6 + hx, 0.95 + bob + hy + u * 0.25, 6.1), V(cx - 14, 2.7 + u * 0.8, 0.2), 50, hr * 0.4 - 0.02);
      shotLight.position.set(cx - 18, 4, -8); shotLight.intensity = 10;
      const list = [[tags.allRun, cam, 0], [tags.allBike, cyc, 0.15], [tags.allLift, lif, 0.3], [tags.allClimb, clb, 0.45]];
      list.forEach(([g, R, d], i) => { const s = toScreen(worldOf(R.head).add(V(0, 0.25, 0)), camC); if (s.behind || s.x < 10 || s.x > 520) { setO(g.d, 0); return; } showTag(g, s.x, s.y, inv(A.all + d, A.all + d + 0.35, t), { len: 24 }); const bb = charBox(R, camC, 0.3); showBrk(brk[i], bb, inv(A.all + d, A.all + d + 0.2, t), 0.9); });
      look.fade = 1 - ss(19.3, T.black, t);
    }
  }

  /* ---------- 6. BRAND (19.5–23 s) ---------- */
  function updateBrand(t) {
    stage.setShot(black, camG); Object.assign(look, { vig: 1.2, grain: 0.03 }); bloom.strength = 0;
    card.update(t, T.mark);
    // the signature lands on the drop, harder than the kit's default entrance
    const u = inv(T.drop - 0.02, T.drop + 0.16, t);
    tagEl.style.opacity = (t >= T.drop - 0.02 ? 1 : 0).toFixed(3); tagEl.style.transform = `scale(${lerp(1.32, 1, E.outExpo(u)).toFixed(3)})`;
    tagEl.style.letterSpacing = `${lerp(0.04, -0.005, E.outCub(u)).toFixed(3)}em`;
    // the XP line from the street becomes the rule of the brand block: fills to 100 % on the drop
    setO(xpline, ss(T.black, T.black + 0.1, t)); xpline.style.top = "282px"; xplineFill.style.width = (100 * E.inCub(inv(T.black, T.drop, t))).toFixed(1) + "%";
    xpline.style.opacity = (ss(T.black, T.black + 0.1, t) * (1 - 0.6 * ss(T.drop + 0.2, T.drop + 0.8, t))).toFixed(3);
    look.flash = 0.22 * Math.exp(-Math.max(0, t - T.drop) * 10) * (t >= T.drop ? 1 : 0); look.flashColor = [0.24, 0.85, 0.91];
    const [sx, sy] = shake(t, [[T.drop, 1, 0.35]], 5); card.root.style.translate = `${sx.toFixed(1)}px ${sy.toFixed(1)}px`;
    // the block keeps breathing until the end: a slow push and a fine grain (no frozen frame)
    card.root.style.scale = (1 + 0.03 * E.outQuad(inv(T.drop + 0.25, T.end, t))).toFixed(4); card.root.style.transformOrigin = "50% 40%"; look.grain = 0.03;
  }

  const film = {
    duration: DURATION, fps: 30,
    update(t) {
      hideAll(); card.update(t, 1e9); cam.root.visible = true;
      if (t < T.cut) updateGame(t);
      else if (t < T.m.seance) updateReal(t);
      else if (t < T.a.bike) { updateMontage(t); setO(capband, 1 - ss(16.0, 16.4, t)); }
      else if (t < T.black) updateAthletes(t);
      else updateBrand(t);
      for (const C of caps) C.update(t, { hidden: t >= T.black });
      for (const p of caps.flatMap(C => C.phrases)) if (p.node.style.display !== "none") p.words.forEach((w, i) => { const s = p.ws[i]; const uu = clamp((t - (w.start - 0.05)) / 0.14); s.style.opacity = (uu * 0.999 + 0.001).toFixed(3); s.style.transform = `translateY(${((1 - E.outCub(uu)) * 6).toFixed(1)}px)`; });
      // cut-to-cut fade on the shot boundaries of the montage (one frame dip, keeps the cut crisp but felt)
    },
    thumb() {
      // the hook: the real runner, grey dawn, the XP bar drawn in the street behind her — "LA VIE N'A PAS DE BARRE D'XP."
      stage.renderAt(8.75, 2);
      for (const n of ui.querySelectorAll(".cap, .capband, .brk, .tag")) n.style.display = "none"; // (thumbnail)
      setO(th5, 1);
    },
  };
  return film;
}
