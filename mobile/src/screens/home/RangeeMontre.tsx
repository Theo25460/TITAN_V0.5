/* AUD-27 : une séance déjà enregistrée par la montre ou le téléphone (Santé Connect), et que le carnet n'a pas. Lue seulement quand
   l'autorisation est déjà donnée, sur quarante-huit heures. L'import se fait sur l'écran Santé Connect, où le serveur relie les doublons. */
import { useNavigation } from "@react-navigation/native";
import { useEffect, useState } from "react";
import { AppState } from "react-native";
import { Format, SportContracts, Sports } from "../../core";
import type { TrainingLog } from "../../core/types";
import * as api from "../../data/api";
import { useOwner } from "../../data/auth";
import { t } from "../../i18n";
import { healthConnect, type SessionCandidate } from "../../lib/healthConnect";
import { ListRow, Sport } from "../../ui/Rows";

const WINDOW_MS = 48 * 3600_000;
const MATCH_MS = 45 * 60_000;

/** Candidates of the last 48 hours that the journal does not already hold (same sport, start within 45 minutes). */
export function newHealthSessions(candidates: SessionCandidate[], logs: TrainingLog[], now = Date.now()): SessionCandidate[] {
  return candidates.filter((c) => {
    const start = Date.parse(c.startedAt);
    if (!Number.isFinite(start) || now - start > WINDOW_MS || start > now) return false;
    // Same sport within 45 minutes, or the same effort under a neighbouring id (a treadmill session typed as running).
    if (logs.some((l) => l.sport === c.sport && Math.abs(Date.parse(l.date) - start) <= MATCH_MS)) return false;
    return !SportContracts.findDuplicate({ sport: c.sport, date: c.startedAt, minutes: c.minutes }, logs);
  });
}

export function RangeeMontre({ logs }: { logs: TrainingLog[] }) {
  const navigation = useNavigation();
  const owner = useOwner();
  const [found, setFound] = useState<SessionCandidate[]>([]);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => s === "active" && setTick((n) => n + 1));
    return () => sub.remove();
  }, []);
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const hc = healthConnect();
        if ((await hc.availability()) !== "ready" || !(await hc.granted()).exercise) return;
        // The Android permission alone is not TITAN's consent: after « Arrêter » the permission may survive until the app restarts,
        // and nothing may be read in the meantime (same double check as the steps refresh).
        const sources = owner ? await api.sourcesStatus(owner) : null;
        if (!alive || !Array.isArray(sources) || !sources.some((s) => s.source === "health_connect" && s.granted)) return;
        const list = await hc.readSessions();
        if (alive) setFound(newHealthSessions(list, logs));
      } catch {
        // Health Connect absent or refused: the row simply stays hidden.
      }
    })();
    return () => {
      alive = false;
    };
  }, [logs, tick, owner]);
  if (!found.length) return null;
  const first = found[0]!, seule = found.length === 1;
  return (
    <ListRow visual={<Sport icon={Sports.iconOf(first.sport)} family={Sports.familyOf(first.sport)} />}
      title={seule ? Sports.label(first.sport) : t("accueil.montre.titre", { n: found.length })}
      detail={seule ? [Format.duration(first.minutes), Format.relativeDay(first.startedAt)].join(", ") : undefined}
      alert={t(seule ? "accueil.montre.une" : "accueil.montre.plusieurs")} onPress={() => navigation.navigate("HealthConnect")} last testID="qg-health-detect" />
  );
}
