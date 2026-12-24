/* L4, comparer deux versions d'un programme (PLA-01) : la comparaison écrite par le site (tests/fixtures/block-scenario-v176.json) se lit avec
   les mêmes nombres ; choisir une version, ou annuler ce choix, se lit avant d'être écrit et donne le même calendrier que le site. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fireEvent, screen } from "@testing-library/react-native";
import { BlockScenario, TrainingBlock, WeekPlan, type Schedule } from "../src/core";
import type { TrainingLog } from "../src/core/types";
import { setLocaleForTests } from "../src/i18n";
import { attendre, dans, dit, ecrits, JEUDI, mockNav, montrer, partir, seance, textes } from "../test-fixtures/planning";

jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: null } }) } } }));
jest.mock("../src/data/auth", () => ({ useOwner: () => jest.requireActual("../test-fixtures/planning").monde.compte, useAuth: () => ({ owner: "owner-a", status: "signedIn" }) }));
jest.mock("../src/lib/network", () => ({ ...jest.requireActual("../src/lib/network"), useOnline: () => jest.requireActual("../test-fixtures/planning").monde.enLigne }));
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), useNavigation: () => jest.requireActual("../test-fixtures/planning").mockNav }));
jest.mock("../src/data/hooks", () => jest.requireActual("../test-fixtures/planning").hooks());
/* eslint-disable @typescript-eslint/no-require-imports */
const { ComparaisonScreen } = require("../src/screens/planning/ComparaisonScreen");
const { PlanningScreen } = require("../src/screens/planning/PlanningScreen");
const { replay } = require("../../tools/block-scenario/replay.cjs") as { replay: (W: unknown, B: unknown, S: unknown, f: unknown, c: unknown) => { schedule: Schedule; pauses: string[]; journal: TrainingLog[] } };
/* eslint-enable @typescript-eslint/no-require-imports */

jest.setTimeout(30000);
const lire = (p: string) => JSON.parse(readFileSync(join(__dirname, p), "utf8"));
const FIXTURE = lire("../../tests/fixtures/block-scenario-v176.json") as { weeks: string[]; cases: { name: string }[] };
const ATTENDU = lire("../../tests/fixtures/block-scenario-v176.expected.json") as { cases: Record<string, { calendar: Record<string, (string | null)[]> }> };
const cas = (debut: string) => FIXTURE.cases.find((c) => c.name.startsWith(debut))!;
const calendrier = (s: Schedule, today: string) => Object.fromEntries(FIXTURE.weeks.map((m) => [m, WeekPlan.reference(s, m, { current: WeekPlan.weekOf(today) }).days.map((d) => (d ? `${d.sport}:${d.minutes ?? "?"}` : null))]));
const depuisLeSite = async (debut: string, now: string) => { const r = replay(WeekPlan, TrainingBlock, BlockScenario, FIXTURE, cas(debut)); await partir(new Date(now), { logs: r.journal, prefs: { schedule: r.schedule } as never }); return r; };
const toucher = async (id: string, ms = 1500) => { fireEvent.press(screen.getByTestId(id)); await attendre(ms); };
const page = async (params: object = { id: "velo-badminton" }) => montrer(<ComparaisonScreen navigation={mockNav} route={{ key: "c", name: "Comparaison", params }} />);
const dernier = () => ecrits[ecrits.length - 1]!.prefs.schedule!;
const lignes = (lire = dit) => screen.getAllByTestId(/^comparer-ligne-\d+$/).map((r) => lire(r.props.testID));
// La taille d'écran imitée se rend écran démonté : la changer sous un écran affiché changerait ses crochets.
afterEach(() => { jest.restoreAllMocks(); jest.useRealTimers(); });

