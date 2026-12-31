/* Mission R9 — « Compléter la séance existante » sur Android. Santé Connect puis le fichier, ou l'inverse : une seule séance, la même distance,
   et rien de ce que la personne a écrit n'est remplacé. Le compte est simulé ; son contrat est prouvé par sql/tests/300_complete_session.sql. */
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Ledger } from "../src/core";
import type { TrainingLog } from "../src/core/types";
import * as drafts from "../src/data/drafts";
import { setLocaleForTests } from "../src/i18n";

jest.setTimeout(60000);
const mockGaps = jest.fn(), mockComplete = jest.fn(), mockMatches = jest.fn(), mockRecord = jest.fn();
let mockLogs: TrainingLog[] = [];
jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: null } }) } } }));
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), usePreventRemove: jest.fn() }));
jest.mock("../src/data/auth", () => ({ useOwner: () => "owner-a", useAuth: () => ({ owner: "owner-a", status: "signedIn" }) }));
jest.mock("../src/lib/network", () => ({ ...jest.requireActual("../src/lib/network"), useOnline: () => true }));
jest.mock("../src/data/api", () => ({ ...jest.requireActual("../src/data/api"), sessionGaps: (...a: unknown[]) => mockGaps(...a), completeSession: (...a: unknown[]) => mockComplete(...a), sessionMatches: (...a: unknown[]) => mockMatches(...a) }));
jest.mock("../src/data/hooks", () => ({
  ...jest.requireActual("../src/data/hooks"),
  useLogs: () => ({ logs: mockLogs, active: mockLogs, confirmed: mockLogs }),
  usePrefs: () => ({ routines: [] }),
  useProfile: () => ({ data: null }),
  useRecordSession: () => ({ mutate: jest.fn(), mutateAsync: mockRecord, isPending: false }),
}));
jest.mock("../src/data/queue", () => ({ ...jest.requireActual("../src/data/queue"), useQueue: () => ({ owner: "owner-a", items: [] }) }));
jest.mock("../src/lib/haptics", () => ({ haptic: jest.fn() }));

/* eslint-disable @typescript-eslint/no-require-imports */
const { SafeAreaProvider } = require("react-native-safe-area-context");
const { ToastProvider } = require("../src/components/Toast");
const { DialogHost, resetDialogs } = require("../src/components/Dialog");
const { SessionFormScreen } = require("../src/screens/session/SessionFormScreen");
const { MatchCard } = require("../src/components/MatchCard");
const { accords, answerHealth, holdAccount, loadAnswer } = require("../src/data/accords");
const { completedNotes, completionFor, completionText, gapsOf } = require("../src/lib/complete");
const picker = require("expo-document-picker");
const files = require("expo-file-system/legacy");
/* eslint-enable @typescript-eslint/no-require-imports */

const ID = "abcdef01-0000-4000-8000-000000000000", FIN = Date.now() - 3600_000, DEBUT = new Date(FIN - 300_000).toISOString();
/** Une course de cinq minutes venue de Santé Connect, sans distance. */
const montre = (o: Partial<TrainingLog> = {}): TrainingLog => ({ id: ID, client_event_id: ID, user_id: "owner-a", sport: "running", category: "cardio", unit: "min", val: 5, xp: 10, revision: 3, archived_at: null, syncStatus: "confirmed", date: DEBUT, details: { duration: 5, note: "Pluie fine" }, ...o }) as TrainingLog;
const gpx = `<gpx><trk><trkseg>${Array.from({ length: 11 }, (_, i) => `<trkpt lat="${45 + i * 0.001}" lon="6"><time>${new Date(FIN - (10 - i) * 30000).toISOString()}</time></trkpt>`).join("")}</trkseg></trk></gpx>`;
let fichier = gpx;
const nav = { navigate: jest.fn(), goBack: jest.fn(), replace: jest.fn(), setOptions: jest.fn(), setParams: jest.fn(), dispatch: jest.fn() };
const boite = (enfant: React.ReactElement) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } }}><ToastProvider>{enfant}<DialogHost /></ToastProvider></SafeAreaProvider>
  </QueryClientProvider>,
);
const plat = (s: string) => s.replace(/[  ]/g, " ");
const importer = async () => {
  jest.spyOn(picker, "getDocumentAsync").mockResolvedValue({ canceled: false, assets: [{ uri: "file:///cache/DocumentPicker/sortie.gpx", name: "sortie.gpx", size: fichier.length }] });
  jest.spyOn(files, "readAsStringAsync").mockResolvedValue(fichier);
  jest.spyOn(files, "deleteAsync").mockResolvedValue(undefined);
  boite(<SessionFormScreen navigation={nav} route={{ key: "k", name: "SessionForm", params: { sport: "running", importGpx: true } }} />);
  await screen.findByTestId("gpx-preview");
};
const enregistrer = async () => { await act(async () => { fireEvent.press(screen.getByTestId("session-save")); }); await screen.findByTestId("titan-dialog"); };

