/* Le bas de l'Accueil (ACC-06 à ACC-09, ACC-18) : une rangée par sujet, jamais deux. L'objectif, la mission de l'aventure, une séance
   d'avant, un ami. Une séance d'il y a un an et une séance trouvée par la montre prennent une rangée, les jours où elles existent. */
import { useNavigation } from "@react-navigation/native";
import { useQueryClient } from "@tanstack/react-query";
import { useMemo, useRef, useState } from "react";
import { Image, StyleSheet, useWindowDimensions, View } from "react-native";
import { Atlas, dit } from "../../core/atlas";
import { ATLAS_IMAGES } from "../../core/atlasImages.generated";
import { Avatar } from "../../components/Avatar";
import { Format, Sports } from "../../core";
import { Accueil, type EtatObjectif } from "../../core/planning";
import type { Goal, TrainingLog } from "../../core/types";
import { Icon, type IconName } from "../../components/Icon";
import { Tap } from "../../components/Pressable";
import * as api from "../../data/api";
import { useAtlas, useAtlasOuvert } from "../../data/atlas";
import { useVillageOuvert } from "../../data/village";
import { useOwner } from "../../data/auth";
import { keys, useAdventure, useSocial } from "../../data/hooks";
import { t } from "../../i18n";
import { aventureEnCours, missionDite } from "../../lib/aventureAccueil";
import { mesureSeance } from "../../lib/ligneSeance";
import { memoryOfTheDay } from "../../lib/memories";
import { reste } from "../../lib/objectifPhrases";
import { majuscule } from "../../lib/prevoir";
import { colors, radius } from "../../theme/tokens";
import { Button } from "../../ui/Button";
import { useMessage } from "../../ui/Message";
import { ListRow, Progress as Barre, Sport } from "../../ui/Rows";
import { LARGE, Txt } from "../../ui/Txt";
import { useAttente } from "../../data/commune";
import { useWaitingMessages } from "../community/coachReads";
import { messageOf } from "../inbox/InboxScreen";
import { RangeeSeance } from "../progress/RangeeSeance";
import { nomSeance } from "../../lib/structure";

const signe = (nom: IconName) => <View style={styles.signe}><Icon name={nom} size={24} color={colors.tx2} /></View>;

export function RangeeObjectif({ objectif, etat, seul }: { objectif: Goal; etat: EtatObjectif; seul: boolean }) {
  const navigation = useNavigation();
  const phrase = reste(etat, { seul });
  return (
    <Tap onPress={() => navigation.navigate("Goals", { objectif: objectif.id })} accessibilityLabel={`${objectif.title}, ${phrase}`} testID="accueil-objectif" style={styles.objectif}>
      <View style={{ flex: 1, minWidth: 0, gap: 8 }}>
        <Txt as="row" beside={34}>{objectif.title}</Txt>
        <Barre value={etat.valeur} max={etat.cible} label={objectif.title} />
        <Txt as="secondary" beside={34}>{phrase}</Txt>
      </View>
      <Icon name="chevron" size={18} color={colors.tx3} />
    </Tap>
  );
}

/** La mission de l'aventure ; Atlas ouvert (N6), la vallée et ses balises, ou « Ouvrir la carte » tant que ce téléphone n'a rien lu. */
export function RangeeAventure() {
  const village = useVillageOuvert(), atlas = useAtlasOuvert();
  return village ? <RangeeVillage /> : atlas ? <RangeeAtlas /> : <RangeeMission />;
}
/** The village has taken the place of the old mission. What it needs is said on its own screen. */
function RangeeVillage() {
  const navigation = useNavigation();
  return (
    <ListRow visual={<View style={styles.signe}><Icon name="home" size={24} color={colors.tx} /></View>}
      title={t("accueil.village.titre")} detail={t("accueil.village.ouvrir")} onPress={() => navigation.navigate("Tabs", { screen: "Adventure" })} last testID="accueil-village" />
  );
}
function RangeeAtlas() {
  const navigation = useNavigation(), { vue } = useAtlas(), n = vue ? Atlas.balises(vue.pack, vue.etat) : 0;
  return (
    <ListRow visual={<Image source={ATLAS_IMAGES["monde/aube"]} style={styles.vallee} resizeMode="contain" accessible={false} accessibilityIgnoresInvertColors />} visualWidth={56}
      title={vue && n ? dit(`feuille.${vue.pack.id}`) : t("common.tab.adventure")} detail={n ? t("accueil.atlas.balises", { count: n }) : t("accueil.atlas.ouvrir")} onPress={() => navigation.navigate("Tabs", { screen: "Adventure" })} last testID="accueil-aventure" />
  );
}
function RangeeMission() {
  const navigation = useNavigation();
  const snapshot = useAdventure().data ?? null;
  const a = useMemo(() => aventureEnCours(snapshot), [snapshot]), mission = a && missionDite(a);
  if (!a || !mission) return null;
  return (
    <ListRow visual={<View style={styles.signe}><Icon name="compass" size={24} color={colors.tx} /></View>}
      title={mission.titre} detail={mission.phrase} onPress={() => navigation.navigate("Tabs", { screen: "Adventure" })} last testID="accueil-aventure" />
  );
}

