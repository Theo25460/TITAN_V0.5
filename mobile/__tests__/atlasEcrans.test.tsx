/* N5 — the Atlas on Android and iOS, from the first touch to the gate. The data layer and the rules are the real ones; the server plays
   them too (test-fixtures/atlas.ts), so a screen that offers a forbidden action fails here. Same journeys as tests/e2e/atlas.e2e.mjs. */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react-native";
import type { ReactElement } from "react";
import { Image, StyleSheet } from "react-native";
import { around, freshClient, textIn } from "../test-fixtures/adventure";
import { REFERENCE_NOW } from "../test-fixtures/data";
import { ancien, debut, partie, serveurAtlas } from "../test-fixtures/atlas";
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
const { colors } = require("../src/theme/tokens") as typeof import("../src/theme/tokens");
/* eslint-enable @typescript-eslint/no-require-imports */

const ACTIONS = TOUT as AtlasAction[], EPREUVE = ACTIONS.findIndex((a) => a.v === "tenter");
const DEBUT: AtlasAction[] = [{ v: "parler", scene: "debut", choix: "commencer" }, { v: "allumer" }, { v: "voyager", chemin: "hameau~pont" }];
const faits = () => mockServer.etat.regions.aube!.faits;
/** Opens a screen with the flag of the account; `flag: false` leaves the old map. */
async function show(ui: ReactElement, flag = true, others: Record<string, boolean> = {}) {
  const qc = freshClient();
  // L'application n'a qu'une mémoire : le drapeau posé dans une seule des deux d'ici restait fermé pour les écrans qui lisent l'autre.
  for (const c of [queryClient, qc]) c.setQueryData(flagsKey("owner-a"), { flags: { "screens.atlas": flag, ...others } });
  const view = render(around(qc, <ToastProvider>{ui}</ToastProvider>));
  return { ...view, rerender: (next: ReactElement) => view.rerender(around(qc, <ToastProvider>{next}</ToastProvider>)) };
}
async function carte(size = { width: 390, height: 760 }, others: Record<string, boolean> = {}) {
  const view = await show(<AdventureScreen />, true, others);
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
  expect(textIn("atlas-avancee")).toBe("Entièrement relevée");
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

test("the world: one sheet is open, the others come soon", async () => {
  await show(<MondeScreen />);
  await screen.findByTestId("atlas-les-mondes");
  await touch("region-aube");
  expect(mockNav.navigate).toHaveBeenCalledWith("Tabs", { screen: "Adventure" });
  // N6: a region that is not published yet comes soon.
  expect(screen.getByTestId("region-marees").props.accessibilityLabel).toMatch(/Bientôt$/);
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

/* ---------- N6: a player of the old Adventure arrives in the Atlas ---------- */
const DATES = ["2026-03-03", "2026-03-09", "2026-03-20", "2026-04-02", "2026-04-15", "2026-04-28", "2026-05-11", "2026-05-27", "2026-06-12"];
const aube = (n: number) => ({ n, dates: DATES.slice(0, n) });
const phrases = () => screen.getAllByTestId("passage-phrase").map((p) => p.props.children);
/** Closes the passage, then the character; listens to Isaure up to her answers. */
async function entrer() {
  await screen.findByTestId("atlas-passage");
  await touch("atlas-fin");
  await screen.findByTestId("atlas-creation");
  await touch("atlas-fin");
}

test("F36: with the hamlet beside the tools, the title of the Atlas goes under them when its two lines no longer fit beside", async () => {
  const phone = jest.spyOn(require("react-native"), "useWindowDimensions");
  const dansLaBarre = (outil: string, titre: string) => { let barre = screen.getByTestId(outil).parent; while (barre && StyleSheet.flatten(barre.props.style)?.minHeight !== 56) barre = barre.parent; return barre!.findAllByProps({ testID: titre }).length > 0; };
  for (const [width, hameau, aCote] of [[390, false, true], [390, true, false], [430, true, true], [360, true, false], [834, true, true]] as const) {
    phone.mockReturnValue({ width, height: 844, scale: 3, fontScale: 1 });
    mockServer = serveurAtlas(partie(DEBUT, 14));
    const v = await carte({ width, height: 760 }, { "screens.hameau": hameau });
    if (hameau) await screen.findByTestId("carte-hameau"); else expect(screen.queryByTestId("carte-hameau")).toBeNull();
    expect([width, hameau, dansLaBarre("atlas-carnet", "atlas-titre")]).toEqual([width, hameau, aCote]);
    v.unmount();
  }
  phone.mockRestore();
});

test("under the title of the map, no name and no path: a solid ground, and a place that slides under it leaves whole", async () => {
  const phone = jest.spyOn(require("react-native"), "useWindowDimensions").mockReturnValue({ width: 390, height: 844, scale: 3, fontScale: 1 });
  mockServer = serveurAtlas(partie(DEBUT, 14));
  await carte();
  const poser = async (id: string, height: number) => act(async () => { fireEvent(screen.getByTestId(id), "layout", { nativeEvent: { layout: { x: 0, y: 0, width: 390, height } } }); });
  await poser("atlas-feuille", 340);
  const fond = StyleSheet.flatten(screen.getByTestId("atlas-tete-fond", { includeHiddenElements: true }).props.style);
  expect(fond).toMatchObject({ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, backgroundColor: colors.bg });
  // The place stands higher or lower with the height of the title: hidden under it, whole a little lower, never cut.
  const vus = new Set<number>();
  for (const haut of [96, 180, 230, 300]) {
    await poser("atlas-tete", haut);
    for (const l of screen.getAllByTestId(/^pose-/, { includeHiddenElements: true })) {
      const { opacity, transform } = StyleSheet.flatten(l.props.style) as { opacity: number; transform: { translateY?: number }[] }, y = transform.find((x) => x.translateY !== undefined)!.translateY!;
      vus.add(opacity);
      expect([haut, l.props.testID, opacity]).toEqual([haut, l.props.testID, expect.closeTo(Math.max(0, Math.min(1, (y - haut) / 24)), 2)]);
    }
  }
  expect([vus.has(0), vus.has(1)]).toEqual([true, true]);
  phone.mockRestore();
});

test("on a phone each kept region shows its land above its number; on a small one or with large text, one line each", async () => {
  const phone = jest.spyOn(require("react-native"), "useWindowDimensions");
  for (const [height, fontScale, lands] of [[844, 1, 1], [568, 1, 0], [844, 2, 0]] as const) {
    phone.mockReturnValue({ width: 390, height, scale: 3, fontScale });
    mockServer = serveurAtlas(ancien({ aube: aube(9), marees: { n: 4, dates: [] }, forge: { n: 2, dates: [] } }));
    const view = await carte();
    await screen.findByTestId("atlas-passage");
    for (const id of ["marees", "obsidienne"]) {
      const images = within(screen.getByTestId(`garde-${id}`)).UNSAFE_queryAllByType(Image);
      expect([height, fontScale, images.length]).toEqual([height, fontScale, lands]);
      // Side by side, the lands stand at the same height, even when one name takes two lines.
      if (lands) expect(StyleSheet.flatten(screen.getByTestId(`garde-${id}`).props.style)).not.toHaveProperty("justifyContent");
      // An image keeps the height of its file unless told otherwise: it would push its own number under the button.
      for (const i of images) expect(StyleSheet.flatten(i.props.style)).toMatchObject({ width: "100%", height: "100%" });
    }
    view.unmount();
    data.oublierAtlasPourLesEssais();
    await AsyncStorage.clear();
  }
  phone.mockRestore();
});

test.each([false, true])("several worlds, the shared crew open: %s — two sentences, the lights of the valley, what waits for its region; then never again", async (cordee) => {
  mockServer = serveurAtlas(ancien({ aube: aube(9), marees: { n: 4, dates: [] }, forge: { n: 2, dates: [] } }));
  const view = await carte(undefined, { "screens.cordee_commune": cordee });
  await screen.findByTestId("atlas-passage");
  expect(textIn("passage-titre")).toBe("Tes balises brûlent toujours");
  expect(phrases()).toEqual(["Tes 15 balises sont gardées, comme ton niveau et tes séances.", "Maintenant, chaque jour où tu bouges ouvre le chemin que tu choisis."]);
  expect(screen.getAllByTestId(/^garde-/).map((g) => g.props.accessibilityLabel)).toEqual(["L’archipel des Marées, 4 balises, bientôt", "Les forges d’Obsidienne, 2 balises, bientôt"]);
  // The nine lights stand whole in the frame, whatever its size.
  for (const [width, height] of [[390, 420], [320, 150], [800, 500]] as const) {
    await act(async () => { fireEvent(screen.getByTestId("atlas-vallee", { includeHiddenElements: true }), "layout", { nativeEvent: { layout: { x: 0, y: 0, width, height } } }); });
    const feux = screen.getAllByTestId(/^feu-/, { includeHiddenElements: true }).map((f) => StyleSheet.flatten(f.props.style) as { left: number; top: number; width: number });
    expect(feux).toHaveLength(9);
    for (const f of feux) expect([f.left > 5, f.top > 5, f.left + f.width < width - 5, f.top + f.width < height - 5]).toEqual([true, true, true, true]);
  }
  await entrer();
  await repondre("commencer");
  expect(screen.queryByTestId("atlas-scene")).toBeNull();
  expect(textIn("atlas-avancee")).toBe("Entièrement relevée");
  await waitFor(() => expect(mockServer.appels).toEqual(["lire", "parler"]));
  view.unmount();
  data.oublierAtlasPourLesEssais();
  await carte();
  expect(screen.queryByTestId("atlas-passage")).toBeNull();
  expect(screen.queryByTestId("atlas-creation")).toBeNull();
});

test("one beacon is told in the singular; a chapter already started says the Momentum it gives", async () => {
  mockServer = serveurAtlas(ancien({ aube: aube(1) }));
  const view = await carte();
  await screen.findByTestId("atlas-passage");
  expect(textIn("passage-titre")).toBe("Ta balise brûle toujours");
  expect(phrases()[0]).toBe("Ta balise est gardée, comme ton niveau et tes séances.");
  expect(screen.queryAllByTestId(/^garde-/)).toEqual([]);
  view.unmount();
  data.oublierAtlasPourLesEssais(); await AsyncStorage.clear();
  mockServer = serveurAtlas(ancien({ aube: { n: 0, dates: [], commence: true } }, { elan: 6, jours: 0 }));
  await carte();
  await screen.findByTestId("atlas-passage");
  expect(textIn("passage-titre")).toBe("Ton Aventure te suit");
  expect(phrases()[0]).toBe("Ton niveau, tes séances et ton chapitre commencé sont gardés.");
  expect(screen.getByTestId("garde-elan").props.accessibilityLabel).toBe("+6, Élan, pour ton chapitre commencé");
});

test("the phone's back button closes the passage like its button; the app killed before that shows it again", async () => {
  mockServer = serveurAtlas(ancien({ aube: aube(3) }));
  const view = await carte();
  await screen.findByTestId("atlas-passage");
  view.unmount();
  data.oublierAtlasPourLesEssais();
  await carte();
  await screen.findByTestId("atlas-passage");
  await act(async () => { screen.UNSAFE_getAllByType(require("react-native").Modal).find((m) => m.props.visible)!.props.onRequestClose(); });
  expect(screen.queryByTestId("atlas-passage")).toBeNull();
  expect(screen.getByTestId("atlas-creation")).toBeTruthy();
  expect(mockServer.appels).toEqual(["lire", "lire"]);
});

test("the server does not have the passage yet: the old map stays", async () => {
  mockServer = serveurAtlas({ ...debut(), passage: "inconnu" });
  await show(<AdventureScreen />);
  await act(async () => { await data.relireAtlas("owner-a"); });
  expect(await screen.findByTestId("adventure-map")).toBeTruthy();
  expect(screen.queryByTestId("atlas")).toBeNull();
});

test("the flag arrives late: the old map first, then the passage, without opening the app again", async () => {
  mockServer = serveurAtlas(ancien({ aube: aube(3) }));
  await show(<AdventureScreen />, false);
  expect(screen.getByTestId("adventure-map")).toBeTruthy();
  await act(async () => { queryClient.setQueryData(flagsKey("owner-a"), { flags: { "screens.atlas": true } }); });
  await screen.findByTestId("atlas-passage");
  expect(textIn("passage-titre")).toBe("Tes balises brûlent toujours");
});

test("the bridge kept from before: Osmin offers its manner once and takes nothing", async () => {
  mockServer = serveurAtlas(ancien({ aube: aube(2) }));
  await carte();
  await entrer();
  await repondre("commencer");
  await touch("lieu-pont");
  await touch("geste-voyager");
  await screen.findByTestId("atlas-scene");
  expect(textIn("atlas-parole")).toBe("Ton vieux pont tient bon. Dis-moi comment tu le voudrais.");
  while (screen.queryByTestId("atlas-suite")) await touch("atlas-suite");
  for (const id of ["pierre", "cordes", "attendre"]) expect(textIn(`reponse-${id}`)).not.toMatch(/Élan/);
  await touch("reponse-cordes");
  if (screen.queryByTestId("atlas-fin")) await touch("atlas-fin");
  await waitFor(() => expect(faits()["ouvrage.pont"]).toBe("cordes"));
  expect(mockServer.etat.elan).toBe(12);
  expect(mockServer.etat.objets).toContain("corde");
  expect(screen.queryByTestId("geste-ouvrage")).toBeNull();
});

test("the open gate and the map of the world say « soon », with what is kept there", async () => {
  const depart = ancien({ aube: aube(9), marees: { n: 4, dates: [] } });
  Object.assign(depart.etat.regions.aube!, { lieu: "porte" });
  mockServer = serveurAtlas(depart);
  const view = await carte();
  await entrer();
  while (screen.queryByTestId("atlas-scene")) { while (screen.queryByTestId("atlas-suite")) await touch("atlas-suite"); await touch(screen.getAllByTestId(/^reponse-/).at(-1)!.props.testID as string); if (screen.queryByTestId("atlas-fin")) await touch("atlas-fin"); }
  expect(textIn("atlas-feuille")).toMatch(/La région suivante ouvre bientôt\./);
  view.unmount();
  await show(<MondeScreen />);
  await screen.findByTestId("atlas-les-mondes");
  const dit = (id: string) => screen.getByTestId(`region-${id}`).props.accessibilityLabel;
  expect(dit("marees")).toBe("L’archipel des Marées. Bientôt, 4 balises gardées");
  expect(dit("obsidienne")).toBe("Les forges d’Obsidienne. Bientôt");
});

test("the story keeps what came before: the beacons and their days, the ends, and the two scenes, read without playing", async () => {
  mockServer = serveurAtlas(ancien({ aube: aube(9), marees: { n: 2, dates: DATES.slice(0, 2) } }, { gardiens: [{ monde: "aube", issue: "serment_restitue", le: "2026-06-12" }] }));
  await show(<HistoireScreen />);
  await screen.findByTestId("atlas-avant");
  expect(screen.getAllByTestId(/^avant-monde-/).map((r) => r.props.accessibilityLabel)).toEqual(["La vallée de l’Aube, 9 balises gardées", "L’archipel des Marées, 2 balises gardées"]);
  expect(screen.getByTestId("avant-fin-serment_restitue").props.accessibilityLabel).toMatch(/^Le serment restitué, La vallée de l’Aube, 12 juin/);
  await touch("avant-fin-serment_restitue");
  expect(mockNav.navigate).toHaveBeenLastCalledWith("Rencontres");
  await touch("avant-monde-aube");
  expect(textIn("avant-balises")).toMatch(/^Le premier signal \| 3 mars .*L’éveil du Veilleur \| 12 juin/);
  await touch("avant-scene-porte");
  await screen.findByTestId("atlas-scene");
  expect(textIn("atlas-parole")).toMatch(/J’ai fermé cette porte/);
  while (screen.queryByTestId("atlas-suite")) await touch("atlas-suite");
  expect(screen.queryAllByTestId(/^reponse-/)).toEqual([]);
  await touch("atlas-fin");
  expect(screen.queryByTestId("atlas-scene")).toBeNull();
  expect(mockServer.appels).toEqual(["lire"]);
});

test("never played before: the story has nothing « before the Atlas »", async () => {
  await show(<HistoireScreen />);
  await screen.findByTestId("atlas-histoire");
  expect(screen.queryByTestId("atlas-avant")).toBeNull();
});

test("the passage in English and in German: no key, no French left", async () => {
  for (const l of ["en", "de"] as const) {
    setLocaleForTests(l);
    data.oublierAtlasPourLesEssais(); await AsyncStorage.clear();
    mockServer = serveurAtlas(ancien({ aube: aube(9), marees: { n: 4, dates: [] }, aurores: { n: 0, commence: true } }, { elan: 6 }));
    const view = await carte();
    await screen.findByTestId("atlas-passage");
    const said = `${textIn("passage-titre")} ${phrases().join(" ")} ${screen.getAllByTestId(/^garde-/).map((g) => g.props.accessibilityLabel).join(" ")} ${textIn("atlas-fin")}`;
    expect(said).not.toMatch(/atlas\.|\{|Élan|balise|séances|Continuer/);
    expect(said).toMatch(/13/);
    view.unmount();
  }
});
