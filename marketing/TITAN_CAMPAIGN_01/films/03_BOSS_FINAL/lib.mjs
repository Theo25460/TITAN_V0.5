// Film 03 — LE BOSS FINAL: sets, creature, hero, props and HUD. Everything is placed by pure functions of time.
import { THREE, RoundedBoxGeometry, P, col, clamp, lerp, hash, noise1, V, E, inv, ss } from "../../engine/kit.mjs";
import { makeCharacter, resetPose, ik2, worldOf } from "../../engine/rig.mjs";

/* =====================================================================================================================
   1. Materials — a stone shader patched into MeshStandardMaterial: porous petrified foam, bump from noise, floor tiles,
      glowing cracks that spread from an origin, a hit rim, and a disintegration threshold (top first) with a hot edge.
   ===================================================================================================================== */
const GLSL_NOISE = `
float h3(vec3 p){ p = fract(p*0.3183099+vec3(.1,.2,.3)); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float vn(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f);
  return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x), mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x), mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y), f.z); }
float fbm(vec3 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*vn(p); p=p*2.03+vec3(1.7,9.2,3.1); a*=.5; } return s; }
`;
export function fxUniforms() {
  return {
    uCrack: { value: 0 }, uCrackR: { value: 0 }, uCrackO: { value: V() }, uCrackCol: { value: col(0xffb347) },
    uDissolve: { value: -1 }, uY0: { value: 0 }, uYH: { value: 36 }, uEdgeCol: { value: col(0xffc46b) },
    uHit: { value: 0 }, uHitCol: { value: col(P.cy) }, uRim: { value: 0 }, uRimCol: { value: col(0xf4bb54) },
  };
}
/**
 * stone(material, { u: shared uniforms, scale, bump, pores, tile, dissolve }) — patches a MeshStandardMaterial in place.
 */
export function stoneFX(mat, o = {}) {
  const u = o.u || fxUniforms();
  const defs = { NS: (o.scale ?? 0.5).toFixed(3), BUMP: (o.bump ?? 0.6).toFixed(3), PORES: (o.pores ?? 0.5).toFixed(3), TILE: (o.tile ?? 0).toFixed(3), TONE: (o.tone ?? 0.55).toFixed(3) };
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vLP; varying vec3 vWP;")
      .replace("#include <project_vertex>", `#include <project_vertex>
        vLP = transformed;
        #ifdef USE_INSTANCING
          vWP = (modelMatrix * instanceMatrix * vec4(transformed,1.0)).xyz;
        #else
          vWP = (modelMatrix * vec4(transformed,1.0)).xyz;
        #endif`);
    const head = `varying vec3 vLP; varying vec3 vWP;
      uniform float uCrack, uCrackR, uDissolve, uY0, uYH, uHit, uRim; uniform vec3 uCrackO, uCrackCol, uEdgeCol, uHitCol, uRimCol;
      ${GLSL_NOISE}
      float crackMask(){ vec3 q = vLP*0.22 + fbm(vLP*0.11)*1.6; float n1 = vn(q), n2 = vn(q*2.6+7.1);
        float c = max(1.0-smoothstep(0.0, 0.018, abs(n1-0.5)), (1.0-smoothstep(0.0, 0.012, abs(n2-0.5)))*0.7);
        float reach = 1.0 - smoothstep(uCrackR-5.0, uCrackR, distance(vWP, uCrackO)); return c*reach*uCrack; }
      float dissolveV(){ return (1.0 - clamp((vWP.y-uY0)/uYH, 0.0, 1.0))*0.75 + fbm(vLP*0.35)*0.5; }
    `;
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\n" + head)
      .replace("#include <color_fragment>", `#include <color_fragment>
        float dv = dissolveV(); if (dv < uDissolve) discard;
        float fEdge = (uDissolve > -0.5) ? 1.0 - smoothstep(0.0, 0.08, dv - uDissolve) : 0.0;
        float st = fbm(vLP*float(${defs.NS}));
        float pores = smoothstep(0.64, 0.74, vn(vLP*float(${defs.NS})*7.0)) * float(${defs.PORES});
        diffuseColor.rgb *= (float(${defs.TONE}) + 0.9*st) * (1.0 - pores*0.55);
        float tl = 0.0;
        if (float(${defs.TILE}) > 0.0) { vec2 g = vLP.xy/float(${defs.TILE}); vec2 gg = abs(fract(g + vec2(0.0, floor(g.x)*0.5))-0.5);
          tl = 1.0 - smoothstep(0.47, 0.495, max(gg.x, gg.y)); tl = 1.0 - tl; tl = smoothstep(0.0,1.0,tl); diffuseColor.rgb *= 1.0 - (1.0-tl)*0.0; diffuseColor.rgb *= mix(0.45, 1.0, 1.0 - step(0.475, max(gg.x, gg.y))); }
        float cm = crackMask(); diffuseColor.rgb *= 1.0 - cm*0.6;`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor + (st-0.5)*0.3 + pores*0.2, 0.05, 1.0);`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        { float hh = (st + pores*0.35) * float(${defs.BUMP});
          vec3 dpdx = dFdx(-vViewPosition), dpdy = dFdy(-vViewPosition); float dhx = dFdx(hh), dhy = dFdy(hh);
          vec3 r1 = cross(dpdy, normal), r2 = cross(normal, dpdx); float det = dot(dpdx, r1);
          vec3 grad = sign(det)*(dhx*r1 + dhy*r2); normal = normalize(abs(det)*normal - grad); }`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        { float fr = pow(1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition))), 3.0);
          totalEmissiveRadiance += uCrackCol * cm * 2.3 + uEdgeCol * fEdge * 2.6 + uHitCol * uHit * (0.12 + 1.2*fr) + uRimCol * uRim * fr; }`);
  };
  mat.customProgramCacheKey = () => "stone" + Object.values(defs).join("_");
  mat.userData.fx = u;
  return mat;
}
/** Depth material for shadows that honours the disintegration threshold. */
export function stoneDepth(u) {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vLP; varying vec3 vWP;")
      .replace("#include <project_vertex>", "#include <project_vertex>\n vLP = transformed; vWP = (modelMatrix * vec4(transformed,1.0)).xyz;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>
      varying vec3 vLP; varying vec3 vWP; uniform float uDissolve, uY0, uYH; ${GLSL_NOISE}`)
      .replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>
      { float dv = (1.0 - clamp((vWP.y-uY0)/uYH, 0.0, 1.0))*0.75 + fbm(vLP*0.35)*0.5; if (dv < uDissolve) discard; }`);
  };
  m.customProgramCacheKey = () => "stoneDepth";
  return m;
}

/** Volumetric light cone (additive): bright at the apex, soft at the silhouette edges, gently breathing. */
export function lightCone({ r = 6, h = 40, color = 0xbfe6ff, i = 0.25, r0 = 0.3 } = {}) {
  const g = new THREE.CylinderGeometry(r0, r, h, 48, 12, true); g.translate(0, -h / 2, 0);
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
    uniforms: { uC: { value: col(color) }, uI: { value: i }, uH: { value: h }, uT: { value: 0 } },
    vertexShader: `varying float vA; varying vec3 vN; varying vec3 vV; varying vec3 vP;
      void main(){ vA = -position.y; vP = position; vec4 mv = modelViewMatrix*vec4(position,1.); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `uniform vec3 uC; uniform float uI, uH, uT; varying float vA; varying vec3 vN; varying vec3 vV; varying vec3 vP;
      void main(){ float a = clamp(vA/uH, 0., 1.); float edge = pow(abs(dot(normalize(vN), normalize(vV))), 2.2);
        float fl = 0.8 + 0.2*sin(vP.y*0.35 + atan(vP.x, vP.z)*5.0 + uT*0.7);
        float k = edge * pow(1.0-a, 1.6) * smoothstep(0.0, 0.06, a) * uI * fl; gl_FragColor = vec4(uC*k, k); }` });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 5;
  return mesh;
}
/** A soft cloud texture for the fog sheets. */
function cloudTexture(seed = 1) {
  const cv = document.createElement("canvas"); cv.width = 256; cv.height = 128; const g = cv.getContext("2d");
  g.fillStyle = "#000"; g.fillRect(0, 0, 256, 128);
  for (let i = 0; i < 70; i++) {
    const x = hash(i * 3.1 + seed) * 256, y = 40 + hash(i * 7.7 + seed) * 50, r = 18 + hash(i * 1.3 + seed) * 40;
    const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, "rgba(255,255,255,.16)"); gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr; for (const dx of [-256, 0, 256]) { g.save(); g.translate(dx, 0); g.fillRect(x - r, y - r, r * 2, r * 2); g.restore(); }
  }
  const im = g.getImageData(0, 0, 256, 128); // vertical fade
  for (let y = 0; y < 128; y++) { const f = Math.sin(Math.PI * y / 127) ** 1.5; for (let x = 0; x < 256; x++) { const k = (y * 256 + x) * 4; im.data[k + 3] = Math.min(255, im.data[k] * f); im.data[k] = im.data[k + 1] = im.data[k + 2] = 255; } }
  g.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(cv); t.wrapS = THREE.RepeatWrapping; return t;
}
export function fogSheet({ w = 160, h = 22, color = 0x8fa6b4, o = 0.35, seed = 1 } = {}) {
  const tex = cloudTexture(seed);
  const m = new THREE.MeshBasicMaterial({ map: tex, color, transparent: true, opacity: o, depthWrite: false, fog: false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); mesh.renderOrder = 4;
  mesh.userData.drift = (t, speed = 0.004) => { tex.offset.x = (t * speed + seed * 0.37) % 1; };
  return mesh;
}

/* =====================================================================================================================
   2. The arena: tiled stone floor, a ring of colossal pillars (some broken), ruined tiers, chains between the pillars,
      a monumental gate behind the creature (the cold back light), fog sheets, light cones, dust in the beams.
   ===================================================================================================================== */
export const ARENA = { boss: V(0, 0, -34), hero: V(0, 0, 8), centre: V(0, 0, -20) };

function catenary(a, b, sag, n) { const pts = []; for (let i = 0; i <= n; i++) { const u = i / n; const p = a.clone().lerp(b, u); p.y -= sag * 4 * u * (1 - u); pts.push(p); } return pts; }
/** Chains as instanced links (torus), each link turned 90° from the previous one. */
export function chainSet(maxLinks, { r = 0.35, tube = 0.09, color = 0x3a3836 } = {}) {
  const g = new THREE.TorusGeometry(r, tube, 6, 12); g.scale(1, 1.7, 1);
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.75 });
  const inst = new THREE.InstancedMesh(g, m, maxLinks); inst.castShadow = true; inst.frustumCulled = false;
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1), up = V(0, 1, 0);
  return {
    mesh: inst,
    /** set([[a, b, sag, scale], …]) — place every chain (links along the curve). */
    set(chains) {
      let k = 0;
      for (const [a, b, sag, sc = 1] of chains) {
        const len = a.distanceTo(b) + sag * 1.2, n = Math.max(2, Math.floor(len / (r * 2.6 * sc)));
        const pts = catenary(a, b, sag, n);
        for (let i = 0; i < n && k < maxLinks; i++) {
          const p = pts[i].clone().lerp(pts[i + 1], 0.5), d = pts[i + 1].clone().sub(pts[i]).normalize();
          q.setFromUnitVectors(up, d); q2.setFromAxisAngle(up, i % 2 ? Math.PI / 2 : 0); q.multiply(q2);
          s.setScalar(sc); M.compose(p, q, s); inst.setMatrixAt(k++, M);
        }
      }
      inst.count = k; inst.instanceMatrix.needsUpdate = true;
    },
  };
}

