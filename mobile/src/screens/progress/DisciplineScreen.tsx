/* Analyse par discipline (V1.7.5) : l'endurance sur des sorties comparables, la force par exercice et variante, l'escalade par échelle.
   Chaque mesure à côté de sa référence (les semaines d'avant, un bloc, une séance), puis les séances dont elle vient. Une valeur absente
   reste absente. Les nombres viennent du module commun (core/web/discipline-analysis.js). */
import { useNavigation } from "@react-navigation/native";
import { useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";
import { Screen } from "../../components/Screen";
import { DisciplineAnalysis, Sports, TrainingBlock, type AnalysisDiscipline, type AnalysisReference, type AnalysisRow, type Schedule } from "../../core";
import type { TrainingLog } from "../../core/types";
import { useLogs, usePrefs } from "../../data/hooks";
import { formatDate, formatNumber, getLocale, t, useLocale } from "../../i18n";
import type { MessageKey } from "../../i18n/messages";
import { cequiManque } from "../../lib/analysePhrases";
import { deviceZone, todayKey } from "../../lib/weekPlan";
import { sensDit } from "../../lib/progressionText";
import { layout } from "../../theme/tokens";
import { ListRow, Section } from "../../ui/Rows";
import { Txt } from "../../ui/Txt";
import { Etiquette } from "./Filtres";

export type Bloc = { id: string; title: string; start: string; end: string };

/* Les noms des mesures du module sont une liste fermée : ils viennent du catalogue, dans les trois langues. */
const NOMS: Record<string, string> = {
  "Sorties comparables": "outings", "Distance (médiane)": "distance", "Allure (médiane)": "pace", "Vitesse moyenne (médiane)": "speed", "Meilleure allure": "bestPace",
  "Meilleure vitesse moyenne": "bestSpeed", "Tenue de l’effort": "hold", "Écart entre kilomètres": "regularity", "Dénivelé positif par km (médiane)": "elevation",
  "Fréquence cardiaque moyenne (médiane)": "avgHr", "Séances avec cet exercice": "exerciseSessions", "Série de référence": "referenceSet",
  "Meilleure série par séance (médiane)": "topSet", "Volume par séance (médiane)": "volume", "Meilleure série (répétitions)": "bestSetReps",
  "Séries par séance (médiane)": "sets", "Répétitions par séance (médiane)": "reps", "RIR (médiane)": "rir", "Séances": "sessions", "Essais": "attempts",
  "Réussites": "successes", "Taux de réussite": "successRate", "Flashs": "flashes", "Meilleure réussite": "bestDone", "Meilleure tentative": "bestTried",
};
// i18n-dynamic: "progress.analysis.row."
const nomMesure = (label: string) => (NOMS[label] ? t(`progress.analysis.row.${NOMS[label]}` as MessageKey) : label);

/** A figure the module wrote in French: as-is in French; in English and German the session count and « non mesurée » come from the
    catalogue, and French numbers (« 1 234,5 ») take the language's separators. Units (km, min, kg, %) are the same in the three languages. */
export function localDisplay(display: string): string {
  if (getLocale() === "fr") return display;
  const count = /^(\d+) séances?$/.exec(display);
  if (count) return t("common.sessions", { count: Number(count[1]) });
  if (display === "non mesurée") return t("progress.analysis.unmeasured");
  return display.replace(/\d{1,3}(?:[\u202f\u00a0 ]\d{3})+(?:,\d+)?|\d+,\d+/g, (n) => {
    const [int, dec = ""] = n.split(",");
    return formatNumber(Number(`${int!.replace(/[\u202f\u00a0 ]/g, "")}.${dec || "0"}`), dec.length);
  });
}

function Mesure({ r, comparee, last }: { r: AnalysisRow; comparee: boolean; last: boolean }) {
  const detail = [
    comparee && r.reference?.measured ? t("progres.contre", { valeur: localDisplay(r.reference.display) }) : "",
    comparee ? sensDit(r.direction) : "",
    r.current.measured < r.current.total ? t("progres.mesureSur", { n: r.current.measured, sur: r.current.total }) : "",
  ].filter(Boolean).join(", ");
  return <ListRow title={nomMesure(r.label)} note={localDisplay(r.current.display)} detail={detail || undefined} last={last} testID={`analysis-row-${r.id}`} />;
}

/** « ≈ 78 km, Chemin roulant » : deux informations au plus. Le sport se choisit déjà à côté, ou il est le seul. */
const nomGroupe = (g: { label: string; sport: string }) => {
  const dits = g.label.split(" · ");
  return (dits.length > 2 ? dits.filter((x) => x !== Sports.label(g.sport)) : dits).join(", ");
};

const SEMAINES = ["6", "12", "26"] as const;
export function Discipline({ logs, blocs = [], now = new Date(), onOpen }: { logs: TrainingLog[]; blocs?: Bloc[]; now?: Date; onOpen: (id: string) => void }) {
  useLocale();
  const [discipline, setDiscipline] = useState<AnalysisDiscipline>("endurance");
  const [sport, setSport] = useState<string | null>(null);
  const [groupe, setGroupe] = useState<string | null>(null);
  const [semaines, setSemaines] = useState<(typeof SEMAINES)[number]>("12");
  const [ref, setRef] = useState("period");

  const sports = useMemo(() => (discipline === "endurance" ? DisciplineAnalysis.sports(logs, "endurance") : []), [logs, discipline]);
  const leSport = discipline === "endurance" ? (sports.some((s) => s.sport === sport) ? sport : sports[0]?.sport) || undefined : undefined;
  const groupes = useMemo(() => DisciplineAnalysis.groups(logs, discipline, { sport: leSport }), [logs, discipline, leSport]);
  const leGroupe = groupes.some((g) => g.id === groupe) ? groupe! : groupes[0]?.id;
  const bloc = blocs.find((b) => `block:${b.id}` === ref);
  const reference: AnalysisReference = ref === "none" ? null : bloc ? { kind: "block", ...bloc } : ref.startsWith("session:") ? { kind: "session", id: ref.slice(8) } : { kind: "period" };
  const options = { discipline, sport: leSport, group: leGroupe, now, weeks: Number(semaines) };
  const v = useMemo(() => DisciplineAnalysis.view(logs, { ...options, reference }), [logs, discipline, leSport, leGroupe, semaines, ref, blocs]); // eslint-disable-line react-hooks/exhaustive-deps
  // Les séances d'avant restent au choix, même quand l'une d'elles sert de référence.
  const avant = useMemo(() => (DisciplineAnalysis.view(logs, { ...options, reference: { kind: "period" } })?.series ?? []).filter((p) => p.side !== "current"), [logs, discipline, leSport, leGroupe, semaines]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!v) return null;

  const jour = (iso: string) => { const d = new Date(iso); return formatDate(d, d.getFullYear() === now.getFullYear() ? { day: "numeric", month: "long" } : { day: "numeric", month: "long", year: "numeric" }); };
  const comparee = v.reference?.status === "ok", manque = cequiManque(v) || (v.reference && !comparee ? t("progres.rienAComparer") : "");
  const depart = (quoi: () => void) => { quoi(); setRef("period"); };
  const references = [
    { id: "period", nom: t("progres.semainesAvant", { n: semaines }) }, ...blocs.map((b) => ({ id: `block:${b.id}`, nom: b.title, note: `${jour(`${b.start}T12:00:00`)} – ${jour(`${b.end}T12:00:00`)}` })),
    ...avant.map((p) => ({ id: `session:${p.id}`, nom: jour(p.date), note: localDisplay(p.display) })), { id: "none", nom: t("progres.sansComparer") },
  ];
  const seances = (titre: string, liste: typeof v.series) => (liste.length ? (
    <Section title={titre}><View>{[...liste].reverse().map((p, k) => <ListRow key={p.id} title={jour(p.date)} note={localDisplay(p.display)} onPress={() => onOpen(p.id)} last={k === liste.length - 1} testID={`analysis-point-${p.id}`} />)}</View></Section>
  ) : null);

  return (
    <View testID="discipline-analysis">
      <View style={styles.etiquettes}>
        <Etiquette titre={t("progres.choisir.discipline")} active options={[{ id: "endurance", nom: t("progress.analysis.endurance") }, { id: "strength", nom: t("progress.records.kind.strength") }, { id: "climbing", nom: t("progress.records.kind.climbing") }]} valeur={discipline} onChange={(d) => depart(() => { setDiscipline(d); setGroupe(null); })} testID="analysis-discipline" />
        {sports.length > 1 && leSport ? <Etiquette titre={t("progres.choisirSport")} options={sports.map((s) => ({ id: s.sport, nom: Sports.label(s.sport), note: t("common.sessions", { count: s.sessions }) }))} valeur={leSport} onChange={(s) => depart(() => { setSport(s); setGroupe(null); })} testID="analysis-sport" /> : null}
        {leGroupe ? <Etiquette titre={t("progres.choisir.groupe")} options={groupes.map((g) => ({ id: g.id, nom: nomGroupe(g), note: t("common.sessions", { count: g.sessions }) }))} valeur={leGroupe} onChange={(g) => depart(() => setGroupe(g))} testID="analysis-group" /> : null}
        <Etiquette titre={t("progres.choisirPeriode")} options={SEMAINES.map((n) => ({ id: n, nom: t("progres.nSemaines", { n }) }))} valeur={semaines} onChange={setSemaines} testID="analysis-weeks" />
        {v.group ? <Etiquette titre={t("progres.choisir.reference")} options={references} valeur={ref} onChange={setRef} testID="analysis-ref" /> : null}
      </View>
      {!v.group ? <Txt testID="analysis-empty">{cequiManque(v)}</Txt> : (
        <>
          {manque ? <Txt as="secondary" testID="analysis-reference-note">{manque}</Txt> : null}
          <View>{v.rows.map((r, k) => <Mesure key={r.id} r={r} comparee={comparee} last={k === v.rows.length - 1} />)}</View>
          {v.levels?.current?.length ? (
            <Section title={t("progres.parNiveau")}>
              <View testID="analysis-levels">{v.levels.current.map((l, k, tous) => <ListRow key={l.grade} title={l.grade} note={`${t("progres.reussies", { count: l.done })}, ${t("progres.tentees", { count: l.tried })}`} last={k === tous.length - 1} testID={`analysis-level-${l.grade}`} />)}</View>
            </Section>
          ) : null}
          {seances(t("progres.mesure.seances"), v.series.filter((p) => p.side !== "reference"))}
          {seances(t("progres.seancesAvant"), v.series.filter((p) => p.side === "reference"))}
        </>
      )}
    </View>
  );
}

/** Le carnet et ses archives (le module les met de côté et le dit), et les blocs du planning. */
export function DisciplineScreen() {
  const navigation = useNavigation();
  const q = useLogs();
  const prefs = usePrefs();
  const logs = useMemo(() => [...new Map([...(q.logs ?? []), ...(q.archived ?? [])].map((l) => [String(l.id), l] as const)).values()], [q.logs, q.archived]);
  const blocs = useMemo(() => {
    try { return TrainingBlock.list((prefs.schedule ?? {}) as Schedule, logs, { today: todayKey(), zone: deviceZone() }).filter((b) => b.state !== "removed").map((b) => ({ id: b.id, title: b.title, start: b.start, end: b.end })); } catch { return []; }
  }, [prefs.schedule, logs]);
  return <Screen padded={false}><View style={styles.corps}><Discipline logs={logs} blocs={blocs} onOpen={(id) => navigation.navigate("SessionDetail", { id })} /></View></Screen>;
}

const styles = StyleSheet.create({
  corps: { paddingHorizontal: layout.margin },
  etiquettes: { flexDirection: "row", flexWrap: "wrap", columnGap: 8 },
});
