/* R7: Réglages, Confidentialité. The age and the agreement on health data are read and changed there; taking the agreement back offers to
   erase what past sessions hold, and only those values. */
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

const mockUpdateUser = jest.fn(), mockErase = jest.fn();
const mockRpc = jest.fn();
jest.mock("../src/lib/supabase", () => ({ supabase: { rpc: (name: string, p: unknown) => ({ setHeader: async () => mockRpc(name, p) ?? { data: null, error: { code: "PGRST202", message: "Could not find the function" } } }), auth: { getSession: async () => ({ data: { session: { user: { id: "owner-a" }, access_token: "t" } } }), updateUser: async ({ data }: { data: unknown }) => { mockUpdateUser(data); return { data: { user: { user_metadata: data } }, error: null }; } } } }));
jest.mock("../src/data/auth", () => ({ useOwner: () => "owner-a", useAuth: () => ({ owner: "owner-a", isDiscovery: false }) }));
jest.mock("../src/lib/network", () => ({ useOnline: () => true }));
jest.mock("../src/data/coachMemory", () => ({ useCoachMemory: () => null }));
jest.mock("../src/ads/useAds", () => ({ useAdsRemote: () => ({ banners: true, interstitial: false }), useRewardedRemote: () => false, useTeenAds: () => mockTeen.on, useParentAsked: () => mockTeen.on, useAdContext: () => ({ sessionActive: false }) }));
const mockTeen = { on: false };
const mockAds = { phase: "idle" };
jest.mock("../src/ads/sdk", () => ({ adsManager: { subscribe: () => () => undefined, get: () => mockAds } }));
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), useNavigation: () => ({ navigate: jest.fn() }) }));
jest.mock("../src/data/hooks", () => ({
  useProfile: () => ({ data: { id: "owner-a", is_elite: false, privacy: {} }, isLoading: false }),
  useSavePrefs: () => ({ mutateAsync: jest.fn(), isPending: false }),
  useUpdateSession: () => ({ mutateAsync: mockErase, isPending: false }),
  useLogs: () => ({
    active: [
      { id: "l1", syncStatus: "confirmed", details: { extras: { avg_hr: 150, cadence: 170 } } },
      { id: "l2", syncStatus: "confirmed", details: { extras: { cadence: 170 } } },
      { id: "l3", syncStatus: "pending", details: { extras: { avg_hr: 120 } } },
    ],
    archived: [{ id: "l4", syncStatus: "confirmed", details: { extras: { pain_after: 2 } } }],
  }),
}));
/* eslint-disable @typescript-eslint/no-require-imports */
const { PrivacyScreen } = require("../src/screens/settings/PrivacyScreen");
const { ToastProvider } = require("../src/components/Toast");
const { DialogHost } = require("../src/components/Dialog");
const { declaredAdult, declaredTeen, healthAgreed, undeclared } = require("../test-fixtures/accords");
/* eslint-enable @typescript-eslint/no-require-imports */

const show = () => render(<SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}><ToastProvider><PrivacyScreen /></ToastProvider><DialogHost /></SafeAreaProvider>);
const press = async (el: Parameters<typeof fireEvent.press>[0]) => { await act(async () => { fireEvent.press(el); await new Promise((r) => setTimeout(r, 5)); }); };
beforeEach(() => { mockUpdateUser.mockClear(); mockErase.mockClear(); });

test("an account without a declared age: the row says so, no advertising settings, and the age is saved from there", async () => {
  undeclared("owner-a");
  show();
  expect(screen.getByText("À indiquer")).toBeTruthy();
  expect(screen.queryByTestId("ads-privacy-options")).toBeNull();
  await press(screen.getByTestId("privacy-age"));
  await press(screen.getByText("13 ou 14 ans"));
  expect(mockUpdateUser).toHaveBeenCalledWith({ age_band: "13-14", age_declared_at: expect.any(String) });
  expect(screen.queryByTestId("ads-privacy-options")).toBeNull();
});

test("a declared adult keeps the advertising settings", () => {
  declaredAdult("owner-a");
  show();
  expect(screen.getByText("15 ans ou plus")).toBeTruthy();
  expect(screen.getByTestId("ads-privacy-options")).toBeTruthy();
});

