/* V1.7.5 — Analyse avancée par discipline on Android: the shared test set of the website (tests/fixtures/discipline-analysis-v175.json)
   gives, through the copied module, exactly the views and readings the website produces (discipline-analysis-v175.expected.json),
   and the page « Analyse par discipline » shows them side by side with the period before, a real V1.7.4 block and one session, with the
   missing values shown missing and every session opening its sheet. L3 (PRO-18, PRO-31): no rule, no source, no verdict on a drop. */
process.env.TZ = "UTC"; // the views print local dates; the expected output was written in UTC
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fireEvent, render as rendre, screen } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { Discipline } from "../src/screens/progress/DisciplineScreen";
import { DisciplineAnalysis, TrainingBlock, type AnalysisDiscipline, type AnalysisReference, type Schedule } from "../src/core";
import type { TrainingLog } from "../src/core/types";

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const render = (e: React.JSX.Element) => rendre(<SafeAreaProvider initialMetrics={metrics}>{e}</SafeAreaProvider>);
const read = (p: string) => JSON.parse(readFileSync(join(__dirname, p), "utf8"));
type Case = { name: string; options: { discipline: AnalysisDiscipline; sport?: string; group?: string; reference?: AnalysisReference } };
const FIXTURE = read("../../tests/fixtures/discipline-analysis-v175.json") as { version: string; now: string; weeks: number; schedule: Schedule; history: TrainingLog[]; cases: Case[] };
const EXPECTED = read("../../tests/fixtures/discipline-analysis-v175.expected.json") as { version: string; cases: { name: string; view: unknown; reading: string[] }[] };
const H = FIXTURE.history;
const NOW = new Date(FIXTURE.now);
const blocks = () => TrainingBlock.list(FIXTURE.schedule, H, { today: "2026-11-20", zone: "UTC" }).map((b) => ({ id: b.id, title: b.title, start: b.start, end: b.end }));

test("the Android copy of the module is the website's, with the same rules version", () => {
  expect(readFileSync(join(__dirname, "../src/core/web/discipline-analysis.js"), "utf8")).toBe(readFileSync(join(__dirname, "../../js/core/discipline-analysis.js"), "utf8"));
  expect(readFileSync(join(__dirname, "../src/core/web/progression.js"), "utf8")).toBe(readFileSync(join(__dirname, "../../js/core/progression.js"), "utf8"));
  expect(DisciplineAnalysis.VERSION).toBe(FIXTURE.version);
  expect(DisciplineAnalysis.VERSION).toBe(EXPECTED.version);
});

test.each(FIXTURE.cases.map((c, i) => [c.name, i] as const))("same view and same reading as the website — %s", (_name, i) => {
  const v = DisciplineAnalysis.view(H, { ...FIXTURE.cases[i].options, now: NOW, weeks: FIXTURE.weeks });
  expect(JSON.parse(JSON.stringify(v))).toEqual(EXPECTED.cases[i].view);
  expect(DisciplineAnalysis.reading(v)).toEqual(EXPECTED.cases[i].reading);
});

test("the block of the shared schedule is the V1.7.4 block « Base aérobie », finished, 14 September – 11 October", () => {
  expect(blocks()).toEqual([{ id: "blk-base", title: "Base aérobie", start: "2026-09-14", end: "2026-10-11" }]);
});

const plat = (x: unknown) => String(x ?? "").replace(/[\u00a0\u202f]/g, " ").replace(/\u2060/g, "");
const lire = (n: unknown): string => (typeof n === "string" ? n : Array.isArray(n) ? n.map(lire).join(" ") : n && typeof n === "object" ? lire((n as { children?: unknown }).children) : "");
const ecran = () => plat(lire(screen.toJSON()));
const rangee = (id: string) => { const lireNoeud = (x: { children: unknown[] }): string => x.children.map((c) => (typeof c === "string" ? c : lireNoeud(c as { children: unknown[] }))).join(" "); return plat(lireNoeud(screen.getByTestId(id) as unknown as { children: unknown[] })); };
const choisir = (etiquette: string, option: string) => { fireEvent.press(screen.getByTestId(etiquette)); fireEvent.press(screen.getByTestId(`${etiquette}-${option}`)); };
/** Aucune règle, aucune source, aucun verdict : seulement des nombres et des séances. */
const SANS_METHODE = /Règle|Source|médiane|verdict|retrait|insuffisant|÷|Écart-type|référence/;

