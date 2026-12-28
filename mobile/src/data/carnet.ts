/* F21 — « Mon carnet » on the phone. The seal comes from the website's own function (carnet-sceau), which reads the account with the person's
   token; it is checked here before it is announced. Without it, the same carnet is written here, unsealed, and the screen says so.
   Nothing is kept on the phone: the file goes to the share sheet, and that is all. */
import * as Crypto from "expo-crypto";
import { Migration, type MigrationCarnet } from "../core";
import { Carnet, CarnetCles, nacl, type CarnetBrut, type CarnetOutils, type CarnetVerdict } from "../core/carnet";
import { CATALOGS } from "../i18n/messages";
import { SITE_URL } from "../lib/config";
import { assertOwner, carnetMark, exportOwnData, siteFunction } from "./api";

export const LIRE_URL = `${SITE_URL}/lire-mon-carnet`;
const PAGE = "/assets/carnet/lire-mon-carnet-titan.html";
export const PAGE_NOM = "lire-mon-carnet-titan.html";
export const CARNET_MAX = 30 * 1024 * 1024;

const outils = (): CarnetOutils => ({ nacl, cles: CarnetCles, hacher: (text) => Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA512, text) });

/** What TITAN can promise before writing: a seal, or why there will be none. */
export type Promesse = "scelle" | "sansCle" | "horsLigne";
export const promesse = (online: boolean): Promesse => (!CarnetCles.some((c) => !c.jusque && !c.perdue) ? "sansCle" : online ? "scelle" : "horsLigne");

export type CarnetPret = { texte: string; n: number; verdict: CarnetVerdict; source: "compte" | "appareil" };

export async function carnetScelle(owner: string, sante: boolean): Promise<CarnetPret> {
  const r = await siteFunction(owner, "carnet-sceau", { sante }, undefined, 60000);
  if (r.status !== 200 || !r.body) throw Object.assign(new Error("CARNET_SCEAU"), { code: r.body?.code });
  const texte = Carnet.ecrire(r.body), file = Carnet.lire(texte), verdict = await Carnet.verifier(file, outils());
  if (verdict.etat !== "scelle") throw new Error("CARNET_SCEAU");
  await assertOwner(owner);
  return { texte, n: Carnet.seancesDe(file).length, verdict, source: "compte" };
}

/** The French words of the Atlas: a carnet is written in one language, the one of the server. */
function phrase(key: string, values: Record<string, unknown> = {}): string {
  const m = (CATALOGS.fr as Record<string, unknown>)[`atlas.${key}`], text = typeof m === "string" ? m : (m as { other?: string } | undefined)?.other ?? "";
  return text.replace(/\{(\w+)\}/g, (_, k: string) => String(values[k] ?? ""));
}
/** The same carnet without a seal: from the account, or from this phone when the account does not answer. */
export async function carnetLibre(owner: string, sante: boolean, online: boolean, ici: CarnetBrut): Promise<CarnetPret> {
  const compte = online ? await exportOwnData(owner).catch(() => null) : null, entier = compte?.userId === owner;
  const source = entier ? "compte" : "appareil";
  const file = Carnet.fichier(Carnet.composer(entier ? compte : ici, { noms: Carnet.nomsDe({ t: phrase }), source, sante }));
  if (online) await assertOwner(owner);
  return { texte: Carnet.ecrire(file), n: Carnet.seancesDe(file).length, verdict: { etat: "libre" }, source };
}

/** The reading page in one file, to keep beside the carnet. */
export async function pageDeLecture(network: typeof fetch = fetch): Promise<string> {
  const r = await network(`${SITE_URL}${PAGE}`, { headers: { Accept: "text/html" } }), text = r.ok ? await r.text() : "";
  if (!/^<!doctype html>/i.test(text) || !text.includes("TitanCarnetScelle")) throw new Error("CARNET_PAGE");
  return text;
}

export type CarnetLu = MigrationCarnet & { /** The file holds health measures. */ sante: boolean };
/** Before an import: the seal, checked on this phone, and what this account can bring back. Throws with a code when the file cannot be read. */
export async function verdictDe(owner: string, texte: string): Promise<CarnetLu> {
  const dit = await Migration.carnet(texte, { ...outils(), marque: () => carnetMark(owner) });
  return { ...dit, sante: !dit.refus && Carnet.seancesDe(Carnet.lire(texte)).some((s) => Carnet.SANTE.some((k) => s.details?.extras?.[k] !== undefined)) };
}
