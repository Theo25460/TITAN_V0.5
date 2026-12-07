import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Linking, Share, StyleSheet, Switch, View } from "react-native";
import { Alert, ask } from "../../components/Dialog";
import { Avatar } from "../../components/Avatar";
import { GuildChat } from "../../components/GuildChat";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { Chip } from "../../components/Chip";
import { Field } from "../../components/Field";
import { Icon } from "../../components/Icon";
import { ProgressBar } from "../../components/Progress";
import { Tap } from "../../components/Pressable";
import { Screen } from "../../components/Screen";
import { Section } from "../../components/Section";
import { Segmented } from "../../components/Segmented";
import { Sheet } from "../../components/Sheet";
import { EmptyState, ErrorState, LoadingCards } from "../../components/States";
import { T } from "../../components/Text";
import { useToast } from "../../components/Toast";
import { Format, Sports } from "../../core";
import * as api from "../../data/api";
import { useOwner } from "../../data/auth";
import { keys, useSavePrefs, useSocial } from "../../data/hooks";
import { challengeInviteMessage, friendInviteMessage, guildInviteMessage, parseInvite } from "../../lib/invite";
import type { RootParams } from "../../navigation/types";
import { errorMessage } from "../../lib/errors";
import { useOnline } from "../../lib/network";
import { colors, space, TOUCH } from "../../theme/tokens";
import { DuoCard, duoKey } from "./DuoCard";
import { BlockedAccounts, FriendLinkCard, InvitationCard } from "./FriendLinks";
import { ChallengeLinkCard } from "./ChallengeLinkCard";
import { CordeePanel } from "./CordeePanel";
import { CoachFollows } from "./CoachFollows";
import { CircleDigestCard } from "./CircleDigestCard";
import { useServerFlag } from "../../data/flags";
import { ClubsPanel, RankingPanel, rdvCode } from "../../components/CommunityPanels";
import { CHALLENGE_TEMPLATES, readAutoShare, writeAutoShare } from "../../lib/community";
import { COMMUNITY_RULES_URL } from "../../lib/webHub";

type Tab = "friends" | "moments" | "challenges" | "guild";
const METRIC_LABEL: Record<api.Challenge["metric"], string> = { effort_minutes: "minutes d’effort", active_days: "jours actifs", distance_km: "km", sessions: "séances" };

type Expedition = { id: string; title: string; story: string; guardian: string; starts_at: string; ends_at: string; status: "upcoming" | "active" | "ended"; collective_goal: number; collective_minutes: number; participants: number; daily_cap: number; personal_days: number; personal_minutes: number; reward_title: string; me: { joined: boolean; minutes?: number; days?: number; personal_done?: boolean } } | null;

