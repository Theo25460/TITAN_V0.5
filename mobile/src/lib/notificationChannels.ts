/* TITAN's Android notification channels: one per kind, so the user can mute one without losing the others, each with the TITAN
   accent, a clear name and a role-appropriate importance. Android decides the final look (icon, colour, grouping); we use only what
   the system allows: a monochrome small icon (app.config), an accent colour, channels, a group, importance, lock-screen visibility
   and action buttons. Nothing here asks for a permission.
   C2: names and descriptions are read in the app language when the channels are created (each start), so Android shows them in it. */
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { t } from "../i18n";

/** The accent of the charter, the same as in app.config.ts: Android tints the small icon with it. */
export const ACCENT = "#3DD9E8";
export const GROUP = "titan";

export type ChannelDef = { id: string; name: string; description: string; importance: "DEFAULT" | "LOW"; sound: boolean; vibrate: boolean };
/** `reminders` keeps its historical id so existing installs keep their settings. */
export const CHANNELS: Record<"reminders" | "recap" | "recording" | "rest", ChannelDef> = {
  reminders: { id: "reminders", get name() { return t("settings.channels.remindersName"); }, get description() { return t("settings.channels.remindersDescription"); }, importance: "DEFAULT", sound: false, vibrate: true },
  recap: { id: "recap", get name() { return t("settings.channels.recapName"); }, get description() { return t("settings.channels.recapDescription"); }, importance: "DEFAULT", sound: false, vibrate: false },
  recording: { id: "recording", get name() { return t("settings.channels.recordingName"); }, get description() { return t("settings.channels.recordingDescription"); }, importance: "LOW", sound: false, vibrate: false },
  rest: { id: "rest", get name() { return t("settings.channels.restName"); }, get description() { return t("settings.channels.restDescription"); }, importance: "DEFAULT", sound: true, vibrate: true },
};

export const CATEGORY_REMINDER = "titan-reminder";
export const ACTION_OPEN_SESSION = "open-session";

/** One channel, with TITAN's look. Those of CHANNELS exist from the first start; another one is created when its feature is turned on. */
export async function creerCanal(c: ChannelDef) {
  if (Platform.OS !== "android") return;
  await Notifications.setNotificationChannelAsync(c.id, {
    name: c.name,
    description: c.description,
    groupId: GROUP,
    importance: c.importance === "LOW" ? Notifications.AndroidImportance.LOW : Notifications.AndroidImportance.DEFAULT,
    lightColor: ACCENT,
    enableLights: c.importance !== "LOW",
    enableVibrate: c.vibrate,
    vibrationPattern: c.vibrate ? [0, 180, 90, 180] : undefined,
    sound: c.sound ? "default" : null,
    lockscreenVisibility: Notifications.AndroidNotificationVisibility.PRIVATE, // title only is not shown on a locked screen: private content stays private
    showBadge: false,
  }).catch(() => {});
}

export async function ensureChannels() {
  if (Platform.OS !== "android") {
    // iOS has no channels, but the reminder's action button only appears once its category is registered (E3).
    await registerCategories();
    return;
  }
  await Notifications.setNotificationChannelGroupAsync(GROUP, { name: "TITAN", description: t("settings.channels.groupDescription") }).catch(() => {});
  for (const c of Object.values(CHANNELS)) await creerCanal(c);
  await registerCategories();
}

async function registerCategories() {
  await Notifications.setNotificationCategoryAsync(CATEGORY_REMINDER, [{ identifier: ACTION_OPEN_SESSION, buttonTitle: t("settings.channels.recordAction"), options: { opensAppToForeground: true } }]).catch(() => {});
}
