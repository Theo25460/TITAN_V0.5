/* F18 — la même séance, chacun son sport : une forme d'effort envoyée à des relations, que chacun fait dans son sport et à son moment, en trois
   jours. On voit qui l'a faite et dans quel sport, jamais une allure, une charge, un lieu ni un retard. Le même écran que js/app/meme-seance.js,
   derrière le drapeau « screens.meme_seance » ; un serveur qui ne connaît pas titan_meme_seance_v1 ne montre rien. */
import { type ReactNode, useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Polygon, Polyline } from "react-native-svg";
import { Alert } from "../../components/Dialog";
import { PlayerSafetyButton } from "../../components/PlayerSafety";
import { Tap } from "../../components/Pressable";
import { Format, Sports } from "../../core";
import { type FaitePar, type Forme, Meme, type MemeSeance } from "../../core/memeSeance";
import type { TrainingLog } from "../../core/types";
import { useGeste, useMemes } from "../../data/commune";
import { useLogs, usePrefs, useSocial } from "../../data/hooks";
import { t } from "../../i18n";
import { shortSport } from "../../lib/repeat";
import { useSpace } from "../../theme/space";
import { colors, radius } from "../../theme/tokens";
import { Button, ButtonRow } from "../../ui/Button";
import { sheetsClosed } from "../../ui/modalTurn";
import { Block, ListRow, Sport } from "../../ui/Rows";
import { LocalSheet } from "../../ui/Sheet";
import { SportGrid } from "../../ui/Tiles";
import { Txt } from "../../ui/Txt";
import { TousSports } from "../planning/Commun";
import { Mark, PartRow, type Received, useLast } from "../community/parts";
import { capital, firstName } from "../community/words";
import type { Rang } from "./Defis";
import { nomDe, prenom } from "./mots";
import { Puces, Refus, Visage } from "./pieces";

type Nav = { navigate: (name: string, params?: object) => void };
/** Les visages montrés sur la carte ; la feuille les montre tous. */
const VISAGES = 5;

/* ---------- Les mots ---------- */
export const direForme = (f: Forme) => (f.times ? t("commune.meme.forme", { min: f.min, fois: f.times, count: f.seconds / 60 }) : t("commune.meme.facile", { min: f.min }));
const entre = (f: Forme) => (f.times ? t("commune.meme.entre", { count: f.rest / 60 }) : t("commune.meme.sansForcer"));
const etape = (d: MemeSeance) => Meme.etape(d, Date.now());
const temps = (d: MemeSeance) => (etape(d) === "encore" ? t("commune.meme.toujours") : t("commune.defis.encore", { count: Meme.joursRestants(d, Date.now()) }));
/** « 4 sur 6 l'ont faite », puis « Vous l'avez tous faite ». Personne encore : combien on est, sans zéro. */
const tousFaite = (d: MemeSeance) => (d.total === 1 ? t("commune.meme.tienne") : d.total === 2 ? t("commune.meme.deux") : t("commune.meme.toutes"));
const compte = (d: MemeSeance) => (d.done && d.done === d.total ? tousFaite(d) : d.done ? t("commune.meme.faites", { count: d.done, total: d.total }) : d.total > 1 ? t("commune.meme.commence") : t("commune.meme.envoyeeA", { count: d.sent.length || 1 }));
const aFaire = (d: MemeSeance) => ["aFaire", "encore"].includes(etape(d));
const faitEn = (q: FaitePar) => (q.sport ? `${nomDe(q)}, ${Sports.label(q.sport)}` : nomDe(q));
const Icone = ({ sport }: { sport: string }) => <Sport icon={Sports.iconOf(sport)} family={Sports.familyOf(sport)} />;

/* ---------- Le dessin de la forme ---------- */
/** La même crête pour tout le monde : le temps va de gauche à droite, un sommet par moment difficile. Les mots à côté disent la même chose. */
export function Crete({ f, haut = 96 }: { f: Forme; haut?: number }) {
  const space = useSpace(), [large, setLarge] = useState(340), { ligne, hauts } = Meme.profil(f);
  const p = (q: { x: number; y: number }) => `${Math.round(q.x * large * 10) / 10},${Math.round(((1 - q.y) * (haut - 6) + 4) * 10) / 10}`, trait = ligne.map(p).join(" ");
  return (
    <View style={{ height: haut }} onLayout={(e) => setLarge(Math.round(e.nativeEvent.layout.width) || 340)} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" testID="crete">
      <Svg width={large} height={haut}>
        <Polygon points={`0,${haut} ${trait} ${large},${haut}`} fill={colors.bg4} />
        {hauts.map(([de, a]) => <Polygon key={de} points={ligne.filter((q) => q.x >= de - 1e-9 && q.x <= a + 1e-9).map(p).join(" ")} fill={space.accent} testID="crete-haut" />)}
        <Polyline points={trait} fill="none" stroke={colors.tx} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
      </Svg>
    </View>
  );
}

