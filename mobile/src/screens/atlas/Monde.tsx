/* The five sheets of the Atlas: the one that is open, and those still in the night. */
import { useNavigation } from "@react-navigation/native";
import { Image, StyleSheet, View } from "react-native";
import { Tap } from "../../components/Pressable";
import { Screen } from "../../components/Screen";
import { Atlas, dit } from "../../core/atlas";
import { ATLAS_IMAGES } from "../../core/atlasImages.generated";
import type { AtlasVue } from "../../data/atlas";
import { colors } from "../../theme/tokens";
import { Txt } from "../../ui/Txt";
import { useRefus } from "./jeu";
import { Lecture } from "./Lecture";

const MONDES = ["aube", "marees", "obsidienne", "aurores", "cime"];
export function MondeScreen() { useRefus(); return <Lecture>{(vue) => <Monde vue={vue} />}</Lecture>; }
function Monde({ vue: { pack, etat } }: { vue: AtlasVue }) {
  const navigation = useNavigation(), finie = Atlas.vrai(pack, etat, `balise.${pack.porte}`), etatDe = `${dit(finie ? "monde.finie" : "monde.ouverte")}, ${dit("monde.balises", { count: Atlas.balises(pack, etat) })}`;
  return (
    <Screen>
      <View style={{ gap: 28 }} testID="atlas-les-mondes">
        {MONDES.map((id) => {
          const ouverte = id === pack.id, nom = dit(`feuille.${id}`), dedans = (
            <>
              <View style={styles.cadre}><Image source={ATLAS_IMAGES[`monde/${id}`]} style={[styles.image, !ouverte && styles.nuit]} resizeMode="contain" accessible={false} /></View>
              <Txt as="section" center color={ouverte ? undefined : colors.tx2}>{nom}</Txt><Txt as="secondary" center>{ouverte ? etatDe : dit("monde.nuit")}</Txt>
            </>
          );
          return ouverte ? <Tap key={id} onPress={() => navigation.navigate("Tabs", { screen: "Adventure" })} accessibilityLabel={`${dit("monde.aller")} : ${nom}. ${etatDe}`} style={styles.region} testID={`region-${id}`}>{dedans}</Tap>
            : <View key={id} style={styles.region} accessible accessibilityLabel={`${nom}. ${dit("monde.nuit")}`} testID={`region-${id}`}>{dedans}</View>;
        })}
        <Txt as="legend" center>{dit("sources")}</Txt>
      </View>
    </Screen>
  );
}
const styles = StyleSheet.create({ region: { alignItems: "center", gap: 2 }, cadre: { width: "100%", maxWidth: 420, aspectRatio: 640 / 486, marginBottom: -8 }, image: { width: "100%", height: "100%" }, nuit: { opacity: 0.72 } });
