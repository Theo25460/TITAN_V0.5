/* Produit par tools/build-jetons.mjs depuis design/jetons.json. Ne pas modifier ce fichier.
   Deux modes, clair et sombre, une famille de caractères en deux largeurs. Le Web lit les mêmes valeurs dans css/titan/jetons.css.
   Une couleur se lit au moment de dessiner : dans un composant, ou dans feuille(() => ({ … })) (theme/mode.ts). */
import { vivant } from "./mode";

const colors_clair = {
  bg: "#FFFFFF",
  bg1: "#FFFFFF",
  bg2: "#EEF2EF",
  bg4: "#DDE4E1",
  tx: "#13242A",
  tx2: "#3E4E54",
  massif: "#6B8B96",
  line2: "rgba(19,36,42,0.13)",
  line4: "rgba(19,36,42,0.50)",
  scrim: "rgba(12,27,32,0.48)",
  cy: "#B8107A",
  cyInk: "#FFFFFF",
  signal: "#13242A",
  signalInk: "#FFFFFF",
  am: "#835300",
  amInk: "#FFFFFF",
  amBg: "#F9F0DE",
  ok: "#18724A",
  warn: "#8F5000",
  err: "#B3261E",
  errSoft: "rgba(179,38,30,0.08)",
  mark: "#D7F25A",
  brand: "#D7F25A",
  brandGround: "#0B1117",
  lake: "#2A6F92",
  ground: "#E4EAE4",
  water: "#B5DBEA",
  wood: "#CFE1CC",
  rock: "#E9E6DD",
  forest: "#246B4A",
  tintEndurance: "#CFE4ED",
  tintForce: "#E1DCF2",
  tintTechnique: "#EAD9C4",
  tintJeu: "#D0E4D8",
  tintMobilite: "#DFE2E3",
  bg3: "#E5EBE7",
  line: "rgba(19,36,42,0.08)",
  line3: "rgba(19,36,42,0.28)",
  tx3: "#506168",
  tx4: "#8C9A9C",
  cy2: "#8E0A5D",
  cySoft: "rgba(184,16,122,0.08)",
  cyLine: "rgba(184,16,122,0.36)",
  amSoft: "rgba(131,83,0,0.10)",
  amLine: "rgba(131,83,0,0.38)",
  okSoft: "rgba(24,114,74,0.09)",
  warnSoft: "rgba(143,80,0,0.09)",
  azur: "#13242A",
  craie: "#13242A",
  corail: "#13242A",
  mousse: "#1E7050",
};
const colors_sombre = {
  bg: "#0F2A31",
  bg1: "#14323A",
  bg2: "#173841",
  bg4: "#234A55",
  tx: "#F0F5F1",
  tx2: "#C8D8D7",
  massif: "#7AA7B3",
  line2: "rgba(240,245,241,0.14)",
  line4: "rgba(240,245,241,0.46)",
  scrim: "rgba(4,16,20,0.70)",
  cy: "#D7F25A",
  cyInk: "#17230A",
  signal: "#D7F25A",
  signalInk: "#17230A",
  am: "#F4C25E",
  amInk: "#241703",
  amBg: "#2B3A34",
  ok: "#6FDDA8",
  warn: "#F4B06A",
  err: "#FF9F98",
  errSoft: "rgba(255,159,152,0.13)",
  mark: "#17230A",
  brand: "#D7F25A",
  brandGround: "#0B1117",
  lake: "#8FC3CF",
  ground: "#1B3F49",
  water: "#1B5468",
  wood: "#1D4A43",
  rock: "#2B3D42",
  forest: "#8AD9AE",
  tintEndurance: "#1F4955",
  tintForce: "#2E405A",
  tintTechnique: "#454B3B",
  tintJeu: "#235048",
  tintMobilite: "#304950",
  bg3: "#1F4650",
  line: "rgba(240,245,241,0.09)",
  line3: "rgba(240,245,241,0.30)",
  tx3: "#A9C0C2",
  tx4: "#6C8E96",
  cy2: "#E6F892",
  cySoft: "rgba(215,242,90,0.13)",
  cyLine: "rgba(215,242,90,0.38)",
  amSoft: "rgba(244,194,94,0.13)",
  amLine: "rgba(244,194,94,0.40)",
  okSoft: "rgba(111,221,168,0.13)",
  warnSoft: "rgba(244,176,106,0.13)",
  azur: "#F0F5F1",
  craie: "#F0F5F1",
  corail: "#F0F5F1",
  mousse: "#8CE3BA",
};
export const colors = vivant({ clair: colors_clair, sombre: colors_sombre });

