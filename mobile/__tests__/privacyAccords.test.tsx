/* R7: Réglages, Confidentialité. The age and the agreement on health data are read and changed there; taking the agreement back offers to
   erase what past sessions hold, and only those values. */
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

const mockUpdateUser = jest.fn(), mockErase = jest.fn();
jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { updateUser: async ({ data }: { data: unknown }) => { mockUpdateUser(data); return { data: { user: { user_metadata: data } }, error: null }; } } } }));
jest.mock("../src/data/auth", () => ({ useOwner: () => "owner-a" }));
jest.mock("../src/lib/network", () => ({ useOnline: () => true }));
jest.mock("../src/data/coachMemory", () => ({ useCoachMemory: () => null }));
jest.mock("../src/ads/useAds", () => ({ useAdsRemote: () => ({ banners: true, interstitial: false }) }));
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
const { declaredAdult, healthAgreed, undeclared } = require("../test-fixtures/accords");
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
