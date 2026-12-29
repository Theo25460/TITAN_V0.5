/* The sessions a coach suggests, athlete's side (L8, COA-01): the one that waits for an answer, or the next one, then the others. Accepting
   puts the session in the week; nothing enters the log by itself. The same answers and the same words as the website
   (js/app/coach-mon-coach.js). */
import { useNavigation } from "@react-navigation/native";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { Alert } from "../../components/Dialog";
import { Prevision, type Prevue } from "../../core/planning";
import type { TrainingLog } from "../../core/types";
import { type CoachMemory, dayOf, followLine, intactLine, linkLine, memoryKey, spotOf, takenLines } from "../../data/coachMemory";
import { useServerFlag } from "../../data/flags";
import { t } from "../../i18n";
import { connu, jourLong, majuscule, mesureDite, nomPrevue } from "../../lib/prevoir";
import { minuscule } from "../../lib/progresPhrases";
import type { RootParams } from "../../navigation/types";
import { Button, ButtonRow } from "../../ui/Button";
import { sheetsClosed } from "../../ui/modalTurn";
import { ListRow, Section } from "../../ui/Rows";
import { LocalSheet } from "../../ui/Sheet";
import { Txt } from "../../ui/Txt";
import { Confirmer, type DemandeConfirmer, Erreur, VisuelSport } from "../planning/Commun";
import { usePlanning } from "../planning/donnees";
import { putSession, useCoachTidy } from "./coachPlaces";
import { Values, Waiting, Words } from "./CoachParts";
import { type CoachLink, linkSession, measureOf, nameOf, planned, portal, sportName, type Task, useGesture, type useTasks } from "./coachReads";
import { Failed, useLast } from "./parts";
import { Format } from "../../core";
import { contientSport } from "../../lib/structure";

const SHOWN = 4, WEEK = 7 * 86_400_000;
type Read = ReturnType<typeof useTasks>;
/** link: the follow it comes from. */
type Asked = Pick<Task, "id" | "title" | "sport" | "planned_date" | "moved_date" | "revision"> & { link: string };
/* i18n-dynamic: "coach.etats." (proposee, prevue, passee, faite, refusee, annulee) */
const STATES = { proposed: "proposee", accepted: "prevue", completed: "faite", declined: "refusee", cancelled: "annulee" } as const;
/** Accepted, and its day went by without anything saying it was done: it is no longer « Prévue ». Nobody is at fault. */
const gone = (x: Task, today: string) => x.status === "accepted" && dayOf(x) < today;
const stateOf = (x: Task, today: string) => t(`coach.etats.${gone(x, today) ? "passee" : STATES[x.status] ?? "prevue"}`);
const byDay = (a: Task, b: Task) => a.planned_date.localeCompare(b.planned_date);
/** The nearest one to come first, today included; then the past days, the latest first. */
const waiting = (rows: Task[], today: string) => { const all = rows.filter((x) => x.status === "proposed").sort(byDay); return [...all.filter((x) => x.planned_date >= today), ...all.filter((x) => x.planned_date < today).reverse()]; };
const toCome = (rows: Task[], today: string) => rows.filter((x) => x.status === "accepted" && x.planned_date >= today).sort(byDay);

/* ---------- Answering ---------- */
/* i18n-dynamic: "coach.seances." (posee, deja, passee, pleine, non: what accepting did to the week; suit, reste: what a new day did) */
type Placed = "posee" | "deja" | "passee" | "pleine" | "non";
/** « Footing, 45 min »: the session of the person, as their planning names it. */
export const named = (p: Prevue) => [nomPrevue(p), mesureDite(p)].filter(Boolean).join(", ");
/** This sport is already planned that day: one answer per session of the person, and first the one that touches nothing. Closed without an
    answer, both stay. Gives back the session to replace, or "". */
const choose = (x: Asked, others: Prevue[], weekly: (p: Prevue) => boolean) => new Promise<string>((done) => Alert.alert(
  t("coach.planning.deCoach.dejaCeSport", { jour: jourLong(dayOf(x)) }), others.some(weekly) ? t("planning.cetteFois") : undefined,
  [{ text: t("coach.planning.deCoach.garder"), onPress: () => done("") }, ...others.map((p) => ({ text: t("coach.planning.deCoach.remplacer", { quoi: named(p) }), onPress: () => done(p.id) }))], { onDismiss: () => done("") }));
