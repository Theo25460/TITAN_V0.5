/* HUMAN DESIGN III, lot L0 — the native charts draw the same thing as the website, and give their values to the finger and to the ear. */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fireEvent, render, screen } from "@testing-library/react-native";
import Svg, { Circle, Path, Polyline } from "react-native-svg";
import { StyleSheet, Text, View } from "react-native";
import { Bars, LineChart, niceTop, Parts, Programme, Ridge, ridge, ridgeAt } from "../src/ui/Charts";
import { TARGET } from "../src/ui/Button";

/** The website's own files, read as they are served (plain scripts, not modules of this application). */
function website(...files: string[]) {
  const module = { exports: {} as Record<string, (...a: unknown[]) => never> };
  for (const f of files) new Function("module", readFileSync(path.join(__dirname, "../../js", f), "utf8"))(module);
  return module.exports;
}
(globalThis as { titanIcon?: () => string }).titanIcon = () => "";
const web = website("textes/fr.js", "ui/base.js", "ui/graphiques.js");

const MINUTES = [142, 205, 0, 188, 240, 171, 263, 120, 214, 287, 246, 127];
const LABELS = MINUTES.map((_, k) => `Semaine ${k + 1}`);
const chart = () => screen.getByTestId("chart");
const lay = () => fireEvent(chart(), "layout", { nativeEvent: { layout: { width: 372 } } });

it("the scale stops at the same round number on the Web and in the application", () => {
  for (const max of [0, 0.4, 1, 7, 13, 18, 28, 47, 72, 99, 101, 287, 1234]) for (const whole of [false, true]) {
    expect([max, niceTop(max, whole)]).toEqual([max, web.sommet(max, whole)]);
    expect(niceTop(max, whole)).toBeGreaterThanOrEqual(max);
  }
});

it("the ridge has the same bars as the website, at the same places", () => {
  const html: string = web.crete({ nom: "Crête", minutes: MINUTES, libelles: LABELS });
  const drawn = [...html.matchAll(/<path class="(m|v)( ici)?" d="([^"]+)"/g)].map((m) => ({ d: m[3], now: m[2] === " ici", rest: m[1] === "v" }));
  expect(ridge(MINUTES, 1000, 100)).toEqual(drawn);
  expect(drawn).toHaveLength(12);
  expect(drawn.filter((d) => !d.rest)).toHaveLength(11);
  const places = /data-positions="([^"]+)"/.exec(html)![1].split(" ").map(Number);
  places.forEach((p, k) => expect(ridgeAt(k, MINUTES.length) * 100).toBeCloseTo(p, 1));
});

it("an empty or a flat period draws nothing impossible", () => {
  expect(ridge([], 300, 96)).toEqual([]);
  expect(ridge([0, 0, 0], 300, 96).map((d) => [d.rest, /NaN|Infinity/.test(d.d)])).toEqual([[true, false], [true, false], [true, false]]);
  render(<Bars sentence="Rien" values={[0, 0]} labels={["a", "b"]} format={String} />); lay();
  render(<LineChart sentence="Un point" values={[5]} labels={["a"]} format={String} />); lay();
  render(<LineChart sentence="Aucun point" values={[]} labels={[]} format={String} />); lay();
  expect(JSON.stringify(screen.toJSON())).not.toMatch(/NaN|Infinity/);
});

it("the finger reads the nearest period; a screen reader walks from one to the next", () => {
  render(<Ridge sentence="Tu bouges chaque semaine" minutes={MINUTES} labels={LABELS} format={(m) => `${m} min`} />);
  lay();
  expect(chart().props.accessibilityLabel).toBe("Tu bouges chaque semaine");
  expect(chart().props.accessibilityValue.text).toBe("Semaine 12, 127 min");
  fireEvent(chart(), "responderGrant", { nativeEvent: { locationX: 30 } });
  expect(chart().props.accessibilityValue.text).toBe("Semaine 1, 142 min");
  const act = (actionName: string) => fireEvent(chart(), "accessibilityAction", { nativeEvent: { actionName } });
  act("decrement");
  expect(chart().props.accessibilityValue.text).toBe("Semaine 1, 142 min");
  act("increment"); act("increment");
  expect(chart().props.accessibilityValue.text).toBe("Semaine 3, 0");
});

it("a pace that gets faster goes up", () => {
  const heights = (inverse: boolean) => {
    render(<LineChart sentence="Allure" values={[352, 329]} labels={["a", "b"]} format={String} inverse={inverse} />); lay();
    const points = String(screen.UNSAFE_getByType(Polyline).props.points).split(" ").map((p) => Number(p.split(",")[1]));
    screen.unmount();
    return points;
  };
  const [before, after] = heights(true);
  expect(after).toBeLessThan(before);
  const [b2, a2] = heights(false);
  expect(a2).toBeGreaterThan(b2);
});

