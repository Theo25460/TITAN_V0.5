/* Mission R9 — a watch file (FIT, TCX, GPX) becomes a session on Android: the sport is read in the file, the fields are filled, and
   nothing the athlete typed is replaced. The files are made by tests/fixtures/fichiers-montre.cjs, shared with the website's tests. */
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as drafts from "../src/data/drafts";
import { applyGpxImport, buildSession, freshDraft, type FilePart } from "../src/core/session";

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
const { DialogHost } = require("../src/components/Dialog");
const files = require("expo-file-system/legacy");
files.cacheDirectory = "file:///cache/"; // before the screen reads it
const { SessionFormScreen } = require("../src/screens/session/SessionFormScreen");
const { readActivityFile, activityFields } = require("../src/lib/activityFile");
const picker = require("expo-document-picker");
const M = require("../../tests/fixtures/fichiers-montre.cjs");
/* eslint-enable @typescript-eslint/no-require-imports */

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } };
const nav = { navigate: jest.fn(), goBack: jest.fn(), replace: jest.fn(), setOptions: jest.fn(), setParams: jest.fn(), dispatch: jest.fn() };
const tree = (params: object) => (
  <SafeAreaProvider initialMetrics={metrics}><ToastProvider><SessionFormScreen navigation={nav} route={{ key: "k", name: "SessionForm", params }} />{DialogHost ? <DialogHost /> : null}</ToastProvider></SafeAreaProvider>
);
const spies: jest.SpyInstance[] = [];
/** The phone's file system: base64 on demand, from a position when asked. */
const pickFile = (name: string, content: Uint8Array | string) => {
  const bytes = Buffer.from(content as Uint8Array);
  spies.push(
    jest.spyOn(picker, "getDocumentAsync").mockResolvedValue({ canceled: false, assets: [{ uri: `file:///cache/DocumentPicker/${name}`, name, size: bytes.length }] }),
    jest.spyOn(files, "readAsStringAsync").mockImplementation(async (_uri: unknown, o?: unknown) => {
      const { encoding, position = 0, length = bytes.length } = (o ?? {}) as { encoding?: string; position?: number; length?: number };
      return encoding === "base64" ? bytes.subarray(position, position + length).toString("base64") : bytes.toString("utf8");
    }),
    jest.spyOn(files, "deleteAsync").mockResolvedValue(undefined),
  );
};
/** The form opened to import; when the file is of another sport, the form of that sport opens in its place. */
async function importing(name: string, content: Uint8Array | string) {
  pickFile(name, content);
  const view = render(tree({ sport: "running", importGpx: true }));
  return { view, follow: async (sport: string) => { await waitFor(() => expect(nav.replace).toHaveBeenCalledWith("SessionForm", { sport })); view.unmount(); render(tree({ sport })); await screen.findByTestId("gpx-preview"); } };
}
const stored = async () => JSON.parse((await AsyncStorage.getItem(require("../src/lib/storage").ownerKey("draft", "owner-a"))) ?? "null")?.draft; // eslint-disable-line @typescript-eslint/no-require-imports

beforeEach(async () => { Object.values(nav).forEach((f) => f.mockClear()); await AsyncStorage.clear(); await drafts.loadDrafts("owner-a"); });
afterEach(async () => { spies.splice(0).forEach((s) => s.mockRestore()); await drafts.discardDraft("owner-a"); });

test("a FIT run fills the distance, the duration and the heart rate, and the preview says it is a FIT file", async () => {
  await importing("sortie.fit", M.course());
  await screen.findByTestId("gpx-preview");
  expect(screen.getByTestId("distance").props.value).toBe("3,6");
  expect(screen.getByTestId("duration-m").props.value).toBe("20");
  expect(screen.getByTestId("gpx-preview-kind").props.accessibilityLabel).toBe("Fichier : FIT");
  await waitFor(async () => expect((await stored())?.extras?.avg_hr).toBe("151"));
  expect(nav.replace).not.toHaveBeenCalled();
});

