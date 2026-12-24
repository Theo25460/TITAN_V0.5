/* Les pas, une mesure de Progrès : le nombre du jour, la semaine, les 30 jours et l'objectif. Les sources se règlent dans Réglages (PRO-37). */
import { useNavigation } from "@react-navigation/native";
import { useState } from "react";
import { Platform, StyleSheet, View } from "react-native";
import { Screen } from "../../components/Screen";
import { stepsStatus } from "../../components/StepsCard";
import { Format } from "../../core";
import { useSteps } from "../../data/steps";
import { formatDate, formatTime, getLocale, t } from "../../i18n";
import type { MessageKey } from "../../i18n/messages";
import { approxKm } from "../../lib/stepLedger";
import { GOAL_MAX, GOAL_MIN, GOAL_PRESETS, stepsText } from "../../lib/steps";
import { colors } from "../../theme/tokens";
import { Button, IconButton } from "../../ui/Button";
import { Bars } from "../../ui/Charts";
import { Empty, ListRow, Progress, Section } from "../../ui/Rows";
import { LocalSheet } from "../../ui/Sheet";
import { Skeleton } from "../../ui/Skeleton";
import { Figure, Txt } from "../../ui/Txt";
import { Valeurs } from "../progress/Reponse";

const midi = (jour: string) => new Date(`${jour}T12:00:00`);
const nomJour = (jour: string) => formatDate(midi(jour), { weekday: "long", day: "numeric", month: "long" });
// i18n-dynamic: "settings.steps.day."
const jourCourt = (jour: string) => t(`settings.steps.day.${midi(jour).getDay()}` as MessageKey);
/** Le français garde son écriture (« 0,4 km ») ; les autres langues, leur unité. */
const distance = (pas: number) => (getLocale() === "fr" ? `${String(approxKm(pas)).replace(".", ",")} km` : Format.distance(approxKm(pas)));

