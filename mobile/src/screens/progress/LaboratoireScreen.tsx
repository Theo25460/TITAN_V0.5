/* N7 : le laboratoire de performances. Une question à la fois : sa réponse, sur combien de séances elle repose, ce qui peut la fausser. Un
   écran par sport, une page par analyse, un éditeur simple ; le même que sur le site (js/app/laboratoire.js). Les nombres et les phrases
   viennent des modules communs ; un iPhone qui ne vend rien ne montre que ce qui s'ouvre. */
import { useIsFocused } from "@react-navigation/native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { randomUUID } from "expo-crypto";
import { useEffect, useLayoutEffect, useMemo, useState } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import { CoverageNote } from "../../components/CoverageNote";
import { Alert } from "../../components/Dialog";
import { Nommer } from "../../components/Nommer";
import { Screen } from "../../components/Screen";
import { ErrorState } from "../../components/States";
import { estAnalyse, Laboratoire, type AnalyseId, type Composition, type Disposition, type Options, type Resultat, type Semaines } from "../../core/laboratoire";
import { useAccords } from "../../data/accords";
import { useLogs, useProfile } from "../../data/hooks";
import { changerLabo, contexteLabo, useLabo, useSourceLabo, type Labo, type SourceLabo } from "../../data/laboratoire";
import { useEssaiLabo, type EssaiLabo } from "../../data/essaiLabo";
import { useLecture, type Lecture } from "../../data/lectureLabo";
import { formatDate, formatTime, t, useLocale } from "../../i18n";
import { askHealth } from "../../lib/askHealth";
import { Mots, T } from "../../lib/laboratoirePhrases";
import { offreVisible } from "../../lib/offreVisible";
import { useFiltre } from "../../lib/progresFiltre";
import type { RootParams } from "../../navigation/types";
import { layout } from "../../theme/tokens";
import { Button, IconButton } from "../../ui/Button";
import { Heading } from "../../ui/Charts";
import { Chip } from "../../ui/Controls";
import { useMessage } from "../../ui/Message";
import { ListRow, Section } from "../../ui/Rows";
import { LocalSheet } from "../../ui/Sheet";
import { Skeleton } from "../../ui/Skeleton";
import { Txt } from "../../ui/Txt";
import { Etiquette, EtiquetteSport, RangeeFiltres } from "./Filtres";
import { BilanLabo } from "./LaboBilan";
import { AutreReponse, ChoixLabo, Ecartees, ExempleLabo, FigureLabo, ReponseLabo, RepereLabo, type Gestes } from "./LaboMorceaux";
import { Valeurs } from "./Reponse";

const D = Laboratoire.disposition, NEUVE = "composer";
type Props = NativeStackScreenProps<RootParams, "Laboratoire">;

export function LaboratoireScreen({ navigation, route }: Props) {
  useLocale();
  const q = useLogs(), source = useSourceLabo(), labo = useLabo();
  const analyse = route.params?.analyse ?? "";
  const [filtre] = useFiltre(source.owner), faits = useMemo(() => Laboratoire.sports(source.logs), [source.logs]);
  // Le sport demandé, sinon celui de Progrès s'il est pratiqué, sinon le plus pratiqué.
  const [choisi, setChoisi] = useState<string | null | undefined>(route.params?.sport === "tous" ? null : route.params?.sport);
  const sport = choisi !== undefined ? choisi : filtre.sport && faits.includes(filtre.sport) ? filtre.sport : faits[0] ?? null;
  const composition = labo?.d.compositions.find((c) => c.id === analyse);
  const titre = !analyse ? T("titre") : estAnalyse(analyse) ? Mots.nomAnalyse(analyse) : composition?.nom ?? T("composer.titre");
  useLayoutEffect(() => { navigation.setOptions({ title: titre }); }, [navigation, titre]);
  const plus = useProfile().data?.is_elite === true, essai = useEssaiLabo(source.owner), commun = { source, labo: labo!, sport, plus, navigation, essai };
  const sports = useMemo(() => faits.map((s) => ({ sport: s, seances: source.logs.filter((l) => l.sport === s).length })), [faits, source.logs]);
  const etiquette = faits.length ? <EtiquetteSport sports={sports} sport={sport} onChange={setChoisi} /> : null;
  return (
    <Screen padded={false} refreshing={q.isRefetching} onRefresh={() => void q.refetch()}>
      {(q.isLoading && !q.data) || !labo ? <View style={styles.corps}><Skeleton rows={6} /></View>
        : q.error && !q.data ? <ErrorState error={q.error} onRetry={() => q.refetch()} />
        : !source.logs.length ? (
          <View style={styles.vide} testID="labo-vide">
            <Txt>{T("manque.seance")}</Txt>
            <Button session icon="plus" label={T("action.noter")} onPress={() => navigation.navigate("NewSession")} testID="labo-noter" />
          </View>
        )
        : !analyse ? <Accueil {...commun} etiquette={etiquette} couverture={<CoverageNote coverage={q.coverage} loading={q.isFetching} />} />
        : estAnalyse(analyse) ? <UneAnalyse key={`${analyse}|${sport}`} {...commun} id={analyse} etiquette={etiquette} />
        : <Composer {...commun} id={analyse} />}
    </Screen>
  );
}

