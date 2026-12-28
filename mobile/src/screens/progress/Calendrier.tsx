/* Le calendrier de Séances : un mois, l'icône du sport dans la case, des zones de 48 px (PRO-36). Un jour d'une séance l'ouvre ; un jour
   qui en a plusieurs les montre sous le mois. */
import { useMemo, useState } from "react";
import { View } from "react-native";
import { Icon } from "../../components/Icon";
import { Tap } from "../../components/Pressable";
import { Format, Sports, Training } from "../../core";
import type { TrainingLog } from "../../core/types";
import { formatDate, t } from "../../i18n";
import { mesureSeance } from "../../lib/ligneSeance";
import { feuille } from "../../theme/mode";
import { colors, familyColors, radius } from "../../theme/tokens";
import { IconButton } from "../../ui/Button";
import { ListRow, Sport } from "../../ui/Rows";
import { LocalSheet } from "../../ui/Sheet";
import { Txt } from "../../ui/Txt";
import { nomSeance } from "../../lib/structure";

const CASE = 48;
const debutDeMois = (d: Date, decalage = 0) => new Date(d.getFullYear(), d.getMonth() + decalage, 1, 12);
const majuscule = (s: string) => s.charAt(0).toLocaleUpperCase() + s.slice(1);

export function Calendrier({ visible, onClose, logs, onOpen }: { visible: boolean; onClose: () => void; logs: TrainingLog[]; onOpen: (id: string) => void }) {
  const maintenant = new Date();
  const [mois, setMois] = useState(() => debutDeMois(maintenant));
  const [choisi, setChoisi] = useState<string | null>(null);
  const parJour = useMemo(() => {
    const m = new Map<string, TrainingLog[]>();
    for (const l of logs) {
      if (Number.isNaN(Date.parse(l.date))) continue;
      const cle = Training.dayOf(l);
      m.set(cle, [...(m.get(cle) ?? []), l]);
    }
    return m;
  }, [logs]);
  const premier = useMemo(() => [...parJour.keys()].sort()[0], [parJour]);
  const vides = (mois.getDay() + 6) % 7, nombre = new Date(mois.getFullYear(), mois.getMonth() + 1, 0).getDate();
  const aller = (decalage: number) => { setChoisi(null); setMois(debutDeMois(mois, decalage)); };
  const ouvrir = (cle: string) => { const duJour = parJour.get(cle) ?? []; if (duJour.length === 1) onOpen(duJour[0].id); else setChoisi(cle); };
  const lundi = Format.weekStart(maintenant);

  return (
    <LocalSheet visible={visible} onClose={onClose} title={t("progres.calendrier")}>
      <View style={styles.tete}>
        <IconButton icon="chevronLeft" label={t("progres.moisAvant")} disabled={!premier || premier >= Format.dateKey(mois).slice(0, 8)} onPress={() => aller(-1)} testID="calendrier-avant" />
        <Txt as="row" accessibilityRole="header" accessibilityLiveRegion="polite" style={styles.mois}>{majuscule(formatDate(mois, { month: "long", year: "numeric" }))}</Txt>
        <IconButton icon="chevron" label={t("progres.moisApres")} disabled={mois.getTime() >= debutDeMois(maintenant).getTime()} onPress={() => aller(1)} testID="calendrier-apres" />
      </View>
      <View style={styles.grille} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {Array.from({ length: 7 }, (_, k) => <Txt key={k} as="legend" style={styles.nom}>{majuscule(formatDate(Format.addDays(lundi, k), { weekday: "narrow" }))}</Txt>)}
      </View>
      <View style={styles.grille}>
        {Array.from({ length: vides }, (_, k) => <View key={`v${k}`} style={styles.jour} />)}
        {Array.from({ length: nombre }, (_, k) => {
          const d = new Date(mois.getFullYear(), mois.getMonth(), k + 1, 12), cle = Format.dateKey(d), duJour = parJour.get(cle) ?? [];
          const nom = [formatDate(d, { weekday: "long", day: "numeric", month: "long" }), ...duJour.map((l) => nomSeance(l))].join(", ");
          const dedans = (
            <>
              <Txt as="legend" tone={duJour.length ? "default" : undefined} maxFontSizeMultiplier={1.3}>{duJour.length > 1 ? `${k + 1} (${duJour.length})` : k + 1}</Txt>
              {duJour.length ? <Icon name={Sports.iconOf(duJour[0].sport)} size={20} color={familyColors[Sports.familyOf(duJour[0].sport)] ?? colors.tx2} /> : null}
            </>
          );
          return duJour.length
            ? <Tap key={cle} onPress={() => ouvrir(cle)} accessibilityLabel={nom} style={[styles.jour, choisi === cle && styles.choisi]} testID={`jour-${cle}`}>{dedans}</Tap>
            : <View key={cle} accessible accessibilityLabel={nom} style={styles.jour} testID={`jour-${cle}`}>{dedans}</View>;
        })}
      </View>
      {choisi ? (parJour.get(choisi) ?? []).map((l, k, tous) => {
        const m = mesureSeance(l);
        return <ListRow key={l.id} visual={<Sport icon={Sports.iconOf(l.sport)} family={Sports.familyOf(l.sport)} />} title={nomSeance(l)} detail={[Format.time(Training.shown(l)), m.duree].filter(Boolean).join(", ")} value={m.valeur} onPress={() => onOpen(l.id)} last={k === tous.length - 1} testID={`jour-seance-${l.id}`} />;
      }) : null}
    </LocalSheet>
  );
}

const styles = feuille(() => ({
  tete: { flexDirection: "row", alignItems: "center", marginHorizontal: -8 },
  mois: { flex: 1, textAlign: "center" },
  // La grille déborde de la marge : sept cases de 48 points tiennent sur le plus petit téléphone.
  grille: { flexDirection: "row", flexWrap: "wrap", marginHorizontal: -8 },
  nom: { width: `${100 / 7}%`, textAlign: "center" },
  jour: { width: `${100 / 7}%`, height: CASE, alignItems: "center", justifyContent: "center", borderRadius: radius.r1 },
  choisi: { backgroundColor: colors.bg3 },
}));
