import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Linking, Platform, Share, StyleSheet, Switch, View } from "react-native";
import { Alert, ask } from "../../components/Dialog";
import { Avatar } from "../../components/Avatar";
import { GuildChat } from "../../components/GuildChat";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { Chip } from "../../components/Chip";
import { Field } from "../../components/Field";
import { Icon } from "../../components/Icon";
import { ProgressBar } from "../../components/Progress";
import { PlayerSafetyButton, usePlayerSafety } from "../../components/PlayerSafety";
import { Tap } from "../../components/Pressable";
import { Screen } from "../../components/Screen";
import { Section } from "../../components/Section";
import { Segmented } from "../../components/Segmented";
import { Sheet } from "../../components/Sheet";
import { EmptyState, ErrorState, LoadingCards } from "../../components/States";
import { T } from "../../components/Text";
import { useToast } from "../../components/Toast";
import { Format, Sports } from "../../core";
import { formatDate, t, useLocale } from "../../i18n";
import * as api from "../../data/api";
import { useOwner } from "../../data/auth";
import { keys, useSavePrefs, useSocial } from "../../data/hooks";
import { challengeInviteMessage, friendInviteMessage, guildInviteMessage, parseInvite } from "../../lib/invite";
import type { CommunityParams } from "../../navigation/types";
import { errorMessage } from "../../lib/errors";
import { useOnline } from "../../lib/network";
import { colors, space, TOUCH } from "../../theme/tokens";
import { DuoCard, duoKey } from "./DuoCard";
import { BlockedAccounts, FriendLinkCard, InvitationCard } from "./FriendLinks";
import { ChallengeLinkCard } from "./ChallengeLinkCard";
import { CordeePanel } from "./CordeePanel";
import { CircleDigestCard } from "./CircleDigestCard";
import { useServerFlag } from "../../data/flags";
import { ClubsPanel, RankingPanel, rdvCode } from "../../components/CommunityPanels";
import { CHALLENGE_TEMPLATES, readAutoShare, writeAutoShare } from "../../lib/community";
import { COMMUNITY_RULES_URL } from "../../lib/webHub";

type Tab = "friends" | "moments" | "challenges" | "guild";
/* i18n-dynamic: "community.metric." (one label per challenge metric id) */
const metricLabel = (metric: api.Challenge["metric"]) => t(`community.metric.${metric}`);

type Expedition = { id: string; title: string; story: string; guardian: string; starts_at: string; ends_at: string; status: "upcoming" | "active" | "ended"; collective_goal: number; collective_minutes: number; participants: number; daily_cap: number; personal_days: number; personal_minutes: number; reward_title: string; me: { joined: boolean; minutes?: number; days?: number; personal_done?: boolean } } | null;

/** The time a native sheet takes to leave on iPhone. */
const PREVIEW_OUT_MS = 600;

