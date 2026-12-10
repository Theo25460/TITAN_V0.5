// Film 05 — LA VIE N'A PAS DE BARRE D'XP: one brand voice (v5_voice, cut phrase by phrase), synthesised sound design,
// no music. Game world = bright UI, XP, level-up. Real world = breath, steps, a dead town at dawn, silence.
// From 9 s the cuts sit on a 120 BPM grid (one beat = 0.5 s); rise 17–20 s; drop on the signature at 20.0 s.
import { VOICE, T, DURATION, GRID0, BEAT } from "./timeline.mjs";
export const duration = DURATION;

export default async function (S) {
  /* ---------- voice: one take, eight phrases placed on the picture ---------- */
  for (const v of VOICE) S.voice("v5_voice", v.at, { from: v.from, to: v.to, gain: v.id === "regles" ? 1.12 : 1, send: v.id === "vraie" ? 0.03 : 0.07 });

  /* ---------- 1. the game world (0–3 s) ---------- */
  S.ambWind(0, T.cut, { g: 0.05 });
  S.ambBirdsDawn(0, T.cut, { g: 0.08 });
  S.run(0.08, 1.2, { spm: 190, g: 0.16, surface: "grass" });
  S.ui(0.35, { g: 0.07, f: 1200, pan: -0.3 });                     // the quest panel
  S.whoosh(0.95, 0.12, { g: 0.2, f0: 500, f1: 2000 });               // cut G1 → G2
  S.impact(T.touch, { g: 0.32, f0: 80, body: 0.5, crack: 0.5, len: 0.8, send: 0.3 }); // hand on the banner
  S.xp(T.touch + 0.04, { g: 0.2 }); S.ui(T.touch + 0.25, { g: 0.08, f: 1500 }); // « Quête accomplie », +150 XP
  S.counter(T.xpFill[0], T.xpFill[1], { n: 12, g: 0.045 });
  S.whoosh(1.95, 0.12, { g: 0.18, f0: 600, f1: 2400, pan0: 0.4, pan1: -0.4 }); // cut G2 → G3
  S.levelUp(T.levelUp, { g: 0.28 }); S.mark(T.levelUp, "level up 12 → 13");
  S.shimmer(T.gear, 0.5, { g: 0.14 }); S.zap(T.gear + 0.02, 0.25, { g: 0.12 }); // the bracer appears
  S.ui(T.gear + 0.15, { g: 0.08, f: 1100, pan: -0.4 });             // item card

  /* ---------- 2. the match cut: the real world (3–6 s) ---------- */
  S.suck(T.cut, 0.35, { g: 0.22 });                                // the game is sucked out…
  S.mark(T.cut, "match cut — game → real");
  S.ambTown(T.cut, 4.4, { g: 0.14, birds: false });
  S.ambWind(T.cut, 4.4, { g: 0.09 });
  S.breath(T.cut + 0.02, { kind: "pant", g: 0.32 }); S.breath(3.38, { kind: "pant", g: 0.28 });
  S.step(3.05, { g: 0.3 }); S.step(3.32, { g: 0.24 });             // the last two strides
  S.tick(T.watchBeep, { g: 0.06, f: 3200 }); S.tick(T.watchBeep + 0.09, { g: 0.05, f: 3200 }); // the watch stops: a dry beep, no reward
  S.cloth(T.armDown, 0.3, { g: 0.1 });
  // « Dans la vraie vie ? » … then nothing: the town drops out, only her breathing stays (voice bus)
  S.silence(T.silence[0], T.silence[1] - 0.25, { buses: ["sfx", "amb"], ramp: 0.15 });
  S.mark(T.silence[0], "silence — only breath");
  S.breath(4.55, { kind: "out", g: 0.26, len: 0.7 }); S.breath(5.2, { kind: "in", g: 0.2 });
  S.ambTown(5.55, 9.1, { g: 0.11, birds: false });               // the town comes back, quietly
  S.ambTown(9.0, 17.05, { g: 0.045, birds: false });              // under the montage: barely there
  S.ambTown(16.95, 19.5, { g: 0.07, birds: false });
  S.ambBirdsDawn(5.6, 9.0, { g: 0.05 });

  /* ---------- 3. the phone: the world starts to change (6–9 s) ---------- */
  S.cloth(T.phoneUp, 0.35, { g: 0.12 });
  S.notif(T.screenOn, { g: 0.12, f: 1180 }); S.mark(T.screenOn, "screen on");
  S.ui(T.hud1, { g: 0.07, f: 1600, pan: 0.3 }); S.ui(T.hud1 + 0.2, { g: 0.06, f: 1900, pan: -0.2 }); // HUD lines
  S.tick(6.8, { g: 0.05, f: 2600 });                               // tag « Course à pied »
  S.whoosh(T.hero - 0.12, 0.2, { g: 0.2, f0: 300, f1: 1800 });     // cut to the wide shot
  S.shimmer(T.barDraw[0], 1.1, { g: 0.09 });                       // the XP bar draws itself in the air
  S.counter(T.barDraw[0] + 0.45, T.barDraw[1], { n: 8, g: 0.035, f0: 1600, f1: 2300 });
  for (let i = 0; i < 6; i++) S.tick(T.lamps + i * 0.09, { g: 0.03, f: 1800 + i * 120, pan: -0.5 + i * 0.2 }); // lamps flip to cyan
  S.wings(7.75, 0.9, { g: 0.22, birds: 5, pan: -0.3 });           // pigeons take off
  S.riser(7.9, GRID0, { g: 0.18, f0: 250, f1: 3500 });
  S.suck(GRID0, 0.4, { g: 0.2 });

  /* ---------- 4. the feature montage on the 120 BPM grid (9–17 s) ---------- */
  const M = T.m;
  const cuts = [["seance", M.seance], ["moment", M.moment], ["defis", M.defis], ["classement", M.classement], ["aventure", M.aventure], ["quetes", M.quetes], ["progres", M.progres], ["qg", M.qg]];
  cuts.forEach(([k, t], i) => {
    S.whoosh(t - 0.11, 0.16, { g: 0.22, f0: 500, f1: 2800, pan0: i % 2 ? 0.5 : -0.5, pan1: i % 2 ? -0.5 : 0.5, q: 1.6 });
    S.thud(t, { g: 0.22, f: 60 });
    S.tick(t + 0.02, { g: 0.07, f: 2600 }); S.tick(t + 0.12, { g: 0.04, f: 3100 }); // the keyword snaps up
    S.mark(t, "cut — " + k);
  });
  // ticks on the off-beats keep the grid audible without music
  for (let t = GRID0 + BEAT / 2; t < M.out; t += BEAT) S.tick(t, { g: 0.018, f: 4200, pan: 0.35 });
  S.ui(9.45, { g: 0.06, f: 1300 });                                // « Manuel / GPX-Garmin »
  S.xp(M.moment + 0.18, { g: 0.22 }); S.counter(M.moment + 0.2, M.moment + 0.75, { n: 10, g: 0.04 }); // +260 XP
  S.levelUp(M.moment + 0.8, { g: 0.13 });                          // « Niveau 15 atteint »
  S.ui(M.defis + 0.35, { g: 0.06, f: 1000 });
  S.ui(M.classement + 0.4, { g: 0.06, f: 1150 });
  S.shimmer(M.aventure + 0.1, 0.6, { g: 0.06 });                   // the map
  S.ui(M.quetes + 0.25, { g: 0.06, f: 1250 });
  S.counter(M.progres + 0.05, M.progres + 0.4, { n: 6, g: 0.035 }); // stats
  S.notif(M.qg + 0.2, { g: 0.07, f: 1240 });
  // 16.0–16.5 she lowers the phone; 16.55 she runs again
  S.cloth(16.05, 0.3, { g: 0.1 }); S.breath(16.3, { kind: "in", g: 0.22 });
  S.run(16.55, 17.0, { spm: 172, g: 0.22 });

  /* ---------- 5. the athletes, the final rise (17–19.5 s) ---------- */
  S.whoosh(T.a.bike - 0.1, 0.2, { g: 0.24 }); S.bike(T.a.bike, 0.55, { g: 0.2 }); S.freewheel(T.a.bike + 0.2, 0.3, { g: 0.08 });
  S.whoosh(T.a.lift - 0.1, 0.2, { g: 0.22, pan0: 0.5, pan1: -0.5 }); S.breath(T.a.lift + 0.1, { kind: "effort", g: 0.2, pitch: 0.8 }); S.weights(T.a.lift + 0.38, { g: 0.32 });
  S.whoosh(T.a.climb - 0.1, 0.2, { g: 0.22 }); S.cloth(T.a.climb + 0.1, 0.3, { g: 0.14 }); S.swish(T.a.climb + 0.3, { g: 0.16 }); S.thud(T.a.climb + 0.42, { g: 0.2, f: 90 });
  S.whoosh(T.a.all - 0.1, 0.22, { g: 0.24 }); S.run(T.a.all, 19.3, { spm: 176, g: 0.17 }); S.bike(T.a.all + 0.1, 0.8, { g: 0.12 });
  S.counter(18.45, 19.4, { n: 16, g: 0.04, f0: 1500, f1: 3200 }); // the bar fills to 100 %
  S.riser(17.0, 19.92, { g: 0.24, f0: 180, f1: 7000 });
  S.heartbeat(17.6, { g: 0.18, bpm: 120, n: 4 });                  // pulse on the beat, under the rise
  S.mark(17.0, "final rise"); S.mark(T.black, "black");
  S.silence(19.5, 19.97, { buses: ["amb"], ramp: 0.05 });
  S.suck(19.97, 0.45, { g: 0.32 });

  /* ---------- 6. the brand (19.5–23 s) ---------- */
  S.xp(19.55, { g: 0.12, f: 1320 });                               // the mark
  S.impact(T.drop, { g: 0.85, f0: 46, body: 1, crack: 0.7, len: 2.2, send: 0.5 }); // the drop: « CHANGE LES RÈGLES DU JEU. »
  S.boom(T.drop, { g: 0.5, f0: 80, f1: 28, len: 2.4 });
  S.mark(T.drop, "drop — signature");
  S.shimmer(T.drop + 0.05, 0.8, { g: 0.06 });
  S.ui(T.mark + 0.85, { g: 0.07, f: 1000 }); S.mark(T.mark + 0.85, "CTA");
  S.ambWind(20.2, DURATION, { g: 0.04 });
}
