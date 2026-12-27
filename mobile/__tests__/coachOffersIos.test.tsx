/* E3 (decision A1, REPO-C2-05 / C3-16): an iPhone build that sells through the App Store points a paused coach to its in-app offers,
   never to the website's offers page. */
process.env.EXPO_PUBLIC_TITAN_IOS_BILLING = "1";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Linking, Platform } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

jest.setTimeout(20000);
const mockRpc = jest.fn();
jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: { user: { id: "owner-a" }, access_token: "t" } } }) }, rpc: (...a: unknown[]) => mockRpc(...a) } }));
jest.mock("../src/data/auth", () => ({ useOwner: () => "owner-a", useAuth: () => ({ owner: "owner-a", signOut: jest.fn() }) }));
jest.mock("../src/data/queue", () => ({ useQueue: () => ({ items: [] }) }));
jest.mock("../src/lib/network", () => ({ useOnline: () => true, isOnline: () => true }));
const mockGo = jest.fn();
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), useNavigation: () => ({ navigate: mockGo }) }));
/* eslint-disable @typescript-eslint/no-require-imports */
const { CoachScreen } = require("../src/screens/community/CoachScreen");
const { IOS_BILLING_BUILD } = require("../src/lib/appleBilling");
/* eslint-enable @typescript-eslint/no-require-imports */

const link = (id: string) => ({ id, athlete_id: `ath-${id}`, athlete_name: `Sportif ${id}`, coach_id: "owner-a", coach_name: "Moi", paused: true, sport: "running" });
let mockLinks: object[] = [];
beforeEach(() => {
  mockGo.mockClear(); mockLinks = [link("1")];
  Platform.OS = "ios";
  mockRpc.mockImplementation((name: string, p: { p_action?: string }) => {
    const data = name === "titan_coach_portal" && p?.p_action === "snapshot" ? { owner: "owner-a", capacity: 0, seatsUsed: 0, plan: null, links: mockLinks } : null;
    const r = Promise.resolve({ data, error: null });
    return { setHeader: () => r, then: (f: (v: unknown) => unknown, g?: (e: unknown) => unknown) => r.then(f, g) };
  });
});

test("the paused coach is pointed to the App Store offers inside the app; no link to the website's offers", async () => {
  expect(IOS_BILLING_BUILD).toBe(true);
  const open = jest.spyOn(Linking, "openURL").mockResolvedValue(true);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}><CoachScreen /></SafeAreaProvider></QueryClientProvider>);
  expect(await screen.findByTestId("coach-paused-note", undefined, { timeout: 5000 })).toBeTruthy();
  expect(screen.queryByTestId("coach-offers")).toBeNull();
  fireEvent.press(screen.getByTestId("coach-offers-ios"));
  expect(mockGo).toHaveBeenCalledWith("TitanPlus", { coachs: true });
  expect(open).not.toHaveBeenCalled();
});

test("without an offer nor an athlete, the same door: the App Store offers, opened on those for coaches", async () => {
  mockLinks = [];
  const open = jest.spyOn(Linking, "openURL").mockResolvedValue(true), client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}><CoachScreen /></SafeAreaProvider></QueryClientProvider>);
  expect(await screen.findByTestId("coach-none", undefined, { timeout: 5000 })).toBeTruthy();
  fireEvent.press(screen.getByTestId("coach-offers-ios"));
  expect(mockGo).toHaveBeenLastCalledWith("TitanPlus", { coachs: true });
  expect(open).not.toHaveBeenCalled();
});

test("E3-17: the account deletion screen opens Apple's subscription management before the confirmation", async () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const apple = require("../src/lib/appleBilling");
  const { DeleteAccountScreen } = require("../src/screens/settings/DeleteAccountScreen");
  /* eslint-enable @typescript-eslint/no-require-imports */
  const opened = jest.fn(async () => undefined);
  apple._setAppleIapForTests({ deepLinkToSubscriptions: opened });
  try {
    render(<SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}><DeleteAccountScreen /></SafeAreaProvider>);
    fireEvent.press(screen.getByTestId("delete-manage-subscription"));
    expect(opened).toHaveBeenCalled();
  } finally {
    apple._setAppleIapForTests(null);
  }
});
