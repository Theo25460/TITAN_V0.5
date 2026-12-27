/* N5 — the Atlas on the phone, without a screen: an action shows at once, leaves in order, waits without a network, comes back when it is refused. */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, render, renderHook, waitFor } from "@testing-library/react-native";
import { createElement } from "react";
import { ancien, partie, serveurAtlas } from "../test-fixtures/atlas";
import { flagsKey } from "../src/data/flags";
import { queryClient } from "../src/data/queryClient";
import { forgetAccountCache } from "../src/lib/storage";

let mockOwner = "owner-a", mockOnline = true, mockServer = serveurAtlas();
let mockId = 0;
jest.mock("expo-crypto", () => ({ randomUUID: () => `action-${++mockId}` }));
const mockBack = new Set<() => void>();
jest.mock("../src/data/auth", () => ({ useOwner: () => mockOwner, useAuth: () => ({ owner: mockOwner }) }));
jest.mock("../src/lib/network", () => ({ isOnline: () => mockOnline, useOnline: () => mockOnline, onReconnect: (f: () => void) => { mockBack.add(f); return () => mockBack.delete(f); } }));
jest.mock("../src/lib/supabase", () => ({ supabase: {
  auth: { getSession: async () => ({ data: { session: { user: { id: mockOwner }, access_token: "t" } } }) },
  rpc: (name: string, args: Record<string, unknown>) => ({ setHeader: async () => mockServer.rpc(name, args ?? {}) }),
} }));
/* eslint-disable @typescript-eslint/no-require-imports */
const data = require("../src/data/atlas") as typeof import("../src/data/atlas");
const { keys } = require("../src/data/hooks") as typeof import("../src/data/hooks");
/* eslint-enable @typescript-eslint/no-require-imports */

const stored = async (key: string) => JSON.parse((await AsyncStorage.getItem(key)) ?? "null");
const vue = () => renderHook(() => data.useAtlas()).result.current;
const relire = () => act(async () => { await data.relireAtlas(mockOwner); });
const jouer = (action: Parameters<typeof data.agirAtlas>[1]) => act(async () => { data.agirAtlas(mockOwner, action); });

beforeEach(async () => {
  await AsyncStorage.clear();
  data.oublierAtlasPourLesEssais();
  mockOwner = "owner-a"; mockOnline = true; mockServer = serveurAtlas(); mockBack.clear();
  queryClient.removeQueries({ queryKey: keys.adventure("owner-a") });
  queryClient.setQueryData(flagsKey("owner-a"), { flags: { "screens.atlas": true } });
});
afterAll(() => { queryClient.clear(); });

test("first opening: the account's Atlas, kept on the phone for the next one", async () => {
  await relire();
  expect(vue().vue).toMatchObject({ attend: 0, etat: { elan: 12, regions: { aube: { lieu: "hameau" } } } });
  expect(vue().statut).toBe("pret");
  expect((await stored(data.atlasKey("owner-a"))).etat.elan).toBe(12);
  data.oublierAtlasPourLesEssais();
  mockOnline = false;
  await relire();
  expect(vue().vue!.etat.elan).toBe(12);
  expect(mockServer.appels).toEqual(["lire"]);
});

test("an action shows at once and the server confirms it", async () => {
  await relire();
  await jouer({ v: "parler", scene: "debut", choix: Object.keys(vue().vue!.pack.scenes.debut!.reponses)[0]! });
  await waitFor(() => expect(vue().vue!.attend).toBe(0));
  expect(mockServer.appels).toEqual(["lire", "parler"]);
  expect(mockServer.journal).toHaveLength(1);
});

test("without a network: actions wait on the phone, in order, and leave when it comes back", async () => {
  await relire();
  mockOnline = false;
  await jouer({ v: "equiper", cape: "garance" });
  await jouer({ v: "equiper", cape: "ocre" });
  expect(vue().vue).toMatchObject({ attend: 2, etat: { perso: { cape: "ocre" } } });
  await waitFor(async () => expect(await stored(data.atlasFileKey("owner-a"))).toHaveLength(2));
  // The app is killed, then opened again: nothing is lost.
  data.oublierAtlasPourLesEssais();
  await relire();
  expect(vue().vue).toMatchObject({ attend: 2, etat: { perso: { cape: "ocre" } } });
  mockOnline = true;
  await relire();
  expect(vue().vue!.attend).toBe(0);
  expect(mockServer.appels).toEqual(["lire", "equiper", "equiper"]);
  expect(mockServer.etat.perso.cape).toBe("ocre");
});

