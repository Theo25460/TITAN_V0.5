/* « Le point de la semaine » (L8): four notes out of five and a word, kept for oneself unless shown to the coach. One row on « Mon coach »,
   one sheet. The week is the one of the person's own clock, as on the website. */
import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { Icon } from "../../components/Icon";
import { Tap } from "../../components/Pressable";
import { Format } from "../../core";
import { accords, requireHealth, useAccords } from "../../data/accords";
import { ownerRpc } from "../../data/api";
import { t } from "../../i18n";
import { askHealth } from "../../lib/askHealth";
import { haptic } from "../../lib/haptics";
import { useSpace } from "../../theme/space";
import { colors, radius } from "../../theme/tokens";
import { Button, TARGET } from "../../ui/Button";
import { TextField } from "../../ui/Controls";
import { ListRow, Section } from "../../ui/Rows";
import { LocalSheet } from "../../ui/Sheet";
import { Txt } from "../../ui/Txt";
import { Bascule, Erreur } from "../planning/Commun";
import { Words } from "./CoachParts";
import { type Checkin, type CoachLink, dayOf, nameOf, useGesture, type useCheckins } from "./coachReads";
import { Failed } from "./parts";

/* i18n-dynamic: "coach.point." (fatigue, energy, sleep, motivation) */
const SCORES = ["fatigue", "energy", "sleep", "motivation"] as const;
type Read = ReturnType<typeof useCheckins>;
const monday = () => Format.dateKey(Format.weekStart());
/** « Fatigue 3 sur 5, Sommeil 4 sur 5 » */
export const scoresOf = (c: Checkin) => SCORES.filter((k) => c.scores?.[k]).map((k) => t("coach.point.note", { nom: t(`coach.point.${k}`), n: Number(c.scores![k]) })).reduce((dit, x, i) => dit + (i ? (i % 2 ? ", " : "\n") : "") + x, "");
export const weekOf = (c: Checkin) => t("coach.point.semaine", { jour: dayOf(c.week) });

/** Where this week stands, on one row. */
export function WeekRow({ read, last, onPress }: { read: Read; last?: boolean; onPress: () => void }) {
  // Before 15 nothing new is noted: the row stays to read the weeks already noted, and to choose who sees them.
  const closed = useAccords().healthRight === "no";
  if (!read.open || (closed && !read.rows?.length)) return null;
  const now = read.rows?.find((c) => c.week === monday());
  // R7: fatigue, energy, sleep and motivation are health data: the agreement comes before the first note.
  const open = async () => { if (closed || (await askHealth())) onPress(); };
  const said = read.failed ? t("coach.point.panne") : !read.rows ? (read.away ? t("coach.app.horsLigne") : undefined) : !now ? (closed ? undefined : t("coach.point.aFaire")) : t(now.shared ? "coach.point.partage" : "coach.point.prive");
  return <ListRow visual={<Icon name="gauge" size={24} color={colors.tx2} />} title={t("coach.point.titre")} detail={said} onPress={read.failed ? () => { void read.refetch(); } : () => { void open(); }} last={last} testID="coach-week" />;
}

