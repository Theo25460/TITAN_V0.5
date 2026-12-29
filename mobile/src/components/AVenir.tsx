/* Un écran vide montre la forme de ce qu'il contiendra (F5) : les mêmes rangées que l'écran plein, avec leur vrai visuel (sport, portrait) et
   la place des mots. Rien ne bouge, rien ne se touche, rien ne se lit à voix haute : la phrase et le bouton de l'écran disent quoi faire. */
import { Children, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { Icon } from "./Icon";
import { Format, Sports } from "../core";
import { t } from "../i18n";
import { colors, layout, radius } from "../theme/tokens";
import { Steps } from "../screens/community/parts";
import { Cime } from "./Cime";
import { Txt } from "../ui/Txt";

/** La place d'un mot : `w` est une part de la largeur. `faible` : une seconde ligne. */
export const Trace = ({ w, h = 10, faible = false }: { w: number; h?: number; faible?: boolean }) => (
  <View style={{ width: `${w}%`, height: h, borderRadius: radius.r1, backgroundColor: faible ? colors.bg3 : colors.bg4 }} />
);

/** Les formes à venir, de moins en moins marquées en descendant. */
export function AVenir({ children, testID, gap = 0 }: { children: ReactNode; testID?: string; gap?: number }) {
  const rangs = Children.toArray(children), pas = rangs.length > 1 ? 0.68 / (rangs.length - 1) : 0;
  return (
    <View style={{ gap }} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" testID={testID}>
      {rangs.map((r, k) => <View key={k} style={{ opacity: 1 - k * pas }}>{r}</View>)}
    </View>
  );
}

const Rangee = ({ visuel, children, valeur }: { visuel?: ReactNode; children: ReactNode; valeur?: number }) => (
  <View style={styles.rangee}>{visuel}<View style={styles.mots}>{children}</View>{valeur ? <View style={styles.valeur}><Trace w={valeur} h={16} /></View> : null}</View>
);
/** Une place encore libre, à la taille d'un portrait. */
const Libre = () => <View style={styles.libre} />;

/** Séances : trois rangées d'exemple, sous le mot « Exemple ». Des barres grises à la place des mots se lisaient comme un chargement. */
export const SeancesAVenir = () => {
  const exemples = [
    ["running", t("progres.exemples.course"), "5", "km"],
    ["muscu_gym", t("progres.exemples.muscu"), "12", t("progres.exemples.series")],
    ["swimming", t("progres.exemples.natation"), Format.number(1500), "m"],
  ] as const;
  return (
    <AVenir testID="seances-a-venir">
      <Txt as="legend">{t("progres.exemple")}</Txt>
      {exemples.map(([id, detail, valeur, unite]) => (
        <View key={id} style={styles.rangee}>
          <View style={styles.sport}><Icon name={Sports.iconOf(id)} size={24} color={colors.massif} /></View>
          <View style={styles.dit}><Txt as="row" tone="secondary">{Sports.label(id)}</Txt><Txt as="secondary">{detail}</Txt></View>
          <Txt as="row" tone="secondary">{`${valeur}\u00a0${unite}`}</Txt>
        </View>
      ))}
    </AVenir>
  );
};

/** Records : le nom des marques qui viendront, chacune avec un tiret : rien n'est encore mesuré. */
export const RecordsAVenir = ({ noms }: { noms: string[] }) => (
  <AVenir testID="records-a-venir">{noms.map((n) => <View key={n} style={styles.rangee}><View style={styles.dit}><Txt as="row" tone="secondary">{n}</Txt></View><View style={styles.tiret} /></View>)}</AVenir>
);

/** Une montagne en gris : la place d'une personne, et non quelqu'un qui charge. */
const Ombre = ({ qui }: { qui: string }) => <View style={styles.ombre}><Cime person={qui} size={44} gris /></View>;
const EXEMPLE = "ami-8";
/** Le fil : un partage à moi, celui d'un ami, puis une place libre. */
export const FilAVenir = ({ moi }: { moi: string }) => (
  <AVenir testID="fil-a-venir" gap={20}>
    {[<Ombre key="moi" qui={moi} />, <Ombre key="ami" qui={EXEMPLE} />, <Libre key="libre" />].map((qui, k) => (
      <View key={k} style={styles.partage}>
        <View style={styles.tete}>{qui}<View style={styles.mots}><Trace w={[32, 48, 40][k]!} /><Trace w={[22, 34, 28][k]!} h={8} faible /></View></View>
        {k < 2 ? <Trace w={[66, 52][k]!} h={16} /> : null}
      </View>
    ))}
  </AVenir>
);

/** Amis : la place de trois personnes et de leur semaine. */
export const AmisAVenir = ({ moi }: { moi: string }) => (
  <AVenir testID="amis-a-venir">
    {[<Ombre key="moi" qui={moi} />, <Ombre key="ami" qui={EXEMPLE} />, <Libre key="libre" />].map((qui, k) => (
      <Rangee key={k} visuel={qui}><Trace w={[34, 58, 44][k]!} /><View style={styles.semaine}><Steps value={0} max={7} label="" height={8} /></View></Rangee>
    ))}
  </AVenir>
);

const styles = StyleSheet.create({
  rangee: { flexDirection: "row", alignItems: "center", gap: 14, minHeight: layout.row, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.bg3 },
  mots: { flex: 1, gap: 9 },
  dit: { flex: 1, gap: 2 },
  tiret: { width: 12, height: 2, backgroundColor: colors.tx2 },
  valeur: { width: 72, alignItems: "flex-end" },
  ombre: { opacity: 0.45 },
  libre: { width: 44, height: 44, borderRadius: 22, borderWidth: 1.5, borderStyle: "dashed", borderColor: colors.massif },
  sport: { width: 32, alignItems: "center" },
  partage: { gap: 14 },
  tete: { flexDirection: "row", alignItems: "center", gap: 14 },
  semaine: { maxWidth: 168 },
});
