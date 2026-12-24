/* B2 (SIM-09, R-5) — importing a GPX into a session on Android: opened from Séance, the file chooser opens at once; what was read is
   shown before the session is saved (sport, date, duration, distance); a GPX without times gets no duration; a file of another
   format says which one TITAN reads. And « chrono » (sheet of a sport) starts the stopwatch, or resumes one that holds time (C2-11). */
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as drafts from "../src/data/drafts";

jest.setTimeout(60000);
jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: null } }) } } }));
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), usePreventRemove: jest.fn() }));
jest.mock("../src/data/auth", () => ({ useOwner: () => "owner-a", useAuth: () => ({ owner: "owner-a", status: "signedIn" }) }));
jest.mock("../src/data/hooks", () => ({
  useLogs: () => ({ logs: [], active: [], confirmed: [] }),
  usePrefs: () => ({ routines: [] }),
  useProfile: () => ({ data: null }),
  useRecordSession: () => ({ mutate: jest.fn(), mutateAsync: jest.fn(async () => ({})), isPending: false }),
}));
jest.mock("../src/data/queue", () => ({ useQueue: () => ({ owner: "owner-a", items: [] }) }));
jest.mock("../src/lib/haptics", () => ({ haptic: jest.fn() }));

/* eslint-disable @typescript-eslint/no-require-imports */
const { SafeAreaProvider } = require("react-native-safe-area-context");
const { ToastProvider } = require("../src/components/Toast");
const { SessionFormScreen, GPX_FORMAT, refusedFormat } = require("../src/screens/session/SessionFormScreen");
const picker = require("expo-document-picker");
const files = require("expo-file-system/legacy");
/* eslint-enable @typescript-eslint/no-require-imports */

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } };
const nav = { navigate: jest.fn(), goBack: jest.fn(), replace: jest.fn(), setOptions: jest.fn(), setParams: jest.fn(), dispatch: jest.fn() };
const show = (params: object) => render(
  <SafeAreaProvider initialMetrics={metrics}><ToastProvider><SessionFormScreen navigation={nav} route={{ key: "k", name: "SessionForm", params }} /></ToastProvider></SafeAreaProvider>,
);
const gpx = (timed: boolean) => {
  const end = Date.now() - 3600_000;
  const points = Array.from({ length: 11 }, (_, i) => `<trkpt lat="${45 + i * 0.001}" lon="6">${timed ? `<time>${new Date(end - (10 - i) * 30000).toISOString()}</time>` : ""}</trkpt>`);
  return `<gpx><trk><trkseg>${points.join("")}</trkseg></trk></gpx>`;
};
const spies: jest.SpyInstance[] = [];
const pickFile = (name: string, text: string) => {
  spies.push(jest.spyOn(picker, "getDocumentAsync").mockResolvedValue({ canceled: false, assets: [{ uri: `file:///cache/DocumentPicker/${name}`, name, size: text.length }] }));
  const read = jest.spyOn(files, "readAsStringAsync").mockResolvedValue(text);
  spies.push(read, jest.spyOn(files, "deleteAsync").mockResolvedValue(undefined));
  return read;
};

beforeEach(async () => {
  Object.values(nav).forEach((f) => f.mockClear());
  await AsyncStorage.clear();
  await drafts.loadDrafts("owner-a");
});
afterEach(async () => {
  spies.splice(0).forEach((s) => s.mockRestore());
  await drafts.discardDraft("owner-a");
});

test("opened to import (Séance › Importer un fichier GPX), the file chooser opens at once, once", async () => {
  pickFile("sortie.gpx", gpx(true));
  show({ sport: "running", importGpx: true });
  await waitFor(() => expect(picker.getDocumentAsync).toHaveBeenCalledTimes(1));
  expect(nav.setParams).toHaveBeenCalledWith({ importGpx: undefined });
  await screen.findByTestId("gpx-preview");
  expect(picker.getDocumentAsync).toHaveBeenCalledTimes(1);
});

test("without the parameter nothing opens by itself; the button still imports", async () => {
  pickFile("sortie.gpx", gpx(true));
  show({ sport: "running" });
  await act(async () => { fireEvent.press(await screen.findByTestId("add-other")); });
  await screen.findByTestId("gpx-import");
  expect(picker.getDocumentAsync).not.toHaveBeenCalled();
  await act(async () => { fireEvent.press(screen.getByTestId("gpx-import")); });
  await screen.findByTestId("gpx-preview");
});

test("a timed GPX: the preview shows the sport, the date, the moving time and the distance, before anything is saved", async () => {
  pickFile("sortie.gpx", gpx(true));
  show({ sport: "running", importGpx: true });
  const preview = await screen.findByTestId("gpx-preview");
  expect(within(preview).getByText(/à vérifier avant d’enregistrer/)).toBeTruthy();
  expect(screen.getByTestId("gpx-preview-sport").props.accessibilityLabel).toBe("Sport : Course à pied");
  expect(screen.getByTestId("gpx-preview-date").props.accessibilityLabel).toMatch(/^Date : .+, \d\d:\d\d$/);
  expect(screen.getByTestId("gpx-preview-duration").props.accessibilityLabel).toMatch(/^Durée : 5 min en mouvement/);
  expect(screen.getByTestId("gpx-preview-distance").props.accessibilityLabel).toMatch(/^Distance : 1,1\d? km$/);
  expect(screen.getByTestId("duration-m").props.value).toBe("5");
});