/** Community stays secondary: friends by consent, moments, friendly challenges without stakes, effort-based guild. */
export function CommunityScreen({ route, navigation }: { route?: { params?: CommunityParams }; navigation?: { setParams?: (params: CommunityParams) => void } } = {}) {
  useLocale();
  const owner = useOwner();
  const qc = useQueryClient();
  const q = useSocial();
  const toast = useToast();
  const safety = usePlayerSafety();
  const online = useOnline();
  const savePrefs = useSavePrefs();
  const invite = parseInvite(route?.params);
  const [tab, setTab] = useState<Tab>(invite.guild ? "guild" : invite.challenge || route?.params?.view === "challenges" ? "challenges" : "friends");
  const openInvite = route?.params?.sheet === "invite";
  const view = route?.params?.view;
  const [peopleSheet, setPeopleSheet] = useState<"invite" | null>(invite.friend ? "invite" : null);
  const [code, setCode] = useState(invite.friend ?? "");
  const [guildCode, setGuildCode] = useState(invite.guild ?? "");
  const [busy, setBusy] = useState<string | null>(null);
  const [newChallenge, setNewChallenge] = useState(false);
  const [invitation, setInvitation] = useState<string | null>(invite.invitation);
  const [challengeLink, setChallengeLink] = useState<string | null>(invite.challenge);
  const linksOn = useServerFlag("screens.friendlinks");
  // FF-05: an invitation link for one of my challenges is the website's « défis par lien » (duels.js), behind screens.duels.
  const duelsOn = useServerFlag("screens.duels");
  // FF-07: a meeting's invitation link (/social?rdv=CODE) opens the clubs, under Guilde, only while clubs and their agenda are open.
  const rdv = rdvCode(route?.params?.rdv) || null;
  const clubsOn = useServerFlag("screens.clubs");
  const agendaFlag = useServerFlag("screens.club_agenda");
  const agendaOn = clubsOn && agendaFlag;
  useEffect(() => {
    if (rdv && agendaOn) setTab("guild");
  }, [route?.params, rdv, agendaOn]); // the same link opened again is a new request
  const s = q.data;

  /* A link opened while the screen is already shown (AUD-12) fills the matching field and opens its tab. Communauté is a tab, it stays
     mounted: what the link asked is applied, then taken off the route, so the same link works again an hour later. */
  useEffect(() => {
    if (invite.challenge) {
      setTab("challenges");
      setChallengeLink(invite.challenge);
    } else if (invite.invitation) {
      setTab("friends");
      setInvitation(invite.invitation);
    } else if (invite.friend) {
      setTab("friends");
      setCode(invite.friend);
      setPeopleSheet("invite");
    } else if (invite.guild) {
      setTab("guild");
      setGuildCode(invite.guild);
    }
    // « Inviter un ami » from a share preview opens the invitation sheet itself.
    else if (openInvite) {
      setTab("friends");
      // iPhone: the preview is a native sheet that is still leaving, and a second one asked meanwhile does not appear.
      if (Platform.OS === "ios") setTimeout(() => setPeopleSheet("invite"), PREVIEW_OUT_MS);
      else setPeopleSheet("invite");
    } else if (view) setTab(view);
    else return;
    navigation?.setParams?.({ ami: undefined, guilde: undefined, invitation: undefined, defi: undefined, sheet: undefined, view: undefined });
  }, [invite.friend, invite.guild, invite.invitation, invite.challenge, openInvite, view, navigation]);

  /* Sharing a code nobody can use was a silent dead end (AUD-06): the server only finds a "findable" profile. Before sharing,
     an unfindable profile is offered the switch, with what it reveals; refusing cancels the share instead of sending a dead code. */
  async function shareFriendCode(me: api.SocialOverview["me"]) {
    if (!me.findable) {
      const ok = await ask(
        t("community.main.findableTitle"),
        t("community.main.findableText"),
        { confirmLabel: t("community.main.findableConfirm"), cancelLabel: t("common.cancel") },
      );
      if (!ok) return;
      if (!online) return toast({ kind: "warn", title: t("community.common.connectionRequired"), message: t("community.main.findableOffline") });
      const privacy = { publicProfile: false, showStats: false, socialPresence: false, friendRankings: false, ...(qc.getQueryData<{ privacy?: Record<string, boolean> } | null>(keys.profile(owner))?.privacy || {}) };
      try {
        await savePrefs.mutateAsync({ prefs: {}, privacy: { ...privacy, publicProfile: true } });
        await qc.invalidateQueries({ queryKey: keys.social(owner) });
      } catch (e) {
        return toast({ kind: "err", title: t("community.main.settingNotSaved"), message: errorMessage(e) });
      }
    }
    Share.share({ message: friendInviteMessage(me.friend_code) }).catch(() => {});
  }

  async function act(id: string, fn: () => Promise<unknown>, ok?: string) {
    if (!online) return toast({ kind: "warn", title: t("community.common.connectionRequired"), message: t("community.main.actionsOffline") });
    setBusy(id);
    try {
      await fn();
      if (ok) toast({ kind: "ok", title: ok });
      await qc.invalidateQueries({ queryKey: keys.social(owner) });
      if (tab === "friends") await qc.invalidateQueries({ queryKey: duoKey(owner) });
    } catch (e) {
      toast({ kind: "err", title: t("community.common.actionFailed"), message: errorMessage(e) });
    } finally {
      setBusy(null);
    }
  }

  if (q.isLoading && !s) return <Screen tab><LoadingCards /></Screen>;
  if (!s) return <Screen tab><ErrorState error={q.error} onRetry={() => q.refetch()} /></Screen>;
  const exp = s.expedition as Expedition;

  return (
    <>
      <Screen tab refreshing={q.isRefetching} onRefresh={() => Promise.all([q.refetch(), qc.refetchQueries({ queryKey: duoKey(owner), type: "active" })])}>
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: "friends", label: s.requests_in.length ? t("community.main.tabFriendsCount", { n: s.requests_in.length }) : t("community.main.tabFriends") },
            { value: "moments", label: t("community.main.tabMoments") },
            { value: "challenges", label: t("community.main.tabChallenges") },
            { value: "guild", label: t("community.main.tabGuild") },
          ]}
          accessibilityLabel={t("community.main.tabsLabel")}
        />

        {tab === "friends" ? (
          <>
            {invitation ? <InvitationCard owner={owner} token={invitation} online={online} onDone={() => setInvitation(null)} /> : null}
            <CircleDigestCard owner={owner} online={online} />
            <Button label={t("community.main.addFriend")} icon="userPlus" onPress={() => setPeopleSheet("invite")} testID="community-invite" />
            <T variant="small" tone="muted">{t("community.main.momentsPrivacy")}</T>
            {s.requests_in.length ? (
              <Section title={t("community.main.requestsIn")}>
                {s.requests_in.map((r) => (
                  <Card key={r.id} style={[styles.row, styles.wrap]}>
                    <Avatar id={r.avatar} size={40} />
                    <T variant="bodyStrong" style={styles.wrapName}>
                      {r.name}
                    </T>
                    {/* On a narrow phone the three actions go under the name together: declining never leaves the card. */}
                    <View style={styles.actions}>
                      <PlayerSafetyButton target={{ userId: r.id, name: r.name, where: "friend_request" }} testID={`safety-request-${r.id}`} />
                      <Button small label={t("community.main.accept")} loading={busy === `acc-${r.id}`} onPress={() => act(`acc-${r.id}`, () => api.friendRespond(r.id, true), t("community.main.friendAdded"))} />
                      <Tap onPress={() => act(`dec-${r.id}`, () => api.friendRespond(r.id, false))} accessibilityLabel={t("community.main.declineRequest", { name: r.name })} style={styles.iconBtn}>
                        <Icon name="close" size={20} color={colors.tx3} />
                      </Tap>
                    </View>
                  </Card>
                ))}
              </Section>
            ) : null}
            <DuoCard key={owner} owner={owner} online={online} />
            {s.requests_out.length ? (
              <Section title={t("community.main.requestsOut")}>
                {s.requests_out.map((r) => (
                  <Card key={r.id} style={styles.row}>
                    <View style={{ flex: 1 }}>
                      <T variant="bodyStrong">{r.name}</T>
                      <T variant="caption" tone="faint">{r.expires_at ? t("community.main.pendingExpires", { when: Format.relativeDay(r.expires_at) }) : t("community.main.pending")}</T>
                    </View>
                    <Button small kind="ghost" label={t("community.main.cancelRequest")} loading={busy === `cx-${r.id}`} onPress={() => act(`cx-${r.id}`, () => api.friendRemove(r.id), t("community.main.requestCancelled"))} />
                  </Card>
                ))}
              </Section>
            ) : null}
            <Section title={t("community.main.friendsCount", { n: s.friends.length })}>
              {!s.friends.length ? (
                <EmptyState icon="group" title={t("community.main.noFriendsTitle")} text={t("community.main.noFriendsText")} />
              ) : (
                s.friends.map((f) => (
                  <Card key={f.id} style={styles.row}>
                    <Avatar id={f.avatar} size={44} />
                    <View style={{ flex: 1 }}>
                      <T variant="bodyStrong">{f.name}</T>
                      <T variant="caption" tone="faint">
                        {[f.level ? t("community.main.level", { level: f.level }) : null, f.week_days !== null && f.week_days !== undefined ? t("community.main.activeDaysWeek", { count: f.week_days }) : null, f.last_active ? t("community.main.activeWhen", { when: Format.relativeDay(f.last_active) }) : null].filter(Boolean).join(" · ") || t("community.main.privateStats")}
                      </T>
                    </View>
                    <Tap
                      onPress={() =>
                        Alert.alert(f.name, undefined, [
                          { text: t("common.cancel"), style: "cancel" },
                          { text: t("community.main.unfriend"), onPress: () => act(`rm-${f.id}`, () => api.friendRemove(f.id), t("community.main.friendRemoved")) },
                          ...(safety.canReport ? [{ text: t("community.guildChat.report"), onPress: () => safety.report({ userId: f.id, name: f.name, where: "friends" }) }] : []),
                          { text: t("community.main.block"), style: "destructive", onPress: () => act(`bl-${f.id}`, () => api.blockUser(f.id), t("community.main.blockedToast")) },
                        ])
                      }
                      accessibilityLabel={t("community.main.friendOptions", { name: f.name })}
                      style={styles.iconBtn}
                    >
                      <Icon name="more" size={20} color={colors.tx3} />
                    </Tap>
                  </Card>
                ))
              )}
            </Section>
            <BlockedAccounts owner={owner} online={online} />
            {/* FF-12: the rules behind reporting and blocking, where they serve (the website's official text, in the browser). */}
            <Button small kind="ghost" icon="globe" label={t("community.main.rules")} onPress={() => Linking.openURL(COMMUNITY_RULES_URL).catch(() => {})} testID="community-rules" />
          </>
        ) : tab === "moments" ? (
          <>
          {!s.moments.length ? (
            <EmptyState icon="sparkle" title={t("community.main.noMomentsTitle")} text={t("community.main.noMomentsText")} />
          ) : (
            s.moments.map((m) => (
              <Card key={m.id} style={{ gap: space.s2 }}>
                <View style={styles.row}>
                  <Avatar id={m.author.avatar} size={36} />
                  <View style={{ flex: 1 }}>
                    <T variant="bodyStrong">{m.mine ? t("community.common.you") : m.author.name}</T>
                    <T variant="caption" tone="faint">
                      {m.visibility === "private" ? t("community.main.momentPrivate", { when: Format.relativeDay(m.created_at) }) : Format.relativeDay(m.created_at)}
                    </T>
                  </View>
                  {m.mine ? null : <PlayerSafetyButton target={{ userId: m.author.id, name: m.author.name, kind: "moment", targetId: m.id, where: "moment" }} testID={`safety-moment-${m.id}`} />}
                </View>
                <T variant="title">{m.title}</T>
                {m.detail ? <T variant="small">{m.detail}</T> : null}
                <View style={styles.row}>
                  {!m.mine ? (
                    <Chip label={t("community.main.cheers", { count: m.cheers })} icon="heart" selected={m.cheered} onPress={() => act(`ch-${m.id}`, () => api.momentCheer(m.id))} />
                  ) : (
                    <>
                      <Chip label={t("community.main.cheers", { count: m.cheers })} icon="heart" />
                      <View style={{ flex: 1 }} />
                      <Tap onPress={() => Alert.alert(t("community.main.momentRemoveTitle"), undefined, [{ text: t("common.cancel"), style: "cancel" }, { text: t("community.main.remove"), style: "destructive", onPress: () => act(`del-${m.id}`, () => api.momentDelete(m.id), t("community.main.momentRemoved")) }])} accessibilityLabel={t("community.main.momentRemoveLabel")} style={styles.iconBtn}>
                        <Icon name="trash" size={18} color={colors.tx3} />
                      </Tap>
                    </>
                  )}
                </View>
              </Card>
            ))
          )}
            <MomentSharing key={owner} owner={owner} />
          </>
        ) : tab === "challenges" ? (
          <>
            {challengeLink ? <ChallengeLinkCard owner={owner} token={challengeLink} online={online} onDone={() => setChallengeLink(null)} /> : null}
            <CordeePanel owner={owner} online={online} friends={s.friends.map((f) => ({ id: f.id, name: f.name }))} />
            <Button label={t("community.main.newChallenge")} icon="flag" onPress={() => setNewChallenge(true)} testID="new-challenge" />
            <RankingPanel />
            {!s.friends.length ? <T variant="caption" tone="faint">{t("community.main.inviteAfterCreate")}</T> : null}
            {exp ? (
              <Card tone="accent" style={{ gap: space.s2 }}>
                <T variant="eyebrow" tone="accent">
                  {exp.status === "active" ? t("community.expedition.active") : exp.status === "upcoming" ? t("community.expedition.upcoming") : t("community.expedition.ended")}
                </T>
                <T variant="h3">{exp.title}</T>
                <T variant="small">{exp.story}</T>
                <ProgressBar value={exp.collective_minutes / Math.max(1, exp.collective_goal)} accessibilityLabel={t("community.expedition.progressLabel")} />
                <T variant="caption" tone="faint">
                  {t("community.expedition.stats", { minutes: Format.number(exp.collective_minutes), goal: Format.number(exp.collective_goal), participants: t("community.common.participants", { count: exp.participants }), cap: exp.daily_cap })}
                </T>
                {exp.me.joined ? (
                  <T variant="small" tone="accent">
                    {exp.me.personal_done
                      ? t("community.expedition.mineDone", { minutes: exp.me.minutes ?? 0, days: t("common.days", { count: exp.me.days ?? 0 }), title: exp.reward_title })
                      : t("community.expedition.mineGoal", { minutes: exp.me.minutes ?? 0, days: t("common.days", { count: exp.me.days ?? 0 }), personalDays: exp.personal_days, personalMinutes: exp.personal_minutes })}
                  </T>
                ) : exp.status !== "ended" ? (
                  <Button small label={t("community.expedition.join")} loading={busy === "exp"} onPress={() => act("exp", () => api.expeditionJoin(exp.id), t("community.expedition.joined"))} />
                ) : null}
              </Card>
            ) : null}
            {!s.challenges.length ? (
              <EmptyState icon="flag" title={t("community.main.noChallengesTitle")} text={t("community.main.noChallengesText")} />
            ) : (
              s.challenges.map((c) => (
                <Card key={c.id} style={{ gap: space.s2 }}>
                  <View style={styles.row}>
                    <T variant="title" style={{ flex: 1 }}>
                      {c.title}
                    </T>
                    <Chip label={c.status === "ended" ? t("community.challenge.ended") : t("community.challenge.until", { date: formatDate(c.ends_at, { day: "numeric", month: "short" }) })} />
                    {c.mine ? null : <PlayerSafetyButton target={{ name: c.title, kind: "challenge", targetId: c.id, where: "challenge" }} testID={`safety-challenge-${c.id}`} />}
                  </View>
                  <T variant="caption" tone="faint">
                    {c.sport ? `${Format.number(c.target)} ${metricLabel(c.metric)} · ${Sports.label(c.sport)}` : t("community.challenge.targetAll", { goal: Format.number(c.target), metric: metricLabel(c.metric) })}
                  </T>
                  {/* The server names a member only to themselves, their friends and the other player of an invitation link. Anyone else
                      arrives without id or progress: the line says someone takes part, and shows no bar that would read as zero. */}
                  {c.members.filter((m) => m.status === "joined").map((m, i) => (
                    <View key={m.id ?? `participant-${i}`} style={{ gap: 2 }}>
                      <View style={styles.row}>
                        <T variant="small" tone="default" style={{ flex: 1 }}>
                          {m.id === owner ? t("community.common.you") : m.name}
                        </T>
                        {m.id ? (
                          <T variant="caption" tone="muted">
                            {Format.number(Number(m.progress) || 0, 1)} / {Format.number(c.target)}
                          </T>
                        ) : null}
                      </View>
                      {m.id ? <ProgressBar value={(Number(m.progress) || 0) / Math.max(1, c.target)} height={5} accessibilityLabel={t("community.challenge.progressOf", { name: m.name })} /> : null}
                    </View>
                  ))}
                  {c.my_status === "invited" && c.status === "active" ? (
                    <View style={styles.row}>
                      <Button small label={t("community.challenge.join")} style={{ flex: 1 }} loading={busy === `j-${c.id}`} onPress={() => act(`j-${c.id}`, () => api.challengeRespond(c.id, "join"), t("community.challenge.joined"))} />
                      <Button small kind="ghost" label={t("community.common.decline")} style={{ flex: 1 }} onPress={() => act(`d-${c.id}`, () => api.challengeRespond(c.id, "decline"))} />
                    </View>
                  ) : c.my_status === "joined" && c.status === "active" && !c.mine ? (
                    <Button small kind="ghost" label={t("community.challenge.leave")} onPress={() => act(`l-${c.id}`, () => api.challengeRespond(c.id, "leave"))} />
                  ) : c.mine && c.status === "active" && duelsOn ? (
                    <Button small kind="secondary" icon="share" label={t("community.common.inviteByLink")} loading={busy === `k-${c.id}`} testID={`challenge-link-${c.id}`} onPress={() => act(`k-${c.id}`, async () => {
                      const r = await api.challengeLinkCreate(c.id);
                      await Share.share({ message: challengeInviteMessage(c.title, r.token) }).catch(() => {});
                    })} />
                  ) : null}
                </Card>
              ))
            )}
          </>
        ) : (
          <>
          <ClubsPanel invite={agendaOn ? rdv : null} />
          <GuildPanel overview={s} onAct={act} busy={busy} owner={owner} initialCode={guildCode} />
          </>
        )}
      </Screen>
      {peopleSheet ? (
        <Sheet visible title={t("community.main.addFriend")} onClose={() => setPeopleSheet(null)}>
          <Card style={{ gap: space.s3 }}>
            <T variant="bodyStrong">{t("community.invite.yourCode", { code: s.me.friend_code })}</T>
            <T variant="small">{s.me.findable ? t("community.invite.findable") : linksOn ? t("community.invite.notFindableLink") : t("community.invite.notFindable")}</T>
            <Button small kind="secondary" icon="share" label={t("community.invite.shareCode")} testID="share-friend-code" onPress={() => shareFriendCode(s.me)} />
          </Card>
          <Card style={{ gap: space.s3 }}>
            <Field testID="community-friend-code" label={t("community.invite.addLabel")} value={code} onChangeText={(v) => setCode(v.toUpperCase())} placeholder="TN-XXXX" autoCapitalize="characters" autoCorrect={false} />
            <Button
              testID="community-friend-request" label={t("community.invite.sendRequest")}
              icon="userPlus"
              loading={busy === "add"}
              disabled={!code.trim()}
              onPress={() =>
                act(
                  "add",
                  async () => {
                    const r = await api.friendRequest(code.trim());
                    setCode("");
                    setPeopleSheet(null);
                    toast({ kind: "ok", title: r.status === "friends" ? t("community.invite.nowFriends") : t("community.invite.requestSent") });
                  },
                )
              }
            />
          </Card>
          {linksOn ? <FriendLinkCard owner={owner} online={online} /> : null}
        </Sheet>
      ) : null}
      <ChallengeSheet
        visible={newChallenge}
        onClose={() => setNewChallenge(false)}
        friends={s.friends}
        onCreate={(p) =>
          act("create", async () => {
            // AUD-22: without a friend selected, the challenge is open to whoever receives its link.
            if (!p.invitees.length) {
              const r = await api.challengeOpenCreate(p);
              await Share.share({ message: challengeInviteMessage(p.title, r.token) }).catch(() => {});
            } else await api.challengeCreate(p);
            setNewChallenge(false);
          }, t("community.challenge.created"))
        }
      />
    </>
  );
}