export function buildArena(scene, U) {
  const A = { group: new THREE.Group() }; scene.add(A.group);
  const stoneM = (c, o = {}) => stoneFX(new THREE.MeshStandardMaterial({ color: c, roughness: 0.92, metalness: 0.02 }), { u: U, ...o });
  // floor: a tiled stone disc
  const floorM = stoneM(0x434446, { scale: 0.35, tile: 3.2, bump: 0.9, pores: 0.0, tone: 0.5 });
  const floor = new THREE.Mesh(new THREE.CircleGeometry(220, 96), floorM); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; A.group.add(floor); A.floor = floor;
  // central dais: two shallow concentric steps under the creature
  for (const [r, h] of [[15, 0.6]]) { const d = new THREE.Mesh(new THREE.CylinderGeometry(r, r + 0.4, h, 80), stoneM(0x4e4d4a, { scale: 0.4, pores: 0.2 })); d.position.set(ARENA.boss.x, h / 2 - 0.02, ARENA.boss.z); d.receiveShadow = true; d.castShadow = true; A.group.add(d); }
  // pillars on a ring
  const pillarM = stoneM(0x4c4a47, { scale: 0.3, pores: 0.25, bump: 0.8 });
  A.pillars = [];
  const N = 18, RR = 62;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2 + 0.09; const x = ARENA.centre.x + Math.sin(a) * RR, z = ARENA.centre.z + Math.cos(a) * RR;
    const broken = hash(i * 5.3) < 0.4, H = broken ? 18 + hash(i) * 22 : 64 + hash(i * 2.2) * 10, R = 3.4;
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = a; A.group.add(g);
    const base = new THREE.Mesh(new THREE.BoxGeometry(R * 2.6, 3, R * 2.6), pillarM); base.position.y = 1.5; g.add(base);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.92, R, H, 20, 1), pillarM); shaft.position.y = 3 + H / 2; g.add(shaft);
    if (broken) { // jagged top: tilted cap chunks
      for (let k = 0; k < 3; k++) { const c = new THREE.Mesh(new THREE.DodecahedronGeometry(R * (0.7 - k * 0.15), 0), pillarM); c.position.set((hash(i + k) - 0.5) * 2, 3 + H + 0.5 - k * 0.6, (hash(i * 3 + k) - 0.5) * 2); c.rotation.set(hash(i + k * 7), hash(k), 0.4); g.add(c); }
      const fallen = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.9, R * 0.9, 9 + hash(i) * 8, 20), pillarM); fallen.rotation.set(Math.PI / 2, 0, 0.3 + hash(i * 9)); fallen.position.set(R * 1.5, R * 0.9, -6); g.add(fallen);
    } else {
      const cap = new THREE.Mesh(new THREE.BoxGeometry(R * 2.8, 3.2, R * 2.8), pillarM); cap.position.y = 3 + H + 1.6; g.add(cap);
    }
    for (const m of g.children) { m.castShadow = true; m.receiveShadow = true; }
    A.pillars.push({ x, z, top: 3 + H + 1, broken, a });
  }
  // ruined tiers (gradins): stepped arcs behind the pillars, with gaps
  const tierM = stoneM(0x44423f, { scale: 0.3, pores: 0.2 });
  const tierGeo = new THREE.BoxGeometry(1, 1, 1);
  const tiers = new THREE.InstancedMesh(tierGeo, tierM, 900); let k = 0; const M4 = new THREE.Matrix4(), q = new THREE.Quaternion();
  for (let row = 0; row < 9; row++) {
    const r = 74 + row * 4.2, y = 1.6 + row * 3.1, segs = 64;
    for (let s = 0; s < segs; s++) {
      const a0 = (s / segs) * Math.PI * 2; if (Math.abs(a0 - Math.PI) < 0.42) continue; if (hash(s * 1.7 + row * 31.3) < 0.16 + row * 0.04) continue; // gate gap, missing blocks
      const x = ARENA.centre.x + Math.sin(a0) * r, z = ARENA.centre.z + Math.cos(a0) * r;
      q.setFromAxisAngle(V(0, 1, 0), a0 + (hash(s + row) - 0.5) * 0.04);
      M4.compose(V(x, y - 1.5 * hash(s * 3 + row) * (row > 5 ? 1 : 0), z), q, V(2 * Math.PI * r / segs * 0.97, 3.1 + row * 0.15, 4.4)); tiers.setMatrixAt(k++, M4);
    }
  }
  tiers.count = k; tiers.castShadow = true; tiers.receiveShadow = true; A.group.add(tiers);
  // the gate: a monumental opening behind the creature, the source of the cold back light
  const gateZ = -118;
  // the light itself: not a flat white card but a textured source — warm at the rim, a near-white core held under ~85 %,
  // haze drifting across it, soft edges; a halo in front spills over the stone so the opening has no hard rim.
  const gateU = { uT: { value: 0 }, uI: { value: 1 }, uWarm: { value: 0 }, uCore: { value: col(0xe8f4fa) }, uRimC: { value: col(0xc98a4a) }, uHot: { value: col(0xfff0d8) } };
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(58, 96, 1, 1), new THREE.ShaderMaterial({ fog: false, depthWrite: true, uniforms: gateU,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform float uT, uI, uWarm; uniform vec3 uCore, uRimC, uHot; varying vec2 vUv; ${GLSL_NOISE}
      void main(){ vec2 q = (vUv - vec2(0.5, 0.50)) * vec2(58.0, 96.0);
        float r = length(q / vec2(24.0, 44.0));
        float core = exp(-r*r*2.0);
        float n = fbm(vec3(q*vec2(0.05, 0.022) + vec2(uT*0.05, -uT*0.12), uT*0.04));
        float n2 = fbm(vec3(q*0.16 + vec2(-uT*0.3, uT*0.1), 3.0 + uT*0.08));
        float streak = 0.72 + 0.28*sin(q.x*0.42 + n*6.0);
        float band = 0.84 + 0.16*sin(q.y*0.22 - uT*0.4 + n*5.0);
        float haze = (0.35 + 0.95*n) * (0.8 + 0.4*n2) * streak * band;
        vec3 c = mix(uRimC*0.9, mix(uCore, uHot, uWarm), smoothstep(0.1, 0.95, core));
        float k = (0.34 + 0.54*core) * haze * uI * mix(0.62, 1.0, smoothstep(0.02, 0.42, vUv.y));
        k *= smoothstep(0.0, 0.10, vUv.x) * smoothstep(1.0, 0.90, vUv.x) * smoothstep(1.0, 0.9, vUv.y);
        gl_FragColor = vec4(c*k, 1.0); }` }));
  glow.position.set(0, 48, gateZ - 2); A.group.add(glow); A.gateGlow = glow; A.gateU = gateU;
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(170, 170), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, uniforms: gateU,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform float uT, uI, uWarm; uniform vec3 uCore, uRimC, uHot; varying vec2 vUv; ${GLSL_NOISE}
      void main(){ vec2 q = (vUv - vec2(0.5, 0.40)) * 170.0; float r = length(q / vec2(44.0, 66.0));
        float n = fbm(vec3(q*0.03 + vec2(uT*0.04, -uT*0.08), 7.0 + uT*0.03));
        float k = exp(-r*r*1.3) * (0.5 + 0.7*n) * 0.42 * uI;
        gl_FragColor = vec4(mix(mix(uRimC, uCore, 0.5), uHot, uWarm)*k, k); }` }));
  halo.position.set(0, 44, gateZ + 16); halo.renderOrder = 3; A.group.add(halo);
  // dark motes drifting in front of the light (seen in silhouette)
  const nM = 700, mg = new THREE.BufferGeometry(), mpos = new Float32Array(nM * 3), mseed = new Float32Array(nM * 3);
  for (let i = 0; i < nM; i++) mseed.set([hash(i * 1.9 + 4) * 70 - 35, hash(i * 2.7 + 1) * 96, gateZ + 4 + hash(i * 5.3) * 26], i * 3);
  mg.setAttribute("position", new THREE.BufferAttribute(mpos, 3));
  const gateM = stoneM(0x4a4844, { scale: 0.25, pores: 0.2 });
  for (const s of [1, -1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(16, 104, 12), gateM); p.position.set(s * 36, 52, gateZ); p.castShadow = true; A.group.add(p); }
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(92, 14, 13), gateM); lintel.position.set(0, 103, gateZ); A.group.add(lintel);
  const wall = new THREE.Mesh(new THREE.BoxGeometry(320, 140, 6), gateM); wall.position.set(0, 70, gateZ - 6);
  // a wall with a hole: build as four boxes around the opening
  for (const [x, w] of [[-112, 160], [112, 160]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, 150, 6), gateM); b.position.set(x * 1.0 + (x > 0 ? 40 - 32 : -40 + 32), 75, gateZ - 5); A.group.add(b); }
  void wall;
  // fog sheets at several depths
  A.fog = [];
  for (const [z, y, w, h, o, s] of [[-104, 10, 260, 40, 0.3, 1], [-70, 6, 220, 26, 0.18, 2], [-46, 3, 160, 14, 0.12, 3], [-14, 1.5, 120, 7, 0.08, 4], [20, 1.2, 120, 6, 0.06, 5]]) {
    const f = fogSheet({ w, h, o, seed: s, color: 0x9fb7c4 }); f.position.set(0, y, z); A.group.add(f); A.fog.push(f);
  }
  // light cones from the gate, slanting down over the arena
  A.cones = [];
  for (const [x, y, z, rx, rz, r, h, i] of [[-14, 92, -112, 0.78, 0.12, 14, 120, 0.16], [12, 96, -112, 0.72, -0.18, 11, 120, 0.13], [0, 100, -112, 0.66, 0.0, 22, 140, 0.1], [26, 80, -100, 0.9, -0.3, 8, 100, 0.1]]) {
    const c = lightCone({ r, h, i, color: 0xbfe2f2 }); c.position.set(x, y, z); c.rotation.set(-rx, 0, rz); A.group.add(c); A.cones.push(c);
  }
  // soft shafts fanning out of the opening toward the arena
  for (const [x, y, dx, dy, r, h, i] of [[-8, 62, -0.32, -0.42, 9, 150, 0.09], [9, 58, 0.28, -0.38, 8, 150, 0.08], [-3, 74, -0.1, -0.55, 12, 160, 0.07], [5, 40, 0.14, -0.22, 7, 140, 0.07], [-12, 30, -0.4, -0.15, 6, 130, 0.06]]) {
    const c = lightCone({ r, h, i, color: 0xe9e2d2, r0: 3.5 }); c.position.set(x, y, gateZ + 3);
    c.quaternion.setFromUnitVectors(V(0, -1, 0), V(dx, dy, 1).normalize()); A.group.add(c); A.cones.push(c);
  }
  // hanging chains between pillar tops (static)
  A.chains = chainSet(1400, { r: 0.45, tube: 0.12 });
  const pairs = []; const ps = A.pillars.filter(p => !p.broken);
  for (let i = 0; i < ps.length; i++) { const p = ps[i], q2 = ps[(i + 1) % ps.length]; if (hash(i * 4.1) < 0.65) pairs.push([V(p.x, p.top - 2, p.z), V(q2.x, q2.top - 2, q2.z), 16 + hash(i) * 10, 1.3]); }
  // a few chains hanging straight down into the fog
  for (let i = 0; i < ps.length; i += 2) { const p = ps[i]; pairs.push([V(p.x * 0.93, p.top - 3, p.z * 0.93 + 2), V(p.x * 0.88, 10 + hash(i) * 12, p.z * 0.88 + 2), 0.5, 1.1]); }
  A.chains.set(pairs); A.group.add(A.chains.mesh);
  // dust in the beams (drifting, a pure function of time)
  const nD = 900, dg = new THREE.BufferGeometry(), dpos = new Float32Array(nD * 3), dseed = new Float32Array(nD * 3);
  for (let i = 0; i < nD; i++) { dseed.set([hash(i * 1.1) * 80 - 40, hash(i * 2.3) * 40, hash(i * 3.7) * 110 - 80], i * 3); }
  dg.setAttribute("position", new THREE.BufferAttribute(dpos, 3));
  const dustTex = (() => { const cv = document.createElement("canvas"); cv.width = cv.height = 32; const g = cv.getContext("2d"); const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, 32, 32); return new THREE.CanvasTexture(cv); })();
  A.dust = new THREE.Points(dg, new THREE.PointsMaterial({ size: 0.16, map: dustTex, color: 0xcfe6ee, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending }));
  A.dust.frustumCulled = false; A.group.add(A.dust);
  A.dustTex = dustTex;
  const motes = new THREE.Points(mg, new THREE.PointsMaterial({ size: 0.9, map: dustTex, color: 0x1a1714, transparent: true, opacity: 0.55, depthWrite: false, fog: false }));
  motes.frustumCulled = false; motes.renderOrder = 4; A.group.add(motes);
  const motes2 = new THREE.Points(mg, new THREE.PointsMaterial({ size: 0.45, map: dustTex, color: 0xffe9cc, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  motes2.frustumCulled = false; motes2.renderOrder = 4; A.group.add(motes2); motes2.position.set(3, -6, 1.5);
  A.update = t => {
    for (let i = 0; i < nD; i++) { dpos[i * 3] = dseed[i * 3] + Math.sin(t * 0.3 + i) * 0.6 + t * 0.25; dpos[i * 3 + 1] = dseed[i * 3 + 1] + Math.sin(t * 0.21 + i * 1.7) * 0.5 - t * 0.08; dpos[i * 3 + 2] = dseed[i * 3 + 2] + Math.cos(t * 0.17 + i) * 0.6; }
    dg.attributes.position.needsUpdate = true;
    for (let i = 0; i < nM; i++) { mpos[i * 3] = mseed[i * 3] + Math.sin(t * 0.25 + i) * 1.2 + t * 0.6; mpos[i * 3 + 1] = (mseed[i * 3 + 1] + t * (0.6 + hash(i) * 0.8) + Math.sin(t * 0.4 + i * 2.1)) % 96; mpos[i * 3 + 2] = mseed[i * 3 + 2]; }
    mg.attributes.position.needsUpdate = true; gateU.uT.value = t;
    A.fog.forEach((f, i) => f.userData.drift(t, 0.003 + i * 0.0015));
    A.cones.forEach(c => (c.material.uniforms.uT.value = t));
  };
  return A;
}

/* =====================================================================================================================
   3. LA PROCRASTINATION — a colossus of petrified sofa: seat-cushion pelvis, backrest torso hunched like a gorilla, rolled
      armrests for shoulders, cushion-stack limbs, buttoned upholstery turned to stone. Its head is a giant alarm clock
      whose two bells are horns; the clock hands are its frowning brows; amber eyes burn behind the cracked glass; a stone
      jaw hangs under it. Melted clocks drape over its shoulder and arm; small alarm clocks are embedded in its flesh;
      manacles and chains on its wrists. Joints: root › hips › spine › chest › neck › head › jaw ; arms L/R.
   ===================================================================================================================== */
function clockFaceTexture({ size = 512, numerals = true, hands = null, tint = "#d9cfb8", seed = 1, glow = false } = {}) {
  const cv = document.createElement("canvas"); cv.width = cv.height = size; const g = cv.getContext("2d"); const c = size / 2;
  const gr = g.createRadialGradient(c, c, size * 0.05, c, c, c); gr.addColorStop(0, tint); gr.addColorStop(1, "#6d6250");
  g.fillStyle = gr; g.fillRect(0, 0, size, size);
  // stains and grime
  for (let i = 0; i < 60; i++) { const x = hash(i * 1.3 + seed) * size, y = hash(i * 2.9 + seed) * size, r = 10 + hash(i * 4.4 + seed) * size * 0.12; const s = g.createRadialGradient(x, y, 0, x, y, r); s.addColorStop(0, `rgba(40,30,20,${0.05 + hash(i + seed) * 0.12})`); s.addColorStop(1, "rgba(40,30,20,0)"); g.fillStyle = s; g.fillRect(x - r, y - r, r * 2, r * 2); }
  g.strokeStyle = "rgba(30,22,14,.85)"; g.lineWidth = size * 0.012; g.beginPath(); g.arc(c, c, c * 0.93, 0, Math.PI * 2); g.stroke();
  g.lineWidth = size * 0.004; g.beginPath(); g.arc(c, c, c * 0.8, 0, Math.PI * 2); g.stroke();
  for (let i = 0; i < 60; i++) { const a = (i / 60) * Math.PI * 2, r0 = c * (i % 5 ? 0.88 : 0.84), r1 = c * 0.92; g.lineWidth = size * (i % 5 ? 0.004 : 0.012); g.beginPath(); g.moveTo(c + Math.sin(a) * r0, c - Math.cos(a) * r0); g.lineTo(c + Math.sin(a) * r1, c - Math.cos(a) * r1); g.stroke(); }
  if (numerals) {
    const R = ["XII", "I", "II", "III", "IIII", "V", "VI", "VII", "VIII", "IX", "X", "XI"];
    g.fillStyle = "rgba(28,20,12,.9)"; g.font = `700 ${size * 0.085}px Georgia, serif`; g.textAlign = "center"; g.textBaseline = "middle";
    R.forEach((s, i) => { const a = (i / 12) * Math.PI * 2; g.save(); g.translate(c + Math.sin(a) * c * 0.68, c - Math.cos(a) * c * 0.68); g.rotate(a); g.fillText(s, 0, 0); g.restore(); });
  }
  if (hands) { g.strokeStyle = "rgba(20,14,8,.95)"; g.lineCap = "round"; for (const [a, l, w] of hands) { g.lineWidth = size * w; g.beginPath(); g.moveTo(c, c); g.lineTo(c + Math.sin(a) * c * l, c - Math.cos(a) * c * l); g.stroke(); } g.fillStyle = "#1a120a"; g.beginPath(); g.arc(c, c, size * 0.025, 0, Math.PI * 2); g.fill(); }
  // hairline cracks in the glass
  g.strokeStyle = "rgba(255,255,255,.28)"; g.lineWidth = 1.4;
  for (let k = 0; k < 7; k++) { let x = c + (hash(k * 9 + seed) - 0.5) * size * 0.5, y = c + (hash(k * 5 + seed) - 0.5) * size * 0.5; g.beginPath(); g.moveTo(x, y); for (let s = 0; s < 8; s++) { x += (hash(k * 31 + s + seed) - 0.5) * size * 0.14; y += (hash(k * 17 + s * 3 + seed) - 0.5) * size * 0.14; g.lineTo(x, y); } g.stroke(); }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  if (glow) { /* emissive map variant: dark except the ring and numerals faintly */ }
  return tex;
}

export function buildBoss(U) {
  const B = { root: new THREE.Group(), meshes: [] };
  const depth = stoneDepth(U);
  const stone = (c = 0x4a4540, o = {}) => stoneFX(new THREE.MeshStandardMaterial({ color: c, roughness: 0.9, metalness: 0.05 }), { u: U, scale: 0.45, pores: 0.9, bump: 0.8, ...o });
  const M = {
    hide: stone(0x3a3633, { tone: 0.5 }), hide2: stone(0x302c2a, { tone: 0.5 }), cushion: stone(0x46403b, { pores: 1.2, tone: 0.55 }),
    button: stone(0x2a2522, { pores: 0 }),
    bronze: stoneFX(new THREE.MeshStandardMaterial({ color: 0x6b5232, roughness: 0.45, metalness: 0.7 }), { u: U, scale: 0.8, pores: 0.25, bump: 0.4, tone: 0.6 }),
    iron: stoneFX(new THREE.MeshStandardMaterial({ color: 0x3a3632, roughness: 0.5, metalness: 0.8 }), { u: U, scale: 0.8, pores: 0.1, bump: 0.3, tone: 0.6 }),
  };
  const add = (geo, mat, parent, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; m.customDepthMaterial = depth; parent.add(m); B.meshes.push(m); return m; };
  const box = (w, h, d, r = 0.8) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2 - 0.01, h / 2 - 0.01, d / 2 - 0.01));
  const clockMat = (tex, emi = 0.0) => stoneFX(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.35, metalness: 0.1, emissive: new THREE.Color(0xff9a30), emissiveMap: tex, emissiveIntensity: emi * 0.5, color: 0x8a8070 }), { u: U, scale: 0.9, pores: 0, bump: 0.15, tone: 0.95 });
  /** tufted buttons in a grid on a face (local to parent) */
  const buttons = (parent, cx, cy, z, nx, ny, sx, sy) => { for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const b = add(new THREE.SphereGeometry(0.32, 10, 8), M.button, parent, cx + (i - (nx - 1) / 2) * sx + (j % 2 ? sx / 2 : 0), cy + (j - (ny - 1) / 2) * sy, z); b.scale.z = 0.5; } };
  /** a small alarm clock (body, face, two bells) */
  const alarm = (parent, x, y, z, r, rot, seed, emi = 0.25) => {
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.set(...rot); parent.add(g);
    add(new THREE.CylinderGeometry(r, r, r * 0.7, 28), M.bronze, g).rotation.x = Math.PI / 2;
    const tex = clockFaceTexture({ size: 256, hands: [[hash(seed) * 6.28, 0.5, 0.03], [hash(seed * 2) * 6.28, 0.75, 0.02]], seed });
    const f = add(new THREE.CircleGeometry(r * 0.86, 28), clockMat(tex, emi), g, 0, 0, r * 0.36);
    for (const s of [1, -1]) { const bell = add(new THREE.SphereGeometry(r * 0.42, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), M.bronze, g, s * r * 0.55, r * 0.95, 0); bell.rotation.z = -s * 0.5; }
    return { g, f };
  };
  /** a melted clock: a disc whose lower half drapes down over an edge */
  const melted = (parent, r, seed, hands) => {
    const geo = new THREE.CircleGeometry(r, 48, 0, Math.PI * 2);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); const over = Math.max(0, -y); const sag = over ** 1.6 * 0.9 + Math.max(0, Math.abs(x) - r * 0.4) * over * 0.4; p.setXYZ(i, x * (1 - over * 0.08 / r), y > 0 ? y : -Math.sin(Math.min(1.4, over / r * 1.4)) * r * 0.7 - sag * 0.6, y > 0 ? 0 : -(1 - Math.cos(Math.min(1.4, over / r * 1.4))) * r * 0.75 - sag * 0.2); }
    geo.computeVertexNormals();
    const tex = clockFaceTexture({ size: 512, hands, seed });
    const m = clockMat(tex, 0.15); m.side = THREE.DoubleSide;
    return add(geo, m, parent);
  };

  // ---- skeleton ----
  const root = B.root;
  const hips = new THREE.Group(); hips.position.set(0, 12.5, 0); root.add(hips); B.hips = hips;
  const spine = new THREE.Group(); spine.position.set(0, 1.8, -1); hips.add(spine); B.spine = spine;
  const chest = new THREE.Group(); chest.position.set(0, 7, 0); spine.add(chest); B.chest = chest;
  const neck = new THREE.Group(); neck.position.set(0, 7.2, 3.2); chest.add(neck); B.neck = neck;
  const head = new THREE.Group(); head.position.set(0, 2.2, 1.4); neck.add(head); B.head = head;
  const jaw = new THREE.Group(); jaw.position.set(0, -3.3, -1.4); head.add(jaw); B.jaw = jaw;

  // ---- pelvis: the seat, two seat cushions ----
  add(box(13.5, 4.6, 9.5, 1.6), M.hide2, hips, 0, 0, 0);
  for (const s of [1, -1]) { add(box(6.4, 2.2, 8.6, 1.0), M.cushion, hips, s * 3.3, 2.9, 0.6); }
  // ---- legs: short cushion stacks, wide stance ----
  B.legs = {};
  for (const s of [1, -1]) {
    const thigh = new THREE.Group(); thigh.position.set(s * 5.2, -0.8, 0.4); thigh.rotation.set(-0.55, 0, s * 0.18); hips.add(thigh);
    add(box(5.4, 6.0, 5.2, 1.6), M.hide, thigh, 0, -2.7, 0);
    add(box(5.8, 1.4, 5.6, 0.6), M.cushion, thigh, 0, -1.2, 0); // a seam roll
    const knee = new THREE.Group(); knee.position.set(0, -5.4, 0); knee.rotation.x = 0.85; thigh.add(knee);
    add(box(4.8, 5.8, 4.8, 1.4), M.hide2, knee, 0, -2.6, 0);
    const foot = new THREE.Group(); foot.position.set(0, -5.2, 0); knee.add(foot);
    add(box(6.2, 2.4, 7.4, 0.8), M.hide, foot, 0, -0.9, 1.2); // a sofa foot: squat, turned block
    add(new THREE.CylinderGeometry(2.0, 2.6, 1.6, 10), M.bronze, foot, 0, 0.6, 0.6);
    B.legs[s] = { thigh, knee, foot };
  }
  // an alarm clock embedded in the thigh
  alarm(B.legs[1].thigh, 0.6, -3.5, 2.75, 1.0, [0.2, 0.3, 0.2], 11);

  // ---- torso: the hunched backrest ----
  add(box(15.5, 14, 7.5, 2.6), M.hide, chest, 0, 0, 0);
  add(new THREE.CylinderGeometry(2.6, 2.6, 17.5, 20), M.cushion, chest, 0, 6.2, -1.6).rotation.z = Math.PI / 2; // the back roll: hump
  // front: two upholstered cushions (abs) with buttons, the clock heart above
  for (const s of [1, -1]) { const cu = add(box(6.6, 7.2, 2.4, 1.1), M.cushion, chest, s * 3.6, -2.6, 3.9); cu.rotation.y = s * 0.06; buttons(chest, s * 3.6, -2.6, 5.15, 2, 3, 2.4, 2.1); }
  // ---- clock heart: a big clock face set in the chest ----
  const heart = new THREE.Group(); heart.position.set(0, 3.6, 3.75); chest.add(heart); B.heart = heart;
  add(new THREE.TorusGeometry(3.0, 0.55, 10, 40), M.bronze, heart);
  B.heartFace = add(new THREE.CircleGeometry(2.9, 40), clockMat(clockFaceTexture({ size: 512, hands: [[-0.06, 0.55, 0.035], [-0.3, 0.82, 0.022]], seed: 7 }), 0.55), heart, 0, 0, 0.12);
  // ---- shoulders: rolled armrests ----
  B.arms = {};
  for (const s of [1, -1]) {
    const sh = new THREE.Group(); sh.position.set(s * 8.6, 4.6, 0.4); chest.add(sh);
    const roll = add(new THREE.CylinderGeometry(3.2, 3.2, 8.5, 20), M.cushion, sh, s * 0.6, 1.4, 0.2); roll.rotation.x = Math.PI / 2;
    add(new THREE.CylinderGeometry(3.25, 3.25, 0.5, 20), M.button, sh, s * 0.6, 1.4, 4.3).rotation.x = Math.PI / 2; // piping
    const uarm = new THREE.Group(); sh.add(uarm);
    add(box(4.6, 10.5, 4.6, 1.5), M.hide, uarm, 0, -5.0, 0);
    add(box(5.0, 1.3, 5.0, 0.5), M.cushion, uarm, 0, -2.0, 0);
    const elbow = new THREE.Group(); elbow.position.y = -10.4; uarm.add(elbow);
    add(box(5.2, 10.5, 5.2, 1.6), M.hide2, elbow, 0, -5.0, 0);
    const hand = new THREE.Group(); hand.position.y = -10.6; elbow.add(hand);
    add(box(6.4, 5.0, 6.4, 1.8), M.hide, hand, 0, -2.2, 0.4); // fist
    for (let k = 0; k < 4; k++) add(box(1.35, 1.5, 1.8, 0.5), M.hide2, hand, (k - 1.5) * 1.45, -4.6, 2.2); // knuckles
    const cuff = add(new THREE.TorusGeometry(3.1, 0.7, 8, 24), M.iron, elbow, 0, -8.6, 0); cuff.rotation.x = Math.PI / 2;
    B.arms[s] = { sh, uarm, elbow, hand, cuff };
  }
  // melted clocks draped over the left shoulder roll and the right forearm
  const mc1 = melted(B.arms[1].sh, 3.4, 21, [[-1.2, 0.5, 0.035], [2.1, 0.8, 0.022]]); mc1.position.set(1.2, 4.7, 0.6); mc1.rotation.set(-Math.PI / 2 + 0.2, 0, 0.25);
  const mc2 = melted(B.arms[-1].elbow, 2.6, 33, [[0.5, 0.5, 0.035], [3.0, 0.8, 0.022]]); mc2.position.set(-0.2, -3.2, 2.7); mc2.rotation.set(0.05, 0, -0.15);
  // embedded alarm clocks (shoulder, back, forearm)
  alarm(chest, -5.8, 2.2, 3.85, 1.15, [0, 0, -0.3], 3, 0.4);
  alarm(chest, 6.6, -5.3, 3.9, 0.9, [0.1, 0.2, 0.4], 5, 0.3);
  alarm(B.arms[1].elbow, 1.2, -5.2, 2.65, 0.95, [0, 0.5, 0.1], 9, 0.3);
  alarm(chest, -4, 7.2, -2.2, 1.1, [-0.8, 0, 0.2], 13, 0.2);

  // ---- head: the giant alarm clock ----
  const R0 = 3.9;
  add(new THREE.CylinderGeometry(R0, R0, 3.2, 40), M.bronze, head).rotation.x = Math.PI / 2;
  const bezel = add(new THREE.TorusGeometry(R0 - 0.1, 0.55, 10, 44), M.bronze, head, 0, 0, 1.68);
  void bezel;
  B.faceTex = clockFaceTexture({ size: 1024, numerals: true, hands: null, tint: "#cdbf9f", seed: 4 });
  B.face = add(new THREE.CircleGeometry(R0 - 0.45, 44), clockMat(B.faceTex, 0.18), head, 0, 0, 1.72);
  // the hands: frowning brows from the centre up and out (a 10-to-2 « V »)
  B.brows = [];
  for (const s of [1, -1]) {
    const piv = new THREE.Group(); piv.position.set(0, 0, 1.9); head.add(piv);
    const hand = add(box(0.42, 2.9, 0.16, 0.08), M.iron, piv, 0, 1.45, 0); void hand;
    add(new THREE.ConeGeometry(0.42, 0.9, 4), M.iron, piv, 0, 3.2, 0);
    piv.rotation.z = -s * 1.05; B.brows.push(piv);
  }
  add(new THREE.CylinderGeometry(0.35, 0.35, 0.5, 12), M.iron, head, 0, 0, 1.98).rotation.x = Math.PI / 2;
  // eyes: amber embers behind the glass, under the brows
  const eyeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffa83a).multiplyScalar(3.2), fog: false });
  B.eyes = [];
  for (const s of [1, -1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.62, 18, 12), eyeMat); e.scale.set(1.35, 0.62, 0.4); e.position.set(s * 1.45, -0.95, 1.76); e.rotation.z = s * 0.28; head.add(e); B.eyes.push(e); }
  B.eyeMat = eyeMat;
  // glow sprites on the eyes
  const glowTex = (() => { const cv = document.createElement("canvas"); cv.width = cv.height = 64; const g = cv.getContext("2d"); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, "rgba(255,190,90,1)"); gr.addColorStop(0.3, "rgba(255,150,50,.45)"); gr.addColorStop(1, "rgba(255,120,30,0)"); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(cv); })();
  B.eyeGlow = [];
  for (const s of [1, -1]) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false })); sp.position.set(s * 1.45, -0.95, 2.1); sp.scale.setScalar(3.4); head.add(sp); B.eyeGlow.push(sp); }
  B.eyeLight = new THREE.PointLight(0xffa040, 60, 26, 1.6); B.eyeLight.position.set(0, -1, 4); head.add(B.eyeLight);
  // bells: horns
  B.bells = [];
  for (const s of [1, -1]) {
    const arm = new THREE.Group(); arm.position.set(s * 2.2, R0 - 0.5, 0); arm.rotation.z = -s * 0.62; head.add(arm);
    add(new THREE.CylinderGeometry(0.35, 0.45, 2.2, 10), M.iron, arm, 0, 1.0, 0);
    const bell = add(new THREE.SphereGeometry(2.4, 26, 14, 0, Math.PI * 2, 0, Math.PI * 0.55), M.bronze, arm, 0, 2.0, 0);
    bell.scale.set(1, 1.15, 1);
    add(new THREE.SphereGeometry(0.45, 10, 8), M.bronze, arm, 0, 4.85, 0);
    B.bells.push(arm);
  }
  // the hammer between the bells
  add(new THREE.CylinderGeometry(0.22, 0.22, 2.6, 8), M.iron, head, 0, R0 + 0.9, -0.4);
  add(new THREE.SphereGeometry(0.6, 12, 8), M.iron, head, 0, R0 + 2.2, -0.4);
  // feet of the clock become cheek spurs
  for (const s of [1, -1]) { const f = add(new THREE.ConeGeometry(0.8, 2.4, 6), M.bronze, head, s * 3.4, -2.9, 0); f.rotation.z = s * 0.7; }
  // jaw: a stone lower jaw with blunt teeth
  add(box(7.0, 2.0, 4.4, 0.9), M.hide2, jaw, 0, -0.6, 1.5);
  for (let k = 0; k < 7; k++) { const tth = add(new THREE.ConeGeometry(0.38, 1.3, 5), M.cushion, jaw, (k - 3) * 0.95, 0.95, 3.4 - Math.abs(k - 3) * 0.25); void tth; }
  // upper teeth under the clock
  for (let k = 0; k < 6; k++) { const tt = add(new THREE.ConeGeometry(0.34, 1.1, 5), M.cushion, head, (k - 2.5) * 0.95, -3.9, 2.4 - Math.abs(k - 2.5) * 0.2); tt.rotation.x = Math.PI; }
  // inner mouth glow
  B.mouthGlow = new THREE.Mesh(new THREE.PlaneGeometry(6, 2.2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff8a2a).multiplyScalar(1.4), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  B.mouthGlow.position.set(0, -3.8, 1.2); head.add(B.mouthGlow);

  // ---- chains from the wrists to rings sunk in the floor ----
  B.chains = chainSet(260, { r: 0.75, tube: 0.2, color: 0x34302c });
  B.anchors = { 1: V(15, 0.4, 6), [-1]: V(-16, 0.4, 4) };

  /** pose(state): every value a pure function of the film time, computed by the film. */
  const fistW = { 1: V(), [-1]: V() };
  B.pose = (st = {}) => {
    const { breath = 0, lean = 0, rear = 0, headYaw = 0, headPitch = 0, headRoll = 0, jaw: jw = 0, recoil = 0, twist = 0, sway = 0, fistLift = 0, kneel = 0 } = st;
    hips.position.set(sway * 0.6, 12.5 - kneel * 3.5 + rear * 2.5 + breath * 0.15, -recoil * 1.2);
    hips.rotation.set(-0.05 + rear * -0.25 + kneel * 0.2, twist * 0.3, sway * 0.04);
    for (const s of [1, -1]) { const L = B.legs[s]; L.thigh.rotation.set(-0.55 - kneel * 0.7 + rear * 0.35, 0, s * 0.18); L.knee.rotation.x = 0.85 + kneel * 0.9 - rear * 0.5; L.foot.rotation.x = -0.3 - kneel * 0.2 + rear * 0.15; }
    spine.rotation.set(0.55 + lean * 0.35 - rear * 0.28 - recoil * 0.4 + breath * 0.02, twist * 0.2, sway * 0.05);
    chest.rotation.set(0.12 + lean * 0.12 - rear * 0.08 - recoil * 0.25, twist * 0.15, 0);
    chest.scale.set(1 + breath * 0.025, 1 + breath * 0.015, 1 + breath * 0.035);
    neck.rotation.set(-0.5 - lean * 0.1 + rear * 0.55 + headPitch + recoil * 0.35, headYaw * 0.6, headRoll * 0.5);
    head.rotation.set(headPitch * 0.4, headYaw * 0.4, headRoll);
    jaw.rotation.x = jw * 0.55;
    B.mouthGlow.material.opacity = jw * 0.9;
    root.updateMatrixWorld(true);
    // arms: fists on the ground in front (knuckle stance), lifted when it rears up
    for (const s of [1, -1]) {
      const A2 = B.arms[s];
      const base = V(s * 12.5 + s * rear * 7, 4.6 + fistLift * 3 + rear * 4, 8 + lean * 3 - recoil * 2 - rear * 3);
      root.localToWorld(fistW[s].copy(base));
      const pole = root.localToWorld(V(s * 30, 14, -12));
      ik2(A2.uarm, A2.elbow, A2.hand, 10.4 * (root.scale.x || 1), 10.6 * (root.scale.x || 1), fistW[s], pole);
      A2.hand.rotation.set(-0.3 + rear * 0.6, 0, 0);
    }
    root.updateMatrixWorld(true);
    const chains = [];
    for (const s of [1, -1]) { const w = worldOf(B.arms[s].cuff); const an = root.localToWorld(B.anchors[s].clone()); chains.push([w, an, 2 + fistLift * 1, 1]); }
    B.chains.set(chains);
  };
  return B;
}

