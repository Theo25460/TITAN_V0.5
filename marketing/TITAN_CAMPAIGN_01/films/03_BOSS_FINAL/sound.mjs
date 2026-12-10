// Film 03 — LE BOSS FINAL: voices, creature voice, sound design and silences (no music: see music_cue.md).
import { T, NARR, DURATION, BOSS_AF, BOSS_RATE, XP, b } from "./timeline.mjs";
export const duration = DURATION;

export default async function (S) {
  /* ---------- beds ---------- */
  S.ambArena(0, T.cut14 + 0.2, { g: 0.3 });
  S.ambWind(T.dissolve0, DURATION, { g: 0.07 });
  // a low drone under the opening (the creature breathes): two slow swells
  for (const [t0, len] of [[0, 3.3], [4.6, 2.6]]) { let ph = 0; S.add("amb", t0, len, t => { ph += 2 * Math.PI * (36 + 2 * Math.sin(t * 0.8)) / S.SR; return Math.tanh(Math.sin(ph) * 1.6) * 0.3 * Math.sin(Math.PI * t / len) ** 1.2; }, { gain: 0.5, send: 0.2 }); }

  /* ---------- 1. the arena ---------- */
  S.mark(0, "ouverture — arène, plan large");
  S.boom(0.04, { g: 0.55, f0: 70, f1: 26, len: 2.6 });
  S.voice("v3_boss", T.bossVoice, { af: BOSS_AF, gain: 3.4, send: 0.3 });
  S.growl(T.bossVoice + 0.05, 1.3, { g: 0.22, f: 46 }); // doubles « Encore… »
  S.growl(T.bossVoice + 1.45 / BOSS_RATE, 0.75, { g: 0.2, f: 42 }); // doubles « demain ? »
  S.whoosh(T.cut2 - 0.15, 0.7, { f0: 200, f1: 900, g: 0.25, pan0: -0.4, pan1: 0.4 });
  S.mark(T.cut2, "coupe — plongée");
  S.growl(2.8, 0.6, { g: 0.3, f: 38 }); // the creature's breath out after the question
  S.breath(1.0, { kind: "in", g: 0.12 });

  /* ---------- 2. the shoes ---------- */
  S.mark(T.cut3, "coupe — gros plan chaussures (temps fort)");
  S.cloth(T.cut3 + 0.02, 0.35, { g: 0.25 });
  S.voice("v3_narr", NARR.n1.at, { from: NARR.n1.from, to: NARR.n1.to, gain: 1.0, send: 0.12 });
  S.lace(T.lacePull - 0.14, 0.32, { g: 0.35, pan: -0.1 });
  S.lace(T.laceTug - 0.03, 0.1, { g: 0.75, pan: 0.1 }); S.swish(T.laceTug - 0.02, { g: 0.3 }); S.thud(T.laceTug + 0.02, { g: 0.35, f: 90 });
  S.mark(T.laceTug, "lacet serré — coup sec");
  S.cloth(T.cut4 + 0.35, 0.45, { g: 0.22 }); S.step(T.cut4 + 0.72, { g: 0.3, surface: "gym" }); S.step(T.cut4 + 1.0, { g: 0.32, surface: "gym" });
  S.ui(T.hudHero, { g: 0.14, f: 820 }); S.ui(T.hudHero + 0.12, { g: 0.1, f: 1240 }); S.counter(T.hudHero + 0.1, T.hudHero + 0.55, { n: 9, g: 0.035 });

  /* ---------- the bar fills the screen ---------- */
  S.mark(T.cut5, "coupe — la créature se dresse");
  S.riser(T.cut5 - 0.6, T.cut5, { g: 0.18, f0: 200, f1: 2500 });
  S.impact(T.cut5, { g: 0.5, f0: 44, crack: 0.2, len: 1.6 });
  S.counter(T.barFill, T.barFill + 0.75, { n: 18, g: 0.045, f0: 700, f1: 1500 });
  S.growl(T.bossRoar, 1.15, { g: 0.75, f: 40 }); S.growl(T.bossRoar + 0.02, 1.0, { g: 0.35, f: 61 }); S.boom(T.bossRoar, { g: 0.5 });
  S.mark(T.bossRoar, "rugissement");
  S.ui(T.barDock, { g: 0.12, f: 600 }); S.whoosh(T.barDock - 0.05, 0.3, { f0: 800, f1: 3000, g: 0.15 });
  S.suck(T.cut6, 0.55, { g: 0.35 });

  /* ---------- 3. attacks ---------- */
  S.mark(T.cut6, "attaque 1 — course (début de la montée)");
  S.run(T.cut6 + 0.02, T.cut7 + 0.8, { spm: 190, g: 0.4, surface: "gym" });
  S.breath(T.cut6 + 0.1, { kind: "pant", g: 0.16 }); S.breath(T.cut6 + 0.55, { kind: "pant", g: 0.14 });
  S.impact(T.footStrike, { g: 0.55, f0: 70, crack: 0.5, len: 1.0 }); S.zap(T.footStrike, 0.5, { g: 0.25 });
  S.whoosh(T.footStrike, T.hit1 - T.footStrike + 0.1, { f0: 300, f1: 3200, g: 0.55, pan0: 0.3, pan1: -0.1, q: 1.0 });
  S.mark(T.footStrike, "onde cyan");
  S.impact(T.hit1, { g: 1.0, f0: 50, len: 1.6 }); S.boom(T.hit1, { g: 0.55 }); S.crack(T.hit1 + 0.03, { g: 0.4 }); S.growl(T.hit1 + 0.08, 0.6, { g: 0.4, f: 52 });
  S.mark(T.hit1, "impact 1 — 100 → 74 %");

  S.mark(T.cut8, "attaque 2 — musculation");
  S.clang(T.cut8 + 0.1, { f0: 420, g: 0.12, decay: 0.3 }); S.breath(T.cut8 + 0.06, { kind: "effort", g: 0.28 });
  S.cloth(T.cut8 + 0.4, 0.3, { g: 0.2 }); S.clang(T.cut8 + 0.43, { f0: 380, g: 0.1, decay: 0.25 });
  S.breath(T.cut8 + 0.62, { kind: "effort", g: 0.32, pitch: 1.05 });
  S.mark(T.pressLock, "barre verrouillée au-dessus de la tête");
  S.suck(T.barDrop, 0.45, { g: 0.4 });
  S.weights(T.barDrop, { g: 1.0 }); S.impact(T.barDrop, { g: 0.9, f0: 46, crack: 0.8, len: 1.5 }); S.boom(T.barDrop + 0.01, { g: 0.5 });
  S.mark(T.barDrop, "impact barre au sol (temps fort)");
  S.whoosh(T.barDrop + 0.02, 0.2, { f0: 600, f1: 2400, g: 0.3 });
  S.impact(T.hit2, { g: 0.85, f0: 52, len: 1.3 }); S.crack(T.hit2 + 0.02, { g: 0.5 }); S.growl(T.hit2 + 0.06, 0.55, { g: 0.45, f: 56 });
  S.mark(T.hit2, "impact 2 — 74 → 46 %");

  S.mark(T.cut10, "attaque 3 — montée à vélo (double temps)");
  S.bike(T.cut10, T.cut11 - T.cut10 + 0.1, { g: 0.3, cadence: 92 }); S.breath(T.cut10 + 0.3, { kind: "pant", g: 0.14 }); S.breath(T.cut10 + 0.9, { kind: "effort", g: 0.22 });
  S.riser(T.cut10 + 0.1, T.cut12, { g: 0.18, f0: 250, f1: 5000 });
  T.pedal.forEach((p, i) => { S.crack(p, { g: 0.45 + i * 0.15, pan: (i - 1) * 0.3 }); S.impact(p, { g: 0.35 + i * 0.15, f0: 60 - i * 6, crack: 0.3, len: 0.9 }); S.zap(p, 0.25, { g: 0.12 }); S.mark(p, `coup de pédale ${i + 1} — fissure`); });
  S.growl(T.cut11 + 0.05, 0.7, { g: 0.55, f: 68 }); S.shatter(T.pedal[2] + 0.04, { g: 0.25, len: 0.6 });
  XP.forEach(x => { S.xp(x.t, { g: 0.2 }); S.counter(x.t + 0.05, x.t + 0.35, { n: 6, g: 0.03, f0: 1800, f1: 2600 }); });

  /* ---------- 4. end of session, silence, the fall ---------- */
  S.mark(T.cut12, "insert montre");
  S.tick(T.cut12 + 0.08, { g: 0.05, f: 3000 }); S.tick(T.cut12 + 0.41, { g: 0.05, f: 3000 });
  S.ui(T.watchTap, { g: 0.3, f: 1500 });
  S.impact(T.watchTap + 0.02, { g: 0.95, f0: 40, crack: 1, len: 1.2, send: 0.02 });
  { const r = S.rng(); S.add("sfx", T.watchTap + 0.05, 0.6, t => r() * Math.exp(-t * 9) * (Math.abs(r()) > 0.8 ? 1 : 0.25) * 0.8, { gain: 0.35, send: 0 }); } // glass of the life bar, dry
  S.mark(T.watchTap, "fin de séance — coup final (0 %)");
  S.silence(T.silence0, T.silence1, { ramp: 0.03, buses: ["sfx", "amb", "send"] });
  S.mark(T.silence0, "SILENCE"); S.mark(T.silence1, "désintégration");
  // a thin high ring inside the silence (on the voice bus so it survives the cut)
  S.add("voice", T.silence0 + 0.02, T.silence1 - T.silence0, t => Math.sin(2 * Math.PI * 3520 * t) * 0.012 * Math.min(1, t * 20) * Math.exp(-t * 2), { gain: 1 });
  S.boom(T.dissolve0, { g: 0.7, f0: 60, f1: 22, len: 2.6 });
  S.disintegrate(T.dissolve0 + 0.02, T.dissolve1 - T.dissolve0 + 0.3, { g: 0.55 });
  S.crack(T.dissolve0 + 0.05, { g: 0.4 }); S.shatter(T.dissolve0 + 0.5, { g: 0.2, len: 1.4 });
  S.voice("v3_narr", NARR.n2.at, { from: NARR.n2.from, to: NARR.n2.to, gain: 1.0, send: 0.12 });
  S.breath(T.dissolve0 + 1.4, { kind: "sigh", g: 0.12 });
  S.riser(T.cut14 - 0.7, T.cut14, { g: 0.2, f0: 800, f1: 9000 });
  S.mark(T.cut14, "lumière → téléphone (capture « moment »)");
  S.shimmer(T.cut14, 0.8, { g: 0.1 });
  S.levelUp(T.cut14 + 0.45, { g: 0.24 }); S.counter(T.cut14 + 0.3, T.cut14 + 0.8, { n: 10, g: 0.03 });

  /* ---------- 5. brand ---------- */
  S.mark(T.card, "bloc marque");
  S.whoosh(T.card - 0.2, 0.5, { f0: 300, f1: 1800, g: 0.18 });
  S.impact(T.card, { g: 0.35, f0: 50, crack: 0.1, body: 0.4, len: 2.0, send: 0.6 });
  S.voice("v3_narr", NARR.n3.at, { from: NARR.n3.from, to: NARR.n3.to, gain: 1.0, send: 0.14 });
  S.ui(T.card + 0.85, { g: 0.1, f: 900 });
  S.boom(19.75, { g: 0.3, f0: 55, f1: 28, len: 1.2 }); // under « c'est toi. »
  S.mark(19.75, "« c'est toi » — dernier temps fort");
  void b;
}
