/* N2 : un modèle. Ce qu'il y a dedans, puis ce qu'on peut en faire. « Commencer » ouvre la séance avec ses cibles. */
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { randomUUID } from "expo-crypto";
import { useEffect } from "react";
import { View } from "react-native";
import { Screen } from "../../components/Screen";
import { Modeles, Structure } from "../../core";
import type { Modele } from "../../core/structureTypes";
import { garderModele, retirerModele, useChangerModeles, useModeles, useStructure } from "../../data/modeles";
import { t, useLocale } from "../../i18n";
import { nomLibre, TITRE_COPIE } from "../../lib/edition";
import { sportModele, TRANSITION } from "../../lib/structure";
import type { RootParams } from "../../navigation/types";
import { Button } from "../../ui/Button";
import { useMessage } from "../../ui/Message";
import { Lac } from "../../ui/Lac";
import { Empty, ListRow } from "../../ui/Rows";
import { Skeleton } from "../../ui/Skeleton";
import { Txt } from "../../ui/Txt";
import { Signe } from "../planning/Commun";
import { Lecture } from "./Lecture";

/** Ce que le planning en retient : son premier sport, son nom, et la durée ou la distance qu'il sait écrire. */
export function aPrevoir({ title, structure }: Modele) {
  const min = Math.round(Structure.compter(structure).min), km = structure.parts.length === 1 ? structure.parts[0]!.plan?.km : undefined;
  return { sport: structure.parts.find((p) => p.sport !== TRANSITION)!.sport, note: title, minutes: min >= 5 && min <= 600 ? min : null, km: km ?? null };
}

export function ModeleScreen({ navigation, route }: NativeStackScreenProps<RootParams, "Modele">) {
  useLocale();
  const ouvert = useStructure(), lib = useModeles(), changer = useChangerModeles(), say = useMessage();
  const m = lib?.templates.find((x) => x.id === route.params.id) ?? null, titre = m?.title ?? "";
  useEffect(() => { navigation.setOptions({ title: titre }); }, [navigation, titre]);
  if (!ouvert || !m) return <Screen>{ouvert && !lib ? <Skeleton /> : <Empty image={<Lac />} sentence={t("modeles.introuvable")} />}</Screen>;
  const dire = (non: string) => { if (non) say({ text: non }); };
  const dupliquer = async () => {
    const id = randomUUID(), titre = nomLibre(lib!.templates.map((x) => x.title), t("modeles.copie", { nom: m.title.slice(0, TITRE_COPIE).trim() })), non = await changer(garderModele(titre, m.structure, id));
    if (non) dire(non); else navigation.replace("Modele", { id });
  };
  const supprimer = async () => {
    const non = await changer(retirerModele(m.id));
    if (non) return dire(non);
    navigation.goBack();
    say({ text: t("modeles.supprime"), action: { label: t("routines.annuler"), onPress: () => { void changer(garderModele(m.title, m.structure, m.id), { retour: true }).then(dire); } } });
  };
  return (
    <Screen footer={<Button session icon="play" label={t("modeles.commencer")} onPress={() => navigation.navigate("SessionForm", { sport: sportModele(m.structure), modele: m.id })} testID="modele-commencer" />}>
      <View style={{ gap: 24 }}>
        {Modeles.enAttente(lib!, m.id) ? <Txt as="secondary" testID="modele-attente">{t("modeles.attente")}</Txt> : null}
        <Lecture structure={m.structure} />
        <View>
          <ListRow visual={<Signe icone="edit" />} title={t("modeles.modifier")} chevron={false} onPress={() => navigation.navigate("ModeleEdit", { id: m.id })} testID="modele-modifier" />
          <ListRow visual={<Signe icone="calendar" />} title={t("modeles.prevoir")} chevron={false} onPress={() => navigation.navigate("Plan", { ouvrir: "demain", modele: aPrevoir(m) })} testID="modele-prevoir" />
          <ListRow visual={<Signe icone="copy" />} title={t("modeles.dupliquer")} chevron={false} onPress={() => void dupliquer()} testID="modele-dupliquer" />
          <ListRow visual={<Signe icone="trash" />} title={t("modeles.supprimer")} danger chevron={false} last onPress={() => void supprimer()} testID="modele-supprimer" />
        </View>
      </View>
    </Screen>
  );
}
