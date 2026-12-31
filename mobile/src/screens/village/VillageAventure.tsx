/* Aventure, when the village is open: the game in its isolated view, or the same thing as a list, with real buttons. The list is not a spare
   wheel: with a screen reader, without a web view or on a weak phone, everything is played from it. Same screen as js/app/village.js. */
import { useIsFocused, useNavigation } from "@react-navigation/native";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AccessibilityInfo, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AnnonceBanner } from "../../components/AnnonceBanner";
import { OfflineBanner } from "../../components/OfflineBanner";
import { MessagePlace } from "../../components/Toast";
import { VillageArbre, VillageListe, VillageMoteur, VillagePhrases, type VillageAction, type VillageCourrierRecu, type VillageEvent } from "../../core/village";
import { useConvalescence } from "../../data/convalescence";
import { useVillage, type Village, type VueVillage } from "../../data/village";
import { useOwner } from "../../data/auth";
import { useCoverage } from "../../data/historyCoverage";
import { useLogs } from "../../data/hooks";
import { useTrouvaillesDuRenard } from "../../data/trouvailles";
import { getLocale, t, useLocale } from "../../i18n";
import { ouvrirPageDeTitan } from "../../lib/pageDeTitan";
import { useReducedMotion } from "../../lib/motion";
import { offreVisible } from "../../lib/offreVisible";
import { versionLine } from "../../lib/appVersion";
import { readJSON, remove, writeJSON } from "../../lib/storage";
import { SpaceProvider } from "../../theme/space";
import { colors, layout } from "../../theme/tokens";
import { Button, IconButton, TARGET } from "../../ui/Button";
import { useMessage } from "../../ui/Message";
import { ListRow } from "../../ui/Rows";
import { Txt } from "../../ui/Txt";
import { AdventureSheet } from "../adventure/sheets";
import { nomDe as nomTrouvaille } from "../trouvailles/dire";
import { JeuVillage, type Dire, type JeuDit } from "./Jeu";
import { apresVague, dateDe, dedans, detailBatiment, effetPiege, ficheDe, geste, habitant, jourProche, leur, liste, metier, motsDuJeu, nomDe, nouvellesDe, parade, piege, presage, retour, sert, titreCourrier, type Vers } from "./mots";
import { ecranDit, vieDite, voix } from "./langues";

type Nom = "batir" | "autresBatiments" | "vague" | "reparer" | "gens" | "quete" | "autres" | "parler" | "fiche" | "boite" | "courrier" | "page";
/** What is about to be paid: a building repaired, a repair finished, or everything. */
type Paiement = { titre: string; prix: number; action: VillageAction; dit?: string };
/** The tree alone receives nothing of the village. */
const VIDE = {}, MONTRES = ["regarder", "poser", "parer", "retirer", "reparer", "finir", "laisser"];
const CHOIX = "titan.village-liste.v1";
/** Written before the tree is drawn, erased once it is there: still written, this phone could not open it with this version. */
const ESSAI = "titan.village-arbre.v1";
const refusDit = (e: unknown) => t((e as { code?: string })?.code === "PIECES" ? "village.non.PIECES" : "village.non.autre");

/** true: the list was chosen on this phone, or a screen reader is on. null while the phone has not said. */
function useChoixListe(): [boolean | null, (v: boolean) => void] {
  const [voulue, setVoulue] = useState<boolean | null>(null);
  useEffect(() => {
    let la = true;
    void Promise.all([readJSON<boolean | null>(CHOIX, null), AccessibilityInfo.isScreenReaderEnabled().catch(() => false)]).then(([v, lecteur]) => { if (la) setVoulue((avant) => avant ?? v ?? !!lecteur); });
    return () => { la = false; };
  }, []);
  return [voulue, (v) => { setVoulue(v); void writeJSON(CHOIX, v); }];
}