test("endurance : les sorties longues de gravel face à la période d'avant, au bloc et à une sortie ; un trou reste « non mesurée » ; une séance s'ouvre", () => {
  const onOpen = jest.fn();
  render(<Discipline logs={H} blocs={blocks()} now={NOW} onOpen={onOpen} />);
  choisir("analysis-weeks", "6");
  expect(plat(screen.getByTestId("analysis-group").props.accessibilityLabel)).toBe("≈ 78 km, Chemin roulant");
  expect(rangee("analysis-row-speed")).toBe("Vitesse moyenne 20,9 km/h avant 19,6 km/h, en progrès, mesuré 3 fois sur 4");
  expect(ecran()).toMatch(/7 novembre non mesurée/);
  expect(ecran()).not.toMatch(SANS_METHODE);
  // La plus récente d'abord, comme dans toutes les listes de séances.
  const serie = (EXPECTED.cases[0].view as { series: { id: string; side: string }[] }).series, cote = (avant: boolean) => serie.filter((p) => (p.side === "reference") === avant).map((p) => `analysis-point-${p.id}`).reverse();
  expect(screen.getAllByTestId(/^analysis-point-/).map((x) => x.props.testID)).toEqual([...cote(false), ...cote(true)]);
  fireEvent.press(screen.getByTestId("analysis-point-g-c1"));
  expect(onOpen).toHaveBeenCalledWith("g-c1");
  // Les valeurs suivent la référence choisie, celles du site (cas 0, 1 et 2).
  const attendu = (cas: number) => plat((EXPECTED.cases[cas].view as { rows: { id: string; reference: { display: string } | null }[] }).rows.find((r) => r.id === "speed")!.reference?.display);
  choisir("analysis-ref", "block:blk-base");
  expect(rangee("analysis-row-speed")).toContain(`avant ${attendu(1)}`);
  choisir("analysis-ref", "period");
  choisir("analysis-ref", "session:g-r2");
  expect(rangee("analysis-row-speed")).toContain(`avant ${attendu(2)}`);
  choisir("analysis-ref", "none");
  expect(rangee("analysis-row-speed")).not.toContain("avant");
});

test("rien de mesuré avant : la ligne ne dit pas « avant — »", () => {
  const sans = H.map((l) => { const { elevation: _e, gpxStats: _g, ...details } = (l.details ?? {}) as Record<string, unknown>; return { ...l, details } as TrainingLog; });
  render(<Discipline logs={sans} blocs={blocks()} now={NOW} onOpen={() => undefined} />);
  choisir("analysis-weeks", "6");
  expect(rangee("analysis-row-elevation")).toBe("Dénivelé positif par km — mesuré 0 fois sur 5");
});

test("endurance : un historique trop court donne les valeurs de sa seule course, sans comparaison ; ce qui n'est pas mesuré le dit", () => {
  render(<Discipline logs={H} now={NOW} onOpen={() => undefined} />);
  choisir("analysis-weeks", "6");
  choisir("analysis-sport", "running");
  expect(rangee("analysis-row-hold")).toBe("Tenue de l’effort — mesuré 0 fois sur 1");
  expect(ecran()).not.toMatch(/en progrès|stable/);
  expect(ecran()).not.toMatch(SANS_METHODE);
});

test("force et escalade : variantes et échelles restent à part, niveaux en Fontainebleau, YDS sans niveaux", () => {
  render(<Discipline logs={H} now={NOW} onOpen={() => undefined} />);
  choisir("analysis-discipline", "strength");
  choisir("analysis-weeks", "6");
  fireEvent.press(screen.getByTestId("analysis-group"));
  expect(screen.getByTestId("analysis-group-strength:muscu_gym|squat|front|")).toBeTruthy();
  fireEvent.press(screen.getByTestId("sheet-close"));
  choisir("analysis-discipline", "climbing");
  expect(rangee("analysis-level-7A")).toBe("7A 0 réussie, 1 tentée");
  choisir("analysis-group", "climbing:bouldering|YDS|bloc");
  expect(screen.queryByTestId("analysis-levels")).toBeNull();
});

test("sans séance mesurée, une phrase et rien d'inventé", () => {
  render(<Discipline logs={[]} now={NOW} onOpen={() => undefined} />);
  expect(screen.getByTestId("analysis-empty")).toBeTruthy();
});
