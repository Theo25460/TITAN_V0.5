// Shared sound engine of the campaign. Every effect is synthesised sample by sample in this file: no sample library, no
// recording, no music (the brief forbids AI music, and no licensed track is available here: see the production report).
// The voices are the ElevenLabs takes of _voices/, placed and processed with ffmpeg.
//
//   node engine/sound.mjs --film <id>
//     imports films/<id>/sound.mjs: export const duration; export default async function (S) { … }
//     writes films/<id>/out/audio/: voix.wav, sfx.wav, ambiance.wav (stems, same gain as the master),
//            mix.wav (−14 LUFS, −1 dBTP: the publishable sound), mix_plateforme.wav (−16 LUFS, beds lowered and
//            sub trimmed, to sit under a track added from a platform's commercial library), cues.json (markers).
import { writeFileSync, mkdirSync, readFileSync, existsSync } from "node:fs";
import { execFileSync, spawnSync } from "node:child_process";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const SR = 48000;
const TAU = Math.PI * 2;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

/* ---------- deterministic noise ---------- */
function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 2147483648 - 1; }; }

/* ---------- RBJ biquad ---------- */
export function biquad(type, f, q = 0.707, db = 0) {
  const s = { x1: 0, x2: 0, y1: 0, y2: 0 };
  s.set = (f2, q2 = q) => {
    const w = TAU * clamp(f2, 10, SR * 0.45) / SR, c = Math.cos(w), al = Math.sin(w) / (2 * q2), A = 10 ** (db / 40);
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

/* ---------- session ---------- */
export function session(duration) {
  const N = Math.ceil(SR * duration);
  const bus = () => [new Float32Array(N), new Float32Array(N)];
  const B = { voice: bus(), sfx: bus(), amb: bus(), send: bus(), vsend: bus() };
  let seedN = 1;
  const markers = [];
  /** add(busName, t0, len, fn(t, i) → mono | [L, R], { gain, pan, send }) */
  function add(b, t0, len, fn, { gain = 1, pan = 0, send = 0 } = {}) {
    const bb = B[b]; const i0 = Math.round(t0 * SR); const n = Math.round(len * SR);
    const gl = gain * Math.cos((clamp(pan, -1, 1) + 1) * Math.PI / 4), gr = gain * Math.sin((clamp(pan, -1, 1) + 1) * Math.PI / 4);
    const sendBus = b === "voice" ? B.vsend : B.send;
    for (let i = 0; i < n; i++) {
      const j = i0 + i; if (j < 0) continue; if (j >= N) break;
      const v = fn(i / SR, i); if (!v) continue;
      const L = Array.isArray(v) ? v[0] : v, R = Array.isArray(v) ? v[1] : v;
      bb[0][j] += L * gl; bb[1][j] += R * gr;
      if (send) { sendBus[0][j] += L * gl * send; sendBus[1][j] += R * gr * send; }
    }
  }
  const R = () => rng(1000 + seedN++ * 7919);

  /* ----- voices: an ElevenLabs take decoded by ffmpeg (optional filter chain: pitch, EQ, distortion…) ----- */
  const manifest = JSON.parse(readFileSync(join(ROOT, "_voices/manifest.json"), "utf8"));
  function decode(file, af) {
    const a = ["-v", "error", "-i", file, ...(af ? ["-af", af] : []), "-f", "f32le", "-ac", "1", "-ar", String(SR), "-"];
    const out = execFileSync("ffmpeg", a, { maxBuffer: 1 << 28 });
    return new Float32Array(out.buffer, out.byteOffset, out.byteLength / 4);
  }
  /**
   * voice(key, at, { gain = 1, pan = 0, send = 0.08, af, from, to, fadeIn, fadeOut }) → { start, end, words }
   * from/to cut a part of the take (seconds in the take); the part starts at `at`.
   */
  function voice(key, at, o = {}) {
    const take = manifest[key]; if (!take) throw new Error("unknown take " + key);
    const x = decode(join(ROOT, "_voices", take.file), o.af);
    const i0 = Math.round((o.from ?? 0) * SR), i1 = Math.min(x.length, Math.round((o.to ?? 1e9) * SR));
    const fi = (o.fadeIn ?? 0.004) * SR, fo = (o.fadeOut ?? 0.03) * SR, len = i1 - i0;
    add("voice", at, len / SR, (t, i) => { const g = Math.min(1, i / fi, (len - i) / fo); return x[i0 + i] * g; }, { gain: o.gain ?? 1, pan: o.pan ?? 0, send: o.send ?? 0.08 });
    const words = take.words.filter(w => w.start >= (o.from ?? 0) && w.start < (o.to ?? 1e9)).map(w => ({ ...w, start: w.start - (o.from ?? 0) + at, end: w.end - (o.from ?? 0) + at }));
    return { start: at, end: at + len / SR, words };
  }

  /* ----- noise helpers ----- */
  function brown(r) { let b = 0; return () => (b = clamp(b * 0.985 + r() * 0.12, -1, 1)); }
  function pink(r) { let b0 = 0, b1 = 0, b2 = 0; return () => { const w = r(); b0 = 0.99765 * b0 + w * 0.099; b1 = 0.963 * b1 + w * 0.2965; b2 = 0.57 * b2 + w * 1.0526; return (b0 + b1 + b2 + w * 0.1848) * 0.22; }; }
  const env = (t, a, d) => (t < a ? t / a : Math.exp(-(t - a) / d));

  /* ===================== effects (bus "sfx" unless stated) ===================== */
  const S = {
    duration, SR, N, B, add, biquad, voice, manifest, markers, rng: R, env, brown, pink,
    duckDepth: 0.45, // how much sfx + ambience dip under the voices
    mark(t, label) { markers.push({ t: +t.toFixed(3), label }); },

    /** Cinematic hit: sub thump + body + crack, with a reverb tail. */
    impact(t0, { g = 1, f0 = 58, body = 1, crack = 1, len = 1.4, send = 0.35, pan = 0 } = {}) {
      const r = R(), lp = biquad("lp", 900, 0.8), hp = biquad("hp", 2200, 0.7); let ph = 0;
      add("sfx", t0, len, t => { const f = f0 + 140 * Math.exp(-t * 26); ph += TAU * f / SR;
        const sub = Math.tanh(Math.sin(ph) * 2.2) * Math.exp(-t * 3.2) * 0.9;
        const bod = lp.run(r()) * Math.exp(-t * 9) * 1.6 * body;
        const cr = hp.run(r()) * Math.exp(-t * 38) * 1.2 * crack;
        return sub + bod + cr; }, { gain: g, send, pan });
    },
    boom(t0, { g = 1, f0 = 90, f1 = 30, len = 1.8 } = {}) {
      const r = R(), lp = biquad("lp", 160); let ph = 0;
      add("sfx", t0, len, t => { const f = f1 + (f0 - f1) * Math.exp(-t * 4); ph += TAU * f / SR; return Math.tanh(Math.sin(ph) * 1.8) * Math.exp(-t * 2) * 0.9 + lp.run(r()) * 0.9 * Math.exp(-t * 2.6); }, { gain: g, send: 0.2 });
    },
    thud(t0, { g = 0.5, f = 70 } = {}) { let ph = 0; add("sfx", t0, 0.3, t => { ph += TAU * (f + 70 * Math.exp(-t * 40)) / SR; return Math.sin(ph) * Math.exp(-t * 15); }, { gain: g }); },
    whoosh(t0, len, { f0 = 400, f1 = 2400, g = 0.5, pan0 = -0.5, pan1 = 0.5, q = 1.3, send = 0.15 } = {}) {
      const r = R(), bp = biquad("bp", f0, q); let k = 0;
      add("sfx", t0, len, t => { const u = t / len; if (k++ % 32 === 0) bp.set(f0 * (f1 / f0) ** u, q); const a = Math.sin(Math.PI * u) ** 2; const p = pan0 + (pan1 - pan0) * u; const v = bp.run(r()) * a * 2.4; return [v * (1 - p) * 0.7, v * (1 + p) * 0.7]; }, { gain: g, send });
    },
    /** Noise riser ending exactly at t1 (tension, no pitch content worth calling music). */
    riser(t0, t1, { g = 0.35, f0 = 300, f1 = 6000 } = {}) {
      const r = R(), len = t1 - t0, hp = biquad("hp", f0, 0.8); let k = 0;
      add("sfx", t0, len, t => { const u = t / len; if (k++ % 32 === 0) hp.set(f0 + (f1 - f0) * u * u); return hp.run(r()) * u ** 2.4; }, { gain: g, send: 0.3 });
    },
    /** Reversed-noise swell that peaks at t1 (a "sucking in" before a hit). */
    suck(t1, len = 0.6, { g = 0.4 } = {}) {
      const r = R(), bp = biquad("bp", 800, 0.8); let k = 0;
      add("sfx", t1 - len, len, t => { const u = t / len; if (k++ % 32 === 0) bp.set(300 + 4000 * u ** 2, 0.8); return bp.run(r()) * u ** 3 * 2; }, { gain: g, send: 0.25 });
    },
    tick(t0, { g = 0.08, f = 2400, pan = 0 } = {}) { add("sfx", t0, 0.03, t => Math.sin(TAU * f * t) * Math.exp(-t * 180), { gain: g, pan }); },
    /** A struck metal plate (inharmonic partials). */
    clang(t0, { f0 = 170, g = 0.4, pan = 0, decay = 1.2, send = 0.45 } = {}) {
      const r = R(); const parts = [1, 1.59, 2.14, 2.3, 2.65, 2.92, 3.16, 3.5, 4.1, 5.2].map((x, i) => ({ f: f0 * x * (1 + r() * 0.004), a: 1 / (1 + i * 0.55), d: decay / (1 + i * 0.35), p: (r() + 1) * Math.PI }));
      add("sfx", t0, decay * 1.6, t => parts.reduce((s, q) => s + Math.sin(TAU * q.f * t + q.p) * q.a * Math.exp(-t / q.d), 0) * 0.35 * Math.min(1, t * 2000), { gain: g, pan, send });
    },
    /** Footstep. surface: asphalt | wet | gym | wood | grass */
    step(t0, { g = 0.35, surface = "asphalt", pan = 0 } = {}) {
      const r = R(); const f = { asphalt: 2600, wet: 1800, gym: 1200, wood: 900, grass: 3800 }[surface] || 2600;
      S.thud(t0, { g: g * (surface === "wood" ? 1 : 0.7), f: surface === "gym" ? 55 : 75 });
      const bp = biquad("bp", f, 0.7);
      add("sfx", t0, surface === "wet" ? 0.22 : 0.09, t => bp.run(r()) * (surface === "wet" ? Math.exp(-t * 18) * (0.6 + 0.4 * Math.sin(t * 900)) : Math.exp(-t * 55)) * 1.5, { gain: g * 0.6, pan });
    },
    /** Running feet at a cadence (steps per second) between t0 and t1. */
    run(t0, t1, { spm = 170, g = 0.3, surface = "asphalt", pan = 0 } = {}) { const dt = 60 / spm; for (let t = t0, i = 0; t < t1; t += dt, i++) S.step(t, { g: g * (i % 2 ? 0.85 : 1), surface, pan: pan + (i % 2 ? 0.08 : -0.08) }); },
    /** A breath. kind: in | out | pant (a short in-out) | sigh | effort (pushed exhale with voice). */
    breath(t0, { kind = "out", g = 0.3, len, pan = 0, pitch = 1 } = {}) {
      const r = R(); const L = len ?? { in: 0.55, out: 0.6, pant: 0.32, sigh: 1.1, effort: 0.45 }[kind];
      const f1 = biquad("bp", 1300 * pitch, 1.2), f2 = biquad("bp", 2600 * pitch, 2), hp = biquad("hp", 400, 0.7); let ph = 0;
      add("voice", t0, L, t => { const u = t / L;
        let a = kind === "in" ? Math.sin(Math.PI * u) ** 1.5 * (0.6 + 0.4 * u) : kind === "pant" ? Math.sin(Math.PI * u * 2) ** 2 * (u < 0.5 ? 0.7 : 1) : Math.sin(Math.PI * Math.min(1, u * 1.6)) ** 1.2 * (1 - u * 0.5);
        if (kind === "sigh") a = Math.sin(Math.PI * u) ** 0.8 * (1 - u * 0.3);
        const n = hp.run(r()); let v = (f1.run(n) * 1.3 + f2.run(n) * 0.6) * a;
        if (kind === "effort" || kind === "sigh") { ph += TAU * (kind === "sigh" ? 150 : 120) * pitch * (1 - 0.2 * u) / SR; v += Math.sin(ph) * Math.sin(ph * 2) * a * (kind === "sigh" ? 0.12 : 0.25) * (u > 0.1 ? 1 : 0); }
        return v * 1.6; }, { gain: g, pan, send: 0.05 });
    },
    heartbeat(t0, { g = 0.5, bpm = 70, n = 4 } = {}) { for (let i = 0; i < n; i++) { const t = t0 + i * 60 / bpm; S.thud(t, { g, f: 45 }); S.thud(t + 0.17, { g: g * 0.6, f: 40 }); } },
    /** Windows rattling in their frames. */
    rattle(t0, len, { g = 0.25, rate = 28 } = {}) {
      const r = R(), bp = biquad("bp", 3200, 3), bp2 = biquad("bp", 1100, 4);
      add("sfx", t0, len, t => { const am = Math.max(0, Math.sin(TAU * rate * t + r() * 0.6)) ** 6; const a = Math.min(1, t / 0.03) * Math.exp(-t * 2.8); return (bp.run(r()) * 2 + bp2.run(r())) * am * a; }, { gain: g, send: 0.2 });
    },
    /** Birds taking off: a flock of wing flaps. */
    wings(t0, len, { g = 0.3, birds = 7, pan = 0 } = {}) {
      const r = R();
      for (let b = 0; b < birds; b++) {
        const st = t0 + Math.abs(r()) * 0.4, rate = 7 + Math.abs(r()) * 5, bp = biquad("bp", 900 + Math.abs(r()) * 1400, 1.1), p = pan + r() * 0.8, L = len * (0.7 + Math.abs(r()) * 0.3);
        add("sfx", st, L, t => { const flap = Math.max(0, Math.sin(TAU * rate * t)) ** 3; return bp.run(r()) * flap * Math.exp(-t * 1.6) * 2.5; }, { gain: g / Math.sqrt(birds) * 1.6, pan: p, send: 0.15 });
      }
    },
    /** Party popper: pop, then paper crackle. */
    popper(t0, { g = 0.5, pan = 0 } = {}) {
      const r = R(), hp = biquad("hp", 1200), bp = biquad("bp", 4500, 1.5);
      add("sfx", t0, 0.08, t => hp.run(r()) * Math.exp(-t * 70) * 2.5, { gain: g, pan, send: 0.3 });
      add("sfx", t0 + 0.03, 1.3, t => (Math.abs(r()) > 0.93 ? bp.run(r()) * 6 : bp.run(0)) * Math.exp(-t * 2.2), { gain: g * 0.5, pan, send: 0.15 });
    },
    /** Comic record scratch (the "wait, what?" stop). */
    scratch(t0, { g = 0.45 } = {}) {
      const r = R(), bp = biquad("bp", 1200, 2); let k = 0;
      add("sfx", t0, 0.42, t => { const u = t / 0.42; const sp = Math.sin(Math.PI * u * 1.5); if (k++ % 16 === 0) bp.set(400 + 2600 * Math.abs(sp), 2.5); return bp.run(r()) * Math.abs(sp) * 3 * (1 - u * 0.4); }, { gain: g });
    },
    /** Crickets: the awkward silence. */
    crickets(t0, len, { g = 0.08, pan = 0.4 } = {}) {
      let ph = 0;
      add("amb", t0, len, t => { const chirp = (t * 2.2) % 1 < 0.22 ? Math.max(0, Math.sin(TAU * 32 * t)) : 0; ph += TAU * 4300 / SR; return Math.sin(ph) * chirp * Math.min(1, t / 0.3, (len - t) / 0.3); }, { gain: g, pan });
      let ph2 = 0;
      add("amb", t0 + 0.37, len - 0.4, t => { const chirp = (t * 1.9) % 1 < 0.2 ? Math.max(0, Math.sin(TAU * 29 * t)) : 0; ph2 += TAU * 4700 / SR; return Math.sin(ph2) * chirp * Math.min(1, t / 0.3, (len - 0.4 - t) / 0.3); }, { gain: g * 0.6, pan: -pan });
    },
    /** Body dropping on a sofa: cushion thump + spring. */
    flop(t0, { g = 0.6 } = {}) {
      const r = R(), lp = biquad("lp", 400); S.thud(t0, { g: g * 0.9, f: 55 });
      add("sfx", t0, 0.35, t => lp.run(r()) * Math.exp(-t * 12) * 2, { gain: g * 0.7 });
      let ph = 0; add("sfx", t0 + 0.04, 0.5, t => { ph += TAU * (230 + 40 * Math.sin(t * 30)) / SR; return Math.sin(ph) * Math.exp(-t * 7) * 0.25; }, { gain: g * 0.4, send: 0.2 });
    },
    /** Wooden or cartoon "boing". */
    boing(t0, { g = 0.35, f = 180 } = {}) { let ph = 0; add("sfx", t0, 0.6, t => { ph += TAU * f * (1 + 0.35 * Math.sin(TAU * 11 * t) * Math.exp(-t * 4)) * (1 + 0.5 * Math.exp(-t * 10)) / SR; return Math.sin(ph) * Math.exp(-t * 5); }, { gain: g, send: 0.15 }); },
    /** Phone notification (an original two-tone blip). */
    notif(t0, { g = 0.3, f = 1320, pan = 0 } = {}) { for (const [o, m] of [[0, 1], [0.11, 1.5]]) add("sfx", t0 + o, 0.22, t => Math.sin(TAU * f * m * t + 0.6 * Math.sin(TAU * f * m * 2 * t) * Math.exp(-t * 30)) * Math.exp(-t * 16) * Math.min(1, t * 900), { gain: g, pan, send: 0.2 }); },
    vibrate(t0, len = 0.5, { g = 0.35 } = {}) { const lp = biquad("lp", 400); let ph = 0; add("sfx", t0, len, t => { ph += TAU * 165 / SR; const on = (t % 0.5) < 0.38 ? 1 : 0; return lp.run(Math.sign(Math.sin(ph))) * on * 0.6; }, { gain: g }); },
    /** Alarm clock beeps: n groups of 4 beeps. */
    alarm(t0, { g = 0.25, groups = 2, f = 2050 } = {}) { for (let k = 0; k < groups; k++) for (let i = 0; i < 4; i++) add("sfx", t0 + k * 1.0 + i * 0.12, 0.07, t => Math.sign(Math.sin(TAU * f * t)) * 0.4 * Math.min(1, t * 2000, (0.07 - t) * 2000), { gain: g, pan: 0.2, send: 0.1 }); },
    /** Shoelace pulled tight / fabric friction. */
    lace(t0, len = 0.35, { g = 0.3, pan = 0 } = {}) { const r = R(), bp = biquad("bp", 3000, 0.9); add("sfx", t0, len, t => { const u = t / len; return bp.run(r()) * Math.sin(Math.PI * u) ** 0.6 * (0.6 + 0.4 * Math.sin(TAU * 40 * t)) * 1.8; }, { gain: g, pan }); },
    cloth(t0, len = 0.4, { g = 0.25, pan = 0 } = {}) { const r = R(), bp = biquad("bp", 1600, 0.6); add("sfx", t0, len, t => bp.run(r()) * Math.sin(Math.PI * t / len) * 1.5, { gain: g, pan }); },
    /** XP gain: a bright FM ping (UI sound). */
    xp(t0, { g = 0.22, f = 1760, pan = 0 } = {}) { add("sfx", t0, 0.6, t => Math.sin(TAU * f * t + 1.6 * Math.exp(-t * 9) * Math.sin(TAU * f * 2 * t)) * Math.exp(-t * 6) * Math.min(1, t * 900), { gain: g, pan, send: 0.35 }); },
    /** XP counter: a run of soft ticks rising in pitch between t0 and t1. */
    counter(t0, t1, { n = 14, g = 0.05, f0 = 1400, f1 = 2600 } = {}) { for (let i = 0; i < n; i++) { const u = i / (n - 1); S.tick(t0 + (1 - (1 - u) ** 2) * (t1 - t0), { g, f: f0 + (f1 - f0) * u }); } },
    /** Level up: a fast three-ping UI cascade plus a shimmer (a sound effect, not a melody). */
    levelUp(t0, { g = 0.3, f = 1046.5 } = {}) { [1, 1.26, 1.5, 2].forEach((m, i) => S.xp(t0 + i * 0.07, { g: g * (i === 3 ? 1.1 : 0.8), f: f * m, pan: (i - 1.5) * 0.25 })); S.shimmer(t0 + 0.2, 0.6, { g: g * 0.4 }); },
    shimmer(t0, len, { g = 0.12 } = {}) { const r = R(); for (let i = 0; i < 26; i++) { const tt = t0 + Math.abs(r()) * len, f = 2800 + Math.abs(r()) * 5200; add("sfx", tt, 0.25, t => Math.sin(TAU * f * t) * Math.exp(-t * 22), { gain: g * (0.4 + Math.abs(r()) * 0.6), pan: r() * 0.8, send: 0.5 }); } },
    ui(t0, { g = 0.12, f = 900, pan = 0 } = {}) { add("sfx", t0, 0.06, t => Math.sin(TAU * f * t) * Math.exp(-t * 70), { gain: g, pan }); add("sfx", t0 + 0.035, 0.06, t => Math.sin(TAU * f * 1.5 * t) * Math.exp(-t * 70), { gain: g * 0.7, pan }); },
    /** Electric crackle (energy, HUD glitch). */
    zap(t0, len = 0.3, { g = 0.3, pan = 0 } = {}) { const r = R(), hp = biquad("hp", 1500); add("sfx", t0, len, t => (Math.abs(r()) > 0.7 ? hp.run(r()) * 2.5 : hp.run(0)) * (0.5 + 0.5 * Math.sin(TAU * 60 * t)) * Math.exp(-t * 4), { gain: g, pan, send: 0.2 }); },
    /** Stone / armour cracking: snap + sizzle + low groan. */
    crack(t0, { g = 0.6, pan = 0 } = {}) {
      const r = R(), hp = biquad("hp", 3000), bp = biquad("bp", 1800, 2); let ph = 0;
      add("sfx", t0, 0.06, t => hp.run(r()) * Math.exp(-t * 90) * 3, { gain: g, pan, send: 0.4 });
      add("sfx", t0 + 0.01, 0.7, t => (Math.abs(r()) > 0.9 ? bp.run(r()) * 4 : bp.run(0)) * Math.exp(-t * 5), { gain: g * 0.6, pan });
      add("sfx", t0, 1.2, t => { ph += TAU * (48 + 6 * Math.sin(t * 7)) / SR; return Math.tanh(Math.sin(ph) * 3) * Math.exp(-t * 2.5) * 0.4; }, { gain: g, send: 0.3 });
    },
    /** Many small pieces falling apart / glass. */
    shatter(t0, { g = 0.4, len = 1.2 } = {}) { const r = R(); S.crack(t0, { g: g * 0.8 }); for (let i = 0; i < 40; i++) { const tt = t0 + Math.abs(r()) ** 2 * len, f = 1800 + Math.abs(r()) * 6000; add("sfx", tt, 0.12, t => Math.sin(TAU * f * t) * Math.exp(-t * 40), { gain: g * 0.18, pan: r(), send: 0.4 }); } },
    /** A large mass dissolving into particles: a granular hiss rising then thinning out. */
    disintegrate(t0, len = 2, { g = 0.4 } = {}) { const r = R(), bp = biquad("bp", 2000, 0.7); let k = 0; add("sfx", t0, len, t => { const u = t / len; if (k++ % 64 === 0) bp.set(800 + 6000 * u, 0.7); const grain = Math.abs(r()) > 0.6 - u * 0.3 ? 1 : 0.2; return bp.run(r()) * grain * Math.sin(Math.PI * u) ** 0.7 * 1.8; }, { gain: g, send: 0.5, pan: 0 }); S.shimmer(t0 + len * 0.3, len * 0.6, { g: g * 0.3 }); },
    /** Creature growl: rough low saw through a moving formant + noise. */
    growl(t0, len = 1.5, { g = 0.5, f = 55 } = {}) {
      const r = R(), bp = biquad("bp", 400, 2), lp = biquad("lp", 700); let ph = 0, k = 0;
      add("sfx", t0, len, t => { const u = t / len; if (k++ % 64 === 0) bp.set(300 + 250 * Math.sin(u * 5), 2); ph += TAU * f * (1 + 0.08 * Math.sin(TAU * 17 * t) + 0.04 * r()) / SR; const saw = 2 * ((ph / TAU) % 1) - 1;
        return (bp.run(saw) * 1.6 + lp.run(r()) * 0.6) * Math.sin(Math.PI * u) ** 0.6; }, { gain: g, send: 0.5 });
    },
    swish(t0, { g = 0.4, pan = 0 } = {}) { S.whoosh(t0, 0.22, { f0: 600, f1: 3500, g, pan0: pan - 0.3, pan1: pan + 0.3, q: 2 }); },
    /** Bicycle freewheel ratchet (coasting). */
    freewheel(t0, len, { g = 0.15, rate = 22 } = {}) { const r = R(), hp = biquad("hp", 3000); add("sfx", t0, len, t => { const ph = (t * rate * (1 - 0.3 * t / len)) % 1; return ph < 0.08 ? hp.run(r()) * 2 : hp.run(0); }, { gain: g, pan: 0.15 }); },
    /** Pedalling: chain whirr + tyre hiss. */
    bike(t0, len, { g = 0.25, cadence = 90 } = {}) { const r = R(), bp = biquad("bp", 2200, 1.5), lp = biquad("lp", 600); add("sfx", t0, len, t => { const c = 0.6 + 0.4 * Math.sin(TAU * cadence / 60 * t) ** 2; return (bp.run(r()) * 0.7 * c + lp.run(r()) * 0.9) * Math.min(1, t / 0.2, (len - t) / 0.2); }, { gain: g }); },
    /** Barbell / dumbbell set down on rubber, with plates ringing. */
    weights(t0, { g = 0.5 } = {}) { S.thud(t0, { g, f: 50 }); S.clang(t0 + 0.01, { f0: 310, g: g * 0.35, decay: 0.5 }); S.clang(t0 + 0.03, { f0: 347, g: g * 0.25, decay: 0.4 }); },
    /** Camera shutter / UI snap. */
    shutter(t0, { g = 0.3 } = {}) { const r = R(), hp = biquad("hp", 2000); add("sfx", t0, 0.05, t => hp.run(r()) * Math.exp(-t * 120) * 2, { gain: g }); add("sfx", t0 + 0.07, 0.05, t => hp.run(r()) * Math.exp(-t * 120) * 1.5, { gain: g }); },
    /** Low "dramatic zoom" hit: sub drop + reverse suck, no tonal content. */
    dramatic(t0, { g = 0.8 } = {}) { S.suck(t0, 0.35, { g: g * 0.5 }); S.impact(t0, { g, f0: 42, crack: 0.4, body: 0.6, len: 1.6, send: 0.55 }); },
    /** A rain-damp "glitch" stop: everything cuts (use with S.silence). */
    tape(t0, { g = 0.4 } = {}) { let ph = 0; add("sfx", t0, 0.35, t => { ph += TAU * 220 * Math.exp(-t * 9) / SR; return Math.tanh(Math.sin(ph) * 3) * Math.exp(-t * 6) * 0.5; }, { gain: g }); },

    /* ===================== ambiences (bus "amb") ===================== */
    /** Small town: distant traffic, a few birds, a dog far away. */
    ambTown(t0, t1, { g = 0.2, birds = true } = {}) {
      const r = R(), b = brown(r), lp = biquad("lp", 500); const len = t1 - t0;
      add("amb", t0, len, t => lp.run(b()) * 2.2 * Math.min(1, t / 0.4, (len - t) / 0.4) * (0.8 + 0.2 * Math.sin(t * 0.7)), { gain: g });
      if (birds) for (let tt = t0 + 0.3; tt < t1 - 0.3; tt += 0.6 + Math.abs(r()) * 1.6) { const f = 3000 + Math.abs(r()) * 2200, n = 2 + Math.floor(Math.abs(r()) * 3), p = r() * 0.8; for (let i = 0; i < n; i++) add("amb", tt + i * 0.09, 0.07, t => Math.sin(TAU * (f + 1800 * t / 0.07) * t) * Math.sin(Math.PI * t / 0.07), { gain: g * 0.18, pan: p }); }
    },
    /** Rain: a wide hiss plus drops; intensity 0..1. */
    ambRain(t0, t1, { g = 0.25, intensity = 0.7, roof = false } = {}) {
      const r = R(), hp = biquad("hp", 1200, 0.6), lp = biquad("lp", 7000), bp = biquad("bp", roof ? 2400 : 4200, 2.5); const len = t1 - t0;
      add("amb", t0, len, t => { const fade = Math.min(1, t / 0.5, (len - t) / 0.5); const hiss = lp.run(hp.run(r())) * (0.6 + 0.4 * intensity); const drop = Math.abs(r()) > 0.996 - intensity * 0.006 ? bp.run(r() * 6) : bp.run(0); return [(hiss + drop) * fade, (hiss * 0.92 + drop * 0.7) * fade]; }, { gain: g });
    },
    /** Quiet room tone (with a faint electrical hum). */
    ambRoom(t0, t1, { g = 0.06 } = {}) { const r = R(), p = pink(r), lp = biquad("lp", 900); const len = t1 - t0; add("amb", t0, len, t => (lp.run(p()) * 1.2 + Math.sin(TAU * 50 * t) * 0.05) * Math.min(1, t / 0.3, (len - t) / 0.3), { gain: g }); },
    ambWind(t0, t1, { g = 0.15 } = {}) { const r = R(), bp = biquad("bp", 500, 0.6); let k = 0; const len = t1 - t0; add("amb", t0, len, t => { if (k++ % 64 === 0) bp.set(350 + 300 * (0.5 + 0.5 * Math.sin(t * 0.9) * Math.sin(t * 0.37)), 0.6); return bp.run(r()) * 2.2 * Math.min(1, t / 0.6, (len - t) / 0.6); }, { gain: g }); },
    /** Huge dark arena: sub rumble, slow air movement, far metallic creaks. */
    ambArena(t0, t1, { g = 0.25 } = {}) {
      const r = R(), b = brown(r), lp = biquad("lp", 120), bp = biquad("bp", 300, 0.5); const len = t1 - t0; let ph = 0;
      add("amb", t0, len, t => { ph += TAU * 31 / SR; const f = Math.min(1, t / 1, (len - t) / 0.5); return (lp.run(b()) * 3 + bp.run(r()) * 0.35 * (0.5 + 0.5 * Math.sin(t * 0.5)) + Math.sin(ph) * 0.15) * f; }, { gain: g, send: 0.1 });
      for (let tt = t0 + 1.2; tt < t1 - 1; tt += 2.6 + Math.abs(r()) * 2) S.clang(tt, { f0: 60 + Math.abs(r()) * 30, g: g * 0.2, pan: r(), decay: 2.2, send: 0.9 });
    },
    /** Crowd murmur (many unintelligible voices; no words). */
    ambCrowd(t0, t1, { g = 0.15 } = {}) { const r = R(); const len = t1 - t0; const fs = [500, 800, 1100, 1500, 2300].map(f => biquad("bp", f, 3)); add("amb", t0, len, t => { const n = r(); let v = 0; fs.forEach((f, i) => { v += f.run(n) * (0.5 + 0.5 * Math.sin(t * (2.3 + i * 1.7) + i)); }); return v * 1.5 * Math.min(1, t / 0.4, (len - t) / 0.4); }, { gain: g }); },
    ambBirdsDawn(t0, t1, { g = 0.12 } = {}) { const r = R(); for (let tt = t0 + 0.2; tt < t1 - 0.4; tt += 0.35 + Math.abs(r()) * 0.9) { const f = 2600 + Math.abs(r()) * 3000, p = r() * 0.9, d = 0.06 + Math.abs(r()) * 0.1, n = 1 + Math.floor(Math.abs(r()) * 4), up = r() > 0 ? 1 : -1; for (let i = 0; i < n; i++) add("amb", tt + i * (d + 0.03), d, t => Math.sin(TAU * (f + up * 1500 * t / d) * t) * Math.sin(Math.PI * t / d) ** 2, { gain: g * 0.4, pan: p, send: 0.2 }); } },
    /** Gym: fluorescent hum, distant plate clinks. */
    ambGym(t0, t1, { g = 0.1 } = {}) { const r = R(); S.ambRoom(t0, t1, { g: g * 0.8 }); let ph = 0; const len = t1 - t0; add("amb", t0, len, t => { ph += TAU * 100 / SR; return Math.sin(ph) * 0.03 * Math.min(1, t / 0.3, (len - t) / 0.3); }, { gain: g }); for (let tt = t0 + 0.6; tt < t1 - 0.5; tt += 1.4 + Math.abs(r()) * 1.5) S.clang(tt, { f0: 380 + Math.abs(r()) * 200, g: g * 0.25, decay: 0.35, pan: r() * 0.8, send: 0.6 }); },

    /** Silence: mutes every bus between t0 and t1 (with short ramps), for hard comic or dramatic stops. */
    silences: [],
    silence(t0, t1, { buses = ["sfx", "amb"], ramp = 0.02 } = {}) { S.silences.push({ t0, t1, buses, ramp }); },
  };
  return S;
}

/* ---------- reverb (Freeverb-style) ---------- */
function reverb(inp, N, room = 0.84, damp = 0.35, wet = 0.32) {
  const combs = [1557, 1617, 1491, 1422, 1277, 1356, 1188, 1116], aps = [556, 441, 341, 225];
  const out = [new Float32Array(N), new Float32Array(N)];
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
function writeWav(path, b, N, gain = 1) {
  const buf = Buffer.alloc(44 + N * 4);
  buf.write("RIFF", 0); buf.writeUInt32LE(36 + N * 4, 4); buf.write("WAVE", 8); buf.write("fmt ", 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34); buf.write("data", 36); buf.writeUInt32LE(N * 4, 40);
  for (let i = 0; i < N; i++) for (let ch = 0; ch < 2; ch++) buf.writeInt16LE(Math.round(clamp(b[ch][i] * gain, -1, 1) * 32767), 44 + i * 4 + ch * 2);
  writeFileSync(path, buf);
}
function measure(src, target) {
  const p = spawnSync("ffmpeg", ["-hide_banner", "-nostats", "-i", src, "-af", `loudnorm=I=${target}:TP=-1.0:LRA=11:print_format=json`, "-f", "null", "-"], { encoding: "utf8" });
  return JSON.parse(p.stderr.slice(p.stderr.lastIndexOf("{"), p.stderr.lastIndexOf("}") + 1));
}
function master(src, dst, target) {
  const r = measure(src, target);
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", src, "-af", `loudnorm=I=${target}:TP=-1.0:LRA=11:measured_I=${r.input_i}:measured_TP=${r.input_tp}:measured_LRA=${r.input_lra}:measured_thresh=${r.input_thresh}:offset=${r.target_offset}:linear=true`, "-ar", "48000", dst]);
  return r;
}

/* ---------- CLI: build one film's sound ---------- */
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const i = process.argv.indexOf("--film"); const FILM = process.argv[i + 1];
  const file = join(ROOT, "films", FILM, "sound.mjs"); if (!existsSync(file)) { console.error("missing", file); process.exit(2); }
  const mod = await import(pathToFileURL(file).href);
  const S = session(mod.duration);
  await mod.default(S);
  const { N, B } = S;
  // apply silences
  for (const s of S.silences) for (const b of s.buses) for (const ch of B[b]) for (let j = Math.max(0, Math.round((s.t0 - s.ramp) * SR)); j < Math.min(N, Math.round((s.t1 + s.ramp) * SR)); j++) { const t = j / SR; const g = t < s.t0 ? (s.t0 - t) / s.ramp : t > s.t1 ? (t - s.t1) / s.ramp : 0; ch[j] *= clamp(g, 0, 1); }
  const verb = reverb(B.send, N, 0.86, 0.3, 0.34), vverb = reverb(B.vsend, N, 0.7, 0.45, 0.3);
  for (let ch = 0; ch < 2; ch++) for (let j = 0; j < N; j++) { B.sfx[ch][j] += verb[ch][j]; B.voice[ch][j] += vverb[ch][j]; }
  // ducking: sfx and ambience dip under the voices (envelope follower, 10 ms attack, 280 ms release)
  const envV = new Float32Array(N); { let e = 0; const a = Math.exp(-1 / (0.01 * SR)), rl = Math.exp(-1 / (0.28 * SR)); for (let j = 0; j < N; j++) { const x = Math.max(Math.abs(B.voice[0][j]), Math.abs(B.voice[1][j])); e = x > e ? a * e + (1 - a) * x : rl * e + (1 - rl) * x; envV[j] = e; } }
  let peakV = 1e-6; for (const v of envV) peakV = Math.max(peakV, v);
  for (const b of ["sfx", "amb"]) for (const ch of B[b]) for (let j = 0; j < N; j++) ch[j] *= 1 - S.duckDepth * Math.min(1, envV[j] / (peakV * 0.35));
  // fades: 10 ms in, 60 ms out (the loop restarts clean)
  for (const b of ["voice", "sfx", "amb"]) for (const ch of B[b]) for (let j = 0; j < N; j++) { const t = j / SR; ch[j] *= Math.min(1, t / 0.01, (S.duration - t) / 0.06); }
  const out = join(ROOT, "films", FILM, "out/audio"); mkdirSync(out, { recursive: true });
  const sum = (parts) => { const o = [new Float32Array(N), new Float32Array(N)]; for (const [b, g] of parts) for (let ch = 0; ch < 2; ch++) for (let j = 0; j < N; j++) o[ch][j] += B[b][ch][j] * g; return o; };
  const peakOf = b => { let p = 0; for (const ch of b) for (const v of ch) p = Math.max(p, Math.abs(v)); return p; };
  // soft-clip safety before loudness normalisation
  const full = sum([["voice", 1], ["sfx", 1], ["amb", 1]]); const pk = peakOf(full); const pre = pk > 0.95 ? 0.95 / pk : 1;
  writeWav(join(out, "_full_raw.wav"), full, N, pre);
  const r1 = master(join(out, "_full_raw.wav"), join(out, "mix.wav"), -14);
  // stems at the same gain as the master (sum ≈ mix.wav before the true-peak limiter)
  const lin = pre * 10 ** ((-14 - Number(r1.input_i)) / 20);
  writeWav(join(out, "voix.wav"), sum([["voice", 1]]), N, lin); writeWav(join(out, "sfx.wav"), sum([["sfx", 1]]), N, lin); writeWav(join(out, "ambiance.wav"), sum([["amb", 1]]), N, lin);
  // platform version: voices intact, effects a little lower, ambience beds much lower, quieter master (room for a track)
  const plat = sum([["voice", 1], ["sfx", 0.8], ["amb", 0.45]]); const pk2 = peakOf(plat);
  writeWav(join(out, "_plat_raw.wav"), plat, N, pk2 > 0.95 ? 0.95 / pk2 : 1);
  const r2 = master(join(out, "_plat_raw.wav"), join(out, "mix_plateforme.wav"), -16);
  writeFileSync(join(out, "cues.json"), JSON.stringify({ duration: S.duration, markers: S.markers.sort((a, b) => a.t - b.t) }, null, 2));
  console.log(`${FILM}: mix ${r1.input_i} → −14 LUFS (TP ${r1.input_tp}) · plateforme ${r2.input_i} → −16 LUFS`);
}
