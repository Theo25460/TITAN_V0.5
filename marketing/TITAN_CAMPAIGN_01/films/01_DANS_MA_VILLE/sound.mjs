// Film 01 « Dans ma ville » — sound. Built with: node engine/sound.mjs --film 01_DANS_MA_VILLE
// Every instant comes from timeline.mjs (100 BPM grid, one beat = 0.6 s; the HUSS fall on beats 10-12 and 28-30).
import { DURATION, CLIPS, HUSS_TAKES, HUSS1, HUSS2, T } from "./timeline.mjs";

export const duration = DURATION;

export default async function (S) {
  /* ---------------- voices (placed by origin: the part [from, to) of the take is heard from origin + from) ---------------- */
  const say = (c, o = {}) => S.voice(CLIPS[c].key, CLIPS[c].origin + CLIPS[c].from, { from: CLIPS[c].from, to: CLIPS[c].to, send: 0.04, ...o });
  // gains level the parts of the takes (measured mean: n1 −21 dB, n2a −25.6, sauf −28.2, kevinEst −22.3, kevin −24.1,
  // pire −23.6, cette −26.2) so that the narrator keeps one even, deadpan level
  say("n1"); say("n2a", { gain: 1.6 }); say("sauf", { gain: 2.1 }); say("kevinEst", { gain: 1.15 });
  say("kevin", { send: 0.12, gain: 1.35 }); // Kevin is in the room: a little more room on his voice
  say("pire", { gain: 1.3 }); say("cette", { gain: 1.75 });

  /* ---------------- the crowd: five takes × each HUSS, layered ----------------
     Each HUSS of each take is cut at its own onset and lands on the beat (± a few ms so the attacks smear like a real
     crowd). Takes are spread in the stereo field and sent to the street reverb; three slowed/sped copies thicken it. */
  const takes = Object.keys(HUSS_TAKES);
  const PANS = [-0.65, 0.55, -0.2, 0.25, 0.75];
  const JIT = [[-0.012, 0.018, 0.006], [0.022, -0.008, 0.014], [0.0, 0.03, -0.01], [0.035, 0.004, 0.026], [-0.02, 0.012, 0.0]];
  const crowd = (hits, g, wide) => hits.forEach((h, k) => {
    takes.forEach((key, i) => {
      const { on, off } = HUSS_TAKES[key];
      S.voice(key, h + JIT[i][k] - 0.01, { from: on[k] - 0.01, to: off[k] + 0.06, gain: g * (0.78 + 0.05 * k), pan: PANS[i] * wide, send: 0.34 });
    });
    // pitched doubles: a deeper and a higher crowd (asetrate shifts pitch and length; from/to scale with it)
    for (const [key, rate, pan] of [["v1_huss_b", 0.86, -0.85], ["v1_huss_d", 0.9, 0.85], ["v1_huss_e", 1.12, 0.1]]) {
      const { on, off } = HUSS_TAKES[key];
      S.voice(key, h + 0.02, { from: (on[k] - 0.01) / rate, to: (off[k] + 0.06) / rate, af: `asetrate=${44100 * rate},aresample=48000`, gain: g * 0.42, pan: pan * wide, send: 0.42 });
    }
    // the body of the shout: chests pushing air + a low punch on the beat
    S.breath(h - 0.015, { kind: "effort", g: 0.22 * g, pan: -0.3, pitch: 0.9 });
    S.breath(h + 0.01, { kind: "effort", g: 0.18 * g, pan: 0.35, pitch: 1.15 });
    S.impact(h, { g: 0.32 + 0.08 * k, f0: 52, crack: 0.25, body: 0.9, len: 0.9, send: 0.25 });
    S.mark(h, `HUSS ${k + 1}`);
  });

  /* ---------------- 0 – 7.8 s · the town ---------------- */
  S.ambTown(0, T.scratch, { g: 0.13 });
  S.whoosh(0, 2.3, { f0: 2600, f1: 300, g: 0.42, pan0: 0.4, pan1: -0.2, q: 1 }); // the dive from the sky
  S.thud(2.3, { g: 0.35, f: 60 }); S.mark(2.3, "camera lands");
  S.run(1.25, 3.0, { spm: 172, g: 0.26 });
  S.breath(1.6, { kind: "pant", g: 0.12 }); S.breath(2.2, { kind: "pant", g: 0.12 });
  S.xp(T.xpRunner, { g: 0.2 }); S.counter(T.xpRunner + 0.05, T.xpRunner + 0.35, { n: 8, g: 0.04 }); S.mark(T.xpRunner, "XP bar on « l'expérience »");
  // push-ups (3.0 – 3.9)
  S.swish(3.0, { g: 0.22 });
  for (const tt of [3.05, 3.47]) S.breath(tt, { kind: "effort", g: 0.24, pitch: 0.95 });
  S.levelUp(T.lvlPush, { g: 0.26 }); S.mark(T.lvlPush, "NIV. 7");
  // bike (3.9 – 4.8)
  S.swish(3.9, { g: 0.22, pan: 0.3 });
  S.bike(3.9, 0.95, { g: 0.22, cadence: 100 }); S.freewheel(4.45, 0.4, { g: 0.1 });
  S.levelUp(T.lvlBike, { g: 0.26, f: 1174.7 }); S.mark(T.lvlBike, "NIV. 12");
  // finish line (4.8 – 5.4)
  S.swish(4.8, { g: 0.22, pan: -0.3 });
  S.run(4.8, 5.05, { spm: 190, g: 0.26 });
  S.crack(T.ribbon, { g: 0.18 }); S.ambCrowd(4.6, 5.5, { g: 0.07 });
  S.levelUp(T.lvlFinish, { g: 0.26, f: 1318.5 }); S.mark(T.lvlFinish, "NIV. 4");
  // « fait… » the whole town takes a breath
  S.breath(T.inhale + 0.05, { kind: "in", g: 0.3, len: 0.5, pan: -0.3 });
  S.breath(T.inhale + 0.1, { kind: "in", g: 0.26, len: 0.45, pan: 0.35, pitch: 1.2 });
  S.riser(T.inhale, HUSS1[0], { g: 0.14, f0: 400, f1: 3000 });
  // HUSS ! HUSS ! HUSS !
  crowd(HUSS1, 0.78, 1);
  S.ambCrowd(HUSS1[0], T.scratch, { g: 0.1 });
  S.rattle(HUSS1[0], 0.7, { g: 0.2 }); S.rattle(HUSS1[1], 0.7, { g: 0.24 }); S.rattle(HUSS1[2], 0.6, { g: 0.26 });
  S.wings(HUSS1[1] + 0.05, 1.1, { g: 0.3, birds: 7, pan: 0.2 });
  S.wings(HUSS1[2] + 0.06, 0.7, { g: 0.3, birds: 6, pan: -0.3 });
  S.whoosh(HUSS1[2] - 0.12, 0.22, { f0: 300, f1: 3200, g: 0.3 }); // crash zoom on Bernard

  /* ---------------- 7.8 – 14.35 s · Kevin's living room ---------------- */
  S.scratch(T.scratch, { g: 0.5 }); S.mark(T.scratch, "scratch · cut to Kevin");
  const tv = (a, b, g) => { S.ambRoom(a, b, { g: 0.07 }); S.ambCrowd(a, b, { g }); }; // room tone + the football match on TV
  tv(T.scratch + 0.05, T.silence0, 0.025);
  S.tick(T.tagKevin, { g: 0.1, f: 1500 }); S.mark(T.tagKevin, "NIV. 1 over Kevin");
  for (const tt of [8.62, 9.0, 10.95]) S.crack(tt, { g: 0.07, pan: 0.1 }); // chips
  S.tick(10.62, { g: 0.04, f: 3200 }); // the spider lets go
  // the awkward silence: only crickets
  S.silence(T.silence0, T.silence1, { buses: ["sfx"], ramp: 0.03 });
  S.crickets(T.silence0 - 0.05, T.silence1 - T.silence0 + 0.35, { g: 0.1 }); S.mark(T.silence0, "silence · crickets");
  tv(T.silence1, T.door, 0.02);
  S.flop(12.32, { g: 0.25 }); // the sigh sinks him into the sofa
  S.vibrate(T.notif, 0.5, { g: 0.3 }); S.notif(T.notif + 0.02, { g: 0.26 }); S.mark(T.notif, "notification");
  S.ui(14.65, { g: 0.1 });
  S.boing(15.0, { g: 0.22, f: 260 }); // Kevin's face
  S.cloth(15.3, 0.12, { g: 0.3 }); S.lace(15.34, 0.08, { g: 0.32 }); S.thud(T.shoes, { g: 0.35, f: 90 }); S.mark(T.shoes, "shoes on");

  /* ---------------- 15.6 – 18.4 s · Kevin runs, the town turns ---------------- */
  S.impact(T.door, { g: 0.6, f0: 70, crack: 0.8, body: 0.7, len: 1.0, send: 0.3 }); S.mark(T.door, "door");
  S.ambTown(T.door, T.app + 0.3, { g: 0.13, birds: false }); S.ambTown(T.app, T.end + 0.2, { g: 0.06, birds: false });
  S.run(T.door + 0.1, T.crossLine + 0.2, { spm: 200, g: 0.28 });
  S.breath(15.95, { kind: "pant", g: 0.14 });
  S.crack(T.crossLine, { g: 0.12 });
  S.xp(T.xpKevin0, { g: 0.2 }); S.counter(T.xpKevin0, T.xpKevin1, { n: 10, g: 0.045 });
  S.breath(16.5, { kind: "in", g: 0.26, len: 0.3, pan: 0.2 }); // the town inhales, again
  crowd(HUSS2, 0.85, 1);
  S.ambCrowd(HUSS2[0], T.app, { g: 0.12 });
  [[0, -0.5], [0.05, 0.45], [0.11, 0]].forEach(([d, p]) => S.popper(T.confetti + d, { g: 0.42, pan: p }));
  S.popper(HUSS2[2] + 0.02, { g: 0.38, pan: 0.2 });
  S.rattle(HUSS2[0], 0.7, { g: 0.2 }); S.rattle(HUSS2[1], 0.7, { g: 0.24 });
  S.wings(HUSS2[1] + 0.05, 0.9, { g: 0.28, birds: 6, pan: -0.2 });
  S.levelUp(T.lvlKevin + 0.03, { g: 0.32 }); S.mark(T.lvlKevin, "NIV. 2");

  /* ---------------- 18.4 – 22 s · the real app, end card ---------------- */
  S.whoosh(T.app - 0.06, 0.3, { f0: 500, f1: 4000, g: 0.4 }); S.mark(T.app, "whip to the app");
  S.ui(T.app + 0.32, { g: 0.12 }); S.xp(T.app + 0.42, { g: 0.16 }); S.counter(T.app + 0.45, T.app + 0.85, { n: 9, g: 0.035 });
  S.swish(T.end, { g: 0.2 }); S.shimmer(T.end + 0.1, 0.8, { g: 0.08 }); S.xp(T.end + 0.12, { g: 0.14, f: 1318.5 }); S.mark(T.end, "end card");
  S.ambTown(T.end, DURATION, { g: 0.07, birds: true });

}