test("the server is busy: the action waits and nothing is said to be lost", async () => {
  await relire();
  mockServer.mode = "echec";
  await jouer({ v: "equiper", cape: "mousse" });
  await waitFor(() => expect(vue().statut).toBe("attend"));
  expect(vue()).toMatchObject({ annule: 0, vue: { attend: 1, etat: { perso: { cape: "mousse" } } } });
});

test("refused for good: the action disappears, what the account says is shown, and it is said once", async () => {
  await relire();
  mockServer.mode = "ATLAS_FERME";
  await jouer({ v: "equiper", cape: "mousse" });
  await waitFor(() => expect(vue().annule).toBe(1));
  expect(vue().vue).toMatchObject({ attend: 0, etat: { perso: { cape: "sarcelle" } } });
});

test("a server without the Atlas closes it, whatever the flag says", async () => {
  mockServer.mode = "absente";
  const open = renderHook(() => data.useAtlasOuvert(), { wrapper: wrapper() });
  expect(open.result.current).toBe(true);
  await relire();
  expect(vue().statut).toBe("ferme");
  expect(open.result.current).toBe(false);
});

test("closed flag: closed, and a confirmed session asks nothing", async () => {
  queryClient.setQueryData(flagsKey("owner-a"), { flags: {} });
  expect(renderHook(() => data.useAtlasOuvert(), { wrapper: wrapper() }).result.current).toBe(false);
  await act(async () => { data.atlasApresSeance("owner-a"); });
  expect(mockServer.appels).toEqual([]);
});

test("another account sees nothing of the first one, and an answer still on its way is thrown away", async () => {
  await relire();
  const slow = data.relireAtlas("owner-a");
  mockOwner = "owner-b";
  mockServer = serveurAtlas(partie([{ v: "equiper", cape: "garance" }], 3));
  await relire();
  await act(async () => { await slow; });
  expect(vue().vue).toMatchObject({ etat: { elan: 3, perso: { cape: "garance" } } });
  expect((await stored(data.atlasKey("owner-a"))).etat.elan).toBe(12);
});

test("an answer that cannot be read is not a refusal: the action waits, then leaves", async () => {
  await relire();
  const rpc = mockServer.rpc;
  mockServer.rpc = (name, args) => (args.p_action ? { data: {}, error: null } : rpc.call(mockServer, name, args));
  await jouer({ v: "equiper", cape: "mousse" });
  await waitFor(() => expect(vue().statut).toBe("attend"));
  expect(vue()).toMatchObject({ annule: 0, vue: { attend: 1, etat: { perso: { cape: "mousse" } } } });
  mockServer.rpc = rpc;
  await relire();
  expect(vue().vue!.attend).toBe(0);
  expect(mockServer.etat.perso.cape).toBe("mousse");
});

test("signed out while an answer is on its way: nothing of the account comes back on the phone", async () => {
  const sync = renderHook(() => data.AtlasSync()?.props.owner), app = render(createElement(data.AtlasSync));
  expect(sync.result.current).toBe("owner-a");
  await waitFor(() => expect(vue().statut).toBe("pret"));
  const answers: (() => void)[] = [];
  const rpc = mockServer.rpc;
  mockServer.rpc = ((name: string, args: Record<string, unknown>) => new Promise((ok) => { answers.push(() => ok(rpc.call(mockServer, name, args))); })) as unknown as typeof rpc;
  const late = data.relireAtlas("owner-a");
  await waitFor(() => expect(answers).toHaveLength(1));
  app.unmount();
  await forgetAccountCache("owner-a");
  await act(async () => { answers[0]!(); await late; });
  expect(await stored(data.atlasKey("owner-a"))).toBeNull();
  expect(vue().vue).toBeNull();
});

test("signing out keeps only the actions not sent yet; erasing the account keeps nothing", async () => {
  await relire();
  mockOnline = false;
  await jouer({ v: "equiper", cape: "garance" });
  await waitFor(async () => expect(await stored(data.atlasFileKey("owner-a"))).toHaveLength(1));
  await forgetAccountCache("owner-a");
  expect(await stored(data.atlasKey("owner-a"))).toBeNull();
  expect(await stored(data.atlasFileKey("owner-a"))).toHaveLength(1);
  // Back on this phone: the action goes on after the first reading of the account.
  data.oublierAtlasPourLesEssais();
  mockOnline = true;
  await relire();
  expect(mockServer.etat.perso.cape).toBe("garance");
  await forgetAccountCache("owner-a", { keepQueue: false });
  expect(await AsyncStorage.getAllKeys()).toEqual([]);
  expect(vue().vue).toBeNull();
});

