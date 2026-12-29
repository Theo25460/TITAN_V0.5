/* F6 : le repère de chaque sport dans l'application. Les règles sont essayées sur le site (tests/repere.test.mjs) ; ici, les mêmes phrases que
   le site, en trois langues, et ce que montrent Statistiques, Records, le résultat et la saisie. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, within } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { Format } from "../src/core";
import { recordText } from "../src/core/moment";
import { Reponses, type Repere } from "../src/core/reponses";
import type { TrainingLog } from "../src/core/types";
import { setLocaleForTests, type Locale } from "../src/i18n";
import { CATALOGS } from "../src/i18n/messages";
import { choisirFiltre, oublierFiltres } from "../src/lib/progresFiltre";
import { direRepere, phrase } from "../src/lib/progresPhrases";
import { recordLabel } from "../src/lib/recordBook";
import { dernierRecord, quandEtGain } from "../src/lib/recordPhrases";
import { entryMetricFields, metricLabel, metricUnitFor, metricUnitLabel, withMetric } from "../src/core/sportMetrics";
import { direCondition, direRecord, nomRepere } from "../src/lib/repereNoms";
import { resultSentence } from "../src/lib/result";

const mockNav = { navigate: jest.fn(), goBack: jest.fn(), setOptions: jest.fn(), setParams: jest.fn(), addListener: () => () => {}, isFocused: () => true };
const mockState: { logs: TrainingLog[] } = { logs: [] };
jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: null } }) } } }));
jest.mock("../src/data/auth", () => ({ useOwner: () => "owner-a", useAuth: () => ({ owner: "owner-a", status: "signedIn" }) }));
jest.mock("../src/lib/network", () => ({ ...jest.requireActual("../src/lib/network"), useOnline: () => true, isOnline: () => true }));
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), useNavigation: () => mockNav, usePreventRemove: jest.fn() }));
jest.mock("../src/data/career", () => ({ useCareer: () => ({ career: jest.requireActual("../src/core").CareerRules.build(mockState.logs, { range: "all" }), loading: false, stepsLoading: false, error: null }) }));
jest.mock("../src/data/hooks", () => ({
  ...jest.requireActual("../src/data/hooks"),
  useLogs: () => ({ data: mockState.logs, isLoading: false, isRefetching: false, isFetching: false, error: null, refetch: jest.fn(), logs: mockState.logs, active: mockState.logs, archived: [], confirmed: mockState.logs, pending: [], coverage: null }),
  useProfile: () => ({ data: { is_elite: false } }),
  usePrefs: () => ({ weeklyGoalSessions: 3, cadencePauses: [], favoriteSports: [], schedule: {}, onboardedAt: "x", notifications: {}, routines: [] }),
}));

/* eslint-disable @typescript-eslint/no-require-imports */
const { SPORTS, journal } = require("../../tests/fixtures/reperes.cjs") as { SPORTS: string[]; journal: (sport: string, now: Date, o?: object) => TrainingLog[] };
const { ProgressScreen } = require("../src/screens/progress/ProgressScreen");
const { RecordPageScreen } = require("../src/screens/progress/RecordPageScreen");
const { RepereLabo } = require("../src/screens/progress/LaboMorceaux");
/* eslint-enable @typescript-eslint/no-require-imports */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const g = globalThis as any;
const pour = (sport: string, logs: TrainingLog[], now: Date) => g.TitanRepere.pour(sport, logs, { now }) as Repere;
const MAINTENANT = new Date();
const plat = (s: string) => s.replace(/[\u00a0\u202f]/g, " ").replace(/\u2060/g, "");
const metrics = { frame: { x: 0, y: 0, width: 412, height: 915 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } };
const ouvrir = async (Ecran: React.ComponentType<object>, params?: object) => {
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><SafeAreaProvider initialMetrics={metrics}><Ecran {...{ navigation: mockNav, route: { key: "x", name: "x", params } }} /></SafeAreaProvider></QueryClientProvider>);
  await act(async () => {});
};
const statistiques = async (sport: string) => { mockState.logs = SPORTS.flatMap((s) => journal(s, MAINTENANT)); choisirFiltre("owner-a", { sport }); await ouvrir(ProgressScreen); return screen.getByTestId("reponse-repere"); };

beforeEach(async () => { setLocaleForTests("fr"); jest.clearAllMocks(); oublierFiltres(); await AsyncStorage.clear(); mockState.logs = []; });

