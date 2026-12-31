/* Les bulles de l'arbre en anglais. Mêmes clés que ../../textes-bulles.mjs. */
import { enChiffres } from "./mots.mjs";

export const PREMIER = {
  course: ["First run", "The very first run in your log."],
  trail: ["First trail run", "The first time you leave the road."],
  tapis: ["First treadmill run", "The first time you run without going anywhere."],
  marche: ["First walk", "The first walk in your log."],
  rando: ["First hike", "The first time you set out for a proper walk."],
  velo: ["First bike ride", "The first turns of the wheel in your log."],
  "velo-salle": ["First indoor ride", "Plenty of pedalling, not one bend."],
  natation: ["First swim", "The first lengths in your log."],
  "eau-libre": ["First open water swim", "The first time with no line on the bottom."],
  muscu: ["First strength session", "The first sets in your log."],
  corps: ["First bodyweight session", "You, the floor, and nothing else."],
  danse: ["First dance", "The first dance in your log."],
  grimpe: ["First climb", "The first time you look up before you start."],
  cardio: ["First cardio session", "Short, and hard to forget."],
  rameur: ["First row", "The first strokes in your log."],
  autre: ["First {sport} session", "A brand new sport in your log."],
};
export const ARTICLE_YOGA = ["First yoga", "The first yoga in your log."];
export const TOUTE_PREMIERE = "This is where it all starts.";
export const DISTANCE = {
  course: { 5: ["First 5 km", "The first time you run 5 km in your log."], 10: ["First 10 km", "Ten kilometres of running, for the first time."], 21.1: ["First half marathon", "21.1 km. The first time."], 42.2: ["First marathon", "42.195 km. There’s nothing to add."] },
  marche: { 10: ["First 10 km on foot", "Ten kilometres of walking, for the first time."], 20: ["First 20 km on foot", "Twenty kilometres of walking, for the first time."], 30: ["First 30 km on foot", "Thirty kilometres of walking, for the first time."] },
  velo: { 30: ["First 30 km by bike", "Thirty kilometres in a single ride, for the first time."], 50: ["First 50 km by bike", "Fifty kilometres in a single ride, for the first time."], 100: ["First 100 km by bike", "A hundred kilometres in a single ride. The counter gained a digit."], 200: ["First 200 km by bike", "Two hundred kilometres in a single ride."] },
  natation: { 0.5: ["First 500 m swim", "Five hundred metres, for the first time."], 1: ["First kilometre swim", "A thousand metres in the water, for the first time."], 2: ["First 2 km swim", "Two kilometres in the water, for the first time."], 3: ["First 3 km swim", "Three kilometres in the water, for the first time."] },
};
export const QUOI = { course: { 5: "5 km", 10: "10 km", 21.1: "Half marathon", 42.2: "Marathon" }, natation: { 1: "1 km swim" } };
export const SOUS = "{quoi} under {temps}";
export const SOUS_PHRASE = "The first time you go under {temps}, stops included.";
export const SOUS_DEDANS = "Measured by your watch during a {km} outing. Stops included.";
export const RECORD = {
  "plus-loin": { course: ["{valeur} run", "Your longest run up to then."], marche: ["{valeur} walk", "Your longest walk up to then."], velo: ["{valeur} ride", "Your longest ride up to then."], natation: ["{valeur} swim", "Your longest swim up to then."] },
  "plus-haut": ["{valeur} of climbing", "Your biggest climb up to then."],
  "plus-lourd": ["{valeur} lifted", "Your heaviest weight up to then."],
};
export const COMPTE = ["{n} session", "There were {avant} before this one."];
export const TON_RECORD = "{nom}, your record";
export const CUMUL = { pied: ["{valeur} on foot in total", "Running and walking, all added up."], velo: ["{valeur} by bike in total", "All your rides, added up."], natation: ["{valeur} swum in total", "All your lengths, added up."] };
export const AUSSI = "That day too: {liste}.";

export const ORDINAL = (n) => `${enChiffres(n)}th`; // tous les comptes finissent par 0 ou 5
export const duree = (min) => { const s = Math.round(min * 60), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60; return h ? `${h} h ${String(m).padStart(2, "0")} min` : r ? `${m} min ${String(r).padStart(2, "0")} s` : `${m} min`; };
export const palier = (m) => (m < 60 ? `${m} minutes` : m % 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")}` : m === 60 ? "one hour" : `${m / 60} hours`);
export const montee = (m) => `${enChiffres(m, 0)} m climbed`;
export const series = (n) => `${n} ${n > 1 ? "sets" : "set"}`;
export const petit = (t) => t[0].toLowerCase() + t.slice(1);
export const sport = (nom) => ({ sport: /^.[a-z]/.test(nom) ? petit(nom) : nom });

export const ECRAN = {
  titre: "Your memories", sortir: "Leave the tree", enListe: "Show as a list", enBulles: "Show the bubbles", bulles: "Memories, newest to oldest", trier: "Sort memories",
  tris: { tout: "All", premieres: "Firsts", records: "Records", sports: "Sports", village: "Village" },
  fermer: "Close this memory", seance: "See the session", page: "Album page", masquer: "Hide", masque: "Memory hidden.", annuler: "Undo",
  remettre: "Bring back the hidden memory", remettreTous: "Bring back the {n} hidden memories",
  zero: "Your first memory will settle here.", seul: "The next memory will settle here.", attend: "Your sessions are still arriving. Your memories are right behind them.",
  vide: { records: "Your first record will settle here.", village: "The village will remember too.", autre: "Nothing here yet." },
};
export const GROUPES = { course: "Running", velo: "Cycling", natation: "Swimming", marche: "Walking", muscu: "Strength training", yoga: "Yoga", grimpe: "Climbing", danse: "Dance", multi: "Several sports", village: "Village" };
