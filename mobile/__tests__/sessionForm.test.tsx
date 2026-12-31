/* L2 — writing a session down (SEA-05 to SEA-13, ACS-03) and starting it live (SEA-19, SEA-20): what the athlete sees and touches. */
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { TrainingLog } from "../src/core/types";
import * as drafts from "../src/data/drafts";
import { blankDraft, prefillFrom, redoFrom } from "../src/lib/entry";
import { ownerKey } from "../src/lib/storage";
import { EffortSlider } from "../src/ui/Controls";
import { declaredTeen, healthAgreed, undeclared } from "../test-fixtures/accords";
const mockAsk = jest.fn();
jest.mock("../src/lib/askHealth", () => ({ askHealth: () => mockAsk() }));

jest.setTimeout(60000);
type Bag = { logs: TrainingLog[]; routines: unknown[]; live: { sport: string; status: string } | null; liveFlag: boolean; outing: { sport: string; status: string } | null };
const bag: Bag = { logs: [], routines: [], live: null, liveFlag: true, outing: null };
const mockBag = bag;
const mockSave = jest.fn(async (d: unknown) => ({ details: { client_event_id: "e1" }, d }));
const mockPrevent = jest.fn();
const mockAlert = jest.fn();
jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: null } }) } } }));
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), usePreventRemove: (on: boolean, f: unknown) => mockPrevent(on, f) }));
jest.mock("../src/data/auth", () => ({ useOwner: () => "owner-a", useAuth: () => ({ owner: "owner-a", status: "signedIn" }) }));
jest.mock("../src/data/hooks", () => ({
  useLogs: () => ({ logs: mockBag.logs, active: mockBag.logs, confirmed: mockBag.logs }),
  usePrefs: () => ({ routines: mockBag.routines }),
  useProfile: () => ({ data: null }),
  useRecordSession: () => ({ mutateAsync: mockSave, isPending: false }),
}));
jest.mock("../src/data/live", () => ({ useLiveFlag: () => mockBag.liveFlag, useSavedLive: () => mockBag.live }));
jest.mock("../src/data/queue", () => ({ useQueue: () => ({ owner: "owner-a", items: [] }) }));
jest.mock("../src/lib/useGpsRecording", () => ({ useGpsRecording: () => (mockBag.outing ? { rec: mockBag.outing } : null) }));
jest.mock("../src/lib/haptics", () => ({ haptic: jest.fn() }));
jest.mock("../src/components/Dialog", () => ({ ...jest.requireActual("../src/components/Dialog"), Alert: { alert: (...a: unknown[]) => mockAlert(...a) } }));

/* eslint-disable @typescript-eslint/no-require-imports */
const { SafeAreaProvider } = require("react-native-safe-area-context");
const { ToastProvider } = require("../src/components/Toast");
const { SessionFormScreen } = require("../src/screens/session/SessionFormScreen");
/* eslint-enable @typescript-eslint/no-require-imports */

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } };
const nav = { navigate: jest.fn(), goBack: jest.fn(), replace: jest.fn(), setOptions: jest.fn(), setParams: jest.fn(), dispatch: jest.fn() };
const tree = (params: object) => <SafeAreaProvider initialMetrics={metrics}><ToastProvider><SessionFormScreen navigation={nav} route={{ key: "k", name: "SessionForm", params }} /></ToastProvider></SafeAreaProvider>;
const show = (params: object) => render(tree(params));
let n = 0;
const log = (sport: string, val: number, unit: string, minutes: number, details: object = {}, daysAgo = 3): TrainingLog => {
  n += 1;
  return { id: `l${n}`, client_event_id: `c${n}`, user_id: "owner-a", sport, category: "x", val, unit, xp: 100, date: new Date(Date.now() - daysAgo * 86400000).toISOString(), details: { duration: minutes, ...details }, revision: 1, syncStatus: "confirmed" } as unknown as TrainingLog;
};
const stored = async () => JSON.parse((await AsyncStorage.getItem(ownerKey("draft", "owner-a"))) ?? "null")?.draft;
const press = async (id: string) => { await act(async () => { fireEvent.press(screen.getByTestId(id)); }); };
const run = () => log("running", 8.2, "km", 45 + 6 / 60);

