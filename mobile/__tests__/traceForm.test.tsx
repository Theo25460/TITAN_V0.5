/* N3 : « Garder le tracé » dans le formulaire du téléphone. Fermé, rien ne change ; ouvert, la personne choisit, et rien n'est gardé sans elle. */
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as drafts from "../src/data/drafts";
import type { SessionDraft } from "../src/core/session";
import { openTraces } from "../src/data/traces";
import { heldTrace } from "../src/lib/fileTrace";
import { pendingRoutes, _resetForTests } from "../src/lib/routeSync";

jest.setTimeout(60000);
const mockRecord = jest.fn(async (_d: unknown) => ({ details: { client_event_id: "event-1" } }));
jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: null } }) } } }));
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), usePreventRemove: jest.fn() }));
jest.mock("../src/data/auth", () => ({ useOwner: () => "owner-a", useAuth: () => ({ owner: "owner-a", status: "signedIn" }) }));
jest.mock("../src/data/hooks", () => ({
  useLogs: () => ({ logs: [], active: [], confirmed: [] }), usePrefs: () => ({ routines: [] }), useProfile: () => ({ data: null }),
  useRecordSession: () => ({ mutateAsync: (d: unknown) => mockRecord(d), isPending: false }),
}));
jest.mock("../src/data/queue", () => ({ useQueue: () => ({ owner: "owner-a", items: [] }) }));
jest.mock("../src/lib/haptics", () => ({ haptic: jest.fn() }));

/* eslint-disable @typescript-eslint/no-require-imports */
const { SafeAreaProvider } = require("react-native-safe-area-context");
const { ToastProvider } = require("../src/components/Toast");
const { DialogHost } = require("../src/components/Dialog");
const files = require("expo-file-system/legacy");
files.cacheDirectory = "file:///cache/";
const { SessionFormScreen } = require("../src/screens/session/SessionFormScreen");
const { healthAgreed } = require("../test-fixtures/accords");
const picker = require("expo-document-picker");
const M = require("../../tests/fixtures/fichiers-montre.cjs");
/* eslint-enable @typescript-eslint/no-require-imports */

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } };
const nav = { navigate: jest.fn(), goBack: jest.fn(), replace: jest.fn(), setOptions: jest.fn(), setParams: jest.fn(), dispatch: jest.fn() };
const tree = (params: object) => <SafeAreaProvider initialMetrics={metrics}><ToastProvider><SessionFormScreen navigation={nav} route={{ key: "k", name: "SessionForm", params }} /><DialogHost /></ToastProvider></SafeAreaProvider>;
const spies: jest.SpyInstance[] = [];
const pickFile = (name: string, content: Uint8Array) => {
  const bytes = Buffer.from(content);
  spies.push(
    jest.spyOn(picker, "getDocumentAsync").mockResolvedValue({ canceled: false, assets: [{ uri: `file:///cache/DocumentPicker/${name}`, name, size: bytes.length }] }),
    jest.spyOn(files, "readAsStringAsync").mockImplementation(async (_uri: unknown, o?: unknown) => {
      const { encoding, position = 0, length = bytes.length } = (o ?? {}) as { encoding?: string; position?: number; length?: number };
      return encoding === "base64" ? bytes.subarray(position, position + length).toString("base64") : bytes.toString("utf8");
    }),
    jest.spyOn(files, "deleteAsync").mockResolvedValue(undefined),
  );
};
const importing = async (sport = "running", content: Uint8Array = M.course()) => { pickFile("sortie.fit", content); const view = render(tree({ sport, importGpx: true })); return view; };
const keep = () => screen.getByTestId("keep-trace");
const press = async (id: string) => { await act(async () => { fireEvent.press(screen.getByTestId(id)); }); };
const submitted = () => mockRecord.mock.calls[0]![0] as SessionDraft;

beforeEach(async () => { Object.values(nav).forEach((f) => f.mockClear()); mockRecord.mockClear(); _resetForTests(); await AsyncStorage.clear(); await drafts.loadDrafts("owner-a"); openTraces(true); healthAgreed("owner-a"); });
afterEach(async () => { spies.splice(0).forEach((s) => s.mockRestore()); await drafts.discardDraft("owner-a"); openTraces(false); });

