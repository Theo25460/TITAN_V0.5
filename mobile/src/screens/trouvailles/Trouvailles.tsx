/* F25 — the page of the finds: the companion, what to look for next, and the notebook with its eight pages. The same screen as
   js/app/trouvailles.js on the website. Rules: core/web/trouvailles.js and compagnon.js. It works without network, without the Atlas, and still. */
import { useNavigation } from "@react-navigation/native";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import { AttenteJournal } from "../../components/AttenteJournal";
import { Icon } from "../../components/Icon";
import { Tap } from "../../components/Pressable";
import { Screen } from "../../components/Screen";
import { Trouvailles, type CompagnonGeste, type Milieu } from "../../core/trouvailles";
import { useServerFlag } from "../../data/flags";
import { useLogs } from "../../data/hooks";
import { useTaniere } from "../../data/village";
import { TROUVAILLES_FLAG, useTrouvailles, useTrouvaillesDuRenard, type Decor, type EtatTrouvailles, type VueTrouvailles } from "../../data/trouvailles";
import { t } from "../../i18n";
import { ditTrouvaille as dit } from "../../i18n/trouvailles";
import { useSpace } from "../../theme/space";
import { colors, fonts, layout, radius } from "../../theme/tokens";
import { Button } from "../../ui/Button";
import { ListRow, Section } from "../../ui/Rows";
import { InsetContext, LARGE, Txt } from "../../ui/Txt";
import { AdventureSheet } from "../adventure/sheets";
import { cheminsDe, compter, nomDe, pageDe, phraseDe, rangement, sportsDe, suiteDe } from "./dire";
import { MiniPaysage, Objet, Scene, Vignette } from "./Images";

export function TrouvaillesScreen() {
  const jeu = useTrouvailles(), renard = useTrouvaillesDuRenard(), vue = renard ?? jeu, navigation = useNavigation(), drapeau = useServerFlag(TROUVAILLES_FLAG), taniere = useTaniere(), ouvert = drapeau || taniere, { width } = useWindowDimensions();
  useLayoutEffect(() => { if (taniere) navigation.setOptions({ title: t("trouvailles.taniere.titre") }); }, [navigation, taniere]);
  // A link of the website may lead here while the flag is closed: the map is the way in.
  useEffect(() => { if (!ouvert) navigation.navigate("Tabs", { screen: "Adventure" }); }, [navigation, ouvert]);
  return <Screen>{!vue ? null : vue.attente ? <View style={styles.page} testID="trouvailles"><View style={[styles.large, styles.place, { width: Math.min(width, 560) }]} testID="compagnon-place"><Icon name="heart" size={40} color={colors.tx3} /></View><AttenteJournal raison={vue.attente} suite={t(vue.taniere ? "trouvailles.taniere.attente" : "trouvailles.attente")} /></View> : <Page vue={vue} />}</Screen>;
}

/** The page to open: the one of something new, else the most practised one that is not complete, else the one of the next find, else the first. */
function premierePage({ carnet }: EtatTrouvailles, neuves: string[]): Milieu {
  const [suite] = Trouvailles.aChercher(carnet), page = (ids: string[]) => carnet.pages.find((p) => p.trouvailles.some((x) => ids.includes(x.id)));
  return (page(neuves) ?? carnet.pages.filter((p) => !p.complete && p.journees).sort((a, b) => b.journees! - a.journees!)[0] ?? page(suite ? [suite.id] : []) ?? carnet.pages[0]!).id;
}

