import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

/* Supabase session storage backed by the Android Keystore or the iOS Keychain (expo-secure-store).
   Values are split in chunks so a long session (access + refresh token) never hits a per-entry size limit. */
const CHUNK = 1800;
/* iOS: the default (« when unlocked ») makes the Keychain unreadable while the phone is locked. An app woken in the background (the GPS
   recording runs with the screen locked) would then read no session and show the sign-in. After the first unlock since start-up the
   session stays readable, and « this device only » keeps it out of a backup restored on another iPhone. Ignored on Android. */
const OPTIONS: SecureStore.SecureStoreOptions = { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY };
const safeKey = (key: string) => key.replace(/[^A-Za-z0-9._-]/g, "_");

async function removeChunks(key: string, from: number) {
  for (let i = from; i < 64; i++) {
    const k = `${key}.${i}`;
    const exists = await SecureStore.getItemAsync(k, OPTIONS);
    if (exists === null) break;
    await SecureStore.deleteItemAsync(k, OPTIONS);
  }
}

/* E3 (C1-12) — iPhone only. The Keychain outlives the app: deleted then installed again, the app would open on the previous
   account without asking anything, on a phone that may have changed hands. AsyncStorage does not outlive the app (and is kept out of
   the iCloud backup), so its marker tells a fresh install apart: no marker -> the kept session is removed once, then the marker is
   written. A storage that cannot be read proves nothing: the session is kept. Android removes the Keystore entries itself. */
export const INSTALL_MARKER = "titan.install.v1";
let freshInstallChecked: Promise<void> | null = null;
async function purgeAfterReinstall(key: string): Promise<void> {
  if (Platform.OS !== "ios") return;
  let marker: string | null;
  try {
    marker = await AsyncStorage.getItem(INSTALL_MARKER);
  } catch {
    return;
  }
  if (marker) return;
  try {
    await SecureStore.deleteItemAsync(`${key}.n`, OPTIONS);
    await removeChunks(key, 0);
    await AsyncStorage.setItem(INSTALL_MARKER, "1");
  } catch {
    /* Nothing was promised: the next start tries again. */
  }
}
/** For tests only: forget that this process already checked. */
export const _resetInstallCheck = () => {
  freshInstallChecked = null;
};

export const secureSessionStorage = {
  async getItem(name: string): Promise<string | null> {
    const key = safeKey(name);
    freshInstallChecked ??= purgeAfterReinstall(key);
    await freshInstallChecked;
    const count = Number(await SecureStore.getItemAsync(`${key}.n`, OPTIONS));
    if (!count) return null;
    const parts: string[] = [];
    for (let i = 0; i < count; i++) {
      const part = await SecureStore.getItemAsync(`${key}.${i}`, OPTIONS);
      if (part === null) return null;
      parts.push(part);
    }
    return parts.join("");
  },
  async setItem(name: string, value: string): Promise<void> {
    const key = safeKey(name);
    // A session written before any read (sign-in on a fresh install) is never the one the check removes.
    freshInstallChecked ??= purgeAfterReinstall(key);
    await freshInstallChecked;
    const parts = value.match(new RegExp(`[\\s\\S]{1,${CHUNK}}`, "g")) ?? [""];
    for (let i = 0; i < parts.length; i++) await SecureStore.setItemAsync(`${key}.${i}`, parts[i], OPTIONS);
    await SecureStore.setItemAsync(`${key}.n`, String(parts.length), OPTIONS);
    await removeChunks(key, parts.length);
  },
  async removeItem(name: string): Promise<void> {
    const key = safeKey(name);
    await SecureStore.deleteItemAsync(`${key}.n`, OPTIONS);
    await removeChunks(key, 0);
  },
};
