/* Mission F27 — a session read in a file is counted on the day of the place where it happened, in the app as on the website
   (tests/fuseau-import.test.mjs, tests/e2e/fuseau-import.e2e.mjs). The cases are the ones of the server (sql/tests/300_import_zone.sql). The files
   are made by tests/fixtures/fichiers-montre.cjs: no trace of anybody. */
import { act, fireEvent, render, screen, within } from "@testing-library/react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Fuseau, Training } from "../src/core";
import { applyGpxImport, buildSession, freshDraft, removeGpxImport, toPayload, type SessionDraft } from "../src/core/session";
import type { TrainingLog } from "../src/core/types";
import * as drafts from "../src/data/drafts";
import { setLocaleForTests } from "../src/i18n";
import { zoneNote } from "../src/lib/zones";

jest.setTimeout(60000);
jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: null } }) } } }));
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), usePreventRemove: jest.fn() }));
jest.mock("../src/data/auth", () => ({ useOwner: () => "owner-a", useAuth: () => ({ owner: "owner-a", status: "signedIn" }) }));
const mockLogs: { all: unknown[] } = { all: [] };
jest.mock("../src/data/hooks", () => ({
  useLogs: () => ({ logs: mockLogs.all, active: mockLogs.all, confirmed: mockLogs.all }),
  usePrefs: () => ({ routines: [] }),
  useProfile: () => ({ data: null }),
  useRecordSession: () => ({ mutate: jest.fn(), mutateAsync: jest.fn(async () => ({})), isPending: false }),
}));
jest.mock("../src/data/queue", () => ({ useQueue: () => ({ owner: "owner-a", items: [] }) }));
jest.mock("../src/lib/haptics", () => ({ haptic: jest.fn() }));

/* eslint-disable @typescript-eslint/no-require-imports */
const { SafeAreaProvider } = require("react-native-safe-area-context");
const { ToastProvider } = require("../src/components/Toast");
const files = require("expo-file-system/legacy");
files.cacheDirectory = "file:///cache/"; // before the screen reads it
const { SessionFormScreen } = require("../src/screens/session/SessionFormScreen");
const { placeTable, readActivityFile } = require("../src/lib/activityFile");
const picker = require("expo-document-picker");
const { ailleurs } = require("../../tests/fixtures/fichiers-montre.cjs");
/* eslint-enable @typescript-eslint/no-require-imports */

type Case = { name: string; at: string; zone: string; day: string; week: string; repeated?: boolean };
const cases: Case[] = JSON.parse(readFileSync(join(__dirname, "../../sql/tests/300_import_zone.sql"), "utf8").split("$cases$")[1]!).sessions;
const PLACES: Record<string, [number, number]> = { "Europe/Paris": [48.85, 2.35], "America/Martinique": [14.6, -61], "Indian/Reunion": [-21.1, 55.5], "Pacific/Tahiti": [-17.6, -149.5] };
const SUNDAY = Date.parse("2026-10-19T00:30:00Z"); // Sunday 18 October, 20:30 in Martinique; Monday, 02:30 in Paris
const NOW = new Date("2027-03-01T12:00:00Z");
const spies: jest.SpyInstance[] = [];
const phoneIn = (zone: string) => spies.push(jest.spyOn(Fuseau, "appareil").mockReturnValue(zone));
const serve = (content: Uint8Array | string) => {
  const bytes = Buffer.from(content as Uint8Array);
  spies.push(
    jest.spyOn(files, "readAsStringAsync").mockImplementation(async (_uri: unknown, o?: unknown) => {
      const { encoding, position = 0, length = bytes.length } = (o ?? {}) as { encoding?: string; position?: number; length?: number };
      return encoding === "base64" ? bytes.subarray(position, position + length).toString("base64") : bytes.toString("utf8");
    }),
    jest.spyOn(files, "deleteAsync").mockResolvedValue(undefined));
  return bytes.length;
};
/** The whole way of a file: read, applied to a form, built, sent. */
async function sent(content: Uint8Array | string, draft: SessionDraft = freshDraft("running", NOW)) {
  serve(content);
  const { parties } = await readActivityFile("file:///x");
  const filled = applyGpxImport(draft, parties[0], NOW, {}, placeTable(parties[0]));
  const build = buildSession(filled, NOW);
  expect(build.errors).toEqual([]);
  return { filled, payload: toPayload(build, "running", "id", "Europe/Paris", false, NOW.getTime()) };
}