test("drapeau fermé : la question n'est pas posée et rien n'est gardé", async () => {
  openTraces(false);
  await importing();
  await screen.findByTestId("gpx-preview");
  expect(screen.queryByTestId("keep-trace")).toBeNull();
  await press("session-save");
  await waitFor(() => expect(mockRecord).toHaveBeenCalled());
  expect(submitted().gpsRouteId).toBeUndefined();
  expect(await pendingRoutes("owner-a")).toEqual([]);
});

test("sans le demander, le tracé n'est écrit nulle part", async () => {
  await importing();
  await screen.findByTestId("gpx-preview");
  expect(keep().props.accessibilityState).toMatchObject({ checked: false });
  expect((await AsyncStorage.getAllKeys()).filter((k) => k.includes("trace"))).toEqual([]);
  await press("session-save");
  await waitFor(() => expect(mockRecord).toHaveBeenCalled());
  expect(await pendingRoutes("owner-a")).toEqual([]);
});

test("gardé : il rejoint la file avant la séance, qui porte son nom ; le brouillon et sa copie s'effacent", async () => {
  await importing();
  await screen.findByTestId("gpx-preview");
  await press("keep-trace");
  expect(keep().props.accessibilityState).toMatchObject({ checked: true });
  await waitFor(async () => expect((await heldTrace("owner-a"))?.hr).toHaveLength(1201));
  await press("session-save");
  await waitFor(() => expect(nav.replace).toHaveBeenCalledWith("SessionResult", expect.anything()));
  const [route] = await pendingRoutes("owner-a");
  expect(route).toMatchObject({ clientRouteId: submitted().gpsRouteId, sport: "running", distanceM: 3600, durationS: 1200, startedAt: new Date(M.T0).toISOString() });
  expect(route!.track).toMatchObject({ v: 2 });
  expect(route!.track.segs.flat()).toHaveLength(1201);
  expect(await heldTrace("owner-a")).toBeNull();
});

test("un brouillon repris garde son choix ; ne plus le garder, ou retirer le fichier, l'efface du téléphone", async () => {
  const view = await importing();
  await screen.findByTestId("gpx-preview");
  await press("keep-trace");
  await waitFor(async () => expect(await heldTrace("owner-a")).not.toBeNull());
  view.unmount();
  await drafts.loadDrafts("owner-a");
  render(tree({ sport: "running" }));
  await waitFor(() => expect(keep().props.accessibilityState).toMatchObject({ checked: true }));
  await press("keep-trace");
  await waitFor(async () => expect(await heldTrace("owner-a")).toBeNull());
  await press("keep-trace");
  await waitFor(async () => expect(await heldTrace("owner-a")).not.toBeNull());
  await act(async () => { fireEvent.press(screen.getByText("Repartir en saisie manuelle")); });
  await waitFor(async () => expect(await heldTrace("owner-a")).toBeNull());
  expect(screen.queryByTestId("keep-trace")).toBeNull();
});

test("un fichier sans position ne pose pas la question ; le fichier d'un autre sport la garde dans son formulaire", async () => {
  const view = await importing("treadmill", M.tapis());
  await screen.findByTestId("gpx-preview");
  expect(screen.queryByTestId("keep-trace")).toBeNull();
  view.unmount();
  spies.splice(0).forEach((s) => s.mockRestore());
  await drafts.discardDraft("owner-a");
  const other = await importing("cycling");
  await waitFor(() => expect(nav.replace).toHaveBeenCalledWith("SessionForm", { sport: "running" }));
  other.unmount();
  render(tree({ sport: "running" }));
  await screen.findByTestId("gpx-preview");
  expect(keep().props.accessibilityState).toMatchObject({ checked: false });
});

test("la file pleine ne bloque pas la séance : elle s'enregistre et le téléphone dit que le tracé n'est pas gardé", async () => {
  await importing();
  await screen.findByTestId("gpx-preview");
  await press("keep-trace");
  await waitFor(async () => expect(await heldTrace("owner-a")).not.toBeNull());
  await AsyncStorage.setItem("titan.routes-outbox.v1:owner-a", JSON.stringify(Array.from({ length: 20 }, (_, i) => ({ clientRouteId: `r-${i}`, track: { v: 1, t0: 0, segs: [] }, attempts: 0 }))));
  await press("session-save");
  await waitFor(() => expect(nav.replace).toHaveBeenCalledWith("SessionResult", expect.anything()));
  expect(submitted().gpsRouteId).toBeUndefined();
  expect(await screen.findByText("Le tracé n’a pas pu être gardé.")).toBeTruthy();
});
