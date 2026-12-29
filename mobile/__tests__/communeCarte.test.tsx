/* N8 — la Cordée sur la carte de l'Aventure : les cairns des relations et leur mot, ce qui a été bâti ensemble, l'épreuve d'un défi, un serment de cinq
   jours au plus. Les règles de l'Atlas sont les vraies ; mêmes parcours que tests/e2e/commune-atlas.e2e.mjs. */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { around, freshClient, textIn } from "../test-fixtures/adventure";
import { REFERENCE_NOW } from "../test-fixtures/data";
import { AUBE, partie, serveurAtlas } from "../test-fixtures/atlas";
import { ami, bati, serveur, type Modele, TOUT as COMMUNE } from "../test-fixtures/commune";
import TOUT from "../test-fixtures/atlas-region.json";
import { Atlas, type AtlasAction } from "../src/core/atlas";
import { flagsKey } from "../src/data/flags";
import { queryClient } from "../src/data/queryClient";
import { ToastProvider } from "../src/components/Toast";

jest.setTimeout(30000);
let mockServer = serveurAtlas(), mockId = 0, mockOnline = true, mockGoals: unknown[] = [], mockCommune = serveur();
jest.mock("expo-crypto", () => ({ ...jest.requireActual("expo-crypto"), randomUUID: () => `action-${++mockId}` }));
jest.mock("../src/lib/supabase", () => ({ supabase: {
  auth: { getSession: async () => ({ data: { session: { user: { id: "owner-a" }, access_token: "t" } } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) },
  rpc: (name: string, args: Record<string, unknown>) => (name.startsWith("titan_atlas_") ? { setHeader: async () => mockServer.rpc(name, args ?? {}) } : mockCommune.rpc(name, args)),
} }));
const mockNav = { navigate: jest.fn(), goBack: jest.fn() };
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), useNavigation: () => mockNav, useIsFocused: () => true }));
jest.mock("../src/data/auth", () => ({ useOwner: () => "owner-a", useAuth: () => ({ status: "signedIn", owner: "owner-a" }) }));
jest.mock("../src/lib/network", () => ({ useOnline: () => mockOnline, isOnline: () => mockOnline, onReconnect: () => () => undefined }));
jest.mock("../src/lib/motion", () => ({ useReducedMotion: () => true, reducedMotion: () => true }));
jest.mock("../src/data/hooks", () => {
  const actual = jest.requireActual("../src/data/hooks");
  return { ...actual, useLogs: () => ({ data: [], logs: [], active: [], archived: [], pending: [], confirmed: [] }), usePrefs: () => actual.prefsOf(null), useGoals: () => ({ data: mockGoals }) };
});
jest.mock("../src/lib/haptics", () => ({ haptic: jest.fn() }));
/* eslint-disable @typescript-eslint/no-require-imports */
const { AdventureScreen } = require("../src/screens/adventure/AdventureScreen");
const data = require("../src/data/atlas") as typeof import("../src/data/atlas");
/* eslint-enable @typescript-eslint/no-require-imports */

const ACTIONS = TOUT as AtlasAction[], DEBUT: AtlasAction[] = [{ v: "parler", scene: "debut", choix: "commencer" }, { v: "allumer" }];
/** Bâtir librement demande le troisième rang du savoir Ouvrage. */
const savant = (depart: ReturnType<typeof partie>) => ({ ...depart, etat: { ...depart.etat, savoirs: { ...depart.etat.savoirs, ouvrage: 3 } } });
async function carte({ actions = DEBUT, elan = 14, ouvrage = false, drapeau = true, params = undefined as object | undefined, onParams = jest.fn(), ...modele }: { actions?: AtlasAction[]; elan?: number; ouvrage?: boolean; drapeau?: boolean; params?: object; onParams?: jest.Mock } & Partial<Modele> = {}) {
  const depart = partie(actions, elan);
  mockServer = serveurAtlas(ouvrage ? savant(depart) : depart);
  mockCommune = serveur({ crew: null, built: [], outings: [], ...modele, drapeaux: { "screens.atlas": true, "screens.cordee_commune": drapeau } });
  // L'application n'a qu'une mémoire : l'Atlas affiché, le drapeau de la Cordée est connu. Posé dans une seule des deux d'ici, il arrivait parfois
  // après l'ouverture de la liste « Bâtir », et les mots du cairn ne suivaient pas.
  const qc = freshClient();
  for (const c of [queryClient, qc]) c.setQueryData(flagsKey("owner-a"), { flags: { "screens.atlas": true, "screens.cordee_commune": drapeau } });
  render(around(qc, <ToastProvider><AdventureScreen params={params} onParams={onParams} /></ToastProvider>));
  await act(async () => { fireEvent(screen.getByTestId("atlas"), "layout", { nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 760 } } }); });
  await screen.findByTestId("atlas-carte");
}
const cache = { includeHiddenElements: true };
async function toucher(id: string) {
  const el = await screen.findByTestId(id);
  await act(async () => { fireEvent.press(el); });
  expect(screen.queryAllByText(/[{}]|^atlas\.|^commune\./, cache)).toEqual([]);
}
/** La plus courte suite de gestes gagnante, sans outil : les règles du jeu la trouvent, l'essai ne la récite pas. */
function gagnants(nom: string): string[] {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const R = Atlas as any, ep = (AUBE as any).epreuves[nom], vus = new Set<string>(), file = [{ e: R.epreuveDebut(ep, null), g: [] as string[] }];
  for (const { e, g } of file) for (const c of ["avancer", "tenir", "souffler"]) {
    if (!R.permis(ep, e, c)) continue;
    const n = R.epreuveTour(ep, e, c), fin = R.issue(ep, n), cle = JSON.stringify(n);
    if (fin === "franchi" || fin === "reconnu") return [...g, c];
    if (!fin && !vus.has(cle)) { vus.add(cle); file.push({ e: n, g: [...g, c] }); }
  }
  throw new Error("épreuve sans issue");
}

