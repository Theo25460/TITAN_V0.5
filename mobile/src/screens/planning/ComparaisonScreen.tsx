/* L4, comparer deux versions d'un programme (PLA-01) : la dernière étape de l'éditeur. Les nombres du planning actuel à côté des deux
   versions, chaque semaine à régler, une version à choisir, et de quoi annuler ce choix. Le planning ne change pas tant que rien n'est choisi
   (core/web/block-scenario.js). */
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useEffect, useMemo, useRef, useState } from "react";
import { useWindowDimensions, View } from "react-native";
import { Screen } from "../../components/Screen";
import { BlockScenario, Format, TrainingBlock, WeekPlan, type PlanDay, type Schedule, type ScenarioComparison } from "../../core";
import { formatDate, t, useLocale } from "../../i18n";
import { dateDe, jourMois, majuscule } from "../../lib/prevoir";
import { apercuVersion, ouvert, refusVersion } from "../../lib/programmePhrases";
import { shortSport } from "../../lib/repeat";
import type { RootParams } from "../../navigation/types";
import { feuille } from "../../theme/mode";
import { colors, layout, radius, textStyles } from "../../theme/tokens";
import { Button, IconButton } from "../../ui/Button";
import { Chip, Segmented, TextField } from "../../ui/Controls";
import { ListRow, Table } from "../../ui/Rows";
import { LocalSheet } from "../../ui/Sheet";
import { Attente } from "../../ui/Panne";
import { LARGE, Txt } from "../../ui/Txt";
import { Bascule, Choisir, Confirmer, type DemandeConfirmer, Erreur, Page, Puces, RangeeJour, Signe, Tete, useDemande } from "./Commun";
import { usePlanning, type Planning } from "./donnees";
import { SemaineJours } from "./SemaineJours";

type Version = "a" | "b";
type Quand = { today: string; zone: string | null; pauses: string[]; at: string };
type Geste = (s: Schedule, o: Quand) => { schedule: Schedule };
const DUREES = [2, 3, 4, 6, 8];
type Props = NativeStackScreenProps<RootParams, "Comparaison">;