type Commun = { source: SourceLabo; labo: Labo; sport: string | null; plus: boolean; navigation: Props["navigation"]; essai: EssaiLabo };
const ouverte = (id: AnalyseId, plus: boolean) => plus || Laboratoire.ANALYSES[id].acces === "libre";
/** N10 : hors TITAN+, une seule analyse fermée s'essaie, un jour, sur ses propres séances. */
const essaie = (id: AnalyseId, plus: boolean, essai: EssaiLabo) => !ouverte(id, plus) && essai.ouvre(id);
/** Changer un réglage : il se voit tout de suite ; ce qui empêche de le garder se dit. */
function useReglage(owner: string) {
  const dire = useMessage();
  return async (faire: (d: Disposition) => Disposition): Promise<boolean> => {
    try { await changerLabo(owner, faire); return true; } catch (e) { dire({ text: T((e as Error)?.message === "TROP_DE_VUES" ? "composer.limite" : "garde.rate") }); return false; }
  };
}
/** What the account allows of its health data: when it changes, so does what is computed. */
const useSante = () => { const { healthAgreed, healthRight } = useAccords(); return healthAgreed || healthRight; };
function useGestes(navigation: Props["navigation"], sport: string | null): Gestes {
  return { accord: () => void askHealth(), noter: () => (sport ? navigation.navigate("SessionForm", { sport }) : navigation.navigate("NewSession")), planning: () => navigation.navigate("Plan") };
}
function Periode({ labo, sport }: { labo: Labo; sport: string | null }) {
  const garder = useReglage(labo.owner);
  return (
    <Etiquette titre={T("choisirPeriode")} options={Laboratoire.PERIODES.map((n) => ({ id: String(n), nom: T(`periodes.${n}`) }))} valeur={String(D.periodeDe(labo.d, sport))}
      onChange={(n) => void garder((d) => D.choisirPeriode(d, sport, Number(n) as Semaines))} testID="labo-periode" />
  );
}

/* ---------- L'accueil d'un sport ---------- */
function Accueil({ source, labo, sport, plus, navigation, essai, etiquette, couverture }: Commun & { etiquette: React.ReactNode; couverture: React.ReactNode }) {
  const sante = useSante(), devant = useIsFocused(), semaines = D.periodeDe(labo.d, sport), gestes = useGestes(navigation, sport);
  // sante : un accord donné ou retiré change ce qui se calcule.
  const [r, ...autres] = useMemo(() => D.trois(labo.d, sport, { plus, calculer: (id) => Laboratoire.analyser(id, contexteLabo(source, { sport, semaines, pour: id })) }), [source, labo, sport, semaines, plus, sante]); // eslint-disable-line react-hooks/exhaustive-deps
  const lit = [r!, ...autres].find((x) => Laboratoire.ANALYSES[x.id as AnalyseId].trace && !Laboratoire.SANS_SANTE.includes(x.manque?.cle ?? ""))?.id;
  const lecture = useLecture(source.owner, lit && devant ? contexteLabo(source, { sport, semaines }) : null);
  const ouvrir = (id: string) => navigation.push("Laboratoire", { sport: sport ?? "tous", analyse: id });
  const versPage = (id: string) => <IconButton icon="chevron" label={T("ouvrir", { nom: Mots.nomAnalyse(id) })} onPress={() => ouvrir(id)} testID={`labo-ouvrir-${id}`} />;
  return (
    <>
      <RangeeFiltres>{etiquette}<Periode labo={labo} sport={sport} /></RangeeFiltres>
      <View style={styles.corps} testID="laboratoire">
        {couverture}
        <View style={styles.premiere} testID={`labo-premiere-${r!.id}`}>
          <FigureLabo r={r!} cycles={source.cycles} action={versPage(r!.id)} />
          <ReponseLabo r={r!} lecture={lit === r!.id ? lecture : null} gestes={gestes} />
        </View>
        {autres.map((x) => <AutreReponse key={x.id} r={x} cycles={source.cycles} lecture={lit === x.id ? lecture : null} action={versPage(x.id)} />)}
        <RepereLabo sport={sport} logs={source.logs} />
        <Liste source={source} labo={labo} sport={sport} plus={plus} essai={essai} onOuvrir={ouvrir} ids={plus ? [r!, ...autres].map((x) => x.id) : []} onPlus={() => navigation.navigate("TitanPlus")} />
      </View>
    </>
  );
}

