/* Une séance en une rangée, la même dans la liste des séances, sur l'Accueil et sous un objectif. */
import { memo } from "react";
import { Sports, Training } from "../../core";
import type { TrainingLog } from "../../core/types";
import { describeSync } from "../../data/history";
import { t } from "../../i18n";
import { jourSeance, mesureSeance } from "../../lib/ligneSeance";
import { deuxParLigne } from "../../lib/lignes";
import type { MatchBadge } from "../../lib/matchBadge";
import { ListRow, Sport } from "../../ui/Rows";
import { nomSeance } from "../../lib/structure";

/** Une séance : son sport, son jour, sa mesure. Ce qui attend la personne (envoi, import à confirmer) se dit dessous. */
export const RangeeSeance = memo(function RangeeSeance({ log, record = false, lien = null, last = false, onOpen }: { log: TrainingLog; record?: boolean; lien?: MatchBadge | null; last?: boolean; onOpen: (id: string) => void }) {
  const m = mesureSeance(log);
  const envoi = log.syncStatus && log.syncStatus !== "confirmed" ? describeSync({ log, item: { status: log.syncStatus === "error" ? "error" : "pending", attempts: log.syncAttempts, reason: log.syncReason, code: log.syncCode } }).short : "";
  const alerte = [envoi, lien?.kind === "review" ? lien.label : ""].filter(Boolean).join(", ");
  return (
    <ListRow
      visual={<Sport icon={Sports.iconOf(log.sport)} family={Sports.familyOf(log.sport)} />}
      title={nomSeance(log)} mark={record ? { icon: "trophy", label: t("progres.record") } : undefined}
      detail={deuxParLigne([jourSeance(Training.at(log)), m.duree, lien && lien.kind !== "review" ? lien.label : ""])}
      alert={alerte || undefined} value={m.valeur} under={m.sous} chevron={false} onPress={() => onOpen(log.id)} last={last} testID={`seance-${log.id}`}
    />
  );
});
