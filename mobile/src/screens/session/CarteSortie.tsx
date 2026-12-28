/* N4 : explorer une sortie. La carte, le profil qui lui répond, la portion choisie, puis les portions, les kilomètres et les passages. Les règles
   sont celles du site (js/app/carte.js) : une seule bibliothèque de calcul, lib/carte.ts. Le tracé est privé : rien ici ne l'envoie, sauf la
   portion que la personne demande de suivre et les deux bouts d'une portion, pour que son propre compte retrouve ses sorties proches. */
import { randomUUID } from "expo-crypto";
import { memo, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AccessibilityInfo, Modal, ScrollView, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Line, Path } from "react-native-svg";
import { CartePlan, couleursEffort, neutre, type PlanRef } from "../../components/CartePlan";
import { CarteProfil, type Curseur } from "../../components/CarteProfil";
import { ask } from "../../components/Dialog";
import { Icon } from "../../components/Icon";
import { Tap } from "../../components/Pressable";
import { useToast } from "../../components/Toast";
import { ToggleRow } from "../../components/Toggle";
import { Sports } from "../../core";
import * as api from "../../data/api";
import { formatDate, formatTime, t } from "../../i18n";
import type { MessageKey } from "../../i18n/messages";
import { bouts, carte, decoupe, dire, dist, dureeDite, haut, horloge, joint, nb, nomDe, rythme, suiteDe, useEtatFond, type Bout, type Dit, type Lieu, type Mesure, type Morceau, type Passage, type Portion, type Repere, type Rythme, type Suite, type Traits } from "../../lib/carte";
import type { EncodedTrack } from "../../lib/gpsTrack";
import { isOnline } from "../../lib/network";
import { offreVisible } from "../../lib/offreVisible";
import { SpaceProvider, useSpace } from "../../theme/space";
import { feuille } from "../../theme/mode";
import { colors, layout, radius } from "../../theme/tokens";
import { Button, IconButton } from "../../ui/Button";
import { Segmented, TextField } from "../../ui/Controls";
import { ListRow } from "../../ui/Rows";
import { LocalSheet } from "../../ui/Sheet";
import { Figure, Txt } from "../../ui/Txt";

/** Sans TITAN+, les deux derniers passages. Avec, tous, dans les quarante dernières sorties proches. */
const GRATUITS = 2, LECTURES_MAX = 40;
// i18n-dynamic: "carte."
const T = (cle: string, v?: Record<string, string | number>) => t(`carte.${cle}` as MessageKey, v);
type Vue = "portions" | "kilometres" | "passages";
type Itineraire = { id: string; nom: string; distanceM: number };
export type Sortie = {
  owner: string; suite: Suite; sport: string; /** Le parcours sur le compte ; null tant qu'il n'est que sur ce téléphone. */ id: string | null; quand: number | null; distanceM: number; dureeS: number; ascentM: number | null; abonne: boolean;
  lireTrace: (id: string) => Promise<EncodedTrack | null>; itineraires?: () => Promise<Itineraire[]>; itineraire?: (id: string) => Promise<Lieu[][] | null>; onPlus: () => void; onZones: () => void;
};
type Vu = Passage & { moi: boolean; id?: string; quand: number };
type Trouves = { liste: Vu[]; fini: boolean; reste: boolean; panne?: boolean; absent?: boolean };
let derniere: Mesure | "" = "";

export function CarteSortie(o: Sortie) {
  return <SpaceProvider space="progres"><Explorateur {...o} /></SpaceProvider>;
}

