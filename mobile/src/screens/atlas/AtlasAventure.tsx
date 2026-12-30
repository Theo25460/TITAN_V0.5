/* Aventure, when the Atlas is open (N5): the map of the region over the whole screen, and the sheet of the place at the bottom. The person
   touches a place, reads what it is, then decides. Everything earned comes from active days; nothing is bought. */
import { useIsFocused, useNavigation } from "@react-navigation/native";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AccessibilityInfo, ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { OfflineBanner } from "../../components/OfflineBanner";
import { MessagePlace } from "../../components/Toast";
import { Tap } from "../../components/Pressable";
import { Shade } from "../../components/Shade";
import { Insights } from "../../core";
import { Atlas, AtlasPartie, aujourdhui, dit, seancesDe, type AtlasAction, type AtlasChose, type AtlasEvent } from "../../core/atlas";
import { Commune } from "../../core/commune";
import { passageLu, relireAtlas, useAtlas, vueAtlas, type AtlasVue } from "../../data/atlas";
import { useOwner } from "../../data/auth";
import { useGoals, useLogs } from "../../data/hooks";
import { t, useLocale } from "../../i18n";
import { useOnline } from "../../lib/network";
import { SpaceProvider } from "../../theme/space";
import { colors, layout, radius } from "../../theme/tokens";
import { IconButton, TARGET } from "../../ui/Button";
import { ListRow } from "../../ui/Rows";
import { InsetContext, LARGE, lineOf, Txt, wordOf } from "../../ui/Txt";
import { AdventureSheet } from "../adventure/sheets";
import { WIDE } from "../adventure/WorldMap";
import { type DefiEpreuve, useSurCarte } from "../commune/SurCarte";
import { useHameau } from "../../data/hameau";
import { BoutonHameau } from "../hameau/Rappels";
import { AtlasCarte, type CarteRef } from "./Carte";
import { choixDe, Feuille, Semaine, type Geste } from "./Feuille";
import { avancee, elan, useJeu, useRefus } from "./jeu";
import { Attente } from "./Lecture";
import { Plein, type Moment } from "./Plein";

type Choix = { titre: string; aide?: string; options: { id: string; title: string; detail?: string }[]; faire: (id: string) => void };
/** Every way out is listed for a person who hears the screen: a place outside the frame has no voice on a map. */
function useLecteur() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    void AccessibilityInfo.isScreenReaderEnabled().then((v) => setOn(!!v), () => undefined);
    const sub = AccessibilityInfo.addEventListener("screenReaderChanged", setOn);
    return () => sub.remove();
  }, []);
  return on;
}

