/* N5 — the Atlas on Android and iOS, from the first touch to the gate. The data layer and the rules are the real ones; the server plays
   them too (test-fixtures/atlas.ts), so a screen that offers a forbidden action fails here. Same journeys as tests/e2e/atlas.e2e.mjs. */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react-native";
import type { ReactElement } from "react";
import { StyleSheet } from "react-native";
import { around, freshClient, textIn } from "../test-fixtures/adventure";
import { REFERENCE_NOW } from "../test-fixtures/data";
import { debut, partie, serveurAtlas } from "../test-fixtures/atlas";
import TOUT from "../test-fixtures/atlas-region.json";
import type { AtlasAction } from "../src/core/atlas";
import { flagsKey } from "../src/data/flags";
import { queryClient } from "../src/data/queryClient";
import { setLocaleForTests } from "../src/i18n";
import { ToastProvider } from "../src/components/Toast";
import { TARGET } from "../src/ui/Button";

let mockServer = serveurAtlas(), mockId = 0, mockOnline = true, mockLogs: unknown[] = [], mockGoals: unknown[] = [];
const mockOther: string[] = [];
jest.mock("expo-crypto", () => ({ ...jest.requireActual("expo-crypto"), randomUUID: () => `action-${++mockId}` }));
jest.mock("../src/lib/supabase", () => ({ supabase: {
  auth: { getSession: async () => ({ data: { session: { user: { id: "owner-a" }, access_token: "t" } } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) },
  rpc: (name: string, args: Record<string, unknown>) => ({ setHeader: async () => { if (name.startsWith("titan_atlas_")) return mockServer.rpc(name, args ?? {}); mockOther.push(name); return { data: null, error: { code: "PGRST202", message: "unknown" } }; } }),
} }));
const mockNav = { navigate: jest.fn(), goBack: jest.fn() };
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), useNavigation: () => mockNav, useIsFocused: () => true }));
jest.mock("../src/data/auth", () => ({ useOwner: () => "owner-a", useAuth: () => ({ status: "signedIn", owner: "owner-a" }) }));
jest.mock("../src/lib/network", () => ({ useOnline: () => mockOnline, isOnline: () => mockOnline, onReconnect: () => () => undefined }));
jest.mock("../src/lib/motion", () => ({ useReducedMotion: () => true, reducedMotion: () => true }));
jest.mock("../src/data/hooks", () => {
  const actual = jest.requireActual("../src/data/hooks");
  return { ...actual, useLogs: () => ({ data: mockLogs, logs: mockLogs, active: mockLogs, archived: [], pending: [], confirmed: mockLogs }), usePrefs: () => actual.prefsOf(null), useGoals: () => ({ data: mockGoals }) };
});
const mockShare = jest.fn(async (..._: unknown[]) => undefined);
jest.mock("../src/lib/shareImage", () => ({ ...jest.requireActual("../src/lib/shareImage"), shareAtlasImage: (...a: unknown[]) => mockShare(...a) }));

jest.mock("../src/data/receipts", () => ({ useReceipt: () => ({ log_id: "log-1", xp: 90, requested_xp: 90, level_after: 4, xp_after: 100, next_level_xp: 900 }) }));
jest.mock("../src/ads/useSessionInterstitial", () => ({ useSessionInterstitial: () => async () => false }));
jest.mock("../src/lib/haptics", () => ({ haptic: jest.fn() }));

/* eslint-disable @typescript-eslint/no-require-imports */
const { SessionResultScreen } = require("../src/screens/session/SessionResultScreen"), { LignesAtlas } = require("../src/screens/atlas/LignesAtlas");
const { AdventureScreen } = require("../src/screens/adventure/AdventureScreen");
const { PersonnageScreen } = require("../src/screens/atlas/Personnage"), { SacScreen } = require("../src/screens/atlas/Sac"), { HistoireScreen } = require("../src/screens/atlas/Histoire"), { MondeScreen } = require("../src/screens/atlas/Monde");
const data = require("../src/data/atlas") as typeof import("../src/data/atlas");
/* eslint-enable @typescript-eslint/no-require-imports */

