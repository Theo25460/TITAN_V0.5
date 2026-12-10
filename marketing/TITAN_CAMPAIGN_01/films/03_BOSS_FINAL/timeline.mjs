// Film 03 — LE BOSS FINAL. Every key instant of the film, shared by the picture (film.mjs) and the sound (sound.mjs).
// Tempo grid: 90 BPM (one beat = 0.6667 s, one bar of 4 = 2.667 s). Cuts and hits land on beats or half-beats.
export const BPM = 90;
export const BEAT = 60 / BPM;
export const b = n => +(n * BEAT).toFixed(4); // beat n → seconds

export const DURATION = 21;

// The creature's voice: v3_boss pitched down (asetrate 0.75) then sped up (atempo 1.15) → plays at 0.8625× speed.
export const BOSS_RATE = 0.75 * 1.15;
export const BOSS_AF = "asetrate=48000*0.75,aresample=48000,atempo=1.15,acompressor=threshold=-22dB:ratio=4:attack=5:release=120,"
  + "asoftclip=type=atan:threshold=0.6:output=0.9,lowshelf=f=140:g=5,highshelf=f=4200:g=-6,aecho=0.8:0.6:70|180|420:0.35|0.25|0.18";

export const T = {
  // 1 — the arena (letterbox)
  bossVoice: 0.25,          // « Encore… demain ? » (creature voice; words below are already scaled)
  cut2: b(2.5),             // 1.667 plongée from the boss's shoulder
  // 2 — the shoes
  cut3: b(5),               // 3.333 insert: lacing
  narr1: 3.4,               // « Il avait perdu ce combat… des centaines de fois. » (take 0.08–3.2)
  lacePull: b(5.5),         // 3.667 first pull
  laceTug: b(6),            // 4.000 the sharp tug
  cut4: b(7),               // 4.667 he stands up, the RPG frame draws around him
  hudHero: b(7.5),          // 5.000 character frame
  cut5: b(9),               // 6.000 the creature rears up, its life bar fills the screen
  barFill: b(9.25),         // 6.167 → 6.9
  bossRoar: b(10),          // 6.667
  barDock: b(10.6),         // 7.067 the bar flies to the top of the frame
  // 3 — attacks
  cut6: b(11),              // 7.333 ground-level: the run
  footStrike: b(11.5),      // 7.667 the wave leaves the foot
  cut7: b(12.5),            // 8.333 high wide: the wave sweeps the arena
  hit1: b(13),              // 8.667 wave hits the creature → 100 → 74
  cut8: b(14),              // 9.333 weights: clean and press
  pressLock: b(15.5),       // 10.333 bar locked overhead
  barDrop: b(16),           // 10.667 bar hits the floor
  cut9: b(16),              // 10.667 impact, wide from behind
  hit2: b(16.25),           // 10.833 → 74 → 46
  cut10: b(17),             // 11.333 bike climb
  pedal: [b(17.75), b(18.5), b(19.25)], // 11.833 12.333 12.833: three strokes, three cracks → 46 → 34 → 21 → 9
  cut11: b(19),             // 12.667 the armour cracks (close)
  cut12: b(20),             // 13.333 insert: he stops his watch: end of the session
  watchTap: b(20.5),        // 13.667 → 9 → 0
  // 4 — the fall
  silence0: b(20.75), silence1: b(21.4), // 13.833 → 14.267: nothing
  cut13: b(21),             // 14.000 the wide shot from the opening, reversed: he stands, it falls
  dissolve0: b(21.4),       // 14.267 disintegration starts
  dissolve1: b(24.6),       // 16.400
  narr2: 14.45,             // « Cette fois… il n'a pas attendu demain. » (take 4.72–6.95)
  cut14: b(24.75),          // 16.500 the light becomes the phone: real TITAN capture « moment »
  // 5 — brand
  card: b(26.5),            // 17.667 endCard
  narr3: 17.75,             // « Le prochain niveau… c'est toi. » (take 8.16–10.19)
};

// Voice cuts in the v3_narr take (seconds in the take)
export const NARR = {
  n1: { from: 0.0, to: 3.45, at: T.narr1 - 0.0 },
  n2: { from: 4.6, to: 7.1, at: T.narr2 - 4.72 + 4.6 },
  n3: { from: 8.05, to: 10.19, at: T.narr3 - 8.16 + 8.05 },
};

// The creature's life, in steps synchronised with the hits (fraction of the bar)
export const HP = [
  [0, 1], [T.hit1, 0.74], [T.hit2, 0.46], [T.pedal[0], 0.34], [T.pedal[1], 0.21], [T.pedal[2], 0.09], [T.watchTap, 0],
];
// XP gains of the fiction HUD: 60 + 90 + 110 = 260, the « +260 XP » of the real « moment » screen
export const XP = [
  { t: T.hit1 + 0.05, v: 60 }, { t: T.hit2 + 0.05, v: 90 }, { t: T.pedal[2] + 0.1, v: 110 },
];
