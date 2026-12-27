/* Les sorties et les séances proposées (N8). Une personne invitée lit le secteur, le jour et l'allure ; le lieu exact, le mot et le parcours
   n'arrivent sur son téléphone que lorsqu'elle dit oui. Accepter une séance l'écrit dans son planning, jamais sans son accord. */
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useEffect, useLayoutEffect, useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";
import { Alert } from "../../components/Dialog";
import { DateTimePickerAndroid } from "../../components/Picker";
import { PlayerSafetyButton, usePlayerSafety, type SafetyTarget } from "../../components/PlayerSafety";
import { Tap } from "../../components/Pressable";
import { Screen } from "../../components/Screen";
import { Format, Sports } from "../../core";
import { Commune, type Allure } from "../../core/commune";
import { Prevision } from "../../core/planning";
import { useOwner } from "../../data/auth";
import { type Cordee, type MonParcours, type Proposition, type Sortie, useCordeeCommune, useGeste, useMesParcours, usePropositions, useSorties } from "../../data/commune";
import { useLogs, usePrefs, useSocial } from "../../data/hooks";
import { t, useLocale } from "../../i18n";
import type { RootParams } from "../../navigation/types";
import { SpaceProvider } from "../../theme/space";
import { layout } from "../../theme/tokens";
import { Button } from "../../ui/Button";
import { CountRow, TextField } from "../../ui/Controls";
import { useMessage } from "../../ui/Message";
import { sheetsClosed } from "../../ui/modalTurn";
import { Empty, ListRow, Section, Sport } from "../../ui/Rows";
import { LocalSheet } from "../../ui/Sheet";
import { Skeleton } from "../../ui/Skeleton";
import { Txt } from "../../ui/Txt";
import { Answer, Failed, useLast } from "../community/parts";
import { capital, firstName, lower } from "../community/words";
import { Choisir, RangeeJour } from "../planning/Commun";
import { usePlanning } from "../planning/donnees";
import { allure, cle, dans, enumerer, heure, jourMois, km, mesSeances, nomDe, prenom, quand, seanceDe, siens, titreSortie, venus } from "./mots";
import { ChoixSport, Dessin, Puces, Refus, Visage } from "./pieces";

type Nav = { navigate: (name: string, params?: object) => void };
const DUREES = [30, 60, 90, 120, 180, 300];
const durees = (v: number) => (DUREES.includes(v) ? DUREES : [...DUREES, v].sort((a, b) => a - b)).map((n) => ({ id: String(n), libelle: Format.duration(n) }));
const VisuelSport = ({ sport }: { sport: string }) => <Sport icon={Sports.iconOf(sport)} family={Sports.familyOf(sport)} />;
const aVenir = (l: Sortie[] | null) => (l ?? []).filter((s) => !s.cancelled && !s.over && !s.started);
/** Les sports proposés d'abord : les miens. */
function useSiens(actif = "") {
  const { logs } = useLogs(), favoris = usePrefs().favoriteSports;
  return useMemo(() => siens(logs, favoris, actif), [logs, favoris, actif]);
}
const agirSortie = (geste: ReturnType<typeof useGeste>["geste"], id: string, action: "going" | "declined" | "cancel" | "link", dit: string, o: { log?: string | null; nomme?: boolean } = {}) =>
  geste<Sortie[]>(`${action}-${id}`, "titan_outing_act_v1", { p_outing: id, p_action: action, p_log: o.log ?? null }, "sorties", { dit, nomme: o.nomme });

