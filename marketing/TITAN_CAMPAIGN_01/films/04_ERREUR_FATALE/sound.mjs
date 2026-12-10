// Film 04 — L'ERREUR FATALE: voices (cut from the two takes), synthesised sound design, no music (128 BPM grid).
import { VO, K, DURATION } from "./timeline.mjs";
export const duration = DURATION;

export default async function (S) {
  const v = (P, o = {}) => S.voice(P.key, P.at, { from: P.from, to: P.to, ...o });
  /* ---------- voices ---------- */
  v(VO.zakA, { pan: 0.12 }); v(VO.zakB, { pan: 0.12 });
  v(VO.lea1, { gain: 1.3, pan: -0.12 });
  v(VO.zak2, { gain: 0.72, send: 0.05 });               // at the gym: drier, closer
  v(VO.zakBreath, { gain: 0.85, pan: 0.15 });            // panting as they collapse
  v(VO.lea2, { gain: 2.3, pan: -0.15, af: "highpass=f=180,lowpass=f=7000" }); // muffled a little: she is typing it
  v(VO.zak3, { gain: 2.1, pan: 0.1, send: 0.04 });

  /* ---------- 1. the sofa, evening ---------- */
  S.ambRoom(0, K.freeze + 0.02, { g: 0.08 });
  S.cloth(0.25, 0.35, { g: 0.12, pan: 0.2 });           // Zak turns to her
  S.ui(2.75, { g: 0.08, pan: -0.2 }); S.ui(2.85, { g: 0.07, pan: 0.2 }); // both tap "install"
  // freeze frame: record scratch, then the room goes dead
  S.scratch(K.freeze, { g: 0.55 }); S.mark(K.freeze, "freeze — scratch (beat 7)");
  S.thud(K.freeze + 0.02, { g: 0.35, f: 60 });
  S.silence(K.freeze + 0.03, K.card - 0.02, { buses: ["amb"] });
  S.tape(K.card - 0.3, { g: 0.45 });                    // tape stop into the card
  S.impact(K.card, { g: 0.4, f0: 50, crack: 0.3, body: 0.8, len: 0.9, send: 0.2 }); S.mark(K.card, "card « 3 jours plus tard. »");

  /* ---------- 2. POV + the look ---------- */
  S.whoosh(K.pov - 0.12, 0.22, { g: 0.25, f0: 600, f1: 2600 });
  S.ambRoom(K.pov, K.run, { g: 0.05 });
  S.ui(K.pov + 0.42, { g: 0.1, f: 1100 });             // thumb presses
  S.counter(K.pov + 0.6, K.pov + 0.95, { n: 7, g: 0.035, f0: 1800, f1: 2400 }); // scroll ticks
  S.dramatic(K.dramatic, { g: 0.5 }); S.mark(K.dramatic, "dramatic zoom on Zak (beat 13)");
  S.heartbeat(K.dramatic + 0.1, { g: 0.35, bpm: 128, n: 2 });
  S.tick(K.twitch1, { g: 0.12, f: 3200 }); S.tick(K.twitch2, { g: 0.12, f: 3400 }); // brow twitches
  S.boing(6.78, { g: 0.12, f: 520 });                   // the big sweat drop appears

  /* ---------- 3. montage ---------- */
  S.whoosh(K.run - 0.16, 0.28, { g: 0.5, pan0: 0.7, pan1: -0.7 }); S.mark(K.run, "montage starts (beat 15)");
  S.ambTown(K.run, K.split, { g: 0.13, birds: false });
  S.run(K.run + 0.02, K.bike, { spm: 172, g: 0.32 });
  S.breath(K.run + 0.3, { kind: "out", g: 0.12, pitch: 1.1 }); S.breath(K.run + 0.65, { kind: "in", g: 0.1, pitch: 1.1 });
  S.whoosh(K.bike - 0.12, 0.24, { g: 0.4, pan0: -0.6, pan1: 0.6, f0: 300, f1: 1800 }); S.mark(K.bike, "Léa bike (beat 17)");
  S.bike(K.bike, K.runPhone, { g: 0.28, cadence: 96 });
  S.whoosh(K.runPhone - 0.12, 0.24, { g: 0.4, pan0: 0.6, pan1: -0.6 }); S.mark(K.runPhone, "Zak runs, phone (beat 19)");
  S.run(K.runPhone, K.split, { spm: 176, g: 0.3 });
  S.swish(K.split - 0.08, { g: 0.45 }); S.mark(K.split, "split-screen (beat 21)");
  S.bike(K.split, K.leaEyes + 0.4, { g: 0.13, cadence: 100 });
  S.ambGym(K.split, K.leaEyes, { g: 0.09 });
  S.xp(K.leaDing, { g: 0.2, f: 1568, pan: -0.3 }); S.xp(K.leaDing + 0.09, { g: 0.16, f: 2093, pan: -0.3 }); // her phone pings
  S.cloth(10.15, 0.3, { g: 0.12 }); S.cloth(10.78, 0.3, { g: 0.12 }); S.cloth(11.41, 0.3, { g: 0.12 }); // curls
  S.swish(K.leaEyes - 0.06, { g: 0.35 }); S.mark(K.leaEyes, "Léa narrows her eyes (beat 25)");
  S.tick(K.leaEyes + 0.12, { g: 0.1, f: 2600 });

  /* ---------- 4. the collapse ---------- */
  S.whoosh(K.flopStart, 0.28, { g: 0.35, f0: 1400, f1: 250, pan0: 0, pan1: 0 }); S.mark(K.flopStart, "collapse (beat 26)");
  S.flop(K.flopLand, { g: 0.75 }); S.flop(K.flopLand + 0.05, { g: 0.55 });
  S.boing(K.flopLand + 0.03, { g: 0.22, f: 210 });      // the pillow takes off
  S.boing(K.cushionLand, { g: 0.3, f: 150 }); S.mark(K.cushionLand, "pillow lands on Zak (beat 28)");
  S.ambRoom(K.flopStart, K.product, { g: 0.07 });
  for (let i = 0; i < 6; i++) S.tick(K.typeStart + 0.04 + i * 0.045, { g: 0.06, f: 2200 + (i % 3) * 300, pan: -0.3 }); // Léa types
  S.notif(K.notif, { g: 0.3, pan: 0.15 }); S.vibrate(K.notif, 0.45, { g: 0.32 }); S.mark(K.notif, "notification");
  S.ui(K.bubble, { g: 0.12, f: 1300 });                 // bubble pops
  S.boing(15.88, { g: 0.12, f: 330 });                  // Léa's jaw drops
  S.mark(K.zakNo, "« Certainement pas. »");

  /* ---------- 5. the real app + end card ---------- */
  S.whoosh(K.product - 0.14, 0.26, { g: 0.4, f0: 500, f1: 3000 }); S.mark(K.product, "product (beat 35)");
  S.impact(K.product, { g: 0.3, f0: 55, crack: 0.2, body: 0.6, len: 0.8, send: 0.2 });
  S.xp(K.product + 0.12, { g: 0.16 });
  S.swish(K.swipe, { g: 0.3 }); S.ui(K.swipe + 0.2, { g: 0.1 }); S.mark(K.swipe, "swipe → défis");
  S.whoosh(K.end - 0.12, 0.24, { g: 0.25 }); S.mark(K.end, "end card (beat 38)");
  S.ambRoom(K.end, DURATION, { g: 0.05 });
  S.xp(K.end + 0.12, { g: 0.18, f: 1318.5 });
  S.levelUp(K.end + 0.95, { g: 0.16 });
  S.tick(18.6, { g: 0.06, f: 2600 }); S.tick(19.3, { g: 0.06, f: 2400 }); // side-eyes
}