/** One path for every answer to a suggested session, whichever list shows it. */
export function useAnswers(owner: string) {
  const plan = usePlanning(), { run, busy, say } = useGesture(owner);
  useCoachTidy(plan);
  const now = useRef(plan), qc = useQueryClient(), alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  now.current = plan;
  const held = () => qc.getQueryData<CoachMemory>(memoryKey(owner));
  const week = (day: string) => now.current.lire(day).s.jours, dayIn = (day: string) => week(day).find((j) => j.jour === day);
  /** An accepted session takes its day, under the title of the coach. When the person already has this sport that day, they choose: nothing of
      theirs is lost without them. before: what must leave the screen before the question. Gives back what to say, "" when the screen is gone. */
  async function place(x: Asked, before?: () => Promise<void>): Promise<string> {
    const done = (how: Placed) => t(`coach.seances.${how}`, { jour: jourLong(dayOf(x)) }), spot = () => spotOf(held(), now.current.schedule, week, x, now.current.today);
    if (!now.current.pret || !connu(x.sport)) return done("non");
    const { state, line, others } = spot();
    if (state === "past") return done("passee");
    if (state === "here") { if (!held()?.sessions.find((s) => s.id === x.id)?.line) linkLine(qc, owner, x, line, now.current.schedule, false); return done("deja"); }
    let taken: Prevue | undefined;
    if (state === "busy") {
      await before?.();
      const answer = await choose(x, others, (p) => Prevision.chaqueSemaine(now.current.schedule, p.id));
      if (!alive.current) return "";
      // The planning may have changed during the question: only a session still there is replaced.
      taken = spot().others.find((p) => p.id === answer);
    }
    const how = await putSession(qc, owner, now.current, x, taken);
    return taken && how === "posee" ? t("coach.planning.deCoach.remplacee", { seance: x.title, quoi: named(taken) }) : done(how);
  }
  /** Declined afterwards, on a phone that does not know which line is its own: the intact one of that day goes away. When the phone knows,
      useCoachTidy takes care of it. */
  async function unplace(x: Asked) {
    const p = now.current, day = dayOf(x);
    if (!p.pret || day < p.today) return;
    try {
      const mine = intactLine(p.schedule, week, { title: x.title, sport: x.sport, day });
      if (mine && !takenLines(held(), p.schedule).includes(mine)) await p.ecrire({ schedule: Prevision.retirer(p.schedule, mine, { today: p.today }).schedule }, "");
    } catch { /* the week stays as it is */ }
  }
  /** An accepted session has a new day or a new title: its line of the Planning follows if nobody touched it, and the screen says it. */
  async function follow(before: Asked, after: Asked) {
    const p = now.current;
    if (!p.pret) return;
    let said: "suit" | "reste" | "";
    try {
      const done = followLine(held(), p.schedule, week, before, after, p.today);
      if (typeof done === "string") said = done;
      else if (await p.ecrire({ schedule: done.schedule }, "")) said = "reste";
      else { linkLine(qc, owner, after, done.id, done.schedule, true); said = "suit"; }
    } catch { said = ""; }
    if (said) say({ text: t(`coach.seances.${said}`, { jour: jourLong(dayOf(after)) }) });
  }
  const answer = (x: Asked, status: "accepted" | "declined", read: string[][]) => run(x.id + status, () => portal(owner, "assignment_status", { id: x.id, revision: x.revision, status }), { read });
  return {
    today: plan.today, active: plan.active, busy, run, say, place, unplace, follow,
    accept: async (x: Asked, read: string[][], before?: () => Promise<void>) => {
      const refused = await answer(x, "accepted", read), text = refused || await place(x, before);
      if (text) say({ text });
      return refused;
    },
    /** Declining asks first: what the coach will see, what does not change. */
    declining: (x: Asked, name: string, read: string[][]): DemandeConfirmer => ({
      titre: t("coach.seances.refuserTitre"), phrase: t("coach.seances.refuserPhrase", { nom: name }), oui: t("coach.seances.refuser"),
      faire: async () => {
        const known = held()?.sessions.find((s) => s.id === x.id)?.line, refused = await answer(x, "declined", read);
        if (refused) return refused;
        if (!known) await unplace(x);
        say({ text: t("coach.seances.refusee") });
        return "";
      },
    }),
  };
}

/* ---------- On the page ---------- */
const Line = ({ x, plus = "", last = false, onPress }: { x: Task; plus?: string; last?: boolean; onPress: () => void }) => (
  <ListRow visual={<VisuelSport sport={x.sport} />} title={x.title} detail={plus ? `${plus}, ${planned(x.planned_date)}` : `${majuscule(planned(x.planned_date))}, ${minuscule(sportName(x.sport))}`} last={last} onPress={onPress} testID={`coach-task-${x.id}`} />
);