function Page({ vue }: { vue: VueTrouvailles }) {
  const { etat, retenir } = vue, { carnet } = etat, { logs } = useLogs();
  // What this visit shows as new stays new until the screen closes, even once it is noted as seen.
  const [neuves, noter] = useState(vue.neuves), arrivent = vue.neuves.filter((id) => !neuves.includes(id));
  if (arrivent.length) noter([...neuves, ...arrivent]);
  const [page, ouvrir] = useState(() => premierePage(etat, vue.neuves)), [geste, faire] = useState<CompagnonGeste | null>(vue.taniere && vue.neuves.length ? "porte" : null), [voir, montrer] = useState<string | null>(null), [choix, choisir] = useState(false);
  useEffect(() => { retenir({ vu: true }); }, [retenir]);
  const { compagnon: c } = etat, dite = phraseDe(c, geste), suite = suiteDe(c), aChercher = Trouvailles.aChercher(carnet), { width } = useWindowDimensions(), large = [styles.large, { width: Math.min(width, 560) }];
  const image = <Scene c={c} decor={etat.decor} geste={geste} />;
  return (
    <View style={styles.page} testID="trouvailles">
      <View style={{ gap: 16 }}>
        {c.age && c.poses.length > 1
          ? <Tap style={large} onPress={() => faire(c.poses[(c.poses.indexOf(geste ?? c.geste) + 1) % c.poses.length]!)} accessibilityLabel={dite} accessibilityHint={t("trouvailles.compagnon.toucher")} testID={`compagnon-${c.qui}-${geste ?? c.geste}`}>{image}</Tap>
          : <View style={large} accessible accessibilityRole="image" accessibilityLabel={dite} testID={`compagnon-${c.age ? c.qui : "attend"}`}>{image}</View>}
        <View style={{ gap: 4 }}>
          <View accessibilityLiveRegion="polite"><Txt as="row" testID="compagnon-phrase">{dite}</Txt></View>
          {suite ? <Txt as="secondary" testID="compagnon-reste">{suite}</Txt> : null}
        </View>
        {!vue.taniere && (c.venus.length || Trouvailles.decors(carnet).length > 1) ? <Button kind="secondary" label={t("trouvailles.compagnon.choisir")} onPress={() => choisir(true)} testID="compagnon-choisir" /> : null}
      </View>
      {!carnet.entier ? <Txt as="secondary" testID="trouvailles-incomplet">{t("trouvailles.incomplet")}</Txt> : carnet.total >= carnet.sur ? <Txt testID="trouvailles-toutes">{t("trouvailles.toutes")}</Txt> : (
        <Section title={t("trouvailles.chercher.titre", { count: aChercher.length })} first>
          <View>{aChercher.map((x, i) => <ListRow key={x.id} visual={<Vignette id={x.id} ombre />} visualWidth={56} title={nomDe(x.id)} detail={x.milieu ? dit("ici", { count: x.dans!, sports: sportsDe(x.milieu, logs) }) : cheminsDe(carnet, x.id, logs)[0]} chevron={false} last={i === aChercher.length - 1} onPress={() => montrer(x.id)} testID={`chercher-${x.id}`} />)}</View>
        </Section>
      )}
      <Livre taniere={vue.taniere} etat={etat} page={page} neuves={neuves} onPage={ouvrir} onVoir={montrer} onMettre={(decor) => vue.choisir({ decor })} />
      {voir ? <DePres id={voir} etat={etat} onClose={() => montrer(null)} /> : null}
      {choix ? <Choisir vue={vue} onClose={() => choisir(false)} onChange={() => faire(null)} /> : null}
    </View>
  );
}