/* =====================================================================================================================
   4. The hero: an athlete in a graphite tee with a cyan stripe, black shorts, white trainers with lime soles, a watch.
   ===================================================================================================================== */
export function buildHero() {
  const R = makeCharacter("athlete", { skin: 0x8a5a3e, top: 0x232c35, bottom: 0x0c0f12, shoe: 0xeef0ec, sole: P.lime, hair: 0x120d0a, accent: P.cy, sleeves: "short", build: 1.08, height: 1.0 });
  // cyan stripe across the shirt, a short beard shadow, the watch on the left wrist
  const stripe = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.012, 6, 32, Math.PI * 0.8), R.M.accent); stripe.rotation.set(Math.PI / 2, 0, Math.PI * 0.1); stripe.scale.set(1.08, 0.7, 1); stripe.position.set(0, 0.2, 0.0); R.chest.add(stripe);
  const watch = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.065), new THREE.MeshStandardMaterial({ color: 0x0b0d10, roughness: 0.3, metalness: 0.4, emissive: new THREE.Color(P.cy), emissiveIntensity: 0.25 }));
  watch.position.set(0, -0.23, 0); R.sides.L.elbow.add(watch); R.watch = watch;
  return R;
}
/** Pose helper: { hipsY, hipsX, hipsZ, hips:[x,y,z], spine, chest, neck, head, L:{uarm, elbow, hand, thigh, knee, ankle}, R:{…} } */
export function applyPose(R, p) {
  const ry = R.root.rotation.y; resetPose(R); R.root.rotation.y = ry;
  R.hips.position.set(p.hipsX ?? 0, p.hipsY ?? R.L.hipY, p.hipsZ ?? 0);
  for (const k of ["hips", "spine", "chest", "neck", "head"]) if (p[k]) R[k].rotation.set(...p[k]);
  for (const s of ["L", "R"]) { const S = R.sides[s], q = p[s] || {}; for (const j of ["uarm", "elbow", "hand", "thigh", "knee", "ankle"]) if (q[j]) S[j].rotation.set(...q[j]); }
}
export function mixPose(a, b, u) {
  const m = (x, y) => (Array.isArray(x) ? x.map((v, i) => lerp(v, y[i], u)) : typeof x === "number" ? lerp(x, y, u) : x);
  const o = {};
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    if (k === "L" || k === "R") { o[k] = {}; const A_ = a[k] || {}, B_ = b[k] || {}; for (const j of new Set([...Object.keys(A_), ...Object.keys(B_)])) o[k][j] = m(A_[j] ?? [0, 0, 0], B_[j] ?? [0, 0, 0]); }
    else o[k] = m(a[k] ?? (Array.isArray(b[k]) ? [0, 0, 0] : b[k]), b[k] ?? (Array.isArray(a[k]) ? [0, 0, 0] : a[k]));
  }
  return o;
}
/** Sequence of poses: keys [[t, pose, ease]] → pose at t. */
export function poseTrack(keys) {
  return t => {
    if (t <= keys[0][0]) return keys[0][1];
    for (let i = 1; i < keys.length; i++) { const [t1, p1, e] = keys[i]; if (t <= t1) { const [t0, p0] = keys[i - 1]; return mixPose(p0, p1, (E[e || "inOutCub"])((t - t0) / (t1 - t0))); } }
    return keys[keys.length - 1][1];
  };
}
// key poses of the hero (front +Z; the film turns the root to face the creature)
export const POSE = {
  stand: { hipsY: 0.99, spine: [0.02, 0, 0], chest: [-0.04, 0, 0], neck: [-0.1, 0, 0], head: [-0.15, 0, 0],
    L: { uarm: [0.05, 0, 0.14], elbow: [-0.35, 0, 0], thigh: [0, 0, 0.06], knee: [0.04, 0, 0] }, R: { uarm: [0.05, 0, -0.14], elbow: [-0.35, 0, 0], thigh: [0, 0, -0.06], knee: [0.04, 0, 0] } },
  // athletic ready stance: feet wide, knees soft, fists low, chin down, eyes up
  ready: { hipsY: 0.9, spine: [0.16, 0, 0], chest: [0.04, 0.1, 0], neck: [-0.22, -0.05, 0], head: [-0.3, 0, 0],
    L: { uarm: [-0.25, 0, 0.32], elbow: [-1.35, 0, 0], thigh: [-0.32, 0, 0.2], knee: [0.5, 0, 0], ankle: [-0.18, 0, -0.1] },
    R: { uarm: [0.15, 0, -0.32], elbow: [-1.5, 0, 0], thigh: [0.1, 0, -0.2], knee: [0.38, 0, 0], ankle: [-0.3, 0, 0.1] } },
  // one knee down (after lacing)
  kneel: { hipsY: 0.5, hipsZ: -0.1, spine: [0.45, 0, 0], chest: [0.2, 0, 0], neck: [0.1, 0, 0], head: [0.2, 0, 0],
    L: { uarm: [-0.55, 0, 0.12], elbow: [-0.9, 0, 0], thigh: [-1.45, 0, 0.12], knee: [1.55, 0, 0], ankle: [0.0, 0, 0] },
    R: { uarm: [-0.4, 0, -0.12], elbow: [-1.0, 0, 0], thigh: [0.2, 0, -0.06], knee: [1.75, 0, 0], ankle: [0.9, 0, 0] } },
  // looking up at the creature, standing tall
  lookUp: { hipsY: 0.98, spine: [-0.04, 0, 0], chest: [-0.1, 0, 0], neck: [-0.35, 0, 0], head: [-0.4, 0, 0],
    L: { uarm: [0.05, 0, 0.16], elbow: [-0.4, 0, 0], thigh: [0, 0, 0.1] }, R: { uarm: [0.05, 0, -0.16], elbow: [-0.4, 0, 0], thigh: [0, 0, -0.1] } },
};

