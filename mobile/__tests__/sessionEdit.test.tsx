import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { SessionEditScreen } from "../src/screens/session/SessionEditScreen";
import type { TrainingLog } from "../src/core/types";
import { declaredTeen, healthAgreed, undeclared } from "../test-fixtures/accords";
const mockAsk = jest.fn();
jest.mock("../src/lib/askHealth", () => ({ askHealth: () => mockAsk() }));
jest.mock("react-native-safe-area-context", () => ({ ...jest.requireActual("react-native-safe-area-context"), useSafeAreaInsets: () => ({ top: 0, left: 0, right: 0, bottom: 0 }) }));
let mockOwner = "owner-a";
let mockOnline = true;
const mockSave = jest.fn();
const mockToast = jest.fn();
let mockLog: TrainingLog;
jest.mock("../src/data/auth", () => ({ useOwner: () => mockOwner }));
jest.mock("../src/data/hooks", () => ({ useLogs: () => ({ logs: [mockLog], archived: [] }), useProfile: () => ({ data: { is_elite: true } }), useUpdateSession: () => ({ mutateAsync: mockSave, isPending: false }) }));
jest.mock("../src/lib/network", () => ({ useOnline: () => mockOnline }));
jest.mock("../src/components/Toast", () => ({ useToast: () => mockToast }));
jest.mock("../src/components/Screen", () => ({ Screen: ({ children, footer }: any) => <>{children}{footer}</> }));
const navigation = { goBack: jest.fn() };
const props = { navigation, route: { params: { id: "hold-log" } } } as any;
beforeEach(() => {
  jest.clearAllMocks();
  mockOwner = "owner-a";
  mockOnline = true;
  mockSave.mockResolvedValue({});
  mockLog = { id: "hold-log", user_id: "owner-a", sport: "bodyweight", val: 0.75, unit: "min", xp: 100, date: "2026-10-21T12:00:00Z", revision: 1, syncStatus: "confirmed", details: { exercises: [{ name: "Gainage", variant: "", kind: "hold", setRows: [{ weight: 0, seconds: 45, rir: null }] }] } };
});
test("edit timed set keeps kind and seconds in the actual correction patch", async () => {
  render(<SessionEditScreen {...props} />);
  expect(screen.getByLabelText("Secondes de la série 1").props.value).toBe("45");
  fireEvent.changeText(screen.getByLabelText("Secondes de la série 1"), "60");
  fireEvent.press(screen.getByText("Enregistrer la correction"));
  await waitFor(() => expect(mockSave).toHaveBeenCalledWith({ log: mockLog, patch: { exercises: [{ name: "Gainage", variant: "", kind: "hold", setRows: [{ weight: 0, seconds: 60, rir: null }] }] } }));
});
test("clearing a catalog value sends null through the correction RPC", async () => {
  mockLog = { ...mockLog, sport: "cycling", val: 20, unit: "km", details: { extras: { cadence: 80 } } };
  render(<SessionEditScreen {...props} />);
  fireEvent.changeText(screen.getByTestId("metric-cadence"), "");
  fireEvent.press(screen.getByText("Enregistrer la correction"));
  await waitFor(() => expect(mockSave).toHaveBeenCalledWith({ log: mockLog, patch: { extras: { cadence: null } } }));
});
test("13 or 14: a heart rate already noted is seen and erased, never offered; no age: one line gives the field back (R7)", async () => {
  declaredTeen("owner-a");
  mockLog = { ...mockLog, sport: "cycling", val: 20, unit: "km", details: { extras: { avg_hr: 148 } } };
  const { unmount } = render(<SessionEditScreen {...props} />);
  expect(screen.getByTestId("metric-avg_hr").props.value).toBe("148");
  fireEvent.changeText(screen.getByTestId("metric-avg_hr"), "");
  fireEvent.press(screen.getByText("Enregistrer la correction"));
  await waitFor(() => expect(mockSave).toHaveBeenCalledWith({ log: mockLog, patch: { extras: { avg_hr: null } } }));
  expect(mockAsk).not.toHaveBeenCalled();
  unmount();
  mockLog = { ...mockLog, details: { extras: {} } };
  const again = render(<SessionEditScreen {...props} />);
  fireEvent.press(screen.getByTestId("metrics-more"));
  expect(screen.queryByTestId("add-avg_hr")).toBeNull();
  expect(screen.queryByTestId("add-health")).toBeNull();
  again.unmount();
  undeclared("owner-a");
  render(<SessionEditScreen {...props} />);
  fireEvent.press(screen.getByTestId("metrics-more"));
  expect(screen.queryByTestId("add-avg_hr")).toBeNull();
  mockAsk.mockImplementationOnce(async () => { healthAgreed("owner-a"); return true; });
  await act(async () => { fireEvent.press(screen.getByTestId("add-health")); });
  expect(screen.getByTestId("metric-avg_hr")).toBeTruthy();
});
test("audit: a correction is checked like the website's (shared bounds on the final distance and duration) before it is sent", async () => {
  mockLog = { ...mockLog, sport: "running", val: 42.2, unit: "km", details: { duration: 180, val2: 180 } };
  render(<SessionEditScreen {...props} />);
  // A marathon corrected to one minute: the speed is implausible, nothing is sent.
  fireEvent.changeText(screen.getByLabelText("Durée, heures"), "");
  fireEvent.changeText(screen.getByLabelText("Durée, minutes"), "1");
  fireEvent.press(screen.getByText("Enregistrer la correction"));
  expect(await screen.findByText(/vitesse moyenne semble irréaliste/)).toBeTruthy();
  // The kept duration counts too: a distance corrected beyond the cap is refused with the duration untouched.
  fireEvent.changeText(screen.getByLabelText("Durée, heures"), "3");
  fireEvent.changeText(screen.getByLabelText("Durée, minutes"), "0");
  fireEvent.changeText(screen.getByLabelText("Distance (km)"), "1200");
  fireEvent.press(screen.getByText("Enregistrer la correction"));
  expect(await screen.findByText(/limitée à 1000 km/)).toBeTruthy();
  expect(mockSave).not.toHaveBeenCalled();
  fireEvent.changeText(screen.getByLabelText("Distance (km)"), "42,4");
  fireEvent.press(screen.getByText("Enregistrer la correction"));
  await waitFor(() => expect(mockSave).toHaveBeenCalledWith({ log: mockLog, patch: { val: 42.4 } }));
});
test("audit: a server refusal of a correction asks to correct the values, not to delete the session", async () => {
  mockSave.mockRejectedValue({ code: "23514", message: "TRAINING_REJECTED" });
  render(<SessionEditScreen {...props} />);
  fireEvent.changeText(screen.getByLabelText("Secondes de la série 1"), "60");
  fireEvent.press(screen.getByText("Enregistrer la correction"));
  expect(await screen.findByText(/Corrige-la, puis réessaie/)).toBeTruthy();
  expect(screen.queryByText(/Supprime-la/)).toBeNull();
});
test("F6: a measure the server does not know yet is named, nothing is lost and the screen stays open", async () => {
  mockSave.mockRejectedValueOnce({ code: "P0001", message: "EXTRAS_INVALID" });
  mockLog = { ...mockLog, sport: "football", val: 90, unit: "min", details: { duration: 90, extras: { match_result: "Victoire" } } };
  render(<SessionEditScreen {...props} />);
  fireEvent.press(screen.getByText("Nul"));
  fireEvent.press(screen.getByText("Enregistrer la correction"));
  expect(await screen.findByText("Ne se corrige pas encore : résultat du match. Remets sa valeur d’avant.")).toBeTruthy();
  expect(mockSave).toHaveBeenCalledWith({ log: mockLog, patch: { extras: { match_result: "Nul" } } });
  expect(navigation.goBack).not.toHaveBeenCalled();
});
test("F6: the seconds of a rower are corrected; a duration left alone keeps its exact value", async () => {
  mockLog = { ...mockLog, sport: "rowing_machine", val: 8, unit: "min", details: { duration: 8, val2: 8, extras: { distance_m: 2000 } } };
  render(<SessionEditScreen {...props} />);
  expect(screen.getByLabelText("Durée, minutes").props.value).toBe("8");
  fireEvent.changeText(screen.getByLabelText("Durée, secondes"), "12");
  fireEvent.press(screen.getByText("Enregistrer la correction"));
  await waitFor(() => expect(mockSave).toHaveBeenCalledWith({ log: mockLog, patch: { val: 8.2 } }));
});
test("F6: a corrected score takes its result along; the choice of the person stays", async () => {
  mockLog = { ...mockLog, sport: "football", val: 90, unit: "min", details: { duration: 90, extras: { score_for: 2, score_against: 1, match_result: "Victoire" } } };
  render(<SessionEditScreen {...props} />);
  expect(screen.getAllByText("buts")).toHaveLength(2);
  fireEvent.changeText(screen.getByTestId("metric-score_against"), "3");
  fireEvent.press(screen.getByText("Enregistrer la correction"));
  await waitFor(() => expect(mockSave).toHaveBeenCalledWith({ log: mockLog, patch: { extras: { score_against: 3, match_result: "Defaite" } } }));
});
test("F6: without the migration, a corrected score still goes through when the server does not know the result it gives", async () => {
  mockLog = { ...mockLog, sport: "football", val: 90, unit: "min", details: { duration: 90, extras: { score_for: 2, score_against: 2 } } };
  mockSave.mockRejectedValueOnce({ code: "23514", message: "EXTRAS_INVALID" });
  render(<SessionEditScreen {...props} />);
  fireEvent.changeText(screen.getByTestId("metric-score_against"), "1");
  fireEvent.press(screen.getByText("Enregistrer la correction"));
  await waitFor(() => expect(navigation.goBack).toHaveBeenCalled());
  expect(mockSave.mock.calls.map((c) => c[0].patch)).toEqual([{ extras: { score_against: 1, match_result: "Victoire" } }, { extras: { score_against: 1 } }]);
  expect(screen.queryByText(/Ne se corrige pas encore/)).toBeNull();
});
describe("N2: a session of several sports", () => {
  const serie = (weight: number) => ({ weight, reps: 6, rir: null });
  beforeEach(() => {
    mockLog = { ...mockLog, sport: "running", val: 75, unit: "min", details: {
      duration: 75, unitOverride: "min", extras: { distance_unknown: true }, exercises: [{ name: "Squat", variant: "", kind: "weighted", setRows: [serie(80)] }],
      structure: { v: 1, parts: [{ sport: "running", done: { min: 45, km: 8 } }, { sport: "muscu_gym", done: { min: 30 }, blocks: [{ name: "Squat", kind: "weighted", sets: [{ done: { reps: 6, kg: 80 } }] }] }] },
    } };
  });
  test("a corrected set changes neither its minutes nor its unit", async () => {
    render(<SessionEditScreen {...props} />);
    fireEvent.changeText(screen.getByTestId("exercise-0-set-0-weight"), "85");
    fireEvent.press(screen.getByText("Enregistrer la correction"));
    await waitFor(() => expect(mockSave).toHaveBeenCalledTimes(1));
    expect(Object.keys(mockSave.mock.calls[0]![0].patch)).toEqual(["exercises"]);
    expect(mockSave.mock.calls[0]![0].patch.exercises).toMatchObject([{ name: "Squat", setRows: [{ weight: 85, reps: 6 }] }]);
  });
  test("its duration is corrected although it has exercises", async () => {
    render(<SessionEditScreen {...props} />);
    expect(screen.getByLabelText("Durée (minutes)").props.value).toBe("75");
    fireEvent.changeText(screen.getByLabelText("Durée (minutes)"), "70");
    fireEvent.press(screen.getByText("Enregistrer la correction"));
    await waitFor(() => expect(mockSave).toHaveBeenCalledWith({ log: mockLog, patch: { val: 70 } }));
  });
});
test("offline correction stays blocked", () => {
  mockOnline = false;
  render(<SessionEditScreen {...props} />);
  fireEvent.changeText(screen.getByLabelText("Secondes de la série 1"), "60");
  fireEvent.press(screen.getByText("Enregistrer la correction"));
  expect(mockSave).not.toHaveBeenCalled();
});
test("late correction after account change produces no success in the new account", async () => {
  let finish!: () => void;
  mockSave.mockImplementation(() => new Promise<void>((resolve) => { finish = resolve; }));
  const view = render(<SessionEditScreen {...props} />);
  fireEvent.changeText(screen.getByLabelText("Secondes de la série 1"), "60");
  fireEvent.press(screen.getByText("Enregistrer la correction"));
  mockOwner = "owner-b";
  view.rerender(<SessionEditScreen {...props} />);
  await act(async () => finish());
  expect(mockToast).not.toHaveBeenCalled();
  expect(navigation.goBack).not.toHaveBeenCalled();
});
test("R4: a corrected duration says what counts now, and that the XP does not move", async () => {
  mockLog = { ...mockLog, sport: "hiking", val: 12, unit: "km", details: { duration: 180, val2: 180, gpxStats: { movingMinutes: 180 }, effort: { minutes: 180, effort_minutes: 135, xp: 1350, estimated: false } } } as TrainingLog;
  mockSave.mockResolvedValue({ ...mockLog, revision: 2, details: { ...mockLog.details, duration: 120, val2: 120 } });
  render(<SessionEditScreen {...props} />);
  fireEvent.changeText(screen.getByLabelText("Durée en minutes (facultatif)"), "120");
  fireEvent.press(screen.getByText("Enregistrer la correction"));
  await waitFor(() => expect(mockToast).toHaveBeenCalled());
  expect(mockSave).toHaveBeenCalledWith({ log: mockLog, patch: { duration: 120 } });
  expect(mockToast.mock.calls[0]![0].title.replace(/\s/g, " ")).toBe("Séance corrigée : 2 h au lieu de 3 h. Ton XP ne change pas.");
});
