/* L2 (SEA-28, SEA-29): Nouvelle séance. What waits on this phone first (an outing, a live session, a draft, a refused or unsent
   session), then « Refaire », eight sports, every sport and the import of a file. Replaces recordB2 and recordPaths (the old tab with
   its modes, its sheet of a sport and its flag): each thing they proved is still proven here, or in sessionForm for the direct start. */
import { fireEvent, render, screen, within } from "@testing-library/react-native";
import fs from "node:fs";
import path from "node:path";
import { SafeAreaProvider } from "react-native-safe-area-context";
import type { TrainingLog } from "../src/core/types";
import { Sports } from "../src/core";
import { setLocaleForTests } from "../src/i18n";
import { logs as fixtures } from "../test-fixtures/data";

const mockNavigate = jest.fn();
const mockDispatch = jest.fn();
let mockGps: { rec: { sport: string; status: "recording" | "paused" | "ended"; startedAt: number } | null } | null = { rec: null };
let mockLive = false;
let mockSavedLive: { sport: string; status: string } | null = null;
let mockDraft: { sport: string } | null = null;
let mockItems: { status: "pending" | "error"; payload: object }[] = [];
let mockLogs: unknown[] = [];
let mockPrefs: { favoriteSports: string[]; routines: unknown[] } = { favoriteSports: ["running"], routines: [] };
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), useNavigation: () => ({ navigate: mockNavigate, dispatch: mockDispatch, goBack: jest.fn() }) }));
jest.mock("../src/data/auth", () => ({ useOwner: () => "owner-a" }));
jest.mock("../src/data/drafts", () => ({ useDraftSport: () => mockDraft }));
jest.mock("../src/data/queue", () => ({ useQueue: () => ({ owner: "owner-a", items: mockItems }) }));
jest.mock("../src/data/hooks", () => ({ usePrefs: () => mockPrefs, useLogs: () => ({ active: mockLogs }) }));
jest.mock("../src/lib/haptics", () => ({ haptic: jest.fn() }));
jest.mock("../src/data/live", () => ({ useLiveFlag: () => mockLive, useSavedLive: () => mockSavedLive }));
jest.mock("../src/lib/useGpsRecording", () => ({ useGpsRecording: () => mockGps }));

/* eslint-disable @typescript-eslint/no-require-imports */
const { RecordScreen } = require("../src/screens/session/RecordScreen");
const { NewSessionSheet } = require("../src/screens/session/NewSession");
const { AllSportsScreen, searchSports } = require("../src/screens/session/AllSportsScreen");
const { sessionsToRepeat } = require("../src/lib/repeat");
const { routinesOf } = require("../src/core/routines");
/* eslint-enable @typescript-eslint/no-require-imports */

const metrics = { frame: { x: 0, y: 0, width: 412, height: 915 }, insets: { top: 0, bottom: 0, left: 0, right: 0 } };
const show = (node = <RecordScreen />) => render(<SafeAreaProvider initialMetrics={metrics}>{node}</SafeAreaProvider>);
const startedAt = new Date(2026, 11, 7, 7, 30).getTime();
const ids = (re: RegExp) => screen.getAllByTestId(re).map((n) => n.props.testID as string);
beforeEach(() => {
  mockNavigate.mockClear(); mockDispatch.mockClear();
  mockGps = { rec: null }; mockLive = false; mockSavedLive = null; mockDraft = null; mockItems = []; mockLogs = [];
  mockPrefs = { favoriteSports: ["running"], routines: [] };
});
afterEach(() => setLocaleForTests("fr"));