/* =====================================================================================================================
   5. Props: barbell, the shoe (insert), the ramp, the watch (insert)
   ===================================================================================================================== */
export function makeBarbell() {
  const g = new THREE.Group();
  const steel = new THREE.MeshStandardMaterial({ color: 0xb8c0c4, roughness: 0.25, metalness: 0.95 });
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 2.2, 12), steel); bar.rotation.z = Math.PI / 2; bar.castShadow = true; g.add(bar);
  const rubber = new THREE.MeshStandardMaterial({ color: 0x15181b, roughness: 0.75 });
  for (const s of [1, -1]) {
    const sl = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.42, 12), steel); sl.rotation.z = Math.PI / 2; sl.position.x = s * 0.88; g.add(sl);
    for (let k = 0; k < 2; k++) { const pl = new THREE.Mesh(new THREE.CylinderGeometry(0.225, 0.225, 0.065, 36), rubber); pl.rotation.z = Math.PI / 2; pl.position.x = s * (0.74 + k * 0.07); pl.castShadow = true; g.add(pl);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.008, 6, 36), new THREE.MeshStandardMaterial({ color: P.cy, emissive: new THREE.Color(P.cy), emissiveIntensity: 0.6 })); rim.rotation.y = Math.PI / 2; rim.position.x = s * (0.74 + k * 0.07 + 0.034 * s); g.add(rim); }
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.05, 12), steel); collar.rotation.z = Math.PI / 2; collar.position.x = s * 0.66; g.add(collar);
  }
  return g;
}

