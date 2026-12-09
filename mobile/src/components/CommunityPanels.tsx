/* Lot 8 « communauté » inside the Community screen: C4 the fair ranking among friends (opt-in, progress rather than raw volume)
   and C7 clubs (my clubs with members, announcements and trophies; join by code). Both use RPCs the server already serves.
   V1.8.4: each club card shows its private season (behind screens.club_season): explicit joining, pause, resume, leave, the organiser's
   postpone and stop, the stages and the frozen report — every word from the shared module, every figure from the server.
   V1.8.5: each club card shows its meeting with another club (behind screens.club_match): the other club's name, participants and rate
   only, the common score as of midnight, explicit joining, leave and stop behind a dialog, the recap and the two questions of the pilot.
   Proposing a meeting and answering a code stay on the website.
   V1.8.6: each club card shows its agenda (behind screens.club_agenda): answers with a waiting list when it is full, a reminder, the
   history, the precise place only when the server gives it, the finished card with a declared presence and one's own session linked by
   choice (never written for anyone); the organiser switches to the fallback or cancels after a dialog. Proposing, moving and managing a
   series stay on the website. */
import { ClubReportButton } from "./PlayerSafety";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { View } from "react-native";
import { Sports } from "../core";
import { ClubAgenda, type ClubAgendaAction, type ClubAgendaSlot } from "../core/clubAgenda";
import { ClubMatch, type ClubMatchAction } from "../core/clubMatch";
import { ClubSeason, type ClubSeasonAction } from "../core/clubSeason";
import * as api from "../data/api";
import { useOwner } from "../data/auth";
import { useServerFlag } from "../data/flags";
import { t, useLocale } from "../i18n";
import { errorMessage } from "../lib/errors";
import { useOnline } from "../lib/network";
import { space } from "../theme/tokens";
import { Button } from "./Button";
import { Card } from "./Card";
import { Alert } from "./Dialog";
import { Field } from "./Field";
import { ProgressBar } from "./Progress";
import { T } from "./Text";
import { useToast } from "./Toast";

function useAct(invalidate: unknown[]) {
  const qc = useQueryClient();
  const online = useOnline();
  const toast = useToast();
  return useMutation({
    mutationFn: async ({ fn }: { fn: () => Promise<unknown>; ok?: string }) => {
      if (!online) throw new Error(t("community.common.offline"));
      return fn();
    },
    onSuccess: (_d, v) => {
      if (v.ok) toast({ kind: "ok", title: v.ok });
      return qc.invalidateQueries({ queryKey: invalidate });
    },
    onError: (e) => toast({ kind: "err", title: t("community.common.actionFailed"), message: errorMessage(e) }),
  });
}

/** C4: a ranking where everyone can win — the score weighs regularity and progress against oneself, not raw volume.
    FF-05: behind the server flag screens.ranking, closed by default as on the website (classement.js): closed, nothing is read. */
export function RankingPanel() {
  return useServerFlag("screens.ranking") ? <RankingPanelOpen /> : null;
}

function RankingPanelOpen() {
  useLocale();
  const owner = useOwner();
  const key = ["ranking", owner];
  const q = useQuery({ queryKey: key, queryFn: () => api.fetchRanking(owner).catch(() => null), staleTime: 60_000 });
  const act = useAct(key);
  if (!q.data) return null;
  const r = q.data;
  return (
    <Card style={{ gap: space.s2 }} testID="ranking">
      <T variant="eyebrow" tone="accent">{t("community.ranking.title")}</T>
      {!r.optedIn ? (
        <>
          <T variant="small">{t("community.ranking.intro")}</T>
          <Button small label={t("community.ranking.join")} loading={act.isPending} onPress={() => act.mutate({ fn: () => api.rankingSet(owner, true), ok: t("community.ranking.joined") })} testID="ranking-join" />
        </>
      ) : (
        <>
          {(r.entries ?? []).slice(0, 10).map((e) => (
            <View key={`${e.rank}-${e.name}`} style={{ flexDirection: "row", gap: space.s2 }}>
              <T variant="bodyStrong" style={{ width: 28 }}>{e.rank}</T>
              <T variant={e.me ? "bodyStrong" : "small"} style={{ flex: 1 }} numberOfLines={1}>{e.me ? t("community.common.you") : e.name}</T>
              <T variant="caption" tone="muted">{e.progressPct != null ? t("community.ranking.statProgress", { days: e.activeDays, progress: `${e.progressPct > 0 ? "+" : ""}${e.progressPct}` }) : t("community.ranking.stat", { days: e.activeDays })}</T>
            </View>
          ))}
          {!(r.entries ?? []).length ? <T variant="small" tone="muted">{t("community.ranking.alone")}</T> : null}
          <Button small kind="ghost" label={t("community.ranking.leave")} onPress={() => act.mutate({ fn: () => api.rankingSet(owner, false) })} testID="ranking-leave" />
        </>
      )}
    </Card>
  );
}