/* ---------- La prochaine sortie, et toutes les autres ---------- */
export function ProchaineSortie({ owner, navigation, proposer = false, cordee = null }: { owner: string; navigation: Nav; /** Sans sortie prévue, propose d'en faire une. */ proposer?: boolean; cordee?: Cordee | null }) {
  const { data } = useSorties(owner), { geste, busy } = useGeste(owner), [forme, setForme] = useState(false);
  // Une sortie qui attend ma réponse passe devant celle où je vais déjà.
  const liste = aVenir(data), s = liste.find((x) => x.me === "invited" && x.left > 0) ?? liste[0];
  if (!s) return proposer && data ? <><Button kind="secondary" label={t("commune.sorties.proposer")} onPress={() => setForme(true)} testID="sortie-proposer" /><FormeSortie owner={owner} visible={forme} cordee={cordee} toute onClose={() => setForme(false)} onFaite={(id) => navigation.navigate("Outing", { id })} /></> : null;
  const phrase = `${[titreSortie(s), km(s.distanceM)].filter(Boolean).join(", ")}. ${venus(s)}`.trim();
  return (
    <View style={styles.prochaine} testID={`prochaine-${s.id}`}>
      <Tap onPress={() => navigation.navigate("Outing", { id: s.id })} accessibilityLabel={`${quand(s)}. ${phrase}`} style={styles.mots} testID="prochaine-ouvrir"><Txt as="section">{quand(s)}</Txt><Txt>{phrase}</Txt></Tap>
      {s.me === "invited" && s.left > 0 ? <Button kind="secondary" label={t("commune.sorties.jyVais")} loading={busy === `going-${s.id}`} onPress={() => { void agirSortie(geste, s.id, "going", t("commune.sorties.tuViens"), { nomme: true }); }} testID="prochaine-oui" /> : null}
    </View>
  );
}

const Rangee = ({ s, last, onPress }: { s: Sortie; last: boolean; onPress: () => void }) => (
  <ListRow visual={<VisuelSport sport={s.sport} />} title={quand(s)} detail={s.cancelled ? t("commune.sorties.annulee") : `${titreSortie(s)}${s.me === "invited" ? `, ${t("commune.sorties.attendReponse")}` : ""}`} onPress={onPress} last={last} testID={`sortie-${s.id}`} />
);
/** Dans Clubs. Sans relation ni Cordée, proposer une sortie n'aurait personne à qui s'adresser : la section attend. */
export function SectionSorties({ owner, navigation, cordee, amis }: { owner: string; navigation: Nav; cordee: Cordee | null; amis: number }) {
  const { data, panne, relire } = useSorties(owner), [toutes, setToutes] = useState(false), [forme, setForme] = useState(false);
  const liste = (data ?? []).filter((s) => !s.over && (!s.cancelled || s.me === "going"));
  if (panne) return <Failed text={t("commune.sorties.erreur")} onRetry={() => { void relire(); }} />;
  if (!data || (!amis && !cordee && !liste.length)) return null;
  const aller = (id: string) => navigation.navigate("Outing", { id });
  return (
    <View style={styles.section} testID="sorties">
      <Txt as="section">{t("commune.sorties.nom")}</Txt>
      {liste.length ? <View>{liste.slice(0, 2).map((s, i, l) => <Rangee key={s.id} s={s} last={i === l.length - 1} onPress={() => aller(s.id)} />)}</View> : null}
      <Button kind="secondary" label={t("commune.sorties.proposer")} onPress={() => setForme(true)} testID="sortie-proposer" />
      {liste.length > 2 ? <Button kind="text" label={t("commune.sorties.toutes", { n: liste.length })} onPress={() => setToutes(true)} testID="sorties-toutes" /> : null}
      <LocalSheet visible={toutes} tall onClose={() => setToutes(false)} title={t("commune.sorties.nom")}><View>{liste.map((s, i) => <Rangee key={s.id} s={s} last={i === liste.length - 1} onPress={async () => { setToutes(false); await sheetsClosed(); aller(s.id); }} />)}</View></LocalSheet>
      <FormeSortie owner={owner} visible={forme} cordee={cordee} onClose={() => setForme(false)} onFaite={aller} />
    </View>
  );
}

/* ---------- La page d'une sortie ---------- */
/* i18n-dynamic: "commune.sorties.changement." (ce qui a changé) */
export function SortieScreen({ route, navigation }: NativeStackScreenProps<RootParams, "Outing">) {
  useLocale();
  const owner = useOwner(), { cordee } = useCordeeCommune(owner), lue = useSorties(owner), s = lue.data?.find((x) => x.id === route.params.id) ?? null;
  const titre = s ? Sports.label(s.sport) : t("commune.sorties.une");
  useLayoutEffect(() => { navigation.setOptions({ title: titre }); }, [navigation, titre]);
  const clubs = () => navigation.navigate("Tabs", { screen: "Community", params: { vue: "clubs" } });
  return (
    <SpaceProvider space="cercle">
      <Screen padded={false} space="cercle" onRefresh={() => { void lue.relire(); }} testID="sortie-page">
        <View style={styles.page}>
          {s ? <Detail owner={owner} s={s} cordee={cordee} navigation={navigation as unknown as Nav} onPartie={clubs} />
            : lue.attend ? <Skeleton rows={5} /> : lue.panne ? <Failed text={t("commune.sorties.erreur")} onRetry={() => { void lue.relire(); }} />
            : <Empty sentence={t("commune.refus.OUTING_NOT_FOUND")} action={t("community.views.clubs")} onAction={clubs} />}
        </View>
      </Screen>
    </SpaceProvider>
  );
}

