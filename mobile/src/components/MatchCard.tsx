/* Les sources d'une séance, dans une feuille de sa fiche : quels imports y sont rattachés, ce que dit chacun, ce qui diffère, et le choix,
   réversible, d'en faire une ou deux séances. Mêmes mots que le site (src/core/web/session-match.js) ; le compte décide
   (titan_resolve_session_match_v1). La règle appliquée ne se montre pas (PRO-17). */
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { View } from "react-native";
import { Ledger, SessionMatch, type MatchDecision, type MatchView, type SessionMatchRow } from "../core";
import type { TrainingLog } from "../core/types";
import * as api from "../data/api";
import { useOwner } from "../data/auth";
import { keys, matchesQuery } from "../data/hooks";
import { hasMessage, t, useLocale } from "../i18n";
import { completeSession, completionError, completionText, gapsOf } from "../lib/complete";
import { useOnline } from "../lib/network";
import { colors } from "../theme/tokens";
import { Button } from "../ui/Button";
import { sheetsClosed } from "../ui/modalTurn";
import { Txt } from "../ui/Txt";
import { Alert } from "./Dialog";
import { useToast } from "./Toast";

const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const confirmText = (decision: MatchDecision): { title: string; text: string; ok: string } => decision === "same"
  ? { title: t("community.match.sameTitle"), text: t("community.match.sameText"), ok: t("community.match.same") }
  : { title: t("community.match.distinctTitle"), text: t("community.match.distinctText"), ok: t("community.match.distinct") };
/* i18n-dynamic: "community.match.error." (MATCH_SOURCE_UNKNOWN, MATCH_SESSION_GONE, MATCH_UNKNOWN, RATE_LIMITED: the server's refusal
   codes, in words; anything else is the generic line) */
const errorText = (code: string) =>
  /^[A-Z_]+$/.test(code) && hasMessage(`community.match.error.${code}`) ? t(`community.match.error.${code as "MATCH_UNKNOWN"}`) : t("community.match.retrySoon");

export const matchKey = (owner: string, id: string) => ["session-matches", owner, id] as const;

/** Les imports rattachés à cette séance ; aucun tant que le compte n'a pas répondu. */
export function useMatches(log: TrainingLog): SessionMatchRow[] {
  const owner = useOwner(), online = useOnline();
  const enabled = !!owner && log.syncStatus === "confirmed" && UUID.test(String(log.id));
  const q = useQuery({ queryKey: matchKey(owner, log.id), queryFn: () => api.sessionMatches(owner, log.id), enabled: enabled && online, staleTime: 60_000 });
  return enabled && Array.isArray(q.data) ? q.data : [];
}

export function MatchCard({ log, logs, onAsk }: { log: TrainingLog; logs: TrainingLog[]; /** Ferme la feuille qui porte la carte : la question et le message qui suit sont d'autres fenêtres. */ onAsk?: () => void }) {
  useLocale();
  const owner = useOwner();
  const online = useOnline();
  const qc = useQueryClient();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const rows = useMatches(log);
  // R9: asked only when a joined source knows a distance this session does not have.
  const lacks = SessionMatch.facts(log)?.km === null && rows.some((r) => !(r.needs_review && !r.decision) && SessionMatch.complementOf(["distance"], r));
  const gaps = useQuery({ queryKey: ["session-gaps", owner, log.id, log.revision], queryFn: () => gapsOf(owner, log), enabled: lacks && online, staleTime: 60_000, retry: false }).data;
  if (!rows.length) return null;

  async function complete(row: SessionMatchRow) {
    const values = SessionMatch.complementOf(gaps, row);
    if (!values || busy) return;
    if (onAsk) { onAsk(); await sheetsClosed(); }
    setBusy(true);
    try {
      await completeSession(owner, log, { values, ref: row.external_id }, qc);
      toast({ kind: "ok", title: t("session.complete.done"), message: completionText(values, log.sport) });
    } catch (e) {
      toast({ kind: "warn", title: t("session.complete.failed"), message: completionError(e) });
    } finally {
      setBusy(false);
    }
  }

  async function decide(row: SessionMatchRow, decision: MatchDecision) {
    const c = confirmText(decision);
    // Un iPhone n'ouvre pas une fenêtre par-dessus une autre : la feuille part d'abord.
    if (onAsk) { onAsk(); await sheetsClosed(); }
    Alert.alert(c.title, t("community.match.confirmText", { text: c.text }), [
      { text: t("common.cancel"), style: "cancel" },
      {
        text: c.ok,
        onPress: async () => {
          setBusy(true);
          try {
            await api.resolveSessionMatch(owner, row.source, row.external_id, decision);
            // The bell reads the list of recent imports without asking for it again: the one just settled leaves it now.
            qc.setQueryData(matchesQuery(owner).queryKey, (list) => (Array.isArray(list) ? list.map((r) => (r.source === row.source && r.external_id === row.external_id ? { ...r, needs_review: false } : r)) : list));
            await Promise.all([qc.invalidateQueries({ queryKey: keys.logs(owner) }), qc.invalidateQueries({ queryKey: ["session-matches", owner] })]);
            toast({ kind: "ok", title: decision === "same" ? t("community.match.same") : t("community.match.distinctDone"), message: t("community.match.saved") });
          } catch (e) {
            toast({ kind: "warn", title: t("community.match.notSaved"), message: errorText(String((e as Error)?.message || "").trim()) });
          } finally {
            setBusy(false);
          }
        },
      },
    ]);
  }

  return (
    <View style={{ gap: 32 }}>
      {rows.map((row) => (
        <MatchView key={`${row.source}:${row.external_id}`} view={SessionMatch.describe(row, log, logs)} limit={Ledger.sourceLimit(row.source)} busy={busy} online={online} onDecide={(d) => { void decide(row, d); }}
          onComplete={lacks && row.status === "linked" && !(row.needs_review && !row.decision) && SessionMatch.complementOf(gaps, row) ? () => { void complete(row); } : undefined} />
      ))}
    </View>
  );
}

