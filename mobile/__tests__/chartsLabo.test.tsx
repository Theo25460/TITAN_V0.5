/* N7 : les dessins du laboratoire dans l'application posent chaque chose à la même place que le site, donnent leurs valeurs au doigt et à
   l'oreille, et ne cassent pas sur une seule séance. */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet, View } from "react-native";
import { Circle, Path, Polygon, Polyline, Rect } from "react-native-svg";
import type { Annee, Charge, Courbes, Croise, Groupes, Modele, Nuage } from "../src/core/laboratoire";
import { DessinLabo, echelleGroupes, forceDuJour, placesCharge, placesCourbes, placesCroise, placesNuage } from "../src/ui/ChartsLabo";

const JOUR = 86_400_000;
const site = path.join(__dirname, "../../js");
/** Les fichiers du site, lus comme ils sont servis. */
const g = globalThis as Record<string, unknown>;
g.titanIcon = () => "";
const web = (() => {
  const module = { exports: {} as Record<string, (o: unknown) => string> };
  for (const f of ["textes/fr.js", "textes/laboratoire.js", "ui/base.js", "ui/graphiques.js", "ui/graphiques-labo.js"]) new Function("module", readFileSync(path.join(site, f), "utf8"))(module);
  return module.exports;
})();
const positions = (html: string) => /data-positions="([^"]*)"/.exec(html)![1]!.split(" ").map(Number);
const hauts = (html: string) => [...html.matchAll(/class="gr-p[^"]*" style="left:([\d.]+)%;top:([\d.]+)%"/g)].map((m) => ({ x: Number(m[1]), y: Number(m[2]) }));
const polygones = (html: string) => [...html.matchAll(/<polygon class="gr-bande" points="([^"]*)"/g)].map((m) => m[1]!.split(/,\s*|\s+/).map(Number));
const plat = (p: { x: number; y: number }[]) => p.flatMap((q) => [q.x, q.y]);
const poser = (m: Modele) => { render(<DessinLabo m={m} sentence="Une question ?" />); const c = screen.queryByTestId("chart"); if (c) fireEvent(c, "layout", { nativeEvent: { layout: { width: 350 } } }); };
const dit = () => screen.getByTestId("chart").props.accessibilityValue.text as string;
const geste = (actionName: string) => fireEvent(screen.getByTestId("chart"), "accessibilityAction", { nativeEvent: { actionName } });

const points = Array.from({ length: 12 }, (_, k) => ({ t: k * k * JOUR, v: 6 - k * 0.07 }));
const nuage: Nuage = {
  forme: "nuage", points, mediane: points.slice(2, 10), bande: 0.2, de: 0, a: 130 * JOUR, mieux: "bas", unite: "min/km", format: (v: number) => `${v.toFixed(2)} min/km`, court: (v: number) => v.toFixed(2),
  libelles: points.map((_, k) => `Séance ${k + 1}`), reperes: [{ t: 0, texte: "août" }, { t: 65 * JOUR, texte: "oct." }, { t: 130 * JOUR, texte: "déc." }], jalons: [{ t: 30 * JOUR, texte: "Prépa 10 km" }, { t: 900 * JOUR, texte: "Plus tard" }],
} as unknown as Nuage;
const charge: Charge = {
  forme: "charge", barres: [100, 200, 300, 0, 150].map((valeur, k) => ({ debut: `s${k}`, valeur, encours: k === 4 })), bande: [null, { bas: 80, haut: 120 }, { bas: 120, haut: 180 }, null, { bas: 200, haut: 320 }],
  dits: ["100", "200", "300", "0", "150, en cours"], format: String, libelles: ["a", "b", "c", "d", "e"], reperes: [{ index: 0, texte: "1er" }, { index: 4, texte: "29" }],
};
const vide = { ids: [] as string[], minutes: 0 };
const annee: Annee = {
  forme: "annee", semaines: [{ debut: "a", jours: [{ ids: ["1"], minutes: 20 }, vide, { ids: ["2"], minutes: 45 }, vide, { ids: ["3"], minutes: 75 }, vide, { ids: ["4"], minutes: 200 }] }, { debut: "b", jours: [{ ids: ["5"], minutes: 0 }, vide, null, null, null, null, null] }],
  valeurs: ["4 jours", "1 jour"], libelles: ["Semaine a", "Semaine b"], reperes: [],
};
const courbes: Courbes = {
  forme: "courbes", xs: [5, 10, 20, 40], mieux: "bas", unite: "min/km", format: (v) => `${v} min/km`, court: String, libelles: ["5 min", "10 min", "20 min", "40 min"], reperes: [],
  series: [{ nom: "Ces 12 semaines", valeurs: [4.1, 4.4, null, 5] }, { nom: "Les 12 d'avant", valeurs: [4.3, null, 4.9, 5.2] }],
};
const groupes: Groupes = { forme: "groupes", mieux: "bas", format: (v) => `${v} min/km`, groupes: [{ nom: "Avant", valeurs: [6, 5.8, 5.9, 5.7], mediane: 5.85, q1: 5.75, q3: 5.95 }, { nom: "Après", valeurs: [5.4, 5.5], mediane: 5.45, q1: 5.42, q3: 5.48 }] };
const croise: Croise = {
  forme: "croise", points: [{ x: 60, y: 6 }, { x: 30, y: 4 }, { x: 45, y: 5 }], uniteX: "min", unite: "/10", formatX: (v: number) => `${v} min`, formatY: (v: number) => `${v}/10`, courtX: String, courtY: String, axes: "À plat : la durée. En hauteur : le ressenti.",
} as unknown as Croise;

describe("les mêmes places que le site", () => {
  it("nuage : la date place le point, une allure plus rapide est plus haute, la bande suit la médiane", () => {
    const html = web.nuage!({ ...nuage, phrase: "Q" }), p = placesNuage(nuage);
    expect(p.points).toEqual(hauts(html));
    expect(p.points.map((q) => q.x)).toEqual(positions(html));
    expect([plat(p.bande)]).toEqual(polygones(html));
  });
  it("charge : la bande s'arrête là où l'habitude n'est pas connue", () => {
    const html = web.charge!({ ...charge, phrase: "Q" }), p = placesCharge(charge);
    expect(p.polygones.map(plat)).toEqual(polygones(html));
    expect(p.polygones).toHaveLength(2);
    expect(charge.barres.map((_, k) => p.centre(k))).toEqual(positions(html));
  });
  it("courbes : deux périodes sur la même échelle, un trou là où rien n'est mesuré", () => {
    const html = web.courbes!({ ...courbes, phrase: "Q" }), p = placesCourbes(courbes);
    expect([...p.series[1]!, ...p.series[0]!]).toEqual(hauts(html));
  });
  it("croisé et groupes : la même échelle", () => {
    expect(placesCroise(croise).points).toEqual(hauts(web.croise!({ ...croise, nomX: "x", nomY: "y", phrase: "Q" })));
    const x = echelleGroupes(groupes), html = web.groupes!({ ...groupes, phrase: "Q" });
    expect(groupes.groupes.flatMap((q) => q.valeurs.map(x))).toEqual([...html.matchAll(/class="pt" style="[^"]*?left:([\d.]+)%/g)].map((m) => Number(m[1])));
    expect(x(5.45)).toBeGreaterThan(x(5.85)); // plus rapide, donc plus à droite
  });
  it("une année : cinq forces, et rien pour un jour à venir", () => {
    const html = web.annee!({ ...annee, phrase: "Q" });
    expect(annee.semaines.flatMap((s) => s.jours.map(forceDuJour)).map((f) => (f === null ? "" : String(f)))).toEqual([...html.matchAll(/data-force="(\d|)"/g)].map((m) => m[1]));
  });
});