/** Qui l'a faite, et le sport de chacun, en une ligne dite d'un coup à un lecteur d'écran. */
function Visages({ d }: { d: MemeSeance }) {
  const vus = d.people.slice(0, VISAGES), autres = d.done - vus.length;
  if (!vus.length) return null;
  return (
    <View style={styles.gens} accessible accessibilityLabel={[...vus.map(faitEn), autres > 0 ? (d.people.length > VISAGES ? t("commune.meme.autres", { count: autres }) : t("commune.meme.inconnus", { count: autres })) : ""].filter(Boolean).join(". ")} testID="meme-gens">
      {vus.map((q, i) => (
        <View key={q.id ?? i} style={styles.qui}>
          <Visage p={q} size={40} />
          {q.sport ? <View style={styles.sport}><View style={styles.petit}><Icone sport={q.sport} /></View></View> : null}
        </View>
      ))}
      {autres > 0 ? <View style={styles.plus}><Txt as="label">{`+${autres}`}</Txt></View> : null}
    </View>
  );
}

/* ---------- Ce que l'écran Défis montre ---------- */
export function useVueMemes(owner: string, navigation: Nav) {
  const lue = useMemes(owner), { geste, busy } = useGeste(owner);
  const [ouverte, setOuverte] = useState<string | null>(null), [sport, setSport] = useState<string | null>(null), [nouvelle, setNouvelle] = useState(false);
  const { carte: d, rangs, recues, passees } = Meme.ranger(lue.data, Date.now()), trouver = (id: string | null) => lue.data.find((x) => x.id === id) ?? null;
  const repondre = (x: MemeSeance, oui: boolean) => geste("meme-" + x.id, "titan_challenge_respond", { p_id: x.id, p_action: oui ? "join" : "decline" }, null, { relire: ["memes"], social: oui, nomme: oui, dit: t(oui ? "commune.meme.acceptee" : "commune.meme.refusee") });
  const recus: Received[] = recues.map((x) => ({
    id: x.id, face: <Visage p={x.from} />, title: t("commune.meme.recue", { nom: prenom(x.from) }), detail: direForme(x), drawing: <Crete f={x} haut={52} />, open: () => setOuverte(x.id),
    yes: { label: t("commune.meme.oui"), name: `${t("commune.meme.oui")}, ${direForme(x)}`, onPress: () => repondre(x, true), testID: `meme-oui-${x.id}` },
    no: { label: t("commune.meme.non"), name: `${t("commune.meme.non")}, ${direForme(x)}`, onPress: () => repondre(x, false), testID: `meme-non-${x.id}` },
    control: <PlayerSafetyButton target={{ name: t("commune.meme.titre"), kind: "challenge", targetId: x.id, where: "challenge" }} testID={`safety-meme-${x.id}`} />,
  }));
  const rang = (x: MemeSeance): Rang => ({ id: x.id, at: x.endsAt, el: (last, open) => (
    <ListRow key={x.id} visual={<Mark icon="group" />} title={t("commune.meme.titre")} detail={[direForme(x), etape(x) === "passee" ? compte(x) : etape(x) === "faite" ? t("commune.meme.tienne") : temps(x)].join(". ")} onPress={() => open(() => setOuverte(x.id))} last={last} testID={`meme-${x.id}`} />
  ) });
  const carte: ReactNode = d ? (
    <View testID={`meme-carte-${d.id}`}>
      <Block>
        <Tap onPress={() => setOuverte(d.id)} accessibilityLabel={`${t("commune.meme.titre")}, ${direForme(d)}, ${temps(d)}`} style={styles.ouvrir} testID={`meme-ouvrir-${d.id}`}>
          <View style={styles.tete}><Txt as="section" style={styles.grandit}>{t("commune.meme.titre")}</Txt><Txt as="secondary">{temps(d)}</Txt></View>
          <Txt as="secondary">{direForme(d)}</Txt>
          <View style={styles.crete}><Crete f={d} /></View>
        </Tap>
        <View style={styles.faites}><Txt as="section" testID="meme-compte">{compte(d)}</Txt><Visages d={d} /></View>
        {aFaire(d) ? <Button session label={t("commune.meme.choisir")} onPress={() => setSport(d.id)} style={styles.bouton} testID="meme-choisir" /> : null}
      </Block>
    </View>
  ) : null;
  return {
    lue, ouverte: lue.active, occupe: !!busy, recus, carte, rangs: rangs.map(rang), finies: passees.map(rang),
    /** La porte d'entrée : une ligne, avec les autres choses à lancer. */
    entree: lue.connue ? <ListRow visual={<Mark icon="group" framed={false} />} title={t("commune.meme.titre")} detail={t("commune.meme.entree")} onPress={() => setNouvelle(true)} testID="lancer-meme" /> : null,
    feuilles: (
      <>
        <MemeSheet owner={owner} seance={trouver(ouverte)} onClose={() => setOuverte(null)} onSport={(id) => { setOuverte(null); void sheetsClosed().then(() => setSport(id)); }} />
        <SportSheet seance={trouver(sport)} navigation={navigation} onClose={() => setSport(null)} />
        <EnvoyerSheet owner={owner} visible={nouvelle} onClose={() => setNouvelle(false)} />
      </>
    ),
  };
}