function wrapper() {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { QueryClientProvider } = require("@tanstack/react-query"), { createElement } = require("react");
  return ({ children }: { children: React.ReactNode }) => createElement(QueryClientProvider, { client: queryClient }, children);
}

/* ---------- N6: what comes from the old Adventure ---------- */
const DATES = ["2026-03-01", "2026-03-08", "2026-03-20"], TROIS = { aube: { n: 3, dates: DATES } };
const ouvert = () => renderHook(() => data.useAtlasOuvert()).result.current;
const relance = () => { data.oublierAtlasPourLesEssais(); return relire(); };
/** The phone knows the old Adventure of this account. */
const connue = (chapter = 4) => queryClient.setQueryData(keys.adventure("owner-a"), { owner: "owner-a", version: 1, level: 5, xp: 0, selected_world: "aube", rewards: [], campaigns: [{ id: "aube", chapter }] });

test("the passage: what was kept is told once, and the phone remembers that it was read", async () => {
  mockServer = serveurAtlas(ancien(TROIS));
  await relire();
  expect(vue().vue).toMatchObject({ passage: { mondes: TROIS }, aDire: true });
  // Killed before it is read: it is told at the next opening.
  await relance();
  expect(vue().vue!.aDire).toBe(true);
  await act(async () => { data.passageLu("owner-a"); });
  expect(vue().vue).toMatchObject({ passage: { mondes: TROIS }, aDire: false });
  await waitFor(async () => expect((await stored(data.atlasKey("owner-a"))).lu).toBe(true));
  await relance();
  expect(vue().vue!.aDire).toBe(false);
  // An action and the answer of the server do not make it come back.
  await jouer({ v: "equiper", cape: "ocre" });
  await waitFor(() => expect(vue().vue!.attend).toBe(0));
  expect(vue().vue!.aDire).toBe(false);
});

test("the passage: something was already done on another device, so it is not told again here", async () => {
  mockServer = serveurAtlas(ancien(TROIS));
  mockServer.recus.add("elsewhere");
  await relire();
  expect(vue().vue).toMatchObject({ passage: { mondes: TROIS }, aDire: false });
});

test("never played before: nothing to tell", async () => {
  await relire();
  expect(vue().vue).toMatchObject({ passage: null, aDire: false });
});

test("a server that does not have the passage yet: the old Adventure stays, and nothing of the Atlas is kept", async () => {
  mockServer = serveurAtlas({ ...partie([]), passage: "inconnu" });
  await relire();
  expect(vue()).toMatchObject({ vue: null, statut: "ferme" });
  expect(ouvert()).toBe(false);
  expect(data.atlasOuvertPour("owner-a")).toBe(false);
  expect(await stored(data.atlasKey("owner-a"))).toBeNull();
});

test("a copy kept before the passage is read again, and what waited on the phone still leaves", async () => {
  mockServer = serveurAtlas(ancien(TROIS));
  const { etat, journal } = partie([]);
  await AsyncStorage.setItem(data.atlasKey("owner-a"), JSON.stringify({ etat, journal, ouvert: "2026-12-01", livre: {} }));
  await AsyncStorage.setItem(data.atlasFileKey("owner-a"), JSON.stringify([{ id: "waiting", action: { v: "equiper", cape: "ocre" }, le: "2026-12-20" }]));
  await relire();
  expect(vue().vue).toMatchObject({ attend: 0, passage: { mondes: TROIS }, etat: { perso: { cape: "ocre" } } });
  expect(mockServer.appels).toEqual(["lire", "equiper"]);
});

test("the server does not answer the first visit: a player keeps the old map, then the passage comes with the network", async () => {
  connue();
  for (const hors of [true, false]) {
    data.oublierAtlasPourLesEssais();
    mockServer = serveurAtlas(ancien(TROIS));
    if (hors) mockOnline = false; else mockServer.mode = "echec";
    expect(ouvert()).toBe(true);
    await relire();
    expect(ouvert()).toBe(false);
    mockOnline = true; mockServer.mode = "";
    await relire();
    expect(ouvert()).toBe(true);
    expect(vue().vue!.aDire).toBe(true);
    await AsyncStorage.clear();
  }
});

test("the server does not answer, and the phone knows no old Adventure: the Atlas says so and offers to try again", async () => {
  connue(0);
  mockServer.mode = "echec";
  await relire();
  expect(vue()).toMatchObject({ vue: null, statut: "erreur" });
  expect(ouvert()).toBe(true);
});
