/* Preview only: the game is not drawn there, except for the pictures of the stores (« magasin=1 », mocks/webview.tsx), whose tool serves these
   two files of assets/village next to the page. */
import PLACES from "../../assets/village/lots.json";
import { MAGASIN } from "../state";

const TRANCHE = 384 * 1024, places = PLACES as unknown as Record<string, [number, number]>;
let donnees: Promise<Uint8Array> | undefined;
export const adressePage = () => null;
export const lirePage = async () => (MAGASIN ? (await fetch("/village/jeu.html")).text() : "");
export async function lireDonnees(donner: (octets: string) => Promise<void>, encore: () => boolean, lot = "base") {
  if (!MAGASIN) return;
  const tout = await (donnees ??= fetch("/village/donnees.bin").then(async (r) => new Uint8Array(await r.arrayBuffer()))), [debut, taille] = places[lot]!;
  for (let ou = 0; ou < taille && encore(); ou += TRANCHE) {
    let texte = "";
    for (const o of tout.subarray(debut + ou, debut + Math.min(taille, ou + TRANCHE))) texte += String.fromCharCode(o);
    await donner(btoa(texte));
  }
}
