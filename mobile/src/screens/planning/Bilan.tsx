/* Le bilan de la semaine dernière (PLA-07) : deux nombres, trois choix pour la semaine qui commence. Le module commun
   (core/web/week-review.js) calcule et écrit, comme avant ; fermer la feuille n'écrit rien. Les phrases sont celles du site
   (js/app/bilan-semaine.js). */
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { ToggleRow } from "../../components/Toggle";
import { Format, WeekPlan, WeekReview, type ReviewAction, type ReviewObservation, type WeekReviewView } from "../../core";
import { formatDate, t } from "../../i18n";
import { dateDe } from "../../lib/prevoir";
import { shortSport } from "../../lib/repeat";
import { dayName, dayTitle } from "../../lib/weekPlan";
import { Button } from "../../ui/Button";
import { Chip } from "../../ui/Controls";
import { ListRow } from "../../ui/Rows";
import { LocalSheet } from "../../ui/Sheet";
import { Figure, Txt } from "../../ui/Txt";
import { Erreur, useDemande } from "./Commun";
import type { Planning } from "./donnees";

export type Nombres = { faites: number; sur: number; minutes: number };
// i18n-dynamic: "planning.bilan.suite."
type Choix = { kind: "" } | ReviewAction;

/** Une phrase, et seulement si une séance de la semaine change de jour ou manque plusieurs fois. */
export function constat(o: ReviewObservation): string {
  const s = o.slot;
  if (!s) return "";
  const mots = { seance: shortSport(s.sport), jour: dayName(s.index), semaines: o.followed };
  if (o.kind === "moved") return t("planning.bilan.bougee", { ...mots, count: s.moved });
  return o.kind === "missed" ? t("planning.bilan.manquee", { ...mots, n: s.missed }) : "";
}
/** Le choix tel qu'il s'ouvre : la proposition du constat si elle tient, sinon le premier jour libre. */
function depart(r: WeekReviewView, kind: "keep" | "move" | "pause"): Choix {
  if (kind !== "move") return { kind };
  const m = r.actions.move!, s = r.observation.suggestion, propose = s?.kind === "move" && m.from.includes(s.from) ? s : null;
  return { kind, from: propose ? propose.from : m.from[0]!, to: propose && propose.to !== null && m.to.includes(propose.to) ? propose.to : m.to[0]!, scope: propose?.scope === "type" ? "type" : "next" };
}

export type DemandeBilan = { /** le lundi de la semaine terminée */ semaine: string; nombres: Nombres };
export function Bilan({ demande, plan, onVoir, onClose }: { demande: DemandeBilan | null; plan: Planning; onVoir: () => void; onClose: () => void }) {
  const d = useDemande(demande);
  return d ? <Feuille key={d.numero} visible={Boolean(demande)} d={d.quoi} plan={plan} onVoir={onVoir} onClose={onClose} /> : null;
}

