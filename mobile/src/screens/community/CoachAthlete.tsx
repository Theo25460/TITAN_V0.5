/* One athlete, for their coach on the phone (L8): what they share and the exact sessions, read only when this sheet opens, and the end of
   the follow. F9: three facts of these sessions go to a message; where the messages are closed, their week is sent again from here. A new
   session, the full summary and the programmes stay on the large screen of the website. N9: the sessions already suggested, each one adjustable. */
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Format } from "../../core";
import { useServerFlag } from "../../data/flags";
import { t } from "../../i18n";
import { jourLong, majuscule } from "../../lib/prevoir";
import { Button } from "../../ui/Button";
import { sheetsClosed } from "../../ui/modalTurn";
import { ListRow, Section } from "../../ui/Rows";
import { LocalSheet } from "../../ui/Sheet";
import { Confirmer, type DemandeConfirmer, VisuelSport } from "../planning/Commun";
import { AdjustSheet, type ToAdjust } from "./CoachAdjust";
import { useAgain, WeekSheet } from "./CoachAgain";
import { SharedList, sharing, useStop, Values, Words } from "./CoachParts";
import { type CoachLink, nameOf, type Task, useFollows, useTasks } from "./coachReads";
import { useLast } from "./parts";

/** onWrite: the conversation this sheet was opened from, which has its own way to send the week again. */
export function AthleteSheet({ owner, link, visible, onClose, onStopped, onWrite }: { owner: string; link: CoachLink | null; visible: boolean; onClose: () => void; onStopped?: () => void; onWrite?: (words: string) => void }) {
  const l = useLast(link), stop = useStop(owner, "coach"), [asked, setAsked] = useState<DemandeConfirmer | null>(null);
  const served = useFollows(owner).data?.effort === true, again = useAgain(owner, link, visible && !onWrite);
  if (!l) return null;
  const end = async () => { onClose(); await sheetsClosed(); setAsked(stop.ask(l, onStopped)); };
  const write = onWrite && (async (words: string) => { onClose(); await sheetsClosed(); onWrite(words); });
  return (
    <>
      <LocalSheet visible={visible} onClose={onClose} title={nameOf(l, "coach")} tall footer={<Button kind="danger" label={t("coach.arreter.oui")} onPress={end} testID={`coach-revoke-${l.id}`} />}>
        <View style={styles.body} testID="coach-athlete-sheet">
          {again.can ? <Button kind="secondary" label={t("coach.reprise.titre")} loading={again.busy} onPress={async () => { await again.start(); onClose(); }} testID="coach-again" /> : null}
          {l.paused ? null : <Suggested owner={owner} link={l} enabled={visible} />}
          {l.paused ? <Words>{t("coach.refus.COACH_CAPACITY_PAUSED")}</Words> : <Section title={t("coach.sportif.seances")} first><SharedList owner={owner} link={l} side="coach" enabled={visible} onWrite={write} /></Section>}
          <Section title={t("coach.sportif.partage")} first={l.paused}>
            <Values rows={sharing(l, served)} testID="coach-athlete-scope" />
            <Words>{t("coach.sportif.choisi")}</Words>
          </Section>
        </View>
      </LocalSheet>
      <WeekSheet owner={owner} link={l} asked={again.asked} onClose={again.close} />
      <Confirmer demande={asked} occupe={stop.busy} onClose={() => setAsked(null)} />
    </>
  );
}

const STATES = { proposed: "coach.etats.proposee", accepted: "coach.etats.prevue", declined: "coach.etats.refusee" } as const, MOST = 8;
/** What this athlete still has ahead, the closest first. Behind the same flags as « À traiter » and the follow-up of suggestions. */
function Suggested({ owner, link, enabled }: { owner: string; link: CoachLink; enabled: boolean }) {
  const board = useServerFlag("screens.coach_board"), followup = useServerFlag("screens.coach_followup"), on = board && followup, { rows } = useTasks(owner, link, enabled && on), [asked, setAsked] = useState<ToAdjust | null>(null);
  const today = Format.dateKey(new Date()), next = (rows ?? []).filter((x): x is Task & { status: keyof typeof STATES } => x.status in STATES && x.planned_date >= today).sort((a, b) => a.planned_date.localeCompare(b.planned_date)).slice(0, MOST);
  if (!on || !next.length) return null;
  return (
    <Section title={t("coach.sportif.propositions")} first>
      <View testID="coach-suggested">
        {next.map((x, i) => <ListRow key={x.id} visual={<VisuelSport sport={x.sport} />} title={x.title} detail={`${majuscule(jourLong(x.planned_date))}. ${t(STATES[x.status])}`} last={i === next.length - 1} onPress={() => setAsked({ link, id: x.id })} testID={`coach-suggested-${x.id}`} />)}
      </View>
      <AdjustSheet owner={owner} asked={asked} onClose={() => setAsked(null)} />
    </Section>
  );
}

const styles = StyleSheet.create({ body: { gap: 16, paddingBottom: 8 } });
