/* V1.7.1 — Comparaisons justes on Android: the shared test set of the website (tests/fixtures/comparables-v171.json) gives,
   through the copied module, exactly the selection the website produces (tests/fixtures/comparables-v171.expected.json). L3: the
   session sheet says one sentence or nothing; the kept sessions stay one touch away, the rule and the sample are no longer shown. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { ToastProvider } from "../src/components/Toast";
import { Progression } from "../src/core";
import type { TrainingLog } from "../src/core/types";

const mockLogs: { logs: TrainingLog[] } = { logs: [] };
jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: null } }) } } }));
jest.mock("../src/data/auth", () => ({ useOwner: () => "owner-a", useAuth: () => ({ owner: "owner-a" }) }));
jest.mock("../src/data/api", () => ({ ...jest.requireActual("../src/data/api"), routeForEvent: async () => null, sessionMatches: async () => [], sessionChanges: async () => [] }));
jest.mock("../src/data/hooks", () => ({ ...jest.requireActual("../src/data/hooks"), useLogs: () => ({ logs: mockLogs.logs, archived: [], data: mockLogs.logs, isError: false, isFetching: false, refetch: jest.fn() }), useProfile: () => ({ data: null }) }));
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { SessionDetailScreen } = require("../src/screens/session/SessionDetailScreen");

const read = (p: string) => JSON.parse(readFileSync(join(__dirname, p), "utf8"));
const FIXTURE = read("../../tests/fixtures/comparables-v171.json") as { rulesVersion: string; history: TrainingLog[]; cases: { name: string; subject: string }[] };
const EXPECTED = read("../../tests/fixtures/comparables-v171.expected.json") as { rulesVersion: string; cases: Record<string, { selection: unknown; comparison: unknown }> };
const H = FIXTURE.history;
const byId = (id: string) => H.find((l) => l.id === id)!;

test("the Android copy of the engine is the website's, with the same rules version", () => {
  expect(readFileSync(join(__dirname, "../src/core/web/progression.js"), "utf8")).toBe(readFileSync(join(__dirname, "../../js/core/progression.js"), "utf8"));
  expect(Progression.RULES_VERSION).toBe(FIXTURE.rulesVersion);
  expect(Progression.RULES_VERSION).toBe(EXPECTED.rulesVersion);
});

test.each(FIXTURE.cases.map((c) => [c.name, c.subject]))("same comparables and same sources as the website — %s", (_name, subject) => {
  const log = byId(subject);
  expect(Progression.snapshot(Progression.comparables(log, H))).toEqual(EXPECTED.cases[subject].selection);
  const c = Progression.compare(log, H);
  expect(c ? { previous: c.previous.id, basis: c.basis, items: c.items.map((i) => ({ id: i.id, now: Progression.formatValue(i), before: Progression.formatValue(i, "previous"), direction: i.direction })) } : null).toEqual(EXPECTED.cases[subject].comparison);
});

/** La vraie fiche, sur le jeu d'essai du site : ce qu'elle garde de la comparaison, sans règle ni échantillon à l'écran (PRO-17). */
const nav = { navigate: jest.fn(), push: jest.fn(), goBack: jest.fn(), replace: jest.fn(), setOptions: jest.fn(), canGoBack: () => true };
async function fiche(id: string) {
  mockLogs.logs = H.map((l) => ({ syncStatus: "confirmed", ...l }) as TrainingLog);
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 412, height: 915 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } }}>
        <ToastProvider><SessionDetailScreen navigation={nav} route={{ key: "k", name: "SessionDetail", params: { id } }} /></ToastProvider>
      </SafeAreaProvider>
    </QueryClientProvider>,
  );
  await act(async () => {});
}
const METHODE = /Règle|règles 2026|Échantillon|examinées|Médiane|données insuffisantes|élargie|en retrait/;

test("the sheet says its sentence, and the kept sessions are the website's, in order; each opens its own sheet", async () => {
  await fiche("run-today");
  expect(screen.getByTestId("detail-phrase")).toHaveTextContent(/19 s par kilomètre plus vite que tes 3 dernières sorties|la plus rapide/);
  expect(screen.queryByText(METHODE)).toBeNull();
  fireEvent.press(screen.getByTestId("detail-menu"));
  fireEvent.press(screen.getByTestId("menu-comparables"));
  const attendues = (EXPECTED.cases["run-today"].selection as { retained: { id: string }[] }).retained.map((r) => r.id);
  expect(attendues).toEqual(["run-road-3", "run-road-2", "run-road-1"]);
  expect(screen.getAllByTestId(/^comparable-/)).toHaveLength(attendues.length);
  attendues.forEach((id, k) => {
    fireEvent.press(screen.getByTestId(`comparable-${k + 1}`));
    expect(nav.push).toHaveBeenLastCalledWith("SessionDetail", { id });
    fireEvent.press(screen.getByTestId("detail-menu"));
    fireEvent.press(screen.getByTestId("menu-comparables"));
  });
});

test("limit case: an unknown scale compares nothing, and the sheet stays silent", async () => {
  await fiche("boulder-yds");
  expect(screen.queryByTestId("detail-phrase")).toBeNull();
  expect(screen.queryByText(METHODE)).toBeNull();
  fireEvent.press(screen.getByTestId("detail-menu"));
  expect(screen.queryByTestId("menu-comparables")).toBeNull();
});

test("strength and climbing: only the same variant and the same scale are kept", async () => {
  for (const id of ["lift-today", "boulder-today"]) {
    await fiche(id);
    fireEvent.press(screen.getByTestId("detail-menu"));
    fireEvent.press(screen.getByTestId("menu-comparables"));
    expect(screen.getAllByTestId(/^comparable-/)).toHaveLength((EXPECTED.cases[id].selection as { retained: unknown[] }).retained.length);
    expect(screen.queryByText(METHODE)).toBeNull();
    screen.unmount();
  }
});
