/* Mission R9: a watch file shared with TITAN from another application (Garmin Connect, a file manager, an e-mail…). Android gives a copy to
   expo-sharing; it is moved beside the files of the document picker, whose reader deletes it once read, and the shared data is cleared at
   once: the same file is never offered twice. Android only: the plugin of app.config.ts declares nothing on an iPhone. */
import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import { Platform } from "react-native";

export type SharedFile = { uri: string; name: string; size: number | null };
/** The address the library opens the application with. It names no screen. */
export const isShareUrl = (url: string | null | undefined) => /^titan:\/\/expo-sharing\b/.test(url ?? "");

const ears = new Set<() => void>();
/** Told when TITAN, already open, is opened again with a file. The navigation holds the only listener of addresses and passes it on. */
export function onShare(heard: () => void) { ears.add(heard); return () => { ears.delete(heard); }; }
export function shareArrived() { ears.forEach((heard) => heard()); }

export function shareWaiting(): boolean {
  if (Platform.OS !== "android") return false;
  try { return Sharing.getSharedPayloads().length > 0; } catch { return false; }
}

let turn = 0;
/** The file, ready to be read, or null when Android gave nothing readable. */
export async function takeShared(): Promise<SharedFile | null> {
  try {
    const [shared] = await Sharing.getResolvedSharedPayloadsAsync();
    // Android writes « file:/data/… » where the file system of Expo writes « file:///data/… ».
    const from = shared?.contentUri?.replace(/^file:\/(?!\/)/, "file:///");
    if (!from || !from.startsWith("file:///") || !FileSystem.cacheDirectory) return null;
    const folder = `${FileSystem.cacheDirectory}DocumentPicker/`, uri = `${folder}partage-${Date.now()}-${++turn}`;
    await FileSystem.makeDirectoryAsync(folder, { intermediates: true }).catch(() => {});
    await FileSystem.moveAsync({ from, to: uri });
    const info = await FileSystem.getInfoAsync(uri);
    return { uri, name: shared?.originalName || "", size: info.exists ? info.size : null };
  } catch {
    return null;
  } finally {
    try { Sharing.clearSharedPayloads(); } catch { /* the library forgets it by itself after a day */ }
  }
}
