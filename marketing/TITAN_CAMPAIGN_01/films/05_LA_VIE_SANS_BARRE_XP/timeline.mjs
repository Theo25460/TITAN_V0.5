// Film 05 — LA VIE N'A PAS DE BARRE D'XP. Every key instant of the film, shared by film.mjs (picture) and sound.mjs.
// One take (v5_voice, Olivier), cut phrase by phrase. `at` = where the cut starts in the film, from/to = seconds in the take.
// Montage grid from 9 s: 120 BPM (one beat = 0.5 s, one bar = 2 s → bars at 9, 11, 13, 15, 17, 19, 21).

export const DURATION = 23;
export const BPM = 120, BEAT = 0.5, GRID0 = 9;

export const VOICE = [
  { id: "jeu", from: 0.0, to: 2.75, at: 0.22 },        // « Dans un jeu, chaque effort te fait progresser. »  0.30 → 2.70
  { id: "vraie", from: 3.55, to: 4.6, at: 3.45 },      // « Dans la vraie vie ? »                              3.58 → 4.32
  { id: "changer", from: 5.55, to: 7.2, at: 5.95 },    // « On a décidé de changer ça. »                       6.08 → 7.46
  { id: "seance", from: 8.1, to: 10.04, at: 8.9 },     // « Chaque séance te fait évoluer. »                   9.00 → 10.80
  { id: "defi", from: 10.04, to: 11.97, at: 11.42 },   // « Chaque défi te pousse plus loin. »                 11.46 → 13.30
  { id: "histoire", from: 11.97, to: 14.15, at: 13.45 }, // « Et chaque effort construit ton histoire. »       13.48 → 15.51
  { id: "aventure", from: 15.15, to: 17.05, at: 17.22 }, // « Le sport est ton aventure. »                      17.31 → 19.05
  { id: "regles", from: 18.08, to: 19.41, at: 19.92 },  // « Change les règles du jeu. »                        20.00 → 21.25
];

// Picture: shot boundaries (cuts) and story beats.
export const T = {
  // 1 — the game world (0–3 s)
  g1: 0, g2: 1.0, g3: 2.0,
  touch: 1.4,          // hero slaps the banner on « effort » — quest complete
  xpFill: [1.55, 2.2], // amber XP bar fills
  levelUp: 2.26,       // on « progresser »
  gear: 2.5,           // new bracer materialises on the raised forearm
  raise: 2.3,          // forearm starts rising (same gesture after the cut)
  // 2 — the real world (3–6 s): match cut, same pose, same frame, same push-in
  cut: 3.0,
  watchBeep: 3.3, armDown: 3.62,
  wide: 4.5,           // wide shot, silence
  silence: [4.4, 5.85],
  // 3 — the phone (6–9 s)
  phoneUp: 5.6, phoneShot: 5.7, screenOn: 5.95,
  hud1: 6.3,           // first HUD lines
  hero: 7.3,           // low-angle hero shot, the XP bar draws itself in the street
  barDraw: [7.5, 8.6], lamps: 7.7,
  // 4 — the montage (9–17 s), cuts on the 120 BPM grid
  m: { seance: 9.0, moment: 10.0, defis: 11.5, classement: 12.5, aventure: 13.5, quetes: 14.5, progres: 15.0, qg: 15.5, out: 16.5 },
  // 5 — the athletes (17–19.5 s)
  a: { bike: 17.0, lift: 17.5, climb: 18.0, all: 18.5 },
  // 6 — brand
  black: 19.5, mark: 19.55, drop: 20.0, cta: 21.0, end: 23,
};

/** Film time of a word of the take (by its start in the take). */
export function wordAt(takeStart) { for (const v of VOICE) if (takeStart >= v.from && takeStart < v.to) return v.at + takeStart - v.from; return null; }
