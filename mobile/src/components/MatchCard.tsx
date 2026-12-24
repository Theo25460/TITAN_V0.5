/* V1.6.2 — « Sources » block of the session sheet: which imports the server linked to this session (or split from it), what each
   source says, the fields that differ, the rule applied, the decisions made, and the athlete's reversible choice. Same words and
   rules as the website journal (src/core/web/session-match.js); the server decides (titan_resolve_session_match_v1). */
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { View } from "react-native";
import { Ledger, SessionMatch, type MatchDecision, type MatchView, type SessionMatchRow } from "../core";
import type { TrainingLog } from "../core/types";
import * as api from "../data/api";
import { useOwner } from "../data/auth";
import { keys, matchesQuery } from "../data/hooks";
import { hasMessage, t, useLocale } from "../i18n";
import { useOnline } from "../lib/network";
import { space } from "../theme/tokens";
import { Button } from "./Button";
import { Card } from "./Card";
import { Alert } from "./Dialog";
import { T } from "./Text";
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

export function MatchCard({ log, logs }: { log: TrainingLog; logs: TrainingLog[] }) {
  useLocale();
  const owner = useOwner();
  const online = useOnline();
  const qc = useQueryClient();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const enabled = !!owner && log.syncStatus === "confirmed" && UUID.test(String(log.id));
  const q = useQuery({ queryKey: matchKey(owner, log.id), queryFn: () => api.sessionMatches(owner, log.id), enabled: enabled && online, staleTime: 60_000 });
  const rows: SessionMatchRow[] = Array.isArray(q.data) ? q.data : [];
  if (!enabled || !rows.length) return null;

  function decide(row: SessionMatchRow, decision: MatchDecision) {
    const c = confirmText(decision);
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
    <View style={{ gap: space.s3 }}>
      {rows.map((row) => (
        <MatchView key={`${row.source}:${row.external_id}`} view={SessionMatch.describe(row, log, logs)} limit={Ledger.sourceLimit(row.source)} busy={busy} online={online} onDecide={(d) => decide(row, d)} />
      ))}
    </View>
  );
}

function MatchView({ view, limit, busy, online, onDecide }: { view: MatchView; limit: string | null; busy: boolean; online: boolean; onDecide: (d: MatchDecision) => void }) {
  const diverging = new Set(view.divergences.map((d) => d.field));
  const line = (label: string, field: string, pick: (s: MatchView["sources"][number]) => string) => (
    <View key={field} style={{ flexDirection: "row", gap: space.s2 }} testID={`match-row-${field}`}>
      <T variant="caption" tone="muted" style={{ flex: 1 }}>
        {diverging.has(field) ? t("community.match.differs", { label }) : label}
      </T>
      {view.sources.map((s) => (
        <T key={s.role} variant={diverging.has(field) ? "bodyStrong" : "caption"} style={{ flex: 1.2 }}>
          {pick(s)}
        </T>
      ))}
    </View>
  );
  return (
    <Card tone="flat" style={{ gap: space.s2 }} testID="match-card" accessibilityLabel={t("community.match.a11y", { title: view.title })}>
      <T variant="eyebrow" tone="faint">
        {t("community.match.title")}
      </T>
      <T variant="bodyStrong" tone={view.tone === "warn" ? "warn" : "default"} testID="match-title">
        {view.title}
      </T>
      <T variant="small">{view.text}</T>
      {view.sources.length > 1 ? (
        <View style={{ gap: 4 }}>
          <View style={{ flexDirection: "row", gap: space.s2 }}>
            <T variant="caption" tone="faint" style={{ flex: 1 }}>
              {" "}
            </T>
            {view.sources.map((s) => (
              <View key={s.role} style={{ flex: 1.2 }}>
                <T variant="caption" tone="default">
                  {s.label}
                </T>
                <T variant="caption" tone="faint">
                  {s.saved}
                </T>
              </View>
            ))}
          </View>
          {line(t("community.match.start"), "start", (s) => s.at)}
          {line(t("community.match.duration"), "duration", (s) => s.duration)}
          {line(t("community.match.distance"), "distance", (s) => s.distance)}
        </View>
      ) : null}
      {view.reasons.map((r) => (
        <T key={r} variant="caption" tone="warn">
          {r}
        </T>
      ))}
      {view.rows.filter((r) => r.shownOnly).map((r) => (
        <T key={r.field} variant="caption" tone="faint">
          {t("community.match.shownOnly", { label: r.label, source: view.sources[1]?.label || t("community.match.theSource") })}
        </T>
      ))}
      {view.sources.length > 1 ? (
        <T variant="caption" tone="faint">
          {view.overlap ? t("community.match.ruleOverlap", { rule: view.rule, overlap: view.overlap }) : t("community.match.rule", { rule: view.rule })}
        </T>
      ) : null}
      {view.events.map((e, i) => (
        <T key={`${e.at}-${i}`} variant="caption" tone="muted">
          {t("community.match.event", { at: e.at, text: e.text, by: e.by })}
        </T>
      ))}
      {/* V1.6.3: a source whose later edits never come back says so; the athlete corrects the session here. */}
      {limit ? (
        <T variant="caption" tone="muted" testID="match-source-limit">
          {limit}
        </T>
      ) : null}
      {view.actions.length ? (
        <View style={{ gap: space.s2 }}>
          {view.actions.map((a, i) => (
            <Button key={a.id} small kind={i === 0 && view.state === "review" ? "primary" : "secondary"} label={a.label} disabled={!online || busy} loading={busy} onPress={() => onDecide(a.id)} testID={`match-${a.id}`} />
          ))}
        </View>
      ) : null}
    </Card>
  );
}
