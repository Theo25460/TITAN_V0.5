/* L4 : un planning écrit par le site (tests/fixtures/week-plan-v172.json et week-review-v173.json) se lit et se change sur le Planning de
   l'application avec les mêmes résultats. Les protections des essais de l'ancien écran « Ma semaine » sont rejouées ici, cas par cas. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { fireEvent, screen } from "@testing-library/react-native";
import { WeekPlan, WeekReview, type ReviewAction, type Schedule } from "../src/core";
import type { TrainingLog } from "../src/core/types";
import { attendre, dans, dit, ecrits, mockNav, monde, montrer, partir, textes } from "../test-fixtures/planning";

jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: null } }) } } }));
jest.mock("../src/data/auth", () => ({ useOwner: () => jest.requireActual("../test-fixtures/planning").monde.compte, useAuth: () => ({ owner: "owner-a", status: "signedIn" }) }));
jest.mock("../src/lib/network", () => ({ ...jest.requireActual("../src/lib/network"), useOnline: () => jest.requireActual("../test-fixtures/planning").monde.enLigne }));
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), useNavigation: () => jest.requireActual("../test-fixtures/planning").mockNav }));
jest.mock("../src/lib/useGpsRecording", () => ({ useGpsRecording: () => ({ rec: null }) }));
jest.mock("../src/data/live", () => ({ ...jest.requireActual("../src/data/live"), useLiveFlag: () => true, useSavedLive: () => null }));
jest.mock("../src/data/hooks", () => jest.requireActual("../test-fixtures/planning").hooks());
/* eslint-disable-next-line @typescript-eslint/no-require-imports */
const { PlanningScreen } = require("../src/screens/planning/PlanningScreen");

jest.setTimeout(30000);
const lire = (p: string) => JSON.parse(readFileSync(join(__dirname, p), "utf8"));
const cas = <C extends { name: string }>(f: { cases: C[] }, debut: string) => f.cases.find((c) => c.name.startsWith(debut))!;
const toucher = async (id: string, ms = 1500) => { fireEvent.press(screen.getByTestId(id)); await attendre(ms); };
const ouvrir = async () => montrer(<PlanningScreen navigation={mockNav} route={{ key: "p", name: "Plan" }} />);
const dernier = () => ecrits[ecrits.length - 1]!.prefs;
afterEach(() => jest.useRealTimers());

type Op = { op: "edit" | "decide" | "apply" | "undo"; day?: string; value?: { sport: string; minutes?: number }; id?: string; decision?: Parameters<typeof WeekPlan.decide>[2]; week?: string; action?: ReviewAction; today?: string; at?: string };
type Cas = { name: string; journal: string[]; ops: Op[]; edits?: { id: string; patch: Partial<TrainingLog> }[]; type?: Schedule; read?: { pauses?: string[] } };
type Jeu = { zone: string; today?: string; type: Schedule; logs: TrainingLog[]; cases: Cas[] };
const SEMAINE = lire("../../tests/fixtures/week-plan-v172.json") as Jeu;
const BILAN = lire("../../tests/fixtures/week-review-v173.json") as Jeu;
/** Les mêmes gestes que tools/week-plan/replay.mjs et tools/week-review/replay.mjs, avec le module commun. */
function rejouer(f: Jeu, debut: string) {
  const c = cas(f, debut), journal = f.logs.filter((l) => c.journal.includes(l.id)).map((l) => ({ ...l, ...c.edits?.find((e) => e.id === l.id)?.patch }));
  let schedule = JSON.parse(JSON.stringify(c.type || f.type)) as Schedule, pauses = c.read?.pauses ?? [];
  for (const o of c.ops) {
    const q = { today: o.today || f.today!, at: o.at };
    if (o.op === "decide") schedule = WeekPlan.decide(schedule, o.id!, o.decision!, q);
    else if (o.op === "apply") ({ schedule, pauses } = WeekReview.apply(schedule, journal.filter((l) => !o.at || new Date(l.date) <= new Date(o.at)), { ...q, week: o.week, zone: f.zone, pauses }, o.action!));
    else throw new Error(o.op);
  }
  return { journal, schedule, pauses };
}
const depuisLeSite = async (f: Jeu, debut: string, now: string) => { const r = rejouer(f, debut); await partir(new Date(now), { logs: r.journal, prefs: { schedule: r.schedule, cadencePauses: r.pauses } as never }); await ouvrir(); return r; };
const SAMEDI = "2026-11-21T10:00:00+01:00";
const vue = (s: Schedule) => WeekPlan.week(s, monde.logs, { week: "2026-11-16", today: "2026-11-21", zone: SEMAINE.zone, pauses: [] });

test("deux séances peuvent être celle du mardi : la personne choisit celle du soir, et rien d'autre n'est écrit", async () => {
  await depuisLeSite(SEMAINE, "3a", SAMEDI);
  await toucher("prevue-2026-11-16/1");
  expect(screen.getByTestId("relier-run-tue-am")).toBeTruthy();
  await toucher("relier-run-tue-pm");
  expect(ecrits).toHaveLength(1);
  expect(dernier().schedule!.weeks["2026-11-16"].occ["2026-11-16/1"]).toMatchObject({ kind: "link", session: "run-tue-pm" });
  expect(textes()).toMatch(/C’est noté/);
});

