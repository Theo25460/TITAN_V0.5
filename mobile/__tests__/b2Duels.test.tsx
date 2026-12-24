/* B2 FF-05: « Inviter par lien » in the sheet of one of my challenges is the website's « défis par lien » (duels.js), behind screens.duels — closed
   by default there and here. Opening a challenge link received (/defi) is not behind it, as on the website (defi.js). */
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { DialogHost } from "../src/components/Dialog";
import { ToastProvider } from "../src/components/Toast";
import { CommunityScreen } from "../src/screens/community/CommunityScreen";

jest.setTimeout(20000);
const mockRpc = jest.fn();
let flags: Record<string, boolean> = {};
jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: { user: { id: "owner-a" }, access_token: "t" } } }) }, rpc: (...a: unknown[]) => mockRpc(...a) } }));
jest.mock("../src/data/auth", () => ({ useOwner: () => "owner-a" }));
jest.mock("../src/lib/network", () => ({ useOnline: () => true, isOnline: () => true }));
jest.mock("../src/data/hooks", () => {
  const { social } = jest.requireActual("../test-fixtures/data");
  return { keys: { social: (o: string) => ["social", o], profile: (o: string) => ["profile", o] }, useSocial: () => ({ data: social, refetch: jest.fn() }), useSavePrefs: () => ({ mutateAsync: jest.fn() }) };
});

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } };
function show() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  return render(<QueryClientProvider client={client}><SafeAreaProvider initialMetrics={metrics}><ToastProvider><CommunityScreen route={{ params: { vue: "defis" } }} /><DialogHost /></ToastProvider></SafeAreaProvider></QueryClientProvider>);
}

beforeEach(() => {
  jest.clearAllMocks();
  mockRpc.mockImplementation((name: string) => {
    const r = { data: name === "titan_feature_flags_v1" ? { flags } : null, error: null };
    return { setHeader: () => Promise.resolve(r), then: (f: (v: unknown) => unknown, g?: (e: unknown) => unknown) => Promise.resolve(r).then(f, g) };
  });
});

test("flag closed (the default): my active challenge offers no invitation link", async () => {
  flags = {};
  show();
  fireEvent.press(await screen.findByTestId("challenge-open-c1"));
  expect(await screen.findByTestId("challenge-c1")).toBeTruthy();
  await waitFor(() => expect(mockRpc).toHaveBeenCalledWith("titan_feature_flags_v1", {}));
  await new Promise((r) => setTimeout(r, 50));
  expect(screen.queryByTestId("challenge-link-c1")).toBeNull();
});

test("flag open: the invitation link is offered on my active challenge", async () => {
  flags = { "screens.duels": true };
  show();
  fireEvent.press(await screen.findByTestId("challenge-open-c1"));
  expect(await screen.findByTestId("challenge-link-c1")).toBeTruthy();
});
