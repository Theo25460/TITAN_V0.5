/* R12: keeping a strength routine from the phone, in the list shared with the website. The server is simulated with its real rule
   (supabase/migrations/20261121120000_routine_library_cap.sql): above the limit it keeps the stored list and says nothing. */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { changeRoutines, routinesOf, type RoutineChange } from "../src/core/routines";
import type { ExerciseDraft } from "../src/core/session";
import type { Profile } from "../src/core/types";
import { listProfileCopies } from "../src/data/profileCopies";
import { saveRoutine } from "../src/data/routines";

let mockOnline = true;
let mockServer: { state_version: number; is_elite: boolean; list: { id: string; label: string }[]; fail: (() => void) | null };
jest.mock("../src/lib/network", () => ({ ...jest.requireActual("../src/lib/network"), isOnline: () => mockOnline, useOnline: () => mockOnline }));
jest.mock("../src/data/auth", () => ({ useOwner: () => "u" }));
const mockProfile = () => ({ id: "u", username: "A", state_version: mockServer.state_version, is_elite: mockServer.is_elite, game_state: { user: { gymRoutines: mockServer.list } } });
const mockSent = jest.fn();
jest.mock("../src/lib/supabase", () => ({ supabase: {
  auth: { getSession: async () => ({ data: { session: { access_token: "t", user: { id: "u" } } } }) },
  from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: mockProfile(), error: null }) }) }) }),
  rpc: (name: string, p: { p_state: { user: { gymRoutines: { id: string; label: string }[] }; meta: { profileVersion: number } } }) => ({ setHeader: async () => {
    mockSent(name, p.p_state.user);
    if (mockServer.fail) { const f = mockServer.fail; mockServer.fail = null; f(); }
    if (p.p_state.meta.profileVersion !== mockServer.state_version) return { data: null, error: { message: "PROFILE_VERSION_CONFLICT", code: "PT409" } };
    const next = p.p_state.user.gymRoutines;
    if (next.length <= Math.max(mockServer.is_elite ? 20 : 5, mockServer.list.length)) mockServer.list = next;
    mockServer.state_version += 1;
    return { data: mockProfile(), error: null };
  } }),
} }));

const set = (weight: string, reps: string) => ({ weight, reps, rir: "2", seconds: "", done: true });
const squat: ExerciseDraft[] = [{ name: "Squat", variant: "", kind: "weighted", sets: [set("82,5", "5"), set("", "")] }, { name: "", variant: "", kind: "weighted", sets: [set("10", "5")] }, { name: "Gainage", variant: "coudes", kind: "hold", sets: [{ weight: "", reps: "", rir: "", seconds: "45" }] }];
const row = (k: number) => ({ id: `r${k}`, label: `Routine ${k}`, exercises: [{ name: "Squat", variant: "", kind: "weighted", setRows: [{ weight: 60, reps: 5, rir: null }] }] });
const rows = (n: number) => Array.from({ length: n }, (_, k) => row(k + 1));
const keep = (label: string, id = "new"): RoutineChange => ({ do: "keep", id, label, exercises: squat });
const run = (change: RoutineChange, from: object = mockProfile()) => { const seen = jest.fn(); return saveRoutine("u", from as unknown as Profile, change, seen).then((outcome) => ({ outcome, seen })); };
const labels = () => mockServer.list.map((r) => r.label);

beforeEach(async () => { mockOnline = true; mockServer = { state_version: 3, is_elite: false, list: rows(2), fail: null }; mockSent.mockClear(); await AsyncStorage.clear(); });

test("the shape is the website's: only the exercises that have a set, numbers, the newest first; read again it fills the form", () => {
  const next = changeRoutines(rows(1), keep("  Jambes "));
  expect(next[0]).toEqual({ id: "new", label: "Jambes", exercises: [
    { name: "Squat", variant: "", kind: "weighted", setRows: [{ weight: 82.5, reps: 5, rir: 2 }] },
    { name: "Gainage", variant: "coudes", kind: "hold", setRows: [{ weight: 0, seconds: 45, rir: null }] },
  ] });
  expect(next[1]).toBe(rows(1) && next[1]);
  expect(routinesOf(next)[0]).toMatchObject({ id: "new", label: "Jambes", exercises: [{ name: "Squat", sets: [{ weight: "82.5", reps: "5" }] }, { name: "Gainage", sets: [{ seconds: "45" }] }] });
});

