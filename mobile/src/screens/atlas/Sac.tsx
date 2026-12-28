/* What the bearer carries: one tool for the trials, one talisman for the map, one companion, and what was found on the way. */
import { useState } from "react";
import { Image, View } from "react-native";
import { Tap } from "../../components/Pressable";
import { Screen } from "../../components/Screen";
import { dit } from "../../core/atlas";
import { ATLAS_IMAGES } from "../../core/atlasImages.generated";
import type { AtlasVue } from "../../data/atlas";
import { feuille } from "../../theme/mode";
import { colors, layout, radius, spaces } from "../../theme/tokens";
import { Button } from "../../ui/Button";
import { ListRow } from "../../ui/Rows";
import { Txt } from "../../ui/Txt";
import { useJeu, useRefus } from "./jeu";
import { Lecture } from "./Lecture";

export function SacScreen() { useRefus(); return <Lecture>{(vue) => <Sac vue={vue} />}</Lecture>; }
const PLACES = [["outil", "outilAide"], ["talisman", "talismanAide"], ["compagnon", ""]] as const;
function Sac({ vue: { pack, etat } }: { vue: AtlasVue }) {
  const { jouer } = useJeu(), [asked, setAsked] = useState(""), siens = etat.objets;
  if (!siens.length) return <Screen><Txt testID="sac-vide">{dit("sac.vide")}</Txt></Screen>;
  const vu = siens.includes(asked) ? asked : etat.talisman || etat.outil || siens[0]!, genre = pack.objets[vu]!.genre, porte = genre !== "trouvaille" && etat[genre] === vu, pris = [etat.outil, etat.talisman, etat.compagnon];
  const places = PLACES.filter(([g]) => siens.some((o) => pack.objets[o]!.genre === g));
  return (
    <Screen>
      <View style={{ gap: layout.section }} testID="atlas-sac">
        <View style={styles.objet} testID="sac-objet">
          <Image source={ATLAS_IMAGES[`objets/${vu}`]} style={styles.image} accessible={false} />
          <Txt as="screen" center>{dit(`objet.${vu}`)}</Txt>
          <Txt center>{dit(`objetAide.${vu}`)}</Txt>
          {genre === "trouvaille" ? null : <Button kind={porte ? "secondary" : "primary"} label={dit(porte ? "sac.poser" : "sac.prendre")} onPress={() => { jouer({ v: "equiper", [genre]: porte ? "" : vu }); }} style={styles.prendre} testID="sac-prendre" />}
        </View>
        <View style={styles.grille}>
          {siens.map((o) => <Tap key={o} onPress={() => setAsked(o)} accessibilityLabel={`${dit(`objet.${o}`)}${pris.includes(o) ? `, ${dit("sac.enMain")}` : ""}`} accessibilityState={{ selected: o === vu }} style={[styles.case, o === vu && { borderColor: spaces.aventure.accent }]} testID={`objet-${o}`}><Image source={ATLAS_IMAGES[`objets/${o}`]} style={styles.petite} accessible={false} />{pris.includes(o) ? <View style={styles.enMain} /> : null}</Tap>)}
        </View>
        {places.length ? <View>{places.map(([g, aide], i) => <ListRow key={g} title={dit(`sac.${g}`)} detail={etat[g] ? dit(`objet.${etat[g]}`) : aide ? dit(`sac.${aide}`) : undefined} last={i === places.length - 1} testID={`place-${g}`} />)}</View> : null}
      </View>
    </Screen>
  );
}
const styles = feuille(() => ({
  objet: { alignItems: "center", gap: 10 },
  image: { width: 220, height: 220 },
  prendre: { alignSelf: "stretch", marginTop: 6 },
  grille: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  case: { width: 76, height: 76, alignItems: "center", justifyContent: "center", borderRadius: radius.r2, borderWidth: 2, borderColor: "transparent", backgroundColor: colors.bg2, overflow: "hidden" },
  petite: { width: 62, height: 62 },
  enMain: { position: "absolute", top: 7, right: 7, width: 10, height: 10, borderRadius: 5, backgroundColor: spaces.aventure.accent },
}));