/** Social lot B: the club's common goal of the week — a total and the number of active members, never a name or a share. */
function ClubWeek({ owner, club }: { owner: string; club: string }) {
  const q = useQuery({ queryKey: ["club-week", owner, club], queryFn: () => api.fetchClubWeek(owner, club).catch(() => null), staleTime: 60_000 });
  const w = q.data;
  if (!w) return null;
  const goal = w.goal ?? 0;
  // Below 3 members the server keeps the totals to itself (null): the goal only, no figure and no bar.
  if (w.minutes == null || w.active == null) {
    return (
      <View style={{ gap: 4 }} testID={`club-week-${club}`}>
        <T variant="small">{goal ? t("community.clubs.weekHiddenGoal", { goal }) : t("community.clubs.weekHidden")}</T>
      </View>
    );
  }
  const minutes = w.minutes, active = w.active;
  return (
    <View style={{ gap: 4 }} testID={`club-week-${club}`}>
      <T variant="small">{goal ? t("community.clubs.weekGoal", { minutes, goal, active: t("community.clubs.activeOf", { count: active, members: w.members }) }) : t("community.clubs.week", { minutes, active: t("community.clubs.activeOf", { count: active, members: w.members }) })}</T>
      {goal ? <ProgressBar value={Math.min(1, minutes / goal)} accessibilityLabel={t("community.clubs.weekGoalLabel")} /> : null}
      {goal && minutes >= goal ? <T variant="small" tone="ok">{t("community.clubs.weekDone")}</T> : null}
      <T variant="caption" tone="faint">{t("community.clubs.weekPrivacy")}</T>
    </View>
  );
}