test("the same name is replaced whatever its capitals, keeps its id, and an entry this version cannot read is left alone", () => {
  const strange = { id: 7, futur: true } as never, list = [row(1), strange, row(2)];
  const next = changeRoutines(list, keep("ROUTINE 2"));
  expect(next.map((r) => r.id)).toEqual(["r2", "r1", 7]);
  expect(next[2]).toBe(strange);
  expect(changeRoutines(list, { do: "rename", id: "r1", label: "Dos" }).map((r) => r.label)).toEqual(["Dos", undefined, "Routine 2"]);
  expect(changeRoutines(list, { do: "remove", id: "r1" })).toEqual([strange, row(2)]);
  expect(changeRoutines(null, keep("A"))).toHaveLength(1);
});

test("kept, renamed, removed: the server's receipt is what the phone then shows", async () => {
  const a = await run(keep("Jambes"));
  expect(a.outcome).toBe("done");
  expect(a.seen.mock.calls[0][0].game_state.user.gymRoutines[0].label).toBe("Jambes");
  expect(Object.keys(mockSent.mock.calls[0][1])).toEqual(["gymRoutines"]);
  expect((await run({ do: "rename", id: "new", label: "Bas du corps" })).outcome).toBe("done");
  expect((await run({ do: "remove", id: "r1" })).outcome).toBe("done");
  expect(labels()).toEqual(["Bas du corps", "Routine 2"]);
  expect((await run({ do: "rename", id: "r2", label: "bas du CORPS" })).outcome).toBe("taken");
});

test("five without TITAN+, twenty with it; a name already used still replaces", async () => {
  mockServer.list = rows(5);
  expect((await run(keep("Sixième"))).outcome).toBe("full");
  expect(mockSent).not.toHaveBeenCalled();
  expect((await run(keep("Routine 3"))).outcome).toBe("done");
  mockServer.is_elite = true;
  expect((await run(keep("Sixième", "n6"))).outcome).toBe("done");
  expect(mockServer.list).toHaveLength(6);
  mockServer.list = rows(20);
  expect((await run(keep("Vingt et unième", "n21"))).outcome).toBe("full");
});

test("TITAN+ ended: twelve routines stay, are renamed and removed, and none is added", async () => {
  mockServer.list = rows(12);
  expect((await run(keep("Treizième"))).outcome).toBe("full");
  expect((await run({ do: "rename", id: "r12", label: "Dos" })).outcome).toBe("done");
  expect((await run({ do: "remove", id: "r1" })).outcome).toBe("done");
  expect(mockServer.list).toHaveLength(11);
});

test("a server that silently keeps its list is not a success: the phone still believed in TITAN+", async () => {
  mockServer.list = rows(5);
  expect((await run(keep("Sixième"), { ...mockProfile(), is_elite: true })).outcome).toBe("full");
  expect(labels()).not.toContain("Sixième");
});

test("another device wrote meanwhile: the change goes on top of its list, and no copy waits in the settings", async () => {
  const old = mockProfile();
  mockServer.list = [{ id: "web", label: "Du site" }, ...rows(2)]; mockServer.state_version = 9;
  expect((await run(keep("Jambes"), old)).outcome).toBe("done");
  expect(labels()).toEqual(["Jambes", "Du site", "Routine 1", "Routine 2"]);
  expect(await listProfileCopies("u")).toEqual([]);
});

test("offline nothing is sent; a lost answer changes nothing on the phone, and the same change sent again is not doubled", async () => {
  mockOnline = false;
  expect((await run(keep("Jambes"))).outcome).toBe("offline");
  expect(mockSent).not.toHaveBeenCalled();
  mockOnline = true;
  const before = mockProfile();
  // Written, then the answer is lost.
  mockServer.fail = () => { mockServer.list = [{ id: "new", label: "Jambes" }, ...mockServer.list]; mockServer.state_version += 1; throw new Error("Network request failed"); };
  const lost = await run(keep("Jambes"), before);
  expect([lost.outcome, lost.seen.mock.calls.length]).toEqual(["error", 0]);
  expect(await listProfileCopies("u")).toEqual([]);
  expect((await run(keep("Jambes"), before)).outcome).toBe("done");
  expect(labels()).toEqual(["Jambes", "Routine 1", "Routine 2"]);
});