describe("les mêmes mots que le site", () => {
  /** Les fichiers du site, tels quels : Babel ne sait pas les transformer hors de mobile/. */
  const site = () => {
    g.titanIcon ??= () => "";
    for (const f of ["textes/fr", "ui/base", "app/progres"]) new Function(readFileSync(join(__dirname, `../../js/${f}.js`), "utf8"))();
    return g.TitanProgres as { direRepere(x: unknown, sport: string): { titre: string; detail: string } | null };
  };
  test("les huit sports de démonstration, plus trois sports sans comparaison possible", () => {
    const S = site(), dits: string[] = [];
    for (const sport of [...SPORTS, "yoga", "surf", "skydiving"]) {
      const logs = SPORTS.includes(sport) ? journal(sport, MAINTENANT) : [], x = pour(sport, logs, MAINTENANT), ici = direRepere(x, sport), la = S.direRepere(x, sport);
      expect(ici && { titre: plat(ici.titre), detail: plat(ici.detail) }).toEqual(la && { titre: plat(la.titre), detail: plat(la.detail) });
      dits.push(`${sport} ${ici ? plat(ici.titre) : "rien"}`);
    }
    expect(dits).toEqual(expect.arrayContaining(["golf Tu progresses : 96 coups, contre 103 avant", "tennis Tu gagnes plus : 4 victoires sur 5, contre 1 avant", "archery Stable : 7,6 points", "football Tes 5 derniers matchs : 1 nul, 4 défaites", "shooting Encore 5 séances comparables pour savoir si tu progresses", "disc_golf Pas encore de quoi comparer", "skydiving rien"]));
  });
  test("chaque condition s'écrit comme sur le site", () => {
    const S = site(), base = { etat: "stable", mesure: "coups", sens: -1, unite: "coups", recent: 90, avant: 90, k: 5, n: 10, prudence: [], manque: null };
    for (const c of [{ champ: "bow", valeur: "Arc nu" }, { champ: "position", valeur: "Couché" }, { champ: "venue", valeur: "Le Mans" }, { champ: "km", de: 8, a: 8.4 }, { champ: "km", de: 10, a: 10 }, { champ: "games", valeur: 1 }, { champ: "games", valeur: 3 }, { champ: "lest", valeur: 7.5 }, { champ: "height", valeur: "7,5 m" }]) {
      const x = { ...base, conditions: [c] };
      expect(plat(direRepere(x as Repere, "golf")!.detail)).toBe(plat(S.direRepere(x, "golf")!.detail));
    }
  });
  test("chaque mesure, chaque condition et chaque nom de record a ses mots", () => {
    const manque: string[] = [], conf = g.SPORTS_CONFIG as Record<string, object>;
    for (const sport of Object.keys(conf)) for (const r of g.TitanRepere.regles(sport) ?? []) if (!CATALOGS.fr[`progres.repere.mesures.${r.id}`]) manque.push(`${sport} ${r.id}`);
    for (const [mesure, nom] of Object.entries(g.TitanRepere.NOMS)) if (CATALOGS.fr[`progres.repere.noms.${mesure}`] !== nom) manque.push(`nom ${mesure}`);
    expect(manque).toEqual([]);
  });
});

test("anglais et allemand : aucun mot français, les nombres et les unités de la langue", () => {
  const lire = (locale: Locale, sport: string) => { setLocaleForTests(locale); const x = direRepere(pour(sport, journal(sport, MAINTENANT), MAINTENANT), sport)!; return `${plat(x.titre)} | ${plat(x.detail)}`; };
  expect(lire("en", "golf")).toBe("You’re improving: 96 strokes, 103 before | Strokes, 18 holes. Your last 5 sessions against the 5 before. Courses are not equally hard.");
  expect(lire("de", "golf")).toBe("Du wirst besser: 96 Schläge, vorher 103 | Schläge, 18 Löcher. Deine letzten 5 Einheiten gegen die 5 davor. Nicht jeder Platz ist gleich schwer.");
  expect(lire("en", "archery")).toBe("Steady: 7.6 points | Average per arrow, 30 m, barebow. Your last 5 sessions against the 5 before.");
  expect(lire("de", "archery")).toContain("30 m, Blankbogen.");
  // Le nom d'un exercice est celui que la personne a écrit.
  expect(lire("en", "plank")).toMatch(/^You’re improving: 80 s, 65 before \| Planche, longest hold\./);
  expect(lire("en", "football")).toBe("Your last 5 matches: 1 draw, 4 losses | The 5 before: 4 wins, 1 draw. Stronger or weaker opponents change the result.");
  expect(lire("de", "shooting")).toBe("Noch 5 vergleichbare Einheiten, um deinen Fortschritt zu sehen | Ringzahl, 60 Schüsse, 10 m, Stehend. Schon 3 so eingetragen.");
  expect(lire("en", "disc_golf")).toBe("Nothing to compare yet | To log next time: the number of throws.");
  setLocaleForTests("en");
  expect(Format.recordValue("chrono", 62.35)).toBe("1:02.35");
  expect(Format.recordValue("coups", 1)).toBe("1 stroke");
  expect(direCondition({ champ: "km", de: 8, a: 8.4 })).toBe("8 to 8.4 km");
  expect(nomRepere({ mesure: "coups", conditions: [{ champ: "holes", valeur: 18 }] }, "Meilleur score, 18 trous")).toBe("Best score, 18 holes");
});

