/* The result of a session (L2, SEA-21 to SEA-25), one screen, in this order: the route or the sport, one large measure and three others at
   most, one useful sentence or nothing, the XP, the beacon if it moved, « Terminer ». Nothing is shown as gained before the server's answer. */
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useEffect, useMemo, useRef, useState } from "react";
import { ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useSessionInterstitial } from "../../ads/useSessionInterstitial";
import { BeaconMoment, type Beacon } from "../../components/BeaconMoment";
import { useNomAvant } from "../../components/ChoisirNom";
import { Signe } from "../../components/Crest";
import { Icon } from "../../components/Icon";
import { BlocPersonnage, bilanDe, ScenePersonnage } from "../../components/Personnage";
import { RouteTrace } from "../../components/RouteTrace";
import { SummitRange } from "../../components/SummitRange";
import { useToast } from "../../components/Toast";
import { Format, GrandeScene, Sports, SyncState, Training, type PersonnageScene } from "../../core";
import { beatenRecord, recordText, sessionMetrics } from "../../core/moment";
import { sessionStory } from "../../core/shareStory";
import type { TrainingLog } from "../../core/types";
import { momentShare } from "../../data/api";
import { useAuth, useOwner } from "../../data/auth";
import { dit } from "../../core/atlas";
import { useAtlasBilan, useAtlasOuvert } from "../../data/atlas";
import { useAdventure, useAdventureAction, useLogs, usePrefs, useProfile } from "../../data/hooks";
import { dedans, ideeAtlas } from "../atlas/jeu";
import { useMomentHameau, type MomentHameau } from "../../data/hameauMoment";
import { useLiveSettlement } from "../../data/live";
import { usePersonnage } from "../../data/personnage";
import { useQueue } from "../../data/queue";
import { useReceipt } from "../../data/receipts";
import { partagerAvecTrace, usePartageTrace, type ChoixTrace } from "../../data/tracesAmis";
import { t } from "../../i18n";
import { readAutoShare } from "../../lib/community";
import { errorMessage } from "../../lib/errors";
import { haptic } from "../../lib/haptics";
import { queryClient } from "../../data/queryClient";
import { useOnline } from "../../lib/network";
import { noter } from "../../lib/premiereSemaine";
import { recordLabel } from "../../lib/recordBook";
import { beaconNear, firstSentence, isOld, measuresFor, resultBeacon, resultSentence, resultSuccess, resultXp, successRange, type BeaconStep } from "../../lib/result";
import { maybeAskForReview } from "../../lib/review";
import { CarteApercu, useSuite, type Trace } from "../../components/CarteApercu";
import { useCarte } from "../../data/carte";
import { sessionRoute } from "../../lib/storyRoute";
import type { RootParams } from "../../navigation/types";
import { CoachQuestion } from "./CoachQuestion";
import { PartageTrace } from "./PartageTrace";
import type { ApercuTrace } from "../../core/traceAmis";
import { SpaceProvider } from "../../theme/space";
import { teinte } from "../../theme/teintes";
import { colors, layout, radius } from "../../theme/tokens";
import { Button, FillContext, IconButton } from "../../ui/Button";
import { Banner, ListRow, Sport } from "../../ui/Rows";
import { LocalSheet } from "../../ui/Sheet";
import { Figure, InkContext, LARGE, Txt } from "../../ui/Txt";
import { nomSeance } from "../../lib/structure";

const autoShared = new Set<string>();
/** How long « Terminer » leaves a beacon that is being lit. */
const WAIT_MS = 2500;
const DOUBLE_MS = 500;

