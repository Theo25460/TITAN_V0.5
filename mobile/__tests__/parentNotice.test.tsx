/* 13 and 14: the ads of the free version wait for a parent. One screen, once, at a calm moment; no answer or a no is no ad; a no given offline
   counts at once and reaches the account later. The account, the switches and the network are simulated. */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

const mockUpdate = jest.fn();
const mock = { online: true, up: true, elite: false as boolean | null, active: false, calm: true, flags: {} as Record<string, boolean>, taken: {} as Record<string, unknown> };
jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { updateUser: async ({ data }: { data: Record<string, unknown> }) => {
  mockUpdate(data);
  if (!mock.up) return { data: {}, error: { message: "Network request failed" } };
  Object.assign(mock.taken, data);
  return { data: { user: { user_metadata: { ...mock.taken } } }, error: null };
} } } }));
jest.mock("../src/lib/network", () => ({ useOnline: () => mock.online }));
jest.mock("../src/data/auth", () => ({ useAuth: () => ({ owner: "owner-a" }) }));
jest.mock("../src/lib/useCalm", () => ({ useCalm: () => mock.calm }));
jest.mock("../src/ads/useAds", () => ({
  useParentAsked: () => mock.flags["ads.teens"] === true && mock.elite === false && jest.requireActual("../src/data/accords").accords.get().age === "13-14",
  useAdContext: () => ({ sessionActive: mock.active }),
}));
/* eslint-disable @typescript-eslint/no-require-imports */
const { ParentNotice } = require("../src/components/ParentNotice") as typeof import("../src/components/ParentNotice");
const { accords, answerParent, carryRefusal, holdAccount, loadAnswer } = require("../src/data/accords") as typeof import("../src/data/accords");
const { Accords } = require("../src/core") as typeof import("../src/core");
/* eslint-enable @typescript-eslint/no-require-imports */

const ME = "owner-a", TITLE = "Montre cet écran à un de tes parents", LONG_AGO = Date.parse("2026-01-02T00:00:00Z");
const start = (meta: Record<string, unknown> = Accords.declarerAge("13-14", LONG_AGO)) => { mock.taken = { ...meta }; holdAccount(null); holdAccount({ id: ME, created_at: "2026-01-02T00:00:00Z", user_metadata: { ...meta } }); };
const tree = () => <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}><ParentNotice /></SafeAreaProvider>;
const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 5)); });
const show = async () => { const shown = render(tree()); await settle(); return shown; };
const press = async (id: string) => { fireEvent.press(screen.getByTestId(id)); await settle(); };
beforeEach(async () => { await AsyncStorage.clear(); mockUpdate.mockClear(); Object.assign(mock, { online: true, up: true, elite: false, active: false, calm: true, flags: { "ads.teens": true } }); start(); });

test("the screen says what the ads are, asks for nothing about the parent, and the two answers weigh the same", async () => {
  await show();
  expect(screen.getByText(TITLE)).toBeTruthy();
  expect(screen.getByText(/À 13 et 14 ans, elles sont tous publics et jamais personnalisées\./)).toBeTruthy();
  expect(screen.getByText(/Google utilise pour cela des données techniques du téléphone/)).toBeTruthy();
  expect(screen.getByTestId("parent-privacy")).toBeTruthy();
  expect(screen.UNSAFE_queryAllByType(require("react-native").TextInput)).toHaveLength(0);
  const look = (id: string) => JSON.stringify(screen.getByTestId(id).props.style);
  expect(look("parent-no")).toBe(look("parent-yes"));
});

test("yes: the answer, its date and the version of the text reach the account, nothing else", async () => {
  await show();
  await press("parent-yes");
  expect(mockUpdate.mock.calls).toEqual([[{ parent_ads: { granted: true, at: expect.any(String), version: 1 } }]]);
  expect(accords.get().parentAds?.granted).toBe(true);
  expect(screen.queryByText(TITLE)).toBeNull();
});

test("a yes that the account did not take is not a yes: the screen says it and stays", async () => {
  await show();
  mock.up = false;
  await press("parent-yes");
  expect(accords.get().parentAds).toBeNull();
  expect(screen.getByText("La réponse n’est pas enregistrée. Vérifie ton réseau, puis réessaie.")).toBeTruthy();
  mock.up = true;
  await press("parent-yes");
  expect(accords.get().parentAds?.granted).toBe(true);
});

test("no, or closed without an answer: it does not come back", async () => {
  const first = await show();
  await press("parent-no");
  expect(accords.get().parentAds?.granted).toBe(false);
  first.unmount();
  await show();
  expect(screen.queryByText(TITLE)).toBeNull();
  screen.unmount();
  await AsyncStorage.clear(); start();
  await show();
  expect(screen.getByText(TITLE)).toBeTruthy();
  await press("sheet-close");
  expect(mockUpdate).toHaveBeenCalledTimes(1);
  expect(accords.get().parentAds).toBeNull();
  screen.unmount();
  await show();
  expect(screen.queryByText(TITLE)).toBeNull();
});

test("never too early, never around a session, never for anyone else", async () => {
  const none = async (why: string) => { const s = await show(); if (screen.queryByText(TITLE)) throw new Error(why); s.unmount(); };
  mock.flags = {}; await none("the switch is closed"); mock.flags = { "ads.teens": true };
  mock.elite = true; await none("TITAN+"); mock.elite = null; await none("rights unknown"); mock.elite = false;
  mock.active = true; await none("a session is under way"); mock.active = false;
  mock.calm = false; await none("not on the tabs"); mock.calm = true;
  mock.online = false; await none("offline"); mock.online = true;
  start(Accords.declarerAge("13-14")); await none("the age was said today");
  start(Accords.declarerAge("15+", LONG_AGO)); await none("15 or more");
  start({}); await none("no age");
  start({ ...Accords.declarerAge("13-14", LONG_AGO), ...Accords.repondreParent(false, LONG_AGO) }); await none("answered on another phone");
  start(); await show();
  expect(screen.getByText(TITLE)).toBeTruthy();
});

test("a no given offline counts at once, survives a restart and leaves for the account when the network is back", async () => {
  start({ ...Accords.declarerAge("13-14", LONG_AGO), ...Accords.repondreParent(true, LONG_AGO) });
  mock.up = false;
  await answerParent(false);
  expect(accords.get().parentAds?.granted).toBe(false);
  const said = { ...mock.taken };
  start(said);
  expect(accords.get().parentAds?.granted).toBe(true); // before this phone was read: the first screen waits for it (AuthProvider)
  await loadAnswer(ME);
  expect(accords.get().parentAds?.granted).toBe(false);
  mock.up = true;
  await show(); // the network is back
  expect(mock.taken.parent_ads).toMatchObject({ granted: false });
  mockUpdate.mockClear();
  await carryRefusal();
  expect(mockUpdate).not.toHaveBeenCalled();
});
