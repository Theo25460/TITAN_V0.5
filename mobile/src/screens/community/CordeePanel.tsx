/* Social lot C on Android — La Grande Cordée, in Communauté > Défis. Behind the server flag screens.cordee.
   The server counts (titan_cordees_v1); the shared module words it (src/core/cordee.ts). Each card always says the common goal, my part,
   the group and what was unlocked; names follow the challenge rule. Joining needs a tap; the summit offers to wear the title and share. */
import { PlayerSafetyButton } from "../../components/PlayerSafety";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { Share, StyleSheet, View } from "react-native";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { Chip } from "../../components/Chip";
import { Alert } from "../../components/Dialog";
import { Icon } from "../../components/Icon";
import { ProgressBar } from "../../components/Progress";
import { Sheet } from "../../components/Sheet";
import { T } from "../../components/Text";
import { useToast } from "../../components/Toast";
import { Cordee, type CordeePace, type CordeeRouteId, type CordeeState, type CordeeSuiteAction, type CordeeTurn } from "../../core/cordee";
import * as api from "../../data/api";
import { useServerFlag } from "../../data/flags";
import { t, useLocale } from "../../i18n";
import { errorMessage } from "../../lib/errors";
import { challengeInviteUrl } from "../../lib/invite";
import { colors, space } from "../../theme/tokens";

export const cordeeKey = (owner: string) => ["cordees", owner] as const;
/* i18n-dynamic: "community.cordee.error." (one sentence per server refusal code) */
const CODES = ["FEATURE_DISABLED", "CORDEE_LIMIT_3", "SOCIAL_RATE_LIMIT", "CORDEE_INVITEES"] as const;
const message = (e: unknown) => {
  const relay = Cordee.relayMessage(e) ?? Cordee.suiteMessage(e);
  if (relay) return relay;
  const raw = String((e as { message?: string })?.message ?? e ?? "");
  const k = CODES.find((x) => raw.includes(x));
  return k ? t(`community.cordee.error.${k}`) : errorMessage(e);
};

export function CordeePanel({ owner, online, friends }: { owner: string; online: boolean; friends: { id: string; name: string }[] }) {
  useLocale();
  const enabled = useServerFlag("screens.cordee");
  const qc = useQueryClient();
  const toast = useToast();
  const q = useQuery({ queryKey: cordeeKey(owner), queryFn: () => api.fetchCordees(owner), enabled: enabled && online, retry: false, staleTime: 30_000 });
  const [forming, setForming] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  if (!enabled) return null;

  async function act(id: string, fn: () => Promise<unknown>, ok?: string) {
    if (!online) return toast({ kind: "warn", title: t("community.common.connectionRequired"), message: t("community.cordee.offlineAction") });
    setBusy(id);
    try {
      await fn();
      if (ok) toast({ kind: "ok", title: ok });
      await qc.invalidateQueries({ queryKey: cordeeKey(owner) });
    } catch (e) {
      toast({ kind: "err", title: t("community.common.actionFailed"), message: message(e) });
      // A refusal often means the cordée moved on (another member took the relay first): read it again, as the website does.
      await qc.invalidateQueries({ queryKey: cordeeKey(owner) }).catch(() => {});
    } finally {
      setBusy(null);
    }
  }

  const list = q.data?.cordees ?? [];
  return (
    <View style={{ gap: space.s3 }} testID="cordee-panel">
      <T variant="eyebrow" tone="accent">{t("community.cordee.title")}</T>
      <T variant="small">{t("community.cordee.intro")}</T>
      {!online ? <T variant="small">{t("community.cordee.offline")}</T> : null}
      {q.isError ? <T variant="small">{message(q.error)}</T> : null}
      {list.map((c) => <CordeeCard key={c.id} c={c} busy={busy} act={act} owner={owner} />)}
      {online && q.isSuccess && !list.length ? <T variant="caption" tone="faint" testID="cordee-empty">{t("community.cordee.empty")}</T> : null}
      <Button small icon="plus" label={t("community.cordee.form")} onPress={() => setForming(true)} testID="cordee-new" />
      <FormSheet visible={forming} onClose={() => setForming(false)} friends={friends} busy={busy === "create"}
        onSubmit={(p) => act("create", async () => { await api.cordeeCreate(owner, p); setForming(false); }, t("community.cordee.formed"))} />
      <T variant="caption" tone="faint">{t("community.cordee.footer")}</T>
    </View>
  );
}

