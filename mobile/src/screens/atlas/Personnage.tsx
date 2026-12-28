/* The bearer of the Atlas: the cape, the walking aid, the knowledge, an optional name only this person sees. Everything can be changed later, free. */
import { View } from "react-native";
import { useState } from "react";
import { Icon } from "../../components/Icon";
import { Tap } from "../../components/Pressable";
import { Screen } from "../../components/Screen";
import { Atlas, dit, type AtlasAction, type AtlasEvent } from "../../core/atlas";
import type { AtlasVue } from "../../data/atlas";
import { feuille } from "../../theme/mode";
import { colors, layout, radius, spaces } from "../../theme/tokens";
import { Button } from "../../ui/Button";
import { Chip, TextField } from "../../ui/Controls";
import { ListRow, Section } from "../../ui/Rows";
import { Txt } from "../../ui/Txt";
import { dedans, nomDe, useJeu, useRefus } from "./jeu";
import { Lecture } from "./Lecture";
import { Porteur } from "./Porteur";

type Part = { vue: AtlasVue; jouer: (action: AtlasAction) => AtlasEvent[] | null };

/** `height`: the top of the picture, over the whole width; otherwise all of it. */
export function Portrait({ vue: { pack, etat }, height }: { vue: AtlasVue; height?: number }) {
  const { perso, compagnon } = etat;
  return (
    <View style={[styles.portrait, height ? { height, borderRadius: 0 } : { aspectRatio: 3 / 4, maxWidth: 420, width: "100%", alignSelf: "center" }]} accessible accessibilityRole="image" accessibilityLabel={`${dit("perso.portrait", { nom: nomDe(perso.nom), cape: dedans(dit(`cape.${perso.cape}`)) })}${compagnon ? `, ${dit(`objet.${compagnon}`)}` : ""}`} testID="atlas-portrait">
      <View style={{ width: "100%", aspectRatio: 3 / 4 }}><Porteur perso={perso} pack={pack} famille="perso" compagnon={compagnon} width="100%" height="100%" /></View>
    </View>
  );
}
/** `dabord`: at the first opening, only the capes that wait for nothing. */
export function Capes({ vue: { pack, etat }, jouer, dabord = false }: Part & { dabord?: boolean }) {
  return (
    <View style={styles.capes} accessibilityRole="radiogroup" accessibilityLabel={dit("perso.capes")}>
      {Atlas.capes(pack, etat).filter((c) => (dabord ? !c.si : c.ouverte)).map((c) => {
        const on = c.id === etat.perso.cape;
        return (
          <Tap key={c.id} onPress={() => { if (!on) jouer({ v: "equiper", cape: c.id }); }} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={dit(`cape.${c.id}`)} style={styles.cape} testID={`cape-${c.id}`}>
            <View style={[styles.anneau, on && { borderColor: spaces.aventure.accent }]}><View style={[styles.pastille, { backgroundColor: c.couleur }]} /></View>
            <Txt as="secondary" center color={on ? colors.tx : colors.tx2}>{dit(`cape.${c.id}`)}</Txt>
          </Tap>
        );
      })}
    </View>
  );
}
export function Aides({ vue: { etat }, jouer }: Part) {
  return (
    <View style={styles.aides} accessibilityLabel={dit("perso.aides")}>
      {Atlas.AIDES.map((a) => <Chip key={a} label={dit(`aide.${a}`)} selected={etat.perso.aide === a} onPress={() => { if (etat.perso.aide !== a) jouer({ v: "equiper", aide: a }); }} testID={`aide-${a}`} />)}
    </View>
  );
}
function Savoirs({ vue: { etat }, jouer }: Part) {
  const libres = Atlas.rangsLibres(etat);
  return (
    <Section title={dit("perso.savoirs")} first>
      {libres ? <Txt as="secondary" tone="space" testID="atlas-rangs">{dit("perso.rangs", { count: libres })}</Txt> : null}
      {Atlas.SAVOIRS.map((s, i) => {
        const n = etat.savoirs[s] ?? 0, more = n < Atlas.RANG_MAX;
        return (
          <View key={s} style={[styles.savoir, i < Atlas.SAVOIRS.length - 1 && styles.trait]} testID={`savoir-${s}`}>
            <View style={{ flex: 1, gap: 2 }}><Txt as="row" beside={72}>{dit(`savoir.${s}`)}</Txt><Txt as="secondary" beside={72}>{dit(`savoirRang.${s}-${more ? n + 1 : n}`)}</Txt></View>
            <View style={styles.rangs} accessible accessibilityLabel={dit("perso.rang", { n })}>{[1, 2, 3].map((k) => <View key={k} style={[styles.rang, k <= n && styles.rangFait]} />)}</View>
            {libres && more ? <Button kind="secondary" label={dit("perso.placer")} accessibilityLabel={`${dit("perso.placer")}, ${dit(`savoir.${s}`)}`} onPress={() => { jouer({ v: "equiper", savoir: s }); }} style={{ width: "100%" }} testID={`placer-${s}`} /> : null}
          </View>
        );
      })}
    </Section>
  );
}