export function VillageAventure({ after }: { after?: ReactNode }) {
  useLocale();
  const { active } = useLogs(), village = useVillage(active), { vue, statut, refuses, plein, relire } = village, say = useMessage(), navigation = useNavigation(), focused = useIsFocused(), insets = useSafeAreaInsets(), calme = useReducedMotion();
  const [voulue, setVoulue] = useChoixListe(), [casse, setCasse] = useState(false), [feuille, setFeuille] = useState<{ nom: Nom; id?: string; dit?: string } | null>(null), [evenements, setEvenements] = useState<VillageEvent[]>([]);
  const la = voulue === true || casse, vus = useRef(refuses), dessine = useRef<string[]>([]);
  useEffect(() => { if (focused) relire(); }, [focused, relire]);
  useEffect(() => { if (refuses > vus.current) say({ text: t("village.refuse") }); vus.current = refuses; }, [refuses, say]);

  useEffect(() => { if (plein) say({ text: t("village.place") }); }, [plein, say]);

  /** Plays an action; null when the rules refuse it, and then the person has been told why. */
  const jouer = useCallback((a: VillageAction) => {
    try { const r = village.agir(a); setEvenements(r.evenements); return r; } catch (e) { say({ text: refusDit(e) }); return null; }
  }, [village, say]);
  function raconter(a: VillageAction) {
    setFeuille(null);
    dire(jouer(a));
  }
  /** What the game shows by itself, in its own words: said again on top, it would hide it. A building site keeps its « Annuler » here. */
  function dire(r: ReturnType<typeof jouer>) {
    for (const e of r?.evenements ?? []) {
      if (!la && dessine.current.length && MONTRES.includes(e.type)) continue;
      if (e.type === "batir") say({ text: e.fini && !la && dessine.current.includes(e.id!) ? leur(e.id!) : e.fini ? t("village.bati.leve", { nom: nomDe(e.id!), n: e.niveau! }) : t("village.bati.pose", { nom: nomDe(e.id!), n: e.etape!, de: e.sur! }), action: { label: t("village.bati.annuler"), onPress: () => { if (jouer({ v: "annuler" })) say({ text: t("village.bati.annule") }); } } });
      else if (e.type === "regarder") say({ text: apresVague(e, r!.etat) });
      else if (e.type === "poser") say({ text: t("village.vague.pose", { nom: piege(e.piege!) }), action: { label: t("village.bati.annuler"), onPress: () => dire(jouer({ v: "retirer", piege: e.piege! })) } });
      else if (e.type === "parer") say({ text: e.casses ? t("village.vague.pareReste", { count: e.casses }) : t("village.vague.pare") });
      else if (e.type === "retirer") say({ text: t("village.vague.rendu") });
      else if (e.type === "pause") say({ text: t("village.repos.pose"), action: { label: t("village.bati.annuler"), onPress: () => dire(jouer({ v: "reprendre" })) } });
      else if (e.type === "reprendre") say({ text: retour(e, r!.etat.jour) });
      else if (e.type === "reparer" || e.type === "finir") say({ text: t("village.reparer.fait") });
      else if (e.type === "laisser") say({ text: t("village.reparer.laisse") });
      else if (e.type === "partir") say({ text: t("village.partir.fait") });
    }
  }
  /* The mail of the day arrives without opening anything: the flag of the mailbox goes up, that is all. */
  const { relever } = village, arrives = vue && Object.keys(vue.etat.progres.habitants).length, complet = useCoverage(useOwner())?.complete === true;
  useEffect(() => { if (focused && statut === "pret") void relever().catch(() => undefined); }, [focused, statut, relever, vue?.jour, arrives, complet]);
  /** One touch, one sheet: all the mail, the latest first. */
  async function ouvrirBoite() {
    try { await relever(true); } catch { if (!village.courrier().length) { say({ text: t("village.courrier.non") }); return; } }
    setFeuille({ nom: "boite" });
  }
  /** A page of the album. The first one is for everybody; one already opened stays open, TITAN+ or not. */
  function ouvrirPage(jour: string) {
    const pages = village.album(), i = pages.findIndex((p) => p.jour === jour);
    if (i < 0) return;
    setFeuille({ nom: "page", id: jour });
    if (pages[i]!.ouverte && i > 0) village.retenir({ pages: [jour] });
  }
  const versSeance = (id: string) => { const log = VillageArbre.seance(active, id); if (log) { setFeuille(null); navigation.navigate("SessionDetail", { id: log.id }); } };
  /* The memory tree: over the game, or alone from the list. The bubbles are for everybody. It opens nothing by itself: it says what was touched. */
  const [arbre, setArbre] = useState<{ seul: boolean; liste: boolean; /** Its list only: nothing is drawn. */ simple: boolean; la?: boolean } | null>(null), demande = useRef(false), essai = useRef(false), { lireArbre, entreeArbre } = village;
  useEffect(() => { if (!focused) { demande.current = false; setArbre(null); } }, [focused]);
  const fini = !arbre || !!arbre.la, passe = () => { if (essai.current) { essai.current = false; void remove(ESSAI); } };
  useEffect(() => { if (fini) passe(); }, [fini]);
  useEffect(() => passe, []);
  async function entrerDansArbre(rendre?: () => void) {
    if (demande.current || arbre) return;
    demande.current = true;
    try {
      const [, lecteur, tombe] = await Promise.all([lireArbre(), AccessibilityInfo.isScreenReaderEnabled().catch(() => false), readJSON<string | null>(ESSAI, null)]), simple = calme || tombe === versionLine();
      if (!simple) { await writeJSON(ESSAI, versionLine()).catch(() => undefined); essai.current = true; }
      if (demande.current) setArbre({ seul: la, liste: lecteur || simple, simple }); else passe();
    } catch { if (demande.current) { rendre?.(); say({ text: t("village.arbre.non") }); } } // the game waits at the foot of the tree
    demande.current = false;
  }
  /** Not drawn: the same memories as a list, in a new view and without the graphics card. If that fails too, or if the person went back, one sentence. */
  const arbreRate = (retour?: boolean) => {
    if (arbre && !arbre.simple && !retour) { essai.current = false; setArbre({ seul: true, liste: true, simple: true }); } else { setArbre(null); say({ text: t("village.arbre.non") }); }
  };
  const dedans = !!arbre, enListe = !!arbre?.liste, seul = !!arbre?.seul, simple = calme || !!arbre?.simple;
  const entree = useMemo(() => (dedans ? entreeArbre() : null), [dedans, entreeArbre]), plante = useMemo(() => (entree ? { entree, calme: simple, liste: enListe, seul } : null), [entree, simple, enListe, seul]);
  /** true when the message came from the tree. */
  function entendreArbre(m: JeuDit): boolean {
    if (m.type === "arbre") { if (arbre) { if (m.ouvert) setArbre({ ...arbre, la: true }); else if (m.echec) arbreRate(); else setArbre(null); } return true; }
    if (m.type === "masquer" || m.type === "remettre") { if (arbre) village.cacher(m.type === "masquer" ? [m.id] : m.ids, m.type === "masquer"); return true; }
    // A session of the journal, and only one of them; a page of the album, over the tree.
    if (m.type === "seance") { if (arbre) versSeance(m.id); return true; }
    if (m.type === "page") { if (arbre) ouvrirPage(m.jour); return true; }
    return false;
  }
  /** The den is a screen of its own: what the fox brought back. */
  const taniere = () => { if (Number((vue?.etat.batiments as Record<string, number>)?.renard) > 0) { setFeuille(null); navigation.navigate("Trouvailles"); } };
  const seance = () => { setFeuille(null); navigation.navigate("NewSession"); };
  const aller = (v: Vers) => { if ("seance" in v) seance(); else if ("feuille" in v) setFeuille({ nom: v.feuille }); else raconter(v.action); };
  const soin = Boolean(useConvalescence().depuis);
  /** What someone says. If they have something to show, it is that: the moment is lived once. The game only gets the sentence, never a session. */
  function motDe(id: string): string {
    if (!vue) return "";
    const m = ecranDit(vue).moment;
    if (m?.qui === id && jouer({ v: "vivre", id: m.id })) return m.texte;
    // Someone recovering is not taken back in time.
    const long = soin ? null : village.long(id);
    if (long) { village.retenir({ longs: [{ id: long.id, jour: vue.jour }] }); return long.texte; }
    const seances = [...active].sort((a, b) => Date.parse(b.date) - Date.parse(a.date)).map(VillagePhrases.seanceDeTitan).filter(Boolean), p = VillagePhrases.phrase({ habitant: id, derniere: seances[0] ?? null, historique: seances.slice(1), jour: vue.jour, dites: vue.dites, langue: voix() });
    village.aVu({ dite: p.id });
    return p.texte;
  }
  const parler = (id: string) => setFeuille({ nom: "parler", id, dit: motDe(id) });

  // What the game receives: the village and its words. Nothing about the person, the account or a session.
  const [nouvelles, setNouvelles] = useState<string[] | null>(null);
  useEffect(() => { if (vue && focused && !la) setNouvelles((avant) => avant ?? nouvellesDe(vue)); if (!focused) setNouvelles(null); }, [vue, focused, la]);
  const { temps, neufs: courrier } = village;
  const etat = useMemo(() => vue && { etat: vue.etat, jour: vue.jour, ecran: ecranDit(vue), vie: vieDite(vue.vie), evenements, calme, langue: getLocale(), textes: motsDuJeu(vue.ecran, nouvelles ?? [], soin, temps), courrier }, [vue, evenements, calme, nouvelles, soin, temps, courrier]);
  function entendre(m: JeuDit, repondre: Dire) {
    if (entendreArbre(m) || seul) return;
    if (m.type === "geste") {
      try { const r = village.agir(m.action); setEvenements(r.evenements); dire(r); } catch (e) { repondre("refus", { n: m.n, code: String((e as { code?: string })?.code ?? "INCONNU"), phrase: refusDit(e) }); }
    } else if (m.type === "parler") {
      if (vue?.ecran.gens.includes(m.id)) repondre("parole", { id: m.id, texte: motDe(m.id) });
    } else if (m.type === "ouvrir") {
      if (m.quoi === "seance") seance(); else if (m.quoi === "souvenirs") void entrerDansArbre(() => repondre("souvenirs", { entree: null })); else if (m.quoi === "taniere") taniere(); else if (m.quoi === "boite") void ouvrirBoite(); else if (m.quoi === "liste") setVoulue(true); else setFeuille({ nom: m.quoi as Nom });
    } else if (m.type === "vu" && vue) {
      if (m.nouvelles) village.raconte();
      village.aVu({ change: vue.vie.change?.id === m.change ? vue.vie.change : undefined, surprises: vue.vie.surprises.filter((s) => m.surprises?.includes(s.id)), dite: m.dite });
    }
  }

  return (
    <SpaceProvider space="aventure">
      <View style={styles.root} testID="village">
        <View style={{ paddingTop: insets.top }}>
          <View style={styles.barre}>
            <View style={styles.titre}><Txt as="screen" testID="village-titre">{t(arbre?.la || seul ? "village.arbre.titre" : "village.titre")}</Txt>{vue && la && !arbre ? <Txt as="label" testID="village-pieces">{t("village.pieces", { count: vue.ecran.pieces })}</Txt> : null}</View>
            {arbre?.la || seul ? null : <>
            {vue ? <IconButton icon={la ? "map" : "menu"} label={t(la ? "village.versJeu" : "village.versListe")} onPress={() => { setCasse(false); setVoulue(!la); }} testID="village-basculer" /> : null}
            <IconButton icon="journal" label={t("adventure.map.carnet")} onPress={() => navigation.navigate("Carnet")} testID="village-carnet" />
            {after}
            </>}
          </View>
          <OfflineBanner />
          <AnnonceBanner />
        </View>
        {!vue ? <Absent statut={statut} relire={relire} />
          : seul && plante && focused ? <JeuVillage key={arbre?.simple ? "arbre-liste" : "arbre"} titre={t("village.arbre.titre")} etat={VIDE} arbre={plante} onDit={entendre} onPanne={() => arbreRate()} onArbreRate={arbreRate} />
          : la || voulue === null ? <Liste village={village} vue={vue} vers={aller} ouvrir={(nom) => setFeuille({ nom })} arbre={() => void entrerDansArbre()} taniere={taniere} boite={() => void ouvrirBoite()} faire={raconter} rouvrir={casse ? () => { setCasse(false); setVoulue(false); } : null} />
          // The coins are counted in the game: once on the screen. Leaving the tab takes the view away: its memory goes back to the phone. The village itself is not in it.
          : focused ? <JeuVillage titre={t("village.cadre")} etat={etat!} onDit={entendre} arbre={plante} onArbreRate={arbreRate} onPanne={() => { setCasse(true); if (arbre) arbreRate(); }} onDebout={(ids) => { dessine.current = ids; }} /> : null}
        <MessagePlace active={focused} />
        {vue && feuille ? <Feuilles key={feuille.nom} feuille={feuille} village={village} vue={vue} page={ouvrirPage} versSeance={versSeance} versPlus={() => { setFeuille(null); navigation.navigate("TitanPlus"); }} versLien={(href) => { setFeuille(null); ouvrirPageDeTitan(navigation, href); }} fermer={() => setFeuille(null)} faire={raconter} parler={parler} ouvrir={(nom, id) => setFeuille({ nom, id })} taniere={taniere} /> : null}
      </View>
    </SpaceProvider>
  );
}

