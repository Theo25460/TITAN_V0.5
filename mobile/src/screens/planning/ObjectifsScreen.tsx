/* L4, les objectifs (PLA-08 à PLA-11) : la liste, la page d'un objectif, les archivés. Un objectif s'archive d'un toucher et revient par
   « Annuler ». Les nombres viennent de core/web/insights.js, ce qu'il reste de core/planning.ts ; les phrases sont celles du site. */
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useEffect, useMemo, useState } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import { CoverageNote } from "../../components/CoverageNote";
import { Icon } from "../../components/Icon";
import { Tap } from "../../components/Pressable";
import { Screen } from "../../components/Screen";
import { Format, HistoryWindow, Insights, Sports, WeekPlan } from "../../core";
import { Accueil, type EtatObjectif } from "../../core/planning";
import type { Goal } from "../../core/types";
import { useGoals, useSaveGoal } from "../../data/hooks";
import { t, useLocale } from "../../i18n";
import { errorMessage } from "../../lib/errors";
import { useOnline } from "../../lib/network";
import { reste, resteConcret, valeur } from "../../lib/objectifPhrases";
import { modeles, type Modele } from "../../lib/objectifsRegles";
import { jourMois } from "../../lib/prevoir";
import type { RootParams } from "../../navigation/types";
import { colors, layout, radius } from "../../theme/tokens";
import { Button, IconButton } from "../../ui/Button";
import { ListRow, Progress, Section } from "../../ui/Rows";
import { Attente, enPanne } from "../../ui/Panne";
import { Figure, LARGE, Txt } from "../../ui/Txt";
import { RangeeSeance } from "../progress/RangeeSeance";
import { Choisir, Page, Tete } from "./Commun";
import { CourbeObjectif, phraseCourbe } from "./CourbeObjectif";
import { CretePlan, useCrete, type CreteLue } from "./CretePlan";
import { usePlanning } from "./donnees";
import { ObjectifFeuille, recommence, type DemandeObjectif } from "./ObjectifFeuille";
import { Prevoir, type DemandePrevoir } from "./Prevoir";

const LIMITE = 50, DERNIERES = 5;
type Props = NativeStackScreenProps<RootParams, "Goals">;
type Lu = { objectif: Goal; etat: EtatObjectif };