beforeEach(async () => {
  Object.assign(bag, { logs: [], routines: [], live: null, liveFlag: true, outing: null });
  [...Object.values(nav), mockSave, mockPrevent, mockAlert].forEach((f) => f.mockClear());
  await AsyncStorage.clear();
  await drafts.loadDrafts("owner-a");
});
afterEach(async () => { drafts.setStopwatch("owner-a", { elapsed: 0, started: null }); await drafts.discardDraft("owner-a"); });

describe("the last time, over empty fields", () => {
  test("it is said in one line, taken again with one touch, and never becomes a value by itself: saving an untouched form says what is missing, under the first field", async () => {
    bag.logs = [run()];
    show({ sport: "running" });
    expect(screen.getByTestId("distance").props).toMatchObject({ value: "", placeholder: "0" });
    expect(screen.getByTestId("duration-m").props).toMatchObject({ value: "", placeholder: "00" });
    // Changed on purpose: grey figures read as already filled in; the line above says them, the pace waits for real ones.
    expect(screen.getByTestId("pace").props.accessibilityLabel).toBe("Allure (min/km)");
    expect(screen.getByTestId("last-time").props.accessibilityLabel).toMatch(/8,2\skm, 45\smin/);
    await press("session-save");
    expect(mockSave).not.toHaveBeenCalled();
    expect(screen.getByTestId("distance-error").props.children).toMatch(/distance/i);
    await press("last-time");
    expect(screen.getByTestId("distance").props.value).toBe("8,2");
    expect(screen.getByTestId("duration-m").props.value).toBe("45");
    expect(screen.queryByTestId("last-time")).toBeNull();
  });
  test("SEA-06: no bound is written before it is passed, then only under its field", async () => {
    show({ sport: "running" });
    const bounds = /Entre |minimum|maximum|max\.|au plus/;
    expect(screen.queryAllByText(bounds)).toHaveLength(0);
    fireEvent.changeText(screen.getByTestId("distance"), "4000");
    fireEvent.changeText(screen.getByTestId("duration-m"), "40");
    await press("session-save");
    expect(screen.getByTestId("distance-error").props.children).toMatch(/\d/);
    expect(mockSave).not.toHaveBeenCalled();
    fireEvent.changeText(screen.getByTestId("distance"), "8");
    expect(screen.queryByTestId("distance-error")).toBeNull();
  });
  test("the pace follows the two numbers", () => {
    show({ sport: "running" });
    fireEvent.changeText(screen.getByTestId("distance"), "10");
    fireEvent.changeText(screen.getByTestId("duration-m"), "50");
    expect(screen.getByTestId("pace").props.accessibilityLabel).toBe("Allure (min/km) 5:00");
  });
  test("« Refaire » really fills the form", () => {
    bag.logs = [run()];
    show({ sport: "running", duplicateOf: bag.logs[0]!.id });
    expect(screen.getByTestId("distance").props.value).toBe("8,2");
    expect(screen.getByTestId("duration-m").props.value).toBe("45");
  });
  test("« Refaire » does not say again how that day felt ; a correction keeps it", () => {
    const passee = { ...run(), details: { duration: 45, bio: { rpe: 8 } } } as TrainingLog;
    const muscu = log("muscu_gym", 60, "kg", 50, { bio: { rpe: 9 }, exercises: [{ name: "Squat", kind: "weighted", setRows: [{ weight: 60, reps: 5, rir: 2 }] }] });
    const [avant, encore] = [prefillFrom(muscu, blankDraft("muscu_gym")), redoFrom(muscu, blankDraft("muscu_gym"))];
    expect([avant.rpe, avant.exercises[0]!.sets[0]!.rir, encore.rpe, encore.exercises[0]!.sets[0]]).toEqual([9, "2", null, expect.objectContaining({ weight: "60", reps: "5", rir: "" })]);
    // What is judged, not measured (the shared list of js/core/sport-contracts.js): said again too, and kept by a correction.
    const JUGEES = { sparring_intensity: 8, pain_before: 2, pain_after: 5, technical_difficulty: 7 };
    const boxe = log("boxing", 60, "min", 60, { extras: { rounds: 6, ...JUGEES } });
    expect(redoFrom(boxe, blankDraft("boxing")).extras).toEqual({ rounds: 6 });
    expect(prefillFrom(boxe, blankDraft("boxing")).extras).toEqual({ rounds: 6, ...JUGEES });
    bag.logs = [passee];
    show({ sport: "running", duplicateOf: passee.id });
    const ressenti = () => screen.UNSAFE_getByType(EffortSlider).props.value;
    expect(ressenti()).toBeNull();
    screen.unmount();
    show({ sport: "running", duplicateOf: passee.id, replaces: "owner-a:x" });
    expect(ressenti()).toBe(8);
  });
});

