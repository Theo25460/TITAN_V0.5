/* Les trois défis entre personnes qui ont accepté (N8) : des jours actifs, un même parcours, une même épreuve de l'Atlas. D'une à quatre
   semaines. À deux, les jours actifs se montent sur la montagne à deux versants. L'écran Défis les mêle à ce qui courait déjà. */
import { type ReactNode, useEffect, useState } from "react";
import { Image, StyleSheet, View } from "react-native";
import Svg, { Circle, Polyline } from "react-native-svg";
import { Alert } from "../../components/Dialog";
import { PlayerSafetyButton } from "../../components/PlayerSafety";
import { Tap } from "../../components/Pressable";
import { Format, Sports } from "../../core";
import { ATLAS_IMAGES } from "../../core/atlasImages.generated";
import { Commune, type FormatDefi, type Point } from "../../core/commune";
import * as api from "../../data/api";
import { type DefiCommun, type MembreDefi, useDefisCommuns, useGeste, useMesParcours } from "../../data/commune";
import { useServerFlag } from "../../data/flags";
import { useLogs, useSocial } from "../../data/hooks";
import { t } from "../../i18n";
import { useSpace } from "../../theme/space";
import { feuille } from "../../theme/mode";
import { colors, radius } from "../../theme/tokens";
import { Button, ButtonRow } from "../../ui/Button";
import { sheetsClosed } from "../../ui/modalTurn";
import { Block, ListRow, Sport } from "../../ui/Rows";
import { LocalSheet } from "../../ui/Sheet";
import { Skeleton } from "../../ui/Skeleton";
import { Txt } from "../../ui/Txt";
import { Bascule } from "../planning/Commun";
import { Mark, PartRow, type Received, useLast } from "../community/parts";
import { capital, days, firstName } from "../community/words";
import { heure, km, mesSeances, nomDe, prenom } from "./mots";
import { Dessin, Puces, Refus, Visage } from "./pieces";
import { nomParcours } from "./Sorties";

/* i18n-dynamic: "commune.defis.format." i18n-dynamic: "commune.defis.formatDetail." i18n-dynamic: "commune.defis.regle." (les trois formats)
   i18n-dynamic: "atlas.epreuve." i18n-dynamic: "atlas.coup." (les épreuves et leurs gestes) */
type Nav = { navigate: (name: string, params?: object) => void };
/** Une ligne de l'écran Défis : `open` ferme d'abord la feuille où elle se trouve. */
export type Rang = { id: string; at: string; el: (last: boolean, open: (next: () => void) => void) => ReactNode };
export type ALancer = { format: FormatDefi; ami?: string; epreuve?: string } | null;
export const EPREUVES = ["renard", "cerf", "pierres", "veilleur"] as const;
const ICONE = { jours: "calendar", parcours: "route", epreuve: "mountain" } as const;
const SEPT_JOURS = 7 * 86_400_000;