beforeEach(async () => { mockLogs.all = []; await AsyncStorage.clear(); await drafts.loadDrafts("owner-a"); });
afterEach(async () => { spies.splice(0).forEach((s) => s.mockRestore()); await drafts.discardDraft("owner-a"); setLocaleForTests("fr"); });

test("every case of the server: a file with a track is counted on its own day, whatever the phone's zone and the format", async () => {
  for (const c of cases.filter((x) => PLACES[x.zone])) for (const format of ["gpx", "tcx", "fit"]) for (const phone of ["Europe/Paris", "America/Martinique"]) {
    phoneIn(phone);
    const { filled, payload } = await sent(ailleurs[format]({ debut: Date.parse(c.at), ici: PLACES[c.zone] }));
    expect([c.name, format, phone, payload.date, Training.dayOf(payload as never)]).toEqual([c.name, format, phone, new Date(c.at).toISOString(), c.day]);
    expect(filled.date).toBe(c.day);
    spies.splice(0).forEach((s) => s.mockRestore());
  }
});

test("the payload says the zone, how it is known and the phone's when it differs; a typed session is as before", async () => {
  phoneIn("Europe/Paris");
  const { filled, payload } = await sent(ailleurs.gpx({ debut: SUNDAY, ici: PLACES["America/Martinique"] }));
  expect([filled.when, filled.date, filled.time]).toEqual(["other", "2026-10-18", "20:30"]);
  expect(payload.details).toMatchObject({ timezone: "America/Martinique", zoneSource: "track", deviceZone: "Europe/Paris" });
  const known = (await sent(ailleurs.fit({ debut: SUNDAY, decalage: -240 }))).payload.details;
  expect(known).toMatchObject({ timezone: "Etc/GMT+4", zoneSource: "file" });
  const supposed = (await sent(ailleurs.tcx({ debut: SUNDAY }))).payload.details;
  expect([supposed.timezone, supposed.zoneSource, "deviceZone" in supposed]).toEqual(["Europe/Paris", "device", false]);
  const typed = toPayload(buildSession({ ...freshDraft("running", NOW), distance: "5", durM: "30" }, NOW), "running", "id", "America/Martinique", false, NOW.getTime()).details;
  expect([typed.timezone, "zoneSource" in typed, "deviceZone" in typed]).toEqual(["America/Martinique", false, false]);
});

test("a day already chosen by the athlete stays; the file taken away takes its zone with it", async () => {
  phoneIn("Europe/Paris");
  const mine = { ...freshDraft("running", NOW), when: "other" as const, date: "2027-02-10", time: "08:00" };
  const { filled, payload } = await sent(ailleurs.gpx({ debut: SUNDAY, ici: PLACES["America/Martinique"] }), mine);
  expect([filled.date, filled.time, filled.zone ?? null]).toEqual(["2027-02-10", "08:00", null]);
  expect("zoneSource" in payload.details).toBe(false);
  const file = (await sent(ailleurs.gpx({ debut: SUNDAY, ici: PLACES["America/Martinique"] }))).filled;
  expect(file.zone?.name).toBe("America/Martinique");
  expect(removeGpxImport(file).zone ?? null).toBeNull();
  // A second file replaces the date of the first one, read on the clock of its own place.
  const next = (await sent(ailleurs.gpx({ debut: SUNDAY + 86400000, ici: PLACES["Pacific/Tahiti"] }), file)).filled;
  expect([next.date, next.time, next.zone?.name]).toEqual(["2026-10-19", "14:30", "Pacific/Tahiti"]);
});

