import { ADS_BUILD } from "../../ads/adIds";
import { IOS_ADS_BUILD } from "../../ads/iosAdIds";
import { Linking } from "react-native";
import { Card } from "../../components/Card";
import { Group, ListRow } from "../../components/ListRow";
import { Screen } from "../../components/Screen";
import { T } from "../../components/Text";
import { t, useLocale } from "../../i18n";
import { SITE_URL } from "../../lib/config";
import { COMMUNITY_RULES_URL, localizedWebUrl } from "../../lib/webHub";

const open = (url: string) => Linking.openURL(localizedWebUrl(url));

/** The legal texts are the website's official versions (single source), opened in the browser (in the app language when the site has it). */
export function LegalScreen() {
  useLocale();
  return (
    <Screen>
      <Card style={{ gap: 6 }}>
        <T variant="bodyStrong">{t("settings.legal.essentials")}</T>
        <T variant="small">{IOS_ADS_BUILD ? t("settings.legal.summaryAdsIos") : ADS_BUILD ? t("settings.legal.summaryAds") : t("settings.legal.summary")}</T>
      </Card>
      <Group>
        <ListRow icon="journal" title={t("settings.legal.terms")} onPress={() => open(`${SITE_URL}/legal_cgu`)} />
        <ListRow icon="lock" title={t("settings.legal.privacy")} onPress={() => open(`${SITE_URL}/legal_privacy`)} />
        <ListRow icon="info" title={t("settings.legal.notice")} onPress={() => open(`${SITE_URL}/legal_mentions`)} />
        <ListRow icon="shield" title={t("settings.legal.trust")} onPress={() => open(`${SITE_URL}/legal_hub`)} />
        {/* FF-12: the rules that apply to the Communauté (reporting, blocking), the website's official text. */}
        <ListRow icon="group" title={t("settings.legal.communityRules")} onPress={() => open(COMMUNITY_RULES_URL)} testID="legal-community-rules" last />
      </Group>
    </Screen>
  );
}
