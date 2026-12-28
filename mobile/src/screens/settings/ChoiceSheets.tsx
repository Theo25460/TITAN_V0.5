/* The two settings that are one choice in a short list. Each is a native sheet over Réglages: the choice applies at once and closes it. */
import { useState } from "react";
import { TitanSwitch } from "../../components/Toggle";
import { Format } from "../../core";
import { useOwner } from "../../data/auth";
import { usePrefs, useProfile, useSavePrefs } from "../../data/hooks";
import { getDeviceLocale, getLocalePreference, LOCALES, setLocalePreference, t, useLocale, type LocalePreference } from "../../i18n";
import { haptic } from "../../lib/haptics";
import { useOnline } from "../../lib/network";
import { usePremieres } from "../../lib/premiereSemaine";
import { APPARENCES, setApparence } from "../../theme/apparence";
import { apparenceChoisie, type Apparence } from "../../theme/mode";
import { SpaceProvider } from "../../theme/space";
import { ListRow } from "../../ui/Rows";
import { SheetBody } from "../../ui/Sheet";
import { Txt } from "../../ui/Txt";

type Props = { navigation: { goBack: () => void } };

/** The time for the sheet to leave. Changing the language builds the whole navigation again (App.tsx): the sheet must be out of it first. */
const SHEET_OUT_MS = 300;

export function LanguageSheet({ navigation }: Props) {
  useLocale();
  const chosen = getLocalePreference();
  const options: LocalePreference[] = ["system", ...LOCALES];
  const choose = (p: LocalePreference) => {
    haptic("selection");
    navigation.goBack();
    if (p !== chosen) setTimeout(() => { setLocalePreference(p).catch(() => {}); }, SHEET_OUT_MS);
  };
  return (
    <SpaceProvider space="profil">
      <SheetBody short title={t("common.nav.language")} onClose={navigation.goBack}>
        {/* i18n-dynamic: "language." (one row per supported language) */}
        {options.map((p, i) => (
          <ListRow key={p} testID={`language-${p}`} title={t(`language.${p}`)} detail={p === "system" ? t("language.systemHint", { language: t(`language.${getDeviceLocale()}`) }) : undefined}
            selected={chosen === p} onPress={() => choose(p)} last={i === options.length - 1} />
        ))}
      </SheetBody>
    </SpaceProvider>
  );
}

/** Claire, sombre, ou comme le téléphone. Le choix redessine l'application : la feuille part d'abord. */
export function AppearanceSheet({ navigation }: Props) {
  useLocale();
  const chosen = apparenceChoisie();
  const choose = (p: Apparence) => {
    haptic("selection");
    navigation.goBack();
    if (p !== chosen) setTimeout(() => { setApparence(p).catch(() => {}); }, SHEET_OUT_MS);
  };
  return (
    <SpaceProvider space="profil">
      <SheetBody short title={t("common.nav.appearance")} onClose={navigation.goBack}>
        {/* i18n-dynamic: "settings.appearance." (auto, clair, sombre) */}
        {APPARENCES.map((p, i) => (
          <ListRow key={p} testID={`appearance-${p}`} title={t(`settings.appearance.${p}`)} detail={p === "auto" ? t("settings.appearance.autoHint") : undefined}
            selected={chosen === p} onPress={() => choose(p)} last={i === APPARENCES.length - 1} />
        ))}
      </SheetBody>
    </SpaceProvider>
  );
}

export function WeekGoalSheet({ navigation }: Props) {
  useLocale();
  // Without a profile read on this phone, the number would be the default of the application, not the person's choice.
  const { weeklyGoalSessions, cadencePauses } = usePrefs();
  const known = Boolean(useProfile().data), goal = known ? weeklyGoalSessions : null, { repondre } = usePremieres(useOwner());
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
      repondre({ choisie: true });
      navigation.goBack();
    } catch {
      setProblem(t("settings.weekGoal.failed"));
    }
  };
  // Une semaine en pause (vacances, blessure) ne compte ni comme tenue ni comme manquée. Le même réglage que sur le site.
  const semaine = Format.dateKey(Format.weekStart(new Date())), enPause = cadencePauses.includes(semaine);
  const pauser = async (oui: boolean) => {
    if (save.isPending) return;
    if (!online) return setProblem(t("settings.weekGoal.offline"));
    haptic("selection");
    setProblem(null);
    try {
      await save.mutateAsync({ prefs: { cadencePauses: oui ? [...cadencePauses.filter((p) => p !== semaine), semaine].slice(-52) : cadencePauses.filter((p) => p !== semaine) } });
    } catch {
      setProblem(t("settings.weekGoal.failed"));
    }
  };
  return (
    <SpaceProvider space="profil">
      <SheetBody title={t("common.nav.weekGoal")} onClose={navigation.goBack}>
        <Txt as="secondary">{t("settings.weekGoal.lead")}</Txt>
        {problem ? <Txt tone="attention" accessibilityLiveRegion="polite">{problem}</Txt> : null}
        {[1, 2, 3, 4, 5, 6, 7].map((n) => <ListRow key={n} testID={`week-goal-${n}`} title={t("common.days", { count: n })} selected={goal === n} onPress={() => choose(n)} />)}
        <ListRow title={t("accueil.cadence.pause")} detail={t("accueil.cadence.pausePhrase")} last
          control={<TitanSwitch value={enPause} label={t("accueil.cadence.pause")} disabled={!known || save.isPending} onValueChange={(v) => void pauser(v)} testID="week-pause" />} />
      </SheetBody>
    </SpaceProvider>
  );
}
