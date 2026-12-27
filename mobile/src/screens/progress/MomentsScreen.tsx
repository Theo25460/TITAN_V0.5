/* Grands moments : ce que la page Carrière gardait et que Statistiques ne montre pas (PRO-30). Les distances et les pas cumulés, les étapes,
   les chapitres. Seulement ce que les séances prouvent (core/web/career.js). */
import { StyleSheet, View } from "react-native";
import { Insigne } from "../../components/Crest";
import { Icon, type IconName } from "../../components/Icon";
import { LifeChapters } from "../../components/LifeChapters";
import { Screen } from "../../components/Screen";
import { ErrorState } from "../../components/States";
import { Format, Insignes, Sports, type Career } from "../../core";
import type { TrainingLog } from "../../core/types";
import { useCareer } from "../../data/career";
import { useLogs } from "../../data/hooks";
import { formatDate, formatNumber, getLocale, t, useLocale } from "../../i18n";
import type { MessageKey } from "../../i18n/messages";
import { yearProjection } from "../../lib/habits";
import { ecrireValeur } from "../../lib/progresPhrases";
import { colors, layout } from "../../theme/tokens";
import { ListRow, Section } from "../../ui/Rows";
import { Skeleton } from "../../ui/Skeleton";
import { Txt } from "../../ui/Txt";

const jour = (iso: string) => formatDate(iso, { day: "numeric", month: "long", year: "numeric" });
const PREMIERS: Record<string, MessageKey> = { "5": "progress.career.first5k", "10": "progress.career.first10k", "21.1": "progress.career.firstHalf", "42.2": "progress.career.firstMarathon" };

/** Une étape du module : ses mots en français, refaite depuis son identifiant en anglais et en allemand. */
export function nomEtape(m: { id: string; title: string; sport?: string }): string {
  if (getLocale() === "fr") return m.title;
  const [genre, a, b] = m.id.split(":"), n = Number(a);
  if (genre === "sessions") return n === 1 ? t("progress.career.firstSession") : t("progress.career.sessionsMark", { count: n });
  if (genre === "hours") return t("progress.career.hoursMark", { hours: formatNumber(n) });
  if (genre === "foot") return t("progress.career.footMark", { km: formatNumber(n) });
  if (genre === "bike") return t("progress.career.bikeMark", { km: formatNumber(n) });
  if (genre === "elevation") return n === 8848 ? t("progress.career.everest") : t("progress.career.elevationMark", { meters: formatNumber(n) });
  if (genre === "single" && a === "foot" && b && PREMIERS[b]) return t(PREMIERS[b]);
  if (genre === "single" && a === "bike" && b) return t("progress.career.firstRide", { km: formatNumber(Number(b)) });
  return m.title;
}

const SIGNES: Record<string, IconName> = { sessions: "flag", hours: "clock", elevation: "mountain" };
/** L'insigne de l'étape, s'il existe ; sinon le signe de ce qu'elle compte. */
function Visuel({ id }: { id: string }) {
  const cle = Insignes.cle(id);
  return cle ? <Insigne cle={cle} /> : <View style={styles.signe}><Icon name={SIGNES[id.split(":")[0]!] ?? "route"} size={24} color={colors.tx2} /></View>;
}

/** Ce qui s'additionne sur toute une vie sportive, une rangée par mesure prouvée. */
function cumuls(c: Career, logs: TrainingLog[]) {
  const d = c.distance, an = yearProjection(logs);
  return [
    { nom: an ? t("progres.enAnnee", { annee: an.year }) : "", valeur: an ? ecrireValeur("min", an.hours * 60) : "", detail: an ? t("progres.auRythme", { heures: Format.number(an.projected) }) : undefined },
    { nom: t("progres.aPied"), valeur: d.footKm > 0 ? ecrireValeur("km", d.footKm) : "" },
    { nom: t("progres.aVelo"), valeur: d.bikeKm > 0 ? ecrireValeur("km", d.bikeKm) : "" },
    { nom: t("progres.aLaNage"), valeur: d.swimMeters > 0 ? ecrireValeur(d.swimMeters >= 1000 ? "km" : "m", d.swimMeters >= 1000 ? d.swimMeters / 1000 : d.swimMeters) : "" },
    { nom: t("progres.mesure.denivele"), valeur: c.elevation.meters > 0 ? ecrireValeur("m", c.elevation.meters) : "" },
    { nom: t("progres.poidsSouleve"), valeur: c.strength.volumeKg > 0 ? ecrireValeur("kg", c.strength.volumeKg) : "", detail: c.strength.sets > 0 ? `${t("progres.series", { count: c.strength.sets })}, ${ecrireValeur("reps", c.strength.reps)}` : undefined },
    { nom: t("progres.pasCumules"), valeur: c.steps ? Format.number(c.steps.total) : "", detail: c.steps ? t("progres.pasEstimation", { count: c.steps.days }) : undefined },
  ].filter((x) => x.valeur);
}

export function MomentsScreen() {
  useLocale();
  const { career: c, loading, error } = useCareer("all");
  const { active } = useLogs();
  if (loading) return <Screen><Skeleton rows={6} /></Screen>;
  if (error && c.empty) return <Screen><ErrorState error={error} /></Screen>;
  const lignes = cumuls(c, active);
  return (
    <Screen padded={false}>
      <View style={styles.corps}>
        {c.empty ? <Txt>{t("progres.momentsVide")}</Txt> : null}
        {lignes.length ? (
          <Section title={t("progres.auTotal")} first>
            <View testID="moments-cumuls">{lignes.map((x, k) => <ListRow key={x.nom} title={x.nom} detail={x.detail} value={x.valeur} last={k === lignes.length - 1} />)}</View>
          </Section>
        ) : null}
        {c.milestones.length ? (
          <Section title={t("progres.etapes")}>
            <View testID="moments-etapes">{c.milestones.map((m, k) => <ListRow key={m.id} visual={<Visuel id={m.id} />} title={nomEtape(m)} detail={[jour(m.date), m.id.startsWith("sessions:1") && m.sport ? Sports.label(m.sport) : ""].filter(Boolean).join(", ")} last={k === c.milestones.length - 1} />)}</View>
          </Section>
        ) : null}
        <LifeChapters />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({ corps: { paddingHorizontal: layout.margin, paddingTop: 8 }, signe: { width: 44, height: 44, alignItems: "center", justifyContent: "center" } });
