/* La Cordée (N8), à la place de « Ton équipe » : dans Clubs, une carte ; derrière, une page pour l'ouvrage, les jours de chacun, la prochaine
   sortie et la discussion. Un jour actif vaut une pierre, trois au plus par semaine et par personne. On lit des jours, jamais des minutes. */
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useEffect, useLayoutEffect, useState } from "react";
import { useWindowDimensions, View } from "react-native";
import { Tap } from "../../components/Pressable";
import { Screen } from "../../components/Screen";
import { Commune, type OuvrageId } from "../../core/commune";
import { maPause, agirCordee, type Cordee, type Membre, type useCordeeCommune, useGeste } from "../../data/commune";
import { t } from "../../i18n";
import type { RootParams } from "../../navigation/types";
import { SpaceProvider, useSpace } from "../../theme/space";
import { feuille } from "../../theme/mode";
import { colors, layout, radius } from "../../theme/tokens";
import { Button, IconButton } from "../../ui/Button";
import { Empty, ListRow, Progress } from "../../ui/Rows";
import { Skeleton } from "../../ui/Skeleton";
import { LARGE, Txt } from "../../ui/Txt";
import { Answer, Failed, Mark } from "../community/parts";
import { PersonSheet, type Person } from "../community/PersonSheet";
import { useConversation } from "../community/Team";
import { useRangCairn } from "./Cairn";
import { AiderSheet, ChroniqueSheet, CommencerSheet, FormeCordee, type Forme, InviterCordee, MaPause, MembreSheet, ReglagesCordee, useAnciennesRoutes } from "./Feuilles";
import { image, imageCordee, mois, nomDe, nomOuvrage, prenom, rythme, sur } from "./mots";
import { Carte, Vignette, Visage, Vue } from "./pieces";
import { ProchaineSortie, ProposerSheet, type Proposer } from "./Sorties";

type Nav = { navigate: (name: string, params?: object) => void };
type Lue = ReturnType<typeof useCordeeCommune>;
const personnes = (n: number) => t("community.common.persons", { count: n });

/* ---------- Dans Clubs ---------- */
export function BlocCordee({ owner, lue, navigation, code, onCode }: { owner: string; lue: Lue; navigation: Nav; /** Le code apporté par un lien. */ code: string | null; onCode: () => void }) {
  const { geste, busy } = useGeste(owner), { cordee: c, ouvrage: o, bati, invitations, duo } = lue;
  const [forme, setForme] = useState<Forme>(null), [inviter, setInviter] = useState(false);
  // Le lien ouvre le formulaire avec son code ; dire oui reste un geste. Qui a déjà une Cordée le lit.
  useEffect(() => { if (code && lue.lue && !c) setForme({ mode: "code", code }); }, [code, lue.lue, c]);
  const ouvrir = () => navigation.navigate("Team");
  if (!lue.lue) return <View style={styles.section} testID="cordee-attend">{lue.panne ? <Failed text={t("commune.erreur")} onRetry={() => { void lue.relire(); }} /> : <Skeleton rows={2} />}</View>;
  const repondre = (crew: string, yes: boolean) => agirCordee(geste, "answer", { crew, yes }, { nomme: yes, social: yes, dit: t(yes ? "commune.bienvenue" : "commune.refusee") }).then((r) => { if (r.ok && yes) ouvrir(); return r; });
  return (
    <View style={styles.section} testID="cordee-bloc">
      {code && c ? <Txt accessibilityRole="alert" testID="cordee-deja">{t("commune.refus.CREW_ALREADY")}</Txt> : null}
      {c ? null : <Txt as="section">{t("commune.nom")}</Txt>}
      {invitations.map((i, n) => (
        <Answer key={i.crew} testID={`cordee-invite-${i.crew}`} first={n === 0 && !c} busy={!!busy} item={{
          id: i.crew, face: <Visage p={i.from} />, title: t("commune.invite", { nom: prenom(i.from), cordee: i.name }), detail: personnes(i.count),
          yes: { label: t("commune.rejoindre"), name: `${t("commune.rejoindre")}, ${i.name}`, onPress: () => repondre(i.crew, true), testID: `cordee-oui-${i.crew}` },
          no: { label: t("community.friends.refuse"), name: `${t("community.friends.refuse")}, ${i.name}`, onPress: () => repondre(i.crew, false), testID: `cordee-non-${i.crew}` },
        }} />
      ))}
      {c ? (
        <Carte source={imageCordee(c, bati)} onPress={ouvrir} dit={[c.name, personnes(c.count), o ? `${nomOuvrage(o.work)}, ${sur(o)}` : ""].filter(Boolean).join(", ")} testID="cordee-ouvrir">
          <View style={styles.tete}><Txt as="section" style={styles.grandit}>{c.name}</Txt><Txt as="secondary">{personnes(c.count)}</Txt></View>
          {o ? (
            <>
              <View style={styles.tete}><Txt style={styles.grandit}>{nomOuvrage(o.work)}</Txt><Txt as="row">{sur(o)}</Txt></View>
              <Progress value={o.stones} max={o.goal} label={t("commune.barre")} tone="space" />
            </>
          ) : <Txt>{c.big ? t("commune.discussion") : t(c.count < 2 ? "commune.ligne.seul" : "commune.ligne.choisir")}</Txt>}
        </Carte>
      ) : (
        <>
          {invitations.length ? null : <><Vue source={image("salle", 3)} /><Txt>{t("commune.sansPhrase")}</Txt></>}
          {duo?.id ? <Button kind={invitations.length ? "secondary" : "primary"} label={t("commune.duo", { nom: prenom(duo) })} onPress={() => setForme({ mode: "former", avec: duo.id! })} testID="cordee-duo" /> : null}
          <Button kind={invitations.length || duo ? "secondary" : "primary"} label={t("commune.former")} onPress={() => setForme({ mode: "former" })} testID="cordee-former" />
          <Button kind="text" label={t("commune.code")} onPress={() => setForme({ mode: "code" })} testID="cordee-code-ouvrir" />
        </>
      )}
      <FormeCordee owner={owner} forme={forme} onClose={() => { setForme(null); if (code) onCode(); }} onFaite={(seul) => (seul ? setInviter(true) : ouvrir())} />
      <InviterCordee owner={owner} cordee={c} visible={inviter} onClose={() => { setInviter(false); ouvrir(); }} />
    </View>
  );
}