export function ComparaisonScreen({ navigation, route }: Props) {
  useLocale();
  const plan = usePlanning(), { schedule, logs, options, pret, message } = plan, { id, de } = route.params ?? {};
  const c = useMemo(() => { if (!id) return null; try { return BlockScenario.list(schedule).some((s) => s.id === id) ? BlockScenario.compare(schedule, logs, id, options) : null; } catch { return null; } }, [id, schedule, logs, options]);
  const [vue, setVersion] = useState<Version>("a"), [menu, setMenu] = useState(false), [confirmer, setConfirmer] = useState<DemandeConfirmer | null>(null), [depuis, setDepuis] = useState(false);
  const [semaine, setSemaine] = useState<{ i: number } | null>(null), [pris, setPris] = useState<{ i: number } | null>(null), [etape, setEtape] = useState<{ id: string } | null>(null), [renommer, setRenommer] = useState<{ k: Version } | null>(null);
  const parti = useRef(false), perdue = pret && Boolean(id) && !c;
  useEffect(() => { if (perdue && !parti.current) { message({ text: t("comparer.disparue") }); navigation.setParams({ id: undefined }); } }, [perdue]); // eslint-disable-line react-hooks/exhaustive-deps

  const choix = c?.applied && !c.applied.undone ? c.applied : null, version = choix?.variant ?? vue;
  const garder = async (geste: Geste, fait = ""): Promise<string> => {
    let r: { schedule: Schedule };
    try { r = geste(schedule, { ...options, at: new Date().toISOString() }); } catch (e) { return refusVersion(e); }
    return plan.ecrire({ schedule: r.schedule }, fait);
  };
  const dire = (phrase: string) => { if (phrase) message({ text: phrase }); };
  const faire = (geste: Geste, fait: string) => { void garder(geste, fait).then(dire); };
  /** Montre ce que le choix, ou son annulation, va faire ; puis l'écrit. */
  const demander = (geste: (s: Schedule, o: Quand) => ReturnType<typeof BlockScenario.undo>, { titre, oui, fait }: { titre: string; oui: string; fait: string }) => {
    let lignes: string[];
    try { lignes = apercuVersion(geste(schedule, { ...options, at: new Date().toISOString() }).preview); } catch (e) { return dire(refusVersion(e)); }
    setConfirmer({ titre, oui, lignes, faire: () => garder(geste, fait) });
  };
  if (!pret || !c) {
    return (
      <Page>
        <Tete titre={t("comparer.titre")} />
        {!pret ? <Screen contentContainerStyle={{ paddingTop: 4 }}><Attente q={plan.journal} rows={4} phrase={t("accueil.panne")} /></Screen> : id ? null : <Nouvelle plan={plan} de={de} onCree={(neuf) => { setVersion("a"); navigation.setParams({ id: neuf }); }} />}
      </Page>
    );
  }
  const possibles = c.weeks.filter((w) => w >= c.open), nom = c.plans[version].name, a = c.plans.a.name, b = c.plans.b.name, m = etape ? c.milestones.find((x) => x.id === etape.id) : null;
  const choisirDepuis = (from: string) => demander((s, o) => BlockScenario.apply(s, logs, c.id, { variant: version, from }, o), { titre: t("comparer.choisir", { nom }), oui: t("comparer.choisir", { nom }), fait: t("comparer.appliquee") });
  const choisir = () => { if (!possibles.length) return dire(t("comparer.erreurs.FINI")); if (possibles.length === 1) return choisirDepuis(possibles[0]!); setDepuis(true); };
  const actions = [{ id: "nom-a", libelle: t("comparer.renommer", { nom: a }) }, { id: "nom-b", libelle: t("comparer.renommer", { nom: b }) }, ...(choix ? [] : [{ id: "ab", libelle: t("comparer.copier", { de: a, vers: b }) }, { id: "ba", libelle: t("comparer.copier", { de: b, vers: a }) }, { id: "retirer", libelle: t("comparer.retirer"), danger: true }])];
  const surMenu = (x: string) => {
    if (x === "nom-a" || x === "nom-b") setRenommer({ k: x.slice(-1) as Version });
    else if (x === "ab" || x === "ba") faire((s, o) => BlockScenario.copyVariant(s, c.id, { from: x[0] as Version, to: x[1] as Version }, o), t("comparer.copiee"));
    else setConfirmer({ titre: t("comparer.retirerTitre"), phrase: t("comparer.retirerTexte"), oui: t("programme.oter"), danger: true, faire: async () => {
      parti.current = true;
      const phrase = await garder((s, o) => BlockScenario.discard(s, c.id, o), t("comparer.retiree"));
      if (phrase) { parti.current = false; return phrase; }
      if (navigation.canGoBack()) navigation.goBack(); else navigation.replace("Programmes");
      return "";
    } });
  };
  return (
    <Page>
      <Tete titre={c.title}><IconButton icon="more" label={t("comparer.menu")} onPress={() => setMenu(true)} testID="comparer-menu" /></Tete>
      <Screen contentContainerStyle={{ paddingTop: 4 }}>
        <Contenu c={c} version={version} choix={choix} occupe={plan.occupe} onVersion={setVersion} onSemaine={(i) => setSemaine({ i })} onEtape={(x) => setEtape({ id: x })} onChoisir={choisir}
          onAdapter={() => faire((s, o) => BlockScenario.fit(s, c.id, { variant: version, week: "all" }, o), t("comparer.adaptee"))}
          onAnnuler={() => demander((s, o) => BlockScenario.undo(s, logs, c.id, o), { titre: t("comparer.annulerTitre"), oui: t("comparer.annuler"), fait: t("comparer.annulee") })} />
      </Screen>
      <Choisir visible={menu} titre={c.title} options={actions} onChoisir={surMenu} onClose={() => setMenu(false)} testID="comparer-menu" />
      <Choisir visible={depuis} titre={t("comparer.choisirDepuis")} options={possibles.map((w) => ({ id: w, libelle: majuscule(jourMois(w)) }))} onChoisir={choisirDepuis} onClose={() => setDepuis(false)} testID="comparer-depuis" />
      <Choisir visible={Boolean(m)} titre={t("comparer.etapeSemaine")} actif={m?.[version] ? String(c.weeks.indexOf(m[version]!)) : ""} options={c.weeks.map((w, i) => ({ id: String(i), libelle: t("comparer.semaine", { jour: jourMois(w) }) }))} onClose={() => setEtape(null)} testID="comparer-etape"
        onChoisir={(i) => { if (etape) faire((s, o) => BlockScenario.placeMilestone(s, c.id, { variant: version, milestone: etape.id, week: Number(i) }, o), t("comparer.gardee")); }} />
      <SemaineVersion demande={semaine} c={c} version={version} plan={plan} onClose={() => setSemaine(null)} onPris={(i) => { setSemaine(null); setPris({ i }); }} onJour={(i, day, value, toutes) => garder((s, o) => BlockScenario.setDay(s, c.id, { variant: version, week: toutes ? "all" : i, day, value }, o))} />
      <JoursPris demande={pris} c={c} occupe={plan.occupe} onClose={() => setPris(null)} onGarder={(week, days, pause) => garder((s, o) => BlockScenario.setAvailability(s, c.id, { week, days, pause }, o), t("comparer.gardee"))} />
      <Renommer demande={renommer} c={c} occupe={plan.occupe} onClose={() => setRenommer(null)} onGarder={(variant, name) => garder((s, o) => BlockScenario.rename(s, c.id, { variant, name }, o), t("comparer.gardee"))} />
      <Confirmer demande={confirmer} occupe={plan.occupe} onClose={() => setConfirmer(null)} />
    </Page>
  );
}

