/* The two files of the village game, delivered inside the application (assets/village, made by tools/build-village-jeu.mjs): its page, and the data
   it draws with. The web view may open no file and reach no network: we read them here and hand them over, slice by slice. */
import { Asset } from "expo-asset";
import * as FileSystem from "expo-file-system/legacy";

/** A multiple of three: each slice of base 64 is then whole on its own. */
const TRANCHE = 384 * 1024;
async function chemin(module: number): Promise<string> {
  const { localUri, uri } = await Asset.fromModule(module).downloadAsync();
  return localUri ?? uri;
}
export const lirePage = async () => FileSystem.readAsStringAsync(await chemin(require("../../../assets/village/jeu.html") as number));
/** Gives every slice in order, the next one once `donner` is done with the last: all at once, they would wait in memory as text, three times their size. Stops as soon as `encore` says no. */
export async function lireDonnees(donner: (octets: string, part: number) => Promise<void>, encore: () => boolean): Promise<void> {
  const uri = await chemin(require("../../../assets/village/donnees.bin") as number), info = await FileSystem.getInfoAsync(uri);
  if (!info.exists || !info.size) throw new Error("village: no data");
  for (let ou = 0; ou < info.size && encore(); ou += TRANCHE) {
    const octets = await FileSystem.readAsStringAsync(uri, { encoding: FileSystem.EncodingType.Base64, position: ou, length: Math.min(TRANCHE, info.size - ou) });
    if (encore()) await donner(octets, Math.min(1, (ou + TRANCHE) / info.size));
  }
}