describe("an outing kept on this phone comes first", () => {
  test.each([
    ["recording", "Séance en cours"],
    ["paused", "Séance en pause"],
    ["ended", "Séance à enregistrer"],
  ] as const)("%s: its exact state, its sport, its start, then one touch back to it", (status, title) => {
    mockGps = { rec: { sport: "running", status, startedAt } };
    show();
    const row = screen.getByTestId("record-outing-open");
    expect(within(row).getByText(title)).toBeTruthy();
    expect(within(row).getByText("Course à pied, commencée à 07:30")).toBeTruthy();
    fireEvent.press(row);
    expect(mockNavigate).toHaveBeenCalledTimes(1);
    expect(mockNavigate).toHaveBeenLastCalledWith("GpsRecord", { sport: "running" });
  });

  test("it sits above everything else, a live session, a draft and what is not sent just after", () => {
    mockGps = { rec: { sport: "cycling", status: "recording", startedAt } };
    mockLive = true; mockSavedLive = { sport: "muscu_gym", status: "active" }; mockDraft = { sport: "yoga" }; mockItems = [{ status: "pending", payload: {} }]; mockLogs = fixtures;
    show();
    const order = screen.UNSAFE_root.findAll((n) => typeof n.type === "string" && typeof n.props.testID === "string").map((n) => n.props.testID as string);
    const at = (id: string) => order.indexOf(id);
    expect(at("record-outing-open")).toBeGreaterThan(-1);
    expect([at("record-outing-open"), at("live-resume"), at("record-draft"), at("record-pending"), at("record-repeat"), at("sport-running"), at("record-gpx")]).toEqual([...[at("record-outing-open"), at("live-resume"), at("record-draft"), at("record-pending"), at("record-repeat"), at("sport-running"), at("record-gpx")]].sort((a, b) => a - b));
  });

  test("no outing, or the recording not read yet: nothing is said", () => {
    show();
    expect(screen.queryByTestId("record-waiting")).toBeNull();
    mockGps = null;
    show();
    expect(screen.queryByTestId("record-waiting")).toBeNull();
    expect(screen.queryByText(/en cours/)).toBeNull();
  });

  test("a recording of a sport the catalogue does not know is not offered", () => {
    mockGps = { rec: { sport: "sport_inexistant_xyz", status: "recording", startedAt } };
    show();
    expect(screen.queryByTestId("record-outing-open")).toBeNull();
  });
});

describe("a live session, a draft, a session not sent", () => {
  test("a live session is resumed in one touch, and said finished when it is", () => {
    mockLive = true; mockSavedLive = { sport: "muscu_gym", status: "active" };
    const view = show();
    fireEvent.press(within(screen.getByTestId("live-resume")).getByText("Séance en cours"));
    expect(mockNavigate).toHaveBeenLastCalledWith("LiveSession", { sport: "muscu_gym" });
    view.unmount();
    mockSavedLive = { sport: "muscu_gym", status: "ended" };
    show();
    expect(within(screen.getByTestId("live-resume")).getByText("Séance à enregistrer")).toBeTruthy();
  });
  test("never shown while the server keeps live sessions closed", () => {
    mockSavedLive = { sport: "muscu_gym", status: "active" };
    show();
    expect(screen.queryByTestId("live-resume")).toBeNull();
  });
  test("the draft is one touch away, in the form of its sport", () => {
    mockDraft = { sport: "yoga" };
    show();
    expect(screen.getByTestId("record-draft").props.accessibilityLabel).toBe("Séance à terminer, Yoga");
    fireEvent.press(screen.getByTestId("record-draft"));
    expect(mockNavigate).toHaveBeenLastCalledWith("SessionForm", { sport: "yoga" });
  });
  test("a session kept on the phone is announced without any XP claim, and opens the list", () => {
    mockItems = [{ status: "pending", payload: {} }];
    show();
    const line = screen.getByTestId("record-pending");
    expect(line.props.accessibilityLabel).toBe("1 séance à envoyer, Envoi dès que tu as du réseau.");
    expect(line.props.accessibilityLabel).not.toMatch(/XP/);
    fireEvent.press(line);
    expect(mockNavigate).toHaveBeenLastCalledWith("Pending", undefined);
  });
  test("a refused session is named as such, before the ones that wait", () => {
    mockItems = [{ status: "error", payload: {} }, { status: "pending", payload: {} }];
    show();
    expect(screen.getByTestId("record-pending").props.accessibilityLabel).toMatch(/^1 séance à corriger/);
  });
});