/** The trainer for the lacing insert (real size): an extruded side profile (sole + upper), eyelets, laces, two fists. */
export function makeShoeInsert() {
  const g = new THREE.Group();
  const white = new THREE.MeshStandardMaterial({ color: 0xe9ece8, roughness: 0.5 });
  const knit = new THREE.MeshStandardMaterial({ color: 0x3d4853, roughness: 0.78 });
  const panel = new THREE.MeshStandardMaterial({ color: 0x232a31, roughness: 0.6 });
  const lime = new THREE.MeshStandardMaterial({ color: P.lime, roughness: 0.45, emissive: new THREE.Color(P.lime), emissiveIntensity: 0.12 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x0d1013, roughness: 0.5, metalness: 0.3 });
  const laceM = new THREE.MeshStandardMaterial({ color: 0xf4f5f2, roughness: 0.55 });
  const cyan = new THREE.MeshStandardMaterial({ color: P.cy, roughness: 0.4, emissive: new THREE.Color(P.cy), emissiveIntensity: 0.35 });
  const skin = new THREE.MeshStandardMaterial({ color: 0x8a5a3e, roughness: 0.55 });
  const add = (geo, m, x = 0, y = 0, z = 0, p = g) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; p.add(o); return o; };
  // a side profile (z = length, y = height), extruded across x
  const prof = (pts, width, bevel) => { const sh = new THREE.Shape(); pts.forEach(([z, y], i) => (i ? sh.lineTo(z, y) : sh.moveTo(z, y))); sh.closePath();
    const geo = new THREE.ExtrudeGeometry(sh, { depth: width, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 4, curveSegments: 12 });
    geo.translate(0, 0, -width / 2); geo.rotateY(-Math.PI / 2); return geo; }; // shape x → world z
  const curve = (pts, n = 6) => { const out = []; for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < n; k++) { const u = k / n, a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[i + 1], d = pts[Math.min(pts.length - 1, i + 2)];
    const cr = (p0, p1, p2, p3) => 0.5 * (2 * p1 + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (-p0 + 3 * p1 - 3 * p2 + p3) * u * u * u); out.push([cr(a[0], b[0], c[0], d[0]), cr(a[1], b[1], c[1], d[1])]); } out.push(pts[pts.length - 1]); return out; };
  // midsole (white) with a toe spring, outsole stripe (lime)
  add(prof(curve([[-0.15, 0.012], [-0.1, 0.008], [0.06, 0.008], [0.135, 0.016], [0.155, 0.035], [0.14, 0.045], [0.0, 0.04], [-0.135, 0.05], [-0.155, 0.04], [-0.15, 0.012]]), 0.085, 0.012), white);
  add(prof(curve([[-0.15, 0.0], [0.07, 0.0], [0.14, 0.008], [0.155, 0.022], [0.15, 0.03], [0.0, 0.016], [-0.155, 0.016], [-0.15, 0.0]]), 0.09, 0.01), lime);
  // upper: heel counter → collar → throat → vamp → toe
  add(prof(curve([[-0.14, 0.045], [-0.15, 0.1], [-0.135, 0.155], [-0.1, 0.165], [-0.06, 0.15], [-0.02, 0.135], [0.04, 0.105], [0.1, 0.075], [0.135, 0.055], [0.14, 0.042], [0.0, 0.04]]), 0.072, 0.018), knit);
  // a darker side panel and the cyan heel tab
  add(prof(curve([[-0.1, 0.06], [-0.03, 0.07], [0.06, 0.06], [0.1, 0.05], [0.02, 0.048], [-0.1, 0.05]], 4), 0.098, 0.004), panel);
  add(new RoundedBoxGeometry(0.02, 0.05, 0.05, 3, 0.008), cyan, 0, 0.16, -0.145);
  // tongue rising from the throat
  const tongue = add(new RoundedBoxGeometry(0.05, 0.012, 0.11, 3, 0.005), knit, 0, 0.165, -0.045); tongue.rotation.x = -0.75;
  // ankle, sock, shin out of frame (the hero kneels behind)
  add(new THREE.CylinderGeometry(0.043, 0.047, 0.07, 18), new THREE.MeshStandardMaterial({ color: 0xe6e9e4, roughness: 0.9 }), 0, 0.19, -0.095);
  add(new THREE.CylinderGeometry(0.044, 0.04, 0.42, 18), skin, 0, 0.42, -0.1);
  // eyelets along the throat slope, two rows; laces between them (cylinders placed by set())
  const eyelets = [], laces = [];
  for (let i = 0; i < 5; i++) for (const s of [1, -1]) eyelets.push({ e: add(new THREE.TorusGeometry(0.0055, 0.0022, 6, 12), dark), i, s });
  const cyl = (r = 0.0032) => add(new THREE.CylinderGeometry(r, r, 1, 6), laceM);
  for (let i = 0; i < 13; i++) laces.push(cyl());
  const ends = [cyl(0.0034), cyl(0.0034)];
  const place = (m, a, b2) => { const d = b2.clone().sub(a); m.position.copy(a).add(b2).multiplyScalar(0.5); m.scale.set(1, Math.max(1e-3, d.length()), 1); m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); };
  // fists (fingers wrapped on the lace ends), forearms leave the frame towards the kneeling body
  const fists = [1, -1].map(s => { const f = new THREE.Group(); g.add(f);
    const palm = add(new RoundedBoxGeometry(0.06, 0.05, 0.075, 3, 0.018), skin, 0, 0, 0, f); void palm;
    for (let k = 0; k < 4; k++) add(new THREE.CapsuleGeometry(0.0085, 0.025, 4, 8), skin, (k - 1.5) * 0.015, -0.026, 0.02, f).rotation.z = Math.PI / 2;
    add(new THREE.CapsuleGeometry(0.009, 0.02, 4, 8), skin, s * 0.032, -0.008, 0.015, f).rotation.x = 0.6;
    add(new THREE.CylinderGeometry(0.024, 0.03, 0.34, 12), skin, 0, 0.0, 0.19, f).rotation.x = Math.PI / 2;
    f.userData.s = s; return f; });
  return {
    group: g, fists, tongue,
    /** tight 0..1 closes the lacing; fistPos: the two fists, in shoe space */
    set(tight, fistPos) {
      const gap = lerp(0.028, 0.017, tight), pts = {};
      for (const { e, i, s } of eyelets) { const z = 0.045 - i * 0.026, y = 0.129 + i * 0.0118 + (1 - tight) * 0.004; e.position.set(s * gap, y, z); e.rotation.set(-Math.PI / 2 + 0.55, 0, 0); pts[`${i}${s}`] = V(s * gap, y + 0.004, z); }
      let k = 0;
      for (let i = 0; i < 4; i++) { place(laces[k++], pts[`${i}1`], pts[`${i + 1}-1`]); place(laces[k++], pts[`${i}-1`], pts[`${i + 1}1`]); }
      place(laces[k++], pts[`01`], pts[`0-1`]);
      while (k < laces.length) laces[k++].visible = false;
      g.updateMatrixWorld(true);
      fists.forEach((f, j) => { f.position.copy(fistPos[j]); f.lookAt(g.localToWorld(V(fistPos[j].x * 2.5, fistPos[j].y + 0.35, fistPos[j].z - 0.4))); place(ends[j], pts[`4${j ? -1 : 1}`], fistPos[j].clone().add(V(0, -0.02, 0))); });
    },
  };
}