test("a GPX without times gets no duration: the preview says it is not in the file, the fields stay empty", async () => {
  pickFile("itineraire.gpx", gpx(false));
  show({ sport: "running", importGpx: true });
  await screen.findByTestId("gpx-preview");
  expect(screen.getByTestId("gpx-preview-duration").props.accessibilityLabel).toBe("Durée : non fourni par le fichier");
  expect(screen.getByTestId("gpx-preview-date").props.accessibilityLabel).toBe("Date : non fourni par le fichier");
  expect(screen.getByTestId("gpx-preview-distance").props.accessibilityLabel).toMatch(/^Distance : 1,1\d? km$/);
  expect(screen.getByText("Pas de données de temps dans ce GPX.")).toBeTruthy();
  expect(screen.getByTestId("duration-m").props.value).toBe("");
});

test("C2-10: « Lu dans le fichier » keeps what the file held when it was imported, whatever the fields say afterwards", async () => {
  pickFile("sortie.gpx", gpx(true));
  show({ sport: "running", importGpx: true });
  await screen.findByTestId("gpx-preview");
  const before = { distance: screen.getByTestId("gpx-preview-distance").props.accessibilityLabel, duration: screen.getByTestId("gpx-preview-duration").props.accessibilityLabel, date: screen.getByTestId("gpx-preview-date").props.accessibilityLabel };
  expect(before.distance).toMatch(/^Distance : 1,1 km$/);
  expect(screen.getByTestId("gpx-preview-kind").props.accessibilityLabel).toBe("Fichier : Trace enregistrée, horodatée"); // the website's words
  // The athlete corrects the distance and the duration: the fields change, the preview of the file does not.
  fireEvent.changeText(screen.getByTestId("distance"), "12");
  fireEvent.changeText(screen.getByTestId("duration-m"), "42");
  expect(screen.getByTestId("distance").props.value).toBe("12");
  expect(screen.getByTestId("gpx-preview-distance").props.accessibilityLabel).toBe(before.distance);
  expect(screen.getByTestId("gpx-preview-duration").props.accessibilityLabel).toBe(before.duration);
  expect(screen.getByTestId("gpx-preview-date").props.accessibilityLabel).toBe(before.date);
  expect(JSON.stringify(screen.getByTestId("gpx-preview-distance").props.accessibilityLabel)).not.toMatch(/12/);
  // The value read is kept in the draft on the phone, so a form opened again shows it too.
  const key = require("../src/lib/storage").ownerKey("draft", "owner-a"); // eslint-disable-line @typescript-eslint/no-require-imports
  await waitFor(async () => expect(JSON.parse((await AsyncStorage.getItem(key)) ?? "null")?.draft?.durM).toBe("42"));
  const stored = JSON.parse((await AsyncStorage.getItem(key))!);
  expect(stored.draft.distance).toBe("12");
  expect(stored.draft.gpx.fileKm).toBeCloseTo(1.11, 1);
  expect(stored.draft.gpx.kind).toBe("recorded");
});

test("C2-10: the kind of file is said for a track without times and for a planned route, as on the website", async () => {
  pickFile("sans-temps.gpx", gpx(false));
  const view = show({ sport: "running", importGpx: true });
  await screen.findByTestId("gpx-preview");
  expect(screen.getByTestId("gpx-preview-kind").props.accessibilityLabel).toBe("Fichier : Trace sans horodatage");
  view.unmount();
  spies.splice(0).forEach((s) => s.mockRestore());
  await drafts.discardDraft("owner-a");
  const points = Array.from({ length: 11 }, (_, i) => `<rtept lat="${45 + i * 0.001}" lon="6"></rtept>`).join("");
  pickFile("itineraire.gpx", `<gpx><rte>${points}</rte></gpx>`);
  show({ sport: "running", importGpx: true });
  await screen.findByTestId("gpx-preview");
  expect(screen.getByTestId("gpx-preview-kind").props.accessibilityLabel).toBe("Fichier : Itinéraire prévu, sans temps");
});

test("C2-10: a draft kept from before (no distance read) says « Distance saisie », not that the file held it; no kind is guessed", async () => {
  const { gpxKindLabel } = require("../src/screens/session/SessionFormScreen"); // eslint-disable-line @typescript-eslint/no-require-imports
  const { freshDraft } = require("../src/core/session"); // eslint-disable-line @typescript-eslint/no-require-imports
  await drafts.saveDraft("owner-a", { ...freshDraft("running"), distance: "9,5", gpx: { movingMinutes: 50, elapsedMinutes: 52, ascent: null, descent: null, points: 200, timing: "complete", start: null } });
  show({ sport: "running" });
  const row = await screen.findByTestId("gpx-preview-distance");
  expect(row.props.accessibilityLabel).toBe("Distance saisie : 9,5 km");
  expect(screen.queryByTestId("gpx-preview-kind")).toBeNull();
  expect(gpxKindLabel({})).toBeNull();
  expect(gpxKindLabel({ kind: "incomplete" })).toBe("Trace à l’horodatage incomplet");
});

