/* N2 : ce qu'il y a dans un modèle, à lire. Un sport seul n'a pas de titre : celui de la page suffit. */
import { View } from "react-native";
import type { Bloc, Structuree } from "../../core/structureTypes";
import { nomExercice } from "../../lib/bibliotheque";
import { direBloc, direMesures, direRepos, nomPartie, TRANSITION } from "../../lib/structure";
import { ListRow } from "../../ui/Rows";
import { Txt } from "../../ui/Txt";
import { Signe, VisuelSport } from "../planning/Commun";

/** Le signe et le nom d'une partie : le même titre dans la saisie, l'éditeur et la page d'une séance. */
export const TitrePartie = ({ sport, testID }: { sport: string; testID?: string }) => (
  <>
    {sport === TRANSITION ? <Signe icone="timer" /> : <VisuelSport sport={sport} />}
    <Txt as="section" accessibilityRole="header" style={{ flex: 1 }} testID={testID}>{nomPartie(sport)}</Txt>
  </>
);
export const LigneTitre = { flexDirection: "row", alignItems: "center", gap: 8 } as const;

const Ligne = ({ b, last, testID }: { b: Bloc; last: boolean; testID: string }) => (b.kind === "effort"
  ? <ListRow title={direBloc(b)} detail={direRepos(b.rest) || undefined} last={last} testID={testID} />
  : <ListRow title={[nomExercice(b.name), b.variant].filter(Boolean).join(", ")} detail={[direBloc(b), direRepos(b.rest)].filter(Boolean).join(", ")} last={last} testID={testID} />);

export function Lecture({ structure }: { structure: Structuree }) {
  const seule = structure.parts.length === 1;
  return (
    <View style={{ gap: 24 }} testID="modele-lecture">
      {structure.parts.map((p, k) => (
        <View key={k} style={{ gap: 4 }}>
          {seule ? null : <View style={LigneTitre}><TitrePartie sport={p.sport} testID={`modele-partie-${k}`} /></View>}
          {p.plan ? <Txt testID={`modele-plan-${k}`}>{direMesures(p.plan)}</Txt> : null}
          {p.blocks?.map((b, j, tous) => <Ligne key={j} b={b} last={j === tous.length - 1} testID={`modele-bloc-${k}-${j}`} />)}
        </View>
      ))}
    </View>
  );
}
