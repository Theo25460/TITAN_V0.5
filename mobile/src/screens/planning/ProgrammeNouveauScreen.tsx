/* L4, créer un programme (PLA-05) : un sport, une date, un nombre de fois par semaine. Le temps prévu se lit avant de créer, et rien n'est
   écrit avant « Créer le programme ». core/web/programme.js propose ; « Régler » garde les réponses avancées pour qui les veut. */
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useMemo, useState } from "react";
import { View } from "react-native";
import { Screen } from "../../components/Screen";
import { Format, Sports, TrainingBlock, WeekPlan } from "../../core";
import { Programmes, type But, type Proposition, type Rythme } from "../../core/planning";
import { t, useLocale } from "../../i18n";
import type { MessageKey } from "../../i18n/messages";
import { jourMois, majuscule, septSports } from "../../lib/prevoir";
import { DUREES, enListe, lundiSuivant, mesuresDe, nomJour, nomPropose, refusProgramme, type MesureBut } from "../../lib/programmePhrases";
import type { RootParams } from "../../navigation/types";
import { Button } from "../../ui/Button";
import { Bars } from "../../ui/Charts";
import { MeasureField, TextField } from "../../ui/Controls";
import { ListRow } from "../../ui/Rows";
import { LocalSheet } from "../../ui/Sheet";
import { Attente } from "../../ui/Panne";
import { Txt } from "../../ui/Txt";
import { Erreur, Page, Puces, RangeeJour, Tete, TuilesSports, ecrit, nombre } from "./Commun";
import { usePlanning, type Planning } from "./donnees";

type Reponses = { sport: string; date: string; fois: number; rythme: Rythme | ""; longue: number; but: But | null; nom: string };
type Props = NativeStackScreenProps<RootParams, "ProgrammeNouveau">;
export function ProgrammeNouveauScreen(props: Props) {
  useLocale();
  const plan = usePlanning();
  return (
    <Page>
      <Tete titre={t("programme.nouveau")} />
      {plan.pret ? <Questions {...props} plan={plan} /> : <Screen contentContainerStyle={{ paddingTop: 4 }}><Attente q={plan.journal} rows={4} phrase={t("accueil.panne")} /></Screen>}
    </Page>
  );
}