test("les nombres du site : le temps, les jours libres, les séances un jour pris ; puis une version choisie à partir d'un lundi", async () => {
  await depuisLeSite("1 —", "2026-11-24T12:00:00+01:00");
  // Un texte à 200 % : quatre colonnes ne tiennent pas, chaque ligne devient trois phrases.
  await page();
  expect(lignes(dans)).toEqual(expect.arrayContaining([expect.stringMatching(/^Vélo Actuel : 12 h .* : 24 h .* : 12 h 30$/), expect.stringMatching(/^Séances un jour pris Actuel : 5 .* : 4 .* : 1$/)]));
  screen.unmount();
  jest.spyOn(require("react-native"), "useWindowDimensions").mockReturnValue({ width: 390, height: 844, scale: 2, fontScale: 1 });
  await page();
  expect(lignes()).toEqual(expect.arrayContaining([expect.stringMatching(/Vélo, Actuel 12 h, .* 24 h, .* 12 h 30$/), expect.stringMatching(/Séances un jour pris, Actuel 5, .* 4, .* 1$/)]));
  await toucher("comparer-version-b");
  await toucher("comparer-choisir");
  // La semaine en cours n'est pas proposée.
  expect(screen.queryByTestId("comparer-depuis-2026-11-23")).toBeNull();
  await toucher("comparer-depuis-2026-11-30");
  expect(dans("confirmer")).toMatch(/^\d semaines changent à partir du 30 novembre\./);
  await toucher("confirmer-non");
  expect(ecrits).toHaveLength(0);
  await toucher("comparer-choisir");
  await toucher("comparer-depuis-2026-11-30");
  await toucher("confirmer-oui");
  expect(ecrits).toHaveLength(1);
  expect(calendrier(dernier(), "2026-11-24")).toEqual(ATTENDU.cases[cas("3 —").name]!.calendar);
  expect(dernier().scenarios["velo-badminton"].applied).toMatchObject({ variant: "b", from: "2026-11-30", block: "cyclo-100", undone: null });
  expect(dans("comparer-choix")).toMatch(/« Une longue et une courte » est choisie À partir du 30 novembre/);
  // Une version choisie ne se règle plus : on annule d'abord.
  expect(screen.queryByTestId("comparer-choisir")).toBeNull();
});

test.each([["fr", 390, "table"], ["fr", 320, "etage"], ["de", 390, "etage"], ["de", 320, "phrases"]] as const)("%s, %i points de large : aucun temps coupé en deux (%s)", async (langue, width, forme) => {
  // Quatre colonnes ne tiennent pas partout : le nom de la ligne passe alors au-dessus, et sur le plus petit écran chaque version a sa phrase.
  jest.spyOn(require("react-native"), "useWindowDimensions").mockReturnValue({ width, height: 800, scale: 2, fontScale: 1 });
  await depuisLeSite("1 —", "2026-11-24T12:00:00+01:00");
  setLocaleForTests(langue);
  await page();
  expect([screen.queryByTestId("comparer-etage"), screen.queryByTestId("comparer-phrases")].map(Boolean)).toEqual([forme === "etage", forme === "phrases"]);
  const actuel = langue === "fr" ? "Actuel" : "Aktuell", heures = langue === "fr" ? "4 h" : "4 Std.";
  // Les mêmes nombres dans les trois formes, chacun avec le nom de sa colonne.
  expect(forme === "phrases" ? dans("comparer-ligne-1") : lignes()[0]).toContain(`${actuel}${forme === "phrases" ? " : " : " "}${heures}`);
});

test("annuler ce choix se lit d'abord, puis le programme d'avant revient", async () => {
  await depuisLeSite("3 —", "2026-11-26T12:00:00+01:00");
  await page();
  await toucher("comparer-annuler");
  expect(dans("confirmer")).toMatch(/changent à partir du 30 novembre\./);
  await toucher("confirmer-oui");
  expect(ecrits).toHaveLength(1);
  expect(calendrier(dernier(), "2026-11-26")).toEqual(ATTENDU.cases[cas("4 bis").name]!.calendar);
  expect(dans("comparer-annulee")).toBe("Choix annulé Ton planning d’avant est revenu.");
});

test("le Planning dit quelle version remplit la semaine, et ouvre la comparaison", async () => {
  await depuisLeSite("6 —", "2026-12-06T18:00:00+01:00");
  await montrer(<PlanningScreen navigation={mockNav} route={{ key: "p", name: "Plan" }} />);
  expect(dit("planning-suivi")).toBe("« Une longue et une courte » est choisie, Vélo ou badminton");
  await toucher("planning-suivi");
  expect(mockNav.navigate).toHaveBeenLastCalledWith("Comparaison", { id: "velo-badminton" });
});

