/* Audit 05, F10 and F11: the voluntary report of a broken screen, and the build the server no longer understands. */
import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { Linking, Platform, Text } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { ErrorBoundary } from "../src/components/ErrorBoundary";
import { resetUpdateNoticeForTests, UpdateNotice } from "../src/components/UpdateNotice";
import { flagsKey } from "../src/data/flags";
import { describe as describeError } from "../src/lib/appErrors";
import { updateNeeded } from "../src/lib/appVersion";

jest.setTimeout(60000);
const mockRpc = jest.fn();
let mockBuild: string | null = "431", mockItems: object[] = [], mockRec: object | null = null;
jest.mock("expo-application", () => ({ nativeApplicationVersion: "2.1.0", get nativeBuildVersion() { return mockBuild; } }));
jest.mock("../src/lib/supabase", () => ({ supabase: { rpc: (...a: unknown[]) => mockRpc(...a), auth: { getSession: async () => ({ data: { session: null } }) } } }));
jest.mock("../src/data/auth", () => ({ useAuth: () => ({ status: "signedIn", owner: "a" }) }));
jest.mock("../src/data/queue", () => ({ useQueue: () => ({ owner: "a", items: mockItems, sending: false }) }));
jest.mock("../src/lib/useGpsRecording", () => ({ useGpsRecording: () => ({ rec: mockRec }) }));

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } };
const os = Platform.OS;
const open = jest.spyOn(Linking, "openURL");
beforeEach(() => { Platform.OS = "android"; mockBuild = "431"; mockItems = []; mockRec = null; mockRpc.mockReset(); open.mockReset().mockResolvedValue(true); resetUpdateNoticeForTests(); });
afterAll(() => { Platform.OS = os; });

describe("the voluntary report", () => {
  const SECRET = "Impossible de lire « 10 km avec Marie », marie@example.test";
  const Broken = () => { throw new TypeError(SECRET); };
  const crash = () => {
    const quiet = jest.spyOn(console, "error").mockImplementation(() => {});
    render(<ErrorBoundary screen={() => "Compare"}><Broken /></ErrorBoundary>);
    quiet.mockRestore();
  };

  test("nothing leaves before the button; then four codes, and never the message", async () => {
    mockRpc.mockResolvedValue({ data: { counted: true }, error: null });
    crash();
    expect(mockRpc).not.toHaveBeenCalled();
    expect(screen.getByText(/Rien sur toi ni sur tes séances/)).toBeTruthy();
    await act(async () => { fireEvent.press(screen.getByTestId("crash-report")); });
    expect(mockRpc.mock.calls).toEqual([["titan_report_app_error_v1", { p_platform: "android", p_version: "2.1.0 (431)", p_screen: "Compare", p_code: "TypeError:Broken" }]]);
    expect(JSON.stringify(mockRpc.mock.calls)).not.toMatch(/Marie|marie|10 km/);
    expect(screen.getByText("Rapport envoyé. Merci.")).toBeTruthy();
    expect(screen.queryByTestId("crash-report")).toBeNull();
  });

  test("offline, or before the server has the counter: the e-mail is offered, and says what it shows", async () => {
    mockRpc.mockResolvedValue({ data: null, error: { code: "PGRST202", message: "Could not find the function" } });
    crash();
    await act(async () => { fireEvent.press(screen.getByTestId("crash-report")); });
    expect(screen.getByText("Le rapport n’est pas parti. Par e-mail, nous verrons ton adresse.")).toBeTruthy();
    expect(open).not.toHaveBeenCalled();
    await act(async () => { fireEvent.press(screen.getByTestId("crash-mail")); });
    const url = decodeURIComponent(String(open.mock.calls[0]![0]));
    expect(url).toContain("2.1.0 (431)\nCompare\nTypeError:Broken");
    expect(url).not.toMatch(/Marie/);
  });

  test("whatever the error carries, the codes keep the shape the server accepts", () => {
    const shape = { screen: /^[A-Z][A-Za-z]{0,39}$/, code: /^[A-Z][A-Za-z]{0,39}(:[A-Z][A-Za-z]{0,39})?$/, version: /^[0-9]{1,3}(\.[0-9]{1,3}){0,3} \([0-9]{1,9}\)$/ };
    for (const [error, name, stack] of [[null, undefined, null], ["texte", "écran", "at x"], [{ name: "a@b.c" }, "6f1c2a34-0000", "\n    in RCTView\n    in RecordTable (at Compare.tsx:12)"], [{ name: "X".repeat(60) }, "Tabs", undefined]] as const) {
      const r = describeError(error, name, stack);
      expect(r.screen).toMatch(shape.screen);
      expect(r.code).toMatch(shape.code);
      expect(r.version).toMatch(shape.version);
    }
    expect(describeError(new RangeError("x"), "Tabs", "\n    in RCTView\n    in RecordTable (at Compare.tsx:12)").code).toBe("RangeError:RecordTable");
  });
});