/* ---------- Commencer : la durée, le premier lundi, deux noms si la personne en veut ---------- */
function Nouvelle({ plan, de, onCree }: { plan: Planning; de?: string; onCree: (id: string) => void }) {
  const { schedule, options, today } = plan, premier = TrainingBlock.firstOpen(schedule, today);
  const programme = useMemo(() => { try { return de ? TrainingBlock.view(schedule, [], de, { today }) : null; } catch { return null; } }, [schedule, de, today]);
  const [v, setV] = useState(() => {
    const start = programme && programme.start > premier ? programme.start : premier;
    const reste = programme && ouvert(programme) ? (Date.parse(`${programme.end}T12:00:00Z`) - Date.parse(`${start}T12:00:00Z`)) / 86400000 / 7 : 4;
    return { count: DUREES.filter((x) => x <= Math.max(2, Math.ceil(reste))).pop() ?? 2, start, a: "", b: "" };
  });
  const [refus, setRefus] = useState({ debut: "", tout: "" });
  const changer = (plus: Partial<typeof v>) => { setRefus({ debut: "", tout: "" }); setV((x) => ({ ...x, ...plus })); };
  const commencer = async () => {
    const lundi = WeekPlan.weekOf(v.start);
    if (WeekPlan.addDays(lundi, 6) < premier) return setRefus({ debut: t("comparer.erreurs.DEBUT"), tout: "" });
    let r: ReturnType<typeof BlockScenario.create>;
    try { r = BlockScenario.create(schedule, { title: programme?.title || t("comparer.titreSeul", { jour: jourMois(today) }), count: v.count, start: lundi < premier ? premier : lundi, names: { a: v.a.trim() || t("comparer.noms.a"), b: v.b.trim() || t("comparer.noms.b") } }, { ...options, at: new Date().toISOString() }); }
    catch (e) { return setRefus({ debut: refusVersion(e), tout: "" }); }
    const tout = await plan.ecrire({ schedule: r.schedule }, "");
    if (tout) setRefus({ debut: "", tout }); else onCree(String(r.scenario.id));
  };
  return (
    <Screen keyboard contentContainerStyle={{ paddingTop: 4 }}>
      <View style={{ gap: 28 }}>
        <Txt>{t("comparer.phrase")}</Txt>
        <View style={{ gap: 4 }}>
          <Txt as="row" accessibilityRole="header">{t("comparer.duree")}</Txt>
          <Puces nom={t("comparer.duree")} options={DUREES.map((n) => ({ id: String(n), libelle: String(n) }))} actif={String(v.count)} onChange={(n) => changer({ count: Number(n) })} testID="cp-duree" />
          <RangeeJour libelle={t("comparer.debut")} jour={v.start} min={today} erreur={refus.debut} last onChange={(start) => changer({ start })} testID="cp-debut" />
        </View>
        <TextField label={t("comparer.nomA")} placeholder={t("comparer.noms.a")} value={v.a} maxLength={40} onChangeText={(a) => changer({ a })} testID="cp-a" />
        <TextField label={t("comparer.nomB")} placeholder={t("comparer.noms.b")} value={v.b} maxLength={40} onChangeText={(b) => changer({ b })} testID="cp-b" />
        <Erreur testID="cp-erreur">{refus.tout}</Erreur>
        <Button label={t("comparer.commencer")} loading={plan.occupe} onPress={commencer} testID="cp-commencer" />
      </View>
    </Screen>
  );
}

