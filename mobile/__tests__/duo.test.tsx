/* The duo on Android, in Communauté › Défis: chosen from « Lancer un défi », answered at the top of the view, then the one tinted block with
   its sheet. Only the figures the server confirmed are shown, and only the number of active days is shared; nothing of it is kept on the
   phone. */
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { DialogHost, resetDialogs } from "../src/components/Dialog";
import { ToastProvider } from "../src/components/Toast";
import { shouldPersist } from "../src/data/queryClient";
import { CommunityScreen } from "../src/screens/community/CommunityScreen";

const mockSession = jest.fn();
const mockRpc = jest.fn();
const mockOnline = jest.fn(() => true);
jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: () => mockSession() }, rpc: (...args: unknown[]) => mockRpc(...args) } }));
jest.mock("../src/data/auth", () => ({ useOwner: () => "owner-a" }));
jest.mock("../src/lib/network", () => ({ useOnline: () => mockOnline(), isOnline: () => mockOnline() }));
jest.mock("../src/data/hooks", () => {
  const { social } = jest.requireActual("../test-fixtures/data");
  return { keys: { social: (owner: string) => ["social", owner], profile: (owner: string) => ["profile", owner] }, useSocial: () => ({ data: social, refetch: jest.fn() }), useSavePrefs: () => ({ mutateAsync: jest.fn(async () => ({})) }) };
});

const partner = { id: "friend-1", name: "Alex Duo" };
const pending = { status: "pending", id: "duo-1", role: "invitee", partner };
const active = { status: "active", id: "duo-1", role: "invitee", partner, daysLeft: 14, target: 12, myDays: 0, partnerDays: 1, together: 1, nudgedToday: false, nudgesReceived: 0 };
const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } };
const fixture = { enabled: true, data: {} as object, missing: false };
const mockBearer = jest.fn();

beforeEach(() => {
  jest.clearAllMocks();
  resetDialogs();
  mockOnline.mockReturnValue(true);
  mockSession.mockResolvedValue({ data: { session: { user: { id: "owner-a" }, access_token: "token-a" } } });
  Object.assign(fixture, { enabled: true, data: { status: "none", friends: [partner] }, missing: false });
  mockRpc.mockImplementation((name: string, args: Record<string, unknown>) => ({
    setHeader: (key: string, value: string) => {
      mockBearer(name, key, value);
      if (name === "titan_feature_flags_v1") return Promise.resolve({ data: { flags: { "screens.buddy": fixture.enabled } }, error: null });
      if (name === "titan_buddy_v1" && fixture.missing) return Promise.resolve({ data: null, error: { code: "PGRST202" } });
      if (name === "titan_buddy_invite_v1") fixture.data = { ...pending, role: "inviter" };
      if (name === "titan_buddy_respond_v1") fixture.data = args.p_accept ? active : { status: "none", friends: [partner] };
      if (name === "titan_buddy_nudge_v1") fixture.data = { ...active, nudgedToday: true };
      if (name === "titan_buddy_end_v1") fixture.data = { status: "none", friends: [partner] };
      return Promise.resolve({ data: name === "titan_buddy_v1" ? fixture.data : true, error: null });
    },
  }));
});

function show() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  const tree = () => (
    <QueryClientProvider client={client}>
      <SafeAreaProvider initialMetrics={metrics}>
        <ToastProvider><CommunityScreen route={{ params: { vue: "defis" } }} /><DialogHost /></ToastProvider>
      </SafeAreaProvider>
    </QueryClientProvider>
  );
  const view = render(tree());
  return { client, rerender: () => view.rerender(tree()) };
}

const slow = { timeout: 10000 };
jest.setTimeout(40000);
test("invite an eligible friend only after confirmation and cancel the pending invitation", async () => {
  show();
  fireEvent.press(await screen.findByTestId("launch-ensemble", undefined, slow));
  fireEvent.press(await screen.findByTestId("open-duo", undefined, slow));
  fireEvent.press(await screen.findByRole("radio", { name: partner.name }, slow));
  expect(mockRpc).not.toHaveBeenCalledWith("titan_buddy_invite_v1", expect.anything());
  fireEvent.press(screen.getByRole("button", { name: "Proposer le duo" }));
  await screen.findByText("Duo proposé à Alex", undefined, slow);
  expect(mockRpc).toHaveBeenCalledWith("titan_buddy_invite_v1", { p_friend: partner.id });
  expect(mockBearer).toHaveBeenCalledWith("titan_buddy_invite_v1", "Authorization", "Bearer token-a");
  fireEvent.press(screen.getByTestId("duo-open"));
  fireEvent.press(await screen.findByRole("button", { name: "Annuler l’invitation" }, slow));
  await waitFor(() => expect(screen.queryByText("Duo proposé à Alex")).toBeNull(), slow);
  expect(mockRpc).toHaveBeenCalledWith("titan_buddy_end_v1", { p_id: "duo-1" });
});