test("13 or 14: the health line is there only to take back an agreement already given", async () => {
  declaredTeen("owner-a");
  show();
  expect(screen.queryByTestId("privacy-health")).toBeNull();
  screen.unmount();
  healthAgreed("owner-a", "13-14");
  show();
  await press(screen.getByTestId("privacy-health"));
  expect(mockUpdateUser).toHaveBeenLastCalledWith({ health_consent: expect.objectContaining({ granted: false }) });
  expect(screen.getByText("2 séances portent une fréquence cardiaque ou une gêne. Le reste de la séance ne change pas.")).toBeTruthy();
  await press(screen.getByText("Les garder"));
  expect(screen.queryByTestId("privacy-health")).toBeNull();
});

test("13 and 14, once their ads are open: said in words, and no form about tracking to open", () => {
  declaredTeen("owner-a"); mockTeen.on = true;
  show();
  mockTeen.on = false;
  expect(screen.getByText(/Avant 15 ans, il faut l’accord d’un parent\. Elles ne sont jamais choisies d’après toi\./)).toBeTruthy();
  expect(screen.queryByTestId("ads-privacy-options")).toBeNull();
});

test("13 and 14: the answer of a parent is given, dated and taken back in Confidentialité", async () => {
  declaredTeen("owner-a"); mockTeen.on = true;
  show();
  expect(screen.getByText("Sans l’accord d’un parent, il n’y a aucune publicité.")).toBeTruthy();
  await press(screen.getByTestId("parent-ask"));
  await press(screen.getByTestId("parent-yes"));
  expect(mockUpdateUser).toHaveBeenLastCalledWith({ parent_ads: { granted: true, at: expect.any(String), version: 1 } });
  expect(screen.getByText(/^Accord d’un parent, déclaré le /)).toBeTruthy();
  expect(screen.queryByTestId("ads-privacy-options")).toBeNull();
  await press(screen.getByTestId("parent-withdraw"));
  expect(mockUpdateUser).toHaveBeenLastCalledWith({ parent_ads: { granted: false, at: expect.any(String), version: 1 } });
  expect(screen.getByText("Sans l’accord d’un parent, il n’y a aucune publicité.")).toBeTruthy();
  mockTeen.on = false;
});

test("the agreement on health data is given, shown with its date and taken back; only the health values of sent sessions are erased", async () => {
  healthAgreed("owner-a");
  show();
  const row = () => screen.getByTestId("privacy-health");
  expect(row().props.accessibilityState).toMatchObject({ checked: true });
  expect(screen.getByText(/Accepté le /)).toBeTruthy();
  await press(row());
  expect(mockUpdateUser).toHaveBeenLastCalledWith({ health_consent: expect.objectContaining({ granted: false }) });
  expect(screen.getByText("2 séances portent une fréquence cardiaque ou une gêne. Le reste de la séance ne change pas.")).toBeTruthy();
  await press(screen.getByText("Effacer ces valeurs"));
  expect(mockErase.mock.calls.map(([x]) => [x.log.id, x.patch])).toEqual([["l1", { extras: { avg_hr: null } }], ["l4", { extras: { pain_after: null } }]]);
  expect(row().props.accessibilityState).toMatchObject({ checked: false });
  expect(screen.getByText(/Refusé le /)).toBeTruthy();
});

test("N3: taking the agreement back also counts the traces that hold a heart rate, and erases it from them", async () => {
  healthAgreed("owner-a");
  require("../src/data/api")._resetRpcMissing(); // the test above met a server without the function // eslint-disable-line @typescript-eslint/no-require-imports
  mockRpc.mockImplementation(() => ({ data: { count: 3 }, error: null }));
  show();
  await press(screen.getByTestId("privacy-health"));
  expect(await screen.findByText("2 séances portent une fréquence cardiaque ou une gêne. Le reste de la séance ne change pas. 3 tracés portent aussi ta fréquence cardiaque.")).toBeTruthy();
  expect(mockRpc).toHaveBeenLastCalledWith("titan_routes_health_v1", { p_erase: false });
  await press(screen.getByText("Effacer ces valeurs"));
  expect(mockErase).toHaveBeenCalledTimes(2);
  expect(mockRpc).toHaveBeenLastCalledWith("titan_routes_health_v1", { p_erase: true });
  mockRpc.mockReset();
});
