/* F19 — le même pont, deux histoires : une fois mon choix fait, jamais avant, je visite celui d'une personne de ma Cordée qui l'accepte, et je lui laisse
   un mot de la liste. Les règles de l'Atlas sont les vraies ; mêmes parcours que tests/e2e/deux-histoires.e2e.mjs. */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { ToastProvider } from "../src/components/Toast";
import { Atlas, type AtlasAction } from "../src/core/atlas";
import { flagsKey } from "../src/data/flags";
import { keys } from "../src/data/hooks";
import { queryClient, shouldPersist } from "../src/data/queryClient";
import { around, freshClient, textIn } from "../test-fixtures/adventure";
import { AUBE, partie, serveurAtlas } from "../test-fixtures/atlas";
import TOUT from "../test-fixtures/atlas-region.json";
import { serveur } from "../test-fixtures/commune";
import { REFERENCE_NOW } from "../test-fixtures/data";
import { LINA, MALIK, SAM, serveurVersions } from "../test-fixtures/versions";

jest.setTimeout(30000);
let mockServer = serveurAtlas(), mockId = 0, mockOnline = true, mockOwner = "owner-a", mockCommune = serveur(), mockVersions = serveurVersions(() => mockServer.etat);
jest.mock("expo-crypto", () => ({ ...jest.requireActual("expo-crypto"), randomUUID: () => `action-${++mockId}` }));
jest.mock("../src/lib/supabase", () => ({ supabase: {
  auth: { getSession: async () => ({ data: { session: { user: { id: mockOwner }, access_token: "t" } } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) },
  rpc: (name: string, args: Record<string, unknown>) => (name.startsWith("titan_atlas_") ? { setHeader: async () => mockServer.rpc(name, args ?? {}) } : name.startsWith("titan_story_") ? { setHeader: async () => mockVersions.rpc(name, args) } : mockCommune.rpc(name, args)),
} }));
const mockNav = { navigate: jest.fn(), goBack: jest.fn() };
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), useNavigation: () => mockNav, useIsFocused: () => true }));
jest.mock("../src/data/auth", () => ({ useOwner: () => mockOwner, useAuth: () => ({ status: "signedIn", owner: mockOwner }) }));
jest.mock("../src/lib/network", () => ({ useOnline: () => mockOnline, isOnline: () => mockOnline, onReconnect: () => () => undefined }));
jest.mock("../src/lib/motion", () => ({ useReducedMotion: () => true, reducedMotion: () => true }));
jest.mock("../src/data/hooks", () => {
  const actual = jest.requireActual("../src/data/hooks");
  return { ...actual, useLogs: () => ({ data: [], logs: [], active: [], archived: [], pending: [], confirmed: [] }), usePrefs: () => actual.prefsOf(null), useGoals: () => ({ data: [] }), useSavePrefs: () => ({ mutateAsync: async () => undefined }) };
});
jest.mock("../src/lib/haptics", () => ({ haptic: jest.fn() }));
/* eslint-disable @typescript-eslint/no-require-imports */
const { AdventureScreen } = require("../src/screens/adventure/AdventureScreen"), { HistoireScreen } = require("../src/screens/atlas/Histoire");
const data = require("../src/data/atlas") as typeof import("../src/data/atlas");
/* eslint-enable @typescript-eslint/no-require-imports */

