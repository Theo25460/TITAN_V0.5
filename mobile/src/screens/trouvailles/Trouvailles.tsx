/* F25 — the page of the finds: the companion, what to look for next, and the paper notebook with its eight pages. The same screen as
   js/app/trouvailles.js on the website. Rules: core/web/trouvailles.js and compagnon.js. It works without network, without the Atlas, and still. */
import { useNavigation } from "@react-navigation/native";
import { useEffect, useRef, useState } from "react";
import { ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import { AttenteJournal } from "../../components/AttenteJournal";
import { Icon } from "../../components/Icon";
import { Tap } from "../../components/Pressable";
import { Screen } from "../../components/Screen";
import { Trouvailles, type CompagnonGeste, type Milieu } from "../../core/trouvailles";
import { useServerFlag } from "../../data/flags";
import { useLogs } from "../../data/hooks";
import { TROUVAILLES_FLAG, useTrouvailles, type Decor, type EtatTrouvailles, type VueTrouvailles } from "../../data/trouvailles";
import { t } from "../../i18n";
import { ditTrouvaille as dit } from "../../i18n/trouvailles";
import { useSpace } from "../../theme/space";
import { colors, layout, radius } from "../../theme/tokens";
import { Button, FillContext } from "../../ui/Button";
import { ListRow, Section } from "../../ui/Rows";
import { InkContext, InsetContext, LARGE, Txt } from "../../ui/Txt";
import { AdventureSheet } from "../adventure/sheets";
import { cheminsDe, compter, nomDe, pageDe, phraseDe, rangement, sportsDe, suiteDe } from "./dire";
import { MiniPaysage, Objet, Scene, Vignette } from "./Images";

export function TrouvaillesScreen() {
  const vue = useTrouvailles(), navigation = useNavigation(), ouvert = useServerFlag(TROUVAILLES_FLAG), { width } = useWindowDimensions();
  // A link of the website may lead here while the flag is closed: the map is the way in.
  useEffect(() => { if (!ouvert) navigation.navigate("Tabs", { screen: "Adventure" }); }, [navigation, ouvert]);
  return <Screen>{!vue ? null : vue.attente ? <View style={styles.page} testID="trouvailles"><View style={[styles.large, styles.place, { width: Math.min(width, 560) }]} testID="compagnon-place"><Icon name="heart" size={40} color={colors.tx3} /></View><AttenteJournal raison={vue.attente} suite={t("trouvailles.attente")} /></View> : <Page vue={vue} />}</Screen>;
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
  const [page, ouvrir] = useState(() => premierePage(etat, vue.neuves)), [geste, faire] = useState<CompagnonGeste | null>(null), [voir, montrer] = useState<string | null>(null), [choix, choisir] = useState(false);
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
        {c.venus.length || Trouvailles.decors(carnet).length > 1 ? <Button kind="secondary" label={t("trouvailles.compagnon.choisir")} onPress={() => choisir(true)} testID="compagnon-choisir" /> : null}
      </View>
      {!carnet.entier ? <Txt as="secondary" testID="trouvailles-incomplet">{t("trouvailles.incomplet")}</Txt> : carnet.total >= carnet.sur ? <Txt testID="trouvailles-toutes">{t("trouvailles.toutes")}</Txt> : (
        <Section title={t("trouvailles.chercher.titre")} first>
          <Txt as="secondary">{t("trouvailles.regle")}</Txt>
          <View>{aChercher.map((x, i) => <ListRow key={x.id} visual={<Vignette id={x.id} ombre />} visualWidth={56} title={nomDe(x.id)} detail={x.milieu ? dit("ici", { count: x.dans!, sports: sportsDe(x.milieu, logs) }) : cheminsDe(carnet, x.id, logs)[0]} chevron={false} last={i === aChercher.length - 1} onPress={() => montrer(x.id)} testID={`chercher-${x.id}`} />)}</View>
        </Section>
      )}
      <Livre etat={etat} page={page} neuves={neuves} onPage={ouvrir} onVoir={montrer} onMettre={(decor) => vue.choisir({ decor })} />
      {voir ? <DePres id={voir} etat={etat} onClose={() => montrer(null)} /> : null}
      {choix ? <Choisir vue={vue} onClose={() => choisir(false)} onChange={() => faire(null)} /> : null}
    </View>
  );
}