function CordeeCard({ c, busy, act, owner }: { c: CordeeState; busy: string | null; act: (id: string, fn: () => Promise<unknown>, ok?: string) => Promise<unknown>; owner: string }) {
  const words = Cordee.explain(c);
  const followed = Cordee.follows(c);
  return (
    <Card style={{ gap: space.s2 }} testID={`cordee-${c.id}`}>
      <View style={styles.row}>
        <T variant="title" style={{ flex: 1 }}>{words.route.name}</T>
        <T variant="caption" tone="muted">{c.status === "summited" ? t("community.cordee.summited") : c.status === "ended" ? t("community.cordee.ended") : t("community.cordee.daysShort", { n: Math.max(0, Math.ceil((new Date(c.endsAt).getTime() - Date.now()) / 86400000)) })}</T>
      </View>
      {followed ? <T variant="small" tone="muted" testID={`cordee-follows-${c.id}`}>{followed}</T> : null}
      <T variant="bodyStrong">{words.goal}</T>
      <ProgressBar value={Math.min(1, c.total / Math.max(1, c.target))} accessibilityLabel={t("community.cordee.progressLabel", { total: c.total, goal: c.target })} />
      <View style={styles.camps} accessibilityLabel={t("community.cordee.campsLabel", { camps: c.camps })}>
        {words.route.camps.map(([name], i) => (
          <View key={name} style={styles.camp}>
            <Icon name={i < c.camps ? "check" : "dot"} size={16} color={i < c.camps ? colors.cy : colors.tx3} />
            <T variant="caption" tone={i < c.camps ? "default" : "faint"}>{name}</T>
          </View>
        ))}
      </View>
      <T variant="small" testID={`cordee-mine-${c.id}`}>{words.mine}</T>
      <T variant="small" tone="muted">{words.group} {words.variety}</T>
      {words.kept ? <T variant="small" tone="muted" testID={`cordee-kept-${c.id}`}>{words.kept}</T> : null}
      {words.together ? <T variant="small" testID={`cordee-alone-${c.id}`}>{words.together}</T> : null}
      <T variant="small" tone={words.summited ? "ok" : "muted"}>{words.unlocked}</T>
      {words.next ? <T variant="caption" tone="faint">{t("community.cordee.nextCamp", { name: words.next.name, at: words.next.at })}</T> : null}
      {c.members.map((m, i) => (
        <View key={m.id ?? `m-${i}`} style={styles.row}>
          <T variant="small" style={{ flex: 1 }}>{m.me ? t("community.common.you") : m.name}{m.status === "invited" ? ` · ${t("community.cordee.invited")}` : ""}{m.families?.length ? ` · ${m.families.map((f) => Cordee.FAMILIES[f]?.label ?? f).join(", ")}` : ""}</T>
          {m.status === "joined" && m.pitches != null ? <T variant="caption" tone="muted">{m.pitches}{m.strand ? " ✓" : ""}</T> : null}
          {!m.me && m.id ? <PlayerSafetyButton target={{ userId: m.id, name: m.name, where: "cordee" }} testID={`safety-cordee-${m.id}`} /> : null}
        </View>
      ))}
      <RelayStep c={c} busy={busy} act={act} owner={owner} />
      {c.myStatus === "invited" && c.status === "active" ? (
        <View style={styles.row}>
          <Button small label={t("community.cordee.rope")} loading={busy === `j-${c.id}`} onPress={() => act(`j-${c.id}`, () => api.challengeRespond(c.id, "join"), t("community.cordee.joinedToast"))} testID={`cordee-join-${c.id}`} />
          <Button small kind="ghost" label={t("community.common.decline")} onPress={() => act(`d-${c.id}`, () => api.challengeRespond(c.id, "decline"))} />
        </View>
      ) : c.status === "summited" && c.earned ? (
        <View style={styles.row}>
          <Button small icon="medal" label={t("community.cordee.wear", { title: words.title })} loading={busy === `w-${c.id}`} onPress={() => act(`w-${c.id}`, () => api.wearTitle(owner, `cordee:${c.route}`), t("community.cordee.worn"))} testID={`cordee-wear-${c.id}`} />
          <Button small kind="secondary" icon="share" label={t("community.cordee.shareSummit")} loading={busy === `s-${c.id}`} testID={`cordee-share-${c.id}`}
            onPress={() => act(`s-${c.id}`, () => api.momentShare({ kind: "challenge", title: t("community.cordee.summitTitle", { name: words.route.name }), detail: t("community.cordee.summitDetail", { joined: c.joined, total: c.total }), visibility: "friends" }), t("community.cordee.summitShared"))} />
        </View>
      ) : c.status === "active" && c.myStatus === "joined" ? (
        <View style={styles.row}>
          {c.mine ? <Button small kind="secondary" icon="link" label={t("community.common.inviteByLink")} loading={busy === `k-${c.id}`} testID={`cordee-link-${c.id}`}
            onPress={() => act(`k-${c.id}`, async () => { const r = await api.challengeLinkCreate(c.id); await Share.share({ message: t("community.share.cordee", { url: challengeInviteUrl(r.token) }) }).catch(() => {}); })} /> : null}
          <Button small kind="ghost" label={t("community.cordee.leave")} testID={`cordee-leave-${c.id}`} onPress={() => Alert.alert(t("community.cordee.leaveTitle"), Cordee.LEAVE, [{ text: t("common.cancel"), style: "cancel" }, { text: t("community.common.leave"), style: "destructive", onPress: () => act(`l-${c.id}`, () => api.challengeRespond(c.id, "leave")) }])} />
        </View>
      ) : null}
      {c.status !== "active" ? <StoryBlock c={c} /> : null}
      {c.status !== "active" ? <SuiteBlock c={c} busy={busy} act={act} owner={owner} /> : null}
    </Card>
  );
}