test("a pool FIT opens the swimming form with its metres; the swim is saved with the watch's time and its file reference", async () => {
  const { follow } = await importing("piscine.fit", M.piscine());
  await follow("swimming");
  const metres = Number(screen.getByTestId("meters").props.value);
  expect(metres).toBeGreaterThan(0);
  await waitFor(async () => expect((await stored())?.sport).toBe("swimming"));
  const built = buildSession(await stored(), new Date(M.T0 + 86400_000));
  expect(built.errors).toEqual([]);
  expect(built.val).toBe(metres);
  expect(built.unit).toBe("m");
  expect(built.details.hasGpx).toBe(true);
  expect(built.details.gpxFingerprint).toMatch(/^fit:/);
  expect(built.at?.getTime()).toBe(Math.floor(M.T0 / 60000) * 60000);
});

test("a triathlon asks which session to keep: the whole event, or one of its sports", async () => {
  const { follow } = await importing("epreuve.fit", M.triathlon());
  expect(await screen.findByText("Plusieurs séances dans ce fichier")).toBeTruthy();
  expect(screen.getByTestId("file-part-3")).toBeTruthy();
  await act(async () => { fireEvent.press(screen.getByTestId("file-part-2")); });
  await follow("cycling");
  expect(screen.getByTestId("distance").props.value).toBe("20");
});

test("closing the choice writes nothing", async () => {
  await importing("epreuve.fit", M.triathlon());
  await screen.findByTestId("file-part-0");
  await act(async () => { fireEvent.press(screen.getByTestId("sheet-outside", { includeHiddenElements: true })); });
  expect(screen.queryByTestId("gpx-preview")).toBeNull();
  expect(nav.replace).not.toHaveBeenCalled();
  expect(await stored()).toBeUndefined();
});

test("what is typed stays; the form says so", async () => {
  await drafts.saveDraft("owner-a", { ...freshDraft("running"), distance: "5,2", extras: { avg_hr: "140" } });
  await importing("sortie.tcx", M.tcx());
  await screen.findByTestId("gpx-preview");
  expect(screen.getByTestId("distance").props.value).toBe("5,2");
  expect(screen.getByTestId("file-notes").props.children).toMatch(/Ce que tu avais écrit est gardé\./);
  await waitFor(async () => expect((await stored())?.extras?.avg_hr).toBe("140"));
  expect(screen.getByTestId("duration-m").props.value).not.toBe("");
});

test("a session of another sport already started is not replaced without an answer", async () => {
  await drafts.saveDraft("owner-a", { ...freshDraft("yoga"), note: "Souple" });
  await importing("piscine.fit", M.piscine());
  expect(await screen.findByText("Une séance est à terminer")).toBeTruthy();
  await act(async () => { fireEvent.press(screen.getByText("Garder ma séance")); });
  expect(nav.replace).not.toHaveBeenCalled();
  expect((await stored()).note).toBe("Souple");
});

test.each([
  ["parcours.fit", () => M.parcours(), "Ce fichier est un parcours ou un réglage, pas une séance."],
  ["sortie.fit", () => "x", "Ce fichier FIT n’a pas pu être lu."],
  ["archive", () => new Uint8Array([0x50, 0x4b, 3, 4, ...new Array(40).fill(0)]), "Ce fichier est compressé. Ouvre-le, puis choisis le fichier qu’il contient."],
])("%s is refused, and the reason is said", async (name, content, sentence) => {
  await importing(name, content());
  expect(await screen.findByText(sentence)).toBeTruthy();
  expect(screen.queryByTestId("gpx-preview")).toBeNull();
});

test("the base64 of the phone gives back the exact bytes, whatever their number", async () => {
  for (const seconds of [600, 601, 602, 603]) {
    pickFile("sortie.fit", M.course(seconds));
    const read = await readActivityFile("file:///x.fit");
    expect([read.ok, read.damaged, read.parties.length]).toEqual([true, false, 1]);
    spies.splice(0).forEach((s) => s.mockRestore());
  }
});

test("another file replaces what the first one wrote, never what was typed since", async () => {
  const now = new Date(M.T0 + 86400_000);
  const part = async (content: Uint8Array): Promise<FilePart> => { pickFile("a.fit", content); return (await readActivityFile("file:///a.fit")).parties[0]; };
  const [one, two] = [await part(M.course(601)), await part(M.course(1201))];
  const first = applyGpxImport(freshDraft("running", now), one, now, activityFields("running", one));
  const second = applyGpxImport(first, two, now, activityFields("running", two));
  expect([first.distance, second.distance]).toEqual(["1,8", "3,6"]);
  expect(second.gpx?.kept).toBeUndefined();
  const typed = applyGpxImport({ ...first, distance: "2", extras: { ...first.extras, avg_hr: "133" } }, two, now, activityFields("running", two));
  expect([typed.distance, typed.extras?.avg_hr, typed.durM]).toEqual(["2", "133", "20"]);
  expect(typed.gpx?.kept).toBe(true);
});