beforeAll(() => { jest.useFakeTimers({ now: REFERENCE_NOW, doNotFake: ["nextTick", "setImmediate", "clearImmediate", "setTimeout", "clearTimeout", "setInterval", "clearInterval", "queueMicrotask", "requestAnimationFrame", "cancelAnimationFrame", "hrtime", "performance"] }); });
afterAll(() => { jest.useRealTimers(); queryClient.clear(); });
beforeEach(async () => { await AsyncStorage.clear(); data.oublierAtlasPourLesEssais(); mockOnline = true; mockGoals = []; mockNav.navigate.mockClear(); });

test("le cairn d'une relation et le four de la Cordée se voient sur la carte ; la feuille du lieu dit qui et quoi", async () => {
  await carte({ built: [bati({ names: [{ id: "owner-a", name: "Camille", me: true }, ami(0)] })], cairns: [{ place: "hameau", kind: "cairn", word: "courage", who: ami(0) }, { place: "hameau", kind: "banc", word: null, who: ami(1) }] });
  await screen.findByTestId("cairn-hameau", cache);
  await screen.findByTestId("carte-four", cache);
  expect(textIn("feuille-cordee")).toMatch(/Lina.*Courage/);
  expect(textIn("feuille-cordee")).not.toMatch(/Noé/);
  await toucher("bati-four");
  expect(textIn("bati-feuille")).toMatch(/Le premier pain était brûlé/);
  expect(textIn("bati-feuille")).toMatch(/Toi et Lina/i);
  await toucher("bati-cordee");
  expect(mockNav.navigate).toHaveBeenCalledWith("Team");
});
test("bâtir son cairn propose un mot de la liste, jamais un mot libre", async () => {
  await carte({ ouvrage: true });
  await toucher("ligne-libre-");
  await toucher("choix-cairn");
  await toucher("choix-bravo");
  await waitFor(() => expect(mockCommune.vers("titan_cairn_word_v1")).toEqual([{ p_region: "aube", p_place: "hameau", p_word: "bravo" }]));
  await screen.findByTestId("cairn-hameau", cache);
});
test("une épreuve pour un défi s'ouvre toute seule, ne touche ni au personnage ni à l'Élan, et se renvoie si le réseau manque", async () => {
  const onParams = jest.fn();
  await carte({ params: { defi: "d1", epreuve: "renard" }, onParams, absent: ["titan_defi_result_v1"] });
  await screen.findByTestId("coup-avancer");
  expect(onParams).toHaveBeenCalled();
  const gestes = gagnants("renard");
  for (const g of gestes) await toucher(`coup-${g}`);
  await screen.findByTestId("defi-renvoyer");
  mockCommune.m.absent = [];
  mockCommune.m.plus = { titan_defi_result_v1: [] };
  await toucher("defi-renvoyer");
  await screen.findByTestId("defi-voir");
  expect(mockCommune.vers("titan_defi_result_v1")).toEqual([0, 1].map(() => ({ p_challenge: "d1", p: { moves: gestes, tool: "" } })));
  expect(mockServer.appels).not.toContain("tenter");
  expect(mockServer.etat.elan).toBe(14);
  await toucher("defi-voir");
  expect(mockNav.navigate).toHaveBeenCalledWith("Tabs", expect.objectContaining({ screen: "Community" }));
});
test("une épreuve réussie dans l'histoire se laisse en défi", async () => {
  const i = ACTIONS.findIndex((a) => a.v === "tenter");
  await carte({ actions: ACTIONS.slice(0, i) });
  await toucher("geste-epreuve");
  for (const g of ACTIONS[i]!.gestes as string[]) await toucher(`coup-${g}`);
  await toucher("defi-laisser");
  expect(mockNav.navigate).toHaveBeenCalledWith("Tabs", { screen: "Community", params: { vue: "defis", epreuve: expect.stringMatching(/^(renard|cerf|pierres|veilleur)$/) } });
});
test("sans le drapeau, sans la migration ou hors ligne : l'histoire reste entière, et rien de la Cordée ne se voit", async () => {
  await carte({ drapeau: false, built: [bati()], params: { defi: "d1", epreuve: "renard" } });
  expect(mockCommune.appels.filter((a) => COMMUNE.includes(a.nom))).toEqual([]);
  expect(screen.queryByTestId("carte-four", cache)).toBeNull(); expect(screen.queryByTestId("coup-avancer")).toBeNull();
  screen.unmount(); data.oublierAtlasPourLesEssais();
  await carte({ absent: COMMUNE, built: [bati()], ouvrage: true });
  await waitFor(() => expect(mockCommune.vers("titan_crew_v1")).toHaveLength(1));
  expect(screen.queryByTestId("feuille-cordee")).toBeNull();
  await toucher("ligne-libre-");
  await screen.findByTestId("choix-cairn");
});
test("un serment ne demande jamais plus de cinq jours par semaine : l'objectif trop chargé ne se grave pas, et la phrase le dit", async () => {
  const but = (id: string, target: number) => ({ id, title: id, metric: "days", target, start_date: "2026-12-07", end_date: "2027-01-03", created_at: "2026-12-07T08:00:00Z" });
  mockGoals = [but("calme", 16), but("tous-les-jours", 28)];
  await carte();
  await toucher("ligne-serment-");
  await screen.findByTestId("choix-calme");
  expect(screen.queryByTestId("choix-tous-les-jours")).toBeNull();
  expect(textIn("atlas-choix")).toMatch(/cinq jours/i);
});