/** The notebook: eight pages under the same tabs as the views of a screen, then the finds on the ground itself. */
function Livre({ taniere, etat: { carnet, decor }, page, neuves, onPage, onVoir, onMettre }: { taniere: boolean; etat: EtatTrouvailles; page: Milieu; neuves: string[]; onPage: (id: Milieu) => void; onVoir: (id: string) => void; onMettre: (d: Decor) => void }) {
  const p = pageDe(carnet, page), { width, fontScale } = useWindowDimensions(), bande = useRef<ScrollView>(null), places = useRef<Record<string, { x: number; width: number }>>({}), { accent } = useSpace();
  const colonnes = Math.max(fontScale > LARGE && width < 340 ? 1 : 2, Math.floor((width - 2 * layout.margin) / 160));
  const viser = (id: string) => { const la = places.current[id]; if (la) bande.current?.scrollTo({ x: Math.max(0, la.x - (width - la.width) / 2), animated: false }); };
  useEffect(() => { viser(page); });
  return (
    <View style={styles.livre} testID="carnet-trouvailles">
      <ScrollView ref={bande} horizontal showsHorizontalScrollIndicator={false} style={styles.bande} contentContainerStyle={styles.onglets} accessibilityRole="tablist" accessibilityLabel={t("trouvailles.pages")}>
        {carnet.pages.map((x) => {
          const la = x === p, neuve = !la && x.trouvailles.some((y) => neuves.includes(y.id)), nom = dit(`milieu.${x.id}`);
          return (
            <View key={x.id} onLayout={({ nativeEvent: { layout: l } }) => { places.current[x.id] = l; if (la) viser(x.id); }}>
              <Tap onPress={() => onPage(x.id)} style={[styles.onglet, la && styles.ouvert]} accessibilityRole="tab" accessibilityState={{ selected: la }} accessibilityLabel={[nom, x.complete ? compter(x) : "", neuve ? t("trouvailles.nouvelle") : ""].filter(Boolean).join(", ")} testID={`page-${x.id}`}>
                <Txt as="label" color={la ? colors.tx : colors.tx2} style={la ? undefined : styles.calme}>{nom}</Txt>
                {x.complete ? <Icon name="check" size={16} color={accent} /> : null}
                {neuve ? <View style={styles.point} testID={`page-${x.id}-neuve`} /> : null}
              </Tap>
            </View>
          );
        })}
      </ScrollView>
        <View style={styles.feuillet} testID={`feuillet-${p.id}`}>
          <View style={styles.comptes}><Txt as="secondary" testID="feuillet-compte">{compter(p)}</Txt><Txt as="secondary" testID="carnet-compte">{`${t("trouvailles.titre")} : ${dit("compte", { n: carnet.total, sur: carnet.sur })}`}</Txt></View>
          <View style={styles.grille}>
            {p.trouvailles.map(({ id, eue }) => {
              const neuve = neuves.includes(id), nom = nomDe(id);
              return (
                <Tap key={id} onPress={() => onVoir(id)} style={[styles.case, { width: `${100 / colonnes}%` }]} accessibilityLabel={!eue ? t("trouvailles.ombre", { nom }) : neuve ? `${nom}, ${t("trouvailles.nouvelle")}` : nom} testID={`trouvaille-${id}`}>
                  <View style={styles.image}><Objet id={id} ombre={!eue} testID={`image-${id}${eue ? "" : "-ombre"}`} /></View>
                  <InsetContext.Provider value={width - 2 * layout.margin - (width - 2 * layout.margin) / colonnes + 8}><Txt as={eue ? "label" : "secondary"} center>{nom}</Txt></InsetContext.Provider>
                  {neuve ? <View style={[styles.point, styles.neuve]} testID={`trouvaille-${id}-neuve`} /> : null}
                </Tap>
              );
            })}
          </View>
          {p.complete ? <View style={styles.fin}><Txt as="row" testID="feuillet-complet">{t("trouvailles.complete")}</Txt>{decor === p.id ? null : <Button kind="secondary" label={t(taniere ? "trouvailles.taniere.mettre" : "trouvailles.mettre")} onPress={() => onMettre(p.id)} testID="feuillet-mettre" />}</View> : null}
        </View>
    </View>
  );
}

/** One find, close up: what is true about it; or its shadow and every way that leads to it. */
function DePres({ id, etat: { carnet }, onClose }: { id: string; etat: EtatTrouvailles; onClose: () => void }) {
  const { logs } = useLogs(), eue = carnet.pages.some((p) => p.trouvailles.some((x) => x.id === id && x.eue)), dites = eue ? [dit(`${id}.mot`)] : carnet.entier ? cheminsDe(carnet, id, logs) : [t("trouvailles.incomplet")];
  return (
    <AdventureSheet visible title={nomDe(id)} onClose={onClose}>
      <View style={{ gap: 12 }} testID={`vue-${id}`}>
        <View style={{ alignItems: "center" }}><View style={styles.pres}><Objet id={id} ombre={!eue} /></View></View>
        {dites.map((x) => <Txt key={x} testID="vue-phrase">{x}</Txt>)}
        <Txt as="secondary">{rangement(carnet, id)}</Txt>
      </View>
    </AdventureSheet>
  );
}