function Explorateur({ owner, suite: s, sport, id, quand, distanceM, dureeS, ascentM, abonne, lireTrace, itineraires, itineraire, onPlus, onZones }: Sortie) {
  const C = carte(), toast = useToast(), { fond, manque } = useEtatFond(), { height } = useWindowDimensions(), insets = useSafeAreaInsets();
  const r = useMemo(() => rythme(sport), [sport]);
  const lu = useMemo(() => {
    const portions = C.portions(s), n: Record<string, number> = {}, combien = (g: string) => portions.filter((x) => x.genre === g).length;
    return {
      mesures: C.disponibles(s), relief: s.points.some((p) => p.ele !== null), kms: C.kilometres(s), tours: C.tours(s), pauses: C.pauses(s), bornes: C.bornes(s),
      portions: portions.map((x) => ({ ...x, titre: T(`genres.${x.genre}${combien(x.genre) > 1 ? "N" : ""}`, { n: (n[x.genre] = (n[x.genre] ?? 0) + 1) }) })),
    };
  }, [C, s]);
  const [mesure, setMesure] = useState<Mesure | "">(() => (derniere && lu.mesures.includes(derniere) ? derniere : lu.mesures[0] ?? ""));
  const echelle = useMemo(() => (mesure ? C.echelle(s, mesure) : null), [C, s, mesure]);
  const traits = useMemo<Traits>(() => C.traits(s, echelle ? C.morceaux(s, echelle) : s.tronc.map(([de, a]): Morceau => ({ de, a, niveau: 6 })), couleursEffort(), neutre()), [C, s, echelle]);
  const [ici, setIci] = useState(() => haut(s)), [[de, a], setBout] = useState<[number, number]>([0, s.total]), [nomme, setNomme] = useState("");
  // Ce que le doigt a lâché : les listes et la recherche des passages ne suivent pas chaque pixel.
  const [pose, setPose] = useState<[number, number]>([0, s.total]);
  const [vue, setVue] = useState<Vue>(lu.portions.length ? "portions" : "kilometres"), [toute, setToute] = useState(false);
  const [plein, setPlein] = useState(false), [calques, setCalques] = useState(false), [montrer, setMontrer] = useState({ relief: true, reperes: true }), [avecFond, setAvecFond] = useState(false), [panne, setPanne] = useState(false);
  const [prevus, setPrevus] = useState<Itineraire[] | null>(null), [prevu, setPrevu] = useState<{ id: string; segs: Lieu[][]; hors: Bout[] } | null>(null);
  const [suivies, setSuivies] = useState<{ id: string; name: string; ici: Bout | null }[] | null>(null), [suivre, setSuivre] = useState(false);
  const la = useRef(true), plan = useRef<PlanRef>(null), planPlein = useRef<PlanRef>(null);
  useEffect(() => { la.current = true; return () => { la.current = false; }; }, []);
  const entiere = Math.abs(a - de) >= s.total - 1;

  const choisir = useCallback((x: number, y: number, titre = "", cadrer = false) => {
    const d = Math.max(0, Math.min(x, y)), f = Math.min(s.total, Math.max(x, y));
    setBout([d, f]); setPose([d, f]); setNomme(titre);
    if (cadrer) for (const p of [plan, planPlein]) p.current?.cadrer(f - d >= s.total - 1 ? null : carte().entre(s, d, f));
  }, [s]);
  const bouger = (quoi: Curseur, m: number) => {
    const v = Math.max(0, Math.min(s.total, m)), ecart = Math.min(20, s.total);
    if (quoi === "ici") return setIci(v);
    const n: [number, number] = quoi === "de" ? [Math.max(0, Math.min(v, a - ecart)), a] : [de, Math.min(s.total, Math.max(v, de + ecart))];
    setBout(n); setIci(quoi === "de" ? n[0] : n[1]); setNomme(""); setToute(false);
  };
  // La barre a lu la portion en cours : le dernier rendu porte les deux bouts à jour.
  const bout = useRef<[number, number]>([de, a]); bout.current = [de, a];
  const lache = () => setTimeout(() => { if (la.current) setPose(bout.current); }, 0);
  const toucher = useCallback((lat: number, lon: number, seuil: number) => { setIci((avant) => { const p = carte().plusPres(s, lat, lon, avant); return p.ecartM <= seuil ? p.m : avant; }); }, [s]);

  /* -- Les portions suivies -- */
  useEffect(() => {
    if (!id || !s.timed) return;
    api.stretches(owner).then((l) => {
      if (!la.current || !l) return;
      setSuivies(l.map((q) => { const p = carte().passages(q.line.map(([lat, lon]) => ({ lat: lat / 1e5, lon: lon / 1e5 })), s)[0]; return { id: q.id, name: q.name, ici: p ? { de: p.de, a: p.a } : null }; }));
    }, () => { /* sans réponse, le bouton « Suivre » ne s'affiche pas */ });
  }, [owner, id, s]);
  const suivie = suivies?.find((q) => q.ici && Math.abs(q.ici.de - de) < 1 && Math.abs(q.ici.a - a) < 1) ?? null;
  const jeter = async () => {
    if (!suivie || !await ask(T("oublierTitre"), T("oublierPhrase", { nom: suivie.name }), { confirmLabel: T("nePlusSuivre"), cancelLabel: t("common.cancel") })) return;
    try { await api.stretchDelete(owner, suivie.id); if (la.current) setSuivies((l) => (l ?? []).filter((x) => x.id !== suivie.id)); } catch { toast({ kind: "err", title: T("refus.panne") }); }
  };

  // Les listes ne se redessinent pas quand le doigt promène le point : ce qu'elles reçoivent ne change pas.
  const jette = useRef(jeter); jette.current = jeter;
  const oublier = useCallback(() => { void jette.current(); }, []), tout = useCallback(() => { setToute(false); choisir(0, s.total, "", true); }, [choisir, s]), ouvrirSuivre = useCallback(() => setSuivre(true), []), partout = useCallback(() => setToute(true), []);

  /* -- L'itinéraire prévu -- */
  const ouvrirCalques = () => { setCalques(true); if (!prevus && itineraires) itineraires().then((l) => { if (la.current) setPrevus(l); }, () => { if (la.current) setPrevus([]); }); };
  const prevoir = async (qui: string) => {
    setCalques(false);
    if (!qui || !itineraire) return setPrevu(null);
    const segs = await itineraire(qui).catch(() => null);
    if (!la.current) return;
    if (!segs) return toast({ kind: "warn", title: T("prevuPanne") });
    const hors = C.horsPrevu(segs, s), m = hors.reduce((n, x) => n + x.a - x.de, 0);
    setPrevu({ id: qui, segs, hors });
    toast({ kind: "info", title: m ? T("prevuEcart", { distance: joint(dist(m)) }) : T("prevuSuivi") });
  };
  const ecarts = useMemo(() => prevu?.hors.flatMap((x) => decoupe(s, x.de, x.a)), [prevu, s]);

  /* -- Ce que montre la carte -- */
  const portion = useMemo(() => (entiere ? null : decoupe(s, de, a)), [s, de, a, entiere]);
  const reperes = useMemo<Repere[]>(() => [...bouts(s), ...(montrer.reperes ? [
    ...lu.bornes.map((b) => ({ lat: b.lat, lon: b.lon, genre: "borne" as const, texte: String(b.km) })),
    ...lu.pauses.filter((p) => p.dureeS >= 30).slice(0, 20).map((p) => ({ lat: p.lat, lon: p.lon, genre: "pause" as const, texte: dureeDite(p.dureeS) })),
  ] : [])], [s, lu, montrer.reperes]);
  const point = C.au(s, ici);
  const lectures: [string, Dit | null][] = [
    [T("chiffres.distance"), dist(ici)], ...(s.timed ? [[T("chiffres.temps"), point.s === null ? null : [horloge(point.s), ""]], [nomDe("allure", r), dire("allure", point.allure, r)]] as [string, Dit | null][] : []),
    ...(lu.relief ? [[T("mesures.pente"), dire("pente", point.pente, r)], [T("mesures.altitude"), dire("altitude", point.ele, r)]] as [string, Dit | null][] : []),
    ...(lu.mesures.includes("cardio") ? [[T("mesures.cardio"), dire("cardio", point.hr, r)]] as [string, Dit | null][] : []), ...(lu.mesures.includes("puissance") ? [[T("mesures.puissance"), dire("puissance", point.power, r)]] as [string, Dit | null][] : []),
  ];
  const dit = (quoi: Curseur) => (quoi === "ici" ? lectures.filter(([, v]) => v).map(([nom, v]) => `${nom} ${joint(v!)}`).join(", ") : joint(dist(quoi === "de" ? de : a)));

  const hautDe = (grand: boolean) => (
    <>
      <View style={grand ? styles.grand : [styles.cadre, { height: Math.round(Math.max(220, Math.min(380, height * 0.46))) }]}>
        <CartePlan ref={grand ? planPlein : plan} suite={s} nom={T("nom", { distance: joint(dist(s.total)) })} fond={fond} traits={traits} portion={portion} prevu={prevu?.segs} ecarts={ecarts} reperes={reperes} curseur={point} relief={montrer.relief} libre={grand}
          marge={grand ? { top: 32 + insets.top, right: 64, bottom: 32, left: 32 } : MARGE} onPoint={toucher} onFond={(la) => { setAvecFond(la); setPanne(!la); }} />
        <View style={[styles.boutons, grand && { top: 12 + insets.top }]}>
          <View style={styles.rond}><IconButton icon="layers" label={T("calques")} onPress={ouvrirCalques} testID="carte-calques" /></View>
          <View style={styles.rond}><IconButton icon={grand ? "reduire" : "agrandir"} label={T(grand ? "sortir" : "plein")} onPress={() => setPlein(!grand)} testID="carte-plein" /></View>
        </View>
      </View>
      <Lecture grand={grand} haute={height * 0.66} bas={Math.max(12, insets.bottom)}>
        {!avecFond && (manque || panne) ? <Txt as="secondary" accessibilityLiveRegion="polite" testID="carte-sans-fond">{T("sansFond")}</Txt> : null}
        {lu.mesures.length > 1 && mesure ? <Segmented label={T("couleur")} options={lu.mesures.map((m) => ({ value: m, label: nomDe(m, r) }))} value={mesure} onChange={(m) => { derniere = m; setMesure(m); }} testID="carte-mesure" /> : null}
        {echelle ? <Legende mesure={echelle.mesure} bas={echelle.inverse ? echelle.max : echelle.min} haut={echelle.inverse ? echelle.min : echelle.max} r={r} /> : null}
        {grand && height < 560 ? null : <Cases cases={lectures} testID="carte-lecture" />}
        <CarteProfil suite={s} mesure={mesure || "altitude"} echelle={echelle} ici={ici} de={de} a={a} hauteur={height < 560 ? 84 : 132} dit={dit} onBouge={bouger} onLache={lache} />
        {grand ? null : <Txt as="secondary">{T("aide")}</Txt>}
      </Lecture>
      <LocalSheet visible={calques && plein === grand} onClose={() => setCalques(false)} title={T("calques")}>
        <View style={{ marginHorizontal: -16 }}>
          {avecFond ? <ToggleRow label={T("reliefCourbes")} value={montrer.relief} onChange={(relief) => setMontrer((x) => ({ ...x, relief }))} testID="carte-relief" /> : <Txt as="secondary" style={{ paddingHorizontal: 16 }}>{T("sansFond")}</Txt>}
          <ToggleRow label={T(lu.pauses.length ? "bornesPauses" : "bornes")} value={montrer.reperes} onChange={(x) => setMontrer((y) => ({ ...y, reperes: x }))} last testID="carte-bornes" />
        </View>
        {prevus?.length ? (
          <View style={{ marginTop: 16 }} accessibilityRole="radiogroup" accessibilityLabel={T("prevu")}>
            <Txt as="row">{T("prevu")}</Txt>
            <ListRow title={T("prevuAucun")} selected={!prevu} onPress={() => void prevoir("")} />
            {prevus.map((p, i) => <ListRow key={p.id} title={p.nom} detail={joint(dist(p.distanceM))} selected={prevu?.id === p.id} last={i === prevus.length - 1} onPress={() => void prevoir(p.id)} testID={`carte-prevu-${p.id}`} />)}
          </View>
        ) : null}
      </LocalSheet>
    </>
  );

  return (
    <View style={{ gap: 24 }} testID="carte-sortie">
      {hautDe(false)}
      <PortionChoisie s={s} de={de} a={a} entiere={entiere} nomme={nomme} r={r} relief={lu.relief} distanceM={distanceM} dureeS={dureeS} ascentM={ascentM} suivable={suivies !== null && !suivie} onSuivre={ouvrirSuivre} onTout={tout} />
      <View style={{ gap: 12 }}>
        <Segmented<Vue> label={T("vues.nom")} options={(["portions", "kilometres", ...(s.timed && id ? ["passages"] : [])] as Vue[]).map((v) => ({ value: v, label: T(`vues.${v}`) }))} value={vue} onChange={setVue} testID="carte-vue" />
        {vue === "portions" ? <Portions s={s} portions={lu.portions} suivies={suivies} relief={lu.relief} pose={pose} choisir={choisir} oublier={suivie ? oublier : null} setIci={setIci} />
          : vue === "kilometres" ? <Kilometres s={s} kms={lu.kms} tours={lu.tours} relief={lu.relief} r={r} pose={pose} choisir={choisir} setIci={setIci} />
          : id ? <Passages key={`${pose[0]}-${pose[1]}-${toute}`} owner={owner} s={s} sport={sport} id={id} quand={quand ?? s.t0 ?? 0} de={pose[0]} a={pose[1]} entiere={pose[1] - pose[0] >= s.total - 1 && !toute} onToute={partout} abonne={abonne} lireTrace={lireTrace} onPlus={onPlus} /> : null}
      </View>
      <View style={styles.prive}>
        <Icon name="lock" size={20} color={colors.tx2} />
        <View style={{ flex: 1, alignItems: "flex-start" }}>
          <Txt as="secondary">{T("prive")}</Txt>
          <Button kind="text" label={T("priveLien")} onPress={onZones} style={{ paddingHorizontal: 0 }} testID="carte-zones" />
        </View>
      </View>
      <Modal visible={plein} animationType="fade" onRequestClose={() => setPlein(false)} statusBarTranslucent navigationBarTranslucent supportedOrientations={["portrait", "landscape"]}>
        <View style={styles.ecran} accessibilityViewIsModal testID="carte-ecran">{plein ? hautDe(true) : null}</View>
      </Modal>
      {suivre ? <Suivre owner={owner} s={s} de={de} a={a} sport={sport} propose={nomme || ditKm(de, a)} onFin={(q) => { setSuivre(false); if (q) { setSuivies((l) => [...(l ?? []), q]); setNomme(q.name); toast({ kind: "ok", title: T("suivie") }); } }} /> : null}
    </View>
  );
}
/** Ce qui se lit sous la carte. En plein écran, un grand texte défile au lieu de prendre la place de la carte. */
const Lecture = ({ grand, haute, bas, children }: { grand: boolean; haute: number; bas: number; children: ReactNode }) => (grand
  ? <ScrollView style={{ flexGrow: 0, maxHeight: haute }} contentContainerStyle={[styles.lecture, { paddingHorizontal: layout.margin, paddingTop: 12, paddingBottom: bas }]}>{children}</ScrollView>
  : <View style={styles.lecture}>{children}</View>);
