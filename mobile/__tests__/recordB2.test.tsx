/* B2 — Séance tab (B1 § 6.1 and § 10.6, FF-15, R-5): an outing kept on the phone is said first with its way back in one tap, a LIVE
   session kept on the phone too (screens.live open), the sport's sheet of three intentions under navigation A (screens.nav_b1), the
   GPX import that opens the file chooser at once, and the routes and points reachable from Séance. */
import { fireEvent, render, screen, within } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

const mockNavigate = jest.fn();
let mockGps: { rec: { sport: string; status: "recording" | "paused" | "ended"; startedAt: number } | null } | null = { rec: null };
let mockNavB1 = false;
let mockLive = false;
let mockSavedLive: { sport: string; status: string } | null = null;
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), useNavigation: () => ({ navigate: mockNavigate }) }));
jest.mock("../src/data/auth", () => ({ useOwner: () => "owner-a" }));
jest.mock("../src/data/drafts", () => ({ useDraftSport: () => null }));
jest.mock("../src/data/queue", () => ({ useQueue: () => ({ owner: "owner-a", items: [] }) }));
jest.mock("../src/data/hooks", () => ({ usePrefs: () => ({ favoriteSports: ["running"] }), useLogs: () => ({ active: [] }) }));
jest.mock("../src/lib/haptics", () => ({ haptic: jest.fn() }));
jest.mock("../src/data/flags", () => ({ NAV_B1_FLAG: "screens.nav_b1", useServerFlag: (key: string) => key === "screens.nav_b1" && mockNavB1 }));
jest.mock("../src/data/live", () => ({ useLiveFlag: () => mockLive, useSavedLive: () => mockSavedLive }));
jest.mock("../src/lib/useGpsRecording", () => ({ useGpsRecording: () => mockGps }));

import { RecordScreen } from "../src/screens/session/RecordScreen";
import { directBlocked } from "../src/screens/session/SportSheet";

const show = () => render(<SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 412, height: 915 }, insets: { top: 0, bottom: 0, left: 0, right: 0 } }}><RecordScreen /></SafeAreaProvider>);
const startedAt = new Date(2026, 11, 7, 7, 30).getTime();
beforeEach(() => {
  mockNavigate.mockClear();
  mockGps = { rec: null };
  mockNavB1 = false;
  mockLive = false;
  mockSavedLive = null;
});

describe("an outing kept on this phone comes first (B1 § 10.6)", () => {
  test.each([
    ["recording", /Ta sortie de course à pied est en cours/, "Revenir à la sortie", /L’enregistrement GPS continue sur cet appareil\. Commencée à 07:30\./],
    ["paused", /Ta sortie de course à pied est en pause/, "Reprendre la sortie", /gardée sur cet appareil, pas encore dans ton journal\. Commencée à 07:30\./],
    ["ended", /Ta sortie de course à pied attend d’être enregistrée/, "Vérifier et enregistrer", /Elle est arrêtée et gardée sur cet appareil/],
  ] as const)("%s: its exact state, then one tap back to the GPS screen of its sport", (status, title, cta, text) => {
    mockGps = { rec: { sport: "running", status, startedAt } };
    show();
    const card = screen.getByTestId("record-outing");
    expect(within(card).getByText(title)).toBeTruthy();
    expect(within(card).getByText(text)).toBeTruthy();
    const button = within(card).getByTestId("record-outing-open");
    expect(button.props.accessibilityLabel).toBe(cta);
    fireEvent.press(button);
    expect(mockNavigate).toHaveBeenCalledTimes(1);
    expect(mockNavigate).toHaveBeenLastCalledWith("GpsRecord", { sport: "running" });
  });

  test("it sits above everything else of the tab", () => {
    mockGps = { rec: { sport: "cycling", status: "recording", startedAt } };
    show();
    const order = screen.UNSAFE_root.findAll((n) => typeof n.props.testID === "string" && ["record-outing", "gps-shortcut", "record-gpx"].includes(n.props.testID) && typeof n.type === "string").map((n) => n.props.testID);
    expect(order[0]).toBe("record-outing");
  });

  test("no outing, or the recording not read yet: nothing is said (never « en cours » when nothing measures)", () => {
    show();
    expect(screen.queryByTestId("record-outing")).toBeNull();
    mockGps = null;
    show();
    expect(screen.queryByTestId("record-outing")).toBeNull();
    expect(screen.queryByText(/est en cours/)).toBeNull();
  });

  test("a recording of a sport the catalogue does not know is not offered", () => {
    mockGps = { rec: { sport: "sport_inexistant_xyz", status: "recording", startedAt } };
    show();
    expect(screen.queryByTestId("record-outing")).toBeNull();
  });
});

