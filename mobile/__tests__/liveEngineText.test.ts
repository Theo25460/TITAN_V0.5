// E4.1 — E4-10: the sentences the live engine composes around figures and names (progress cues, thresholds, the reference of a
// set, the story told at the end) stayed French in English and German. They are now rebuilt from their template.
import { readFileSync } from "fs";
import { join } from "path";
import { setLocaleForTests } from "../src/i18n";
import { LiveEngine } from "../src/core/live";
import { liveLine } from "../src/lib/liveCompanion";
import { engineSentence } from "../src/lib/liveEngineText";

afterEach(() => setLocaleForTests("fr"));

// One real sentence per template, as the engine writes it.
const SAMPLES = [
  "La moitié de ton cap est derrière toi (15 min sur 30).",
  "La moitié de ton cap est derrière toi (2,5 km sur 5).",
  "Plan tenu : 30 min. La suite est libre.",
  "Étape 2 sur 4 franchie : 3 bornes.",
  "Découverte : un lieu que tu n’avais jamais traversé.",
  "Au-delà de ta médiane récente : 7 bornes contre 5.",
  "Ton Écho a 2 bornes d’avance. Il reste du temps pour le rejoindre, à ton rythme.",
  "Seuil franchi : 42 min, un peu plus que ta médiane récente (40 min), sans hausser l’intensité.",
  "Seuil du jour : 42 min, un peu plus que ta médiane récente (40 min), à la même intensité. La vitesse n’entre pas en compte.",
  "Seuil franchi sur Squat, avec de la réserve. Une seule tentative suffisait : la suite se fait dans ta zone habituelle.",
  "Séance de récupération : aucun seuil aujourd’hui.",
  "Effort ressenti élevé : le seuil est mis de côté. C’est la bonne décision.",
  "Un seul seuil aujourd’hui : sur un exercice déjà pratiqué, une répétition de plus à la même charge ou un petit palier, en gardant de la réserve.",
  "Pas encore d’exercice comparable : TITAN observe cette séance, elle servira de repère la prochaine fois.",
  "Pas encore trois séances comparables : TITAN observe celle-ci, sans seuil.",
  "Dans cette Voie, se dépasser passe par une mission à la fois, jamais par un chiffre imposé.",
  "62,5 kg × 9, ou 65 kg, en gardant au moins une répétition en réserve",
  "12 répétitions, en gardant au moins une en réserve",
  "8 répétitions",
  "Plan tenu jusqu’au bout : 45 min. Tu avais dit ce que tu ferais, et tu l’as fait.",
  "1 étape sur 3 franchie. Ce qui est fait reste fait.",
  "2 étapes sur 3 franchies. Ce qui est fait reste fait.",
  "31 min d’effort, 5 bornes. Le cap attendra, le chemin est tracé.",
  "31 min d’effort. Le cap attendra, le chemin est tracé.",
  "Seuil franchi sur Squat, avec de la réserve : un progrès mesuré, pas un coup de chance.",
  "Seuil franchi : 42 min à la même intensité. Un progrès mesuré, sans forcer.",
  "Le seuil a été mis de côté quand il le fallait. Renoncer au bon moment fait partie du progrès.",
  "Le seuil du jour attendra une prochaine séance comparable. Rien n’est perdu : celle-ci compte comme les autres.",
  "Pas encore de séance comparable : celle-ci servira de repère la prochaine fois.",
  "31 min d’effort dans the Crossing.",
  "Sur ton chemin : un lieu que tu n’avais jamais traversé, a cairn nobody has signed et a bench facing east.",
  "Séance libre, sans aucun chiffre : le monde a simplement avancé avec toi.",
  "3 repos tenus. The ember settles.",
  "Des repos tenus. The ember settles.",
  "Missions accomplies : Halfway there, The easy stride.",
  "Mission accomplie : Halfway there.",
  "Séance de récupération : le monde avance aussi avec le calme.",
];
const FRENCH = /\b(sur|séance|Seuil|étapes?|franchie|répétitions|chemin|repos tenus|accomplie|médiane|d’effort|contre|avance)\b/i;

test("every template of the engine is rebuilt in English and German, figures and names kept, nothing French left", () => {
  for (const s of SAMPLES) {
    for (const lang of ["en", "de"] as const) {
      const out = engineSentence(s, lang);
      expect([s, lang, out === null]).toEqual([s, lang, false]);
      expect([s, lang, FRENCH.test(out!)]).toEqual([s, lang, false]);
      const figures = (x: string) => (x.match(/\d+/g) ?? []).join(",");
      expect([s, figures(out!)]).toEqual([s, figures(s)]);
    }
  }
  expect(engineSentence("La moitié de ton cap est derrière toi (2,5 km sur 5).", "en")).toBe("Half of your goal is behind you (2.5 km of 5).");
  expect(engineSentence("Étape 2 sur 4 franchie : 3 bornes.", "de")).toMatch(/^Etappe 2 von 4 geschafft: 3 /);
  expect(engineSentence("Sur ton chemin : un lieu que tu n’avais jamais traversé, a cairn nobody has signed et a bench facing east.", "en"))
    .toBe("On your way: a place you had never crossed, a cairn nobody has signed and a bench facing east.");
  expect(engineSentence("Une phrase inconnue.", "en")).toBeNull();
});

test("every fixed French sentence of the engine source is known (a cue key or a template), so a new one cannot slip through", () => {
  const src = readFileSync(join(__dirname, "../src/core/web/live-engine.js"), "utf8");
  const fixed = [...src.matchAll(/"([A-ZÉÀ][^"$`]{20,}[.!])"/g)].map((m) => m[1]).filter((s) => / /.test(s) && !/^[A-Z_]+$/.test(s));
  expect(fixed.length).toBeGreaterThan(20);
  setLocaleForTests("en");
  const unknown = fixed.filter((s) => liveLine(s).french);
  expect(unknown).toEqual([]);
});

test("a real session told at the end reads in the app language", () => {
  let s = LiveEngine.create({ sportId: "running", seed: "e4-10", intent: "atteindre" });
  s = LiveEngine.step(s, { type: "start" }, 1000).state;
  s = LiveEngine.step(s, { type: "end" }, 1000 + 31 * 60000).state;
  for (const lang of ["en", "de"] as const) {
    setLocaleForTests(lang);
    // The closing line (« guardian. text ») is made of story texts that already follow the language (src/core/live.ts).
    const lines = LiveEngine.recap(s).lines.map((l) => liveLine(l).text);
    expect(lines.length).toBeGreaterThan(1);
    expect(lines.filter((l) => FRENCH.test(l))).toEqual([]);
  }
  setLocaleForTests("fr");
  const fr = LiveEngine.recap(s).lines;
  expect(fr.map((l) => liveLine(l).text)).toEqual(fr);
});