const MARGE = { top: 32, right: 64, bottom: 32, left: 32 };
const ditKm = (x: number, y: number) => T("deA", { de: nb(x / 1000, 1), a: nb(y / 1000, 1) });

/* ---------- Ce que la couleur veut dire, et les nombres ---------- */
// i18n-dynamic: "carte.bouts."
function Legende({ mesure, bas, haut: fin, r }: { mesure: Mesure; bas: number; haut: number; r: Rythme }) {
  const bout = (k: "bas" | "haut", v: number) => <Txt as="secondary"><Txt as="label">{T(`bouts.${mesure}.${k}`)}</Txt> {joint(dire(mesure, v, r)!).replace("+", "")}</Txt>;
  return (
    <View style={styles.legende} testID="carte-legende">
      {bout("bas", bas)}
      <View style={styles.rampe} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">{couleursEffort().map((c, k) => <View key={k} style={{ flex: 1, backgroundColor: c }} />)}</View>
      {bout("haut", fin)}
    </View>
  );
}
function Cases({ cases, testID }: { cases: [string, Dit | null][]; testID?: string }) {
  return (
    <View style={styles.cases} testID={testID}>
      {cases.map(([nom, v]) => (
        <View key={nom} style={styles.uneCase} accessible accessibilityLabel={`${nom}, ${v ? joint(v) : T("inconnu")}`}>
          <Txt as="secondary">{nom}</Txt>
          {v ? <Figure value={v[0]} unit={v[1] || undefined} /> : <Txt as="row" color={colors.tx2} style={{ lineHeight: 28 }}>{T("inconnu")}</Txt>}
        </View>
      ))}
    </View>
  );
}