/* ---------- La comparaison ---------- */
const duree = (x: { sessions: number; minutes: number; unknown: number }) => (x.sessions ? (x.minutes ? Format.duration(x.minutes) : t("comparer.sansDuree", { count: x.unknown })) : t("comparer.aucune"));
function Tableau({ c }: { c: ScenarioComparison }) {
  const { fontScale, width } = useWindowDimensions(), p = c.plans, cols = ["active", "a", "b"] as const;
  const ligne = (nom: string, lire: (k: (typeof cols)[number]) => string | number) => [nom, ...cols.map((k) => String(lire(k)))];
  const tete = ["", t("comparer.actuel"), p.a.name, p.b.name], rangs = [
    ...c.rows.map((r) => ligne(shortSport(r.sport), (k) => duree(r[k]))), ligne(t("comparer.total"), (k) => duree(p[k])), ligne(t("comparer.libres"), (k) => p[k].free),
    ...(c.milestones.length ? [ligne(t("comparer.deplacees"), (k) => (k === "active" ? 0 : c.moved[k]))] : []), ...(c.conflicts.active || c.conflicts.a || c.conflicts.b ? [ligne(t("comparer.pris"), (k) => c.conflicts[k])] : []),
  ];
  // 0,49 em : la plus large de ces durées dans la police de l'app, mesurée dans les trois langues.
  // Un temps ne se coupe pas en deux, « Aucune séance » le peut. Quatre colonnes si tout tient, sinon le nom de la ligne au-dessus, sinon trois phrases courtes.
  const tient = (mot: string, place: number) => mot.length * textStyles.label.fontSize * 0.49 * fontScale <= place, dans = Math.min(width, 720) - 2 * layout.margin;
  const temps = (n: number) => rangs.every((r) => r.slice(1).every((v) => tient(v, ((dans - 12 * (n - 1)) / n) * (/\d/.test(v) ? 1 : 2)))), grand = fontScale > LARGE;
  if (!grand && temps(4) && rangs.every((r) => tient(r[0]!, (dans - 36) / 2))) return <Table head={tete} rows={rangs} testID="comparer-ligne" />;
  if (!grand && temps(3)) return (
    <View testID="comparer-etage">
      <View style={styles.trois} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">{tete.slice(1).map((h, k) => <Txt key={k} as="legend" style={styles.tiers}>{h}</Txt>)}</View>
      {rangs.map((r, i) => (
        <View key={i} accessible accessibilityLabel={r.map((v, k) => `${tete[k]} ${v}`.trim()).join(", ")} testID={`comparer-ligne-${i + 1}`} style={styles.haute}>
          <Txt as="secondary">{r[0]!}</Txt><View style={styles.trois}>{r.slice(1).map((v, k) => <Txt key={k} as="label" style={styles.tiers}>{v}</Txt>)}</View>
        </View>
      ))}
    </View>
  );
  return <View testID="comparer-phrases">{rangs.map((r, i) => <View key={i} accessible testID={`comparer-ligne-${i + 1}`} style={styles.haute}><Txt as="row">{r[0]!}</Txt>{[1, 2, 3].map((k) => <Txt key={k} as="secondary">{`${tete[k]} : ${r[k]}`}</Txt>)}</View>)}</View>;
}