function Absent({ statut, relire }: { statut: Village["statut"]; relire: () => void }) {
  if (statut !== "erreur") return <View style={styles.page} testID="village-attente" accessibilityState={{ busy: true }} />;
  return <View style={styles.page} testID="village-absent"><View accessibilityLiveRegion="polite"><Txt>{t("village.absent")}</Txt></View><Button label={t("common.retry")} onPress={relire} testID="village-relire" /></View>;
}

/** Everything there is to do today. One strong button; the rest are rows. */
function Liste({ village, vue, vers, ouvrir, boite, arbre, taniere, faire, rouvrir }: { boite: () => void; arbre: () => void; taniere: () => void; /** The game stopped by itself: the only way back is a touch, so a phone short of memory never loops. */ rouvrir: (() => void) | null; village: Village; vue: VueVillage; vers: (v: Vers) => void; ouvrir: (n: Nom) => void; faire: (a: VillageAction) => void }) {
  const renard = useTrouvaillesDuRenard(), carnet = renard && !renard.attente ? renard.etat.carnet : null, neuve = carnet ? renard!.neuves.at(-1) : undefined;
  const x = vue.ecran, soin = Boolean(useConvalescence().depuis), g = geste(x, soin), [dites] = useState(() => nouvellesDe(vue)), dit = useRef(false);
  useEffect(() => {
    if (dit.current) return;
    dit.current = true;
    if (vue.vie.change) village.aVu({ change: vue.vie.change });
    village.raconte();
  }, [village, vue]);
  // The first whole reading gives everything the fox had already brought: only what comes next is new.
  useEffect(() => { renard?.retenir(); }, [renard]);
  const rangs = [
    x.attaque && (!x.attaque.la || x.attaque.passent > 0 || x.attaque.pieges.length > 0) ? { id: "vague", title: x.attaque.la ? t("village.vague.titre") : t(x.attaque.grande ? "village.rang.approcheGrande" : "village.rang.approche", { jour: jourProche(x.attaque.arrive, vue.jour) }), detail: presage(x.attaque), onPress: () => ouvrir("vague") } : null,
    x.degats ? { id: "reparer", title: t("village.reparer.titre"), detail: x.degats.choses.length > VillageListe.ENTIERS ? t("village.reparer.nombre", { count: x.degats.choses.length }) : liste(x.degats.choses.map((c) => c.id)), onPress: () => ouvrir("reparer") } : null,
    x.quete ? x.quete.etat === "offerte" ? { id: "quete", title: t("village.rang.quete"), detail: t("village.quete.phrase", { count: x.quete.but }), onPress: () => ouvrir("quete") } : { id: "quete-prise", title: t("village.rang.quetePrise"), detail: t("village.rang.queteFait", { n: x.quete.fait, de: x.quete.but }) } : null,
    x.expedition?.dehors.length ? { id: "dehors", title: t("village.rang.dehors"), detail: t("village.rang.dehorsDetail", { count: x.expedition.dehors[0]! }) } : null,
    x.expedition?.libre ? { id: "partir", title: t("village.rang.partir"), detail: t("village.rang.partirDetail", { count: VillageMoteur.EXPEDITION_JOURS }), chevron: false, onPress: () => faire({ v: "partir" }) } : null,
    { id: "boite", title: t("village.rang.boite"), ...(village.neufs ? { alert: t("village.rang.boiteNeuf", { count: village.neufs }) } : { detail: t("village.rang.boiteRien") }), onPress: boite },
    { id: "gens", title: t("village.rang.gens"), ...(x.moment ? { alert: t("village.rang.moment", { nom: habitant(x.moment.qui).nom }) } : { detail: t("village.rang.gensNombre", { count: x.gens.length }) }), onPress: () => ouvrir("gens") },
    { id: "arbre", title: t("village.rang.arbre"), detail: t("village.rang.arbreDetail"), onPress: arbre },
    x.batiments.some((b) => b.id === "renard" && b.niveau) ? { id: "taniere", title: nomDe("renard"), ...(neuve ? { alert: t("village.rang.taniereNeuve", { nom: nomTrouvaille(neuve) }) } : carnet?.entier ? { detail: t("village.rang.taniere", { n: carnet.total, sur: carnet.sur }) } : {}), onPress: taniere } : null,
    x.geste.genre !== "choisir" ? { id: "batir", title: t("village.rang.batiments"), detail: t("village.rang.batimentsDetail", { n: x.batiments.filter((b) => b.niveau).length, de: x.batiments.length }), onPress: () => ouvrir("batir") } : null,
    !(x.pause && x.malus?.quoi !== "pacte") ? { id: "autres", title: t("village.rang.autres"), detail: t(x.pacte || x.malus?.quoi === "pacte" ? "village.rang.autresPacte" : "village.rang.autresPause"), onPress: () => ouvrir("autres") } : null,
  ].filter((r) => r !== null);
  return (
    <ScrollView contentContainerStyle={styles.page} testID="village-liste">
      {rouvrir ? <View accessibilityLiveRegion="polite"><ListRow title={t("village.rang.rouvrir")} detail={t("village.rang.rouvrirDetail")} onPress={rouvrir} last testID="village-rouvrir" /></View> : null}
      {dites.length ? <View style={{ gap: 8 }} testID="village-nouvelles">{dites.map((d) => <Txt key={d}>{d}</Txt>)}</View> : null}
      <View style={{ gap: 8 }} testID={`village-geste-${x.geste.genre}`}>
        <Txt as="section">{g.titre}</Txt><Txt as="secondary">{g.phrase}</Txt>
        <Button label={g.bouton} session={"seance" in g.vers} onPress={() => vers(g.vers)} style={{ marginTop: 8 }} testID="village-geste" />
      </View>
      <View>{rangs.map(({ id, ...r }, i) => <ListRow key={id} {...r} alertTone="default" last={i === rangs.length - 1} testID={`village-rang-${id}`} />)}</View>
      {vue.attend ? <View accessibilityLiveRegion="polite"><Txt as="secondary" testID="village-attend">{t("village.attend", { count: vue.attend })}</Txt></View> : null}
    </ScrollView>
  );
}

