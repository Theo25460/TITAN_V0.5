/* AUD-27: Health Connect sessions of the last 48 hours missing from the journal are offered on the Accueil, in one row, without asking any permission. */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render as renderNode, screen, waitFor } from "@testing-library/react-native";
import type { ReactElement } from "react";
import { newHealthSessions, RangeeMontre } from "../src/screens/home/RangeeMontre";
import type { TrainingLog } from "../src/core/types";
import { _setHealthConnectForTests, createHealthConnect, type SessionCandidate } from "../src/lib/healthConnect";

const mockNavigate = jest.fn();
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), useNavigation: () => ({ navigate: mockNavigate }) }));
let mockOwner = "u1";
jest.mock("../src/data/auth", () => ({ useOwner: () => mockOwner, useAuth: () => ({ owner: mockOwner }) }));
const mockInvalidate = jest.fn();
jest.mock("../src/data/hooks", () => ({ invalidateAfterSession: (...a: unknown[]) => mockInvalidate(...a) }));
const mockToast = jest.fn();
jest.mock("../src/components/Toast", () => ({ useToast: () => mockToast }));
const mockImport = jest.fn();
const mockSources = jest.fn(async () => [{ source: "health_connect", granted: true }]);
jest.mock("../src/data/api", () => ({ sourcesStatus: () => mockSources(), importActivity: (...a: unknown[]) => mockImport(...a) }));
const client = new QueryClient();
const render = (node: ReactElement) => renderNode(node, { wrapper: ({ children }) => <QueryClientProvider client={client}>{children}</QueryClientProvider> });
const found = (list: SessionCandidate[]) => _setHealthConnectForTests({ ...createHealthConnect(null), availability: async () => "ready" as const, granted: async () => ({ steps: false, exercise: true }), readSessions: async () => list } as never);
beforeEach(() => { mockOwner = "u1"; [mockNavigate, mockInvalidate, mockToast, mockImport].forEach((f) => f.mockReset()); });
afterEach(() => _setHealthConnectForTests(null));

const now = Date.now();
const iso = (msAgo: number) => new Date(now - msAgo).toISOString();
const run: SessionCandidate = { externalId: "hc-1", sport: "running", startedAt: iso(3 * 3600_000), minutes: 32, title: null };
const old: SessionCandidate = { externalId: "hc-2", sport: "cycling", startedAt: iso(72 * 3600_000), minutes: 60, title: null };
const logged: SessionCandidate = { externalId: "hc-3", sport: "yoga", startedAt: iso(5 * 3600_000), minutes: 20, title: null };
const logs = [{ id: "l1", sport: "yoga", date: iso(5 * 3600_000 - 10 * 60_000) }] as TrainingLog[];

test("keeps only recent sessions the journal does not hold", () => {
  expect(newHealthSessions([run, old, logged], logs, now).map((c) => c.externalId)).toEqual(["hc-1"]);
});

test("the row appears only with the permission already granted", async () => {
  const fake = { ...createHealthConnect(null), availability: async () => "ready" as const, granted: async () => ({ steps: false, exercise: true }), readSessions: async () => [run] };
  _setHealthConnectForTests(fake as never);
  render(<RangeeMontre logs={[]} />);
  expect((await screen.findByTestId("qg-health-detect")).props.accessibilityLabel.replace(/\s/g, " ")).toMatch(/^Course à pied, 32 min, .+, Trouvée sur ton téléphone\. Ajoute-la\.$/);
  _setHealthConnectForTests({ ...fake, granted: async () => ({ steps: false, exercise: false }) } as never);
  const second = render(<RangeeMontre logs={[]} />);
  await new Promise((r) => setTimeout(r, 20));
  expect(second.queryByTestId("qg-health-detect")).toBeNull();
  _setHealthConnectForTests(null);
});

test("Lot C: the Android permission alone is not TITAN's consent — after « Arrêter » nothing is read", async () => {
  const reads = jest.fn(async () => [run]);
  _setHealthConnectForTests({ ...createHealthConnect(null), availability: async () => "ready" as const, granted: async () => ({ steps: false, exercise: true }), readSessions: reads } as never);
  mockSources.mockResolvedValueOnce([{ source: "health_connect", granted: false }]);
  const view = render(<RangeeMontre logs={[]} />);
  await new Promise((r) => setTimeout(r, 20));
  expect(view.queryByTestId("qg-health-detect")).toBeNull();
  expect(reads).not.toHaveBeenCalled();
  _setHealthConnectForTests(null);
});