const ACTIONS = TOUT as AtlasAction[], EPREUVE = ACTIONS.findIndex((a) => a.v === "tenter");
const DEBUT: AtlasAction[] = [{ v: "parler", scene: "debut", choix: "commencer" }, { v: "allumer" }, { v: "voyager", chemin: "hameau~pont" }];
const faits = () => mockServer.etat.regions.aube!.faits;
/** Opens a screen with the flag of the account; `flag: false` leaves the old map. */
async function show(ui: ReactElement, flag = true) {
  const qc = freshClient();
  queryClient.setQueryData(flagsKey("owner-a"), { flags: { "screens.atlas": flag } });
  const view = render(around(qc, <ToastProvider>{ui}</ToastProvider>));
  return { ...view, rerender: (next: ReactElement) => view.rerender(around(qc, <ToastProvider>{next}</ToastProvider>)) };
}
async function carte(size = { width: 390, height: 760 }) {
  const view = await show(<AdventureScreen />);
  await act(async () => { fireEvent(screen.getByTestId("atlas"), "layout", { nativeEvent: { layout: { x: 0, y: 0, ...size } } }); });
  await screen.findByTestId("atlas-carte");
  return view;
}
async function touch(id: string) {
  await act(async () => { fireEvent.press(screen.getByTestId(id)); });
  // No word of a sentence was forgotten, after any gesture.
  expect(screen.queryAllByText(/[{}]|^atlas\./, { includeHiddenElements: true })).toEqual([]);
}
/** Reads a scene to its answers, then gives one. */
async function repondre(id: string) {
  await screen.findByTestId("atlas-scene");
  while (screen.queryByTestId("atlas-suite")) await touch("atlas-suite");
  await touch(`reponse-${id}`);
  if (screen.queryByTestId("atlas-fin")) await touch("atlas-fin");
}
const calme = () => waitFor(() => expect(mockServer.recus.size).toBeGreaterThan(0));

beforeAll(() => { jest.useFakeTimers({ now: REFERENCE_NOW, doNotFake: ["nextTick", "setImmediate", "clearImmediate", "setTimeout", "clearTimeout", "setInterval", "clearInterval", "queueMicrotask", "requestAnimationFrame", "cancelAnimationFrame"] }); });
afterAll(() => { jest.useRealTimers(); queryClient.clear(); });
beforeEach(async () => {
  await AsyncStorage.clear();
  data.oublierAtlasPourLesEssais();
  mockServer = serveurAtlas(debut()); mockOnline = true; mockLogs = []; mockGoals = []; mockOther.length = 0;
  mockNav.navigate.mockClear(); mockShare.mockClear();
});
afterEach(() => setLocaleForTests("fr"));

test("closed flag: Aventure does not change and nothing of the Atlas is asked", async () => {
  await show(<AdventureScreen />, false);
  expect(screen.getByTestId("adventure-map")).toBeTruthy();
  expect(screen.queryByTestId("atlas")).toBeNull();
  expect(mockServer.appels).toEqual([]);
});

test("first opening: who carries the Atlas, the first scene, the first beacon, then the bridge", async () => {
  await carte();
  await screen.findByTestId("atlas-creation");
  // Only the capes that wait for nothing are offered.
  expect(screen.getAllByTestId(/^cape-/).length).toBeGreaterThanOrEqual(4);
  await touch("cape-garance"); await touch("aide-fauteuil");
  expect(screen.getByTestId("cape-garance").props.accessibilityState).toMatchObject({ checked: true });
  await touch("atlas-fin");
  await repondre("commencer");
  expect(screen.queryByTestId("atlas-scene")).toBeNull();
  await touch("ligne-balise-");
  await calme();
  expect(faits()["balise.hameau"]).toBeTruthy();
  expect(textIn("atlas-avancee")).toMatch(/^1 balise/);
  // The place is looked at first; the path opens from its sheet, with its cost.
  await touch("lieu-pont");
  expect(screen.getByTestId("geste-voyager").props.accessibilityLabel).toMatch(/, 1 Élan$/);
  await touch("geste-voyager");
  await screen.findByTestId("atlas-scene");
  await waitFor(() => expect(mockServer.appels).toEqual(["lire", "equiper", "equiper", "parler", "allumer", "voyager"]));
  expect(mockServer.etat).toMatchObject({ elan: 8, perso: { cape: "garance", aide: "fauteuil" }, regions: { aube: { lieu: "pont" } } });
});

test("a choice of work changes the map, and the scene comes back from the sheet when it was put off", async () => {
  mockServer = serveurAtlas(partie(DEBUT, 14));
  await carte();
  expect(screen.queryByTestId("atlas-creation")).toBeNull();
  await touch("geste-scene");
  await repondre("attendre");
  expect(mockServer.etat.elan).toBe(14);
  await touch("geste-scene");
  await repondre("pierre");
  await waitFor(() => expect(faits()["ouvrage.pont"]).toBe("pierre"));
  expect(mockServer.etat.elan).toBe(8);
  expect(screen.getAllByTestId(/^piece-/, { includeHiddenElements: true }).some((p) => String(p.props.testID).startsWith("piece-pont-pierre") || p.props.testID === "piece-pont")).toBe(true);
});

test("an answer that costs more than what is in hand says what is missing", async () => {
  mockServer = serveurAtlas(partie(DEBUT, 2));
  await carte();
  await touch("geste-scene");
  while (screen.queryByTestId("atlas-suite")) await touch("atlas-suite");
  expect(within(screen.getByTestId("reponse-pierre")).getByText("Il te manque 4 Élan.")).toBeTruthy();
  await touch("reponse-pierre");
  expect(mockServer.appels).toEqual(["lire"]);
});