describe("à l'écran", () => {
  test("golf : la réponse vient en premier, et ses valeurs s'ouvrent", async () => {
    const repere = await statistiques("golf");
    expect(screen.getAllByTestId(/^reponse-/)[0]).toBe(repere);
    expect(within(repere).getByText("Plus haut, c’est mieux")).toBeTruthy();
    expect(plat(within(repere).getByText(/^Tu progresses/).props.children)).toBe("Tu progresses : 96 coups, contre 103 avant");
    fireEvent.press(within(repere).getByTestId("valeurs-repere"));
    expect(plat(String(within(screen.getByTestId("valeurs")).getAllByText(/coups$/)[0]!.props.children))).toBe("93 coups");
  });
  test("tennis : cinq résultats, chacun dit avec son jour ; jamais la couleur seule", async () => {
    const repere = await statistiques("tennis"), cases = within(repere).getAllByTestId(/^resultat-/);
    expect(cases.map((c) => c.props.testID)).toEqual(["resultat-gagne", "resultat-gagne", "resultat-perdu", "resultat-gagne", "resultat-gagne"]);
    expect(cases[2]!.props.accessibilityLabel).toMatch(/^\d+(er)? \S+ \d{4}, Défaite$/);
    expect(cases[4]!.props.accessibilityLabel).toMatch(/^Dernier match, \d+(er)? \S+ \d{4}, Victoire$/);
    expect(within(repere).getByText("Dernier match à droite", { includeHiddenElements: true })).toBeTruthy();
    expect(within(repere).getAllByText("V")).toHaveLength(4);
  });
  test("disc golf : ce qu'il faut noter, sans bouton de valeurs ; parachutisme : rien", async () => {
    const repere = await statistiques("disc_golf");
    expect(within(repere).getByText("Pas encore de quoi comparer")).toBeTruthy();
    expect(within(repere).queryByTestId("valeurs-repere")).toBeNull();
  });
  test("le laboratoire dit la même réponse, et rien pour le parachutisme", () => {
    render(<RepereLabo sport="golf" logs={journal("golf", MAINTENANT)} />);
    expect(within(screen.getByTestId("labo-repere")).getByText(/Tu progresses/)).toBeTruthy();
    screen.rerender(<RepereLabo sport="skydiving" logs={journal("golf", MAINTENANT)} />);
    expect(screen.queryByTestId("labo-repere")).toBeNull();
  });
  test("la page du record du golf : moins de coups monte, la courbe le dit, et la valeur d'avant se lit seule", async () => {
    mockState.logs = journal("golf", MAINTENANT);
    const r = Reponses.records(mockState.logs, { sport: "golf" }).liste.find((x) => x.mesure === "coups")!;
    expect([r.valeur, r.sens, r.gain]).toEqual([93, -1, 2]);
    expect(plat(quandEtGain(r, MAINTENANT))).toMatch(/, avant 95 coups$/);
    const { nom, suite } = dernierRecord(r, MAINTENANT);
    expect(plat(`${nom} ${suite}`)).toMatch(/^Ton meilleur score sur 18 trous\. Avant : 95 coups, le \d+(er)? \S+( \d{4})?\.$/);
    await ouvrir(RecordPageScreen, { sport: "golf", id: r.id });
    expect(screen.getByText(/93 coups, contre 95 avant/)).toBeTruthy();
    expect(screen.getByText("Plus haut, c’est mieux")).toBeTruthy();
  });
});

