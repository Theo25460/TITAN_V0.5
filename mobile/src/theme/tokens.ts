/* Produit par tools/build-jetons.mjs depuis design/jetons.json. Ne pas modifier ce fichier.
   Un fond nuit, une couleur par espace, une famille de caractères en trois largeurs. Le Web lit les mêmes valeurs dans
   css/titan/jetons.css. */
export const colors = {
  bg: "#090C10",
  bg1: "#0D1116",
  bg2: "#131920",
  bg4: "#232D39",
  tx: "#F1F3EF",
  tx2: "#AEB7BD",
  massif: "#5F6E7B",
  line2: "rgba(226,234,236,0.17)",
  line4: "rgba(226,234,236,0.42)",
  scrim: "rgba(2,4,6,0.72)",
  cy: "#3DD9E8",
  cyInk: "#02181B",
  signal: "#D7F25A",
  signalInk: "#161C00",
  am: "#F4BB54",
  amInk: "#1D1302",
  amDeep: "#D8A549",
  ok: "#57D39B",
  warn: "#F0A24A",
  err: "#F2665F",
  errSoft: "rgba(242,102,95,0.12)",
  papier: "#ECE7DB",
  surPapier: "#2A241C",
  surPapier2: "#51493D",
  papierCreux: "#DDD6C6",
  bg3: "#1A222C",
  line: "rgba(226,234,236,0.09)",
  line3: "rgba(226,234,236,0.30)",
  tx3: "#96A4AD",
  tx4: "#525C66",
  cy2: "#8CEAF2",
  cySoft: "rgba(61,217,232,0.12)",
  cyLine: "rgba(61,217,232,0.38)",
  amSoft: "rgba(244,187,84,0.12)",
  amLine: "rgba(244,187,84,0.40)",
  okSoft: "rgba(87,211,155,0.12)",
  warnSoft: "rgba(240,162,74,0.12)",
  azur: "#9CC3FF",
  craie: "#E9EDE8",
  corail: "#FF9B7A",
  mousse: "#7FE0B0",
} as const;

/** A space of the app: its colour, the ink that sits on it, a soft wash and a hairline of it, and the deep field behind an old header. */
export type SpaceId = "qg" | "seance" | "progres" | "aventure" | "cercle" | "profil";
export type SpaceTheme = { id: SpaceId; accent: string; ink: string; soft: string; line: string; field: string };
export const spaces: Record<SpaceId, SpaceTheme> = {
  qg: { id: "qg", accent: "#3DD9E8", ink: "#02181B", soft: "rgba(61,217,232,0.12)", line: "rgba(61,217,232,0.38)", field: "#0A1B21" },
  seance: { id: "seance", accent: "#D7F25A", ink: "#161C00", soft: "rgba(215,242,90,0.12)", line: "rgba(215,242,90,0.40)", field: "#14190A" },
  progres: { id: "progres", accent: "#9CC3FF", ink: "#06142E", soft: "rgba(156,195,255,0.13)", line: "rgba(156,195,255,0.42)", field: "#0C1526" },
  aventure: { id: "aventure", accent: "#7FE0B0", ink: "#032012", soft: "rgba(127,224,176,0.12)", line: "rgba(127,224,176,0.40)", field: "#0A1B16" },
  cercle: { id: "cercle", accent: "#FF9B7A", ink: "#2A0B02", soft: "rgba(255,155,122,0.12)", line: "rgba(255,155,122,0.42)", field: "#20120E" },
  profil: { id: "profil", accent: "#E9EDE8", ink: "#0E1216", soft: "rgba(233,237,232,0.10)", line: "rgba(233,237,232,0.36)", field: "#14181D" },
};

/** Sport families: data visualisation only, never decoration. */
export const familyColors: Record<string, string> = {
  endurance: "#3DD9E8",
  force: "#7C93FF",
  technique: "#B693FF",
  jeu: "#57D39B",
  mobilite: "#8EA2B3",
};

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
  r1: 4,
  r2: 8,
  r3: 12,
  r4: 18,
  pill: 999,
} as const;

/** Archivo in three widths (tools/fonts/build-archivo-instances.py). */
export const fonts = {
  display: "TitanDisplay-Heavy",
  displayBold: "TitanDisplay-Bold",
  text: "TitanText-Regular",
  textMedium: "TitanText-Medium",
  textSemi: "TitanText-SemiBold",
  textBold: "TitanText-Bold",
  textHeavy: "TitanText-ExtraBold",
  figure: "TitanFigure-Light",
  figureBold: "TitanFigure-Bold",
} as const;

/** The text styles of the charter: eight sizes in all, seven at most on a screen. maxScale caps the very large figures at +30 %. */
export const textStyles = {
  screen: { fontFamily: fonts.display, fontSize: 28, lineHeight: 31 },
  opening: { fontFamily: fonts.display, fontSize: 44, lineHeight: 45 },
  section: { fontFamily: fonts.displayBold, fontSize: 20, lineHeight: 24 },
  row: { fontFamily: fonts.textSemi, fontSize: 16, lineHeight: 22 },
  button: { fontFamily: fonts.textBold, fontSize: 16, lineHeight: 22 },
  text: { fontFamily: fonts.text, fontSize: 16, lineHeight: 23 },
  secondary: { fontFamily: fonts.text, fontSize: 14, lineHeight: 20 },
  label: { fontFamily: fonts.textSemi, fontSize: 14, lineHeight: 20 },
  legend: { fontFamily: fonts.textMedium, fontSize: 12, lineHeight: 16 },
  figureRow: { fontFamily: fonts.figureBold, fontSize: 28, lineHeight: 28 },
  figureMid: { fontFamily: fonts.figure, fontSize: 44, lineHeight: 44 },
  figureBig: { fontFamily: fonts.figure, fontSize: 72, lineHeight: 72, maxScale: 1.3 },
  figureHuge: { fontFamily: fonts.figure, fontSize: 104, lineHeight: 104, maxScale: 1.3 },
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
