/* L4, la page d'un programme (PLA-01, PLA-05) : où il en est, le temps de chaque semaine, une rangée par semaine, ses étapes. Chaque
   changement dit ce qu'il va faire avant d'être écrit ; les semaines passées ne changent jamais (core/web/training-block.js). */
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useEffect, useMemo, useState } from "react";
import { useWindowDimensions, View } from "react-native";
import { Screen } from "../../components/Screen";
import { Format, Sports, TrainingBlock, WeekPlan, type BlockMilestoneState, type BlockPreview, type BlockView, type BlockWeek, type PlanDay, type Schedule } from "../../core";
import { t, useLocale } from "../../i18n";
import type { MessageKey } from "../../i18n/messages";
import { jourMois } from "../../lib/prevoir";
import { apercu, but, cible, etatDit, intervalle, mesuresDe, ouvert, refusProgramme, type MesureBut } from "../../lib/programmePhrases";
import type { RootParams } from "../../navigation/types";
import { feuille } from "../../theme/mode";
import { colors, layout } from "../../theme/tokens";
import { Button, IconButton } from "../../ui/Button";
import { Bars } from "../../ui/Charts";
import { TextField } from "../../ui/Controls";
import { Banner, ListRow, Section } from "../../ui/Rows";
import { LocalSheet } from "../../ui/Sheet";
import { Attente } from "../../ui/Panne";
import { LARGE, Txt } from "../../ui/Txt";
import { Choisir, Confirmer, type DemandeConfirmer, Erreur, Page, Puces, RangeeJour, Signe, Tete, ecrit, nombre, useDemande } from "./Commun";
import { usePlanning, type Planning } from "./donnees";
import { enHeures, Mesures, reperesSemaines, Valeur } from "./ProgrammeNouveauScreen";
import { SemaineJours } from "./SemaineJours";
import { nomSemaine } from "./Semaine";

type Ecrit = { schedule: Schedule; block: Schedule; preview?: BlockPreview };
/** Un geste : les modules communs le calculent sur le planning du moment, pour l'aperçu puis pour l'enregistrement. */
type Geste = (s: Schedule, o: { today: string; zone: string | null; pauses: string[]; logs: Planning["logs"]; at: string }) => Ecrit;
const minutesDe = (w: BlockWeek) => w.minutes.reduce((n: number, m) => n + (m || 0), 0);

