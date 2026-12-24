import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { Linking } from "react-native";
import { GarminScreen } from "../src/screens/settings/GarminScreen";
import { ToastProvider } from "../src/components/Toast";
import { TeamScreen } from "../src/screens/community/TeamScreen";
import { Alone } from "../test-fixtures/stack";

let mockOwner = "a";
const mockRead = jest.fn(); const mockConnect = jest.fn(); const mockDisconnect = jest.fn(); const mockComplete = jest.fn(); const mockLoad = jest.fn(); const mockPost = jest.fn();
jest.mock("../src/data/auth", () => ({ useOwner: () => mockOwner }));
jest.mock("../src/data/hooks", () => {
  const { social } = jest.requireActual("../test-fixtures/data");
  return { ...jest.requireActual("../src/data/hooks"), useSocial: () => ({ data: social, refetch: jest.fn() }) };
});
jest.mock("../src/data/flags", () => ({ ...jest.requireActual("../src/data/flags"), useServerFlag: () => false }));
jest.mock("../src/lib/network", () => ({ useOnline: () => true }));
jest.mock("../src/lib/nativeConnections", () => ({ ...jest.requireActual("../src/lib/nativeConnections"), readGarmin: (...a: unknown[]) => mockRead(...a), connectGarmin: (...a: unknown[]) => mockConnect(...a), disconnectGarmin: (...a: unknown[]) => mockDisconnect(...a), completeGarmin: (...a: unknown[]) => mockComplete(...a), loadGuildChat: (...a: unknown[]) => mockLoad(...a), postGuildMessage: (...a: unknown[]) => mockPost(...a) }));
const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } };
function show(ui: React.ReactElement) { const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } }); return render(ui, { wrapper: ({ children }) => <QueryClientProvider client={client}><SafeAreaProvider initialMetrics={metrics}><ToastProvider>{children}</ToastProvider></SafeAreaProvider></QueryClientProvider> }); }
beforeEach(() => { mockOwner = "a"; [mockRead, mockConnect, mockDisconnect, mockComplete, mockLoad, mockPost].forEach((f) => f.mockReset()); mockRead.mockResolvedValue({ enabled: true, linked: false }); mockLoad.mockResolvedValue({ messages: [], maxLength: 280, cost: 0 }); });

test("Garmin cannot connect before explicit consent and preserves an honest failure", async () => {
  mockConnect.mockRejectedValue(new Error("offline")); show(<GarminScreen />);
  const button = await screen.findByTestId("garmin-connect"); fireEvent.press(button); expect(mockConnect).not.toHaveBeenCalled();
  fireEvent.press(screen.getByRole("switch"));
  fireEvent.press(button);
  await waitFor(() => expect(mockConnect).toHaveBeenCalledTimes(1));
  expect(await screen.findByText(/La demande n’a pas été confirmée/)).toBeTruthy();
});
const RN = require("react-native"); // eslint-disable-line @typescript-eslint/no-require-imports
const IOS = RN.Platform.OS;
const onAndroid = () => { RN.Platform.OS = "android"; };
afterEach(() => { RN.Platform.OS = IOS; });
test("team: duplicate taps send once and a failed send retains the message", async () => {
  onAndroid(); // C2: on iOS the guild chat stays hidden until the report function and its flag exist (guildReport.test)
  let reject!: (e: Error) => void;
  mockPost.mockImplementation(() => new Promise((_r, j) => { reject = j; }));
  show(<Alone screen={TeamScreen} />); await screen.findByTestId("no-message");
  fireEvent.changeText(screen.getByTestId("guild-message"), "Bonjour à tous");
  fireEvent.press(screen.getByTestId("guild-send")); fireEvent.press(screen.getByTestId("guild-send"));
  expect(mockPost).toHaveBeenCalledTimes(1);
  await act(async () => reject(new Error("offline")));
  expect(screen.getByTestId("guild-message").props.value).toBe("Bonjour à tous");
  expect(screen.getByTestId("guild-message-error")).toHaveTextContent(/Envoi non confirmé/);
});
test("team: a delayed answer never shows the previous account's private messages", async () => {
  onAndroid(); // C2: on iOS the guild chat stays hidden until the report function and its flag exist (guildReport.test)
  let release!: (r: unknown) => void;
  mockLoad.mockImplementationOnce(() => new Promise((r) => { release = r; }));
  const view = show(<Alone screen={TeamScreen} />);
  await waitFor(() => expect(mockLoad).toHaveBeenCalledTimes(1));
  mockOwner = "b"; view.rerender(<Alone screen={TeamScreen} />);
  await act(async () => release({ messages: [{ id: "private", sender_id: "x", sender_name: "A", content: "secret du compte A", created_at: "2026-12-07T08:00:00Z" }], maxLength: 280, cost: 0 }));
  expect(await screen.findByTestId("no-message")).toBeTruthy();
  expect(screen.queryByText("secret du compte A")).toBeNull();
});

