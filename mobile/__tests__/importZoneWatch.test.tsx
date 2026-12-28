/* Mission F27: a session read in Health Connect is counted on the day of the place where it happened. The source writes its offset, or nothing:
   the screen says which. A server without the migration 20270105310100 receives the call it has always known. Made-up records only. */
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { Fuseau } from "../src/core";
import { _setHealthConnectForTests, classify, createHealthConnect, type HcLib } from "../src/lib/healthConnect";
import { setLocaleForTests } from "../src/i18n";

const mockRpc = jest.fn();
let mockKnowsV2 = true;
jest.mock("../src/lib/supabase", () => ({ supabase: {
  auth: { getSession: async () => ({ data: { session: { user: { id: "owner-a", user_metadata: {} } } }, error: null }) },
  rpc: (name: string, p: unknown) => ({ setHeader: async () => {
    mockRpc(name, p);
    if (name === "titan_sources_v1") return { data: [{ source: "health_connect", granted: true }], error: null };
    if (name === "titan_import_activity_v2" && !mockKnowsV2) return { data: null, error: { code: "PGRST202", message: "Could not find the function" } };
    return { data: { status: "imported", log_id: "l1", granted: true }, error: null };
  } }),
} }));
jest.mock("../src/data/auth", () => ({ useOwner: () => "owner-a", useAuth: () => ({ owner: "owner-a" }) }));
jest.mock("../src/data/hooks", () => ({ invalidateAfterSession: jest.fn(), invalidateAfterSteps: jest.fn() }));
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), useNavigation: () => ({ navigate: jest.fn() }) }));
jest.mock("../src/lib/network", () => ({ useOnline: () => true }));

/* eslint-disable @typescript-eslint/no-require-imports */
const api = require("../src/data/api");
const { SafeAreaProvider } = require("react-native-safe-area-context");
const { ToastProvider } = require("../src/components/Toast");
const { QueryClient, QueryClientProvider } = require("@tanstack/react-query");
const { HealthConnectScreen } = require("../src/screens/settings/HealthConnectScreen");
const { RangeeMontre } = require("../src/screens/home/RangeeMontre");
/* eslint-enable @typescript-eslint/no-require-imports */

const AT = "2026-10-19T00:30:00.000Z";      // Sunday 18 October, 20:30 in Martinique; Monday 19, 02:30 in Paris
const run = (offset?: { id: string; totalSeconds: number } | null) => ({ startTime: AT, endTime: "2026-10-19T01:10:00.000Z", exerciseType: 56, metadata: { id: "hc-1" }, ...(offset === undefined ? {} : { startZoneOffset: offset }) });
const lib = (offset?: { id: string; totalSeconds: number } | null): HcLib => ({
  getSdkStatus: async () => 3, initialize: async () => true, requestPermission: async (p) => p, revokeAllPermissions: async () => undefined, openHealthConnectSettings: () => undefined,
  getGrantedPermissions: async () => [{ accessType: "read", recordType: "ExerciseSession" }], aggregateGroupByPeriod: async () => [], readRecords: async () => ({ records: [run(offset)] }),
});
const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } };
const show = (what: React.ReactElement) => render(<QueryClientProvider client={new QueryClient()}><SafeAreaProvider initialMetrics={metrics}><ToastProvider>{what}</ToastProvider></SafeAreaProvider></QueryClientProvider>);
const sent = () => mockRpc.mock.calls.filter(([name]) => String(name).startsWith("titan_import_activity"));
const seance = { externalId: "hc-1", sport: "running", startedAt: AT, minutes: 40 };

beforeAll(() => { jest.useFakeTimers({ now: new Date("2026-10-19T06:00:00Z"), doNotFake: ["nextTick", "setImmediate", "clearImmediate", "setTimeout", "clearTimeout", "setInterval", "clearInterval", "queueMicrotask", "requestAnimationFrame", "cancelAnimationFrame"] }); });
afterAll(() => jest.useRealTimers());
beforeEach(() => { mockRpc.mockClear(); mockKnowsV2 = true; api._resetRpcMissing(); setLocaleForTests("fr"); jest.spyOn(Fuseau, "appareil").mockReturnValue("Europe/Paris"); });

