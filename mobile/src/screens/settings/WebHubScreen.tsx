import { Linking } from "react-native";
import { Card } from "../../components/Card";
import { Group, ListRow } from "../../components/ListRow";
import { Screen } from "../../components/Screen";
import { T } from "../../components/Text";
import { t, useLocale } from "../../i18n";
import { localizedWebUrl, WEB_FEATURES, webUrl } from "../../lib/webHub";

/** TITAN on the website: the complete tool. The app is the pocket companion (record, sensors, today), and keeps a door to the rest. */
export function WebHubScreen() {
  useLocale();
  return (
    <Screen>
      <T tone="muted">{t("settings.webHub.intro")}</T>
      <Group title={t("settings.webHub.onSite")}>
        {WEB_FEATURES.map((f, i) => (
          <ListRow key={f.id} icon={f.icon} title={f.title} subtitle={f.text} onPress={() => Linking.openURL(localizedWebUrl(webUrl(f.path)))} testID={`web-${f.id}`} last={i === WEB_FEATURES.length - 1} />
        ))}
      </Group>
      <Card tone="flat" style={{ gap: 6 }}>
        <T variant="bodyStrong">{t("settings.webHub.sameTitle")}</T>
        <T variant="small">{t("settings.webHub.sameBody")}</T>
      </Card>
    </Screen>
  );
}