/* ---------- Une séance, dans sa feuille ---------- */
function MemeSheet({ owner, seance, onClose, onSport }: { owner: string; seance: MemeSeance | null; onClose: () => void; onSport: (id: string) => void }) {
  const { geste, busy, notice, forget } = useGeste(owner), { logs } = useLogs(), d = useLast(seance), id = seance?.id;
  useEffect(() => { if (id) forget(); }, [id, forget]);
  if (!d) return null;
  const invitee = d.me === "invited", passee = etape(d) === "passee", autres = d.done - d.people.length;
  const agir = (action: "join" | "decline" | "leave", dit: string) => geste("meme-" + d.id, "titan_challenge_respond", { p_id: d.id, p_action: action }, null, { feuille: action !== "leave", relire: ["memes"], social: action === "join", nomme: action === "join", dit });
  const refuser = async () => { if ((await agir("decline", t("commune.meme.refusee"))).ok) onClose(); };
  const quitter = async () => {
    onClose();
    await sheetsClosed();
    Alert.alert(t("commune.meme.quitterTitre"), t("commune.meme.quitterPhrase"), [{ text: t("common.cancel"), style: "cancel" }, { text: t("community.challenge.leaveYes"), style: "destructive", onPress: () => { void agir("leave", t("commune.meme.quittee")); } }]);
  };
  const siennes = !invitee && (aFaire(d) || d.linked) ? Meme.siennes(logs, d, Date.now()) : [];
  const associer = (l: TrainingLog) => geste<unknown[]>("associer", "titan_meme_seance_done_v1", { p_challenge: d.id, p_log: String(l.id) }, "memes", { feuille: true, dit: t("commune.defis.associee") });
  return (
    <LocalSheet visible={!!seance} onClose={onClose} title={t("commune.meme.titre")}>
      <View style={styles.feuille} testID={`meme-feuille-${d.id}`}>
        <Crete f={d} />
        <View style={styles.tete}>
          <View style={styles.grandit}><Txt as="section">{direForme(d)}</Txt><Txt as="secondary">{entre(d)}</Txt></View>
          {d.mine ? null : <PlayerSafetyButton target={{ name: t("commune.meme.titre"), kind: "challenge", targetId: d.id, where: "challenge" }} testID={`safety-meme-feuille-${d.id}`} />}
        </View>
        {invitee ? (
          <>
            <Txt>{`${t("commune.meme.regle")} ${t("commune.meme.voient")}`}</Txt>
            {passee ? null : <ButtonRow buttons={[
              { label: t("commune.meme.oui"), loading: !!busy, onPress: () => agir("join", t("commune.meme.acceptee")), testID: "meme-accepter" },
              { label: t("commune.meme.non"), kind: "secondary", disabled: !!busy, onPress: refuser, testID: "meme-refuser" },
            ]} />}
          </>
        ) : (
          <>
            <View>
              <View style={styles.tete}><Txt as="row" style={styles.grandit}>{compte(d)}</Txt>{passee ? null : <Txt as="secondary">{temps(d)}</Txt>}</View>
              {d.people.map((q, i) => <PartRow key={q.id ?? i} face={<Visage p={q} />} name={nomDe(q)} detail={q.sport ? Sports.label(q.sport) : undefined} control={q.sport ? <Icone sport={q.sport} /> : undefined} mine={q.me} last={i === d.people.length - 1} testID={`meme-fait-${q.id ?? i}`} />)}
              {autres > 0 && d.people.length ? <Txt as="secondary">{t("commune.meme.inconnus", { count: autres })}</Txt> : null}
              {!d.done && d.total > 1 ? <Txt as="secondary">{t("commune.meme.vous", { count: d.total })}</Txt> : null}
            </View>
            {aFaire(d) ? <Button session label={t("commune.meme.choisir")} onPress={() => onSport(d.id)} testID="meme-feuille-choisir" /> : null}
            {siennes.length ? (
              <View style={styles.groupe} testID="meme-deja">
                <Txt as="row">{t(d.linked ? "commune.meme.autre" : "commune.meme.deja")}</Txt>
                <Txt as="secondary">{t("commune.meme.dejaPhrase")}</Txt>
                <View>{siennes.map((l, i) => <ListRow key={l.id} visual={<Icone sport={l.sport} />} title={Sports.label(l.sport)} detail={capital(Format.relativeDay(l.date))} chevron={false} last={i === siennes.length - 1} onPress={busy ? undefined : () => { void associer(l); }} testID={`meme-seance-${l.id}`} />)}</View>
              </View>
            ) : null}
          </>
        )}
        <Refus>{notice}</Refus>
        {!invitee && !passee ? <Button kind="text" label={t("community.challenge.leave")} disabled={!!busy} onPress={() => { void quitter(); }} testID="meme-quitter" /> : null}
      </View>
    </LocalSheet>
  );
}

