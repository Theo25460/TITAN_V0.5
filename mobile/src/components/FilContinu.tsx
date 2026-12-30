/* Le Fil continue tout seul (F39, décision du 28/12), comme sur le site (js/app/fil-continu.js) : la suite est là avant qu'on arrive en bas.
   Ce qui est déjà lu se montre d'abord ; le serveur ne donne une page de plus que si on descend, une à la fois, jamais quand l'application est
   derrière. « Voir la suite » reste au bout pour un lecteur d'écran, et le Fil a une vraie fin. */
import { useEffect, useRef, useState, type ReactElement } from "react";
import { AppState, type NativeScrollEvent, type NativeSyntheticEvent, StyleSheet, View } from "react-native";
import { t } from "../i18n";
import { isOnline, useOnline } from "../lib/network";
import { colors } from "../theme/tokens";
import { Button } from "../ui/Button";
import { Txt } from "../ui/Txt";
import { Icon } from "./Icon";

/** AVANCE : on demande la suite deux écrans avant le bas. PAS : combien de partages de plus à la fois. */
const AVANCE = 2, PAS = 10;
type Etat = "" | "vol" | "panne" | "coupe";
/** lus : combien de partages cet écran a déjà. premiers : combien s'en montrent à l'ouverture. suite : le serveur en a d'autres. demander : lit la page suivante, et dit si elle est arrivée.
    prevoir : ce qui accompagne les partages de debut à fin, demandé avant qu'ils se montrent (F41). */
type Source = { lus: number; premiers: number; suite?: boolean; demander?: () => Promise<boolean>; prevoir?: (debut: number, fin: number) => Promise<void> };

export function useFilContinu({ lus, premiers, suite = false, demander, prevoir }: Source) {
  const online = useOnline(), [ouverts, setOuverts] = useState(0), [etat, setEtat] = useState<Etat>("");
  const vol = useRef(false), la = useRef(true);
  useEffect(() => { la.current = true; return () => { la.current = false; }; }, []);
  // Le réseau revient : la suite se redemande au prochain geste, sans rien toucher.
  useEffect(() => { if (online) setEtat((e) => (e === "coupe" ? "" : e)); }, [online]);
  const montres = Math.max(ouverts, premiers), reste = lus > montres || suite;

  const suivre = async (voulu = false) => {
    if (!reste || vol.current || (!voulu && (etat !== "" || AppState.currentState === "background"))) return;
    if (lus > montres) {
      if (prevoir) { vol.current = true; await prevoir(montres, montres + PAS); vol.current = false; if (!la.current) return; }
      setEtat(""); setOuverts(montres + PAS); return;
    }
    if (!isOnline() || !demander) { setEtat("coupe"); return; }
    vol.current = true; setEtat("vol");
    const recue = await demander().catch(() => false);
    vol.current = false;
    if (!la.current) return;
    setEtat(recue ? "" : isOnline() ? "panne" : "coupe");
    if (recue) setOuverts(montres + PAS);
  };
  const descendre = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset: o, contentSize: c, layoutMeasurement: h } = e.nativeEvent;
    // Tirer vers le bas pour relire n'est pas descendre.
    if ((o.y > 0 || c.height <= h.height) && c.height - o.y - h.height < h.height * AVANCE) void suivre();
  };
  const pied: ReactElement = reste ? (
    <View style={styles.pied}>
      {etat === "panne" || etat === "coupe" ? <Txt as="secondary" center accessibilityLiveRegion="polite" testID="moments-stopped">{t(etat === "panne" ? "community.shares.moreFailed" : "community.shares.moreOffline")}</Txt> : null}
      <Button kind="secondary" label={t(etat === "panne" || etat === "coupe" ? "common.retry" : "community.shares.earlier")} loading={etat === "vol"} onPress={() => { void suivre(true); }} testID="moments-more" />
    </View>
  ) : (
    <View style={styles.fin} accessible testID="moments-end"><Icon name="check" size={18} color={colors.tx2} /><Txt as="secondary">{t("community.shares.end")}</Txt></View>
  );
  return { montres, pied, defiler: { onScroll: descendre, onScrollBeginDrag: descendre, scrollEventThrottle: 64 } };
}

const styles = StyleSheet.create({
  pied: { alignItems: "center", gap: 8, paddingTop: 12 },
  fin: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, minHeight: 48, paddingTop: 8 },
});