function MomentSharing({ owner }: { owner: string }) {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [saving, setSaving] = useState(false);
  const toast = useToast();
  useEffect(() => {
    let active = true;
    readAutoShare(owner).then((value) => { if (active) setEnabled(value); })
      .catch(() => { if (active) toast({ kind: "err", title: t("community.autoShare.unavailable") }); });
    return () => { active = false; };
  }, [owner, toast]);
  async function change(value: boolean) {
    setSaving(true);
    try {
      await writeAutoShare(owner, value);
      setEnabled(value);
    } catch {
      toast({ kind: "err", title: t("community.autoShare.notSaved") });
    } finally {
      setSaving(false);
    }
  }
  return (
    <Card style={{ gap: space.s2 }} testID="auto-share">
      <View style={styles.row}>
        <T variant="bodyStrong" style={{ flex: 1 }}>{t("community.autoShare.label")}</T>
        <Switch accessibilityLabel={t("community.autoShare.label")} value={enabled === true}
          disabled={saving || enabled === null} onValueChange={change} testID="auto-share-toggle" />
      </View>
      <T variant="caption" tone="muted">{t("community.autoShare.hint")}</T>
    </Card>
  );
}

function GuildPanel({ overview, onAct, busy, owner, initialCode }: { overview: api.SocialOverview; onAct: (id: string, fn: () => Promise<unknown>, ok?: string) => Promise<void>; busy: string | null; owner: string; initialCode: string }) {
  const [code, setCode] = useState(initialCode);
  const [name, setName] = useState("");
  const g = overview.guild;
  // E3 (rule 1.2): a member this account blocked is not shown in its guild list (the server keeps both in the guild).
  const blocks = useQuery({ queryKey: ["blocks", owner], queryFn: () => api.fetchBlocks(owner), retry: false, staleTime: 60_000 });
  const blocked = new Set((blocks.data ?? []).map((b) => b.id));
  useEffect(() => {
    if (initialCode) setCode(initialCode);
  }, [initialCode]);
  /* The weekly payload has no join code; the member-only guild RPC has it (AUD-05). Without it nobody could ever be invited. */
  const identity = useQuery({ queryKey: ["guild-identity", owner, g?.guild_id ?? null], queryFn: () => api.fetchGuildIdentity(owner), enabled: !!g, staleTime: 10 * 60_000 });
  const team = identity.data && identity.data.id === g?.guild_id ? identity.data : null;
  const chronicle = useQuery({ queryKey: ["guild-history", owner, g?.guild_id ?? null], queryFn: () => api.fetchGuildHistory(owner).catch(() => null), enabled: !!g, staleTime: 30 * 60_000 });
  if (!g)
    return (
      <>
        <EmptyState icon="shield" title={t("community.guild.noneTitle")} text={t("community.guild.noneText")} />
        <Card style={{ gap: space.s3 }}>
          <Field label={t("community.guild.joinLabel")} value={code} onChangeText={setCode} autoCapitalize="characters" placeholder={t("community.guild.codePlaceholder")} />
          <Button label={t("community.guild.join")} loading={busy === "gj"} disabled={!code.trim()} onPress={() => onAct("gj", () => api.guildJoin(code.trim()), t("community.guild.joined"))} />
        </Card>
        <Card style={{ gap: space.s3 }}>
          <Field label={t("community.guild.createLabel")} value={name} onChangeText={setName} maxLength={40} placeholder={t("community.guild.namePlaceholder")} />
          <Button kind="secondary" label={t("community.guild.create")} loading={busy === "gc"} disabled={name.trim().length < 3} onPress={() => onAct("gc", () => api.guildCreate(name.trim(), ""), t("community.guild.created"))} />
        </Card>
      </>
    );
  return (
    <>
      <Card tone="accent" style={{ gap: space.s3 }}>
        <T variant="eyebrow" tone="accent">
          {t("community.guild.thisWeek")}
        </T>
        <T variant="numLarge">
          {Format.number(g.minutes)}
          <T variant="h3" tone="faint">
            {" "}
            {t("community.guild.ofTarget", { goal: Format.number(g.target) })}
          </T>
        </T>
        <ProgressBar value={g.minutes / Math.max(1, g.target)} accessibilityLabel={t("community.guild.goalLabel")} />
      </Card>
      <Card style={{ gap: space.s3 }} testID="guild-invite">
        <T variant="bodyStrong">{team?.code ? t("community.guild.code", { code: team.code }) : identity.isError ? t("community.guild.codeUnavailable") : t("community.guild.codeLoading")}</T>
        <T variant="small" tone="muted">{t("community.guild.inviteHint")}</T>
        <Button small kind="secondary" icon="share" label={t("community.guild.invite")} disabled={!team?.code} onPress={() => {
            if (team?.code) Share.share({ message: guildInviteMessage(team.name, team.code) }).catch(() => {});
          }} />
      </Card>
      {chronicle.data && chronicle.data.weeks.length ? (
        <Card style={{ gap: space.s2 }} testID="guild-chronicle">
          <T variant="eyebrow" tone="accent">{t("community.guild.chronicle")}</T>
          <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 3, height: 48 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            {chronicle.data.weeks.map((w) => (
              <View key={w.week} style={{ flex: 1, height: Math.max(3, Math.min(48, (w.minutes / Math.max(1, chronicle.data!.target)) * 40)), borderRadius: 3, backgroundColor: w.held ? colors.cy : colors.bg4 }} />
            ))}
          </View>
          <T variant="small">
            {t("community.guild.heldWeeks", { count: chronicle.data.held })}
          </T>
        </Card>
      ) : null}
      <Section title={t("community.guild.members")}>
        {g.members.filter((m) => !blocked.has(m.id)).map((m) => (
          <Card key={m.id} style={styles.row}>
            <View style={{ flex: 1 }}>
              <T variant="bodyStrong">{m.name}</T>
              <T variant="caption" tone="faint">
                {`${m.role === "owner" ? t("community.guild.roleOwner") : m.role === "officer" ? t("community.guild.roleOfficer") : t("community.guild.roleMember")} · ${t("common.days", { count: m.days })}`}
              </T>
            </View>
            <T variant="num">{t("community.guild.minutes", { minutes: Format.number(m.minutes) })}</T>
            <PlayerSafetyButton target={{ userId: m.id, name: m.name, where: "guild_member" }} testID={`safety-member-${m.id}`} />
          </Card>
        ))}
      </Section>
      <Button kind="ghost" label={t("community.guild.leave")} onPress={() => Alert.alert(t("community.guild.leaveTitle"), undefined, [{ text: t("common.cancel"), style: "cancel" }, { text: t("community.common.leave"), style: "destructive", onPress: () => onAct("gl", () => api.guildLeave(), t("community.guild.left")) }])} />
      <GuildChat key={g.guild_id} />
    </>
  );
}

