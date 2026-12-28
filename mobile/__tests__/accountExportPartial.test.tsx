import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

// E4.1 — E2A-DATA-04 (E2, P2): the CSV export shares the rows already on the phone; with a partial journal it said nothing and
// a first page of 500 rows could be shared as if it were everything. The row now says what is here, and the export asks first.
const mockAlert = jest.fn();
const mockShare = jest.fn(async () => undefined);
const mockLogs = { logs: [] as unknown[], archived: [] as unknown[], coverage: null as null | { complete: boolean; count: number; total: number | null } };
jest.mock("@react-navigation/native", () => ({ useNavigation: () => ({ navigate: jest.fn() }) }));
jest.mock("../src/components/Dialog", () => ({ Alert: { alert: (...a: unknown[]) => mockAlert(...a) } }));
jest.mock("../src/components/Toast", () => ({ useToast: () => jest.fn() }));
jest.mock("../src/data/auth", () => ({ useAuth: () => ({ owner: "o1", email: "a@titan.test", updatePassword: jest.fn() }) }));
jest.mock("../src/lib/network", () => ({ useOnline: () => true }));
// F21: the row « Mon carnet » waits for its flag, closed here.
jest.mock("../src/data/flags", () => ({ useServerFlag: () => false }));
jest.mock("../src/lib/exportFile", () => ({ ...jest.requireActual("../src/lib/exportFile"), shareTextFile: (...a: unknown[]) => mockShare(...(a as [])) }));
jest.mock("../src/data/hooks", () => ({
  useLogs: () => mockLogs,
  useProfile: () => ({ data: { username: "Léa" } }),
  useSavePrefs: () => ({ mutateAsync: jest.fn(), isPending: false }),
}));
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { DataExportScreen } = require("../src/screens/settings/DataExportScreen");

const metrics = { frame: { x: 0, y: 0, width: 360, height: 740 }, insets: { top: 24, bottom: 16, left: 0, right: 0 } };
const log = (i: number) => ({ id: `l${i}`, user_id: "o1", sport: "running", category: "training", val: 5, unit: "km", date: `2026-11-${String(i + 1).padStart(2, "0")}T08:00:00Z`, details: {} });

beforeEach(() => { mockAlert.mockReset(); mockShare.mockClear(); mockLogs.logs = [log(1), log(2), log(3)]; mockLogs.archived = []; });

test("a complete journal exports at once, as before", async () => {
  mockLogs.coverage = { complete: true, count: 3, total: 3 };
  render(<SafeAreaProvider initialMetrics={metrics}><DataExportScreen /></SafeAreaProvider>);
  expect(screen.getByText(/3 séances : journal et archives/)).toBeTruthy();
  await act(async () => { fireEvent.press(screen.getByTestId("account-export-csv")); });
  expect(mockAlert).not.toHaveBeenCalled();
  expect(mockShare).toHaveBeenCalledTimes(1);
});

test("a partial journal says how much is here and asks before sharing a partial copy", async () => {
  mockLogs.coverage = { complete: false, count: 3, total: 1200 };
  render(<SafeAreaProvider initialMetrics={metrics}><DataExportScreen /></SafeAreaProvider>);
  expect(screen.getByText("3 séances sur 1200 sur ce téléphone : le journal complet n’est pas encore chargé")).toBeTruthy();
  fireEvent.press(screen.getByTestId("account-export-csv"));
  expect(mockShare).not.toHaveBeenCalled();
  const [title, , buttons] = mockAlert.mock.calls[0] as [string, string, { text: string; onPress?: () => void }[]];
  expect(title).toBe("Le journal n’est pas complet ici");
  expect(buttons.map((b) => b.text)).toEqual(["Attendre", "Exporter la copie partielle"]);
  await act(async () => { buttons[1].onPress!(); await Promise.resolve(); });
  expect(mockShare).toHaveBeenCalledTimes(1);
});

test("a partial journal of unknown size still says that the rest is missing", () => {
  mockLogs.coverage = { complete: false, count: 3, total: null };
  render(<SafeAreaProvider initialMetrics={metrics}><DataExportScreen /></SafeAreaProvider>);
  expect(screen.getByText("3 séances sur ce téléphone : la suite du journal n’est pas encore chargée")).toBeTruthy();
});