describe("Refaire", () => {
  const now = Date.parse("2026-12-20T12:00:00Z");
  const log = (id: string, sport: string, days: number, extra: Partial<TrainingLog> = {}) => ({ id, client_event_id: id, sport, date: new Date(now - days * 86400000).toISOString(), val: 8, unit: "km", details: { duration: 45 }, syncStatus: "confirmed", xp: 1, ...extra }) as TrainingLog;
  const exercises = [{ name: "Squat", kind: "weighted", setRows: [{ weight: 100, reps: 5 }] }, { name: "Dips", kind: "bodyweight", sets: 2, reps: 8 }];

  test("the most frequent sports of the last eight weeks, the latest session of each", () => {
    const list = [log("y", "yoga", 1, { unit: "min", val: 30 }), log("r3", "running", 2, { val: 8 }), log("c1", "cycling", 3), log("r2", "running", 9), log("c0", "cycling", 12), log("r1", "running", 20), ...Array.from({ length: 9 }, (_, i) => log(`o${i}`, "swimming", 57 + i))];
    const r = sessionsToRepeat(list, [], now);
    expect(r.map((x: { params: { duplicateOf: string } }) => x.params.duplicateOf)).toEqual(["r3", "c1", "y"]);
    expect(r[0]).toMatchObject({ key: "repeat-running", name: "Course", detail: "8 km, 45 min" });
    expect(r[2].detail).toBe("30 min");
  });
  test("one place is kept for the strength routines, which fill what is left", () => {
    const routines = routinesOf([{ id: "a", label: "Haut du corps", exercises }, { id: "b", label: "Jambes", exercises }]);
    const list = [log("1", "running", 1), log("2", "cycling", 2), log("3", "yoga", 3)];
    expect(sessionsToRepeat(list, routines, now).map((x: { key: string }) => x.key)).toEqual(["repeat-running", "repeat-cycling", "routine-a"]);
    expect(sessionsToRepeat([], routines, now).map((x: { name: string; detail: string }) => `${x.name}, ${x.detail}`)).toEqual(["Haut du corps, 2 exercices", "Jambes, 2 exercices"]);
  });
  test("after a long break the latest sessions are still offered; without a journal there is nothing", () => {
    expect(sessionsToRepeat([log("old", "running", 200)], [], now).map((x: { key: string }) => x.key)).toEqual(["repeat-running"]);
    expect(sessionsToRepeat([], [], now)).toEqual([]);
  });
  test("a routine read from the profile keeps its exercises and sets; broken entries are left out", () => {
    const [r] = routinesOf([null, { id: 3 }, { id: "x", label: " ", exercises }, { id: "e", label: "Vide", exercises: [] }, { id: "a", label: "Haut", exercises }]);
    expect(r).toEqual({ id: "a", label: "Haut", exercises: [{ name: "Squat", variant: "", kind: "weighted", sets: [{ weight: "100", reps: "5", rir: "", seconds: "" }] }, { name: "Dips", variant: "", kind: "bodyweight", sets: [{ weight: "", reps: "8", rir: "", seconds: "" }, { weight: "", reps: "8", rir: "", seconds: "" }] }] });
    expect(routinesOf("nothing")).toEqual([]);
  });
  test("a tile opens the filled form, a routine too: nothing is recorded before the form is saved", () => {
    mockLogs = fixtures;
    mockPrefs = { favoriteSports: [], routines: routinesOf([{ id: "a", label: "Haut du corps", exercises }]) };
    show();
    const [first] = sessionsToRepeat(fixtures, mockPrefs.routines);
    const tile = screen.getByTestId(first.key);
    expect(tile.props.accessibilityLabel).toMatch(/^Refaire : /);
    fireEvent.press(tile);
    expect(mockNavigate).toHaveBeenLastCalledWith("SessionForm", first.params);
    fireEvent.press(screen.getByTestId("routine-a"));
    expect(mockNavigate).toHaveBeenLastCalledWith("SessionForm", { sport: "muscu_gym", routine: "a" });
  });
});