test("a file shared with TITAN is read without the chooser, at its own sport, and its copy is deleted", async () => {
  pickFile("sortie.fit", M.course());
  const file = { uri: "file:///cache/DocumentPicker/partage-1", name: "sortie.fit", size: M.course().length };
  const view = render(tree({ sport: "running", importGpx: true, file }));
  await screen.findByTestId("gpx-preview");
  expect(picker.getDocumentAsync).not.toHaveBeenCalled();
  expect(files.deleteAsync).toHaveBeenCalledWith(file.uri, { idempotent: true });
  expect(nav.setParams).toHaveBeenCalledWith({ importGpx: undefined, file: undefined });
  expect(screen.getByTestId("distance").props.value).toBe("3,6");
  // A second one, over the same form: it is read too.
  spies.splice(0).forEach((s) => s.mockRestore());
  pickFile("sortie.fit", M.course(601));
  view.rerender(tree({ sport: "running", importGpx: true, file: { ...file, uri: "file:///cache/DocumentPicker/partage-2" } }));
  await waitFor(() => expect(screen.getByTestId("distance").props.value).toBe("1,8"));
});

/** The real files of tests/fixtures/montres, shared with the website. */
const real = (name: string): Uint8Array => require("node:zlib").gunzipSync(require("node:fs").readFileSync(require("node:path").join(__dirname, "../../tests/fixtures/montres", `${name}.gz`))); // eslint-disable-line @typescript-eslint/no-require-imports
const plain = (s: unknown) => String(s).replace(/[\u00a0\u202f]/g, " ");

test("F36: a FIT file whose end is missing says so, and enters only if the athlete keeps it; an old day says its year", async () => {
  const whole = real("fenix2-course.fit"), cut = whole.slice(0, Math.round(whole.length * 0.6));
  await importing("sortie.fit", cut);
  expect(await screen.findByText("Il manque la fin de ce fichier")).toBeTruthy();
  expect(screen.getByText(/TITAN a pu lire 6,2.km, 29.min\./)).toBeTruthy();
  await act(async () => { fireEvent.press(screen.getByText("Ne pas l’importer")); });
  expect(screen.queryByTestId("gpx-preview")).toBeNull();
  expect(await stored()).toBeUndefined();
  screen.unmount();
  await importing("sortie.fit", cut);
  await screen.findByText("Il manque la fin de ce fichier");
  await act(async () => { fireEvent.press(screen.getByText("Garder ce début")); });
  await screen.findByTestId("gpx-preview");
  expect(screen.getByTestId("distance").props.value).toBe("6,2");
  expect(plain(screen.getByTestId("file-notes").props.children)).toMatch(/La fin du fichier manque : vérifie les valeurs\./);
  expect(within(screen.getByTestId("when")).getByText(/2020/)).toBeTruthy();
});

test("F36: a file that does not say its sport asks for it, after saying what was read", async () => {
  const { follow } = await importing("yoga.tcx", Buffer.from(real("fenix6-yoga.tcx")).toString("utf8"));
  const said = await screen.findByTestId("pv-phrase");
  expect(plain(said.props.children)).toMatch(/^Ton fichier est lu : 19 min, mercredi 1 janvier 2020, \d\d:\d\d\. Il ne dit pas quel sport c’était\. Choisis-le\.$/);
  expect(nav.replace).not.toHaveBeenCalled();
  fireEvent.changeText(screen.getByTestId("pv-recherche"), "yoga");
  await act(async () => { fireEvent.press(screen.getByTestId("pv-tous-yoga")); });
  await follow("yoga");
  expect(screen.getByTestId("duration-m").props.value).toBe("19");
});

test("F36: closing the list of sports writes nothing", async () => {
  await importing("yoga.tcx", Buffer.from(real("fenix6-yoga.tcx")).toString("utf8"));
  await screen.findByTestId("pv-phrase");
  await act(async () => { fireEvent.press(screen.getByTestId("sheet-outside", { includeHiddenElements: true })); });
  expect(screen.queryByTestId("gpx-preview")).toBeNull();
  expect(nav.replace).not.toHaveBeenCalled();
  expect(await stored()).toBeUndefined();
});