function ChallengeSheet({ visible, onClose, friends, onCreate }: { visible: boolean; onClose: () => void; friends: api.Friend[]; onCreate: (p: Parameters<typeof api.challengeCreate>[0]) => Promise<void> }) {
  const [title, setTitle] = useState("");
  const [metric, setMetric] = useState<api.Challenge["metric"]>("active_days");
  const [target, setTarget] = useState("4");
  const [days, setDays] = useState("7");
  const [invitees, setInvitees] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function submit() {
    const goal = Number(target.replace(",", "."));
    const d = Math.round(Number(days));
    if (title.trim().length < 2) return setError(t("community.challenge.errName"));
    if (!(goal > 0)) return setError(t("community.challenge.errTarget"));
    if (!(d >= 1 && d <= 31)) return setError(t("community.challenge.errDays"));
    if (metric === "distance_km") return setError(t("community.challenge.errDistance"));
    setBusy(true);
    setError(null);
    await onCreate({ title: title.trim(), metric, sport: null, target: goal, days: d, invitees });
    setBusy(false);
  }
  return (
    <Sheet visible={visible} onClose={onClose} title={t("community.challenge.sheetTitle")} footer={<View style={{ gap: 6 }}>{error ? <T variant="small" tone="err">{error}</T> : null}<Button label={invitees.length ? t("community.challenge.launch") : t("community.challenge.createAndShare")} loading={busy} onPress={submit} testID="challenge-submit" /></View>}>
      <T variant="caption" tone="muted">{t("community.challenge.ideas")}</T>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
        {CHALLENGE_TEMPLATES.map((tpl) => (
          <Chip key={tpl.id} label={tpl.title} selected={title === tpl.title} onPress={() => { setTitle(tpl.title); setMetric(tpl.metric); setTarget(String(tpl.target)); setDays(String(tpl.days)); }} testID={`challenge-template-${tpl.id}`} />
        ))}
      </View>
      <Field label={t("community.challenge.nameLabel")} value={title} onChangeText={setTitle} maxLength={60} placeholder={t("community.challenge.namePlaceholder")} />
      <Segmented value={metric === "distance_km" ? "active_days" : metric} onChange={setMetric} options={[{ value: "active_days", label: t("community.challenge.metricDays") }, { value: "sessions", label: t("community.challenge.metricSessions") }, { value: "effort_minutes", label: t("community.challenge.metricMinutes") }]} accessibilityLabel={t("community.challenge.metricLabel")} />
      <View style={styles.row}>
        <Field compact label={t("community.challenge.goalLabel", { metric: metricLabel(metric) })} value={target} onChangeText={setTarget} keyboardType="decimal-pad" />
        <Field compact label={t("community.challenge.daysLabel")} value={days} onChangeText={setDays} keyboardType="number-pad" />
      </View>
      <T variant="caption" tone="muted">
        {friends.length ? t("community.challenge.inviteFriends") : t("community.challenge.inviteLink")}
      </T>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
        {friends.map((f) => (
          <Chip key={f.id} label={f.name} selected={invitees.includes(f.id)} onPress={() => setInvitees((l) => (l.includes(f.id) ? l.filter((x) => x !== f.id) : l.length >= 10 ? l : [...l, f.id]))} />
        ))}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: space.s3 },
  wrap: { flexWrap: "wrap" },
  wrapName: { flexGrow: 1, flexShrink: 1, flexBasis: 72 },
  actions: { flexDirection: "row", alignItems: "center", gap: space.s2, marginLeft: "auto" },
  iconBtn: { width: TOUCH, height: TOUCH, borderRadius: TOUCH / 2, alignItems: "center", justifyContent: "center" },
});