export function ObjectifsScreen({ navigation, route }: Props) {
  useLocale();
  const plan = usePlanning(), { logs, message } = plan, lecture = useGoals(), enregistrement = useSaveGoal(), enLigne = useOnline();
  const [feuille, setFeuille] = useState<DemandeObjectif | null>(null), [menu, setMenu] = useState(false), [prevoir, setPrevoir] = useState<DemandePrevoir | null>(null);
  const { objectif: id, archives = false, nouveau } = route.params ?? {}, buts = lecture.data;
  const g = id ? buts?.find((x) => x.id === id) ?? null : null, perdu = Boolean(id && buts && !g);
  const versListe = () => navigation.setParams({ objectif: undefined, archives: undefined });
  useEffect(() => { if (perdu) { message({ text: t("objectifs.disparu") }); versListe(); } }, [perdu]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (nouveau && buts) { setFeuille({}); navigation.setParams({ nouveau: undefined }); } }, [nouveau, Boolean(buts)]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Rend la ligne reçue ; la phrase d'un refus part en erreur. */
  const ecrire = async (fields: Parameters<typeof enregistrement.mutateAsync>[0]["fields"], old: Goal | null) => {
    if (!enLigne) throw new Error(t("objectifs.erreurs.horsLigne"));
    try { return await enregistrement.mutateAsync({ fields, old }); }
    catch (e) { throw new Error((e as { code?: string })?.code === "CONFLICT" ? t("objectifs.erreurs.change") : /GOAL_LIMIT/.test(String((e as Error)?.message)) ? t("objectifs.erreurs.limite") : errorMessage(e)); }
  };
  const enregistrer: React.ComponentProps<typeof ObjectifFeuille>["onEnregistrer"] = async (champs, ancien) => {
    if (!ancien && (buts ?? []).filter((x) => !x.archived_at).length >= LIMITE) return t("objectifs.erreurs.limite");
    try { await ecrire(champs, ancien); } catch (e) { return (e as Error).message; }
    if (!ancien && (id || archives)) versListe();
    message({ text: t(ancien ? "objectifs.modifie" : "objectifs.cree") });
    return "";
  };
  const ranger = async (quoi: Goal) => {
    const archiver = !quoi.archived_at;
    try {
      const ligne = await ecrire({ archived_at: archiver ? new Date().toISOString() : null }, quoi);
      if (archiver) versListe();
      // Un toucher suffit, et « Annuler » revient en arrière : l'annulation part de la ligne reçue, avec sa révision.
      message({ text: t(archiver ? "objectifs.archiveFait" : "objectifs.restaureFait"), action: { label: t("common.cancel"), onPress: () => { ecrire({ archived_at: quoi.archived_at ?? null }, ligne).catch((e: Error) => message({ text: e.message })); } } });
    } catch (e) { message({ text: (e as Error).message }); }
  };

  const etat = g ? Accueil.objectif(g, logs) : null, crete = useCrete(plan, g);
  const geste = !g || !etat ? null : g.archived_at ? <Button label={t("objectifs.restaurer")} loading={enregistrement.isPending} onPress={() => ranger(g)} testID="objectif-restaurer" />
    : etat.etat === "atteint" ? <Button label={t("objectifs.nouvel")} onPress={() => setFeuille({})} testID="objectif-nouvel" />
    : etat.etat === "fini" ? <Button label={t("objectifs.recommencer")} onPress={() => setFeuille({ modele: recommence(g) })} testID="objectif-recommencer" />
    : <Button label={t("objectifs.prevoir")} onPress={() => setPrevoir({ jour: plan.today, sport: g.sport ?? "" })} testID="objectif-prevoir" />;
  const partielle = !HistoryWindow.covers(plan.coverage, g ? Date.parse(`${g.start_date}T00:00:00`) : undefined);
  return (
    <Page>
      <Tete titre={g ? g.title : t(archives ? "objectifs.archives" : "objectifs.titre")}>
        {g ? <IconButton icon="more" label={t("progres.menu")} onPress={() => setMenu(true)} testID="objectif-menu" /> : enPanne(lecture) ? null : <IconButton icon="plus" label={t("objectifs.nouvel")} onPress={() => setFeuille({})} testID="objectifs-nouveau" />}
      </Tete>
      <Screen footer={geste} refreshing={lecture.isRefetching} onRefresh={() => { void lecture.refetch(); void plan.journal.refetch(); crete.relire(); }} contentContainerStyle={{ paddingTop: 4 }}>
        {!buts ? <Attente q={lecture} rows={3} phrase={t("objectifs.panne")} /> : (
          <View style={{ gap: layout.section }}>
            {partielle ? <CoverageNote coverage={plan.coverage} loading={plan.journal.isFetching} /> : null}
            {g && etat ? <Detail g={g} e={etat} logs={logs} crete={crete} onSeance={(s) => navigation.navigate("SessionDetail", { id: s })} />
              : <Liste buts={buts} logs={logs} favoris={plan.favoris} archives={archives} onObjectif={(x) => navigation.push("Goals", { objectif: x })} onArchives={() => navigation.push("Goals", { archives: true })} onModele={(modele) => setFeuille({ modele })} />}
          </View>
        )}
      </Screen>
      {g ? (
        <Choisir visible={menu} titre={g.title} onClose={() => setMenu(false)} testID="objectif-menu"
          options={[{ id: "modifier", libelle: t("objectifs.modifier") }, g.archived_at ? { id: "restaurer", libelle: t("objectifs.restaurer") } : { id: "archiver", libelle: t("objectifs.archiver") }, { id: "tous", libelle: t("objectifs.tous") }, { id: "nouvel", libelle: t("objectifs.nouvel") }]}
          onChoisir={(x) => { if (x === "modifier") setFeuille({ ancien: g }); else if (x === "nouvel") setFeuille({}); else if (x === "tous") versListe(); else void ranger(g); }} />
      ) : null}
      <ObjectifFeuille demande={feuille} logs={logs} occupe={enregistrement.isPending} onEnregistrer={enregistrer} onClose={() => setFeuille(null)} />
      <Prevoir demande={prevoir} plan={plan} onClose={() => setPrevoir(null)} />
    </Page>
  );
}

/** « 72 » et « km sur 100 » : le fait en grand, l'unité et la cible à côté. */
function mesureDe(g: Goal, e: EtatObjectif) {
  const dit = valeur(g.metric, e.valeur), coupe = g.metric === "minutes" ? null : /^(.*?)\s(\D+)$/.exec(dit), cible = g.metric === "distance" ? Format.number(e.cible, 2) : valeur(g.metric, e.cible, { apres: true });
  return { fait: coupe?.[1] ?? dit, unite: t("objectifs.sur", { unite: g.metric === "distance" ? coupe?.[2] ?? "km" : "", cible }).trim() };
}