describe("what can be added (SEA-05)", () => {
  test("four buttons at most then « Autre », and one touch opens the measure", async () => {
    show({ sport: "trail" });
    expect(within(screen.getByTestId("adds")).getAllByRole("button").length).toBeLessThanOrEqual(5);
    expect(screen.queryByTestId("elevation")).toBeNull();
    await press("add-elevation");
    expect(screen.getByTestId("elevation")).toBeTruthy();
    expect(screen.queryByTestId("add-elevation")).toBeNull();
    await press("add-note");
    expect(screen.getByTestId("session-note")).toBeTruthy();
  });
  test("without the agreement on health data, last time's heart rate stays closed, and its field asks first (R7)", async () => {
    undeclared("owner-a");
    bag.logs = [log("trail", 8, "km", 45, { elevation: 86, extras: { avg_hr: 148 } })];
    show({ sport: "trail" });
    expect(screen.getByTestId("elevation")).toBeTruthy();
    expect(screen.queryByTestId("metric-avg_hr")).toBeNull();
  });
  /** Every measure still to add: the buttons in sight, then « Autre ». */
  const proposed = async () => {
    if (screen.queryByTestId("add-other")) await press("add-other");
    return screen.getAllByTestId(/^add-/).map((n) => n.props.testID as string);
  };
  test("13 or 14: no health value is offered; no age: one entry asks for it, then gives the field back (R7)", async () => {
    declaredTeen("owner-a");
    show({ sport: "trail" });
    let ids = await proposed();
    expect(ids).not.toContain("add-avg_hr");
    expect(ids).not.toContain("add-health");
    screen.unmount();
    undeclared("owner-a");
    show({ sport: "trail" });
    ids = await proposed();
    expect(ids).not.toContain("add-avg_hr");
    expect(ids.filter((id) => id === "add-health")).toHaveLength(1);
    mockAsk.mockImplementationOnce(async () => { healthAgreed("owner-a"); return true; });
    await press("add-health");
    expect(screen.getByTestId("metric-avg_hr")).toBeTruthy();
    expect(screen.queryByTestId("add-health")).toBeNull();
  });
  test("a measure used last time is open from the start, and empty: a grey value read as already written (changed on purpose)", () => {
    healthAgreed("owner-a");
    bag.logs = [log("trail", 8, "km", 45, { elevation: 86, extras: { avg_hr: 148 } })];
    show({ sport: "trail" });
    expect(screen.getByTestId("elevation").props).toMatchObject({ value: "", placeholder: "0" });
    expect(screen.getByTestId("metric-avg_hr").props).toMatchObject({ value: "", placeholder: "0" });
  });
  test("the GPX file is in « Autre », and nothing there lists refused formats (SEA-27)", async () => {
    show({ sport: "running" });
    expect(screen.queryByTestId("gpx-import")).toBeNull();
    await press("add-other");
    expect(within(screen.getByTestId("gpx-import")).getByText("Fichier de montre")).toBeTruthy();
    expect(screen.queryByText(/FIT|TCX|KML/)).toBeNull();
  });
});