export function ProgrammeScreen({ navigation, route }: NativeStackScreenProps<RootParams, "Programme">) {
  useLocale();
  const plan = usePlanning(), { schedule, logs, options, today, pret, message } = plan, { id } = route.params;
  const v = useMemo(() => { try { return TrainingBlock.view(schedule, logs, id, options); } catch { return null; } }, [schedule, logs, id, options]);
  const [feuille, setFeuille] = useState<"" | "menu" | "decaler" | "historique">(""), [confirmer, setConfirmer] = useState<DemandeConfirmer | null>(null);
  const [semaine, setSemaine] = useState<{ index: number } | null>(null), [etape, setEtape] = useState<{ e: BlockMilestoneState | null } | null>(null), [refaire, setRefaire] = useState<{ de: string } | null>(null);
  const perdu = pret && !v;
  useEffect(() => { if (perdu) { message({ text: t("programme.disparu") }); navigation.replace("Programmes"); } }, [perdu]); // eslint-disable-line react-hooks/exhaustive-deps

  const calculer = (geste: Geste) => geste(schedule, { ...options, at: new Date().toISOString() });
  /** Écrit tout de suite. Rend la phrase d'un refus. */
  const garder = async (geste: Geste, fait: string): Promise<string> => {
    let r: Ecrit;
    try { r = calculer(geste); } catch (e) { return refusProgramme(e); }
    return plan.ecrire({ schedule: r.schedule }, fait);
  };
  const dire = (phrase: string) => { if (phrase) message({ text: phrase }); };
  /** Montre ce que le changement va faire ; il n'est écrit qu'après l'accord. */
  const changer = (geste: Geste, { titre, oui, fait, phrase, danger }: { titre: string; oui: string; fait: string; phrase?: string; danger?: boolean }) => {
    let r: Ecrit;
    try { r = calculer(geste); } catch (e) { return dire(refusProgramme(e)); }
    setConfirmer({ titre, phrase, oui, danger, lignes: r.preview ? apercu(r.preview) : [], faire: () => garder(geste, fait) });
  };
  const comparer = () => navigation.navigate("Comparaison", { de: id });

  if (!v) return <Page><Tete titre="" />{pret ? null : <Screen contentContainerStyle={{ paddingTop: 4 }}><Attente q={plan.journal} rows={5} phrase={t("accueil.panne")} /></Screen>}</Page>;
  const libre = ouvert(v), minutes = v.weeks.map(minutesDe), total = minutes.reduce((a, b) => a + b, 0), suite = v.weeks.find((w) => w.state === "upcoming");
  const sports = new Set(v.weeks.flatMap((w) => w.days.filter(Boolean)));
  const menu = [...(libre && suite ? [{ id: "decaler", libelle: t("programme.decaler") }] : []), { id: "refaire", libelle: t("programme.refaire") }, ...(libre ? [{ id: "comparer", libelle: t("programme.comparer") }] : []), { id: "historique", libelle: t("programme.historique") }, { id: "tous", libelle: t("programme.tous") }, { id: "nouveau", libelle: t("planning.nouveauProgramme") }, ...(libre ? [{ id: "retirer", libelle: t("programme.retirer"), danger: true }] : [])];
  const choisir = (x: string) => {
    if (x === "decaler" || x === "historique") setFeuille(x);
    else if (x === "refaire") setRefaire({ de: v.id });
    else if (x === "comparer") comparer();
    else if (x === "tous") navigation.navigate("Programmes");
    else if (x === "nouveau") navigation.navigate("ProgrammeNouveau");
    else changer((s, o) => TrainingBlock.remove(s, id, o), { titre: t("programme.retirerTitre"), phrase: t("programme.retirerTexte"), oui: t("programme.oter"), danger: true, fait: t("programme.retireFait") });
  };
  return (
    <Page>
      <Tete titre={v.title}><IconButton icon="more" label={t("programme.menu")} onPress={() => setFeuille("menu")} testID="programme-menu" /></Tete>
      <Screen contentContainerStyle={{ paddingTop: 4 }}>
        <View style={{ gap: layout.section }}>
          <EnTete v={v} today={today} onFait={() => { void garder((s, o) => TrainingBlock.declare(s, id, { goal: true, done: true }, o), t("programme.note")).then(dire); }} />
          {v.conflict && libre ? <Banner text={t("programme.deuxAppareils")} /> : null}
          {total ? (
            <Bars sentence={t("programme.courbe")} detail={t(sports.size > 1 ? "programme.courbeTous" : "programme.courbeDetail", { duree: Format.duration(total) })} values={minutes.map((m) => m / 60)} labels={v.weeks.map((w) => t("programme.semaine", { n: w.index + 1 }))}
              marks={reperesSemaines(v.weeks.length)} current={v.currentIndex} family={Sports.familyOf(v.sports[0] || "running")} format={enHeures} />
          ) : null}
          <Section title={t("programme.semaines")} first>
            <View>{v.weeks.map((w, i) => <RangeeSemaine key={w.week} w={w} libre={libre} last={i === v.weeks.length - 1} onPress={() => (w.state === "upcoming" ? setSemaine({ index: w.index }) : navigation.push("Plan", { semaine: w.week }))} />)}</View>
          </Section>
          {v.milestones.length || libre ? (
            <Section title={t("programme.etapes")} first>
              <View>
                {v.milestones.map((m, i) => (
                  <RangeeEtape key={m.id} m={m} libre={libre} last={i === v.milestones.length - 1} onModifier={() => setEtape({ e: m })} onSeance={(s) => navigation.navigate("SessionDetail", { id: s })}
                    onCocher={(done) => { void garder((s, o) => TrainingBlock.declare(s, id, { milestone: m.id, done }, o), t("programme.note")).then(dire); }} />
                ))}
              </View>
              {libre ? <Button kind="text" icon="plus" label={t("programme.etapeNouvelle")} onPress={() => setEtape({ e: null })} style={styles.texte} testID="etape-nouvelle" /> : null}
            </Section>
          ) : null}
          {libre ? <ListRow visual={<Signe icone="chart" />} title={t("programme.comparer")} detail={t("programme.comparerDetail")} last onPress={comparer} testID="programme-comparer" />
            : <Button label={t("programme.refaire")} onPress={() => setRefaire({ de: v.id })} testID="programme-refaire" />}
        </View>
      </Screen>
      <Choisir visible={feuille === "menu"} titre={v.title} options={menu} onChoisir={choisir} onClose={() => setFeuille("")} testID="programme-menu" />
      <Choisir visible={feuille === "decaler"} titre={t("programme.decalerTitre")} onClose={() => setFeuille("")} testID="programme-decaler"
        options={[1, 2, 3, 4].filter((n) => v.weeks.length + n <= TrainingBlock.MAX_WEEKS).map((n) => ({ id: String(n), libelle: t("programme.dans", { count: n }) }))}
        onChoisir={(n) => { if (suite) changer((s, o) => TrainingBlock.shift(s, id, { from: suite.index, weeks: Number(n) }, o), { titre: t("programme.decaler"), oui: t("programme.decaler"), fait: t("programme.decale") }); }} />
      <Historique visible={feuille === "historique"} v={v} onClose={() => setFeuille("")} />
      <SemaineFeuille demande={semaine} v={v} plan={plan} onClose={() => setSemaine(null)}
        onReporter={(index) => changer((s, o) => TrainingBlock.shift(s, id, { from: index, weeks: 1 }, o), { titre: t("programme.reporter"), oui: t("programme.reporter"), fait: t("programme.semaineReportee") })}
        onValider={(index, days) => changer((s, o) => TrainingBlock.editWeek(s, id, { index, days }, o), { titre: t("programme.semaine", { n: index + 1 }), oui: t("programme.enregistrer"), fait: t("programme.semaineModifiee") })} />
      <EtapeFeuille demande={etape} v={v} occupe={plan.occupe} onClose={() => setEtape(null)} onGarder={(args, fait) => garder((s, o) => TrainingBlock.setMilestone(s, id, args, o), fait)} />
      <RefaireFeuille demande={refaire} v={v} plan={plan} onClose={() => setRefaire(null)} onRefait={(neuf) => navigation.replace("Programme", { id: neuf })} />
      <Confirmer demande={confirmer} occupe={plan.occupe} onClose={() => setConfirmer(null)} />
    </Page>
  );
}