/* V1.8.1 — the relay step of the pilot route: the shared state, what I can do, how the others contribute. Only the button the server
   offers (relay.can) is shown, so the member who opened the passage is never offered to receive it. No session detail is shown. */
function RelayStep({ c, busy, act, owner }: { c: CordeeState; busy: string | null; act: (id: string, fn: () => Promise<unknown>, ok?: string) => Promise<unknown>; owner: string }) {
  const toast = useToast();
  const lock = useRef(false); // a double tap sends one call
  const [handing, setHanding] = useState(false);
  const r = Cordee.relay(c);
  if (!r) return null;
  const key = `r-${c.id}`;
  /* V1.8.2 — the optional turns: take, hand over (sheet), withdraw, accept. Only those the server offers (relay.turn). */
  const turn = (action: CordeeTurn, to: string | null = null) => {
    if (lock.current) return;
    lock.current = true;
    act(key, async () => {
      const answer = await api.cordeeRelayTurn(owner, c.id, action, to);
      const words = Cordee.turnResult(answer, action);
      toast({ kind: "ok", title: words.title, message: words.message });
      if (action === "handover") setHanding(false);
    }).finally(() => { lock.current = false; });
  };
  return (
    <View style={styles.relay} testID={`cordee-relay-${c.id}`} accessibilityLabel={t("community.cordee.relayLabel", { name: r.name, state: r.status === "confirmed" ? t("community.cordee.relayDoneLower") : r.status === "opened" ? t("community.cordee.relayOpenLower") : t("community.cordee.relayToOpenLower") })}>
      <View style={styles.row}>
        <Icon name="link" size={16} color={colors.cy} />
        <T variant="bodyStrong" style={{ flex: 1 }}>{r.name}</T>
        <T variant="caption" tone={r.status === "confirmed" ? "ok" : "muted"}>{r.status === "confirmed" ? t("community.cordee.relayDone") : r.status === "opened" ? t("community.cordee.relayOpen") : t("community.cordee.relayToOpen")}</T>
      </View>
      <View style={styles.wrap}>
        {r.steps.map((s) => (
          <View key={s.id} style={styles.camp}>
            <Icon name={s.done ? "check" : "dot"} size={16} color={s.done ? colors.cy : colors.tx3} />
            <T variant="caption" tone={s.done ? "default" : "faint"}>{s.label}</T>
          </View>
        ))}
      </View>
      <T variant="small" testID={`cordee-relay-shared-${c.id}`}>{r.shared}</T>
      {r.holder ? <T variant="small" testID={`cordee-relay-holder-${c.id}`}>{r.holder}</T> : null}
      {r.handover ? <T variant="small" testID={`cordee-relay-handover-${c.id}`}>{r.handover}</T> : null}
      <T variant="small" tone="muted" testID={`cordee-relay-mine-${c.id}`}>{r.mine}</T>
      {r.can && r.label ? (
        <Button small label={r.label} loading={busy === key} disabled={busy !== null} testID={`cordee-relay-${r.can}-${c.id}`}
          onPress={() => {
            if (lock.current) return;
            lock.current = true;
            const action = r.can!;
            act(key, async () => {
              const answer = await api.cordeeRelay(owner, c.id, action);
              const words = Cordee.relayResult(answer, action);
              toast({ kind: "ok", title: words.title, message: words.message });
            }).finally(() => { lock.current = false; });
          }} />
      ) : null}
      {r.turns.length ? (
        <View style={styles.row}>
          {r.turns.map((t) => (
            <Button key={t.action} small kind={t.action === "accept" && !r.can ? "primary" : "secondary"} label={t.label} loading={busy === key} disabled={busy !== null}
              testID={`cordee-turn-${t.action}-${c.id}`} onPress={() => (t.action === "handover" ? setHanding(true) : turn(t.action))} />
          ))}
        </View>
      ) : null}
      {r.turns.some((t) => t.action === "take") ? <T variant="caption" tone="faint">{t("community.cordee.takeHint", { hours: Cordee.RULE.holdHours })}</T> : null}
      {r.status === "waiting" ? <T variant="caption" tone="faint">{r.intro}</T> : null}
      <HandoverSheet visible={handing} onClose={() => setHanding(false)} choices={r.choices} busy={busy === key} onSubmit={(to) => turn("handover", to)} id={c.id} />
    </View>
  );
}

