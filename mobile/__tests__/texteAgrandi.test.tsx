/* Le texte agrandi : la taille ne baisse jamais quand la personne monte son réglage, et 200 % est atteint dès que le mot le plus long tient
   sur sa ligne. Tous les textes des trois langues, à 320, 360 et 412 dp. Les largeurs viennent des vraies polices de l'application. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { render, screen } from "@testing-library/react-native";
import type * as RN from "react-native";
import { T } from "../src/components/Text";
import { CATALOGS } from "../src/i18n/messages";
import { fonts, layout, textStyles } from "../src/theme/tokens";
import { ListRow } from "../src/ui/Rows";
import { familyOf, SIGNS, WIDTHS } from "../src/ui/letters";
import { cap, capOf, Txt, type TxtStyle } from "../src/ui/Txt";

/** Les largeurs d'une police TrueType : la table « cmap » (format 4) donne le dessin d'un caractère, « hmtx » sa largeur, en em. */
function lire(fichier: string) {
  const b = readFileSync(join(__dirname, "../assets/fonts", `${fichier}.ttf`)), tables: Record<string, number> = {};
  for (let i = 0; i < b.readUInt16BE(4); i++) tables[b.toString("latin1", 12 + i * 16, 16 + i * 16)] = b.readUInt32BE(20 + i * 16);
  const unite = b.readUInt16BE(tables.head! + 18), larges = b.readUInt16BE(tables.hhea! + 34), cmap = tables.cmap!;
  let f = 0;
  for (let i = 0; i < b.readUInt16BE(cmap + 2); i++) { const o = cmap + b.readUInt32BE(cmap + 8 + i * 8); if (b.readUInt16BE(o) === 4) f = o; }
  const n = b.readUInt16BE(f + 6) / 2;
  return (c: string) => {
    const x = c.charCodeAt(0);
    for (let i = 0; i < n; i++) {
      if (x > b.readUInt16BE(f + 14 + i * 2)) continue;
      const debut = b.readUInt16BE(f + 16 + (n + i) * 2), ecart = b.readUInt16BE(f + 16 + (2 * n + i) * 2), o = f + 16 + (3 * n + i) * 2, vers = b.readUInt16BE(o);
      if (x < debut) return null;
      const g = vers ? b.readUInt16BE(o + vers + (x - debut) * 2) : x;
      return g || !vers ? b.readUInt16BE(tables.hmtx! + Math.min((g + ecart) % 65536, larges - 1) * 4) / unite : null;
    }
    return null;
  };
}
const polices = Object.fromEntries([...new Set(Object.values(textStyles).map((s) => s.fontFamily))].map((f) => [f, lire(f)]));
const mots = (texte: string) => texte.replace(/\u00ad/g, "").split(/[ \n-]+/).filter(Boolean);
const vraie = (texte: string, police: string) => Math.max(0, ...mots(texte).map((m) => [...m].reduce((s, c) => s + (polices[police]!(c === "\u202f" ? "\u00a0" : c) ?? 0.9), 0)));

const textes = [...new Set(Object.values(CATALOGS).flatMap((c) => Object.values(c).flatMap((v) => (typeof v === "string" ? [v] : Object.values(v as Record<string, string>)))))].filter((v) => v && !v.includes("{"));
const REGLAGES = [1, 1.15, 1.3, 1.31, 1.4, 1.5, 1.75, 2], LARGEURS = [320, 360, 412];

test("la liste couvre les trois langues", () => {
  expect(textes.length).toBeGreaterThan(3000);
  for (const connu of ["Importieren", "Garmin", "Mein Konto löschen"]) expect(textes).toContain(connu);
});

test("de 100 à 200 %, un texte plus grand demandé n'est jamais un texte plus petit reçu", () => {
  const recus = (max: (scale: number) => number) => REGLAGES.map((r) => Math.min(r, r > 1 ? max(r) : 2));
  const baisses: string[] = [];
  for (const texte of textes) for (const largeur of LARGEURS) for (const beside of [0, 72, 140])
    for (const [nom, max] of [...(["screen", "opening", "section", "row", "text", "legend"] as TxtStyle[]).map((as) => [as, () => capOf(as, texte, largeur, beside)] as const), ["T", () => cap(texte, { fontFamily: "TitanText-Regular", fontSize: 15.5 }, largeur, beside)] as const]) {
      const suite = recus(max);
      if (suite.some((v, i) => i && v < suite[i - 1]!)) baisses.push(`${nom}, ${largeur} dp : ${texte} ${suite.join(" ")}`);
    }
  expect(baisses.slice(0, 5)).toEqual([]);
});

