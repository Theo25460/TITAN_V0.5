import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import * as Application from "expo-application";
import { useState } from "react";
import { Linking, Platform, View } from "react-native";
import { Checkbox } from "../../components/Checkbox";
import { Screen } from "../../components/Screen";
import { Sports } from "../../core";
import { formatDate, t, useLocale } from "../../i18n";
import { SUPPORT_EMAIL } from "../../lib/config";
import { composeMail, FEEDBACK_MAX, problemWith, type FeedbackKind, type PlatformName, type TechnicalInfo } from "../../lib/feedback";
import type { RootParams } from "../../navigation/types";
import { Button } from "../../ui/Button";
import { Segmented, TextField } from "../../ui/Controls";
import { Txt } from "../../ui/Txt";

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
  // One sentence at a time (AID-03): what the button does, then what is left to do, or the address when no mail app answers.
  const [said, id, tone] = opened === null ? ([t("settings.feedback.note"), "feedback-note"] as const)
    : opened ? ([t("settings.feedback.opened"), "feedback-opened"] as const) : ([t("settings.feedback.failed", { email: SUPPORT_EMAIL }), "feedback-failed", "attention"] as const);
  return (
    <Screen keyboard>
      <Segmented
        label={t("settings.feedback.kind")}
        value={kind}
        onChange={setKind}
        options={[{ value: "problem", label: t("settings.feedback.problem") }, { value: "idea", label: t("settings.feedback.idea") }, { value: "account", label: t("settings.feedback.account") }]}
      />
      <TextField
        label={kind === "problem" ? t("settings.feedback.whatHappened") : kind === "idea" ? t("settings.feedback.whatIdea") : t("settings.feedback.whatAccount")}
        value={text}
        onChangeText={(v) => { setText(v); if (error) setError(null); }}
        multiline
        numberOfLines={6}
        maxLength={FEEDBACK_MAX + 200}
        textAlignVertical="top"
        error={error ?? undefined}
        testID="feedback-text"
      />
      {dite ? <Txt as="secondary" testID="feedback-seance">{t("settings.feedback.seance", { seance: dite })}</Txt> : null}
      <Checkbox checked={withInfo} onChange={setWithInfo} accessibilityLabel={t("settings.feedback.addInfo")}>
        <Txt as="secondary">{platform === "iOS" ? t("settings.feedback.addInfoIos") : t("settings.feedback.addInfoAndroid")}</Txt>
      </Checkbox>
      {withInfo ? (
        <View style={{ gap: 4 }}>
          <Txt as="label">{t("settings.feedback.added")}</Txt>
          <Txt as="secondary">{t("settings.feedback.lineApp", { value: info.app })}</Txt>
          <Txt as="secondary">{t("settings.feedback.lineSystem", { platform, value: info.android })}</Txt>
          <Txt as="secondary">{t("settings.feedback.lineDevice", { value: info.device })}</Txt>
        </View>
      ) : null}
      <Button label={t("settings.feedback.write")} onPress={send} testID="feedback-send" accessibilityHint={t("settings.feedback.writeHint")} />
      <Txt as="secondary" tone={tone} accessibilityLiveRegion="polite" testID={id}>{said}</Txt>
    </Screen>
  );
}
