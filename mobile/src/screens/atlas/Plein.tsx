/* The full-screen moments of the Atlas: the passage from the old Adventure, who carries it, a scene, a trial, a camp. One window for all, so that iOS never has to close
   one while it opens the next. No rule here: the engine says what an answer or a gesture does. */
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { AccessibilityInfo, Animated, Image, Modal, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Tap } from "../../components/Pressable";
import { Shade } from "../../components/Shade";
import { Format } from "../../core";
import { Atlas, AtlasPartie, AtlasPassage, dit, existe, gardes, parole, type AtlasAction, type AtlasDuel, type AtlasEvent } from "../../core/atlas";
import { ATLAS_IMAGES } from "../../core/atlasImages.generated";
import type { AtlasVue } from "../../data/atlas";
import { t } from "../../i18n";
import { haptic } from "../../lib/haptics";
import { useReducedMotion } from "../../lib/motion";
import { SpaceProvider } from "../../theme/space";
import { feuille } from "../../theme/mode";
import { colors, fonts, layout, motion, radius, spaces } from "../../theme/tokens";
import { Button } from "../../ui/Button";
import { ListRow } from "../../ui/Rows";
import { useTurn } from "../../ui/Sheet";
import { LARGE, Txt } from "../../ui/Txt";
import type { DefiEpreuve, Envoi, SurCarte } from "../commune/SurCarte";
import { cout } from "./jeu";
import { Aides, Capes, Portrait } from "./Personnage";
import { Vallee } from "./Vallee";

export type Moment = { nom: "passage" } | { nom: "creation" } | { nom: "scene"; id: string; /** Read again, or read for a place crossed before the Atlas: nothing to answer, nothing is played. */ relire?: boolean } | { nom: "epreuve"; /** La même épreuve, jouée pour un défi (N8) : le personnage ne bouge pas, rien ne se gagne, le serveur rejoue les gestes. */ defi?: DefiEpreuve } | { nom: "halte"; scene: number };
type Jouer = (action: AtlasAction) => AtlasEvent[] | null;
type Suite = { vue: AtlasVue; jouer: Jouer; /** The moment is over; what happened is said once the map is back. */ onFin: (events?: AtlasEvent[]) => void; cordee?: Pick<SurCarte, "envoyer" | "voirDefi" | "laisser"> };

export function Plein({ moment, ...suite }: Suite & { moment: Moment | null }) {
  const reduced = useReducedMotion(), { shown, end } = useTurn(!!moment);
  // While the window closes it keeps what it showed.
  const last = useRef(moment);
  if (moment) last.current = moment;
  const m = last.current;
  return (
    <Modal visible={shown} onDismiss={end} animationType={reduced ? "none" : "fade"} onRequestClose={() => suite.onFin()} statusBarTranslucent navigationBarTranslucent>
      <SpaceProvider space="aventure">
        <View style={styles.root} accessibilityViewIsModal testID={m ? `atlas-${m.nom}` : undefined}>
          {m?.nom === "passage" ? <Passage {...suite} /> : m?.nom === "creation" ? <Creation {...suite} /> : m?.nom === "scene" ? <Scene key={m.id} id={m.id} relire={m.relire} {...suite} /> : m?.nom === "epreuve" ? <Epreuve key={m.defi?.defi ?? "ici"} defi={m.defi} {...suite} /> : m ? <Halte scene={m.scene} {...suite} /> : null}
        </View>
      </SpaceProvider>
    </Modal>
  );
}

