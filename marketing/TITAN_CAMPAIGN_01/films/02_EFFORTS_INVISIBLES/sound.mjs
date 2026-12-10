// Film 02 — LES EFFORTS INVISIBLES — sound design (no music: silence and matter).
// The voice is the only take v2_voice (Corinne), cut phrase by phrase with from/to (same table as the captions).
import { DURATION, VO, K, T, BEAT } from "./timeline.mjs";

export const duration = DURATION;

export default async function (S) {
  /* ---------- voice ---------- */
  for (const L of VO) S.voice(L.key, L.at, { from: L.from, to: L.to, gain: 1, send: 0.06, fadeIn: 0.01, fadeOut: 0.06 });

  /* ---------- 0 – 4 s : the bedroom, then the hall (near silence) ---------- */
  S.ambRoom(0, 2.0, { g: 0.035 });
  S.alarm(K.alarmOn, { g: 0.13, groups: 1, f: 2050 });          // one group of beeps…
  S.alarm(K.alarmOn + 0.5, { g: 0.13, groups: 1, f: 2050 });    // …and the start of the next one, cut by the hand
  S.silence(K.slap + 0.01, K.slap + 0.4, { buses: ["sfx"], ramp: 0.004 });
  S.thud(K.slap, { g: 0.32, f: 85 });                           // palm on the clock
  S.cloth(K.slap - 0.25, 0.5, { g: 0.12, pan: 0.2 });          // the sheet
  S.breath(1.75, { kind: "sigh", g: 0.12, len: 0.9 });          // awake
  S.ambRoom(2.0, 3.62, { g: 0.03 });                            // hall: a quieter room
  S.cloth(2.05, 0.3, { g: 0.08, pan: -0.15 });
  S.lace(K.pull1 - 0.08, 0.32, { g: 0.26, pan: -0.1 });         // first pull
  S.lace(2.85, 0.2, { g: 0.12, pan: 0.1 });
  S.lace(K.pull2 - 0.06, 0.4, { g: 0.3, pan: 0.05 });           // the bow, pulled tight
  S.cloth(3.5, 0.25, { g: 0.07 });
  // 3.62 – 4.0 : total silence, then the hard cut into the rain
  S.silence(3.62, K.rainIn, { buses: ["sfx", "amb"], ramp: 0.03 });

  /* ---------- 4 – 8 s : night, rain, the moment of weakness ---------- */
  S.ambRain(3.5, 8.0, { g: 0.24, intensity: 0.85 });
  S.ambWind(3.5, 8.0, { g: 0.05 });
  S.run(K.rainIn + 0.08, K.slowFrom, { spm: 170, g: 0.3, surface: "wet" });
  // slowing down: steps further and further apart, then she stops
  for (const [tt, g] of [[5.73, 0.27], [6.0, 0.25], [6.3, 0.22], [6.62, 0.2], [6.78, 0.16]]) S.step(tt, { g, surface: "wet" });
  for (let t = 4.1; t < K.slowFrom; t += 0.36) S.breath(t, { kind: "pant", g: 0.11, len: 0.3 });
  for (let t = K.slowFrom; t < K.stopAt; t += 0.42) S.breath(t, { kind: "pant", g: 0.13, len: 0.36 });
  // hands on the knees: breath, heart, the rain closes in
  S.breath(6.95, { kind: "in", g: 0.17, len: 0.45 });
  S.breath(7.4, { kind: "out", g: 0.18, len: 0.55 });
  S.heartbeat(6.85, { g: 0.32, bpm: 128, n: 3 });
  S.breath(7.75, { kind: "in", g: 0.14, len: 0.35 });          // she straightens up…
  S.step(7.98, { g: 0.32, surface: "wet" });                    // …and goes again
  S.run(8.25, 8.667, { spm: 175, g: 0.32, surface: "wet" });

  /* ---------- 8 – 12 s : the montage (other days) — this is where a music would rise ---------- */
  // bike in the cold
  S.ambWind(T.m2Bike, T.m3Gym, { g: 0.16 }); S.bike(T.m2Bike, T.m3Gym - T.m2Bike, { g: 0.2, cadence: 88 });
  S.breath(T.m2Bike + 0.15, { kind: "out", g: 0.1 });
  // empty gym under the neon
  S.ambGym(T.m3Gym, T.m4RunGrey, { g: 0.07 }); S.breath(T.m3Gym + 0.1, { kind: "effort", g: 0.16 }); S.weights(T.m4RunGrey - 0.06, { g: 0.32 });
  // grey morning run
  S.ambTown(T.m4RunGrey, T.m5BikeLegs, { g: 0.08, birds: false }); S.run(T.m4RunGrey + 0.02, T.m5BikeLegs, { spm: 180, g: 0.26 });
  // half-beat cuts from 10.0
  S.bike(T.m5BikeLegs, T.m6GymHands - T.m5BikeLegs, { g: 0.24, cadence: 96 }); S.ambWind(T.m5BikeLegs, T.m6GymHands, { g: 0.14 });
  S.ambGym(T.m6GymHands, T.m7Feet, { g: 0.06 }); S.breath(T.m6GymHands + 0.05, { kind: "effort", g: 0.18, len: 0.3 }); S.clang(T.m6GymHands + 0.2, { f0: 330, g: 0.08, decay: 0.3 });
  S.ambTown(T.m7Feet, T.m8BikeBack, { g: 0.08, birds: false }); S.run(T.m7Feet + 0.02, T.m8BikeBack, { spm: 185, g: 0.3 });
  S.bike(T.m8BikeBack, T.m9RunFront - T.m8BikeBack, { g: 0.22, cadence: 100 }); S.ambWind(T.m8BikeBack, T.m9RunFront, { g: 0.16 }); S.freewheel(T.m8BikeBack + 0.05, 0.28, { g: 0.06 });
  S.run(T.m9RunFront + 0.02, T.arrive, { spm: 180, g: 0.3, surface: "wet" }); S.breath(T.m9RunFront + 0.05, { kind: "pant", g: 0.12 });

  /* ---------- 12 – 17 s : she stops, the phone ---------- */
  S.ambWind(T.arrive, 17.2, { g: 0.07 });
  S.ambTown(T.arrive, 17.5, { g: 0.05, birds: false });
  for (const [tt, g] of [[12.05, 0.28], [12.28, 0.24], [12.5, 0.18]]) S.step(tt, { g, surface: "wet" });
  S.breath(12.55, { kind: "pant", g: 0.15, len: 0.4 });
  S.breath(13.0, { kind: "pant", g: 0.13, len: 0.4 });
  S.cloth(13.2, 0.35, { g: 0.12, pan: 0.1 });                  // the phone out of the jacket
  S.heartbeat(13.5, { g: 0.2, bpm: 96, n: 4 });                // the heart slows down while she reads
  S.breath(14.6, { kind: "out", g: 0.1, len: 0.8 });
  S.impact(K.phoneUp + 0.05, { g: 0.12, f0: 38, crack: 0, body: 0.5, len: 1.6, send: 0.5 }); // very restrained low pulse: the screen lights up
  S.breath(K.headUp, { kind: "sigh", g: 0.16, len: 1.1 });     // she looks up

  /* ---------- 17 – 22 s : sunrise, the brand ---------- */
  S.ambBirdsDawn(16.3, 22, { g: 0.09 });
  S.ambWind(17.0, 22, { g: 0.05 });
  S.ambTown(17.3, 22, { g: 0.04, birds: false });
  S.breath(18.2, { kind: "out", g: 0.08, len: 0.9 });
  S.impact(K.logo, { g: 0.22, f0: 42, crack: 0, body: 0.7, len: 2.0, send: 0.55 }); // the one low impact: the brand block

  /* ---------- grid for the music to be added (90 BPM, see music_cue.md) ---------- */
  S.mark(0, "silence (pas de musique)");
  S.mark(K.alarmOn, "réveil 6:12");
  S.mark(K.rainIn, "coupe pluie — temps 1 de la mesure 3");
  S.mark(K.montage, "entrée musique — montée, 1 coupe/mesure-temps");
  S.mark(K.doubleTime, "coupes sur les demi-temps");
  S.mark(T.arrive, "retombée: elle s'arrête (musique se suspend)");
  S.mark(K.phoneUp, "écran TITAN — premier cyan");
  S.mark(T.sunrise, "lever de soleil — accord ouvert");
  S.mark(K.sunRim, "premier rayon chaud");
  S.mark(K.logo, "bloc marque");
  S.mark(DURATION, "fin");
  void BEAT;
}