/** Toutes les analyses du sport, les compositions gardées, l'éditeur et le bilan. */
function Liste({ source, labo, sport, plus, essai, ids, onOuvrir, onPlus }: Pick<Commun, "source" | "labo" | "sport" | "plus" | "essai"> & { ids: string[]; onOuvrir: (id: string) => void; onPlus: () => void }) {
  const [feuille, setFeuille] = useState<"" | "ranger" | "bilan" | "offre">(""), offre = offreVisible(plus), marque = (ferme: boolean) => (ferme ? T("plus") : undefined);
  const visibles = D.ordre(labo.d, sport, { plus }).filter((id) => offre || ouverte(id, plus));
  return (
    <Section>
      <View style={styles.tete}>
        <View style={styles.nom}><Txt as="section" beside={48}>{T("tesAnalyses")}</Txt></View>
        <IconButton icon="edit" label={T("rangerTitre")} onPress={() => setFeuille("ranger")} testID="labo-ranger" />
      </View>
      <View>
        {visibles.map((id) => <ListRow key={id} title={Mots.nomAnalyse(id)} note={essaie(id, plus, essai) ? T("essai.marque") : marque(!ouverte(id, plus))} onPress={() => onOuvrir(id)} testID={`labo-analyse-${id}`} />)}
        {labo.d.compositions.map((c) => <ListRow key={c.id} title={c.nom} note={offre ? marque(!plus) : undefined} onPress={() => onOuvrir(c.id)} testID={`labo-composition-${c.id}`} />)}
        {offre ? <ListRow title={T("composer.titre")} note={marque(!plus)} onPress={() => onOuvrir(NEUVE)} testID="labo-composer" /> : null}
        {offre ? <ListRow title={T("bilan.titre")} detail={T("bilan.detail")} note={marque(!plus)} onPress={() => setFeuille(plus ? "bilan" : "offre")} last testID="labo-bilan-ouvrir" /> : null}
      </View>
      <Ranger labo={labo} sport={sport} plus={plus} visible={feuille === "ranger"} onClose={() => setFeuille("")} />
      <BilanLabo source={source} labo={labo} sport={sport} ids={ids} visible={feuille === "bilan"} onClose={() => setFeuille("")} />
      <LocalSheet visible={feuille === "offre"} onClose={() => setFeuille("")} title={T("bilan.titre")}>
        <View style={{ gap: 16 }}><Txt>{T("bilan.offre")}</Txt><Button kind="secondary" label={T("voirPlus")} onPress={() => { setFeuille(""); onPlus(); }} testID="labo-bilan-plus" /></View>
      </LocalSheet>
    </Section>
  );
}

/** L'ordre des analyses de ce sport. Les trois premières sont à l'écran. */
function Ranger({ labo, sport, plus, visible, onClose }: Pick<Commun, "labo" | "sport" | "plus"> & { visible: boolean; onClose: () => void }) {
  const { fontScale } = useWindowDimensions();
  const garder = useReglage(labo.owner), offre = offreVisible(plus), ids = D.ordre(labo.d, sport, { plus }).filter((id) => offre || ouverte(id, plus));
  return (
    <LocalSheet visible={visible} onClose={onClose} title={T("rangerTitre")} tall={ids.length > 5}>
      <Txt as="secondary">{T("rangerAide")}</Txt>
      {visible ? ids.map((id, i) => {
        const nom = Mots.nomAnalyse(id), bouger = (geste: "monter" | "descendre", bout: boolean) => (
          <IconButton icon={geste === "monter" ? "up" : "down"} label={T(geste, { nom })} disabled={bout} onPress={() => void garder((d) => D.placer(d, sport, id, geste, { plus }))} testID={`labo-${geste}-${id}`} />
        );
        return (
          <View key={id} style={styles.rang} testID="labo-rang">
            <View style={[styles.rangNom, { flexBasis: 150 * Math.min(fontScale, 2) }]}><ListRow title={nom} note={ouverte(id, plus) ? undefined : T("plus")} last /></View>
            <View style={styles.fleches}>{bouger("monter", i === 0)}{bouger("descendre", i === ids.length - 1)}</View>
          </View>
        );
      }) : null}
    </LocalSheet>
  );
}

