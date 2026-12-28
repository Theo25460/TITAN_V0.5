/* « Reprendre sa semaine » (F9), for the coach: the sessions they suggested one week, seven days later, each one editable, sent together and never
   twice. The rules are core/coachReprise.ts; the same sheet as the website (js/app/coach-reprise.js). */
import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { Format, Sports } from "../../core";
import { type Again, CoachAgain, type Suggested, type WeekName } from "../../core/coachReprise";
import { t } from "../../i18n";
import { dateDe, jourLong, majuscule } from "../../lib/prevoir";
import { feuille } from "../../theme/mode";
import { colors } from "../../theme/tokens";
import { Button } from "../../ui/Button";
import { Chip, TextField } from "../../ui/Controls";
import { sheetsClosed } from "../../ui/modalTurn";
import { ListRow } from "../../ui/Rows";
import { LocalSheet } from "../../ui/Sheet";
import { Txt } from "../../ui/Txt";
import { Bascule, Erreur, RangeeJour, TousSports, VisuelSport } from "../planning/Commun";
import { between, weekWords } from "./coachFacts";
import { Words } from "./CoachParts";
import { type CoachLink, dayOf, everyTask, portal, type Task, useGesture, useTasks } from "./coachReads";
import { Chips } from "./parts";

const WEEKS: readonly WeekName[] = ["passee", "cette"];
const later = (day: string) => Format.dateKey(Format.addDays(dateDe(day), 7));

/** The sessions suggested to this athlete, and whether one of the two weeks can be sent again. asked: what the sheet opens with. */
export function useAgain(owner: string, link: CoachLink | null, enabled = true) {
  const { rows, more } = useTasks(owner, link, enabled), { run, busy, say } = useGesture(owner), [asked, setAsked] = useState<Task[] | null>(null);
  const start = async () => {
    if (!link || !rows) return;
    if (!more) return setAsked(rows);
    let all: Task[] = [];
    const refused = await run("again", async () => { all = (await everyTask(owner, link.id)).rows; }, { read: [] });
    if (refused) say({ text: refused }); else setAsked(all);
  };
  return { can: enabled && !!link && !link.paused && !!rows && CoachAgain.choisir(rows) !== "", start, busy: busy === "again", asked, close: () => setAsked(null) };
}

/** onSent: the week and its facts, ready for a message, once the sheet has gone. Without it, nothing is written. */
export function WeekSheet({ owner, link, asked, onClose, onSent }: { owner: string; link: CoachLink; asked: Task[] | null; onClose: () => void; onSent?: (words: string) => void }) {
  const { run, busy, say } = useGesture(owner);
  const [rows, setRows] = useState<Task[]>([]), [week, setWeek] = useState<WeekName>("passee"), [list, setList] = useState<Again[]>([]), [error, setError] = useState(""), [edited, setEdited] = useState<Again | null>(null);
  // What the athlete already had when the week was shown is not counted as sent.
  const [had, setHad] = useState<ReadonlySet<string>>(new Set()), sending = useRef(false), tries = useRef({ sent: 0, cut: false });
  const show = (which: WeekName, from: Task[]) => {
    const l = CoachAgain.pointer(CoachAgain.reprendre(from, which), from);
    setWeek(which); setList(l); setHad(new Set(l.filter((s) => s.deja).map((s) => s.id))); setError("");
  };
  useEffect(() => { if (asked) { tries.current = { sent: 0, cut: false }; setRows(asked); setEdited(null); show(CoachAgain.choisir(asked) || "passee", asked); } }, [asked]);
  // The follow is paused meanwhile: these sessions have nobody to go to.
  useEffect(() => { if (asked && link.paused) onClose(); }, [asked, link.paused, onClose]);
  const days = CoachAgain.semaines()[week], next = { du: later(days.du), au: later(days.au) }, left = CoachAgain.restantes(list).length, choices = WEEKS.filter((w) => CoachAgain.reprendre(rows, w).length);
  const others = rows.filter((x) => x.planned_date >= next.du && x.planned_date <= next.au && x.status !== "cancelled" && x.status !== "declined").length - had.size;
  const change = (id: string, what: Partial<Again>) => { setList((l) => CoachAgain.pointer(CoachAgain.changer(l, id, what), rows)); setError(""); };
  const send = async () => {
    if (sending.current) return;
    if (!left) return setError(t("coach.reprise.choisis"));
    sending.current = true;
    setError("");
    let now = list, known = rows, words = "";
    const refused = await run("week", async () => {
      const r = await CoachAgain.envoyer(list, { relire: async () => (known = (await everyTask(owner, link.id)).rows), assigner: (s) => portal(owner, "assign", { link_id: link.id, ...s }) });
      now = r.liste;
      tries.current.sent += r.parties;
      if (r.erreur) throw r.erreur;
      if (onSent) words = await weekWords(owner, link, week, known);
    }, { read: [[link.id, "seances"], ["prevues"], ["suivis"]] });
    sending.current = false;
    if (refused) tries.current.cut = true;
    // After a cut, a session that arrived without an answer did leave from here. Without one, a session found there came from elsewhere.
    const sent = tries.current.cut ? now.filter((s) => s.deja && !had.has(s.id)).length : tries.current.sent;
    // What is sure, then what went wrong, then what reassures: starting again sends nothing twice.
    if (refused) {
      setRows(known); setList(now);
      return setError([sent ? t("coach.reprise.parties", { count: sent, de: sent + CoachAgain.restantes(now).length }) : "", refused, t("coach.reprise.sansDouble")].filter(Boolean).join(" "));
    }
    onClose();
    await sheetsClosed();
    say({ text: sent ? t("coach.reprise.envoyees", { count: sent }) : t("coach.reprise.dejaToutes") });
    if (words) onSent?.(words);
  };
  return (
    <LocalSheet visible={!!asked} onClose={onClose} title={t("coach.reprise.titre")} tall footer={
      <View style={styles.foot}>
        <Erreur testID="coach-week-error">{error}</Erreur>
        <Button label={left ? t("coach.reprise.envoyer", { count: left }) : t("coach.reprise.envoyerRien")} loading={busy === "week"} onPress={send} testID="coach-week-send" />
      </View>
    }>
      <View style={styles.body} testID="coach-week-sheet">
        {choices.length > 1 ? <Chips label={t("coach.reprise.quelle")}>{choices.map((w) => <Chip key={w} label={t(w === "passee" ? "coach.reprise.passee" : "coach.reprise.cette")} selected={w === week} onPress={() => { if (!sending.current && w !== week) show(w, rows); }} testID={`coach-week-${w}`} />)}</Chips> : null}
        <Txt>{t("coach.reprise.phrase", { entre: between(days) })}</Txt>
        <View>{list.map((s, i) => <Row key={s.id} s={s} busy={busy === "week"} last={i === list.length - 1} onPick={(choisie) => change(s.id, { choisie })} onEdit={() => setEdited(s)} />)}</View>
        {others > 0 ? <Words testID="coach-week-others">{t("coach.reprise.autres", { count: others, entre: between(next) })}</Words> : null}
        <Words>{t("coach.reprise.aide")}</Words>
      </View>
      <EditSheet session={edited} onClose={() => setEdited(null)} onKeep={(what) => { if (edited) change(edited.id, what); setEdited(null); }} />
    </LocalSheet>
  );
}