/** A space of the app: its colour, the ink that sits on it, a soft wash and a hairline of it, and the field behind an old header. */
export type SpaceId = "qg" | "seance" | "progres" | "aventure" | "cercle" | "profil";
export type SpaceTheme = { id: SpaceId; accent: string; ink: string; soft: string; line: string; field: string };
const spaces_clair = {
  qg: { id: "qg", accent: "#13242A", ink: "#FFFFFF", soft: "#EEF2EF", line: "rgba(19,36,42,0.36)", field: "#EEF2EF" },
  seance: { id: "seance", accent: "#13242A", ink: "#FFFFFF", soft: "#EEF2EF", line: "rgba(19,36,42,0.36)", field: "#EEF2EF" },
  progres: { id: "progres", accent: "#13242A", ink: "#FFFFFF", soft: "#EEF2EF", line: "rgba(19,36,42,0.36)", field: "#EEF2EF" },
  aventure: { id: "aventure", accent: "#1E7050", ink: "#FFFFFF", soft: "#E6F1EB", line: "rgba(30,112,80,0.40)", field: "#E6F1EB" },
  cercle: { id: "cercle", accent: "#13242A", ink: "#FFFFFF", soft: "#EEF2EF", line: "rgba(19,36,42,0.36)", field: "#EEF2EF" },
  profil: { id: "profil", accent: "#13242A", ink: "#FFFFFF", soft: "#EEF2EF", line: "rgba(19,36,42,0.36)", field: "#EEF2EF" },
} satisfies Record<SpaceId, SpaceTheme>;
const spaces_sombre = {
  qg: { id: "qg", accent: "#F0F5F1", ink: "#0F2A31", soft: "#234A55", line: "rgba(240,245,241,0.36)", field: "#173841" },
  seance: { id: "seance", accent: "#F0F5F1", ink: "#0F2A31", soft: "#234A55", line: "rgba(240,245,241,0.36)", field: "#173841" },
  progres: { id: "progres", accent: "#F0F5F1", ink: "#0F2A31", soft: "#234A55", line: "rgba(240,245,241,0.36)", field: "#173841" },
  aventure: { id: "aventure", accent: "#8CE3BA", ink: "#062417", soft: "#1D4A44", line: "rgba(140,227,186,0.40)", field: "#14363A" },
  cercle: { id: "cercle", accent: "#F0F5F1", ink: "#0F2A31", soft: "#234A55", line: "rgba(240,245,241,0.36)", field: "#173841" },
  profil: { id: "profil", accent: "#F0F5F1", ink: "#0F2A31", soft: "#234A55", line: "rgba(240,245,241,0.36)", field: "#173841" },
} satisfies Record<SpaceId, SpaceTheme>;
export const spaces: Record<SpaceId, SpaceTheme> = vivant({ clair: spaces_clair, sombre: spaces_sombre });

/** Sport families: data visualisation only, never decoration. */
const familyColors_clair = {
  endurance: "#0E78A3",
  force: "#6A4FC0",
  technique: "#A8600A",
  jeu: "#2B8250",
  mobilite: "#6E7C80",
} satisfies Record<string, string>;
const familyColors_sombre = {
  endurance: "#5FC4E3",
  force: "#AC97FF",
  technique: "#F0B45C",
  jeu: "#6BD69A",
  mobilite: "#A5B8BC",
} satisfies Record<string, string>;
export const familyColors: Record<string, string> = vivant({ clair: familyColors_clair, sombre: familyColors_sombre });

/** 4 px grid. */
export const space = {
  s1: 4,
  s2: 8,
  s3: 12,
  s4: 16,
  s5: 20,
  s6: 24,
  s7: 32,
  s8: 40,
  s9: 56,
} as const;

/** Small radii everywhere; only portraits, beacons and counters are round. */
export const radius = {
  r1: 6,
  r2: 12,
  r3: 16,
  r4: 18,
  pill: 999,
} as const;

/** Archivo in two widths (tools/fonts/build-archivo-instances.py). */
export const fonts = {
  text: "TitanText-Regular",
  textMedium: "TitanText-Medium",
  textSemi: "TitanText-SemiBold",
  number: "TitanNumber-Medium",
} as const;

/** The text styles of the charter: seven at most on a screen. maxScale caps the very large figures at +30 %. */
export const textStyles = {
  screen: { fontFamily: fonts.textSemi, fontSize: 24, lineHeight: 29 },
  opening: { fontFamily: fonts.textSemi, fontSize: 44, lineHeight: 48 },
  section: { fontFamily: fonts.textSemi, fontSize: 20, lineHeight: 25 },
  row: { fontFamily: fonts.textSemi, fontSize: 16, lineHeight: 22 },
  button: { fontFamily: fonts.textSemi, fontSize: 16, lineHeight: 22 },
  text: { fontFamily: fonts.text, fontSize: 16, lineHeight: 23 },
  secondary: { fontFamily: fonts.text, fontSize: 14, lineHeight: 20 },
  label: { fontFamily: fonts.textSemi, fontSize: 14, lineHeight: 20 },
  legend: { fontFamily: fonts.textMedium, fontSize: 12, lineHeight: 16 },
  figureRow: { fontFamily: fonts.number, fontSize: 24, lineHeight: 28 },
  figureMid: { fontFamily: fonts.number, fontSize: 28, lineHeight: 32 },
  figureBig: { fontFamily: fonts.number, fontSize: 44, lineHeight: 46, maxScale: 1.3 },
  figureHuge: { fontFamily: fonts.number, fontSize: 72, lineHeight: 74, maxScale: 1.3 },
  figureGiant: { fontFamily: fonts.number, fontSize: 104, lineHeight: 104, maxScale: 1 },
} as const;

/** Sizes of the layout, in points or dp. */
export const layout = {
  margin: 20,
  marginWide: 24,
  section: 32,
  titleGap: 12,
  row: 68,
  tableRow: 56,
  button: 52,
  target: 44,
  targetAndroid: 48,
  chip: 40,
  day: 40,
  bar: 8,
  chart: 160,
  chartWide: 220,
} as const;

/** Durations in milliseconds. One staged moment only: the beacon. */
export const motion = {
  gesture: 160,
  fade: 120,
  ridge: 400,
  beacon: 1200,
  wait: 300,
  toast: 5000,
} as const;

/** Minimum touch target recommended by Android accessibility guidelines. */
export const TOUCH = 48;
