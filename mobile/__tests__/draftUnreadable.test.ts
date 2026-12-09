// E4.1 — E4-04: E2 made the draft read strict (DATA-01: after an interrupted read, a typed draft must never replace a recorded
// GPS draft). A draft that is on disk but can never be parsed then blocked every later draft of the account for good. It is now
// moved aside, byte for byte, and the account can type again; an interrupted read still blocks, as E2 wants.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { loadDrafts, saveDraft } from "../src/data/drafts";
import { ownerKey } from "../src/lib/storage";

const draft = (over: Record<string, unknown> = {}) => ({ sport: "running", distance: "10", ...over }) as never;
beforeEach(async () => { await AsyncStorage.clear(); jest.restoreAllMocks(); });

test("an unparseable draft is kept aside and no longer blocks a new draft", async () => {
  await AsyncStorage.setItem(ownerKey("draft", "u1"), "{\"draft\":{\"gpsRouteId\":\"r1\"");
  await expect(saveDraft("u1", draft())).resolves.toBe(true);
  expect(await AsyncStorage.getItem(ownerKey("draft.unreadable", "u1"))).toBe("{\"draft\":{\"gpsRouteId\":\"r1\"");
  expect(JSON.parse((await AsyncStorage.getItem(ownerKey("draft", "u1")))!)).toMatchObject({ draft: { sport: "running", distance: "10" } });
  await expect(loadDrafts("u1")).resolves.toBeUndefined();
});

test("an interrupted read still blocks the write (E2 DATA-01 unchanged)", async () => {
  const pinned = JSON.stringify({ draft: { gpsRouteId: "r2", sport: "cycling" }, updatedAt: Date.now(), id: "x" });
  await AsyncStorage.setItem(ownerKey("draft", "u2"), pinned);
  const real = (AsyncStorage.getItem as jest.Mock).getMockImplementation()!;
  (AsyncStorage.getItem as jest.Mock).mockImplementationOnce(async () => { throw new Error("read interrupted"); });
  await expect(saveDraft("u2", draft())).rejects.toThrow(/read interrupted/);
  (AsyncStorage.getItem as jest.Mock).mockImplementation(real);
  expect(await AsyncStorage.getItem(ownerKey("draft", "u2"))).toBe(pinned);
  expect(await AsyncStorage.getItem(ownerKey("draft.unreadable", "u2"))).toBeNull();
});
