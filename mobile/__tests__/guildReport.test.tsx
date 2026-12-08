/* C2 (App Store rule 1.2, iOS anomaly P1-1, owner decision A7): the guild chat on iOS is shown only with « Signaler » and « Bloquer
   l’auteur », both behind the server flag guild_report_v1 (absent = closed). Closed on iOS: a neutral line, no chat and no report call.
   Open: each message of another member can be reported (titan_guild_message_report_v1, reason sent as is) and its author blocked (the
   existing titan_block_user), after which the author's messages leave the chat at once. Android without the flag keeps the chat as before. */
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Platform } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { DialogHost, resetDialogs } from "../src/components/Dialog";
import { GuildChat } from "../src/components/GuildChat";
import { setLocaleForTests } from "../src/i18n";

jest.setTimeout(20000);
const slow = { timeout: 5000 };
const mockRpc = jest.fn();
const mockLoad = jest.fn();
let mockOnline = true;
jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: { user: { id: "owner-a" }, access_token: "t" } } }) }, rpc: (...a: unknown[]) => mockRpc(...a) } }));
jest.mock("../src/data/auth", () => ({ useOwner: () => "owner-a" }));
jest.mock("../src/lib/network", () => ({ useOnline: () => mockOnline, isOnline: () => mockOnline }));
jest.mock("../src/lib/nativeConnections", () => ({ ...jest.requireActual("../src/lib/nativeConnections"), loadGuildChat: (...a: unknown[]) => mockLoad(...a), postGuildMessage: jest.fn() }));

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } };
const msg = (id: string, sender: string, name: string, content: string) => ({ id, guild_id: "g1", sender_id: sender, sender_name: name, content, created_at: "2026-12-07T08:00:00Z" });
let flags: Record<string, boolean>;
let blocks: unknown[];
let reportResult: unknown;

beforeEach(() => {
  jest.clearAllMocks();
  resetDialogs();
  mockOnline = true;
  Platform.OS = "ios";
  flags = {};
  blocks = [];
  reportResult = true;
  mockLoad.mockResolvedValue({ messages: [msg("m1", "user-b", "Bea", "Salut la guilde"), msg("m2", "owner-a", "Moi", "Mon message"), msg("m3", "user-c", "Cyril", "Rejoignez ma chaîne")], maxLength: 280, cost: 0 });
  mockRpc.mockImplementation((name: string) => {
    let data: unknown = null;
    let error: unknown = null;
    if (name === "titan_feature_flags_v1") data = { flags };
    if (name === "titan_blocks_v1") data = blocks;
    if (name === "titan_block_user") data = true;
    if (name === "titan_guild_message_report_v1") { if (reportResult instanceof Error) error = reportResult; else data = reportResult; }
    const r = Promise.resolve({ data, error });
    return { setHeader: () => r, then: (f: (v: unknown) => unknown, g?: (e: unknown) => unknown) => r.then(f, g) };
  });
});
afterEach(() => { Platform.OS = "ios"; setLocaleForTests("fr"); });

function show() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  return render(<QueryClientProvider client={client}><SafeAreaProvider initialMetrics={metrics}><GuildChat /><DialogHost /></SafeAreaProvider></QueryClientProvider>);
}
const calls = (name: string) => mockRpc.mock.calls.filter(([n]) => n === name);

test("iOS without the flag: a neutral line, no chat, no message read and no report function called", async () => {
  show();
  expect(await screen.findByTestId("guild-chat-unavailable", undefined, slow)).toBeTruthy();
  expect(screen.getByText("Les messages de la guilde ne sont pas disponibles sur iPhone pour le moment.")).toBeTruthy();
  await act(async () => { await new Promise((r) => setTimeout(r, 30)); });
  expect(screen.queryByText("Salut la guilde")).toBeNull();
  expect(screen.queryByTestId("guild-message")).toBeNull();
  expect(mockLoad).not.toHaveBeenCalled();
  expect(calls("titan_guild_message_report_v1")).toEqual([]);
});

test("Android without the flag: the chat as before, without « Signaler » nor « Bloquer »", async () => {
  Platform.OS = "android";
  show();
  expect(await screen.findByText("Salut la guilde", undefined, slow)).toBeTruthy();
  expect(screen.getByText("Messages de la guilde")).toBeTruthy();
  expect(screen.queryByTestId("guild-report-m1")).toBeNull();
  expect(screen.queryByTestId("guild-block-m1")).toBeNull();
  expect(screen.queryByTestId("guild-chat-unavailable")).toBeNull();
});

