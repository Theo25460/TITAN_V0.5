/* What a club does together: its agenda, its private season, its meeting with another club. Three server flags (screens.club_agenda,
   screens.club_season, screens.club_match), read when the page of the club opens. Every rule and every figure comes from the server, every
   sentence from the shared modules. A member reads numbers, never who answered what nor somebody's part. Proposing, moving and managing a
   series stay on the website. */
import { useQuery, useQueryClient, type QueryKey } from "@tanstack/react-query";
import { type ReactNode, useState } from "react";
import { StyleSheet, View } from "react-native";
import { Alert } from "../../components/Dialog";
import { Sports } from "../../core";
import { ClubAgenda, type ClubAgendaAction, type ClubAgendaSlot, type ClubAgendaView } from "../../core/clubAgenda";
import { ClubMatch, type ClubMatchAction } from "../../core/clubMatch";
import { ClubSeason, type ClubSeasonAction } from "../../core/clubSeason";
import * as api from "../../data/api";
import { useServerFlag } from "../../data/flags";
import { t } from "../../i18n";
import { Button, ButtonRow } from "../../ui/Button";
import { Chip } from "../../ui/Controls";
import { useMessage } from "../../ui/Message";
import { sheetsClosed } from "../../ui/modalTurn";
import { ListRow, Progress, Section } from "../../ui/Rows";
import { LocalSheet } from "../../ui/Sheet";
import { Txt } from "../../ui/Txt";
import { plain } from "./CordeeSheets";
import { Chips, Group, Mark, Notes, useLast } from "./parts";
import { refusal } from "./reads";
import { useAct } from "./useAct";
import { lower } from "./words";

/** The website's shared module says more than its typed wrapper lists (core/clubAgenda.ts). */
const Agenda = ClubAgenda as typeof ClubAgenda & { code(raw: unknown): string; invite(answer: unknown): string | null };
/** The code of a meeting's invitation link (/social?rdv=CODE), cleaned as the website does; "" when there is none. */
export const rdvCode = (raw: unknown) => (typeof raw === "string" ? Agenda.code(raw) : "");
/** « Samedi 26 décembre à 9 h »: the first words of a heading. */
const head = (s: string) => { const first = plain(s.split(" · ")[0] ?? ""); return first.charAt(0).toUpperCase() + first.slice(1); };
type Ask = { title: string; message: string; confirm: string } | null;
type Module = { message(e: unknown): string | null };

/** A gesture made in the sheet of a club: its question first, then the server's new state, said in the sheet that stays open. */
function useClubAct<V>(owner: string, key: QueryKey, words: Module, close: () => void) {
  const qc = useQueryClient();
  const say = useMessage();
  const { act, busy, notice, forget } = useAct(owner, (e) => words.message(e) ?? refusal(e));
  const [said, setSaid] = useState("");
  const run = async (id: string, ask: Ask, fn: () => Promise<V>, done: (v: V | undefined) => string) => {
    if (busy) return;
    const go = async (sheet: boolean) => {
      setSaid("");
      const r = await act(id, () => fn().then((v) => { if (v) qc.setQueryData(key, v); return v; }), { sheet, social: false, read: [key] });
      if (r.ok) { if (sheet) setSaid(done(r.value)); else say({ text: done(r.value) }); }
    };
    if (!ask) return go(true);
    close();
    await sheetsClosed();
    Alert.alert(ask.title, ask.message, [{ text: t("common.cancel"), style: "cancel" }, { text: ask.confirm, style: "destructive", onPress: () => { void go(false); } }]);
  };
  const line = notice ? <Txt as="secondary" tone="error" accessibilityRole="alert" testID="club-notice">{notice}</Txt> : said ? <Txt as="secondary" accessibilityLiveRegion="polite" testID="club-said">{said}</Txt> : null;
  return { run, busy, line, forget: () => { setSaid(""); forget(); } };
}
const Lines = ({ list, testID }: { list: string[]; testID?: string }) => <Notes lines={list.map(plain)} testID={testID} />;

/* ---------- The agenda ---------- */
export const agendaKey = (owner: string, club: string) => ["club-agenda", owner, club] as const;
/** A meeting's invitation link, read once (behind screens.club_agenda): its meeting opens, or the link's status is said, never a title, a
    time or a place. Nothing is answered for the player. */