export function WeekSheet({ owner, link, read, visible, onClose }: { owner: string; link: CoachLink; read: Read; visible: boolean; onClose: () => void }) {
  const { run, busy, say } = useGesture(owner), part = [[link.id, "points"]];
  const closed = useAccords().healthRight === "no";
  const now = read.rows?.find((c) => c.week === monday()), before = (read.rows ?? []).filter((c) => closed || c.week !== monday());
  const [scores, setScores] = useState<Record<string, number>>({}), [note, setNote] = useState(""), [shared, setShared] = useState(false), [error, setError] = useState("");
  // What the server holds fills the sheet when it opens, and once more if it arrives after: never over what is being typed.
  const [filled, setFilled] = useState(false), ready = read.rows !== undefined;
  useEffect(() => {
    if (!visible) return setFilled(false);
    if (filled || !ready) return;
    setScores(Object.fromEntries(SCORES.filter((k) => now?.scores?.[k]).map((k) => [k, Number(now!.scores![k])])));
    setNote(now?.note ?? ""); setShared(now?.shared === true); setError(""); setFilled(true);
  }, [visible, ready, filled, now]);
  const save = async () => {
    if (!SCORES.some((k) => scores[k])) return setError(t("coach.refus.BAD_SCORES"));
    if (!accords.get().canNote) return setError(t("accords.health.needed"));
    setError("");
    const refused = await run("save", async () => { await requireHealth(owner); return ownerRpc(owner, "titan_coach_checkin_v1", { p_link: link.id, p_scores: Object.fromEntries(SCORES.filter((k) => scores[k]).map((k) => [k, scores[k]])), p_note: note.trim() || null, p_shared: shared }); }, { done: t("coach.point.fait"), read: part });
    if (refused) setError(refused); else onClose();
  };
  const show = async (c: Checkin, on: boolean) => {
    const refused = await run(c.week, () => ownerRpc(owner, "titan_coach_checkin_share_v1", { p_link: link.id, p_week: c.week, p_shared: on }), { read: part });
    if (refused) setError(refused); else say({ text: t(on ? "coach.point.montre" : "coach.point.cache") });
  };
  return (
    <LocalSheet visible={visible} onClose={onClose} title={t("coach.point.titre")} footer={closed ? undefined :
      <View style={styles.foot}><Erreur testID="coach-week-error">{error}</Erreur><Button label={t("coach.enregistrer")} disabled={!filled} loading={busy === "save"} onPress={save} testID="coach-week-save" /></View>
    }>
      <View style={styles.body} testID="coach-week-sheet">
        {read.failed ? <Failed text={t("coach.point.panne")} onRetry={() => { void read.refetch(); }} /> : null}
        {closed ? null : <>
          <Words>{t("coach.point.aide")}</Words>
          {SCORES.map((k) => <Score key={k} id={k} name={t(`coach.point.${k}`)} value={scores[k] ?? 0} onChange={(n) => { setScores((s) => ({ ...s, [k]: n })); setError(""); }} />)}
          <TextField label={t("coach.point.mot")} value={note} onChangeText={setNote} multiline maxLength={500} testID="coach-week-note" />
          <Bascule label={t("coach.point.partager", { nom: nameOf(link, "athlete") })} hint={t("coach.point.partagerDetail")} value={shared} onChange={setShared} last testID="coach-week-share" />
        </>}
        {before.length ? (
          <Section title={t("coach.point.avant")}>
            <View>{before.map((c, i) => <Bascule key={c.week} label={weekOf(c)} hint={[scoresOf(c), c.note].filter(Boolean).join("\n")} value={c.shared === true} disabled={!!busy} onChange={(on) => { void show(c, on); }} last={i === before.length - 1} testID={`coach-week-${c.week}`} />)}</View>
          </Section>
        ) : null}
      </View>
    </LocalSheet>
  );
}

/** One question, five answers; touching the chosen one again takes it back. */
function Score({ id, name, value, onChange }: { id: string; name: string; value: number; onChange: (n: number) => void }) {
  const space = useSpace();
  return (
    <View style={{ gap: 4 }}>
      <Txt as="row">{name}</Txt>
      <View style={styles.scores} accessibilityRole="radiogroup" accessibilityLabel={name}>
        {[1, 2, 3, 4, 5].map((n) => {
          const on = n === value;
          return (
            <Tap key={n} haptics={false} onPress={() => { haptic("selection"); onChange(on ? 0 : n); }} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={t("coach.app.note", { nom: name, n })} style={[styles.score, on && { backgroundColor: space.soft, borderColor: space.accent }]} testID={`coach-week-${id}-${n}`}>
              <Txt as="label" color={on ? space.accent : colors.tx}>{String(n)}</Txt>
            </Tap>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  body: { gap: 16, paddingBottom: 8 }, foot: { gap: 8 },
  scores: { flexDirection: "row", gap: 8 },
  score: { flex: 1, minHeight: TARGET, borderRadius: radius.r2, borderWidth: 1, borderColor: colors.line4, alignItems: "center", justifyContent: "center" },
});
