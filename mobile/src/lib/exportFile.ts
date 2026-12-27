/* Writes an export to the app cache and opens the Android share sheet (save to Files, Drive, e-mail…). */
import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import { randomUUID } from "expo-crypto";
import { t } from "../i18n";

const EXPORT_TTL = 24 * 60 * 60 * 1000;

async function pruneExports(root: string, before: number) {
  const names = await FileSystem.readDirectoryAsync(root).catch(() => []);
  const expired = names.filter(name => /^\d{13}-[0-9a-f-]{36}$/i.test(name) && Number(name.slice(0, 13)) < before);
  await Promise.allSettled(expired.map(name => FileSystem.deleteAsync(root + name, { idempotent: true })));
}

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
/** The bytes of a file, in the only form this phone writes them. By blocks of 3 × 1024, so that a long report stays light. */
export function toBase64(bytes: Uint8Array): string {
  const blocks: string[] = [];
  for (let from = 0; from < bytes.length; from += 3072) {
    let block = "";
    for (let i = from; i < Math.min(bytes.length, from + 3072); i += 3) {
      const [a, b, c] = [bytes[i]!, bytes[i + 1], bytes[i + 2]];
      block += LETTERS[a >> 2]! + LETTERS[((a & 3) << 4) | ((b ?? 0) >> 4)]! + (b === undefined ? "=" : LETTERS[((b & 15) << 2) | ((c ?? 0) >> 6)]!) + (c === undefined ? "=" : LETTERS[c & 63]!);
    }
    blocks.push(block);
  }
  return blocks.join("");
}

export const shareTextFile = (name: string, contents: string, mimeType: string) => share(name, contents, mimeType, FileSystem.EncodingType.UTF8);
/** N7: a file made of bytes (the PDF of a report). */
export const shareFile = (name: string, bytes: Uint8Array, mimeType: string) => share(name, toBase64(bytes), mimeType, FileSystem.EncodingType.Base64);
async function share(name: string, contents: string, mimeType: string, encoding: FileSystem.EncodingType) {
  if (!FileSystem.cacheDirectory) throw new Error(t("session.export.storage"));
  if (!name || name === "." || name === ".." || /[/\\%?#\x00-\x1f]/.test(name)) throw new Error(t("session.export.fileName"));
  if (!(await Sharing.isAvailableAsync())) throw new Error(t("session.export.fileShareUnavailable"));
  const root = `${FileSystem.cacheDirectory}titan-exports/`;
  const now = Date.now();
  await pruneExports(root, now - EXPORT_TTL);
  const directory = `${root}${now}-${randomUUID()}/`;
  const uri = directory + name;
  await FileSystem.makeDirectoryAsync(directory, { intermediates: true });
  try {
    await FileSystem.writeAsStringAsync(uri, contents, { encoding });
  } catch (error) {
    await FileSystem.deleteAsync(directory, { idempotent: true }).catch(() => {});
    throw error;
  }
  await Sharing.shareAsync(uri, { mimeType, dialogTitle: name });
}

const csvCell = (v: unknown) => {
  const s = v === null || v === undefined ? "" : String(v);
  return /[";\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
export const toCsv = (rows: unknown[][]) => "﻿" + rows.map((r) => r.map(csvCell).join(";")).join("\n");