function Detail({ owner, s, cordee, navigation, onPartie }: { owner: string; s: Sortie; cordee: Cordee | null; navigation: Nav; onPartie: () => void }) {
  const { geste, busy } = useGeste(owner), safety = usePlayerSafety(), [forme, setForme] = useState(false);
  const vient = s.mine || s.me === "going", avant = !s.started && !s.cancelled, change = vient && !s.mine && avant && s.changed.length > 0 && !!s.changedAt && Date.now() - Date.parse(s.changedAt) < 7 * 86_400_000;
  const faits = [Format.duration(s.minutes), km(s.distanceM), lower(allure(s.pace))].filter(Boolean).join(", "), gens = [...(s.host ? [s.host] : []), ...s.people], attendent = (s.guests ?? []).filter((g) => g.status === "invited");
  const refuser = async () => { if ((await agirSortie(geste, s.id, "declined", t("commune.sorties.prevenue"))).ok) onPartie(); };
  const annuler = () => Alert.alert(t("commune.sorties.annulerTitre"), t("commune.sorties.annulerPhrase"), [{ text: t("common.cancel"), style: "cancel" }, { text: t("commune.sorties.annuler"), style: "destructive", onPress: () => { void agirSortie(geste, s.id, "cancel", t("commune.sorties.annulee")); } }]);
  const cibles: SafetyTarget[] = s.mine ? [] : [{ kind: "outing", targetId: s.id, name: t("commune.signalement.outing"), where: "outing" }];
  return (
    <>
      <View style={styles.mots}>
        <Txt as="section">{quand(s)}</Txt>
        <Txt>{`${s.area}. ${faits}.`}</Txt>
        {change ? <Txt tone="attention" testID="sortie-change">{t("commune.sorties.change", { quoi: enumerer(s.changed.map((x) => t(`commune.sorties.changement.${x}`))) })}</Txt> : null}
      </View>
      <Dessin line={s.line} />
      {vient && s.place ? <View style={styles.mots} testID="sortie-lieu"><Txt as="row">{t("commune.sorties.rendezVous")}</Txt><Txt selectable>{s.place}</Txt>{s.note ? <Txt>{s.note}</Txt> : null}</View>
        : s.cancelled ? null : <Txt as="secondary" testID="sortie-lieu-apres">{t(s.hasRoute ? "commune.sorties.lieuEtParcoursApres" : "commune.sorties.lieuApres")}</Txt>}
      {s.cancelled ? <Txt accessibilityRole="alert" testID="sortie-annulee">{t("commune.sorties.annulee")}</Txt>
        : !avant ? null
        : s.mine ? <View style={styles.boutons}><Button kind="secondary" label={t("commune.sorties.modifier")} onPress={() => setForme(true)} testID="sortie-modifier" /><Button kind="text" label={t("commune.sorties.annuler")} onPress={annuler} testID="sortie-annuler" /></View>
        : s.me === "going" ? <View style={styles.boutons}><Txt>{t("commune.sorties.tuViens")}</Txt><Button kind="secondary" label={t("commune.sorties.plusLibre")} loading={busy === `declined-${s.id}`} onPress={refuser} testID="sortie-non" /></View>
        : s.left > 0 ? (
          <View style={styles.boutons}>
            <Button label={t("commune.sorties.jyVais")} loading={busy === `going-${s.id}`} onPress={() => { void agirSortie(geste, s.id, "going", t("commune.sorties.tuViens"), { nomme: true }); }} testID="sortie-oui" />
            <Button kind="secondary" label={t("commune.sorties.pasCetteFois")} loading={busy === `declined-${s.id}`} onPress={refuser} testID="sortie-non" />
          </View>
        ) : <Txt>{t("commune.refus.OUTING_FULL")}</Txt>}
      {s.started && vient && !s.cancelled ? <Suite s={s} geste={geste} navigation={navigation} /> : null}
      <View style={styles.section}>
        <Txt as="row">{t("commune.sorties.quiVient")}</Txt>
        {gens.map((p, i) => (
          <View key={p.id ?? i} style={styles.ligne}>
            <Visage p={p} size={32} />
            <Txt style={styles.grandit}>{`${nomDe(p)}${p.id === s.host?.id ? `, ${t("commune.sorties.propose")}` : ""}`}</Txt>
            {p.me || !p.id ? null : <PlayerSafetyButton target={{ userId: p.id, name: nomDe(p), where: "outing" }} testID={`safety-sortie-${p.id}`} />}
          </View>
        ))}
        {s.me === "going" && !s.mine ? <View style={styles.ligne} testID="sortie-moi"><Visage p={{ me: true }} size={32} /><Txt style={styles.grandit}>{t("community.common.you")}</Txt></View> : null}
        {avant && s.left > 0 ? <Txt as="secondary">{t("commune.sorties.places", { count: s.left })}</Txt> : null}
        {attendent.length ? <Txt as="secondary">{t("commune.sorties.attendent", { noms: enumerer(attendent.map(prenom)) })}</Txt> : null}
      </View>
      {safety.canReport ? cibles.map((c) => <Button key={c.kind} kind="text" label={t("community.guildChat.report")} accessibilityLabel={`${t("community.guildChat.report")}, ${c.name}`} onPress={() => safety.report(c)} style={styles.debut} testID="sortie-signaler" />) : null}
      {s.mine ? <FormeSortie owner={owner} visible={forme} cordee={cordee} sortie={s} onClose={() => setForme(false)} onFaite={() => {}} /> : null}
    </>
  );
}