it("three axis marks at most, and the programme is read sport by sport", () => {
  render(<Programme sentence="Tes sports" labels={["Semaine 1", "Semaine 2"]} marks={["a", "b", "c", "d"].map((text, index) => ({ index, text }))} rows={[{ name: "Course", family: "endurance", strengths: [2, 0] }]} />);
  expect(screen.getByLabelText("Course, Semaine 1 2/4")).toBeTruthy();
  expect(["a", "b", "c", "d"].filter((m) => screen.queryByText(m, { includeHiddenElements: true }))).toEqual(["a", "b", "c"]);
});

it("a format receives the value alone, never the rank of the period", () => {
  const received: number[] = [];
  const format = (...a: unknown[]) => { received.push(a.length); return String(a[0]); };
  render(<Ridge sentence="Temps" minutes={[10, 20]} labels={["a", "b"]} format={format} />);
  render(<Bars sentence="Volume" values={[1, 2]} labels={["a", "b"]} format={format} />);
  render(<LineChart sentence="Poids" values={[1, 2]} labels={["a", "b"]} format={format} />);
  expect([...new Set(received)]).toEqual([1]);
});

/* Seen on both phones: the last point of the curve, the largest one, was cut on its right. */
it("no point of a curve leaves its drawing, the last and largest one included", () => {
  render(<LineChart sentence="Allure" values={[352, 340, 329]} labels={["a", "b", "c"]} format={String} />); lay();
  const svg = screen.UNSAFE_getByType(Svg), points = screen.UNSAFE_getAllByType(Circle);
  expect(points).toHaveLength(3);
  for (const { props } of points) {
    expect(Number(props.cx) - Number(props.r)).toBeGreaterThanOrEqual(0);
    expect(Number(props.cx) + Number(props.r)).toBeLessThanOrEqual(Number(svg.props.width));
  }
});

/* Vu sur les photos : « 5:33 /km » se coupait au bord droit, et la première valeur était barrée par la courbe. */
it("sur la courbe, la première et la dernière valeur s'écrivent sans leur unité, du côté où la courbe ne va pas", () => {
  const haut = (texte: string) => Number(StyleSheet.flatten(screen.getByText(texte, { includeHiddenElements: true }).props.style).top);
  const points = () => screen.UNSAFE_getAllByType(Circle).map(({ props }) => Number(props.cy));
  const dessiner = (values: number[]) => { render(<LineChart sentence="Allure" values={values} labels={["a", "b"]} format={(v) => `${v} /km`} short={String} />); lay(); };
  dessiner([10, 20]);
  expect(haut("10")).toBeGreaterThan(points()[0]);
  expect(chart().props.accessibilityValue).toEqual({ text: "b, 20 /km" });
  screen.unmount();
  dessiner([20, 10]);
  expect(haut("20")).toBeLessThan(points()[0]);
  screen.unmount();
  dessiner([20, 20, 10]);
  expect(haut("20")).toBeLessThan(points()[0]);
});

it("la marge d'une grande échelle grandit avec son nombre : « 16 000 » tient sur une ligne", () => {
  const largeur = (values: number[], texte: string) => { render(<Bars sentence="Pas" values={values} labels={["a", "b"]} format={String} />); lay(); const w = Number(StyleSheet.flatten(screen.getByText(texte, { includeHiddenElements: true }).props.style).width); screen.unmount(); return w; };
  const petite = largeur([12, 30], "30");
  expect(largeur([8000, 15000], "16\u202f000")).toBeGreaterThanOrEqual(petite * 1.4);
});

/* L3 : le temps par sport, et le bouton « Voir les valeurs » à côté de la phrase de chaque graphique (ACS-02). */
it("le bouton des valeurs s'aligne sur la marge et n'agrandit pas la phrase ; un nom ne touche pas sa première semaine", () => {
  const ecran = jest.spyOn(require("react-native"), "useWindowDimensions").mockReturnValue({ width: 412, height: 915, scale: 2, fontScale: 1 });
  render(<Programme sentence="Phrase" labels={["a"]} marks={[{ index: 0, text: "oct." }]} action={<View testID="bouton" />} rows={[{ name: "Musculation en salle", family: "force", strengths: [1] }]} />);
  const style = (n: { props: { style?: unknown } } | null) => StyleSheet.flatten(n!.props.style as never) as Record<string, number>;
  expect(style(screen.getByTestId("bouton-valeurs"))).toEqual({ marginVertical: (24 - TARGET) / 2, marginRight: (24 - TARGET) / 2 });
  const ligne = style(screen.getByLabelText("Musculation en salle, a 1/4")), nom = style(screen.getByText("Musculation en salle", { includeHiddenElements: true }));
  expect(ligne.gap).toBe(12);
  expect(style(screen.getByTestId("programme-axe", { includeHiddenElements: true })).marginLeft).toBe(nom.width + ligne.gap);
  ecran.mockRestore();
});

