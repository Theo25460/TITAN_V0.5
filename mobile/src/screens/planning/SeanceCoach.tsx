/* La séance d'un coach, vue du Planning (F3) : le titre et les consignes du coach, le jour, le sport. Les consignes se lisent quand la fiche
   s'ouvre et ne s'écrivent pas sur le téléphone. Quand la personne a déjà ce sport ce jour-là, elle garde les deux ou remplace la sienne.
   La même fiche que js/app/coach-fiche.js sur le site. */
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { View } from "react-native";
import type { Prevue } from "../../core/planning";
import { useOwner } from "../../data/auth";
import { type CoachMemory, type FromCoach, memoryKey, spotOf } from "../../data/coachMemory";
import { t } from "../../i18n";
import { jourLong, majuscule } from "../../lib/prevoir";
import { minuscule } from "../../lib/progresPhrases";
import { Button } from "../../ui/Button";
import { sheetsClosed } from "../../ui/modalTurn";
import { ListRow } from "../../ui/Rows";
import { LocalSheet } from "../../ui/Sheet";
import { Txt } from "../../ui/Txt";
import { Waiting, Words } from "../community/CoachParts";
import { putSession } from "../community/coachPlaces";
import { sportName, useInstructions } from "../community/coachReads";
import { named } from "../community/CoachTasks";
import { Face, Failed } from "../community/parts";
import { useDemande } from "./Commun";
import type { Planning } from "./donnees";

/** prevue : sa ligne du planning, quand elle en a une. */
export type DemandeCoach = { seance: FromCoach; prevue?: Prevue };
type Gestes = { onClose: () => void; onDemarrer: (p: { sport: string; minutes: number | null; km: number | null }) => void; onChanger: (p: Prevue) => void; onRepondre: () => void };

export function SeanceCoach({ demande, plan, ...gestes }: { demande: DemandeCoach | null; plan: Planning } & Gestes) {
  const d = useDemande(demande);
  return d ? <Fiche key={d.numero} visible={!!demande} seance={d.quoi.seance} prevue={d.quoi.prevue} plan={plan} {...gestes} /> : null;
}
function Fiche({ visible, seance: s, prevue, plan, onClose, onDemarrer, onChanger, onRepondre }: DemandeCoach & Gestes & { visible: boolean; plan: Planning }) {
  const owner = useOwner(), qc = useQueryClient(), jour = prevue?.jour ?? s.day, [occupe, setOccupe] = useState("");
  const lu = useInstructions(owner, visible ? s.link : "", s.id), x = { id: s.id, link: s.link, title: s.title, sport: s.sport, planned_date: s.day };
  const siennes = () => spotOf(qc.getQueryData<CoachMemory>(memoryKey(owner)), plan.schedule, (k) => plan.lire(k).s.jours, x, plan.today).others;
  const proposee = s.state === "proposed", autres = !prevue && !proposee ? siennes() : [];
  const partir = async (suite: () => void) => { onClose(); await sheetsClosed(); suite(); };
  const remplacer = async (p: Prevue) => {
    if (occupe) return;
    setOccupe(p.id);
    // Le planning a pu changer depuis l'ouverture : seule une séance encore là se remplace.
    const prise = siennes().find((y) => y.id === p.id), fait = prise ? await putSession(qc, owner, plan, x, prise) : "non";
    setOccupe("");
    onClose();
    plan.message({ text: fait === "posee" ? t("coach.planning.deCoach.remplacee", { seance: s.title, quoi: named(p) }) : t(fait === "pleine" ? "coach.seances.pleine" : "coach.seances.non") });
  };
  const garder = async () => {
    if (occupe) return;
    setOccupe("garder");
    const fait = await putSession(qc, owner, plan, x);
    setOccupe("");
    onClose();
    plan.message({ text: fait === "posee" ? t("coach.seances.posee", { jour: jourLong(jour) }) : t(fait === "pleine" ? "coach.seances.pleine" : "coach.seances.non") });
  };
  return (
    <LocalSheet visible={visible} onClose={onClose} title={s.title} footer={
      <View style={{ gap: 8 }}>
        {proposee ? <Button label={t("coach.planning.deCoach.repondre")} onPress={() => void partir(onRepondre)} testID="coach-fiche-repondre" /> : (
          <>
            {jour === plan.today ? <Button session label={t("planning.demarrer")} onPress={() => void partir(() => onDemarrer(prevue ?? { sport: s.sport, minutes: null, km: null }))} testID="coach-fiche-demarrer" /> : null}
            {prevue ? <Button kind="secondary" label={t("coach.planning.deCoach.changer")} onPress={() => void partir(() => onChanger(prevue))} testID="coach-fiche-changer" /> : null}
            {autres.map((p) => <Button key={p.id} kind="secondary" label={t("coach.planning.deCoach.remplacer", { quoi: named(p) })} loading={occupe === p.id} onPress={() => void remplacer(p)} testID={`coach-fiche-remplacer-${p.id}`} />)}
            {autres.length ? <Button kind="secondary" label={t("coach.planning.deCoach.garder")} loading={occupe === "garder"} onPress={() => void garder()} testID="coach-fiche-garder" /> : null}
          </>
        )}
      </View>
    }>
      <View style={{ gap: 12 }} testID="coach-fiche">
        <Txt>{`${majuscule(jourLong(jour))}, ${minuscule(sportName(s.sport))}`}</Txt>
        <ListRow visual={<Face name={s.coach || t("coach.planning.deCoach.tonCoach")} />} title={s.coach || t("coach.planning.deCoach.tonCoach")} detail={t("coach.planning.deCoach.voirAvec")} last onPress={() => void partir(onRepondre)} testID="coach-fiche-coach" />
        <View style={{ gap: 6 }} accessibilityLiveRegion="polite" testID="coach-fiche-consignes">
          {lu.failed ? <Failed text={t("coach.planning.deCoach.panne")} onRetry={() => { void lu.refetch(); }} />
            : lu.text === undefined ? <Waiting away={lu.away} rows={1} />
            : lu.text ? <><Txt as="row">{t("coach.planning.deCoach.consignes")}</Txt><Txt selectable>{lu.text}</Txt></>
            : <Words>{t(lu.text === null ? "coach.planning.deCoach.partie" : "coach.planning.deCoach.sansConsigne")}</Words>}
        </View>
      </View>
    </LocalSheet>
  );
}
