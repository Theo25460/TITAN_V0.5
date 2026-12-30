/* The village on the phone, without a screen: an action shows at once, leaves in order with its day, waits without a network, comes back when
   it is refused. Same behaviour as tests/village-etat.test.mjs on the website. */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, renderHook } from "@testing-library/react-native";
import { journal, partieVillage, serveurVillage } from "../test-fixtures/village";
import { VillageMoteur, type VillageAction } from "../src/core/village";
import type { TrainingLog } from "../src/core/types";
import { flagsKey } from "../src/data/flags";
import { setCoverage } from "../src/data/historyCoverage";
import { queryClient } from "../src/data/queryClient";
import { forgetAccountCache } from "../src/lib/storage";

let mockOwner = "owner-a", mockOnline = true, mockServer = serveurVillage(), mockId = 0, mockQueue: { ownerId: string; status: string }[] = [];
jest.mock("expo-crypto", () => ({ randomUUID: () => `action-${++mockId}` }));
jest.mock("../src/data/auth", () => ({ useOwner: () => mockOwner, useAuth: () => ({ owner: mockOwner }) }));
jest.mock("../src/data/queue", () => ({ queueSnapshot: () => ({ items: mockQueue }) }));
jest.mock("../src/lib/network", () => ({ isOnline: () => mockOnline, useOnline: () => mockOnline, onReconnect: () => () => undefined }));
jest.mock("../src/lib/supabase", () => ({ supabase: {
  auth: { getSession: async () => ({ data: { session: { user: { id: mockOwner }, access_token: "t" } } }) },
  rpc: (name: string, args: Record<string, unknown>) => ({ setHeader: async () => mockServer.rpc(name, args ?? {}) }),
} }));
/* eslint-disable @typescript-eslint/no-require-imports */
const data = require("../src/data/village") as typeof import("../src/data/village");
/* eslint-enable @typescript-eslint/no-require-imports */

const stored = async (key: string) => JSON.parse((await AsyncStorage.getItem(key)) ?? "null");
const logs = () => journal(mockServer.seances) as unknown as TrainingLog[];
const vue = () => renderHook(() => data.useVillage(logs())).result.current;
const relire = () => act(async () => { await data.relireVillage(mockOwner); });
const jouer = (a: VillageAction) => { const v = vue(); return act(async () => { v.agir(a); }); };
const TOUR: VillageAction = { v: "batir", id: "tour" };

beforeEach(async () => {
  await AsyncStorage.clear();
  data.oublierVillagePourLesEssais();
  mockOwner = "owner-a"; mockOnline = true; mockQueue = []; mockServer = serveurVillage();
  queryClient.setQueryData(flagsKey("owner-a"), { flags: { "screens.village": true } });
});
afterAll(() => { queryClient.clear(); });

