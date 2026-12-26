// R6 (F5): signing out of the app keeps the live session and its pending settlement; deleting the account removes them.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { liveKey, settleKey } from "../src/data/live";
import { forgetAccountCache, ownerKey } from "../src/lib/storage";

jest.mock("../src/lib/supabase", () => ({ supabase: {} }));
const mockStore = new Map<string, string>();
jest.mock("@react-native-async-storage/async-storage", () => ({
  getItem: async (k: string) => mockStore.get(k) ?? null,
  setItem: async (k: string, v: string) => void mockStore.set(k, v),
  multiRemove: async (ks: string[]) => ks.forEach((k) => mockStore.delete(k)),
  getAllKeys: async () => [...mockStore.keys()],
}));

const seed = async (owner: string) => { for (const k of [liveKey(owner), settleKey(owner), ownerKey("profile", owner)]) await AsyncStorage.setItem(k, "{}"); };
beforeEach(async () => { mockStore.clear(); await seed("a"); await seed("b"); });

test("sign-out keeps the live session under way and the settlement the server has not received", async () => {
  await forgetAccountCache("a");
  expect([...mockStore.keys()].filter((k) => k.endsWith(":a")).sort()).toEqual([liveKey("a"), settleKey("a")].sort());
});

test("account deletion removes them, and only for that account", async () => {
  await forgetAccountCache("a", { keepQueue: false });
  expect([...mockStore.keys()].sort()).toEqual([liveKey("b"), settleKey("b"), ownerKey("profile", "b")].sort());
});