/* ---------- Choisir son sport, puis partir ---------- */
function SportSheet({ seance, navigation, onClose }: { seance: MemeSeance | null; navigation: Nav; onClose: () => void }) {
  const d = useLast(seance), { active } = useLogs(), { favoriteSports } = usePrefs(), id = seance?.id;
  const [courte, setCourte] = useState(false), [tous, setTous] = useState(false);
  useEffect(() => { setCourte(false); setTous(false); }, [id]);
  if (!d) return null;
  const c = Meme.plusCourte(d), f = courte ? c : Meme.forme(d);
  const huit = [...new Set([...(favoriteSports ?? []), ...(active ?? []).map((l) => l.sport), ...Sports.POPULAR])].filter((s) => Sports.conf(s)).slice(0, 8);
  /** La saisie s'ouvre avec la forme pour cible, dans ce sport, et le lien vers cette séance. */
  const partir = async (sport: string) => {
    onClose();
    await sheetsClosed();
    navigation.navigate("SessionForm", { sport, mode: "done", ensemble: { id: d.id, dit: direForme(f), structure: Meme.pourSport(f, sport) } });
  };
  return (
    <LocalSheet visible={!!seance} tall onClose={onClose} title={t("commune.meme.sport")}>
      <View style={styles.feuille} testID={`meme-sport-${d.id}`}>
        <Crete f={f} />
        <Txt as="row" accessibilityLiveRegion="polite" testID="meme-sport-forme">{direForme(f)}</Txt>
        <View style={styles.groupe}>
          <Puces nom={t("commune.meme.longueur")} options={[{ id: "entiere", libelle: t("commune.meme.entiere", { min: d.min }) }, { id: "courte", libelle: t("commune.meme.courte", { min: c.min }) }]} actif={courte ? "courte" : "entiere"} onChange={(v) => setCourte(v === "courte")} testID="meme-longueur" />
          <Txt as="secondary">{t("commune.meme.pareil")}</Txt>
        </View>
        <SportGrid sports={huit.map((s) => ({ id: s, name: shortSport(s), label: Sports.label(s), icon: Sports.iconOf(s), family: Sports.familyOf(s) }))} onPress={(s) => { void partir(s); }} />
        <Button kind="secondary" icon="search" label={t("commune.meme.tous")} onPress={() => setTous(true)} testID="meme-tous" />
      </View>
      <TousSports visible={tous} onClose={() => setTous(false)} onChoisir={(s) => { void partir(s); }} />
    </LocalSheet>
  );
}