test("une séance faite à la place d'une autre garde ses vraies mesures et ouvre sa propre page", async () => {
  const { journal } = await depuisLeSite(SEMAINE, "1b", SAMEDI), avant = JSON.stringify(journal);
  expect(dit("faite-ride-thu")).toMatch(/jeudi 19 novembre.*[Vv]élo, 31,4 km, faite$/); // une seule mesure ; sa durée est sur sa page
  // La course du mardi est remplacée : elle ne reste pas à faire, et la semaine ne compte la sortie qu'une fois.
  expect(screen.queryByTestId("prevue-2026-11-16/1")).toBeNull();
  await toucher("faite-ride-thu");
  expect(mockNav.navigate).toHaveBeenLastCalledWith("SessionDetail", { id: "ride-thu" });
  expect(JSON.stringify(monde.logs)).toBe(avant);
});

test("une séance déplacée puis faite compte une seule fois", async () => {
  await depuisLeSite(SEMAINE, "2 —", SAMEDI);
  expect(screen.getAllByTestId("faite-run-thu")).toHaveLength(1);
  expect(screen.queryByTestId("prevue-2026-11-16/1")).toBeNull();
  expect(vue(monde.prefs.schedule).summary).toMatchObject({ moved: 1, extra: 0 });
  expect(dans("planning-compte")).toBe("2 sur 3 faites");
});

test("reporter au jeudi une course du mardi s'écrit comme sur le site ; relue, la semaine est la même", async () => {
  const r = rejouer(SEMAINE, "2 —");
  await partir(new Date("2026-11-19T07:00:00+01:00"), { logs: [], prefs: { schedule: JSON.parse(JSON.stringify(SEMAINE.type)), cadencePauses: [] } as never });
  await ouvrir();
  await toucher("prevue-2026-11-16/1");
  await toucher("dp-reporter");
  expect(dans("sheet")).toMatch(/^Jeudi 19 novembre/);
  await toucher("pv-poser");
  expect(dernier().schedule!.weeks["2026-11-16"].occ["2026-11-16/1"]).toMatchObject({ kind: "move", day: "2026-11-19" });
  expect(dernier().schedule!.tuesday).toMatchObject({ sport: "running" });
  const o = { week: "2026-11-16", today: "2026-11-21", zone: SEMAINE.zone, pauses: [] };
  expect(WeekPlan.snapshot(WeekPlan.week(dernier().schedule!, r.journal, o))).toEqual(WeekPlan.snapshot(WeekPlan.week(r.schedule, r.journal, o)));
});

test("la séance reliée a été changée de semaine ailleurs : la séance prévue redevient à faire", async () => {
  await depuisLeSite(SEMAINE, "6c", SAMEDI);
  expect(dit("prevue-2026-11-16/1")).toMatch(/non faite/);
  await toucher("prevue-2026-11-16/1");
  expect(screen.getByTestId("dp-reporter")).toBeTruthy();
});

test("une semaine en pause ne montre aucune séance manquée ; celle qui est faite reste", async () => {
  await depuisLeSite(SEMAINE, "7 —", SAMEDI);
  expect(dans("planning-pause")).toMatch(/^Semaine en pause/);
  expect(screen.getByTestId("faite-gym-thu")).toBeTruthy();
  expect(textes()).not.toMatch(/non faite/i);
});

/* ---------- Le bilan d'après ---------- */
const lundi = async (debut: string) => { await AsyncStorage.clear(); await depuisLeSite(BILAN, debut, "2026-11-30T09:00:00+01:00"); await toucher("planning-lundi"); };

test("le bilan suivant dit si le choix du lundi a tenu, d'après la séance vraiment faite", async () => {
  await lundi("5 —");
  expect(dans("bilan-suite")).toBe("Ton choix de lundi a tenu.");
  screen.unmount();
  // La séance a été faite le mardi quand même : le bilan ne dit pas qu'il a tenu.
  await lundi("5b");
  expect(screen.queryByText("Ton choix de lundi a tenu.")).toBeNull();
  screen.unmount();
  await lundi("11 —");
  expect(dans("bilan-suite")).toBe("Ton choix de lundi a tenu.");
});

test("peu de recul : ni constat ni proposition ; garder sa semaine reste possible", async () => {
  await partir(new Date("2026-11-23T09:00:00+01:00"), { logs: rejouer(BILAN, "7 —").journal, prefs: { schedule: rejouer(BILAN, "7 —").schedule, cadencePauses: [] } as never });
  await ouvrir();
  await toucher("planning-lundi");
  expect(screen.queryByTestId("bilan-constat")).toBeNull();
  expect(screen.getByTestId("bilan-keep")).toBeTruthy();
  // No answer in advance: every choice shows its empty circle; the chosen one takes the check.
  const cercles = screen.getAllByTestId("row-circle").length;
  expect(cercles).toBeGreaterThan(1);
  await toucher("bilan-keep");
  expect(screen.getAllByTestId("row-circle")).toHaveLength(cercles - 1);
});