test("the hour that happens twice in October keeps its own instant until it is changed", async () => {
  phoneIn("Europe/Paris");
  const second = Date.parse("2026-10-25T01:30:00Z"); // 02:30 for the second time
  const { filled, payload } = await sent(ailleurs.gpx({ debut: second, ici: PLACES["Europe/Paris"] }));
  expect([filled.time, payload.date]).toEqual(["02:30", new Date(second).toISOString()]);
  const moved = buildSession({ ...filled, time: "02:31" }, NOW).at;
  expect(moved?.toISOString()).toBe("2026-10-25T00:31:00.000Z");
});

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } };
const nav = { navigate: jest.fn(), goBack: jest.fn(), replace: jest.fn(), setOptions: jest.fn(), setParams: jest.fn(), dispatch: jest.fn() };
const open = (params: object) => render(<SafeAreaProvider initialMetrics={metrics}><ToastProvider><SessionFormScreen navigation={nav} route={{ key: "k", name: "SessionForm", params }} /></ToastProvider></SafeAreaProvider>);
async function importing(format: "gpx" | "tcx" | "fit", o: object) {
  const content = ailleurs[format]({ debut: SUNDAY, ...o });
  const size = serve(content);
  spies.push(jest.spyOn(picker, "getDocumentAsync").mockResolvedValue({ canceled: false, assets: [{ uri: `file:///cache/DocumentPicker/s.${format}`, name: `s.${format}`, size }] }));
  open({ sport: "running", importGpx: true });
  await screen.findByTestId("gpx-preview");
}

test("a zone the file gives needs no line; the date and the preview read the clock of that place", async () => {
  phoneIn("Europe/Paris");
  await importing("gpx", { ici: PLACES["America/Martinique"] });
  expect(screen.queryByText(/supposée/)).toBeNull();
  expect(screen.getByText(/18 oct.*20:30 \(Martinique\)/)).toBeTruthy();
  expect(screen.getByTestId("gpx-preview-date").props.accessibilityLabel).toBe(`Date : dimanche 18 octobre${new Date().getFullYear() === 2026 ? "" : " 2026"}, 20:30`);
});

test("F36: a file that does not say its sport is described with the day and the hour of its place", async () => {
  phoneIn("Europe/Paris");
  const mute = ailleurs.tcx({ debut: SUNDAY, decalage: -240 }).replace('Sport="Running"', 'Sport="Other"').replace(/<DistanceMeters>[^<]*<\/DistanceMeters>/g, "");
  const size = serve(mute);
  spies.push(jest.spyOn(picker, "getDocumentAsync").mockResolvedValue({ canceled: false, assets: [{ uri: "file:///cache/DocumentPicker/s.tcx", name: "s.tcx", size }] }));
  open({ sport: "running", importGpx: true });
  const said = [(await screen.findByTestId("pv-phrase")).props.children].flat().join("");
  expect(said.replace(/\s/g, " ")).toContain(`: 10 min, dimanche 18 octobre${new Date().getFullYear() === 2026 ? "" : " 2026"}, 20:30.`);
});

test("a zone that is only supposed is said and changed; the same instant, on the clock of the chosen place", async () => {
  phoneIn("Europe/Paris");
  await importing("tcx", {});
  // Said in the row of the date, under the hour, and nowhere else: pressing it leads to the zone.
  expect(within(screen.getByTestId("when")).getByText("Heure de Paris, supposée.")).toBeTruthy();
  expect(screen.getAllByText(/supposée/)).toHaveLength(1);
  expect(screen.getByTestId("when").props.accessibilityLabel).toMatch(/02:30.*Heure de Paris, supposée\./);
  fireEvent.press(screen.getByTestId("when"));
  fireEvent.press(await screen.findByTestId("when-zone"));
  await act(async () => { fireEvent.press(await screen.findByTestId("zone-America/Martinique")); });
  expect(screen.getAllByText(/18 oct.*20:30 \(Martinique\)/).length).toBeGreaterThan(0);
  expect(screen.queryByText(/supposé/)).toBeNull();
  // « Maintenant » is here: the place of the file goes away with its day.
  fireEvent.press(screen.getByTestId("when"));
  fireEvent.press(await screen.findByTestId("when-now"));
  expect(screen.queryByText(/Martinique/)).toBeNull();
});