test("a warm Garmin return refreshes the account and shows a sanitized recovery stage", async () => {
  let returned: ((event: { url: string }) => void) | undefined;
  const initial = jest.spyOn(Linking, "getInitialURL").mockResolvedValue(null);
  const subscription = jest.spyOn(Linking, "addEventListener").mockImplementation((_type, listener) => {
    returned = listener;
    return { remove: jest.fn() } as unknown as ReturnType<typeof Linking.addEventListener>;
  });
  try {
    show(<GarminScreen />);
    await screen.findByTestId("garmin-connect");
    const reads = mockRead.mock.calls.length;
    await act(async () => returned?.({ url: "titan://garmin?garmin=error&garmin_reason=token&secret=upstream-secret" }));
    expect(await screen.findByText(/GARMIN_TOKEN/)).toBeTruthy();
    await waitFor(() => expect(mockRead.mock.calls.length).toBeGreaterThan(reads));
    expect(screen.queryByText("Compte Garmin connecté")).toBeNull();
    expect(screen.queryByText(/upstream-secret/)).toBeNull();
  } finally {
    initial.mockRestore();
    subscription.mockRestore();
  }
});

test.each([
  [true, "La liaison Garmin est confirmée."],
  [false, "Garmin a répondu. La liaison reste à terminer depuis TITAN."],
])("an OK Garmin return reports the current server status (linked=%s)", async (linked, expected) => {
  let returned: ((event: { url: string }) => void) | undefined;
  const initial = jest.spyOn(Linking, "getInitialURL").mockResolvedValue(null);
  const subscription = jest.spyOn(Linking, "addEventListener").mockImplementation((_type, listener) => {
    returned = listener;
    return { remove: jest.fn() } as unknown as ReturnType<typeof Linking.addEventListener>;
  });
  try {
    show(<GarminScreen />);
    await screen.findByTestId("garmin-connect");
    mockRead.mockResolvedValue({ enabled: true, linked });
    await act(async () => returned?.({ url: "titan://garmin?garmin=ok" }));
    expect(await screen.findByText(expected)).toBeTruthy();
    expect(screen.queryByText(/Vérification de l’état du compte en cours/)).toBeNull();
  } finally {
    initial.mockRestore();
    subscription.mockRestore();
  }
});

test("a Garmin handoff completes once under the current account and an account change cancels it", async () => {
  let returned: ((event: { url: string }) => void) | undefined;
  let signal: AbortSignal | undefined;
  let release!: (value: string) => void;
  const handoff = "x".repeat(128), url = `titan://garmin?garmin=complete#handoff=${handoff}`;
  const initial = jest.spyOn(Linking, "getInitialURL").mockResolvedValue(null);
  const subscription = jest.spyOn(Linking, "addEventListener").mockImplementation((_type, listener) => {
    returned = listener;
    return { remove: jest.fn() } as unknown as ReturnType<typeof Linking.addEventListener>;
  });
  mockComplete.mockImplementation((_owner, _handoff, _network, _current, attemptSignal) => {
    signal = attemptSignal;
    return new Promise(resolve => { release = resolve; });
  });
  try {
    const view = show(<GarminScreen />);
    await screen.findByTestId("garmin-connect");
    await act(async () => { returned?.({ url }); returned?.({ url }); });
    expect(mockComplete).toHaveBeenCalledTimes(1);
    expect(mockComplete.mock.calls[0].slice(0, 2)).toEqual(["a", handoff]);
    expect(screen.queryByText(/xxxxxxxx/)).toBeNull();
    mockOwner = "b";
    view.rerender(<GarminScreen />);
    await act(async () => release("Réponse du compte A"));
    expect(signal?.aborted).toBe(true);
    expect(screen.queryByText("Réponse du compte A")).toBeNull();
  } finally {
    initial.mockRestore();
    subscription.mockRestore();
  }
});

test.each([
  ["withdrawn", /TITAN a été retiré de ton compte Garmin/],
  ["unconfirmed", /Garmin n’a pas confirmé le retrait de son côté.*Garmin Connect/],
])("after a Garmin disconnect the athlete is told whether Garmin confirmed it (%s)", async (result, text) => {
  const initial = jest.spyOn(Linking, "getInitialURL").mockResolvedValue(null);
  const subscription = jest.spyOn(Linking, "addEventListener").mockReturnValue({ remove: jest.fn() } as unknown as ReturnType<typeof Linking.addEventListener>);
  mockRead.mockResolvedValue({ enabled: true, linked: true, authorized: true });
  mockDisconnect.mockResolvedValue(result);
  show(<GarminScreen />);
  fireEvent.press(await screen.findByTestId("garmin-disconnect"));
  expect(await screen.findByText(text)).toBeTruthy();
  expect(mockDisconnect).toHaveBeenCalledTimes(1);
  initial.mockRestore();
  subscription.mockRestore();
});