const PortionChoisie = memo(function PortionChoisie({ s, de, a, entiere, nomme, r, relief, distanceM, dureeS, ascentM, suivable, onSuivre, onTout }: {
  s: Suite; de: number; a: number; entiere: boolean; nomme: string; r: Rythme; relief: boolean; distanceM: number; dureeS: number; ascentM: number | null; suivable: boolean; onSuivre: () => void; onTout: () => void;
}) {
  const lu = carte().stats(s, de, a);
  if (!lu) return null;
  // La sortie entière dit les nombres déjà écrits dans la séance : la trace, allégée, en serait à quelques mètres.
  const d = entiere && distanceM > 0 ? distanceM : lu.distanceM, temps = entiere && lu.dureeS !== null && dureeS > 0 ? dureeS : lu.dureeS;
  const v = { ...lu, distanceM: d, dureeS: temps, allure: entiere && temps ? (temps / d) * 1000 : lu.allure, monteeM: entiere && ascentM !== null ? ascentM : lu.monteeM };
  const cases: [string, Dit][] = [
    ...(v.dureeS === null ? [] : [[T("chiffres.duree"), [horloge(v.dureeS), ""]]] as [string, Dit][]), [T("chiffres.distance"), dist(v.distanceM)],
    ...(relief ? [[T("chiffres.montee"), [nb(v.monteeM), T("metres")]], [T("chiffres.descente"), [nb(v.descenteM), T("metres")]]] as [string, Dit][] : []),
    ...(v.allure === null ? [] : [[nomDe("allure", r), r.dire(v.allure)]] as [string, Dit][]), ...(v.cardio === null ? [] : [[T("chiffres.cardio"), [nb(v.cardio), T("bpm")]]] as [string, Dit][]),
    ...(v.puissance === null ? [] : [[T("chiffres.puissance"), [nb(v.puissance), "W"]]] as [string, Dit][]), ...(v.arretS !== null && v.arretS >= 10 ? [[T("chiffres.arret"), [horloge(v.arretS), ""]]] as [string, Dit][] : []),
  ];
  return (
    <View style={{ gap: 14 }} testID="carte-portion">
      <View><Txt as="section">{entiere ? T("toute") : nomme || T("choisie")}</Txt>{entiere ? null : <Txt as="secondary">{ditKm(de, a)}</Txt>}</View>
      <Cases cases={cases} />
      {entiere ? null : (
        <View style={styles.gestes}>
          {suivable && v.distanceM >= 100 ? <Button kind="secondary" label={T("suivre")} onPress={onSuivre} style={styles.geste} testID="carte-suivre" /> : null}
          <Button kind="text" label={T("tout")} onPress={onTout} style={styles.geste} testID="carte-tout" />
        </View>
      )}
    </View>
  );
});