function MatchView({ view, limit, busy, online, onDecide, onComplete }: { view: MatchView; limit: string | null; busy: boolean; online: boolean; onDecide: (d: MatchDecision) => void; onComplete?: () => void }) {
  const diverging = new Set(view.divergences.map((d) => d.field));
  const line = (label: string, field: string, pick: (s: MatchView["sources"][number]) => string) => (
    <View key={field} style={{ flexDirection: "row", gap: 12 }} testID={`match-row-${field}`}>
      <Txt as="secondary" style={{ flex: 1 }}>{diverging.has(field) ? t("community.match.differs", { label }) : label}</Txt>
      {view.sources.map((s) => <Txt key={s.role} as={diverging.has(field) ? "label" : "secondary"} style={{ flex: 1.2 }}>{pick(s)}</Txt>)}
    </View>
  );
  return (
    <View style={{ gap: 12 }} testID="match-card">
      <Txt as="row" color={view.tone === "warn" ? colors.warn : colors.tx} testID="match-title">{view.title}</Txt>
      <Txt as="secondary">{view.text}</Txt>
      {view.sources.length > 1 ? (
        <View style={{ gap: 4 }}>
          <View style={{ flexDirection: "row", gap: 12 }}>
            <View style={{ flex: 1 }} />
            {view.sources.map((s) => <View key={s.role} style={{ flex: 1.2 }}><Txt as="label">{s.label}</Txt><Txt as="legend">{s.saved}</Txt></View>)}
          </View>
          {line(t("community.match.start"), "start", (s) => s.at)}
          {line(t("community.match.duration"), "duration", (s) => s.duration)}
          {line(t("community.match.distance"), "distance", (s) => s.distance)}
        </View>
      ) : null}
      {view.reasons.map((r) => <Txt key={r} as="secondary" color={colors.warn}>{r}</Txt>)}
      {view.rows.filter((r) => r.shownOnly).map((r) => <Txt key={r.field} as="secondary">{t("community.match.shownOnly", { label: r.label, source: view.sources[1]?.label || t("community.match.theSource") })}</Txt>)}
      {view.events.map((e, i) => <Txt key={`${e.at}-${i}`} as="secondary">{t("community.match.event", { at: e.at, text: e.text, by: e.by })}</Txt>)}
      {/* Une source dont les changements ne reviennent jamais le dit : la séance se corrige ici. */}
      {limit ? <Txt as="secondary" testID="match-source-limit">{limit}</Txt> : null}
      {onComplete ? <Button kind="primary" label={t("session.complete.fromSource")} disabled={!online || busy} loading={busy} onPress={onComplete} testID="match-complete" /> : null}
      {view.actions.map((a, i) => <Button key={a.id} kind={i === 0 && view.state === "review" ? "primary" : "secondary"} label={a.label} disabled={!online || busy} loading={busy} onPress={() => onDecide(a.id)} testID={`match-${a.id}`} />)}
    </View>
  );
}
