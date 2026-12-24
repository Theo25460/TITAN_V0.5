/* Climbing (SEA-11, for the app): one counter per grade. Where and how it is climbed is one row, already set as last time. */
import { useMemo, useState } from "react";
import { View } from "react-native";
import { BELAYS, climbLabel, GRADE_LADDER, GRADE_SYSTEMS, type SessionDraft } from "../../core/session";
import type { TrainingLog } from "../../core/types";
import { t } from "../../i18n";
import { changeWall, countGrade, countsOf, countUngraded, gradesOffered, ungraded } from "../../lib/grades";
import { Button } from "../../ui/Button";
import { Chip, CountRow, Segmented } from "../../ui/Controls";
import { ListRow } from "../../ui/Rows";
import { LocalSheet } from "../../ui/Sheet";
import { Txt } from "../../ui/Txt";

const Line = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <View>
    <Txt as="secondary">{title}</Txt>
    <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 8 }}>{children}</View>
  </View>
);

export function ClimbingEditor({ draft, logs, onChange }: { draft: SessionDraft; logs: TrainingLog[]; onChange: (change: (d: SessionDraft) => SessionDraft) => void }) {
  const { discipline, location, system, belay, successes, best } = draft.climbing;
  const [sheet, setSheet] = useState<"wall" | "grade" | null>(null);
  const [added, setAdded] = useState<string[]>([]);
  const ladder = GRADE_LADDER[system] ?? [];
  const counts = countsOf(draft.extras?.grades);
  const offered = useMemo(() => gradesOffered(logs, system), [logs, system]);
  const rows = ladder.filter((g) => counts[g] || offered.includes(g) || added.includes(g));
  const others = ladder.filter((g) => !rows.includes(g));
  const wall = t(location === "Extérieur" ? "entry.climb.out" : "entry.climb.in", { discipline: climbLabel(discipline) });
  const total = Number(successes) || 0;
  const free = ungraded(draft);
  return (
    <View>
      <ListRow title={wall} detail={[climbLabel(system), discipline === "Voie" && belay ? climbLabel(belay) : ""].filter(Boolean).join(", ")} onPress={() => setSheet("wall")} testID="climb-wall" />
      {rows.map((g) => <CountRow key={g} testID={`grade-${g}`} label={g} value={counts[g] ?? 0} onChange={(n) => onChange((d) => countGrade(d, g, n))} />)}
      {free ? <CountRow testID="grade-none" label={t("entry.climb.none")} value={free} onChange={(n) => onChange((d) => countUngraded(d, n))} /> : null}
      <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", justifyContent: "space-between", columnGap: 12 }}>
        <Button kind="text" icon="plus" label={t("entry.climb.other")} onPress={() => setSheet("grade")} style={{ paddingHorizontal: 0 }} testID="climb-other" />
        {total ? <Txt as="secondary" testID="climb-total" accessibilityLiveRegion="polite">{best ? t("entry.climb.totalBest", { count: total, best }) : t("entry.climb.total", { count: total })}</Txt> : null}
      </View>
      <LocalSheet visible={sheet === "wall"} onClose={() => setSheet(null)} title={t("entry.climb.where")}>
        <View style={{ gap: 20 }}>
          <Segmented label={t("session.form.discipline")} testID="climb-discipline" value={discipline} onChange={(v) => onChange((d) => changeWall(d, { discipline: v, system: GRADE_SYSTEMS[v][0] }))} options={[{ value: "Bloc", label: climbLabel("Bloc") }, { value: "Voie", label: climbLabel("Voie") }]} />
          <Segmented label={t("session.form.place")} testID="climb-place" value={location} onChange={(v) => onChange((d) => changeWall(d, { location: v }))} options={[{ value: "Salle", label: t("session.form.indoors") }, { value: "Extérieur", label: t("session.form.outdoors") }]} />
          {discipline === "Bloc"
            ? <Line title={t("entry.climb.system")}>{GRADE_SYSTEMS.Bloc.map((s) => <Chip key={s} label={climbLabel(s)} selected={system === s} onPress={() => onChange((d) => changeWall(d, { system: s }))} />)}</Line>
            : <Line title={t("entry.climb.belay")}>{BELAYS.map((b) => <Chip key={b} label={climbLabel(b)} selected={belay === b} onPress={() => onChange((d) => changeWall(d, { belay: belay === b ? "" : b }))} />)}</Line>}
        </View>
      </LocalSheet>
      <LocalSheet visible={sheet === "grade"} onClose={() => setSheet(null)} title={t("entry.climb.other")}>
        <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 8 }} testID="grade-ladder">
          {others.map((g) => <Chip key={g} label={g} onPress={() => { setAdded([...added, g]); onChange((d) => countGrade(d, g, 1)); setSheet(null); }} />)}
        </View>
      </LocalSheet>
    </View>
  );
}
