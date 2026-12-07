/* Before Android asks, TITAN explains (V12-08): the system prompt is the one thing the app cannot restyle, so it is never the first thing
   the person reads. Each text says what is read, what it is for, and where it goes: a GPS trace is saved privately to the account (routes, AUD-01).
   C2: texts come from the catalogue (common.permission.*) and are read when used, so they follow the app language. On iOS the last
   paragraph names iOS and where to change the choice later (Réglages › TITAN › …). iPhone has no step counter yet: its steps text
   says so instead of announcing an Android permission. */
import { Platform } from "react-native";
import { t } from "../i18n";

type Copy = { title: string; message: string; confirmLabel: string };

export const PERMISSION_COPY: { readonly steps: Copy; readonly location: Copy; readonly notifications: Copy } = {
  get steps() {
    return {
      title: t("common.permission.stepsTitle"),
      message: Platform.OS === "ios" ? t("common.permission.stepsMessageIos") : t("common.permission.stepsMessage"),
      confirmLabel: t("common.continue"),
    };
  },
  get location() {
    return {
      title: t("common.permission.locationTitle"),
      message: Platform.OS === "ios" ? t("common.permission.locationMessageIos") : t("common.permission.locationMessageAndroid"),
      confirmLabel: t("common.continue"),
    };
  },
  get notifications() {
    return {
      title: t("common.permission.notificationsTitle"),
      message: Platform.OS === "ios" ? t("common.permission.notificationsMessageIos") : t("common.permission.notificationsMessageAndroid"),
      confirmLabel: t("common.continue"),
    };
  },
};