describe("the draft", () => {
  test("each keystroke is kept on the phone, and leaving asks nothing", async () => {
    show({ sport: "running" });
    fireEvent.changeText(screen.getByTestId("distance"), "7");
    await waitFor(async () => expect((await stored())?.distance).toBe("7"));
    fireEvent.changeText(screen.getByTestId("distance"), "7,4");
    await waitFor(async () => expect((await stored())?.distance).toBe("7,4"));
    expect(mockPrevent.mock.calls.at(-1)![0]).toBe(false);
  });
  test("a form that a finished GPS recording keeps from being a draft asks before it is lost", async () => {
    await drafts.saveDraft("owner-a", { ...(await jest.requireActual("../src/core/session")).freshDraft("cycling"), distance: "20", gpsRouteId: "r1" } as never, { release: true });
    show({ sport: "running" });
    expect(screen.getByTestId("pinned-recording")).toBeTruthy();
    fireEvent.changeText(screen.getByTestId("distance"), "7");
    await waitFor(() => expect(mockPrevent.mock.calls.at(-1)![0]).toBe(true));
    expect((await stored()).sport).toBe("cycling");
  });
  test("« Changer » keeps what still means the same thing, and the draft follows the new sport", async () => {
    const first = show({ sport: "running" });
    fireEvent.changeText(screen.getByTestId("distance"), "7");
    fireEvent.changeText(screen.getByTestId("duration-m"), "40");
    await waitFor(async () => expect((await stored())?.durM).toBe("40"));
    const header = nav.setOptions.mock.calls.at(-1)![0].headerRight();
    header.props.children.props.onPress();
    expect(nav.navigate).toHaveBeenCalledWith("AllSports", { change: "running" });
    first.unmount();
    show({ sport: "trail", from: "running" });
    expect(screen.getByTestId("distance").props.value).toBe("7");
    expect(screen.getByTestId("duration-m").props.value).toBe("40");
    await waitFor(async () => expect((await stored())?.sport).toBe("trail"));
  });
});

test("« Quand » is one row, and its sheet offers now, yesterday and another day", async () => {
  show({ sport: "running" });
  expect(screen.queryByTestId("when-yesterday")).toBeNull();
  await press("when");
  await press("when-yesterday");
  await waitFor(async () => expect((await stored())?.when).toBe("yesterday"));
  expect(screen.getByTestId("when").props.accessibilityLabel).toMatch(/Hier/);
});

