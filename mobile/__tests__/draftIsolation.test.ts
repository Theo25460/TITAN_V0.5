import AsyncStorage from "@react-native-async-storage/async-storage";
import { discardDraft, draftCleanup, loadDrafts, saveDraft } from "../src/data/drafts";
import { freshDraft, removeGpxImport } from "../src/core/session";
import { ownerKey } from "../src/lib/storage";
jest.mock("../src/data/auth", () => ({ useAuth: () => ({ owner: "b" }) }));

beforeEach(async () => { jest.useFakeTimers(); await AsyncStorage.clear(); });
afterEach(() => { jest.clearAllTimers(); jest.useRealTimers(); });

test("switching accounts during a write saves each draft under its own owner", async () => {
  const a = { ...freshDraft("running"), distance: "10" };
  const b = { ...freshDraft("cycling"), distance: "50" };
  await loadDrafts("a");
  saveDraft("a", a);
  await loadDrafts("b");
  saveDraft("b", b);
  await jest.advanceTimersByTimeAsync(300);
  expect(JSON.parse((await AsyncStorage.getItem(ownerKey("draft", "a")))!)).toMatchObject({ draft: { sport: "running", distance: "10" } });
  expect(JSON.parse((await AsyncStorage.getItem(ownerKey("draft", "b")))!)).toMatchObject({ draft: { sport: "cycling", distance: "50" } });
});

test("awaiting a draft write makes the latest edit durable without a timer", async () => {
  await loadDrafts("a");
  await saveDraft("a", { ...freshDraft("running"), note: "Dernière saisie" });
  expect(JSON.parse((await AsyncStorage.getItem(ownerKey("draft", "a")))!)).toMatchObject({ draft: { note: "Dernière saisie" } });
});

test("clearing a submitted session leaves a different draft in storage", async () => {
  await loadDrafts("a");
  const submitted = { ...freshDraft("running"), durM: "30" };
  await saveDraft("a", submitted);
  const clearSubmitted = draftCleanup("a", submitted);
  const other = { ...freshDraft("cycling"), note: "À reprendre" };
  await saveDraft("a", other);
  await clearSubmitted();
  expect(JSON.parse((await AsyncStorage.getItem(ownerKey("draft", "a")))!)).toMatchObject({ draft: { sport: "cycling", note: "À reprendre" } });
});

test("clearing the submitted draft after an account switch only removes that owner's saved copy", async () => {
  const submitted = { ...freshDraft("running"), durM: "30" };
  await loadDrafts("a");
  await saveDraft("a", submitted);
  const clearSubmitted = draftCleanup("a", submitted);
  await loadDrafts("b");
  await saveDraft("b", { ...freshDraft("cycling"), durM: "45" });
  await clearSubmitted();
  expect(await AsyncStorage.getItem(ownerKey("draft", "a"))).toBeNull();
  expect(JSON.parse((await AsyncStorage.getItem(ownerKey("draft", "b")))!)).toMatchObject({ draft: { sport: "cycling", durM: "45" } });
});

test("a late old-account draft load cannot replace the new account's pending draft", async () => {
  const original = (AsyncStorage.getItem as jest.Mock).getMockImplementation()!;
  let release!: (value: string | null) => void;
  (AsyncStorage.getItem as jest.Mock).mockImplementationOnce(() => new Promise<string | null>((r) => { release = r; }));
  const old = loadDrafts("a");
  await loadDrafts("b");
  saveDraft("b", { ...freshDraft("cycling"), distance: "50" });
  release(null);
  await old;
  await jest.advanceTimersByTimeAsync(300);
  expect(JSON.parse((await AsyncStorage.getItem(ownerKey("draft", "b")))!)).toMatchObject({ draft: { sport: "cycling", distance: "50" } });
  (AsyncStorage.getItem as jest.Mock).mockImplementation(original);
});

test("Lot A: a finished GPS recording is pinned — another sport's form cannot overwrite it, its own form can edit it", async () => {
  await loadDrafts("a");
  const run = { ...freshDraft("running"), distance: "10.02", durM: "52", gpsRouteId: "route-1" };
  await saveDraft("a", run);
  await saveDraft("a", { ...freshDraft("muscu_gym"), note: "Une série" });
  expect(JSON.parse((await AsyncStorage.getItem(ownerKey("draft", "a")))!)).toMatchObject({ draft: { sport: "running", gpsRouteId: "route-1" } });
  await saveDraft("a", { ...run, note: "Sortie du soir" }, { editing: "route-1" });
  expect(JSON.parse((await AsyncStorage.getItem(ownerKey("draft", "a")))!)).toMatchObject({ draft: { note: "Sortie du soir" } });
});

