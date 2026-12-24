import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { Linking, Platform } from "react-native";
import { Card } from "../../components/Card";
import { Alert } from "../../components/Dialog";
import { Group, ListRow } from "../../components/ListRow";
import { Screen } from "../../components/Screen";
import { Section } from "../../components/Section";
import { T } from "../../components/Text";
import { t, useLocale } from "../../i18n";
import type { MessageKey } from "../../i18n/messages";
import { SITE_URL, SUPPORT_EMAIL } from "../../lib/config";
import { localizedWebUrl } from "../../lib/webHub";
import type { RootParams } from "../../navigation/types";

const FAQ: [MessageKey, MessageKey][] = [
  ["settings.help.q1", "settings.help.a1"],
  ["settings.help.q2", "settings.help.a2"],
  ["settings.help.q3", "settings.help.a3"],
  ["settings.help.q4", "settings.help.a4"],
  ["settings.help.q5", "settings.help.a5"],
];

/** The subject names the real system (P2-3): « TITAN Android — … » or « TITAN iOS — … ». */
function mail(topic: string) {
  const platform = Platform.OS === "ios" ? "iOS" : "Android";
  // E3: an iPhone without a mail account (or without the Mail app) refuses mailto: the athlete is given the address instead of nothing.
  Linking.openURL(`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(`TITAN ${platform} — ${topic}`)}`)
    .catch(() => Alert.alert(t("settings.help.contact"), t("settings.feedback.failed", { email: SUPPORT_EMAIL })));
}

export function HelpScreen({ navigation }: NativeStackScreenProps<RootParams, "Help">) {
  useLocale();
  const service = localizedWebUrl(`${SITE_URL}/service`);
  return (
    <Screen>
      <Group title={t("settings.help.firstSteps")}>
        <ListRow icon="compass" title={t("settings.help.tour")} subtitle={t("settings.help.tourHint")} onPress={() => navigation.navigate("Tour", { replay: true })} testID="help-tour" />
        <ListRow icon="play" title={t("settings.help.guide")} subtitle={t("settings.help.guideHint")} onPress={() => navigation.navigate("Guide")} />
        <ListRow icon="edit" title={t("settings.help.feedback")} subtitle={t("settings.help.feedbackHint")} onPress={() => navigation.navigate("Feedback")} last />
      </Group>
      <Section title={t("settings.help.faq")}>
        {FAQ.map(([q, a]) => (
          <Card key={q} style={{ gap: 6 }}>
            <T variant="bodyStrong">{t(q)}</T>
            <T variant="small">{t(a)}</T>
          </Card>
        ))}
      </Section>
      <Group title={t("settings.help.contact")}>
        <ListRow icon="alert" title={t("settings.help.bug")} onPress={() => mail(t("settings.help.bugSubject"))} />
        <ListRow icon="user" title={t("settings.help.account")} onPress={() => mail(t("settings.help.account"))} />
        <ListRow icon="shield" title={t("settings.help.data")} onPress={() => mail(t("settings.help.data"))} />
        <ListRow icon="globe" title={t("settings.help.center")} subtitle={service.replace(/^https:\/\//, "")} onPress={() => Linking.openURL(service)} last />
      </Group>
      <Group title={t("settings.help.more")}>
        <ListRow icon="globe" title={t("common.nav.webHub")} onPress={() => navigation.navigate("WebHub")} testID="help-web" />
        <ListRow icon="info" title={t("common.nav.about")} onPress={() => navigation.navigate("About")} testID="help-about" last />
      </Group>
      <T variant="caption" tone="faint">
        {t("settings.help.replyNote", { email: SUPPORT_EMAIL })}
      </T>
    </Screen>
  );
}