export function useAgendaInvite(owner: string, code: string | null) {
  const clubs = useServerFlag("screens.clubs"), agenda = useServerFlag("screens.club_agenda"), on = clubs && agenda && !!code;
  const q = useQuery({ queryKey: ["club-agenda-invite", owner, code], queryFn: () => api.clubAgendaInvite(owner, code!), enabled: on, staleTime: Infinity, retry: false });
  const none = { slot: null, club: null, notice: null };
  if (!on) return none;
  if (q.error) return { ...none, notice: ClubAgenda.message(q.error) ?? refusal(q.error) };
  if (!q.isSuccess) return none;
  const text = Agenda.invite(q.data);
  return text ? { ...none, notice: text } : { slot: q.data?.slot ?? null, club: q.data?.club ?? null, notice: null };
}

const ANSWER: Record<string, "community.clubs.coming" | "community.clubs.maybe" | "community.clubs.waiting"> = { yes: "community.clubs.coming", maybe: "community.clubs.maybe", waitlist: "community.clubs.waiting" };
function SlotRow({ slot, last, onPress, testID }: { slot: ClubAgendaSlot; last: boolean; onPress: () => void; testID: string }) {
  const answer = slot.me?.answer ? ANSWER[slot.me.answer] : undefined;
  const word = slot.phase === "cancelled" ? t("community.clubs.cancelled") : slot.phase === "ended" && slot.can.includes("attend") ? t("community.clubs.wereYou") : answer ? t(answer) : "";
  return <ListRow visual={<Mark icon="calendar" />} title={slot.title} detail={[head(ClubAgenda.header(slot)), word].filter(Boolean).join(", ")} onPress={onPress} last={last} testID={testID} />;
}

export function ClubAgendaBlock({ owner, club, invited }: { owner: string; club: string; invited?: ClubAgendaSlot | null }) {
  const flag = useServerFlag("screens.club_agenda");
  const key = agendaKey(owner, club);
  const q = useQuery({ queryKey: key, queryFn: () => api.fetchClubAgenda(owner, club).catch(() => null), staleTime: 60_000, enabled: flag });
  const [open, setOpen] = useState<string | null>(null);
  const [seen, setSeen] = useState<string | null>(null);
  const [before, setBefore] = useState(false);
  const { run, busy, line, forget } = useClubAct<ClubAgendaView>(owner, key, ClubAgenda, () => setOpen(null));
  const view = q.data;
  // The meeting of an invitation link opens by itself, once, as soon as the agenda is there.
  if (invited && view && seen !== invited.id) { setSeen(invited.id); setOpen(invited.id); }
  const listed = view?.upcoming ?? [], upcoming = invited && !listed.some((x) => x.id === invited.id) ? [invited, ...listed] : listed, past = view?.past ?? [];
  const slot = useLast([...upcoming, ...past].find((s) => s.id === open));
  if (!flag || !view) return null;
  const toSay = past.filter((s) => s.can.length), rows = [...toSay, ...upcoming];
  const show = (id: string) => () => { forget(); setOpen(id); };
  const act = (s: ClubAgendaSlot, action: ClubAgendaAction, args: { answer?: "yes" | "maybe" | "no"; on?: boolean; log?: string } = {}) =>
    run(action, ClubAgenda.confirmText(action), () => api.clubAgendaAct(owner, club, action, { slot: s.id, answer: args.answer ?? null, on: args.on ?? null, log: args.log ?? null }),
      (v) => (action === "answer" && ClubAgenda.answered([...(v?.upcoming ?? []), ...(v?.past ?? [])].find((x) => x.id === s.id))) || ClubAgenda.result(action, args.answer));
  return (
    <Section title={t("community.clubs.agenda")}>
      <View testID={`club-agenda-${club}`}>
        {rows.map((s, i) => <SlotRow key={s.id} slot={s} last={i === rows.length - 1} onPress={show(s.id)} testID={`club-slot-${s.id}`} />)}
        {rows.length ? null : <Txt>{t("community.clubs.noUpcoming")}</Txt>}
        {past.length > toSay.length ? <Button kind="text" label={t("community.clubs.past")} onPress={() => setBefore(true)} style={styles.start} testID={`club-agenda-past-${club}`} /> : null}
        {view.canCreate ? <Txt as="secondary" style={styles.web}>{t("community.clubs.agendaWeb")}</Txt> : null}
      </View>
      <LocalSheet visible={before} tall onClose={() => setBefore(false)} title={t("community.clubs.past")}>
        <View>{past.map((s, i) => <SlotRow key={s.id} slot={s} last={i === past.length - 1} onPress={() => { setBefore(false); void sheetsClosed().then(show(s.id)); }} testID={`club-past-${s.id}`} />)}</View>
      </LocalSheet>
      <LocalSheet visible={!!open} tall onClose={() => setOpen(null)} title={slot?.title ?? t("community.clubs.agenda")}>
        {slot ? <Slot slot={slot} organizer={view.role === "organizer"} busy={!!busy} line={line} act={act} /> : null}
      </LocalSheet>
    </Section>
  );
}

