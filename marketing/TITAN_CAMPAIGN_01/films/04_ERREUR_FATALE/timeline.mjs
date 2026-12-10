// Film 04 — L'ERREUR FATALE. Shared timing of picture and sound (imported by film.mjs and sound.mjs).
// Tempo grid: 128 BPM (one beat = 0.46875 s, one bar = 1.875 s). Cuts and hits land on beats or half-beats.
export const BPM = 128;
export const BEAT = 60 / BPM;
export const B = n => +(n * BEAT).toFixed(4);
export const DURATION = 20;

/** Voice placements: take `key`, part [from, to) of the take, starting at film time `at`. */
export const VO = {
  zakA: { key: "v4_zak", from: 0.0, to: 0.84, at: 0.2, who: "zak" },   // « On installe TITAN ? »
  zakB: { key: "v4_zak", from: 1.14, to: 2.02, at: 1.0, who: "zak" },  // « Juste pour se motiver. »
  lea1: { key: "v4_lea", from: 0.08, to: 1.45, at: 1.95, who: "lea" }, // « Ouais, tranquille. »
  zak2: { key: "v4_zak", from: 3.45, to: 5.86, at: 9.62, who: "zak" }, // « Elle a ENCORE fait une séance, cette malade ! »
  zakBreath: { key: "v4_zak", from: 6.88, to: 7.56, at: 12.3, who: "zak", breath: true }, // souffle (panting)
  lea2: { key: "v4_lea", from: 3.25, to: 4.83, at: 13.72, who: "lea" }, // « On fait une pause demain ? »
  zak3: { key: "v4_zak", from: 7.6, to: 8.67, at: 15.33, who: "zak" },  // « Certainement pas. »
};

/** Shots (start times). Each shot lasts until the next one. */
export const SHOTS = [
  ["sofaWide", 0],          // 1A  two-shot on the sofa, evening lamp
  ["sofaTwo", B(4)],        // 1B  closer two-shot, « Ouais, tranquille. »
  ["freeze", B(7)],         //     freeze frame + punch zoom, « Leur plus grosse erreur. »
  ["card", B(9)],           //     « 3 jours plus tard. »
  ["povRank", B(10.5)],     // 2   POV: Classement entre amis, thumb
  ["eyes", B(13)],          //     crash zoom on Zak's eyes (dramatic)
  ["run", B(15)],           // 3a  Zak bursts out running
  ["bike", B(17)],          // 3b  Léa on her bike
  ["runPhone", B(19)],      // 3c  Zak checks his phone while running
  ["split", B(21)],         // 3d  split-screen: Léa rides (top) / Zak curls at the gym (bottom)
  ["leaEyes", B(25)],       // 3e  Léa narrows her eyes at her phone
  ["flop", B(26)],          // 4a  both collapse on the sofa, cushion jumps
  ["overLea", B(28.5)],     // 4b  Léa types (next to him)
  ["povMsg", B(29.5)],      // 4c  POV: the message bubble
  ["zakNo", B(32.6)],       // 4d  « Certainement pas. »
  ["product", B(35)],       // 5a  real app: classement → défis
  ["end", B(38)],           // 5b  end card over the sofa
];
export const shotAt = t => { let s = SHOTS[0]; for (const x of SHOTS) if (t >= x[1]) s = x; return s; };
export const shotStart = name => SHOTS.find(s => s[0] === name)[1];
export const shotEnd = name => { const i = SHOTS.findIndex(s => s[0] === name); return i + 1 < SHOTS.length ? SHOTS[i + 1][1] : DURATION; };

/** Key instants (picture + sound). */
export const K = {
  freeze: B(7),           // 3.281 scratch + freeze
  card: B(9),             // 4.219 tape stop into the card
  pov: B(10.5),           // 4.922
  dramatic: B(13),        // 6.094 crash zoom
  twitch1: B(13.6), twitch2: B(14.1), squint: B(13.4),
  run: B(15),             // 7.031 whip + first stride
  bike: B(17),            // 7.969
  runPhone: B(19),        // 8.906
  split: B(21),           // 9.844
  leaDing: B(22),         // 10.31 Léa's phone pings in the split (she logs another session)
  leaEyes: B(25),         // 11.72
  flopStart: B(26),       // 12.19
  flopLand: B(26.6),      // 12.47
  cushionTop: B(27.4),
  cushionLand: B(28.0),
  typeStart: B(28.5),     // 13.36
  notif: B(29.15),        // 13.66 notification + vibration on Zak's phone
  bubble: B(29.5),        // 13.83 bubble pops with the cut (Léa starts to speak at 13.80)
  zakNo: B(32.6),
  product: B(35),         // 16.406
  swipe: B(36.5),         // 17.11 classement → défis
  end: B(38),             // 17.81 end card
};