/* ---------- La page d'un objectif ---------- */
/** crete : les semaines de la préparation (F20). Avec elles, la courbe du rythme et les « séances comme d'habitude » s'effacent. */
function Detail({ g, e, logs, crete, onSeance }: { g: Goal; e: EtatObjectif; logs: Parameters<typeof Accueil.objectif>[1]; crete: CreteLue; onSeance: (id: string) => void }) {
  const [toutes, setToutes] = useState(false);
  // Un grand texte : ce qui suit le nombre passe dessous entier, avec sa propre hauteur de ligne.
  const grand = useWindowDimensions().fontScale > LARGE;
  const c = useMemo(() => (e.etat === "avenir" ? null : Accueil.cumul(g, logs)), [g, e.etat, logs]), p = useMemo(() => Insights.goalProgress(g, logs, new Date()), [g, logs]);
  const dire = (v: number) => valeur(g.metric, v), court = (v: number) => (g.metric === "minutes" ? (v > 0 ? Format.duration(v) : "0") : Format.number(v, v < 10 ? 1 : 0));
  const { fait, unite } = mesureDe(g, e);
  const phrase = g.archived_at ? t("objectifs.archive") : e.etat === "atteint" ? t("objectifs.atteint") : e.etat === "fini" ? t("objectifs.fini", { jour: jourMois(g.end_date) }) : e.etat === "avenir" ? t("objectifs.avenir", { jour: jourMois(g.start_date) }) : resteConcret(e, { habitude: !crete.attend && !crete.vue });
  const liste = [...p.contributors].sort((a, b) => Date.parse(b.date) - Date.parse(a.date)), montrees = toutes ? liste : liste.slice(0, DERNIERES), sans = p.sources.length - p.contributors.length;
  return (
    <>
      <View style={{ gap: 12 }}>
        {grand ? <View accessible accessibilityLabel={`${fait} ${unite}`} style={styles.nombre}><Figure value={fait} size="huge" /><Txt as="screen" accessibilityRole="text">{unite}</Txt></View> : <Figure value={fait} unit={unite} size="huge" />}
        <Progress value={e.valeur} max={e.cible} label={g.title} />
        <Txt testID="objectif-phrase">{phrase}</Txt>
      </View>
      {crete.attend || crete.vue ? <CretePlan crete={crete} /> : c ? <CourbeObjectif phrase={phraseCourbe(c, e.valeur, e.etat === "encours", g.metric === "distance", dire)} c={c} famille={g.sport ? Sports.familyOf(g.sport) : ""} dire={dire} court={court} nomJour={jourMois} /> : null}
      {liste.length ? (
        <Section title={t("objectifs.comptees")} first>
          <View>{montrees.map((l, i) => <RangeeSeance key={l.id} log={l} last={i === montrees.length - 1} onOpen={() => onSeance(WeekPlan.sessionId(l))} />)}</View>
          {g.metric === "minutes" && sans > 0 ? <Txt as="secondary">{t("objectifs.sansDuree", { count: sans })}</Txt> : null}
          {liste.length > montrees.length ? <Button kind="text" label={t("objectifs.toutes")} onPress={() => setToutes(true)} style={{ alignSelf: "flex-start", marginLeft: -12 }} testID="objectif-toutes" /> : null}
        </Section>
      ) : p.upcoming ? null : <Txt as="secondary">{t("objectifs.aucune")}</Txt>}
    </>
  );
}

