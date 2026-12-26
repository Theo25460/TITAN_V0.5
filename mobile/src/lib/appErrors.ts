/* « Envoyer un rapport » (audit 05, F10). Nothing leaves by itself: the person touches the button. What leaves is four short codes, the system,
   the version, the screen and the kind of error, added to a counter (public.titan_report_app_error_v1): never the message of the error, which
   can quote what the person typed, nor the account. */
import { Linking, Platform } from "react-native";
import { reportAppError } from "../data/api";
import { t } from "../i18n";
import { versionLine } from "./appVersion";
import { SUPPORT_EMAIL } from "./config";

export type AppErrorReport = { platform: "android" | "ios"; version: string; screen: string; code: string };
const word = (value: unknown) => /^[A-Z][A-Za-z]{0,39}$/.exec(String(value ?? ""))?.[0];

/** `stack` is React's list of components: its first own component says where the screen broke. */
export function describe(error: unknown, screen?: string, stack?: string | null): AppErrorReport {
  const kind = word((error as { name?: unknown } | null)?.name) ?? "Error";
  const where = [...String(stack ?? "").matchAll(/^\s*(?:in|at) ([A-Za-z]+)/gm)].map((m) => m[1]).find((name) => word(name) && !/^(?:View|Text|RCT|Animated)/.test(name));
  return { platform: Platform.OS === "ios" ? "ios" : "android", version: versionLine(), screen: word(screen) ?? "Unknown", code: where ? `${kind}:${where}` : kind };
}

/** false: it did not leave (offline, or the server does not have the counter yet). */
export const send = (report: AppErrorReport): Promise<boolean> => reportAppError(report).then((r) => r?.counted === true, () => false);

/** The other way, chosen by the person, who sees and sends the message from their own address. */
export const mail = (r: AppErrorReport) =>
  Linking.openURL(`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(t("common.crash.mailSubject"))}&body=${encodeURIComponent([r.platform, r.version, r.screen, r.code].join("\n"))}`);