/* ---------- La page d'une analyse ---------- */
function Offre({ id, sport, question, detail, navigation, onEssai }: { id: Resultat["id"]; sport: string | null; question: string; detail: string; navigation: Props["navigation"]; /** L'essai n'a pas encore servi. */ onEssai?: () => void }) {
  return (
    <View style={styles.premiere} testID="labo-offre">
      <Heading sentence={question} detail={detail} />
      <ExempleLabo id={id} sport={sport} />
      <Txt as="row">{T("offre.titre")}</Txt>
      <Txt as="secondary">{T("offre.rassure")}</Txt>
      {onEssai ? <Txt as="secondary">{T("essai.regle")}</Txt> : null}
      {onEssai ? <Button label={T("essai.bouton")} onPress={onEssai} testID="labo-essayer" /> : null}
      {offreVisible(false) ? <Button kind="secondary" label={T("voirPlus")} onPress={() => navigation.navigate("TitanPlus")} testID="labo-plus" /> : null}
    </View>
  );
}

/** Où en est l'essai : sa fin, ou ce qui le fera commencer. */
function DitEssai({ essai, navigation }: Pick<Commun, "essai" | "navigation">) {
  return (
    <View style={{ gap: 4 }} testID="labo-essai">
      <Txt as="secondary">{essai.fin ? T("essai.encours", { jour: formatDate(essai.fin, { day: "numeric", month: "long" }), heure: formatTime(essai.fin) }) : T("essai.attente")}</Txt>
      <Button kind="text" label={T("voirPlus")} onPress={() => navigation.navigate("TitanPlus")} testID="labo-plus" />
    </View>
  );
}

function UneAnalyse({ source, labo, sport, plus, navigation, essai, id, etiquette }: Commun & { id: AnalyseId; etiquette: React.ReactNode }) {
  const sante = useSante(), devant = useIsFocused(), semaines = D.periodeDe(labo.d, sport), gestes = useGestes(navigation, sport);
  const [options, setOptions] = useState<Options>({}), [compare, setCompare] = useState(false);
  const ici = Laboratoire.pour(sport).includes(id), aLEssai = essaie(id, plus, essai) && offreVisible(false), libre = ouverte(id, plus) || aLEssai, regle = Laboratoire.ANALYSES[id], comparer = compare && plus && regle.comparer === true, cycle = typeof options.cycle === "string" ? options.cycle : undefined;
  const r = useMemo(() => (ici && libre ? Laboratoire.analyser(id, contexteLabo(source, { sport, semaines, pour: id, options, cycle, comparer })) : null), [source, labo, sport, semaines, id, options, cycle, comparer, ici, libre, sante]); // eslint-disable-line react-hooks/exhaustive-deps
  const lecture = useLecture(source.owner, r && regle.trace && devant && !Laboratoire.SANS_SANTE.includes(r.manque?.cle ?? "") ? contexteLabo(source, { sport, semaines, comparer }) : null);
  const repond = aLEssai && !!r && r.etat !== "rien" && r.etat !== "refus", dire = useMessage();
  useEffect(() => { if (repond) essai.constater(id); });
  const essayer = async () => { if (!(await essai.commencer(id))) dire({ text: T("garde.rate") }); };
  if (!r) return (
    <>
      <RangeeFiltres>{etiquette}</RangeeFiltres>
      <View style={styles.corps}>
        {ici ? <Offre id={id} sport={sport} question={T(`analyses.${id}.question`)} detail={T(`analyses.${id}.court`)} navigation={navigation} onEssai={essai.possible && offreVisible(false) ? () => void essayer() : undefined} />
          : <View style={styles.pasIci} testID="labo-pas-ici"><Txt>{T("pasIci")}</Txt><Button kind="secondary" label={T("titre")} onPress={() => navigation.popTo("Laboratoire", { sport: sport ?? "tous" })} testID="labo-retour" /></View>}
      </View>
    </>
  );
  return (
    <>
      <RangeeFiltres>
        {etiquette}
        {id === "rythme" ? null : <Periode labo={labo} sport={sport} />}
        {Mots.choix(r, { cycles: id === "cycle" ? source.cycles : [], cycle }).map((c) => <ChoixLabo key={c.id} c={c} onChange={(quoi, v) => setOptions((o) => Mots.choisir(o, quoi, v))} />)}
        {plus && regle.comparer && (compare || r.etat !== "rien") ? <Chip label={T("comparer")} selected={compare} onPress={() => setCompare(!compare)} testID="labo-comparer" /> : null}
      </RangeeFiltres>
      <View style={styles.corps} testID="labo-analyse">
        <View style={styles.premiere}>
          <FigureLabo r={r} cycles={source.cycles} />
          <ReponseLabo r={r} lecture={lecture} gestes={gestes} />
          {aLEssai ? <DitEssai essai={essai} navigation={navigation} /> : null}
        </View>
        <Base r={r} source={source} labo={labo} sport={sport} plus={plus} navigation={navigation} essai={essai} id={id} />
      </View>
    </>
  );
}