test.each(["sortie.fit", "activity.tcx", "trace.kml", "export.xml"])("a file of another format (%s) says which format TITAN reads, and is not read", async (name) => {
  const read = pickFile(name, "binary");
  show({ sport: "running", importGpx: true });
  // E4.1 (E2 R-29): the website's words, with the refused extension.
  const ext = name.slice(name.lastIndexOf("."));
  expect(await screen.findByText(`Format non pris en charge (${ext}). Format attendu : un fichier GPX (.gpx). Les formats FIT et TCX ne sont pas pris en charge.`)).toBeTruthy();
  expect(GPX_FORMAT).toBe("Choisis un fichier GPX (.gpx). Les formats FIT et TCX ne sont pas pris en charge.");
  expect(read).not.toHaveBeenCalled();
  expect(screen.queryByTestId("gpx-preview")).toBeNull();
});

test("C2-16: on a cold start the chooser waits for the stored draft; the file is then applied over it, nothing is overwritten", async () => {
  const { freshDraft } = require("../src/core/session"); // eslint-disable-line @typescript-eslint/no-require-imports
  await drafts.loadDrafts("owner-b"); // the drafts in memory belong to another account: owner-a's are not read yet
  await drafts.saveDraft("owner-a", { ...freshDraft("running"), note: "Jambes lourdes, vent de face" }); // on disk only
  pickFile("sortie.gpx", gpx(true));
  show({ sport: "running", importGpx: true });
  expect(picker.getDocumentAsync).not.toHaveBeenCalled(); // not before the draft is read
  await screen.findByTestId("gpx-preview");
  expect(picker.getDocumentAsync).toHaveBeenCalledTimes(1);
  expect(nav.setParams).toHaveBeenCalledWith({ importGpx: undefined });
  expect(screen.getByTestId("session-note").props.value).toBe("Jambes lourdes, vent de face"); // the restored draft is kept…
  expect(screen.getByTestId("distance").props.value).toMatch(/^1,1\d?$/); // …and the file fills it
  expect(screen.getByTestId("duration-m").props.value).toBe("5");
});

test("refusedFormat: only a name with another extension is refused before reading (C2-15: .xml too, as on the website)", () => {
  for (const name of ["a.gpx", "A.GPX", "Morning run", "", null, undefined]) expect(refusedFormat(name)).toBe(false);
  for (const name of ["a.fit", "a.tcx", "a.kml", "a.csv", "a.gpx.zip", "export.xml", "EXPORT.XML"]) expect(refusedFormat(name)).toBe(true);
});

test("« chrono » starts an idle stopwatch once the stored one is read", async () => {
  const set = jest.spyOn(drafts, "setStopwatch");
  spies.push(set);
  show({ sport: "muscu_gym", chrono: true });
  await waitFor(() => expect(set).toHaveBeenCalledTimes(1));
  expect(set.mock.calls[0]![1]).toEqual({ elapsed: 0, started: expect.any(Number) });
  expect(nav.setParams).toHaveBeenCalledWith({ chrono: undefined });
  expect(await screen.findByText("Pause")).toBeTruthy(); // the stopwatch runs
});

test("« chrono » resumes a stopped stopwatch that holds time from that time, as the form's Reprendre button does (C2-11)", async () => {
  drafts.setStopwatch("owner-a", { elapsed: 90_000, started: null });
  const set = jest.spyOn(drafts, "setStopwatch");
  spies.push(set);
  show({ sport: "muscu_gym", chrono: true });
  await waitFor(() => expect(nav.setParams).toHaveBeenCalledWith({ chrono: undefined }));
  // C2-11: before, the stopwatch was left stopped (« Reprendre » shown); now it resumes, its 90 s kept, never set back to zero.
  expect(set).toHaveBeenCalledTimes(1);
  expect(set.mock.calls[0]![1]).toEqual({ elapsed: 90_000, started: expect.any(Number) });
  expect(await screen.findByText("Pause")).toBeTruthy();
  expect(screen.queryByText("Reprendre")).toBeNull();
});

test("« chrono » leaves a running stopwatch running, never restarted (C2-11)", async () => {
  const started = Date.now() - 60_000;
  drafts.setStopwatch("owner-a", { elapsed: 30_000, started });
  const set = jest.spyOn(drafts, "setStopwatch");
  spies.push(set);
  show({ sport: "running", chrono: true });
  await waitFor(() => expect(nav.setParams).toHaveBeenCalledWith({ chrono: undefined }));
  expect(set).not.toHaveBeenCalled();
  expect(screen.getByText("Pause")).toBeTruthy();
  drafts.setStopwatch("owner-a", { elapsed: 0, started: null });
});
