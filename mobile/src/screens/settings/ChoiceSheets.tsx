/* The two settings that are one choice in a short list. Each is a native sheet over Réglages: the choice applies at once and closes it. */
import { useState } from "react";
import { usePrefs, useSavePrefs } from "../../data/hooks";
import { getDeviceLocale, getLocalePreference, LOCALES, setLocalePreference, t, useLocale, type LocalePreference } from "../../i18n";
import { haptic } from "../../lib/haptics";
import { useOnline } from "../../lib/network";
import { SpaceProvider } from "../../theme/space";
import { ListRow } from "../../ui/Rows";
import { SheetBody } from "../../ui/Sheet";
import { Txt } from "../../ui/Txt";

type Props = { navigation: { goBack: () => void } };

export function LanguageSheet({ navigation }: Props) {
  useLocale();
  const chosen = getLocalePreference();
  const options: LocalePreference[] = ["system", ...LOCALES];
  const choose = async (p: LocalePreference) => {
    haptic("selection");
    await setLocalePreference(p).catch(() => {});
    navigation.goBack();
  };
  return (
    <SpaceProvider space="profil">
      <SheetBody short title={t("common.nav.language")} onClose={navigation.goBack}>
        {/* i18n-dynamic: "language." (one row per supported language) */}
        {options.map((p, i) => (
          <ListRow key={p} testID={`language-${p}`} title={t(`language.${p}`)} detail={p === "system" ? t("language.systemHint", { language: t(`language.${getDeviceLocale()}`) }) : undefined}
            selected={chosen === p} onPress={() => choose(p)} last={i === options.length - 1} />
        ))}
        <Txt as="secondary">{t("language.reference")}</Txt>
      </SheetBody>
    </SpaceProvider>
  );
}

export function WeekGoalSheet({ navigation }: Props) {
  useLocale();
  const goal = usePrefs().weeklyGoalSessions;
  const save = useSavePrefs();
  const online = useOnline();
  const [problem, setProblem] = useState<string | null>(null);
  const choose = async (n: number) => {
    if (save.isPending) return;
    if (!online) return setProblem(t("settings.weekGoal.offline"));
    if (n === goal) return navigation.goBack();
    haptic("selection");
    try {
      await save.mutateAsync({ prefs: { weeklyGoalSessions: n } });
      navigation.goBack();
    } catch {
      setProblem(t("settings.weekGoal.failed"));
    }
  };
  return (
    <SpaceProvider space="profil">
      <SheetBody title={t("common.nav.weekGoal")} onClose={navigation.goBack}>
        <Txt as="secondary">{t("settings.weekGoal.lead")}</Txt>
        {problem ? <Txt tone="attention" accessibilityLiveRegion="polite">{problem}</Txt> : null}
        {[1, 2, 3, 4, 5, 6, 7].map((n) => <ListRow key={n} testID={`week-goal-${n}`} title={t("common.days", { count: n })} selected={goal === n} onPress={() => choose(n)} last={n === 7} />)}
      </SheetBody>
    </SpaceProvider>
  );
}
