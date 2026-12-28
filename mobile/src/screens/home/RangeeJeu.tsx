/* F25 — the one line of the game on Accueil: the character, the finds or the hamlet (data/jeu.ts chooses). The others stay in Adventure: the
   hamlet beside the map, the two others at the top of the notebook. */
import { useEffect } from "react";
import { View } from "react-native";
import { useJeu } from "../../data/jeu";
import { usePersonnage } from "../../data/personnage";
import { useTrouvailles } from "../../data/trouvailles";
import { LigneHameau } from "../hameau/Rappels";
import { LigneTrouvailles } from "../trouvailles/Rangee";
import { LignePersonnage } from "./RangeePersonnage";

export function RangeeJeu({ jour }: { jour: string }) {
  const { choix, personnage, trouvailles, hameau } = useJeu(jour);
  if (choix === "personnage" && personnage) return <LignePersonnage vue={personnage} />;
  if (choix === "trouvailles" && trouvailles) return <LigneTrouvailles vue={trouvailles} />;
  return choix === "hameau" && hameau ? <LigneHameau vue={hameau} /> : null;
}

/** The top of the notebook. `personnage`: the open Atlas already has a line for the character. Nothing, not even an empty space, while both are closed. */
export function LignesJeu({ personnage }: { personnage: boolean }) {
  const p = usePersonnage(), trouvailles = useTrouvailles(), lui = personnage ? p : null;
  useEffect(() => { lui?.retenir(); }, [lui]);
  useEffect(() => { trouvailles?.retenir(); }, [trouvailles]);
  return lui || trouvailles ? <View testID="carnet-jeu">{lui ? <LignePersonnage vue={lui} /> : null}{trouvailles ? <LigneTrouvailles vue={trouvailles} last /> : null}</View> : null;
}