test("chaque record propre à un sport se dit en une phrase, dans les trois langues", () => {
  const noms = Object.keys(g.TitanRepere.NOMS), dire = (mesure: string, conditions: object[], unite = "coups") => plat(direRecord({ mesure, unite, nom: "", conditions: conditions as never }));
  for (const locale of ["fr", "en", "de"] as Locale[]) { setLocaleForTests(locale); expect(noms.filter((m) => !CATALOGS[locale][`progres.repere.records.${m}`])).toEqual([]); }
  setLocaleForTests("fr");
  expect(dire("rameur", [{ champ: "distance_m", valeur: 2000 }], "chrono")).toBe("Ton meilleur temps sur 2 000 m.");
  expect(dire("fleche", [{ champ: "distance_m", valeur: 18 }, { champ: "bow", valeur: "Arc nu" }], "points")).toBe("Ta meilleure moyenne par flèche à 18 m, arc nu.");
  setLocaleForTests("en");
  expect(dire("coups", [{ champ: "holes", valeur: 18 }])).toBe("Your best score over 18 holes.");
  setLocaleForTests("de");
  expect(dire("coups", [{ champ: "holes", valeur: 18 }])).toBe("Dein bestes Ergebnis über 18 Löcher.");
});

test("deux scores choisissent le résultat, et l'unité du score est celle du sport, dans les trois langues", () => {
  expect(withMetric("football", { score_for: "2" }, "score_against", "1")).toEqual({ score_for: "2", score_against: "1", match_result: "Victoire" });
  expect(withMetric("football", { score_for: "1", match_result: "Victoire" }, "score_against", "1")).toEqual({ score_for: "1", score_against: "1", match_result: "Victoire" });
  // Toucher le résultat déjà choisi par le score le confirme ; sans score, il s'enlève.
  expect(withMetric("tennis", { sets_won: "2", sets_lost: "1", match_result: "Victoire" }, "match_result", null).match_result).toBe("Victoire");
  expect(withMetric("tennis", { match_result: "Victoire" }, "match_result", null).match_result).toBeNull();
  const unites = (sport: string) => entryMetricFields(sport).filter((f) => f.id.startsWith("score_")).map((f) => metricUnitLabel(f.unit));
  expect([unites("football"), unites("rugby"), unites("tennis")]).toEqual([["buts", "buts"], ["points", "points"], []]);
  setLocaleForTests("en");
  expect([unites("handball"), metricUnitFor("buts", 1), metricLabel(entryMetricFields("disc_golf").find((f) => f.id === "strokes")!)]).toEqual([["goals", "goals"], "goal", "Throws"]);
  setLocaleForTests("de");
  expect([unites("handball"), metricUnitFor("buts", 1), metricLabel(entryMetricFields("golf").find((f) => f.id === "strokes")!)]).toEqual([["Tore", "Tore"], "Tor", "Schläge"]);
});

test("la fin de séance fête un golf mieux joué, jamais une première partie ni un parcours plus court", () => {
  const logs = journal("golf", MAINTENANT), derniere = logs.at(-1)!;
  const dit = resultSentence(derniere, { logs, now: MAINTENANT })!;
  expect(plat(`${dit.strong}${dit.rest}`)).toMatch(/^Meilleur score, 18 trous : 93 coups, contre 95 coups avant/);
  setLocaleForTests("en");
  expect(resultSentence(derniere, { logs, now: MAINTENANT })!.strong).toBe("Best score, 18 holes");
  setLocaleForTests("fr");
  const premiere = journal("golf", MAINTENANT, { valeurs: [93] });
  expect(resultSentence(premiere[0]!, { logs: premiere, now: MAINTENANT })?.strong ?? "").not.toMatch(/coups/);
  const neuf = [...logs.slice(0, -1), { ...derniere, details: { ...derniere.details, extras: { holes: 9, strokes: 45 } } } as TrainingLog];
  expect(resultSentence(neuf.at(-1)!, { logs: neuf, now: MAINTENANT })?.strong ?? "").not.toMatch(/coups/);
});

test("un record garde son nom et sa valeur dans chaque langue", () => {
  const r = g.TitanInsights.records(journal("golf", MAINTENANT), "golf", MAINTENANT.getTime()).find((x: { kind: string }) => x.kind === "mesure");
  expect([recordLabel(r), recordText(r)]).toEqual(["Meilleur score, 18 trous", "93 coups"]);
  setLocaleForTests("de");
  expect([recordLabel(r), recordText(r)]).toEqual(["Bestes Ergebnis, 18 Löcher", "93 Schläge"]);
});

test("les phrases d'une réponse restent celles d'avant pour la course", () => {
  const course = Array.from({ length: 10 }, (_, k) => ({ id: `c${k}`, sport: "running", unit: "km", val: 10, date: new Date(MAINTENANT.getTime() - (10 - k) * 5 * 86_400_000).toISOString(), details: { duration: 55 - k } }) as unknown as TrainingLog);
  const f = Reponses.construire(course, { sport: "running", now: MAINTENANT });
  expect(f.reponses.map((r) => r.id)).not.toContain("repere");
  expect(phrase(f.reponses.find((r) => r.id === "allure")!, f).titre).toMatch(/^Et plus vite/);
});