/** Who goes along, and in front of which landscape. */
function Choisir({ vue: { etat: { carnet, compagnon: c, decor }, choisir }, onClose, onChange }: { vue: VueTrouvailles; onClose: () => void; onChange: () => void }) {
  const prendre = (quoi: Parameters<typeof choisir>[0]) => { choisir(quoi); onChange(); };
  return (
    <AdventureSheet visible title={t("trouvailles.compagnon.choisir")} onClose={onClose}>
      <View style={{ gap: 20 }}>
        <Groupe titre={t("trouvailles.compagnon.quiAccompagne")}>{(["renard", ...c.venus] as const).map((x) => <Case key={x} nom={dit(`une.${x}`)} choisie={x === c.qui} onPress={() => prendre({ qui: x })} testID={`qui-${x}`}><Scene c={{ ...c, qui: x }} decor={decor} geste="assis" /></Case>)}</Groupe>
        {c.prochain ? <Txt as="secondary">{dit("compagnon.rencontre", { count: c.prochain.reste, qui: dit(`une.${c.prochain.id}`) })}</Txt> : null}
        <Groupe titre={t("trouvailles.compagnon.paysage")}>{Trouvailles.decors(carnet).map((x) => <Case key={x} nom={dit(x === "aube" ? "decor.aube" : `milieu.${x}`)} choisie={x === decor} onPress={() => prendre({ decor: x })} testID={`decor-${x}`}><MiniPaysage decor={x} /></Case>)}</Groupe>
        {carnet.pages.every((p) => p.complete) ? null : <Txt as="secondary">{t("trouvailles.compagnon.paysageAide")}</Txt>}
        <Txt as="legend">{t("trouvailles.compagnon.appareil")}</Txt>
      </View>
    </AdventureSheet>
  );
}
const Groupe = ({ titre, children }: { titre: string; children: React.ReactNode }) => <View style={{ gap: 8 }}><Txt as="row">{titre}</Txt><View style={styles.choix} accessibilityRole="radiogroup" accessibilityLabel={titre}>{children}</View></View>;
function Case({ nom, choisie, onPress, testID, children }: { nom: string; choisie: boolean; onPress: () => void; testID: string; children: React.ReactNode }) {
  const { accent } = useSpace();
  return <Tap onPress={onPress} style={[styles.option, choisie && { borderColor: accent }]} accessibilityRole="radio" accessibilityState={{ checked: choisie }} accessibilityLabel={nom} testID={testID}><View style={styles.mini}>{children}</View><Txt as="label" center>{nom}</Txt></Tap>;
}

const styles = StyleSheet.create({
  page: { gap: layout.section },
  large: { alignSelf: "center" },
  place: { aspectRatio: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.bg2 },
  livre: { gap: 16 },
  bande: { marginHorizontal: -layout.margin, borderBottomWidth: 1, borderBottomColor: colors.line2 },
  onglets: { gap: 20, paddingHorizontal: layout.margin },
  onglet: { minHeight: layout.targetAndroid, minWidth: layout.targetAndroid, flexDirection: "row", gap: 4, alignItems: "center", justifyContent: "center", borderBottomWidth: 2, borderBottomColor: "transparent" },
  ouvert: { borderBottomColor: colors.cy },
  calme: { fontFamily: fonts.textMedium },
  point: { position: "absolute", top: 8, right: -8, width: 8, height: 8, borderRadius: 4, backgroundColor: colors.cy },
  neuve: { top: 12, right: 16, width: 10, height: 10, borderRadius: 5 },
  feuillet: { gap: 12 },
  comptes: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", columnGap: 16 },
  grille: { flexDirection: "row", flexWrap: "wrap" },
  case: { padding: 8, gap: 4, alignItems: "center", borderRadius: radius.r3 },
  image: { width: "100%", maxWidth: 160, aspectRatio: 1 },
  fin: { gap: 12, paddingTop: 16, borderTopWidth: 1, borderTopColor: colors.line2 },
  pres: { width: "100%", maxWidth: 260, aspectRatio: 1 },
  choix: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  option: { width: 104, gap: 4, padding: 4, paddingBottom: 8, borderWidth: 2, borderColor: "transparent", borderRadius: radius.r3, backgroundColor: colors.bg2 },
  mini: { overflow: "hidden", borderRadius: radius.r2 },
});