test("a trial is won with the gestures announced, and the account keeps the same end", async () => {
  mockServer = serveurAtlas(partie(ACTIONS.slice(0, EPREUVE), 14));
  await carte();
  await touch("geste-epreuve");
  expect(screen.getAllByTestId(/^jauge-/).map((j) => j.props.accessibilityLabel)).toHaveLength(3);
  // The picture is framed above the text: both looks of the guardian take the same place.
  const poses = within(screen.getByTestId("atlas-cadre", { includeHiddenElements: true })).UNSAFE_getAllByType(require("react-native").Image).map((i) => StyleSheet.flatten(i.props.style) as { top: number; height: number });
  expect(poses.length).toBe(2);
  expect(poses[0]!.top).toBeLessThanOrEqual(0);
  expect([poses[1]!.top, poses[1]!.height]).toEqual([poses[0]!.top, poses[0]!.height]);
  expect(textIn("atlas-geste")).toMatch(/Fais \d+ pas, ou gagne sa confiance après \d+ pas au moins\./);
  for (const g of ACTIONS[EPREUVE]!.gestes as string[]) await touch(`coup-${g}`);
  await touch("atlas-fin");
  const ici = mockServer.etat.regions.aube!.lieu;
  await waitFor(() => expect(["franchi", "reconnu"]).toContain(faits()[`epreuve.${ici}`]));
});

test("losing a trial costs nothing and starts again at once", async () => {
  mockServer = serveurAtlas(partie(ACTIONS.slice(0, EPREUVE), 14));
  await carte();
  await touch("geste-epreuve");
  for (let n = 0; n < 40 && !screen.queryByTestId("atlas-recommencer"); n++) await touch("coup-souffler");
  await touch("atlas-recommencer");
  expect(screen.getByTestId("coup-avancer")).toBeTruthy();
  expect(mockServer.appels).toEqual(["lire"]);
  expect(mockServer.etat.elan).toBe(14);
});

test("without a network the gesture counts at once and says that it waits", async () => {
  mockServer = serveurAtlas(partie(DEBUT.slice(0, 1), 12));
  const view = await carte();
  mockOnline = false;
  view.rerender(<AdventureScreen />);
  await touch("ligne-balise-");
  expect(textIn("atlas-avancee")).toMatch(/^1 balise/);
  expect(screen.getByTestId("atlas-hors-ligne")).toBeTruthy();
  expect(mockServer.appels).toEqual(["lire"]);
});

test("a gesture the account refuses is taken back, with one sentence", async () => {
  mockServer = serveurAtlas(partie(DEBUT.slice(0, 1), 12));
  await carte();
  mockServer.mode = "ATLAS_FERME";
  await touch("ligne-balise-");
  await waitFor(() => expect(screen.getByTestId("ligne-balise-")).toBeTruthy());
  expect(textIn("atlas-avancee")).not.toMatch(/^1 balise/);
});

test("the server does not know the Atlas yet: the screen says so and offers to try again", async () => {
  mockServer.mode = "absente";
  await show(<AdventureScreen />);
  await waitFor(() => expect(screen.queryByTestId("adventure-map") ?? screen.queryByTestId("atlas-reessayer")).toBeTruthy());
});

test("the whole region, finished: every place is a button of 48 points, and the gate is named", async () => {
  mockServer = serveurAtlas(partie(ACTIONS, 9));
  await carte();
  expect(textIn("atlas-avancee")).toBe("La vallée de l’Aube est relevée.");
  for (const b of screen.getAllByTestId(/^lieu-/)) expect(Number((StyleSheet.flatten(b.props.style) as { minWidth?: number }).minWidth)).toBeGreaterThanOrEqual(TARGET);
  expect(screen.getAllByTestId(/^piece-/, { includeHiddenElements: true }).length).toBeGreaterThan(20);
  // Every paid choice left its light on the map, and one sentence more in its place.
  const marques = new Set(screen.getAllByTestId(/^marque-/, { includeHiddenElements: true }).map((p) => String(p.props.testID).replace("marque-", "").split("-")[0]));
  expect([...marques].sort()).toEqual(["lettres", "lucioles", "pierres", "roue"]);
});