function Feuille({ visible, d, plan, onVoir, onClose }: { visible: boolean; d: DemandeBilan; plan: Planning; onVoir: () => void; onClose: () => void }) {
  const [choix, setChoix] = useState<Choix>({ kind: "" });
  const [refus, setRefus] = useState("");
  const { schedule, logs, options } = plan, { nombres } = d, o = { ...options, week: d.semaine };
  const r = WeekReview.review(schedule, logs, o), a = r.actions, libre = a.open && !(a.decided && !a.decided.undone);
  const jours = WeekPlan.reference(schedule, r.target, { current: WeekPlan.weekOf(plan.today) }).days, sportDe = (i: number) => shortSport(jours[i]?.sport ?? "");
  const suite = r.followUp && !r.followUp.undone ? r.followUp.state : null, phrase = constat(r.observation);
  const apercu = (): string => {
    if (!choix.kind) return "";
    let p;
    try { p = WeekReview.preview(schedule, logs, o, choix); } catch { return ""; }
    if (choix.kind !== "move") return t(choix.kind === "keep" ? "planning.bilan.apercuGarder" : "planning.bilan.apercuPause");
    const v = { seance: sportDe(choix.from), de: dayName(choix.from), vers: dayName(choix.to) };
    if ((p as { block?: unknown }).block) return t("planning.bilan.apercuProgramme", v);
    if (choix.scope === "next") return t("planning.bilan.apercuUne", v);
    return p.appliesFrom > p.target ? t("planning.bilan.apercuTypeApres", { ...v, jour: formatDate(dateDe(p.appliesFrom), { day: "numeric", month: "long" }) }) : t("planning.bilan.apercuType", v);
  };
  const dit = libre ? apercu() : "";
  const choisir = (c: Choix) => { setRefus(""); setChoix(c); };
  const enregistrer = async () => {
    if (!choix.kind) return;
    let suivant;
    try { suivant = WeekReview.apply(schedule, logs, o, choix); } catch { return setRefus(t("planning.bilan.impossible")); }
    // Le planning et les pauses partent ensemble : un choix n'est jamais écrit à moitié.
    const faute = await plan.ecrire({ schedule: suivant.schedule, cadencePauses: suivant.pauses }, t("planning.bilan.enregistre"));
    if (faute) setRefus(faute); else onClose();
  };
  const reponse = (kind: "keep" | "move" | "pause", libelle: string, last: boolean) => <ListRow key={kind} title={libelle} selected={choix.kind === kind} last={last} onPress={() => choisir(depart(r, kind))} testID={`bilan-${kind}`} />;
  const nombre = (valeur: string, sous: string) => <View accessible accessibilityLabel={`${valeur} ${sous}`}><Figure value={valeur} size="mid" /><Txt as="secondary">{sous}</Txt></View>;
  return (
    <LocalSheet
      visible={visible} onClose={onClose} title={t("planning.bilan.titre")}
      footer={
        <View style={{ gap: 4 }}>
          {libre ? <Button label={t("planning.enregistrer")} disabled={!dit} loading={plan.occupe} onPress={enregistrer} testID="bilan-enregistrer" /> : null}
          <Button kind="text" label={t("planning.bilan.voir")} onPress={() => { onClose(); onVoir(); }} testID="bilan-voir" />
        </View>
      }
    >
      <View style={{ gap: 16 }}>
        <View style={styles.nombres}>
          {nombre(nombres.sur > nombres.faites ? t("planning.sur", { n: nombres.faites, de: nombres.sur }) : Format.number(nombres.faites), t("planning.bilan.faites", { count: nombres.faites }))}
          {nombres.minutes ? nombre(Format.duration(nombres.minutes), t("planning.bilan.temps")) : null}
        </View>
        {suite === "done" || suite === "kept" || suite === "elsewhere" ? <Txt as="secondary" testID="bilan-suite">{t(`planning.bilan.suite.${suite}`)}</Txt> : null}
        {phrase ? <Txt testID="bilan-constat">{phrase}</Txt> : null}
        {libre ? (
          <View>
            <Txt as="row" accessibilityRole="header">{t("planning.bilan.question")}</Txt>
            <View accessibilityRole="radiogroup" accessibilityLabel={t("planning.bilan.question")}>
              {a.keep ? reponse("keep", t("planning.bilan.garder"), !a.move && !a.pause) : null}
              {a.move ? reponse("move", t("planning.bilan.deplacer"), !a.pause) : null}
              {a.pause ? reponse("pause", t("planning.bilan.pause"), true) : null}
            </View>
          </View>
        ) : null}
        {libre && choix.kind === "move" && a.move ? (
          <View style={{ gap: 8 }}>
            <Txt as="row">{t("planning.bilan.seance")}</Txt>
            <View style={styles.puces}>{a.move.from.map((i) => <Chip key={i} label={`${sportDe(i)}, ${dayName(i)}`} selected={choix.from === i} onPress={() => choisir({ ...choix, from: i })} testID={`bilan-de-${i}`} />)}</View>
            <Txt as="row">{t("planning.bilan.vers")}</Txt>
            <View style={styles.puces}>{a.move.to.map((i) => <Chip key={i} label={dayTitle(i)} selected={choix.to === i} onPress={() => choisir({ ...choix, to: i })} testID={`bilan-vers-${i}`} />)}</View>
            <ToggleRow label={t("planning.chaque")} value={choix.scope === "type"} onChange={(v) => choisir({ ...choix, scope: v ? "type" : "next" })} last testID="bilan-chaque" />
          </View>
        ) : null}
        {choix.kind ? <Txt as="secondary" accessibilityLiveRegion="polite" testID="bilan-apercu">{dit || t("planning.bilan.impossible")}</Txt> : null}
        <Erreur testID="bilan-erreur">{refus}</Erreur>
      </View>
    </LocalSheet>
  );
}

/** Les séances déplacées par un bilan, dans la semaine qu'elles changent, avec de quoi revenir en arrière. */
export function ChoixDuLundi({ semaine, plan }: { semaine: string; plan: Planning }) {
  const { schedule, today } = plan;
  const liste = WeekReview.adjustments(schedule, { week: semaine, today }).filter((x) => x.action.kind === "move");
  const annuler = async (week: string) => {
    let suivant;
    try { suivant = WeekReview.undo(schedule, plan.pauses, { week, today }); } catch { return plan.message({ text: t("planning.bilan.fini") }); }
    const faute = await plan.ecrire({ schedule: suivant.schedule, cadencePauses: suivant.pauses }, t("planning.bilan.annule"));
    if (faute) plan.message({ text: faute });
  };
  return liste.map((x) => {
    if (x.action.kind !== "move") return null;
    const { from, to, scope } = x.action, type = scope === "type";
    const ref = WeekPlan.reference(schedule, type ? x.applied?.from || x.target : x.target, { current: WeekPlan.weekOf(today) }).days;
    const sport = ref[type ? to : from]?.sport || (x.observation?.slot?.index === from ? x.observation.slot.sport : "");
    return (
      <ListRow key={x.week} title={t("planning.bilan.choix", { seance: sport ? shortSport(sport) : t("planning.bilan.seance"), vers: dayName(to), de: dayName(from) })} detail={t(type ? "planning.bilan.choisiType" : "planning.bilan.choisi")} testID={`choix-${x.week}`}
        control={WeekPlan.addDays(x.target, 6) >= today ? <Button kind="text" label={t("planning.bilan.annuler")} disabled={plan.occupe} onPress={() => annuler(x.week)} testID={`choix-annuler-${x.week}`} /> : undefined} />
    );
  });
}

const styles = StyleSheet.create({
  nombres: { flexDirection: "row", flexWrap: "wrap", columnGap: 32, rowGap: 12 },
  puces: { flexDirection: "row", flexWrap: "wrap", columnGap: 8 },
});
