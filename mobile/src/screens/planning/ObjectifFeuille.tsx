/* La feuille d'un objectif : une mesure, un nombre, un sport, une période, un nom (PLA-08). Le nom se propose tant que la personne n'en a
   pas écrit. Elle reste ouverte, avec sa phrase, quand l'enregistrement est refusé. */
import { useState } from "react";
import { View } from "react-native";
import { Format, Sports } from "../../core";
import type { Goal, TrainingLog } from "../../core/types";
import { t } from "../../i18n";
import type { MessageKey } from "../../i18n/messages";
import { datesDe, MESURES, nomPropose, PERIODES, periodeDe, verifier, type Saisie } from "../../lib/objectifsRegles";
import { connu } from "../../lib/prevoir";
import { Button } from "../../ui/Button";
import { Chip, MeasureField, Segmented, TextField } from "../../ui/Controls";
import { ListRow } from "../../ui/Rows";
import { LocalSheet } from "../../ui/Sheet";
import { Txt } from "../../ui/Txt";
import { Choisir, ecrit, Erreur, nombre, RangeeJour, TousSports, useDemande, VisuelSport } from "./Commun";

export type DemandeObjectif = { ancien?: Goal | null; /** Une proposition, ou l'objectif qu'on recommence. */ modele?: Partial<Saisie> | null };
type Champs = Pick<Goal, "title" | "metric" | "target" | "sport" | "start_date" | "end_date">;
type Props = { logs: TrainingLog[]; occupe: boolean; /** Rend la phrase du refus, vide quand c'est enregistré. */ onEnregistrer: (champs: Champs, ancien: Goal | null) => Promise<string>; onClose: () => void };

export function ObjectifFeuille({ demande, ...reste }: Props & { demande: DemandeObjectif | null }) {
  const d = useDemande(demande);
  return d ? <Feuille key={d.numero} visible={Boolean(demande)} d={d.quoi} {...reste} /> : null;
}

