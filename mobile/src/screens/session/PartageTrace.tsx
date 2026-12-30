/* F41 — montrer une sortie à ses amis, avec ou sans son tracé. La case est éteinte à chaque partage ; allumée, elle montre le dessin exact qui partira, et
   « Cacher le point de départ », cochée à chaque fois. Cette feuille ne s'ouvre que si un tracé peut être montré : sinon le partage part comme avant. */
import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { TitanSwitch } from "../../components/Toggle";
import { TraceAmis } from "../../components/TraceAmis";
import type { ApercuTrace } from "../../core/traceAmis";
import { traceRefuse, type ChoixTrace } from "../../data/tracesAmis";
import { t } from "../../i18n";
import { errorMessage } from "../../lib/errors";
import { layout } from "../../theme/tokens";
import { Button } from "../../ui/Button";
import { ListRow } from "../../ui/Rows";
import { LocalSheet } from "../../ui/Sheet";
import { Txt } from "../../ui/Txt";

export function PartageTrace({ apercu, onShare, onClose }: { /** null : la feuille est fermée. */ apercu: ApercuTrace | null; onShare: (trace: ChoixTrace | null) => Promise<void>; onClose: () => void }) {
  const [montre, setMontre] = useState(false), [cacher, setCacher] = useState(true), [refuse, setRefuse] = useState(false), [erreur, setErreur] = useState<string | null>(null), [part, setPart] = useState(false);
  const occupe = useRef(false);
  const montrer = (oui: boolean) => { setMontre(oui); setCacher(true); };
  useEffect(() => { montrer(false); setRefuse(false); setErreur(null); }, [apercu]);
  async function partager() {
    if (occupe.current) return;
    occupe.current = true; setPart(true); setErreur(null);
    try { await onShare(montre && apercu ? { apercu, cacher } : null); onClose(); } catch (e) {
      const sans = montre && traceRefuse(e);
      if (sans) { montrer(false); setRefuse(true); }
      setErreur(sans ? t("session.trace.sans") : errorMessage(e));
    } finally { occupe.current = false; setPart(false); }
  }
  return (
    <LocalSheet visible={!!apercu} onClose={onClose} title={t("entry.result.friends")} footer={<View style={{ gap: 8 }}>{erreur ? <Txt as="secondary" tone="error" accessibilityLiveRegion="polite" testID="trace-erreur">{erreur}</Txt> : null}<Button label={t("entry.result.share")} loading={part} onPress={() => void partager()} testID="trace-partager" /></View>}>
      {refuse ? null : <ListRow title={t("session.trace.montrer")} last control={<TitanSwitch label={t("session.trace.montrer")} value={montre} disabled={part} onValueChange={montrer} testID="trace-montrer" />} />}
      {montre && apercu ? (
        <>
          <View style={{ marginHorizontal: -layout.margin }}><TraceAmis dessin={(cacher ? apercu.cache : apercu.entier).dessin} nom={t("session.trace.nom")} /></View>
          <ListRow title={t("session.trace.depart")} detail={t(cacher ? (apercu.ailleurs ? "session.trace.departDevine" : "session.trace.departCache") : apercu.entier.km ? "session.trace.departZones" : "session.trace.departMontre")} last control={<TitanSwitch label={t("session.trace.depart")} value={cacher} disabled={part} onValueChange={setCacher} testID="trace-cacher" />} />
        </>
      ) : null}
    </LocalSheet>
  );
}