export function SessionResultScreen({ navigation, route }: NativeStackScreenProps<RootParams, "SessionResult">) {
  const { eventId, stored } = route.params;
  const owner = useOwner();
  const { isDiscovery } = useAuth();
  const insets = useSafeAreaInsets();
  const { width, height, fontScale } = useWindowDimensions();
  const online = useOnline();
  const toast = useToast();
  const receipt = useReceipt(owner, eventId);
  const queue = useQueue();
  const { logs, archived, coverage } = useLogs();
  const prefs = usePrefs();
  const profile = useProfile().data;
  const adventureQuery = useAdventure();
  const action = useAdventureAction();
  const [shared, setShared] = useState(false);
  const nommer = useNomAvant(owner);
  const [choosing, setChoosing] = useState(false);
  const [trace, setTrace] = useState<ApercuTrace | null>(null);
  const [finishing, setFinishing] = useState(false);
  /** `leaves`: asked by « Terminer », so « Continuer » goes home; from « Voir », it only closes. */
  const [celebrating, setCelebrating] = useState<{ beacon: Beacon; leaves: boolean } | null>(null);
  /** The beacon this session lights: the call the website and the World screen make, started by itself. The server keeps the last word. */
  const [claim, setClaim] = useState<{ step: BeaconStep; state: "sending" | "lit" | "failed" } | null>(null);
  const [track, setTrack] = useState<Trace | null | "none">(null);
  const suite = useSuite(useCarte(), track === "none" ? null : track);

  const queued = queue.owner === owner ? queue.items.find((i) => i.payload.details.client_event_id === eventId) : undefined;
  const payload = queued?.payload ?? (stored?.owner === owner && stored.payload.details.client_event_id === eventId ? stored.payload : undefined);
  const localLog = useMemo<TrainingLog | null>(() => payload ? { ...payload, id: eventId, client_event_id: eventId, cat: payload.category, xp: 0 } : null, [payload, eventId]);
  const log = logs.find((l) => l.client_event_id === eventId || l.id === eventId) ?? localLog;
  const status = receipt || (log && log.syncStatus === "confirmed") ? "confirmed" : queued?.status === "error" ? "error" : "pending";
  const historical = Boolean(log?.details?.historical);
  const old = !!log && isOld(log);
  const held = Boolean(receipt?.reward_held);

  // Accueil asks « Ta prochaine séance, c'est quand ? » after a session, even one dated yesterday (R8).
  useEffect(() => { noter(queryClient, owner); }, [owner, eventId]);

  // One tactile "done" when the server confirms, not on every re-render.
  const confirmedOnce = useRef(false);
  useEffect(() => {
    if (status === "confirmed" && !confirmedOnce.current) {
      confirmedOnce.current = true;
      haptic("success");
    }
  }, [status]);

  // After-session advertising: counted only when the server confirmed a non-historical session; shown (if ever) at "Terminer", never delaying it.
  const maybeAd = useSessionInterstitial(eventId, status === "confirmed", !!log && !historical);
  useLiveSettlement(owner, eventId, Boolean(((payload ?? log)?.details as { live?: unknown } | undefined)?.live), status === "confirmed");

  const traced = Boolean(log?.details?.gpxStats);
  const routeId = queued?.gpsRouteId;
  useEffect(() => {
    if (!traced) return;
    let alive = true;
    void sessionRoute(owner, eventId, routeId).then((found) => { if (alive) setTrack((now) => found ?? (now && now !== "none" ? now : "none")); });
    return () => { alive = false; };
    // Once per session: the queue empties itself while this screen is open, the route it held is already drawn.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [traced, owner, eventId]);

  const atlas = useAtlasOuvert(), bilan = useAtlasBilan(atlas && status === "confirmed", log, logs);
  // F23: what this session changed on the character. The scene is taken from the journal while it is open, so it survives the memory it writes.
  const vuePersonnage = usePersonnage();
  const personnage = useMemo(() => (vuePersonnage && log && status !== "error" ? bilanDe(vuePersonnage, log, logs, status === "confirmed") : null), [vuePersonnage, log, logs, status]);
  const [scene, setScene] = useState<PersonnageScene | null>(null), jouee = useRef(false);
  // What is earned is kept at once, except the piece this screen is about to show.
  useEffect(() => { if (personnage && personnage.genre !== "attente" && !personnage.scene) vuePersonnage?.retenir(); }, [personnage, vuePersonnage]);
  // F24: the hamlet, optional. Like the character: nothing before the server's answer, then what was said stays, unless the session is refused or deleted.
  const comptee = !!log && (status === "confirmed" || isDiscovery) && status !== "error" && logs.some((l) => (l.client_event_id ?? l.id) === (log.client_event_id ?? log.id));
  const vie = useMomentHameau(comptee ? log : null, logs), tenu = useRef<MomentHameau | null>(null), [village, setVillage] = useState<MomentHameau | null>(null);
  tenu.current = comptee ? tenu.current ?? vie : null;
  const hameau = tenu.current;
  const record = useMemo(() => (log && status === "confirmed" ? beatenRecord(logs, log) : null), [logs, log, status]);
  const shareId = receipt?.log_id ?? (log?.syncStatus === "confirmed" ? log.id : null);
  // F41: a drawing is offered for an ordinary session only; a record keeps its figure, which would give the length of what is hidden.
  const demanderTrace = usePartageTrace(owner, log && !record ? shareId : null, choosing);
  // F7: a success is seen before it is read. Refused, deleted or corrected, the session keeps none: everything follows the journal.
  const { success, sentence, measures } = useMemo(() => {
    const o = { logs, week: { target: prefs.weeklyGoalSessions, pauses: prefs.cadencePauses } }, told = log && status !== "error";
    const success = told ? resultSuccess(log, o) : null;
    return { success, sentence: success?.sentence ?? (told ? resultSentence(log, o) : null) ?? (log && status === "confirmed" && coverage?.complete ? firstSentence(log, [...logs, ...archived], true) : null), measures: log ? measuresFor(log, success) : [] };
  }, [log, logs, archived, coverage, status, prefs.weeklyGoalSessions, prefs.cadencePauses]);
  // The window may be shorter than the design: the range gives its height back first, so the screen still holds without scrolling.
  const rangeHeight = success ? Math.round(Math.max(success.record ? 84 : 68, Math.min(success.record ? 150 : 110, height * (success.record ? 0.17 : 0.13)))) : 0;
  const range = useMemo(() => (success ? successRange(success, logs, { largeur: width, hauteur: rangeHeight }) : []), [success, logs, width, rangeHeight]);

  const snapshot = adventureQuery.data;
  const fresh = adventureQuery.isFetchedAfterMount && !adventureQuery.isFetching && !adventureQuery.isError;
  const step = resultBeacon({ logId: receipt?.log_id ?? log?.id, owner, status, held, historical: old, fresh, snapshot });
  const lighting = useRef(false);
  useEffect(() => {
    // N6: once the Atlas is open, no beacon of the old Adventure is asked for: the passage has already counted it.
    if (atlas || !step?.ready || !online || lighting.current) return;
    lighting.current = true;
    setClaim({ step, state: "sending" });
    action.mutateAsync({ action: "claim", params: { world: step.world, chapter: step.number } })
      .then(() => setClaim({ step, state: "lit" }), () => setClaim({ step, state: "failed" }));
  }, [step, online, action, atlas]);

  // C3: with « Partager mes séances automatiquement » on, a confirmed session reaches friends' moments once, without a tap.
  const shareRef = useRef<(() => Promise<void>) | null>(null);
  const autoTried = useRef(false);
  const canShareWithFriends = status === "confirmed" && !!log && !historical && online && !shared;
  const canAutoShare = canShareWithFriends && !autoShared.has(eventId);
  useEffect(() => {
    if (!canAutoShare || autoTried.current) return;
    autoTried.current = true;
    readAutoShare(owner).then((on) => {
      if (!on || autoShared.has(eventId)) return;
      autoShared.add(eventId);
      return shareRef.current?.();
    }).catch(() => {});
  }, [canAutoShare, owner, eventId]);

  /** The server has not yet said what this session does to a beacon it could light. */
  const answered = claim ? claim.state !== "sending" : !!step || !snapshot || (status === "confirmed" && (fresh || adventureQuery.isError));
  const waiting = useRef(false), linking = useRef(false);
  waiting.current = !atlas && online && status !== "error" && !old && !held && !answered && (!!claim || beaconNear(snapshot, owner));
  const lit = useRef<Beacon | null>(null);
  lit.current = claim?.state === "lit" ? { world: claim.step.world, number: claim.step.number } : null;
  const celebrated = useRef(false);
  const alive = useRef(true), busy = useRef(false), left = useRef(false), opened = useRef(Date.now());
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  if (!log)
    return (
      <View style={[styles.root, { paddingTop: insets.top + 32, paddingHorizontal: layout.margin, gap: 16 }]}>
        <Txt as="section">{receipt ? t("session.reveal.confirmed") : t("session.detail.notFound")}</Txt>
        <Button label={t("session.result.backHome")} onPress={() => navigation.navigate("Tabs", { screen: "QG" })} />
      </View>
    );

  async function partager(avec: ChoixTrace | null) {
    const logId = shareId;
    if (!log || !logId) return;
    const rec = record, mots = {
      title: rec ? t("session.result.shareRecordTitle", { sport: nomSeance(log), record: recordLabel(rec).toLowerCase(), value: recordText(rec) }) : `${nomSeance(log)}, ${sessionMetrics(log).filter(([k]) => k !== t("session.metric.rpe")).slice(0, 3).map(([, v]) => v).join(", ")}`,
      detail: rec?.previous ? t("session.result.before", { value: recordText(rec, rec.previous.value) }) : null,
      sport: log.sport,
      logId,
    };
    await (avec ? partagerAvecTrace(owner, avec, mots) : momentShare({ kind: rec ? "record" : "session", ...mots, visibility: "friends" }));
    setShared(true);
    toast({ kind: "ok", title: t("session.result.shared") });
  }
  async function shareWithFriends() {
    try { await partager(null); } catch (e) {
      toast({ kind: "err", title: t("session.result.shareFailed"), message: errorMessage(e) });
    }
  }
  shareRef.current = shareWithFriends;

  // « Partager » (before V2): the story card opens on its preview, where the person chooses what it shows. It takes only what this
  // screen already shows: the measures, the discipline's own fields, a record set by this session, its week and its route.
  function openStory() {
    if (!log) return;
    setChoosing(false);
    navigation.navigate("ShareStory", { kind: "session", input: sessionStory(log, { logs, name: profile?.username ?? null }) });
  }

  function leave() {
    if (left.current) return;
    left.current = true;
    const newRecord = !!record;
    const confirmedSessions = logs.filter((l) => l.syncStatus === "confirmed" || !l.syncStatus).length;
    // One overlay at most: no interstitial after a new record, a lit beacon or a piece of the character, and no Play rating request when an interstitial was shown
    // (the ad decision is taken at once, without waiting; the navigation below never waits for either).
    void maybeAd({ celebrate: newRecord || !!lit.current || jouee.current })
      .catch(() => false)
      .then((adShown) => {
        // AUD-13: a rare Play rating request at a proud moment (new record or tenth session), never for an unconfirmed or historical one.
        if (!adShown && status === "confirmed" && log) void maybeAskForReview(owner, { confirmedSessions, newRecord, historical });
      });
    navigation.navigate("Tabs", { screen: "QG" });
  }

  async function finish() {
    // The screen opens under the finger that has just kept the session, and one touch is enough: a second one does nothing.
    if (busy.current || Date.now() - opened.current < DOUBLE_MS) return;
    busy.current = true;
    const holds = () => waiting.current || linking.current;
    if (holds()) {
      setFinishing(true);
      for (const start = Date.now(); holds() && alive.current && Date.now() - start < WAIT_MS;) await new Promise((go) => setTimeout(go, 60));
      if (!alive.current) return;
      setFinishing(false);
    }
    busy.current = false;
    // One big scene per session, chosen in a fixed order (core/web/grande-scene.js); what is not shown already has its line here.
    if (celebrated.current || jouee.current) return leave();
    const { grande } = GrandeScene.choisir({ sommet: !atlas && !!lit.current, personnage: !!personnage?.scene, hameau: !!hameau?.Scene });
    if (grande?.quoi === "sommet" && celebrate(true)) return;
    jouee.current = !!grande;
    if (grande?.quoi === "personnage" && personnage?.scene) { vuePersonnage?.retenir({ vue: true, etat: personnage.scene.etat }); setScene(personnage.scene); return; }
    if (grande?.quoi === "hameau" && hameau) { hameau.vu?.(); setVillage(hameau); return; }
    leave();
  }

  /** The beacon is celebrated once: by « Terminer », or before it by « Voir ». */
  function celebrate(leaves: boolean): boolean {
    if (atlas || !lit.current || (leaves && celebrated.current)) return false;
    celebrated.current = true;
    setCelebrating({ beacon: lit.current, leaves });
    return true;
  }

  const [lead, ...others] = measures;
  const named = lead && !["distance", "duration"].includes(lead.id);
  const when = Format.dateKey(Training.shown(log)) === Format.dateKey(new Date()) ? Format.time(Training.shown(log)) : Format.relativeDay(Training.shown(log));
  const xp = status === "error" ? null : resultXp({ log, status, online, visitor: isDiscovery, receipt });
  const drawn = traced && track !== "none" && !(isDiscovery && height < 700);
  const beacon = claim ? { title: claim.state === "lit" ? t("entry.result.lit", { number: claim.step.number }) : claim.step.title, note: claim.state === "lit" ? t("entry.result.see") : claim.state === "failed" ? t("entry.result.toLight") : claim.step.note } : step?.ready ? { title: step.title, note: t("entry.result.toLight") } : step;
  // The Atlas is open (N5): what this session gives it takes the place of the beacon, which still lights, in silence.
  const elan = !bilan ? null : { title: dit("bilan.gain", { n: bilan.n }), note: bilan.quoi ? dit("bilan.quoi", { quoi: dedans(ideeAtlas(bilan.quoi)) }) : dit("bilan.voir") };
  const seeBeacon = claim?.state === "lit" ? () => { celebrate(false); } : (claim?.state === "failed" || (step?.ready && !claim)) ? () => navigation.navigate("World", { id: (claim?.step ?? step!).world }) : undefined;
  const deferred = Boolean((queued as { deferred?: boolean } | undefined)?.deferred);
  const correctable = !!queued && SyncState.replaceable(queued);
  // The account to create and the refusal take the room of a part of the route: the screen still holds without scrolling.
  const top = drawn ? Math.max(insets.top + 80, Math.min(250, Math.round(height * (isDiscovery ? 0.16 : status === "error" ? 0.2 : 0.3)))) : 0;
  const ink = success?.record ? colors.tx : undefined;
  const ground = teinte(Sports.familyOf(log.sport)) ?? colors.bg2;
  const share = status === "error" ? null : <View style={[styles.share, { backgroundColor: colors.bg }]}><IconButton icon="share" color={ink ?? colors.tx} label={t("entry.result.share")} onPress={canShareWithFriends ? () => setChoosing(true) : openStory} testID="result-share" /></View>;

  return (
    <SpaceProvider space="seance">
      <View style={styles.root} testID="result">
        <ScrollView contentContainerStyle={{ flexGrow: 1, paddingBottom: 16 }}>
          <InkContext.Provider value={ink ?? null}>
            <FillContext.Provider value={colors.bg}>
              <View style={[styles.top, { backgroundColor: ink ? colors.bg : ground }]} testID={success ? `result-success-${success.kind}` : undefined}>
                {drawn ? <View>{suite ? <CarteApercu suite={suite} height={top} top={insets.top} /> : <RouteTrace track={track?.track ?? null} height={top} top={insets.top} ink={ink} />}<View style={[styles.over, { top: insets.top + 8 }]}>{share}</View></View> : null}
                <View style={[styles.column, styles.said]}>
                  {drawn ? null : <View style={[styles.head, styles.said, { marginTop: insets.top + 12 }]}><Sport icon={Sports.iconOf(log.sport)} family={Sports.familyOf(log.sport)} large ink={ink ? colors.am : undefined} />{share}</View>}
                  <Txt as="secondary" accessibilityRole="header">{`${nomSeance(log)}, ${when}`}</Txt>
                  {lead ? (
                    <View accessible accessibilityLabel={`${lead.name}, ${lead.value}${lead.unit ? ` ${lead.unit}` : ""}`} testID="result-measure">
                      <Figure size={lead.value.length + lead.unit.length > 7 ? "big" : success?.record ? "giant" : "huge"} value={lead.value} unit={lead.unit} color={success?.record ? colors.am : undefined} />
                      {named ? <Txt as="secondary">{lead.name}</Txt> : null}
                    </View>
                  ) : null}
                  {others.length ? (
                    <View style={styles.measures} testID="result-measures">
                      {others.map((m) => (
                        <View key={m.id} accessible accessibilityLabel={`${m.name}, ${m.value}${m.unit ? ` ${m.unit}` : ""}`}>
                          <Figure value={m.value} unit={m.unit} />
                          <Txt as="secondary">{m.name}</Txt>
                        </View>
                      ))}
                    </View>
                  ) : null}
                  {sentence ? <Txt style={{ marginTop: 18 }} testID="result-sentence"><Txt as="row">{sentence.strong}</Txt>{sentence.rest}</Txt> : null}
                </View>
                {success ? <View style={{ marginTop: 14 }}><SummitRange key={success.kind} range={range} kind={success.kind} width={width} height={rangeHeight} /></View> : null}
              </View>
            </FillContext.Provider>
          </InkContext.Provider>
          <View style={[styles.column, { paddingTop: success ? 8 : 0 }]}>
            {status === "error" ? (
              <View style={styles.after} testID="result-refused">
                <Banner text={deferred ? t("entry.result.leavesAlone") : [t("entry.result.refused"), queued?.reason ? t("entry.result.reason", { reason: queued.reason }) : ""].filter(Boolean).join(" ")} />
                {correctable ? <Button kind="secondary" label={t("entry.result.correct")} onPress={() => navigation.navigate("SessionForm", { sport: log.sport, duplicateOf: eventId, replaces: queued!.key })} testID="result-correct" />
                  : <Button kind="secondary" label={t("entry.result.sessions")} onPress={() => navigation.replace("Pending")} testID="result-pending" />}
              </View>
            ) : (
              <View style={{ marginTop: 10 }} accessibilityLiveRegion="polite">
                {xp ? <ListRow visual={<Icon name="ascent" size={24} color={colors.tx} />} title={xp.title} note={xp.note || undefined} last={atlas ? !elan : !beacon} onPress={status === "pending" ? () => navigation.navigate("Pending") : undefined} testID="result-xp" /> : null}
                {atlas ? elan ? <ListRow visual={<Icon name="compass" size={24} color={colors.tx} />} title={elan.title} note={elan.note} last onPress={() => navigation.navigate("Tabs", { screen: "Adventure" })} testID="result-atlas" /> : null
                  : beacon ? <ListRow visual={claim?.state === "lit" ? <Signe cle={`${claim.step.world}-${claim.step.number}`} /> : <Icon name="compass" size={24} color={colors.tx} />} title={beacon.title} note={beacon.note} last onPress={seeBeacon} testID="result-beacon" /> : null}
                {hameau ? <ListRow visual={<Icon name="home" size={24} color={colors.tx} />} title={hameau.ligne} detail={hameau.detail} last testID="result-hameau" /> : null}
                {personnage && vuePersonnage ? <BlocPersonnage bilan={jouee.current && scene ? { genre: "gagne", etat: scene.etat, scene } : personnage} look={vuePersonnage.look} attente={vuePersonnage.attente} /> : null}
              </View>
            )}
            {isDiscovery || historical ? null : <CoachQuestion owner={owner} id={receipt?.log_id ?? log.id} sport={log.sport} date={log.date} ready={status === "confirmed"} sending={linking} />}
            {isDiscovery && status !== "error" ? (
              <View style={styles.after} testID="result-account">
                <Txt>{t("entry.result.account")}</Txt>
                <Button kind="secondary" label={t("entry.result.create")} onPress={() => navigation.navigate("SaveAccount")} testID="result-create" />
              </View>
            ) : null}
          </View>
        </ScrollView>
        <View style={[styles.foot, { paddingBottom: insets.bottom + (fontScale > LARGE ? 12 : 20) }]}>
          <View style={styles.width}><Button session label={t("entry.result.done")} loading={finishing} onPress={finish} testID="result-done" /></View>
        </View>
        <LocalSheet visible={choosing} onClose={() => setChoosing(false)} title={t("entry.result.share")}>
          <ListRow visual={<Icon name="share" size={24} color={colors.tx} />} title={t("entry.result.image")} detail={t("entry.result.imageDetail")} onPress={openStory} testID="share-image" />
          <ListRow visual={<Icon name="group" size={24} color={colors.tx} />} title={t("entry.result.friends")} detail={t("entry.result.friendsDetail")} last onPress={async () => { setChoosing(false); if (!(await nommer())) return; const d = await demanderTrace(); if (d) setTrace(d); else void shareWithFriends(); }} testID="share-friends" />
        </LocalSheet>
        <PartageTrace apercu={trace} onShare={partager} onClose={() => setTrace(null)} />
        {scene && vuePersonnage ? <ScenePersonnage scene={scene} look={vuePersonnage.look} onClose={() => setScene(null)} onContinue={() => { setScene(null); leave(); }} /> : null}
        {village?.Scene ? <village.Scene onClose={() => setVillage(null)} onContinue={() => { setVillage(null); leave(); }} /> : null}
        {celebrating ? <BeaconMoment beacon={celebrating.beacon} onClose={() => setCelebrating(null)} onContinue={() => { const { leaves } = celebrating; setCelebrating(null); if (leaves) leave(); }} /> : null}
      </View>
    </SpaceProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  /** The colour of the sport takes the room nothing else asks for. */
  top: { flexGrow: 1, paddingBottom: 20 },
  said: { flexGrow: 1 },
  column: { width: "100%", maxWidth: 560, alignSelf: "center", paddingHorizontal: layout.margin, paddingTop: 12 },
  width: { width: "100%", maxWidth: 560 - 2 * layout.margin, alignSelf: "center" },
  head: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 16 },
  over: { position: "absolute", right: 12 },
  share: { borderRadius: radius.pill },
  measures: { flexDirection: "row", flexWrap: "wrap", columnGap: 28, rowGap: 14, marginTop: 14 },
  after: { gap: 12, marginTop: 14 },
  foot: { paddingHorizontal: layout.margin, paddingTop: 12, backgroundColor: colors.bg, borderTopWidth: 1, borderTopColor: colors.line },
});