/* V1.8.2 — passer la main: to the whole cordée (the first member who accepts) or to one member the server allows. No reason is asked. */
function HandoverSheet({ visible, onClose, choices, busy, onSubmit, id }: { visible: boolean; onClose: () => void; choices: { id: string; name: string }[]; busy: boolean; onSubmit: (to: string | null) => void; id: string }) {
  const [to, setTo] = useState<string | null>(null);
  return (
    <Sheet visible={visible} onClose={onClose} title={t("community.cordee.handover")} footer={<Button label={t("community.cordee.handover")} loading={busy} onPress={() => onSubmit(to)} testID={`cordee-handover-submit-${id}`} />}>
      <T variant="small" tone="muted">{t("community.cordee.handoverHint", { hours: Cordee.RULE.offerHours })}</T>
      <T variant="bodyStrong">{t("community.cordee.toWhom")}</T>
      <View style={styles.wrap}>
        <Chip label={t("community.cordee.everyone")} selected={to === null} onPress={() => setTo(null)} testID={`cordee-handover-all-${id}`} />
        {choices.map((m) => <Chip key={m.id} label={m.name} selected={to === m.id} onPress={() => setTo(m.id)} testID={`cordee-handover-to-${m.id}`} />)}
      </View>
    </Sheet>
  );
}