describe("strength", () => {
  const squat = () => log("muscu_gym", 2000, "kg", 50, { exercises: [{ name: "Squat", kind: "weighted", setRows: [{ weight: 80, reps: 10, rir: 2 }, { weight: 82.5, reps: 8, rir: 1 }] }] });
  const routine = { id: "r1", label: "Jambes", sport: "muscu_gym", exercises: [{ name: "Squat", variant: "", kind: "weighted", sets: [{ weight: "", reps: "", seconds: "", rir: "" }, { weight: "", reps: "", seconds: "", rir: "" }] }] };
  const open = () => { bag.logs = [squat()]; bag.routines = [routine]; show({ sport: "muscu_gym", routine: "r1" }); };

  test("R12: a routine of the account fills the form from the form itself, and only for the weights", async () => {
    bag.routines = [{ ...routine, exercises: [{ name: "Squat", variant: "", kind: "weighted", sets: [{ weight: "82.5", reps: "5", seconds: "", rir: "" }] }] }];
    show({ sport: "muscu_gym" });
    await press("routines-open");
    await press("routine-r1");
    await waitFor(async () => expect((await stored())?.exercises?.[0]).toMatchObject({ name: "Squat", sets: [{ weight: "82,5", reps: "5" }] }));
    expect(screen.getByTestId("routine-keep")).toBeTruthy();
    screen.unmount();
    await AsyncStorage.clear();
    show({ sport: "calisthenics" });
    expect(screen.queryByTestId("routine-tools")).toBeNull();
  });

  test("SEA-07: the last time stands on each line, and one touch copies it", () => {
    open();
    expect(nav.setOptions.mock.calls.at(-1)![0].title).toBe("Jambes");
    fireEvent.press(screen.getByTestId("exercise-0-set-1-last"));
    expect(screen.getByTestId("exercise-0-set-1-weight").props.value).toBe("82,5");
    expect(screen.getByTestId("exercise-0-set-1-reps").props.value).toBe("8");
    expect(screen.queryByTestId("rest")).toBeNull();
  });
  test("SEA-08: cells are typed on a number pad, and their value is selected when they open", () => {
    open();
    expect(screen.getByTestId("exercise-0-set-0-weight").props).toMatchObject({ keyboardType: "decimal-pad", selectTextOnFocus: true });
    expect(screen.getByTestId("exercise-0-set-0-reps").props).toMatchObject({ keyboardType: "number-pad", selectTextOnFocus: true });
  });
  test("SEA-09: a tick copies the last time in an empty line and starts the rest, outside what scrolls; ± 15 s; unticking stops it", async () => {
    open();
    await press("exercise-0-set-0-done");
    expect(screen.getByTestId("exercise-0-set-0-weight").props.value).toBe("80");
    expect(screen.getByTestId("rest-left").props.children).toBe("1:30");
    await press("rest-more");
    expect(screen.getByTestId("rest-left").props.children).toBe("1:45");
    await press("rest-less");
    expect(screen.getByTestId("rest-left").props.children).toBe("1:30");
    const inScroll = (() => { let node = screen.getByTestId("rest").parent; while (node) { if (/ScrollView/.test(String((node.type as { displayName?: string })?.displayName ?? node.type))) return true; node = node.parent; } return false; })();
    expect(inScroll).toBe(false);
    await press("exercise-0-set-0-done");
    expect(screen.queryByTestId("rest")).toBeNull();
  });
  test("SEA-10: exercises are suggested in the search only", async () => {
    bag.logs = [squat()];
    show({ sport: "muscu_gym" });
    expect(screen.queryByText("Squat")).toBeNull();
    // Before the first choice, one button and nothing to fill, as on the site.
    expect(screen.queryByTestId("exercise-0-set-0-reps")).toBeNull();
    expect(screen.queryByTestId("exercise-0-options")).toBeNull();
    await press("exercise-new");
    expect(screen.getByTestId("exercise-result-0")).toBeTruthy();
    fireEvent.changeText(screen.getByTestId("exercise-search"), "squ");
    await press("exercise-result-0");
    expect(screen.getByTestId("exercise-0-title").props.children).toMatch(/Squat/);
    expect(screen.getByTestId("exercise-0-set-0-reps")).toBeTruthy();
    expect(screen.queryByTestId("exercise-1")).toBeNull();
  });
  test("the reserve and the rest are set in the options of the exercise, not on the lines", async () => {
    open();
    expect(screen.queryByTestId("set-0-rir-2")).toBeNull();
    fireEvent.changeText(screen.getByTestId("exercise-0-set-0-reps"), "10");
    await press("exercise-0-options");
    await press("set-0-rir-2");
    await waitFor(async () => expect((await stored())?.exercises[0].sets[0].rir).toBe("2"));
    await press("exercise-rest-120");
    await waitFor(async () => expect((await stored())?.exercises[0].rest).toBe(120));
  });
  test("some filled sets ticked and others not: one question; none ticked: everything counts", async () => {
    open();
    await press("exercise-0-set-0-done");
    fireEvent.changeText(screen.getByTestId("exercise-0-set-1-weight"), "85");
    fireEvent.changeText(screen.getByTestId("exercise-0-set-1-reps"), "6");
    await press("session-save");
    expect(mockSave).not.toHaveBeenCalled();
    const [title, , buttons] = mockAlert.mock.calls.at(-1)!;
    expect(title).toBe("1 série n’est pas cochée");
    expect(buttons.map((b: { text: string }) => b.text)).toEqual(["Annuler", "Tout garder", "Retirer les séries non cochées"]);
    await act(async () => { buttons[2].onPress(); });
    expect((mockSave.mock.calls.at(-1)![0] as { exercises: { sets: unknown[] }[] }).exercises[0]!.sets).toHaveLength(1);
  });
  test("no tick at all: nothing is asked", async () => {
    open();
    fireEvent.changeText(screen.getByTestId("exercise-0-set-0-weight"), "85");
    fireEvent.changeText(screen.getByTestId("exercise-0-set-0-reps"), "6");
    await press("session-save");
    expect(mockAlert).not.toHaveBeenCalled();
    expect(mockSave).toHaveBeenCalledTimes(1);
  });
});

test("climbing: one counter per grade; the total, the best and the words follow", async () => {
  bag.logs = [log("bouldering", 90, "min", 90, { extras: { climbing_discipline: "Bloc", grade_system: "Fontainebleau bloc", max_done: "6B", successful_routes: 6 } })];
  show({ sport: "bouldering" });
  await press("grade-6A+-more");
  await press("grade-6A+-more");
  await press("grade-6B-more");
  await waitFor(async () => expect(await stored()).toMatchObject({ climbing: { successes: "3", best: "6B" }, extras: { grades: "6A+ ×2, 6B ×1" } }));
  expect(screen.getByTestId("climb-total").props.children).toBe("3 réussites, meilleure 6B");
});