/* ---------- Les mots ---------- */
const dedans = (d: DefiCommun) => d.members.filter((m) => m.status === "joined");
const moi = (d: DefiCommun): Partial<MembreDefi> => d.members.find((m) => m.me) ?? {};
const nomEpreuve = (id: string | null) => ((EPREUVES as readonly string[]).includes(id ?? "") ? t(`atlas.epreuve.${id}` as "atlas.epreuve.renard") : t("commune.defis.nom.epreuve"));
export const nomDefi = (d: DefiCommun) => (d.format === "jours" ? t("commune.defis.nom.jours", { count: Math.round(d.target / d.weeks) }) : d.format === "parcours" ? t("commune.defis.nom.parcours", { distance: km(d.distanceM) }) : nomEpreuve(d.trial));
const joursDits = (n: number | undefined) => t("common.days", { count: Number(n) || 0 });
/** Une personne en pause : là, sans aucun compte. */
const cache = (m: Partial<MembreDefi>) => !m.me && m.hidden === true;
const repos = (m: Partial<MembreDefi>) => (m.resting ? t("commune.auRefuge") : "");
const etat = (d: DefiCommun, m: Partial<MembreDefi>) => (m.status === "invited" ? t("community.challenge.invited") : cache(m) ? repos(m) : d.format === "jours" ? joursDits(m.progress) : !m.day ? t("commune.defis.pasEncore") : m.minutes ? t("commune.defis.faitEn", { duree: Format.duration(m.minutes) }) : t("commune.defis.fait"));
/** À la fin d'un défi : ce que j'ai fait, sans dire ce qui manque. */
const resultat = (d: DefiCommun) => (d.format !== "jours" ? etat(d, moi(d)) : t((moi(d).progress ?? 0) >= d.target ? "commune.defis.reussi" : "commune.defis.bilan", { jours: joursDits(moi(d).progress) }));
const fin = (d: DefiCommun) => t("commune.defis.encore", { count: Math.max(1, days(d.endsAt)) });
/** Une ligne : ce que j'ai déjà fait, puis le temps qui reste. Rien de fait : seulement le temps. */
const avance = (d: DefiCommun) => { const m = moi(d); return [d.format === "jours" ? `${t("commune.defis.sur", { jours: joursDits(m.progress), but: d.target })}.` : m.day ? `${etat(d, m)}.` : "", `${fin(d)}.`].filter(Boolean).join(" "); };
const estVersants = (d: DefiCommun) => d.format === "jours" && d.members.length === 2 && dedans(d).length === 2;

/* ---------- La montagne à deux versants ---------- */
const L = 1080, H = 720;
const points = (l: Point[]) => l.map((p) => `${Math.round(p.x * L)},${Math.round(p.y * H)}`).join(" ");
/** Le bout de sentier déjà monté : ses angles, puis la place exacte. */
function monte(cote: "gauche" | "droite", part: number) {
  const ligne = Commune.versants()[cote], bout = Commune.surVersant(cote, part), dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y), total = ligne.slice(1).reduce((s, p, i) => s + dist(p, ligne[i]!), 0);
  let vu = 0;
  const garde = [ligne[0]!];
  for (let i = 1; i < ligne.length; i++) { vu += dist(ligne[i]!, ligne[i - 1]!); if (vu / total < Math.min(1, part)) garde.push(ligne[i]!); }
  return { ligne: [...garde, bout], bout };
}
function Montagne({ d }: { d: DefiCommun }) {
  const space = useSpace(), but = d.target || 1, parts = dedans(d).slice(0, 2).map((m, i) => ({ m, cote: i ? "droite" as const : "gauche" as const, ton: m.me ? space.accent : colors.tx }));
  return (
    <View style={styles.montagne} testID="defi-versants">
      <View accessible={false} importantForAccessibility="no-hide-descendants" style={styles.vue}>
        <Image source={ATLAS_IMAGES["ouvrages/versants"]} style={styles.image} resizeMode="cover" fadeDuration={0} accessibilityIgnoresInvertColors />
        <Svg style={StyleSheet.absoluteFill} viewBox={`0 0 ${L} ${H}`}>
          {parts.flatMap(({ m, cote, ton }) => {
            const x = monte(cote, (m.progress ?? 0) / but), reste = <Polyline key={`${cote}-reste`} points={points(Commune.versants()[cote])} fill="none" stroke={colors.tx} strokeOpacity={0.34} strokeWidth={5} strokeLinecap="round" strokeDasharray="1 13" />;
            return cache(m) ? [reste] : [
              reste,
              <Polyline key={`${cote}-fait`} points={points(x.ligne)} fill="none" stroke={ton} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" />,
              <Circle key={`${cote}-ici`} cx={x.bout.x * L} cy={x.bout.y * H} r={15} fill={ton} stroke={colors.bg} strokeWidth={5} />,
            ];
          })}
        </Svg>
      </View>
      <View style={styles.cotes}>
        {parts.map(({ m, cote, ton }) => (
          <View key={cote} style={styles.cote} accessible testID={m.me ? "versant-moi" : "versant-autre"}>
            <View style={[styles.pastille, { backgroundColor: ton }]} />
            <View style={styles.grandit}><Txt as="row">{nomDe(m)}</Txt><Txt as="secondary">{cache(m) ? repos(m) : t("commune.defis.sur", { jours: joursDits(m.progress), but })}</Txt></View>
          </View>
        ))}
      </View>
    </View>
  );
}