test("Lot C: a treadmill session already typed as a run is not offered again", () => {
  const treadmill: SessionCandidate = { externalId: "hc-9", sport: "treadmill", startedAt: iso(2 * 3600_000), minutes: 40, title: null };
  const typed = [{ id: "t", sport: "running", unit: "km", val: 7, date: iso(2 * 3600_000 - 5 * 60_000), details: { duration: 40 } }] as unknown as TrainingLog[];
  expect(newHealthSessions([treadmill], typed, now)).toEqual([]);
});

/* R9 — « Ajouter » records the session in one gesture, with its distance. */
const withKm: SessionCandidate = { ...run, km: 6.42 };
const ride: SessionCandidate = { externalId: "hc-4", sport: "cycling", startedAt: iso(20 * 3600_000), minutes: 60, title: null };

test("R9: one tap adds the session with its distance, says it, and offers the next one", async () => {
  found([withKm, ride]);
  mockImport.mockResolvedValue({ status: "imported", log_id: "l1" });
  render(<RangeeMontre logs={[]} />);
  expect((await screen.findByTestId("qg-health-detect")).props.accessibilityLabel.replace(/\s/g, " ")).toMatch(/^Course à pied, 32 min, 6,4 km, /);
  expect(screen.getByText("1 autre séance sur ton téléphone")).toBeTruthy();
  await act(async () => { fireEvent.press(screen.getByTestId("qg-health-add")); });
  expect(mockImport).toHaveBeenCalledTimes(1);
  expect(mockImport).toHaveBeenCalledWith("u1", { externalId: "hc-1", sport: "running", startedAt: run.startedAt, minutes: 32, km: 6.42 }, expect.any(Function));
  expect(mockInvalidate).toHaveBeenCalledWith(client, "u1");
  expect(mockToast).toHaveBeenCalledWith(expect.objectContaining({ kind: "ok", title: "Séance ajoutée à ton carnet" }));
  expect(screen.getByTestId("qg-health-detect").props.accessibilityLabel).toMatch(/^Vélo/);
  expect(screen.queryByTestId("qg-health-more")).toBeNull();
  expect(mockNavigate).not.toHaveBeenCalled();
});

test("R9: a session the server already holds is said, never added twice; without a distance none is sent", async () => {
  found([ride]);
  mockImport.mockResolvedValue({ status: "linked", log_id: "l1" });
  render(<RangeeMontre logs={[]} />);
  const add = await screen.findByTestId("qg-health-add");
  await act(async () => { fireEvent.press(add); });
  expect(mockImport.mock.calls[0][1]).toEqual({ externalId: "hc-4", sport: "cycling", startedAt: ride.startedAt, minutes: 60 });
  expect(mockToast).toHaveBeenCalledWith(expect.objectContaining({ title: "Déjà dans ton carnet, comptée une seule fois" }));
  expect(screen.queryByTestId("qg-health-detect")).toBeNull();
});

test("R9: a refusal keeps the session on screen and says so; the button works again", async () => {
  found([run]);
  mockImport.mockRejectedValueOnce(new Error("Network request failed")).mockResolvedValueOnce({ status: "imported" });
  render(<RangeeMontre logs={[]} />);
  const add = await screen.findByTestId("qg-health-add");
  await act(async () => { fireEvent.press(add); });
  expect(mockToast).toHaveBeenCalledWith(expect.objectContaining({ kind: "err", title: "Séance non ajoutée" }));
  await waitFor(() => expect(screen.getByTestId("qg-health-add")).toBeEnabled());
  await act(async () => { fireEvent.press(screen.getByTestId("qg-health-add")); });
  expect(screen.queryByTestId("qg-health-detect")).toBeNull();
});

test("R9: an answer that comes after an account change says nothing on the other account", async () => {
  found([run]);
  let release: (v: { status: string }) => void = () => undefined;
  mockImport.mockImplementation(() => new Promise((ok) => { release = ok; }));
  const view = render(<RangeeMontre logs={[]} />);
  fireEvent.press(await screen.findByTestId("qg-health-add"));
  mockOwner = "u2";
  view.rerender(<RangeeMontre logs={[]} />);
  await act(async () => { release({ status: "imported" }); });
  expect(mockToast).not.toHaveBeenCalled();
});

test("R9: the same outing already read from its GPX file is not offered again", () => {
  const gpx = [{ id: "g", sport: "trail", unit: "km", val: 6.4, date: iso(3 * 3600_000 - 60_000), details: { duration: 31, hasGpx: true } }] as unknown as TrainingLog[];
  expect(newHealthSessions([withKm], gpx, now)).toEqual([]);
});
