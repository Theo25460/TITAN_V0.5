/* L2: writing a session down. The sport, what was done last time in grey, one button. Everything typed is kept on the phone at each
   keystroke; a bound is only said once it is passed, under its field. « En direct » is the other view of the same screen.
   N2 (flag `screens.structure`): a template, or several sports in one session. What is planned stays a target until it is confirmed. */
import { usePreventRemove } from "@react-navigation/native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import * as DocumentPicker from "expo-document-picker";
import * as FileSystem from "expo-file-system/legacy";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { type LayoutChangeEvent, type ScrollView, type TextInput, useWindowDimensions, View } from "react-native";
import { Alert, ask } from "../../components/Dialog";
import { Screen } from "../../components/Screen";
import { TitanSwitch } from "../../components/Toggle";
import { useToast } from "../../components/Toast";
import { Accords, EffortRules, Format, Fuseau, GpsEngine, Reperes, SportContracts, Sports, Structure } from "../../core";
import { accords, useAccords } from "../../data/accords";
import { askHealth } from "../../lib/askHealth";
import { applyGpxImport, buildSession, dated, zoneOf, draftDuration, emptySet, enMetres, lastPerformance, localDateKey, noteLimit, num, removeGpxImport, sportEcrit, type FilePart, type SessionDraft } from "../../core/session";
import type { Routine } from "../../core/routines";
import { entryMetricFields, metricLabel, metricVisible, storedUnitLabel, withMetric } from "../../core/sportMetrics";
import type { TrainingLog } from "../../core/types";
import { hasMessage, t } from "../../i18n";
import type { MessageKey } from "../../i18n/messages";
import { useOwner } from "../../data/auth";
import { discardDraft, draftCleanup, elapsedMs, saveDraft, setStopwatch, useDrafts } from "../../data/drafts";
import { useLogs, usePrefs, useProfile, useRecordSession } from "../../data/hooks";
import { routeLink, routeSave } from "../../data/api";
import { useLiveFlag, useSavedLive } from "../../data/live";
import { useModeles, useStructure } from "../../data/modeles";
import { useTraces } from "../../data/traces";
import { useQueue } from "../../data/queue";
import type { SharedFile } from "../../lib/sharedFile";
import { heldTrace, holdTrace, queueTrace } from "../../lib/fileTrace";
import type { EncodedTrack } from "../../lib/gpsTrack";
import { flushRoutes, queueRouteLink } from "../../lib/routeSync";
import { ACTIVITY_MAX_BYTES, ACTIVITY_TYPES, activityFields, activityProblem, placeTable, readActivityFile, refusedActivity, zoneOfPart } from "../../lib/activityFile";
import { onClock } from "../../lib/zones";
import { DEFAULT_DIRECT, directBlocked, type DirectSettings } from "../../lib/direct";
import { completeSession, completionError, completionFor, completionText, type CompletionPlan } from "../../lib/complete";
import { duplicateText, twinOf } from "../../lib/duplicate";
import { blankDraft, changeSport, lastDraft, prefillFrom, redoFrom, typed, usedLastTime, wasLive } from "../../lib/entry";
import { shareTextFile } from "../../lib/exportFile";
import { gpxRefusal } from "../../lib/gpxFile";
import { haptic } from "../../lib/haptics";
import { aGarder, combinee, corrigerCibles, detaillable, enParties, modeleDuBrouillon, nomParties, oublie, ouvrirCibles, ouvrirModele, refaireCibles, reprendreMesures, sansPartie, TRANSITION } from "../../lib/structure";
import { useGpsRecording } from "../../lib/useGpsRecording";
import type { RootParams } from "../../navigation/types";
import { SpaceProvider } from "../../theme/space";
import { colors } from "../../theme/tokens";
import { Button, ButtonRow, IconButton } from "../../ui/Button";
import { Chip, DurationField, EffortSlider, FieldRow, MeasureField, Segmented, TextField } from "../../ui/Controls";
import { Block, ListRow } from "../../ui/Rows";
import { sheetsClosed } from "../../ui/modalTurn";
import { LocalSheet } from "../../ui/Sheet";
import { useMessage } from "../../ui/Message";
import { Figure, LARGE, Txt } from "../../ui/Txt";
import { DirectButton, DirectPanel, FollowRow } from "../live/DirectStart";
import { GarderModele } from "../modeles/GarderModele";
import { TousSports } from "../planning/Commun";
import { ClimbingEditor } from "./ClimbingEditor";
import { ExerciseEditor, isFilled } from "./ExerciseEditor";
import { fileNotes, GpxPreview, gpxGapText } from "./GpxPreview";
import { Efforts, gris, Parties, Prevu } from "./Parties";
import { RestBar, useRest } from "./RestBar";
import { RoutineTools } from "./RoutineTools";
import { MetricControl } from "./SportMetricsEditor";
import { WhenRow } from "./WhenRow";

/** SIM-09: the website's words for a file TITAN does not read. E4.1: the check lives in src/lib/gpxFile.ts, shared with the route
    library; the screen shows gpxRefusal(name), in the app language, with the refused extension. */
export { GPX_FORMAT, refusedFormat } from "../../lib/gpxFile";
export const gpxFormatMessage = (name?: string | null) => gpxRefusal(name);
export { gpxKindLabel } from "./GpxPreview";

/** Les exercices d'une routine, écrits comme la personne les tape (la virgule des kilos). */
const routineDraft = (r: Routine) => r.exercises.map((e) => ({ ...e, sets: e.sets.map((s) => ({ ...s, weight: typed(s.weight) })) }));

function correctionOf(log: TrainingLog): Partial<SessionDraft> {
  const d = new Date(log.date);
  if (Number.isNaN(d.getTime())) return {};
  const note = String(log.details?.note || ""), { timezone, zoneSource } = log.details ?? {}, ensemble = log.details?.together ? { ensemble: String(log.details.together) } : {};
  // F27: the session keeps the zone it was recorded in. Corrected back from a journey, it does not change day.
  if (Fuseau.valide(timezone) && (zoneSource || timezone !== Fuseau.appareil())) return { ...dated(d.getTime(), timezone, zoneSource && zoneSource !== "account" ? zoneSource : "chosen"), note, ...ensemble };
  return { when: "other", date: localDateKey(d), time: Format.time(d).padStart(5, "0"), note, ...ensemble };
}

type Props = NativeStackScreenProps<RootParams, "SessionForm">;
/** Another sport is another form: it starts again from what that sport did last time. */
export function SessionFormScreen(props: Props) {
  return <SessionForm key={props.route.params.sport} {...props} />;
}

type Original = { owner: string; sport: string; name: string; text: string };
/** A file whose sport is not the one of the open form: its session waits here for the form of that sport, which takes it as it opens.
    `before` (N2): the same session with the sport that was just taken out of it, to put it back. */
let handed: { owner: string; draft: SessionDraft; original: Original | null; trace?: EncodedTrack | null; before?: SessionDraft } | null = null;

type Add = { id: string; label: string; /** On its button. */ short?: string; number?: boolean; filled: boolean; render: () => ReactNode };
/** Buttons shown at once, before « Autre ». */
const ADDS = 4;
/** « Données de santé »: the entry that asks for the age of an account that never said it. */
const HEALTH = "health";
/** What the parts of an event already say. */
/** One field for the result of a match, or its two scores when the sport counts them (F6): open from the start. */
const DU_MATCH = ["match_result", "score_for", "score_against"];
const FROM_PARTS = ["run_km", "swim_m", "bike_km", "transitions_s"];

