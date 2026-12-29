/* Communauté: Fil, Défis, Clubs, as on the website (/social?vue=…); the friends have their page, behind the icon of the title. A view that
   has been opened stays mounted, hidden: its place and its choices are still there when it comes back, and what it reads is read only
   when it opens. What a link asked is applied once, then taken off the route, so that the same link works again an hour later. */
import { useEffect, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import { Screen } from "../../components/Screen";
import { ErrorState } from "../../components/States";
import type * as api from "../../data/api";
import { useOwner } from "../../data/auth";
import { useCordeeCommune } from "../../data/commune";
import { useServerFlag } from "../../data/flags";
import { useSocial } from "../../data/hooks";
import { t, useLocale } from "../../i18n";
import { parseInvite } from "../../lib/invite";
import type { CommunityParams } from "../../navigation/types";
import { SpaceProvider } from "../../theme/space";
import { layout } from "../../theme/tokens";
import { Segmented } from "../../ui/Controls";
import { Skeleton } from "../../ui/Skeleton";
import { type ALancer, LancerSheet } from "../commune/Defis";
import { FilCommun } from "../commune/Fil";
import { Challenges } from "./Challenges";
import { Clubs } from "./Clubs";
import { rdvCode, useAgendaInvite } from "./ClubTogether";
import { useDigestVisit } from "./CircleDigestCard";
import { Feed } from "./Feed";
import { InviteSheet } from "./InviteSheet";
import { NewChallengeSheet, type ChallengeKind } from "./NewChallengeSheet";
import { PersonSheet, type Person } from "./PersonSheet";
import { useShared } from "./reads";
import { sharedOnes, TogetherSheet, type Expedition } from "./TogetherSheet";

type Place = "fil" | "defis" | "clubs";
const PLACES: readonly Place[] = ["fil", "defis", "clubs"];
const isPlace = (v: unknown): v is Place => PLACES.includes(v as Place);
type Nav = { navigate: (name: string, params?: object) => void; setParams?: (params: CommunityParams) => void };
const NOWHERE: Nav = { navigate: () => {} };
const DONE: CommunityParams = { ami: undefined, guilde: undefined, invitation: undefined, defi: undefined, rdv: undefined, sheet: undefined, vue: undefined, id: undefined, epreuve: undefined };
/** Only what this screen knows: a link may carry anything else (« ?utm_source=… »), which is never ours to apply nor to clear. */
const asks = (p: CommunityParams) => (Object.keys(DONE) as (keyof CommunityParams)[]).some((k) => p[k]);

export function CommunityScreen({ route, navigation = NOWHERE }: { route?: { key?: string; params?: CommunityParams }; navigation?: Nav } = {}) {
  useLocale();
  const owner = useOwner();
  useDigestVisit(owner, navigation, route);
  // Another account is another screen: its sheets, its choices and its late answers never meet the previous one's.
  return <SpaceProvider space="cercle"><Views key={owner} owner={owner} params={route?.params} navigation={navigation} /></SpaceProvider>;
}

function Views({ owner, params, navigation }: { owner: string; params?: CommunityParams; navigation: Nav }) {
  const q = useSocial();
  const s = q.data;
  const [view, setView] = useState<Place>(() => (isPlace(params?.vue) ? params.vue : "fil"));
  const opened = useRef(new Set<Place>());
  const [challenge, setChallenge] = useState<string | null>(null);
  const [team, setTeam] = useState<string | null>(null);
  const [meeting, setMeeting] = useState<string | null>(null);
  const [invite, setInvite] = useState(false);
  const [person, setPerson] = useState<Person | null>(null);
  const [kind, setKind] = useState<ChallengeKind | null>(null);
  const [against, setAgainst] = useState<string | undefined>();
  const [together, setTogether] = useState<boolean | null>(null);
  const clubsOn = useServerFlag("screens.clubs"), agendaOn = useServerFlag("screens.club_agenda");
  const rdv = useAgendaInvite(owner, meeting);
  // La Cordée (N8) : le Fil par pages et ses trois gestes, les trois formats de défi. Fermée, rien ne change.
  const commune = useCordeeCommune(owner), [lancer, setLancer] = useState<ALancer>(null), [epreuve, setEpreuve] = useState<string | null>(null);

  useEffect(() => {
    if (!params || !asks(params)) return;
    const given = parseInvite(params), code = rdvCode(params.rdv), { vue, id } = params;
    if (params.epreuve && vue === "defis") setEpreuve(params.epreuve);
    if (given.challenge) { setView("defis"); setChallenge(given.challenge); }
    else if (given.invitation || given.friend || params.sheet === "invite" || vue === "amis") navigation.navigate("Friends", { ami: given.friend ?? undefined, invitation: given.invitation ?? undefined, sheet: params.sheet });
    else if (given.guild) { setView("clubs"); setTeam(given.guild); }
    else if (code) setMeeting(code);
    else if (vue === "equipe") { setView("clubs"); navigation.navigate("Team"); }
    else if (vue === "club") { setView("clubs"); if (id) navigation.navigate("Club", { id }); }
    else if (vue === "cordee") { setView("defis"); if (id) navigation.navigate("Cordee", { id }); }
    else if (vue === "cairn") { setView("defis"); navigation.navigate("Cairn"); }
    else if (vue === "sortie") { setView("clubs"); if (id) navigation.navigate("Outing", { id }); }
    else if (isPlace(vue)) setView(vue);
    navigation.setParams?.(DONE);
  }, [params, navigation]);
  // The link of a meeting opens the page of its club, only while clubs and their agenda are open; what it cannot open is said in Clubs.
  useEffect(() => { if (meeting && clubsOn && agendaOn) setView("clubs"); }, [meeting, clubsOn, agendaOn]);
  useEffect(() => {
    if (!meeting || !rdv.club) return;
    navigation.navigate("Club", { id: rdv.club, rdv: meeting });
    setMeeting(null);
  }, [meeting, rdv.club, navigation]);

  // « Laisser en défi », depuis l'Atlas : la feuille s'ouvre une fois, quand on sait qu'il y a quelqu'un à qui l'envoyer.
  const seul = s ? !s.friends.length : null;
  useEffect(() => {
    if (!epreuve || !commune.ouverte || seul === null) return;
    setEpreuve(null);
    if (seul) setInvite(true); else setLancer({ format: "epreuve", epreuve });
  }, [epreuve, commune.ouverte, seul]);

  opened.current.add(view);
  const refresh = () => q.refetch();
  const show = (p: Place, social: api.SocialOverview) => {
    const shared = { owner, social, refreshing: q.isRefetching, onRefresh: refresh, navigation };
    if (p === "fil" && commune.ouverte) return <FilCommun {...shared} lue={commune} onPerson={setPerson} onInvite={() => setInvite(true)} onClubs={() => setView("clubs")} />;
    if (p === "fil") return <Feed {...shared} onPerson={setPerson} onInvite={() => setInvite(true)} onByLink={() => { setAgainst(undefined); setKind("lien"); }} onTogether={() => setTogether(true)} />;
    if (p === "defis") return <Challenges {...shared} token={challenge} onToken={() => setChallenge(null)} onPerson={setPerson} onInvite={() => setInvite(true)} onTogether={() => setTogether(true)} />;
    return <Clubs {...shared} code={team} onCode={() => setTeam(null)} notice={rdv.notice} />;
  };
  return (
    <>
      <View style={styles.views}>
        <Segmented<Place> tabs testID="community-view" label={t("community.views.label")} value={view} onChange={setView} options={PLACES.map((p) => ({ value: p, label: t(`community.views.${p}`) }))} />
      </View>
      {s ? PLACES.filter((p) => opened.current.has(p)).map((p) => {
        const on = p === view;
        return <View key={p} style={on ? styles.shown : styles.hidden} accessibilityElementsHidden={!on} importantForAccessibility={on ? "auto" : "no-hide-descendants"}>{show(p, s)}</View>;
      }) : (
        <Screen tab padded={false} refreshing={q.isRefetching} onRefresh={refresh}><View style={styles.wait}>
          {q.isError ? <ErrorState title={t("community.error")} error={q.error} onRetry={refresh} /> : <Skeleton rows={5} />}
        </View></Screen>
      )}
      <InviteSheet visible={invite} onClose={() => setInvite(false)} />
      <PersonSheet person={person} onClose={() => setPerson(null)} onChallenge={(id) => { if (commune.ouverte) setLancer({ format: "jours", ami: id }); else { setAgainst(id); setKind("face"); } }} />
      {commune.ouverte ? <LancerSheet owner={owner} quoi={lancer} onClose={() => setLancer(null)} /> : <NewChallengeSheet kind={kind} friend={against} onClose={() => setKind(null)} onInvite={() => setInvite(true)} onKind={setKind} />}
      {s && together !== null ? <Together owner={owner} expedition={s.expedition as Expedition} seule={commune.ouverte} visible={together} onClose={() => setTogether(false)} /> : null}
    </>
  );
}

/** The quest and the goal of everybody are read when their sheet, or Défis, opens; never with the screen. */
function Together({ owner, expedition, seule, visible, onClose }: { owner: string; expedition: Expedition; /** La Cordée ouverte (N8) : il ne reste que l'expédition déjà rejointe, jusqu'à sa fin. */ seule: boolean; visible: boolean; onClose: () => void }) {
  const shared = useShared(owner);
  if (seule) return <TogetherSheet owner={owner} all={sharedOnes(null, null, expedition).filter((k) => k.joined && k.open)} failed={false} onRetry={() => {}} visible={visible} onClose={onClose} />;
  return <TogetherSheet owner={owner} all={sharedOnes(shared.quest, shared.goal, expedition)} failed={shared.failed} onRetry={() => { void shared.refetch(); }} visible={visible} onClose={onClose} />;
}

// i18n-dynamic: "community.views." (the three views)
const styles = StyleSheet.create({
  views: { paddingHorizontal: layout.margin, paddingBottom: 12, width: "100%", maxWidth: 720, alignSelf: "center" },
  wait: { paddingHorizontal: layout.margin, paddingTop: 8 },
  shown: { flex: 1 },
  hidden: { display: "none" },
});
