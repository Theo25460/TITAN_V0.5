import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import * as Application from "expo-application";
import { useState } from "react";
import { Linking, Platform } from "react-native";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { Checkbox } from "../../components/Checkbox";
import { Field } from "../../components/Field";
import { Screen } from "../../components/Screen";
import { Section } from "../../components/Section";
import { Segmented } from "../../components/Segmented";
import { T } from "../../components/Text";
import { Sports } from "../../core";
import { formatDate, t, useLocale } from "../../i18n";
import { SUPPORT_EMAIL } from "../../lib/config";
import { composeMail, FEEDBACK_MAX, problemWith, type FeedbackKind, type PlatformName, type TechnicalInfo } from "../../lib/feedback";
import type { RootParams } from "../../navigation/types";

/** The technical lines, from the real system (P2-3): Android's release and API level and the phone model, or the iOS version and
    the kind of Apple device (iOS gives no model name without another library). */
function technicalInfo(): { platform: PlatformName; info: TechnicalInfo } {
  const app = `${Application.nativeApplicationVersion ?? "?"} (${Application.nativeBuildVersion ?? "?"})`;
  if (Platform.OS === "ios") {
    const c = (Platform.constants ?? {}) as { interfaceIdiom?: string };
    const device = c.interfaceIdiom === "pad" ? "iPad" : c.interfaceIdiom === "phone" ? "iPhone" : t("settings.feedback.unknownDevice");
    return { platform: "iOS", info: { app, android: String(Platform.Version ?? "?"), device } };
  }
  const native = (Platform.OS === "android" ? Platform.constants : {}) as { Manufacturer?: string; Model?: string; Release?: string };
  return { platform: "Android", info: { app, android: `${native.Release ?? "?"} (API ${String(Platform.Version)})`, device: [native.Manufacturer, native.Model].filter(Boolean).join(" ") || t("settings.feedback.unknownDevice") } };
}

/** V11-79: a problem or an idea, written in the application and sent by the user from their mail app. No server ticket, no confirmation made up. */
export function FeedbackScreen({ route }: Partial<NativeStackScreenProps<RootParams, "Feedback">>) {
  useLocale();
  const seance = route?.params?.seance, dite = seance ? `${Sports.label(seance.sport)}, ${formatDate(seance.date, { day: "numeric", month: "long", year: "numeric" })}` : "";
  const [kind, setKind] = useState<FeedbackKind>("problem");
  const [text, setText] = useState("");
  const [withInfo, setWithInfo] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [opened, setOpened] = useState<boolean | null>(null);
  const { platform, info } = technicalInfo();
  async function send() {
    const problem = problemWith(text);
    setError(problem);
    if (problem) return;
    const mail = composeMail(kind, text, withInfo ? info : null, platform, seance ? t("settings.feedback.seanceLigne", { seance: dite, reference: seance.id }) : "");
    try {
      await Linking.openURL(mail.url);
      setOpened(true);
    } catch {
      setOpened(false);
    }
  }
  return (
    <Screen keyboard>
      <Section title={t("settings.feedback.title")}>
        <Segmented
          accessibilityLabel={t("settings.feedback.kind")}
          value={kind}
          onChange={setKind}
          options={[{ value: "problem", label: t("settings.feedback.problem") }, { value: "idea", label: t("settings.feedback.idea") }, { value: "account", label: t("settings.feedback.account") }]}
        />
        <Field
          label={kind === "problem" ? t("settings.feedback.whatHappened") : kind === "idea" ? t("settings.feedback.whatIdea") : t("settings.feedback.whatAccount")}
          hint={t("settings.feedback.hint", { max: String(FEEDBACK_MAX) })}
          value={text}
          onChangeText={(v) => { setText(v); if (error) setError(null); }}
          multiline
          numberOfLines={6}
          maxLength={FEEDBACK_MAX + 200}
          textAlignVertical="top"
          error={error}
          testID="feedback-text"
        />
        {dite ? <T variant="small" testID="feedback-seance">{t("settings.feedback.seance", { seance: dite })}</T> : null}
        <Checkbox checked={withInfo} onChange={setWithInfo} accessibilityLabel={t("settings.feedback.addInfo")}>
          <T variant="small">{platform === "iOS" ? t("settings.feedback.addInfoIos") : t("settings.feedback.addInfoAndroid")}</T>
        </Checkbox>
        {withInfo ? (
          <Card style={{ gap: 4 }}>
            <T variant="caption" tone="muted">{t("settings.feedback.added")}</T>
            <T variant="small">{t("settings.feedback.lineApp", { value: info.app })}</T>
            <T variant="small">{t("settings.feedback.lineSystem", { platform, value: info.android })}</T>
            <T variant="small">{t("settings.feedback.lineDevice", { value: info.device })}</T>
          </Card>
        ) : null}
        <Button label={t("settings.feedback.write")} icon="send" onPress={send} testID="feedback-send" accessibilityHint={t("settings.feedback.writeHint")} />
        {opened === true ? <T variant="small" tone="muted" testID="feedback-opened">{t("settings.feedback.opened")}</T> : null}
        {opened === false ? <T variant="small" tone="warn" testID="feedback-failed">{t("settings.feedback.failed", { email: SUPPORT_EMAIL })}</T> : null}
      </Section>
      <T variant="caption" tone="faint">
        {t("settings.feedback.note")}
      </T>
    </Screen>
  );
}