describe("live (SEA-19, SEA-20)", () => {
  test("the first time the form says « Déjà faite »; after a live session it opens on « En direct »", () => {
    const first = show({ sport: "running" });
    expect(screen.getByTestId("distance")).toBeTruthy();
    first.unmount();
    bag.logs = [log("running", 8, "km", 45, { gps: { v: 1 } })];
    show({ sport: "running" });
    expect(screen.queryByTestId("distance")).toBeNull();
    expect(screen.getByTestId("direct-measures")).toBeTruthy();
  });
  test("the journal arrives after the form: it opens on « En direct » when nobody has begun; what is being written never leaves the screen", async () => {
    const late = [log("running", 8, "km", 45, { live: true })];
    const untouched = show({ sport: "running" });
    expect(screen.getByTestId("distance")).toBeTruthy();
    bag.logs = late;
    untouched.rerender(tree({ sport: "running" }));
    expect(screen.getByTestId("direct-measures")).toBeTruthy();
    untouched.unmount();
    bag.logs = [];
    const begun = show({ sport: "running" });
    await act(async () => { fireEvent.changeText(screen.getByTestId("distance"), "7"); });
    bag.logs = late;
    begun.rerender(tree({ sport: "running" }));
    expect(screen.getByTestId("distance").props.value).toBe("7");
  });
  test("« Démarrer » starts at once, with the settings of always: reach, no goal", async () => {
    show({ sport: "running", mode: "live" });
    await press("live-start");
    expect(nav.replace).toHaveBeenCalledWith("LiveSession", { sport: "running", start: { intent: "atteindre", goal: null, plan: null } });
  });
  test("the settings are a sheet nobody has to open: goal, voice, intention", async () => {
    show({ sport: "running", mode: "live" });
    expect(screen.queryByTestId("direct-goal")).toBeNull();
    await press("direct-settings");
    await press("direct-goal-distance");
    fireEvent.changeText(screen.getByTestId("direct-goal-value"), "10");
    await press("direct-intent-depasser");
    await press("live-start");
    expect(nav.replace.mock.calls.at(-1)![1].start).toMatchObject({ goal: { kind: "distance", value: 10 }, intent: "depasser" });
  });
  test("without the live flag: the GPS of the sport, or the stopwatch of the form", async () => {
    bag.liveFlag = false;
    const first = show({ sport: "running", mode: "live" });
    await press("live-start");
    expect(nav.replace.mock.calls.at(-1)![0]).toBe("GpsRecord");
    first.unmount();
    show({ sport: "yoga", mode: "live" });
    await press("live-start");
    expect(screen.getByTestId("stopwatch")).toBeTruthy();
    expect(screen.getByTestId("duration-m")).toBeTruthy();
  });
  test("another session waits on this phone: it is reached in one touch, a second one cannot start, writing stays possible", async () => {
    bag.outing = { sport: "cycling", status: "ended" };
    const first = show({ sport: "running", mode: "live" });
    expect(screen.queryByTestId("live-start")).toBeNull();
    expect(screen.getByTestId("direct-blocked").props.children).toBe("Une séance attend d’être enregistrée.");
    await press("direct-waiting");
    expect(nav.replace).toHaveBeenCalledWith("GpsRecord", { sport: "cycling" });
    await press("mode-done");
    expect(screen.getByTestId("distance")).toBeTruthy();
    first.unmount();
    bag.outing = null;
    bag.live = { sport: "yoga", status: "paused" };
    show({ sport: "running", mode: "live" });
    await press("direct-waiting");
    expect(nav.replace).toHaveBeenLastCalledWith("LiveSession", { sport: "yoga" });
  });
});