describe("sports, every sport, a file", () => {
  test("a new account: eight usual sports, no « Refaire »; one touch opens the form", () => {
    mockPrefs = { favoriteSports: [], routines: [] };
    show();
    expect(ids(/^sport-/)).toEqual(Sports.POPULAR.slice(0, 8).map((s) => `sport-${s}`));
    expect(screen.queryByTestId("record-repeat")).toBeNull();
    fireEvent.press(screen.getByTestId("sport-running"));
    expect(mockNavigate).toHaveBeenLastCalledWith("SessionForm", { sport: "running" });
    // The short word is shown, the whole name is said.
    expect(within(screen.getByTestId("sport-muscu_gym")).getByText("Muscu")).toBeTruthy();
    expect(screen.getByTestId("sport-muscu_gym").props.accessibilityLabel).toBe("Musculation en salle");
  });
  test("their own sports come first, then the usual ones, without a double", () => {
    mockPrefs = { favoriteSports: ["fencing", "running"], routines: [] };
    mockLogs = [{ id: "1", sport: "bouldering", date: new Date().toISOString(), val: 1, unit: "h", details: {} }];
    show();
    const list = ids(/^sport-/);
    expect(list.slice(0, 3)).toEqual(["sport-fencing", "sport-running", "sport-bouldering"]);
    expect(new Set(list).size).toBe(8);
  });
  test("« Tous » opens the search; « Importer » opens the form of a sport of distance with the file chooser", () => {
    show();
    fireEvent.press(screen.getByTestId("record-choose-sport"));
    expect(mockNavigate).toHaveBeenLastCalledWith("AllSports", undefined);
    expect(screen.getByTestId("record-gpx").props.accessibilityLabel).toBe("Importer un fichier GPX ou de montre");
    fireEvent.press(screen.getByTestId("record-gpx"));
    expect(mockNavigate).toHaveBeenLastCalledWith("SessionForm", { sport: "running", importGpx: true });
  });
  test("the budget of the screen: twenty commands at most, thirty-five words", () => {
    mockLogs = fixtures;
    show(<NewSessionSheet />);
    expect(screen.getAllByRole("button").length).toBeLessThanOrEqual(20);
    const said = screen.UNSAFE_root.findAll((n) => n.type === ("Text" as never)).flatMap((n) => [n.props.children].flat(3).filter((c) => typeof c === "string")).join(" ");
    expect(said.split(/[\s\u00a0]+/).filter((w) => /\p{L}/u.test(w)).length).toBeLessThanOrEqual(35);
  });
  test("in the sheet, the destination takes the place of the sheet", () => {
    show(<NewSessionSheet />);
    expect(screen.getByText("Nouvelle séance")).toBeTruthy();
    fireEvent.press(screen.getByTestId("sport-running"));
    expect(mockNavigate).not.toHaveBeenCalled();
    expect(mockDispatch).toHaveBeenCalledWith(expect.objectContaining({ type: "REPLACE", payload: { name: "SessionForm", params: { sport: "running" } } }));
  });
  test("no screen reads the flag of the old trial, and the words of the old tab are gone", () => {
    for (const f of ["RecordScreen.tsx", "NewSession.tsx", "AllSportsScreen.tsx", "SessionFormScreen.tsx"]) expect(fs.readFileSync(path.join(__dirname, "../src/screens/session", f), "utf8")).not.toMatch(/nav_b1|NAV_B1/);
  });
});