/* ---------- La page du groupe ---------- */
function Tuile({ m, onPress }: { m: Membre; onPress?: () => void }) {
  const space = useSpace(), seule = useWindowDimensions().fontScale > LARGE, n = m.days?.filter(Boolean).length ?? 0;
  // Une personne en pause se lit « au refuge » : ni point vide, ni jour manquant.
  const dit = m.days ? t("common.days", { count: n }) : m.resting ? t("commune.auRefuge") : "";
  const dedans = (
    <>
      <Txt as="row" numberOfLines={1}>{nomDe(m)}</Txt>
      {m.days ? <View style={styles.points}>{m.days.map((x, i) => <View key={i} style={[styles.point, { backgroundColor: x ? (m.me ? space.accent : colors.tx) : colors.bg4 }]} />)}</View> : null}
      <Txt as="secondary">{dit}</Txt>
    </>
  );
  const boite = [styles.tuile, seule && styles.pleine, m.me && { borderColor: space.line }], label = [nomDe(m), dit].filter(Boolean).join(", ");
  return onPress ? <Tap onPress={onPress} accessibilityLabel={label} style={boite} testID={`cordee-membre-${m.id}`}>{dedans}</Tap> : <View accessible accessibilityLabel={label} style={boite} testID={m.me ? "cordee-moi" : undefined}>{dedans}</View>;
}