/** V1.8.4: the club's private season. Nothing of the group below 3 participants; one's own part always; no ranking. */
function ClubSeasonBlock({ owner, club }: { owner: string; club: string }) {
  const flag = useServerFlag("screens.club_season");
  const key = ["club-season", owner, club];
  const qc = useQueryClient();
  const online = useOnline();
  const toast = useToast();
  const q = useQuery({ queryKey: key, queryFn: () => api.fetchClubSeason(owner, club).catch(() => null), staleTime: 60_000, enabled: flag });
  // A synchronous lock: a double tap sends one request (isPending is only seen at the next render).
  const busy = useRef(false);
  const act = useMutation({
    mutationFn: async ({ action, days }: { action: ClubSeasonAction; days?: number }) => {
      if (!online) throw new Error(t("community.common.offline"));
      return api.clubSeasonAct(owner, club, action, days ?? null);
    },
    onSuccess: (data, v) => {
      if (data) qc.setQueryData(key, data);
      toast({ kind: "ok", title: ClubSeason.result(v.action) });
      return qc.invalidateQueries({ queryKey: key });
    },
    onError: (e) => toast({ kind: "err", title: t("community.common.actionFailed"), message: ClubSeason.message(e) ?? errorMessage(e) }),
    onSettled: () => { busy.current = false; },
  });
  const view = q.data;
  if (!flag || !view) return null;
  const s = view.current;
  const report = ClubSeason.report(view.last);
  const go = (action: ClubSeasonAction, days?: number) => {
    if (busy.current) return;
    busy.current = true;
    act.mutate({ action, days });
  };
  const run = (action: ClubSeasonAction, days?: number) => {
    if (busy.current) return;
    const ask = ClubSeason.confirmText(action, s);
    if (ask) Alert.alert(ask.title, ask.message, [{ text: t("common.cancel"), style: "cancel" }, { text: ask.confirm, style: "destructive", onPress: () => go(action, days) }]);
    else go(action, days);
  };
  const p = ClubSeason.progress(s);
  return (
    <View style={{ gap: 4 }} testID={`club-season-${club}`}>
      <T variant="small" tone="ink">{t("community.clubs.season")}</T>
      <T variant="caption" tone="faint" testID={`club-season-role-${club}`}>{ClubSeason.role(view)}</T>
      {s ? (
        <>
          <T variant="small" tone="ink">{s.title}</T>
          <T variant="caption" tone="muted">{ClubSeason.header(s)}</T>
          <T variant="small" testID={`club-season-group-${club}`}>{ClubSeason.group(s)}</T>
          {p ? <T variant="small" testID={`club-season-progress-${club}`}>{p.line}</T> : null}
          {p ? <ProgressBar value={p.target ? Math.min(1, p.total / p.target) : 0} accessibilityLabel={t("community.clubs.seasonGoal")} /> : null}
          {ClubSeason.stages(s).map((st) => (
            <T key={st.n} variant="caption" tone={st.status === "reached" ? "ok" : st.status === "current" ? "default" : "faint"} testID={`club-season-stage-${club}-${st.n}`}>{st.text}</T>
          ))}
          {ClubSeason.ongoing(s) ? <T variant="small" testID={`club-season-ongoing-${club}`}>{ClubSeason.ongoing(s)}</T> : null}
          <T variant="small" testID={`club-season-me-${club}`}>{ClubSeason.mine(s)}</T>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.s2 }}>
            {ClubSeason.actions(s).flatMap((a) => a.id === "postpone"
              ? [7, 14].map((d) => <Button key={`postpone-${d}`} small kind="secondary" label={d === 7 ? t("community.clubs.postpone7") : t("community.clubs.postpone14")} disabled={act.isPending} onPress={() => run("postpone", d)} testID={`club-season-postpone-${club}-${d}`} />)
              : [<Button key={a.id} small kind={a.id === "join" || a.id === "resume" ? "primary" : a.danger ? "ghost" : "secondary"} label={a.label} loading={act.isPending && act.variables?.action === a.id} disabled={act.isPending} onPress={() => run(a.id)} testID={`club-season-${a.id}-${club}`} />])}
          </View>
        </>
      ) : view.canCreate ? (
        <T variant="caption" tone="faint">{t("community.clubs.seasonWeb")}</T>
      ) : !report ? <T variant="caption" tone="faint">{t("community.clubs.noSeason")}</T> : null}
      {report && !s ? (
        <View style={{ gap: 2 }} testID={`club-season-report-${club}`}>
          <T variant="small" tone="ink">{report.title}</T>
          {report.lines.map((l, i) => <T key={i} variant="caption" tone="muted">{l}</T>)}
        </View>
      ) : null}
    </View>
  );
}

