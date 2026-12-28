/* Why a screen waits for the whole journal, what reassures, and « Réessayer » after a failed reading. The same as attenteJournal in js/ui/base.js. */
import { View } from "react-native";
import { useJournalEntier, type AttenteJournal as Raison } from "../data/journal";
import { t } from "../i18n";
import { Button } from "../ui/Button";
import { Txt } from "../ui/Txt";

/* i18n-dynamic: "ui.journal." */
export const direAttente = (raison: NonNullable<Raison>) => t(`ui.journal.${raison}`);
export function AttenteJournal({ raison, suite }: { raison: NonNullable<Raison>; suite: string }) {
  const { relire } = useJournalEntier();
  return (
    <View style={{ gap: 16 }}>
      <View style={{ gap: 8 }} accessibilityLiveRegion="polite"><Txt testID={`journal-${raison}`}>{direAttente(raison)}</Txt><Txt as="secondary">{suite}</Txt></View>
      {raison === "panne" ? <Button kind="secondary" label={t("common.retry")} onPress={relire} testID="journal-reessayer" /> : null}
    </View>
  );
}