it("PRO-07: a bar starts from zero, so a value half as large is half as high; the scale says 0", () => {
  render(<Bars sentence="Semaine" values={[100, 50, 0]} labels={["a", "b", "c"]} format={String} />);
  lay();
  // « M x base v -h q 0 -r … »: the height of a bar is its straight side and its rounded corner.
  const barres = screen.UNSAFE_getAllByType(Path).map((x) => { const m = x.props.d.match(/^M[\d.]+ ([\d.]+)v-([\d.]+)q0 -([\d.]+)/)!; return { pied: Number(m[1]), haut: Number(m[2]) + Number(m[3]) }; });
  expect(barres).toHaveLength(2); // a week without a session draws nothing
  expect(barres[1].haut / barres[0].haut).toBeCloseTo(0.5, 2);
  // Its foot is the bottom of the drawing: an axis that starts higher would hide it.
  expect(barres.map((b) => b.pied)).toEqual([screen.UNSAFE_getByType(Svg).props.height - 1, screen.UNSAFE_getByType(Svg).props.height - 1]);
  expect(screen.getAllByText(/^(100|50|0)$/, { includeHiddenElements: true }).map((x) => x.props.children)).toEqual(expect.arrayContaining(["100", "50", "0"]));
});

it("les parts partent de zéro : la plus longue prend toute la place, le nom et la valeur sont écrits", () => {
  render(<Parts sentence="Course à pied en tête : 60 % de ton temps" rows={[{ name: "Course à pied", family: "endurance", value: 120, text: "2 h" }, { name: "Yoga", family: "mobilite", value: 30, text: "30 min" }]} />);
  expect(screen.getByRole("header", { name: "Course à pied en tête : 60 % de ton temps" })).toBeTruthy();
  expect(screen.getByLabelText("Course à pied, 2 h")).toBeTruthy();
  const longueur = (k: number) => StyleSheet.flatten(screen.getAllByTestId("part", { includeHiddenElements: true })[k].props.style).width;
  expect([longueur(0), longueur(1)]).toEqual(["100%", "25%"]);
});

it("chaque graphique reçoit le bouton de ses valeurs et sa mesure à côté de sa phrase", () => {
  const action = <Text>valeurs</Text>, commun = { sentence: "Phrase", detail: "Mesure", labels: ["a", "b"], action };
  for (const dessin of [
    <Ridge key="1" {...commun} minutes={[1, 2]} />, <Bars key="2" {...commun} values={[1, 2]} format={String} />, <LineChart key="3" {...commun} values={[1, 2]} format={String} />,
    <Programme key="4" {...commun} rows={[{ name: "Course", family: "endurance", strengths: [1, 2] }]} />, <Parts key="5" sentence="Phrase" detail="Mesure" action={action} rows={[]} />,
  ]) {
    render(dessin);
    expect([screen.getByText("Phrase"), screen.getByText("Mesure"), screen.getByText("valeurs")]).toHaveLength(3);
    screen.unmount();
  }
});

it("the lit bar is the period in progress, as on the website: the last one, another one, or none", () => {
  const drawn = (current?: number) => { render(<Bars sentence="Programme" values={[2, 3, 4]} labels={["a", "b", "c"]} current={current} format={String} />); lay(); const o = screen.UNSAFE_getAllByType(Path).map((p) => p.props.fillOpacity === 1); screen.unmount(); return o; };
  const site = (ici?: number) => [...(web.barres({ phrase: "Programme", valeurs: [2, 3, 4], libelles: ["a", "b", "c"], ici }) as string).matchAll(/<i class="([^"]*)" style="height/g)].map((m) => /\bici\b/.test(m[1]));
  expect(drawn()).toEqual([false, false, true]);
  expect(drawn(1)).toEqual([false, true, false]);
  expect(drawn(-1)).toEqual([false, false, false]);
  for (const ici of [undefined, 1, -1]) expect(drawn(ici)).toEqual(site(ici));
});
