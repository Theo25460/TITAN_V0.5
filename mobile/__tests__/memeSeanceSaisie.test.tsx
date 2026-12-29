/* F18 — la même séance dans la saisie : trois sports reçoivent la même forme et vont jusqu'à l'envoi, chacun avec ses mesures à lui. Le lien part avec
   la séance, suit un changement de sport et une correction, et ne se recopie jamais quand on refait la séance. */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { Structure } from "../src/core";
import { Meme } from "../src/core/memeSeance";
import { buildSession, freshDraft, toPayload, type SessionDraft } from "../src/core/session";
import type { TrainingLog } from "../src/core/types";
import * as drafts from "../src/data/drafts";
import { ouvrirStructure } from "../src/data/modeles";
import { changeSport } from "../src/lib/entry";
import { ownerKey } from "../src/lib/storage";
import { plain } from "../test-fixtures/stack";

jest.setTimeout(60000);
const mockBag: { logs: TrainingLog[] } = { logs: [] };
const mockSave = jest.fn(async (_: SessionDraft) => ({ details: { client_event_id: "e1" } }));
jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: null } }) } } }));
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), usePreventRemove: () => {} }));
jest.mock("../src/data/auth", () => ({ useOwner: () => "owner-a", useAuth: () => ({ owner: "owner-a", status: "signedIn" }) }));
jest.mock("../src/data/api", () => ({ ...jest.requireActual("../src/data/api"), ownerRpc: async () => { throw Object.assign(new Error("absent"), { code: "PGRST202" }); } }));
jest.mock("../src/data/hooks", () => ({ useLogs: () => ({ logs: mockBag.logs, active: mockBag.logs, confirmed: mockBag.logs }), usePrefs: () => ({ routines: [] }), useProfile: () => ({ data: null }), useRecordSession: () => ({ mutateAsync: mockSave, isPending: false }) }));
jest.mock("../src/data/live", () => ({ useLiveFlag: () => true, useSavedLive: () => null }));
jest.mock("../src/data/queue", () => ({ useQueue: () => ({ owner: "owner-a", items: [] }) }));
jest.mock("../src/lib/useGpsRecording", () => ({ useGpsRecording: () => null }));
jest.mock("../src/lib/haptics", () => ({ haptic: jest.fn() }));
jest.mock("expo-crypto", () => ({ randomUUID: () => require("node:crypto").randomUUID() }));
/* eslint-disable @typescript-eslint/no-require-imports */
const { SafeAreaProvider } = require("react-native-safe-area-context");
const { ToastProvider } = require("../src/components/Toast");
const { SessionFormScreen } = require("../src/screens/session/SessionFormScreen");
/* eslint-enable @typescript-eslint/no-require-imports */

const ID = "88888888-8888-4888-8888-888888888888", EVENT = "00000000-0000-4000-8000-000000000001", FORME = Meme.forme(Meme.DEPART);
const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } };
const nav = { navigate: jest.fn(), goBack: jest.fn(), replace: jest.fn(), setOptions: jest.fn(), setParams: jest.fn(), dispatch: jest.fn() };
const show = (params: object) => render(<SafeAreaProvider initialMetrics={metrics}><ToastProvider><SessionFormScreen navigation={nav} route={{ key: "k", name: "SessionForm", params }} /></ToastProvider></SafeAreaProvider>);
const ouvrir = (sport: string, f = FORME) => show({ sport, mode: "done", ensemble: { id: ID, dit: "45 min, dont 5 fois 4 min difficiles", structure: Meme.pourSport(f, sport) } });
const press = async (id: string) => { await act(async () => { fireEvent.press(screen.getByTestId(id)); }); };
const ecrire = async (id: string, v: string) => { await act(async () => { fireEvent.changeText(screen.getByTestId(id), v); }); };
const lire = (el: { children: unknown[] }): string => el.children.map((c) => (typeof c === "string" ? plain(c) : lire(c as never))).join(" ");
const stored = async () => JSON.parse((await AsyncStorage.getItem(ownerKey("draft", "owner-a"))) ?? "null")?.draft;
const envoi = (d: SessionDraft) => { const b = buildSession(d); expect(b.errors).toEqual([]); return toPayload(b, d.sport, EVENT, "Europe/Paris", false); };
beforeEach(async () => { mockBag.logs = []; [...Object.values(nav), mockSave].forEach((f) => f.mockClear()); await AsyncStorage.clear(); await drafts.loadDrafts("owner-a"); });
afterEach(async () => { await drafts.discardDraft("owner-a"); ouvrirStructure(false); });

