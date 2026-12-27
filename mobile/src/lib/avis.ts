/* Les avis de la Cordée et des relations sur ce téléphone (N8). TITAN les confie au service d'Expo, qui les passe à Google ou à Apple. Rien ne part
   sans deux accords : le mien, dans les options, et celui du téléphone. Le texte ne porte aucun nom : il se lit sur un écran verrouillé.
   Une version construite sans TITAN_EXPO_PROJECT_ID (app.config.ts) ne sait pas en recevoir : elle ne les propose pas. */
import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { ownerRpc } from "../data/api";
import { getLocale, t } from "../i18n";
import { creerCanal } from "./notificationChannels";
import { ownerKey, readJSON, writeJSON } from "./storage";

export const CANAL_AVIS = "avis";
type Inscrit = { jeton: string; langue: string } | null;
const cle = (owner: string) => ownerKey("avis-telephone", owner);
const projet = (): string => { const v = (Constants.expoConfig?.extra as { push?: unknown } | undefined)?.push; return typeof v === "string" ? v : ""; };
/** Cette version de l'application sait-elle recevoir un avis ? */
export const avisPossibles = () => projet() !== "";
const lire = (owner: string) => readJSON<Inscrit>(cle(owner), null);
export const avisInscrit = async (owner: string) => !!(await lire(owner).catch(() => null))?.jeton;

const dire = (owner: string, jeton: string, plateforme: string | null) => ownerRpc<boolean>(owner, "titan_device_v1", { p_token: jeton, p_platform: plateforme, p_lang: getLocale() });
export async function inscrireTelephone(owner: string) {
  if (!avisPossibles()) throw new Error("PUSH_UNAVAILABLE");
  await creerCanal({ id: CANAL_AVIS, name: t("commune.avis.canal"), description: t("commune.avis.canalDetail"), importance: "DEFAULT", sound: false, vibrate: false });
  const { data: jeton } = await Notifications.getExpoPushTokenAsync({ projectId: projet() });
  await dire(owner, jeton, Platform.OS === "ios" ? "ios" : "android");
  await writeJSON(cle(owner), { jeton, langue: getLocale() });
}
/** Ce téléphone ne reçoit plus rien pour ce compte. Hors ligne, il cesse lui-même d'écouter : le serveur l'apprend au premier envoi. */
export async function oublierTelephone(owner: string) {
  const deja = await lire(owner).catch(() => null);
  if (!deja?.jeton) return;
  await AsyncStorage.removeItem(cle(owner));
  await dire(owner, deja.jeton, null).catch(() => Notifications.unregisterForNotificationsAsync().catch(() => {}));
}
/** À l'ouverture : un jeton renouvelé ou une autre langue se redit ; des notifications coupées dans le téléphone se disent aussi. */
export async function suivreTelephone(owner: string) {
  const deja = await lire(owner).catch(() => null);
  if (!deja?.jeton || !avisPossibles()) return;
  if (!(await Notifications.getPermissionsAsync()).granted) return oublierTelephone(owner);
  const { data: jeton } = await Notifications.getExpoPushTokenAsync({ projectId: projet() });
  if (jeton !== deja.jeton || getLocale() !== deja.langue) await inscrireTelephone(owner);
}
