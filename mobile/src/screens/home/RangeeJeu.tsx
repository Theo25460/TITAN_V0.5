/* F25 — the one line of the game on Accueil: the character, the finds or the hamlet (data/jeu.ts chooses). The others stay in Adventure: the
   hamlet beside the map, the two others at the top of the notebook. */
import { useNavigation } from "@react-navigation/native";
import { useEffect } from "react";
import { View } from "react-native";
import { useJeu } from "../../data/jeu";
import { usePersonnage } from "../../data/personnage";
import { useTrouvailles } from "../../data/trouvailles";
import { useVillageOuvert } from "../../data/village";
import { LigneHameau } from "../hameau/Rappels";
import { LigneTrouvailles } from "../trouvailles/Rangee";
import { LignePersonnage } from "./RangeePersonnage";

export function RangeeJeu({ jour }: { jour: string }) {
  const { choix, personnage, trouvailles, hameau } = useJeu(jour), navigation = useNavigation(), village = useVillageOuvert();
  // The village is the game Accueil leads to: the character keeps its place in the Profile.
  if (village) return null;
  if (choix === "personnage" && personnage) return <LignePersonnage vue={personnage} aller={() => navigation.navigate("Profile")} />;
  if (choix === "trouvailles" && trouvailles) return <LigneTrouvailles vue={trouvailles} aller={() => navigation.navigate("Trouvailles")} />;
  return choix === "hameau" && hameau ? <LigneHameau vue={hameau} /> : null;
}

/** The top of the notebook: what is done, no condition. `personnage`: the open Atlas already has a line for the character. Nothing, not even an empty space, while both are closed. */
export function LignesJeu({ personnage, aller }: { personnage: boolean; aller: (ecran: "Profile" | "Trouvailles") => void }) {
  const p = usePersonnage(), trouvailles = useTrouvailles(), lui = personnage ? p : null;
  useEffect(() => { lui?.retenir(); }, [lui]);
  useEffect(() => { trouvailles?.retenir(); }, [trouvailles]);
  return lui || trouvailles ? <View testID="carnet-jeu">{lui ? <LignePersonnage vue={lui} aller={() => aller("Profile")} vecu /> : null}{trouvailles ? <LigneTrouvailles vue={trouvailles} aller={() => aller("Trouvailles")} vecu last /> : null}</View> : null;
}
