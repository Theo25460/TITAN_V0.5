import * as Application from "expo-application";
import { Linking } from "react-native";
import { Brand } from "../../components/Brand";
import { Card } from "../../components/Card";
import { Group, ListRow } from "../../components/ListRow";
import { Screen } from "../../components/Screen";
import { T } from "../../components/Text";
import { t, useLocale } from "../../i18n";
import { SITE_URL } from "../../lib/config";
import { localizedWebUrl } from "../../lib/webHub";
import manifest from "../../core/web/manifest.json";

export function AboutScreen() {
  useLocale();
  return (
    <Screen>
      <Brand size={44} />
      <T tone="muted">{t("settings.about.tagline")}</T>
      <Group>
        <ListRow icon="info" title={t("settings.about.version")} value={`${Application.nativeApplicationVersion ?? "?"} (${Application.nativeBuildVersion ?? "?"})`} />
        <ListRow icon="layers" title={t("settings.about.rules")} value={`web ${manifest.sha.slice(0, 7)}`} />
        <ListRow icon="globe" title="titan-app.fr" onPress={() => Linking.openURL(localizedWebUrl(SITE_URL))} last />
      </Group>
      <Card style={{ gap: 6 }}>
        <T variant="bodyStrong">{t("settings.about.licences")}</T>
        <T variant="small">{t("settings.about.licencesBody")}</T>
      </Card>
    </Screen>
  );
}
