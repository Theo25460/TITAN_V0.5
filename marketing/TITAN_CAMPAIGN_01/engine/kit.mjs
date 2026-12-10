// Shared toolkit of the five films: maths and easing, keyframes, DOM helpers, word-timed captions, the TITAN end card,
// the 3D phone that shows the real app captures, shock rings and analytic particle bursts.
// Everything here is a pure function of time: calling update(t) twice with the same t gives the same frame.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

/* ---------- maths ---------- */
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const inv = (a, b, x) => clamp((x - a) / (b - a));
export const ss = (a, b, x) => { const t = inv(a, b, x); return t * t * (3 - 2 * t); };
export const E = {
  lin: x => x, inQuad: x => x * x, inCub: x => x * x * x, outQuad: x => 1 - (1 - x) * (1 - x), outCub: x => 1 - (1 - x) ** 3,
  outQuint: x => 1 - (1 - x) ** 5, outExpo: x => (x >= 1 ? 1 : 1 - 2 ** (-10 * x)), inExpo: x => (x <= 0 ? 0 : 2 ** (10 * x - 10)),
  inOutCub: x => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2), inOutSine: x => -(Math.cos(Math.PI * x) - 1) / 2,
  inOutQuint: x => (x < 0.5 ? 16 * x ** 5 : 1 - (-2 * x + 2) ** 5 / 2), inOutExpo: x => (x <= 0 ? 0 : x >= 1 ? 1 : x < 0.5 ? 2 ** (20 * x - 10) / 2 : (2 - 2 ** (-20 * x + 10)) / 2),
  outBack: x => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * (x - 1) ** 3 + c1 * (x - 1) ** 2; },
  outBackS: x => { const c1 = 3.2, c3 = c1 + 1; return 1 + c3 * (x - 1) ** 3 + c1 * (x - 1) ** 2; },
  outElastic: x => (x <= 0 ? 0 : x >= 1 ? 1 : 2 ** (-10 * x) * Math.sin((x * 10 - 0.75) * (2 * Math.PI) / 3) + 1),
};
/** kf([[t, value|array, ease], …]) → f(t): piecewise eased keyframes (ease names from E, default inOutCub). */
export function kf(keys) {
  return t => {
    if (t <= keys[0][0]) return keys[0][1];
    for (let i = 1; i < keys.length; i++) {
      const [t1, v1, e] = keys[i];
      if (t <= t1) {
        const [t0, v0] = keys[i - 1];
        const u = (typeof e === "function" ? e : E[e || "inOutCub"])((t - t0) / (t1 - t0));
        return Array.isArray(v0) ? v0.map((a, j) => lerp(a, v1[j], u)) : lerp(v0, v1, u);
      }
    }
    return keys[keys.length - 1][1];
  };
}
export const hash = n => { const s = Math.sin(n * 12.9898 + 78.233) * 43758.5453; return s - Math.floor(s); };
export const noise1 = (x, s = 0) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return lerp(hash(i + s * 131.7), hash(i + 1 + s * 131.7), u) * 2 - 1; };
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** Spring-like overshoot settling to 1 after t0 (for pops, landings, squash). */
export const spring = (t, t0, f = 9, d = 7) => (t < t0 ? 0 : 1 - Math.exp(-(t - t0) * d) * Math.cos((t - t0) * f));
/** Camera shake: sum of decaying noise kicks at the given hit times. Returns [x, y, roll]. */
export function shake(t, hits, amp = 1) {
  let x = 0, y = 0, r = 0;
  for (const [t0, a = 1, dur = 0.45] of hits) {
    if (t < t0 || t > t0 + dur) continue;
    const k = a * amp * (1 - (t - t0) / dur) ** 2;
    x += noise1((t - t0) * 38, t0 * 3.1) * k; y += noise1((t - t0) * 41, t0 * 7.7) * k; r += noise1((t - t0) * 29, t0 * 5.3) * k * 0.5;
  }
  return [x, y, r];
}

/* ---------- palette (mobile/src/theme/tokens.ts) ---------- */
export const P = { bg: 0x090c10, bg1: 0x0d1116, bg2: 0x131920, cy: 0x3dd9e8, cy2: 0x8ceaf2, am: 0xf4bb54, tx: 0xf1f3ef, lime: 0xd7f25a };
export const col = hex => new THREE.Color(hex);

