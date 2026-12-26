/* R7: a new account that never said its age (Google does not give it, an older version of the application did not ask) answers before
   anything else. The way out stays open: sign out, or the page that explains how to erase an account under 13. */
import { useState } from "react";
import { Linking } from "react-native";
import { AgeChoice } from "../../components/AgeChoice";
import { Button } from "../../components/Button";
import { Screen } from "../../components/Screen";
import { T } from "../../components/Text";
import type { AgeBand } from "../../core";
import { declareAge } from "../../data/accords";
import { useAuth } from "../../data/auth";
import { t, useLocale } from "../../i18n";
import { SITE_URL } from "../../lib/config";

export function AgeScreen() {
  useLocale();
  const { signOut } = useAuth();
  const [band, setBand] = useState<AgeBand | null>(null);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  async function save() {
    if (!band) return setError(t("accords.age.missing"));
    setBusy(true);
    try { await declareAge(band); } catch { setError(t("accords.age.failed")); } finally { setBusy(false); }
  }
  return (
    <Screen>
      <T variant="h1">{t("accords.age.title")}</T>
      <AgeChoice titled={false} value={band} onChange={(b) => { setBand(b); setError(undefined); }} error={error} />
      <Button label={t("common.continue")} loading={busy} onPress={save} testID="age-save" />
      <Button label={t("accords.age.under")} kind="ghost" onPress={() => { Linking.openURL(`${SITE_URL}/supprimer-mon-compte`).catch(() => {}); }} testID="age-under" />
      <Button label={t("accords.age.signOut")} kind="ghost" onPress={() => { void signOut(); }} testID="age-sign-out" />
    </Screen>
  );
}