beforeEach(async () => {
  jest.clearAllMocks(); setLocaleForTests("fr"); mockLogs = [montre()];
  mockGaps.mockResolvedValue(["distance", "elevation", "avg_hr"]);
  mockComplete.mockImplementation(async (_o: string, l: TrainingLog, v: { distance?: { value: number } }) => ({ ...l, unit: "km", val: v.distance!.value, revision: 4 }));
  mockMatches.mockResolvedValue([]);
  await AsyncStorage.clear();
  await drafts.loadDrafts("owner-a");
});
afterEach(async () => { act(() => resetDialogs()); jest.restoreAllMocks(); await drafts.discardDraft("owner-a"); });

test("Santé Connect puis le fichier : « Compléter » remplit la séance du journal, aucune seconde séance n'est créée", async () => {
  await importer();
  await enregistrer();
  expect(screen.getByText(/À ajouter à la séance du journal : distance 1,1\d? km\. Ce qui y est écrit ne change pas\./)).toBeTruthy();
  await act(async () => { fireEvent.press(screen.getByText("Compléter la séance")); });
  await waitFor(() => expect(nav.replace).toHaveBeenCalledWith("SessionDetail", { id: ID }));
  const [owner, log, values, ref] = mockComplete.mock.calls[0];
  expect([owner, log.id, log.revision]).toEqual(["owner-a", ID, 3]);
  expect(Object.keys(values)).toEqual(["distance"]);
  expect(values.distance.source).toBe("gpx");
  expect(ref).toMatch(/^gpx:/);
  expect(mockRecord).not.toHaveBeenCalled();
});

/* Mission R7: a heart rate read in the file asks for the health agreement, and leaves only with it. */
const avecCardio = gpx.replaceAll("</time>", "</time><extensions><hr>151</hr></extensions>");
const importerCardio = async () => {
  await importer();
  expect(screen.getByTestId("gpx-preview")).toBeTruthy();
};
describe("la fréquence cardiaque du fichier et l'accord santé", () => {
  beforeEach(async () => { holdAccount({ id: "owner-a", created_at: "2026-01-02T00:00:00Z", user_metadata: { age_band: "15+" } }); await loadAnswer("owner-a"); fichier = avecCardio; });
  afterEach(() => { holdAccount(null); fichier = gpx; });

  test.each([["J’accepte", ["avg_hr", "distance"]], ["Je refuse", ["distance"]]])("« %s » : ce qui s'ajoute", async (reponse, champs) => {
    await importerCardio();
    await enregistrer();
    expect(screen.getByText(/cardio moyen 151 bpm/)).toBeTruthy();
    await act(async () => { fireEvent.press(screen.getByText("Compléter la séance")); });
    expect(await screen.findByText("Noter des données de santé ?")).toBeTruthy();
    expect(mockComplete).not.toHaveBeenCalled();
    await act(async () => { fireEvent.press(screen.getByText(reponse)); });
    await waitFor(() => expect(mockComplete).toHaveBeenCalled());
    expect(Object.keys(mockComplete.mock.calls[0][2]).sort()).toEqual(champs);
    expect(accords.get().healthAgreed).toBe(reponse === "J’accepte");
  });

  test("rien d'autre à ajouter et un refus : rien ne part, la saisie reste", async () => {
    mockGaps.mockResolvedValue(["avg_hr"]);
    await importerCardio();
    await enregistrer();
    await act(async () => { fireEvent.press(screen.getByText("Compléter la séance")); });
    await screen.findByText("Noter des données de santé ?");
    await act(async () => { fireEvent.press(screen.getByText("Je refuse")); });
    expect(await screen.findByText("Rien à ajouter sans la fréquence cardiaque.")).toBeTruthy();
    expect(mockComplete).not.toHaveBeenCalled();
    expect(nav.replace).not.toHaveBeenCalled();
    expect(screen.getByTestId("gpx-preview")).toBeTruthy();
  });

  test("un accord déjà donné ne repose pas la question", async () => {
    await answerHealth(true);
    await importerCardio();
    await enregistrer();
    await act(async () => { fireEvent.press(screen.getByText("Compléter la séance")); });
    await waitFor(() => expect(mockComplete).toHaveBeenCalled());
    expect(mockComplete.mock.calls[0][2].avg_hr).toEqual({ value: 151, source: "gpx" });
  });
});

test("une distance retouchée après la lecture est dite écrite à la main", async () => {
  await importer();
  fireEvent.changeText(screen.getByTestId("distance"), "1,3");
  await enregistrer();
  await act(async () => { fireEvent.press(screen.getByText("Compléter la séance")); });
  await waitFor(() => expect(mockComplete).toHaveBeenCalled());
  expect(mockComplete.mock.calls[0][2]).toEqual({ distance: { value: 1.3, source: "manual" } });
});

