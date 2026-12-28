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
/** Des séances que le journal n'a plus : douze anciennes, et deux récentes qui attendent quand le carnet vient d'un autre compte. */
const absentes = Array.from({ length: 14 }, (_, i) => ({ ...logs[i % logs.length]!, id: `x${i}`, client_event_id: `f000000${i.toString(16)}-0000-4000-8000-000000000001`, archived_at: null, date: new Date(Date.now() - (i < 2 ? 9 + i * 4 : 60 + i * 9) * 864e5 - 5 * 36e5).toISOString() }));
const carnet = (sante: boolean) => sceller(Carnet.composer({ profile: profile as never, trainingLogs: [...logs, ...archived, ...absentes] as never }, { noms: Carnet.nomsDe({ t: null }), sante }),
  { cle: CLE, compte: etat === "ailleurs" ? "f".repeat(32) : MARQUE, nacl, signer: (m: Uint8Array) => base64url(N.sign.detached(m, secrete)) });

/** The file « chosen » on the import screen. */
export async function fichierChoisi(): Promise<string> {
  const f = await carnet(true);
  if (etat === "modifie") f.contenu.seances[0]!.valeur = 99;
  const texte = Carnet.ecrire(f);
  return etat === "abime" ? texte.slice(0, 2000) : texte;
}
/** Le lot que rend le serveur imité : les absentes reviennent, le reste y était déjà. */
const lot = (args: Record<string, unknown>) => {
  const total = logs.length + archived.length + absentes.length, attend = etat === "ailleurs" ? 2 : 0, le = new Date().toISOString();
  return { id: "b1", format: "titan_carnet", file_name: "carnet-titan.json", total_rows: total, status: "done", created_at: le, finished_at: le, withdrawn_at: null, withdraw_report: null, done_rows: total, next_row: total, processed: total, args: Object.keys(args).length,
    counts: { added: 14 - attend, linked: 0, duplicate: total - 14, skipped: attend, review: 0 }, reasons: attend ? { recent: attend } : {},
    rows: absentes.map((l, i) => ({ row: i + 1, outcome: i < attend ? "skipped" : "added", reason: i < attend ? "recent" : null, external_id: null, log_id: null, needs_review: false, withdrawn: null, session: i < attend ? null : { date: l.date, sport: l.sport, val: l.val, unit: l.unit, archived: false, corrected: false } })) };
};
export const reponseCarnet = (nom: string, args: Record<string, unknown> = {}): unknown => (/^titan_(carnet_open|carnet_rows|import_batch)_v1$/.test(nom) ? lot(args) : ({ titan_feature_flags_v1: { flags: { "screens.carnet": true } }, titan_carnet_mark_v1: MARQUE, titan_import_batches_v1: [] } as Record<string, unknown>)[nom] ?? null);
