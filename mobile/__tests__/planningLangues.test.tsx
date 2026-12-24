/* L4 : le Planning, les objectifs, les programmes et la comparaison en anglais et en allemand : leurs propres mots, aucun mot français
   oublié, aucune variable vide. (Avant : la carte « Cette semaine » de i18nProgress.test.tsx.) */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { screen } from "@testing-library/react-native";
import { BlockScenario, TrainingBlock, WeekPlan, type Schedule } from "../src/core";
import type { TrainingLog } from "../src/core/types";
import { setLocaleForTests } from "../src/i18n";
import { mockNav, montrer, partir } from "../test-fixtures/planning";

jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: null } }) } } }));
jest.mock("../src/data/auth", () => ({ useOwner: () => jest.requireActual("../test-fixtures/planning").monde.compte, useAuth: () => ({ owner: "owner-a", status: "signedIn" }) }));
jest.mock("../src/lib/network", () => ({ ...jest.requireActual("../src/lib/network"), useOnline: () => true }));
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), useNavigation: () => jest.requireActual("../test-fixtures/planning").mockNav }));
jest.mock("../src/lib/useGpsRecording", () => ({ useGpsRecording: () => ({ rec: null }) }));
jest.mock("../src/data/live", () => ({ ...jest.requireActual("../src/data/live"), useLiveFlag: () => true, useSavedLive: () => null }));
jest.mock("../src/data/hooks", () => jest.requireActual("../test-fixtures/planning").hooks());
/* eslint-disable @typescript-eslint/no-require-imports */
const { PlanningScreen } = require("../src/screens/planning/PlanningScreen");
const { ObjectifsScreen } = require("../src/screens/planning/ObjectifsScreen");
const { ProgrammesScreen } = require("../src/screens/planning/ProgrammesScreen");
const { ProgrammeNouveauScreen } = require("../src/screens/planning/ProgrammeNouveauScreen");
const { ProgrammeScreen } = require("../src/screens/planning/ProgrammeScreen");
const { ComparaisonScreen } = require("../src/screens/planning/ComparaisonScreen");
const { replay } = require("../../tools/block-scenario/replay.cjs") as { replay: (W: unknown, B: unknown, S: unknown, f: unknown, c: unknown) => { schedule: Schedule; pauses: string[]; journal: TrainingLog[] } };
/* eslint-enable @typescript-eslint/no-require-imports */

jest.setTimeout(30000);
const FIXTURE = JSON.parse(readFileSync(join(__dirname, "../../tests/fixtures/block-scenario-v176.json"), "utf8")) as { cases: { name: string }[] };
/** Tout ce qui se lit ou s'entend, sans les noms que la personne a écrits elle-même (programme, versions, étapes, notes). */
const mots = (ecrits: string[]) => {
  const lire = (n: unknown): string => {
    if (typeof n === "string") return n;
    if (Array.isArray(n)) return n.map(lire).join(" ");
    if (!n || typeof n !== "object") return "";
    const { props, children } = n as { props?: { accessibilityLabel?: string }; children?: unknown };
    return `${props?.accessibilityLabel ?? ""} ${lire(children)}`;
  };
  return ecrits.reduce((s, e) => s.split(e).join("·"), lire(screen.toJSON())).replace(/[\u00a0\u202f]/g, " ").replace(/ +/g, " ");
};
const FRANCAIS = /séances?\b|semaines?\b|programmes?\b(?=.*\b(de|du)\b)|\b(lundi|mardi|jeudi|décembre|novembre|Prévoir|Démarrer|Repos|Étape|Actuel|Objectif|jours|chaque|faites?)\b|[«»]|[{}]|undefined|NaN/;
const ECRANS = {
  planning: { ecran: () => <PlanningScreen navigation={mockNav} route={{ key: "p", name: "Plan" }} />, en: /Planner.*Monday/, de: /Planung.*Montag/ },
  objectifs: { ecran: () => <ObjectifsScreen navigation={mockNav} route={{ key: "g", name: "Goals" }} />, en: /Goals?/, de: /Ziele?/ },
  programmes: { ecran: () => <ProgrammesScreen navigation={mockNav} route={{ key: "l", name: "Programmes" }} />, en: /Week \d+ of \d+/, de: /Woche \d+ von \d+/ },
  creation: { ecran: () => <ProgrammeNouveauScreen navigation={mockNav} route={{ key: "n", name: "ProgrammeNouveau" }} />, en: /Which sport\?.*weeks/, de: /Sport.*Wochen/ },
  programme: { ecran: () => <ProgrammeScreen navigation={mockNav} route={{ key: "b", name: "Programme", params: { id: "cyclo-100" } }} />, en: /Week \d+ of \d+/, de: /Woche \d+ von \d+/ },
  comparaison: { ecran: () => <ComparaisonScreen navigation={mockNav} route={{ key: "c", name: "Comparaison", params: { id: "velo-badminton" } }} />, en: /Current/, de: /Aktuell|Jetzt/ },
} as const;
afterEach(() => { setLocaleForTests("fr"); jest.useRealTimers(); });

describe.each(["en", "de"] as const)("%s", (langue) => {
  test.each(Object.keys(ECRANS) as (keyof typeof ECRANS)[])("%s : ses mots, aucun mot français", async (nom) => {
    const r = replay(WeekPlan, TrainingBlock, BlockScenario, FIXTURE, FIXTURE.cases.find((c) => c.name.startsWith("1 —")));
    await partir(new Date("2026-11-24T12:00:00+01:00"), { logs: r.journal, prefs: { schedule: r.schedule } as never });
    setLocaleForTests(langue);
    await montrer(ECRANS[nom].ecran());
    const ecrits = [...Object.values(r.schedule.blocks), ...Object.values(r.schedule.scenarios)].flatMap((b) => JSON.stringify(b).match(/"(?:title|name|label|note)":"([^"]+)"/g) ?? []).map((m) => m.replace(/^"\w+":"|"$/g, "")).sort((a, b) => b.length - a.length);
    const dits = mots(ecrits);
    expect(dits).toMatch(ECRANS[nom][langue]);
    expect(dits.match(FRANCAIS)?.[0]).toBeUndefined();
  });
});