/** `defi` : ce que l'adresse demande, une fois : tenter l'épreuve d'un défi de la Cordée (N8). `onDefi` l'efface de l'adresse. */
export function AtlasAventure({ after, defi = null, onDefi }: { after?: ReactNode; defi?: DefiEpreuve | null; onDefi?: () => void }) {
  useLocale();
  const owner = useOwner(), { vue } = useAtlas(), focused = useIsFocused(), online = useOnline();
  const insets = useSafeAreaInsets(), [size, setSize] = useState({ width: 0, height: 0 }), [haut, setHaut] = useState(0), [bas, setBas] = useState(0), { width, fontScale } = useWindowDimensions(), wide = width >= WIDE.from;
  const village = !!useHameau();
  useRefus();
  useEffect(() => { if (focused && online) void relireAtlas(owner); }, [focused, online, owner]);
  // Beside the tools the title takes two lines at most and no word is cut; otherwise it goes under them.
  const nom = vue ? dit(`feuille.${vue.pack.id}`) : dit("carnet.titre"), mot = Math.max(TARGET, 12 + lineOf("legend", dit("carte.elan", { n: "" }).trim(), Math.min(fontScale, 1.4)));
  const place = width - layout.margin - 8 - ((vue ? 4 : 2) + (village ? 1 : 0)) * (TARGET + 4) - (vue ? mot + 4 : 0), large = fontScale > LARGE || lignes(nom, place, fontScale) > 2;
  const titre = <View style={large ? undefined : styles.titre} pointerEvents="none"><Txt as="screen" testID="atlas-titre">{nom}</Txt></View>;
  return (
    <SpaceProvider space="aventure">
      <View style={styles.root} onLayout={(e) => setSize({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })} testID="atlas">
        {vue ? <Jeu key={owner} defi={defi} onDefi={onDefi} owner={owner} vue={vue} size={size} haut={haut} bas={bas} setBas={setBas} wide={wide} focused={focused} online={online} />
          : <View style={[styles.feuille, styles.vide]}><Attente /></View>}
        <View style={[styles.tete, { paddingTop: insets.top }]} pointerEvents="box-none" onLayout={(e) => setHaut(e.nativeEvent.layout.height)} testID="atlas-tete">
          {/* A solid ground: no name and no path of the valley is read under the title. The valley comes out of the shade just below. */}
          {vue ? <><View style={[StyleSheet.absoluteFill, styles.fond]} pointerEvents="none" testID="atlas-tete-fond" /><View style={styles.ombre} pointerEvents="none"><Shade from={1} start={0} end={1} to={0} /></View></> : null}
          <View style={styles.barre} pointerEvents="box-none">
            {large ? <View style={{ flex: 1 }} /> : titre}
            {vue ? <Outils vue={vue} /> : null}
            <BoutonHameau />
            {after}
          </View>
          {/* Under the tools: the sentence has the whole width, and the title keeps its two lines. */}
          <View style={{ paddingHorizontal: layout.margin }} pointerEvents="none">{large ? titre : null}{vue ? <Txt as="label" testID="atlas-avancee">{avancee(vue.pack, vue.etat)}</Txt> : null}</View>
          <OfflineBanner />
        </View>
      </View>
    </SpaceProvider>
  );
}

/** How many lines a title takes in this width; a word wider than the line counts as too many. */
function lignes(nom: string, place: number, echelle: number) {
  if (wordOf("screen", nom, echelle) > place) return Infinity;
  let n = 1, ligne = "";
  for (const mot of nom.split(" ")) { const suite = ligne ? `${ligne} ${mot}` : mot; if (lineOf("screen", suite, echelle) > place) { n += 1; ligne = mot; } else ligne = suite; }
  return n;
}

/** What is in hand, the world, the notebook. */
function Outils({ vue: { etat, base } }: { vue: AtlasVue }) {
  const navigation = useNavigation(), [open, setOpen] = useState(false), rangs = Atlas.rangsLibres(etat) > 0, { active } = useLogs(), seances = useMemo(() => seancesDe(active), [active]);
  return (
    <>
      <Tap onPress={() => setOpen(true)} accessibilityLabel={elan(etat.elan)} style={styles.elan} testID="atlas-elan"><Txt as="figureRow" tone="space" maxFontSizeMultiplier={1.4}>{String(etat.elan)}</Txt><Txt as="legend" tone="space" maxFontSizeMultiplier={1.4}>{dit("carte.elan", { n: "" }).trim()}</Txt></Tap>
      <IconButton icon="map" label={dit("carte.monde")} onPress={() => navigation.navigate("AtlasMonde")} testID="atlas-monde" />
      <IconButton icon="journal" label={dit("carte.carnet")} dot={rangs} onPress={() => navigation.navigate("Carnet")} testID="atlas-carnet" />
      <AdventureSheet visible={open} title={dit("carte.semaine")} onClose={() => setOpen(false)}><Semaine {...AtlasPartie.semaine(base, seances, aujourdhui())} onSession={() => { setOpen(false); navigation.navigate("NewSession"); }} /></AdventureSheet>
    </>
  );
}

