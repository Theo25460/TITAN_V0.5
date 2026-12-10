// Film 02 — LES EFFORTS INVISIBLES : one source of truth for cuts, voice placement and sound hits.
// Tempo grid: 90 BPM (one beat = 0.667 s, one bar = 2.667 s). Cuts and hits fall on beats; the montage goes to half-beats.
export const DURATION = 22;
export const BPM = 90;
export const BEAT = 60 / BPM;
export const beat = n => +(n * BEAT).toFixed(3);

/** Shots: [id, start] (each shot runs until the next one starts). */
export const SHOTS = [
  ["alarm", 0],             // réveil 6:12 dans le noir, il sonne, une main l'arrête
  ["laceSide", 2.0],        // gros plan : les mains serrent les lacets
  ["laceTop", 3.0],         // plongée : le double nœud, lumière bleue de la fenêtre
  ["rainFeet", beat(6)],    // 4.0  pluie : chaussures sur l'asphalte mouillé
  ["rainBack", beat(8)],    // 5.333 de dos sous les lampadaires
  ["rainStop", beat(9.5)],  // 6.333 profil : elle ralentit, s'arrête
  ["rainKnees", beat(10.5)],// 7.0  mains sur les genoux, souffle
  ["m1Restart", beat(12)],  // 8.0  elle repart (pluie)
  ["m2Bike", beat(13)],     // 8.667 vélo dans le froid
  ["m3Gym", beat(14)],      // 9.333 salle vide sous un néon
  ["m4RunGrey", beat(15)],  // 10.0 course, autre jour (le montage passe aux demi-temps)
  ["m5BikeLegs", beat(15.5)],
  ["m6GymHands", beat(16)],
  ["m7Feet", beat(16.5)],
  ["m8BikeBack", beat(17)],
  ["m9RunFront", beat(17.5)],
  ["arrive", beat(18)],     // 12.0 fin d'effort : elle s'arrête au parapet, aube bleue
  ["phone", beat(20)],      // 13.333 le téléphone : la séance enregistrée dans TITAN
  ["puddle", beat(23)],     // 15.333 second angle sur l'écran (rang 15, +260 XP) ; elle relève la tête, la caméra suit son regard vers l'horizon
  ["sunrise", beat(25)],    // 16.667 le soleil se lève
  ["faceSun", beat(28)],    // 18.667 par-dessus l'épaule : elle regarde le soleil, contre-jour
  ["end", beat(30)],        // 20.0 bloc marque
];
export const shotAt = t => { let s = SHOTS[0]; for (const x of SHOTS) if (t >= x[1]) s = x; const i = SHOTS.indexOf(s); return { id: s[0], t0: s[1], t1: SHOTS[i + 1] ? SHOTS[i + 1][1] : DURATION, i }; };
export const T = Object.fromEntries(SHOTS.map(([k, v]) => [k, v]));

/** Voice: v2_voice cut into six lines. `at` = film time where the cut part starts; from/to = seconds in the take. */
export const VO = [
  { key: "v2_voice", at: 2.1, from: 0.0, to: 1.75 },    // « Personne n'a vu quand tu t'es levé. »
  { key: "v2_voice", at: 5.1, from: 3.25, to: 6.1 },    // « Personne n'a vu… quand tu voulais abandonner. »
  { key: "v2_voice", at: 8.9, from: 7.4, to: 9.6 },     // « Ni tous les jours où tu as recommencé. »
  { key: "v2_voice", at: 13.6, from: 10.7, to: 13.2, y: 170 },  // « Mais aucun de ces efforts n'était inutile. » (au-dessus du téléphone)
  { key: "v2_voice", at: 17.4, from: 14.05, to: 15.5 }, // « Chaque effort compte. »
  { key: "v2_voice", at: 18.75, from: 16.1, to: 17.4 }, // « Il est temps de le voir. »
];

/** Key story instants. */
export const K = {
  alarmOn: beat(1),        // 0.667 the alarm rings (and the LEDs blink)
  slap: 1.6,               // the hand stops it
  pull1: 2.35, pull2: 3.25,// laces pulled tight
  rainIn: beat(6),         // 4.0 hard cut into the rain
  slowFrom: 5.7, stopAt: 6.75, kneesAt: 7.05, upAt: 7.75,
  montage: beat(12),       // 8.0 the montage starts (music would enter here)
  doubleTime: beat(15),    // 10.0 cuts on half-beats
  stopFinal: 12.45,        // she stops at the railing
  phoneUp: 13.45,          // the screen lights up her hands: first cyan of the film
  headUp: 16.15,           // she lowers the phone and looks ahead
  sunRim: beat(26),        // 17.333 first rim of the sun over the far bank
  lampOff: 17.9,           // the street lamp switches off
  logo: beat(30),          // 20.0 end card
};
