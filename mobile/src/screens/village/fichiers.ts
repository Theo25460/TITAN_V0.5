/* The two files of the village game, delivered inside the application (assets/village, made by tools/build-village-jeu.mjs): its page, and the data
   it draws with, the base first, then one part per resident, level, damage… (« lots »). The web view may open no file and reach no network: we read them here and hand them over, slice by slice. */
import { Image, Platform } from "react-native";
import { Asset } from "expo-asset";
import * as FileSystem from "expo-file-system/legacy";
import PLACES from "../../../assets/village/lots.json";
import PLACES_AVANT from "../../../assets/villageavant/lots.json";

/** MESURE : la version d'avant l'allègement (a165b6cf2), dans la même application. */
let avant = false;
export const versionAvant = (oui: boolean) => { avant = oui; };

/** A multiple of three: each slice of base 64 is then whole on its own. */
const TRANCHE = 384 * 1024;
async function chemin(module: number): Promise<string> {
  const { localUri, uri } = await Asset.fromModule(module).downloadAsync();
  return localUri ?? uri;
}
/** The same page, where Android opens it inside the application by itself, without any access to files (« android_res » is not one). Given as text, React Native
    keeps two copies of its 2 MB outside its engine at each visit, and gives them back late (fifty visits measured on 30/12/2026). null: iPhone, or a development server. */
export function adressePage(): string | null {
  const nom = Platform.OS === "android" ? Image.resolveAssetSource((avant ? require("../../../assets/villageavant/jeu.html") : require("../../../assets/village/jeu.html")) as number)?.uri : null;
  return nom && /^\w+$/.test(nom) ? `file:///android_res/raw/${nom}.html` : null;
}
export const lirePage = async () => FileSystem.readAsStringAsync(await chemin((avant ? require("../../../assets/villageavant/jeu.html") : require("../../../assets/village/jeu.html")) as number));
/** Where each part is in the file: [start, length]. */
const lieux = () => (avant ? PLACES_AVANT : PLACES) as unknown as Record<string, [number, number]>;
/** Gives every slice of the base, or of one part, in order, the next one once `donner` is done with the last: all at once, they would wait in memory as text, three times their size. Stops as soon as `encore` says no. */
export async function lireDonnees(donner: (octets: string) => Promise<void>, encore: () => boolean, lot = "base"): Promise<void> {
  const places = lieux(), place = Object.hasOwn(places, lot) ? places[lot]! : null;
  if (!place) throw new Error("village: no such part");
  const uri = await chemin((avant ? require("../../../assets/villageavant/donnees.bin") : require("../../../assets/village/donnees.bin")) as number), [debut, taille] = place;
  for (let ou = 0; ou < taille && encore(); ou += TRANCHE) {
    const octets = await FileSystem.readAsStringAsync(uri, { encoding: FileSystem.EncodingType.Base64, position: debut + ou, length: Math.min(TRANCHE, taille - ou) });
    if (!octets) throw new Error("village: no data");
    if (encore()) await donner(octets);
  }
}