/* ---------- Ce que l'écran Défis montre ---------- */
export function useVueDefis(owner: string, navigation: Nav) {
  const lue = useDefisCommuns(owner), atlas = useServerFlag("screens.atlas"), { geste, busy } = useGeste(owner);
  const [ouvert, setOuvert] = useState<string | null>(null), [lancer, setLancer] = useState<ALancer>(null);
  const tous = lue.data ?? [];
  const repondre = (d: DefiCommun, oui: boolean) => geste("defi-" + d.id, "titan_challenge_respond", { p_id: d.id, p_action: oui ? "join" : "decline" }, null, { relire: ["defis"], social: oui, nomme: oui, dit: t(oui ? "community.challenge.accepted" : "community.challenge.refused") });
  const recus: Received[] = tous.filter((d) => !d.ended && d.me === "invited").map((d) => ({
    id: d.id, face: <Visage p={d.from} />, title: t("commune.defis.recu", { nom: prenom(d.from) }), detail: `${nomDefi(d)}, ${t("commune.defis.semaines", { count: d.weeks })}`,
    yes: { label: t("community.challenge.accept"), name: `${t("community.challenge.accept")}, ${nomDefi(d)}`, onPress: () => repondre(d, true), testID: `defi-oui-${d.id}` },
    no: { label: t("community.challenge.refuse"), name: `${t("community.challenge.refuse")}, ${nomDefi(d)}`, onPress: () => repondre(d, false), testID: `defi-non-${d.id}` },
    control: <PlayerSafetyButton target={{ name: nomDefi(d), kind: "challenge", targetId: d.id, where: "challenge" }} testID={`safety-defi-${d.id}`} />,
  }));
  const rang = (d: DefiCommun): Rang => ({
    id: d.id, at: d.endsAt, el: (last, open) => {
      const face = dedans(d).find((m) => !m.me) ?? d.members.find((m) => !m.me);
      return <ListRow key={d.id} visual={d.ended || !face ? <Mark icon={ICONE[d.format]} /> : <Visage p={face} />} title={nomDefi(d)} detail={d.ended ? resultat(d) : avance(d)} onPress={() => open(() => setOuvert(d.id))} last={last} testID={`defi-${d.id}`} />;
    },
  });
  const cours = tous.filter((d) => !d.ended && d.me === "joined").sort((a, b) => a.endsAt.localeCompare(b.endsAt)), deux = cours.find(estVersants) ?? null;
  /** Le défi à deux, en grand quand rien ne passe devant ; il se lit sinon avec les autres. */
  const devant = deux ? (
    <Tap onPress={() => setOuvert(deux.id)} accessibilityLabel={[nomDefi(deux), fin(deux), ...dedans(deux).map((m) => [nomDe(m), etat(deux, m)].filter(Boolean).join(" "))].join(", ")} style={styles.tap} testID={`defi-devant-${deux.id}`}>
      <Block><View style={styles.tete}><Txt as="section" style={styles.grandit}>{nomDefi(deux)}</Txt><Txt as="secondary">{fin(deux)}</Txt></View><Montagne d={deux} /></Block>
    </Tap>
  ) : null;
  const formats = Commune.FORMATS.filter((f) => f !== "epreuve" || atlas);
  return {
    lue, occupe: !!busy, recus, devant, rangs: (sansDevant: boolean) => cours.filter((d) => !sansDevant || d !== deux).map(rang), finis: tous.filter((d) => d.ended && d.me === "joined").map(rang), lancer: setLancer,
    formats: formats.map((f, i) => <ListRow key={f} visual={<Mark icon={ICONE[f]} framed={false} />} title={t(`commune.defis.format.${f}`)} detail={t(`commune.defis.formatDetail.${f}`)} onPress={() => setLancer({ format: f })} last={i === formats.length - 1} testID={`lancer-${f}`} />),
    feuilles: <><DefiSheet owner={owner} defi={tous.find((d) => d.id === ouvert) ?? null} atlas={atlas} navigation={navigation} onClose={() => setOuvert(null)} /><LancerSheet owner={owner} quoi={lancer} onClose={() => setLancer(null)} /></>,
  };
}

