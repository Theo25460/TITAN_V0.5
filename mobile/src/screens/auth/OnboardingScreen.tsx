/* « Par quoi commences-tu ? » (L9 : ENT-03, NAV-12), le même écran que /onboarding sur le site : neuf sports, une recherche, Importer.
   Choisir un sport ouvre sa saisie, où « En direct » se choisit aussi. Aucun réglage avant la première séance : les sports favoris et
   la semaine se règlent dans le Profil. */
import { useNavigation } from "@react-navigation/native";
import { useRef } from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Screen } from "../../components/Screen";
import { Sports } from "../../core";
import { useOwner } from "../../data/auth";
import { usePrefs, useSavePrefs } from "../../data/hooks";
import { t } from "../../i18n";
import { putOff } from "../../lib/premierEcran";
import { shortSport } from "../../lib/repeat";
import type { RootParams } from "../../navigation/types";
import { colors, layout } from "../../theme/tokens";
import { Button, ButtonRow } from "../../ui/Button";
import { SportGrid } from "../../ui/Tiles";
import { Txt } from "../../ui/Txt";

export const NINE = 9;
/** The door never waits longer than on the website (js/app/onboarding.js). */
const PATIENCE = 2500;
type Doors = "SessionForm" | "AllSports" | "HistoryImport" | "Plan";
type Door = { [K in Doors]: { name: K; params?: RootParams[K] } }[Doors];

export function OnboardingScreen() {
  const insets = useSafeAreaInsets();
  const owner = useOwner();
  const prefs = usePrefs();
  const save = useSavePrefs();
  const navigation = useNavigation();
  const saving = useRef(false);
  const nine = [...new Set([...prefs.favoriteSports, ...Sports.POPULAR])].filter((id) => Sports.conf(id)).slice(0, NINE);

  /** The first run is marked done, then the door opens over Accueil; two quick touches open one. As on the website, the sport chosen joins
      the favourites (none dropped, five at most) and the rhythm is kept as it is. A session is written without network, so a save that
      fails or drags on never holds the door: the phone remembers that the question was asked, and the first confirmed session tells the
      account (lib/premierEcran.ts). */
  async function go(door: Door) {
    if (saving.current) return;
    saving.current = true;
    const kept = prefs.favoriteSports.slice(0, 5);
    const sport = door.name === "SessionForm" ? door.params?.sport : undefined;
    const favoriteSports = sport && !kept.includes(sport) && kept.length < 5 ? [...kept, sport] : kept;
    // Days per week: kept when the account has them, never written for the person (R8).
    const sent = save.mutateAsync({ prefs: { favoriteSports, ...(prefs.weeklyGoalSessions === null ? {} : { weeklyGoalSessions: prefs.weeklyGoalSessions }), onboardedAt: new Date().toISOString() } });
    let timer: ReturnType<typeof setTimeout> | undefined;
    const answered = await Promise.race([sent.then(() => true, () => false), new Promise<boolean>((resolve) => { timer = setTimeout(() => resolve(false), PATIENCE); })]);
    clearTimeout(timer);
    if (!answered) await putOff(owner).catch(() => {});
    navigation.reset({ index: 1, routes: [{ name: "Tabs" }, door] });
    saving.current = false;
  }

  /** « Plus tard »: kept on this phone for this account, nothing is sent. Accueil opens even if the phone cannot write it down. */
  async function later() {
    if (saving.current) return;
    saving.current = true;
    await putOff(owner).catch(() => {});
    navigation.reset({ index: 0, routes: [{ name: "Tabs" }] });
    saving.current = false;
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, paddingTop: insets.top }}>
      <Screen>
        <View style={{ gap: layout.margin, paddingTop: layout.margin }}>
          <Txt as="screen">{t("auth.onboarding.intentTitle")}</Txt>
          <SportGrid line={3} sports={nine.map((id) => ({ id, name: shortSport(id), label: Sports.label(id), icon: Sports.iconOf(id), family: Sports.familyOf(id) }))} onPress={(sport) => go({ name: "SessionForm", params: { sport } })} />
          <ButtonRow buttons={[
            { kind: "secondary", icon: "search", label: t("auth.onboarding.search"), accessibilityLabel: t("entry.all.search"), onPress: () => go({ name: "AllSports" }), testID: "onboarding-search" },
            { kind: "secondary", icon: "upload", label: t("entry.new.import"), accessibilityLabel: t("auth.onboarding.intentImport"), onPress: () => go({ name: "HistoryImport" }), testID: "onboarding-intent-import" },
          ]} />
          <Button kind="text" label={t("auth.onboarding.planned")} onPress={() => go({ name: "Plan", params: { ouvrir: "demain" } })} testID="onboarding-plan" />
          <Button kind="text" label={t("auth.onboarding.skip")} onPress={later} testID="onboarding-later" />
        </View>
      </Screen>
    </View>
  );
}
