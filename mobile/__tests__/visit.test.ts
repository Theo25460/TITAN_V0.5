import AsyncStorage from "@react-native-async-storage/async-storage";
import { loadLastVisit, saveLastVisit } from "../src/lib/visit";

test("the last visit stays on the phone, one per account, and an unknown one is null", async () => {
  await AsyncStorage.clear();
  expect(await loadLastVisit("owner-a")).toBeNull();
  await saveLastVisit("owner-a", 1_700_000_000_000);
  expect(await loadLastVisit("owner-a")).toBe(1_700_000_000_000);
  expect(await loadLastVisit("owner-b")).toBeNull();
});