/** Sur quoi la réponse repose : ses points, ce qui est laissé de côté, ses valeurs, ses séances. */
function Base({ r, labo, sport, plus, navigation, essai, id }: Commun & { r: Resultat; id: AnalyseId }) {
  const garder = useReglage(labo.owner), dire = useMessage(), d = Mots.dire(r), points = Mots.points(r), premiere = essaie(id, plus, essai) || D.ordre(labo.d, sport, { plus })[0] === id;
  const comparer = Laboratoire.ANALYSES[id].comparer && !plus && offreVisible(false), repose = points || d.ecartees.length || r.dessin || r.seances.length;
  const premier = async () => { if (await garder((x) => D.placer(x, sport, id, "epingler", { plus }))) dire({ text: T("epinglee", { nom: Mots.nomAnalyse(id) }) }); };
  // Les meilleurs efforts viennent de quelques sorties, parmi toutes celles qui sont lues.
  const combien = r.seances.length, seances = id === "efforts" ? T("sortiesEfforts", { n: combien }) : t("common.sessions", { count: combien });
  const rangees = [
    r.dessin && ((last: boolean) => <ToutesLesValeurs key="valeurs" r={r} nom={Mots.nomAnalyse(id)} last={last} />),
    combien > 0 && ((last: boolean) => <ListRow key="seances" title={seances} onPress={() => navigation.navigate("Journal", { seances: r.seances })} last={last} testID="labo-seances" />),
    comparer && ((last: boolean) => <ListRow key="comparer" title={T("comparaison.plus")} onPress={() => navigation.navigate("TitanPlus")} last={last} testID="labo-comparer-plus" />),
    !premiere && ((last: boolean) => <ListRow key="premier" title={T("premier")} chevron={false} onPress={() => void premier()} last={last} testID="labo-premier" />),
  ].filter((x): x is (last: boolean) => React.JSX.Element => !!x);
  if (!repose && !rangees.length) return null;
  return (
    <Section title={repose ? T("base.titre") : undefined}>
      {points ? <Txt as="secondary">{points}</Txt> : null}
      <Ecartees d={d} />
      <View>
        {rangees.map((rangee, k) => rangee(k === rangees.length - 1))}
      </View>
    </Section>
  );
}
function ToutesLesValeurs({ r, nom, last = false }: { r: Resultat; nom: string; last?: boolean }) {
  const [ouvert, setOuvert] = useState(false);
  return (
    <>
      <ListRow title={T("valeurs")} onPress={() => setOuvert(true)} last={last} testID="labo-valeurs" />
      <LocalSheet visible={ouvert} onClose={() => setOuvert(false)} tall title={T("valeurs")}>{ouvert ? <Valeurs titre={T("valeursDe", { nom })} lignes={Mots.rangs(r).map(([n, valeur]) => ({ nom: n, valeur }))} /> : null}</LocalSheet>
    </>
  );
}

