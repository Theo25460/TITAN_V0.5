/* Un écran vide montre la forme de ce qu'il contiendra (F5) : les mêmes rangées que l'écran plein, avec leur vrai visuel (sport, portrait) et
   la place des mots. Rien ne bouge, rien ne se touche, rien ne se lit à voix haute : la phrase et le bouton de l'écran disent quoi faire. */
import { Children, type ReactNode } from "react";
import { View } from "react-native";
import { Icon } from "./Icon";
import { Sports } from "../core";
import { feuille } from "../theme/mode";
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

const SEANCES: [string, number, number, number][] = [["running", 58, 38, 70], ["strength", 70, 34, 52], ["swimming", 46, 42, 76], ["cycling", 36, 36, 58], ["yoga", 42, 32, 64]];
/** Séances : un mois et ses premières rangées. */
export const SeancesAVenir = () => (
  <AVenir testID="seances-a-venir">
    <View style={styles.mois}><Trace w={34} h={14} /></View>
    {SEANCES.map(([id, nom, detail, valeur]) => <Rangee key={id} visuel={<View style={styles.sport}><Icon name={Sports.iconOf(id)} size={24} color={colors.massif} /></View>} valeur={valeur}><Trace w={nom} /><Trace w={detail} h={8} faible /></Rangee>)}
  </AVenir>
);

/** Records : le nom des marques qui viendront. */
export const RecordsAVenir = ({ noms }: { noms: string[] }) => (
  <AVenir testID="records-a-venir">{noms.map((n, k) => <Rangee key={n} valeur={[84, 96, 72, 90, 64][k % 5]}><Txt as="row" tone="secondary">{n}</Txt></Rangee>)}</AVenir>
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

/** Le socle du premier record, vide, avec ce qui le remplit. */
export const Socle = ({ children }: { children: ReactNode }) => <View style={styles.socle}><Icon name="trophy" size={32} color={colors.am} />{children}</View>;

const styles = feuille(() => ({
  rangee: { flexDirection: "row", alignItems: "center", gap: 14, minHeight: layout.row, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.bg3 },
  mots: { flex: 1, gap: 9 },
  valeur: { width: 72, alignItems: "flex-end" },
  mois: { paddingTop: 12, paddingBottom: 8 },
  ombre: { opacity: 0.45 },
  libre: { width: 44, height: 44, borderRadius: 22, borderWidth: 1.5, borderStyle: "dashed", borderColor: colors.massif },
  sport: { width: 32, alignItems: "center" },
  partage: { gap: 14 },
  tete: { flexDirection: "row", alignItems: "center", gap: 14 },
  semaine: { maxWidth: 168 },
  socle: { gap: 16, padding: 20, borderRadius: radius.r3, borderWidth: 1.5, borderStyle: "dashed", borderColor: colors.am, backgroundColor: colors.bg2 },
}));