// i18n-dynamic: "objectifs.mesures." i18n-dynamic: "objectifs.unites." i18n-dynamic: "objectifs.periodes."
const T = (cle: string) => t(`objectifs.${cle}` as MessageKey);
function Feuille({ visible, d, logs, occupe, onEnregistrer, onClose }: Props & { visible: boolean; d: DemandeObjectif }) {
  const { ancien = null, modele } = d;
  const [v, setV] = useState<Omit<Saisie, "title">>(() => {
    const base: Partial<Omit<Saisie, "sport">> & { sport?: string | null } = ancien ?? modele ?? {}, jours = datesDe("mois4");
    return { metric: base.metric ?? "distance", target: Number(base.target) || NaN, sport: base.sport && connu(base.sport) ? base.sport : "", start_date: base.start_date ?? jours.start_date, end_date: base.end_date ?? jours.end_date };
  });
  const [cible, setCible] = useState(() => ecrit(v.target)), [nomEcrit, setNomEcrit] = useState<string | null>(ancien ? ancien.title : null);
  const [refus, setRefus] = useState<{ champ: keyof Saisie | ""; phrase: string } | null>(null), [choix, setChoix] = useState<"" | "sport" | "tous">("");
  const nom = nomEcrit ?? (v.target > 0 ? nomPropose(v) : "");
  const changer = (plus: Partial<Saisie>) => { setRefus(null); setV((x) => ({ ...x, ...plus })); };
  const siens = () => { const c = new Map<string, number>(); for (const l of logs) if (connu(l.sport)) c.set(l.sport, (c.get(l.sport) ?? 0) + 1); return [...c].sort((a, b) => b[1] - a[1]).map(([s]) => s).slice(0, 6); };
  const sports = [...new Set([v.sport, ...siens()].filter(Boolean))], periode = periodeDe(v);
  const faute = (champ: keyof Saisie) => (refus?.champ === champ ? refus.phrase : "");
  const enregistrer = async () => {
    const saisie = { ...v, title: nom.replace(/\s+/g, " ").trim() }, non = verifier(saisie);
    if (non) return setRefus(non);
    const phrase = await onEnregistrer({ title: saisie.title, metric: v.metric, target: v.target, sport: v.sport || null, start_date: v.start_date, end_date: v.end_date }, ancien);
    if (phrase) setRefus({ champ: "", phrase }); else onClose();
  };
  return (
    <LocalSheet visible={visible} onClose={onClose} title={t(ancien ? "objectifs.modifier" : "objectifs.nouvel")} 
      footer={<View style={{ gap: 8 }}>{/* Un refus se lit au-dessus du bouton : au bas de la forme, il fallait défiler pour le voir. */}<Erreur testID="oj-erreur">{refus && !refus.champ ? refus.phrase : ""}</Erreur><Button label={t(ancien ? "objectifs.enregistrer" : "objectifs.creer")} loading={occupe} onPress={enregistrer} testID="oj-enregistrer" /></View>}>
      <View style={{ gap: 24 }}>
        <Segmented label={t("objectifs.mesure")} value={v.metric} options={MESURES.map((id) => ({ value: id, label: T(`mesures.${id}`) }))} onChange={(metric) => changer({ metric })} testID="oj-mesure" />
        <MeasureField label={t("objectifs.combien")} unit={T(`unites.${v.metric}`)} size="big" value={cible} maxLength={9} error={faute("target") || undefined} onChangeText={(s) => { setCible(s); changer({ target: nombre(s) ?? NaN }); }} testID="oj-target" />
        <View>
          <ListRow visual={v.sport ? <VisuelSport sport={v.sport} /> : undefined} title={t("objectifs.sport")} note={v.sport ? Sports.label(v.sport) : t("objectifs.tousSports")} last onPress={() => setChoix("sport")} testID="oj-sport" />
          <Erreur testID="oj-sport-error">{faute("sport")}</Erreur>
        </View>
        <View style={{ gap: 4 }}>
          <Txt as="row">{t("objectifs.periode")}</Txt>
          <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 8 }}>{PERIODES.map((id) => <Chip key={id} label={T(`periodes.${id}`)} selected={id === periode} onPress={() => changer(datesDe(id))} testID={`oj-periode-${id}`} />)}</View>
          <RangeeJour libelle={t("objectifs.debut")} jour={v.start_date} erreur={faute("start_date")} onChange={(start_date) => changer({ start_date })} testID="oj-debut" />
          <RangeeJour libelle={t("objectifs.fin")} jour={v.end_date} erreur={faute("end_date")} last onChange={(end_date) => changer({ end_date })} testID="oj-fin" />
        </View>
        <TextField label={t("objectifs.nom")} value={nom} maxLength={100} error={faute("title") || undefined} onChangeText={(s) => { setRefus(null); setNomEcrit(s.trim() ? s : null); }} testID="oj-nom" />
      </View>
      <Choisir visible={choix === "sport"} titre={t("objectifs.sport")} actif={v.sport || "tous"} onClose={() => setChoix("")} testID="oj-sport"
        options={[{ id: "tous", libelle: t("objectifs.tousSports") }, ...sports.map((id) => ({ id, libelle: Sports.label(id) })), { id: "autre", libelle: t("objectifs.autreSport") }]}
        onChoisir={(id) => { if (id === "autre") setChoix("tous"); else changer({ sport: id === "tous" ? "" : id }); }} />
      <TousSports visible={choix === "tous"} onClose={() => setChoix("")} onChoisir={(sport) => changer({ sport })} />
    </LocalSheet>
  );
}
/** Le même objectif, à partir d'aujourd'hui et sur la même durée. */
export const recommence = (g: Goal, now = new Date()): Partial<Saisie> => {
  const jours = Math.round((Date.parse(`${g.end_date}T12:00:00Z`) - Date.parse(`${g.start_date}T12:00:00Z`)) / 86400000);
  return { metric: g.metric, target: Number(g.target), sport: g.sport ?? "", start_date: Format.dateKey(now), end_date: Format.dateKey(Format.addDays(now, jours)) };
};