test("accept an invitation and render only confirmed active days, then stop after confirmation", async () => {
  fixture.data = { ...pending };
  show();
  expect(await screen.findByText("Alex te propose un duo", undefined, slow)).toBeTruthy();
  expect(screen.getByText("14 jours à deux, tous les sports comptent.")).toBeTruthy();
  expect(screen.queryByRole("progressbar", { name: "Jours actifs à deux" })).toBeNull();
  fireEvent.press(screen.getByTestId("duo-accept"));
  // Twelve days to reach, one done: the figures of the server, nothing computed here but what is left.
  expect(await screen.findByText("Il manque 11 jours, à toi ou à Alex.", undefined, slow)).toBeTruthy();
  expect(mockRpc).toHaveBeenCalledWith("titan_buddy_respond_v1", { p_id: "duo-1", p_accept: true });
  fireEvent.press(screen.getByTestId("duo-open"));
  expect((await screen.findByTestId("duo-days", undefined, slow)).props.children).toBe("Toi 0 jour, Alex 1 jour");
  expect(screen.getAllByRole("progressbar", { name: "Jours actifs à deux" }).at(-1)!.props.accessibilityValue).toEqual({ min: 0, max: 100, now: 8 });
  expect(screen.getByText("Alex ne voit que ton nombre de jours actifs.")).toBeTruthy();
  fireEvent.press(screen.getByRole("button", { name: "Dire bravo" }));
  expect(await screen.findByRole("button", { name: "Bravo envoyé", disabled: true }, slow)).toBeTruthy();
  fireEvent.press(screen.getByRole("button", { name: "Arrêter le duo" }));
  expect(mockRpc).not.toHaveBeenCalledWith("titan_buddy_end_v1", expect.anything());
  fireEvent.press(await screen.findByRole("button", { name: "Arrêter" }, slow));
  await waitFor(() => expect(screen.queryByTestId("duo-open")).toBeNull(), slow);
  expect(mockRpc).toHaveBeenCalledWith("titan_buddy_end_v1", { p_id: "duo-1" });
});

test("a partner who rests in their Cordée shows no count of days", async () => {
  fixture.data = { ...active, partnerDays: null, myDays: 2, together: 2 };
  show();
  fireEvent.press(await screen.findByTestId("duo-open", undefined, slow));
  expect((await screen.findByTestId("duo-days", undefined, slow)).props.children).toBe("Toi 2 jours");
});
test("hide private progress offline and exclude the Duo query from persistent storage", async () => {
  fixture.data = active;
  const { client, rerender } = show();
  await screen.findByText(/à toi ou à Alex/, undefined, slow);
  const entry = client.getQueryCache().getAll().find((q) => q.queryKey[0] === "duo");
  expect(entry?.queryKey).toEqual(["duo", "owner-a"]);
  expect(shouldPersist(entry!.queryKey)).toBe(false);
  mockOnline.mockReturnValue(false);
  rerender();
  await waitFor(() => expect(screen.queryByTestId("duo-open")).toBeNull(), slow);
  expect(screen.queryByText(/Alex/)).toBeNull();
});

test.each(["disabled", "missing", "mismatched owner"])("hide Duo when it is %s", async (state) => {
  if (state === "disabled") fixture.enabled = false;
  if (state === "missing") fixture.missing = true;
  if (state === "mismatched owner") mockSession.mockResolvedValue({ data: { session: { user: { id: "owner-b" }, access_token: "token-b" } } });
  const { client } = show();
  await waitFor(() => expect(client.getQueryState(["duo", "owner-a"])?.fetchStatus).toBe("idle"));
  expect(screen.queryByTestId("duo-open")).toBeNull();
  fireEvent.press(await screen.findByTestId("launch-ensemble", undefined, slow));
  await screen.findByTestId("new-challenge-ensemble", undefined, slow);
  expect(screen.queryByTestId("open-duo")).toBeNull();
  if (state !== "missing") expect(mockRpc).not.toHaveBeenCalledWith("titan_buddy_v1", expect.anything());
});

test("social lot B: a finished Duo shows its outcome and offers to start again with the same friend", async () => {
  Object.assign(fixture, { data: { status: "none", friends: [partner], last: { id: "duo-0", endsOn: "2026-11-15", target: 12, reached: true, myDays: 7, together: 13, partner } } });
  show();
  fireEvent.press(await screen.findByTestId("over-all", undefined, slow));
  expect((await screen.findAllByText("Duo avec Alex, réussi", undefined, slow)).length).toBeGreaterThan(0);
  expect(screen.getAllByText("13 jours sur 12").length).toBeGreaterThan(0);
  fireEvent.press(screen.getAllByTestId("duo-again").at(-1)!);
  await waitFor(() => expect(mockRpc).toHaveBeenCalledWith("titan_buddy_invite_v1", { p_friend: "friend-1" }), slow);
});

test("social lot B: a former partner who is no longer a friend is not named and cannot be invited again", async () => {
  Object.assign(fixture, { data: { status: "none", friends: [], last: { id: "duo-0", endsOn: "2026-11-15", target: 12, reached: false, myDays: 3, together: 8, partner: null } } });
  show();
  fireEvent.press(await screen.findByTestId("over-all", undefined, slow));
  expect((await screen.findAllByText("Duo terminé", undefined, slow)).length).toBeGreaterThan(0);
  expect(screen.getAllByText("8 jours sur 12").length).toBeGreaterThan(0);
  expect(screen.queryByTestId("duo-again")).toBeNull();
});