/** discuss: writes the first words of a message in the field of the conversation; absent when there is no conversation. */
export function Tasks({ owner, link, read, discuss }: { owner: string; link: CoachLink; read: Read; discuss?: (about: string) => void }) {
  const a = useAnswers(owner), parts = [[link.id, "seances"]];
  const [open, setOpen] = useState<Task | null>(null), [all, setAll] = useState(false);
  const [asked, setAsked] = useState<DemandeConfirmer | null>(null);
  const [linking, setLinking] = useState<Task | null>(null);
  if (!read.rows) return <Section title={t("coach.seances.titre")}>{read.failed ? <Failed text={t("coach.seances.panne")} onRetry={() => { void read.refetch(); }} /> : <Waiting away={read.away} rows={2} />}</Section>;
  const waits = waiting(read.rows, a.today), one = waits[0], next = one ?? toCome(read.rows, a.today)[0];
  const others = read.rows.filter((x) => x !== next), shown = all ? others : others.slice(0, SHOWN), more = all ? read.more : others.length > shown.length || read.more;
  const own = (x: Task) => ({ ...x, link: link.id }), accept = (x: Task, before?: () => Promise<void>) => a.accept(own(x), parts, before);
  const talk = (x: Task) => discuss?.(t("coach.seances.aPropos", { seance: x.title }));
  const leave = async () => { setOpen(null); await sheetsClosed(); };
  return (
    <>
      {next ? (
        <Section title={!one ? t("coach.seances.prochaine") : waits.length > 1 ? t("coach.seances.proposees", { n: waits.length }) : t("coach.seances.proposee")}>
          <View style={{ gap: 12 }} testID={one ? "coach-proposal" : "coach-next"}>
            <Line x={next} last onPress={() => setOpen(next)} />
            {one ? <ButtonRow buttons={[
              { label: acceptWord(one, a.today), loading: a.busy === `${one.id}accepted`, onPress: () => accept(one), testID: `coach-accept-${one.id}` },
              ...(discuss ? [{ label: t("coach.seances.discuter"), kind: "secondary" as const, onPress: () => talk(one), testID: `coach-discuss-${one.id}` }] : []),
            ]} /> : null}
          </View>
        </Section>
      ) : null}
      {others.length || !next ? (
        <Section title={t("coach.seances.titre")}>
          {others.length ? <View testID="coach-tasks">{shown.map((x, i) => <Line key={x.id} x={x} plus={stateOf(x, a.today)} last={i === shown.length - 1} onPress={() => setOpen(x)} />)}</View> : <Words testID="coach-no-task">{t("coach.seances.aucune")}</Words>}
          {more ? <Button kind="text" label={t("coach.seances.avant")} loading={read.loadingMore} onPress={() => { if (all || others.length <= SHOWN) read.next(); setAll(true); }} testID="coach-tasks-more" /> : null}
        </Section>
      ) : null}
      <TaskSheet task={open} link={link} today={a.today} busy={a.busy} onClose={() => setOpen(null)}
        accept={async (x) => { if (!(await accept(x, leave))) setOpen(null); }} discuss={discuss ? async (x) => { await leave(); talk(x); } : undefined}
        decline={async (x) => { await leave(); setAsked(a.declining(own(x), nameOf(link, "athlete"), parts)); }} done={async (x) => { await leave(); setLinking(x); }} onLog={() => setOpen(null)} />
      <LinkSheet owner={owner} link={link} task={linking} logs={a.active} onClose={() => setLinking(null)} />
      <Confirmer demande={asked} occupe={!!a.busy} onClose={() => setAsked(null)} />
    </>
  );
}
const acceptWord = (x: Task, today: string) => t(x.planned_date < today ? "coach.seances.accepter" : "coach.seances.ajouter");