export function CordeePage({ owner, lue, navigation }: { owner: string; lue: Lue; navigation: NativeStackNavigationProp<RootParams, "Team"> }) {
  const { geste } = useGeste(owner), { cordee: c, ouvrage: o, bati } = lue, { open: lisible } = useConversation(), routes = useAnciennesRoutes(owner);
  const [feuille, setFeuille] = useState<"aider" | "inviter" | "reglages" | "chronique" | null>(null), [membre, setMembre] = useState<Membre | null>(null), [choisi, setChoisi] = useState<OuvrageId | null>(null);
  const [proposer, setProposer] = useState<Proposer>(null), [personne, setPersonne] = useState<Person | null>(null), cairn = useRangCairn(owner, navigation as unknown as Nav);
  const fermer = () => setFeuille(null), clubs = () => navigation.navigate("Tabs", { screen: "Community", params: { vue: "clubs" } });
  const nom = c?.name || t("commune.nom"), dedans = !!c;
  useLayoutEffect(() => {
    navigation.setOptions({ title: nom, headerRight: () => (dedans ? <SpaceProvider space="cercle"><IconButton icon="settings" label={t("commune.reglages")} onPress={() => setFeuille("reglages")} testID="cordee-reglages-ouvrir" /></SpaceProvider> : null) });
  }, [navigation, nom, dedans]);
  if (!c) {
    return (
      <Screen padded={false} space="cercle"><View style={styles.page}>
        {lue.lue ? <Empty sentence={t("commune.sansPhrase")} action={t("community.views.clubs")} onAction={clubs} /> : lue.panne ? <Failed text={t("commune.erreur")} onRetry={() => { void lue.relire(); }} /> : <Skeleton rows={5} />}
      </View></Screen>
    );
  }
  const pause = maPause(c), dernier = lisible ? c.messages[c.messages.length - 1] : undefined, chronique = bati.length > 0 || routes.length > 0, peut = !c.big && c.count < Commune.REGLES.membresMax;
  return (
    <SpaceProvider space="cercle">
      <Screen padded={false} space="cercle" onRefresh={() => { void lue.relire(); }} testID="cordee-page">
        {o || bati[0] ? <Vue source={imageCordee(c, bati)} large /> : null}
        <View style={styles.page}>
          <Txt>{t("commune.depuis", { personnes: personnes(c.count), mois: mois(c.since) })}</Txt>
          <Travail c={c} onChoisir={setChoisi} onInviter={() => setFeuille("inviter")} />
          {pause ? <MaPause jusquau={pause} geste={geste} /> : null}
          {c.big ? null : <View style={styles.membres} accessibilityLabel={t("commune.semaine")}>{c.members.map((m, i) => <Tuile key={m.id ?? i} m={m} onPress={m.me || !m.id ? undefined : () => setMembre(m)} />)}</View>}
          {o || (peut && c.count > 1) ? (
            <View style={styles.boutons}>
              {o ? <Button kind="secondary" label={t("commune.role.titre")} onPress={() => setFeuille("aider")} testID="cordee-aider" /> : null}
              {peut && c.count > 1 ? <Button kind="secondary" label={t("community.friends.invite")} onPress={() => setFeuille("inviter")} testID="cordee-inviter-ouvrir" /> : null}
            </View>
          ) : null}
          <ProchaineSortie owner={owner} navigation={navigation as unknown as Nav} proposer cordee={c} />
          <View>
            {cairn?.el(false)}
            <ListRow visual={dernier ? <Visage p={dernier.who} /> : <Mark icon="send" />} title={dernier ? nomDe(dernier.who) : t("commune.discussion")} detail={dernier ? dernier.text.replace(/\s+/g, " ").slice(0, 90) : lisible ? t("community.team.noMessage") : undefined}
              onPress={() => navigation.navigate("CrewTalk")} last={!chronique} testID="cordee-discussion" />
            {chronique ? <ListRow visual={<Mark icon="trophy" />} title={t("commune.chronique.titre")} detail={bati.length ? t("commune.chronique.batis", { count: bati.length }) : undefined} onPress={() => setFeuille("chronique")} last testID="cordee-chronique" /> : null}
          </View>
        </View>
      </Screen>
      <AiderSheet owner={owner} ouvrage={o} jusquau={pause} visible={feuille === "aider" && !!o} onClose={fermer} />
      <InviterCordee owner={owner} cordee={c} visible={feuille === "inviter"} onClose={fermer} />
      <ReglagesCordee owner={owner} cordee={c} visible={feuille === "reglages"} onClose={fermer} onQuittee={clubs} />
      <ChroniqueSheet owner={owner} bati={bati} visible={feuille === "chronique"} onClose={fermer} onRoute={(id) => navigation.navigate("Cordee", { id })} />
      <CommencerSheet owner={owner} cordee={c} ouvrage={choisi} onClose={() => setChoisi(null)} />
      <MembreSheet owner={owner} cordee={c} membre={membre} onClose={() => setMembre(null)} onProposer={(m) => setProposer({ id: m.id!, name: nomDe(m) })} onPage={(m) => setPersonne({ id: m.id!, name: nomDe(m) })} />
      <ProposerSheet owner={owner} qui={proposer} onClose={() => setProposer(null)} />
      <PersonSheet person={personne} onClose={() => setPersonne(null)} />
    </SpaceProvider>
  );
}