/* ---------- Les listes ---------- */
const denivele = (signe: "+" | "−", m: number) => `${signe}${nb(m)} ${T("metres")}`;
type Choisir = (de: number, a: number, titre?: string, cadrer?: boolean) => void;
const memes = (x: Bout, [de, a]: readonly [number, number]) => Math.abs(x.de - de) < 1 && Math.abs(x.a - a) < 1;
function Rang({ actif, onPress, dense = false, last, label, children, testID }: { actif: boolean; onPress?: () => void; dense?: boolean; last: boolean; label: string; children: ReactNode; testID?: string }) {
  const espace = useSpace(), style = [styles.rang, dense && styles.dense, !last && styles.filet];
  const dedans = <>{actif ? <View style={[styles.marque, { backgroundColor: onPress ? espace.accent : colors.tx }]} /> : null}{children}</>;
  return onPress ? <Tap onPress={onPress} accessibilityLabel={label} accessibilityState={{ selected: actif }} style={style} testID={testID}>{dedans}</Tap> : <View accessible accessibilityLabel={label} style={style} testID={testID}>{dedans}</View>;
}
const Deux = ({ titre, detail }: { titre: string; detail?: string }) => <View style={{ flex: 1 }}><Txt as="row">{titre}</Txt>{detail ? <Txt as="secondary">{detail}</Txt> : null}</View>;

// i18n-dynamic: "carte.genres."
const Portions = memo(function Portions({ s, portions, suivies, relief, pose, choisir, oublier, setIci }: { s: Suite; portions: (Portion & { titre: string })[]; suivies: { id: string; name: string; ici: Bout | null }[] | null; relief: boolean; pose: [number, number]; choisir: Choisir; oublier: (() => void) | null; setIci: (m: number) => void }) {
  const miennes = (suivies ?? []).flatMap((q) => (q.ici ? [{ ...q.ici, titre: q.name, genre: "" }] : []));
  const uneLigne = (x: Bout & { titre: string; genre: string }, i: number, l: unknown[]) => {
    const v = carte().stats(s, x.de, x.a), pente = v ? ((v.monteeM - v.descenteM) / v.distanceM) * 100 : 0;
    if (!v) return null;
    const detail = [joint(dist(v.distanceM)), relief ? (x.genre === "descente" ? denivele("−", v.descenteM) : denivele("+", v.monteeM)) : "", relief && x.genre !== "plat" && Math.abs(pente) >= 1 ? `${nb(Math.abs(pente))} %` : ""].filter(Boolean).slice(0, 2).join(", ");
    const temps = v.dureeS === null ? "" : horloge(v.dureeS), on = memes(x, pose);
    return <Rang key={`${x.titre}-${i}`} actif={on} last={i === l.length - 1} label={[x.titre, detail, temps].filter(Boolean).join(", ")} onPress={() => { if (on) choisir(0, s.total, "", true); else { choisir(x.de, x.a, x.titre, true); setIci(x.de); } }} testID={`carte-portion-${i}`}><Deux titre={x.titre} detail={detail} /><Txt as="row">{temps}</Txt></Rang>;
  };
  return (
    <View style={{ gap: 12 }}>
      {miennes.length ? <View><Txt as="label">{T("suivies")}</Txt>{miennes.map(uneLigne)}</View> : null}
      {oublier ? <Button kind="text" label={T("nePlusSuivre")} onPress={oublier} testID="carte-oublier" /> : null}
      {portions.length ? <View>{miennes.length ? <Txt as="label">{T("relief")}</Txt> : null}{portions.map(uneLigne)}</View> : <Txt as="secondary">{T(relief ? "sansRelief" : "sansAltitude")}</Txt>}
    </View>
  );
});