function TaskSheet({ task, link, today, busy, onClose, accept, discuss, decline, done, onLog }: { task: Task | null; link: CoachLink; today: string; busy: string; onClose: () => void; accept: (x: Task) => Promise<void>; discuss?: (x: Task) => void; decline: (x: Task) => void; done: (x: Task) => void; onLog: () => void }) {
  const x = useLast(task), log = useLogSession();
  const waits = x?.status === "proposed", planned = x?.status === "accepted";
  return (
    <LocalSheet visible={!!task} onClose={onClose} title={x?.title ?? ""} footer={x && !link.paused && (waits || planned) ? (
      <View style={{ gap: 8 }}>
        {waits ? <Button label={acceptWord(x, today)} loading={busy === `${x.id}accepted`} onPress={() => accept(x)} testID="coach-sheet-accept" /> : <Button label={t("coach.seances.jaiFaite")} onPress={() => done(x)} testID="coach-sheet-done" />}
        {waits ? discuss ? <Button kind="secondary" label={t("coach.seances.discuter")} onPress={() => discuss(x)} testID="coach-sheet-discuss" /> : null : <Button kind="secondary" label={t("coach.seances.noter")} onPress={() => { onLog(); log(x.sport); }} testID="coach-sheet-log" />}
        <Button kind="text" label={t("coach.seances.refuser")} onPress={() => decline(x)} testID="coach-sheet-decline" />
      </View>
    ) : undefined}>
      {x ? (
        <View style={{ gap: 12 }} testID="coach-task-sheet">
          <Txt as="label">{stateOf(x, today)}</Txt>
          {gone(x, today) && !link.paused ? <Words testID="coach-task-gone">{t("coach.seances.jourPasse")}</Words> : null}
          <Values rows={[[t("coach.seance.jour"), majuscule(jourLong(x.planned_date))], [t("coach.seance.sport"), sportName(x.sport)]]} />
          {x.instructions ? <Txt selectable>{x.instructions}</Txt> : null}
          {x.status === "completed" ? <Words>{t("coach.seances.relieeA")}</Words> : null}
        </View>
      ) : null}
    </LocalSheet>
  );
}

/** « Noter la séance »: the form of that sport, or the choice of one when this phone does not know it. */
function useLogSession() {
  const navigation = useNavigation<{ navigate: (name: "SessionForm" | "NewSession", params?: RootParams["SessionForm"]) => void }>();
  return (sport: string) => (connu(sport) ? navigation.navigate("SessionForm", { sport }) : navigation.navigate("NewSession"));
}

/** « Je l’ai faite »: which of my sessions was it? Only those the server already has, of the same sport, since the follow began. */
function LinkSheet({ owner, link, task, logs, onClose }: { owner: string; link: CoachLink; task: Task | null; logs: TrainingLog[]; onClose: () => void }) {
  const x = useLast(task), log = useLogSession(), { run, busy } = useGesture(owner), followup = useServerFlag("screens.coach_followup");
  const [picked, setPicked] = useState(""), [error, setError] = useState("");
  useEffect(() => { setPicked(""); setError(""); }, [task]);
  const from = x ? Math.max(Date.parse(`${link.since_date ?? "1970-01-01"}T00:00:00Z`), Date.parse(x.created_at) - WEEK || 0) : 0;
  const mine = x ? logs.filter((l) => contientSport(l, x.sport) && Date.parse(l.date) >= from && (!l.syncStatus || l.syncStatus === "confirmed")).sort((a, b) => Date.parse(b.date) - Date.parse(a.date)).slice(0, 20) : [];
  const chosen = mine.find((l) => l.id === picked) ?? mine[0];
  const send = async () => {
    if (!x || !chosen) return;
    const refused = await run(`link ${x.id}`, () => linkSession(owner, followup, x, chosen.id), { done: t("coach.seances.reliee", { nom: nameOf(link, "athlete") }), read: [[link.id, "seances"]] });
    if (refused) setError(refused); else onClose();
  };
  return (
    <LocalSheet visible={!!task} onClose={onClose} title={t("coach.seances.relier")} footer={
      <View style={{ gap: 8 }}>
        <Erreur testID="coach-link-error">{error}</Erreur>
        {chosen ? <Button label={t("coach.seances.cestElle")} loading={!!busy} onPress={send} testID="coach-link-send" /> : <Button session label={t("coach.seances.noter")} onPress={() => { onClose(); if (x) log(x.sport); }} testID="coach-link-log" />}
      </View>
    }>
      {chosen ? (
        <View style={{ gap: 8 }}>
          <Words>{t("coach.seances.laquelle")}</Words>
          <View accessibilityRole="radiogroup">{mine.map((l, i) => <ListRow key={l.id} visual={<VisuelSport sport={l.sport} />} title={majuscule(Format.relativeDay(l.date))} detail={measureOf(l)} selected={l === chosen} last={i === mine.length - 1} onPress={() => setPicked(l.id)} testID={`coach-link-${l.id}`} />)}</View>
        </View>
      ) : <Txt testID="coach-link-none">{t("coach.seances.sansSeance")}</Txt>}
    </LocalSheet>
  );
}