const natif = jest.requireActual<typeof import("react-native")>("react-native");
// Un téléphone à la taille de texte habituelle ; celui des essais a, lui, un texte doublé.
beforeEach(() => { jest.spyOn(natif, "useWindowDimensions").mockReturnValue({ width: 390, height: 844, scale: 3, fontScale: 1 }); });
afterEach(() => jest.restoreAllMocks());

it("nuage : la question, chaque séance lue une par une, le premier et le dernier niveau écrits, le repère d'un programme à sa date", () => {
  poser(nuage);
  expect(screen.getByRole("header")).toHaveTextContent(/^Une question.\?$/);
  expect(dit()).toBe("Séance 12, 5.23 min/km");
  geste("decrement");
  expect(dit()).toBe("Séance 11, 5.30 min/km");
  fireEvent(screen.getByTestId("chart"), "responderGrant", { nativeEvent: { locationX: 0 } });
  expect(dit()).toBe("Séance 1, 6.00 min/km");
  expect(screen.getByText("5.86")).toBeTruthy();
  expect(screen.getByText("5.37")).toBeTruthy();
  expect(screen.getByText("Prépa 10 km")).toBeTruthy();
  expect(screen.queryByText("Plus tard")).toBeNull();
  expect(screen.UNSAFE_getAllByType(Circle)).toHaveLength(12);
  expect(screen.UNSAFE_getAllByType(Polygon)).toHaveLength(1);
});