describe("LIVE — Séance en direct kept on this phone", () => {
  test("said at the top with its full name when screens.live is open; resumed in one tap", () => {
    mockLive = true;
    mockSavedLive = { sport: "muscu_gym", status: "active" };
    show();
    const card = screen.getByTestId("record-live-saved");
    expect(within(card).getByText("LIVE — Séance en direct")).toBeTruthy();
    fireEvent.press(within(card).getByTestId("live-resume"));
    expect(mockNavigate).toHaveBeenLastCalledWith("LiveSession", { sport: "muscu_gym" });
  });

  test("a finished one is offered for validation", () => {
    mockLive = true;
    mockSavedLive = { sport: "muscu_gym", status: "ended" };
    show();
    expect(within(screen.getByTestId("record-live-saved")).getByTestId("live-resume").props.accessibilityLabel).toBe("Valider la séance terminée");
  });

  test("never shown while screens.live is closed", () => {
    mockSavedLive = { sport: "muscu_gym", status: "active" };
    show();
    expect(screen.queryByTestId("record-live-saved")).toBeNull();
    expect(screen.queryByText(/LIVE/)).toBeNull();
  });
});

test("Mes parcours et points is one tap from Séance (P1-4); the GPX entry opens the file chooser at once (R-5)", () => {
  show();
  fireEvent.press(screen.getByTestId("record-routes"));
  expect(mockNavigate).toHaveBeenLastCalledWith("Routes");
  fireEvent.press(screen.getByTestId("record-gpx"));
  expect(mockNavigate).toHaveBeenLastCalledWith("SessionForm", { sport: "running", importGpx: true });
});