/** The watch for the end-of-session insert (face 0.6 m wide: a macro set). Screen drawn on a canvas. */
export function makeWatchInsert() {
  const g = new THREE.Group();
  const cv = document.createElement("canvas"); cv.width = cv.height = 512; const cx = cv.getContext("2d");
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const body = new THREE.Mesh(new RoundedBoxGeometry(0.62, 0.7, 0.16, 6, 0.12), new THREE.MeshStandardMaterial({ color: 0x14181c, roughness: 0.3, metalness: 0.6 })); g.add(body);
  const screen = new THREE.Mesh(new RoundedBoxGeometry(0.52, 0.6, 0.01, 4, 0.09), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })); screen.position.z = 0.08; g.add(screen);
  { const p = screen.geometry.attributes.position, uv = screen.geometry.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 0.52 + 0.5, p.getY(i) / 0.6 + 0.5); }
  const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.07, 14), new THREE.MeshStandardMaterial({ color: P.cy, roughness: 0.3, metalness: 0.4, emissive: new THREE.Color(P.cy), emissiveIntensity: 0.4 })); btn.rotation.z = Math.PI / 2; btn.position.set(0.33, 0.12, 0); g.add(btn);
  const strap = new THREE.MeshStandardMaterial({ color: 0x1b2026, roughness: 0.8 });
  for (const s of [1, -1]) { const st = new THREE.Mesh(new RoundedBoxGeometry(0.44, 0.7, 0.07, 3, 0.03), strap); st.position.set(0, s * 0.6, -0.06); st.rotation.x = s * 0.35; g.add(st); }
  // wrist / forearm
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 4, 24), new THREE.MeshStandardMaterial({ color: 0x8a5a3e, roughness: 0.6 })); arm.position.set(0, 0, -0.5); g.add(arm);
  // the finger that presses the button
  const finger = new THREE.Group(); g.add(finger);
  const fm = new THREE.MeshStandardMaterial({ color: 0x8a5a3e, roughness: 0.55 });
  const f1 = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.5, 6, 12), fm); f1.rotation.z = Math.PI / 2; f1.position.x = 0.3; finger.add(f1);
  const nail = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), new THREE.MeshStandardMaterial({ color: 0xc4917a, roughness: 0.3 })); nail.position.set(0.06, 0.04, 0.03); nail.scale.set(0.6, 0.4, 1); finger.add(nail);
  const hand = new THREE.Mesh(new RoundedBoxGeometry(0.5, 0.42, 0.34, 4, 0.12), fm); hand.position.set(0.75, -0.12, 0); finger.add(hand);
  let last = "";
  function draw(state, done, time) {
    const key = state + done.toFixed(2) + time; if (key === last) return; last = key;
    cx.fillStyle = "#05080a"; cx.fillRect(0, 0, 512, 512);
    cx.textAlign = "center"; cx.textBaseline = "middle";
    // ring progress
    cx.lineWidth = 16; cx.strokeStyle = "rgba(61,217,232,.18)"; cx.beginPath(); cx.arc(256, 256, 205, 0, Math.PI * 2); cx.stroke();
    cx.strokeStyle = "#3DD9E8"; cx.beginPath(); cx.arc(256, 256, 205, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (state === "run" ? 0.94 : 1)); cx.stroke();
    if (state === "run") {
      cx.fillStyle = "#AEB7BD"; cx.font = "700 34px Archivo"; cx.fillText("COURSE", 256, 150);
      cx.fillStyle = "#F1F3EF"; cx.font = "800 118px Archivo"; cx.fillText(time, 256, 262);
      cx.fillStyle = "#D7F25A"; cx.font = "700 40px Archivo"; cx.fillText("8,4 km", 256, 362);
    } else {
      const u = E.outBack(clamp(done));
      cx.fillStyle = `rgba(61,217,232,${0.2 + 0.8 * clamp(done * 2)})`; cx.beginPath(); cx.arc(256, 236, 120 * u, 0, Math.PI * 2); cx.fill();
      cx.strokeStyle = "#05080a"; cx.lineWidth = 26; cx.lineCap = "round"; cx.lineJoin = "round"; cx.beginPath(); cx.moveTo(200, 240); cx.lineTo(240, 280); cx.lineTo(312, 198); cx.globalAlpha = clamp(done * 3 - 0.4); cx.stroke(); cx.globalAlpha = 1;
      cx.fillStyle = "#F1F3EF"; cx.font = "800 46px Archivo"; cx.globalAlpha = clamp(done * 2 - 0.5); cx.fillText("TERMINÉ", 256, 410); cx.globalAlpha = 1;
    }
    tex.needsUpdate = true;
  }
  return { group: g, finger, btn, draw, screen };
}