/** Après la sortie : chacun associe sa propre séance. Personne ne voit celle d'un autre par ce chemin. */
function Suite({ s, geste, navigation }: { s: Sortie; geste: ReturnType<typeof useGeste>["geste"]; navigation: Nav }) {
  const { logs } = useLogs(), debut = Date.parse(s.startsAt), siennes = mesSeances(logs, debut - 7_200_000, debut + 86_400_000);
  if (s.linked) return (
    <View style={styles.section} testID="sortie-associee">
      <Txt>{t("commune.sorties.associee")}</Txt>
      {s.linkedCount > 1 ? <Txt as="secondary">{t("commune.sorties.associees", { count: s.linkedCount })}</Txt> : null}
      <Button kind="text" label={t("commune.sorties.dissocier")} onPress={() => { void agirSortie(geste, s.id, "link", ""); }} style={styles.debut} testID="sortie-dissocier" />
    </View>
  );
  return (
    <View style={styles.section} testID="sortie-associer">
      <Txt as="section">{t("commune.sorties.associer")}</Txt>
      {siennes.length ? <View>{siennes.map((l, i) => <ListRow key={l.id} visual={<VisuelSport sport={l.sport} />} title={`${Sports.label(l.sport)}, ${heure(l.date)}`} chevron={false} last={i === siennes.length - 1} onPress={() => { void agirSortie(geste, s.id, "link", t("commune.sorties.associee"), { log: String(l.id) }); }} testID={`associer-${l.id}`} />)}</View>
        : <><Txt>{t("commune.sorties.aucuneSeance")}</Txt><Button kind="secondary" label={t("commune.sorties.noter")} onPress={() => navigation.navigate("SessionForm", { sport: s.sport })} testID="sortie-noter" /></>}
    </View>
  );
}

/* ---------- Proposer une sortie, ou la changer ---------- */
type Reponses = { sport: string; jour: string; heure: string; minutes: number; pace: Allure; area: string; place: string; note: string; seats: number; amis: string[]; crew: boolean; route: string | null; touchee: boolean };
const deux = (n: number) => String(n).padStart(2, "0");
const enHeure = (d: Date) => `${deux(d.getHours())}:${deux(d.getMinutes())}`;
const instant = (jour: string, h: string) => new Date(`${jour}T${h}:00`);
/** Samedi à 9 h, le tour le plus simple à proposer. */
const samedi = () => dans((6 - new Date().getDay() + 7) % 7 || 7);
export const nomParcours = (r: MonParcours) => r.name || t("commune.sorties.parcoursDu", { jour: jourMois(r.startedAt) });
const parcoursDit = (r: MonParcours) => [Sports.label(r.sport), km(Number(r.distanceM))].filter(Boolean).join(", ");

