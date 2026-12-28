/* AUD-27 : une séance déjà enregistrée par la montre ou le téléphone (Santé Connect), et que le carnet n'a pas. Lue seulement quand
   l'autorisation est déjà donnée, sur quarante-huit heures. « Ajouter » l'enregistre d'un geste, avec sa distance quand la source la donne ;
   le serveur relie les doublons, et l'écran Santé Connect garde le détail quand plusieurs séances attendent. */
import { useNavigation } from "@react-navigation/native";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { AppState, View } from "react-native";
import { useToast } from "../../components/Toast";
import { Format, SportContracts, Sports } from "../../core";
import type { TrainingLog } from "../../core/types";
import * as api from "../../data/api";
import { useOwner } from "../../data/auth";
import { invalidateAfterSession } from "../../data/hooks";
import { t } from "../../i18n";
import { errorMessage } from "../../lib/errors";
import { healthConnect, type SessionCandidate } from "../../lib/healthConnect";
import { onClock, sourceZone } from "../../lib/zones";
import { Button } from "../../ui/Button";
import { ListRow, Sport } from "../../ui/Rows";
import { contientSport } from "../../lib/structure";

const WINDOW_MS = 48 * 3600_000;
const MATCH_MS = 45 * 60_000;

/** Candidates of the last 48 hours that the journal does not already hold (same sport, start within 45 minutes). */
export function newHealthSessions(candidates: SessionCandidate[], logs: TrainingLog[], now = Date.now()): SessionCandidate[] {
  return candidates.filter((c) => {
    const start = Date.parse(c.startedAt);
    if (!Number.isFinite(start) || now - start > WINDOW_MS || start > now) return false;
    // Same sport within 45 minutes, or the same effort under a neighbouring id (a treadmill session typed as running).
    if (logs.some((l) => contientSport(l, c.sport) && Math.abs(Date.parse(l.date) - start) <= MATCH_MS)) return false;
    return !SportContracts.findDuplicate({ sport: c.sport, date: c.startedAt, minutes: c.minutes }, logs);
  });
}

export function RangeeMontre({ logs }: { logs: TrainingLog[] }) {
  const navigation = useNavigation();
  const owner = useOwner();
  const [found, setFound] = useState<SessionCandidate[]>([]);
  const [tick, setTick] = useState(0);
  const [envoi, setEnvoi] = useState(false);
  // Ce qui vient d'être ajouté ne revient pas dans la liste le temps que le carnet soit relu.
  const [faites, setFaites] = useState<string[]>([]);
  const qc = useQueryClient(), toast = useToast();
  const ici = useRef(owner);
  ici.current = owner;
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
  useEffect(() => () => { ici.current = ""; }, []);
  useEffect(() => { setFound([]); setFaites([]); setEnvoi(false); }, [owner]);
  const reste = found.filter((c) => !faites.includes(c.externalId));
  if (!reste.length) return null;
  const c = reste[0]!, nom = Sports.label(c.sport), autres = reste.length - 1;
  const fuseau = sourceZone(c), detail = [Format.duration(c.minutes), c.km ? Format.distance(c.km) : null, Format.relativeDay(onClock(c.startedAt, fuseau.name)), fuseau.source === "device" ? t("session.zone.supposedShort") : null].filter(Boolean).join(", "), attend = t("accueil.montre.une");
  const ajouter = async () => {
    const moi = owner;
    setEnvoi(true);
    try {
      const r = await api.importActivity(moi, { externalId: c.externalId, sport: c.sport, startedAt: c.startedAt, minutes: c.minutes, ...(c.km ? { km: c.km } : {}), ...(c.offset !== undefined ? { offset: c.offset } : {}) }, () => ici.current === moi);
      invalidateAfterSession(qc, moi);
      if (ici.current !== moi) return;
      setFaites((x) => [...x, c.externalId]);
      toast({ kind: "ok", title: t(r.status === "imported" ? "accueil.montre.ajoutee" : "accueil.montre.deja"), message: r.status === "imported" ? [nom, detail].join(", ") : undefined });
    } catch (e) {
      if (ici.current === moi) toast({ kind: "err", title: t("accueil.montre.echec"), message: errorMessage(e) });
    } finally {
      if (ici.current === moi) setEnvoi(false);
    }
  };
  return (
    <View>
      <ListRow visual={<Sport icon={Sports.iconOf(c.sport)} family={Sports.familyOf(c.sport)} />} title={nom} detail={detail} alert={attend}
        control={<Button kind="secondary" label={t("accueil.montre.ajouter")} accessibilityLabel={t("accueil.montre.ajouterA11y", { seance: [nom, detail].join(", ") })} loading={envoi} onPress={ajouter} testID="qg-health-add" />}
        accessibilityLabel={[nom, detail, attend].join(", ")} last={!autres} testID="qg-health-detect" />
      {autres ? <ListRow title={t("accueil.montre.autres", { count: autres })} onPress={() => navigation.navigate("HealthConnect")} last testID="qg-health-more" /> : null}
    </View>
  );
}