test("first opening: the account's village, kept on the phone for the next one", async () => {
  await relire();
  expect(vue()).toMatchObject({ statut: "pret", vue: { attend: 0, ecran: { pieces: 500, etapes: 2 } } });
  data.oublierVillagePourLesEssais();
  mockOnline = false;
  await relire();
  expect(vue().vue!.ecran.pieces).toBe(500);
});
test("an action shows at once, leaves with its day, and the balance is the account's", async () => {
  await relire();
  await jouer(TOUR);
  expect(vue().vue!.ecran).toMatchObject({ pieces: 430, etapes: 0 });
  expect(mockServer.gestes()).toEqual([TOUR]);
  expect(mockServer.etat.pieces).toBe(430);
  expect(await stored(data.villageFileKey("owner-a"))).toEqual([]);
});
test("one currency: the Profile and the Atelier show the balance of the village at once, then read it again", async () => {
  await relire();
  for (const k of ["profile", "atelier", "adventure"]) queryClient.setQueryData([k, "owner-a"], { credits: 500, level: 7 });
  mockOnline = false;
  await jouer(TOUR);
  const { pieces } = vue().vue!.ecran, lus = () => ["profile", "atelier", "adventure"].map((k) => queryClient.getQueryData([k, "owner-a"]));
  expect(pieces).toBe(430);
  expect(lus()).toEqual(Array(3).fill({ credits: pieces, level: 7 }));
  mockOnline = true;
  await relire();
  expect(["profile", "atelier", "adventure"].map((k) => queryClient.getQueryState([k, "owner-a"])?.isInvalidated)).toEqual([true, true, true]);
});
test("a refusal of the rules says why and keeps nothing", async () => {
  mockServer = serveurVillage(partieVillage({ pieces: 5 }));
  await relire();
  const v = vue();
  expect(() => v.agir(TOUR)).toThrow(expect.objectContaining({ code: "PIECES" }));
  expect(mockServer.gestes()).toEqual([]);
});
test("without a network the actions wait on the phone, survive a restart, then leave in order", async () => {
  await relire();
  mockOnline = false;
  await jouer(TOUR);
  await jouer({ v: "annuler" });
  expect(vue().vue!.attend).toBe(2);
  data.oublierVillagePourLesEssais();
  mockOnline = true;
  await relire();
  expect(mockServer.gestes().filter((a) => a.v !== "visite")).toEqual([TOUR, { v: "annuler" }]);
  expect(vue().vue!).toMatchObject({ attend: 0, ecran: { pieces: 500 } });
});
test("refused later: the action goes, the coins are intact, and it is counted once", async () => {
  await relire();
  mockServer.mode = "echec";
  await jouer(TOUR);
  expect(vue()).toMatchObject({ statut: "attend", vue: { attend: 1, ecran: { pieces: 430 } } });
  mockServer.mode = "VILLAGE_ABIME";
  await relire();
  expect(vue()).toMatchObject({ refuses: 1, vue: { attend: 0, ecran: { pieces: 500 } } });
});
test("the answer lost on the way: the action is sent twice and paid once", async () => {
  await relire();
  const vrai = mockServer.rpc;
  let perdu = false;
  mockServer.rpc = (n, a) => { const r = vrai(n, a); if (n === "titan_village_act_v1" && !perdu) { perdu = true; return { data: null, error: { code: "", message: "Network request failed" } }; } return r; };
  await jouer(TOUR);
  await relire();
  expect(mockServer.etat.pieces).toBe(430);
  expect(vue().vue!).toMatchObject({ attend: 0, ecran: { pieces: 430 } });
});
test("a session not sent yet passes before the actions", async () => {
  await relire();
  mockQueue = [{ ownerId: "owner-a", status: "pending" }];
  await jouer(TOUR);
  expect(mockServer.gestes()).toEqual([]);
  expect(vue().vue!.attend).toBe(1);
  mockQueue = [];
  await relire();
  expect(mockServer.gestes()).toEqual([TOUR]);
});
test("a server without version 2.43: closed, and nothing more is asked", async () => {
  mockServer.mode = "absente";
  await relire();
  expect(vue().statut).toBe("ferme");
  expect(renderHook(() => data.useVillageOuvert()).result.current).toBe(false);
  const n = mockServer.appels.length;
  data.villageApresSeance("owner-a");
  expect(mockServer.appels).toHaveLength(n);
});
test("a phone without room says so, and stops saying it once there is some", async () => {
  await relire();
  const ecrire = AsyncStorage.setItem as jest.Mock, vrai = ecrire.getMockImplementation();
  ecrire.mockRejectedValue(new Error("full"));
  await jouer(TOUR);
  expect(vue()).toMatchObject({ plein: true, vue: { ecran: { pieces: 430 } } });
  ecrire.mockImplementation(vrai);
  await relire();
  expect(vue().plein).toBe(false);
});
test("signed out: the copy goes, the waiting actions stay; another account sees nothing of it", async () => {
  await relire();
  mockOnline = false;
  await jouer(TOUR);
  await act(async () => { await forgetAccountCache("owner-a"); });
  expect(await stored(data.villageKey("owner-a"))).toBeNull();
  expect(await stored(data.villageFileKey("owner-a"))).toHaveLength(1);
  mockOwner = "owner-b";
  expect(vue().vue).toBeNull();
});