describe("the sheet of a sport (B1 § 6.1), navigation A only", () => {
  test("screens.nav_b1 closed: a sport opens the form, as before, and no sheet exists", () => {
    show();
    fireEvent.press(screen.getByTestId("sport-running"));
    expect(mockNavigate).toHaveBeenLastCalledWith("SessionForm", { sport: "running" });
    expect(screen.queryByTestId("sport-sheet")).toBeNull();
  });

  test("a GPS sport: Saisir, the GPS in direct, the stopwatch without GPS (C2-11) and the GPX import that opens the file chooser", () => {
    mockNavB1 = true;
    show();
    fireEvent.press(screen.getByTestId("sport-running"));
    expect(mockNavigate).not.toHaveBeenCalled();
    const sheet = screen.getByTestId("sport-sheet");
    expect(within(sheet).getByTestId("sheet-log").props.accessibilityLabel).toBe("Saisir ma séance");
    expect(within(sheet).getByTestId("sheet-gps").props.accessibilityLabel).toBe("Démarrer en direct avec le GPS");
    expect(within(sheet).getByTestId("sheet-gpx").props.accessibilityLabel).toBe("Importer un fichier GPX");
    // C2-11: the GPS is never required: with screens.live closed the form's stopwatch is offered too, as on the website.
    expect(within(sheet).getByTestId("sheet-chrono").props.accessibilityLabel).toBe("Démarrer en direct · chrono, sans GPS");
    expect(within(sheet).queryByTestId("sheet-live")).toBeNull(); // screens.live closed
    expect(screen.getByText(/Le GPS n’est jamais obligatoire/)).toBeTruthy();
    fireEvent.press(within(sheet).getByTestId("sheet-gps"));
    expect(mockNavigate).toHaveBeenLastCalledWith("GpsRecord", { sport: "running" });
    expect(screen.queryByTestId("sport-sheet")).toBeNull();
    fireEvent.press(screen.getByTestId("sport-running"));
    fireEvent.press(screen.getByTestId("sheet-gpx"));
    expect(mockNavigate).toHaveBeenLastCalledWith("SessionForm", { sport: "running", importGpx: true });
    fireEvent.press(screen.getByTestId("sport-running"));
    fireEvent.press(screen.getByTestId("sheet-log"));
    expect(mockNavigate).toHaveBeenLastCalledWith("SessionForm", { sport: "running" });
    fireEvent.press(screen.getByTestId("sport-running"));
    fireEvent.press(screen.getByTestId("sheet-chrono"));
    expect(mockNavigate).toHaveBeenLastCalledWith("SessionForm", { sport: "running", chrono: true });
  });

  test("C2-11: a GPS sport with screens.live open offers GPS and LIVE; the stopwatch without GPS is disabled with the reason while an outing waits", () => {
    mockNavB1 = true;
    mockLive = true;
    const view = show();
    fireEvent.press(screen.getByTestId("sport-running"));
    expect(screen.getByTestId("sheet-gps")).toBeTruthy();
    expect(screen.getByTestId("sheet-live")).toBeTruthy();
    view.unmount();
    mockLive = false;
    mockGps = { rec: { sport: "cycling", status: "ended", startedAt } };
    show();
    fireEvent.press(screen.getByTestId("sport-running"));
    const chrono = screen.getByTestId("sheet-chrono");
    expect(chrono.props.accessibilityState).toEqual(expect.objectContaining({ disabled: true }));
    expect(chrono.props.accessibilityHint).toMatch(/Une sortie GPS attend d’être enregistrée/);
    fireEvent.press(chrono);
    expect(mockNavigate).not.toHaveBeenCalledWith("SessionForm", { sport: "running", chrono: true });
  });

  test("a sport without GPS: the stopwatch in direct while screens.live is closed, LIVE — Séance en direct when it is open; no GPX", () => {
    mockNavB1 = true;
    const view = show();
    fireEvent.press(screen.getByTestId("sport-muscu_gym"));
    expect(screen.queryByTestId("sheet-gps")).toBeNull();
    expect(screen.queryByTestId("sheet-gpx")).toBeNull();
    fireEvent.press(screen.getByTestId("sheet-chrono"));
    expect(mockNavigate).toHaveBeenLastCalledWith("SessionForm", { sport: "muscu_gym", chrono: true });
    view.unmount();
    mockLive = true;
    show();
    fireEvent.press(screen.getByTestId("sport-muscu_gym"));
    expect(screen.queryByTestId("sheet-chrono")).toBeNull();
    expect(screen.getByTestId("sheet-live").props.accessibilityLabel).toBe("LIVE — Séance en direct");
    fireEvent.press(screen.getByTestId("sheet-live"));
    expect(mockNavigate).toHaveBeenLastCalledWith("LiveSession", { sport: "muscu_gym" });
  });

  test("an outing on this phone: every direct start is disabled with its reason, typing stays possible", () => {
    mockNavB1 = true;
    mockLive = true;
    mockGps = { rec: { sport: "cycling", status: "paused", startedAt } };
    show();
    fireEvent.press(screen.getByTestId("sport-running"));
    const gps = screen.getByTestId("sheet-gps");
    expect(gps.props.accessibilityState).toEqual(expect.objectContaining({ disabled: true }));
    expect(gps.props.accessibilityHint).toMatch(/Une sortie GPS est déjà en pause/);
    expect(screen.getByTestId("sheet-live").props.accessibilityState).toEqual(expect.objectContaining({ disabled: true }));
    expect(screen.getByTestId("sheet-direct-blocked")).toBeTruthy();
    expect(screen.getByText(/le direct est indisponible jusqu’à sa fin\. La saisie reste possible\./)).toBeTruthy();
    fireEvent.press(gps);
    expect(mockNavigate).not.toHaveBeenCalledWith("GpsRecord", { sport: "running" });
    fireEvent.press(screen.getByTestId("sheet-log"));
    expect(mockNavigate).toHaveBeenLastCalledWith("SessionForm", { sport: "running" });
  });

  test("an open LIVE session: a second LIVE is not started from the sheet", () => {
    mockNavB1 = true;
    mockLive = true;
    mockSavedLive = { sport: "yoga", status: "active" };
    show();
    fireEvent.press(screen.getByTestId("sport-muscu_gym"));
    expect(screen.getByTestId("sheet-live").props.accessibilityState).toEqual(expect.objectContaining({ disabled: true }));
    expect(screen.getByText(/Une séance LIVE est déjà ouverte/)).toBeTruthy();
  });

  test("the LIVE mode of the tab keeps its direct path (no sheet)", () => {
    mockNavB1 = true;
    mockLive = true;
    show();
    fireEvent.press(screen.getByText("Vivre en direct"));
    expect(screen.getByText(/^LIVE — Séance en direct\. Choisis ton sport/)).toBeTruthy();
    fireEvent.press(screen.getByTestId("sport-running"));
    expect(mockNavigate).toHaveBeenLastCalledWith("LiveSession", { sport: "running" });
    expect(screen.queryByTestId("sport-sheet")).toBeNull();
  });
});

test("directBlocked says the exact state of the outing, and nothing without one", () => {
  expect(directBlocked(null)).toBeNull();
  expect(directBlocked({ status: "recording" })).toMatch(/^Une sortie GPS est déjà en cours/);
  expect(directBlocked({ status: "paused" })).toMatch(/^Une sortie GPS est déjà en pause/);
  expect(directBlocked({ status: "ended" })).toMatch(/^Une sortie GPS attend d’être enregistrée/);
});
