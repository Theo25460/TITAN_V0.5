import { useEffect, useState } from "react";
import { View } from "react-native";
import { Button } from "../../components/Button";
import { Screen } from "../../components/Screen";
import { Section } from "../../components/Section";
import { SportGrid, SportSearch } from "../../components/SportPicker";
import { T } from "../../components/Text";
import { useToast } from "../../components/Toast";
import { Sports } from "../../core";
import { usePrefs, useSavePrefs } from "../../data/hooks";
import { t, useLocale } from "../../i18n";
import { errorMessage } from "../../lib/errors";
import { useOnline } from "../../lib/network";
import { space } from "../../theme/tokens";

/** Favourite sports (same preference as the website onboarding): shown first when recording a session. */
export function SportsScreen() {
  useLocale();
  const prefs = usePrefs();
  const save = useSavePrefs();
  const toast = useToast();
  const online = useOnline();
  const [picked, setPicked] = useState<string[]>(prefs.favoriteSports);
  const [limit, setLimit] = useState(false);
  useEffect(() => setPicked(prefs.favoriteSports), [prefs.favoriteSports]);
  const toggle = (id: string) => {
    setLimit(false);
    setPicked((p) => (p.includes(id) ? p.filter((s) => s !== id) : p.length >= 5 ? (setLimit(true), p) : [...p, id]));
  };
  const changed = picked.join() !== prefs.favoriteSports.join();
  return (
    <Screen
      footer={
        <Button
          label={t("settings.sports.save")}
          loading={save.isPending}
          disabled={!changed || !online}
          onPress={() =>
            save
              .mutateAsync({ prefs: { favoriteSports: picked } })
              .then(() => toast({ kind: "ok", title: t("settings.sports.saved") }))
              .catch((e) => toast({ kind: "err", title: t("settings.sports.notSaved"), message: errorMessage(e) }))
          }
        />
      }
    >
      <T tone="muted">{t("settings.sports.intro")}</T>
      <Section title={t("settings.sports.mine", { n: picked.length })}>
        {picked.length ? <SportGrid ids={picked} selected={picked} onPick={toggle} /> : <T variant="small">{t("settings.sports.none")}</T>}
        {limit ? <T variant="caption" tone="warn">{t("settings.sports.limit")}</T> : null}
      </Section>
      <View style={{ gap: space.s3 }}>
        <SportSearch onPick={toggle} selected={picked} />
        <SportGrid ids={Sports.POPULAR.filter((s) => !picked.includes(s))} onPick={toggle} />
      </View>
      {!online ? <T variant="caption" tone="warn">{t("settings.sports.offline")}</T> : null}
    </Screen>
  );
}