/* ---------- DOM ---------- */
export function el(tag, cls, parent, html) { const d = document.createElement(tag); if (cls) d.className = cls; if (html !== undefined) d.innerHTML = html; if (parent) parent.appendChild(d); return d; }
export const setO = (node, o) => { node.style.opacity = o <= 0.001 ? "0" : o.toFixed(3); node.style.visibility = o <= 0.001 ? "hidden" : "visible"; };
export const tr = (node, x, y, s = 1, extra = "") => { node.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${s.toFixed(3)}) ${extra}`; };
/** Project a world point to stage pixels (540×960). */
export function toScreen(p, camera) { const v = p.clone().project(camera); return { x: (v.x * 0.5 + 0.5) * 540, y: (-v.y * 0.5 + 0.5) * 960, behind: v.z > 1 }; }

/* ---------- the TITAN mark (js/app/icons.js titanMark: two chevrons, the second at half opacity) ---------- */
export const MARK_SVG = (color = "#3DD9E8", stroke = 3.2) => `<svg viewBox="0 0 32 32" aria-hidden="true"><path class="c1" d="m9 15.5 7-7 7 7" fill="none" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round"/><path class="c2" d="m9 23.5 7-7 7 7" fill="none" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round" opacity=".5"/></svg>`;

/* ---------- captions: word-timed subtitles from the ElevenLabs timestamps ---------- */
let manifestCache = null;
export async function loadVoices() { if (!manifestCache) manifestCache = await (await fetch("/_voices/manifest.json")).json(); return manifestCache; }
/**
 * captions(ui, voices, lines, opts)
 *   lines: [{ key, at, from?, to?, speaker?, y?, cls?, hi? }] — key of a take in _voices/manifest.json, placed at `at` seconds;
 *          from/to keep only the words whose start lies in [from, to) of that take (to cut one take into several lines).
 *   opts:  { y = 560, maxChars = 22, hold = 0.35, cls = "", hi } — y is the top of the caption block (CSS px).
 * Words appear one by one at their spoken time (small pop), the word being spoken takes the highlight colour, and a phrase
 * (split at punctuation, at a pause > 0.45 s or past maxChars) stays until the next one starts or `hold` after its last word.
 */
export function captions(ui, voices, lines, opts = {}) {
  const { y = 560, maxChars = 22, hold = 0.35, cls = "" } = opts;
  const phrases = [];
  for (const L of lines) {
    const take = voices[L.key]; if (!take) throw new Error("unknown voice take " + L.key);
    const words = take.words.filter(w => w.start >= (L.from ?? -1) && w.start < (L.to ?? 1e9) && w.text.trim() && !/^[?!.…]+$/.test(w.text));
    let cur = null;
    for (let i = 0; i < words.length; i++) {
      const w = words[i], t0 = L.at + w.start - (L.from ?? 0) * 0, start = L.at + w.start, end = L.at + w.end;
      const prev = words[i - 1];
      const brk = !cur || (prev && (/[.?!…]$/.test(prev.text) || w.start - prev.end > 0.45 || cur.chars + w.text.length > maxChars));
      if (brk) { cur = { words: [], chars: 0, speaker: L.speaker, y: L.y ?? y, cls: L.cls ?? cls, hi: L.hi ?? opts.hi }; phrases.push(cur); }
      // keep the trailing "?" / "!" glued to the word it follows
      const next = take.words[take.words.indexOf(w) + 1];
      const text = w.text + (next && /^[?!]+$/.test(next.text) ? " " + next.text : "");
      cur.words.push({ text, start, end }); cur.chars += text.length + 1;
      void t0;
    }
  }
  phrases.sort((a, b) => a.words[0].start - b.words[0].start);
  for (let i = 0; i < phrases.length; i++) {
    const p = phrases[i], last = p.words[p.words.length - 1];
    p.t0 = p.words[0].start - 0.06; p.t1 = Math.min(last.end + hold, phrases[i + 1] ? phrases[i + 1].words[0].start - 0.06 : 1e9);
    p.node = el("div", `cap ${p.cls}`, ui);
    p.node.style.top = p.y + "px";
    if (p.hi) p.node.style.setProperty("--cap-hi", p.hi);
    if (p.speaker) el("div", "speaker", p.node, p.speaker);
    p.ws = p.words.map(w => { const s = el("span", "w", p.node); s.textContent = w.text; return s; });
  }
  return {
    phrases,
    update(t, { hidden = false, dy = 0 } = {}) {
      for (const p of phrases) {
        const vis = !hidden && t >= p.t0 && t < p.t1;
        p.node.style.display = vis ? "flex" : "none";
        if (!vis) continue;
        p.node.style.transform = `translateY(${dy}px)`;
        p.words.forEach((w, i) => {
          const u = clamp((t - (w.start - 0.05)) / 0.12);
          const s = p.ws[i];
          s.style.opacity = u.toFixed(3);
          s.style.transform = `translateY(${((1 - E.outCub(u)) * 10).toFixed(1)}px) scale(${lerp(1.18, 1, E.outBack(u)).toFixed(3)})`;
          s.classList.toggle("on", t >= w.start - 0.03 && t < w.end + 0.08);
        });
      }
    },
  };
}

/* ---------- the TITAN end card (same lockup in the five films, staged per film) ---------- */
/**
 * endCard(ui, { tagline, cta = "titan-app.fr", ctaLead, legal, top = 250, accent = "#3DD9E8" })
 * update(t, t0, { out }) — t0: the instant the mark starts drawing. Mark (draw) → TITAN (slide) → tagline → CTA.
 */
export function endCard(ui, o = {}) {
  const top = o.top ?? 250;
  const root = el("div", "abs endcard", ui); root.style.cssText = `left:0;right:0;top:${top}px;display:flex;flex-direction:column;align-items:center;gap:18px;text-align:center;`;
  const brand = el("div", "brand", root, `${MARK_SVG(o.accent || "#3DD9E8")}<b>TITAN</b>`);
  const tag = el("div", "disp", root, o.tagline || ""); tag.style.cssText = `font-size:${o.tagSize || 46}px;max-width:470px;font-stretch:72%;line-height:.95;text-transform:${o.upper === false ? "none" : "uppercase"};`;
  const sub = el("div", "", root, o.sub || ""); sub.style.cssText = "font-size:19px;font-weight:600;color:var(--tx2);max-width:420px;";
  const cta = el("div", "cta", root, `${o.ctaLead ? `<small>${o.ctaLead}</small>` : ""}${o.cta || "titan-app.fr"}`);
  const legal = el("div", "legal", root, o.legal || ""); legal.style.marginTop = "6px";
  const paths = [...brand.querySelectorAll("path")];
  for (const p of paths) { p.style.strokeDasharray = "30"; }
  const word = brand.querySelector("b");
  return {
    root,
    update(t, t0, { out = 1e9, outDur = 0.35 } = {}) {
      const vis = t >= t0 - 0.01 && t < out + outDur;
      root.style.display = vis ? "flex" : "none"; if (!vis) return;
      const o_ = 1 - ss(out, out + outDur, t);
      root.style.opacity = o_.toFixed(3);
      paths.forEach((p, i) => { const u = E.outCub(inv(t0 + i * 0.09, t0 + 0.38 + i * 0.09, t)); p.style.strokeDashoffset = (30 * (1 - u)).toFixed(2); });
      const uw = E.outQuint(inv(t0 + 0.18, t0 + 0.62, t)); word.style.opacity = uw.toFixed(3); word.style.transform = `translateX(${((1 - uw) * -16).toFixed(1)}px)`; word.style.display = "inline-block";
      const ut = E.outCub(inv(t0 + 0.45, t0 + 0.85, t)); tag.style.opacity = ut.toFixed(3); tag.style.transform = `translateY(${((1 - ut) * 18).toFixed(1)}px) scale(${lerp(1.06, 1, ut).toFixed(3)})`;
      const us = E.outCub(inv(t0 + 0.7, t0 + 1.05, t)); sub.style.opacity = us.toFixed(3);
      const uc = E.outBack(inv(t0 + 0.85, t0 + 1.25, t)); cta.style.opacity = clamp(uc).toFixed(3); cta.style.transform = `scale(${lerp(0.86, 1, uc).toFixed(3)})`;
      legal.style.opacity = (0.9 * ss(t0 + 1.0, t0 + 1.4, t)).toFixed(3);
    },
  };
}

/* ---------- the phone: a rounded slab whose screen is a canvas showing the real app captures ---------- */
export async function makePhone(names, { w = 0.8, h = 1.66, color = 0x1b2229 } = {}) {
  const group = new THREE.Group();
  const body = new THREE.Mesh(new RoundedBoxGeometry(w, h, 0.085, 6, 0.1), new THREE.MeshStandardMaterial({ color, roughness: 0.25, metalness: 0.9 }));
  body.castShadow = true; group.add(body);
  const bezel = new THREE.Mesh(new RoundedBoxGeometry(w - 0.03, h - 0.03, 0.02, 4, 0.085), new THREE.MeshStandardMaterial({ color: 0x020304, roughness: 0.15, metalness: 0.2 })); bezel.position.z = 0.036; group.add(bezel);
  const cv = document.createElement("canvas"); cv.width = 780; cv.height = 1688; const cx = cv.getContext("2d");
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const sw = w - 0.08, sh = h * 0.9386;
  const g = new RoundedBoxGeometry(sw, sh, 0.002, 4, 0.07);
  { const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / sw + 0.5, p.getY(i) / sh + 0.5); }
  const screenMat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, transparent: true });
  const screen = new THREE.Mesh(g, screenMat); screen.position.z = 0.047; group.add(screen);
  const hole = new THREE.Mesh(new THREE.CircleGeometry(0.0135, 20), new THREE.MeshBasicMaterial({ color: 0x000000 })); hole.position.set(0, sh / 2 - 0.021, 0.0505); group.add(hole);
  for (const [x, y, hh] of [[w / 2 + 0.005, 0.38, 0.16], [-w / 2 - 0.005, 0.42, 0.11], [-w / 2 - 0.005, 0.25, 0.11]]) { const b = new THREE.Mesh(new RoundedBoxGeometry(0.014, hh, 0.03, 2, 0.006), body.material); b.position.set(x, y, 0); group.add(b); }
  const imgs = {};
  await Promise.all(names.map(n => new Promise((res, rej) => { const im = new Image(); im.onload = () => { imgs[n] = im; res(); }; im.onerror = rej; im.src = `/assets/screens/${n}.webp`; })));
  let lastKey = "";
  /** draw(a, b?, mix?, { dx, brightness, time }) — screen a, optionally sliding to b (mix 0..1, horizontal swipe). */
  function draw(a, b = null, mix = 0, { brightness = 1, time = "18:42", scrollA = 0, overlay = null } = {}) {
    const key = [a, b, mix.toFixed(3), brightness.toFixed(2), time, scrollA, overlay ? overlay.key : ""].join("|");
    if (key === lastKey) return; lastKey = key;
    cx.fillStyle = "#0d1116"; cx.fillRect(0, 0, 780, 1688);
    const bar = 34; // Android status bar above the app (the captures start at the app's own top bar)
    const put = (n, x) => { const im = imgs[n]; if (!im) return; cx.drawImage(im, 0, scrollA * 3, im.width, im.height - scrollA * 3, x, bar, 780, (780 / im.width) * (im.height - scrollA * 3)); };
    put(a, -mix * 780); if (b) put(b, (1 - mix) * 780);
    cx.fillStyle = "#0d1116"; cx.fillRect(0, 0, 780, bar);
    cx.fillStyle = "#e9edef"; cx.font = "600 21px Archivo, sans-serif"; cx.textBaseline = "middle"; cx.fillText(time, 30, bar / 2 + 1);
    cx.fillRect(712, 11, 34, 14); cx.fillRect(747, 15, 3, 6); cx.fillStyle = "#0d1116"; cx.fillRect(714, 13, 10, 10);
    if (overlay) overlay.draw(cx);
    if (brightness < 1) { cx.fillStyle = `rgba(0,0,0,${(1 - brightness).toFixed(3)})`; cx.fillRect(0, 0, 780, 1688); }
    tex.needsUpdate = true;
  }
  return { group, body, screen, screenMat, draw, imgs, canvas: cv, ctx: cx, tex };
}

/* ---------- a soft shock ring on the ground (additive) ---------- */
export function shockRing(color = P.cy) {
  const m = new THREE.Mesh(new THREE.RingGeometry(0.5, 1, 96, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uR: { value: 0 }, uO: { value: 0 }, uC: { value: col(color) }, uW: { value: 0.05 } },
    vertexShader: `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform float uR, uO, uW; uniform vec3 uC; varying vec3 vP; void main(){ float d = abs(length(vP.xy) - uR); float a = exp(-d*d/(uW*uW)) * uO; gl_FragColor = vec4(uC*a*2.2, a); }` }));
  m.geometry = new THREE.PlaneGeometry(2, 2); m.rotation.x = -Math.PI / 2; m.frustumCulled = false;
  return {
    mesh: m,
    /** set(t, t0, dur, rMax, width) */
    set(t, t0, dur = 0.8, rMax = 3, w = 0.06) {
      const u = (t - t0) / dur; const on = u >= 0 && u <= 1;
      m.visible = on; if (!on) return;
      m.scale.setScalar(rMax * 1.1); m.material.uniforms.uR.value = E.outCub(u) / 1.1; m.material.uniforms.uO.value = (1 - u) ** 1.5; m.material.uniforms.uW.value = w / rMax;
    },
  };
}

/* ---------- analytic particle bursts (positions are a closed-form function of time: deterministic, no state) ---------- */
export function burst(n, { size = 0.06, colors = [P.cy, P.cy2], additive = true, seed = 1, texture = "dot" } = {}) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(n * 3), colA = new Float32Array(n * 3), rnd = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const c = col(colors[i % colors.length]); colA.set([c.r, c.g, c.b], i * 3);
    rnd.set([hash(i * 1.37 + seed), hash(i * 2.11 + seed * 3.7), hash(i * 3.73 + seed * 5.1), hash(i * 4.19 + seed * 7.3)], i * 4);
  }
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3)); geo.setAttribute("color", new THREE.BufferAttribute(colA, 3));
  const cv = document.createElement("canvas"); cv.width = cv.height = 64; const g = cv.getContext("2d");
  if (texture === "square") { g.fillStyle = "#fff"; g.fillRect(8, 8, 48, 48); } else { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.35, "rgba(255,255,255,.8)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); }
  const mat = new THREE.PointsMaterial({ size, map: new THREE.CanvasTexture(cv), vertexColors: true, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, sizeAttenuation: true });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false;
  return {
    points: pts, rnd,
    /**
     * set(t, t0, { origin, speed = 3, up = 2, gravity = 6, life = 1.2, spread = 1, drag = 1.2, dir })
     * Each particle: v = random direction (biased up) × speed, x(t) = o + v·(1-e^{-k t})/k - ½g t².
     */
    set(t, t0, o = {}) {
      const { origin = V(), speed = 3, up = 2, gravity = 6, life = 1.2, spread = 1, drag = 1.2, opacity = 1 } = o;
      const u = t - t0; pts.visible = u >= 0 && u < life; if (!pts.visible) return;
      const k = drag, f = (1 - Math.exp(-k * u)) / k;
      for (let i = 0; i < n; i++) {
        const a = rnd[i * 4] * Math.PI * 2, b = (rnd[i * 4 + 1] * 2 - 1) * spread, s = speed * (0.35 + 0.65 * rnd[i * 4 + 2]);
        const dx = Math.cos(a) * Math.sqrt(1 - b * b * 0.5), dz = Math.sin(a) * Math.sqrt(1 - b * b * 0.5);
        pos[i * 3] = origin.x + dx * s * f; pos[i * 3 + 1] = origin.y + (up * (0.4 + rnd[i * 4 + 3]) + b) * f * s * 0.5 - 0.5 * gravity * u * u; pos[i * 3 + 2] = origin.z + dz * s * f;
      }
      geo.attributes.position.needsUpdate = true;
      mat.opacity = opacity * (1 - (u / life) ** 2);
    },
  };
}

export { THREE, RoundedBoxGeometry };
