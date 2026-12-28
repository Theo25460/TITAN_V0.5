/* The friends: what waits for my answer first, then the active days of the week or the ranking of those who agreed, then looking for
   somebody. A friendship always takes both agreements; what a friend did not choose to show is not mentioned, not even as empty. */
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useEffect, useLayoutEffect, useMemo, useState } from "react";
import { Linking, Platform, Switch, View } from "react-native";
import { ChoisirNom, useNomAvant } from "../../components/ChoisirNom";
import { PlayerSafetyButton } from "../../components/PlayerSafety";
import { Tap } from "../../components/Pressable";
import { Screen } from "../../components/Screen";
import { ErrorState } from "../../components/States";
import { Format, Progress, Training } from "../../core";
import * as api from "../../data/api";
import { useOwner } from "../../data/auth";
import { COMMUNE_FLAG, useSansCompte } from "../../data/commune";
import { useServerFlag } from "../../data/flags";
import { useLogs, useSocial } from "../../data/hooks";
import { t, useLocale } from "../../i18n";
import { avisPossibles } from "../../lib/avis";
import { readAutoShare, writeAutoShare } from "../../lib/community";
import { parseInvite } from "../../lib/invite";
import { COMMUNITY_RULES_URL } from "../../lib/webHub";
import type { RootParams } from "../../navigation/types";
import { SpaceProvider } from "../../theme/space";
import { feuille } from "../../theme/mode";
import { colors, layout } from "../../theme/tokens";
import { Button, IconButton } from "../../ui/Button";
import { AmisAVenir } from "../../components/AVenir";
import { Segmented } from "../../ui/Controls";
import { sheetsClosed } from "../../ui/modalTurn";
import { useMessage } from "../../ui/Message";
import { ListRow } from "../../ui/Rows";
import { LocalSheet } from "../../ui/Sheet";
import { Skeleton } from "../../ui/Skeleton";
import { Txt } from "../../ui/Txt";
import { type ALancer, LancerSheet } from "../commune/Defis";
import { ADeux } from "../commune/pieces";
import { AvisSheet, ProfilSheet, RegulariteCommune } from "../commune/Profil";
import { BlockedSheet, InvitationCard } from "./FriendLinks";
import { InviteSheet, SearchSheet } from "./InviteSheet";
import { NewChallengeSheet } from "./NewChallengeSheet";
import { Answer, Face, Steps, useMyFace } from "./parts";
import { PersonSheet, type Person } from "./PersonSheet";
import { Ranking } from "./Ranking";
import { useAct } from "./useAct";

const AUCUN: api.Friend[] = [];
const shared = (v: number | null | undefined): v is number => v !== null && v !== undefined;
/** Those who show their week first, the most active on top; the others after, by name. */
const inOrder = (friends: readonly api.Friend[]) => [...friends].sort((a, b) => (shared(b.week_days) ? b.week_days : -1) - (shared(a.week_days) ? a.week_days : -1) || a.name.localeCompare(b.name));

/** The days of this week when I moved. */
function useMyDays() {
  const logs = useLogs();
  return useMemo(() => Progress.activeDays(Progress.activeLogs(logs.active).filter((l) => Training.at(l) >= Format.weekStart())).size, [logs.active]);
}

function WeekRow({ id, who, name, days, mine = false, last, onPress }: { id?: string | null; who: string; name: string; days: number | null; mine?: boolean; last: boolean; onPress?: () => void }) {
  const said = days === null ? "" : days > 0 ? t("common.days", { count: days }) : t("community.friends.rest");
  const body = (
    <>
      <Face id={id} who={who} name={name} />
      <View style={styles.main}>
        <Txt as="row">{name}</Txt>
        {days === null ? null : <View style={styles.week} accessibilityElementsHidden importantForAccessibility="no-hide-descendants"><Steps value={Math.min(7, days)} max={7} label={name} tone={mine ? "space" : "other"} height={8} /></View>}
      </View>
      {said ? <Txt as="label">{said}</Txt> : null}
    </>
  );
  const box = [styles.row, !last && styles.line], label = [name, said].filter(Boolean).join(", ");
  return onPress ? <Tap onPress={onPress} accessibilityLabel={label} style={box}>{body}</Tap> : <View accessible accessibilityLabel={label} style={box} testID="week-me">{body}</View>;
}

function Week({ owner, friends, shown, onPerson, onAll }: { owner: string; friends: api.Friend[]; shown: number; onPerson: (p: Person) => void; onAll: () => void }) {
  const face = useMyFace(owner), mine = useMyDays();
  const list = inOrder(friends).slice(0, shown);
  const at = list.filter((f) => shared(f.week_days) && f.week_days > mine).length;
  const row = (f: api.Friend, last: boolean) => <WeekRow key={f.id} id={f.avatar} who={f.id} name={f.name} days={f.week_days ?? null} last={last} onPress={() => onPerson(f)} />;
  return (
    <View>
      {list.slice(0, at).map((f) => row(f, false))}
      <WeekRow id={face} who={owner} name={t("community.common.you")} days={mine} mine last={at === list.length} />
      {list.slice(at).map((f, i) => row(f, at + i === list.length - 1))}
      {friends.length > shown ? <Button kind="text" label={t("community.friends.all", { count: friends.length })} onPress={onAll} testID="friends-all" /> : null}
    </View>
  );
}