describe("a build the server no longer understands", () => {
  test("the highest open minimum counts; closed, unknown, unreadable or on an iPhone, nothing is asked", () => {
    expect(updateNeeded({ "min_android_version.432": true })).toBe(true);
    expect(updateNeeded({ "min_android_version.400": true, "min_android_version.500": true })).toBe(true);
    for (const flags of [undefined, {}, { "min_android_version.431": true }, { "min_android_version.500": false }, { min_android_version: true }, { "min_android_version.abc": true }]) expect(updateNeeded(flags as never)).toBe(false);
    for (const build of [null, "", "dev"]) { mockBuild = build; expect(updateNeeded({ "min_android_version.500": true })).toBe(false); }
    mockBuild = "431";
    Platform.OS = "ios";
    expect(updateNeeded({ "min_android_version.500": true })).toBe(false);
  });

  const Stack = createNativeStackNavigator<{ Tabs: undefined; SessionForm: undefined }>();
  async function start(route: "Tabs" | "SessionForm" = "Tabs", flags: Record<string, boolean> = { "min_android_version.500": true }) {
    const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity, retry: false } } });
    client.setQueryData(flagsKey("a"), { flags });
    const nav = { current: null as null | { navigate: (r: string) => void; goBack: () => void } };
    render(
      <QueryClientProvider client={client}>
        <SafeAreaProvider initialMetrics={metrics}>
          <NavigationContainer ref={(r) => { nav.current = r as never; }} initialState={{ routes: route === "Tabs" ? [{ name: "Tabs" }] : [{ name: "Tabs" }, { name: route }] }}>
            <UpdateNotice />
            <Stack.Navigator><Stack.Screen name="Tabs">{() => <Text>onglets</Text>}</Stack.Screen><Stack.Screen name="SessionForm">{() => <Text>formulaire</Text>}</Stack.Screen></Stack.Navigator>
          </NavigationContainer>
        </SafeAreaProvider>
      </QueryClientProvider>,
    );
    await act(async () => {});
    return nav;
  }

  test("the screen counts the waiting sessions, opens Play, and gives the application back until the next start", async () => {
    mockItems = [{}, {}];
    await start();
    expect(screen.getByText("Mets TITAN à jour")).toBeTruthy();
    expect(screen.getByTestId("update-waiting")).toHaveTextContent("2 séances attendent sur ce téléphone. Elles partiront après la mise à jour.");
    fireEvent.press(screen.getByTestId("update-open"));
    expect(open).toHaveBeenCalledWith("https://play.google.com/store/apps/details?id=fr.titanapp.app");
    await act(async () => { fireEvent.press(screen.getByTestId("update-later")); });
    expect(screen.queryByText("Mets TITAN à jour")).toBeNull();
    screen.unmount();
    await start();
    expect(screen.queryByText("Mets TITAN à jour")).toBeNull();
  });

  test("it never covers a form nor cuts an outing, and an up-to-date build sees nothing", async () => {
    const nav = await start("SessionForm");
    expect(screen.queryByText("Mets TITAN à jour")).toBeNull();
    await act(async () => { nav.current?.goBack(); });
    expect(screen.getByText("Mets TITAN à jour")).toBeTruthy();
    screen.unmount();
    mockRec = { owner: "a" };
    await start();
    expect(screen.queryByText("Mets TITAN à jour")).toBeNull();
    screen.unmount();
    mockRec = null;
    await start("Tabs", { "min_android_version.431": true });
    expect(screen.queryByText("Mets TITAN à jour")).toBeNull();
  });
});