/** The notebook: eight tabs, and a sheet of paper from one edge of the phone to the other. */
function Livre({ etat: { carnet, decor }, page, neuves, onPage, onVoir, onMettre }: { etat: EtatTrouvailles; page: Milieu; neuves: string[]; onPage: (id: Milieu) => void; onVoir: (id: string) => void; onMettre: (d: Decor) => void }) {
  const p = pageDe(carnet, page), { width, fontScale } = useWindowDimensions(), bande = useRef<ScrollView>(null), places = useRef<Record<string, { x: number; width: number }>>({});
  const colonnes = Math.max(fontScale > LARGE && width < 340 ? 1 : 2, Math.floor((width - 2 * layout.margin) / 160));
  const viser = (id: string) => { const la = places.current[id]; if (la) bande.current?.scrollTo({ x: Math.max(0, la.x - (width - la.width) / 2), animated: false }); };
  useEffect(() => { viser(page); });
  return (
    <View style={styles.livre} testID="carnet-trouvailles">
      <ScrollView ref={bande} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.onglets} accessibilityRole="tablist" accessibilityLabel={t("trouvailles.pages")}>
        {carnet.pages.map((x) => {
          const la = x === p, neuve = !la && x.trouvailles.some((y) => neuves.includes(y.id)), nom = dit(`milieu.${x.id}`);
          return (
            <View key={x.id} onLayout={({ nativeEvent: { layout: l } }) => { places.current[x.id] = l; if (la) viser(x.id); }}>
              <Tap onPress={() => onPage(x.id)} style={[styles.onglet, x.complete && styles.finie, la && styles.ouvert]} accessibilityRole="tab" accessibilityState={{ selected: la }} accessibilityLabel={[nom, x.complete ? compter(x) : "", neuve ? t("trouvailles.nouvelle") : ""].filter(Boolean).join(", ")} testID={`page-${x.id}`}>
                <Txt as="label" color={la ? colors.surPapier : colors.tx2}>{nom}</Txt>
                {neuve ? <View style={styles.point} testID={`page-${x.id}-neuve`} /> : null}
              </Tap>
            </View>
          );
        })}
      </ScrollView>
      <InkContext.Provider value={colors.surPapier}><FillContext.Provider value={colors.surPapier}>
        <View style={styles.papier} testID={`feuillet-${p.id}`}>
          <Txt as="secondary" color={colors.surPapier2} testID="feuillet-compte">{compter(p)}</Txt>
          <View style={styles.grille}>
            {p.trouvailles.map(({ id, eue }) => {
              const neuve = neuves.includes(id), nom = nomDe(id);
              return (
                <Tap key={id} onPress={() => onVoir(id)} style={[styles.case, { width: `${100 / colonnes}%` }]} accessibilityLabel={!eue ? t("trouvailles.ombre", { nom }) : neuve ? `${nom}, ${t("trouvailles.nouvelle")}` : nom} testID={`trouvaille-${id}`}>
                  <View style={styles.image}><Objet id={id} ombre={!eue} testID={`image-${id}${eue ? "" : "-ombre"}`} /></View>
                  <InsetContext.Provider value={width - 2 * layout.margin - (width - 2 * layout.margin) / colonnes + 8}><Txt as={eue ? "label" : "secondary"} color={eue ? colors.surPapier : colors.surPapier2} center>{nom}</Txt></InsetContext.Provider>
                  {neuve ? <View style={[styles.point, styles.neuve]} testID={`trouvaille-${id}-neuve`} /> : null}
                </Tap>
              );
            })}
          </View>
          {p.complete ? <View style={styles.fin}><Txt as="row" testID="feuillet-complet">{t("trouvailles.complete")}</Txt>{decor === p.id ? null : <Button kind="secondary" label={t("trouvailles.mettre")} onPress={() => onMettre(p.id)} testID="feuillet-mettre" />}</View> : null}
        </View>
      </FillContext.Provider></InkContext.Provider>
    </View>
  );
}

/** One find, close up: what is true about it; or its shadow and every way that leads to it. */
function DePres({ id, etat: { carnet }, onClose }: { id: string; etat: EtatTrouvailles; onClose: () => void }) {
  const { logs } = useLogs(), eue = carnet.pages.some((p) => p.trouvailles.some((x) => x.id === id && x.eue)), dites = eue ? [dit(`${id}.mot`)] : carnet.entier ? cheminsDe(carnet, id, logs) : [t("trouvailles.incomplet")];
  return (
    <AdventureSheet visible title={nomDe(id)} onClose={onClose}>
      <View style={{ gap: 12 }} testID={`vue-${id}`}>
        <View style={styles.objet}><View style={styles.pres}><Objet id={id} ombre={!eue} /></View></View>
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
  livre: { marginHorizontal: -layout.margin },
  onglets: { gap: 4, paddingHorizontal: layout.margin },
  onglet: { minHeight: layout.targetAndroid, paddingHorizontal: 14, justifyContent: "center", borderTopLeftRadius: radius.r3, borderTopRightRadius: radius.r3, borderTopWidth: 3, borderTopColor: colors.bg2, backgroundColor: colors.bg2 },
  finie: { borderTopColor: colors.papier },
  ouvert: { backgroundColor: colors.papier, borderTopColor: colors.papier },
  point: { position: "absolute", top: 6, right: 6, width: 8, height: 8, borderRadius: 4, backgroundColor: colors.am },
  neuve: { top: 12, right: 16, width: 10, height: 10, borderRadius: 5, backgroundColor: colors.amDeep },
  papier: { gap: 12, padding: layout.margin, paddingBottom: 40, backgroundColor: colors.papier },
  grille: { flexDirection: "row", flexWrap: "wrap" },
  case: { padding: 8, gap: 4, alignItems: "center", borderRadius: radius.r3 },
  image: { width: "100%", maxWidth: 160, aspectRatio: 1 },
  fin: { gap: 12, paddingTop: 16, borderTopWidth: 1, borderTopColor: colors.papierCreux },
  objet: { alignItems: "center", padding: 16, borderRadius: radius.r4, backgroundColor: colors.papier },
  pres: { width: "100%", maxWidth: 260, aspectRatio: 1 },
  choix: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  option: { width: 104, gap: 4, padding: 4, paddingBottom: 8, borderWidth: 2, borderColor: "transparent", borderRadius: radius.r3, backgroundColor: colors.bg2 },
  mini: { overflow: "hidden", borderRadius: radius.r2 },
});