/** Une partie où le pont vient d'être bâti (« cordes »), et la même juste avant. */
const ACTIONS = TOUT as AtlasAction[], rang = ACTIONS.findIndex((a) => a.ouvrage === "pont"), APRES = ACTIONS.slice(0, rang + 1), AVANT = ACTIONS.slice(0, rang);
type Cas = { actions?: AtlasAction[]; deux?: boolean; commune?: boolean; nom?: string; ecran?: "carte" | "histoire" } & Parameters<typeof serveurVersions>[1];
let qc = freshClient(), vue: ReturnType<typeof render>;
const ecranDe = (ecran: string) => <ToastProvider key={mockOwner}>{ecran === "carte" ? <AdventureScreen params={undefined} onParams={jest.fn()} /> : <HistoireScreen />}</ToastProvider>;
async function ouvrir({ actions = APRES, deux = true, commune = true, nom = "Camille", ecran = "carte", ...modele }: Cas = {}) {
  mockServer = serveurAtlas(partie(actions, 20));
  mockVersions = serveurVersions(() => mockServer.etat, modele);
  const drapeaux = { "screens.atlas": true, "screens.cordee_commune": commune, "screens.deux_histoires": deux };
  mockCommune = serveur({ crew: null, built: [], outings: [], drapeaux });
  queryClient.setQueryData(flagsKey(mockOwner), { flags: drapeaux });
  qc = freshClient();
  qc.setQueryData(keys.profile(mockOwner), { username: nom });
  vue = render(around(qc, ecranDe(ecran)));
  if (ecran === "histoire") { await screen.findByTestId("atlas-histoire"); return; }
  await act(async () => { fireEvent(screen.getByTestId("atlas"), "layout", { nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 760 } } }); });
  await screen.findByTestId("atlas-carte");
}
const cache = { includeHiddenElements: true };
async function toucher(id: string) {
  const el = await screen.findByTestId(id);
  await act(async () => { fireEvent.press(el); });
  expect(screen.queryAllByText(/[{}]|^atlas\.|^versions\./, cache)).toEqual([]);
}
/** Ouvre la visite du lieu où l'on est, mesure sa carte, et attend la réponse du serveur. */
async function visiter() {
  await toucher("versions-ouvrir");
  await act(async () => { fireEvent(screen.getByTestId("versions-carte", cache), "layout", { nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 320 } } }); });
  await waitFor(() => expect(screen.queryByTestId("versions-moi") ?? screen.queryByTestId("versions-rien") ?? screen.queryByTestId("versions-reseau")).toBeTruthy());
}
const visible = (nom: string) => { const el = screen.queryByTestId(`pres-${nom}`, cache); return !!el && Number(StyleSheet.flatten(el.props.style).opacity ?? 1) === 1; };
const coche = (id: string) => screen.getByTestId(id).props.accessibilityState;
const partout = () => screen.toJSON() ? JSON.stringify(screen.toJSON()) : "";

beforeAll(() => { jest.useFakeTimers({ now: REFERENCE_NOW, doNotFake: ["nextTick", "setImmediate", "clearImmediate", "setTimeout", "clearTimeout", "setInterval", "clearInterval", "queueMicrotask", "requestAnimationFrame", "cancelAnimationFrame", "hrtime", "performance"] }); });
afterAll(() => { jest.useRealTimers(); queryClient.clear(); });
beforeEach(async () => { await AsyncStorage.clear(); data.oublierAtlasPourLesEssais(); mockOnline = true; mockOwner = "owner-a"; mockNav.navigate.mockClear(); });