export function FormeSortie({ owner, visible, sortie, cordee, toute = false, onClose, onFaite }: { owner: string; visible: boolean; sortie?: Sortie; cordee: Cordee | null; /** Ouverte depuis la page de la Cordée : tout le monde est coché. */ toute?: boolean; onClose: () => void; onFaite: (id: string) => void }) {
  const mesSports = useSiens(), amis = useSocial().data?.friends ?? [], groupe = !!cordee && cordee.count > 1;
  const depart = (): Reponses => (sortie
    ? { sport: sortie.sport, jour: cle(sortie.startsAt), heure: enHeure(new Date(sortie.startsAt)), minutes: sortie.minutes, pace: sortie.pace, area: sortie.area, place: sortie.place ?? "", note: sortie.note ?? "", seats: sortie.seats, amis: [], crew: false, route: null, touchee: false }
    : { sport: mesSports[0] ?? "running", jour: samedi(), heure: "09:00", minutes: 120, pace: "tranquille", area: "", place: "", note: "", seats: 4, amis: [], crew: toute && groupe, route: null, touchee: false });
  const [v, setV] = useState<Reponses>(depart), [erreurs, setErreurs] = useState<Partial<Record<"quand" | "area" | "place" | "qui", string>>>({}), [choix, setChoix] = useState(false);
  const { geste, busy, notice, forget } = useGeste(owner), parcours = useMesParcours(owner, visible).data ?? [], avant = useSorties(owner).data ?? [];
  // Une feuille rouverte repart de ce que la sortie dit maintenant.
  useEffect(() => { if (visible) { setV(depart()); setErreurs({}); forget(); } }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps
  const poser = (x: Partial<Reponses>) => { setErreurs({}); setV((y) => ({ ...y, ...x })); };
  const envoyer = async () => {
    const le = instant(v.jour, v.heure), e: typeof erreurs = {};
    if (!(le.getTime() > Date.now())) e.quand = t("commune.sorties.erreurs.quand");
    if (v.area.trim().length < 2) e.area = t("commune.sorties.erreurs.secteur");
    if (v.place.trim().length < 2) e.place = t("commune.sorties.erreurs.lieu");
    if (!sortie && !v.crew && !v.amis.length) e.qui = t("commune.refus.OUTING_GUESTS");
    if (Object.keys(e).length) return setErreurs(e);
    const p = { ...(sortie ? { id: sortie.id } : { guests: v.amis, crew: v.crew }), sport: v.sport, area: v.area.trim(), place: v.place.trim(), note: v.note.trim(), startsAt: le.toISOString(), minutes: v.minutes, pace: v.pace, seats: v.seats, ...(!sortie || v.touchee ? { route: v.route } : {}) };
    const connues = new Set(avant.map((s) => s.id)), r = await geste<Sortie[]>("sortie", "titan_outing_save_v1", { p }, "sorties", { feuille: true, nomme: true, dit: t(sortie ? "commune.sorties.enregistree" : "commune.sorties.envoyee") });
    if (!r.ok) return;
    onClose();
    const neuve = (r.value ?? []).find((s) => s.mine && !connues.has(s.id));
    if (neuve) { await sheetsClosed(); onFaite(neuve.id); }
  };
  const aLHeure = () => DateTimePickerAndroid.open({ value: instant(v.jour, v.heure), mode: "time", is24Hour: true, onChange: (e, d) => { if (e.type === "set" && d) poser({ heure: enHeure(d) }); } });
  const choisi = parcours.find((r) => r.id === v.route), garde = !!sortie?.hasRoute && !v.touchee;
  const personnes = [...(groupe ? [{ id: "cordee", libelle: t("commune.sorties.touteLaCordee") }] : []), ...amis.map((f) => ({ id: f.id, libelle: firstName(f.name), dit: f.name }))];
  return (
    <LocalSheet visible={visible} tall onClose={onClose} title={t(sortie ? "commune.sorties.modifier" : "commune.sorties.proposer")}
      footer={<View style={styles.pied}><Refus>{notice || erreurs.qui || ""}</Refus><Button label={t(sortie ? "commune.sorties.enregistrer" : "commune.sorties.envoyer")} loading={!!busy} onPress={envoyer} testID="sortie-envoyer" /></View>}>
      <View style={styles.forme} testID="sortie-forme">
        <ChoixSport sports={siensAvec(mesSports, v.sport)} actif={v.sport} onChange={(sport) => poser({ sport })} testID="sortie-sport" />
        <View>
          <RangeeJour libelle={t("commune.sorties.jour")} jour={v.jour} min={dans(0)} max={dans(Commune.REGLES.sortieJours - 1)} erreur={erreurs.quand} onChange={(jour) => poser({ jour })} testID="sortie-jour" />
          <ListRow title={t("commune.sorties.heureChamp")} note={heure(instant(v.jour, v.heure))} onPress={aLHeure} last testID="sortie-heure" />
        </View>
        <Puces nom={t("commune.sorties.duree")} options={durees(v.minutes)} actif={String(v.minutes)} onChange={(n) => poser({ minutes: Number(n) })} testID="sortie-duree" />
        <Puces nom={t("commune.sorties.allureTitre")} options={Commune.ALLURES.map((id) => ({ id, libelle: allure(id) }))} actif={v.pace} onChange={(pace) => poser({ pace: pace as Allure })} testID="sortie-allure" />
        <TextField label={t("commune.sorties.secteur")} placeholder={t("commune.sorties.secteurGris")} value={v.area} onChangeText={(area) => poser({ area })} maxLength={60} error={erreurs.area} testID="sortie-secteur" />
        <TextField label={t("commune.sorties.lieuPrecis")} placeholder={t("commune.sorties.lieuPrecisGris")} value={v.place} onChangeText={(place) => poser({ place })} maxLength={120} error={erreurs.place} testID="sortie-precis" />
        <Txt as="secondary">{t("commune.sorties.lieuPrive")}</Txt>
        <View>
          {parcours.length || sortie?.hasRoute ? <ListRow title={t("commune.sorties.parcours")} detail={choisi ? nomParcours(choisi) : garde ? t("commune.sorties.parcoursGarde") : t("commune.sorties.sansParcours")} onPress={() => setChoix(true)} testID="sortie-parcours" /> : null}
          <CountRow label={t("commune.sorties.placesTitre")} value={v.seats} onChange={(n) => poser({ seats: Math.max(1, n) })} max={20} last testID="sortie-places" />
        </View>
        {sortie || !personnes.length ? null : <Puces nom={t("commune.sorties.avecQui")} options={personnes} actif={[...(v.crew ? ["cordee"] : []), ...v.amis]} onChange={(id) => poser(id === "cordee" ? { crew: !v.crew } : { amis: v.amis.includes(id) ? v.amis.filter((x) => x !== id) : [...v.amis, id] })} testID="sortie-qui" />}
        <TextField label={t("commune.sorties.note")} value={v.note} onChangeText={(note) => poser({ note })} maxLength={200} testID="sortie-note" />
      </View>
      <Choisir visible={choix} titre={t("commune.sorties.parcours")} actif={v.route ?? "aucun"} options={[{ id: "aucun", libelle: t("commune.sorties.sansParcours") }, ...parcours.map((r) => ({ id: r.id, libelle: nomParcours(r), detail: parcoursDit(r) }))]} onChoisir={(id) => poser({ route: id === "aucun" ? null : id, touchee: true })} onClose={() => setChoix(false)} testID="sortie-parcours-choix" />
    </LocalSheet>
  );
}
const siensAvec = (l: string[], actif: string) => (l.includes(actif) ? l : [actif, ...l.slice(0, 4)]);

/* ---------- Les séances proposées ---------- */
/** Ce qui attend ma réponse, puis la dernière séance qu'on vient d'accepter chez moi. */
export function Propositions({ owner }: { owner: string }) {
  const { data } = usePropositions(owner), { geste, busy } = useGeste(owner), { schedule, today, ecrire } = usePlanning(), message = useMessage();
  const recues = (data ?? []).filter((p) => !p.mine && p.status === "pending"), acceptee = (data ?? []).find((p) => p.mine && p.status === "accepted");
  if (!recues.length && !acceptee) return null;
  const repondre = async (p: Proposition, oui: boolean) => {
    const r = await geste<Proposition[]>(`proposition-${p.id}`, "titan_proposal_v1", { p_action: oui ? "accepted" : "declined", p: { id: p.id } }, "propositions", { nomme: oui });
    if (!r.ok || !oui) return r;
    // Acceptée : elle s'écrit dans le planning de ce compte. Une semaine pleine le dit, et la réponse reste envoyée.
    let refus = "";
    try { refus = await ecrire({ schedule: Prevision.prevoir(schedule, { jour: p.day, sport: p.sport, minutes: p.minutes }, { today }).schedule }, t("commune.proposer.posee", { seance: seanceDe(p) })); } catch { refus = "non"; }
    if (refus) message({ text: t("commune.proposer.nonPosee") });
    return r;
  };
  return (
    <View testID="propositions">
      {recues.map((p, i) => (
        <Answer key={p.id} testID={`proposition-${p.id}`} first={i === 0} busy={!!busy} item={{
          id: p.id, face: <Visage p={p.who} />, title: t("commune.proposer.recue", { nom: prenom(p.who) }), detail: capital(seanceDe(p)),
          yes: { label: t("commune.proposer.accepter"), name: `${t("commune.proposer.accepter")}, ${seanceDe(p)}`, onPress: () => repondre(p, true), testID: `proposition-oui-${p.id}` },
          no: { label: t("commune.proposer.refuser"), name: `${t("commune.proposer.refuser")}, ${seanceDe(p)}`, onPress: () => repondre(p, false), testID: `proposition-non-${p.id}` },
        }} />
      ))}
      {acceptee ? <ListRow visual={<Visage p={acceptee.who} />} title={t("commune.proposer.acceptee", { nom: prenom(acceptee.who) })} detail={capital(seanceDe(acceptee))} last testID={`proposition-acceptee-${acceptee.id}`} /> : null}
    </View>
  );
}

export type Proposer = { id: string; name: string; sport?: string | null } | null;
export function ProposerSheet({ owner, qui, onClose }: { owner: string; qui: Proposer; onClose: () => void }) {
  const mesSports = useSiens(), { geste, busy, notice, forget } = useGeste(owner), p = useLast(qui);
  const [v, setV] = useState({ sport: "running", jour: dans(1), minutes: 60 });
  useEffect(() => { if (qui) { setV({ sport: qui.sport && Sports.conf(qui.sport) ? qui.sport : mesSports[0] ?? "running", jour: dans(1), minutes: 60 }); forget(); } }, [qui, forget]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!p) return null;
  const nom = firstName(p.name);
  const envoyer = async () => {
    const r = await geste<Proposition[]>("proposer", "titan_proposal_v1", { p_action: "send", p: { to: p.id, sport: v.sport, day: v.jour, minutes: v.minutes } }, "propositions", { feuille: true, nomme: true, dit: t("commune.proposer.envoyee") });
    if (r.ok) onClose();
  };
  return (
    <LocalSheet visible={!!qui} onClose={onClose} title={t("commune.proposer.titre", { nom })} footer={<View style={styles.pied}><Refus>{notice}</Refus><Button label={t("commune.proposer.envoyer")} loading={!!busy} onPress={envoyer} testID="proposer-envoyer" /></View>}>
      <View style={styles.forme} testID="proposer-forme">
        <ChoixSport sports={siensAvec(mesSports, v.sport)} actif={v.sport} onChange={(sport) => setV((x) => ({ ...x, sport }))} testID="proposer-sport" />
        <RangeeJour libelle={t("commune.sorties.jour")} jour={v.jour} min={dans(0)} max={dans(60)} last onChange={(jour) => setV((x) => ({ ...x, jour }))} testID="proposer-jour" />
        <Puces nom={t("commune.sorties.duree")} options={durees(v.minutes)} actif={String(v.minutes)} onChange={(n) => setV((x) => ({ ...x, minutes: Number(n) }))} testID="proposer-duree" />
        <Txt as="secondary">{t("commune.proposer.phrase", { nom })}</Txt>
      </View>
    </LocalSheet>
  );
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: layout.margin, paddingTop: 16, gap: 24 },
  section: { gap: 12 },
  prochaine: { gap: 12 },
  mots: { gap: 4 },
  boutons: { gap: 8 },
  ligne: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 44 },
  grandit: { flex: 1 },
  pied: { gap: 8 },
  forme: { gap: 20, paddingTop: 8 },
  debut: { alignSelf: "flex-start", paddingHorizontal: 0 },
});
