/* L'Aide (L7 : AID-01), la même que service.html sur le site : chercher, dix questions dont la réponse s'ouvre dans une feuille, un seul
   « Nous écrire ». Les réponses sont dans l'app : elles se lisent hors ligne. */
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useState } from "react";
import { Linking, View } from "react-native";
import { Icon, type IconName } from "../../components/Icon";
import { Screen } from "../../components/Screen";
import { exerciseKey as sansAccent } from "../../core/session";
import { t, useLocale } from "../../i18n";
import type { MessageKey } from "../../i18n/messages";
import { SITE_URL } from "../../lib/config";
import { localizedWebUrl, siteUrl, webUrl } from "../../lib/webHub";
import type { RootParams } from "../../navigation/types";
import { colors } from "../../theme/tokens";
import { Button } from "../../ui/Button";
import { SearchField } from "../../ui/Controls";
import { ListRow, Section } from "../../ui/Rows";
import { LocalSheet } from "../../ui/Sheet";
import { Txt } from "../../ui/Txt";

const QUESTIONS = Array.from({ length: 10 }, (_, i) => i + 1);
/** Ce qui se fait sur titan-app.fr (NAV-10) : ces réponses attendent que l'on cherche, et portent le lien qui y mène. */
export const SUR_LE_SITE: Record<number, string> = { 11: "/social#clubs", 12: "/social#defis", 14: "/adventure#carnet" };
/** Les vues gardées s'ouvrent dans l'application : une recherche les trouve, sans lien. */
const CHERCHEES = [...QUESTIONS, ...Object.keys(SUR_LE_SITE).map(Number), 13];
// i18n-dynamic: "settings.help.q"
// i18n-dynamic: "settings.help.a"
const question = (n: number) => t(`settings.help.q${n}` as MessageKey);
const reponse = (n: number) => t(`settings.help.a${n}` as MessageKey);
const visuel = (name: IconName) => <Icon name={name} size={24} color={colors.tx2} />;

export function HelpScreen({ navigation }: NativeStackScreenProps<RootParams, "Help">) {
  useLocale();
  const [cherche, setCherche] = useState("");
  const [ouverte, setOuverte] = useState<number | null>(null);
  const mots = sansAccent(cherche).split(/\s+/).filter(Boolean);
  const vues = (mots.length ? CHERCHEES : QUESTIONS).filter((n) => { const texte = sansAccent(`${question(n)} ${reponse(n)}`); return mots.every((m) => texte.includes(m)); });
  const ouvrir = (path: string) => void Linking.openURL(localizedWebUrl(webUrl(path)));
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Screen keyboard>
        <SearchField label={t("settings.help.search")} value={cherche} onChangeText={setCherche} testID="help-search" />
        <View>
          {vues.map((n, i) => <ListRow key={n} dense title={question(n)} onPress={() => setOuverte(n)} last={i === vues.length - 1} testID={`help-q${n}`} />)}
          {vues.length ? null : <Txt accessibilityRole="alert" testID="help-none">{t("settings.help.none")}</Txt>}
        </View>
        <Button icon="send" label={t("settings.help.write")} onPress={() => navigation.navigate("Feedback")} testID="help-write" />
        {mots.length ? null : (
          <Section first>
            <ListRow dense visual={visuel("help")} title={t("settings.help.center")} detail={t("settings.help.centerHint")} onPress={() => ouvrir("/service")} testID="help-center" />
            <ListRow dense visual={visuel("shield")} title={t("settings.help.contest")} detail={t("settings.help.contestHint")} onPress={() => ouvrir("/recours")} testID="help-contest" />
            <ListRow dense visual={visuel("info")} title={t("common.nav.about")} onPress={() => navigation.navigate("About")} testID="help-about" last />
          </Section>
        )}
      </Screen>
      <LocalSheet visible={ouverte !== null} onClose={() => setOuverte(null)} title={ouverte ? question(ouverte) : ""}>
        {ouverte ? <Txt testID="help-answer">{reponse(ouverte)}</Txt> : null}
        {ouverte === 3 ? <Button kind="text" label={t("settings.help.rules")} onPress={() => void Linking.openURL(`${SITE_URL}/niveaux-et-xp`)} testID="help-xp-rules" /> : null}
        {ouverte && SUR_LE_SITE[ouverte] ? <Button kind="text" label={t("settings.help.site")} onPress={() => void Linking.openURL(siteUrl(SUR_LE_SITE[ouverte]!))} testID="help-site" /> : null}
      </LocalSheet>
    </View>
  );
}