/* ---------- Ce que la page montre ---------- */
function EnTete({ v, today, onFait }: { v: BlockView; today: string; onFait: () => void }) {
  const g = v.goal, libre = ouvert(v);
  const etat = !g ? "" : g.state === "reached" ? t("programme.butFait", { jour: jourMois(g.day!) }) : g.state === "passed" ? t("programme.butPasse") : !g.date || !libre ? "" : g.date > today ? t("programme.reste", { count: joursEntre(today, g.date) }) : t("programme.jourJ");
  // Un but sans mesure porte souvent le nom du programme, déjà en titre : il reste sa date.
  const nom = !g ? "" : g.kind !== "declared" ? but(g) : g.title === v.title ? "" : g.title;
  const quoi = !g ? "" : !g.date ? nom || g.title : nom ? t("programme.butLe", { but: nom, jour: jourMois(g.date) }) : t("programme.butDate", { jour: jourMois(g.date) });
  const cocher = g?.kind === "declared" && ((g.state !== "reached" && libre && (!g.date || g.date <= today)) || (g.state === "passed" && v.state === "finished"));
  return (
    <View testID="programme-tete">
      <Txt as="section" accessibilityRole="header">{etatDit(v)}</Txt>
      {g ? <ListRow visual={<Signe icone="target" />} title={quoi} detail={etat || undefined} last control={cocher ? <Button kind="secondary" label={t("programme.fait")} onPress={onFait} testID="but-fait" /> : undefined} testID="programme-but" /> : null}
    </View>
  );
}
const joursEntre = (a: string, b: string) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86400000);

function RangeeSemaine({ w, libre, last, onPress }: { w: BlockWeek; libre: boolean; last: boolean; onPress: () => void }) {
  const n = w.days.filter(Boolean).length, passee = w.state !== "upcoming", m = minutesDe(w), jours = intervalle(w.week);
  const mots = [n ? t("programme.semaineDetail", { count: n, ...jours }) : t("programme.semaineRepos", jours), w.kind === "report" ? t("programme.report") : w.light ? t("programme.allegee") : "", w.paused ? t("programme.enPause") : ""].filter(Boolean).join(", ");
  const fait = passee && w.summary?.planned ? t("programme.sur", { n: Math.min(w.summary.done, w.summary.planned), de: w.summary.planned }) : "";
  return <ListRow title={t("programme.semaine", { n: w.index + 1 })} detail={mots} note={fait || (m ? Format.duration(m) : undefined)} last={last} onPress={passee || libre ? onPress : undefined} testID={`semaine-${w.index}`} />;
}

