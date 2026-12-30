/* Mission R9: a watch file (GPX, TCX or FIT) read on the phone, with the website's own reader (js/core/activity-file.js). The reader is
   only loaded when a file is chosen, and the FIT one only for a FIT file. Nothing is sent. */
import * as FileSystem from "expo-file-system/legacy";
import { Fuseau, type PlaceLookup } from "../core";
import type { FilePart } from "../core/session";
import { t } from "../i18n";

/** The website reads up to 40 MB; the phone keeps its limit until a low-end one has been measured. */
export const ACTIVITY_MAX_BYTES = 15 * 1024 * 1024;
/** What the system's file chooser shows. Android does not know « .fit » nor « .tcx »: the general types let them be chosen. */
export const ACTIVITY_TYPES = ["application/gpx+xml", "application/vnd.garmin.tcx+xml", "application/vnd.ant.fit", "application/xml", "text/xml", "application/octet-stream"];

export type ActivityRead = { ok: boolean; error: string; message: string; format: "" | "gpx" | "tcx" | "fit"; damaged: boolean; /** The end of the file is missing. */ truncated?: boolean; parties: FilePart[]; ensemble: FilePart | null };
type Reader = {
  lire(source: Uint8Array | string, options?: { maxChars?: number; trace?: boolean }): ActivityRead;
  champs(sport: string, part: FilePart): Record<string, string>;
  estFit(bytes: Uint8Array): boolean;
};
// eslint-disable-next-line @typescript-eslint/no-require-imports
const reader = (): Reader => require("../core/web/activity-file.js");

const extensionOf = (name: string | null | undefined) => /\.([a-z0-9]{1,8})$/i.exec(String(name ?? "").trim())?.[1]?.toLowerCase() ?? null;
const FORMATS = ["gpx", "tcx", "fit"];
/** A name that ends with something TITAN does not read (.kml, .jpg…). Without an extension, the content decides. */
export const refusedActivity = (name: string | null | undefined) => { const ext = extensionOf(name); return !!ext && !FORMATS.includes(ext); };

/** Why a file gives no session, in one sentence. */
export function activityProblem(read: Pick<ActivityRead, "error" | "message">, name?: string | null): string {
  // The sentence of the GPX reader is written in French by a module shared with the website: it stays more precise than a general one.
  if (read.error === "gpx" && read.message) return read.message;
  if (read.error === "tropLourd") return t("session.file.tooHeavy", { max: ACTIVITY_MAX_BYTES / 1048576 });
  if (read.error === "compresse") return t("session.file.compressed");
  if (read.error === "tropLong") return t("session.file.tooLong");
  if (read.error === "pasUneSeance") return t("session.file.notSession");
  if (read.error === "vide") return t("session.file.empty");
  const ext = extensionOf(name);
  return ext && FORMATS.includes(ext) ? t("session.file.unreadableNamed", { format: ext.toUpperCase() }) : t("session.file.format");
}

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
export function bytesOf(base64: string): Uint8Array {
  const table = new Uint8Array(128);
  for (let i = 0; i < 64; i++) table[ALPHABET.charCodeAt(i)] = i;
  const text = base64.replace(/[^A-Za-z0-9+/]/g, "");
  const out = new Uint8Array(Math.floor(text.length * 3 / 4));
  for (let i = 0, at = 0; at < out.length; i += 4) {
    const n = (table[text.charCodeAt(i)]! << 18) | (table[text.charCodeAt(i + 1)]! << 12) | ((table[text.charCodeAt(i + 2)] ?? 0) << 6) | (table[text.charCodeAt(i + 3)] ?? 0);
    out[at++] = n >> 16;
    if (at < out.length) out[at++] = n >> 8;
    if (at < out.length) out[at++] = n;
  }
  return out;
}

/** `text`: the file as it is, when it is a text (GPX, TCX), for « Exporter le GPX original ». */
export async function readActivityFile(uri: string, { trace = false } = {}): Promise<ActivityRead & { text: string | null }> {
  const { lire, estFit } = reader();
  const options = { maxChars: ACTIVITY_MAX_BYTES, trace };
  const base64 = { encoding: "base64" as const };
  const head = bytesOf(await FileSystem.readAsStringAsync(uri, { ...base64, position: 0, length: 24 }));
  if (estFit(head)) return { ...lire(bytesOf(await FileSystem.readAsStringAsync(uri, base64)), options), text: null };
  if ((head[0] === 0x50 && head[1] === 0x4b) || (head[0] === 0x1f && head[1] === 0x8b)) return { ...lire(head, options), text: null };
  const text = await FileSystem.readAsStringAsync(uri);
  // The analysis is synchronous: let « Lecture du fichier… » reach the screen before it starts.
  await new Promise((resolve) => setTimeout(resolve, 0));
  return { ...lire(text, options), text };
}

/** F27: the table of places (js/vendor/tz-lookup), only opened when the track can say more than the file. It is read on the phone: nothing is sent. */
export function placeTable(part: FilePart): PlaceLookup | null {
  const ms = Date.parse(part.start ?? "");
  if (!Fuseau.lieuUtile({ ms, decalage: part.decalage, depart: Fuseau.depart(part), appareil: Fuseau.appareil() })) return null;
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  try { return require("../core/web/tz-lookup-11.8.0.js") as PlaceLookup; } catch { return null; }
}

/** The zone of a session read in a file, as the form will date it (src/core/session.ts, applyGpxImport). */
export const zoneOfPart = (part: FilePart): string =>
  Fuseau.choisir({ ms: Date.parse(part.start ?? ""), decalage: part.decalage, depart: Fuseau.depart(part), chercher: placeTable(part), appareil: Fuseau.appareil() }).zone;

/** The measures of the file that this sport can keep (heart rate, cadence, power…), as typed values. */
export const activityFields = (sport: string, part: FilePart) => reader().champs(sport, part);
