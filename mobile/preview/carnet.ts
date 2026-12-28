/* Aperçu seulement : le Carnet scellé (F21), derrière #DataExport, #MonCarnet et #HistoryImport&state=intact|modifie|abime|ailleurs. La clé est
   tirée au hasard à chaque ouverture, la fonction du site est imitée ici, et rien ne sort de la page. &state=sanscle : TITAN n'a pas encore de clé. */
import { Carnet, CarnetCles, nacl } from "../src/core/carnet";
import { archived, logs, profile } from "./fixtures";
import { previewState } from "./state";

const hash = typeof window !== "undefined" ? decodeURIComponent(window.location.hash) : "", etat = (hash.match(/state=([a-z]+)/) || [])[1] ?? "intact";
export const CARNET = ["DataExport", "MonCarnet", "HistoryImport"].includes(previewState.route);
const MARQUE = "0123456789abcdef0123456789abcdef";
type Nacl = { setPRNG(f: (x: Uint8Array, n: number) => void): void; sign: { keyPair(): { publicKey: Uint8Array; secretKey: Uint8Array }; detached(m: Uint8Array, k: Uint8Array): Uint8Array } };
const base64url = (u: Uint8Array) => btoa(String.fromCharCode(...u)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const N = nacl as Nacl, sceller = (Carnet as unknown as { sceller(c: unknown, o: object): Promise<{ contenu: { seances: { valeur?: number }[] } }> }).sceller;

let secrete = new Uint8Array(64);
const CLE = "a1b2c3d4e5f60718";
if (CARNET) {
  N.setPRNG((x, n) => x.set(crypto.getRandomValues(new Uint8Array(n))));
  const paire = N.sign.keyPair();
  secrete = Uint8Array.from(paire.secretKey);
  if (etat !== "sanscle") CarnetCles.push({ id: CLE, publique: base64url(paire.publicKey) });
  const avant = globalThis.fetch;
  globalThis.fetch = (async (url: RequestInfo | URL, o?: RequestInit) => (String(url).endsWith("/carnet-sceau") ? new Response(JSON.stringify(await carnet(JSON.parse(String(o?.body)).sante)), { status: 200 }) : avant(url, o))) as typeof fetch;
}
const carnet = (sante: boolean) => sceller(Carnet.composer({ profile: profile as never, trainingLogs: [...logs, ...archived] }, { noms: Carnet.nomsDe({ t: null }), sante }),
  { cle: CLE, compte: etat === "ailleurs" ? "f".repeat(32) : MARQUE, nacl, signer: (m: Uint8Array) => base64url(N.sign.detached(m, secrete)) });

/** The file « chosen » on the import screen. */
export async function fichierChoisi(): Promise<string> {
  const f = await carnet(true);
  if (etat === "modifie") f.contenu.seances[0]!.valeur = 99;
  const texte = Carnet.ecrire(f);
  return etat === "abime" ? texte.slice(0, 2000) : texte;
}
export const reponseCarnet = (nom: string): unknown => ({ titan_feature_flags_v1: { flags: { "screens.carnet": true } }, titan_carnet_mark_v1: MARQUE, titan_import_batches_v1: [] } as Record<string, unknown>)[nom] ?? null;