/* ---------- La liste ---------- */
function Rangee({ x, last, onPress }: { x: Lu; last: boolean; onPress: () => void }) {
  const { objectif: g, etat: e } = x, cible = e.mesure === "distance" ? Format.number(e.cible, 2) : valeur(e.mesure, e.cible, { apres: true }), fait = e.mesure === "sessions" || e.mesure === "days" ? Format.number(e.valeur) : valeur(e.mesure, e.valeur);
  const phrase = e.etat === "encours" ? reste(e) : e.etat === "avenir" ? t("objectifs.avenir", { jour: jourMois(g.start_date) }) : t(e.etat === "atteint" ? "objectifs.reussi" : "objectifs.manque", { compte: t("objectifs.compte", { fait, cible }) });
  return (
    <Tap onPress={onPress} accessibilityLabel={`${g.title}, ${phrase}`} style={[styles.rangee, !last && styles.trait]} testID={`objectif-${g.id}`}>
      <View style={{ flex: 1, gap: 6 }}><Txt as="row" beside={34}>{g.title}</Txt><Progress value={e.valeur} max={e.cible} label={g.title} /><Txt as="secondary" beside={34}>{phrase}</Txt></View>
      <Icon name="chevron" size={20} color={colors.tx2} />
    </Tap>
  );
}
/** Un objectif en cours : son nombre en grand, comme sur le site. Terminé ou à venir, il reste une rangée. */
function Grand({ x, last, onPress }: { x: Lu; last: boolean; onPress: () => void }) {
  const { objectif: g, etat: e } = x, m = mesureDe(g, e), large = useWindowDimensions().fontScale > LARGE;
  return (
    <Tap onPress={onPress} accessibilityLabel={`${g.title}, ${reste(e)}`} style={[styles.grand, !last && styles.trait]} testID={`objectif-${g.id}`}>
      <View style={styles.titre}><Icon name={g.sport ? Sports.iconOf(g.sport) : signeDe(g.metric)} size={24} color={colors.tx} /><Txt as="row" beside={34} style={styles.nom}>{g.title}</Txt></View>
      {large ? <View style={styles.nombre}><Figure value={m.fait} size="big" /><Txt as="row">{m.unite}</Txt></View> : <Figure value={m.fait} unit={m.unite} size="big" />}
      <Progress value={e.valeur} max={e.cible} label={g.title} />
      <Txt as="secondary">{reste(e, { seul: true })}</Txt>
    </Tap>
  );
}
const signeDe = (metric: string) => (metric === "minutes" ? "clock" : metric === "days" ? "calendar" : "target");
function Modeles({ liste, onModele }: { liste: Modele[]; onModele: (m: Modele) => void }) {
  const { width, fontScale } = useWindowDimensions(), une = fontScale > LARGE || width < 340;
  return (
    <View style={styles.tuiles}>
      {liste.map((m, i) => {
        const duree = m.days % 7 ? t("objectifs.modeleMois", { n: m.days }) : t("objectifs.modeleDetail", { semaines: m.days / 7 });
        return (
          <Tap key={i} onPress={() => onModele(m)} accessibilityLabel={`${m.title}, ${duree}`} style={[styles.tuile, { flexBasis: une ? "100%" : "40%" }]} testID={`modele-${i}`}>
            <Icon name={m.sport ? Sports.iconOf(m.sport) : signeDe(m.metric)} size={26} color={colors.tx} />
            <Txt as="section" accessibilityRole="text">{m.title}</Txt>
            <Txt as="secondary">{duree}</Txt>
          </Tap>
        );
      })}
    </View>
  );
}
function Liste({ buts, logs, favoris, archives, onObjectif, onArchives, onModele }: { buts: Goal[]; logs: Parameters<typeof Accueil.objectif>[1]; favoris: string[]; archives: boolean; onObjectif: (id: string) => void; onArchives: () => void; onModele: (m: Modele) => void }) {
  const tous = useMemo(() => buts.map((g): Lu => ({ objectif: g, etat: Accueil.objectif(g, logs) })), [buts, logs]);
  const par = (a: Lu, b: Lu) => String(a.objectif.end_date).localeCompare(String(b.objectif.end_date)), fini = (x: Lu) => x.etat.etat === "atteint" || x.etat.etat === "fini";
  const actifs = tous.filter((x) => !x.objectif.archived_at), ranges = tous.filter((x) => x.objectif.archived_at).sort((a, b) => String(b.objectif.archived_at).localeCompare(String(a.objectif.archived_at)));
  const enCours = actifs.filter((x) => !fini(x)).sort(par), termines = actifs.filter(fini).sort((a, b) => par(b, a));
  const rangees = (liste: Lu[]) => <View>{liste.map((x, i) => <Rangee key={x.objectif.id} x={x} last={i === liste.length - 1} onPress={() => onObjectif(x.objectif.id)} />)}</View>;
  if (archives) return ranges.length ? rangees(ranges) : <Txt as="secondary">{t("objectifs.aucunArchive")}</Txt>;
  return (
    <>
      {enCours.length ? <View>{enCours.map((x, i) => { const Forme = x.etat.etat === "encours" ? Grand : Rangee; return <Forme key={x.objectif.id} x={x} last={i === enCours.length - 1} onPress={() => onObjectif(x.objectif.id)} />; })}</View> : (
        <View style={{ gap: 12 }}>
          <Txt as="secondary">{t("objectifs.ajuster")}</Txt>
          <Modeles liste={modeles({ logs, favoris })} onModele={onModele} />
        </View>
      )}
      {termines.length ? <Section title={t("objectifs.termines")} first>{rangees(termines)}</Section> : null}
      {ranges.length ? <ListRow title={t("objectifs.archives")} detail={t("objectifs.nombre", { count: ranges.length })} last onPress={onArchives} testID="objectifs-archives" /> : null}
    </>
  );
}

const styles = StyleSheet.create({
  nombre: { flexDirection: "row", flexWrap: "wrap", alignItems: "baseline", columnGap: 8 },
  grand: { gap: 10, paddingVertical: 20 },
  titre: { flexDirection: "row", alignItems: "center", gap: 10 },
  nom: { flex: 1 },
  tuiles: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  tuile: { flexGrow: 1, gap: 6, padding: 16, borderRadius: radius.r3, backgroundColor: colors.bg2 },
  rangee: { flexDirection: "row", alignItems: "center", gap: 14, minHeight: layout.row, paddingVertical: 12 },
  trait: { borderBottomWidth: 1, borderBottomColor: colors.line2 },
});