function RangeeEtape({ m, libre, last, onModifier, onSeance, onCocher }: { m: BlockMilestoneState; libre: boolean; last: boolean; onModifier: () => void; onSeance: (id: string) => void; onCocher: (fait: boolean) => void }) {
  const large = useWindowDimensions().fontScale > LARGE;
  const faite = m.state === "reached" || m.state === "late", aCocher = m.kind === "declared" && libre;
  const etat = faite ? t(m.how === "declared" ? "programme.faitLe" : "programme.atteinte", { jour: jourMois(m.day!) }) : m.state === "missed" ? t("programme.passee") : [t("programme.semaine", { n: (m.index ?? 0) + 1 }), m.metric === "sessions" ? t("programme.avance", { n: m.best || 0, de: m.target ?? 0 }) : ""].filter(Boolean).join(", ");
  // Une étape atteinte ouvre la séance qui l'a atteinte ; une étape à venir s'ouvre pour être changée.
  const ouvrir = faite && m.session ? () => onSeance(m.session!) : libre && !faite && !m.closed ? onModifier : undefined;
  const rangee = <ListRow visual={<Signe icone={faite ? "check" : "flag"} />} title={m.title} detail={[etat, m.metric && !m.title.includes(but(m)) ? cible(m) : ""].filter(Boolean).join(", ")} last={last || aCocher} onPress={ouvrir} chevron={!aCocher} testID={`etape-${m.id}`} />;
  if (!aCocher) return rangee;
  // Le bouton est à côté de la rangée, pas dedans : le lecteur d'écran trouve les deux.
  const mot = t(faite ? "common.cancel" : "programme.fait");
  return (
    <View style={[large ? undefined : styles.cocher, !last && styles.trait]}>
      <View style={large ? undefined : { flex: 1 }}>{rangee}</View>
      <Button kind={faite ? "text" : "secondary"} label={mot} accessibilityLabel={`${mot}, ${m.title}`} onPress={() => onCocher(!faite)} style={large ? { marginBottom: 12 } : undefined} testID={`etape-fait-${m.id}`} />
    </View>
  );
}

// i18n-dynamic: "programme.gestes."
const Historique = ({ visible, v, onClose }: { visible: boolean; v: BlockView; onClose: () => void }) => (
  <LocalSheet visible={visible} onClose={onClose} title={t("programme.historique")}>
    <View testID="historique">{[...v.log].reverse().map((l, i, tous) => { const n = l.effect?.weeks?.length ?? 0, jour = jourMois(Format.dateKey(l.at)); return <ListRow key={`${l.at}-${i}`} title={t(`programme.gestes.${l.kind}` as MessageKey)} detail={n ? t("programme.historiqueLigne", { count: n, jour }) : jour} last={i === tous.length - 1} />; })}</View>
  </LocalSheet>
);

