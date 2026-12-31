/* « L'accord d'un parent » is mounted with the application, before anybody is signed in: it must draw nothing then, and read nothing that needs
   an account. Here the advertising rules are the real ones (ads/useAds.ts); only the account, the switches and the network are simulated. */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, render, screen } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

process.env.EXPO_PUBLIC_TITAN_ADS = "1";
// eslint-disable-next-line @typescript-eslint/no-require-imports
require("react-native").Platform.OS = "android";
const mock = { owner: null as string | null };
// The same rule as data/auth.tsx: asking for the account while nobody is signed in is an error.
const mockOwner = () => { if (!mock.owner) throw new Error("No signed-in account"); return mock.owner; };
jest.mock("../src/data/auth", () => ({ useAuth: () => ({ owner: mock.owner }), useOwner: () => mockOwner() }));
jest.mock("../src/data/hooks", () => ({ useProfile: () => { mockOwner(); return { data: { is_elite: false } }; } }));
jest.mock("../src/data/flags", () => ({ useServerFlag: (key: string, enabled = true) => { mockOwner(); return enabled && ["ads.android", "ads.teens"].includes(key); } }));
jest.mock("../src/data/drafts", () => ({ useDrafts: () => ({ ready: true, timer: { elapsed: 0, started: null } }) }));
jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { updateUser: async () => ({ data: {}, error: { message: "offline" } }) } } }));
jest.mock("../src/lib/network", () => ({ useOnline: () => true }));
jest.mock("../src/lib/gpsNative", () => ({ recorder: { load: async () => null, subscribe: () => () => undefined } }));
jest.mock("../src/ads/sdk", () => ({ adsManager: { subscribe: () => () => undefined, get: () => mockAds, start: async () => undefined } }));
const mockAds = { phase: "idle", canRequestAds: false, privacyOptions: false, teen: false };
/* eslint-disable @typescript-eslint/no-require-imports */
const { ParentNotice } = require("../src/components/ParentNotice") as typeof import("../src/components/ParentNotice");
const { holdAccount } = require("../src/data/accords") as typeof import("../src/data/accords");
const { Accords } = require("../src/core") as typeof import("../src/core");
/* eslint-enable @typescript-eslint/no-require-imports */

const ME = "owner-a", TITLE = "Montre cet écran à un de tes parents";
const tree = () => <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}><ParentNotice /></SafeAreaProvider>;
const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 5)); });
const teen = () => holdAccount({ id: ME, created_at: "2026-01-02T00:00:00Z", user_metadata: { ...Accords.declarerAge("13-14", Date.parse("2026-01-02T00:00:00Z")) } });
beforeEach(async () => { await AsyncStorage.clear(); mock.owner = null; holdAccount(null); });

test("nobody is signed in: the application opens, nothing is drawn", async () => {
  expect(() => render(<ParentNotice />)).not.toThrow();
  await settle();
  expect(screen.toJSON()).toBeNull();
});

test("the account is known before its screens are ready, and leaves before them: nothing breaks, and the screen comes once it is there", async () => {
  const shown = render(tree());
  await act(async () => { teen(); }); // AuthProvider says it to the accords first, then prepares the phone
  await settle();
  expect(screen.queryByText(TITLE)).toBeNull();
  mock.owner = ME;
  shown.rerender(tree());
  await settle();
  expect(screen.getByText(TITLE)).toBeTruthy();
  mock.owner = null; // signed out
  expect(() => shown.rerender(tree())).not.toThrow();
  expect(screen.queryByText(TITLE)).toBeNull();
});