test.each([["running", { distance: "8,2" }], ["cycling", { distance: "21" }], ["swimming", { meters: "1500" }]])("%s : la forme sert de cible, et la séance part avec son lien", async (sport, mesures) => {
  ouvrir(sport);
  expect(lire(screen.getByTestId("session-ensemble") as never)).toBe("La même séance 45 min, dont 5 fois 4 min difficiles");
  // Une cible à suivre : ni « En direct », ni une allure imposée.
  expect(screen.queryByTestId("mode-live")).toBeNull();
  expect(lire(screen.getByTestId("prevu") as never)).toMatch(/45 min/);
  await press("prevu");
  for (const [champ, v] of Object.entries(mesures)) await ecrire(champ, v);
  await press("session-save");
  await waitFor(() => expect(mockSave).toHaveBeenCalledTimes(1));
  const p = envoi(mockSave.mock.calls[0]![0]);
  expect([p.sport, p.details.together, p.details.duration ?? p.details.val2]).toEqual([sport, ID, 45]);
  const lu = Structure.lire({ sport: p.sport, unit: p.unit, val: p.val, details: p.details } as TrainingLog).parts[0]!;
  expect([lu.plan, lu.blocks!.filter((b) => b.kind === "effort").flatMap((b) => b.sets).length]).toEqual([{ min: 45 }, 5]);
});
test("le modèle de N2 peut être fermé : la forme s'ouvre quand même", async () => {
  ouvrirStructure(false);
  ouvrir("running");
  expect(screen.getByTestId("prevu")).toBeTruthy();
});
test("une séance tranquille n'a que sa durée pour cible", async () => {
  ouvrir("yoga", Meme.forme({ min: 30, times: 0, seconds: 0 }));
  expect(lire(screen.getByTestId("prevu") as never)).toMatch(/30 min/);
});
test("changer de sport en route garde le lien et la forme : des durées, elles disent la même chose partout", () => {
  const base = freshDraft("running"), d: SessionDraft = { ...base, durM: "40", distance: "7", ensemble: ID, ensembleDit: "45 min", structure: { plan: { min: 45 }, efforts: Meme.pourSport(FORME, "running").parts[0]!.blocks } };
  for (const sport of ["swimming", "climbing", "muscu_gym"]) {
    const n = changeSport(d, sport);
    expect([n.sport, n.ensemble, n.ensembleDit, n.structure]).toEqual([sport, ID, "45 min", d.structure]);
  }
  // Une séance ordinaire garde la règle d'avant.
  const { ensemble: _e, ensembleDit: _d, ...seule } = d;
  expect(changeSport(seule as SessionDraft, "climbing").structure).toBeUndefined();
});
test("« Changer » avant d'avoir rien écrit : l'autre sport reçoit le lien et la forme", async () => {
  const v = ouvrir("running"), bouton = nav.setOptions.mock.calls.map(([o]) => o.headerRight).filter(Boolean).at(-1)!();
  await act(async () => { bouton.props.children.props.onPress(); });
  expect(nav.navigate).toHaveBeenCalledWith("AllSports", { change: "running" });
  await waitFor(async () => expect((await stored())?.ensemble).toBe(ID));
  v.unmount();
  show({ sport: "swimming", from: "running" });
  expect(lire(screen.getByTestId("session-ensemble") as never)).toMatch(/5 fois 4 min difficiles/);
  await press("prevu"); await ecrire("meters", "1200");
  await press("session-save");
  await waitFor(() => expect(mockSave).toHaveBeenCalledTimes(1));
  const p = envoi(mockSave.mock.calls[0]![0]);
  expect([p.sport, p.details.together]).toEqual(["swimming", ID]);
});
test("coupée puis rouverte, la saisie retrouve son lien", async () => {
  const v = ouvrir("cycling");
  await ecrire("distance", "20");
  await waitFor(async () => expect((await stored())?.ensemble).toBe(ID));
  v.unmount();
  await act(async () => { await drafts.loadDrafts("owner-a"); });
  show({ sport: "cycling" });
  expect(screen.getByTestId("session-ensemble")).toBeTruthy();
});
test("refaire la séance ne la compte pas une seconde fois ; la corriger garde son lien", async () => {
  mockBag.logs = [{ id: "log-1", sport: "running", category: "cardio", unit: "km", val: 8, date: new Date(Date.now() - 2 * 86400000).toISOString(), xp: 0, details: { duration: 45, val1: 8, val2: 45, together: ID } } as unknown as TrainingLog];
  const v = show({ sport: "running", duplicateOf: "log-1" });
  await press("session-save");
  await waitFor(() => expect(mockSave).toHaveBeenCalledTimes(1));
  expect(envoi(mockSave.mock.calls[0]![0]).details.together).toBeUndefined();
  v.unmount();
  await drafts.discardDraft("owner-a");
  show({ sport: "running", duplicateOf: "log-1", replaces: "file-1" });
  await ecrire("distance", "7,5");
  await waitFor(async () => expect(await stored()).toMatchObject({ replaces: "file-1", ensemble: ID }));
  expect(envoi(await stored()).details.together).toBe(ID);
});