/* ---------- Une semaine à venir ---------- */
type PropsSemaine = { v: BlockView; plan: Planning; onClose: () => void; onReporter: (index: number) => void; onValider: (index: number, jours: PlanDay[]) => void };
function SemaineFeuille({ demande, ...reste }: PropsSemaine & { demande: { index: number } | null }) {
  const d = useDemande(demande);
  return d && reste.v.weeks[d.quoi.index] ? <UneSemaine key={d.numero} visible={Boolean(demande)} index={d.quoi.index} {...reste} /> : null;
}
function UneSemaine({ visible, index, v, plan, onClose, onReporter, onValider }: PropsSemaine & { visible: boolean; index: number }) {
  const w = v.weeks[index]!, joursDe = (i: number): PlanDay[] => { const lus = TrainingBlock.latest(plan.schedule.blocks?.[v.id])?.weeks[i]?.days; return Array.from({ length: 7 }, (_, j) => (lus?.[j] ? { ...lus[j]! } : null)); };
  const [jours, setJours] = useState(() => joursDe(index)), [touchee, setTouchee] = useState(false), [copier, setCopier] = useState(false);
  const refaire = (suite: PlanDay[]) => { setJours(suite); setTouchee(true); };
  return (
    <LocalSheet visible={visible} onClose={onClose} title={t("programme.semaine", { n: index + 1 })} footer={<Button label={t("programme.valider")} disabled={!touchee} onPress={() => { onClose(); onValider(index, jours); }} testID="semaine-valider" />}>
      <Txt as="secondary" accessibilityLabel={nomSemaine(w.week).dit}>{nomSemaine(w.week).vu}</Txt>
      <SemaineJours jours={jours} sport={v.sports[0] || "running"} plan={plan} last onChange={(i, jour) => refaire(jours.map((x, j) => (j === i ? jour : x)))} />
      {v.weeks.length > 1 ? <Button kind="text" icon="copy" label={t("programme.copier")} onPress={() => setCopier(true)} style={styles.texte} testID="semaine-copier" /> : null}
      <Button kind="text" icon="calendar" label={t("programme.reporter")} onPress={() => { onClose(); onReporter(index); }} style={styles.texte} testID="semaine-reporter" />
      <Choisir visible={copier} titre={t("programme.copier")} onClose={() => setCopier(false)} testID="semaine-copier"
        options={v.weeks.filter((x) => x.index !== index).map((x) => ({ id: String(x.index), libelle: t("programme.semaine", { n: x.index + 1 }), detail: Format.duration(minutesDe(x)) }))} onChoisir={(i) => refaire(joursDe(Number(i)))} />
    </LocalSheet>
  );
}

/* ---------- Une étape : un nom, une mesure ou rien à mesurer, sa semaine ---------- */
type PropsEtape = { v: BlockView; occupe: boolean; onClose: () => void; onGarder: (args: Record<string, unknown>, fait: string) => Promise<string> };
function EtapeFeuille({ demande, ...reste }: PropsEtape & { demande: { e: BlockMilestoneState | null } | null }) {
  const d = useDemande(demande);
  return d ? <UneEtape key={d.numero} visible={Boolean(demande)} e={d.quoi.e} {...reste} /> : null;
}
function UneEtape({ visible, e, v, occupe, onClose, onGarder }: PropsEtape & { visible: boolean; e: BlockMilestoneState | null }) {
  const libres = v.weeks.filter((w) => w.state !== "closed"), sport = e?.sport || v.sports[0] || "running";
  const [nom, setNom] = useState(e?.title ?? ""), [mesure, setMesure] = useState<MesureBut | "declared">(e && e.kind !== "declared" ? e.metric ?? "declared" : "declared"), [valeur, setValeur] = useState(ecrit(e?.target));
  const [quand, setQuand] = useState(() => (e && libres.some((w) => w.index === e.index) ? e.index! : libres[libres.length - 1]?.index ?? 0)), [choix, setChoix] = useState(false);
  const [refus, setRefus] = useState({ nom: "", valeur: "", tout: "" });
  const garder = async (args: Record<string, unknown>, fait: string) => { const tout = await onGarder(args, fait); if (tout) setRefus({ nom: "", valeur: "", tout }); else onClose(); };
  const finir = () => {
    const titre = nom.trim(), aCocher = mesure === "declared", combien = aCocher ? null : nombre(valeur);
    if (!titre) return setRefus({ nom: t("programme.erreurs.NOM"), valeur: "", tout: "" });
    if (!aCocher && !((combien ?? 0) > 0)) return setRefus({ nom: "", valeur: t("programme.erreurs.BUT"), tout: "" });
    return garder({ ...(e ? { id: e.id } : {}), title: titre, week: quand, ...(aCocher ? { kind: "declared" } : { kind: "measure", sport, metric: mesure, target: combien }) }, t("programme.etapeNotee"));
  };
  const semaines = libres.map((w) => ({ id: String(w.index), libelle: libres.length > 7 ? t("programme.semaine", { n: w.index + 1 }) : String(w.index + 1) }));
  return (
    <LocalSheet
      visible={visible} onClose={onClose} title={t(e ? "programme.etapeModifier" : "programme.etapeNouvelle")}
      footer={
        <View style={{ gap: 4 }}>
          <Erreur testID="etape-erreur">{refus.tout}</Erreur>
          <Button label={t("programme.enregistrer")} loading={occupe} onPress={finir} testID="etape-valider" />
          {e ? <Button kind="text" label={t("programme.retirerEtape")} disabled={occupe} onPress={() => garder({ id: e.id, remove: true }, t("programme.etapeRetiree"))} testID="etape-retirer" /> : null}
        </View>
      }
    >
      <View style={{ gap: 24 }}>
        <TextField label={t("programme.etapeNom")} placeholder={t("programme.etapeExemple")} value={nom} maxLength={80} error={refus.nom || undefined} onChangeText={setNom} testID="etape-nom" />
        <View accessibilityRole="radiogroup" accessibilityLabel={t("programme.mesure")}>
          <Txt as="row" accessibilityRole="header">{t("programme.mesure")}</Txt>
          <Mesures mesures={["declared" as const, ...mesuresDe(sport)]} mesure={mesure} onChange={(m) => { setMesure(m); setValeur(""); }} testID="etape-mesure" />
          {mesure === "declared" ? null : <Valeur mesure={mesure} valeur={valeur} erreur={refus.valeur} onChange={setValeur} />}
        </View>
        {libres.length > 7 ? <ListRow title={t("programme.etapeSemaine")} note={t("programme.semaine", { n: quand + 1 })} last onPress={() => setChoix(true)} testID="etape-semaine" /> : (
          <View>
            <Txt as="row" accessibilityRole="header">{t("programme.etapeSemaine")}</Txt>
            <Puces nom={t("programme.etapeSemaine")} options={semaines} actif={String(quand)} onChange={(i) => setQuand(Number(i))} testID="etape-semaine" />
          </View>
        )}
      </View>
      <Choisir visible={choix} titre={t("programme.etapeSemaine")} options={semaines} actif={String(quand)} onChoisir={(i) => setQuand(Number(i))} onClose={() => setChoix(false)} testID="etape-semaine" />
    </LocalSheet>
  );
}

