/* B2 (SIM-10, SIM-16): the session sheet on Android — a link to a session this phone does not hold, while the journal loads, when
   it cannot load, and once it is known to be absent; the archive wording says the session stays restorable. */
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { ToastProvider } from "../src/components/Toast";
import { logs } from "../test-fixtures/data";

const mockUpdate = jest.fn();
const mockRefetch = jest.fn();
const mockConfirmed = { ...logs[1], syncStatus: "confirmed", revision: 3 };
let mockState: Record<string, unknown> = {};
jest.mock("../src/data/hooks", () => ({
  ...jest.requireActual("../src/data/hooks"),
  useLogs: () => mockState,
  useUpdateSession: () => ({ mutateAsync: (...a: unknown[]) => mockUpdate(...a), isPending: false }),
}));
let mockOnline = true;
jest.mock("../src/lib/network", () => ({ ...jest.requireActual("../src/lib/network"), useOnline: () => mockOnline }));
jest.mock("../src/data/auth", () => ({ useOwner: () => "owner-a", useAuth: () => ({ owner: "owner-a" }) }));

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { SessionDetailScreen } = require("../src/screens/session/SessionDetailScreen");
const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } };
const nav = { navigate: jest.fn(), goBack: jest.fn(), replace: jest.fn(), setOptions: jest.fn() };

function show(id: string) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <SafeAreaProvider initialMetrics={metrics}>
        <ToastProvider>
          <SessionDetailScreen navigation={nav} route={{ key: "k", name: "SessionDetail", params: { id } }} />
        </ToastProvider>
      </SafeAreaProvider>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  jest.clearAllMocks();
});

test("while the journal is still loading, a linked session is not called « introuvable »", () => {
  mockState = { logs: [], archived: [], data: undefined, isError: false, refetch: mockRefetch };
  show("absent-id");
  expect(screen.queryByText("Séance introuvable")).toBeNull();
  expect(screen.getByLabelText("Chargement de la séance")).toBeTruthy();
});

test("when the journal cannot load, the sheet says so and retries once per tap", () => {
  mockState = { logs: [], archived: [], data: undefined, isError: true, error: new Error("Network request failed"), refetch: mockRefetch };
  show("absent-id");
  expect(screen.getByText("Séance indisponible pour l’instant")).toBeTruthy();
  fireEvent.press(screen.getByRole("button", { name: /Réessayer/ }));
  expect(mockRefetch).toHaveBeenCalledTimes(1);
});

test("a session known to be absent leads to the journal and to its archives", () => {
  mockState = { logs: [mockConfirmed], archived: [], data: [mockConfirmed], isError: false, refetch: mockRefetch };
  show("absent-id");
  expect(screen.getByText("Séance introuvable")).toBeTruthy();
  expect(screen.getByText(/reste dans les archives/)).toBeTruthy();
  fireEvent.press(screen.getByText("Voir mes séances"));
  expect(nav.navigate).toHaveBeenLastCalledWith("Tabs", { screen: "Progress", params: { tab: "sessions" } });
  fireEvent.press(screen.getByTestId("detail-missing-archives"));
  expect(nav.replace).toHaveBeenLastCalledWith("Journal", { archived: true });
});

test("archiving says the session stays restorable; an archived one offers « Restaurer »", async () => {
  mockState = { logs: [mockConfirmed], archived: [], data: [mockConfirmed], isError: false, refetch: mockRefetch };
  mockUpdate.mockResolvedValueOnce({ ...mockConfirmed, archived_at: "2026-11-04T10:00:00Z", revision: 4 });
  show(mockConfirmed.id);
  fireEvent.press(screen.getByTestId("detail-menu"));
  fireEvent.press(screen.getByRole("button", { name: "Archiver" }));
  await waitFor(() => expect(screen.getByText(/restaurable à tout moment/)).toBeTruthy());

  const archived = { ...mockConfirmed, archived_at: "2026-11-04T10:00:00Z", revision: 4 };
  mockState = { logs: [], archived: [archived], data: [archived], isError: false, refetch: mockRefetch };
  screen.unmount();
  show(archived.id);
  expect(screen.getByText("Archivée")).toBeTruthy();
  fireEvent.press(screen.getByTestId("detail-menu"));
  expect(screen.getByRole("button", { name: "Restaurer" })).toBeTruthy();
});

test("E4.1 (R-21): offline, the sheet says the session cannot be checked offline, as the website does", () => {
  mockOnline = false;
  try {
    mockState = { logs: [], archived: [], data: undefined, isError: true, error: new Error("Network request failed"), refetch: mockRefetch };
    show("absent-id");
    expect(screen.getByText("Séance impossible à vérifier hors ligne")).toBeTruthy();
    expect(screen.queryByText("Séance indisponible pour l’instant")).toBeNull();
  } finally { mockOnline = true; }
});