const Kilometres = memo(function Kilometres({ s, kms, tours, relief, r, pose, choisir, setIci }: { s: Suite; kms: Bout[]; tours: Bout[]; relief: boolean; r: Rythme; pose: [number, number]; choisir: Choisir; setIci: (m: number) => void }) {
  const espace = useSpace();
  const lu = useMemo(() => [tours, kms].map((l) => l.map((x) => carte().stats(s, x.de, x.a))), [s, tours, kms]);
  const liste = (l: Bout[], v: (ReturnType<ReturnType<typeof carte>["stats"]>)[], titre: (x: Bout, i: number) => string, k: string) => {
    const allures = v.map((q) => q?.allure).filter((q): q is number => !!q), lent = Math.max(...allures), vite = Math.min(...allures);
    return (
      <View>
        {l.map((x, i) => {
          const q = v[i], nom = titre(x, i), part = q?.allure && lent > vite ? 30 + ((lent - q.allure) / (lent - vite)) * 70 : 60, d: Dit = q?.allure ? r.dire(q.allure) : dist(x.a - x.de), on = memes(x, pose);
          const plus = relief && q ? (q.monteeM >= q.descenteM ? denivele("+", q.monteeM) : denivele("−", q.descenteM)) : "";
          return (
            <Rang key={x.de} dense actif={on} last={i === l.length - 1} label={[nom, joint(d), plus].filter(Boolean).join(", ")} onPress={() => { if (on) choisir(0, s.total, "", true); else { choisir(x.de, x.a, nom, true); setIci(x.de); } }} testID={`carte-${k}-${i}`}>
              <Txt as="secondary" style={styles.quoi}>{nom}</Txt>
              {s.timed ? <View style={{ flex: 1, minWidth: 20 }}><View style={{ width: `${Math.round(part)}%`, height: 8, borderRadius: radius.r1, backgroundColor: on ? colors.tx : espace.accent }} /></View> : <View style={{ flex: 1 }} />}
              <Txt as="row">{d[0]}<Txt as="legend">{` ${d[1]}`}</Txt></Txt>
              {plus ? <Txt as="secondary" style={styles.gain}>{plus}</Txt> : null}
            </Rang>
          );
        })}
      </View>
    );
  };
  return (
    <View style={{ gap: 12 }}>
      {tours.length > 1 ? <><Txt as="label">{T("tours")}</Txt>{liste(tours, lu[0]!, (_x, i) => T("tourN", { n: i + 1 }), "tour")}<Txt as="label">{T("vues.kilometres")}</Txt></> : null}
      {liste(kms, lu[1]!, (x) => (x.a - x.de < 950 || x.a - x.de > 1900 ? T("deACourt", { de: nb(x.de / 1000, 1), a: nb(x.a / 1000, 1) }) : T("kmN", { n: nb(Math.round(x.a / 1000)) })), "km")}
    </View>
  );
});

/* ---------- Les passages ---------- */
/** Les sorties qui passent aux deux bouts de la portion, de la plus récente à la plus ancienne. Sans TITAN+, on s'arrête aux deux derniers. */
export async function chercherPassages({ owner, s, sport, id, quand, de, a, abonne, lireTrace, encore, voir }: {
  owner: string; s: Suite; sport: string; id: string; quand: number; de: number; a: number; abonne: boolean; lireTrace: Sortie["lireTrace"]; encore: () => boolean; voir: (x: Trouves) => void;
}) {
  const C = carte(), l = C.ligne(s, de, a), bout = (p: Lieu): [number, number] => [Math.round(p.lat * 1e5), Math.round(p.lon * 1e5)];
  const moi = C.passages(l, s).sort((x, y) => Math.abs(x.de - de) - Math.abs(y.de - de))[0];
  let liste: Vu[] = moi ? [{ ...moi, moi: true, quand }] : [], reste = false;
  const proches = await api.routesNear(owner, bout(l[0]!), bout(l.at(-1)!));
  const famille = Sports.familyOf(sport), allure = Sports.paceMode(sport);
  const voisines = (proches ?? []).filter((x) => x.id !== id && (x.sport === sport || (Sports.familyOf(x.sport) === famille && Sports.paceMode(x.sport) === allure))).sort((x, y) => Date.parse(y.startedAt) - Date.parse(x.startedAt)).slice(0, LECTURES_MAX);
  if (!encore()) return;
  voir({ liste, fini: false, reste });
  for (const x of voisines) {
    if (!abonne && liste.length >= GRATUITS && Date.parse(x.startedAt) < liste[GRATUITS - 1]!.quand) { reste = true; break; }
    const doc = await lireTrace(x.id);
    if (!encore()) return;
    const autre = doc ? suiteDe(doc, null) : null;
    // Une sortie qui passe plusieurs fois compte pour sa plus rapide.
    const p = autre ? C.passages(l, autre).sort((u, w) => u.dureeS - w.dureeS)[0] : undefined;
    if (!autre || !p) continue;
    liste = [...liste, { ...p, moi: false, id: x.id, quand: C.au(autre, p.de).t ?? Date.parse(x.startedAt) }].sort((u, w) => w.quand - u.quand);
    voir({ liste, fini: false, reste });
  }
  voir({ liste, fini: true, reste });
}

