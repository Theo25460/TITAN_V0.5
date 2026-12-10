// Film 01 « Dans ma ville » — the key instants, shared by film.mjs (picture) and sound.mjs (sound).
// Tempo grid: 100 BPM (one beat = 0.6 s). Cuts and hits fall on beats or half-beats; the HUSS fall on beats.
// Voice clips are placed by their ORIGIN: the instant where second 0 of the ElevenLabs take would fall. A clip keeps
// the part [from, to) of the take, so it is heard from origin + from to origin + to (sound.mjs) and its words are
// captioned at origin + word.start (kit.captions takes `at` = origin).

export const BPM = 100;
export const BEAT = 60 / BPM; // 0.6 s
export const DURATION = 22.0;
export const beat = n => +(n * BEAT).toFixed(3);

/* Voice clips (sound onsets measured with ffmpeg silencedetect; manifest word times are given for the captions). */
export const CLIPS = {
  // « Dans ma ville… faire du sport donne de l'expérience. » sound 0.16–3.39, « l'expérience » at 2.59
  n1: { key: "v1_n1", origin: 0.0, from: 0.0, to: 3.55 },
  // « Et à chaque niveau… toute la ville fait… » sound 0.13–2.51 → 3.50–5.88 (« niveau… » 3.97, « fait… » 5.53)
  n2a: { key: "v1_n2", origin: 3.37, from: 0.04, to: 2.62 },
  // « Sauf Kevin. » sound 3.80–4.57 → 7.95–8.72 (« Kevin. » 8.23)
  sauf: { key: "v1_n2", origin: 4.15, from: 3.72, to: 4.75 },
  // « Kevin est niveau un… depuis six mois. » sound 5.42–7.61 → 9.15–11.34 (« un… » 9.89, « depuis » 10.53, « mois. » 11.13)
  kevinEst: { key: "v1_n2", origin: 3.73, from: 5.34, to: 7.78 },
  // Kevin: sigh from 0, « Oh, ça va… » 0.56–1.92 → 12.86–14.22
  kevin: { key: "v1_kevin", origin: 12.3, from: 0.0, to: 2.27 },
  // « Le pire ? » sound 8.68–9.11 → 18.55–18.98
  pire: { key: "v1_n2", origin: 9.87, from: 8.6, to: 9.3 },
  // « Cette application existe vraiment. » sound 10.36–11.92 → 19.35–20.91 (« vraiment. » 20.55)
  cette: { key: "v1_n2", origin: 8.99, from: 10.3, to: 12.12 },
};

/* The crowd's HUSS: five takes of « HUSS ! HUSS ! HUSS ! », each HUSS cut out at its sound onset/offset (seconds in the take). */
export const HUSS_TAKES = {
  v1_huss_a: { on: [0.138, 0.855, 1.576], off: [0.583, 1.291, 2.126] },
  v1_huss_b: { on: [0.129, 0.904, 1.694], off: [0.572, 1.361, 2.286] },
  v1_huss_c: { on: [0.107, 0.762, 1.458], off: [0.501, 1.171, 2.047] },
  v1_huss_d: { on: [0.102, 0.921, 1.782], off: [0.610, 1.468, 2.484] },
  v1_huss_e: { on: [0.084, 0.744, 1.387], off: [0.512, 1.161, 1.895] },
};
export const HUSS1 = [beat(10), beat(11), beat(12)]; // 6.0, 6.6, 7.2
export const HUSS2 = [beat(28), beat(29), beat(30)]; // 16.8, 17.4, 18.0

export const T = {
  xpRunner: 2.6,          // XP bar pops over the runner on « l'expérience »
  lvlPush: beat(6),       // 3.6  NIV. 6 → 7
  lvlBike: 4.5,           //      NIV. 11 → 12 (half-beat)
  ribbon: 5.0,            // the finisher breaks the ribbon
  lvlFinish: 5.1,         //      NIV. 3 → 4
  inhale: 5.4,            // « fait… »: the whole town takes a breath
  scratch: beat(13),      // 7.8  record scratch, cut to Kevin
  tagKevin: 8.25,         // « NIV. 1 » over Kevin on « Kevin. »
  silence0: 11.36, silence1: 12.45, // crickets, nothing else
  lookCam: 11.6,          // Kevin turns to the camera
  notif: 14.3,            // the phone buzzes on the sofa
  shoes: 15.42,           // the sneakers are on, in one go
  door: 15.62,            // the front door bursts open
  crossLine: 16.3,        // Kevin crosses the old finish line
  xpKevin0: 16.38, xpKevin1: 16.75,
  confetti: HUSS2[0],
  lvlKevin: HUSS2[2],     // 18.0  NIV. 1 → 2
  app: 18.4,              // whip to the real app
  end: 19.8,              // end card
};

/* The cut list: [start, end, shot name]. */
export const SHOTS = [
  [0.0, 3.0, "dive"],          // aerial → plunge onto the runner
  [3.0, 3.9, "pushup"],        // park: push-ups, NIV. 7
  [3.9, 4.8, "bike"],          // street: cyclist, NIV. 12
  [4.8, 5.4, "finish"],        // finish line, NIV. 4
  [5.4, 6.0, "townWide"],      // « toute la ville fait… » everyone inhales
  [6.0, 6.6, "hussFacade"],    // HUSS 1: balconies, windows shaking
  [6.6, 7.2, "hussRoof"],      // HUSS 2: rooftops, pigeons
  [7.2, 7.8, "hussStreet"],    // HUSS 3: street, crash zoom
  [7.8, 9.15, "kevinWide"],    // « Sauf Kevin. »
  [9.15, 10.5, "kevinMed"],    // « Kevin est niveau un… »
  [10.5, 11.4, "dumbbell"],    // « …depuis six mois. »
  [11.4, 14.35, "kevinPush"],  // silence, crickets, slow awkward push-in · « Oh, ça va… »
  [14.35, 15.0, "phone"],      // POV: the real `seance` screen
  [15.0, 15.3, "react"],       // Kevin's face lit by the phone
  [15.3, 15.6, "shoes"],       // sneakers on
  [15.6, 16.2, "door"],        // bursting out of the building
  [16.2, 16.8, "line"],        // crosses the line, hands on knees, XP fills
  [16.8, 17.4, "huss2Wide"],   // the whole town turns to Kevin, confetti
  [17.4, 18.0, "huss2Granny"], // crash zoom on the balcony grandma
  [18.0, 18.4, "kevinHero"],   // low angle, NIV. 2
  [18.4, 19.8, "app"],         // the real app: `moment`
  [19.8, 22.0, "end"],         // end card
];