test("the character: a free rank is placed, a cape changes, the name is cleaned", async () => {
  mockServer = serveurAtlas(partie(ACTIONS.filter((a) => a.v !== "equiper"), 9));
  await show(<PersonnageScreen />);
  await screen.findByTestId("atlas-personnage");
  // The companion sits beside the bearer, and the picture says so.
  expect(mockServer.etat.compagnon).toBe("renard");
  expect(within(screen.getByTestId("atlas-portrait")).getByTestId("compagnon-renard", { includeHiddenElements: true })).toBeTruthy();
  expect(screen.getByTestId("atlas-portrait").props.accessibilityLabel).toMatch(/, Renard de brume$/);
  const placer = screen.getAllByTestId(/^placer-/)[0]!.props.testID as string;
  await touch(placer);
  await touch("cape-mousse");
  await act(async () => { fireEvent.changeText(screen.getByTestId("atlas-nom"), "  Nour  "); });
  await act(async () => { fireEvent(screen.getByTestId("atlas-nom"), "endEditing"); });
  await waitFor(() => expect(mockServer.etat).toMatchObject({ perso: { cape: "mousse", nom: "Nour" } }));
  expect(mockServer.etat.savoirs[placer.slice(7) as keyof typeof mockServer.etat.savoirs]).toBeGreaterThan(0);
});

test("the bag: one tool at a time, put back when asked", async () => {
  mockServer = serveurAtlas(partie(ACTIONS, 9));
  await show(<SacScreen />);
  await screen.findByTestId("atlas-sac");
  const avant = mockServer.etat.outil;
  if (avant) await touch(`objet-${avant}`);
  await touch("sac-prendre");
  await waitFor(() => expect(mockServer.appels).toContain("equiper"));
  expect(screen.getAllByTestId(/^objet-/).length).toBe(mockServer.etat.objets.length);
});

test("the story: what was lived, day by day, and a picture that holds no session", async () => {
  mockServer = serveurAtlas(partie(ACTIONS, 9));
  await show(<HistoireScreen />);
  await screen.findByTestId("atlas-chronique");
  const avant = within(screen.getByTestId("atlas-chronique")).getAllByText(/./).length;
  await touch("chronique-plus");
  expect(within(screen.getByTestId("atlas-chronique")).getAllByText(/./).length).toBeGreaterThan(avant);
  await touch("chronique-image");
  expect(mockShare).toHaveBeenCalledTimes(1);
});

test("the world: one sheet is open, the others are in the night", async () => {
  await show(<MondeScreen />);
  await screen.findByTestId("atlas-les-mondes");
  await touch("region-aube");
  expect(mockNav.navigate).toHaveBeenCalledWith("Tabs", { screen: "Adventure" });
  expect(screen.getByTestId("region-marees").props.accessibilityLabel).toMatch(/nuit/i);
});

test("the notebook leads to the character, the bag, the story and the quests of the week", async () => {
  mockServer = serveurAtlas(partie(ACTIONS, 9));
  const quetes = jest.fn();
  await show(<LignesAtlas quetes={2} onQuetes={quetes} />);
  await act(async () => { await data.relireAtlas("owner-a"); });
  for (const [id, to] of [["carnet-personnage", "AtlasPersonnage"], ["carnet-sac", "AtlasSac"], ["carnet-histoire", "AtlasHistoire"]] as const) {
    await touch(id);
    expect(mockNav.navigate).toHaveBeenLastCalledWith(to);
  }
  await touch("carnet-quetes");
  expect(quetes).toHaveBeenCalledTimes(1);
  expect(textIn("carnet-sac")).toBe(`Sac | ${mockServer.etat.objets.length}`);
});

test("after a session, one line says the Momentum it gave, once it is counted, in place of the beacon", async () => {
  mockLogs = [{ id: "log-1", client_event_id: "event-1", sport: "running", unit: "km", val: 6, date: new Date().toISOString(), created_at: new Date().toISOString(), xp: 90, syncStatus: "confirmed", details: { duration: 40 } }];
  const resultat = <SessionResultScreen navigation={mockNav} route={{ key: "r", name: "SessionResult", params: { eventId: "event-1" } }} />;
  const closed = await show(resultat, false);
  await act(async () => { await data.relireAtlas("owner-a"); });
  expect(screen.queryByTestId("result-atlas")).toBeNull();
  closed.unmount();
  await show(resultat);
  expect(textIn("result-atlas")).toMatch(/^\+\d+ Élan pour ton Atlas \| /);
  expect(screen.queryByTestId("result-beacon")).toBeNull();
  await touch("result-atlas");
  expect(mockNav.navigate).toHaveBeenLastCalledWith("Tabs", { screen: "Adventure" });
});

test("English and German: no key and no French left on the map", async () => {
  for (const l of ["en", "de"] as const) {
    setLocaleForTests(l);
    data.oublierAtlasPourLesEssais(); await AsyncStorage.clear();
    mockServer = serveurAtlas(partie(DEBUT, 14));
    const view = await carte(), said = `${textIn("atlas-feuille")} ${textIn("atlas-titre")} ${textIn("atlas-avancee")}`;
    expect(said).not.toMatch(/atlas\.|\{|Élan|balise|Regarder/);
    view.unmount();
  }
});
