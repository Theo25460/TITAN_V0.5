import * as Application from "expo-application";
import { Linking } from "react-native";
import { Brand } from "../../components/Brand";
import { Icon } from "../../components/Icon";
import { Screen } from "../../components/Screen";
import { t, useLocale } from "../../i18n";
import { SITE_URL } from "../../lib/config";
import { localizedWebUrl } from "../../lib/webHub";
import { colors } from "../../theme/tokens";
import { ListRow, Section } from "../../ui/Rows";
import { Txt } from "../../ui/Txt";

/** The version alone (PRF-12), the site, and the licences the fonts and the libraries ask us to show. */
export function AboutScreen() {
  useLocale();
  return (
    <Screen>
      <Brand size={44} />
      <Section first>
        <ListRow title={t("settings.about.version")} note={`${Application.nativeApplicationVersion ?? "?"} (${Application.nativeBuildVersion ?? "?"})`} testID="about-version" />
        <ListRow visual={<Icon name="globe" size={22} color={colors.tx2} />} title="titan-app.fr" onPress={() => void Linking.openURL(localizedWebUrl(SITE_URL))} last />
      </Section>
      <Section title={t("settings.about.licences")}>
        <Txt as="secondary">{t("settings.about.licencesBody")}</Txt>
      </Section>
    </Screen>
  );
}