function Feuilles({ feuille: { nom, id, dit }, village, vue, fermer, faire, parler, ouvrir, taniere, page, versSeance, versPlus, versLien }: { village: Village; page: (jour: string) => void; versSeance: (id: string) => void; versPlus: () => void; versLien: (href: string) => void; taniere: () => void; feuille: { nom: Nom; id?: string; dit?: string }; vue: VueVillage; fermer: () => void; faire: (a: VillageAction) => void; parler: (id: string) => void; ouvrir: (nom: Nom, id?: string) => void }) {
  const [paie, setPaie] = useState<Paiement | null>(null);
  const x = vue.ecran, pieces = (n: number) => t("village.pieces", { count: n });
  const cadre = (titre: string, contenu: ReactNode) => <AdventureSheet visible title={titre} onClose={fermer}>{contenu}</AdventureSheet>;
  const paye = (cle: string, titre: string, prix: number, manque: number, action: VillageAction, detail?: string) => <ListRow key={cle} title={titre} detail={manque ? t("village.bati.manque", { count: manque }) : detail} note={pieces(prix)} onPress={manque ? undefined : () => setPaie({ titre, prix, action })} testID={`village-${cle}`} />;
  // A repair is paid in two touches: its row, then this button that says the price again.
  if (paie) return cadre(paie.titre, <View style={{ gap: 8 }}><Txt as="section">{paie.dit ?? t(paie.action.v === "finir" ? "village.bati.finir" : "village.reparer.titre")}</Txt><Txt as="secondary">{t("village.geste.restera", { count: x.pieces - paie.prix })}</Txt>
    <Button label={t("village.geste.payer", { count: paie.prix })} onPress={() => faire(paie.action)} style={{ marginTop: 8 }} testID="village-payer" /></View>);
  // A building: what the next level brings, where it stands, and the only button that spends. A row touched by mistake costs nothing.
  if (nom === "fiche") {
    const f = ficheDe(x.batiments.find((y) => y.id === id)!, village.temps);
    return cadre(f.titre, <View style={{ gap: 8 }}><Txt as="section" testID="village-effet">{f.dit}</Txt><Txt as="secondary">{f.ou}</Txt>{f.manque ? <Txt as="secondary" testID="village-manque">{[f.prix && pieces(f.prix), f.manque].filter(Boolean).join(". ")}</Txt> : null}{f.temps ? <Txt as="secondary" testID="village-temps">{f.temps}</Txt> : null}{f.alerte ? <Txt as="secondary" testID="village-fragile">{f.alerte}</Txt> : null}
      {f.bouton ? <Button label={f.bouton} onPress={() => faire({ v: "batir", id: id! })} style={{ marginTop: 8 }} testID="village-construire" /> : null}
      {id === "renard" && x.batiments.some((b) => b.id === id && b.niveau) ? <Button kind="secondary" label={t("village.bati.trouvailles")} onPress={taniere} testID="village-trouvailles" /> : null}</View>);
  }
  const lointains = x.batiments.filter((b) => b.non !== null && b.attend?.habitant);
  const ligneBatiment = (b: (typeof x.batiments)[number], last: boolean, detail = detailBatiment(b)) => <ListRow key={b.id} title={nomDe(b.id)} detail={detail} note={b.vers && !b.attend ? pieces(b.prix) : undefined} onPress={() => ouvrir("fiche", b.id)} last={last} testID={`village-batir-${b.id}`} />;
  // Those that wait for a villager: one reason for all, said once.
  if (nom === "autresBatiments") return cadre(t("village.bati.autresDetail"), <>{lointains.map((b, i) => ligneBatiment(b, i === lointains.length - 1, sert(b.id)))}</>);
  if (nom === "batir") {
    const rang = (b: (typeof x.batiments)[number]) => (b.non === null ? 0 : b.attend ? 2 : b.vers ? 1 : 3), reunis = lointains.length > 1;
    const tous = x.batiments.filter((b) => !reunis || !lointains.includes(b)).sort((a, b) => rang(a) - rang(b) || Number(b.commence) - Number(a.commence));
    return cadre(t("village.rang.batiments"), <>
      {x.finir.map((r) => paye(`finir-${r.id}`, nomDe(r.id), r.prix, r.manque, { v: "finir", id: r.id }, t("village.bati.finir")))}
      {tous.map((b, i) => ligneBatiment(b, !reunis && i === tous.length - 1))}
      {reunis ? <ListRow title={t("village.bati.autres", { n: lointains.length })} detail={t("village.bati.autresDetail")} onPress={() => ouvrir("autresBatiments")} last testID="village-batir-autres" /> : null}
    </>);
  }
  // The wave announced: what comes, how it will go, and three traps, offered only when they help. A trap is taken back at its price.
  if (nom === "vague") {
    const a = x.attaque;
    if (!a) return cadre(t("village.vague.titre"), <Txt>{t("village.non.autre")}</Txt>);
    const complet = a.offres.some((o) => o.non === "COMPLET"), offres = complet ? [] : a.offres, achat = parade(a);
    return cadre(t("village.vague.titre"), <>
      <View style={{ gap: 8 }}><Txt as="section" testID="village-presage">{presage(a)}</Txt>
        <Txt as="secondary">{[t("village.vague.nombre", { count: a.ombres }), a.cout ? t("village.vague.cout", { count: a.cout }) : "", complet ? t("village.vague.complet") : a.passent && !a.vente ? t("village.vague.thais") : ""].filter(Boolean).join(" ")}</Txt>
        {achat ? <Txt testID="village-parade">{achat.dit}</Txt> : null}
        {achat?.manque ? <Txt as="secondary">{achat.manque}</Txt> : null}</View>
      {achat && !achat.manque ? <Button label={achat.bouton} onPress={() => faire({ v: "parer", pieges: a.parade!.pieges })} testID="village-parer" /> : null}
      {offres.map((o, i) => <ListRow key={o.id} title={piege(o.id)} detail={o.manque && !["peu", "forge"].includes(o.effet.cle) ? t("village.bati.manque", { count: o.manque }) : effetPiege(o)} note={pieces(o.prix)} onPress={o.non ? undefined : () => setPaie({ titre: piege(o.id), prix: o.prix, action: { v: "poser", piege: o.id }, dit: effetPiege(o) })} last={i === offres.length - 1 && !a.pieges.length} testID={`village-piege-${o.id}`} />)}
      {a.pieges.map((p, i) => <ListRow key={`pose-${i}`} title={t("village.vague.reprendre", { nom: dedans(piege(p)) })} note={pieces(VillageMoteur.PIEGES[p]!.prix)} chevron={false} onPress={() => faire({ v: "retirer", piege: p })} last={i === a.pieges.length - 1} testID={`village-retirer-${p}`} />)}
    </>);
  }
  if (nom === "reparer") {
    const d = x.degats;
    if (!d) return cadre(t("village.reparer.titre"), <Txt>{t("village.reparer.fait")}</Txt>);
    const suite = [t("village.reparer.ouvert", { count: d.aide }), d.plusTard ? t("village.reparer.plusTard", { count: d.plusTard }) : ""].filter(Boolean).join(" ");
    return cadre(t("village.reparer.titre"), <>
      {d.dabord ? <ListRow title={t("village.reparer.dabord")} detail={t("village.reparer.dabordDetail")} onPress={() => ouvrir("fiche", d.dabord!)} testID="village-dabord" /> : null}
      {d.tout && d.tout.n > 1 ? paye("reparer-tout", t(d.tout.n < d.choses.length ? "village.reparer.peux" : "village.reparer.tout"), d.tout.prix, 0, { v: "reparer" }, d.tout.garde ? t("village.reparer.garde", { count: d.tout.garde }) : d.tout.n < d.choses.length ? t("village.reparer.sur", { n: d.tout.n, de: d.choses.length }) : undefined) : null}
      {d.choses.map((c) => paye(`reparer-${c.id}`, nomDe(c.id), c.prix, c.manque, { v: "reparer", id: c.id }))}
      {d.laisse ? null : <ListRow title={t("village.reparer.laisser")} detail={suite} chevron={false} onPress={() => faire({ v: "laisser" })} last testID="village-laisser" />}
    </>);
  }
  if (nom === "gens") return cadre(t("village.rang.gens"), x.gens.map((g, i) => <ListRow key={g} title={habitant(g).nom} detail={metier(g)} alert={x.moment?.qui === g ? t("village.rang.moment", { nom: habitant(g).nom }) : undefined} alertTone="default" onPress={() => parler(g)} last={i === x.gens.length - 1} testID={`village-gens-${g}`} />));
  if (nom === "parler") {
    // The register: free, and only for who has arrived.
    const r = village.fiche(id!);
    return cadre(habitant(id!).nom, <><View style={{ gap: 8 }}><Txt as="secondary">{metier(id!)}</Txt><Txt as="section" testID="village-dit">{dit}</Txt>{r ? <Txt as="secondary" testID="village-registre">{`${r.nom} ${r.caractere}. ${r.depuis}.`}</Txt> : null}</View>
      {r ? <View>{r.evenements.map((e, i) => <ListRow key={`${e.jour}-${i}`} title={e.titre} note={dateDe(e.jour, vue.jour)} last={i === r.evenements.length - 1} />)}</View> : null}</>);
  }
  if (nom === "boite") return cadre(t("village.rang.boite"), <Boite village={village} jour={vue.jour} anciens={id === "anciens"} lire={(c) => ouvrir("courrier", c)} />);
  if (nom === "courrier") {
    const c = village.courrier().find((y) => y.id === id);
    return cadre(c ? titreCourrier(c) : t("village.rang.boite"), c ? <Lettre key={c.id} c={c} village={village} jour={vue.jour} tout={() => ouvrir("boite", c.recent ? undefined : "anciens")} versLien={versLien} /> : <Txt>{t("village.courrier.vide")}</Txt>);
  }
  if (nom === "page") {
    const pages = village.album(), i = pages.findIndex((p) => p.jour === id), p = pages[i];
    if (!p) return cadre(t("village.album.titre"), <Txt>{t("village.non.autre")}</Txt>);
    const avant = pages[i - 1], apres = p.ouverte ? pages[i + 1] : undefined;
    const voisines = avant || apres ? <View style={styles.pages}>{avant ? <Button kind="text" label={t("village.album.avant")} onPress={() => page(avant.jour)} testID="village-page-avant" /> : <View />}{apres ? <Button kind="text" label={t("village.album.apres")} onPress={() => page(apres.jour)} testID="village-page-apres" /> : null}</View> : null;
    // The only invitation to TITAN+ of the whole village. An iPhone that sells nothing keeps the sentence without its button.
    if (!p.ouverte) return cadre(t("village.album.titre"), <View style={{ gap: 8 }}><Txt as="section" testID="village-page-fermee">{t("village.album.plus")}</Txt><Txt as="secondary">{t("village.album.plusDetail")}</Txt>
      {offreVisible(false) ? <Button label={t("village.album.voirPlus")} onPress={versPlus} style={{ marginTop: 8 }} testID="village-voir-plus" /> : null}{voisines}</View>);
    return cadre(p.titre, <View style={{ gap: 8 }}><Txt as="secondary">{dateDe(p.jour, vue.jour)}</Txt><Txt as="section" testID="village-page">{p.phrase}</Txt>
      {p.seance ? <Button kind="secondary" label={t("village.album.seance")} onPress={() => versSeance(p.seance!)} style={{ marginTop: 8 }} testID="village-page-seance" /> : null}{voisines}</View>);
  }
  if (nom === "quete") {
    if (x.quete?.etat !== "offerte") return cadre(t("village.rang.quete"), <Txt>{t("village.non.autre")}</Txt>);
    return cadre(t("village.rang.quete"), <View style={{ gap: 8 }}><Txt as="section">{t("village.quete.phrase", { count: x.quete.but })}</Txt><Txt as="secondary">{t("village.quete.aide")}</Txt>
      <Button label={t("village.quete.oui")} onPress={() => faire({ v: "accepter" })} style={{ marginTop: 8 }} testID="village-accepter" /><Button kind="text" label={t("village.quete.non")} onPress={() => faire({ v: "refuser" })} testID="village-refuser" /></View>);
  }
  return cadre(t("village.rang.autres"), <>
    {x.malus?.quoi === "pacte" ? <ListRow title={t("village.autres.rompre")} detail={t("village.autres.rompreDetail")} chevron={false} onPress={() => faire({ v: "lever" })} testID="village-rompre" /> : x.pacte ? <ListRow title={t("village.autres.pacte")} detail={t("village.autres.pacteDetail")} chevron={false} onPress={() => faire({ v: "pactiser" })} testID="village-pacte" /> : null}
    {x.pause ? null : <ListRow title={t("village.autres.pause")} detail={t("village.autres.pauseDetail")} chevron={false} onPress={() => faire({ v: "pause" })} last testID="village-pause" />}
  </>);
}