function Questions({ navigation, route, plan }: Props & { plan: Planning }) {
  const { schedule, logs, favoris, today, options } = plan, premier = lundiSuivant(today);
  const [r, setR] = useState<Reponses>(() => {
    const m = Programmes.modeles({ logs, favoris, schedule, today }).find((x) => x.rythme === route.params?.modele), sport = m?.sport || septSports("", { logs, favoris })[0] || "running";
    return { sport, date: m?.date || WeekPlan.addDays(premier, 41), fois: m?.fois || Math.min(3, Math.max(1, Programmes.foisPossibles(schedule, sport))), rythme: m?.rythme || "", longue: 0, but: null, nom: "" };
  });
  const [reglages, setReglages] = useState(false), [refus, setRefus] = useState("");
  const { p, faute } = useMemo((): { p: Proposition | null; faute: string } => {
    try { return { p: Programmes.proposer({ ...r, titre: r.nom || nomPropose(r) }, { schedule, logs, today }), faute: "" }; } catch (e) { return { p: null, faute: refusProgramme(e) }; }
  }, [r, schedule, logs, today]);
  const max = Math.max(1, Programmes.foisPossibles(schedule, r.sport)), semaines = DUREES.find((n) => WeekPlan.addDays(premier, 7 * n - 1) === r.date);
  const changer = (plus: Partial<Reponses>) => { setRefus(""); setR((x) => ({ ...x, ...plus })); };
  const creer = async () => {
    if (!p) return;
    let res: ReturnType<typeof TrainingBlock.create>;
    try { res = TrainingBlock.create(schedule, p.input, { ...options, at: new Date().toISOString() }); } catch (e) { return setRefus(refusProgramme(e)); }
    const phrase = await plan.ecrire({ schedule: res.schedule }, t("programme.cree"));
    if (phrase) setRefus(phrase); else navigation.replace("Programme", { id: String(res.block.id) });
  };
  const une = p ? p.input.weeks[0]!.days.reduce((n, d) => n + (d?.sport === r.sport ? d.minutes || 0 : 0), 0) : 0;
  return (
    <Screen keyboard contentContainerStyle={{ paddingTop: 4 }}>
      <View style={{ gap: 28 }}>
        <View style={{ gap: 12 }}>
          <Txt as="row" accessibilityRole="header">{t("programme.sport")}</Txt>
          {/* Un autre sport : le rythme et le but choisis pour le premier n'ont plus de sens. */}
          <TuilesSports choisi={r.sport} logs={logs} favoris={favoris} onChoisir={(sport) => changer({ sport, rythme: "", longue: 0, but: null })} />
        </View>
        <View style={{ gap: 4 }}>
          <Txt as="row" accessibilityRole="header">{t("programme.date")}</Txt>
          <Puces nom={t("programme.date")} options={DUREES.map((n) => ({ id: String(n), libelle: t("programme.court", { n }) }))} actif={String(semaines ?? "")} onChange={(n) => changer({ date: WeekPlan.addDays(premier, 7 * Number(n) - 1) })} testID="pr-semaines" />
          <RangeeJour libelle={t("programme.dateChamp")} jour={r.date} min={today} last onChange={(date) => changer({ date })} testID="pr-date" />
        </View>
        <View style={{ gap: 4 }}>
          <Txt as="row" accessibilityRole="header">{t("programme.fois")}</Txt>
          <Puces nom={t("programme.fois")} options={Array.from({ length: max }, (_, i) => ({ id: String(i + 1), libelle: String(i + 1) }))} actif={String(p?.fois ?? Math.min(r.fois, max))} onChange={(n) => changer({ fois: Number(n) })} testID="pr-fois" />
        </View>
        {p ? (
          <View testID="pr-proposition">
            <Bars sentence={t("programme.bilan", { count: p.input.weeks.length, du: jourMois(p.input.start), au: jourMois(p.fin) })} detail={[t("programme.jours", { jours: majuscule(enListe(p.jours.map(nomJour))), duree: Format.duration(une) }), p.apres ? t("programme.apres", { nom: p.apres }) : ""].filter(Boolean).join(" ")}
              values={p.minutes.map((m) => m / 60)} labels={p.input.weeks.map((_, i) => t("programme.semaine", { n: i + 1 }))} marks={reperesSemaines(p.input.weeks.length)} current={-1} family={Sports.familyOf(r.sport)} format={enHeures} />
          </View>
        ) : null}
        <Erreur testID="pr-erreur">{refus || faute}</Erreur>
        <View style={{ gap: 12 }}>
          <Button label={t("programme.creer")} disabled={!p} loading={plan.occupe} onPress={creer} testID="pr-creer" />
          {p ? <Button kind="secondary" label={t("programme.regler")} onPress={() => setReglages(true)} testID="pr-regler" /> : null}
        </View>
      </View>
      {p ? <Reglages key={`${r.sport}-${reglages}`} visible={reglages} r={r} p={p} onClose={() => setReglages(false)} onValider={(plus) => { setReglages(false); changer(plus); }} /> : null}
    </Screen>
  );
}
export const reperesSemaines = (n: number) => [...new Set(n > 8 ? [0, Math.floor((n - 1) / 2), n - 1] : [0, n - 1])].map((index) => ({ index, text: String(index + 1) }));
export const enHeures = (x: number) => Format.duration(Math.round(x * 60));