function Jeu({ defi, onDefi, owner, vue, size, haut, bas, setBas, wide, focused, online }: { defi: DefiEpreuve | null; onDefi?: () => void; owner: string; vue: AtlasVue; size: { width: number; height: number }; haut: number; bas: number; setBas: (n: number) => void; wide: boolean; focused: boolean; online: boolean }) {
  const { pack, etat, journal, base, aDire: aDireDuPassage } = vue, ici = Atlas.ici(pack, etat).lieu, { jouer, annoncer } = useJeu(), navigation = useNavigation(), { active } = useLogs(), goals = useGoals().data, liste = useLecteur();
  const carte = useRef<CarteRef>(null), [regarde, setRegarde] = useState(""), choisi = regarde === ici ? "" : regarde, [moment, setMoment] = useState<Moment | null>(null), [choix, setChoix] = useState<Choix | null>(null);
  const [halteFaite, setHalteFaite] = useState(""), occupe = useRef(false), racontees = useRef(new Set<string>()), accueilli = useRef(false), aDire = useRef<AtlasEvent[]>([]);
  const seances = useMemo(() => seancesDe(active), [active]), jour = aujourdhui(), repos = useMemo(() => AtlasPartie.halte(seances, jour), [seances, jour]), halte = halteFaite === jour ? null : repos;
  const objectif = (id: string) => goals?.find((g) => String(g.id) === id)?.title ?? "";

  /** A story that begins by itself, once per visit: put off, it waits in the sheet of its place. */
  const raconter = useCallback(() => {
    const v = vueAtlas(owner);
    if (!v) return false;
    const { pack: p, etat: e } = v, id = Atlas.scenesDe(p, e, Atlas.ici(p, e).lieu).find((x) => p.scenes[x]!.auto && !racontees.current.has(x));
    if (!id) return false;
    racontees.current.add(id);
    setMoment({ nom: "scene", id });
    return true;
  }, [owner]);
  // L'épreuve d'un défi s'ouvre d'abord, une fois ; l'accueil attend qu'elle se ferme. Son drapeau peut arriver après la carte.
  const cordee = useSurCarte(owner, vue), attendu = defi && cordee.ouverte ? defi : null, pris = useRef<DefiEpreuve | null>(null);
  useEffect(() => {
    if (!focused || !attendu || moment || pris.current === attendu) return;
    pris.current = attendu;
    onDefi?.();
    if (pack.epreuves[attendu.epreuve]) setMoment({ nom: "epreuve", defi: attendu });
  }, [focused, attendu, moment, pack, onDefi]);
  // The first opening: for a player of the old Adventure, what it became (N6); then who carries the Atlas, then the first scene.
  useEffect(() => {
    if (!focused || accueilli.current || (attendu && pris.current !== attendu) || moment) return;
    accueilli.current = true;
    if (aDireDuPassage) setMoment({ nom: "passage" }); else if (!journal.length) setMoment({ nom: "creation" });
  }, [focused, journal.length, aDireDuPassage, attendu, moment]);
  /** A moment ends: another may follow at once in the same window; what happened is said when the map is back. */
  function fin(events: AtlasEvent[] = []) {
    aDire.current.push(...events);
    const was = moment?.nom;
    if (was === "passage") { passageLu(owner); if (!journal.length) { setMoment({ nom: "creation" }); return; } }
    if ((was === "creation" || (moment?.nom === "epreuve" && !moment.defi)) && raconter()) return;
    setMoment(null);
    if (aDire.current.length) annoncer(aDire.current);
    aDire.current = [];
  }
  function faire(action: AtlasAction) {
    const events = jouer(action);
    if (!events) return;
    const balise = events.find((e) => e.t === "balise");
    if (balise?.lieu) carte.current?.eclairer(balise.lieu);
    annoncer(events);
    raconter();
  }
  async function voyager(action: AtlasAction, vers: string, chemin: string) {
    if (occupe.current) return;
    occupe.current = true;
    const neuf = AtlasPartie.aRaconter(pack, etat, vers);
    setRegarde("");
    try {
      const events = jouer(action);
      if (!events) return;
      await carte.current?.marcher(chemin, vers);
      annoncer(events);
    } finally { occupe.current = false; }
    if (neuf) raconter();
  }
  function regarder(lieu: string) {
    if (occupe.current) return;
    setRegarde(lieu === ici ? "" : lieu);
    if (lieu === ici) void carte.current?.allerA(ici); else void carte.current?.montrer(ici, lieu);
  }
  const deux = (id: string, title: string, detail?: string) => ({ id, title, detail });
  function batir(x: AtlasChose) {
    if (!pack.ouvrages[x.id!]!.choix) return faire({ v: "construire", ouvrage: x.id });
    setChoix({ titre: dit("feuilleBas.maniere"), options: choixDe(pack, etat, x).map((c) => deux(c, dit(`maniere.${x.id}-${c}`), elan(x.cout))), faire: (c) => faire({ v: "construire", ouvrage: x.id, choix: c }) });
  }
  /** An oath is a real goal: it is engraved when it is kept. */
  function serment(id: string) {
    if (id) {
      const g = goals?.find((x) => String(x.id) === id), p = g && Insights.goalProgress(g, active), tenu = !!g && !!p && p.value >= Number(g.target);
      setChoix({ titre: dit(tenu ? "serment.tenu" : "serment.enCours", { nom: objectif(id) }), options: [deux("", dit("serment.effacer"))], faire: () => faire({ v: "construire", serment: "" }) });
      return;
    }
    const pris = Object.entries(Atlas.faits(pack, etat)).filter(([k]) => k.startsWith("serment.")).map(([, v]) => String(v)), gravables = (goals ?? []).filter((g) => !g.archived_at && !pris.includes(String(g.id)));
    // Un serment ne demande jamais plus de cinq jours par semaine : le repos ne se négocie pas.
    const libres = gravables.filter((g) => Commune.sermentPermis(g)), trop = libres.length < gravables.length;
    if (libres.length) setChoix({ titre: dit("serment.graver"), aide: `${dit("serment.aide")}${trop ? ` ${dit("serment.cinq")}` : ""}`, options: libres.map((g) => deux(String(g.id), g.title)), faire: (g) => faire({ v: "construire", serment: g }) });
    else setChoix({ titre: dit("serment.graver"), aide: dit(trop ? "serment.cinq" : "serment.aucun"), options: [deux("", t("objectifs.titre"))], faire: () => navigation.navigate("Goals") });
  }
  function geste(g: Geste) {
    if (occupe.current) return;
    switch (g.k) {
      case "voyager": void voyager({ v: "voyager", chemin: g.id }, g.vers, g.id); return;
      case "rejoindre": void voyager({ v: "voyager", vers: g.vers }, g.vers, ""); return;
      case "halte": if (halte) { setHalteFaite(jour); setMoment({ nom: "halte", scene: halte.scene }); } return;
      case "scene": racontees.current.add(g.id!); setMoment({ nom: "scene", id: g.id! }); return;
      case "epreuve": setMoment({ nom: "epreuve" }); return;
      case "balise": faire({ v: "allumer" }); return;
      case "ouvrage": batir(g); return;
      case "serment": serment(g.id ?? ""); return;
      case "libre": setChoix({ titre: dit("feuilleBas.libre"), options: pack.libres.map((x) => deux(x, dit(`libre.${x}`), elan(g.cout))), faire: (x) => { faire({ v: "construire", libre: x }); if (x === "cairn" && cordee.ouverte && online) setChoix(cordee.mots(ici)); } }); return;
      case "raccourci": setChoix({ titre: dit("feuilleBas.raccourci"), options: Atlas.gestes(pack, etat).raccourcis.map((x) => deux(x, dit("feuilleBas.raccourciVers", { lieu: dit(`lieu.${x}`) }), elan(g.cout))), faire: (x) => faire({ v: "construire", raccourci: x }) });
    }
  }

  const aside = WIDE.aside(size.width), cadre = useMemo(() => ({ haut, bas: wide ? 0 : bas, gauche: wide ? aside + 24 : 0 }), [haut, bas, wide, aside]);
  return (
    <>
      {size.width ? <AtlasCarte ref={carte} pack={pack} etat={etat} choisi={choisi} cadre={cadre} taille={size} signes={cordee.signes} onLieu={regarder} /> : null}
      <View style={[styles.loupe, wide ? { bottom: 24, right: 24 } : { bottom: bas + 12 }]}><IconButton icon="target" label={dit("carte.recentrer")} onPress={() => { void carte.current?.allerA(ici, 1.05); }} testID="atlas-recentrer" /></View>
      <View style={[styles.feuille, { maxHeight: Math.min(size.height * 0.52, 460) }, wide && [styles.aside, { width: aside, maxHeight: size.height - 140 }]]} onLayout={(e) => setBas(e.nativeEvent.layout.height)} testID="atlas-feuille">
        <InsetContext.Provider value={wide ? size.width - aside : 0}>
          <MessagePlace active={focused} />
          <ScrollView bounces={false} contentContainerStyle={styles.panneau}>
            {vue.attend && !online ? <Txt as="legend" style={{ marginBottom: 8 }} testID="atlas-hors-ligne">{dit("fait.attente")}</Txt> : null}
            <Feuille vue={vue} choisi={choisi} halte={halte} semaine={AtlasPartie.semaine(base, seances, jour)} objectif={objectif} liste={liste} cordee={cordee.dansLieu(choisi || ici, () => setChoix(cordee.mots(ici)))} onGeste={geste} onIci={() => { setRegarde(""); void carte.current?.allerA(ici); }} onLieu={regarder} />
          </ScrollView>
        </InsetContext.Provider>
      </View>
      <AdventureSheet visible={!!choix} title={choix?.titre ?? ""} onClose={() => setChoix(null)}>
        <View testID="atlas-choix">
          {choix?.aide ? <Txt as="secondary">{choix.aide}</Txt> : null}
          {choix?.options.map((o, i) => <ListRow key={o.id} title={o.title} detail={o.detail} last={i === choix.options.length - 1} onPress={() => { setChoix(null); choix.faire(o.id); }} testID={`choix-${o.id || "oui"}`} />)}
        </View>
      </AdventureSheet>
      {cordee.feuille}
      <Plein moment={moment} vue={vue} jouer={jouer} onFin={fin} cordee={cordee} />
    </>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg, overflow: "hidden" },
  tete: { position: "absolute", left: 0, right: 0, top: 0 },
  fond: { backgroundColor: colors.bg },
  ombre: { position: "absolute", left: 0, right: 0, bottom: -36, height: 36 },
  // The first line of the title, the bell and the portrait stand where they stand on the other tabs (ui/Rows.tsx ScreenHead).
  barre: { flexDirection: "row", alignItems: "flex-start", gap: 4, minHeight: 56, paddingLeft: layout.margin, paddingRight: 8, paddingTop: (56 - TARGET) / 2 },
  titre: { flex: 1, paddingTop: (TARGET - 31) / 2 },
  elan: { minHeight: TARGET, minWidth: TARGET, alignItems: "flex-end", justifyContent: "center", paddingHorizontal: 6 },
  loupe: { position: "absolute", right: 12, borderRadius: radius.r2, backgroundColor: colors.scrim },
  feuille: { position: "absolute", left: 0, right: 0, bottom: 0, borderTopLeftRadius: radius.r3, borderTopRightRadius: radius.r3, backgroundColor: colors.bg, overflow: "hidden" },
  aside: { left: 24, right: "auto", bottom: 24, borderRadius: radius.r3 },
  vide: { padding: layout.margin },
  panneau: { padding: layout.margin, paddingBottom: 16 },
});