/* ---------- Un défi, dans sa feuille ---------- */
function DefiSheet({ owner, defi, atlas, navigation, onClose }: { owner: string; defi: DefiCommun | null; atlas: boolean; navigation: Nav; onClose: () => void }) {
  const { geste, busy, notice, forget } = useGeste(owner), { logs } = useLogs(), d = useLast(defi), [temps, setTemps] = useState(false), id = defi?.id;
  useEffect(() => { if (id) { setTemps(false); forget(); } }, [id, forget]);
  if (!d) return null;
  const m = moi(d), cours = !d.ended && d.me === "joined";
  const agir = (action: "join" | "decline" | "leave", dit: string) => geste("defi-" + d.id, "titan_challenge_respond", { p_id: d.id, p_action: action }, null, { feuille: action !== "leave", relire: ["defis"], social: action !== "decline", nomme: action === "join", dit });
  const repondre = (action: "join" | "decline", dit: string) => async () => { const r = await agir(action, dit); if (r.ok && action === "decline") onClose(); };
  const quitter = async () => {
    onClose();
    await sheetsClosed();
    Alert.alert(t("commune.defis.quitterTitre"), t("community.challenge.leaveText"), [{ text: t("common.cancel"), style: "cancel" }, { text: t("community.challenge.leaveYes"), style: "destructive", onPress: () => { void agir("leave", t("community.challenge.left")); } }]);
  };
  const associer = (log: string) => geste<DefiCommun[]>("associer", "titan_defi_result_v1", { p_challenge: d.id, p: { log, showTime: temps } }, "defis", { feuille: true, dit: t("commune.defis.associee") });
  const siennes = d.format === "parcours" && d.me === "joined" && Date.now() <= Date.parse(d.endsAt) + SEPT_JOURS ? mesSeances(logs, Date.parse(d.startsAt), Date.parse(d.endsAt), d.sport).slice(0, 6) : null;
  const chemins = d.format === "epreuve" ? dedans(d).filter((x) => x.moves?.length) : [];
  const jouer = async () => { onClose(); await sheetsClosed(); navigation.navigate("Tabs", { screen: "Adventure", params: { defi: d.id, epreuve: d.trial } }); };
  return (
    <LocalSheet visible={!!defi} onClose={onClose} title={nomDefi(d)}>
      <View style={styles.feuille} testID={`defi-feuille-${d.id}`}>
        <View style={styles.tete}>
          <Txt style={styles.grandit}>{d.ended ? t("community.challenge.over") : `${t(`commune.defis.regle.${d.format}`)} ${fin(d)}.`}</Txt>
          {d.mine ? null : <PlayerSafetyButton target={{ name: nomDefi(d), kind: "challenge", targetId: d.id, where: "challenge" }} testID={`safety-defi-feuille-${d.id}`} />}
        </View>
        <Dessin line={d.line} metres={d.distanceM} />
        {estVersants(d) ? <Montagne d={d} /> : (
          <View>
            {d.members.map((x, i) => <PartRow key={x.id ?? i} testID={`defi-membre-${x.id ?? i}`} face={<Visage p={x} />} name={nomDe(x)} amount={etat(d, x)} value={d.format === "jours" && x.status === "joined" && !cache(x) ? x.progress ?? 0 : null} max={d.target} label={t("community.challenge.progressOf", { name: nomDe(x) })} mine={!!x.me} last={i === d.members.length - 1} />)}
          </View>
        )}
        {chemins.length ? (
          <View style={styles.chemins} testID="defi-chemins">
            {chemins.map((x, i) => <View key={x.id ?? i} style={styles.chemin}><Txt as="row">{nomDe(x)}</Txt>{x.moves!.map((g, k) => <Txt key={k} as="secondary">{`${k + 1}. ${t(`atlas.coup.${g}` as "atlas.coup.tenir")}`}</Txt>)}</View>)}
          </View>
        ) : null}
        {!d.ended && d.me === "invited" ? (
          <ButtonRow buttons={[
            { label: t("community.challenge.accept"), loading: !!busy, onPress: repondre("join", t("community.challenge.accepted")), testID: "defi-accepter" },
            { label: t("community.challenge.refuse"), kind: "secondary", disabled: !!busy, onPress: repondre("decline", t("community.challenge.refused")), testID: "defi-refuser" },
          ]} />
        ) : null}
        {cours && d.format === "epreuve" && atlas ? <Button kind={m.day ? "secondary" : "primary"} label={t(m.day ? "commune.defis.rejouer" : "commune.defis.jouer")} onPress={jouer} testID="defi-jouer" /> : null}
        {siennes ? (
          <View style={styles.groupe} testID="defi-associer">
            <Txt as="row">{t(m.day ? "commune.defis.changer" : "commune.defis.associer")}</Txt>
            {siennes.length ? (
              <>
                <Bascule label={t("commune.defis.montrerTemps")} hint={t("commune.defis.montrerDetail")} value={temps} onChange={setTemps} last testID="defi-temps" />
                <View>{siennes.map((l, i) => <ListRow key={l.id} visual={<Sport icon={Sports.iconOf(l.sport)} family={Sports.familyOf(l.sport)} />} title={`${capital(Format.relativeDay(l.date))}, ${heure(l.date)}`} chevron={false} last={i === siennes.length - 1} onPress={busy ? undefined : () => { void associer(String(l.id)); }} testID={`defi-seance-${l.id}`} />)}</View>
              </>
            ) : <Txt>{t("commune.defis.aucuneSeance")}</Txt>}
          </View>
        ) : null}
        <Refus>{notice}</Refus>
        {cours ? <Button kind="text" label={t("community.challenge.leave")} disabled={!!busy} onPress={() => { void quitter(); }} testID="defi-quitter" /> : null}
      </View>
    </LocalSheet>
  );
}