export function PersonnageScreen() { useRefus(); return <Lecture>{(vue) => <Personnage vue={vue} />}</Lecture>; }
function Personnage({ vue }: { vue: AtlasVue }) {
  const { jouer } = useJeu(), { pack, etat } = vue, [nom, setNom] = useState(etat.perso.nom);
  const cape = pack.capes[etat.perso.cape]!, nomCape = dit(`cape.${etat.perso.cape}`), fermees = Atlas.capes(pack, etat).filter((c) => !c.ouverte);
  const garder = () => { const propre = Atlas.nomPropre(nom); setNom(propre); if (propre !== etat.perso.nom) jouer({ v: "equiper", nom: propre }); };
  return (
    <Screen keyboard>
      <View style={{ gap: layout.section }} testID="atlas-personnage">
        <View style={{ gap: 12 }}><Portrait vue={vue} /><Txt as="screen">{nomDe(etat.perso.nom)}</Txt></View>
        <Savoirs vue={vue} jouer={jouer} />
        <Section title={dit("perso.capes")} first>
          <Txt as="secondary" testID="atlas-cape">{cape.motif ? `${nomCape}. ${dit("perso.motif", { famille: dedans(nomCape) })}` : nomCape}</Txt>
          <Capes vue={vue} jouer={jouer} />
          {fermees.map((c, i) => <ListRow key={c.id} visual={<View style={[styles.fermee, { backgroundColor: c.couleur }]}><Icon name="lock" size={16} color={colors.tx} /></View>} title={dit(`cape.${c.id}`)} detail={dit(`capeAide.${c.id}`)} last={i === fermees.length - 1} testID={`cape-fermee-${c.id}`} />)}
        </Section>
        <Section title={dit("perso.aides")} first><Aides vue={vue} jouer={jouer} /></Section>
        <TextField label={`${dit("perso.nom")}. ${dit("perso.nomAide")}`} value={nom} onChangeText={setNom} onEndEditing={garder} onSubmitEditing={garder} returnKeyType="done" maxLength={Atlas.NOM_MAX} autoCorrect={false} testID="atlas-nom" />
      </View>
    </Screen>
  );
}

const styles = feuille(() => ({
  portrait: { overflow: "hidden", borderRadius: radius.r3, backgroundColor: colors.bg2 },
  capes: { flexDirection: "row", flexWrap: "wrap", rowGap: 12 },
  cape: { width: "25%", alignItems: "center", gap: 4, paddingVertical: 4 },
  anneau: { padding: 3, borderRadius: 28, borderWidth: 3, borderColor: "transparent" },
  pastille: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: colors.line4 },
  fermee: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", opacity: 0.7 },
  aides: { flexDirection: "row", flexWrap: "wrap", columnGap: 8 },
  savoir: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 12, paddingVertical: 12 },
  trait: { borderBottomWidth: 1, borderBottomColor: colors.line },
  rangs: { flexDirection: "row", gap: 5 },
  rang: { width: 12, height: 12, borderRadius: 6, borderWidth: 2, borderColor: colors.tx2 },
  rangFait: { borderColor: spaces.aventure.accent, backgroundColor: spaces.aventure.accent },
}));
