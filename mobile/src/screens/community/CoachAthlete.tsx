/* One athlete, for their coach on the phone (L8): what they share and the exact sessions, read only when this sheet opens, and the end of
   the follow. Suggesting a session, the summary and the programmes stay on the large screen of the website. */
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { t } from "../../i18n";
import { Button } from "../../ui/Button";
import { sheetsClosed } from "../../ui/modalTurn";
import { Section } from "../../ui/Rows";
import { LocalSheet } from "../../ui/Sheet";
import { Confirmer, type DemandeConfirmer } from "../planning/Commun";
import { SharedList, sharing, useStop, Values, Words } from "./CoachParts";
import { type CoachLink, nameOf } from "./coachReads";
import { useLast } from "./parts";

export function AthleteSheet({ owner, link, visible, onClose, onStopped }: { owner: string; link: CoachLink | null; visible: boolean; onClose: () => void; onStopped?: () => void }) {
  const l = useLast(link), stop = useStop(owner, "coach"), [asked, setAsked] = useState<DemandeConfirmer | null>(null);
  if (!l) return null;
  const end = async () => { onClose(); await sheetsClosed(); setAsked(stop.ask(l, onStopped)); };
  return (
    <>
      <LocalSheet visible={visible} onClose={onClose} title={nameOf(l, "coach")} tall footer={<Button kind="danger" label={t("coach.arreter.oui")} onPress={end} testID={`coach-revoke-${l.id}`} />}>
        <View style={styles.body} testID="coach-athlete-sheet">
          {l.paused ? <Words>{t("coach.refus.COACH_CAPACITY_PAUSED")}</Words> : <Section title={t("coach.sportif.seances")} first><SharedList owner={owner} link={l} side="coach" enabled={visible} /></Section>}
          <Section title={t("coach.sportif.partage")} first={l.paused}>
            <Values rows={sharing(l)} testID="coach-athlete-scope" />
            <Words>{t("coach.sportif.choisi", { nom: nameOf(l, "coach") })}</Words>
          </Section>
        </View>
      </LocalSheet>
      <Confirmer demande={asked} occupe={stop.busy} onClose={() => setAsked(null)} />
    </>
  );
}

const styles = StyleSheet.create({ body: { gap: 16, paddingBottom: 8 } });