const CACHE = "village ouverture", caches = () => vue().entreeArbre()!.masques;
const lireArbre = () => { const v = vue(); return act(async () => { await v.lireArbre(); }); };
const cacher = (ids: string[], oui: boolean) => { const v = vue(); return act(async () => { v.cacher(ids, oui); }); };
test("the memory tree: what another device hid stays hidden, and what was read once is enough without a network", async () => {
  mockServer.masques = [CACHE];
  await relire();
  expect(vue().entreeArbre()).toBeNull();
  await lireArbre();
  expect(caches()).toEqual([CACHE]);
  data.oublierVillagePourLesEssais();
  mockOnline = false;
  await relire(); await lireArbre();
  expect(caches()).toEqual([CACHE]);
  await cacher([CACHE], false);
  expect(caches()).toEqual([]);
  mockOnline = true;
  await relire();
  expect(mockServer.masques).toEqual([]);
});
test("the memory tree never read on this phone, no network: it does not open", async () => {
  await relire();
  mockOnline = false;
  const v = vue();
  await expect(v.lireArbre()).rejects.toThrow("OFFLINE");
});
test("hidden without a network, then signed out: the diary goes, the choice waits and reaches the account", async () => {
  await relire(); await lireArbre();
  expect(await stored(data.villageJournalKey("owner-a"))).not.toBeNull();
  mockOnline = false;
  await cacher([CACHE], true);
  await act(async () => { await forgetAccountCache("owner-a"); });
  expect(await stored(data.villageJournalKey("owner-a"))).toBeNull();
  expect(await stored(data.villageCachesKey("owner-a"))).toEqual([{ id: CACHE, cache: true }]);
  data.oublierVillagePourLesEssais();
  mockOnline = true;
  await relire();
  expect(mockServer.masques).toEqual([CACHE]);
  expect(await stored(data.villageCachesKey("owner-a"))).toEqual([]);
  await act(async () => { await forgetAccountCache("owner-a", { keepQueue: false }); });
  expect((await AsyncStorage.getAllKeys()).filter((k) => k.endsWith(":owner-a"))).toEqual([]);
});

test("mail: an answer given without a network is kept at sign-out, then reaches the account once; what TITAN+ alone gives never comes without it", async () => {
  const depart = partieVillage({ il_y_a: 60, actifs: Array.from({ length: 30 }, (_, i) => i * 2) }), jour = VillageMoteur.plus(depart.etat.ouvert, 12), id = "joren/matin-ou-soir";
  mockServer = serveurVillage(depart); mockServer.memoire.lettres = [{ id, jour }];
  setCoverage("owner-a", { complete: true } as NonNullable<Parameters<typeof setCoverage>[1]>);
  const relever = (tout = false) => { const v = vue(); return act(async () => { await v.relever(tout); }); };
  await relire(); await relever();
  expect(mockServer.memoire.bilans).toEqual([]); // no TITAN+: nothing new, and what was received can still be read
  expect(vue().courrier().some((c) => c.lettre === id)).toBe(true);
  const n = mockServer.appels.length;
  await relever();
  expect(mockServer.appels).toHaveLength(n); // once a day
  mockOnline = false;
  const v = vue();
  await act(async () => { v.retenir({ lettres: [{ id, jour, choix: "soir" }] }); });
  await act(async () => { await forgetAccountCache("owner-a"); });
  expect(await stored(data.villageKey("owner-a"))).toBeNull();
  data.oublierVillagePourLesEssais();
  mockOnline = true;
  await relire();
  expect(mockServer.memoire.lettres).toEqual([{ id, jour, choix: "soir" }]);
  expect(await stored(data.villageMemoireKey("owner-a"))).toEqual({});
});
