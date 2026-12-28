/* N4 : le tracé d'une sortie, en couleur sur sa carte, à la place du dessin nu quand « screens.carte » est ouvert. Rien ne s'y règle : un toucher
   ouvre l'écran du parcours. Rend null quand la trace ne se lit pas : l'appelant garde alors son dessin. */
import { useMemo } from "react";
import { StyleSheet, View } from "react-native";
import { t } from "../i18n";
import { bouts, carte, dist, joint, suiteDe, useFond, type Morceau } from "../lib/carte";
import type { EncodedTrack, Track } from "../lib/gpsTrack";
import { CartePlan, couleursEffort, neutre } from "./CartePlan";
import { Tap } from "./Pressable";

export type Trace = { doc: EncodedTrack; track: Track };
export const useSuite = (ouverte: boolean, trace: Trace | null | undefined) => useMemo(() => (ouverte && trace ? suiteDe(trace.doc, trace.track) : null), [ouverte, trace]);

export function CarteApercu({ suite, height, top = 0, onOuvrir }: { suite: NonNullable<ReturnType<typeof useSuite>>; height: number; /** Ce que recouvrent la barre d'état et les boutons. */ top?: number; onOuvrir?: () => void }) {
  const fond = useFond(), marge = useMemo(() => ({ top: top + 28, right: 32, bottom: 32, left: 32 }), [top]);
  const { traits, reperes } = useMemo(() => {
    const C = carte(), mesure = C.disponibles(suite)[0], e = mesure ? C.echelle(suite, mesure) : null;
    return { traits: C.traits(suite, e ? C.morceaux(suite, e) : suite.tronc.map(([de, a]): Morceau => ({ de, a, niveau: 6 })), couleursEffort(), neutre()), reperes: bouts(suite) };
  }, [suite]);
  return (
    <View style={{ height, overflow: "hidden" }} testID="carte-apercu">
      <CartePlan suite={suite} nom={t("carte.nom", { distance: joint(dist(suite.total)) })} traits={traits} reperes={reperes} fond={fond} marge={marge}
        dessus={onOuvrir ? <Tap style={StyleSheet.absoluteFill} onPress={onOuvrir} accessibilityLabel={t("carte.apercu")} testID="carte-ouvrir"><View /></Tap> : null} />
    </View>
  );
}