test("les largeurs des lettres sont celles des polices", () => {
  const ecarts: string[] = [];
  for (const famille of Object.keys(WIDTHS) as (keyof typeof WIDTHS)[]) {
    const graisses = Object.entries(fonts).filter(([, f]) => familyOf(f) === famille).map(([, f]) => lire(f));
    [...SIGNS].forEach((c, i) => { const vraie = Math.ceil(Math.max(...graisses.map((l) => l(c) ?? 9)) * 100 - 1e-6); if (vraie !== WIDTHS[famille][i]) ecarts.push(`${famille} ${c} : ${WIDTHS[famille][i]} au lieu de ${vraie}`); });
  }
  expect(ecarts).toEqual([]);
});

test("200 % est atteint quand le mot le plus long tient sur la ligne ; sinon le texte grandit jusqu'au bord, sans couper un mot", () => {
  const retenus: string[] = [], coupes: string[] = [], moins130: string[] = [];
  for (const texte of textes) for (const largeur of LARGEURS) for (const as of ["screen", "section", "row", "text", "legend"] as TxtStyle[]) {
    const { fontFamily, fontSize } = textStyles[as], ligne = largeur - 2 * layout.margin, mot = vraie(texte, fontFamily) * fontSize, recu = Math.min(2, capOf(as, texte, largeur)), dit = `${as}, ${largeur} dp : ${texte} ${recu.toFixed(2)}`;
    // Une police a plusieurs graisses : la table prend la plus large, 8 % de plus au plus.
    if (mot * 2 * 1.08 <= ligne && recu < 2) retenus.push(dit);
    if (mot * 1.3 * 1.08 <= ligne && recu < 1.3) moins130.push(dit);
    if (recu > 1 && mot * recu > ligne + 0.5) coupes.push(dit);
  }
  expect(retenus.slice(0, 5)).toEqual([]);
  expect(moins130.slice(0, 5)).toEqual([]);
  expect(coupes.slice(0, 5)).toEqual([]);
});

test("à l'écran : seul sur sa ligne, un texte court atteint 200 % ; un paragraphe à mot long ne rétrécit jamais ; une rangée laisse sa place au chevron", () => {
  const regle = (fontScale: number, width: number) => jest.spyOn(jest.requireActual<typeof RN>("react-native"), "useWindowDimensions").mockReturnValue({ width, height: 740, scale: 2, fontScale });
  const suite = (texte: string, largeur: number, element: React.ReactElement) => [1, 1.3, 1.5, 2].map((demande) => {
    regle(demande, largeur);
    const r = render(element), recu = Math.min(demande, Number(screen.getByText(texte).props.maxFontSizeMultiplier ?? Infinity));
    r.unmount();
    return recu;
  });
  for (const largeur of [320, 360, 412]) {
    for (const texte of ["Importieren", "Garmin", "Mein Konto löschen"]) for (const e of [<T key="t" variant="bodyStrong">{texte}</T>, <Txt key="x" as="row">{texte}</Txt>]) expect(suite(texte, largeur, e)).toEqual([1, 1.3, 1.5, 2]);
    // Les écrans Importieren et Garmin, en allemand : « Trainingstagebuch » faisait retomber tout le paragraphe à 110 %.
    const long = "Deine Aktivitäten können nach deiner Autorisierung in dein Trainingstagebuch kommen.", nom = "Datenschutzeinstellungen";
    for (const [texte, e] of [[long, <T key="t" variant="small">{long}</T>], [long, <Txt key="x">{long}</Txt>], [nom, <ListRow key="r" visual={<></>} title={nom} onPress={() => {}} />]] as const) {
      const recus = suite(texte, largeur, e);
      expect(recus).toEqual([...recus].sort((a, b) => a - b));
      expect(recus[3]).toBeGreaterThanOrEqual(texte === long ? 1.8 : 1.0);
    }
  }
});