/** L'ouvrage en cours ; sinon ce qu'il faut pour en commencer un. */
function Travail({ c, onChoisir, onInviter }: { c: Cordee; onChoisir: (id: OuvrageId) => void; onInviter: () => void }) {
  const o = c.work;
  if (o) return (
    <View style={styles.section} testID={`ouvrage-${o.work}`}>
      <View><Txt as="section">{nomOuvrage(o.work)}</Txt><Txt as="section">{sur(o)}</Txt></View>
      <Progress value={o.stones} max={o.goal} label={t("commune.barre")} tone="space" />
      <Txt as="secondary">{[t("commune.regles.pierre"), rythme(o)].filter(Boolean).join(" ")}</Txt>
      {o.inscription ? <Txt testID="ouvrage-inscription">{t("commune.cite", { texte: o.inscription })}</Txt> : null}
    </View>
  );
  if (c.big) return <Txt testID="cordee-grande">{t("commune.refus.CREW_TOO_BIG")}</Txt>;
  if (c.count < 2) return (
    <View style={styles.section} testID="cordee-seul">
      <Txt as="section">{t("commune.ligne.seul")}</Txt>
      <Txt>{t("commune.seulPhrase")}</Txt>
      <Button label={t("community.friends.invite")} onPress={onInviter} testID="cordee-inviter-ouvrir" />
    </View>
  );
  return (
    <View style={styles.section} testID="ouvrage-choisir">
      <Txt as="section">{t("commune.choisirTitre")}</Txt>
      <Txt>{t("commune.regles.pierre")}</Txt>
      {Commune.OUVRAGES.map((x) => (
        <Carte key={x.id} source={image(x.id, 3)} onPress={() => onChoisir(x.id)} dit={`${nomOuvrage(x.id)}, ${t("commune.duree", { count: x.semaines })}`} testID={`choisir-${x.id}`}>
          <View style={styles.tete}><Txt as="row" style={styles.grandit}>{nomOuvrage(x.id)}</Txt><Txt as="secondary">{t("commune.duree", { count: x.semaines })}</Txt></View>
        </Carte>
      ))}
    </View>
  );
}

/* ---------- En haut du Fil : une ligne pour l'ouvrage ---------- */
export function LigneOuvrage({ lue, navigation, onClubs, onInviter }: { lue: Lue; navigation: Nav; onClubs: () => void; onInviter: () => void }) {
  if (!lue.lue) return null;
  const { cordee: c, ouvrage: o, invitations: [i], bati } = lue, page = () => navigation.navigate("Team");
  const rang = (titre: string, detail: string, source: ReturnType<typeof image>, onPress: () => void) => <ListRow visual={<Vignette source={source} />} visualWidth={56} title={titre} detail={detail} onPress={onPress} last testID="ouvrage-ligne" />;
  if (c && o) return rang(nomOuvrage(o.work), `${sur(o)}, ${c.name}`, imageCordee(c, bati), page);
  if (c) return rang(c.big ? c.name : t(c.count < 2 ? "commune.ligne.seul" : "commune.ligne.choisir"), c.big ? personnes(c.count) : c.name, image("salle", 0), page);
  if (i) return rang(t("commune.invite", { nom: prenom(i.from), cordee: i.name }), personnes(i.count), image("salle", 0), onClubs);
  return rang(t("commune.ligne.sans"), t("commune.ligne.lien"), image("salle", 3), onInviter);
}

const styles = feuille(() => ({
  section: { gap: 12 },
  page: { paddingHorizontal: layout.margin, paddingTop: 16, gap: 24 },
  tete: { flexDirection: "row", flexWrap: "wrap", alignItems: "baseline", columnGap: 12 },
  grandit: { flexGrow: 1, flexShrink: 1, flexBasis: 0 },
  membres: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  // Deux par rangée ; une seule quand le texte est grand.
  tuile: { flexGrow: 1, flexBasis: "46%", minHeight: 88, borderRadius: radius.r3, borderWidth: 1, borderColor: colors.bg2, backgroundColor: colors.bg2, padding: 12, gap: 6, justifyContent: "center" },
  pleine: { flexBasis: "100%" },
  points: { flexDirection: "row", gap: 6 },
  point: { width: 10, height: 10, borderRadius: 5 },
  boutons: { gap: 8 },
}));
