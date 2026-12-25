/* The small pieces « Mon coach » and « Espace coach » share (L8): what is written in two columns, a list of shared sessions on a period,
   the end of a follow. */
import { type ReactNode, useState } from "react";
import { StyleSheet, View } from "react-native";
import { useQueryClient } from "@tanstack/react-query";
import { Format, Sports } from "../../core";
import { rememberCoach } from "../../data/coachMemory";
import { t } from "../../i18n";
import { jourLong, majuscule } from "../../lib/prevoir";
import { colors } from "../../theme/tokens";
import { Button } from "../../ui/Button";
import { Chip } from "../../ui/Controls";
import { ListRow } from "../../ui/Rows";
import { LocalSheet } from "../../ui/Sheet";
import { Skeleton } from "../../ui/Skeleton";
import { Txt } from "../../ui/Txt";
import { type DemandeConfirmer, VisuelSport } from "../planning/Commun";
import { type CoachLink, type CoachSnapshot, coachingKey, dayOf, freshLink, linksOf, measureOf, nameOf, portal, serverDay, type SharedSession, type Side, sportName, useGesture, useShared } from "./coachReads";
import { Chips, Failed } from "./parts";

/** A name and what it is worth, one per line. */
export const Values = ({ rows, testID }: { rows: [string, string][]; testID?: string }) => <View testID={testID}>{rows.map(([title, note], i) => <ListRow key={title} title={title} note={note} last={i === rows.length - 1} />)}</View>;
export const Words = ({ children, testID }: { children: ReactNode; testID?: string }) => <Txt as="secondary" testID={testID}>{children}</Txt>;

/** A part on its way; without a network, one that was never read says so instead of moving bars that wait for nothing. */
export const Waiting = ({ away, rows }: { away: boolean; rows: number }) => (away ? <Words testID="coach-away">{t("coach.app.horsLigne")}</Words> : <Skeleton rows={rows} />);

/** One thing a coach sent, one under the other: a line between two, never a card. */
export const Piece = ({ last = false, testID, children }: { last?: boolean; testID?: string; children: ReactNode }) => <View style={[styles.piece, !last && styles.under]} testID={testID}>{children}</View>;
/** Where it stands: what waits for somebody is in the colour that waits; the word always says it. */
export const Standing = ({ label, tone, testID }: { label: string; tone?: string; testID?: string }) => <View testID={testID}><Txt as="label" tone={tone === "wait" || tone === "gap" ? "attention" : "default"}>{label}</Txt></View>;
/** Buttons side by side, one under the other when they no longer fit. */
export const Actions = ({ children }: { children: ReactNode }) => <View style={styles.actions}>{children}</View>;

/** « Tous les sports, depuis le 20 novembre » */
export const sharedLine = (l: CoachLink) => [sportName(l.sport), t("coach.partage.depuis", { jour: dayOf(l.since_date) })].join(", ");
export const sharing = (l: CoachLink): [string, string][] => [
  [t("coach.partage.seances"), sharedLine(l)],
  [t("coach.partage.details"), t(l.share_details ? "coach.partage.oui" : "coach.partage.non")],
  [t("coach.partage.notes"), t(l.share_notes ? "coach.partage.oui" : "coach.partage.non")],
  [t("coach.partage.effort"), t("coach.partage.jamais")],
];