test("flag on (iOS): « Signaler » and « Bloquer » on other members' messages only, accessible", async () => {
  flags = { guild_report_v1: true };
  show();
  const report = await screen.findByTestId("guild-report-m1", undefined, slow);
  expect(screen.getByTestId("guild-block-m1")).toBeTruthy();
  expect(screen.getByTestId("guild-report-m3")).toBeTruthy();
  expect(screen.queryByTestId("guild-report-m2")).toBeNull(); // never one's own message
  expect(screen.queryByTestId("guild-block-m2")).toBeNull();
  expect(report.props.accessibilityLabel).toBe("Signaler");
  expect(report.props.accessibilityHint).toBe("Signaler le message de Bea à l’équipe TITAN");
  expect(screen.getByTestId("guild-block-m1").props.accessibilityHint).toBe("Bloquer Bea : ses messages disparaissent de ton chat");
  expect(screen.getAllByText("Signaler").length).toBe(2);
  expect(screen.getAllByText("Bloquer l’auteur").length).toBe(2);
});

test("report: a short reason, then the RPC with the message id, the reason as is and the details; a confirmation follows", async () => {
  flags = { guild_report_v1: true };
  show();
  fireEvent.press(await screen.findByTestId("guild-report-m3", undefined, slow));
  expect(await screen.findByText("Signaler ce message")).toBeTruthy();
  fireEvent.press(screen.getByTestId("guild-report-send")); // no reason yet: nothing is sent
  expect(calls("titan_guild_message_report_v1")).toEqual([]);
  fireEvent.press(screen.getByTestId("guild-reason-spam"));
  fireEvent.changeText(screen.getByTestId("guild-report-details"), "  Pub répétée  ");
  fireEvent.press(screen.getByTestId("guild-report-send"));
  await waitFor(() => expect(calls("titan_guild_message_report_v1")).toHaveLength(1));
  expect(calls("titan_guild_message_report_v1")[0][1]).toEqual({ p_message: "m3", p_reason: "spam", p_details: "Pub répétée" });
  expect(await screen.findByText("Merci : ton signalement est transmis à l’équipe TITAN. L’auteur n’en est pas informé.")).toBeTruthy();
});

test("report refused by the server: the reason in words; offline: a clear line and no call", async () => {
  flags = { guild_report_v1: true };
  reportResult = new Error("MESSAGE_NOT_FOUND");
  show();
  fireEvent.press(await screen.findByTestId("guild-report-m1", undefined, slow));
  fireEvent.press(await screen.findByTestId("guild-reason-harassment"));
  fireEvent.press(screen.getByTestId("guild-report-send"));
  expect(await screen.findByText("Ce message n’est plus disponible : il a peut-être expiré ou été retiré.")).toBeTruthy();
  expect(calls("titan_guild_message_report_v1")[0][1]).toEqual({ p_message: "m1", p_reason: "harassment", p_details: null });
});

test("report offline: nothing is sent and the sheet says Internet is needed", async () => {
  flags = { guild_report_v1: true };
  mockOnline = false;
  show();
  fireEvent.press(await screen.findByTestId("guild-report-m1", undefined, slow));
  fireEvent.press(await screen.findByTestId("guild-reason-other"));
  fireEvent.press(screen.getByTestId("guild-report-send"));
  expect(await screen.findByTestId("guild-report-error")).toBeTruthy();
  expect(screen.getByText("Cette action demande Internet.")).toBeTruthy();
  expect(calls("titan_guild_message_report_v1")).toEqual([]);
});

test("block the author: the existing block after a confirmation, and the author's messages leave the chat at once", async () => {
  flags = { guild_report_v1: true };
  show();
  fireEvent.press(await screen.findByTestId("guild-block-m3", undefined, slow));
  expect(await screen.findByText("Bloquer Cyril ?")).toBeTruthy();
  fireEvent.press(screen.getByText("Bloquer"));
  await waitFor(() => expect(calls("titan_block_user")).toHaveLength(1));
  expect(calls("titan_block_user")[0][1]).toEqual({ p_blocked_id: "user-c", p_reason: "guild_chat" });
  await waitFor(() => expect(screen.queryByText("Rejoignez ma chaîne")).toBeNull());
  expect(screen.getByText("Salut la guilde")).toBeTruthy();
  expect(screen.getByTestId("guild-notice").props.children).toBe("Cyril est bloqué·e. Ses messages n’apparaissent plus.");
});

test("an author already blocked (« Comptes bloqués ») never shows in the chat", async () => {
  flags = { guild_report_v1: true };
  blocks = [{ id: "user-b", name: "Bea", at: "2026-12-01T10:00:00Z" }];
  show();
  expect(await screen.findByText("Rejoignez ma chaîne", undefined, slow)).toBeTruthy();
  await waitFor(() => expect(screen.queryByText("Salut la guilde")).toBeNull());
});

test("English and German: the moderation words are translated", async () => {
  flags = { guild_report_v1: true };
  setLocaleForTests("en");
  const view = show();
  expect(await screen.findByText("Guild messages", undefined, slow)).toBeTruthy();
  expect(screen.getAllByText("Report").length).toBe(2);
  expect(screen.getAllByText("Block the author").length).toBe(2);
  expect(screen.queryByText("Signaler")).toBeNull();
  view.unmount();
  setLocaleForTests("de");
  flags = {};
  show();
  expect(await screen.findByText("Gildennachrichten sind auf dem iPhone gerade nicht verfügbar.", undefined, slow)).toBeTruthy();
});