/** Les séances d'avant : la plus récente est racontée au-dessus (F39). Une seule suffit, « Toutes » mène aux autres. */
export function Dernieres({ logs }: { logs: TrainingLog[] }) {
  const navigation = useNavigation();
  const ouvrir = (id: string) => navigation.navigate("SessionDetail", { id });
  if (!logs.length) return null;
  return (
    <View>
      <View style={styles.titre}>
        <Txt as="section" style={{ flexShrink: 1 }}>{t("accueil.dernieres")}</Txt>
        <Button kind="text" label={t("accueil.tout")} onPress={() => navigation.navigate("Tabs", { screen: "Progress", params: { tab: "sessions" } })} testID="accueil-tout" />
      </View>
      <View testID="accueil-dernieres"><RangeeSeance log={logs[0]!} last onOpen={ouvrir} /></View>
    </View>
  );
}

/** La même date, un mois ou un an plus tôt (lib/memories.ts) : une rangée, ce jour-là seulement. */
export function RangeeEcho({ logs, jour }: { logs: TrainingLog[]; jour: string }) {
  const navigation = useNavigation();
  const echo = useMemo(() => memoryOfTheDay(logs, new Date(`${jour}T12:00:00`)), [logs, jour]);
  if (!echo) return null;
  const { log, label } = echo, m = mesureSeance(log);
  return (
    <ListRow visual={<Sport icon={Sports.iconOf(log.sport)} family={Sports.familyOf(log.sport)} />} title={label} detail={[nomSeance(log), m.valeur].filter(Boolean).join(", ")}
      onPress={() => navigation.navigate("SessionDetail", { id: log.id })} last testID="accueil-echo" />
  );
}

/** Un ami, sa dernière séance partagée depuis moins de quarante-huit heures, et « Bravo ». Lu après le premier affichage. */
export function RangeeAmi({ lire }: { lire: boolean }) {
  const navigation = useNavigation();
  const owner = useOwner();
  const message = useMessage(), garde = useQueryClient();
  const { data } = useSocial(lire);
  const [felicites, setFelicites] = useState<string[]>([]);
  const parti = useRef(""), grand = useWindowDimensions().fontScale > LARGE;
  const m = useMemo(() => Accueil.ami((data?.moments ?? []).filter((x) => !felicites.includes(`${owner}:${x.id}`)), {}), [data, felicites, owner]);
  if (!m) return null;
  const nom = m.author?.name ?? "", qui = `${owner}:${m.id}`;
  const feliciter = async () => {
    if (parti.current === qui) return;
    parti.current = qui;
    try {
      // Le serveur bascule. D'ici, un bravo se donne et ne se retire jamais : déjà donné ailleurs, il est rendu aussitôt.
      let v = await api.momentCheer(m.id);
      if (v?.cheered === false) v = await api.momentCheer(m.id);
      // La Communauté montre la même lecture : sans cela, un second « Bravo » là-bas retirerait celui-ci.
      garde.setQueryData<api.SocialOverview>(keys.social(owner), (s) => (s ? { ...s, moments: s.moments.map((x) => (x.id === m.id ? { ...x, cheered: true, cheers: v?.count ?? x.cheers + 1 } : x)) } : s));
      setFelicites((d) => [...d, qui]);
      message({ text: t("accueil.felicite") });
    } catch {
      message({ text: t("accueil.nonFelicite") });
    } finally {
      parti.current = "";
    }
  };
  return (
    <View style={[styles.ami, grand && styles.dessous]} testID="accueil-ami">
      <Tap onPress={() => navigation.navigate("Tabs", { screen: "Community" })} accessibilityLabel={[nom, m.title].filter(Boolean).join(", ")} style={[styles.quoi, grand && { flex: undefined }]}>
        <Avatar id={m.author?.avatar} person={m.author?.id} size={44} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Txt as="row" beside={grand ? 56 : 160}>{[nom, String(m.title ?? "").replace(/ · /g, ", ")].filter(Boolean).join(", ")}</Txt>
          <Txt as="secondary" beside={grand ? 56 : 160}>{[majuscule(Format.relativeDay(m.created_at)), String(m.detail ?? "").replace(/ · /g, ", ")].filter(Boolean).join(", ")}</Txt>
        </View>
      </Tap>
      <Button kind="secondary" style={styles.bravo} label={t("accueil.bravo")} accessibilityLabel={nom ? t("accueil.bravoPour", { nom }) : undefined} onPress={() => void feliciter()} testID="accueil-bravo" />
    </View>
  );
}