function FormSheet({ visible, onClose, friends, busy, onSubmit }: { visible: boolean; onClose: () => void; friends: { id: string; name: string }[]; busy: boolean; onSubmit: (p: { route: CordeeRouteId; pace: CordeePace; days: number; invitees: string[] }) => void }) {
  const [route, setRoute] = useState<CordeeRouteId>("aube");
  const [pace, setPace] = useState<CordeePace>("reguliere");
  const [days, setDays] = useState(14);
  const [invitees, setInvitees] = useState<string[]>([]);
  const share = Cordee.share(pace, days);
  const toggle = (id: string) => setInvitees((v) => (v.includes(id) ? v.filter((x) => x !== id) : v.length >= 7 ? v : [...v, id]));
  return (
    <Sheet visible={visible} onClose={onClose} title={t("community.cordee.form")} footer={<Button label={t("community.cordee.formSubmit")} loading={busy} onPress={() => onSubmit({ route, pace, days, invitees })} testID="cordee-submit" />}>
      <T variant="bodyStrong">{t("community.cordee.route")}</T>
      <View style={styles.wrap}>{Object.values(Cordee.ROUTES).map((r) => <Chip key={r.id} label={r.name} selected={route === r.id} onPress={() => setRoute(r.id)} testID={`cordee-route-${r.id}`} />)}</View>
      <T variant="caption" tone="muted">{Cordee.ROUTES[route].intro}</T>
      <T variant="bodyStrong">{t("community.cordee.pace")}</T>
      <View style={styles.wrap}>{Object.values(Cordee.PACES).map((p) => <Chip key={p.id} label={p.label} selected={pace === p.id} onPress={() => setPace(p.id)} testID={`cordee-pace-${p.id}`} />)}</View>
      <T variant="caption" tone="muted">{Cordee.PACES[pace].text}</T>
      <T variant="bodyStrong">{t("community.cordee.duration")}</T>
      <View style={styles.wrap}>{Cordee.DAYS.map((d) => <Chip key={d} label={t("community.cordee.days", { n: d })} selected={days === d} onPress={() => setDays(d)} testID={`cordee-days-${d}`} />)}</View>
      <T variant="caption" tone="faint" testID="cordee-preview">{[t("community.cordee.preview", { share, cap: Cordee.cap(share) })] /* one child in a list, as the line had before C2 */}</T>
      <T variant="bodyStrong">{t("community.cordee.inviteFriends")}</T>
      {friends.length ? <View style={styles.wrap}>{friends.map((f) => <Chip key={f.id} label={f.name} selected={invitees.includes(f.id)} onPress={() => toggle(f.id)} testID={`cordee-invite-${f.id}`} />)}</View>
        : <T variant="caption" tone="faint">{t("community.cordee.inviteLater")}</T>}
    </Sheet>
  );
}

/* V1.8.3 — the finished cordée stays closed and readable: its story, as the server tells it (shareable steps and group decisions only). */
function StoryBlock({ c }: { c: CordeeState }) {
  const lines = Cordee.story(c);
  if (!lines.length) return null;
  return (
    <View style={styles.relay} testID={`cordee-story-${c.id}`}>
      <View style={styles.row}><Icon name="route" size={16} color={colors.cy} /><T variant="bodyStrong" style={{ flex: 1 }}>{t("community.cordee.story")}</T></View>
      {lines.map((l, i) => (
        <View key={`${l.kind}-${i}`} style={styles.camp}>
          <Icon name={l.kind === "summit" || l.kind === "suite" ? "check" : "dot"} size={16} color={colors.cy} />
          <T variant="small" style={{ flex: 1 }} testID={`cordee-story-${c.id}-${i}`}>{l.text}</T>
        </View>
      ))}
    </View>
  );
}

/* V1.8.3 — « Repartir ensemble »: the proposals of a new route (who accepted under the Cordée rule, refusals as a count), the answers the
   server offers (proposal.turn), and proposing a route at the suggested pace. Behind screens.cordee_suite; withdrawing stays possible. */
function SuiteBlock({ c, busy, act, owner }: { c: CordeeState; busy: string | null; act: (id: string, fn: () => Promise<unknown>, ok?: string) => Promise<unknown>; owner: string }) {
  const flag = useServerFlag("screens.cordee_suite");
  const toast = useToast();
  const lock = useRef(false); // a double tap sends one call
  const [proposing, setProposing] = useState(false);
  const s = Cordee.suite(c);
  if (!s) return null;
  const proposals = flag ? s.proposals : s.proposals.filter((p) => p.actions.some((a) => a.action === "withdraw"));
  if (!flag && !proposals.length) return null;
  const key = `u-${c.id}`;
  const run = (action: "propose" | CordeeSuiteAction, p: { suite?: string; route?: CordeeRouteId; pace?: CordeePace; days?: number }) => {
    if (lock.current) return;
    lock.current = true;
    act(key, async () => {
      const answer = await api.cordeeSuite(owner, c.id, action, p);
      const words = Cordee.suiteResult(answer, action);
      toast({ kind: "ok", title: words.title, message: words.message });
      if (action === "propose") setProposing(false);
    }).finally(() => { lock.current = false; });
  };
  return (
    <View style={styles.relay} testID={`cordee-suite-${c.id}`}>
      <View style={styles.row}><Icon name="link" size={16} color={colors.cy} /><T variant="bodyStrong" style={{ flex: 1 }}>{s.title}</T></View>
      {flag ? <T variant="small" tone="muted" testID={`cordee-suite-hint-${c.id}`}>{s.hint}</T> : null}
      {flag && s.choice ? <T variant="small" testID={`cordee-suite-choice-${c.id}`}>{s.choice}</T> : null}
      {proposals.map((p) => (
        <View key={p.id} style={styles.proposal} testID={`cordee-proposal-${p.id}`}>
          <T variant="bodyStrong">{p.title}</T>
          <T variant="caption" tone="muted">{p.by}</T>
          <T variant="small" testID={`cordee-proposal-counts-${p.id}`}>{p.counts}</T>
          {p.accepted ? <T variant="small" testID={`cordee-proposal-accepted-${p.id}`}>{p.accepted}</T> : null}
          {p.mine ? <T variant="small" tone="muted" testID={`cordee-proposal-mine-${p.id}`}>{p.mine}</T> : null}
          {p.actions.length ? (
            <View style={styles.row}>
              {p.actions.map((a) => (
                <Button key={a.action} small kind={a.action === "accept" ? "primary" : a.action === "withdraw" ? "ghost" : "secondary"} label={a.label}
                  loading={busy === key} disabled={busy !== null} testID={`cordee-proposal-${a.action}-${p.id}`} onPress={() => run(a.action, { suite: p.id })} />
              ))}
            </View>
          ) : null}
        </View>
      ))}
      {flag && s.can ? <Button small icon="plus" label={s.label} onPress={() => setProposing(true)} testID={`cordee-suite-propose-${c.id}`} /> : null}
      <ProposeSheet visible={proposing} onClose={() => setProposing(false)} c={c} suggested={s.pace} busy={busy === key} onSubmit={(p) => run("propose", p)} />
    </View>
  );
}