/** One meeting. Counts of answers, never a name (the organiser's list aside); the precise place only when the server gives it. */
function Slot({ slot, organizer, busy, line, act }: { slot: ClubAgendaSlot; organizer: boolean; busy: boolean; line: ReactNode; act: (s: ClubAgendaSlot, action: ClubAgendaAction, args?: { answer?: "yes" | "maybe" | "no"; on?: boolean; log?: string }) => Promise<void> }) {
  const sport = (id: string) => Sports.label(id) || id, id = `club-agenda-slot-${slot.id}`;
  const actions = ClubAgenda.actions(slot).filter((a) => a.id !== "move" && a.id !== "restore"), answers = actions.filter((a) => a.id === "answer"), mine = actions.filter((a) => a.id !== "answer" && !a.organizer), tools = organizer ? actions.filter((a) => a.organizer) : [];
  const report = ClubAgenda.report(slot), mySessions = slot.can.includes("link") ? ClubAgenda.candidates(slot, sport) : [], history = ClubAgenda.history(slot);
  const name = (a: (typeof actions)[number]) => `${id}-${a.id}${a.on != null ? `-${a.on}` : ""}`;
  return (
    <View style={styles.sheet} testID={id}>
      <View style={styles.lines}>
        <Txt testID={`${id}-header`}>{plain(ClubAgenda.header(slot))}</Txt>
        {ClubAgenda.status(slot).map((l, i) => <Txt key={i} testID={`${id}-status-${i}`}>{plain(l)}</Txt>)}
        {slot.phase === "cancelled" ? null : <Txt testID={`${id}-counts`}>{plain(ClubAgenda.counts(slot))}</Txt>}
        {ClubAgenda.place(slot) ? <Txt testID={`${id}-place`}>{plain(ClubAgenda.place(slot))}</Txt> : null}
      </View>
      {answers.length ? <Chips label={t("community.clubs.yourAnswer")}>{answers.map((a) => <Chip key={a.answer} label={a.label} selected={slot.me?.answer === a.answer || (a.answer === "yes" && slot.me?.answer === "waitlist")} onPress={() => { void act(slot, "answer", { answer: a.answer }); }} testID={`${id}-answer-${a.answer}`} />)}</Chips> : null}
      {ClubAgenda.mine(slot) ? <Txt as="secondary" testID={`${id}-me`}>{plain(ClubAgenda.mine(slot))}</Txt> : null}
      {line}
      {mine.length ? <ButtonRow buttons={mine.map((a) => ({ label: a.label, kind: a.primary ? "primary" as const : "secondary" as const, disabled: busy, onPress: () => act(slot, a.id, { on: a.on }), testID: name(a) }))} /> : null}
      {report ? <Group title={report.title}><Lines list={report.lines} testID={`${id}-report`} /></Group> : null}
      {ClubAgenda.linked(slot, sport) ? <Txt as="secondary" testID={`${id}-linked`}>{plain(ClubAgenda.linked(slot, sport))}</Txt> : null}
      {mySessions.length ? <Group title={t("community.clubs.link")}><View>{mySessions.map((c, i) => <ListRow key={c.id} title={plain(c.label)} chevron={false} onPress={busy ? undefined : () => { void act(slot, "link", { log: c.id }); }} last={i === mySessions.length - 1} testID={`${id}-link-${c.id}`} />)}</View></Group>
        : slot.can.includes("link") ? <Txt as="secondary" testID={`${id}-no-candidate`}>{t("community.clubs.noCandidate")}</Txt> : null}
      {tools.length ? <View>{tools.map((a, i) => <ListRow key={name(a)} title={a.label} danger={a.danger} chevron={false} onPress={busy ? undefined : () => { void act(slot, a.id as ClubAgendaAction, { on: a.on }); }} last={i === tools.length - 1} testID={name(a)} />)}</View> : null}
      {organizer && slot.roster ? <Group title={t("community.clubs.answers")}><View testID={`${id}-roster`}>{slot.roster.length ? slot.roster.map((r) => <Txt key={r.name}>{[r.name, lower(r.answer ? ClubAgenda.ANSWERS[r.answer] : t("community.clubs.noAnswer")), r.attended === true ? t("community.clubs.present") : ""].filter(Boolean).join(", ")}</Txt>) : <Txt as="secondary">{t("community.clubs.noAnswers")}</Txt>}</View></Group> : null}
      {history.length ? <Group title={t("community.clubs.history")}><Lines list={history} testID={`${id}-history`} /></Group> : null}
    </View>
  );
}