test("the offset the source wrote is kept; nothing is made up when it wrote none", () => {
  expect(classify(run({ id: "-04:00", totalSeconds: -14400 }))).toEqual({ candidate: { ...seance, title: null, offset: -240 } });
  for (const none of [undefined, null, { id: "?", totalSeconds: Number.NaN }]) expect(classify(run(none))).toEqual({ candidate: { ...seance, title: null } });
});

test("the import says the zone and where it comes from", async () => {
  await api.importActivity("owner-a", { ...seance, offset: -240 });
  await api.importActivity("owner-a", { ...seance, offset: 120 });
  await api.importActivity("owner-a", seance);
  await api.importActivity("owner-a", { ...seance, offset: 0 });
  expect(sent().map(([name, p]) => [name, p.p_zone])).toEqual([
    ["titan_import_activity_v2", { timezone: "Etc/GMT+4", zoneSource: "file", deviceZone: "Europe/Paris" }],
    ["titan_import_activity_v2", { timezone: "Europe/Paris", zoneSource: "file" }],
    ["titan_import_activity_v2", { timezone: "Europe/Paris", zoneSource: "device" }],
    // Many applications write UTC everywhere: zero alone proves nothing.
    ["titan_import_activity_v2", { timezone: "Europe/Paris", zoneSource: "device" }],
  ]);
});

test("a server without the migration receives the call it knows, and is not asked twice for the other", async () => {
  mockKnowsV2 = false;
  for (let i = 0; i < 2; i++) expect(await api.importActivity("owner-a", { ...seance, offset: -240 })).toEqual(expect.objectContaining({ status: "imported" }));
  expect(sent().map(([name]) => name)).toEqual(["titan_import_activity_v2", "titan_import_activity_v1", "titan_import_activity_v1"]);
  expect(sent()[1][1]).toEqual({ p_source: "health_connect", p_external_id: "hc-1", p_sport: "running", p_started_at: AT, p_duration_minutes: 40, p_distance_km: null });
});

test("Santé Connect shows the hour of the place, and says it when the zone is only supposed", async () => {
  _setHealthConnectForTests(createHealthConnect(lib({ id: "-04:00", totalSeconds: -14400 })));
  const a = show(<HealthConnectScreen />);
  fireEvent.press(await screen.findByTestId("hc-sessions"));
  expect(await screen.findByTestId("hc-row-hc-1")).toHaveTextContent(/dim\. 18 oct\..*20:30/);
  expect(screen.queryByText(/[Ff]useau/)).toBeNull();
  fireEvent.press(screen.getByTestId("hc-import-hc-1"));
  await waitFor(() => expect(sent()).toHaveLength(1));
  expect(sent()[0][1].p_zone.timezone).toBe("Etc/GMT+4");
  a.unmount();
  _setHealthConnectForTests(createHealthConnect(lib()));
  show(<HealthConnectScreen />);
  fireEvent.press(await screen.findByTestId("hc-sessions"));
  expect(await screen.findByTestId("hc-row-hc-1")).toHaveTextContent(/lun\. 19 oct\..*02:30.*Heure de Paris, supposée\./);
});

test("the row of the home screen names the day of the place", async () => {
  _setHealthConnectForTests(createHealthConnect(lib({ id: "-04:00", totalSeconds: -14400 })));
  show(<RangeeMontre logs={[]} />);
  expect(await screen.findByTestId("qg-health-detect")).toHaveTextContent(/hier/i);
  expect(screen.queryByText(/fuseau|suppos/i)).toBeNull();
  fireEvent.press(screen.getByRole("button", { name: /Ajouter/ }));
  await waitFor(() => expect(sent()).toHaveLength(1));
  expect(sent()[0][1].p_zone).toEqual({ timezone: "Etc/GMT+4", zoneSource: "file", deviceZone: "Europe/Paris" });
});

test("the row of the home screen says it when the zone is only supposed", async () => {
  _setHealthConnectForTests(createHealthConnect(lib()));
  show(<RangeeMontre logs={[]} />);
  expect(await screen.findByTestId("qg-health-detect")).toHaveTextContent(/, heure de Paris, supposée/);
});