const Fond = ({ image }: { image: string }) => <Image source={ATLAS_IMAGES[image]} style={styles.fond} resizeMode="cover" fadeDuration={0} accessible={false} accessibilityIgnoresInvertColors testID="atlas-fond" />;
/** The picture of a trial fits in the room left above the text, and what is faced there (`y`, from the top of the picture) stays in sight. */
function Cadre({ image, y, oeil }: { image: string; y: number; oeil: Animated.Value }) {
  const { width, height: h } = useWindowDimensions(), height = Math.max(h * 0.4, h - 330), k = Math.max(width / 780, height / 1688);
  const pose = { position: "absolute" as const, width: 780 * k, height: 1688 * k, left: (width - 780 * k) / 2, top: y * (height - 1688 * k) };
  return (
    <View style={[styles.cadre, { height }]} pointerEvents="none" testID="atlas-cadre">
      <Image source={ATLAS_IMAGES[image]} style={pose} resizeMode="cover" fadeDuration={0} accessible={false} accessibilityIgnoresInvertColors testID="atlas-fond" />
      <Animated.Image source={ATLAS_IMAGES[`${image}-regard`]} style={[pose, { opacity: oeil }]} resizeMode="cover" fadeDuration={0} accessible={false} />
      <View style={styles.fondu}><Shade from={0} start={0} end={1} to={1} /></View>
    </View>
  );
}
/** What is said stands at the bottom, on the dark; with a large text it scrolls. */
function Bas({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets(), { height } = useWindowDimensions();
  return (
    <View style={{ maxHeight: height - insets.top }}>
      <View style={StyleSheet.absoluteFill} pointerEvents="none"><Shade from={0} start={0} end={0.34} to={1} /></View>
      <ScrollView bounces={false} contentContainerStyle={[styles.dit, { paddingBottom: insets.bottom + 20 }]}>{children}</ScrollView>
    </View>
  );
}
/** The sentence said. The window reads the first one by itself; the next ones are announced. */
function Parole({ children }: { children: string }) {
  const said = useRef(children);
  useEffect(() => { if (said.current !== children) AccessibilityInfo.announceForAccessibility(children); said.current = children; }, [children]);
  return <Text style={styles.parole} testID="atlas-parole">{children}</Text>;
}
export function Recu({ events }: { events: AtlasEvent[] }) {
  return <>{events.filter((e) => e.t === "objet").map((e) => <View key={e.id} style={styles.recu} testID={`recu-${e.id}`}><Image source={ATLAS_IMAGES[`objets/${e.id}`]} style={styles.objet} accessible={false} /><Txt as="secondary" beside={84} style={{ flex: 1 }}>{dit("fait.objet", { objet: dit(`objet.${e.id}`) })}</Txt></View>)}</>;
}

/* ---------- The passage from the old Adventure (N6): once ---------- */
/** The valley where the beacons already burn, two sentences — what is kept, what is new —, and what waits for its region. */
function Passage({ vue: { pack, etat, passage }, onFin }: Suite) {
  const insets = useSafeAreaInsets(), { height, fontScale } = useWindowDimensions();
  if (!passage) return null;
  const g = gardes(passage, pack.id), feux = (AtlasPassage.ETAPES[pack.id] ?? []).slice(0, g.ici).map((e) => e.balise);
  // A small screen keeps the valley and the sentences: the other regions are written in lines. Lying down, the text takes the whole room.
  const serre = height <= 640 || fontScale > LARGE, couche = height <= 480;
  const region = ({ region: id, combien }: (typeof g.ailleurs)[number]) => {
    const nom = dit(`feuille.${id}`);
    return (
      <View key={id} style={serre ? [styles.gardeLigne, styles.gardeRegion] : styles.garde} accessible accessibilityLabel={`${nom}, ${combien}`} testID={`garde-${id}`}>
        {serre ? null : <View style={styles.region}><Image source={ATLAS_IMAGES[`monde/${id}`]} style={styles.plein} resizeMode="contain" fadeDuration={0} accessible={false} /></View>}
        <Txt as={serre ? "label" : "row"} center={!serre}>{nom}</Txt><Txt as="secondary" center={!serre}>{combien}</Txt>
      </View>
    );
  };
  return (
    <View style={{ flex: 1, paddingTop: insets.top }}>
      {couche ? null : <Vallee pack={pack} etat={etat} feux={feux} />}
      <ScrollView bounces={false} style={couche ? { flex: 1 } : { flexGrow: 0, flexShrink: 1, maxHeight: "72%" }} contentContainerStyle={[styles.passage, couche && { paddingTop: 20 }]}>
        <Txt as={serre ? "screen" : "opening"} testID="passage-titre">{g.titre}</Txt>
        {g.phrases.map((x) => <Txt key={x} testID="passage-phrase">{x}</Txt>)}
        {g.ailleurs.length || g.elan ? (
          <View style={[styles.gardes, serre && styles.gardesLignes]}>
            {g.ailleurs.map(region)}
            {g.elan ? (
              <View style={serre ? styles.gardeLigne : [styles.garde, styles.gardeElan]} accessible accessibilityLabel={`+${Format.number(g.elan)}, ${dit("passage.elan", { count: g.chapitres })}`} testID="garde-elan">
                <Txt as="figureRow" tone="space">{`+${Format.number(g.elan)}`}</Txt><Txt as="secondary" center={!serre} style={serre ? { flexShrink: 1 } : undefined}>{dit("passage.elan", { count: g.chapitres })}</Txt>
              </View>
            ) : null}
          </View>
        ) : null}
      </ScrollView>
      <View style={[styles.pied, { paddingBottom: insets.bottom + 16 }]}><Button label={dit("passage.voir")} onPress={() => onFin()} testID="atlas-fin" /></View>
    </View>
  );
}

/* ---------- A scene ---------- */
function Scene({ id, relire = false, vue: { pack, etat }, jouer, onFin }: Suite & { id: string; relire?: boolean }) {
  const s = pack.scenes[id]!, lignes = ["l1", "l2", "l3"].filter((k) => existe(`scene.${id}.${k}`));
  /** Said as it was when the scene opened: a player of the old Adventure is not met like a newcomer (N6). */
  const paroles = useRef<Record<string, string>>({}).current, dire = (k: string) => (paroles[k] ??= parole(pack, etat, id, k));
  const [rang, setRang] = useState(0), [reponse, setReponse] = useState<{ texte: string; events: AtlasEvent[] } | null>(null);
  const answers = useRef(Atlas.reponses(pack, etat, id)).current, [nom, ...role] = s.qui ? dit(`qui.${s.qui}`).split(", ") : [""];
  function answer(r: (typeof answers)[number]) {
    if (r.attendre) return onFin();
    const suite = existe(`scene.${id}.${r.id}Suite`) ? dire(`${r.id}Suite`) : "";
    const events = jouer(r.construire ? { v: "construire", ouvrage: r.construire[0], choix: r.construire[1] } : { v: "parler", scene: id, choix: r.id });
    if (!events) return onFin();
    if (!suite && !events.some((e) => e.t === "objet")) return onFin(events);
    setReponse({ texte: suite || dit(`scene.${id}.${r.id}`), events });
  }
  return (
    <>
      <Fond image={`scenes/${s.image}`} />
      <Bas>
        {nom ? <View style={styles.qui}><Txt as="button" tone="space">{nom}</Txt>{role.length ? <Txt as="secondary">{role.join(", ")}</Txt> : null}</View> : null}
        <Parole>{reponse ? reponse.texte : dire(lignes[rang]!)}</Parole>
        {reponse ? <><Recu events={reponse.events} /><Button label={dit("duel.quitter")} onPress={() => onFin(reponse.events.filter((e) => e.t !== "objet"))} testID="atlas-fin" /></>
          : rang < lignes.length - 1 ? <Button label={dit("duel.continuer")} onPress={() => setRang(rang + 1)} testID="atlas-suite" />
          : relire ? <Button label={t("common.close")} onPress={() => onFin()} testID="atlas-fin" />
          : <View style={styles.reponses}>{answers.map((r, i) => { const manque = r.cout - etat.elan; return <ListRow key={r.id} title={dit(`scene.${id}.${r.id}`)} {...cout(r.cout)} detail={manque > 0 ? dit("ferme.elan", { count: manque }) : undefined} dense last={i === answers.length - 1} onPress={manque > 0 ? undefined : () => answer(r)} testID={`reponse-${r.id}`} />; })}</View>}
      </Bas>
    </>
  );
}

/* ---------- The camp of a day without a session: two sentences, nothing to win ---------- */
function Halte({ scene, onFin }: Suite & { scene: number }) {
  const [rang, setRang] = useState(1);
  return (
    <>
      <Fond image="scenes/bivouac" />
      <Bas>
        <Parole>{dit(`halte.${scene}-${rang}`)}</Parole>
        {rang === 1 ? <Button kind="secondary" label={dit("halte.rester")} onPress={() => setRang(2)} testID="atlas-rester" /> : null}
        <Button kind={rang === 1 ? "text" : "primary"} label={dit("halte.partir")} onPress={() => onFin()} testID="atlas-fin" />
      </Bas>
    </>
  );
}

/* ---------- Who carries the Atlas ---------- */
function Creation({ vue, jouer, onFin }: Suite) {
  const insets = useSafeAreaInsets(), { height } = useWindowDimensions();
  return (
    <>
      <ScrollView contentContainerStyle={{ paddingBottom: 20 }}>
        <Portrait vue={vue} height={Math.round(height * 0.42)} />
        <View style={styles.creation}>
          <Txt as="opening">{dit("perso.creation")}</Txt>
          <Txt as="secondary">{dit("perso.plusTard")}</Txt>
          <Capes vue={vue} jouer={jouer} dabord />
          <Aides vue={vue} jouer={jouer} />
        </View>
      </ScrollView>
      <View style={[styles.pied, { paddingBottom: insets.bottom + 16 }]}><Button label={dit("perso.commencer")} onPress={() => onFin()} testID="atlas-fin" /></View>
    </>
  );
}

/* ---------- A trial: read the guardian, then choose ---------- */
const signe = (n: number) => `${n > 0 ? "+" : "−"}${Math.abs(n)}`;
function Jauge({ nom, n, total, color = colors.tx, appui = 0 }: { nom: "pas" | "souffle" | "confiance"; n: number; total: number; color?: string; /** The step from which trust is enough. */ appui?: number }) {
  return (
    <View style={{ gap: 6 }} accessible accessibilityLabel={dit("duel.jauge", { nom: dit(`duel.${nom}`), n, total })} testID={`jauge-${nom}`}>
      <Txt as="label">{dit(`duel.${nom}`)}</Txt>
      <View style={styles.crans}>{Array.from({ length: total }, (_, i) => <View key={i} style={[styles.cran, i < n && { backgroundColor: color }]}>{i === appui - 1 ? <View style={styles.appui} /> : null}</View>)}</View>
    </View>
  );
}
function Epreuve({ vue: { pack, etat }, jouer, onFin, defi, cordee }: Suite & { defi?: DefiEpreuve }) {
  const insets = useSafeAreaInsets(), reduced = useReducedMotion();
  // What the trial needs is read once: winning it changes the place, not the end that is being read.
  const { id, ep, outil, loin } = useRef((() => { const id = defi?.epreuve ?? pack.lieux[Atlas.ici(pack, etat).lieu]!.epreuve!; return { id, ep: pack.epreuves[id]!, outil: etat.outil, loin: Atlas.vrai(pack, etat, "savoir.reperage.3") ? 3 : 2 }; })()).current;
  const [duel, setDuel] = useState<AtlasDuel>(() => Atlas.epreuveDebut(ep, outil)), [gestes, setGestes] = useState<string[]>([]), [fin, setFin] = useState<{ issue: "franchi" | "reconnu" | "rate"; events: AtlasEvent[] } | null>(null);
  const g = Atlas.annonce(ep, duel.tour), regarde = !fin && g === "regard", oeil = useRef(new Animated.Value(0)).current;
  useEffect(() => { if (reduced) oeil.setValue(regarde ? 1 : 0); else Animated.timing(oeil, { toValue: regarde ? 1 : 0, duration: motion.ridge, useNativeDriver: true }).start(); }, [regarde, reduced, oeil]);
  const effet = useCallback((c: string) => {
    const e = AtlasPartie.effets(ep, duel, c);
    return [["Pas", e.pas], ["Confiance", e.confiance], ["Souffle", e.souffle]].filter(([, n]) => n).map(([k, n]) => dit(`duel.effet${k === "Pas" && Math.abs(Number(n)) === 1 ? "PasUn" : k}`, { n: signe(Number(n)) })).join(", ") || dit("duel.effetRien");
  }, [ep, duel]);
  const [envoi, setEnvoi] = useState<Envoi | "part" | null>(null), la = useRef(true);
  useEffect(() => { la.current = true; return () => { la.current = false; }; }, []);
  async function envoyer(faits: string[]) {
    setEnvoi("part");
    const r = await cordee!.envoyer(defi!, faits, outil ?? "");
    if (la.current) setEnvoi(r);
  }
  function coup(c: string) {
    const suite = Atlas.epreuveTour(ep, duel, c), faits = [...gestes, c], issue = Atlas.issue(ep, suite);
    setDuel(suite); setGestes(faits);
    if (!issue) return;
    const events = issue === "rate" || defi ? [] : jouer({ v: "tenter", gestes: faits });
    if (!events) return onFin();
    haptic(issue === "rate" ? "light" : "success");
    setFin({ issue, events });
    if (defi && issue !== "rate") void envoyer(faits);
  }
  const again = () => { setDuel(Atlas.epreuveDebut(ep, outil)); setGestes([]); setFin(null); setEnvoi(null); };
  const apres = Array.from({ length: loin - 1 }, (_, i) => (duel.tour + 1 + i < ep.tours ? dit(i ? "duel.puis" : "duel.ensuite", { geste: dit(`geste.${Atlas.annonce(ep, duel.tour + 1 + i)}`) }) : "")).filter(Boolean);
  const coups = ["avancer", "tenir", "souffler", ...(outil ? ["outil"] : [])];
  return (
    <>
      <Cadre image={`epreuves/${id}`} y={pack.carte.cadres[id]!} oeil={oeil} />
      {fin ? null : (
        <View style={[styles.haut, { paddingTop: insets.top + 16 }]}>
          <View style={StyleSheet.absoluteFill} pointerEvents="none"><Shade from={0.85} start={0.2} end={1} to={0} /></View>
          <Txt as="section" style={{ flexShrink: 1 }}>{dit(`epreuve.${id}`)}</Txt><Txt as="secondary" tone="default">{dit("duel.tour", { n: duel.tour + 1, total: ep.tours })}</Txt>
        </View>
      )}
      <Bas>
        {fin ? (
          <>
            <Txt as="opening">{dit(`duel.${fin.issue}`)}</Txt>
            {defi && fin.issue !== "rate" ? envoi === "part" ? <Txt accessibilityLiveRegion="polite">{t("commune.defis.envoi")}</Txt> : <Txt accessibilityLiveRegion="polite" testID="defi-envoi">{envoi?.texte ?? ""}</Txt> : <Txt>{dit(`duel.${fin.issue}Suite`)}</Txt>}
            <Recu events={fin.events} />
            {envoi && envoi !== "part" ? envoi.ok ? <Button label={t("commune.defis.voir")} onPress={() => { onFin(); cordee?.voirDefi(); }} testID="defi-voir" /> : <Button label={t("common.retry")} onPress={() => { void envoyer(gestes); }} testID="defi-renvoyer" /> : null}
            {fin.issue === "rate" ? <Button label={dit("duel.recommencer")} onPress={again} testID="atlas-recommencer" /> : null}
            <Button kind={fin.issue === "rate" || defi ? "text" : "primary"} label={dit("duel.quitter")} onPress={() => onFin(fin.events.filter((e) => e.t !== "objet"))} testID="atlas-fin" />
            {!defi && fin.issue !== "rate" && cordee?.laisser ? <Button kind="text" label={t("commune.defis.laisser")} onPress={() => { onFin(fin.events.filter((e) => e.t !== "objet")); cordee.laisser!(id); }} testID="defi-laisser" /> : null}
          </>
        ) : (
          <>
            <View accessibilityLiveRegion="polite" style={{ gap: 4 }} testID="atlas-geste">
              <Txt as="opening" accessibilityRole="text">{dit(`geste.${g}`)}</Txt>
              <Txt>{[dit(`gesteAide.${g}`), AtlasPartie.consigne(ep, duel, dit)].filter(Boolean).join(" ")}</Txt>
              {apres.map((x) => <Txt key={x} as="secondary">{x}</Txt>)}
            </View>
            <Jauge nom="pas" n={duel.pas} total={ep.pas} color={colors.am} appui={ep.appui} />
            <View style={{ flexDirection: "row", gap: 18 }}><View style={{ flex: 3 }}><Jauge nom="souffle" n={duel.souffle} total={ep.souffle} /></View><View style={{ flex: 2 }}><Jauge nom="confiance" n={duel.confiance} total={ep.confiance} color={spaces.aventure.accent} /></View></View>
            <View style={styles.coups}>
              {coups.map((c, i) => {
                const ok = Atlas.permis(ep, duel, c), nom = c === "outil" ? dit(`objet.${outil}`) : dit(`coup.${c}`), fait = ok ? effet(c) : "";
                return <Tap key={c} disabled={!ok} onPress={() => coup(c)} accessibilityLabel={fait ? `${nom}, ${fait}` : nom} accessibilityState={{ disabled: !ok }} style={[styles.coup, i === 2 && coups.length === 3 && styles.seul, !ok && styles.interdit]} testID={`coup-${c}`}><Txt as="row">{nom}</Txt>{fait ? <Txt as="secondary">{fait}</Txt> : null}</Tap>;
              })}
            </View>
          </>
        )}
      </Bas>
    </>
  );
}

const styles = feuille(() => ({
  root: { flex: 1, backgroundColor: colors.bg, justifyContent: "flex-end" },
  fond: { ...StyleSheet.absoluteFill, width: "100%", height: "100%" },
  cadre: { position: "absolute", left: 0, right: 0, top: 0, overflow: "hidden" },
  fondu: { position: "absolute", left: 0, right: 0, bottom: 0, height: 96 },
  dit: { width: "100%", maxWidth: 560, alignSelf: "center", gap: 14, paddingTop: 88, paddingHorizontal: layout.margin },
  parole: { fontFamily: fonts.textSemi, fontSize: 20, lineHeight: 27, color: colors.tx },
  qui: { flexDirection: "row", flexWrap: "wrap", alignItems: "baseline", columnGap: 8 },
  reponses: { borderTopWidth: 1, borderTopColor: colors.line3 },
  recu: { flexDirection: "row", alignItems: "center", gap: 12 },
  objet: { width: 72, height: 72 },
  passage: { gap: 12, paddingTop: 4, paddingBottom: 18, paddingHorizontal: layout.margin, width: "100%", maxWidth: 560, alignSelf: "center" },
  gardes: { flexDirection: "row", flexWrap: "wrap", gap: 12, marginTop: 4, paddingTop: 14, borderTopWidth: 1, borderTopColor: colors.line },
  gardesLignes: { flexDirection: "column", flexWrap: "nowrap", gap: 2, paddingTop: 8 },
  garde: { flexGrow: 1, flexBasis: 92, alignItems: "center", gap: 2 },
  gardeElan: { justifyContent: "flex-end" },
  gardeLigne: { flexDirection: "row", alignItems: "baseline", gap: 10 },
  gardeRegion: { flexWrap: "wrap", justifyContent: "space-between", columnGap: 10, rowGap: 0 },
  region: { width: "100%", maxWidth: 128, aspectRatio: 640 / 486, marginBottom: -2 },
  plein: { width: "100%", height: "100%" },
  creation: { gap: 14, padding: layout.margin, width: "100%", maxWidth: 560, alignSelf: "center" },
  pied: { paddingTop: 12, paddingHorizontal: layout.margin, borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.bg },
  haut: { position: "absolute", left: 0, right: 0, top: 0, flexDirection: "row", flexWrap: "wrap", alignItems: "baseline", justifyContent: "space-between", gap: 8, paddingHorizontal: layout.margin, paddingBottom: 40 },
  crans: { flexDirection: "row", gap: 4 },
  cran: { flex: 1, height: 8, borderRadius: 8 / 2, backgroundColor: colors.bg4 },
  appui: { position: "absolute", left: 0, right: 0, top: 11, height: 2, backgroundColor: spaces.aventure.accent },
  coups: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  coup: { flexGrow: 1, flexBasis: "45%", minHeight: 64, justifyContent: "center", gap: 2, paddingHorizontal: 14, paddingVertical: 10, borderRadius: radius.r2, backgroundColor: colors.bg2, overflow: "hidden" },
  seul: { flexBasis: "100%" },
  interdit: { backgroundColor: "transparent", borderWidth: 1, borderColor: colors.line2 },
}));
