/* F18 — la même séance, chacun son sport : une forme d'effort envoyée à des relations, que chacun fait dans son sport et à son moment, en trois
   jours. On voit qui l'a faite et dans quel sport, jamais une allure, une charge, un lieu ni un retard. Le même écran que js/app/meme-seance.js,
   derrière le drapeau « screens.meme_seance » ; un serveur qui ne connaît pas titan_meme_seance_v1 ne montre rien. */
import { type ReactNode, useEffect, useMemo, useState } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import Svg, { Defs, Ellipse, G, LinearGradient, Path, Stop } from "react-native-svg";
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
import { colors, layout, radius } from "../../theme/tokens";
import { Button, ButtonRow } from "../../ui/Button";
import { sheetsClosed } from "../../ui/modalTurn";
import { Block, ListRow, Sport } from "../../ui/Rows";
import { LocalSheet } from "../../ui/Sheet";
import { SportGrid } from "../../ui/Tiles";
import { LARGE, Txt } from "../../ui/Txt";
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
const { ciel, loin, milieu, colline } = Meme.TEINTES;
const Teinte = ({ id, arrets }: { id: string; arrets: readonly (readonly [number, string, number?])[] }) => <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">{arrets.map(([o, c, a]) => <Stop key={o} offset={o} stopColor={c} stopOpacity={a ?? 1} />)}</LinearGradient>;
/** Le même sentier pour tout le monde : le temps va de gauche à droite, un trait épais monte, c'est un moment difficile. Les mots à côté disent la
    même chose. `fond` : la couleur dans laquelle il se fond ; `bord` : ce qu'il reprend de marge de chaque côté ; `fini` : un cairn au sommet. */
export function Sentier({ f, haut = 148, fond = colors.bg2, bord = 0, fini = false }: { f: Forme; haut?: number; fond?: string; bord?: number; fini?: boolean }) {
  const [large, setLarge] = useState(350), s = useMemo(() => Meme.sentier({ min: f.min, times: f.times, seconds: f.seconds, rest: f.rest }, large, haut), [f.min, f.times, f.seconds, f.rest, large, haut]);
  const x = s.sommet.x * large, y = s.sommet.y * haut;
  return (
    <View style={[{ height: haut, marginHorizontal: -bord }, bord ? null : styles.cadre]} onLayout={(e) => setLarge(Math.round(e.nativeEvent.layout.width) || 350)} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" testID="sentier">
      <Svg width={large} height={haut}>
        <Defs>
          <Teinte id="ms-ciel" arrets={[[0, ciel[0], 0], [0.3, ciel[0]], [0.62, ciel[1]], [0.82, ciel[2]]]} />
          <Teinte id="ms-loin" arrets={[[0.1, loin[0]], [0.62, loin[1]], [1, loin[2]]]} />
          <Teinte id="ms-milieu" arrets={[[0, milieu[0]], [0.7, milieu[1]], [1, milieu[2]]]} />
          <Teinte id={`ms-pres-${fond.slice(1)}`} arrets={[[0, colline[0]], [0.55, colline[1]], [0.96, fond]]} />
        </Defs>
        <Path d={`M0 0H${large}V${haut * 0.96}H0Z`} fill="url(#ms-ciel)" />
        <Path d={s.loin} fill="url(#ms-loin)" />
        <Path d={s.milieu} fill="url(#ms-milieu)" />
        <Path d={s.pres} fill={`url(#ms-pres-${fond.slice(1)})`} />
        <Path d={s.chemin} fill="none" stroke={colors.tx} strokeOpacity={0.62} strokeWidth={1.75} strokeLinecap="round" />
        {s.durs.map((d) => <Path key={d} d={d} fill="none" stroke={colors.tx} strokeWidth={5} strokeLinecap="round" testID="sentier-dur" />)}
        {fini ? <G testID="sentier-cairn" fill={colors.tx}><Ellipse cx={x} cy={y - 2.6} rx={9} ry={3.5} /><Ellipse cx={x + 0.6} cy={y - 9.5} rx={6.2} ry={3.1} /><Ellipse cx={x - 0.4} cy={y - 15.7} rx={3.7} ry={2.6} /></G> : null}
      </Svg>
    </View>
  );
}
/** Un titre et ce qui l'accompagne à droite ; avec un grand texte, dessous : les mots restent entiers. */
function Tete({ gauche, droite, enHaut = false, testID }: { gauche: ReactNode; droite?: ReactNode; /** Un bouton à droite de plusieurs lignes : il reste en face de la première. */ enHaut?: boolean; testID?: string }) {
  const grand = useWindowDimensions().fontScale > LARGE;
  return <View style={grand ? styles.dessous : [styles.tete, enHaut && styles.enHaut]} testID={testID}><View style={grand ? null : styles.grandit}>{gauche}</View>{droite}</View>;
}
/** Tout le monde l'a faite, à deux au moins. */
const finie = (d: MemeSeance) => d.me !== "invited" && d.done > 1 && d.done === d.total;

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
    id: x.id, face: <Visage p={x.from} />, title: t("commune.meme.recue", { nom: prenom(x.from) }), detail: direForme(x), drawing: <Sentier f={x} haut={76} />, open: () => setOuverte(x.id),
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
          <Tete testID="meme-tete" gauche={<Txt as="section">{t("commune.meme.titre")}</Txt>} droite={<Txt as="secondary">{temps(d)}</Txt>} />
          <Txt as="secondary">{direForme(d)}</Txt>
          <View style={styles.crete}><Sentier f={d} bord={layout.margin} fini={finie(d)} /></View>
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
        <Sentier f={d} bord={layout.margin} fond={colors.bg1} fini={finie(d)} />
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
              <Tete gauche={<Txt as="row">{compte(d)}</Txt>} droite={passee ? null : <Txt as="secondary">{temps(d)}</Txt>} />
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
        <Sentier f={f} bord={layout.margin} fond={colors.bg1} />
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
        <Sentier f={f} bord={layout.margin} fond={colors.bg1} />
        <Tete enHaut testID="meme-dite" gauche={<><Txt as="section" accessibilityLiveRegion="polite" testID="meme-forme">{direForme(f)}</Txt><Txt as="secondary">{entre(f)}</Txt></>}
          droite={<Button kind="secondary" label={regle ? t("commune.meme.fini") : t("commune.meme.modifier")} expanded={regle} onPress={() => setRegle(!regle)} testID="meme-modifier" />} />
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
  enHaut: { alignItems: "flex-start", gap: 12 },
  grandit: { flex: 1 },
  dessous: { flexDirection: "column", alignItems: "flex-start", gap: 4 },
  ouvrir: { gap: 4, borderRadius: radius.r2 },
  crete: { marginTop: 8 },
  cadre: { borderRadius: radius.r2, overflow: "hidden" },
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
