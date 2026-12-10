// Film 03 — LE BOSS FINAL. A game-trailer fiction: the athlete against « La Procrastination », a colossus of petrified
// sofa with an alarm clock for a head. Every sport move is an attack; ending the session finishes it; the light that
// breaks through becomes the real TITAN « moment » screen. Pure function of time: update(t) places everything.
import { THREE, P, V, E, kf, clamp, lerp, inv, ss, hash, noise1, shake, spring, el, setO, tr, toScreen, loadVoices, captions, endCard, burst, MARK_SVG } from "../../engine/kit.mjs";
import { runPose, makeBike, ridePose, armIK, legIK, worldOf } from "../../engine/rig.mjs";
import { T, HP, XP, DURATION, BOSS_RATE, b } from "./timeline.mjs";
import { ARENA, fxUniforms, buildArena, buildBoss, buildHero, applyPose, mixPose, poseTrack, POSE, makeBarbell, makeShoeInsert, makeWatchInsert, makeAsh, stoneFX, HUD_CSS, HERO_SVG, lightCone } from "./lib.mjs";

export default async function (stage) {
  const { scene, camera, ui, look, bloom } = stage;
  el("style", "", document.head, HUD_CSS);

  /* ---------------- world ---------------- */
  const FOG = 0x0a1117;
  scene.background = new THREE.Color(FOG);
  scene.fog = new THREE.FogExp2(FOG, 0.0105);
  const UA = fxUniforms(), UB = fxUniforms();
  const arena = buildArena(scene, UA);
  const boss = buildBoss(UB); boss.root.position.copy(ARENA.boss); scene.add(boss.root); scene.add(boss.chains.mesh);
  const hero = buildHero(); scene.add(hero.root);

  // lights: cold back light from the gate (shadows), dim sky, warm bounce from the creature's eyes, a movable kicker
  const hemi = new THREE.HemisphereLight(0x5f7a8c, 0x17120e, 0.32); scene.add(hemi);
  stage.renderer.toneMappingExposure = 0.85;
  const back = new THREE.DirectionalLight(0xd2ebff, 2.6); back.position.set(-14, 70, -120); back.target.position.set(0, 0, 0); scene.add(back, back.target);
  back.castShadow = true; back.shadow.mapSize.set(2048, 2048); Object.assign(back.shadow.camera, { left: -48, right: 48, top: 48, bottom: -48, near: 20, far: 260 }); back.shadow.bias = -0.0004; back.shadow.normalBias = 0.06;
  const warm = new THREE.DirectionalLight(0xffb062, 0.18); warm.position.set(0, 30, -30); warm.target.position.set(0, 0, 10); scene.add(warm, warm.target);
  const kick = new THREE.PointLight(0x9fdcff, 0, 12, 2); scene.add(kick);
  const flashL = new THREE.PointLight(P.cy, 0, 40, 1.6); scene.add(flashL);
  const pool = new THREE.SpotLight(0xcfe2f0, 42000, 120, 0.12, 0.6, 2); pool.position.set(-16, 52, 24); pool.target.position.set(0, 0, 7.5); scene.add(pool, pool.target);
  pool.castShadow = true; pool.shadow.mapSize.set(1024, 1024); pool.shadow.bias = -0.0003; pool.shadow.camera.near = 30; pool.shadow.camera.far = 90;
  const poolBeam = lightCone({ r: 6.8, h: 56, i: 0.09, color: 0xcfe2f0, r0: 0.8 }); poolBeam.position.copy(pool.position); poolBeam.quaternion.setFromUnitVectors(V(0, -1, 0), pool.target.position.clone().sub(pool.position).normalize()); scene.add(poolBeam);
  // the last ray for the card: a shaft falling on the hero from above and behind him
  const lastRay = lightCone({ r: 3.4, h: 40, i: 0, color: 0xf2e6d0, r0: 0.7 }); lastRay.position.set(0.4, 38, -3); lastRay.quaternion.setFromUnitVectors(V(0, -1, 0), V(0, 0, 8).sub(lastRay.position).normalize()); scene.add(lastRay);
  const rayL = new THREE.SpotLight(0xf2e6d0, 0, 80, 0.11, 0.5, 2); rayL.position.copy(lastRay.position); rayL.target.position.set(0, 0, 8); scene.add(rayL, rayL.target);
  const sunL = new THREE.PointLight(0xffd29a, 0, 160, 1.2); sunL.position.set(0, 22, -40); scene.add(sunL);

  // warm god rays for the end (through the dissolving creature)
  const rays = [];
  for (const [x, y, rz, r, h] of [[-6, 70, 0.18, 6, 110], [5, 74, -0.12, 4.5, 110], [0, 80, 0.02, 9, 120], [12, 66, -0.3, 3.5, 90], [-14, 64, 0.38, 3.2, 90]]) {
    const c = lightCone({ r, h, i: 0, color: 0xffd9a0, r0: 0.6 }); c.position.set(x, y, -78); c.rotation.set(-1.05, 0, rz); scene.add(c); rays.push(c);
  }

  // ground waves (cyan): a floor layer that hides under the dais, and a layer on top of the dais
  function waveMesh(y, inside) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      uniforms: { uR: { value: 0 }, uW: { value: 1 }, uO: { value: 0 }, uS: { value: 80 }, uC: { value: new THREE.Color(P.cy) }, uB: { value: new THREE.Vector2(ARENA.boss.x, ARENA.boss.z) }, uO2: { value: new THREE.Vector2() } },
      vertexShader: `varying vec2 vW; uniform float uS; uniform vec2 uO2; void main(){ vW = position.xy*uS; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `uniform float uR, uW, uO, uS; uniform vec3 uC; uniform vec2 uB, uO2; varying vec2 vW;
        void main(){ vec2 w = uO2 + vec2(vW.x, -vW.y); float db = length(w - uB); ${inside ? "if (db > 15.0) discard;" : "if (db < 15.0) discard;"}
          float d = length(vW); float a = atan(vW.y, vW.x); float br = 0.75 + 0.25*sin(a*23.0 + d*0.7) * sin(a*7.0 - d*0.3);
          float ring = exp(-pow((d-uR)/uW, 2.0)) * br; float wake = (1.0 - smoothstep(0.0, uR, uR - d)) * step(d, uR) * 0.22;
          float k = (ring*1.1 + wake*0.6) * uO * smoothstep(0.0, 2.5, d); gl_FragColor = vec4(uC*k, k); }` }));
    m.rotation.x = -Math.PI / 2; m.position.y = y; m.frustumCulled = false; m.renderOrder = 6; scene.add(m); return m;
  }
  const waves = [[waveMesh(0.04, false), waveMesh(0.64, true)], [waveMesh(0.05, false), waveMesh(0.65, true)]];
  function setWave(pair, t, t0, origin, speed, life, w = 1.4) {
    const u = t - t0, on = u >= 0 && u < life;
    for (const m of pair) { m.visible = on; if (!on) continue; const R = Math.max(0.01, u * speed); m.position.x = origin.x; m.position.z = origin.z; m.scale.setScalar(1); m.material.uniforms.uS.value = R + 8; m.geometry; m.material.uniforms.uR.value = R; m.material.uniforms.uW.value = w * (1 + u * 0.8); m.material.uniforms.uO.value = (1 - u / life) ** 1.2 * 1.3; m.material.uniforms.uO2.value.set(origin.x, origin.z); m.scale.setScalar(1); }
  }

  // props
  const barbell = makeBarbell(); scene.add(barbell);
  const bike = makeBike({ frame: 0x161c22, accent: P.cy }); const rampG = new THREE.Group(); rampG.position.set(-4.5, 0, 22); rampG.rotation.x = 0.2; scene.add(rampG);
  const rampM = stoneFX(new THREE.MeshStandardMaterial({ color: 0x67635d, roughness: 0.9 }), { u: UA, scale: 0.4, pores: 0.2, bump: 0.8 });
  const ramp = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.9, 30), rampM); ramp.position.set(0, -0.45, -15); ramp.castShadow = ramp.receiveShadow = true; rampG.add(ramp);
  const stump = new THREE.Mesh(new THREE.CylinderGeometry(3.1, 3.4, 6.2, 20), rampM); stump.position.set(-4.5, 3.1, -8.6); stump.castShadow = stump.receiveShadow = true; scene.add(stump);
  rampG.add(bike.group); bike.group.rotation.y = Math.PI;
  const rider = buildHero(); bike.group.add(rider.root);
  const shoe = makeShoeInsert(); shoe.group.position.set(6, 0, 20); shoe.group.rotation.y = -0.5; scene.add(shoe.group);
  const watch = makeWatchInsert(); watch.group.position.set(-14, 1.5, 24); scene.add(watch.group);
  const watchLight = new THREE.PointLight(P.cy, 0, 4, 2); watchLight.position.set(-14, 1.5, 24.5); scene.add(watchLight);
  const ash = makeAsh(boss, 2400, 200); scene.add(ash.points, ash.chunks);
  const dust1 = burst(140, { size: 0.5, colors: [0x8d877e, 0x6f6a63, 0xa49d92], additive: false, seed: 3 }); scene.add(dust1.points);
  const dust2 = burst(220, { size: 1.6, colors: [0x7d776f, 0x5f5a54, 0x938c82], additive: false, seed: 5 }); scene.add(dust2.points);
  const dust3 = burst(60, { size: 0.025, colors: [0xa49d92, 0x8d877e], additive: false, seed: 7 }); scene.add(dust3.points);
  const sparks = burst(90, { size: 0.35, colors: [0xffc070, 0xffe2b0], seed: 9 }); scene.add(sparks.points);
  const cyanBits = burst(70, { size: 0.12, colors: [P.cy, P.cy2], seed: 11 }); scene.add(cyanBits.points);

  /* ---------------- HUD ---------------- */
  const voices0 = await loadVoices();
  const voices = { ...voices0, v3_boss_fx: { ...voices0.v3_boss, words: voices0.v3_boss.words.map(w => ({ ...w, start: w.start / BOSS_RATE, end: w.end / BOSS_RATE })) } };
  const capBoss = captions(ui, voices, [{ key: "v3_boss_fx", at: T.bossVoice, speaker: "La Procrastination", cls: "game", hi: "#F4BB54", y: 690 }], { maxChars: 24, hold: 0.5 });
  const capNarr = captions(ui, voices, [
    { key: "v3_narr", at: T.narr1, from: 0, to: 3.45, cls: "narr", y: 560 },
    { key: "v3_narr", at: T.narr2 - 4.72, from: 4.6, to: 7.1, cls: "narr", y: 560 },
    { key: "v3_narr", at: T.narr3 - 8.16, from: 8.05, to: 11, cls: "narr", y: 520 },
  ], { maxChars: 24, hold: 0.45 });

  const title = el("div", "b3 b3-title", ui, `<div class="k">Boss final</div><div class="n">La Procrastination</div><div class="rule"></div>`);
  const plate = el("div", "b3 b3-boss", ui, `<div class="row"><div class="nm"><small>BOSS</small>La Procrastination</div><div class="pct">100 %</div></div>
    <div class="b3-bar"><i class="lag"></i><i class="hp"></i><i class="ticks"></i></div><div class="b3-sub">Combats perdus contre elle · <b>347</b></div>`);
  const pNm = plate.querySelector(".nm"), pPct = plate.querySelector(".pct"), pBar = plate.querySelector(".b3-bar"), pLag = plate.querySelector(".lag"), pHp = plate.querySelector(".hp"), pSub = plate.querySelector(".b3-sub"), pCount = plate.querySelector(".b3-sub b");
  const heroF = el("div", "b3 b3-hero", ui, `<div class="pt">${HERO_SVG}</div><div class="info"><div class="nm">TOI<span>NIV 14</span></div>
    <div class="lab"><span>Endurance</span></div><div class="b3-mini st"><i></i></div><div class="lab"><span>XP</span><span class="xpn">0 / 260</span></div><div class="b3-mini xp"><i></i></div></div>`);
  const hNiv = heroF.querySelector(".nm span"), hSt = heroF.querySelector(".st i"), hXp = heroF.querySelector(".xp i"), hXpn = heroF.querySelector(".xpn"), hPt = heroF.querySelector(".pt");
  const xpF = XP.map(x => el("div", "b3 b3-xp", ui, `+${x.v}<small>XP</small>`));
  const ko = el("div", "b3 b3-ko", ui, `<div class="k">BOSS FINAL</div><div class="n">Vaincue</div>`);
  const phone = el("div", "b3-phone", ui, `<div class="scr"><div class="sb">18:42</div><div class="cam"></div><img src="/assets/screens/moment.webp" alt=""></div>`);
  await new Promise(r => { const im = phone.querySelector("img"); if (im.complete) r(); else { im.onload = r; im.onerror = r; } });
  const card = endCard(ui, { tagline: "Enregistre. Progresse. Évolue.", cta: "titan-app.fr", ctaLead: "Gratuit", top: 236, tagSize: 50 });

  const hpAt = t => { let v = 1; for (const [t0, x] of HP) if (t >= t0) v = x; return v; };
  const hpPrev = t => { let v = 1, p = 1; for (const [t0, x] of HP) if (t >= t0) { p = v; v = x; } return p; };
  const lastHit = t => { let h = -9; for (const [t0] of HP) if (t >= t0 && t0 > 0) h = t0; return h; };
  const xpAt = t => XP.reduce((s, x) => s + (t >= x.t + 0.25 ? x.v : 0), 0);

  /* ---------------- the creature's performance ---------------- */
  const bossWords = voices.v3_boss_fx.words.map(w => [T.bossVoice + w.start, T.bossVoice + w.end]);
  const hits = [[T.hit1, 1], [T.hit2, 1.2], [T.pedal[0], 0.45], [T.pedal[1], 0.55], [T.pedal[2], 0.8], [T.watchTap, 1.3]];
  const recoilAt = t => hits.reduce((s, [t0, a]) => s + (t >= t0 ? a * Math.exp(-(t - t0) * 3.2) * Math.sin(Math.min(Math.PI * 0.5, (t - t0) * 14) + Math.max(0, (t - t0) - 0.11) * 9) : 0), 0);
  const hitFlash = t => hits.reduce((s, [t0, a]) => s + (t >= t0 ? a * Math.exp(-(t - t0) * 7) : 0), 0);
  const leanK = kf([[0, 0], [0.6, 0.15], [1.9, 0.75, "inOutSine"], [2.9, 0.65], [5.5, 0.35], [6.1, 0.2], [7.2, 0.3], [8.5, 0.4]]);
  const rearK = kf([[6.0, 0], [6.55, 1, "outCub"], [7.05, 1.0], [7.6, 0.1, "inOutCub"]]);
  const kneelK = kf([[T.watchTap, 0], [T.watchTap + 0.45, 0.55, "outCub"], [T.dissolve0, 0.6], [T.dissolve1, 0.85]]);
  function bossState(t) {
    const frozen = t >= T.silence0 && t < T.dissolve0;
    const tt = frozen ? T.silence0 : t;
    let jaw = 0;
    for (const [a, e] of bossWords) jaw = Math.max(jaw, Math.sin(Math.PI * clamp((tt - a) / (e - a + 0.12))) * 0.7);
    jaw = Math.max(jaw, ss(T.bossRoar - 0.1, T.bossRoar + 0.12, tt) * (1 - ss(T.bossRoar + 0.7, T.bossRoar + 1.0, tt)));
    jaw = Math.max(jaw, ss(T.cut11, T.cut11 + 0.15, tt) * (1 - ss(T.cut12 - 0.05, T.cut12 + 0.2, tt)) * 0.9);
    jaw = Math.max(jaw, ss(T.watchTap, T.watchTap + 0.12, tt) * 0.8);
    const rc = recoilAt(tt);
    return {
      breath: Math.sin(tt * 2 * Math.PI / 3.4), lean: leanK(tt) - rc * 0.1, rear: rearK(tt), jaw: jaw + Math.max(0, noise1(tt * 9, 3)) * 0.12 * jaw,
      headRoll: ss(1.55, 2.2, tt) * (1 - ss(3.0, 3.8, tt)) * 0.2 + rc * 0.06 * noise1(tt * 5, 2), headPitch: -ss(1.5, 2.3, tt) * 0.12 * (1 - ss(3, 4, tt)) + rc * 0.2,
      headYaw: noise1(tt * 0.4, 7) * 0.1 + rc * 0.15, recoil: rc, sway: noise1(tt * 0.3, 1) * 0.4 + rc * 0.6, twist: noise1(tt * 0.25, 4) * 0.12 - rc * 0.2,
      fistLift: rearK(tt) * 0.5, kneel: kneelK(tt),
    };
  }
  const crackR = t => { let r = 0; for (const [t0, R] of [[T.hit1, 9], [T.hit2, 15], [T.pedal[0], 21], [T.pedal[1], 27], [T.pedal[2], 33], [T.watchTap, 46]]) if (t >= t0) r = lerp(r, R, E.outCub(clamp((t - t0) / 0.5))); return r; };

  /* ---------------- hero tracks ---------------- */
  const H0 = ARENA.hero;
  const heroS4 = poseTrack([[T.cut4, POSE.kneel], [T.cut4 + 0.35, POSE.kneel], [T.cut4 + 0.75, POSE.stand, "inOutCub"], [T.cut4 + 1.05, POSE.ready, "outCub"]]);
  const liftPose = t => {
    // bar path (hero space: z forward)
    const k = t - T.cut8;
    const by = kf([[0, 0.225], [0.12, 0.26], [0.42, 1.45, "outCub"], [0.52, 1.36], [0.6, 1.42], [0.95, 2.16, "outCub"], [1.12, 2.18], [1.13, 2.18], [1.334, 0.225, "inQuad"]])(k);
    const bz = kf([[0, 0.22], [0.42, 0.16], [0.6, 0.15], [0.95, -0.02], [1.13, -0.02], [1.334, 0.55, "inQuad"]])(k);
    const hy = kf([[0, 0.6], [0.12, 0.62], [0.32, 0.86, "outCub"], [0.42, 0.8], [0.52, 0.84], [0.6, 0.86], [0.75, 0.99, "outCub"], [1.13, 0.97], [1.3, 0.92]])(k);
    const lean = kf([[0, 0.72], [0.12, 0.7], [0.32, 0.1, "outCub"], [0.42, -0.05], [0.6, 0.0], [0.95, -0.12], [1.13, -0.08], [1.3, 0.15]])(k);
    return { by, bz, hy, lean, release: k > 1.15 };
  };

  /* ---------------- shots ---------------- */
  const shots = [T.cut2, T.cut3, T.cut4, T.cut5, T.cut6, T.cut7, T.cut8, T.cut9, T.cut10, T.cut11, T.cut12, T.cut13, T.cut14, T.card];
  const shotAt = t => { let i = 0; for (const c of shots) if (t >= c) i++; return i; };
  const setCam = (p, look_, fov = 40, roll = 0) => { camera.position.copy(p); camera.up.set(0, 1, 0); camera.lookAt(look_); if (roll) camera.rotateZ(roll); camera.fov = fov; camera.near = 0.05; camera.far = 600; camera.updateProjectionMatrix(); };
  const shakeHits = [[T.laceTug, 0.25, 0.3], [T.bossRoar, 1, 0.9], [T.hit1, 1.2, 0.6], [T.barDrop, 1.6, 0.6], [T.hit2, 1, 0.5], ...T.pedal.map(p => [p, 0.6, 0.4]), [T.watchTap, 0.5, 0.4]];
  const kickSet = (p, i, c = 0x9fdcff) => { kick.position.copy(p); kick.intensity = i; kick.color.set(c); };
  const vis = (o, v) => { o.visible = v; };

  /* ---------------- grade ---------------- */
  function grade(t, s) {
    look.lift = [0.012, 0.03, 0.042]; look.gamma = [1.0, 1.0, 1.02]; look.gain = [1.06, 1.0, 0.93]; look.sat = 0.88; look.contrast = 1.14; look.vig = 1.35; look.grain = 0.055; look.grainSize = 1.4; look.ca = 0.35;
    bloom.strength = 0.45; bloom.radius = 0.5; bloom.threshold = 0.9;
    look.letterbox = lerp(0.15, 0, E.inOutCub(inv(T.cut3 - 0.25, T.cut3 + 0.1, t)));
    look.fade = Math.min(ss(0, 0.45, t), 1);
    const end = ss(T.dissolve0, T.dissolve1, t);
    bloom.strength = 0.45 - 0.12 * ss(T.dissolve0, T.dissolve0 + 0.6, t) * (1 - ss(T.cut14, T.card, t));
    if (end > 0 && t < T.card) { look.gain = [1.06 + end * 0.05, 1.0 + end * 0.02, 0.93 - end * 0.04]; look.lift = [0.012 + end * 0.02, 0.03, 0.042 - end * 0.01]; look.sat = 0.88 + end * 0.12; }
    // impact flashes
    const fl = [[T.footStrike, 0.08, P.cy], [T.hit1, 0.12, P.cy], [T.barDrop, 0.2, 0xffffff], [T.watchTap, 0.4, P.cy], [T.cut14 - 0.25, 0, 0xfff1d8]];
    for (const [t0, a, c] of fl) if (t >= t0 && t < t0 + 0.25 && a) { look.flash += a * (1 - (t - t0) / 0.25) ** 2; const cc = new THREE.Color(c); look.flashColor = [cc.r, cc.g, cc.b]; }
    // the light swallows the arena before the phone
    const wh = ss(T.cut14 - 0.3, T.cut14 - 0.02, t) * (1 - ss(T.cut14, T.cut14 + 0.3, t));
    if (wh > 0) { look.flash += wh * 0.9; look.flashColor = [1, 0.93, 0.82]; }
    // the phone and the card sit on a dimmed, blurred arena
    if (t >= T.cut14) { look.blur = 2.5 + 2 * ss(T.cut14, T.cut14 + 0.6, t); look.fade = lerp(1, 0.4, ss(T.cut14, T.cut14 + 0.5, t)); if (t >= T.card - 0.2) { look.blur = lerp(look.blur, 0, ss(T.card - 0.2, T.card + 0.5, t)); look.fade = lerp(0.4, 0.85, ss(T.card - 0.2, T.card + 0.6, t)); look.gain = [0.92, 0.95, 1.0]; look.contrast = 1.2; look.sat = 0.8; look.vig = 1.6; } }
    look.fade *= 1 - ss(DURATION - 0.25, DURATION, t) * 0;
    void s;
  }

  let thumbMode = false;
  /* ---------------- update ---------------- */
  function update(t) {
    const s = shotAt(Math.round(t * 30) / 30); // motion-blur samples never straddle a cut
    arena.update(t);
    // creature
    const st = bossState(t);
    boss.pose(st);
    UB.uCrack.value = (t >= T.hit1 ? 1 : 0) * (0.8 + ss(T.watchTap, T.watchTap + 0.15, t) * 0.25) * (1 - ss(T.dissolve0 + 0.05, T.dissolve0 + 0.7, t) * 0.88);
    UB.uCrackR.value = crackR(t); UB.uCrackO.value.set(ARENA.boss.x, 0, ARENA.boss.z + 9);
    UB.uHit.value = hitFlash(t) * 1.3;
    UB.uRim.value = 0.15 + 0.5 * ss(5.8, 6.4, t) * (1 - ss(7.2, 8, t));
    UB.uDissolve.value = t < T.dissolve0 ? -1 : lerp(-0.02, 1.32, E.inOutSine(inv(T.dissolve0, T.dissolve1 - 0.1, t)));
    const eyeK = (t < 0.15 ? 0 : 1) * (0.55 + 0.45 * ss(0.15, 0.6, t)) * (1 + 0.6 * ss(6.0, 6.5, t) * (1 - ss(7.2, 7.8, t)) + 0.5 * hitFlash(t)) * (1 - ss(T.dissolve0 + 0.05, T.dissolve0 + 0.55, t)) * (t > T.watchTap && t < T.silence0 ? 0.6 + 0.4 * Math.sign(Math.sin(t * 70)) : 1);
    boss.eyeMat.color.setRGB(1.0 * 3.2 * eyeK, 0.66 * 3.2 * eyeK, 0.23 * 3.2 * eyeK);
    boss.eyeGlow.forEach(g => { g.material.opacity = clamp(eyeK); g.scale.setScalar(3.4 * (0.7 + 0.5 * eyeK)); });
    boss.eyeLight.intensity = 70 * eyeK;
    boss.mouthGlow.visible = t < T.dissolve0 + 0.3;
    // chains of the creature fade away with it
    boss.chains.mesh.visible = t < T.dissolve0 + 1.0;
    ash.chunks.visible = false; ash.points.visible = false;
    if (t >= T.dissolve0 - 0.05) { if (!ash.captured) { const keep = bossState(T.dissolve0); boss.pose(keep); ash.capture(); ash.captured = true; boss.pose(st); } ash.set(t, T.dissolve0, T.dissolve1); }
    // waves
    setWave(waves[0], t, T.footStrike, V(-0.15, 0, 11.3), 45 / (T.hit1 - T.footStrike), 1.55, 1.2);
    setWave(waves[1], t, T.barDrop, V(0, 0, 5.25), 40 / (T.hit2 - T.barDrop), 0.9, 1.8);
    // lights of the end
    const lightBreak = ss(T.dissolve0 + 0.3, T.dissolve1, t);
    // the burst of light as it breaks: a capped peak that falls back fast, so the dust and the standing hero read
    const lightPeak = ss(T.dissolve0 + 0.15, T.dissolve0 + 0.6, t) * (1 - 0.7 * ss(T.dissolve0 + 0.75, T.dissolve0 + 1.35, t));
    // the card: the arena sinks to the brand black, one last ray on the hero
    const dark = ss(T.cut14 + 0.2, T.card + 0.5, t);
    rays.forEach((r, i) => { r.material.uniforms.uI.value = (lightPeak * 0.5 + lightBreak * 0.45) * (0.12 + 0.05 * (i % 2)) * (1 - dark); r.material.uniforms.uT.value = t; });
    arena.cones.forEach(c => (c.material.uniforms.uI.value = (c.userData.i0 ??= c.material.uniforms.uI.value) * (1 + lightPeak * 0.6 + lightBreak * 0.3) * (1 - dark * 0.85)));
    arena.gateU.uWarm.value = lightBreak; arena.gateU.uI.value = (0.86 + lightPeak * 0.12) * (1 - dark * 0.8);
    back.color.set(0xd2ebff).lerp(new THREE.Color(0xffd7a8), lightBreak); back.intensity = (2.6 + lightPeak * 1.2 + lightBreak * 0.4) * (1 - dark * 0.85);
    hemi.intensity = 0.32 * (1 - dark * 0.75); warm.intensity = 0.18 * (1 - dark);
    pool.intensity = 42000 * (1 + dark * 0.6); poolBeam.material.uniforms.uI.value = 0.09 + dark * 0.1;
    scene.fog.color.set(FOG).lerp(new THREE.Color(0x090c10), dark); scene.background.copy(scene.fog.color);
    sunL.intensity = (lightPeak * 700 + lightBreak * 120) * (1 - dark);
    lastRay.material.uniforms.uI.value = dark * 0.34; lastRay.material.uniforms.uT.value = t; rayL.intensity = dark * 9000;
    flashL.intensity = 0;
    for (const [t0, p, a, c] of [[T.footStrike, V(-0.15, 0.4, 11.3), 12, P.cy], [T.hit1, V(0, 3, -26), 1500, P.cy], [T.barDrop, V(0, 0.5, 5.2), 60, P.cy], [T.hit2, V(0, 3, -26), 1800, P.cy]]) {
      if (t >= t0 && t < t0 + 0.6) { flashL.position.copy(p); flashL.intensity = a * (1 - (t - t0) / 0.6) ** 2; flashL.color.set(c); }
    }
    kick.intensity = 0;

    // defaults: hero standing at his mark facing the creature
    vis(hero.root, true); vis(barbell, false); vis(bike.group, s >= 8); vis(shoe.group, false); vis(watch.group, false); watchLight.intensity = 0;
    hero.root.position.copy(H0); applyPose(hero, mixPose(POSE.lookUp, POSE.stand, 0.3)); hero.root.rotation.y = Math.PI;
    [dust1, dust2, dust3, sparks, cyanBits].forEach(d => (d.points.visible = false));
    const sh = shake(t, shakeHits, 1);

    /* ---------- 1. the arena: low travelling that rises to the creature ---------- */
    if (s === 0) {
      const u = E.inOutSine(inv(0, T.cut2, t));
      applyPose(hero, mixPose(POSE.lookUp, POSE.stand, 0.2 + 0.1 * Math.sin(t * 2)));
      hero.chest.rotation.x += Math.sin(t * 2.2) * 0.02;
      setCam(V(lerp(2.4, 1.3, u), lerp(0.3, 1.1, u), lerp(37, 34, u)), V(lerp(0.4, 0, u), lerp(8, 17, u), -30), lerp(50, 47, u), 0.0);
      kickSet(V(0.5, 1.6, 9.5), 3, 0xbfe0ff);
    }
    /* ---------- 2. plongée from the creature's shoulder onto the tiny hero ---------- */
    else if (s === 1) {
      const u = E.inOutSine(inv(T.cut2, T.cut3, t));
      applyPose(hero, POSE.lookUp); hero.neck.rotation.x = -0.45; hero.head.rotation.x = -0.5;
      // over the creature's right shoulder: its stone armrest-shoulder fills the foreground, the hero stands far below
      // in his circle of light
      const shp = worldOf(boss.arms[-1].sh);
      setCam(V(lerp(-12.4, -11.6, u), lerp(34.2, 33.2, u), lerp(-31.4, -30.2, u)), V(H0.x - 0.2, lerp(-6.5, -5.8, u), H0.z + 1.0), lerp(38, 34, u), 0.05);
      kickSet(shp.clone().add(V(2.5, 7.5, 1.0)), 700, 0xffb870);
    }
    /* ---------- 3. insert: the shoe, the lace, a sharp tug ---------- */
    else if (s === 2) {
      vis(hero.root, false); vis(shoe.group, true);
      const pull = E.inOutCub(inv(T.lacePull - 0.15, T.lacePull + 0.25, t)), tug = E.outExpo(inv(T.laceTug - 0.02, T.laceTug + 0.07, t));
      const tight = 0.15 + pull * 0.35 + tug * 0.5;
      const lift = 0.32 + pull * 0.06 + tug * 0.1 + spring(t, T.laceTug + 0.05, 20, 12) * 0 - Math.max(0, t - T.laceTug - 0.15) * 0.0;
      const spread = 0.1 + pull * 0.05 + tug * 0.09;
      const fp = [V(spread * 0.6, lift * 0.62, -0.07), V(-spread * 0.6, lift * 0.62 + 0.008, -0.065)];
      shoe.set(tight, fp);
      dust3.set(t, T.laceTug, { origin: V(6, 0.02, 20), speed: 0.6, up: 0.8, gravity: 0.6, life: 0.9, spread: 0.3, drag: 3 }); dust3.points.visible = t >= T.laceTug;
      const u = E.inOutSine(inv(T.cut3, T.cut4, t)), sp = shoe.group.position;
      shoe.group.updateMatrixWorld(true);
      const cp = shoe.group.localToWorld(V(lerp(0.56, 0.5, u), lerp(0.38, 0.35, u), lerp(0.52, 0.46, u))); cp.x += sh[0] * 0.01; cp.y += sh[1] * 0.01;
      setCam(cp, shoe.group.localToWorld(V(0, 0.115, -0.015)), 36, sh[2] * 0.012);
      kickSet(shoe.group.localToWorld(V(0.25, 0.6, 0.45)), 0.8, 0xe6f2ff);
    }
    /* ---------- 4. he stands up; the RPG frame draws around him ---------- */
    else if (s === 3) {
      applyPose(hero, heroS4(t)); hero.root.rotation.y = Math.PI - 0.25;
      hero.neck.rotation.x -= ss(T.cut4 + 0.6, T.cut4 + 1.1, t) * 0.3;
      const u = E.outCub(inv(T.cut4, T.cut5, t));
      setCam(V(H0.x - lerp(0.75, 0.6, u), lerp(0.4, 0.5, u), H0.z + lerp(4.6, 4.0, u)), V(H0.x + 0.1, lerp(2.3, 3.4, u), H0.z - 6), 46, -0.03);
      kickSet(V(H0.x + 1.6, 2.2, H0.z + 1.2), 6, 0xbfe0ff);
    }
    /* ---------- 5. the creature rears up and roars; its life bar fills the screen ---------- */
    else if (s === 4) {
      applyPose(hero, POSE.ready);
      const u = E.inOutSine(inv(T.cut5, T.cut6, t));
      const c = V(lerp(3.4, 2.8, u), lerp(7, 5.5, u), lerp(14, 11.5, u)); c.x += sh[0] * 0.25; c.y += sh[1] * 0.25;
      const hd = worldOf(boss.head).add(V(0, -7, 0)); setCam(c, hd, lerp(50, 54, u), 0.06 + sh[2] * 0.02);
    }
    /* ---------- 6. attack 1: the run, at ground level; the wave leaves his foot ---------- */
    else if (s === 5) {
      const k = t - T.cut6; const z = 13.5 - 6.6 * k;
      hero.root.position.set(-0.15, 0, z); hero.root.rotation.y = Math.PI;
      applyPose(hero, POSE.stand); runPose(hero, k * 1.5 + 0.18, 0.95);
      const cp = V(0.55, 0.16, lerp(15.4, 13.2, k)); cp.x += sh[0] * 0.04; cp.y += sh[1] * 0.03;
      setCam(cp, V(-0.2, lerp(1.1, 2.8, E.inOutSine(k)), lerp(6, -2, k)), 50, sh[2] * 0.02 - 0.02);
      cyanBits.set(t, T.footStrike, { origin: V(-0.15, 0.05, 11.3), speed: 2.2, up: 1.2, gravity: 4, life: 0.6, spread: 0.4 }); cyanBits.points.visible = t >= T.footStrike;
      kickSet(V(1.2, 1.5, 15), 0.8, 0xbfe0ff);
    }
    /* ---------- 7. high wide: the wave sweeps the arena and hits the creature ---------- */
    else if (s === 6) {
      const k = t - T.cut6; const z = 13.5 - 6.6 * k;
      hero.root.position.set(-0.15, 0, z); hero.root.rotation.y = Math.PI;
      applyPose(hero, POSE.stand); runPose(hero, k * 1.5 + 0.18, 0.95);
      const u = E.inOutSine(inv(T.cut7, T.cut8, t));
      const c = V(lerp(7, 5.5, u), lerp(15, 13, u), lerp(27, 25, u)); c.x += sh[0] * 0.3; c.y += sh[1] * 0.3;
      setCam(c, V(0, 7.5, -22), 50, sh[2] * 0.02);
      dust1.set(t, T.hit1, { origin: V(0, 0.8, -25), speed: 9, up: 1.5, gravity: 3, life: 1.2, spread: 0.3, drag: 2.5 }); dust1.points.visible = t >= T.hit1; dust1.points.material.size = 1.4;
    }
    /* ---------- 8. attack 2: clean and press, the bar overhead against the creature ---------- */
    else if (s === 7) {
      const L = liftPose(t); const hp = V(0, 0, 5.8);
      hero.root.position.copy(hp); hero.root.rotation.y = Math.PI;
      const base = { ...POSE.stand, hipsY: L.hy, spine: [L.lean * 0.8, 0, 0], chest: [L.lean * 0.25, 0, 0], neck: [-0.25 - L.lean * 0.3, 0, 0], head: [-0.2 + (L.by > 1.9 ? -0.25 : 0), 0, 0] };
      applyPose(hero, base);
      vis(barbell, true);
      // bar in world: hero faces -z, so hero-forward is -z
      const bw = V(hp.x, L.by, hp.z - L.bz); barbell.position.copy(bw); barbell.rotation.set(0, 0, 0);
      if (L.release) barbell.rotation.z = (t - T.cut8 - 1.15) * 0.4;
      hero.root.updateMatrixWorld(true);
      for (const [S, sgn] of [[hero.sides.L, 1], [hero.sides.R, -1]]) {
        // feet planted
        legIK(hero, S, V(hp.x + (sgn > 0 ? -0.17 : 0.17), 0.075, hp.z + 0.02), V(hp.x + (sgn > 0 ? -0.6 : 0.6), 0.6, hp.z - 2));
        if (!L.release) {
          const grip = V(hp.x + (sgn > 0 ? -0.28 : 0.28), L.by, hp.z - L.bz);
          const pole = L.by > 1.7 ? V(hp.x + (sgn > 0 ? -1.2 : 1.2), 1.2, hp.z) : L.by > 1.2 ? V(hp.x + (sgn > 0 ? -0.5 : 0.5), 0.6, hp.z - 1.5) : V(hp.x + (sgn > 0 ? -0.6 : 0.6), 1.2, hp.z + 1.5);
          armIK(hero, S, grip, pole);
        } else {
          const k2 = ss(T.cut8 + 1.15, T.cut8 + 1.33, t);
          armIK(hero, S, V(hp.x + (sgn > 0 ? -0.45 : 0.45), lerp(2.1, 1.0, k2), hp.z - lerp(0, 0.35, k2)), V(hp.x + (sgn > 0 ? -1.2 : 1.2), 1.2, hp.z + 0.5));
        }
      }
      const u = E.inOutSine(inv(T.cut8, T.cut9, t));
      setCam(V(hp.x + lerp(1.4, 1.2, u), lerp(0.4, 0.32, u), hp.z + lerp(3.8, 3.4, u)), V(hp.x - 0.15, lerp(2.0, 2.7, u), hp.z - 4.5), 46, -0.04);
      kickSet(V(hp.x + 2, 2.6, hp.z + 1.5), 7, 0xd6ecff);
    }
    /* ---------- 9. the bar hits the floor: shockwave, dust, the creature reels ---------- */
    else if (s === 8) {
      const hp = V(0, 0, 5.8); hero.root.position.copy(hp); hero.root.rotation.y = Math.PI;
      applyPose(hero, mixPose(POSE.ready, POSE.stand, 0.3)); hero.neck.rotation.x = -0.35;
      vis(barbell, true); const bt = t - T.barDrop; barbell.position.set(hp.x, 0.225 + Math.abs(Math.sin(bt * 9)) * 0.18 * Math.exp(-bt * 6), hp.z - 0.55); barbell.rotation.set(0, 0, 0.04 * Math.exp(-bt * 5) * Math.sin(bt * 20));
      dust2.set(t, T.barDrop, { origin: V(hp.x, 0.2, hp.z - 0.6), speed: 7, up: 0.7, gravity: 1.5, life: 1.0, spread: 0.25, drag: 3 }); dust2.points.visible = true; dust2.points.material.size = 0.7;
      dust1.set(t, T.hit2, { origin: V(0, 1.2, -24), speed: 10, up: 1.5, gravity: 3, life: 1.0, spread: 0.3, drag: 2.5 }); dust1.points.visible = t >= T.hit2; dust1.points.material.size = 1.6;
      const u = E.outCub(inv(T.cut9, T.cut10, t));
      const c = V(lerp(1.8, 2.3, u), lerp(1.0, 1.25, u), lerp(12.5, 13.2, u)); c.x += sh[0] * 0.15; c.y += sh[1] * 0.15;
      setCam(c, V(-0.6, 7, -24), 48, sh[2] * 0.03);
    }
    /* ---------- 10. attack 3: the climb on the bike; each pedal stroke cracks the armour ---------- */
    else if (s === 9) {
      vis(hero.root, false);
      const k = t - T.cut10, sAl = 5.5 + 3.9 * k;
      bike.group.position.set(0, 0, -sAl);
      const crank = k * 2 * Math.PI * 1.5 + 0.4; bike.set(sAl, crank);
      ridePose(rider, bike, { lean: 0.9, effort: 1, t });
      rider.chest.rotation.z = Math.sin(crank) * 0.12; rider.hips.rotation.z = Math.sin(crank) * 0.06; rider.neck.rotation.x = -0.9;
      rampG.updateMatrixWorld(true);
      const bw = rampG.localToWorld(V(0, 0.9, -sAl));
      const c = rampG.localToWorld(V(0.9, 1.5, -sAl + 6.2)); c.x += sh[0] * 0.05; c.y += sh[1] * 0.05;
      setCam(c, V(bw.x - 1.2, bw.y + 4.2, bw.z - 14), 42, -0.05 + sh[2] * 0.02);
      kickSet(rampG.localToWorld(V(1.2, 2.0, -sAl + 2.2)), 14, 0xd6ecff);
    }
    /* ---------- 11. close: the cracks race across the armour ---------- */
    else if (s === 10) {
      const u = E.inOutSine(inv(T.cut11, T.cut12, t));
      const c = V(lerp(-9, -8, u), lerp(13, 14.5, u), lerp(-6.5, -8, u)); c.x += sh[0] * 0.3; c.y += sh[1] * 0.3;
      setCam(c, worldOf(boss.heart).add(V(0, lerp(1, 3, u), 0)), 46, 0.1 + sh[2] * 0.03);
      sparks.set(t, T.pedal[2], { origin: worldOf(boss.heart), speed: 8, up: 1, gravity: 9, life: 0.9, spread: 0.6 }); sparks.points.visible = t >= T.pedal[2];
    }
    /* ---------- 12. insert: he stops his watch: the session is over ---------- */
    else if (s === 11) {
      vis(hero.root, false); vis(watch.group, true);
      const tap = E.inOutCub(inv(T.watchTap - 0.22, T.watchTap, t)) * (1 - E.inOutCub(inv(T.watchTap + 0.08, T.watchTap + 0.3, t)) * 0.7);
      watch.finger.position.set(lerp(0.55, 0.36, tap), 0.12, 0.0);
      watch.btn.position.x = 0.33 - (t > T.watchTap - 0.02 && t < T.watchTap + 0.12 ? 0.02 : 0);
      const done = inv(T.watchTap, T.watchTap + 0.35, t);
      const mm = 46, sec = 2 + Math.floor((Math.min(t, T.watchTap) - T.cut12) * 1);
      watch.draw(t < T.watchTap ? "run" : "done", done, `${mm}:${String(sec).padStart(2, "0")}`);
      watchLight.intensity = 1.5 + 8 * Math.exp(-Math.max(0, t - T.watchTap) * 4) * (t >= T.watchTap ? 1 : 0);
      const wp = watch.group.position; const u = inv(T.cut12, T.cut13, t);
      setCam(V(wp.x - 0.35 + u * 0.1, wp.y + 0.55, wp.z + 1.9 - u * 0.15), V(wp.x + 0.05, wp.y + 0.02, wp.z), 30, -0.12);
      kickSet(V(wp.x - 1, wp.y + 1.5, wp.z + 1.4), 5, 0xe0f0ff);
      cyanBits.set(t, T.watchTap, { origin: V(wp.x, wp.y, wp.z + 0.1), speed: 1.5, up: 0.6, gravity: 1, life: 0.7, spread: 0.8 }); cyanBits.points.visible = t >= T.watchTap;
    }
    /* ---------- 13. the opening shot, answered: he stands, it falls apart, the light breaks through ---------- */
    else if (s === 12) {
      applyPose(hero, mixPose(POSE.ready, POSE.lookUp, ss(T.dissolve0, T.dissolve0 + 1.2, t)));
      hero.chest.rotation.x += Math.sin(t * 3.2) * 0.035 * (1 - ss(T.dissolve0, T.dissolve1, t)); // still out of breath
      const u = E.inOutSine(inv(T.cut13, T.cut14, t));
      setCam(V(lerp(1.4, 1.0, u), lerp(0.5, 0.75, u), lerp(17.2, 15.6, u)), V(0, lerp(14, 17, u), -30), 50, 0);
      kickSet(V(0.6, 1.8, 9.8), 3 + lightBreak * 4, 0xffd9b0);
    }
    /* ---------- 14 / 15. the phone, then the brand, on the lit arena ---------- */
    else {
      applyPose(hero, POSE.lookUp);
      const u = inv(T.cut14, DURATION, t);
      setCam(V(lerp(1.0, 0.5, u), lerp(0.6, 1.3, u), lerp(16.0, 18.5, u)), V(0, lerp(10, 13, u), -30), 48, 0);
      kickSet(V(0.6, 1.8, 9.8), 6, 0xffd9b0);
    }

    if (thumbMode) {
      hero.root.position.copy(H0); hero.root.rotation.y = Math.PI - 0.2; applyPose(hero, POSE.ready); hero.neck.rotation.x = -0.45; vis(hero.root, true);
      setCam(V(H0.x + 0.75, 0.3, H0.z + 2.6), worldOf(boss.head).add(V(0, -9, 0)), 56, -0.04);
      kickSet(V(H0.x + 1.6, 2.6, H0.z - 0.5), 4, 0xbfe0ff);
    }
    // shadow frustum follows the subject (insert shots get a tight one)
    const near = s === 2 ? shoe.group.position : s === 11 ? watch.group.position : null;
    if (near) { back.target.position.copy(near); back.position.copy(near).add(V(-14, 70, -120).multiplyScalar(0.12)); Object.assign(back.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 1, far: 40 }); }
    else { back.target.position.set(0, 0, -8); back.position.set(-14, 70, -128); Object.assign(back.shadow.camera, { left: -46, right: 46, top: 46, bottom: -46, near: 20, far: 260 }); }
    back.shadow.camera.updateProjectionMatrix();

    if (window.DBG_T !== undefined && Math.abs(t - window.DBG_T) < 1e-3) { const f = v => v.toArray().map(x => x.toFixed(2)).join(","); console.log("DBG", t, "head", f(worldOf(boss.head)), "chest", f(worldOf(boss.chest)), "heart", f(worldOf(boss.heart)), "shR", f(worldOf(boss.arms[-1].sh)), "fistR", f(worldOf(boss.arms[-1].hand)), "bellL", f(worldOf(boss.bells[0])), "bike", f(worldOf(bike.group)), "cam", f(camera.position), "dir", f(camera.getWorldDirection(V())), "heroScr", JSON.stringify(toScreen(V(0, 1, 8), camera)), "headScr", JSON.stringify(toScreen(worldOf(boss.head), camera))); }
    grade(t, s);
    hud(t, s);
  }

  /* ---------------- HUD per frame ---------------- */
  function hud(t, s) {
    // title card (letterbox opening)
    const tIn = E.outCub(inv(0.45, 1.0, t)), tOut = ss(T.cut2 - 0.15, T.cut2 + 0.1, t);
    setO(title, tIn * (1 - tOut)); title.style.transform = `translateY(${((1 - tIn) * 14).toFixed(1)}px)`; title.style.letterSpacing = "0";
    title.querySelector(".n").style.letterSpacing = `${lerp(0.12, 0.01, E.outCub(inv(0.5, 2.6, t))).toFixed(3)}em`;
    // boss plate: big in shot 5 (fills the frame), then docks at the top until the creature falls
    const show = t >= T.cut5 && t < T.cut13 + 0.15;
    setO(plate, show ? E.outCub(inv(T.cut5, T.cut5 + 0.2, t)) * (1 - ss(T.watchTap + 0.25, T.cut13 + 0.1, t)) : 0);
    if (show) {
      const d = E.inOutCub(inv(T.barDock, T.barDock + 0.3, t));
      const fill = E.inOutCub(inv(T.barFill, T.barFill + 0.75, t));
      plate.style.top = lerp(440, 122, d).toFixed(1) + "px";
      plate.style.left = lerp(18, 24, d) + "px"; plate.style.width = lerp(436, 420, d) + "px";
      pBar.style.height = lerp(34, 14, d).toFixed(1) + "px";
      pNm.style.fontSize = lerp(31, 25, d).toFixed(1) + "px";
      pPct.style.fontSize = lerp(30, 22, d).toFixed(1) + "px";
      pSub.style.opacity = (1 - d * 0.35).toFixed(2); pSub.style.fontSize = lerp(13, 11, d) + "px";
      const hpv = t < T.barDock ? fill : hpAt(t);
      const lt = lastHit(t), lagv = t < T.barDock ? fill : lerp(hpPrev(t), hpAt(t), E.inOutCub(inv(lt + 0.25, lt + 0.6, t)));
      pHp.style.width = (hpv * 100).toFixed(2) + "%"; pLag.style.width = (Math.max(hpv, lagv) * 100).toFixed(2) + "%";
      const shk = t - lt < 0.3 ? (1 - (t - lt) / 0.3) * 5 : 0;
      plate.style.transform = `translate(${(noise1(t * 60, 1) * shk).toFixed(1)}px, ${(noise1(t * 60, 2) * shk).toFixed(1)}px)`;
      pPct.textContent = `${Math.round(hpv * 100)} %`;
      pCount.textContent = String(Math.round(347 * E.outCub(inv(T.barFill, T.barFill + 0.8, t))));
      pHp.style.filter = t - lt < 0.12 ? "brightness(2.2)" : "none";
    }
    // hero frame
    const hShow = t >= T.hudHero && t < T.card - 0.1 && s !== 11;
    const hu = E.outBack(inv(T.hudHero, T.hudHero + 0.35, t));
    setO(heroF, hShow ? clamp(hu) * (1 - ss(T.cut14 - 0.3, T.cut14, t)) : 0);
    if (hShow) {
      heroF.style.transform = `translateX(${((1 - clamp(hu)) * -30).toFixed(1)}px)`;
      const lvUp = t >= T.dissolve0 + 1.2;
      hNiv.textContent = lvUp ? "NIV 15" : "NIV 14";
      hNiv.style.color = lvUp ? "#F4BB54" : "";
      const xp = xpAt(t);
      const xpv = lvUp ? 0.12 * ss(T.dissolve0 + 1.3, T.dissolve0 + 1.8, t) : xp / 260;
      hXp.style.width = (lerp(0.02, 1, xpv) * 100 * (lvUp ? 0.12 / 0.12 : 1)).toFixed(1) + "%";
      if (lvUp) hXp.style.width = (xpv * 100).toFixed(1) + "%";
      hXpn.textContent = lvUp ? "NIVEAU 15" : `${xp} / 260`;
      const stv = lerp(1, 0.4, ss(T.cut6, T.cut12, t)) ;
      hSt.style.width = (E.outCub(inv(T.hudHero + 0.1, T.hudHero + 0.6, t)) * stv * 100).toFixed(1) + "%";
      const glow = lvUp ? Math.exp(-(t - T.dissolve0 - 1.2) * 3) : 0;
      hPt.style.filter = glow > 0.01 ? `brightness(${1 + glow * 1.5})` : "none";
    }
    // floating XP gains
    XP.forEach((x, i) => {
      const u = (t - x.t) / 1.1; const n = xpF[i];
      if (u < 0 || u > 1 || t >= T.cut12) { setO(n, 0); return; }
      let a = { x: 70, y: 600 };
      const hpos = s === 9 ? null : toScreen(hero.root.position.clone().add(V(0, 2.1, 0)), camera);
      if (hpos && !hpos.behind && hpos.x > 30 && hpos.x < 420 && hpos.y > 220 && hpos.y < 640) a = { x: hpos.x - 50, y: hpos.y - 40 };
      setO(n, Math.min(1, u * 8) * (1 - ss(0.7, 1, u)));
      tr(n, clamp(a.x, 24, 330), a.y - E.outCub(u) * 70, lerp(1.25, 1, E.outBack(Math.min(1, u * 4))));
    });
    // VAINCUE
    const ku = inv(T.watchTap + 0.12, T.watchTap + 0.4, t);
    setO(ko, ku > 0 ? E.outCub(ku) * (1 - ss(T.dissolve0 + 1.0, T.dissolve0 + 1.4, t)) : 0);
    ko.style.transform = `scale(${lerp(1.35, 1, E.outExpo(ku)).toFixed(3)})`; ko.style.top = (t < T.cut13 ? 300 : 210) + "px";
    ko.querySelector(".n").style.letterSpacing = `${lerp(0.25, 0.04, E.outCub(ku)).toFixed(3)}em`;
    // phone (real capture, untouched)
    const pu = E.outCub(inv(T.cut14, T.cut14 + 0.45, t)), po = ss(T.card - 0.3, T.card + 0.05, t);
    setO(phone, t >= T.cut14 ? pu * (1 - po) : 0);
    phone.style.transform = `translateY(${((1 - pu) * 40 + po * -30).toFixed(1)}px) scale(${lerp(0.94, 1, pu).toFixed(3)}) perspective(900px) rotateX(${((1 - pu) * 8).toFixed(2)}deg)`;
    // captions
    capBoss.update(t, { hidden: t >= T.cut3 });
    capNarr.update(t, { hidden: t >= T.cut14 && t < T.card - 0.2 ? false : false });
    // the narrator's line under the phone sits lower so it does not hide the screen
    for (const p of capNarr.phrases) if (p.t0 > T.narr2 - 0.2 && p.t0 < T.card - 0.5) p.node.style.top = (t >= T.cut14 ? 690 : 560) + "px";
    card.update(t, T.card);
  }

  return {
    duration: DURATION, fps: 30,
    update,
    thumb() {
      // the creature roars over the hero, seen from behind him; « BOSS FINAL / LA PROCRASTINATION »
      thumbMode = true; stage.renderAt(6.62, 3); thumbMode = false;
      for (const n of ui.children) n.style.display = "none";
      const th = el("div", "b3", ui, `<div style="font-weight:800;font-size:22px;letter-spacing:.4em;color:#F4BB54;padding-left:.4em">BOSS FINAL</div>
        <div style="font-weight:900;font-stretch:62%;font-size:84px;line-height:.86;text-transform:uppercase;margin-top:8px;text-shadow:0 4px 0 rgba(0,0,0,.7),0 0 40px rgba(0,0,0,.8)">La Procras&shy;tination</div>`);
      th.style.cssText += "left:24px;right:96px;top:122px;text-align:left;";
    },
  };
}