/* ---------- The season ---------- */
/** Nothing of the group below 3 participants; one's own part always; no ranking. */
export function ClubSeasonBlock({ owner, club }: { owner: string; club: string }) {
  const flag = useServerFlag("screens.club_season");
  const key = ["club-season", owner, club];
  const q = useQuery({ queryKey: key, queryFn: () => api.fetchClubSeason(owner, club).catch(() => null), staleTime: 60_000, enabled: flag });
  const [open, setOpen] = useState(false);
  const { run, busy, line, forget } = useClubAct(owner, key, ClubSeason, () => setOpen(false));
  const view = q.data;
  if (!flag || !view) return null;
  const s = view.current, report = ClubSeason.report(view.last), p = ClubSeason.progress(s), title = s?.title ?? report?.title;
  const act = (action: ClubSeasonAction, days: number | null = null) => run(action, ClubSeason.confirmText(action, s), () => api.clubSeasonAct(owner, club, action, days), () => ClubSeason.result(action));
  const buttons = ClubSeason.actions(s).flatMap((a) => (a.id === "postpone"
    ? ([7, 14] as const).map((d) => ({ label: t(d === 7 ? "community.clubs.postpone7" : "community.clubs.postpone14"), kind: "secondary" as const, disabled: !!busy, onPress: () => act("postpone", d), testID: `club-season-postpone-${club}-${d}` }))
    : [{ label: a.label, kind: a.id === "join" || a.id === "resume" ? "primary" as const : a.danger ? "text" as const : "secondary" as const, disabled: !!busy, onPress: () => act(a.id), testID: `club-season-${a.id}-${club}` }]));
  return (
    <Section title={t("community.clubs.season")}>
      <View testID={`club-season-${club}`}>
        {title ? <ListRow visual={<Mark icon="flag" />} title={title} detail={s ? (s.phase === "running" && s.week ? t("community.clubs.seasonWeek", { n: s.week, total: s.weeks }) : head(ClubSeason.header(s))) : undefined} onPress={() => { forget(); setOpen(true); }} last testID={`club-season-open-${club}`} /> : null}
        {!s && view.canCreate ? <Txt as="secondary" style={styles.web}>{t("community.clubs.seasonWeb")}</Txt> : !title ? <Txt>{t("community.clubs.noSeason")}</Txt> : null}
      </View>
      <LocalSheet visible={open} tall onClose={() => setOpen(false)} title={title ?? t("community.clubs.season")}>
        <View style={styles.sheet}>
          {s ? (
            <>
              <Txt>{plain(ClubSeason.header(s))}</Txt>
              {p ? <View style={styles.lines}><Txt testID={`club-season-progress-${club}`}>{plain(p.line)}</Txt><Progress value={p.total} max={Math.max(1, p.target)} label={t("community.clubs.seasonGoal")} tone="space" /></View> : null}
              <Txt as="secondary" testID={`club-season-group-${club}`}>{plain(ClubSeason.group(s))}</Txt>
              <View style={styles.lines}>{ClubSeason.stages(s).map((st) => <Txt key={st.n} tone={st.status === "reached" || st.status === "current" ? "default" : "secondary"} testID={`club-season-stage-${club}-${st.n}`}>{plain(st.text)}</Txt>)}</View>
              {ClubSeason.ongoing(s) ? <Txt as="secondary" testID={`club-season-ongoing-${club}`}>{plain(ClubSeason.ongoing(s))}</Txt> : null}
              <Txt testID={`club-season-me-${club}`}>{plain(ClubSeason.mine(s))}</Txt>
              {line}
              {buttons.length ? <ButtonRow buttons={buttons} /> : null}
              <Txt as="secondary" testID={`club-season-role-${club}`}>{plain(ClubSeason.role(view))}</Txt>
            </>
          ) : report ? <Lines list={report.lines} testID={`club-season-report-${club}`} /> : null}
        </View>
      </LocalSheet>
    </Section>
  );
}