function Contenu({ c, version, choix, occupe, onVersion, onSemaine, onEtape, onChoisir, onAdapter, onAnnuler }: {
  c: ScenarioComparison; version: Version; choix: ScenarioComparison["applied"]; occupe: boolean; onVersion: (v: Version) => void; onSemaine: (i: number) => void; onEtape: (id: string) => void; onChoisir: () => void; onAdapter: () => void; onAnnuler: () => void;
}) {
  const p = c.plans[version], fait = c.observed, moyenne = fait.weeks && fait.minutes ? Math.round(fait.minutes / fait.weeks) : 0;
  return (
    <View style={{ gap: layout.section }}>
      {choix ? (
        <View style={styles.choix} testID="comparer-choix">
          <ListRow visual={<Signe icone="check" />} title={t("comparer.choisie", { nom: choix.name })} detail={t("comparer.depuis", { jour: jourMois(choix.from) })} last />
          <Button kind="secondary" label={t("comparer.annuler")} disabled={occupe} onPress={onAnnuler} testID="comparer-annuler" />
        </View>
      ) : c.applied?.undone ? <View style={styles.choix} testID="comparer-annulee"><ListRow title={t("comparer.annulee")} detail={t("comparer.annuleeDetail")} last /></View> : null}
      <View style={{ gap: 12 }}>
        <Tableau c={c} />
        {moyenne ? <Txt as="secondary" testID="comparer-recent">{t("comparer.recent", { count: fait.weeks, duree: Format.duration(moyenne) })}</Txt> : null}
      </View>
      <View style={{ gap: 12 }}>
        <Segmented label={t("comparer.versions")} options={(["a", "b"] as const).map((k) => ({ value: k, label: c.plans[k].name }))} value={version} onChange={onVersion} testID="comparer-version" />
        <View>
          {p.weeks.map((w, i) => {
            const dispo = c.availability[i], jours = dispo?.days ? dispo.days.filter((x) => !x).length : 0, detail = [w.sessions ? t("comparer.seances", { count: w.sessions }) : t("programme.repos"), dispo?.pause ? t("comparer.pause") : jours ? t("comparer.joursPris", { count: jours }) : ""].filter(Boolean).join(", ");
            return <ListRow key={w.week} title={t("comparer.semaine", { jour: jourMois(w.week) })} detail={detail} note={w.minutes ? Format.duration(w.minutes) : undefined} last={i === p.weeks.length - 1} onPress={!choix && w.week >= c.open ? () => onSemaine(i) : undefined} testID={`version-semaine-${i}`} />;
          })}
        </View>
        {c.milestones.length ? (
          <View>
            <Txt as="row" accessibilityRole="header">{t("comparer.etapes")}</Txt>
            {c.milestones.map((m, i) => <ListRow key={m.id} visual={<Signe icone="flag" />} title={m.title} detail={m[version] ? t("comparer.semaine", { jour: jourMois(m[version]!) }) : t("comparer.sansSemaine")} last={i === c.milestones.length - 1} onPress={choix ? undefined : () => onEtape(m.id)} testID={`version-etape-${m.id}`} />)}
          </View>
        ) : null}
      </View>
      {choix ? null : (
        <View style={{ gap: 12 }}>
          {p.same ? <Txt as="secondary">{t("comparer.pareille")}</Txt> : null}
          <Button label={t("comparer.choisir", { nom: p.name })} disabled={p.same} loading={occupe} onPress={onChoisir} testID="comparer-choisir" />
          {c.conflicts[version] ? <Button kind="secondary" label={t("comparer.adapter")} disabled={occupe} onPress={onAdapter} testID="comparer-adapter" /> : null}
        </View>
      )}
    </View>
  );
}

/* ---------- Une semaine d'une version : ses sept jours, pour elle seule ou pour toutes, et les jours pris ---------- */
type PropsSemaine = { c: ScenarioComparison; version: Version; plan: Planning; onClose: () => void; onPris: (i: number) => void; onJour: (i: number, jour: number, valeur: PlanDay, toutes: boolean) => Promise<string> };
function SemaineVersion({ demande, ...reste }: PropsSemaine & { demande: { i: number } | null }) {
  const d = useDemande(demande);
  return d && reste.c.weeks[d.quoi.i] ? <UneSemaine key={d.numero} visible={Boolean(demande)} i={d.quoi.i} {...reste} /> : null;
}
function UneSemaine({ visible, i, c, version, plan, onClose, onPris, onJour }: PropsSemaine & { visible: boolean; i: number }) {
  const [toutes, setToutes] = useState(false), [refus, setRefus] = useState("");
  const p = c.plans[version], sport = c.rows[0]?.sport ?? "running";
  return (
    <LocalSheet visible={visible} onClose={onClose} title={t("comparer.semaine", { jour: jourMois(c.weeks[i]!) })}>
      <Txt as="secondary">{p.name}</Txt>
      <SemaineJours jours={(p.weeks[i]?.days ?? []) as PlanDay[]} sport={sport} plan={plan} onChange={(jour, valeur) => { void onJour(i, jour, valeur, toutes).then(setRefus); }} />
      <Erreur testID="version-erreur">{refus}</Erreur>
      <Bascule label={t("comparer.toutes")} hint={t("comparer.toutesDetail")} value={toutes} onChange={setToutes} testID="version-toutes" />
      <ListRow visual={<Signe icone="calendar" />} title={t("comparer.disponibles")} last onPress={() => onPris(i)} testID="version-pris" />
    </LocalSheet>
  );
}

