/* V1.6.2 / E4.1 (V162-06) — badge of a journal row from the account's recent links, the same rule as the website journal
   (js/app/matches.js badge()): « À vérifier » when a linked import waits for the athlete's confirmation, « Séparée » when the
   athlete split it off, otherwise « N sources ». The links come from one titan_session_matches_v1 call for the whole list. */
import type { SessionMatchRow } from "../core";
import { t } from "../i18n";

export type MatchBadge = { kind: "review" | "split" | "linked"; label: string; a11y: string };

export function matchBadge(logId: string | number | undefined, rows: SessionMatchRow[] | null | undefined): MatchBadge | null {
  if (logId == null || logId === "" || !rows?.length) return null;
  const id = String(logId);
  const mine = rows.filter((r) => String(r.log_id) === id || (r.linked_log_id != null && String(r.linked_log_id) === id));
  if (!mine.length) return null;
  if (mine.some((r) => r.needs_review)) return { kind: "review", label: t("session.row.matchReview"), a11y: t("session.row.matchReviewA11y") };
  if (mine.some((r) => r.status === "imported" && String(r.log_id) === id)) { const label = t("session.row.matchSplit"); return { kind: "split", label, a11y: label }; }
  const label = t("session.row.matchLinked", { count: mine.length + 1 });
  return { kind: "linked", label, a11y: label };
}