function SessionForm({ navigation, route }: Props) {
  const owner = useOwner();
  const { sport, duplicateOf, prevue, modele, ensemble, replaces, routine: routineId, from, mode: askedMode, follow, importGpx: wantsImport, file: sharedFile, chrono: wantsChrono, note: askedNote } = route.params;
  const drafts = useDrafts();
  const { logs } = useLogs();
  const { routines } = usePrefs();
  const queue = useQueue();
  const profile = useProfile().data;
  const plus = !!profile?.is_elite;
  const record = useRecordSession();
  const toast = useToast();
  const form = Sports.formOf(sport);
  const sportLogs = useMemo(() => Structure.duSport(logs, sport), [logs, sport]);
  const last = sportLogs[0] ?? null;
  const before = useMemo(() => lastDraft(last), [last]);
  const suggestions = useMemo(() => [...new Set(sportLogs.flatMap((log) => (log.details?.exercises ?? []).map((e) => e.name)))].slice(0, 12), [sportLogs]);
  const routine = routineId ? routines.find((r) => r.id === routineId) ?? null : null;
  const structureOpen = useStructure(), library = useModeles(), say = useMessage();
  const template = structureOpen && modele ? library?.templates.find((m) => m.id === modele) ?? null : null;

  const scroll = useRef<ScrollView>(null);
  const places = useRef<Record<string, number>>({});
  const place = (id: string) => (e: LayoutChangeEvent) => { places.current[id] = e.nativeEvent.layout.y; };
  const inputs = useRef<Record<string, TextInput | null>>({});
  const wanted = useRef<{ id: string; wait: number } | null>(null);
  const input = (id: string) => (node: TextInput | null) => {
    inputs.current[id] = node;
    if (!node || wanted.current?.id !== id) return;
    const { wait } = wanted.current;
    wanted.current = null;
    setTimeout(() => inputs.current[id]?.focus(), wait);
  };
  const [errors, setErrors] = useState<{ field: string | null; message: string } | null>(null);
  const [now, setNow] = useState(Date.now());
  const [gpxOriginal, setGpxOriginal] = useState<Original | null>(() => (handed?.owner === owner && handed.draft.sport === sport ? handed.original : null));
  /** N3: the trace of the file read here, or the one kept beside the draft. */
  const tracesOpen = useTraces();
  const [fileTrace, setFileTrace] = useState<EncodedTrack | null>(() => (handed?.owner === owner && handed.draft.sport === sport ? handed.trace ?? null : null));
  const [exportingGpx, setExportingGpx] = useState(false);
  const gpxRead = useRef(0);
  const [gpxBusy, setGpxBusy] = useState(false);
  const mounted = useRef(true);
  const gpxScope = useRef({ owner, sport });
  gpxScope.current = { owner, sport };
  useEffect(() => {
    mounted.current = true;
    const before = handed?.owner === owner && handed.draft.sport === sport ? handed.before : undefined;
    handed = null;
    if (before) say({ text: t("modeles.sportRetire"), action: { label: t("routines.annuler"), onPress: () => { if (mounted.current && !saving.current && !saved.current) hand(before); } } });
    setGpxOriginal((o) => (o?.owner === owner && o.sport === sport ? o : null));
    setExportingGpx(false);
    return () => { mounted.current = false; ++gpxRead.current; };
  }, [owner, sport]);
  const original = gpxOriginal?.owner === owner && gpxOriginal.sport === sport ? gpxOriginal : null;

  // The GPS recording this form shows, when it was opened from the stored draft: only that form may edit (or clear) the recording.
  const editing = useRef<string | undefined>(undefined);
  // What opened the form asks for a content of its own: the stored draft does not take its place.
  const asked = !!duplicateOf || !!routine || !!from || !!prevue || !!modele || !!ensemble;
  const carried = useRef(false);
  const [draft, setDraftState] = useState<SessionDraft>(() => {
    if (handed?.owner === owner && handed.draft.sport === sport) {
      carried.current = true;
      return handed.draft;
    }
    const stored = drafts.stored?.draft;
    if (stored && stored.sport === sport && !asked) {
      editing.current = stored.gpsRouteId;
      return stored;
    }
    const base = blankDraft(sport, last);
    if (template) return ouvrirModele(template, base);
    // F18 : la même séance que des relations, sa forme pour cibles et le lien qui la fera compter.
    if (ensemble) return { ...ouvrirCibles(ensemble.structure, base), ensemble: ensemble.id, ensembleDit: ensemble.dit };
    // « Changer » : what was typed for the first sport and still means something for this one.
    if (from && stored?.sport === from) {
      carried.current = !stored.gpsRouteId;
      const changed = changeSport(stored, sport, last);
      return askedNote && !changed.note ? { ...changed, note: askedNote } : changed;
    }
    if (askedNote) return { ...base, note: askedNote };
    if (routine) return { ...base, exercises: routineDraft(routine) };
    const source = duplicateOf ? logs.find((l) => l.id === duplicateOf || l.client_event_id === duplicateOf) : null;
    // N2 : ce qui est prévu reste une cible, les cases attendent.
    if (!source && prevue?.cible && structureOpen) {
      const plan = { ...(prevue.minutes ? { min: prevue.minutes } : {}), ...(prevue.km && form === "distance" ? { km: prevue.km } : prevue.km && form === "swim" ? { m: Math.round(prevue.km * 1000) } : {}) };
      return Object.keys(plan).length ? { ...base, structure: { plan } } : base;
    }
    // « Déjà fait » d'une séance prévue : le formulaire s'ouvre sur ses mesures, la personne corrige et enregistre.
    if (!source && prevue) return prefillFrom({ sport, unit: prevue.km ? "km" : "min", val: prevue.km ?? prevue.minutes ?? 0, details: prevue.minutes ? { duration: prevue.minutes } : {} } as TrainingLog, base);
    // « Corriger et renvoyer » (V1.6.1): the refused session's own day, time and note, and the key of the entry it replaces.
    if (source && replaces) return corrigerCibles(source, { ...prefillFrom(source, base), ...correctionOf(source), replaces });
    return source ? (structureOpen && refaireCibles(source, base)) || redoFrom(source, base) : base;
  });
  const draftRef = useRef(draft);
  const dirty = useRef(false);
  const saved = useRef(false);
  const saving = useRef(false);
  // The library is read from the phone just after the form opens: its template comes in as soon as it is there, never over what is typed.
  const opened = useRef(template?.id);
  useEffect(() => {
    if (!template || opened.current === template.id || dirty.current) return;
    opened.current = template.id;
    draftRef.current = ouvrirModele(template, blankDraft(sport, last));
    setDraftState(draftRef.current);
  }, [template]); // eslint-disable-line react-hooks/exhaustive-deps
  // A form that cannot be kept as the draft (a GPS recording waits in it) says so before it is left.
  const [unkept, setUnkept] = useState(false);
  useEffect(() => {
    const stored = drafts.stored?.draft;
    if (!dirty.current && !asked && stored?.sport === sport && stored !== draftRef.current) {
      editing.current = stored.gpsRouteId;
      draftRef.current = stored;
      setDraftState(stored);
      setMode("done");
    }
  }, [drafts.stored, asked, sport]);
  const keep = (next: SessionDraft) => {
    void saveDraft(owner, next, { editing: editing.current }).then((kept) => { if (mounted.current && draftRef.current === next) setUnkept(!kept); }, () => {
      if (mounted.current && draftRef.current === next && !saved.current) toast({ kind: "warn", title: t("session.form.draftNotSaved") });
    });
  };
  useEffect(() => {
    if (!draft.keepTrace || fileTrace) return;
    let here = true;
    void heldTrace(owner).then((kept) => { if (!here) return; if (kept) setFileTrace(kept); else setDraft({ keepTrace: undefined }); });
    return () => { here = false; };
  }, [owner, draft.keepTrace]); // eslint-disable-line react-hooks/exhaustive-deps
  async function keepTrace(on: boolean) {
    if (!fileTrace) return;
    try { if (on) await holdTrace(owner, fileTrace); if (mounted.current) setDraft({ keepTrace: on || undefined }); }
    catch { if (mounted.current) toast({ kind: "warn", title: t("session.file.traceNotKept") }); }
  }
  /** The trace of the file joins the routes to send. The session is saved whatever happens to it. */
  async function queueFileTrace(from: SessionDraft): Promise<string | null> {
    if (!tracesOpen || !from.keepTrace || !from.gpx) return null;
    try {
      const doc = fileTrace ?? await heldTrace(owner), startedAt = Date.parse(from.gpx.start ?? "");
      if (!doc || !Number.isFinite(startedAt)) throw new Error("NO_TRACE");
      return await queueTrace(owner, doc, { sport: from.sport, startedAt, distanceKm: from.gpx.fileKm ?? 0, minutes: from.gpx.movingMinutes || from.gpx.elapsedMinutes || 0, ascent: from.gpx.ascent });
    } catch {
      toast({ kind: "warn", title: t("session.file.traceNotKept") });
      return null;
    }
  }
  const setDraft = (patch: Partial<SessionDraft> | ((d: SessionDraft) => SessionDraft)) => {
    if (saving.current || saved.current) return;
    dirty.current = true;
    // The journal may arrive after the first words: what is being written keeps its screen.
    setMode((m) => m ?? mode);
    setErrors(null);
    const next = typeof patch === "function" ? patch(draftRef.current) : { ...draftRef.current, ...patch };
    draftRef.current = next;
    setDraftState(next);
    keep(next);
  };
  // The draft follows the sport it was changed to at once: the first sport does not stay behind as a session to finish.
  useEffect(() => {
    if (!carried.current) return;
    carried.current = false;
    dirty.current = true;
    keep(draftRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ---------------- live, or already done ---------------- */
  const liveEnabled = useLiveFlag();
  const savedLive = useSavedLive();
  const outing = useGpsRecording()?.rec ?? null;
  const [settings, setSettings] = useState<DirectSettings>(follow ? { ...DEFAULT_DIRECT, follow } : DEFAULT_DIRECT);
  useEffect(() => { if (follow) setSettings((s) => ({ ...s, follow })); }, [follow]);
  // The view of the last session of this sport, until the athlete (or what opened the form) says otherwise.
  const [chosen, setMode] = useState<"done" | "live" | null>(() => {
    const stored = drafts.stored?.draft.sport;
    if (follow) return "live";
    if (carried.current) return "done";
    if (duplicateOf || routine || prevue || modele || ensemble || wantsImport || wantsChrono || stored === sport || (from && stored === from)) return "done";
    return askedMode ?? null;
  });
  const blocked = directBlocked(outing, liveEnabled ? savedLive : null);
  const timer = drafts.timer;
  const running = !!timer.started;
  const mode = chosen ?? (wasLive(last) && !running ? "live" : "done");
  // A template, or several sports, is written down: there is nothing to choose between.
  const parties = draft.structure?.parties, shaped = !!parties || !!draft.structure?.origine || !!draft.ensemble;
  const live = mode === "live" && !shaped;
  function startLive() {
    if (liveEnabled) return navigation.replace("LiveSession", { sport, start: settings });
    if (GpsEngine.isGpsSport(sport)) return navigation.replace("GpsRecord", { sport, start: settings });
    // Neither a live session nor a GPS for this sport: the stopwatch of the form.
    setStopwatch(owner, { elapsed: timer.elapsed, started: Date.now() });
    setMode("done");
  }
  const openWaiting = () => (outing ? navigation.replace("GpsRecord", { sport: outing.sport }) : navigation.replace("LiveSession", { sport: savedLive!.sport }));

  // A finished GPS recording this form did not open (another sport, a session to redo, a form typed before it was recorded) is
  // pinned: this form is not kept as the draft. A clean form of the same sport is not concerned: it adopts the recording above.
  const waiting = drafts.stored?.draft;
  const correcting = draft.replaces ? queue.items.find((i) => i.key === draft.replaces && i.status === "error") ?? null : null;
  const pinnedRecording = waiting?.gpsRouteId && waiting.gpsRouteId !== editing.current && (waiting.sport !== sport || asked || dirty.current) ? waiting : null;
  const title = draft.structure?.titre ?? (parties ? nomParties(parties, sport) : routine?.label ?? Sports.label(sport));
  // With a large text the title needs the header: « Changer » becomes a pencil.
  const fixed = !!replaces || !!parties, large = useWindowDimensions().fontScale > LARGE;
  // The other sport starts from the draft: a shared session (F18) is kept there even before a word is typed, or its link would be lost.
  const change = () => { if (draftRef.current.ensemble && !dirty.current) { dirty.current = true; keep(draftRef.current); } navigation.navigate("AllSports", { change: sport }); };
  useEffect(() => {
    navigation.setOptions({ title, headerRight: fixed ? undefined : () => <SpaceProvider space="seance">{large ? <IconButton icon="edit" label={t("session.form.changeSportA11y")} onPress={change} testID="change-sport" /> : <Button kind="text" label={t("entry.form.change")} accessibilityLabel={t("session.form.changeSportA11y")} onPress={change} testID="change-sport" />}</SpaceProvider> });
  }, [navigation, title, sport, fixed, large]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [running]);

  // The draft is on the phone: leaving asks nothing. Only a form that has none asks before it is lost.
  usePreventRemove(unkept && !saved.current, ({ data }) => {
    if (saved.current) return navigation.dispatch(data.action);
    Alert.alert(t("entry.form.leaveTitle"), t("entry.form.leaveText"), [
      { text: t("session.form.keepTyping"), style: "cancel" },
      { text: t("session.form.leave"), style: "destructive", onPress: () => navigation.dispatch(data.action) },
    ]);
  });

  const at = useMemo(() => buildSession(draft).at, [draft]);
  const historical = at ? EffortRules.isHistorical(at.getTime()) : false;

  // `now` ticks every second while the stopwatch runs, so this value refreshes.
  const ms = now >= 0 ? elapsedMs(timer) : 0;

  function useStopwatch() {
    const total = Math.round(ms / 1000);
    setDraft({ durH: total >= 3600 ? String(Math.floor(total / 3600)) : "", durM: String(Math.floor((total % 3600) / 60)), durS: String(total % 60), gpxDurationEdited: true });
    haptic("success");
  }

  /* ---------------- several sports in one session (N2) ---------------- */
  const [adding, setAdding] = useState(false);
  /** The form of another sport takes this session as it is. */
  const hand = (next: SessionDraft, before?: SessionDraft) => {
    handed = { owner, draft: next, original: null, before };
    navigation.replace("SessionForm", { sport: next.sport });
  };
  /** One more sport, or the sports of an event. What a session of several sports does not keep is said, and one tap brings it back. */
  function openTo(ids: string[]) {
    const before = draftRef.current, lost = oublie(before);
    if ((before.structure?.parties?.length ?? 1) + ids.length > Structure.MAX.parts) return;
    setDraft((d) => enParties(d, ids));
    if (lost) say({ text: t(lost === "total" ? "modeles.oubli.total" : "modeles.oubli.detail"), action: { label: t("routines.annuler"), onPress: () => { if (mounted.current && !saving.current && !saved.current) setDraft(() => before); } } });
  }
  function removePart(k: number) {
    const before = draftRef.current, next = sansPartie(before, k, (s) => blankDraft(s, Structure.duSport(logs, s)[0]));
    if (next.sport !== sport) return hand(next, before);
    setDraft(() => next); // la séance entière : une structure retirée ne revient pas de l'ancienne
    say({ text: t("modeles.sportRetire"), action: { label: t("routines.annuler"), onPress: () => { if (mounted.current) setDraft(() => before); } } });
  }

  /* Several sports in one file: the whole event, or one of them. */
  const [parts, setParts] = useState<FilePart[] | null>(null);
  const answer = useRef<((part: FilePart | null) => void) | null>(null);
  const askPart = (list: FilePart[]) => new Promise<FilePart | null>((resolve) => { answer.current = resolve; setParts(list); });
  const answerPart = (part: FilePart | null) => { setParts(null); answer.current?.(part); answer.current = null; };
  /** The file does not say its sport, and nothing lets TITAN guess: the athlete says it, told what was read (F36). */
  const [sportless, setSportless] = useState<FilePart | null>(null);
  const sportAnswer = useRef<((picked: { sport: string; note?: string } | null) => void) | null>(null);
  const answerSport = (picked: { sport: string; note?: string } | null) => { sportAnswer.current?.(picked); sportAnswer.current = null; };
  const askSport = (part: FilePart) => new Promise<{ sport: string; note?: string } | null>((resolve) => { sportAnswer.current = resolve; setSportless(part); });
  const partText = (p: FilePart) => [p.meters ? `${Format.number(p.meters)} m` : p.distanceKm > 0 ? Format.distance(p.distanceKm) : "", p.movingMinutes ? Format.duration(p.movingMinutes) : ""].filter(Boolean).join(", ");
  const sportlessText = (p: FilePart) => {
    const start = p.start ? onClock(p.start, zoneOfPart(p)) : null, what = [partText(p), start && !Number.isNaN(start.getTime()) ? `${Format.fullDay(start)}, ${Format.time(start)}` : ""].filter(Boolean).join(", ");
    return `${what ? t("session.file.readWhat", { what }) : t("session.file.read")} ${t("session.file.noSport")}`;
  };
  /** The end of the file is missing (F36): nothing enters the session before the athlete knows it and agrees. */
  const keepCut = (read: { ensemble: FilePart | null; parties: FilePart[] }) => {
    const list = read.ensemble ? [read.ensemble] : read.parties, sum = (k: "distanceKm" | "movingMinutes") => list.reduce((n, p) => n + (p[k] || 0), 0);
    const what = partText({ ...list[0]!, meters: list.length === 1 ? list[0]!.meters : undefined, distanceKm: sum("distanceKm"), movingMinutes: sum("movingMinutes") });
    return ask(t("session.file.cutTitle"), [what ? t("session.file.cutRead", { what }) : "", t("session.file.cutText")].filter(Boolean).join(" "), { confirmLabel: t("session.file.cutKeep"), cancelLabel: t("session.file.cutLeave") });
  };
  /** The unfinished session of another sport would be replaced by the one of the file: the athlete says so first. */
  const mayReplace = (name: string) => ask(t("session.file.waitingTitle"), t("session.file.waitingText", { sport: name }), { confirmLabel: t("session.file.waitingReplace"), cancelLabel: t("session.file.waitingKeep") });

  // Opened to import (Nouvelle séance, or a file shared with TITAN): the sport is the one of the file. From a form already open, its sport stays.
  const free = useRef(!!wantsImport);
  async function importGpx(shared?: SharedFile) {
    if (saving.current || saved.current) return;
    const sequence = ++gpxRead.current;
    const current = () => sequence === gpxRead.current && gpxScope.current.owner === owner && gpxScope.current.sport === sport && !saved.current;
    const warn = (message: string, title = t("session.file.unreadable")) => toast({ kind: "warn", title, message });
    try {
      let file: { uri: string; name: string; size?: number | null } | undefined = shared;
      if (!file) {
        const pick = await DocumentPicker.getDocumentAsync({ type: ACTIVITY_TYPES, copyToCacheDirectory: true });
        if (pick.canceled || !pick.assets?.[0]) return;
        file = pick.assets[0];
      }
      let read: Awaited<ReturnType<typeof readActivityFile>>;
      try {
        if (!current()) return;
        // SIM-09: a file of another format says which ones TITAN reads (the website's words), before anything is read.
        if (refusedActivity(file.name)) return warn(t("session.file.format"));
        // Some document providers give no size: the cached copy is measured instead, so a huge file is refused before it is read.
        const size = file.size ?? (await FileSystem.getInfoAsync(file.uri).then((info) => (info.exists ? info.size : null)).catch(() => null));
        if (!current()) return;
        if (size == null) return warn(t("session.form.sizeUnknownText"), t("session.form.sizeUnknownTitle"));
        if (size > ACTIVITY_MAX_BYTES) return warn(activityProblem({ error: "tropLourd", message: "" }), t("session.form.tooBigTitle"));
        setGpxBusy(true);
        read = await readActivityFile(file.uri, { trace: tracesOpen });
      } finally {
        // DocumentPicker makes its own cache copy. Never delete the source supplied by a document provider.
        if (FileSystem.cacheDirectory && file.uri.startsWith(`${FileSystem.cacheDirectory}DocumentPicker/`)) {
          void FileSystem.deleteAsync(file.uri, { idempotent: true }).catch(() => {});
        }
      }
      if (!current()) return;
      if (!read.ok) return warn(activityProblem(read, file.name));
      const known = (p: FilePart) => (p.sport && Sports.conf(p.sport) ? p.sport : "");
      const all = [...(read.ensemble ? [read.ensemble] : []), ...read.parties].map((p) => (read.damaged || read.truncated ? { ...p, ...(read.damaged ? { damaged: true } : {}), ...(read.truncated ? { truncated: true } : {}) } : p));
      if (read.truncated) { setGpxBusy(false); if (!(await keepCut(read)) || !current()) return; }
      const same = all.filter((p) => known(p) === sport);
      const fitting = free.current ? all : same.length ? same : all.filter((p) => !known(p) || (form === "distance" && Sports.formOf(known(p)) === "distance"));
      if (!fitting.length) return warn(t("session.file.otherSport", { sport: Sports.label(known(all[0]!)) }), t("session.file.otherSportTitle"));
      setGpxBusy(false);
      const part = fitting.length > 1 ? await askPart(fitting) : fitting[0]!;
      if (!part || !current()) return;
      const said = free.current && !known(part) && !(part.distanceKm > 0) ? await askSport(part) : { sport: free.current ? known(part) || sport : sport };
      if (!said || !current()) return;
      const target = said.sport, noted = (d: SessionDraft) => (said.note && !d.note ? { ...d, note: said.note } : d);
      const filename = file.name.replace(/[/\\%?#\x00-\x1f]/g, "-");
      const source: Original | null = read.format === "gpx" && read.text !== null ? { owner, sport: target, name: /\.gpx$/i.test(filename) ? filename : "titan-import.gpx", text: read.text } : null;
      const fields = activityFields(target, part), places = placeTable(part);
      if (target === sport) {
        setGpxOriginal(source);
        setFileTrace(part.trace ?? null);
        setDraft((d) => noted(applyGpxImport(d, part, new Date(), fields, places)));
      } else {
        const waitingDraft = drafts.stored?.draft;
        if (waitingDraft && !waitingDraft.gpsRouteId && waitingDraft.sport !== target && !(await mayReplace(Sports.label(waitingDraft.sport)))) return;
        if (!current()) return;
        const lastOfTarget = Structure.duSport(logs, target)[0] ?? null;
        handed = { owner, original: source, trace: part.trace, draft: noted(applyGpxImport(blankDraft(target, lastOfTarget), part, new Date(), fields, places)) };
        navigation.replace("SessionForm", { sport: target });
      }
      toast({ kind: "ok", title: t("session.file.imported"), message: [Sports.label(target), partText(part)].filter(Boolean).join(", ") });
    } catch {
      if (current()) warn(t("session.form.gpxReadFailed"));
    } finally {
      if (mounted.current) setGpxBusy(false);
    }
  }

  // B2 (R-5): opened from « Importer » (Nouvelle séance), the file chooser opens at once, once.
  // C2-16: like the chrono below, only once the stored draft is read (cold start): the restored draft is adopted first, and the file
  // is then applied over it, instead of the two overwriting each other.
  // R9: a file shared with TITAN comes the same way, also over a form already open: each file is read once.
  const askedImport = useRef("");
  useEffect(() => {
    const asked = sharedFile?.uri ?? "choose";
    if (!wantsImport || askedImport.current === asked || !drafts.ready) return;
    askedImport.current = asked;
    if (sharedFile) free.current = true;
    navigation.setParams?.({ importGpx: undefined, file: undefined });
    void importGpx(sharedFile);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wantsImport, sharedFile, form, drafts.ready]);
  // `chrono`: once the stored stopwatch is read, it runs. B2 C2-11: as the form's own Démarrer / Reprendre button (and the website's chrono intent), a stopped stopwatch that holds time resumes from that time,
  // never from zero; a running one is left running. Only « Remettre à zéro » clears it.
  const startedChrono = useRef(false);
  useEffect(() => {
    if (!wantsChrono || startedChrono.current || !drafts.ready) return;
    startedChrono.current = true;
    navigation.setParams?.({ chrono: undefined });
    if (!timer.started) setStopwatch(owner, { elapsed: timer.elapsed, started: Date.now() });
  }, [wantsChrono, drafts.ready, timer.started, timer.elapsed, owner, navigation]);

  async function exportGpx() {
    if (!original || exportingGpx) return;
    const scope = gpxScope.current;
    setExportingGpx(true);
    try {
      await shareTextFile(original.name, original.text, "application/gpx+xml");
    } catch {
      if (gpxScope.current.owner === scope.owner && gpxScope.current.sport === scope.sport) {
        toast({ kind: "warn", title: t("session.form.exportFailedTitle"), message: t("session.form.exportFailedText") });
      }
    } finally {
      if (gpxScope.current.owner === scope.owner && gpxScope.current.sport === scope.sport) setExportingGpx(false);
    }
  }

  /** The sentence goes under the field at fault, which takes the focus. */
  function refuse(error: { field: string | null; message: string }) {
    setErrors(error);
    setMode("done");
    haptic("error");
    const id = fieldOf(error.field);
    if (id && inputs.current[id]) inputs.current[id]!.focus();
    else scroll.current?.scrollTo({ y: Math.max(0, (places.current[id === "date" || id === "time" ? "when" : "measures"] ?? 0) - 16), animated: true });
  }

  const duplicateAccepted = useRef<string | null>(null);
  const untickedKept = useRef(false);
  const gapKept = useRef("");
  const looking = useRef(false);
  /** R9: this entry fills what the session of the journal lacks, instead of making a second one. */
  async function complete(log: TrainingLog, asked: CompletionPlan) {
    if (saving.current || saved.current) return;
    let plan = asked;
    // R7: a heart rate read in the file asks for the agreement first. A refusal takes it away, the rest is added; closing adds nothing.
    if (Accords.porteSante({ extras: plan.values }) && !accords.get().canNote) {
      const before = draftRef.current, agreed = await askHealth();
      if (agreed === null || !mounted.current || draftRef.current !== before || saving.current || saved.current) return;
      if (!agreed) plan = { ...plan, values: Accords.ajoutPourEnvoi(plan.values, null) };
      if (!Object.keys(plan.values).length) return toast({ kind: "info", title: t("session.complete.failed"), message: t("session.complete.noHealth") });
    }
    const clearSubmitted = draftCleanup(owner, draftRef.current);
    const here = () => mounted.current && gpxScope.current.owner === owner && gpxScope.current.sport === sport;
    saving.current = true;
    ++gpxRead.current;
    try {
      const row = await completeSession(owner, log, plan);
      saved.current = true;
      const traceId = await queueFileTrace(draftRef.current);
      if (traceId && row.client_event_id) {
        await queueRouteLink(owner, traceId, row.client_event_id).catch(() => {});
        void flushRoutes(owner, (r) => routeSave(owner, r), (id, event) => routeLink(owner, id, event)).catch(() => {});
      }
      await clearSubmitted().catch(() => {});
      if (!here()) return;
      haptic("success");
      toast({ kind: "ok", title: t("session.complete.done"), message: completionText(plan.values, log.sport) });
      navigation.replace("SessionDetail", { id: String(row.id) });
    } catch (e) {
      if (!here()) return;
      refuse({ field: null, message: completionError(e) });
      toast({ kind: "err", title: t("session.complete.failed"), message: completionError(e) });
    } finally {
      saving.current = false;
    }
  }
  async function save() {
    if (saving.current || saved.current || looking.current) return;
    const submitted = draftRef.current;
    const b = buildSession(submitted);
    if (b.errors.length) return refuse(b.errors[0]!);
    // Some sets are ticked and others are not: were those done? With no tick at all, everything counts.
    const sets = submitted.exercises.flatMap((e) => e.sets.filter((s) => isFilled(e.kind, s)));
    const left = sets.filter((s) => !s.done).length;
    if (left && left < sets.length && !untickedKept.current) {
      Alert.alert(t("entry.sets.uncheckedTitle", { count: left }), t("entry.sets.uncheckedText"), [
        { text: t("common.cancel"), style: "cancel" },
        { text: t("entry.sets.uncheckedKeep"), onPress: () => { untickedKept.current = true; void save(); } },
        { text: t("entry.sets.uncheckedRemove"), onPress: () => { setDraft((d) => ({ ...d, exercises: d.exercises.map((e) => ({ ...e, sets: e.sets.filter((s) => s.done || s.prevu).map((s) => (s.done ? s : { ...emptySet(), prevu: s.prevu })) })).filter((e) => e.sets.length) })); void save(); } },
      ]);
      return;
    }
    // F2: the parts of a race do not make its distance: which one is right? Asked once for the same two numbers.
    const gap = b.unit === "km" && !combinee(submitted) ? SportContracts.partsGap(b.sport ?? sport, b.val, b.details.extras) : null;
    if (gap && gapKept.current !== `${gap.parts}/${gap.total}`) {
      const [parts, total] = [Format.distance(gap.parts), Format.distance(gap.total)];
      Alert.alert(t("entry.gap.title"), t("entry.gap.text", { parts, total }), [
        { text: t("entry.gap.review"), style: "cancel" },
        { text: t("entry.gap.keep", { value: total }), onPress: () => { gapKept.current = `${gap.parts}/${gap.total}`; void save(); } },
        { text: t("entry.gap.keep", { value: parts }), onPress: () => { setDraft({ distance: typed(gap.parts) }); void save(); } },
      ]);
      return;
    }
    // The same effort already in the journal (watch or Health Connect import, a GPX imported again, a session typed again): ask once,
    // never merge. Same rules and words as the website (src/core/web/session-match.js): both sources, their times, the diverging fields.
    // « Ce sont deux séances » is the athlete's decision: it is saved with the session (details.match.distinct_from).
    // The refused session this form corrects is not a twin of its own correction.
    const replacedId = submitted.replaces ? queue.items.find((i) => i.key === submitted.replaces)?.payload.details.client_event_id : null;
    const pool = replacedId ? logs.filter((l) => (l.client_event_id || l.id) !== replacedId) : logs;
    const twin = twinOf(b.sport ?? sport, b, pool);
    if (twin && duplicateAccepted.current !== twin.id) {
      looking.current = true;
      // Several sports do not fill one session of the journal: there is only « deux séances ».
      const plan = await (combinee(submitted) ? Promise.resolve(null) : completionFor(owner, twin.twin, submitted, b)).catch(() => null).finally(() => { looking.current = false; });
      if (!mounted.current || draftRef.current !== submitted) return;
      const { title, message } = duplicateText(twin.match, twin.twin, plan ? completionText(plan.values, twin.twin.sport) : "");
      Alert.alert(
        title,
        message,
        [
          { text: t("session.dup.keep"), style: "cancel" },
          ...(plan ? [{ text: t("session.complete.action"), onPress: () => complete(twin.twin, plan) }] : []),
          {
            text: t("session.dup.distinct"),
            onPress: () => {
              duplicateAccepted.current = twin.id;
              const ids = [twin.id, twin.twin.id].filter(Boolean).map(String);
              draftRef.current = { ...draftRef.current, distinctFrom: [...new Set([...(draftRef.current.distinctFrom || []), ...ids])] };
              // The answer is part of the draft: the cleanup after the save recognises it, and a save that fails does not ask again.
              keep(draftRef.current);
              void save();
            },
          },
        ],
      );
      return;
    }
    // R7: a value that came with a draft, a session done again or a file. A refusal takes it away and the session is saved; closing the
    // question saves nothing. A session put right keeps what it already held.
    if (Accords.porteSante({ extras: submitted.extras }) && !(submitted.replaces ? accords.get().healthAgreed : accords.get().canNote)) {
      const agreed = await askHealth();
      if (agreed === null || !mounted.current || draftRef.current !== submitted) return;
      if (!agreed) { setDraft((d) => ({ ...d, extras: Accords.sansSante({ extras: d.extras }).extras })); void save(); return; }
    }
    const clearSubmitted = draftCleanup(owner, submitted);
    saving.current = true;
    ++gpxRead.current;
    try {
      const traceId = await queueFileTrace(submitted);
      const payload = await record.mutateAsync(traceId ? { ...submitted, gpsRouteId: traceId } : submitted);
      saved.current = true;
      await clearSubmitted().catch(() => {});
      if (!mounted.current || gpxScope.current.owner !== owner || gpxScope.current.sport !== sport) return;
      haptic("success");
      navigation.replace("SessionResult", { eventId: payload.details.client_event_id!, stored: { owner, payload } });
    } catch (e) {
      if (!mounted.current || gpxScope.current.owner !== owner || gpxScope.current.sport !== sport) return;
      const err = e as Error & { field?: string };
      refuse({ field: err.field ?? null, message: err.message || t("session.form.notSavedError") });
      toast({ kind: "err", title: t("session.form.notSavedTitle"), message: t("session.form.notSavedText") });
    } finally {
      saving.current = false;
    }
  }

  const rest = useRest();
  // Several sports: the measures are those of the line of the journal, without what the parts already say.
  const lineSport = sportEcrit(draft), ofWhole = (f: { id: string }) => !parties || !FROM_PARTS.includes(f.id) || !!draft.extras?.[f.id];
  const fields = entryMetricFields(lineSport, plus, draft.extras ?? {}).filter((f) => metricVisible(f, draft.extras ?? {}) && ofWhole(f));
  // Only held sets of a template: the time says the session (session.ts).
  const held = !!draft.structure && !parties && form === "strength" && draft.exercises.some((e) => e.name.trim()) && draft.exercises.every((e) => !e.name.trim() || e.kind === "hold");
  // R7: without the agreement, or before 15, what was measured last time does not open its field again.
  const { canNote, healthRight } = useAccords();
  const usual = useMemo(() => [...usedLastTime(last, plus).filter((id) => canNote || !Accords.CHAMPS_SANTE.includes(id)), ...(form === "practice" ? DU_MATCH : []), ...(held ? ["duration"] : [])], [last, plus, form, held, canNote]);
  const [added, setAdded] = useState<string[]>([]);
  const { fontScale, width } = useWindowDimensions();
  const fault = (id: string) => (fieldOf(errors?.field ?? null) === id ? errors!.message : undefined);
  const extras = draft.extras ?? {};
  const time = { h: draft.durH, m: draft.durM, s: draft.durS };
  // What was planned takes the place of last time, in grey.
  const aim = draft.structure?.plan && !parties ? reprendreMesures(draft.structure.plan, sport) : null;
  // Only a plan is written in grey in these fields. Last time is one line above them, or it reads as already filled in.
  const aimTime = aim ? gris(aim) : null;
  const setTime = (patch: Partial<typeof time>) => setDraft({ ...("h" in patch ? { durH: patch.h } : {}), ...("m" in patch ? { durM: patch.m } : {}), ...("s" in patch ? { durS: patch.s } : {}), gpxDurationEdited: true });
  const timed = form === "distance" || form === "swim";
  const again = !before || parties || aim || replaces || draft.replaces || draft.gpx || [draft.distance, draft.meters, draft.value, draft.durH, draft.durM, draft.durS].some(Boolean) ? ""
    : [form === "distance" ? before.distance && `${before.distance} km` : form === "swim" ? before.meters && `${before.meters} m` : form === "practice" && before.value && !["min", "h"].includes(Sports.unitOf(sport)) ? `${before.value} ${storedUnitLabel(Sports.unitOf(sport))}` : "", draftDuration(before) ? Format.duration(draftDuration(before)!) : ""].filter(Boolean).join(", ");
  // What is measured stays in sight while the numbers are typed: the two views above are scrolled away (ACS-03).
  const reveal = () => setTimeout(() => scroll.current?.scrollTo({ y: Math.max(0, (places.current.when ?? 0) + 14), animated: true }), 120);
  const lastLine = again ? <View style={{ alignSelf: "flex-start" }}><Chip icon="copy" label={t("entry.form.last", { value: again })} accessibilityLabel={t("entry.form.lastTake", { value: again })} onPress={() => setDraft({ distance: before!.distance, meters: before!.meters, ...(form === "practice" ? { value: before!.value } : {}), durH: before!.durH, durM: before!.durM, durS: before!.durS, gpxDurationEdited: true })} testID="last-time" /></View> : null;
  const above = timed || form === "practice"; // the line sits over the whole group of measures, or right over the duration when it is alone
  const duration = (size: "mid" | "big" = "mid") => {
    const field = <DurationField label={t("session.form.duration")} value={time} last={aimTime} seconds={timed || (Reperes.secondes(sport) && "always")} size={size} error={fault("duration")} inputRef={input("duration")} onChange={setTime} onFocus={timed ? reveal : undefined} />;
    return above || !lastLine ? field : <View style={{ gap: 12 }}>{lastLine}{field}</View>;
  };

  /* What the sport can also keep. Open: what was used last time, what holds a value, what was asked for. */
  const all: Add[] = [
    ...(!parties && (form === "strength" || form === "bodyweight") ? [{ id: "duration", label: t("entry.add.duration"), filled: !!draftDuration(draft), render: () => duration() }] : []),
    ...(!parties && form === "climbing" ? [{ id: "attempts", label: t("entry.add.attempts"), number: true, filled: !!draft.climbing.attempts, render: () => <MeasureField testID="climb-attempts" keyboardType="number-pad" inputRef={input("attempts")} label={t("entry.add.attempts")} placeholder="0" value={draft.climbing.attempts} error={fault("attempts")} onChangeText={(attempts) => setDraft((d) => ({ ...d, climbing: { ...d.climbing, attempts } }))} /> }] : []),
    ...((Sports.formOf(lineSport) === "distance" && Sports.hasElevation(lineSport)) || (parties && draft.elevation) ? [{ id: "elevation", label: t("entry.add.elevation"), number: true, filled: !!draft.elevation, render: () => <MeasureField testID="elevation" keyboardType="number-pad" inputRef={input("elevation")} label={t("entry.add.elevation")} unit="m" placeholder="0" value={draft.elevation} onChangeText={(elevation) => setDraft({ elevation })} /> }] : []),
    ...fields.map((f): Add => ({
      id: f.id, label: metricLabel(f), short: shortLabel(f.id), number: f.type === "number", filled: extras[f.id] !== undefined && extras[f.id] !== null && extras[f.id] !== "",
      render: () => <MetricControl field={f} value={extras[f.id]} last={f.type === "number" ? "0" : undefined} inputRef={input(f.id)} error={fault(f.id)} onChange={(v) => setDraft((d) => ({ ...d, extras: withMetric(lineSport, d.extras ?? {}, f.id, v) }))} />,
    })),
    { id: "note", label: t("entry.add.note"), filled: !!draft.note, render: () => <TextField testID="session-note" multiline inputRef={input("note")} label={t("entry.add.note")} placeholder={t("entry.add.notePlaceholder")} value={draft.note} maxLength={noteLimit(plus)} onChangeText={(note) => setDraft({ note: note.slice(0, noteLimit(plus)) })} /> },
  ];
  // R7: before 15 an empty health value is not offered. Without an age, one entry asks for it, then gives the fields back.
  const kept = healthRight === "yes" ? [] : all.filter((a) => Accords.CHAMPS_SANTE.includes(a.id) && !a.filled);
  const adds = all.flatMap((a): Add[] => (!kept.includes(a) ? [a] : a === kept[0] && healthRight === "age" ? [{ id: HEALTH, label: t("accords.health.setting"), filled: false, render: () => null }] : []));
  const open = adds.filter((a) => a.filled || usual.includes(a.id) || added.includes(a.id));
  const closed = adds.filter((a) => !open.includes(a));
  const noteClosed = closed.some((a) => a.id === "note");
  const measures = closed.filter((a) => a.id !== "note");
  const offered = [...measures.slice(0, noteClosed ? ADDS - 1 : ADDS), ...closed.filter((a) => a.id === "note")];
  const others = closed.filter((a) => !offered.includes(a));
  const file = form === "distance" && !draft.gpx && !parties;
  // One more sport: the last line of « Autre ». An event has its own button, in sight.
  const alone = structureOpen && !parties && !draft.replaces && !draft.gpx && !draft.gpsRouteId, another = alone && !Structure.MULTISPORT.includes(sport);
  const [listing, setListing] = useState(false);
  const add = async (id: string, fromList = false) => {
    if ((id === HEALTH || Accords.CHAMPS_SANTE.includes(id)) && !accords.get().canNote) {
      if (fromList) setListing(false);
      if (!(await askHealth()) || !mounted.current) return;
      if (id === HEALTH) id = kept[0]!.id;
    }
    wanted.current = { id, wait: fromList ? 350 : 50 };
    setAdded((ids) => [...ids, id]);
    setListing(false);
  };
  // Two numbers side by side, anything else on its own line.
  const lines: Add[][] = [];
  for (const a of open) {
    const row = lines.at(-1);
    if (a.number && row?.length === 1 && row[0]!.number) row.push(a);
    else lines.push([a]);
  }

  const km = num(draft.distance), minutes = draftDuration(draft);
  const pace = Sports.paceMode(sport) === "pace";
  const speedOf = (d: number, m: number) => (pace ? Format.pace(d, m) : Format.speed(d, m)).replace(/\s*(\/km|min\/km|km\/h)$/, "");
  const computed = km && minutes ? speedOf(km, minutes) : null;
  // The duration (three numbers) and the pace share a line when there is room for both.
  const beside = fontScale <= LARGE && width >= 345 * Math.max(1, fontScale);
  const time3 = `${Math.floor(ms / 3600000) ? `${Math.floor(ms / 3600000)}:` : ""}${String(Math.floor((ms % 3600000) / 60000)).padStart(2, "0")}:${String(Math.floor(ms / 1000) % 60).padStart(2, "0")}`;
  const unseen = errors && !(parties && fieldOf(errors.field)?.startsWith("parties.")) && !["distance", "meters", "value", "duration", "date", "time", "exercises", "best"].includes(fieldOf(errors.field) ?? "") && !open.some((a) => a.id === fieldOf(errors.field)) ? errors.message : null;

  return (
    <Screen
      ref={scroll}
      keyboard
      contentContainerStyle={{ gap: 20, paddingTop: 8, ...(live ? { flexGrow: 1 } : null) }}
      footer={live
        ? <DirectButton sport={sport} blocked={blocked} settings={settings} onSettings={setSettings} onStart={startLive} onOpenWaiting={openWaiting} onRoutes={() => navigation.navigate("Routes")} />
        : (
          <View style={{ gap: 8 }}>
            {unseen ? <Txt as="secondary" tone="error" accessibilityRole="alert" accessibilityLiveRegion="assertive">{unseen}</Txt> : null}
            <RestBar rest={rest} />
            <Button session label={record.isPending ? t("session.form.saving") : t("session.form.save")} loading={record.isPending} onPress={save} testID="session-save" />
          </View>
        )}
    >
      {correcting ? <View testID="correction-notice"><Block><Txt>{correcting.reason ? t("entry.form.correctingWhy", { reason: correcting.reason }) : t("entry.form.correcting")}</Txt></Block></View> : null}
      {/* A finished GPS recording opened by another form is kept on the phone until it is sent or given up: say so, never overwrite it. */}
      {pinnedRecording ? (
        <View testID="pinned-recording">
          <Block>
            <Txt>{t("entry.form.pinned", { sport: Sports.label(pinnedRecording.sport) })}</Txt>
            <Txt as="secondary">{t("entry.form.pinnedNote")}</Txt>
            <ButtonRow buttons={[
              { kind: "text", label: t("session.form.pinnedOpen"), onPress: () => navigation.replace("SessionForm", { sport: pinnedRecording.sport }) },
              { kind: "text", label: t("session.form.pinnedDiscard"), onPress: () => Alert.alert(t("session.form.discardTitle"), t("session.form.discardText"), [
                { text: t("session.syncCard.keep"), style: "cancel" },
                { text: t("session.form.discard"), style: "destructive", onPress: () => void discardDraft(owner) },
              ]) },
            ]} />
          </Block>
        </View>
      ) : null}
      {draft.ensembleDit ? <View testID="session-ensemble"><Txt as="row">{t("commune.meme.titre")}</Txt><Txt as="secondary">{draft.ensembleDit}</Txt></View> : null}
      {replaces || draft.replaces || shaped ? null : <Segmented label={t("entry.form.mode")} testID="mode" value={mode} onChange={setMode} options={[{ value: "done", label: t("entry.form.done") }, { value: "live", label: t("entry.form.live") }]} />}

      {live ? (
        <>
          <DirectPanel sport={sport} last={last} />
          {settings.follow ? <FollowRow id={settings.follow} onRemove={() => setSettings(({ follow: _, ...s }) => s)} onRoutes={() => navigation.navigate("Routes")} /> : null}
        </>
      ) : (
        <>
          <View onLayout={place("when")} style={{ marginVertical: -12 }}><WhenRow draft={draft} onChange={setDraft} error={fault("date") ?? fault("time")} note={historical ? t("entry.form.historical") : null} /></View>

          {/* The stopwatch of the form: only while it holds a time (it was started here, or before this version). */}
          {running || ms > 0 ? (
            <View testID="stopwatch" accessibilityLabel={t("session.form.stopwatchA11y", { clock: time3 })}>
              <Block>
                <Txt as="secondary">{t("entry.form.clock")}</Txt>
                <Figure size="mid" value={time3} />
                <ButtonRow buttons={[
                  { kind: "secondary", icon: running ? "pause" : "play", label: running ? t("session.form.pause") : t("session.form.resume"), onPress: () => setStopwatch(owner, running ? { elapsed: elapsedMs(timer), started: null } : { elapsed: timer.elapsed, started: Date.now() }), testID: "stopwatch-toggle" },
                  { kind: "secondary", label: t("entry.form.clockUse"), onPress: useStopwatch, testID: "stopwatch-use" },
                ]} />
                <Button kind="text" label={t("session.form.reset")} onPress={() => setStopwatch(owner, { elapsed: 0, started: null })} testID="stopwatch-reset" />
              </Block>
            </View>
          ) : null}

          <View onLayout={place("measures")} style={{ gap: 16 }}>
            {/* Last time, and one touch to take it again. Gone as soon as a measure is written. */}
            {above ? lastLine : null}
            {parties ? (
              <Parties draft={draft} onChange={setDraft} logs={logs} rest={rest} fault={fault} input={input} place={place} onAjouter={() => setAdding(true)} onTransition={() => openTo([TRANSITION])} onRetirer={removePart} />
            ) : form === "distance" ? (
              <>
                <MeasureField size="big" inputRef={input("distance")} label={t("session.gpx.distance")} unit="km" value={draft.distance} placeholder={aim?.distance || "0"} accessibilityHint={fault("distance")} onChangeText={(distance) => setDraft({ distance })} onFocus={reveal} error={fault("distance")} testID="distance" />
                <View style={{ flexDirection: beside ? "row" : "column", alignItems: beside ? "flex-start" : "stretch", gap: beside ? 12 : 20 }}>
                  {duration()}
                  <View style={{ flex: beside ? 1 : undefined, gap: 2 }} accessible accessibilityLabel={`${t(pace ? "entry.form.pace" : "entry.form.speed")} ${computed ?? ""}`.trim()} testID="pace">
                    <Txt as="secondary">{t(pace ? "entry.form.pace" : "entry.form.speed")}</Txt>
                    <Txt as="figureMid" color={computed ? colors.tx : colors.tx2} maxFontSizeMultiplier={1.6} style={{ paddingTop: 3 }}>{computed ?? "–"}</Txt>
                  </View>
                </View>
              </>
            ) : form === "swim" ? (
              <>
                <MeasureField size="big" inputRef={input("meters")} label={t("session.form.swimDistance")} unit="m" keyboardType="number-pad" value={draft.meters} placeholder={aim?.distance || "0"} onChangeText={(meters) => setDraft({ meters })} onFocus={reveal} error={fault("meters")} testID="meters" />
                {duration()}
                <Segmented label={t("entry.form.pool")} testID="pool" value={draft.pool} onChange={(pool) => setDraft({ pool })} options={[{ value: "25", label: t("entry.form.pool25") }, { value: "50", label: t("entry.form.pool50") }, { value: "open", label: t("entry.form.poolOpen") }]} />
              </>
            ) : form === "strength" || form === "bodyweight" ? (
              <>
                <ExerciseEditor exercises={draft.exercises} onChange={(exercises) => setDraft({ exercises })} bodyweight={form === "bodyweight"} error={fault("exercises")} suggestions={suggestions} lastFor={(name) => lastPerformance(sportLogs, name)} rest={rest} structure={structureOpen || draft.structure ? { origine: draft.structure?.origine } : undefined} />
                {form === "strength" && !shaped ? <RoutineTools keep={!structureOpen} exercises={draft.exercises} fill={routineDraft} onFill={(exercises) => setDraft({ exercises })} onManage={() => navigation.navigate("Routines")} /> : null}
              </>
            ) : form === "climbing" ? (
              <>
                <ClimbingEditor draft={draft} logs={sportLogs} onChange={setDraft} />
                {fault("best") ? <Txt as="secondary" tone="error" accessibilityLiveRegion="polite">{fault("best")}</Txt> : null}
                {duration()}
              </>
            ) : (
              <>
                {["min", "h"].includes(Sports.unitOf(sport)) ? null : <MeasureField size="big" inputRef={input("value")} label={Sports.unitOf(sport) === "saut" ? t("entry.form.jumps") : Sports.unitOf(sport) === "m" ? t("session.edit.distanceM") : t("entry.form.value", { unit: storedUnitLabel(Sports.unitOf(sport)) })} value={draft.value} placeholder="0" onChangeText={(value) => setDraft({ value })} error={fault("value")} testID="value" />}
                {duration(["min", "h"].includes(Sports.unitOf(sport)) ? "big" : "mid")}
              </>
            )}
            {parties ? null : <Prevu plan={draft.structure?.plan} ecrit={[draft.durH, draft.durM, draft.durS, draft.distance, draft.meters].some((v) => num(v) !== null)} testID="prevu"
              onPress={() => setDraft((d) => { const { distance, ...time } = aim!; return { ...d, ...time, ...(distance ? (enMetres(sport) ? { meters: distance } : { distance }) : {}), gpxDurationEdited: true }; })} />}
            {parties ? null : <Efforts efforts={draft.structure?.efforts} onChange={(efforts) => setDraft((d) => ({ ...d, structure: { ...d.structure, efforts } }))} testID="seance" />}
            {alone && detaillable(sport) ? <Button kind="secondary" label={t("modeles.detailler")} onPress={() => openTo([])} testID="detailler" /> : null}
            {structureOpen && aGarder(draft) ? <GarderModele structure={() => modeleDuBrouillon(draftRef.current)} titre={draft.structure?.titre} origine={draft.structure?.origine} onGarde={({ id, titre }) => setDraft((d) => ({ ...d, structure: { ...d.structure, origine: id, titre } }))} /> : null}
            {draft.gpx ? (
              <>
                <GpxPreview sport={sport} gpx={draft.gpx} distance={draft.distance} zone={zoneOf(draft)} />
                {draft.gpx.timing === "missing" ? <Txt as="secondary">{t("session.form.gpxNoTime")}</Txt> : gpxGapText(draft.gpx) ? <Txt as="secondary" testID="gpx-gap">{gpxGapText(draft.gpx)}</Txt> : draft.gpx.movingMinutes ? null : <Txt as="secondary">{t("session.form.gpxNoDuration")}</Txt>}
                {fileNotes(draft.gpx).length ? <Txt as="secondary" testID="file-notes">{fileNotes(draft.gpx).join(" ")}</Txt> : null}
                {original || (draft.gpx.format ?? "gpx") !== "gpx" ? null : <Txt as="secondary">{t("session.form.reselectGpx")}</Txt>}
                {tracesOpen && fileTrace ? <ListRow title={t("session.file.keepTrace")} detail={t("session.file.keepTraceHint")} chevron={false} last
                  control={<TitanSwitch label={t("session.file.keepTrace")} hint={t("session.file.keepTraceHint")} value={draft.keepTrace === true} onValueChange={(on) => { void keepTrace(on); }} testID="keep-trace" />} /> : null}
                <ButtonRow buttons={[
                  ...(original ? [{ kind: "text" as const, label: t("session.form.exportGpx"), loading: exportingGpx, onPress: exportGpx }] : []),
                  { kind: "text", label: t("session.form.manual"), onPress: () => { ++gpxRead.current; setGpxOriginal(null); setFileTrace(null); setDraft(removeGpxImport); } },
                ]} />
              </>
            ) : null}
          </View>

          <EffortSlider value={draft.rpe} onChange={(rpe) => setDraft({ rpe })} />

          {lines.map((row) => (row.length > 1 ? <FieldRow key={row[0]!.id}>{row.map((a) => <View key={a.id}>{a.render()}</View>)}</FieldRow> : <View key={row[0]!.id}>{row[0]!.render()}</View>))}
          {offered.length || others.length || file || another ? (
            <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 8 }} testID="adds">
              {offered.map((a) => <Chip key={a.id} icon="plus" label={a.short ?? a.label} onPress={() => add(a.id)} testID={`add-${a.id}`} />)}
              {others.length || file || another ? <Chip opens label={gpxBusy ? t("entry.form.reading") : t("entry.add.other")} onPress={() => setListing(true)} testID="add-other" /> : null}
            </View>
          ) : null}
          <LocalSheet visible={listing} onClose={() => setListing(false)} title={t("entry.add.title")}>
            {others.map((a, i) => <ListRow key={a.id} testID={`add-${a.id}`} title={a.label} chevron={false} last={!file && !another && i === others.length - 1} onPress={() => add(a.id, true)} />)}
            {file ? <ListRow testID="gpx-import" title={t("entry.form.file")} chevron={false} last={!another} onPress={async () => { setListing(false); await sheetsClosed(); return importGpx(); }} /> : null}
            {another ? <ListRow testID="add-sport" title={t("modeles.ajouterSport")} chevron={false} last onPress={() => { setListing(false); setAdding(true); }} /> : null}
          </LocalSheet>
          {structureOpen || parties ? <TousSports visible={adding} onClose={() => setAdding(false)} onChoisir={(id) => openTo([id])} /> : null}
        </>
      )}
      <TousSports autre visible={!!sportless} phrase={sportless ? sportlessText(sportless) : ""} onClose={() => { setSportless(null); queueMicrotask(() => answerSport(null)); }} onChoisir={(id, note) => answerSport({ sport: id, note })} />
      <LocalSheet visible={!!parts} onClose={() => answerPart(null)} title={t("session.file.several")}>
        {(parts ?? []).map((p, i, all) => <ListRow key={i} testID={`file-part-${i}`} title={p.sport ? Sports.label(p.sport) : Sports.label(sport)} detail={partText(p)} chevron={false} last={i === all.length - 1} onPress={() => answerPart(p)} />)}
      </LocalSheet>
    </Screen>
  );
}

/** « Fréquence cardiaque » is enough on a button. */
// i18n-dynamic: "entry.add.short."
const shortLabel = (id: string) => { const key = `entry.add.short.${id}`; return hasMessage(key) ? t(key as MessageKey) : undefined; };

/** The name a refused field has in the form (buildSession speaks of the payload). */
function fieldOf(field: string | null): string | null {
  if (field === "climbing.successes") return "attempts";
  return field?.replace(/^(extras|climbing)\./, "") ?? null;
}