test("audit: a same-sport form opened to redo a session cannot replace a pinned recording; the recording's own form still edits and clears it", async () => {
  const stored = async () => JSON.parse((await AsyncStorage.getItem(ownerKey("draft", "f")))!);
  await loadDrafts("f");
  const run = { ...freshDraft("running"), distance: "10.02", durM: "52", gpsRouteId: "route-1" };
  expect(await saveDraft("f", run, { release: true })).toBe(true);
  // « Refaire ma dernière séance » / « Refaire cette séance »: same sport, pre-filled from an earlier session, not opened from the recording.
  expect(await saveDraft("f", { ...freshDraft("running"), distance: "5", durM: "26" })).toBe(false);
  expect(await saveDraft("f", { ...freshDraft("running"), distance: "5", durM: "26" }, { editing: "route-0" })).toBe(false);
  expect(await stored()).toMatchObject({ draft: { sport: "running", gpsRouteId: "route-1", distance: "10.02", durM: "52" } });
  // The recording's own form edits it, and « Repartir en saisie manuelle » may clear its trace.
  expect(await saveDraft("f", { ...run, note: "Sortie du soir" }, { editing: "route-1" })).toBe(true);
  expect(await saveDraft("f", removeGpxImport({ ...run, note: "Sortie du soir" }), { editing: "route-1" })).toBe(true);
  expect((await stored()).draft).toMatchObject({ distance: "10.02", note: "Sortie du soir" });
  expect((await stored()).draft.gpsRouteId).toBeUndefined();
  // Without a trace the draft is an ordinary form again: any form of the account may replace it.
  expect(await saveDraft("f", { ...freshDraft("running"), distance: "5" })).toBe(true);
});

test("Lot A: a pinned GPS recording survives the 48-hour form expiry and can still be given up explicitly", async () => {
  const run = { ...freshDraft("running"), distance: "8", durM: "40", gpsRouteId: "route-2" };
  await AsyncStorage.setItem(ownerKey("draft", "c"), JSON.stringify({ draft: run, updatedAt: Date.now() - 5 * 86400000, id: "x" }));
  await loadDrafts("c");
  // Still loaded although five days old: another sport's form therefore cannot replace it.
  await saveDraft("c", { ...freshDraft("yoga"), note: "Étirements" });
  expect(JSON.parse((await AsyncStorage.getItem(ownerKey("draft", "c")))!)).toMatchObject({ draft: { gpsRouteId: "route-2" } });
  await discardDraft("c");
  expect(await AsyncStorage.getItem(ownerKey("draft", "c"))).toBeNull();
});

test("Lot A (review): releasing a second recording never replaces a waiting one, same sport or not — the caller is told", async () => {
  await loadDrafts("d");
  const first = { ...freshDraft("running"), distance: "10", durM: "50", gpsRouteId: "route-a" };
  expect(await saveDraft("d", first, { release: true })).toBe(true);
  expect(await saveDraft("d", { ...freshDraft("cycling"), distance: "30", durM: "60", gpsRouteId: "route-b" }, { release: true })).toBe(false);
  expect(await saveDraft("d", { ...freshDraft("running"), distance: "5", durM: "25", gpsRouteId: "route-c" }, { release: true })).toBe(false);
  expect(await saveDraft("d", { ...freshDraft("running"), durM: "30" }, { release: true })).toBe(false);
  expect(JSON.parse((await AsyncStorage.getItem(ownerKey("draft", "d")))!)).toMatchObject({ draft: { gpsRouteId: "route-a", distance: "10" } });
});

test("Lot A (review): saving another sport while a recording waits still resets the stopwatch, and keeps the recording", async () => {
  await loadDrafts("e");
  await saveDraft("e", { ...freshDraft("running"), distance: "10", durM: "50", gpsRouteId: "route-a" });
  const { setStopwatch } = jest.requireActual("../src/data/drafts") as typeof import("../src/data/drafts");
  setStopwatch("e", { elapsed: 120000, started: null });
  const other = { ...freshDraft("yoga"), durM: "30" };
  await saveDraft("e", other);
  await draftCleanup("e", other)();
  expect(await AsyncStorage.getItem(ownerKey("draft-timer", "e"))).toBeNull();
  expect(JSON.parse((await AsyncStorage.getItem(ownerKey("draft", "e")))!)).toMatchObject({ draft: { gpsRouteId: "route-a" } });
});

test("a session saved before the phone has written the last edit leaves no draft behind", async () => {
  await loadDrafts("f");
  await saveDraft("f", { ...freshDraft("running"), distance: "5" });
  const submitted = { ...freshDraft("running"), distance: "5", durM: "30" };
  void saveDraft("f", submitted); // the last keystroke: « Enregistrer » is pressed while it is still being written
  await draftCleanup("f", submitted)();
  expect(await AsyncStorage.getItem(ownerKey("draft", "f"))).toBeNull();
});

test("an edit written after the session left is another draft: it stays", async () => {
  await loadDrafts("g");
  const submitted = { ...freshDraft("running"), durM: "30" };
  void saveDraft("g", submitted);
  const clear = draftCleanup("g", submitted);
  void saveDraft("g", { ...freshDraft("yoga"), durM: "20" });
  await clear();
  expect(JSON.parse((await AsyncStorage.getItem(ownerKey("draft", "g")))!)).toMatchObject({ draft: { sport: "yoga" } });
});
