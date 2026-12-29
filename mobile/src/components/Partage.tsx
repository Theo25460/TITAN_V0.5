/* Un partage du Fil (F39), comme sur le site (js/app/publication.js) : une bande par personne ; ce qu'elle dit, ses chiffres quand la phrase en donne,
   « Bravo » au bout de la même ligne, puis le dessin de la séance d'un bord à l'autre. Le serveur ne donne pas les exercices :
   rien n'en est inventé. Un tracé n'est là que si son auteur l'a choisi (F41). */
import { useMemo, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { Sports } from "../core";
import { Partages } from "../core/image";
import type { DessinTrace } from "../core/traceAmis";
import { t } from "../i18n";
import type { MessageKey } from "../i18n/messages";
import { layout, colors } from "../theme/tokens";
import { Block, Sport } from "../ui/Rows";
import { Txt } from "../ui/Txt";
import { Avatar } from "./Avatar";
import { Icon, type IconName } from "./Icon";
import { ImageSeance, useDessin } from "./ImageSeance";
import { Tap } from "./Pressable";
import { Mesures, useLargeur } from "./Publication";

type Partage = { id: string; kind?: string; title: string; detail?: string | null; sport?: string | null; /** F41 : le tracé que son auteur a choisi de montrer. */ trace?: DessinTrace | null };
const GENRES: Record<string, IconName> = { record: "trophy", goal: "target", chapter: "compass", expedition: "compass", milestone: "flag", week: "flag", challenge: "flag" };

/** Une bande de séparation, puis le partage. */
export const Bande = ({ children, testID }: { children: ReactNode; testID?: string }) => <View style={styles.partage} testID={testID}><View style={styles.bande} />{children}</View>;
/** Le signe d'un partage : son sport, ou ce qu'il fête. */
export function SignePartage({ m }: { m: Partage }) {
  const fete = GENRES[m.kind ?? ""];
  if (fete) return <View style={styles.signe}><Icon name={fete} size={24} color={colors.tx} /></View>;
  return m.sport ? <Sport icon={Sports.iconOf(m.sport)} family={Sports.familyOf(m.sport)} /> : null;
}
export function CorpsPartage({ m, geste = null }: { m: Partage; /** « Bravo », ou ceux qu'on a reçus. */ geste?: ReactNode }) {
  const width = useLargeur(), p = useMemo(() => Partages.lire(m), [m]), dessin = useDessin(p.log, width, { fil: true });
  // i18n-dynamic: "image.mesures."
  return (
    <>
      <View style={{ gap: 4 }}><Txt as="section">{p.titre}</Txt>{p.reste ? <Txt>{p.reste}</Txt> : null}</View>
      {p.mesures.length || geste ? (
        <Mesures liste={p.mesures.map((x) => ({ cle: x.cle, valeur: x.valeur, unite: x.unite, nom: t(`image.mesures.${x.cle}` as MessageKey) }))}>{geste ? <View style={styles.geste}>{geste}</View> : null}</Mesures>
      ) : null}
      {dessin ? <View style={styles.image}><ImageSeance dessin={dessin} width={width} /></View> : null}
    </>
  );
}
export function Bravo({ nombre, donne, onPress, titre, testID }: { nombre: string; donne: boolean; onPress?: () => void; titre: string; testID: string }) {
  const mot = nombre ? t("community.shares.bravos", { n: nombre }) : t("community.shares.bravo"), ton = donne ? colors.cy : colors.tx;
  return <Tap onPress={onPress} accessibilityLabel={`${mot}, ${titre}`} accessibilityState={{ selected: donne }} testID={testID} style={styles.bravo}><Icon name="bravo" size={22} color={ton} /><Txt as="label" color={ton}>{mot}</Txt></Tap>;
}
export const Recus = ({ mot, testID }: { mot: string; testID: string }) => <View style={styles.bravo} testID={testID}><Icon name="bravo" size={22} color={colors.tx} /><Txt as="label">{mot}</Txt></View>;

/** Ce qu'un partage donne à voir, avant le premier ami. La personne est inventée et le mot le dit ; rien ne s'y touche. */
export function PartageExemple() {
  const m = { id: "exemple", kind: "session", sport: "running", title: t("image.exempleTitre"), detail: "8,2 km, 45 min, 5:29 /km" };
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={`${t("image.exemple")}. ${m.title}`} pointerEvents="none" testID="partage-exemple">
      <Block>
        <View style={{ gap: 8 }}>
          <Txt as="legend">{t("image.exemple")}</Txt>
          <View style={styles.qui}><Avatar person="ami-8" size={40} /><View style={{ flex: 1 }}><Txt as="row">Camille</Txt><Txt as="secondary">{t("image.exempleQuand")}</Txt></View><SignePartage m={m} /></View>
          <CorpsPartage m={m} geste={<Recus mot={t("community.shares.bravos", { n: 3 })} testID="exemple-bravo" />} />
        </View>
      </Block>
    </View>
  );
}

const styles = StyleSheet.create({
  qui: { flexDirection: "row", alignItems: "center", gap: 12 },
  partage: { gap: 8, paddingBottom: 14 },
  bande: { height: 8, marginHorizontal: -layout.margin, marginBottom: 6, backgroundColor: colors.bg2 },
  signe: { width: 32, height: 32, alignItems: "center", justifyContent: "center" },
  geste: { marginLeft: "auto", marginRight: -8 },
  bravo: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 48, minWidth: 48, paddingHorizontal: 8 },
  image: { marginHorizontal: -layout.margin, marginTop: 4 },
});