test("retirer les séances des jours pris ne change que le brouillon", async () => {
  const avant = await depuisLeSite("1 —", "2026-11-24T12:00:00+01:00");
  await page();
  await toucher("comparer-adapter");
  expect(ecrits).toHaveLength(1);
  expect(dernier().scenarios["velo-badminton"].variants.a.weeks[3].days.every((d: unknown) => d === null)).toBe(true);
  expect(calendrier(dernier(), "2026-11-24")).toEqual(calendrier(avant.schedule, "2026-11-24"));
  expect(JSON.stringify({ b: dernier().blocks, w: dernier().weeks })).toBe(JSON.stringify({ b: avant.schedule.blocks, w: avant.schedule.weeks }));
});

test("une semaine d'une version : un jour, pour elle seule ou pour toutes ; les jours pris ; une étape ; un nom", async () => {
  const avant = await depuisLeSite("1 —", "2026-11-24T12:00:00+01:00");
  await page();
  const semaines = () => dernier().scenarios["velo-badminton"].variants.a.weeks as { days: ({ sport: string } | null)[] }[];
  await toucher("version-semaine-0");
  await toucher("jour-0");
  await toucher("pv-poser", 2500);
  const premier = semaines()[0]!.days[0]!.sport;
  expect(premier).toBeTruthy();
  await toucher("version-toutes");
  await toucher("jour-0");
  await toucher("pv-retirer", 2500);
  expect(semaines().every((w) => w.days[0] === null)).toBe(true);
  await toucher("version-pris", 2500);
  await toucher("pris-6");
  await toucher("pris-valider", 2500);
  const dispo = Object.values(dernier().scenarios["velo-badminton"].availability) as { days: boolean[]; pause: boolean }[];
  expect(dispo.some((d) => d.days[6] === false && !d.pause)).toBe(true);
  const etape = screen.getAllByTestId(/^version-etape-/)[0]!.props.testID as string;
  await toucher(etape);
  await toucher("comparer-etape-0", 2500);
  expect(dernier().scenarios["velo-badminton"].variants.a.place[etape.replace("version-etape-", "")]).toBe(0);
  await toucher("comparer-menu");
  await toucher("comparer-menu-nom-a", 2500);
  fireEvent.changeText(screen.getByTestId("cp-nom"), " ");
  await toucher("nom-valider");
  expect(dans("cp-nom-error")).toBe("Donne un nom.");
  fireEvent.changeText(screen.getByTestId("cp-nom"), "Sans le lundi");
  await toucher("nom-valider");
  expect(dernier().scenarios["velo-badminton"].variants.a.name).toBe("Sans le lundi");
  // Le planning suivi, lui, n'a pas bougé.
  expect(calendrier(dernier(), "2026-11-24")).toEqual(calendrier(avant.schedule, "2026-11-24"));
});

test("commencer une comparaison : la durée, un lundi, deux noms proposés ; la retirer ne change pas le planning", async () => {
  await partir(JEUDI, { logs: [seance("2026-12-22")], prefs: { schedule: { tuesday: { sport: "running", minutes: 45, note: "" } } } as never });
  await page({});
  expect(textes()).toMatch(/Ton planning ne change pas tant que tu n’as pas choisi\./);
  await toucher("cp-duree-2");
  await toucher("cp-commencer");
  const s = Object.values(dernier().scenarios)[0] as { id: string; title: string; start: string; count: number; variants: Record<string, { name: string }> };
  expect(s).toMatchObject({ title: "Comparaison du 24 décembre", start: "2026-12-28", count: 2 });
  expect([s.variants.a!.name, s.variants.b!.name]).toEqual(["Version A", "Version B"]);
  expect(mockNav.setParams).toHaveBeenLastCalledWith({ id: s.id });
  screen.unmount();
  await page({ id: s.id });
  // Deux versions pareilles au planning : rien à choisir encore.
  expect(screen.getByTestId("comparer-choisir").props.accessibilityState).toMatchObject({ disabled: true });
  await toucher("comparer-menu");
  await toucher("comparer-menu-retirer", 2500);
  expect(dans("confirmer")).toBe("Ton planning ne change pas.");
  await toucher("confirmer-oui");
  expect(BlockScenario.list(dernier())).toHaveLength(0);
  expect(mockNav.goBack).toHaveBeenCalled();
  expect(textes()).toMatch(/Comparaison retirée/);
  expect(textes()).not.toMatch(/n’existe plus/);
});

test("une comparaison disparue le dit et repart de zéro", async () => {
  await partir();
  await page({ id: "inconnue" });
  await attendre();
  expect(textes()).toMatch(/Cette comparaison n’existe plus/);
  expect(mockNav.setParams).toHaveBeenCalledWith({ id: undefined });
});