test.each([["rien ne manque", []], ["le compte ne connaît pas encore la fonction", null]])("%s : la question d'avant, sans « Compléter »", async (_nom, vides) => {
  mockGaps.mockResolvedValue(vides);
  await importer();
  await enregistrer();
  expect(screen.queryByText("Compléter la séance")).toBeNull();
  expect(screen.getByText("Garder l’existante")).toBeTruthy();
  mockRecord.mockResolvedValue({ details: { client_event_id: "e1" } });
  await act(async () => { fireEvent.press(screen.getByText("Ce sont deux séances")); });
  await waitFor(() => expect(mockRecord).toHaveBeenCalled());
  expect(mockComplete).not.toHaveBeenCalled();
});

test("un refus du compte garde la saisie et le dit", async () => {
  mockComplete.mockRejectedValue(new Error("SESSION_VERSION_CONFLICT"));
  await importer();
  await enregistrer();
  await act(async () => { fireEvent.press(screen.getByText("Compléter la séance")); });
  expect((await screen.findAllByText("Cette séance a changé ailleurs. Rouvre-la, puis recommence.")).length).toBeGreaterThan(0);
  expect(nav.replace).not.toHaveBeenCalled();
  expect(screen.getByTestId("gpx-preview")).toBeTruthy();
});

test("une source réunie qui connaît la distance la propose dans « Sources »", async () => {
  mockMatches.mockResolvedValue([{ source: "health_connect", external_id: "hc-1", status: "linked", log_id: ID, linked_log_id: ID, sport: "running", started_at: DEBUT, duration_minutes: 5, distance_km: 1.1, needs_review: false, reasons: [], events: [] }]);
  boite(<MatchCard log={montre()} logs={mockLogs} />);
  await act(async () => { fireEvent.press(await screen.findByTestId("match-complete")); });
  await waitFor(() => expect(mockComplete).toHaveBeenCalledWith("owner-a", expect.objectContaining({ id: ID }), { distance: { value: 1.1, source: "health_connect" } }, "hc-1"));
});

test("une séance qui a déjà sa distance ne demande rien au compte", async () => {
  mockMatches.mockResolvedValue([{ source: "health_connect", external_id: "hc-1", status: "linked", log_id: ID, linked_log_id: ID, sport: "running", started_at: DEBUT, duration_minutes: 5, distance_km: 1.1, needs_review: false, reasons: [], events: [] }]);
  boite(<MatchCard log={montre({ unit: "km", val: 1.2 })} logs={mockLogs} />);
  await screen.findByTestId("match-card");
  expect(screen.queryByTestId("match-complete")).toBeNull();
  expect(mockGaps).not.toHaveBeenCalled();
});

test("la fiche dit d'où vient chaque valeur ajoutée, dans les trois langues", () => {
  const log = montre({ unit: "km", val: 1.1, details: { duration: 5, elevation: 12, completed: { distance: { value: 1.1, unit: "km", source: "fit" }, elevation: { value: 12, unit: "m", source: "fit" } } } as never });
  expect(completedNotes(log)).toEqual(["Complétée depuis le fichier FIT : distance, dénivelé."]);
  expect(completedNotes(montre())).toEqual([]);
  expect(plat(completionText({ distance: { value: 0.75, source: "fit" } }, "swimming"))).toBe("distance 750 m");
  setLocaleForTests("en");
  expect(completedNotes(log)).toEqual(["Completed from the FIT file: distance, elevation gain."]);
  setLocaleForTests("de");
  expect(completedNotes(log)).toEqual(["Ergänzt aus der FIT-Datei: Distanz, Höhenmeter."]);
  expect(Ledger.changeLines([{ field: "val", before: 5, after: 1.1, unit: "km" }, { field: "unit", before: "min", after: "km" }])).toEqual(["Distance : non renseignée → 1,1 km"]);
});

test("deux séances saisies à la main qui se ressemblent : rien à ajouter, rien n'est demandé au compte", async () => {
  const saisie = { val: 6, unit: "km", details: { extras: {} } } as never, draft = { sport: "running" } as never;
  expect(await completionFor("owner-a", montre({ unit: "km", val: 6 }), draft, saisie)).toBeNull();
  expect(mockGaps).not.toHaveBeenCalled();
  expect((await completionFor("owner-a", montre(), draft, saisie))?.values).toEqual({ distance: { value: 6, source: "manual" } });
  expect(mockGaps).toHaveBeenCalledTimes(1);
});

test("rien n'est demandé pour une séance pas encore envoyée, archivée ou d'un visiteur", async () => {
  expect(await gapsOf("owner-a", montre({ syncStatus: "pending" as never }))).toBeNull();
  expect(await gapsOf("owner-a", montre({ archived_at: DEBUT }))).toBeNull();
  expect(await gapsOf("owner-a", montre({ id: "guest-1" }))).toBeNull();
  expect(mockGaps).not.toHaveBeenCalled();
});