/* i18n-dynamic: "coach.bilan.periodes." (mois, trimestre, annee) */
const PERIODS = { mois: 29, trimestre: 83, annee: 365 } as const;
type Period = keyof typeof PERIODS;
const DAY = 86_400_000;
/** What the coach reads, exactly: the same call for the athlete who checks and for the coach. Asked for only once it is on screen. */
export function SharedList({ owner, link, side, enabled }: { owner: string; link: CoachLink; side: Side; enabled: boolean }) {
  const [period, setPeriod] = useState<Period>("mois");
  const [open, setOpen] = useState<SharedSession | null>(null);
  const to = serverDay(), ago = serverDay(Date.now() - PERIODS[period] * DAY), since = link.since_date ?? ago;
  const q = useShared(owner, link, ago < since ? since : ago, to, enabled && !link.paused);
  const line = (s: SharedSession) => [majuscule(Format.relativeDay(s.date)), measureOf(s), s.details?.note ? t(side === "coach" ? "coach.bilan.avecNote" : "coach.bilan.avecTaNote") : ""].filter(Boolean).join(", ");
  return (
    <View style={styles.list} testID="coach-shared">
      <Chips label={t("coach.bilan.periode")}>{(Object.keys(PERIODS) as Period[]).map((p) => <Chip key={p} label={t(`coach.bilan.periodes.${p}`)} selected={p === period} onPress={() => setPeriod(p)} testID={`coach-shared-${p}`} />)}</Chips>
      {q.rows ? (
        <>
          <Words testID="coach-shared-count">{q.total ? t("coach.bilan.combien", { count: q.total }) : t("coach.bilan.aucune")}</Words>
          <View>{q.rows.map((s, i) => <ListRow key={s.id} visual={<VisuelSport sport={s.sport} />} title={Sports.label(s.sport)} detail={line(s)} last={i === q.rows!.length - 1} onPress={() => setOpen(s)} testID={`coach-shared-${s.id}`} />)}</View>
          {q.more ? <Button kind="text" label={t("coach.bilan.suite")} loading={q.loadingMore} onPress={q.next} testID="coach-shared-more" /> : null}
        </>
      ) : q.failed ? <Failed text={t("coach.bilan.panne")} onRetry={() => { void q.refetch(); }} /> : <Waiting away={q.away} rows={3} />}
      <SharedSheet session={open} onClose={() => setOpen(null)} />
    </View>
  );
}
/** One shared session: its figures, its sets and its note when they are shared. */
function SharedSheet({ session: s, onClose }: { session: SharedSession | null; onClose: () => void }) {
  const [kept, setKept] = useState(s);
  if (s && s !== kept) setKept(s);
  const seen = s ?? kept, sets = (seen?.details?.exercises ?? []).filter((e) => e?.name);
  return (
    <LocalSheet visible={!!s} onClose={onClose} title={seen ? Sports.label(seen.sport) : ""}>
      {seen ? (
        <View style={styles.list} testID="coach-shared-sheet">
          <Values rows={([[t("coach.bilan.jour"), majuscule(jourLong(Format.dateKey(seen.date)))], [t("coach.bilan.mesure"), measureOf(seen)]] as [string, string][]).filter(([, v]) => v)} />
          {sets.length ? <Values rows={sets.map((e) => [e.name, t("coach.bilan.series", { count: e.sets ?? e.setRows?.length ?? 0 })])} /> : null}
          {seen.details?.note ? <Txt selectable testID="coach-shared-note">{seen.details.note}</Txt> : null}
          <Words>{t("coach.bilan.sansLieu")}</Words>
        </View>
      ) : null}
    </LocalSheet>
  );
}

/** « Arrêter le suivi », from either side: what stops and what stays, then the server's word. The follow leaves the screen at once. */
export function useStop(owner: string, side: Side) {
  const { run, busy } = useGesture(owner), qc = useQueryClient();
  const ask = (link: CoachLink, onStopped?: () => void): DemandeConfirmer => ({
    titre: t("coach.arreter.titre"), phrase: t(side === "coach" ? "coach.arreter.phraseCoach" : "coach.arreter.phrase", { nom: nameOf(link, side) }), oui: t("coach.arreter.oui"), danger: true,
    faire: async () => {
      const refused = await run("revoke", async () => portal(owner, "revoke", { link_id: link.id, revision: freshLink(qc, owner, link.id).revision ?? null }), { done: t("coach.arreter.fait") });
      if (refused) return refused;
      qc.removeQueries({ queryKey: coachingKey(owner, link.id) });
      const left = qc.setQueryData<CoachSnapshot>(coachingKey(owner, "suivis"), (s) => (s ? { ...s, links: s.links.filter((l) => l.id !== link.id) } : s));
      if (left) rememberCoach(qc, owner, { links: linksOf(owner, left, "athlete") });
      onStopped?.();
      return "";
    },
  });
  return { ask, busy: busy === "revoke" };
}

const styles = StyleSheet.create({
  list: { gap: 12 },
  piece: { gap: 8, paddingVertical: 16 },
  under: { borderBottomWidth: 1, borderBottomColor: colors.line2 },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
});
