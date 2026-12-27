/* AUD-21: capture a rendered card as a 1080×1920 PNG and hand it to Android's share sheet (Instagram, WhatsApp, Snapchat…).
   The picture stays on the phone until the person chooses where it goes; TITAN uploads nothing. */
import * as Sharing from "expo-sharing";
import type { RefObject } from "react";
import { captureRef } from "react-native-view-shot";
import { t } from "../i18n";

/** The chronicle of the Atlas (N5): as tall as its sentences, at the density of the phone. */
export async function shareAtlasImage(ref: RefObject<unknown>, title: string): Promise<void> {
  if (!ref.current) throw new Error(t("session.export.notReadyShort"));
  if (!(await Sharing.isAvailableAsync())) throw new Error(t("session.export.shareUnavailableShort"));
  await Sharing.shareAsync(await captureRef(ref, { format: "png", quality: 1, result: "tmpfile" }), { mimeType: "image/png", dialogTitle: title, UTI: "public.png" });
}

/** The character of the Profil (F23): 1080×1350, no name, no date, no place. */
export async function sharePersonnage(ref: RefObject<unknown>, title: string): Promise<void> {
  if (!ref.current) throw new Error(t("session.export.notReadyShort"));
  if (!(await Sharing.isAvailableAsync())) throw new Error(t("session.export.shareUnavailableShort"));
  await Sharing.shareAsync(await captureRef(ref, { format: "png", quality: 1, width: 1080, height: 1350, result: "tmpfile", fileName: t("personnage.imageNom") }), { mimeType: "image/png", dialogTitle: title, UTI: "public.png" });
}

export async function shareCardImage(ref: RefObject<unknown>, title = t("session.share.dialogSession")): Promise<void> {
  if (!ref.current) throw new Error(t("session.export.notReadyShort"));
  if (!(await Sharing.isAvailableAsync())) throw new Error(t("session.export.shareUnavailableShort"));
  const uri = await captureRef(ref, { format: "png", quality: 1, width: 1080, height: 1920, result: "tmpfile" });
  await Sharing.shareAsync(uri, { mimeType: "image/png", dialogTitle: title, UTI: "public.png" });
}