/** Sharing every session by itself: off until chosen, kept on this phone, for this account. */
function AutoShare({ owner }: { owner: string }) {
  const say = useMessage();
  const [on, setOn] = useState<boolean | null>(null);
  const [saving, setSaving] = useState(false);
  const nommer = useNomAvant(owner);
  useEffect(() => {
    let live = true;
    readAutoShare(owner).then((v) => { if (live) setOn(v); }).catch(() => { if (live) say({ text: t("community.autoShare.unavailable") }); });
    return () => { live = false; };
  }, [owner, say]);
  async function change(value: boolean) {
    // What will leave by itself carries my name: the question comes with the choice, never after a session.
    if (value && !(await nommer())) return;
    setSaving(true);
    try {
      await writeAutoShare(owner, value);
      setOn(value);
    } catch {
      say({ text: t("community.autoShare.notSaved") });
    } finally {
      setSaving(false);
    }
  }
  return <ListRow testID="auto-share" title={t("community.autoShare.label")} detail={t("community.autoShare.hint")}
    control={<Switch accessibilityLabel={t("community.autoShare.label")} value={on === true} disabled={saving || on === null} onValueChange={change} testID="auto-share-toggle" />} />;
}

type SheetName = "invite" | "search" | "options" | "all" | "blocked" | "profil" | "avis" | null;
/** The time a native sheet takes to leave on iPhone: a second one asked meanwhile does not appear. */
const PREVIEW_OUT_MS = 600;

