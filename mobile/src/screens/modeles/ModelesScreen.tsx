/* N2 : Mes modèles. Toucher un modèle le montre ; en créer un commence par son sport. */
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useEffect, useState } from "react";
import { View } from "react-native";
import { Screen } from "../../components/Screen";
import { useOwner } from "../../data/auth";
import { Modeles } from "../../core";
import { envoyerModeles, listePleine, useModeles, useStructure } from "../../data/modeles";
import { t, useLocale } from "../../i18n";
import { shortSport } from "../../lib/repeat";
import { detailModele, sportModele } from "../../lib/structure";
import type { RootParams } from "../../navigation/types";
import { Button } from "../../ui/Button";
import { useMessage } from "../../ui/Message";
import { Lac } from "../../ui/Lac";
import { Empty, ListRow } from "../../ui/Rows";
import { Skeleton } from "../../ui/Skeleton";
import { TousSports, VisuelSport } from "../planning/Commun";

export function ModelesScreen({ navigation }: NativeStackScreenProps<RootParams, "Modeles">) {
  useLocale();
  const ouvert = useStructure(), owner = useOwner(), lib = useModeles(), say = useMessage();
  const [choix, setChoix] = useState(false);
  // Ce qu'un autre appareil a gardé arrive à l'ouverture.
  useEffect(() => { if (ouvert) void envoyerModeles(owner, { lire: true }).catch(() => {}); }, [ouvert, owner]);
  if (!ouvert) return <Screen><Empty image={<Lac />} sentence={t("modeles.introuvable")} /></Screen>;
  const n = lib?.templates.length ?? 0;
  const creer = () => { const non = listePleine(lib); if (non) say({ text: non }); else setChoix(true); };
  return (
    <Screen footer={lib ? <Button kind="secondary" icon="plus" label={t("modeles.creer")} onPress={creer} testID="modele-creer" /> : undefined}>
      {!lib ? <Skeleton /> : !n ? <View testID="modeles-vide"><Empty sentence={t("modeles.vide")} /></View> : (
        <View testID="modeles-liste">
          {lib.templates.map((m, i) => (
            <ListRow key={m.id} visual={<VisuelSport sport={sportModele(m.structure)} />} title={m.title} detail={detailModele(m.structure, shortSport)} note={Modeles.enAttente(lib, m.id) ? t("modeles.attente") : undefined} last={i === n - 1}
              onPress={() => navigation.navigate("Modele", { id: m.id })} testID={`modele-${m.id}`} />
          ))}
        </View>
      )}
      <TousSports visible={choix} onClose={() => setChoix(false)} onChoisir={(sport) => navigation.navigate("ModeleEdit", { sport })} />
    </Screen>
  );
}
