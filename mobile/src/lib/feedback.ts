/* V11-79: the in-app feedback (a problem or an idea) is written here and sent by the user from their own mail app. Nothing is sent by TITAN,
   no ticket is created and nothing is confirmed on the user's behalf: the user reads the message, then sends it. Technical details
   (app, system version and phone model) are added only when the user ticks the box, and they never include the account, the e-mail or any session.
   L3: from a session's own page the message names that session, with its reference; the screen says it is joined, without the reference (PRO-23).
   C2: the subject and the labels follow the app language and name the real system (Android or iOS, P2-3). */
import { t } from "../i18n";
import { SUPPORT_EMAIL } from "./config";

/** account: the account, a payment or the personal data (L7: « Nous écrire » is the only way in). */
export type FeedbackKind = "problem" | "idea" | "account";
const SUBJECTS = { problem: "settings.feedback.subjectProblem", idea: "settings.feedback.subjectIdea", account: "settings.feedback.subjectAccount" } as const;
/** `android` holds the system version line (its historical name): Android's release and API level, or the iOS version. */
export type TechnicalInfo = { app: string; android: string; device: string };
/** The system named in the subject and in the technical lines. */
export type PlatformName = "Android" | "iOS";

export const FEEDBACK_MIN = 10;
export const FEEDBACK_MAX = 1500;

export const clean = (text: string) => text.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "").replace(/\r\n?/g, "\n").trim();

/** null when the message can be written, otherwise the sentence to show. */
export function problemWith(text: string): string | null {
  const c = clean(text);
  if (c.length < FEEDBACK_MIN) return t("settings.feedback.tooShort", { min: String(FEEDBACK_MIN) });
  if (c.length > FEEDBACK_MAX) return t("settings.feedback.tooLong", { max: String(FEEDBACK_MAX) });
  return null;
}

export function composeMail(kind: FeedbackKind, text: string, info: TechnicalInfo | null, platform: PlatformName = "Android", seance = ""): { to: string; subject: string; body: string; url: string } {
  const subject = t(SUBJECTS[kind], { platform });
  const body = [clean(text).slice(0, FEEDBACK_MAX), seance ? `\n\n${seance}` : "", info ? t("settings.feedback.infoBlock", { app: info.app, platform, system: info.android, device: info.device }) : ""].join("");
  const url = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  return { to: SUPPORT_EMAIL, subject, body, url };
}