describe("once saved, nothing is left to finish", () => {
  test("« Ce sont deux séances » : the answer goes with the session and its draft goes away with it", async () => {
    bag.logs = [log("running", 5, "km", 30, {}, 0)];
    show({ sport: "running" });
    fireEvent.changeText(screen.getByTestId("distance"), "5");
    fireEvent.changeText(screen.getByTestId("duration-m"), "30");
    await waitFor(async () => expect((await stored())?.durM).toBe("30"));
    await press("session-save");
    expect(mockSave).not.toHaveBeenCalled();
    const answers = mockAlert.mock.calls.at(-1)![2] as { text: string; onPress?: () => void }[];
    await act(async () => { answers.find((a) => a.text === "Ce sont deux séances")!.onPress!(); });
    await waitFor(() => expect(nav.replace).toHaveBeenCalledWith("SessionResult", expect.anything()));
    expect(mockSave.mock.calls[0]![0]).toMatchObject({ distance: "5", distinctFrom: expect.arrayContaining([bag.logs[0]!.id]) });
    expect(await stored()).toBeUndefined();
  });
});

describe("F2: what is typed can be seen", () => {
  const race = async () => {
    show({ sport: "triathlon" });
    fireEvent.changeText(screen.getByTestId("distance"), "51,5");
    fireEvent.changeText(screen.getByTestId("duration-h"), "2");
    fireEvent.changeText(screen.getByTestId("duration-m"), "40");
    for (const [id, v] of [["swim_m", "1500"], ["bike_km", "20"], ["run_km", "10"]] as const) {
      if (!screen.queryByTestId(`metric-${id}`)) await press(`add-${id}`);
      fireEvent.changeText(screen.getByTestId(`metric-${id}`), v);
    }
    await press("session-save");
  };
  const answer = async (i: number) => { const buttons = mockAlert.mock.calls.at(-1)![2] as { onPress?: () => void }[]; await act(async () => { buttons[i]!.onPress?.(); }); };
  test("the parts of a triathlon that do not make its distance: one question, the parts or the total", async () => {
    await race();
    expect(mockSave).not.toHaveBeenCalled();
    const [title, message, buttons] = mockAlert.mock.calls.at(-1)!;
    expect(title).toBe("Quelle distance garder ?");
    expect(String(message).replace(/\s/g, " ")).toBe("Tes parties font 31,5 km, ta distance 51,5 km.");
    expect(buttons.map((b: { text: string }) => b.text.replace(/\s/g, " "))).toEqual(["Revoir la séance", "Garder 51,5 km", "Garder 31,5 km"]);
    await answer(2);
    expect(mockSave).toHaveBeenCalledTimes(1);
    expect((mockSave.mock.calls[0]![0] as { distance: string }).distance).toBe("31,5");
  });
  test("keeping the total saves it as it is, and nothing is asked twice", async () => {
    await race();
    await answer(1);
    expect(mockAlert).toHaveBeenCalledTimes(1);
    expect((mockSave.mock.calls[0]![0] as { distance: string }).distance).toBe("51,5");
  });
  test("a road run can note its climb by hand; a sky dive counts jumps", async () => {
    show({ sport: "running" });
    await press("add-elevation");
    expect(screen.getByTestId("elevation")).toBeTruthy();
    show({ sport: "skydiving" });
    expect(screen.getByLabelText(/^Sauts/)).toBeTruthy();
    show({ sport: "farmers_walk" });
    expect(screen.getByLabelText("Distance (m)")).toBeTruthy();
  });
});

describe("F6: what says whether a sport improves", () => {
  test("a football match opens on its result and its two scores; a yoga session asks for none", async () => {
    const first = show({ sport: "football" });
    expect(screen.getByLabelText("Buts marqués")).toBeTruthy();
    fireEvent.press(screen.getByLabelText("Nul"));
    await waitFor(async () => expect(await stored()).toMatchObject({ extras: { match_result: "Nul" } }));
    first.unmount();
    show({ sport: "yoga" });
    expect(screen.queryByLabelText("Nul")).toBeNull();
  });
  test("a rower counts the seconds once a duration is begun; a football match does not", () => {
    const first = show({ sport: "rowing_machine" });
    fireEvent.changeText(screen.getByTestId("duration-m"), "7");
    expect(screen.getByTestId("duration-s")).toBeTruthy();
    first.unmount();
    show({ sport: "football" });
    fireEvent.changeText(screen.getByTestId("duration-m"), "90");
    expect(screen.queryByTestId("duration-s")).toBeNull();
  });
});
