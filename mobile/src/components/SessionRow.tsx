import { Format } from "../core";
import type { TrainingLog } from "../core/types";
import { t } from "../i18n";

export function sessionHeadline(log: TrainingLog) {
  const ex = log.details?.exercises;
  if (log.unit === "km") return Format.distance(Number(log.val));
  if (log.unit === "m") return `${Format.number(Number(log.val))} m`;
  if (ex?.length) return t("session.row.exercises", { count: ex.length });
  if (log.unit === "min") return Format.duration(Number(log.val));
  if (log.unit === "h") return Format.duration(Number(log.val) * 60);
  if (log.unit === "saut") return t("session.row.jumps", { count: Number(log.val) });
  return `${Format.number(Number(log.val))} ${log.unit || ""}`.trim();
}