describe("every sport", () => {
  const nav = { replace: jest.fn(), popTo: jest.fn() };
  const open = (params?: object) => show(<AllSportsScreen navigation={nav} route={{ key: "a", name: "AllSports", params }} />);
  beforeEach(() => { nav.replace.mockClear(); nav.popTo.mockClear(); });

  test("a rare sport is found with three letters and opens its form", () => {
    open();
    for (const [letters, id] of [["bia", "biathlon"], ["cur", "curling"], ["pét", "petanque"], ["esc", "fencing"]] as const) {
      fireEvent.changeText(screen.getByTestId("sport-search"), letters);
      expect(screen.getByTestId(`sport-result-${id}`)).toBeTruthy();
    }
    fireEvent.press(screen.getByTestId("sport-result-fencing"));
    expect(nav.replace).toHaveBeenCalledWith("SessionForm", { sport: "fencing" });
  });
  test("each of the 260 sports is found with the first three letters of its name, in the three languages", () => {
    for (const locale of ["fr", "en", "de"] as const) {
      setLocaleForTests(locale);
      const all = Sports.all();
      expect(all).toHaveLength(260);
      const lost = all.filter((s) => !searchSports(s.label.replace(/[^\p{L}\d]/gu, "").length < 3 ? s.label : s.label.slice(0, 3)).items.some((x: { id: string }) => x.id === s.id)).map((s) => `${locale} ${s.label}`);
      expect(lost).toEqual([]);
    }
  });
  test("without a word the whole catalogue is there, by family", () => {
    open();
    expect(screen.getByText("Endurance")).toBeTruthy();
    const list = screen.UNSAFE_getByType(jest.requireActual("react-native").SectionList);
    expect(list.props.sections.flatMap((s: { data: unknown[] }) => s.data)).toHaveLength(260);
  });
  test("a word that matches nothing says what to do; a close spelling says it is close", () => {
    open();
    fireEvent.changeText(screen.getByTestId("sport-search"), "qqqqqq");
    expect(screen.getByText("Aucun sport trouvé. Essaie un autre mot.")).toBeTruthy();
    fireEvent.changeText(screen.getByTestId("sport-search"), "badmington");
    expect(screen.getByText("Aucun sport à ce nom exact. Voici les plus proches.")).toBeTruthy();
    expect(screen.getByTestId("sport-result-badminton")).toBeTruthy();
  });
  test("F36: everyday words find a sport, in the three languages", () => {
    for (const [locale, words] of [
      ["fr", { "vélo de route": "cycling_road", "salle de sport": "muscu_gym", cardio: "hiit", "marche rapide": "walking" }],
      ["en", { "road bike": "cycling_road", gym: "muscu_gym", cardio: "hiit", "brisk walk": "walking", "e-bike": "cycling", "strength training": "muscu_gym" }],
      ["de", { Rennrad: "cycling_road", Fitnessstudio: "muscu_gym", Cardio: "hiit", Krafttraining: "muscu_gym", "E-Bike": "cycling", "schnelles Gehen": "walking" }],
    ] as const) {
      setLocaleForTests(locale);
      for (const [word, id] of Object.entries(words)) {
        const { items, near } = searchSports(word);
        expect([locale, word, near, items.slice(0, 4).some((x: { id: string }) => x.id === id)]).toEqual([locale, word, false, true]);
      }
    }
  });
  test("F36: a sport the catalogue does not have is recorded as « Autre sport », with the word typed in the note", () => {
    open();
    fireEvent.changeText(screen.getByTestId("sport-search"), "trottinette");
    expect(screen.getByText("Autre sport")).toBeTruthy();
    fireEvent(screen.getByTestId("sport-search"), "submitEditing");
    expect(nav.replace).not.toHaveBeenCalled();
    fireEvent.press(screen.getByTestId(`sport-result-${Sports.OTHER}`));
    expect(nav.replace).toHaveBeenCalledWith("SessionForm", { sport: "autre_sport", note: "trottinette" });
    // A sport found as typed needs no way out.
    fireEvent.changeText(screen.getByTestId("sport-search"), "yoga");
    expect(screen.queryByTestId(`sport-result-${Sports.OTHER}`)).toBeNull();
    for (const [locale, name] of [["en", "Other sport"], ["de", "Andere Sportart"]] as const) { setLocaleForTests(locale); expect(Sports.label(Sports.OTHER)).toBe(name); expect(searchSports(name).items.some((x: { id: string }) => x.id === Sports.OTHER)).toBe(false); }
  });
  test("opened from the form, it changes the sport of the form instead of piling a second one", () => {
    open({ change: "running" });
    fireEvent.changeText(screen.getByTestId("sport-search"), "yoga");
    fireEvent.press(screen.getByTestId("sport-result-yoga"));
    expect(nav.popTo).toHaveBeenCalledWith("SessionForm", { sport: "yoga", from: "running" });
  });
});