/** Une conversation du coaching attend (F3) : un coach voit combien de ses sportifs lui ont écrit, un sportif voit qui. */
/** La séance d'un coach acceptée pour aujourd'hui, quand le bloc en propose une autre : une rangée la dit et mène au Planning. */
export function RangeesCoach({ seances }: { seances: readonly { titre: string; sport: string; coach: string }[] }) {
  const navigation = useNavigation();
  return seances.length ? <View testID="accueil-du-coach">{seances.map((s, i) => <ListRow key={i} visual={<Sport icon={Sports.iconOf(s.sport)} family={Sports.familyOf(s.sport)} />} title={s.titre} detail={s.coach ? t("accueil.prevuePar", { nom: s.coach }) : t("accueil.prevue")} onPress={() => navigation.navigate("Plan", undefined)} last={i === seances.length - 1} testID={`accueil-du-coach-${i}`} />)}</View> : null;
}

export function RangeesMessages({ lire }: { lire: boolean }) {
  const navigation = useNavigation(), owner = useOwner(), { coaches, athletes } = useWaitingMessages(owner, lire);
  // Ce que la Cordée attend (N8) se lit au même moment : la cloche le montre, et sa liste y répond.
  useAttente(owner, lire);
  if (!coaches.length && !athletes.length) return null;
  return (
    <View testID="accueil-messages">
      {athletes.length ? <ListRow visual={signe("group")} title={messageOf({ coach: "", athletes: athletes.length })} onPress={() => navigation.navigate("Coach")} last={!coaches.length} testID="accueil-sportifs" /> : null}
      {coaches.map((c, i) => <ListRow key={c.id} visual={signe("shield")} title={messageOf({ coach: c.name, athletes: 0 })} onPress={() => navigation.navigate("MyCoach")} last={i === coaches.length - 1} testID={`accueil-coach-${c.id}`} />)}
    </View>
  );
}

export function RangeeCompte() {
  const navigation = useNavigation();
  return <ListRow visual={signe("shield")} title={t("accueil.visiteur")} detail={t("accueil.visiteurPhrase")} onPress={() => navigation.navigate("SaveAccount")} last testID="accueil-compte" />;
}

const styles = StyleSheet.create({
  signe: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  objectif: { flexDirection: "row", alignItems: "center", gap: 16, paddingVertical: 12, minHeight: 68, borderBottomWidth: 1, borderBottomColor: colors.line },
  vallee: { width: 56, height: 43 },
  ami: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 68 },
  quoi: { flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10, minHeight: 48 },
  titre: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", marginRight: -12 },
  bravo: { minHeight: 48, paddingHorizontal: 14 },
  // Un grand texte : le bouton passe sous le nom, qui n'est jamais coupé.
  dessous: { flexDirection: "column", alignItems: "stretch", paddingBottom: 12 },
});