/* ---------- The meeting with another club ---------- */
/** The other club: a name, a number of participants and a rate; never a person. */
export function ClubMatchBlock({ owner, club }: { owner: string; club: string }) {
  const flag = useServerFlag("screens.club_match");
  const key = ["club-match", owner, club];
  const q = useQuery({ queryKey: key, queryFn: () => api.fetchClubMatch(owner, club).catch(() => null), staleTime: 60_000, enabled: flag });
  const [open, setOpen] = useState(false);
  const [clear, setClear] = useState<boolean | null>(null);
  const [again, setAgain] = useState<boolean | null>(null);
  const { run, busy, line, forget } = useClubAct(owner, key, ClubMatch, () => setOpen(false));
  const view = q.data;
  if (!flag || !view) return null;
  const m = view.current, report = ClubMatch.report(view.last), title = m ? m.them?.name || t("community.clubs.match") : report?.title;
  const act = (action: ClubMatchAction, answers: { clear: boolean; again: boolean } | null = null) => run(action, ClubMatch.confirmText(action, m), () => api.clubMatchAct(owner, club, action, answers), () => ClubMatch.result(action));
  const choice = (question: string, value: boolean | null, set: (v: boolean) => void, id: string) => (
    <Group title={question}><Chips><Chip label={t("common.yes")} selected={value === true} onPress={() => set(true)} testID={`${id}-yes-${club}`} /><Chip label={t("common.no")} selected={value === false} onPress={() => set(false)} testID={`${id}-no-${club}`} /></Chips></Group>
  );
  const buttons = ClubMatch.actions(m).map((a) => ({ label: a.label, kind: a.id === "join" ? "primary" as const : "text" as const, disabled: !!busy, onPress: () => act(a.id), testID: `club-match-${a.id}-${club}` }));
  return (
    <Section title={t("community.clubs.match")}>
      <View testID={`club-match-${club}`}>
        {title ? <ListRow visual={<Mark icon="group" />} title={title} detail={m ? head(ClubMatch.header(m)) : undefined} onPress={() => { forget(); setOpen(true); }} last testID={`club-match-open-${club}`} /> : null}
        {!m && view.canPropose ? <Txt as="secondary" style={styles.web}>{t("community.clubs.matchWeb")}</Txt> : !title ? <Txt>{t("community.clubs.noMatch")}</Txt> : null}
      </View>
      <LocalSheet visible={open} tall onClose={() => setOpen(false)} title={title ?? t("community.clubs.match")}>
        <View style={styles.sheet}>
          {m ? (
            <>
              <Txt testID={`club-match-header-${club}`}>{plain(ClubMatch.header(m))}</Txt>
              {m.phase === "proposed" ? <Txt testID={`club-match-proposal-${club}`}>{plain(ClubMatch.proposal(m))}</Txt> : null}
              {ClubMatch.sides(m).map((l, i) => <Txt key={i} testID={`club-match-side-${club}-${i}`}>{plain(l)}</Txt>)}
              {ClubMatch.score(m) ? <Txt testID={`club-match-score-${club}`}>{plain(ClubMatch.score(m))}</Txt> : null}
              {ClubMatch.mine(m) ? <Txt testID={`club-match-me-${club}`}>{plain(ClubMatch.mine(m))}</Txt> : null}
              {line}
              {buttons.length ? <ButtonRow buttons={buttons} /> : null}
              <Txt as="secondary" testID={`club-match-rules-${club}`}>{plain(ClubMatch.rules(m))}</Txt>
              <Txt as="secondary" testID={`club-match-role-${club}`}>{plain(ClubMatch.role(view))}</Txt>
            </>
          ) : report ? (
            <>
              <Lines list={report.lines} testID={`club-match-report-${club}`} />
              {view.last?.can?.includes("feedback") ? (
                <View style={styles.sheet} testID={`club-match-feedback-${club}`}>
                  {choice(t("community.clubs.matchClear"), clear, setClear, "club-match-clear")}
                  {choice(t("community.clubs.matchAgain"), again, setAgain, "club-match-again")}
                  <Button label={t("community.clubs.matchSend")} disabled={clear === null || again === null} loading={busy === "feedback"} onPress={async () => { if (clear !== null && again !== null) await act("feedback", { clear, again }); }} testID={`club-match-send-${club}`} />
                </View>
              ) : null}
              {line}
            </>
          ) : null}
        </View>
      </LocalSheet>
    </Section>
  );
}

const styles = StyleSheet.create({
  sheet: { gap: 16, paddingTop: 8 },
  lines: { gap: 8 },
  start: { alignSelf: "flex-start", paddingHorizontal: 0 },
  web: { marginTop: 8 },
});