it("nuage : en très gros texte, les deux niveaux ne cachent pas la courbe", () => {
  jest.spyOn(natif, "useWindowDimensions").mockReturnValue({ width: 320, height: 640, scale: 2, fontScale: 2 });
  poser(nuage);
  expect(screen.UNSAFE_getAllByType(Polyline)).toHaveLength(1);
  expect(screen.queryByText("5.86")).toBeNull();
  expect(screen.queryByText("5.37")).toBeNull();
});

it("nuage : sans médiane, des points et aucune tendance ; un seul point ne casse rien", () => {
  poser({ ...nuage, mediane: [], bande: null, jalons: [] });
  expect(screen.UNSAFE_queryAllByType(Polyline)).toHaveLength(0);
  expect(screen.UNSAFE_queryAllByType(Polygon)).toHaveLength(0);
  screen.unmount();
  poser({ ...nuage, points: [{ t: 5, v: 6 }], libelles: ["Seule"], mediane: [], bande: null, de: 5, a: 5, reperes: [{ t: 5, texte: "5 août" }], jalons: [] });
  expect(dit()).toBe("Seule, 6.00 min/km");
  expect(JSON.stringify(screen.toJSON())).not.toMatch(/NaN|Infinity/);
});

it("charge : la semaine en cours est pleine, les autres plus claires, et chacune dit ce qu'elle vaut", () => {
  poser(charge);
  expect(screen.UNSAFE_getAllByType(Path).map((b) => b.props.fillOpacity).filter((o) => o > 0.2)).toEqual([0.55, 0.55, 0.55, 1]); // la semaine à zéro n'a pas de barre
  expect(dit()).toBe("e, 150, en cours");
});

it("une année : une case par jour connu, et la semaine se lit", () => {
  poser(annee);
  expect(screen.UNSAFE_getAllByType(Rect)).toHaveLength(9);
  expect(dit()).toBe("Semaine b, 1 jour");
});

it("courbes : la légende nomme les deux périodes ; une période seule n'en a pas", () => {
  poser(courbes);
  expect(screen.getByTestId("labo-legende", { includeHiddenElements: true })).toBeTruthy();
  geste("decrement");
  expect(dit()).toMatch(/^20 min, .*4\.9 min\/km/);
  expect(screen.UNSAFE_getAllByType(Polyline).map((l) => l.props.strokeDasharray)).toEqual(["4 4", undefined]);
  screen.unmount();
  poser({ ...courbes, series: [courbes.series[0]!] });
  expect(screen.queryByTestId("labo-legende", { includeHiddenElements: true })).toBeNull();
});

it("groupes : le nom, la médiane et le nombre de séances d'un trait", () => {
  poser(groupes);
  expect(screen.getAllByTestId("labo-groupe").map((x) => x.props.accessibilityLabel)).toEqual(["Avant, 5.85 min/km, 4 séances", "Après, 5.45 min/km, 2 séances"]);
});

it("croisé : les deux axes sont dits sous le dessin", () => {
  poser(croise);
  expect(screen.getByText(/En hauteur : le ressenti/)).toBeTruthy();
  expect(dit()).toBe("60 min, 6/10");
});

it("une valeur nulle n'a pas de barre", () => {
  poser({ forme: "parts", lignes: [{ nom: "Dos", valeur: 40, texte: "40" }, { nom: "Bras", valeur: 0, texte: "0" }] });
  const [dos, bras] = screen.getAllByTestId("part").map((x) => StyleSheet.flatten(x.props.style));
  expect(dos!.minWidth).toBe(4);
  expect([bras!.width, bras!.minWidth]).toEqual(["0%", 0]);
});

it("parts, barres et ligne prennent la couleur de l'espace, et la barre du jour principal est pleine", () => {
  poser({ forme: "parts", lignes: [{ nom: "Dos", valeur: 40, texte: "40", dit: "40 séries" }, { nom: "Bras", valeur: 10, texte: "10" }] });
  expect(screen.getAllByTestId("part").map((x) => StyleSheet.flatten(x.props.style).width)).toEqual(["100%", "25%"]);
  expect(screen.UNSAFE_getAllByType(View).some((v) => v.props.accessibilityLabel === "Dos, 40 séries")).toBe(true);
  screen.unmount();
  poser({ forme: "barres", valeurs: [2, 5, 1], libelles: ["lundi", "mardi", "mercredi"], dits: ["2 séances", "5 séances, 4 h", "1 séance"], ici: 1, format: String, reperes: [] });
  expect(screen.UNSAFE_getAllByType(Path).map((b) => b.props.fillOpacity)).toEqual([0.5, 1, 0.5]);
  geste("decrement");
  expect(dit()).toBe("mardi, 5 séances, 4 h");
});