test("the place of the start only names the zone: it is neither sent nor kept in the session", async () => {
  phoneIn("Europe/Paris");
  serve(ailleurs.gpx({ debut: SUNDAY, ici: PLACES["America/Martinique"] }));
  const { parties } = await readActivityFile("file:///x");
  const payloads = [placeTable(parties[0]), null].map((lookup) => {
    const filled = applyGpxImport(freshDraft("running", NOW), parties[0], NOW, {}, lookup);
    expect(Object.keys(filled.zone!).sort()).toEqual(["ms", "name", "source"]);
    return toPayload(buildSession(filled, NOW), "running", "id", "Europe/Paris", false, NOW.getTime());
  });
  expect(payloads.map((p) => p.details.zoneSource)).toEqual(["track", "device"]);
  const rest = payloads.map((p) => { const { timezone, zoneSource, deviceZone, ...details } = p.details as Record<string, unknown>; return { ...p, details }; }); // eslint-disable-line @typescript-eslint/no-unused-vars
  expect(rest[0]).toEqual(rest[1]);
});

test("the sentences exist in the three languages, with the names of the places", async () => {
  phoneIn("Europe/Paris");
  setLocaleForTests("en");
  await importing("gpx", { ici: PLACES["Indian/Reunion"] });
  expect(screen.getAllByText(/\(Réunion\)/).length).toBeGreaterThan(0);
});

test("and the supposed zone too", async () => {
  phoneIn("Europe/Paris");
  setLocaleForTests("de");
  await importing("tcx", {});
  expect(within(screen.getByTestId("when")).getByText("Ortszeit Paris, angenommen.")).toBeTruthy();
});

test("a supposed zone is said with the right article, and without a place it is this phone's", () => {
  const said = (name: string) => zoneNote({ when: "other", zone: { name, source: "device", ms: SUNDAY } });
  expect(["Europe/Paris", "America/Martinique", "Indian/Reunion", "Africa/Casablanca", "Etc/GMT+4"].map(said))
    .toEqual(["Heure de Paris, supposée.", "Heure de la Martinique, supposée.", "Heure de La Réunion, supposée.", "Heure du Maroc, supposée.", "Heure de ce téléphone, supposée."]);
  // Inside a row that already says other things, the same words without their capital and their full stop.
  const short = (name: string) => zoneNote({ when: "other", zone: { name, source: "device", ms: SUNDAY } }, true);
  expect(["America/Martinique", "Etc/GMT+4"].map(short)).toEqual(["heure de la Martinique, supposée", "heure de ce téléphone, supposée"]);
  setLocaleForTests("en");
  expect(["Indian/Reunion", "Etc/GMT+4"].map(said)).toEqual(["Réunion time, assumed.", "This phone’s time, assumed."]);
});

test("correcting a refused session keeps the zone it was recorded in", async () => {
  phoneIn("Europe/Paris");
  mockLogs.all = [{ id: "refused-1", client_event_id: "refused-1", sport: "running", unit: "km", val: 5, xp: 0, date: new Date(SUNDAY).toISOString(), syncStatus: "error", details: { duration: 30, timezone: "America/Martinique" } }] as Partial<TrainingLog>[];
  open({ sport: "running", duplicateOf: "refused-1", replaces: "refused-1" });
  expect(await screen.findByText(/18 oct.*20:30 \(Martinique\)/)).toBeTruthy();
});