export function StepsScreen() {
  const s = useSteps();
  const navigation = useNavigation();
  const [feuille, setFeuille] = useState<"objectif" | "valeurs" | null>(null);
  if (s.loading && !s.hasAny) return <Screen><Skeleton rows={3} /></Screen>;
  const v = s.view;
  const sources = () => navigation.navigate("Sources");
  // Un iPhone sans capteur ouvert : rien n'est compté, rien n'est montré ni proposé comme s'il l'était (C1 P1-5).
  if (Platform.OS === "ios" && !s.own.supported && s.connected !== true && !s.hasAny) return <Screen><View testID="steps-ios"><Empty sentence={t("settings.steps.iosTitle")} /></View></Screen>;
  if (!s.hasAny && !s.own.enabled && s.connected !== true && !s.failed) return <Screen><Empty sentence={t("progres.pas.vide")} action={t("progres.pas.choisirSource")} onAction={sources} /></Screen>;

  const semaine = v.week.map((w) => ({ nom: nomJour(w.day), valeur: w.steps === null ? "–" : stepsText(w.steps) }));
  const etat = stepsStatus(s, Date.now());
  const phraseSemaine = v.weekAverage ? t("progres.pas.semaine", { average: stepsText(v.weekAverage) }) : "";
  const choisir = (n: number | null) => { setFeuille(null); s.setGoal(n); };
  return (
    <Screen>
      <View style={styles.jour} testID="steps-hero">
        {v.today === null ? <Txt as="row">{t(s.failed ? "progres.pas.indisponible" : "progres.pas.aucun")}</Txt> : (
          <>
            <View accessible accessibilityLabel={t("settings.steps.todayA11y", { steps: stepsText(v.today) })}><Figure size="big" value={stepsText(v.today)} unit={t("progres.pas.unite", { count: v.today })} /></View>
            {v.goal ? <Progress value={v.today} max={v.goal} label={t("progres.pas.objectif")} /> : null}
            {v.goal ? <Txt>{v.today >= v.goal ? t("progres.pas.atteint", { goal: stepsText(v.goal) }) : t("progres.pas.reste", { steps: stepsText(v.goal - v.today) })}</Txt> : null}
            <Txt as="secondary">{t("progres.pas.environ", { distance: distance(v.today) })}</Txt>
          </>
        )}
        <Txt as="secondary" color={etat.level === "stale" ? colors.warn : undefined} testID="steps-freshness">{etat.text}</Txt>
        {s.own.partialFirstDay && s.source === "titan" && s.own.startedAt ? <Txt as="secondary">{t("progres.pas.depuis", { time: formatTime(new Date(s.own.startedAt)) })}</Txt> : null}
        {s.own.estimatedToday > 0 ? <Txt as="secondary">{t("progres.pas.estimes", { steps: stepsText(s.own.estimatedToday) })}</Txt> : null}
        {s.error ? <Txt as="secondary" tone="attention" accessibilityRole="alert">{s.error}</Txt> : null}
        {s.connected ? <Button kind="text" label={t(s.syncing ? "settings.steps.refreshing" : "progres.pas.actualiser")} disabled={s.syncing} onPress={() => s.refresh(false)} style={styles.actualiser} testID="steps-refresh" /> : null}
      </View>

      {v.weekAverage ? (
        <Section>
          <Bars
            sentence={phraseSemaine} detail={v.previousWeekAverage ? t("progres.pas.semaineAvant", { average: stepsText(v.previousWeekAverage) }) : undefined}
            action={<IconButton icon="chevron" label={t("progres.valeurs", { phrase: phraseSemaine })} onPress={() => setFeuille("valeurs")} testID="valeurs-pas" />}
            values={v.week.map((w) => w.steps ?? 0)} labels={semaine.map((l) => l.nom)} average={v.weekAverage}
            marks={[0, Math.floor((v.week.length - 1) / 2), v.week.length - 1].filter((k, i, xs) => xs.indexOf(k) === i).map((index) => ({ index, text: jourCourt(v.week[index].day) }))}
            format={(n, k) => (k === undefined ? stepsText(n) : semaine[k].valeur)}
          />
        </Section>
      ) : null}

      <Section>
        {v.month.average ? <ListRow title={t("progres.pas.mois")} detail={t("progres.pas.joursComptes", { count: v.month.days })} value={stepsText(v.month.average)} unit={t("progres.pas.parJour")} testID="steps-month" /> : null}
        <ListRow title={t("progres.pas.objectif")} note={v.goal ? stepsText(v.goal) : t("progres.pas.sansObjectif")} onPress={() => setFeuille("objectif")} testID="steps-goal" />
        <ListRow title={t("settings.steps.sources")} onPress={sources} last testID="steps-sources" />
      </Section>

      <LocalSheet visible={feuille === "valeurs"} onClose={() => setFeuille(null)} tall title={phraseSemaine}><Valeurs titre={phraseSemaine} lignes={[...semaine].reverse()} /></LocalSheet>
      <LocalSheet visible={feuille === "objectif"} onClose={() => setFeuille(null)} tall title={t("progres.pas.objectif")}>
        {GOAL_PRESETS.map((n) => <ListRow key={n} title={stepsText(n)} selected={v.goal === n} onPress={() => choisir(n)} testID={`goal-${n}`} />)}
        {v.goal ? <ListRow title={t("progres.pas.moins", { steps: stepsText(1000) })} onPress={() => s.setGoal(Math.max(GOAL_MIN, v.goal! - 1000))} chevron={false} testID="goal-moins" /> : null}
        {v.goal ? <ListRow title={t("progres.pas.plus", { steps: stepsText(1000) })} onPress={() => s.setGoal(Math.min(GOAL_MAX, v.goal! + 1000))} chevron={false} testID="goal-plus" /> : null}
        <ListRow title={t("progres.pas.sansObjectif")} selected={!v.goal} onPress={() => choisir(null)} last testID="goal-aucun" />
      </LocalSheet>
    </Screen>
  );
}

const styles = StyleSheet.create({ jour: { gap: 8 }, actualiser: { alignSelf: "flex-start" } });