function ProposeSheet({ visible, onClose, c, suggested, busy, onSubmit }: { visible: boolean; onClose: () => void; c: CordeeState; suggested: CordeePace; busy: boolean; onSubmit: (p: { route: CordeeRouteId; pace: CordeePace; days: number }) => void }) {
  const previous = c.suite?.previous;
  const [route, setRoute] = useState<CordeeRouteId>(c.route === "aube" ? "marees" : "aube");
  const [pace, setPace] = useState<CordeePace>(suggested);
  const [days, setDays] = useState<number>(previous?.days && Cordee.DAYS.includes(previous.days) ? previous.days : 14);
  return (
    <Sheet visible={visible} onClose={onClose} title={Cordee.SUITE.labels.propose} footer={<Button label={t("community.cordee.propose")} loading={busy} onPress={() => onSubmit({ route, pace, days })} testID={`cordee-suite-submit-${c.id}`} />}>
      <T variant="small" tone="muted">{t("community.cordee.proposeHint", { name: Cordee.ROUTES[c.route].name })}</T>
      <T variant="bodyStrong">{t("community.cordee.route")}</T>
      <View style={styles.wrap}>{Object.values(Cordee.ROUTES).map((r) => <Chip key={r.id} label={r.name} selected={route === r.id} onPress={() => setRoute(r.id)} testID={`cordee-suite-route-${r.id}`} />)}</View>
      <T variant="bodyStrong">{t("community.cordee.pace")}</T>
      <View style={styles.wrap}>{Object.values(Cordee.PACES).map((p) => <Chip key={p.id} label={p.id === suggested ? t("community.cordee.paceSuggested", { pace: p.label }) : p.label} selected={pace === p.id} onPress={() => setPace(p.id)} testID={`cordee-suite-pace-${p.id}`} />)}</View>
      <T variant="caption" tone="muted">{Cordee.PACES[pace].text}{previous?.pace === pace ? ` ${t("community.cordee.samePace")}` : ""}</T>
      <T variant="bodyStrong">{t("community.cordee.duration")}</T>
      <View style={styles.wrap}>{Cordee.DAYS.map((d) => <Chip key={d} label={t("community.cordee.days", { n: d })} selected={days === d} onPress={() => setDays(d)} testID={`cordee-suite-days-${d}`} />)}</View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: space.s2, flexWrap: "wrap" },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: space.s2 },
  camps: { flexDirection: "row", flexWrap: "wrap", gap: space.s2 },
  camp: { flexDirection: "row", alignItems: "center", gap: 4, minWidth: "45%" },
  relay: { gap: space.s2, padding: space.s3, borderWidth: 1, borderColor: colors.line, borderRadius: 8 },
  proposal: { gap: 4, padding: space.s2, borderLeftWidth: 2, borderLeftColor: colors.cy },
});