const Passages = memo(function Passages({ entiere, onToute, onPlus, ...o }: { owner: string; s: Suite; sport: string; id: string; quand: number; de: number; a: number; entiere: boolean; onToute: () => void; abonne: boolean; lireTrace: Sortie["lireTrace"]; onPlus: () => void }) {
  const [x, setX] = useState<Trouves | null>(null), [face, setFace] = useState<Vu | null>(null), [essai, setEssai] = useState(0);
  const demande = useRef(o); demande.current = o;
  useEffect(() => {
    if (entiere) return;
    let la = true;
    setX(null);
    const abandonner = (e: unknown) => { if (la) setX({ liste: [], fini: true, reste: false, panne: true, absent: (e as { missing?: boolean })?.missing === true }); };
    chercherPassages({ ...demande.current, encore: () => la, voir: (y) => { if (!la) return; setX(y); if (y.fini) AccessibilityInfo.announceForAccessibility(y.liste.length > 1 ? t("carte.passages.trouves", { count: y.liste.length }) : T("passages.aucun")); } }).catch(abandonner);
    return () => { la = false; };
  }, [entiere, essai]);
  if (entiere) return <View style={{ gap: 12, alignItems: "flex-start" }}><Txt as="secondary">{T("passages.choisir")}</Txt><Button kind="secondary" label={T("passages.toute")} onPress={onToute} testID="carte-toute" /></View>;
  if (!x) return <Txt as="secondary">{T("passages.cherche")}</Txt>;
  if (x.absent) return <Txt as="secondary">{T("passages.absent")}</Txt>;
  if (x.panne) return <View style={{ gap: 12, alignItems: "flex-start" }}><Txt as="secondary" accessibilityRole="alert">{T(isOnline() ? "passages.panne" : "passages.horsLigne")}</Txt><Button kind="secondary" label={t("common.retry")} onPress={() => setEssai((n) => n + 1)} testID="carte-encore" /></View>;
  const ici = x.liste.find((p) => p.moi), autres = x.liste.filter((p) => !p.moi);
  if (!autres.length && x.fini) return <Txt as="secondary">{T("passages.aucun")}</Txt>;
  const cetteAnnee = new Date().getFullYear(), jour = (q: number) => formatDate(q, { day: "numeric", month: "long", ...(new Date(q).getFullYear() === cetteAnnee ? {} : { year: "numeric" }) });
  const jours = x.liste.map((p) => jour(p.quand)), date = (p: Vu) => (jours.filter((j) => j === jour(p.quand)).length > 1 ? T("passages.jourHeure", { jour: jour(p.quand), heure: formatTime(p.quand) }) : jour(p.quand));
  const vite = Math.min(...x.liste.map((p) => p.dureeS)), choisi = autres.find((p) => p.id === face?.id) ?? autres[0];
  const ecart = (e: number) => (Math.abs(e) < 1 ? T("pareil") : `${e > 0 ? "+" : "−"}${horloge(Math.abs(e))}`);
  return (
    <View style={{ gap: 14 }} testID="carte-passages">
      {ici && autres.length ? <Txt testID="carte-reponse">{ici.dureeS <= vite + 0.5 ? T("passages.plusVite") : T("passages.moinsVite", { ecart: horloge(ici.dureeS - vite) })}</Txt> : null}
      {x.liste.length > 2 ? <View style={{ gap: 6 }}><ParDate liste={x.liste} /><Txt as="secondary">{T("passages.points")}</Txt></View> : null}
      <View>
        {x.liste.map((p, i) => {
          const detail = p.moi ? T("passages.ceJour") : ici ? ecart(p.dureeS - ici.dureeS) : "";
          return <Rang key={p.id ?? "moi"} actif={p.moi || p === choisi} last={i === x.liste.length - 1} label={[date(p), detail, horloge(p.dureeS)].filter(Boolean).join(", ")} onPress={p.moi ? undefined : () => setFace(p)} testID={p.moi ? "carte-moi" : `carte-face-${p.id}`}><Deux titre={date(p)} detail={detail} /><Txt as="row">{horloge(p.dureeS)}</Txt></Rang>;
        })}
      </View>
      {x.fini ? null : <Txt as="secondary">{T("passages.lecture")}</Txt>}
      {ici && choisi ? <Comparaison ici={ici} autre={choisi} date={date(choisi)} de={o.de} /> : null}
      {x.reste && !o.abonne && offreVisible(false) ? <ListRow title={T("passages.tous")} note="TITAN+" last onPress={onPlus} testID="carte-plus" /> : null}
    </View>
  );
});
/** L'écart entre deux passages, au fil du chemin : au-dessus de la ligne, l'autre passage est devant. */
function Comparaison({ ici, autre, date, de }: { ici: Passage; autre: Passage; date: string; de: number }) {
  const espace = useSpace(), [W, setW] = useState(0), H = 96;
  const e = useMemo(() => carte().ecarts(ici, autre), [ici, autre]), fin = e.at(-1)?.s ?? 0, pire = e.reduce((k, x) => (Math.abs(x.s) > Math.abs(k.s) ? x : k), e[0] ?? { m: 0, s: 0 });
  const phrase = Math.abs(fin) < 1 && Math.abs(pire.s) < 3 ? T("passages.memeRythme") : T(fin >= 0 ? "passages.devant" : "passages.derriere", { date, ecart: horloge(Math.abs(fin)) });
  const m = e.at(-1)?.m || 1, h = Math.min(0, ...e.map((x) => x.s)), large = Math.max(5, Math.max(0, ...e.map((x) => x.s)) - h), y = (q: number) => 6 + ((q - h) / large) * (H - 12), d = e.map((p, i) => `${i ? "L" : "M"}${((p.m / m) * W).toFixed(1)} ${y(p.s).toFixed(1)}`).join("");
  return (
    <View style={{ gap: 8 }} testID="carte-compare">
      <View style={{ height: H }} onLayout={(x) => setW(x.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={phrase}>
        {W && d ? <Svg width={W} height={H}><Path d={`${d}L${W} ${y(0)}L0 ${y(0)}Z`} fill={espace.accent} opacity={0.3} /><Line x1={0} x2={W} y1={y(0)} y2={y(0)} stroke={colors.tx2} strokeWidth={1} /><Path d={d} fill="none" stroke={espace.accent} strokeWidth={2.5} strokeLinejoin="round" /></Svg> : null}
      </View>
      <Txt>{phrase}</Txt>
      {Math.abs(pire.s) >= 3 && Math.abs(pire.s - fin) >= 3 ? <Txt as="secondary">{T("passages.auPlus", { ecart: horloge(Math.abs(pire.s)), km: nb((de + pire.m) / 1000, 1) })}</Txt> : null}
      <Txt as="secondary">{T("passages.terrain")}</Txt>
    </View>
  );
}
/** Un point par passage : à droite le plus récent, en haut le plus rapide. */
function ParDate({ liste }: { liste: Vu[] }) {
  const espace = useSpace(), [W, setW] = useState(0), H = 88, q = liste.map((p) => p.quand), v = liste.map((p) => p.dureeS), t0 = Math.min(...q), t1 = Math.max(...q), v0 = Math.min(...v), v1 = Math.max(...v);
  return (
    <View style={{ height: H }} onLayout={(x) => setW(x.nativeEvent.layout.width)} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {W ? <Svg width={W} height={H}>{liste.map((p) => <Circle key={p.id ?? "moi"} cx={10 + (t1 > t0 ? (p.quand - t0) / (t1 - t0) : 0.5) * (W - 20)} cy={12 + (v1 > v0 ? (p.dureeS - v0) / (v1 - v0) : 0.5) * (H - 24)} r={p.moi ? 7 : 5} fill={p.moi ? colors.tx : espace.accent} stroke={p.moi ? espace.accent : undefined} strokeWidth={p.moi ? 3 : 0} />)}</Svg> : null}
    </View>
  );
}

/* ---------- Suivre une portion ---------- */
// i18n-dynamic: "carte.refus."
function Suivre({ owner, s, de, a, sport, propose, onFin }: { owner: string; s: Suite; de: number; a: number; sport: string; propose: string; onFin: (q: { id: string; name: string; ici: Bout } | null) => void }) {
  const [nom, setNom] = useState(propose), [refus, setRefus] = useState(""), [cle] = useState(randomUUID), [envoi, setEnvoi] = useState(false);
  const garder = async () => {
    const name = nom.trim();
    if (!name) return setRefus(T("refus.BAD_NAME"));
    setEnvoi(true); setRefus("");
    try {
      const { id } = await api.stretchSave(owner, { clientId: cle, name, sport, line: carte().ligne(s, de, a).map((p) => [Math.round(p.lat * 1e5), Math.round(p.lon * 1e5)]) });
      onFin({ id, name, ici: { de, a } });
    } catch (e) {
      const c = ["STRETCH_LIMIT", "BAD_NAME", "BAD_LINE"].find((x) => String((e as Error)?.message).includes(x));
      setRefus(T(`refus.${c ?? "panne"}`)); setEnvoi(false);
    }
  };
  return (
    <LocalSheet visible onClose={() => { if (!envoi) onFin(null); }} title={T("suivre")} footer={<Button label={T("suivreOui")} loading={envoi} onPress={garder} testID="carte-suivre-oui" />}>
      <View style={{ gap: 12 }}>
        <TextField label={T("nomPortion")} value={nom} onChangeText={setNom} maxLength={60} error={refus || undefined} testID="carte-suivre-nom" />
        <Txt as="secondary">{T("suivrePhrase")}</Txt>
      </View>
    </LocalSheet>
  );
}

const styles = feuille(() => ({
  // La carte va d'un bord à l'autre de l'écran, comme sur le site.
  cadre: { marginHorizontal: -layout.margin, overflow: "hidden" },
  grand: { flex: 1, overflow: "hidden" },
  ecran: { flex: 1, backgroundColor: colors.bg },
  boutons: { position: "absolute", top: 12, right: 12, gap: 8 },
  rond: { borderRadius: radius.pill, backgroundColor: colors.bg },
  lecture: { gap: 14 },
  legende: { flexDirection: "row", alignItems: "center", gap: 10 },
  rampe: { flex: 1, minWidth: 40, height: 8, borderRadius: radius.r1, flexDirection: "row", overflow: "hidden" },
  cases: { flexDirection: "row", flexWrap: "wrap", columnGap: 12, rowGap: 12 },
  uneCase: { minWidth: 98, flexGrow: 1, flexBasis: "28%", maxWidth: "50%" },
  geste: { maxWidth: "100%" },
  gestes: { flexDirection: "row", flexWrap: "wrap", gap: 8, alignItems: "center" },
  rang: { minHeight: layout.tableRow, flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 8 },
  dense: { minHeight: 48, paddingVertical: 4 },
  filet: { borderBottomWidth: 1, borderBottomColor: colors.line2 },
  marque: { position: "absolute", left: -12, top: 8, bottom: 8, width: 4, borderRadius: 2 },
  quoi: { width: 78 },
  gain: { minWidth: 56, textAlign: "right" },
  prive: { flexDirection: "row", gap: 12, paddingTop: 16, borderTopWidth: 1, borderTopColor: colors.line2 },
}));