function Row({ s, busy, last, onPick, onEdit }: { s: Again; busy: boolean; last: boolean; onPick: (v: boolean) => void; onEdit: () => void }) {
  const day = majuscule(jourLong(s.planned_date)), when = `${day}, ${Sports.label(s.sport)}`;
  if (s.deja) return <View testID={`coach-week-row-${s.id}`}><ListRow visual={<VisuelSport sport={s.sport} />} title={s.title} detail={`${when}. ${t("coach.reprise.deja")}`} last={last} /></View>;
  const note = CoachAgain.passe(s) ? t("coach.reprise.passe") : s.refusee ? t("coach.reprise.refusee", { jour: dayOf(s.venue) }) : "";
  return (
    <View style={!last && styles.under} testID={`coach-week-row-${s.id}`}>
      <Bascule label={s.title} hint={[when, note].filter(Boolean).join(". ")} value={s.choisie} disabled={busy} onChange={onPick} last testID={`coach-week-pick-${s.id}`} />
      <Button kind="text" label={t("coach.reprise.modifier")} accessibilityLabel={t("coach.reprise.modifierLa", { seance: s.title, jour: jourLong(s.planned_date) })} disabled={busy} onPress={onEdit} style={styles.edit} testID={`coach-week-edit-${s.id}`} />
    </View>
  );
}

/** The four fields of a suggestion. Nothing leaves from here: the week keeps the changes. */
function EditSheet({ session, onClose, onKeep }: { session: Again | null; onClose: () => void; onKeep: (what: Partial<Again>) => void }) {
  const [v, setV] = useState(session), [error, setError] = useState("");
  useEffect(() => { if (session) { setV(session); setError(""); } }, [session]);
  const set = (what: Partial<Again>) => { setV((x) => (x ? { ...x, ...what } : x)); setError(""); };
  const keep = () => {
    if (!v) return;
    if (!v.title.trim()) return setError(t("coach.erreurs.nom"));
    onKeep({ title: v.title, sport: v.sport, planned_date: v.planned_date, instructions: v.instructions, choisie: true });
  };
  return (
    <LocalSheet visible={!!session} onClose={onClose} title={t("coach.reprise.modifierTitre")} footer={<Button label={t("coach.reprise.garder")} onPress={keep} testID="coach-edit-keep" />}>
      {v ? <SessionFields v={v} error={error} onChange={set} /> : null}
    </LocalSheet>
  );
}

/** Its name, its sport, its day, its instructions: the same fields for a week sent again and for one session adjusted (N9). */
export function SessionFields({ v, error, onChange }: { v: Suggested; error: string; onChange: (what: Partial<Suggested>) => void }) {
  const today = new Date(), [sports, setSports] = useState(false);
  return (
    <View style={styles.body} testID="coach-edit">
      <TextField label={t("coach.seance.nom")} placeholder={t("coach.seance.nomExemple")} value={v.title} onChangeText={(title) => onChange({ title })} maxLength={100} error={error || undefined} testID="coach-edit-title" />
      <View>
        <ListRow title={t("coach.seance.sport")} note={Sports.label(v.sport)} onPress={() => setSports(true)} testID="coach-edit-sport" />
        <RangeeJour libelle={t("coach.seance.jour")} jour={v.planned_date} min={Format.dateKey(Format.addDays(today, -7))} max={Format.dateKey(Format.addDays(today, 366))} onChange={(planned_date) => onChange({ planned_date })} last testID="coach-edit-day" />
      </View>
      <TextField label={t("coach.seance.consignes")} placeholder={t("coach.seance.consignesExemple")} value={v.instructions} onChangeText={(instructions) => onChange({ instructions })} multiline maxLength={2000} testID="coach-edit-words" />
      <TousSports visible={sports} onClose={() => setSports(false)} onChoisir={(sport) => onChange({ sport })} />
    </View>
  );
}

const styles = feuille(() => ({
  body: { gap: 16, paddingBottom: 8 },
  foot: { gap: 8 },
  under: { borderBottomWidth: 1, borderBottomColor: colors.line2 },
  edit: { alignSelf: "flex-start", marginLeft: -12, marginTop: -8 },
}));