/** Community stays secondary: friends by consent, moments, friendly challenges without stakes, effort-based guild. */
export function CommunityScreen({ route, navigation }: { route?: { params?: RootParams["Community"] }; navigation?: { navigate: (name: "Coach") => void } } = {}) {
  const owner = useOwner();
  const qc = useQueryClient();
  const q = useSocial();
  const toast = useToast();
  const online = useOnline();
  const savePrefs = useSavePrefs();
  const invite = parseInvite(route?.params);
  const [tab, setTab] = useState<Tab>(invite.guild ? "guild" : invite.challenge ? "challenges" : "friends");
  const openInvite = route?.params?.sheet === "invite";
  const [peopleSheet, setPeopleSheet] = useState<"invite" | "coach" | null>(invite.friend || openInvite ? "invite" : null);
  const [code, setCode] = useState(invite.friend ?? "");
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
  }, [rdv, agendaOn]);
  const s = q.data;

  /* A link opened while the screen is already shown (AUD-12) fills the matching field and opens its tab. */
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
    } else if (invite.guild) setTab("guild");
    // « Inviter un ami » from a share preview opens the invitation sheet itself.
    else if (openInvite) {
      setTab("friends");
      setPeopleSheet("invite");
    }
  }, [invite.friend, invite.guild, invite.invitation, invite.challenge, openInvite]);

  /* Sharing a code nobody can use was a silent dead end (AUD-06): the server only finds a "findable" profile. Before sharing,
     an unfindable profile is offered the switch, with what it reveals; refusing cancels the share instead of sending a dead code. */
  async function shareFriendCode(me: api.SocialOverview["me"]) {
    if (!me.findable) {
      const ok = await ask(
        "Rendre ton profil trouvable ?",
        "Pour que ton ami puisse t’ajouter, ton profil doit être trouvable : la personne qui a ton code voit ton pseudo et peut t’envoyer une demande, que tu acceptes ou non. Rien d’autre n’est visible. Tu peux le désactiver dans Confidentialité.",
        { confirmLabel: "Rendre trouvable et partager", cancelLabel: "Annuler" },
      );
      if (!ok) return;
      if (!online) return toast({ kind: "warn", title: "Connexion requise", message: "Rendre ton profil trouvable demande Internet." });
      const privacy = { publicProfile: false, showStats: false, socialPresence: false, friendRankings: false, ...(qc.getQueryData<{ privacy?: Record<string, boolean> } | null>(keys.profile(owner))?.privacy || {}) };
      try {
        await savePrefs.mutateAsync({ prefs: {}, privacy: { ...privacy, publicProfile: true } });
        await qc.invalidateQueries({ queryKey: keys.social(owner) });
      } catch (e) {
        return toast({ kind: "err", title: "Réglage non enregistré", message: errorMessage(e) });
      }
    }
    Share.share({ message: friendInviteMessage(me.friend_code) }).catch(() => {});
  }

  async function act(id: string, fn: () => Promise<unknown>, ok?: string) {
    if (!online) return toast({ kind: "warn", title: "Connexion requise", message: "Les actions de communauté demandent Internet." });
    setBusy(id);
    try {
      await fn();
      if (ok) toast({ kind: "ok", title: ok });
      await qc.invalidateQueries({ queryKey: keys.social(owner) });
      if (tab === "friends") await qc.invalidateQueries({ queryKey: duoKey(owner) });
    } catch (e) {
      toast({ kind: "err", title: "Action impossible", message: errorMessage(e) });
    } finally {
      setBusy(null);
    }
  }

  if (q.isLoading && !s) return <Screen><LoadingCards /></Screen>;
  if (!s) return <Screen><ErrorState error={q.error} onRetry={() => q.refetch()} /></Screen>;
  const exp = s.expedition as Expedition;

  return (
    <>
      <Screen refreshing={q.isRefetching} onRefresh={() => Promise.all([q.refetch(), qc.refetchQueries({ queryKey: duoKey(owner), type: "active" })])}>
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: "friends", label: `Amis${s.requests_in.length ? ` (${s.requests_in.length})` : ""}` },
            { value: "moments", label: "Moments" },
            { value: "challenges", label: "Défis" },
            { value: "guild", label: "Guilde" },
          ]}
          accessibilityLabel="Rubrique de la communauté"
        />

        {tab === "friends" ? (
          <>
            {invitation ? <InvitationCard owner={owner} token={invitation} online={online} onDone={() => setInvitation(null)} /> : null}
            <CircleDigestCard owner={owner} online={online} />
            <Button label="Ajouter ou inviter un ami" icon="userPlus" onPress={() => setPeopleSheet("invite")} testID="community-invite" />
            <T variant="small" tone="muted">Tes Moments ne sont vus que par les amis que tu as acceptés. Retrouve tes réglages dans Profil puis Confidentialité.</T>
            {s.requests_in.length ? (
              <Section title="Demandes reçues">
                {s.requests_in.map((r) => (
                  <Card key={r.id} style={styles.row}>
                    <Avatar id={r.avatar} size={40} />
                    <T variant="bodyStrong" style={{ flex: 1 }}>
                      {r.name}
                    </T>
                    <Button small label="Accepter" loading={busy === `acc-${r.id}`} onPress={() => act(`acc-${r.id}`, () => api.friendRespond(r.id, true), "Ami ajouté")} />
                    <Tap onPress={() => act(`dec-${r.id}`, () => api.friendRespond(r.id, false))} accessibilityLabel={`Refuser la demande de ${r.name}`} style={styles.iconBtn}>
                      <Icon name="close" size={20} color={colors.tx3} />
                    </Tap>
                  </Card>
                ))}
              </Section>
            ) : null}
            <DuoCard key={owner} owner={owner} online={online} />
            <Button label="Mes suivis de coaching" kind="secondary" onPress={() => setPeopleSheet("coach")} />
            {s.requests_out.length ? (
              <Section title="Demandes envoyées">
                {s.requests_out.map((r) => (
                  <Card key={r.id} style={styles.row}>
                    <View style={{ flex: 1 }}>
                      <T variant="bodyStrong">{r.name}</T>
                      <T variant="caption" tone="faint">En attente{r.expires_at ? ` · expire ${Format.relativeDay(r.expires_at)}` : ""}</T>
                    </View>
                    <Button small kind="ghost" label="Annuler la demande" loading={busy === `cx-${r.id}`} onPress={() => act(`cx-${r.id}`, () => api.friendRemove(r.id), "Demande annulée")} />
                  </Card>
                ))}
              </Section>
            ) : null}
            <Section title={`Amis (${s.friends.length})`}>
              {!s.friends.length ? (
                <EmptyState icon="group" title="Pas encore d’amis" text="Échange vos codes amis pour vous encourager et lancer des défis." />
              ) : (
                s.friends.map((f) => (
                  <Card key={f.id} style={styles.row}>
                    <Avatar id={f.avatar} size={44} />
                    <View style={{ flex: 1 }}>
                      <T variant="bodyStrong">{f.name}</T>
                      <T variant="caption" tone="faint">
                        {[f.level ? `Niveau ${f.level}` : null, f.week_days !== null && f.week_days !== undefined ? `${f.week_days} jour${f.week_days > 1 ? "s" : ""} actif${f.week_days > 1 ? "s" : ""} cette semaine` : null, f.last_active ? `actif ${Format.relativeDay(f.last_active)}` : null].filter(Boolean).join(" · ") || "Statistiques privées"}
                      </T>
                    </View>
                    <Tap
                      onPress={() =>
                        Alert.alert(f.name, undefined, [
                          { text: "Annuler", style: "cancel" },
                          { text: "Retirer des amis", onPress: () => act(`rm-${f.id}`, () => api.friendRemove(f.id), "Ami retiré") },
                          { text: "Bloquer", style: "destructive", onPress: () => act(`bl-${f.id}`, () => api.blockUser(f.id), "Personne bloquée") },
                        ])
                      }
                      accessibilityLabel={`Options pour ${f.name}`}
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
            <Button small kind="ghost" icon="globe" label="Règles de la communauté" onPress={() => Linking.openURL(COMMUNITY_RULES_URL).catch(() => {})} testID="community-rules" />
          </>
        ) : tab === "moments" ? (
          <>
          {!s.moments.length ? (
            <EmptyState icon="sparkle" title="Aucun moment récent" text="Partage une séance depuis son écran de résultat : tes amis pourront t’encourager." />
          ) : (
            s.moments.map((m) => (
              <Card key={m.id} style={{ gap: space.s2 }}>
                <View style={styles.row}>
                  <Avatar id={m.author.avatar} size={36} />
                  <View style={{ flex: 1 }}>
                    <T variant="bodyStrong">{m.mine ? "Toi" : m.author.name}</T>
                    <T variant="caption" tone="faint">
                      {Format.relativeDay(m.created_at)}
                      {m.visibility === "private" ? " · privé" : ""}
                    </T>
                  </View>
                </View>
                <T variant="title">{m.title}</T>
                {m.detail ? <T variant="small">{m.detail}</T> : null}
                <View style={styles.row}>
                  {!m.mine ? (
                    <Chip label={`${m.cheers} encouragement${m.cheers > 1 ? "s" : ""}`} icon="heart" selected={m.cheered} onPress={() => act(`ch-${m.id}`, () => api.momentCheer(m.id))} />
                  ) : (
                    <>
                      <Chip label={`${m.cheers} encouragement${m.cheers > 1 ? "s" : ""}`} icon="heart" />
                      <View style={{ flex: 1 }} />
                      <Tap onPress={() => Alert.alert("Retirer ce Moment ?", undefined, [{ text: "Annuler", style: "cancel" }, { text: "Retirer", style: "destructive", onPress: () => act(`del-${m.id}`, () => api.momentDelete(m.id), "Moment retiré") }])} accessibilityLabel="Retirer ce moment" style={styles.iconBtn}>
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
            <Button label="Lancer un défi" icon="flag" onPress={() => setNewChallenge(true)} testID="new-challenge" />
            <RankingPanel />
            {!s.friends.length ? <T variant="caption" tone="faint">Tu peux inviter des amis par lien après avoir créé ton défi.</T> : null}
            {exp ? (
              <Card tone="accent" style={{ gap: space.s2 }}>
                <T variant="eyebrow" tone="accent">
                  Expédition {exp.status === "active" ? "en cours" : exp.status === "upcoming" ? "à venir" : "terminée"}
                </T>
                <T variant="h3">{exp.title}</T>
                <T variant="small">{exp.story}</T>
                <ProgressBar value={exp.collective_minutes / Math.max(1, exp.collective_goal)} accessibilityLabel="Progression collective" />
                <T variant="caption" tone="faint">
                  {Format.number(exp.collective_minutes)} / {Format.number(exp.collective_goal)} min d’effort collectives · {exp.participants} participant{exp.participants > 1 ? "s" : ""} · {exp.daily_cap} min max/jour
                </T>
                {exp.me.joined ? (
                  <T variant="small" tone="accent">
                    Ta contribution : {exp.me.minutes ?? 0} min sur {Format.plural(exp.me.days ?? 0, "jour", "jours")}{exp.me.personal_done ? ` · titre « ${exp.reward_title} » obtenu` : ` · objectif perso ${exp.personal_days} jours et ${exp.personal_minutes} min`}
                  </T>
                ) : exp.status !== "ended" ? (
                  <Button small label="Rejoindre l’expédition" loading={busy === "exp"} onPress={() => act("exp", () => api.expeditionJoin(exp.id), "Expédition rejointe")} />
                ) : null}
              </Card>
            ) : null}
            {!s.challenges.length ? (
              <EmptyState icon="flag" title="Aucun défi en cours" text="Un défi entre amis est un repère sportif, jamais un pari : pas de mise, juste du mouvement." />
            ) : (
              s.challenges.map((c) => (
                <Card key={c.id} style={{ gap: space.s2 }}>
                  <View style={styles.row}>
                    <T variant="title" style={{ flex: 1 }}>
                      {c.title}
                    </T>
                    <Chip label={c.status === "ended" ? "Terminé" : `Jusqu’au ${new Date(c.ends_at).toLocaleDateString("fr-FR", { day: "numeric", month: "short" })}`} />
                  </View>
                  <T variant="caption" tone="faint">
                    {Format.number(c.target)} {METRIC_LABEL[c.metric]}
                    {c.sport ? ` · ${Sports.label(c.sport)}` : " · tous sports"}
                  </T>
                  {/* The server names a member only to themselves, their friends and the other player of an invitation link. Anyone else
                      arrives without id or progress: the line says someone takes part, and shows no bar that would read as zero. */}
                  {c.members.filter((m) => m.status === "joined").map((m, i) => (
                    <View key={m.id ?? `participant-${i}`} style={{ gap: 2 }}>
                      <View style={styles.row}>
                        <T variant="small" tone="default" style={{ flex: 1 }}>
                          {m.id === owner ? "Toi" : m.name}
                        </T>
                        {m.id ? (
                          <T variant="caption" tone="muted">
                            {Format.number(Number(m.progress) || 0, 1)} / {Format.number(c.target)}
                          </T>
                        ) : null}
                      </View>
                      {m.id ? <ProgressBar value={(Number(m.progress) || 0) / Math.max(1, c.target)} height={5} accessibilityLabel={`Progression de ${m.name}`} /> : null}
                    </View>
                  ))}
                  {c.my_status === "invited" && c.status === "active" ? (
                    <View style={styles.row}>
                      <Button small label="Rejoindre" style={{ flex: 1 }} loading={busy === `j-${c.id}`} onPress={() => act(`j-${c.id}`, () => api.challengeRespond(c.id, "join"), "Défi rejoint")} />
                      <Button small kind="ghost" label="Décliner" style={{ flex: 1 }} onPress={() => act(`d-${c.id}`, () => api.challengeRespond(c.id, "decline"))} />
                    </View>
                  ) : c.my_status === "joined" && c.status === "active" && !c.mine ? (
                    <Button small kind="ghost" label="Quitter le défi" onPress={() => act(`l-${c.id}`, () => api.challengeRespond(c.id, "leave"))} />
                  ) : c.mine && c.status === "active" && duelsOn ? (
                    <Button small kind="secondary" icon="share" label="Inviter par lien" loading={busy === `k-${c.id}`} testID={`challenge-link-${c.id}`} onPress={() => act(`k-${c.id}`, async () => {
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
          <GuildPanel overview={s} onAct={act} busy={busy} owner={owner} initialCode={invite.guild ?? ""} />
          </>
        )}
      </Screen>
      {peopleSheet ? (
        <Sheet visible title={peopleSheet === "invite" ? "Ajouter ou inviter un ami" : "Mes suivis de coaching"} onClose={() => setPeopleSheet(null)}>
          {peopleSheet === "coach" ? <CoachFollows key={owner} owner={owner} online={online} onCoach={navigation ? () => { setPeopleSheet(null); navigation.navigate("Coach"); } : undefined} /> : (
            <>
              <Card style={{ gap: space.s3 }}>
                <T variant="bodyStrong">Ton code ami : {s.me.friend_code}</T>
                <T variant="small">{s.me.findable ? "Ton profil est trouvable : tes amis peuvent t’ajouter avec ce code." : `Ton code ne sert que si ton profil est trouvable.${linksOn ? " Le lien personnel ci-dessous marche toujours." : ""}`}</T>
                <Button small kind="secondary" icon="share" label="Partager mon code" testID="share-friend-code" onPress={() => shareFriendCode(s.me)} />
              </Card>
              <Card style={{ gap: space.s3 }}>
                <Field testID="community-friend-code" label="Ajouter un ami" value={code} onChangeText={(v) => setCode(v.toUpperCase())} placeholder="TN-XXXX" autoCapitalize="characters" autoCorrect={false} />
                <Button
                  testID="community-friend-request" label="Envoyer la demande"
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
                        toast({ kind: "ok", title: r.status === "friends" ? "Vous êtes maintenant amis" : "Demande envoyée" });
                      },
                    )
                  }
                />
              </Card>
              {linksOn ? <FriendLinkCard owner={owner} online={online} /> : null}
            </>
          )}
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
          }, "Défi lancé")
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
      .catch(() => { if (active) toast({ kind: "err", title: "Réglage de partage indisponible" }); });
    return () => { active = false; };
  }, [owner, toast]);
  async function change(value: boolean) {
    setSaving(true);
    try {
      await writeAutoShare(owner, value);
      setEnabled(value);
    } catch {
      toast({ kind: "err", title: "Réglage de partage non enregistré" });
    } finally {
      setSaving(false);
    }
  }
  return (
    <Card style={{ gap: space.s2 }} testID="auto-share">
      <View style={styles.row}>
        <T variant="bodyStrong" style={{ flex: 1 }}>Partager mes séances automatiquement</T>
        <Switch accessibilityLabel="Partager mes séances automatiquement" value={enabled === true}
          disabled={saving || enabled === null} onValueChange={change} testID="auto-share-toggle" />
      </View>
      <T variant="caption" tone="muted">Tes amis acceptés verront tes prochaines séances confirmées dans leurs moments.</T>
    </Card>
  );
}

function GuildPanel({ overview, onAct, busy, owner, initialCode }: { overview: api.SocialOverview; onAct: (id: string, fn: () => Promise<unknown>, ok?: string) => Promise<void>; busy: string | null; owner: string; initialCode: string }) {
  const [code, setCode] = useState(initialCode);
  const [name, setName] = useState("");
  const g = overview.guild;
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
        <EmptyState icon="shield" title="Pas encore de guilde" text="Une guilde avance ensemble vers un objectif hebdomadaire de minutes d’effort, 90 min max par membre et par jour." />
        <Card style={{ gap: space.s3 }}>
          <Field label="Rejoindre avec un code" value={code} onChangeText={setCode} autoCapitalize="characters" placeholder="Code de guilde" />
          <Button label="Rejoindre" loading={busy === "gj"} disabled={!code.trim()} onPress={() => onAct("gj", () => api.guildJoin(code.trim()), "Guilde rejointe")} />
        </Card>
        <Card style={{ gap: space.s3 }}>
          <Field label="Ou créer la tienne" value={name} onChangeText={setName} maxLength={40} placeholder="Nom de la guilde" />
          <Button kind="secondary" label="Créer la guilde" loading={busy === "gc"} disabled={name.trim().length < 3} onPress={() => onAct("gc", () => api.guildCreate(name.trim(), ""), "Guilde créée")} />
        </Card>
      </>
    );
  return (
    <>
      <Card tone="accent" style={{ gap: space.s3 }}>
        <T variant="eyebrow" tone="accent">
          Cette semaine
        </T>
        <T variant="numLarge">
          {Format.number(g.minutes)}
          <T variant="h3" tone="faint">
            {" "}
            / {Format.number(g.target)} min
          </T>
        </T>
        <ProgressBar value={g.minutes / Math.max(1, g.target)} accessibilityLabel="Objectif de la guilde" />
      </Card>
      <Card style={{ gap: space.s3 }} testID="guild-invite">
        <T variant="bodyStrong">{team?.code ? `Code de guilde : ${team.code}` : identity.isError ? "Code de guilde indisponible pour le moment" : "Code de guilde…"}</T>
        <T variant="small" tone="muted">Invite tes proches : chaque minute d’effort de chacun fait avancer l’objectif de la semaine.</T>
        <Button small kind="secondary" icon="share" label="Inviter dans la guilde" disabled={!team?.code} onPress={() => {
            if (team?.code) Share.share({ message: guildInviteMessage(team.name, team.code) }).catch(() => {});
          }} />
      </Card>
      {chronicle.data && chronicle.data.weeks.length ? (
        <Card style={{ gap: space.s2 }} testID="guild-chronicle">
          <T variant="eyebrow" tone="accent">Notre chronique · 12 semaines</T>
          <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 3, height: 48 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            {chronicle.data.weeks.map((w) => (
              <View key={w.week} style={{ flex: 1, height: Math.max(3, Math.min(48, (w.minutes / Math.max(1, chronicle.data!.target)) * 40)), borderRadius: 3, backgroundColor: w.held ? colors.cy : colors.bg4 }} />
            ))}
          </View>
          <T variant="small">
            {chronicle.data.held} semaine{chronicle.data.held > 1 ? "s" : ""} réussie{chronicle.data.held > 1 ? "s" : ""} ensemble
          </T>
        </Card>
      ) : null}
      <Section title="Membres">
        {g.members.map((m) => (
          <Card key={m.id} style={styles.row}>
            <View style={{ flex: 1 }}>
              <T variant="bodyStrong">{m.name}</T>
              <T variant="caption" tone="faint">
                {m.role === "owner" ? "Fondateur" : m.role === "officer" ? "Officier" : "Membre"} · {m.days} jour{m.days > 1 ? "s" : ""}
              </T>
            </View>
            <T variant="num">{Format.number(m.minutes)} min</T>
          </Card>
        ))}
      </Section>
      <Button kind="ghost" label="Quitter la guilde" onPress={() => Alert.alert("Quitter la guilde ?", undefined, [{ text: "Annuler", style: "cancel" }, { text: "Quitter", style: "destructive", onPress: () => onAct("gl", () => api.guildLeave(), "Guilde quittée") }])} />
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
    const t = Number(target.replace(",", "."));
    const d = Math.round(Number(days));
    if (title.trim().length < 2) return setError("Donne un nom au défi.");
    if (!(t > 0)) return setError("Choisis un objectif supérieur à zéro.");
    if (!(d >= 1 && d <= 31)) return setError("Un défi dure de 1 à 31 jours.");
    if (metric === "distance_km") return setError("Le défi en distance demande un sport : choisis plutôt minutes, jours ou séances.");
    setBusy(true);
    setError(null);
    await onCreate({ title: title.trim(), metric, sport: null, target: t, days: d, invitees });
    setBusy(false);
  }
  return (
    <Sheet visible={visible} onClose={onClose} title="Nouveau défi" footer={<View style={{ gap: 6 }}>{error ? <T variant="small" tone="err">{error}</T> : null}<Button label={invitees.length ? "Lancer le défi" : "Créer et partager le lien"} loading={busy} onPress={submit} testID="challenge-submit" /></View>}>
      <T variant="caption" tone="muted">Idées toutes prêtes</T>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
        {CHALLENGE_TEMPLATES.map((t) => (
          <Chip key={t.id} label={t.title} selected={title === t.title} onPress={() => { setTitle(t.title); setMetric(t.metric); setTarget(String(t.target)); setDays(String(t.days)); }} testID={`challenge-template-${t.id}`} />
        ))}
      </View>
      <Field label="Nom" value={title} onChangeText={setTitle} maxLength={60} placeholder="Une semaine qui bouge" />
      <Segmented value={metric === "distance_km" ? "active_days" : metric} onChange={setMetric} options={[{ value: "active_days", label: "Jours" }, { value: "sessions", label: "Séances" }, { value: "effort_minutes", label: "Minutes" }]} accessibilityLabel="Mesure du défi" />
      <View style={styles.row}>
        <Field compact label={`Objectif (${METRIC_LABEL[metric]})`} value={target} onChangeText={setTarget} keyboardType="decimal-pad" />
        <Field compact label="Durée (jours)" value={days} onChangeText={setDays} keyboardType="number-pad" />
      </View>
      <T variant="caption" tone="muted">
        {friends.length ? "Inviter des amis (jusqu’à 10), ou n’en choisir aucun pour partager un lien que n’importe qui peut rejoindre." : "Tu recevras un lien à envoyer : n’importe qui peut rejoindre, même sans être ton ami."}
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
  iconBtn: { width: TOUCH, height: TOUCH, borderRadius: TOUCH / 2, alignItems: "center", justifyContent: "center" },
});