/* ---------- Lancer un défi ---------- */
export function LancerSheet({ owner, quoi, onClose }: { owner: string; quoi: ALancer; onClose: () => void }) {
  const q = useLast(quoi), { geste, busy, notice, forget } = useGeste(owner), amis: api.Friend[] = useSocial().data?.friends ?? [], parcours = useMesParcours(owner, quoi?.format === "parcours");
  const [v, setV] = useState({ weeks: 1, days: 3, trial: "renard", route: null as string | null, avec: [] as string[] }), [refus, setRefus] = useState("");
  useEffect(() => { if (quoi) { setV({ weeks: quoi.format === "jours" ? 2 : 1, days: 3, trial: quoi.epreuve ?? "renard", route: null, avec: quoi.ami ? [quoi.ami] : [] }); setRefus(""); forget(); } }, [quoi, forget]);
  if (!q) return null;
  const { format } = q, liste = parcours.data ?? [], route = v.route ?? liste[0]?.id ?? null;
  const poser = (x: Partial<typeof v>) => { setRefus(""); setV((y) => ({ ...y, ...x })); };
  const envoyer = async () => {
    const non = !v.avec.length ? t("commune.defis.autreAmi") : v.avec.length > 9 ? t("commune.defis.neuf") : format === "parcours" && !route ? t("commune.defis.choisirParcours") : "";
    if (non) return setRefus(non);
    const p = { format, weeks: v.weeks, friends: v.avec, ...(format === "jours" ? { days: v.days } : format === "parcours" ? { route } : { trial: v.trial }) };
    if ((await geste<DefiCommun[]>("lancer", "titan_defi_create_v1", { p }, "defis", { feuille: true, nomme: true, social: true, dit: t("commune.defis.lance") })).ok) onClose();
  };
  return (
    <LocalSheet visible={!!quoi} tall onClose={onClose} title={t(`commune.defis.format.${format}`)} footer={<View style={styles.pied}><Refus>{notice || refus}</Refus><Button label={t("commune.defis.lancer")} loading={!!busy} onPress={envoyer} testID="defi-envoyer" /></View>}>
      <View style={styles.feuille} testID={`defi-nouveau-${format}`}>
        <Txt>{t(`commune.defis.regle.${format}`)}</Txt>
        {format === "jours" ? <Puces nom={t("commune.defis.joursSemaine")} options={[1, 2, 3, 4, 5].map((n) => ({ id: String(n), libelle: String(n) }))} actif={String(v.days)} onChange={(n) => poser({ days: Number(n) })} testID="defi-jours" />
          : format === "epreuve" ? <Puces nom={t("commune.defis.epreuve")} options={EPREUVES.map((id) => ({ id, libelle: nomEpreuve(id) }))} actif={v.trial} onChange={(trial) => poser({ trial })} testID="defi-epreuve" />
          : liste.length ? <Puces nom={t("commune.defis.parcours")} options={liste.slice(0, 5).map((r) => ({ id: r.id, libelle: nomParcours(r) }))} actif={route ?? ""} onChange={(id) => poser({ route: id })} testID="defi-parcours" />
          : parcours.lue ? <Txt testID="defi-sans-parcours">{t("commune.defis.sansParcours")}</Txt> : <Skeleton rows={1} />}
        <Puces nom={t("commune.defis.duree")} options={[1, 2, 3, 4].map((n) => ({ id: String(n), libelle: t("commune.defis.semaines", { count: n }) }))} actif={String(v.weeks)} onChange={(n) => poser({ weeks: Number(n) })} testID="defi-duree" />
        <Puces nom={t("commune.defis.avecQui")} options={amis.map((f) => ({ id: f.id, libelle: firstName(f.name), dit: f.name }))} actif={v.avec} onChange={(id) => poser({ avec: v.avec.includes(id) ? v.avec.filter((x) => x !== id) : [...v.avec, id] })} testID="defi-qui" />
      </View>
    </LocalSheet>
  );
}

const styles = feuille(() => ({
  tap: { borderRadius: radius.r3 },
  tete: { flexDirection: "row", alignItems: "center", gap: 8 },
  grandit: { flex: 1 },
  montagne: { gap: 12, marginTop: 12 },
  vue: { width: "100%", aspectRatio: L / H, borderRadius: radius.r2, overflow: "hidden", backgroundColor: colors.bg4 },
  image: { width: "100%", height: "100%" },
  cotes: { flexDirection: "row", gap: 12 },
  cote: { flex: 1, flexDirection: "row", gap: 8, alignItems: "flex-start" },
  pastille: { width: 10, height: 10, borderRadius: 5, marginTop: 6 },
  feuille: { gap: 16, paddingTop: 8 },
  groupe: { gap: 4 },
  chemins: { flexDirection: "row", flexWrap: "wrap", gap: 16 },
  chemin: { flexGrow: 1, flexBasis: "40%", gap: 2 },
  pied: { gap: 8 },
}));
