/* E3 (C1-12): on iPhone the Keychain outlives the app. A fresh install (no marker in AsyncStorage) removes the kept session once. */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";

const mockStore = new Map<string, string>();
jest.mock("expo-secure-store", () => ({
  AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: 2,
  getItemAsync: jest.fn(async (k: string) => (mockStore.has(k) ? mockStore.get(k)! : null)),
  setItemAsync: jest.fn(async (k: string, v: string) => void mockStore.set(k, v)),
  deleteItemAsync: jest.fn(async (k: string) => void mockStore.delete(k)),
}));

// eslint-disable-next-line import/first
import { INSTALL_MARKER, _resetInstallCheck, secureSessionStorage } from "../src/lib/secureStorage";

const os = Platform.OS;
const keep = () => {
  mockStore.set("titan-auth.n", "2");
  mockStore.set("titan-auth.0", "old-");
  mockStore.set("titan-auth.1", "session");
};

beforeEach(async () => {
  mockStore.clear();
  await AsyncStorage.clear();
  _resetInstallCheck();
  (Platform as { OS: string }).OS = "ios";
});
afterAll(() => {
  (Platform as { OS: string }).OS = os;
});

test("iPhone, fresh install: the session kept by the Keychain is removed, once, and the marker is written", async () => {
  keep();
  expect(await secureSessionStorage.getItem("titan-auth")).toBeNull();
  expect([...mockStore.keys()]).toEqual([]);
  expect(await AsyncStorage.getItem(INSTALL_MARKER)).toBe("1");
});

test("iPhone, same install: the session is kept from one start to the next", async () => {
  await AsyncStorage.setItem(INSTALL_MARKER, "1");
  keep();
  expect(await secureSessionStorage.getItem("titan-auth")).toBe("old-session");
  _resetInstallCheck();
  expect(await secureSessionStorage.getItem("titan-auth")).toBe("old-session");
});

test("iPhone, fresh install then sign-in: the new session is not the one removed", async () => {
  keep();
  await secureSessionStorage.setItem("titan-auth", "new-session");
  expect(await secureSessionStorage.getItem("titan-auth")).toBe("new-session");
  _resetInstallCheck();
  expect(await secureSessionStorage.getItem("titan-auth")).toBe("new-session");
});

test("iPhone, storage unreadable: nothing is removed", async () => {
  keep();
  // Once only, and never restored: the storage mock is itself a jest.fn, restoring it would empty it for the next test.
  (AsyncStorage.getItem as jest.Mock).mockRejectedValueOnce(new Error("disk"));
  expect(await secureSessionStorage.getItem("titan-auth")).toBe("old-session");
  expect([...mockStore.keys()].sort()).toEqual(["titan-auth.0", "titan-auth.1", "titan-auth.n"]);
});

test("Android: nothing is checked or removed", async () => {
  (Platform as { OS: string }).OS = "android";
  keep();
  expect(await secureSessionStorage.getItem("titan-auth")).toBe("old-session");
  expect(await AsyncStorage.getItem(INSTALL_MARKER)).toBeNull();
});

test("iPhone: every Keychain entry is written readable after the first unlock and kept to this device", async () => {
  const SecureStore = require("expo-secure-store"); // eslint-disable-line @typescript-eslint/no-require-imports
  await AsyncStorage.setItem(INSTALL_MARKER, "1");
  await secureSessionStorage.setItem("titan-auth", "session");
  for (const call of (SecureStore.setItemAsync as jest.Mock).mock.calls) expect(call[2]).toEqual({ keychainAccessible: 2 });
  for (const call of (SecureStore.getItemAsync as jest.Mock).mock.calls) expect(call[1]).toEqual({ keychainAccessible: 2 });
});