export function FriendsScreen({ route, navigation }: NativeStackScreenProps<RootParams, "Friends">) {
  useLocale();
  const owner = useOwner();
  const q = useSocial();
  const s = q.data;
  // La régularité prend la place du classement quand la Cordée est ouverte (N8) : cinq jours par semaine au plus, entre volontaires.
  const commune = useServerFlag(COMMUNE_FLAG), rankingOn = useServerFlag("screens.ranking") || commune;
  const { act, busy } = useAct(owner);
  const given = parseInvite(route.params);
  const [invitation, setInvitation] = useState<string | null>(given.invitation);
  const [code, setCode] = useState<string | undefined>(given.friend ?? undefined);
  const [sheet, setSheet] = useState<SheetName>(given.friend ? "invite" : null);
  const [person, setPerson] = useState<Person | null>(null);
  const [against, setAgainst] = useState<string | null>(null);
  const [board, setBoard] = useState<"week" | "ranking">("week");

  // What a link asked is read once, then taken off the address: the same link works again an hour later.
  const invite = route.params?.sheet === "invite";
  useEffect(() => {
    if (given.invitation) setInvitation(given.invitation);
    else if (given.friend) { setCode(given.friend); setSheet("invite"); }
    else if (invite) {
      setCode(undefined);
      if (Platform.OS === "ios") setTimeout(() => setSheet("invite"), PREVIEW_OUT_MS);
      else setSheet("invite");
    } else return;
    navigation.setParams({ ami: undefined, invitation: undefined, sheet: undefined });
  }, [given.invitation, given.friend, invite, navigation]);

  const requests = s?.requests_in ?? [];
  const waiting = requests.length > 0 || !!invitation;
  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <SpaceProvider space="cercle">
          <View style={styles.tools}>
            <Button kind="text" label={t("community.friends.invite")} onPress={() => { setCode(undefined); setSheet("invite"); }} testID="community-invite" />
            <IconButton icon="more" label={t("community.options")} onPress={() => setSheet("options")} testID="friends-options" />
          </View>
        </SpaceProvider>
      ),
    });
  }, [navigation]);

  const close = () => setSheet(null);
  /** One window at a time on iPhone: the next one waits for this one to leave. */
  const then = (next: () => void) => async () => { close(); await sheetsClosed(); next(); };
  const friends = useSansCompte(owner, s?.friends ?? AUCUN), defi = useMemo<ALancer>(() => (against ? { format: "jours", ami: against } : null), [against]);
  return (
    <SpaceProvider space="cercle">
      <Screen padded={false} refreshing={q.isRefetching} onRefresh={() => q.refetch()}>
        <View style={styles.body}>
          {invitation ? <InvitationCard owner={owner} token={invitation} onDone={() => setInvitation(null)} onSee={() => navigation.navigate("Tabs", { screen: "Community", params: { vue: "fil" } })} /> : null}
          {!s ? (q.isError ? <ErrorState title={t("community.error")} error={q.error} onRetry={() => q.refetch()} /> : <Skeleton rows={5} />) : (
            <>
              {requests.map((r, i) => (
                <Answer key={r.id} testID={`request-${r.id}`} first={i === 0 && !invitation} busy={!!busy} item={{
                  id: r.id, face: <Face id={r.avatar} who={r.id} name={r.name} />, title: r.name, detail: t("community.friends.request"),
                  yes: { label: t("community.friends.accept"), name: t("community.friends.acceptA11y", { name: r.name }), onPress: () => act(r.id, () => api.friendRespond(r.id, true), { done: t("community.friends.accepted", { name: r.name }), named: true }), testID: `accept-${r.id}` },
                  no: { label: t("community.friends.refuse"), name: t("community.friends.refuseA11y", { name: r.name }), onPress: () => act(r.id, () => api.friendRespond(r.id, false), { done: t("community.friends.refused") }), testID: `refuse-${r.id}` },
                  control: <PlayerSafetyButton target={{ userId: r.id, name: r.name, where: "friend_request" }} testID={`safety-request-${r.id}`} />,
                }} />
              ))}
              {friends.length ? (
                <>
                  {rankingOn ? <Segmented testID="friends-board" label={t("community.friends.boards")} value={board} onChange={setBoard} options={[{ value: "week", label: t("community.friends.week") }, { value: "ranking", label: t(commune ? "commune.regularite.titre" : "community.friends.ranking") }]} /> : null}
                  {rankingOn && board === "ranking" ? commune ? <RegulariteCommune owner={owner} /> : <Ranking owner={owner} /> : <Week owner={owner} friends={friends} shown={waiting ? 3 : 4} onPerson={setPerson} onAll={() => setSheet("all")} />}
                </>
              ) : (
                <View style={styles.empty}>
                  <Txt>{t("community.shares.invite")}</Txt>
                  <Button kind={waiting ? "secondary" : "primary"} icon="userPlus" label={t("community.friends.inviteSomebody")} onPress={() => { setCode(undefined); setSheet("invite"); }} testID="invite-somebody" />
                  {commune ? <ADeux /> : <AmisAVenir moi={owner} />}
                </View>
              )}
              <View style={styles.after}>
                <Button kind="secondary" icon="search" label={t("community.friends.search")} onPress={() => setSheet("search")} testID="friends-search" />
                <Button kind="text" label={t("community.friends.see")} onPress={() => navigation.navigate("Privacy")} testID="friends-privacy" />
              </View>
            </>
          )}
        </View>
      </Screen>
      <InviteSheet visible={sheet === "invite"} code={code} onClose={close} />
      <SearchSheet visible={sheet === "search"} onClose={close} />
      <LocalSheet visible={sheet === "all"} tall onClose={close} title={t("community.friends.yours")}>
        <View>{inOrder(friends).map((f, i) => <WeekRow key={f.id} id={f.avatar} who={f.id} name={f.name} days={f.week_days ?? null} last={i === friends.length - 1} onPress={then(() => setPerson(f))} />)}</View>
      </LocalSheet>
      <LocalSheet visible={sheet === "options"} onClose={close} title={t("community.options")}>
        <View>
          {commune ? <ListRow title={t("commune.profil.titre")} onPress={then(() => setSheet("profil"))} testID="profil-ouvrir" /> : null}
          {commune && avisPossibles() ? <ListRow title={t("commune.avis.titre")} onPress={then(() => setSheet("avis"))} testID="avis-ouvrir" /> : null}
          <AutoShare key={owner} owner={owner} />
          <ChoisirNom />
          <Txt as="secondary" style={styles.said}>{t("community.shares.who")}</Txt>
          <ListRow title={t("community.friends.see")} onPress={then(() => navigation.navigate("Privacy"))} />
          <ListRow title={t("community.blocked.title")} onPress={then(() => setSheet("blocked"))} testID="blocked-open" />
          <ListRow title={t("community.friends.rules")} last onPress={() => { Linking.openURL(COMMUNITY_RULES_URL).catch(() => {}); }} testID="community-rules" />
        </View>
      </LocalSheet>
      <BlockedSheet owner={owner} visible={sheet === "blocked"} onClose={close} />
      <PersonSheet person={person} onClose={() => setPerson(null)} onChallenge={setAgainst} />
      {commune ? (
        <>
          <LancerSheet owner={owner} quoi={defi} onClose={() => setAgainst(null)} />
          <ProfilSheet owner={owner} visible={sheet === "profil"} onClose={close} />
          <AvisSheet owner={owner} visible={sheet === "avis"} onClose={close} />
        </>
      ) : <NewChallengeSheet kind={against ? "face" : null} friend={against ?? undefined} onClose={() => setAgainst(null)} />}
    </SpaceProvider>
  );
}

const styles = feuille(() => ({
  body: { paddingHorizontal: layout.margin, paddingTop: 8, gap: 12 },
  tools: { flexDirection: "row", alignItems: "center" },
  row: { flexDirection: "row", alignItems: "center", gap: 14, minHeight: layout.row, paddingVertical: 10 },
  line: { borderBottomWidth: 1, borderBottomColor: colors.line2 },
  main: { flex: 1, gap: 6 },
  week: { maxWidth: 168 },
  empty: { gap: 16 },
  said: { paddingVertical: 12 },
  after: { gap: 4, marginTop: 12 },
}));