/** V1.8.5: the club's meeting with another club. The other club: a name, a number of participants and a rate; never a person. */
function ClubMatchBlock({ owner, club }: { owner: string; club: string }) {
  const flag = useServerFlag("screens.club_match");
  const key = ["club-match", owner, club];
  const qc = useQueryClient();
  const online = useOnline();
  const toast = useToast();
  const [clear, setClear] = useState<boolean | null>(null);
  const [again, setAgain] = useState<boolean | null>(null);
  const q = useQuery({ queryKey: key, queryFn: () => api.fetchClubMatch(owner, club).catch(() => null), staleTime: 60_000, enabled: flag });
  // A synchronous lock: a double tap sends one request (isPending is only seen at the next render).
  const busy = useRef(false);
  const act = useMutation({
    mutationFn: async ({ action, answers }: { action: ClubMatchAction; answers?: { clear: boolean; again: boolean } }) => {
      if (!online) throw new Error(t("community.common.offline"));
      return api.clubMatchAct(owner, club, action, answers ?? null);
    },
    onSuccess: (data, v) => {
      if (data) qc.setQueryData(key, data);
      toast({ kind: "ok", title: ClubMatch.result(v.action) });
      return qc.invalidateQueries({ queryKey: key });
    },
    onError: (e) => toast({ kind: "err", title: t("community.common.actionFailed"), message: ClubMatch.message(e) ?? errorMessage(e) }),
    onSettled: () => { busy.current = false; },
  });
  const view = q.data;
  if (!flag || !view) return null;
  const m = view.current;
  const report = ClubMatch.report(view.last);
  const go = (action: ClubMatchAction, answers?: { clear: boolean; again: boolean }) => {
    if (busy.current) return;
    busy.current = true;
    act.mutate({ action, answers });
  };
  const run = (action: ClubMatchAction) => {
    if (busy.current) return;
    const ask = ClubMatch.confirmText(action, m);
    if (ask) Alert.alert(ask.title, ask.message, [{ text: t("common.cancel"), style: "cancel" }, { text: ask.confirm, style: "destructive", onPress: () => go(action) }]);
    else go(action);
  };
  const choice = (value: boolean | null, set: (v: boolean) => void, id: string) => (
    <View style={{ flexDirection: "row", gap: space.s2 }}>
      <Button small kind={value === true ? "primary" : "secondary"} label={t("common.yes")} onPress={() => set(true)} testID={`${id}-yes-${club}`} />
      <Button small kind={value === false ? "primary" : "secondary"} label={t("common.no")} onPress={() => set(false)} testID={`${id}-no-${club}`} />
    </View>
  );
  const canAnswer = Boolean(view.last && view.last.can?.includes("feedback"));
  return (
    <View style={{ gap: 4 }} testID={`club-match-${club}`}>
      <T variant="small" tone="ink">{t("community.clubs.match")}</T>
      <T variant="caption" tone="faint" testID={`club-match-role-${club}`}>{ClubMatch.role(view)}</T>
      {m ? (
        <>
          <T variant="caption" tone="muted" testID={`club-match-header-${club}`}>{ClubMatch.header(m)}</T>
          {m.phase === "proposed" ? <T variant="small" testID={`club-match-proposal-${club}`}>{ClubMatch.proposal(m)}</T> : null}
          {ClubMatch.sides(m).map((line, i) => <T key={i} variant="small" testID={`club-match-side-${club}-${i}`}>{line}</T>)}
          {ClubMatch.score(m) ? <T variant="small" testID={`club-match-score-${club}`}>{ClubMatch.score(m)}</T> : null}
          {ClubMatch.mine(m) ? <T variant="small" testID={`club-match-me-${club}`}>{ClubMatch.mine(m)}</T> : null}
          <T variant="caption" tone="faint" testID={`club-match-rules-${club}`}>{ClubMatch.rules(m)}</T>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.s2 }}>
            {ClubMatch.actions(m).map((a) => (
              <Button key={a.id} small kind={a.id === "join" ? "primary" : "ghost"} label={a.label} loading={act.isPending && act.variables?.action === a.id} disabled={act.isPending} onPress={() => run(a.id)} testID={`club-match-${a.id}-${club}`} />
            ))}
          </View>
        </>
      ) : view.canPropose ? (
        <T variant="caption" tone="faint">{t("community.clubs.matchWeb")}</T>
      ) : !report ? <T variant="caption" tone="faint">{t("community.clubs.noMatch")}</T> : null}
      {report && !m ? (
        <View style={{ gap: 2 }} testID={`club-match-report-${club}`}>
          <T variant="small" tone="ink">{report.title}</T>
          {report.lines.map((l, i) => <T key={i} variant="caption" tone="muted">{l}</T>)}
          {canAnswer ? (
            <View style={{ gap: space.s2 }} testID={`club-match-feedback-${club}`}>
              <T variant="caption">{t("community.clubs.matchClear")}</T>
              {choice(clear, setClear, "club-match-clear")}
              <T variant="caption">{t("community.clubs.matchAgain")}</T>
              {choice(again, setAgain, "club-match-again")}
              <Button small kind="secondary" label={t("community.clubs.matchSend")} disabled={clear === null || again === null || act.isPending}
                onPress={() => { if (clear !== null && again !== null) go("feedback", { clear, again }); }} testID={`club-match-send-${club}`} />
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

/** V1.8.6: one meeting of the club's agenda. Counts of answers, never a name (the organiser's list aside). */
function ClubAgendaSlotView({ slot, club, organizer, pending, run }: { slot: ClubAgendaSlot; club: string; organizer: boolean; pending: boolean;
  run: (action: ClubAgendaAction, args: { answer?: "yes" | "maybe" | "no"; on?: boolean; log?: string }) => void }) {
  const label = (sport: string) => Sports.label(sport) || sport;
  const report = ClubAgenda.report(slot);
  const history = ClubAgenda.history(slot);
  const id = `club-agenda-${club}-${slot.id}`;
  return (
    <View style={{ gap: 2, paddingTop: space.s2 }} testID={id}>
      <T variant="small" tone="ink">{slot.phase === "cancelled" ? t("community.clubs.slotCancelled", { title: slot.title }) : slot.title}</T>
      <T variant="caption" tone="muted" testID={`${id}-header`}>{ClubAgenda.header(slot)}</T>
      {ClubAgenda.status(slot).map((l, i) => <T key={i} variant="caption" testID={`${id}-status-${i}`}>{l}</T>)}
      {slot.phase !== "cancelled" ? <T variant="caption" testID={`${id}-counts`}>{ClubAgenda.counts(slot)}</T> : null}
      {ClubAgenda.place(slot) ? <T variant="caption" testID={`${id}-place`}>{ClubAgenda.place(slot)}</T> : null}
      {ClubAgenda.mine(slot) ? <T variant="caption" tone="ink" testID={`${id}-me`}>{ClubAgenda.mine(slot)}</T> : null}
      {report ? (
        <View style={{ gap: 2 }} testID={`${id}-report`}>
          <T variant="caption" tone="ink">{report.title}</T>
          {report.lines.map((l, i) => <T key={i} variant="caption" tone="muted">{l}</T>)}
        </View>
      ) : null}
      {ClubAgenda.linked(slot, label) ? <T variant="caption" testID={`${id}-linked`}>{ClubAgenda.linked(slot, label)}</T> : null}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.s2 }}>
        {ClubAgenda.actions(slot).filter((a) => a.id !== "move" && a.id !== "restore" && (!a.organizer || organizer)).map((a) => (
          <Button key={`${a.id}-${a.answer ?? ""}-${String(a.on ?? "")}`} small kind={a.primary ? "primary" : a.danger ? "ghost" : "secondary"} label={a.label} disabled={pending}
            onPress={() => run(a.id as ClubAgendaAction, { answer: a.answer, on: a.on })} testID={`${id}-${a.id}${a.answer ? `-${a.answer}` : a.on != null ? `-${a.on}` : ""}`} />
        ))}
        {slot.can.includes("link") ? ClubAgenda.candidates(slot, label).map((c) => (
          <Button key={c.id} small kind="secondary" label={t("community.clubs.link", { label: c.label })} disabled={pending} onPress={() => run("link", { log: c.id })} testID={`${id}-link-${c.id}`} />
        )) : null}
      </View>
      {slot.can.includes("link") && !ClubAgenda.candidates(slot).length ? <T variant="caption" tone="faint" testID={`${id}-no-candidate`}>{t("community.clubs.noCandidate")}</T> : null}
      {organizer && slot.roster ? <T variant="caption" tone="faint" testID={`${id}-roster`}>{slot.roster.length ? t("community.clubs.roster", { list: slot.roster.map((r) => { const answer = r.answer ? ClubAgenda.ANSWERS[r.answer] : t("community.clubs.noAnswer"); return r.attended === true ? t("community.clubs.rosterPresent", { name: r.name, answer }) : `${r.name} (${answer})`; }).join(" · ") }) : t("community.clubs.noAnswers")}</T> : null}
      {history.length ? <T variant="caption" tone="faint" testID={`${id}-history`}>{t("community.clubs.history", { items: history.join(" ") })}</T> : null}
    </View>
  );
}

/** V1.8.6: the club's agenda. Answers, reminders, presence and one's own session; the organiser's fallback and cancellation. */
function ClubAgendaBlock({ owner, club, invited = null }: { owner: string; club: string; invited?: ClubAgendaSlot | null }) {
  const flag = useServerFlag("screens.club_agenda");
  const key = ["club-agenda", owner, club];
  const qc = useQueryClient();
  const online = useOnline();
  const toast = useToast();
  const q = useQuery({ queryKey: key, queryFn: () => api.fetchClubAgenda(owner, club).catch(() => null), staleTime: 60_000, enabled: flag });
  // A synchronous lock: a double tap sends one request (isPending is only seen at the next render).
  const busy = useRef(false);
  const act = useMutation({
    mutationFn: async ({ action, slot, answer, on, log }: { action: ClubAgendaAction; slot: string; answer?: "yes" | "maybe" | "no"; on?: boolean; log?: string }) => {
      if (!online) throw new Error(t("community.common.offline"));
      return api.clubAgendaAct(owner, club, action, { slot, answer: answer ?? null, on: on ?? null, log: log ?? null });
    },
    onSuccess: (data, v) => {
      if (data) qc.setQueryData(key, data);
      const fresh = data ? [...(data.upcoming ?? []), ...(data.past ?? [])].find((x) => x.id === v.slot) : null;
      toast({ kind: "ok", title: (v.action === "answer" && ClubAgenda.answered(fresh)) || ClubAgenda.result(v.action, v.answer) });
      return qc.invalidateQueries({ queryKey: key });
    },
    onError: (e) => toast({ kind: "err", title: t("community.common.actionFailed"), message: ClubAgenda.message(e) ?? errorMessage(e) }),
    onSettled: () => { busy.current = false; },
  });
  const view = q.data;
  if (!flag || !view) return null;
  const organizer = view.role === "organizer";
  const run = (slot: string) => (action: ClubAgendaAction, args: { answer?: "yes" | "maybe" | "no"; on?: boolean; log?: string }) => {
    if (busy.current) return;
    const go = () => { if (busy.current) return; busy.current = true; act.mutate({ action, slot, ...args }); };
    const ask = ClubAgenda.confirmText(action);
    if (ask) Alert.alert(ask.title, ask.message, [{ text: t("common.back"), style: "cancel" }, { text: ask.confirm, style: "destructive", onPress: go }]);
    else go();
  };
  // FF-07: the meeting of an invitation link comes first (added as on the website when the agenda does not list it yet).
  const listed = view.upcoming ?? [];
  const upcoming = invited ? [listed.find((x) => x.id === invited.id) ?? invited, ...listed.filter((x) => x.id !== invited.id)] : listed;
  const past = (view.past ?? []).filter((x) => x.can.length || x.report);
  return (
    <View style={{ gap: 4 }} testID={`club-agenda-${club}`}>
      <T variant="small" tone="ink">{t("community.clubs.agenda")}</T>
      <T variant="caption" tone="faint" testID={`club-agenda-role-${club}`}>{ClubAgenda.role(view)}</T>
      {invited ? <T variant="caption" tone="accent" testID={`club-agenda-invited-${club}`}>{t("community.clubs.invited")}</T> : null}
      {upcoming.length ? upcoming.map((s) => <ClubAgendaSlotView key={s.id} slot={s} club={club} organizer={organizer} pending={act.isPending} run={run(s.id)} />)
        : <T variant="caption" tone="faint">{t("community.clubs.noUpcoming")}</T>}
      {past.length ? <T variant="caption" tone="muted">{t("community.clubs.past")}</T> : null}
      {past.map((s) => <ClubAgendaSlotView key={s.id} slot={s} club={club} organizer={organizer} pending={act.isPending} run={run(s.id)} />)}
      {view.canCreate ? <T variant="caption" tone="faint">{t("community.clubs.agendaWeb")}</T> : null}
    </View>
  );
}

/** C7: the clubs I belong to — a running club, a workplace, a group of friends — and joining one by its code.
    FF-05: behind the server flag screens.clubs, closed by default as on the website (clubs.js): closed, nothing is read, and the club
    season, meeting and agenda (each behind its own flag) go with it, as on the website. */
export function ClubsPanel({ invite }: { invite?: string | null } = {}) {
  return useServerFlag("screens.clubs") ? <ClubsPanelOpen invite={invite ?? null} /> : null;
}

/* The website's shared module has the invitation helpers (club-agenda.js code() and invite()); the typed wrapper lists the rest. */
const AgendaLink = ClubAgenda as unknown as { code(raw: unknown): string; invite(answer: unknown): string | null };
/** B2 FF-07: the code of a meeting's invitation link (/social?rdv=CODE), cleaned as the website does; "" when there is none. */
export const rdvCode = (raw: unknown) => (typeof raw === "string" ? AgendaLink.code(raw) : "");

/** B2 FF-07: a meeting's invitation link, read once, as on the website (clubs.js openInvite), behind screens.club_agenda: the meeting
    is shown at the top of its club's agenda, or the link's status is said (never a title, a time or a place). Nothing is answered for the
    player: « Je viens » stays their tap. */
function useAgendaInvite(owner: string, code: string | null) {
  const on = useServerFlag("screens.club_agenda");
  const q = useQuery({ queryKey: ["club-agenda-invite", owner, code], queryFn: () => api.clubAgendaInvite(owner, code!), enabled: on && !!code, staleTime: Infinity, retry: false });
  if (!on || !code) return { slot: null, club: null, notice: null };
  if (q.error) return { slot: null, club: null, notice: ClubAgenda.message(q.error) ?? errorMessage(q.error) };
  if (!q.isSuccess) return { slot: null, club: null, notice: null };
  const text = AgendaLink.invite(q.data);
  if (text) return { slot: null, club: null, notice: text };
  return { slot: q.data?.slot ?? null, club: q.data?.club ?? null, notice: null };
}

function ClubsPanelOpen({ invite }: { invite: string | null }) {
  useLocale();
  const owner = useOwner();
  const key = ["clubs", owner];
  const q = useQuery({ queryKey: key, queryFn: () => api.fetchClubs(owner).catch(() => null), staleTime: 60_000 });
  const act = useAct(key);
  const [code, setCode] = useState("");
  const rdv = useAgendaInvite(owner, invite ? rdvCode(invite) || null : null);
  if (q.data === null) return null;
  const clubs = q.data ?? [];
  return (
    <View style={{ gap: space.s3 }} testID="clubs">
      <T variant="eyebrow" tone="accent">{t("community.clubs.title")}</T>
      {rdv.notice ? <T variant="small" tone="warn" accessibilityRole="alert" testID="club-agenda-invite-notice">{rdv.notice}</T> : null}
      {clubs.map((c) => (
        <Card key={c.id} style={{ gap: 6 }}>
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            <T variant="title" style={{ flex: 1 }}>{c.name}</T>
            {c.role === "admin" ? null : <ClubReportButton clubId={c.id} name={c.name} testID={`club-report-${c.id}`} />}
          </View>
          <T variant="caption" tone="faint">{c.role === "admin" && c.code ? t("community.clubs.membersCode", { members: t("community.clubs.members", { count: c.members }), code: c.code }) : t("community.clubs.members", { count: c.members })}</T>
          {c.description ? <T variant="small">{c.description}</T> : null}
          {(c.announcements ?? []).slice(0, 2).map((a) => (
            <View key={a.id} style={{ flexDirection: "row", alignItems: "center" }}>
              <T variant="small" tone="muted" style={{ flex: 1 }}>{t("community.clubs.quoted", { text: a.body })}</T>
              {c.role === "admin" ? null : <ClubReportButton clubId={c.id} announcementId={a.id} name={c.name} testID={`club-report-${a.id}`} />}
            </View>
          ))}
          {(c.trophies ?? []).slice(0, 3).map((tr) => <T key={tr.id} variant="caption" tone="amber">{t("community.clubs.trophy", { title: tr.title })}</T>)}
          <ClubWeek owner={owner} club={c.id} />
          <ClubAgendaBlock owner={owner} club={c.id} invited={rdv.club === c.id ? rdv.slot : null} />
          <ClubSeasonBlock owner={owner} club={c.id} />
          <ClubMatchBlock owner={owner} club={c.id} />
        </Card>
      ))}
      <Card style={{ gap: space.s2 }}>
        <Field label={t("community.clubs.joinLabel")} value={code} onChangeText={(v) => setCode(v.toUpperCase())} placeholder={t("community.clubs.codePlaceholder")} autoCapitalize="characters" autoCorrect={false} testID="club-code" />
        <Button small label={t("community.clubs.join")} disabled={code.trim().length < 4} loading={act.isPending} onPress={() => act.mutate({ fn: async () => { await api.clubJoin(owner, code.trim()); setCode(""); }, ok: t("community.clubs.joined") })} testID="club-join" />
        {!clubs.length ? <T variant="caption" tone="faint">{t("community.clubs.none")}</T> : null}
      </Card>
    </View>
  );
}