/* ---------- Le même programme, à partir d'un autre lundi ---------- */
type PropsRefaire = { v: BlockView; plan: Planning; onClose: () => void; onRefait: (id: string) => void };
function RefaireFeuille({ demande, ...reste }: PropsRefaire & { demande: { de: string } | null }) {
  const d = useDemande(demande);
  return d ? <Refaire key={d.numero} visible={Boolean(demande)} {...reste} /> : null;
}
function Refaire({ visible, v, plan, onClose, onRefait }: PropsRefaire & { visible: boolean }) {
  const { schedule, options, today } = plan, premier = TrainingBlock.firstOpen(schedule, today);
  const [debut, setDebut] = useState(premier), [nom, setNom] = useState(t("programme.refaireNom", { nom: v.title })), [refus, setRefus] = useState("");
  const finir = async () => {
    const lundi = WeekPlan.weekOf(debut);
    let r: Ecrit;
    try { r = TrainingBlock.duplicate(schedule, v.id, { start: lundi < premier ? premier : lundi, title: nom.trim() }, { ...options, at: new Date().toISOString() }); } catch (e) { return setRefus(refusProgramme(e)); }
    const phrase = await plan.ecrire({ schedule: r.schedule }, t("programme.refait"));
    if (phrase) return setRefus(phrase);
    onClose(); onRefait(String(r.block.id));
  };
  return (
    <LocalSheet visible={visible} onClose={onClose} title={t("programme.refaire")} footer={<View style={{ gap: 8 }}><Erreur testID="refaire-erreur">{refus}</Erreur><Button label={t("programme.creer")} loading={plan.occupe} onPress={finir} testID="refaire-valider" /></View>}>
      <View style={{ gap: 20 }}>
        <RangeeJour libelle={t("programme.refaireDebut")} jour={debut} min={today} last onChange={(k) => { setRefus(""); setDebut(k); }} testID="refaire-debut" />
        <TextField label={t("programme.nom")} value={nom} maxLength={80} onChangeText={setNom} testID="refaire-nom" />
      </View>
    </LocalSheet>
  );
}

const styles = feuille(() => ({ texte: { alignSelf: "flex-start", marginLeft: -12 }, cocher: { flexDirection: "row", alignItems: "center", gap: 12 }, trait: { borderBottomWidth: 1, borderBottomColor: colors.line2 } }));