test("un choix différent : je le vois à la même place, avec ses textes, et je reviens chez moi", async () => {
  await ouvrir({ membres: [SAM, LINA, MALIK] });
  await waitFor(() => expect(textIn("versions-ouvrir")).toMatch(/Sam et Lina/));
  expect(partout()).not.toMatch(/Malik/);
  await visiter();
  // Une version différente s'ouvre d'abord : c'est elle qui raconte autre chose.
  expect(coche(`versions-${LINA.id}`)).toEqual({ selected: true });
  expect(textIn("versions-recit")).toMatch(/En pierre.*Chez toi\s: «\sEn cordes\s».*Ce que voit Lina.*Trois arches de pierre.*Osmin/s);
  expect(visible("pont-r") && !visible("pont-cordes")).toBe(true);
  await toucher("versions-moi");
  expect(textIn("versions-recit")).toMatch(/En cordes.*Ton choix/s);
  expect(visible("pont-cordes")).toBe(true);
  expect(partout()).not.toMatch(/Malik/);
  await toucher("versions-fermer");
  await waitFor(() => expect(screen.queryByTestId("atlas-versions")).toBeNull());
});
test("le même choix se dit simplement, sans compte ni score", async () => {
  await ouvrir({ membres: [SAM] });
  await visiter();
  expect(textIn("versions-recit")).toMatch(/En cordes.*Le même choix que toi/s);
  expect(textIn("atlas-versions")).not.toMatch(/\d/);
});
test("avant mon choix : aucune ligne, aucune lecture ; mon choix fait, la visite s'ouvre", async () => {
  await ouvrir({ actions: AVANT, membres: [LINA] });
  await act(async () => { await new Promise((ok) => setTimeout(ok, 50)); });
  expect(screen.queryByTestId("versions-ouvrir")).toBeNull();
  expect(mockVersions.appels).toEqual([]);
  expect(partout()).not.toMatch(/Lina|chez ta Cordée/);
  await act(async () => { data.agirAtlas("owner-a", ACTIONS[rang]!); });
  await waitFor(() => expect(textIn("versions-ouvrir")).toMatch(/Lina/));
  expect(mockVersions.de("titan_story_versions_v1")).toHaveLength(1);
});
test("un choix encore en route n'ouvre rien : c'est celui que le serveur a reçu qui compte", async () => {
  await ouvrir({ actions: AVANT, membres: [LINA] });
  mockServer.mode = "echec";
  await act(async () => { data.agirAtlas("owner-a", ACTIONS[rang]!); });
  await act(async () => { await new Promise((ok) => setTimeout(ok, 50)); });
  expect(Atlas.faits(AUBE, data.vueAtlas("owner-a")!.etat)["ouvrage.pont"]).toBe("cordes");
  expect(screen.queryByTestId("versions-ouvrir")).toBeNull();
  expect(mockVersions.appels).toEqual([]);
});
test("un mot de la liste se laisse, se change et se retire ; aucun texte libre", async () => {
  await ouvrir({ membres: [LINA] });
  await visiter();
  expect(textIn("atlas-versions")).toMatch(/Lina ne voit pas ta visite\. Un mot porte ton nom\./);
  await toucher("versions-mot");
  expect(screen.getAllByTestId(/^versions-mot-/)).toHaveLength(7);
  expect(coche("versions-mot-aucun")).toEqual({ checked: true });
  await toucher("versions-mot-belle_histoire");
  await waitFor(() => expect(textIn("versions-mot")).toMatch(/Belle histoire/));
  expect(mockVersions.de("titan_story_word_v1")).toEqual([{ p_region: "aube", p_fork: "ouvrage.pont", p_host: LINA.id, p_word: "belle_histoire" }]);
  expect(textIn("versions-avis")).toMatch(/Lina lira ton mot ici/);
  expect(coche(`versions-${LINA.id}`)).toEqual({ selected: true });
  await toucher("versions-mot");
  await toucher("versions-mot-aucun");
  await waitFor(() => expect(textIn("versions-mot")).toMatch(/Aucun mot/));
  expect(mockVersions.de("titan_story_word_v1")[1]!.p_word).toBe("");
});
test("l'accord est fermé par défaut, se donne et se reprend en un geste ; mes mots reçus partent avec lui", async () => {
  await ouvrir({ recus: [{ id: LINA.id, nom: "Lina", f: "ouvrage.pont", mot: "bien_ici" }] });
  await visiter();
  expect(textIn("atlas-versions")).toMatch(/Aucune autre version à visiter pour l’instant/);
  expect(textIn("atlas-versions")).toMatch(/Personne ne voit un choix avant d’avoir fait le sien.*rejoint la Cordée.*Tu arrêtes quand tu veux/s);
  expect(coche("versions-accord").checked).toBe(false);
  await toucher("versions-accord");
  await screen.findByTestId(`versions-recu-${LINA.id}`);
  expect(textIn(`versions-recu-${LINA.id}`)).toMatch(/Lina\s: «\sOn est bien ici\s»/);
  await waitFor(() => expect(coche("versions-accord").checked).toBe(true));
  await toucher("versions-accord");
  await waitFor(() => expect(screen.queryByTestId(`versions-recu-${LINA.id}`)).toBeNull());
  expect(mockVersions.de("titan_story_show_v1")).toEqual([{ p_on: true, p_region: "aube" }, { p_on: false, p_region: "aube" }]);
  // Le serveur ne répond pas : l'interrupteur revient à sa place, et l'écran le dit.
  mockVersions.mode = "echec";
  await toucher("versions-accord");
  await waitFor(() => expect(textIn("versions-avis")).toMatch(/Rien n’a changé\. Réessaie dans un instant\./));
  expect(coche("versions-accord").checked).toBe(false);
});
test("le même interrupteur est dans l'Histoire", async () => {
  await ouvrir({ ecran: "histoire" });
  expect((await screen.findByTestId("versions-accord")).props.accessibilityState.checked).toBe(false);
  await toucher("versions-accord");
  await screen.findByText("Ta Cordée peut visiter tes choix.", cache);
  expect(coche("versions-accord").checked).toBe(true);
});
test("sans nom choisi : montrer ses choix ou laisser un mot le demande d'abord ; refermer n'envoie rien, reprendre son accord ne demande rien", async () => {
  const envois = () => mockVersions.appels.filter(([n]) => n !== "titan_story_versions_v1").length;
  await ouvrir({ membres: [LINA], nom: "Athlète" });
  await visiter();
  await toucher("versions-mot");
  await toucher("versions-mot-belle_vue");
  await screen.findByTestId("nom-champ");
  await act(async () => { fireEvent.press(screen.getAllByTestId("sheet-close").at(-1)!); });
  await waitFor(() => expect(screen.queryByTestId("nom-champ")).toBeNull());
  expect(envois()).toBe(0);
  await toucher("versions-moi");
  await toucher("versions-accord");
  await toucher("nom-plus-tard");
  await waitFor(() => expect(coche("versions-accord").checked).toBe(true));
  await toucher("versions-accord");
  await waitFor(() => expect(mockVersions.montre).toBe(false));
  expect(screen.queryByTestId("nom-champ")).toBeNull();
});
test("une personne part, ou reprend son accord : sa version disparaît à l'ouverture, et pendant la visite", async () => {
  await ouvrir({ membres: [LINA, SAM] });
  await waitFor(() => expect(textIn("versions-ouvrir")).toMatch(/Lina/));
  mockVersions.membres = [{ ...SAM }]; // Lina quitte la Cordée
  await visiter();
  expect(screen.queryByTestId(`versions-${LINA.id}`)).toBeNull();
  expect(screen.getByTestId(`versions-${SAM.id}`)).toBeTruthy();
  mockVersions.membres[0]!.montre = false; // Sam reprend son accord pendant que je regarde
  await toucher("versions-mot");
  await toucher("versions-mot-bonne_route");
  await waitFor(() => expect(textIn("versions-avis")).toMatch(/Cette version n’est plus là/));
  await screen.findByTestId("versions-rien");
  expect(textIn("atlas-versions")).not.toMatch(/Sam/);
  await toucher("versions-fermer");
  await waitFor(() => expect(textIn("versions-ouvrir")).not.toMatch(/Lina|Sam/));
});
test("sans réseau : ma version seule, une phrase, rien des autres, et rien de gardé sur le téléphone", async () => {
  await ouvrir({ membres: [LINA] });
  await waitFor(() => expect(textIn("versions-ouvrir")).toMatch(/Lina/));
  mockOnline = false;
  vue.rerender(around(qc, ecranDe("carte")));
  await visiter();
  expect(textIn("atlas-versions")).toMatch(/En cordes.*Il faut du réseau pour visiter/s);
  expect(textIn("atlas-versions")).not.toMatch(/Lina/);
  expect(screen.queryByTestId("versions-moi")).toBeNull();
  expect(screen.queryByTestId("versions-accord")).toBeNull();
  expect(qc.getQueryCache().getAll().filter((q) => q.queryKey[0] === "versions").map((q) => shouldPersist(q.queryKey))).toEqual([false]);
  expect(JSON.stringify(await AsyncStorage.multiGet(await AsyncStorage.getAllKeys()))).not.toMatch(/Lina|"shows"/);
});
test.each([
  ["drapeau fermé", { deux: false }, false], ["Cordée fermée", { commune: false }, false], ["sans la migration", { mode: "absente" }, true], ["fermé par le serveur", { mode: "fermee" }, true], ["sans Cordée", { cordee: false }, true],
] as [string, Cas, boolean][])("%s : l'Atlas d'avant", async (_cas, options, lit) => {
  for (const ecran of ["carte", "histoire"] as const) {
    data.oublierAtlasPourLesEssais();
    await ouvrir({ membres: [LINA], ...options, ecran });
    if (lit) await waitFor(() => expect(mockVersions.de("titan_story_versions_v1")).toHaveLength(1));
    await act(async () => { await new Promise((ok) => setTimeout(ok, 20)); });
    if (!lit) expect(mockVersions.appels).toEqual([]);
    expect(screen.queryByTestId("versions-ouvrir")).toBeNull();
    expect(screen.queryByTestId("versions-accord")).toBeNull();
    vue.unmount();
  }
});
test("un autre compte sur ce téléphone ne lit rien du premier", async () => {
  await ouvrir({ membres: [LINA] });
  await visiter();
  expect(textIn("atlas-versions")).toMatch(/Lina/);
  mockOwner = "owner-b";
  mockVersions.membres = [];
  await act(async () => { vue.rerender(around(qc, ecranDe("carte"))); });
  await waitFor(() => expect(screen.queryByTestId("atlas-versions")).toBeNull());
  expect(partout()).not.toMatch(/Lina/);
});
