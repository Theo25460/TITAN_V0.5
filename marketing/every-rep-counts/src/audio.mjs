// Original sound design for EVERY REP COUNTS, synthesised sample by sample (no recording, no sample, no cloned voice).
// Every event is placed from timeline.json, with the same formulas as the picture (gear forging, level ticks, foot strikes),
// so changing the three accents re-times picture and sound together.
//   node src/audio.mjs  → out/audio/{full,sfx_only,music,huss,sfx}.wav, mastered to −14 LUFS / −1 dBTP (ffmpeg loudnorm)
import { writeFileSync, mkdirSync, readFileSync } from "node:fs";
import { execFileSync, spawnSync } from "node:child_process";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const TL = JSON.parse(readFileSync(join(ROOT, "timeline.json"), "utf8"));
const OUT = join(ROOT, "out/audio"); mkdirSync(OUT, { recursive: true });
const SR = 48000, DUR = TL.duration, N = Math.ceil(SR * DUR);
const [H1, H2, H3] = TL.huss, REV = TL.reveal, SIG = TL.signature, LOGO = TL.logo, FIN = TL.finalHit;
const BEAT = 60 / TL.bpm, E8 = BEAT / 2;
const RUN0 = 5.15;

/* ---------- buses ---------- */
const bus = () => [new Float32Array(N), new Float32Array(N)];
const B = { music: bus(), huss: bus(), sfx: bus(), verbSend: bus() };
let seed = 12345;
const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 2147483648 - 1; };
let seed2 = 777; // a second, independent stream for musical choices (phases, partials), so the noise stream stays put
const rnd01 = () => { seed2 = (Math.imul(seed2, 22695477) + 1) >>> 0; return seed2 / 4294967296; };
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const TAU = Math.PI * 2;
function add(b, t0, len, fn, { gain = 1, pan = 0, send = 0 } = {}) {
  const i0 = Math.max(0, Math.round(t0 * SR)), n = Math.min(N - i0, Math.round(len * SR));
  const gl = gain * Math.cos((pan + 1) * Math.PI / 4), gr = gain * Math.sin((pan + 1) * Math.PI / 4);
  for (let i = 0; i < n; i++) {
    const v = fn(i / SR, i); if (!v) continue;
    const L = Array.isArray(v) ? v[0] : v, R = Array.isArray(v) ? v[1] : v;
    b[0][i0 + i] += L * gl; b[1][i0 + i] += R * gr;
    if (send) { B.verbSend[0][i0 + i] += L * gl * send; B.verbSend[1][i0 + i] += R * gr * send; }
  }
}
/* RBJ biquad, coefficients refreshable per sample block */
function biquad(type, f, q = 0.707, db = 0) {
  const s = { x1: 0, x2: 0, y1: 0, y2: 0 };
  s.set = (f, q2 = q) => {
    const w = TAU * clamp(f, 10, SR * 0.45) / SR, c = Math.cos(w), al = Math.sin(w) / (2 * q2), A = 10 ** (db / 40);
    let b0, b1, b2, a0, a1, a2;
    if (type === "lp") { b0 = (1 - c) / 2; b1 = 1 - c; b2 = b0; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
    else if (type === "hp") { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = b0; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
    else if (type === "bp") { b0 = al; b1 = 0; b2 = -al; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
    else { b0 = 1 + al * A; b1 = -2 * c; b2 = 1 - al * A; a0 = 1 + al / A; a1 = -2 * c; a2 = 1 - al / A; }
    Object.assign(s, { b0: b0 / a0, b1: b1 / a0, b2: b2 / a0, a1: a1 / a0, a2: a2 / a0 });
  };
  s.run = x => { const y = s.b0 * x + s.b1 * s.x1 + s.b2 * s.x2 - s.a1 * s.y1 - s.a2 * s.y2; s.x2 = s.x1; s.x1 = x; s.y2 = s.y1; s.y1 = y; return y; };
  s.set(f); return s;
}
const env = (t, a, d) => (t < a ? t / a : Math.exp(-(t - a) / d));

/* ---------- instruments ---------- */
function kick(t0, g = 1, b = B.music) {
  let ph = 0;
  add(b, t0, 0.9, t => { const f = 44 + 120 * Math.exp(-t * 32); ph += TAU * f / SR; return Math.tanh(Math.sin(ph) * 1.6 * Math.exp(-t * 4.2)) * 0.9 + (t < 0.004 ? rnd() * 0.5 * (1 - t / 0.004) : 0); }, { gain: g });
}
function sub808(t0, len, f, g = 0.6) {
  let ph = 0;
  add(B.music, t0, len + 0.2, t => { ph += TAU * f * (1 + 0.04 * Math.exp(-t * 20)) / SR; const a = Math.min(1, t / 0.005) * (t < len ? Math.exp(-t * 0.6) : Math.exp(-len * 0.6) * Math.exp(-(t - len) * 25)); return Math.tanh(Math.sin(ph) * 2.2) * a * 0.55; }, { gain: g });
}
function snare(t0, g = 0.5, pan = 0) {
  const bp = biquad("bp", 1900, 0.8), hp = biquad("hp", 600);
  let ph = 0;
  add(B.music, t0, 0.45, t => { ph += TAU * 185 / SR; return bp.run(hp.run(rnd())) * 2.4 * Math.exp(-t * 14) + Math.sin(ph) * 0.5 * Math.exp(-t * 28); }, { gain: g, pan, send: 0.25 });
}
function hat(t0, g = 0.12, open = false, pan = 0.25) {
  const hp = biquad("hp", 7800, 0.9);
  add(B.music, t0, open ? 0.3 : 0.08, t => hp.run(rnd()) * Math.exp(-t * (open ? 12 : 60)), { gain: g, pan });
}
function clap(t0, g = 0.7, b = B.sfx) {
  const bp = biquad("bp", 1300, 1.1);
  add(b, t0, 0.5, t => { const burst = [0, 0.011, 0.022].reduce((a, o) => a + (t >= o ? Math.exp(-(t - o) * 160) : 0), 0) + (t >= 0.03 ? Math.exp(-(t - 0.03) * 22) * 0.6 : 0); return bp.run(rnd()) * burst * 3; }, { gain: g, send: 0.35 });
}
function boom(t0, g = 1, f0 = 90, f1 = 32, len = 1.6) {
  let ph = 0; const lp = biquad("lp", 180);
  add(B.sfx, t0, len, t => { const f = f1 + (f0 - f1) * Math.exp(-t * 5); ph += TAU * f / SR; return Math.tanh(Math.sin(ph) * 1.8) * Math.exp(-t * 2.2) * 0.9 + lp.run(rnd()) * 0.8 * Math.exp(-t * 3); }, { gain: g, send: 0.15 });
}
function clang(t0, f0 = 170, g = 0.4, pan = 0, decay = 1.2) { // a struck steel plate
  const parts = [1, 1.59, 2.14, 2.3, 2.65, 2.92, 3.16, 3.5, 4.1, 5.2].map((r, i) => ({ f: f0 * r * (1 + rnd() * 0.004), a: 1 / (1 + i * 0.55), d: decay / (1 + i * 0.35), p: rnd01() * TAU }));
  add(B.sfx, t0, decay * 1.6, t => parts.reduce((s, q) => s + Math.sin(TAU * q.f * t + q.p) * q.a * Math.exp(-t / q.d), 0) * 0.35 * Math.min(1, t * 2000), { gain: g, pan, send: 0.45 });
}
function whoosh(t0, len, f0, f1, g = 0.5, pan0 = -0.6, pan1 = 0.6, b = B.sfx) {
  const bp = biquad("bp", f0, 1.4); let k = 0;
  add(b, t0, len, t => { const u = t / len; if (k++ % 32 === 0) bp.set(f0 * (f1 / f0) ** u, 1.4); const a = Math.sin(Math.PI * u) ** 2; const p = pan0 + (pan1 - pan0) * u; const v = bp.run(rnd()) * a * 2.2; return [v * (1 - p) * 0.7, v * (1 + p) * 0.7]; }, { gain: g, send: 0.2 });
}
function riser(t0, t1, g = 0.35, b = B.sfx) {
  g *= 0.8; const len = t1 - t0, hp = biquad("hp", 200, 0.7); let ph = 0, k = 0;
  add(b, t0, len, t => { const u = t / len; if (k++ % 32 === 0) hp.set(200 + 5000 * u * u); ph += TAU * (110 + 660 * u * u) / SR; const saw = 2 * ((ph / TAU) % 1) - 1; return (hp.run(rnd()) * 0.8 + saw * 0.12 * u) * u ** 2.2; }, { gain: g, send: 0.3 });
}
function bell(t0, f, g = 0.25, pan = 0, len = 1.1, b = B.sfx) { // FM bell — XP and level
  add(b, t0, len, t => { const idx = 2.2 * Math.exp(-t * 7); return Math.sin(TAU * f * t + idx * Math.sin(TAU * f * 3.5 * t)) * Math.exp(-t * 3.2) * Math.min(1, t * 800); }, { gain: g, pan, send: 0.4 });
}
function tick(t0, g = 0.08, f = 2400, pan = 0, b = B.sfx) { add(b, t0, 0.03, t => Math.sin(TAU * f * t) * Math.exp(-t * 180), { gain: g, pan }); }
function thud(t0, g = 0.4, b = B.sfx) { let ph = 0; add(b, t0, 0.25, t => { ph += TAU * (60 + 70 * Math.exp(-t * 40)) / SR; return Math.sin(ph) * Math.exp(-t * 16); }, { gain: g }); }
function footstep(t0, g = 0.35) {
  thud(t0, g * 0.8); const bp = biquad("bp", 2600, 0.7);
  add(B.sfx, t0, 0.09, t => bp.run(rnd()) * Math.exp(-t * 55) * 1.5, { gain: g * 0.6, pan: rnd() * 0.2 });
}
function shimmer(t0, len, g = 0.12, b = B.sfx) { // forge sparkle: a cloud of short high partials
  for (let i = 0; i < 26; i++) { const tt = t0 + rnd01() * len, f = 2800 + rnd01() * 5200; add(b, tt, 0.25, t => Math.sin(TAU * f * t) * Math.exp(-t * 22), { gain: g * (0.4 + rnd01() * 0.6), pan: rnd() * 0.8, send: 0.5 }); }
}
function pad(t0, len, freqs, g = 0.12, cutoff = 900) {
  const lpL = biquad("lp", cutoff, 0.8), lpR = biquad("lp", cutoff, 0.8);
  const osc = freqs.flatMap(f => [f * 0.997, f * 1.003, f * 1.0015]).map(f => ({ f, p: rnd01() }));
  add(B.music, t0, len, t => { let l = 0, r = 0; osc.forEach((o, i) => { const ph = (o.p + o.f * t) % 1, v = 2 * ph - 1; if (i % 2) l += v; else r += v; }); const a = Math.min(1, t / 0.8) * Math.min(1, (len - t) / 0.6); return [lpL.run(l) * a * 0.18, lpR.run(r) * a * 0.18]; }, { gain: g, send: 0.3 });
}
function stab(t0, freqs, g = 0.35) { // the level-up chord: bright detuned saws, filter opening then closing
  const lpL = biquad("lp", 800, 1.2), lpR = biquad("lp", 800, 1.2); let k = 0;
  const osc = freqs.flatMap(f => [f * 0.994, f * 1.006, f]).map(f => ({ f, p: rnd01() }));
  add(B.music, t0, 1.6, t => { if (k++ % 32 === 0) { const c = 600 + 5200 * Math.exp(-t * 3.5); lpL.set(c, 1.2); lpR.set(c, 1.2); } let l = 0, r = 0; osc.forEach((o, i) => { const v = 2 * ((o.p + o.f * t) % 1) - 1; if (i % 2) l += v; else r += v; }); const a = Math.min(1, t / 0.004) * Math.exp(-t * 1.6); return [lpL.run(l) * a * 0.22, lpR.run(r) * a * 0.22]; }, { gain: g, send: 0.45 });
}
function pluck(t0, f, g = 0.12, pan = 0) { const lp = biquad("lp", 3000, 0.9); add(B.music, t0, 0.6, t => { const v = 2 * ((f * t) % 1) - 1; if ((t * SR) % 32 < 1) lp.set(400 + 3000 * Math.exp(-t * 14)); return lp.run(v) * Math.exp(-t * 6) * Math.min(1, t * 900); }, { gain: g, pan, send: 0.35 }); }

/* « HUSS »: an original effort exhale built from formants — breath (h), a short voiced vowel (ʊ) and a sibilant (s) */
function huss(t0, f0 = 104, g = 1, pan = 0) {
  const bands = [[340, 6, 1.0], [880, 8, 0.55], [2350, 10, 0.25], [3300, 12, 0.12]].map(([f, q, a]) => ({ fl: biquad("bp", f, q), a }));
  const breath = biquad("bp", 1500, 0.9), sHp = biquad("hp", 4600, 0.7), sBp = biquad("bp", 7200, 1.2);
  let ph = 0;
  add(B.huss, t0, 0.62, t => {
    // h: 0–0.05 s breath; ʊ: 0.03–0.2 s voiced; s: 0.14–0.5 s hiss
    const hA = t < 0.05 ? Math.min(1, t / 0.01) : Math.exp(-(t - 0.05) * 40);
    const vA = t < 0.03 ? 0 : t < 0.06 ? (t - 0.03) / 0.03 : Math.exp(-(t - 0.06) * 13);
    const sA = t < 0.13 ? 0 : t < 0.17 ? (t - 0.13) / 0.04 : Math.exp(-(t - 0.17) * 9.5);
    const f = f0 * (1.08 - 0.14 * Math.min(1, t / 0.2)) * (1 + 0.012 * Math.sin(TAU * 7 * t));
    ph += f / SR; if (ph > 1) ph -= 1;
    const glottal = (ph < 0.4 ? Math.sin(Math.PI * ph / 0.4) : 0) * 2 - 0.5 + rnd() * 0.35; // pulse + breathiness
    let vowel = 0; for (const b of bands) vowel += b.fl.run(glottal) * b.a;
    const h = breath.run(rnd()) * hA * 0.9;
    const s = sBp.run(sHp.run(rnd())) * sA * 1.35;
    return Math.tanh((vowel * vA * 2.4 + h + s) * 1.6) * 0.8;
  }, { gain: g, pan, send: 0.22 });
  // the chest behind the voice
  let p2 = 0; add(B.huss, t0 + 0.02, 0.25, t => { p2 += TAU * (f0 * 0.5) / SR; return Math.sin(p2) * Math.exp(-t * 18) * 0.35; }, { gain: g });
}

/* ---------- the score ---------- */
// music: 80 BPM, one bar = 3 s, so the downbeats fall on the three accents
const E1 = 41.2, G1 = 49.0, D2 = 73.42, B1 = 61.74, E2 = 82.41;
pad(0, 3.05, [E2, 123.47, 164.81], 0.55, 700);
kick(0.0, 0.55); kick(1.5, 0.45); kick(2.25, 0.35);
for (let k = 0; k < 4; k++) hat(1.5 + k * E8, 0.05);
riser(2.1, H1 - 0.04, 0.32);
// bar 1 & 2: half-time groove
function groove(t0, bars, dense) {
  for (let b = 0; b < bars; b++) {
    const s = t0 + b * 3;
    kick(s, 0.85); kick(s + BEAT * 1.5, 0.55); kick(s + BEAT * 2.75, dense ? 0.5 : 0);
    snare(s + BEAT * 2, 0.5);
    for (let k = 0; k < 8; k++) hat(s + k * E8, k % 2 ? 0.05 : 0.08);
    if (dense) for (let k = 0; k < 4; k++) hat(s + BEAT * 3 + k * E8 / 2, 0.045, false, -0.25);
    hat(s + BEAT * 3.5, 0.06, true);
  }
}
groove(H1, 1, false); sub808(H1, 1.4, E1, 0.75); sub808(H1 + BEAT * 2, 0.9, G1, 0.6);
groove(H2, 1, true); sub808(H2, 1.3, E1, 0.8); sub808(H2 + BEAT * 2, 0.6, D2 / 2, 0.6); sub808(H2 + BEAT * 3, 0.6, B1 / 2 * 2, 0.5);
groove(H3, 1, true); sub808(H3, 1.5, E1, 0.85); sub808(H3 + BEAT * 2, 1.2, G1, 0.65);
pad(H1, 3, [E2, 123.47], 0.25, 500); pad(H2, 3, [E2, 123.47, 146.83], 0.28, 650); pad(H3, 3, [E2, 164.81, 246.94], 0.32, 900);
stab(H3, [164.81, 207.65, 246.94, 329.63], 0.38);
riser(H3 + 2.15, REV - 0.05, 0.36);
// breakdown under the reveal: pad + soft plucks in E, the screen's own pulse
pad(REV, 4.2, [E2, 123.47, 185.0, 246.94], 0.5, 1100);
kick(REV, 0.6); sub808(REV, 2.4, E1, 0.55);
[329.63, 493.88, 369.99, 493.88, 415.3, 493.88, 369.99, 554.37].forEach((f, i) => pluck(REV + 0.75 + i * E8, f, 0.06, i % 2 ? 0.3 : -0.3));
[329.63, 493.88, 440, 493.88, 415.3, 554.37, 493.88, 659.25].forEach((f, i) => pluck(REV + 3.75 + i * E8 * 0.5, f, 0.045 + i * 0.004, i % 2 ? 0.3 : -0.3));
riser(15.0, SIG - 0.55, 0.3);
for (let k = 0; k < 8; k++) snare(15.75 + k * E8 / 2 * (1 - k * 0.05), 0.1 + k * 0.03, k % 2 ? 0.2 : -0.2);
// signature
kick(SIG, 0.9); sub808(SIG, 0.7, E1, 0.8); pad(SIG, DUR - SIG, [E2, 123.47, 164.81, 246.94], 0.55, 1300);
kick(LOGO, 0.95); sub808(LOGO, 0.36, E1, 0.8);
[1, 2, 3].forEach(i => { kick(LOGO + E8 * i, 0.85); sub808(LOGO + E8 * i, 0.3, [E1, G1, E1 * 1.5][i - 1], 0.7); snare(LOGO + E8 * i, 0.32); });
for (let k = 0; k < 8; k++) hat(LOGO + E8 * 4 + k * E8 / 2, 0.06);
kick(FIN, 1.0); sub808(FIN, 0.45, E1, 0.85);

// HUSS × 3, climbing — and the echo of three on the signature words
huss(H1 - 0.03, 100, 1.0, -0.05); huss(H2 - 0.03, 108, 1.05, 0.05); huss(H3 - 0.03, 116, 1.15, 0);

// sfx — the gym
{ // the light snaps on, the tube hums
  const bp = biquad("bp", 3200, 2); add(B.sfx, 0, 0.05, t => bp.run(rnd()) * Math.exp(-t * 120) * 3, { gain: 0.35 });
  add(B.sfx, 0, RUN0 + 0.6, t => (Math.sin(TAU * 100 * t) * 0.6 + Math.sin(TAU * 200 * t) * 0.25 + Math.sin(TAU * 300 * t) * 0.1) * 0.03 * Math.min(1, t * 20) * (t > RUN0 ? Math.max(0, 1 - (t - RUN0) / 0.6) : 1), { gain: 1 });
}
clap(0.15, 0.85); whoosh(0.13, 0.9, 900, 300, 0.12, 0, 0);
[0.08, 0.155, 0.23, 0.305, 0.38, 0.455, 0.53, 0.605].forEach((t, i) => tick(t, 0.035, 1800 + i * 90, -0.2 + i * 0.05)); // hook words land
// setup: chalked hands on the bar, plates shift
clang(1.75, 2300, 0.05, 0.3, 0.4); thud(1.82, 0.18); clang(2.72, 180, 0.12, 0, 0.6);
// H1 — the pull
boom(H1, 0.95); clang(H1 + 0.01, 168, 0.55, -0.35, 1.4); clang(H1 + 0.02, 176, 0.5, 0.35, 1.3); whoosh(H1, 0.6, 200, 1800, 0.35, 0, 0);
bell(H1 + 0.05, 659.25, 0.16, 0.2); bell(H1 + 0.14, 987.77, 0.13, 0.25);
// level ticks while the counter climbs (same curve as the HUD)
function levelTicks(t0, t1, l0, l1) { const ease = x => 1 - (1 - x) ** 3; for (let l = Math.ceil(l0); l < l1; l++) { const u = (l - l0) / (l1 - l0); let x = 0.5; for (let k = 0; k < 30; k++) x -= (ease(x) - u) / Math.max(0.01, 3 * (1 - x) ** 2); tick(t0 + x * (t1 - t0), 0.06, 1400 + l * 70, 0.3); } }
levelTicks(H1, H1 + 0.9, 1.2, 5.42); levelTicks(H2, H2 + 0.9, 5.45, 9.55); levelTicks(H3, H3 + 0.7, 9.6, 14.32);
// the bar turns to light, the gear locks on
riser(H1 + 0.6, H1 + 0.95, 0.12); shimmer(H1 + 0.7, 0.75, 0.1);
[0, 0.06, 0.12].forEach((d, i) => { clang(H1 + 0.95 + d + 0.12, 2100 + i * 230, 0.09, [-0.4, 0.4, 0.1][i], 0.35); thud(H1 + 0.95 + d + 0.12, 0.12); });
// sprint start and the floor wipe
whoosh(RUN0 - 0.1, 0.7, 400, 2600, 0.4, -0.5, 0.5); riser(RUN0 + 0.2, H2 - 0.03, 0.22);
const strike = k => H2 + k / (2 * 1.62);
for (let k = -2; k <= 7; k++) { const t = strike(k); if (t > RUN0 + 0.25 && t < H3 - 0.62) footstep(t, k === 0 ? 0 : 0.3); }
// H2 — the strike on the GPS line
boom(H2, 0.85, 110, 36); whoosh(H2, 0.5, 2500, 400, 0.3, 0.4, -0.4); shimmer(H2, 0.4, 0.12);
bell(H2 + 0.05, 739.99, 0.15, -0.2); bell(H2 + 0.13, 1108.73, 0.12, -0.25);
{ let ph = 0; add(B.sfx, H2, 1.2, t => { ph += TAU * (1320 + 300 * Math.exp(-t * 3)) / SR; return Math.sin(ph) * Math.exp(-t * 2.5) * 0.12; }, { send: 0.6 }); } // GPS ping
// wind with speed
{ const lp = biquad("lp", 600, 0.6); let k = 0; add(B.sfx, RUN0, REV - RUN0, t => { const tt = RUN0 + t; const sp = tt < H3 - 0.5 ? 0.45 * Math.min(1, (tt - RUN0) / 0.8) : 1; if (k++ % 64 === 0) lp.set(400 + 1600 * sp); return lp.run(rnd()) * sp * 0.5 * (1 - Math.max(0, (tt - (REV - 0.3)) / 0.3)); }, { gain: 0.24 }); }
// the leap and the bike being built
whoosh(H3 - 0.64, 0.6, 500, 3000, 0.32, -0.3, 0.3);
for (let i = 0; i < 9; i++) { const t = H3 - 0.58 + i * 0.05; clang(t, 1500 + i * 180, 0.045, (i % 2 ? 0.5 : -0.5), 0.18); }
riser(H3 - 0.55, H3 - 0.03, 0.2);
// H3 — LEVEL UP
boom(H3, 1.1, 120, 30, 2.2); whoosh(H3, 1.1, 3000, 300, 0.35, -0.7, 0.7); shimmer(H3, 0.9, 0.16);
[329.63, 415.3, 493.88, 659.25, 830.61].forEach((f, i) => bell(H3 + 0.25 + i * 0.07, f * 2, 0.14, -0.4 + i * 0.2, 1.4));
// the ride: freewheel and drivetrain
{ const bp = biquad("bp", 900, 2.5); add(B.sfx, H3, REV - H3 - 0.1, t => bp.run(rnd()) * (0.6 + 0.4 * Math.sin(TAU * 1.9 * 2 * t)) * 0.35 * Math.min(1, t * 4), { gain: 0.5 }); }
// into the particles, then the reveal
whoosh(REV - 0.9, 0.95, 300, 6000, 0.45, -0.2, 0.2); boom(REV - 0.02, 0.5, 70, 30, 1.6);
[0, 1, 2].forEach(k => { bell(REV + 0.95 + k * 0.16, [987.77, 1174.66, 1318.51][k], 0.1, -0.3 + k * 0.3, 0.8); }); // XP of the three sports reaches the app
[REV + 0.2 + 1.3 * 0.78, REV + 0.2 + 2.6 * 0.78].forEach(t => whoosh(t, 0.3, 1200, 3500, 0.09, 0.6, -0.6)); // screen swipes
thud(REV + 1.35, 0.25); tick(REV + 1.35, 0.05, 1600); thud(REV + 2.05, 0.25); tick(REV + 2.05, 0.05, 1900);
// summit
whoosh(SIG - 0.5, 0.55, 300, 4000, 0.4, 0, 0); boom(SIG, 0.9, 100, 32, 2); clang(SIG, 98, 0.35, 0, 2.6); shimmer(SIG, 0.8, 0.1);
// the mark, the three words, the call
boom(LOGO, 0.75, 80, 30, 1.8); clang(LOGO, 130.81, 0.3, 0, 2.4); bell(LOGO + 0.05, 1318.51, 0.08, 0, 1.6);
[1, 2, 3].forEach(i => { thud(LOGO + E8 * i, 0.5); clang(LOGO + E8 * i, 150 + i * 12, 0.18, [-0.3, 0.3, 0][i - 1], 0.6); });
tick(LOGO + E8 * 4 + 0.05, 0.06, 1500); tick(LOGO + E8 * 4 + 0.35, 0.07, 2200);
// final hit and resonance (decays before 20 s so the loop restarts clean)
boom(FIN, 1.0, 95, 30, 0.48); clang(FIN, 82.41, 0.4, 0, 0.45); shimmer(FIN, 0.3, 0.1);

/* ---------- reverb (Freeverb-style), master, write ---------- */
function reverb(inp, room = 0.84, damp = 0.35, wet = 0.32) {
  const combs = [1557, 1617, 1491, 1422, 1277, 1356, 1188, 1116], aps = [556, 441, 341, 225];
  const out = bus();
  for (let ch = 0; ch < 2; ch++) {
    const sp = ch ? 23 : 0;
    const cb = combs.map(n => ({ b: new Float32Array(n + sp), i: 0, f: 0 })), ab = aps.map(n => ({ b: new Float32Array(n + sp), i: 0 }));
    const x = inp[ch], y = out[ch];
    for (let i = 0; i < N; i++) {
      let s = 0; const v = x[i] * 0.015;
      for (const c of cb) { const o = c.b[c.i]; c.f = o * (1 - damp) + c.f * damp; c.b[c.i] = v + c.f * room; c.i = (c.i + 1) % c.b.length; s += o; }
      for (const a of ab) { const o = a.b[a.i]; a.b[a.i] = s + o * 0.5; a.i = (a.i + 1) % a.b.length; s = o - s; }
      y[i] = s * wet;
    }
  }
  return out;
}
const verb = reverb(B.verbSend);
// keep the tail of the last bar from running past the loop point
function fadeTail(b) { for (const ch of b) for (let i = 0; i < N; i++) { const t = i / SR; if (t > DUR - 0.12) ch[i] *= Math.max(0, (DUR - t) / 0.12); } }
// sidechain: the music ducks under the accents
function duck(b) { const hits = [H1, H2, H3, REV, SIG, LOGO, FIN]; for (const ch of b) for (let i = 0; i < N; i++) { const t = i / SR; let d = 1; for (const h of hits) if (t >= h && t < h + 0.5) d = Math.min(d, 0.45 + 0.55 * ((t - h) / 0.5) ** 0.7); ch[i] *= d; } }
duck(B.music);
const mix = (parts) => { const o = bus(); for (const [b, g] of parts) for (let ch = 0; ch < 2; ch++) for (let i = 0; i < N; i++) o[ch][i] += b[ch][i] * g; fadeTail(o); return o; };
function writeWav(path, b) {
  const buf = Buffer.alloc(44 + N * 4);
  buf.write("RIFF", 0); buf.writeUInt32LE(36 + N * 4, 4); buf.write("WAVE", 8); buf.write("fmt ", 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34); buf.write("data", 36); buf.writeUInt32LE(N * 4, 40);
  let peak = 0; for (const ch of b) for (let i = 0; i < N; i++) peak = Math.max(peak, Math.abs(ch[i]));
  const g = peak > 0.89 ? 0.89 / peak : 1;
  for (let i = 0; i < N; i++) for (let ch = 0; ch < 2; ch++) buf.writeInt16LE(Math.round(clamp(Math.tanh(b[ch][i] * g * 1.05) / 1.05, -1, 1) * 32767), 44 + i * 4 + ch * 2);
  writeFileSync(path, buf);
}
function measure(src, target) { // ffmpeg loudnorm, first pass
  const p = spawnSync("ffmpeg", ["-hide_banner", "-nostats", "-i", src, "-af", `loudnorm=I=${target}:TP=-1.0:LRA=11:print_format=json`, "-f", "null", "-"], { encoding: "utf8" });
  return JSON.parse(p.stderr.slice(p.stderr.lastIndexOf("{"), p.stderr.lastIndexOf("}") + 1));
}
function master(src, dst, target = -14) { // second pass, linear gain
  const r = measure(src, target);
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", src, "-af", `loudnorm=I=${target}:TP=-1.0:LRA=11:measured_I=${r.input_i}:measured_TP=${r.input_tp}:measured_LRA=${r.input_lra}:measured_thresh=${r.input_thresh}:offset=${r.target_offset}:linear=true`, "-ar", "48000", dst]);
  return r;
}

const stems = { music: mix([[B.music, 0.62]]), huss: mix([[B.huss, 0.9]]), sfx: mix([[B.sfx, 0.8], [verb, 1]]) };
const full = mix([[B.music, 0.62], [B.huss, 0.9], [B.sfx, 0.8], [verb, 1]]);
const sfxOnly = mix([[B.sfx, 0.8], [verb, 0.8]]);
for (const [k, b] of Object.entries(stems)) writeWav(join(OUT, `stem_${k}.wav`), b);
writeWav(join(OUT, "full_raw.wav"), full); writeWav(join(OUT, "sfx_only_raw.wav"), sfxOnly);
const a = master(join(OUT, "full_raw.wav"), join(OUT, "full.wav"), -14);
// the sfx-only bed sits under a licensed track added later: it is mastered lower on purpose
const b = master(join(OUT, "sfx_only_raw.wav"), join(OUT, "sfx_only.wav"), -19);
console.log(`full: measured ${a.input_i} LUFS → −14 LUFS · sfx_only: measured ${b.input_i} LUFS → −19 LUFS`);