/** Le rythme, la plus longue séance, un but chiffré, le nom. */
function Reglages({ visible, r, p, onClose, onValider }: { visible: boolean; r: Reponses; p: Proposition; onClose: () => void; onValider: (plus: Partial<Reponses>) => void }) {
  const [rythme, setRythme] = useState<Rythme>(p.rythme), [longue, setLongue] = useState(ecrit(r.longue || p.longue)), [mesure, setMesure] = useState<MesureBut | "">(r.but?.metric ?? ""), [valeur, setValeur] = useState(ecrit(r.but?.target)), [nom, setNom] = useState(r.nom);
  const [refus, setRefus] = useState({ longue: "", valeur: "" });
  const valider = () => {
    const duree = rythme === "endurance" ? nombre(longue) ?? NaN : 0, combien = mesure ? nombre(valeur) ?? NaN : 0;
    if (rythme === "endurance" && !(duree >= 30 && duree <= 600)) return setRefus({ longue: t("programme.erreurs.LONGUE"), valeur: "" });
    if (mesure && !(combien > 0)) return setRefus({ longue: "", valeur: t("programme.erreurs.BUT") });
    onValider({ rythme, longue: duree, but: mesure ? { metric: mesure, target: combien } : null, nom: nom.trim() });
  };
  const rythmes = Programmes.rythmes(r.sport), mesures = mesuresDe(r.sport);
  // i18n-dynamic: "programme.rythmes."
  return (
    <LocalSheet visible={visible} onClose={onClose} title={t("programme.reglages")} tall footer={<Button label={t("programme.valider")} onPress={valider} testID="pr-valider" />}>
      <View style={{ gap: 28 }}>
        <View accessibilityRole="radiogroup" accessibilityLabel={t("programme.rythme")}>
          <Txt as="row" accessibilityRole="header">{t("programme.rythme")}</Txt>
          {rythmes.map((id, i) => <ListRow key={id} title={t(`programme.rythmes.${id}` as MessageKey)} selected={id === rythme} last={i === rythmes.length - 1} onPress={() => setRythme(id)} testID={`pr-rythme-${id}`} />)}
          {rythme === "endurance" ? <MeasureField label={t("programme.longue")} unit="min" keyboardType="number-pad" value={longue} maxLength={3} error={refus.longue || undefined} onChangeText={setLongue} testID="pr-longue" /> : null}
        </View>
        <View accessibilityRole="radiogroup" accessibilityLabel={t("programme.but")}>
          <Txt as="row" accessibilityRole="header">{t("programme.but")}</Txt>
          {/* Toucher la mesure choisie la retire : un programme se passe de but chiffré. */}
          <Mesures circle={!r.but?.metric} mesures={mesures} mesure={mesure} onChange={(id) => { setMesure(id === mesure ? "" : id); setValeur(""); }} testID="pr-mesure" />
          {mesure ? <Valeur mesure={mesure} valeur={valeur} erreur={refus.valeur} onChange={setValeur} /> : null}
        </View>
        <TextField label={t("programme.nom")} placeholder={nomPropose(r)} value={nom} maxLength={80} onChangeText={setNom} testID="pr-nom" />
      </View>
    </LocalSheet>
  );
}
// i18n-dynamic: "programme.mesures." i18n-dynamic: "programme.unites."
/** Les mesures d'un but ou d'une étape, une par rangée. */
export const Mesures = <M extends string>({ mesures, mesure, circle = false, onChange, testID }: { mesures: M[]; mesure: string; /** No goal yet: the circles show where the answer goes. */ circle?: boolean; onChange: (m: M) => void; testID: string }) => mesures.map((id, i) => <ListRow key={id} title={t(`programme.mesures.${id}` as MessageKey)} circle={circle} selected={id === mesure} last={i === mesures.length - 1} onPress={() => onChange(id)} testID={`${testID}-${id}`} />);
export const Valeur = ({ mesure, valeur, erreur, onChange }: { mesure: string; valeur: string; erreur: string; onChange: (v: string) => void }) => <MeasureField label={t("programme.valeur")} unit={t(`programme.unites.${mesure}` as MessageKey)} keyboardType={mesure === "distance" ? "decimal-pad" : "number-pad"} value={valeur} maxLength={7} error={erreur || undefined} onChangeText={onChange} testID="pr-valeur" />;