/* ---------- L'envoyer ---------- */
type Cle = "min" | "times" | "seconds";
function EnvoyerSheet({ owner, visible, onClose }: { owner: string; visible: boolean; onClose: () => void }) {
  const { geste, busy, notice, forget } = useGeste(owner), amis = useSocial().data?.friends ?? [];
  const [f, setF] = useState<Forme>(() => Meme.forme(Meme.DEPART)), [chacun, setChacun] = useState(Meme.DEPART.seconds), [avec, setAvec] = useState<string[]>([]), [refus, setRefus] = useState(""), [regle, setRegle] = useState(false);
  useEffect(() => { if (visible) { setRegle(false); setF(Meme.forme(Meme.DEPART)); setChacun(Meme.DEPART.seconds); setAvec([]); setRefus(""); forget(); } }, [visible, forget]);
  const regler = (cle: Cle) => (v: string) => {
    const n = Number(v), voulu = { ...f, [cle]: n };
    // La durée de chacun voulue se retrouve dès qu'elle tient à nouveau : « Aucun », puis « 5 », puis moins de fois.
    if (cle === "seconds") setChacun(n);
    setF(Meme.regler({ ...voulu, seconds: cle === "times" ? chacun : voulu.seconds || chacun }, cle));
  };
  const minutes = (n: number) => t("commune.meme.minutes", { n });
  const envoyer = async () => {
    const non = !avec.length ? t("commune.defis.autreAmi") : avec.length > Meme.REGLES.inviter ? t("commune.meme.dix") : "";
    if (non) return setRefus(non);
    const { min, times, seconds } = f;
    if ((await geste<unknown[]>("envoyer", "titan_meme_seance_create_v1", { p: { min, times, seconds, friends: avec } }, "memes", { feuille: true, nomme: true, social: true, dit: t("commune.meme.envoyee") })).ok) onClose();
  };
  return (
    <LocalSheet visible={visible} tall onClose={onClose} title={t("commune.meme.titre")} footer={<View style={styles.pied}><Refus>{notice || refus}</Refus><Button label={t("commune.meme.envoyer")} loading={!!busy} onPress={envoyer} testID="meme-envoyer" /></View>}>
      <View style={styles.feuille} testID="meme-nouvelle">
        <Crete f={f} />
        <View style={styles.dite}>
          <View style={styles.grandit}><Txt as="section" accessibilityLiveRegion="polite" testID="meme-forme">{direForme(f)}</Txt><Txt as="secondary">{entre(f)}</Txt></View>
          <Button kind="secondary" label={regle ? t("commune.meme.fini") : t("commune.meme.modifier")} expanded={regle} onPress={() => setRegle(!regle)} testID="meme-modifier" />
        </View>
        {/* Le dessin, sa phrase, avec qui : les réglages attendent « Modifier ». */}
        {regle ? (
          <>
            <Puces nom={t("commune.meme.enTout")} options={Meme.MINUTES.map((n) => ({ id: String(n), libelle: minutes(n) }))} actif={String(f.min)} onChange={regler("min")} testID="meme-min" />
            <Puces nom={t("commune.meme.fois")} options={Meme.FOIS.filter((n) => !n || Meme.CHACUN.some((s) => Meme.tient({ min: f.min, times: n, seconds: s }))).map((n) => ({ id: String(n), libelle: n ? String(n) : t("commune.meme.aucun") }))} actif={String(f.times)} onChange={regler("times")} testID="meme-times" />
            {f.times ? <Puces nom={t("commune.meme.chacun")} options={Meme.CHACUN.filter((s) => Meme.tient({ ...f, seconds: s })).map((s) => ({ id: String(s), libelle: minutes(s / 60) }))} actif={String(f.seconds)} onChange={regler("seconds")} testID="meme-seconds" /> : null}
          </>
        ) : null}
        <Puces nom={t("commune.defis.avecQui")} options={amis.map((a) => ({ id: a.id, libelle: firstName(a.name), dit: a.name }))} actif={avec} onChange={(id) => { setRefus(""); setAvec((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id])); }} testID="meme-qui" />
        <Txt as="secondary">{`${t("commune.meme.regle")} ${t("commune.meme.voient")}`}</Txt>
      </View>
    </LocalSheet>
  );
}

const styles = StyleSheet.create({
  tete: { flexDirection: "row", alignItems: "center", gap: 8 },
  grandit: { flex: 1 },
  dite: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  ouvrir: { gap: 4, borderRadius: radius.r2 },
  crete: { marginTop: 12 },
  faites: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", columnGap: 16, rowGap: 10, marginTop: 12 },
  bouton: { marginTop: 16 },
  gens: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  // Le sport de chacun, entier, sous son portrait.
  qui: { alignItems: "center", gap: 6 },
  sport: { width: 20, height: 20, alignItems: "center", justifyContent: "center" },
  petit: { transform: [{ scale: 0.7 }] },
  plus: { height: 40, justifyContent: "center" },
  feuille: { gap: 16, paddingTop: 8 },
  groupe: { gap: 6 },
  pied: { gap: 8 },
});