/** The mail of the last two weeks, the latest first; the rest waits behind one button. The words are written again each time: a session taken away corrects what spoke of it. */
function Boite({ village, jour, lire, anciens }: { village: Village; jour: string; lire: (id: string) => void; anciens: boolean }) {
  const la = village.courrier(), [tout, setTout] = useState(anciens), vieux = tout ? 0 : la.filter((c) => !c.recent).length, vus = vieux ? la.filter((c) => c.recent) : la;
  return <>
    {vus.map((c, i) => <ListRow key={c.id} title={titreCourrier(c)} note={c.neuf ? dateDe(c.jour, jour) : undefined} detail={c.neuf ? undefined : dateDe(c.jour, jour)} alert={c.neuf ? t("village.courrier.neuf") : undefined} alertTone="default" onPress={() => lire(c.id)} last={i === vus.length - 1} testID={`village-courrier-${c.id}`} />)}
    {vus.length ? null : <Txt testID="village-courrier-vide">{t(vieux ? "village.rang.boiteRien" : "village.courrier.vide")}</Txt>}
    {vieux ? <Button kind="text" label={t("village.courrier.anciens")} onPress={() => setTout(true)} testID="village-courrier-anciens" /> : null}
  </>;
}
/** One letter. An answer is given once, and whoever wrote will remember it. */
function Lettre({ c, village, jour, tout, versLien }: { c: VillageCourrierRecu; village: Village; jour: string; tout: () => void; versLien: (href: string) => void }) {
  const { courrierVu, retenir } = village, ouvert = useRef(c);
  useEffect(() => { courrierVu(ouvert.current); }, [courrierVu]);
  const choisi = c.choix?.find((r) => r.id === c.choisi);
  return (
    <View style={{ gap: 16 }}>
      <Txt as="secondary">{dateDe(c.jour, jour)}</Txt>
      <View style={{ gap: 12 }} testID="village-lettre">{c.texte.split(/\n+/).map((p, i) => <Txt key={i}>{p}</Txt>)}</View>
      <View style={{ gap: 8 }}>
        <View accessibilityLiveRegion="polite">{choisi ? <Txt as="secondary" testID="village-choisi">{t("village.courrier.reponse", { texte: choisi.texte })}</Txt> : null}</View>
        {!choisi && c.lettre ? c.choix?.map((r) => <Button key={r.id} kind="secondary" label={r.texte} onPress={() => retenir({ lettres: [{ id: c.lettre!, jour: c.jour, choix: r.id }] })} testID={`village-repondre-${r.id}`} />) : null}
        {c.lien ? <Button label={c.lien.libelle} onPress={() => versLien(c.lien!.href)} testID="village-lien" /> : null}
        <Button kind="text" label={t("village.courrier.tout")} onPress={tout} testID="village-tout-courrier" />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  pages: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: 8, marginTop: 8 },
  root: { flex: 1, backgroundColor: colors.bg },
  barre: { flexDirection: "row", alignItems: "flex-start", gap: 4, minHeight: 56, paddingLeft: layout.margin, paddingRight: 8, paddingTop: (56 - TARGET) / 2 },
  titre: { flex: 1, paddingTop: (TARGET - 31) / 2 },
  page: { padding: layout.margin, gap: 24, maxWidth: 600, width: "100%" },
});