/* ---------- Composer ---------- */
function Composer({ source, labo, sport, plus, navigation, id }: Commun & { id: string }) {
  const c = labo.d.compositions.find((x) => x.id === id), sante = useSante(), garder = useReglage(labo.owner), dire = useMessage(), gestes = useGestes(navigation, sport);
  const [def, setDef] = useState<Composition>(() => c?.def ?? { x: "temps", y: "duree", filtres: sport ? { sport } : {}, semaines: D.periodeDe(labo.d, sport) }), [nomme, setNomme] = useState(false);
  const r = useMemo(() => (plus ? Laboratoire.composer(def, contexteLabo(source, { sport: null, semaines: def.semaines })) : null), [source, labo, def, plus, sante]); // eslint-disable-line react-hooks/exhaustive-deps
  const terrains = useMemo(() => Laboratoire.terrains(source.logs), [source.logs]), sports = useMemo(() => Laboratoire.sports(source.logs), [source.logs]);
  const supprimer = () => Alert.alert(T("composer.supprimerTitre", { nom: c!.nom }), undefined, [
    { text: t("common.cancel"), style: "cancel" },
    { text: T("composer.supprimerOui"), style: "destructive", onPress: async () => { if (await garder((d) => D.oublier(d, id))) navigation.goBack(); } },
  ]);
  const jeter = c ? <Button kind="secondary" label={T("composer.supprimer")} onPress={supprimer} testID="labo-supprimer" /> : null;
  if (id !== NEUVE && !c) return <View style={styles.vide} testID="labo-inconnue"><Txt>{T("reponses.refus.inconnu")}</Txt><Button kind="secondary" label={T("titre")} onPress={() => navigation.popTo("Laboratoire")} testID="labo-retour" /></View>;
  if (!r) return <View style={styles.corps}><Offre id="composer" sport={sport} question={c?.nom ?? T("composer.quoi")} detail={T("composer.offre")} navigation={navigation} />{jeter ? <View style={styles.pied}>{jeter}</View> : null}</View>;
  const [y, x, ...filtres] = Mots.champs(def, { sports, terrains, cycles: source.cycles }), poser = (quoi: string, v: string) => setDef((avant) => Mots.remplir(avant, quoi, v));
  const possible = r.etat !== "refus", change = !c || JSON.stringify(c.def) !== JSON.stringify(def), nom = c?.nom ?? Mots.nomPropose(def);
  const enregistrer = async (saisi: string) => {
    if (!saisi.trim()) return T("composer.nomErreur");
    const nouvel = c?.id ?? randomUUID();
    if (!(await garder((d) => D.garder(d, { id: nouvel, nom: saisi, def }, { quand: Date.now() })))) return;
    setNomme(false);
    navigation.setParams({ analyse: nouvel });
    dire({ text: T("composer.gardee") });
  };
  return (
    <View style={styles.corps} testID="labo-composer-page">
      <ChoixLabo c={y!} rangee onChange={poser} />
      <ChoixLabo c={x!} rangee last onChange={poser} />
      <View style={styles.seulement}>
        <Txt as="secondary">{T("composer.filtres")}</Txt>
        <View style={styles.puces}>{filtres.map((f) => <ChoixLabo key={f.id} c={f} onChange={poser} />)}</View>
      </View>
      <View style={styles.premiere}>
        {possible ? <FigureLabo r={r} cycles={[]} titre={nom} /> : <Heading sentence={T("composer.impossible")} />}
        <ReponseLabo r={r} gestes={gestes} />
      </View>
      <View style={styles.pied}>
        {possible && change ? <Button label={T("composer.garder")} onPress={() => (!c && labo.d.compositions.length >= Laboratoire.MAX.compositions ? dire({ text: T("composer.limite") }) : setNomme(true))} testID="labo-garder" /> : null}
        {r.dessin ? <ToutesLesValeurs r={r} nom={nom} last /> : null}
        <Ecartees d={Mots.dire(r)} />
        {jeter}
      </View>
      <LocalSheet visible={nomme} onClose={() => setNomme(false)} title={T("composer.garder")}>
        {nomme ? <Nommer label={T("composer.nom")} bouton={T("composer.garderCourt")} depart={nom} max={Laboratoire.MAX.nom} envoyer={enregistrer} testID="labo-nom" /> : null}
      </LocalSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  corps: { paddingHorizontal: layout.margin },
  vide: { gap: 16, paddingTop: 8, paddingHorizontal: layout.margin },
  pasIci: { gap: 16, paddingTop: 16 },
  premiere: { gap: 16, paddingTop: 16 },
  tete: { flexDirection: "row", alignItems: "center" },
  nom: { flex: 1 },
  rang: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "flex-end" },
  /** En gros texte, les flèches passent sous le nom : un mot ne se coupe pas. */
  rangNom: { flexGrow: 1, flexShrink: 1 },
  fleches: { flexDirection: "row" },
  seulement: { gap: 4, paddingTop: 16 },
  puces: { flexDirection: "row", flexWrap: "wrap", columnGap: 8 },
  pied: { gap: 12, paddingTop: 24 },
});