/** Les jours où la personne ne peut pas, ou une semaine de pause. */
type PropsPris = { c: ScenarioComparison; occupe: boolean; onClose: () => void; onGarder: (semaine: number, jours: boolean[], pause: boolean) => Promise<string> };
function JoursPris({ demande, ...reste }: PropsPris & { demande: { i: number } | null }) {
  const d = useDemande(demande);
  return d && reste.c.weeks[d.quoi.i] ? <Pris key={d.numero} visible={Boolean(demande)} i={d.quoi.i} {...reste} /> : null;
}
function Pris({ visible, i, c, occupe, onClose, onGarder }: PropsPris & { visible: boolean; i: number }) {
  const avant = c.availability[i];
  const [libres, setLibres] = useState<boolean[]>(() => (avant?.days ? [...avant.days] : Array<boolean>(7).fill(true))), [pause, setPause] = useState(Boolean(avant?.pause)), [refus, setRefus] = useState("");
  const finir = async () => { const phrase = await onGarder(i, libres, pause); if (phrase) setRefus(phrase); else onClose(); };
  return (
    <LocalSheet visible={visible} onClose={onClose} title={t("comparer.disponibles")} footer={<View style={{ gap: 8 }}><Erreur testID="pris-erreur">{refus}</Erreur><Button label={t("programme.enregistrer")} loading={occupe} onPress={finir} testID="pris-valider" /></View>}>
      <View style={{ gap: 12 }}>
        <Txt as="secondary">{t("comparer.disponiblesAide")}</Txt>
        <View style={styles.puces}>{libres.map((libre, j) => <Chip key={j} label={majuscule(formatDate(dateDe(WeekPlan.addDays("2026-01-05", j)), { weekday: "short" }).replace(".", ""))} selected={!libre} onPress={() => setLibres(libres.map((x, k) => (k === j ? !x : x)))} testID={`pris-${j}`} />)}</View>
        <Bascule label={t("comparer.semainePause")} value={pause} onChange={setPause} last testID="pris-pause" />
      </View>
    </LocalSheet>
  );
}

type PropsNom = { c: ScenarioComparison; occupe: boolean; onClose: () => void; onGarder: (k: Version, nom: string) => Promise<string> };
function Renommer({ demande, ...reste }: PropsNom & { demande: { k: Version } | null }) {
  const d = useDemande(demande);
  return d ? <UnNom key={d.numero} visible={Boolean(demande)} k={d.quoi.k} {...reste} /> : null;
}
function UnNom({ visible, k, c, occupe, onClose, onGarder }: PropsNom & { visible: boolean; k: Version }) {
  const avant = c.plans[k].name, [nom, setNom] = useState(avant), [titre] = useState(avant), [refus, setRefus] = useState("");
  const finir = async () => { if (!nom.trim()) return setRefus(t("comparer.erreurs.NOM")); const phrase = await onGarder(k, nom.trim()); if (phrase) setRefus(phrase); else onClose(); };
  return (
    <LocalSheet visible={visible} onClose={onClose} title={t("comparer.renommer", { nom: titre })} footer={<Button label={t("programme.enregistrer")} loading={occupe} onPress={finir} testID="nom-valider" />}>
      <TextField label={t("programme.nom")} value={nom} maxLength={40} error={refus || undefined} onChangeText={(s) => { setRefus(""); setNom(s); }} testID="cp-nom" />
    </LocalSheet>
  );
}

const styles = feuille(() => ({
  trois: { flexDirection: "row", gap: 12 },
  tiers: { flex: 1 },
  haute: { gap: 2, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.line2 },
  choix: { gap: 4, padding: 16, paddingTop: 4, borderRadius: radius.r2, backgroundColor: colors.bg2 },
  puces: { flexDirection: "row", flexWrap: "wrap", columnGap: 8 },
}));