/* =====================================================================================================================
   6. Disintegration: ash grains and stone fragments sampled on the creature's surface; each leaves when the dissolve
      front (top first) reaches its height, then drifts up and away on the draught from the gate.
   ===================================================================================================================== */
export function makeAsh(B, n = 2600, nChunks = 220) {
  // sample points on the creature's meshes (local to each mesh)
  const samples = [];
  const meshes = B.meshes.filter(m => m.geometry.attributes.position.count > 20);
  for (let i = 0; i < n + nChunks; i++) { const m = meshes[Math.floor(hash(i * 1.91) * meshes.length)]; const p = m.geometry.attributes.position; const k = Math.floor(hash(i * 3.33 + 1) * p.count); samples.push({ m, lp: V(p.getX(k), p.getY(k), p.getZ(k)) }); }
  const geo = new THREE.BufferGeometry(), pos = new Float32Array(n * 3), colA = new Float32Array(n * 3);
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3)); geo.setAttribute("color", new THREE.BufferAttribute(colA, 3));
  const tex = (() => { const cv = document.createElement("canvas"); cv.width = cv.height = 32; const g = cv.getContext("2d"); const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.4, "rgba(255,255,255,.6)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, 32, 32); return new THREE.CanvasTexture(cv); })();
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.55, map: tex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  pts.frustumCulled = false;
  const chunkGeo = new THREE.DodecahedronGeometry(0.6, 0);
  const chunks = new THREE.InstancedMesh(chunkGeo, new THREE.MeshStandardMaterial({ color: 0x4a4540, roughness: 0.9, emissive: new THREE.Color(0xff9a3a), emissiveIntensity: 0.0 }), nChunks);
  chunks.castShadow = true; chunks.frustumCulled = false;
  const base = samples.map(s => V()), M4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const hot = col(0xffb35a), ash = col(0x8f8a84);
  return {
    points: pts, chunks,
    /** capture(): world positions of the samples for the current pose (call after B.pose at the frozen death pose). */
    capture() { samples.forEach((s, i) => { s.m.updateWorldMatrix(true, false); base[i].copy(s.lp).applyMatrix4(s.m.matrixWorld); }); },
    set(t, t0, t1) {
      const on = t > t0 - 0.05; pts.visible = on; chunks.visible = on; if (!on) return;
      const dur = t1 - t0;
      for (let i = 0; i < n; i++) {
        const b = base[i], yN = clamp(b.y / 36), rel = t0 + ((1 - yN) * 0.75 + hash(i * 7.1) * 0.45) / 1.25 * dur * 0.92;
        const u = t - rel;
        if (u < 0) { pos[i * 3 + 1] = -999; continue; }
        const h1 = hash(i * 2.7), h2 = hash(i * 5.3), h3 = hash(i * 9.1);
        pos[i * 3] = b.x + (h1 - 0.5) * 3 * u + u * u * (2.5 + h2 * 3) + Math.sin(u * 3 + i) * 0.6 * u;
        pos[i * 3 + 1] = b.y + u * (1.5 + h2 * 4) + Math.sin(u * 2.3 + i * 0.7) * 0.4 * u;
        pos[i * 3 + 2] = b.z + (h3 - 0.5) * 3 * u + u * 1.5;
        const k = Math.exp(-u * 1.6), fade = clamp(1 - u / (1.6 + h3 * 1.4));
        const c = ash.clone().lerp(hot, k);
        colA.set([c.r * fade * (0.5 + k), c.g * fade * (0.5 + k), c.b * fade * (0.5 + k)], i * 3);
      }
      geo.attributes.position.needsUpdate = true; geo.attributes.color.needsUpdate = true;
      for (let i = 0; i < nChunks; i++) {
        const b = base[n + i], yN = clamp(b.y / 36), rel = t0 + ((1 - yN) * 0.75 + hash(i * 3.9) * 0.4) / 1.25 * dur * 0.92, u = t - rel;
        const s = u < 0 ? 0 : (0.4 + hash(i * 1.7) * 1.2) * clamp(1 - u / 2.2);
        const h1 = hash(i * 4.1) - 0.5, h3 = hash(i * 6.2) - 0.5, uu = Math.max(0, u);
        const p = V(b.x + h1 * 6 * uu, Math.max(0.3, b.y + 3 * uu - 9.8 * 0.5 * uu * uu), b.z + (h3 * 6 + 2) * uu);
        e.set(uu * 3 * h1, uu * 4 * h3, uu * 2); q.setFromEuler(e); M4.compose(p, q, V(s, s, s)); chunks.setMatrixAt(i, M4);
      }
      chunks.instanceMatrix.needsUpdate = true;
    },
  };
}

/* =====================================================================================================================
   7. HUD (DOM): boss plate and life bar, hero frame (portrait, level, stamina, XP), floating XP, title card, « VAINCU ».
   ===================================================================================================================== */
export const HUD_CSS = `
.b3 { position:absolute; font-family:Archivo, sans-serif; color:var(--tx); }
.b3-title { left:0; right:0; top:352px; text-align:center; }
.b3-title .k { font-weight:800; font-stretch:100%; font-size:14px; letter-spacing:.42em; color:var(--am); text-transform:uppercase; padding-left:.42em; }
.b3-title .n { font-weight:900; font-stretch:62%; font-size:48px; white-space:nowrap; line-height:.86; letter-spacing:.01em; text-transform:uppercase; margin-top:8px; color:#F1F3EF;
  text-shadow:0 0 26px rgba(244,187,84,.25), 0 2px 0 rgba(0,0,0,.6); }
.b3-title .rule { width:280px; height:1px; margin:12px auto 0; background:linear-gradient(90deg, rgba(244,187,84,0), rgba(244,187,84,.9), rgba(244,187,84,0)); }
.b3-boss { left:24px; width:420px; top:122px; }
.b3-boss .row { display:flex; align-items:baseline; justify-content:space-between; }
.b3-boss .nm { white-space:nowrap; font-weight:900; font-stretch:64%; font-size:25px; letter-spacing:.03em; text-transform:uppercase; text-shadow:0 2px 6px rgba(0,0,0,.8); }
.b3-boss .nm small { font-weight:800; font-stretch:100%; font-size:10px; letter-spacing:.3em; color:var(--am); margin-right:10px; vertical-align:4px; }
.b3-boss .pct { white-space:nowrap; font-weight:800; font-stretch:62%; font-size:22px; color:var(--am); font-variant-numeric:tabular-nums; text-shadow:0 2px 6px rgba(0,0,0,.8); }
.b3-bar { position:relative; height:14px; margin-top:5px; background:rgba(9,12,16,.78); border:1px solid rgba(244,187,84,.55); box-shadow:0 0 0 1px rgba(0,0,0,.6), 0 6px 18px rgba(0,0,0,.5); overflow:hidden;
  clip-path:polygon(8px 0, 100% 0, calc(100% - 8px) 100%, 0 100%); }
.b3-bar i { position:absolute; left:0; top:0; bottom:0; }
.b3-bar .lag { background:#fff4dc; }
.b3-bar .hp { background:linear-gradient(180deg, #ffd27e 0%, #F4BB54 45%, #b77a1e 100%); }
.b3-bar .ticks { inset:0; right:0; background:repeating-linear-gradient(90deg, rgba(0,0,0,0) 0 41px, rgba(9,12,16,.7) 41px 42px); }
.b3-sub { margin-top:6px; font-weight:700; font-size:11px; letter-spacing:.22em; color:rgba(241,243,239,.66); text-transform:uppercase; }
.b3-sub b { color:var(--am); font-weight:800; font-stretch:70%; font-size:15px; letter-spacing:.04em; }
.b3-hero { left:24px; top:648px; display:flex; gap:12px; align-items:center; }
.b3-hero .pt { width:66px; height:66px; position:relative; clip-path:polygon(25% 0,75% 0,100% 50%,75% 100%,25% 100%,0 50%); background:linear-gradient(160deg,#1f2a33,#0b0f13); }
.b3-hero .pt svg { position:absolute; inset:0; }
.b3-hero .lv { position:absolute; right:-4px; bottom:-2px; }
.b3-hero .info { display:flex; flex-direction:column; gap:5px; width:220px; }
.b3-hero .nm { font-weight:900; font-stretch:66%; font-size:24px; line-height:1; letter-spacing:.04em; text-shadow:0 2px 6px rgba(0,0,0,.8); }
.b3-hero .nm span { font-weight:800; font-stretch:70%; font-size:15px; color:var(--cy); margin-left:8px; letter-spacing:.06em; }
.b3-hero .lab { display:flex; justify-content:space-between; font-weight:750; font-size:10px; letter-spacing:.2em; color:rgba(241,243,239,.7); text-transform:uppercase; }
.b3-mini { height:7px; background:rgba(9,12,16,.8); border:1px solid rgba(241,243,239,.25); position:relative; overflow:hidden; clip-path:polygon(4px 0,100% 0,calc(100% - 4px) 100%,0 100%); }
.b3-mini i { position:absolute; left:0; top:0; bottom:0; }
.b3-mini.st i { background:var(--lime); }
.b3-mini.xp i { background:linear-gradient(90deg, var(--cy), var(--cy2)); box-shadow:0 0 10px var(--cy); }
.b3-xp { font-weight:900; font-stretch:62%; font-size:40px; color:var(--cy); letter-spacing:.01em; text-shadow:0 0 18px rgba(61,217,232,.55), 0 2px 0 rgba(0,0,0,.7); white-space:nowrap; }
.b3-xp small { font-size:22px; margin-left:3px; }
.b3-ko { left:0; right:0; top:300px; text-align:center; }
.b3-ko .k { font-weight:800; font-size:14px; letter-spacing:.5em; color:var(--am); padding-left:.5em; margin-bottom:10px; text-shadow:0 1px 6px rgba(0,0,0,.9); }
.b3-ko .n { font-weight:900; font-stretch:62%; font-size:76px; line-height:.9; letter-spacing:.04em; color:#fff6e4; -webkit-text-stroke:5px rgba(9,12,16,.85); paint-order:stroke fill; text-shadow:0 0 30px rgba(244,187,84,.45), 0 3px 12px rgba(0,0,0,.8); }
.cap.game .w { font-weight:850; font-stretch:76%; font-size:30px; -webkit-text-stroke:7px rgba(9,12,16,.92); paint-order:stroke fill; text-shadow:0 2px 10px rgba(0,0,0,.8); }
.cap.game .speaker { font-size:14px; letter-spacing:.28em; margin-bottom:4px; }
.cap.narr .w { font-weight:800; font-stretch:78%; font-size:30px; line-height:1.1; letter-spacing:.01em; -webkit-text-stroke:7px rgba(9,12,16,.92); paint-order:stroke fill; text-shadow:0 2px 10px rgba(0,0,0,.85); color:#F1F3EF; }
.cap.narr .w.on { color:#ffffff; }
.b3-phone { position:absolute; left:50%; top:118px; width:300px; height:650px; margin-left:-150px; border-radius:44px; background:#0b0e12; padding:11px;
  box-shadow:0 0 0 2px #2a333c, 0 0 0 3px #0a0d10, 0 40px 80px rgba(0,0,0,.6), 0 0 120px rgba(244,187,84,.18); }
.b3-phone .scr { width:100%; height:100%; border-radius:34px; overflow:hidden; position:relative; background:#0d1116; }
.b3-phone img { width:100%; display:block; position:absolute; left:0; top:13px; }
.b3-phone .sb { position:absolute; left:0; right:0; top:0; height:13px; background:#0d1116; z-index:2; font-size:8px; font-weight:600; color:#e9edef; padding:2px 0 0 20px; }
.b3-phone .cam { position:absolute; left:50%; top:4px; width:9px; height:9px; margin-left:-4.5px; border-radius:50%; background:#000; z-index:3; }
`;
export const HERO_SVG = `<svg viewBox="0 0 66 66"><defs><linearGradient id="hg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3DD9E8" stop-opacity=".35"/><stop offset="1" stop-color="#3DD9E8" stop-opacity="0"/></linearGradient></defs>
<rect width="66" height="66" fill="url(#hg)"/><circle cx="33" cy="25" r="10" fill="#0a0d10" stroke="#3DD9E8" stroke-width="1.2"/>
<path d="M14 62c2-13 10-19 19-19s17 6 19 19" fill="#0a0d10" stroke="#3DD9E8" stroke-width="1.2"/><path d="M24 52l9-4 9 4" fill="none" stroke="#3DD9E8" stroke-width="1.6"/></svg>`;

export { clamp, lerp, E, inv, ss, hash, noise1, V, P, col, THREE };
