/* Les étiquettes de Progrès : le sport, la période, et ce qui se fait de la vue, à droite. Chacune ouvre une feuille (PRO-12, PRO-36). */
import { useState, type ReactNode } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import { Sports } from "../../core";
import { Reponses, type Periode } from "../../core/reponses";
import { t } from "../../i18n";
import type { MessageKey } from "../../i18n/messages";
import { nomSport } from "../../lib/progresPhrases";
import { layout } from "../../theme/tokens";
import { Chip } from "../../ui/Controls";
import { ListRow, Sport } from "../../ui/Rows";
import { LocalSheet } from "../../ui/Sheet";
import { LARGE } from "../../ui/Txt";

/** Une seule rangée : les étiquettes à gauche, deux ou trois icônes à droite. En grand texte, les icônes passent dessous : aucun mot n'est serré. */
export function RangeeFiltres({ children, actions }: { children: ReactNode; actions?: ReactNode }) {
  const grand = useWindowDimensions().fontScale > LARGE;
  return (
    <View style={[styles.rangee, grand && styles.dessous]} testID="rangee-filtres">
      <View style={grand ? styles.larges : styles.etiquettes}>{children}</View>
      {grand ? <View style={styles.icones}>{actions}</View> : actions}
    </View>
  );
}

/** Les sports du carnet, le plus pratiqué d'abord. `tous` : « Tous les sports » est un choix. */
export function EtiquetteSport({ sports, sport, tous = true, onChange }: { sports: { sport: string; seances: number }[]; sport: string | null; tous?: boolean; onChange: (sport: string | null) => void }) {
  const [ouverte, setOuverte] = useState(false);
  const liste = sport && !sports.some((s) => s.sport === sport) ? [{ sport, seances: 0 }, ...sports] : sports;
  const choisir = (s: string | null) => { setOuverte(false); onChange(s); };
  return (
    <>
      <Chip label={nomSport(sport)} icon={sport ? Sports.iconOf(sport) : undefined} selected={!!sport} opens onPress={() => setOuverte(true)} testID="progres-sport" />
      <LocalSheet visible={ouverte} onClose={() => setOuverte(false)} title={t("progres.choisirSport")} tall={liste.length > 7}>
        {tous ? <ListRow title={t("progres.tousSports")} selected={!sport} onPress={() => choisir(null)} last={!liste.length} testID="progres-sport-tous" /> : null}
        {liste.map((s, k) => (
          <ListRow key={s.sport} visual={<Sport icon={Sports.iconOf(s.sport)} family={Sports.familyOf(s.sport)} />} title={Sports.label(s.sport)} detail={t("common.sessions", { count: s.seances })} selected={sport === s.sport} onPress={() => choisir(s.sport)} last={k === liste.length - 1} testID={`progres-sport-${s.sport}`} />
        ))}
      </LocalSheet>
    </>
  );
}

/** Une étiquette et la feuille de ses choix. */
export function Etiquette<V extends string>({ titre, options, valeur, active = false, onChange, testID }: { titre: string; options: { id: V; nom: string; note?: string }[]; valeur: V; active?: boolean; onChange: (v: V) => void; testID: string }) {
  const [ouverte, setOuverte] = useState(false);
  const choisie = options.find((o) => o.id === valeur) ?? options[0];
  if (!choisie) return null;
  return (
    <>
      <Chip label={choisie.nom} selected={active} opens onPress={() => setOuverte(true)} testID={testID} />
      <LocalSheet visible={ouverte} onClose={() => setOuverte(false)} title={titre} tall={options.length > 7}>
        {options.map((o, k) => <ListRow key={o.id} title={o.nom} detail={o.note} selected={o.id === valeur} onPress={() => { setOuverte(false); onChange(o.id); }} last={k === options.length - 1} testID={`${testID}-${o.id}`} />)}
      </LocalSheet>
    </>
  );
}
// i18n-dynamic: "progres.periodes."
export const EtiquettePeriode = ({ periode, onChange }: { periode: Periode; onChange: (p: Periode) => void }) => (
  <Etiquette titre={t("progres.choisirPeriode")} options={Reponses.PERIODES.map((id) => ({ id, nom: t(`progres.periodes.${id}` as MessageKey) }))} valeur={periode} onChange={onChange} testID="progres-periode" />
);

const styles = StyleSheet.create({
  rangee: { flexDirection: "row", alignItems: "flex-start", paddingLeft: layout.margin, paddingRight: 8 },
  dessous: { flexDirection: "column", paddingRight: layout.margin },
  larges: { alignSelf: "stretch", flexDirection: "row", flexWrap: "wrap", columnGap: 8 },
  icones: { flexDirection: "row", marginLeft: -10 },
  etiquettes: { flex: 1, flexDirection: "row", flexWrap: "wrap", columnGap: 8 },
});
