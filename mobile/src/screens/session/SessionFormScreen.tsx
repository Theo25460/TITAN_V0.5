import { DateTimePickerAndroid } from "../../components/Picker";
import * as DocumentPicker from "expo-document-picker";
import * as FileSystem from "expo-file-system/legacy";
import { usePreventRemove } from "@react-navigation/native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useEffect, useMemo, useRef, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { Alert } from "../../components/Dialog";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { Chip } from "../../components/Chip";
import { Field } from "../../components/Field";
import { Icon } from "../../components/Icon";
import { Tap } from "../../components/Pressable";
import { RpeSelector } from "../../components/RpeSelector";
import { Screen } from "../../components/Screen";
import { Section } from "../../components/Section";
import { Segmented } from "../../components/Segmented";
import { T } from "../../components/Text";
import { useToast } from "../../components/Toast";
import { EffortRules, Format, Gpx, SessionMatch, Sports } from "../../core";
import { applyGpxImport, BELAYS, buildSession, climbLabel, draftDuration, freshDraft, GRADE_LADDER, GRADE_SYSTEMS, lastPerformance, noteLimit, num, removeGpxImport, rpeText, type SessionDraft } from "../../core/session";
import type { MatchFacts, MatchResult } from "../../core";
import { formatNumber, getLocale, getLocaleTag, hasMessage, t } from "../../i18n";
import type { MessageKey } from "../../i18n/messages";
import type { TrainingLog } from "../../core/types";
import { useOwner } from "../../data/auth";
import { discardDraft, draftCleanup, elapsedMs, saveDraft, setStopwatch, useDrafts } from "../../data/drafts";
import { useLogs, useProfile, useRecordSession } from "../../data/hooks";
import { useQueue } from "../../data/queue";
import { shareTextFile } from "../../lib/exportFile";
import { haptic } from "../../lib/haptics";
import type { RootParams } from "../../navigation/types";
import { colors, familyColors, space, spaces, TOUCH } from "../../theme/tokens";
import { GPS_SPORTS } from "../../lib/gpsTrack";
import { storedUnitLabel } from "../../core/sportMetrics";
import { ExerciseEditor } from "./ExerciseEditor";
import { SportMetricsEditor } from "./SportMetricsEditor";

const pad = (n: number) => String(n).padStart(2, "0");

/** SIM-09: the website's words for a file TITAN does not read (js/app/seance.js, onGpx). French reference text (tests and website);
    the screen shows gpxFormatMessage(), in the app language. */
export const GPX_FORMAT = "Choisis un fichier GPX (.gpx). Les formats FIT et TCX ne sont pas pris en charge.";
export const gpxFormatMessage = () => t("session.form.gpxFormat");
/** A name that ends with another extension (.fit, .tcx, .kml, and .xml as on the website, B2 C2-15: only .gpx is accepted).
    A name without extension (some Android document providers give the display name only) is read and judged on its content. */
export const refusedFormat = (name: string | null | undefined) => {
  const ext = /\.([a-z0-9]{1,6})$/i.exec(String(name ?? "").trim())?.[1]?.toLowerCase();
  return !!ext && ext !== "gpx";
};

/** SIM-09: what was read in the file, before the session is saved: the sport it fills, the date, the duration and the distance.
    A value the file does not hold is a dash, never a guess: a GPX without times gets no duration.
    B2 C2-10: date, duration and distance are those kept from the file when it was imported (draft.gpx), never the fields the athlete
    may have corrected since; the kind of file is said as on the website (seance.js gpxImportHtml) when the parser gave it. A draft
    stored before the read distance was kept has only the Distance field: that line then says « Distance saisie », not « lu ». */
export const gpxKindLabel = (gpx: Pick<NonNullable<SessionDraft["gpx"]>, "kind" | "routeType">) =>
  gpx.kind === "recorded" ? t("session.gpx.kindRecorded") : gpx.kind === "route" ? (gpx.routeType === "planned_route" ? t("session.gpx.kindPlanned") : t("session.gpx.kindUntimed")) : gpx.kind === "incomplete" ? t("session.gpx.kindIncomplete") : null;
function GpxPreview({ sport, gpx, distance }: { sport: string; gpx: NonNullable<SessionDraft["gpx"]>; distance: string }) {
  const start = gpx.start ? new Date(gpx.start) : null;
  const date = start && !Number.isNaN(start.getTime()) ? `${Format.longDate(start)} · ${pad(start.getHours())}:${pad(start.getMinutes())}` : "—";
  const moving = gpx.movingMinutes && gpx.movingMinutes > 0 ? gpx.movingMinutes : null;
  const total = gpx.elapsedMinutes && gpx.elapsedMinutes > 0 ? gpx.elapsedMinutes : null;
  const duration = moving ? (total ? t("session.gpx.movingTotal", { moving: Format.duration(moving), total: Format.duration(total) }) : t("session.gpx.moving", { moving: Format.duration(moving) })) : "—";
  const read = typeof gpx.fileKm === "number" && Number.isFinite(gpx.fileKm) ? gpx.fileKm : null;
  const kind = gpxKindLabel(gpx);
  const typed = !("fileKm" in gpx);
  const rows: [string, string, string][] = [
    ["sport", t("session.gpx.sport"), Sports.label(sport)],
    ...(kind ? [["kind", t("session.gpx.file"), kind] as [string, string, string]] : []),
    ["date", t("session.gpx.date"), date],
    ["duration", t("session.gpx.duration"), duration],
    !typed ? ["distance", t("session.gpx.distance"), read !== null ? Format.distance(read) : "—"] : ["distance", t("session.gpx.typedDistance"), distance.trim() ? `${distance.trim()} km` : "—"],
  ];
  return (
    <Card tone="flat" testID="gpx-preview" style={{ gap: space.s1 }}>
      <T variant="eyebrow">{t("session.gpx.eyebrow")}</T>
      {rows.map(([key, label, value]) => (
        <View key={key} style={styles.row} accessible accessibilityLabel={t("session.gpx.a11y", { label, value: value === "—" ? (key === "distance" && typed ? t("session.gpx.notTyped") : t("session.gpx.notInFile")) : value })} testID={`gpx-preview-${key}`}>
          <T variant="small" tone="muted" style={{ width: 72 }}>{label}</T>
          <T variant="small" style={{ flex: 1 }}>{value}</T>
        </View>
      ))}
    </Card>
  );
}

/** The words of « same session? » (src/core/web/session-match.js, French). French keeps the module's own sentences and values;
    English and German are rebuilt from its identifiers (sources, reason ids, divergent fields) and the facts it compared. */
// i18n-dynamic: "session.dup."
function duplicateText(match: MatchResult, twin: TrainingLog): { title: string; message: string } {
  const fr = getLocale() === "fr";
  const when = new Date(twin.date).toLocaleString(fr ? "fr-FR" : getLocaleTag(), { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
  const file = !!match.rule?.startsWith("Même fichier");
  const title = file ? t("session.dup.fileTitle") : match.verdict === "ambiguous" ? t("session.dup.ambiguousTitle") : t("session.dup.title");
  const known = (key: string) => (hasMessage(key) ? t(key as MessageKey) : null);
  const source = (id: string) => (fr ? SessionMatch.SOURCES[id] || "Saisie manuelle" : known(`session.dup.source.${id}`) ?? t("session.dup.source.manual"));
  const tag = getLocaleTag();
  const value = (field: string, f: MatchFacts) => {
    if (field === "sport") return Sports.label(f.sport);
    if (field === "start") return Number.isFinite(f.start) ? `${new Date(f.start).toLocaleDateString(tag, { weekday: "short", day: "numeric", month: "short" })} · ${new Date(f.start).toLocaleTimeString(tag, { hour: "2-digit", minute: "2-digit" })}` : "—";
    if (field === "duration") return f.minutes ? Format.duration(f.minutes) : "—";
    return f.km ? Format.distance(f.km) : "—";
  };
  const diffs = match.divergences
    .map((d) => t("session.dup.diff", { label: fr ? d.label : known(`session.dup.field.${d.field}`) ?? d.label, logged: fr ? d.b : value(d.field, match.b), here: fr ? d.a : value(d.field, match.a) }))
    .join("\n");
  const reasons = match.reasons.map((r) => (fr ? SessionMatch.REASONS[r] : known(`session.dup.reason.${r}`) ?? SessionMatch.REASONS[r])).join(" ");
  const rule = file ? t("session.dup.sameFile") : fr ? match.rule : t("session.dup.rule");
  const head = t("session.dup.head", { sport: Sports.label(twin.sport), when, logged: source(match.b.source), here: source(match.a.source) });
  return { title, message: [head, rule, reasons, diffs, t("session.dup.footer")].filter(Boolean).join("\n") };
}

/** Pre-fill from an earlier session (duplicate), like the website's "Refaire cette séance". */
function prefillFrom(log: TrainingLog, base: SessionDraft): SessionDraft {
  const d = { ...base };
  const det = log.details || {};
  if (log.unit === "km") d.distance = String(log.val);
  if (log.unit === "m" && Sports.formOf(log.sport) === "swim") d.meters = String(log.val);
  const dur = Number(det.duration || det.val2) || 0;
  if (dur > 0) {
    d.durH = dur >= 60 ? String(Math.floor(dur / 60)) : "";
    d.durM = String(Math.floor(dur % 60));
    const sec = Math.round((dur - Math.floor(dur)) * 60);
    d.durS = sec ? String(sec) : "";
  }
  if (det.elevation) d.elevation = String(det.elevation);
  if (det.bio?.rpe) d.rpe = Number(det.bio.rpe);
  if (Array.isArray(det.exercises) && det.exercises.length)
    d.exercises = det.exercises.map((e) => ({
      name: e.name,
      variant: e.variant || "",
      kind: e.kind || "weighted",
      sets: (e.setRows?.length ? e.setRows : [{ weight: e.weight || 0, reps: e.reps || 0, rir: null }]).map((s) => ({ weight: s.weight ? String(s.weight) : "", reps: s.reps ? String(s.reps) : "", rir: s.rir === null || s.rir === undefined ? "" : String(s.rir), seconds: s.seconds ? String(s.seconds) : "" })),
    }));
  const x = (det.extras || {}) as Record<string, unknown>;
  d.extras = { ...x };
  if (x.pool) d.pool = String(x.pool);
  if (x.climbing_discipline) d.climbing = { ...d.climbing, discipline: x.climbing_discipline === "Voie" ? "Voie" : "Bloc", location: x.location === "Extérieur" ? "Extérieur" : "Salle", system: String(x.grade_system || d.climbing.system), belay: String(x.belay || ""), attempts: x.attempts == null ? "" : String(x.attempts), successes: x.successful_routes == null ? "" : String(x.successful_routes), best: String(x.max_done || "") };
  return d;
}

function correctionOf(log: TrainingLog): Partial<SessionDraft> {
  const d = new Date(log.date);
  if (Number.isNaN(d.getTime())) return {};
  const pad = (n: number) => String(n).padStart(2, "0");
  return { when: "other", date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, time: `${pad(d.getHours())}:${pad(d.getMinutes())}`, note: String(log.details?.note || "") };
}

export function SessionFormScreen({ navigation, route }: NativeStackScreenProps<RootParams, "SessionForm">) {
  const owner = useOwner();
  const { sport, duplicateOf, quickMinutes, replaces, importGpx: wantsImport, chrono: wantsChrono } = route.params;
  const drafts = useDrafts();
  const { logs } = useLogs();
  const queue = useQueue();
  const sportLogs = useMemo(() => logs.filter((log) => log.sport === sport), [logs, sport]);
  const suggestions = useMemo(() => {
    const names = new Set<string>();
    for (const log of sportLogs) {
      for (const exercise of log.details?.exercises ?? []) {
        names.add(exercise.name);
        if (names.size === 8) return [...names];
      }
    }
    return [...names];
  }, [sportLogs]);
  const profile = useProfile().data;
  const record = useRecordSession();
  const toast = useToast();
  const scroll = useRef<ScrollView>(null);
  const [errors, setErrors] = useState<{ field: string | null; message: string } | null>(null);
  const [now, setNow] = useState(Date.now());
  const [gpxOriginal, setGpxOriginal] = useState<{ owner: string; sport: string; name: string; text: string } | null>(null);
  const [exportingGpx, setExportingGpx] = useState(false);
  const gpxRead = useRef(0);
  const [gpxBusy, setGpxBusy] = useState(false);
  const mounted = useRef(true);
  const gpxScope = useRef({ owner, sport });
  gpxScope.current = { owner, sport };
  useEffect(() => {
    mounted.current = true;
    setGpxOriginal(null);
    setExportingGpx(false);
    return () => { mounted.current = false; ++gpxRead.current; };
  }, [owner, sport]);
  const original = gpxOriginal?.owner === owner && gpxOriginal.sport === sport ? gpxOriginal : null;

  // The GPS recording this form shows, when it was opened from the stored draft: only that form may edit (or clear) the recording.
  const editing = useRef<string | undefined>(undefined);
  const [draft, setDraftState] = useState<SessionDraft>(() => {
    const stored = drafts.stored?.draft;
    if (stored && stored.sport === sport && !duplicateOf) {
      editing.current = stored.gpsRouteId;
      return stored;
    }
    const base = freshDraft(sport);
    const source = duplicateOf ? logs.find((l) => l.id === duplicateOf || l.client_event_id === duplicateOf) : null;
    // H5: « Juste 10 minutes » opens the form with the duration already filled; the player only confirms.
    if (!source && quickMinutes && quickMinutes > 0 && quickMinutes <= 60) return { ...base, durM: String(Math.round(quickMinutes)) };
    // « Corriger et renvoyer » (V1.6.1): the refused session's own day, time and note, and the key of the entry it replaces.
    if (source && replaces) return { ...prefillFrom(source, base), ...correctionOf(source), replaces };
    return source ? prefillFrom(source, base) : base;
  });
  const draftRef = useRef(draft);
  const dirty = useRef(false);
  const saved = useRef(false);
  const saving = useRef(false);
  useEffect(() => {
    const stored = drafts.stored?.draft;
    if (!dirty.current && !duplicateOf && stored?.sport === sport && stored !== draftRef.current) {
      editing.current = stored.gpsRouteId;
      draftRef.current = stored;
      setDraftState(stored);
    }
  }, [drafts.stored, duplicateOf, sport]);
  const setDraft = (patch: Partial<SessionDraft> | ((d: SessionDraft) => SessionDraft)) => {
    if (saving.current || saved.current) return;
    dirty.current = true;
    setErrors(null);
    const next = typeof patch === "function" ? patch(draftRef.current) : { ...draftRef.current, ...patch };
    draftRef.current = next;
    setDraftState(next);
    void saveDraft(owner, next, { editing: editing.current }).catch(() => {
      if (mounted.current && draftRef.current === next && !saved.current) toast({ kind: "warn", title: t("session.form.draftNotSaved") });
    });
  };

  // A finished GPS recording this form did not open (another sport, a session to redo, a form typed before it was recorded) is
  // pinned: this form is not kept as the draft. A clean form of the same sport is not concerned: it adopts the recording above.
  const waiting = drafts.stored?.draft;
  const correcting = draft.replaces ? queue.items.find((i) => i.key === draft.replaces && i.status === "error") ?? null : null;
  const pinnedRecording = waiting?.gpsRouteId && waiting.gpsRouteId !== editing.current && (waiting.sport !== sport || !!duplicateOf || dirty.current) ? waiting : null;
  const form = Sports.formOf(sport);
  const fam = Sports.familyOf(sport);
  const timer = drafts.timer;
  const running = !!timer.started;
  useEffect(() => {
    navigation.setOptions({ title: Sports.label(sport) });
  }, [navigation, sport]);
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [running]);

  // Android back: leaving keeps the draft on the device; say so instead of losing the input silently.
  usePreventRemove(dirty.current, ({ data }) => {
    if (saved.current) return navigation.dispatch(data.action);
    Alert.alert(t("session.form.leaveTitle"), t("session.form.leaveText"), [
      { text: t("session.form.keepTyping"), style: "cancel" },
      { text: t("session.form.leave"), onPress: () => navigation.dispatch(data.action) },
    ]);
  });

  const build = useMemo(() => buildSession(draft), [draft]);
  const preview = useMemo(() => {
    if (!build.val) return null;
    return EffortRules.effort({ sport, profile: Sports.profileOf(sport), unit: build.unit, val: build.val, details: build.details });
  }, [build, sport]);
  const historical = build.at ? EffortRules.isHistorical(build.at.getTime()) : false;
  const dur = draftDuration(draft);
  const km = num(draft.distance);

  // `now` ticks every second while the stopwatch runs, so this value refreshes.
  const ms = now >= 0 ? elapsedMs(timer) : 0;
  const clock = (() => {
    const s = Math.floor(ms / 1000);
    return `${Math.floor(s / 3600) ? `${Math.floor(s / 3600)}:` : ""}${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
  })();

  function useStopwatch() {
    const total = Math.round(ms / 1000);
    setDraft({ durH: total >= 3600 ? String(Math.floor(total / 3600)) : "", durM: String(Math.floor((total % 3600) / 60)), durS: String(total % 60), gpxDurationEdited: true });
    haptic("success");
  }

  function pickDate() {
    const current = new Date(`${draft.date}T${draft.time || "12:00"}:00`);
    DateTimePickerAndroid.open({
      value: Number.isNaN(current.getTime()) ? new Date() : current,
      mode: "date",
      maximumDate: new Date(),
      onChange: (e, d) => {
        if (e.type === "set" && d) setDraft({ date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` });
      },
    });
  }
  function pickTime() {
    const [h, m] = (draft.time || "12:00").split(":").map(Number);
    const value = new Date();
    value.setHours(h || 0, m || 0, 0, 0);
    DateTimePickerAndroid.open({
      value,
      mode: "time",
      is24Hour: true,
      onChange: (e, d) => {
        if (e.type === "set" && d) setDraft({ time: `${pad(d.getHours())}:${pad(d.getMinutes())}` });
      },
    });
  }

  async function importGpx() {
    if (saving.current || saved.current) return;
    const sequence = ++gpxRead.current;
    const current = () => sequence === gpxRead.current && gpxScope.current.owner === owner && gpxScope.current.sport === sport && !saved.current;
    try {
      const pick = await DocumentPicker.getDocumentAsync({ type: ["application/gpx+xml", "application/xml", "text/xml", "application/octet-stream"], copyToCacheDirectory: true });
      if (pick.canceled || !pick.assets?.[0]) return;
      const file = pick.assets[0];
      let source: string;
      try {
        if (!current()) return;
        // SIM-09: a file of another format says which one TITAN reads (the website's words), before anything is read.
        if (refusedFormat(file.name)) return toast({ kind: "warn", title: t("session.form.gpxUnreadable"), message: gpxFormatMessage() });
        // Some document providers give no size: the cached copy is measured instead, so a huge file is refused before it is read.
        const size = file.size ?? (await FileSystem.getInfoAsync(file.uri).then((info) => (info.exists ? info.size : null)).catch(() => null));
        if (!current()) return;
        if (size == null) return toast({ kind: "warn", title: t("session.form.sizeUnknownTitle"), message: t("session.form.sizeUnknownText") });
        if (size > 15 * 1024 * 1024) return toast({ kind: "warn", title: t("session.form.tooBigTitle"), message: t("session.form.tooBigText") });
        setGpxBusy(true);
        source = await FileSystem.readAsStringAsync(file.uri);
        // The analysis is synchronous: let « Analyse du fichier… » reach the screen before it starts.
        await new Promise((resolve) => setTimeout(resolve, 0));
      } finally {
        // DocumentPicker makes its own cache copy. Never delete the source supplied by a document provider.
        if (FileSystem.cacheDirectory && file.uri.startsWith(`${FileSystem.cacheDirectory}DocumentPicker/`)) {
          void FileSystem.deleteAsync(file.uri, { idempotent: true }).catch(() => {});
        }
      }
      if (!current()) return;
      const result = Gpx.analyse(source);
      if (!result.ok) return toast({ kind: "warn", title: t("session.form.gpxUnreadable"), message: result.error });
      const filename = file.name.replace(/[/\\%?#\x00-\x1f]/g, "-");
      setGpxOriginal({ owner, sport, name: /\.gpx$/i.test(filename) ? filename : "titan-import.gpx", text: source });
      setDraft(d => applyGpxImport(d, result));
      toast({ kind: "ok", title: t("session.form.imported"), message: result.ignoredPoints ? t("session.form.importedIgnored", { distance: Format.distance(result.distanceKm), points: result.points, ignored: result.ignoredPoints }) : t("session.form.importedPoints", { distance: Format.distance(result.distanceKm), points: result.points }) });
    } catch {
      if (current()) toast({ kind: "warn", title: t("session.form.gpxUnreadable"), message: t("session.form.gpxReadFailed") });
    } finally {
      if (mounted.current) setGpxBusy(false);
    }
  }

  // B2 (R-5): opened from « Importer un fichier GPX » (Séance, sheet of a sport), the file chooser opens at once, once.
  // C2-16: like the chrono below, only once the stored draft is read (cold start): the restored draft is adopted first, and the file
  // is then applied over it, instead of the two overwriting each other.
  const askedImport = useRef(false);
  useEffect(() => {
    if (!wantsImport || askedImport.current || form !== "distance" || !drafts.ready) return;
    askedImport.current = true;
    navigation.setParams?.({ importGpx: undefined });
    void importGpx();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wantsImport, form, drafts.ready]);
  // « Démarrer en direct · chrono, sans GPS » (sheet of a sport): once the stored stopwatch is read, it runs. B2 C2-11: as the form's
  // own Démarrer / Reprendre button (and the website's chrono intent), a stopped stopwatch that holds time resumes from that time,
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

  const duplicateAccepted = useRef<string | null>(null);
  async function save() {
    if (saving.current || saved.current) return;
    const submitted = draftRef.current;
    const b = buildSession(submitted);
    if (b.errors.length) {
      setErrors(b.errors[0]);
      haptic("error");
      scroll.current?.scrollTo({ y: 0, animated: true });
      return;
    }
    // The same effort already in the journal (watch or Health Connect import, a GPX imported again, a session typed again): ask once,
    // never merge. Same rules and words as the website (src/core/web/session-match.js): both sources, their times, the diverging fields.
    // « Ce sont deux séances » is the athlete's decision: it is saved with the session (details.match.distinct_from).
    const details = b.details as { performedAt?: string; duration?: number; hasGpx?: boolean; gpxStats?: unknown; gpxFingerprint?: string; extras?: Record<string, unknown> };
    // The refused session this form corrects is not a twin of its own correction.
    const replacedId = submitted.replaces ? queue.items.find((i) => i.key === submitted.replaces)?.payload.details.client_event_id : null;
    const pool = replacedId ? logs.filter((l) => (l.client_event_id || l.id) !== replacedId) : logs;
    const match = details.performedAt
      ? SessionMatch.classify({ sport, unit: b.unit, val: b.val, date: details.performedAt, details: { duration: details.duration, hasGpx: details.hasGpx, gpxStats: details.gpxStats, gpxFingerprint: details.gpxFingerprint, extras: details.extras } } as never, pool)
      : null;
    const twin = (match?.b.raw as TrainingLog | undefined) ?? null;
    const twinId = twin ? String(twin.client_event_id || twin.id) : null;
    if (twin && match && duplicateAccepted.current !== twinId) {
      const { title, message } = duplicateText(match, twin);
      Alert.alert(
        title,
        message,
        [
          { text: t("session.dup.keep"), style: "cancel" },
          {
            text: t("session.dup.distinct"),
            onPress: () => {
              duplicateAccepted.current = twinId;
              const ids = [twinId!, twin.id].filter(Boolean).map(String);
              draftRef.current = { ...draftRef.current, distinctFrom: [...new Set([...(draftRef.current.distinctFrom || []), ...ids])] };
              void save();
            },
          },
        ],
      );
      return;
    }
    const clearSubmitted = draftCleanup(owner, submitted);
    saving.current = true;
    ++gpxRead.current;
    try {
      const payload = await record.mutateAsync(submitted);
      saved.current = true;
      await clearSubmitted().catch(() => {});
      if (!mounted.current || gpxScope.current.owner !== owner || gpxScope.current.sport !== sport) return;
      haptic("success");
      navigation.replace("SessionResult", { eventId: payload.details.client_event_id!, stored: { owner, payload } });
    } catch (e) {
      if (!mounted.current || gpxScope.current.owner !== owner || gpxScope.current.sport !== sport) return;
      const err = e as Error & { field?: string };
      setErrors({ field: err.field ?? null, message: err.message || t("session.form.notSavedError") });
      toast({ kind: "err", title: t("session.form.notSavedTitle"), message: t("session.form.notSavedText") });
    } finally {
      saving.current = false;
    }
  }

  const fieldError = (f: string) => (errors?.field === f ? errors.message : null);
  const durationBlock = (label = t("session.form.duration"), optional = false) => (
    <View style={{ gap: 6 }}>
      <T variant="caption" tone="muted">
        {optional ? t("session.form.optional", { label }) : label}
      </T>
      <View style={styles.row}>
        <Field compact value={draft.durH} onChangeText={(durH) => setDraft({ durH, gpxDurationEdited: true })} keyboardType="number-pad" suffix="h" placeholder="0" accessibilityLabel={t("session.form.hours")} testID="duration-h" />
        <Field compact value={draft.durM} onChangeText={(durM) => setDraft({ durM, gpxDurationEdited: true })} keyboardType="number-pad" suffix="min" placeholder="45" accessibilityLabel={t("session.form.minutes")} error={fieldError("duration") ? " " : null} testID="duration-m" />
        <Field compact value={draft.durS} onChangeText={(durS) => setDraft({ durS, gpxDurationEdited: true })} keyboardType="number-pad" suffix="s" placeholder="0" accessibilityLabel={t("session.form.seconds")} />
      </View>
      {fieldError("duration") ? (
        <T variant="caption" tone="err">
          {fieldError("duration")}
        </T>
      ) : null}
    </View>
  );

  return (
    <Screen
      ref={scroll}
      keyboard
      footer={
        <View style={{ gap: 6 }}>
          {errors ? (
            <T variant="small" tone="err" accessibilityRole="alert" accessibilityLiveRegion="assertive" numberOfLines={2}>
              {errors.message}
            </T>
          ) : null}
          <Button label={record.isPending ? t("session.form.saving") : t("session.form.save")} icon="check" loading={record.isPending} onPress={save} testID="session-save" />
        </View>
      }
    >
      {/* The kind of session keeps its line; the links sit beside it when there is room and under it, on the right, otherwise. */}
      <View style={styles.sportHead}>
        <View style={styles.sportKind}>
          <View style={[styles.famDot, { backgroundColor: familyColors[fam] }]} />
          <T variant="caption" tone="muted" style={styles.sportLabel}>
            {Sports.FAMILY_LABEL[fam]} · {Sports.FORMS[form].label}
          </T>
        </View>
        <View style={styles.sportLinks}>
          {GPS_SPORTS.has(sport) ? (
            <Tap onPress={() => navigation.navigate("GpsRecord", { sport })} accessibilityLabel={t("session.form.gpsA11y")} testID="gps-open" style={styles.change}>
              <T variant="caption" tone="accent">
                {t("session.form.gps")}
              </T>
            </Tap>
          ) : null}
          <Tap onPress={() => navigation.goBack()} accessibilityLabel={t("session.form.changeSportA11y")} style={styles.change}>
            <T variant="caption" tone="accent">
              {t("session.form.changeSport")}
            </T>
          </Tap>
        </View>
      </View>

      {/* A finished GPS recording opened by another form is kept on the phone until it is sent or given up: say so, never overwrite it. */}
      {correcting ? (
        <Card tone="flat" style={{ gap: 4 }} testID="correction-notice">
          <T variant="bodyStrong" tone="err">{t("session.form.correctionTitle")}</T>
          <T variant="small">{correcting.reason ? t("session.form.correctionReason", { reason: correcting.reason }) : t("session.form.correctionText")}</T>
        </Card>
      ) : null}
      {pinnedRecording ? (
        <Card style={{ gap: 8 }} testID="pinned-recording">
          <T variant="small">{t("session.form.pinned", { sport: getLocale() === "de" ? Sports.label(pinnedRecording.sport) : Sports.label(pinnedRecording.sport).toLowerCase() })}</T>
          <View style={{ flexDirection: "row", gap: space.s2 }}>
            <Button small kind="secondary" label={t("session.form.pinnedOpen")} style={{ flex: 1 }} onPress={() => navigation.replace("SessionForm", { sport: pinnedRecording.sport })} />
            <Button small kind="ghost" label={t("session.form.pinnedDiscard")} style={{ flex: 1 }} onPress={() => Alert.alert(t("session.form.discardTitle"), t("session.form.discardText"), [
              { text: t("session.syncCard.keep"), style: "cancel" },
              { text: t("session.form.discard"), style: "destructive", onPress: () => void discardDraft(owner) },
            ])} />
          </View>
        </Card>
      ) : null}

      <Section title={t("session.form.when")}>
        <Segmented
          value={draft.when}
          onChange={(when) => setDraft({ when })}
          options={[
            { value: "now", label: t("session.form.now") },
            { value: "yesterday", label: t("session.form.yesterday") },
            { value: "other", label: t("session.form.otherDay") },
          ]}
          accessibilityLabel={t("session.form.dateA11y")}
        />
        {draft.when !== "now" ? (
          <View style={styles.row}>
            {draft.when === "other" ? <Button label={new Date(`${draft.date}T12:00:00`).toLocaleDateString(getLocale() === "fr" ? "fr-FR" : getLocaleTag(), { weekday: "short", day: "numeric", month: "short", year: "numeric" })} kind="secondary" icon="calendar" onPress={pickDate} style={{ flex: 1.4 }} /> : null}
            <Button label={draft.time || "12:00"} kind="secondary" icon="clock" onPress={pickTime} style={{ flex: 1 }} />
          </View>
        ) : null}
        {fieldError("date") || fieldError("time") ? <T variant="caption" tone="err">{fieldError("date") || fieldError("time")}</T> : null}
        {historical ? (
          <T variant="caption" tone="warn">
            {t("session.form.historical")}
          </T>
        ) : null}
      </Section>

      <Section title={t("session.form.measures")}>
        {form === "distance" ? (
          <>
            <Field label={t("session.gpx.distance")} value={draft.distance} onChangeText={(distance) => setDraft({ distance })} keyboardType="decimal-pad" suffix="km" placeholder="10" error={fieldError("distance")} testID="distance" />
            {durationBlock(t("session.form.duration"), true)}
            {km && dur ? (
              <T variant="small" tone="accent">
                {Sports.paceMode(sport) === "pace" ? t("session.form.pace", { pace: Format.pace(km, dur) }) : t("session.form.speed", { speed: Format.speed(km, dur) })}
              </T>
            ) : null}
            {Sports.hasElevation(sport) ? <Field label={t("session.form.elevation")} value={draft.elevation} onChangeText={(elevation) => setDraft({ elevation })} keyboardType="number-pad" suffix="m" placeholder="0" /> : null}
            {/* The file import comes after the fields: distance and duration stay above the keyboard while typing. */}
            <Button small kind="secondary" icon="route" label={gpxBusy ? t("session.form.analysing") : draft.gpx ? t("session.form.gpxImported", { points: draft.gpx.points }) : t("session.sheet.gpx")} loading={gpxBusy} onPress={importGpx} testID="gpx-import" />
            {draft.gpx ? <>
              <GpxPreview sport={sport} gpx={draft.gpx} distance={draft.distance} />
              {draft.gpx.timing === "missing" ? <T tone="muted">{t("session.form.gpxNoTime")}</T> :
                draft.gpx.movingMinutes ? <T tone="muted">{t("session.form.gpxMoving", { duration: Format.duration(draft.gpx.movingMinutes) })}</T> :
                <T tone="muted">{t("session.form.gpxNoDuration")}</T>}
              {original ? <Button small kind="secondary" icon="share" label={t("session.form.exportGpx")} loading={exportingGpx} onPress={exportGpx} /> :
                <T variant="caption" tone="muted">{t("session.form.reselectGpx")}</T>}
              <Button small kind="ghost" label={t("session.form.manual")} onPress={() => {
                ++gpxRead.current;
                setGpxOriginal(null);
                setDraft(removeGpxImport);
              }} />
            </> : null}
          </>
        ) : form === "swim" ? (
          <>
            <Field label={t("session.form.swimDistance")} value={draft.meters} onChangeText={(meters) => setDraft({ meters })} keyboardType="number-pad" suffix="m" placeholder="1500" error={fieldError("meters")} testID="meters" />
            <Segmented
              value={draft.pool}
              onChange={(pool) => setDraft({ pool })}
              options={[
                { value: "25", label: t("session.form.pool25") },
                { value: "50", label: t("session.form.pool50") },
                { value: "open", label: t("session.form.openWater") },
              ]}
              accessibilityLabel={t("session.form.poolA11y")}
            />
            {durationBlock(t("session.form.duration"), true)}
          </>
        ) : form === "strength" || form === "bodyweight" ? (
          <>
            <ExerciseEditor exercises={draft.exercises} onChange={(exercises) => setDraft({ exercises })} bodyweight={form === "bodyweight"} error={errors?.field === "exercises"} suggestions={suggestions} lastFor={(name) => lastPerformance(sportLogs, name)} />
            {fieldError("exercises") ? <T variant="caption" tone="err">{fieldError("exercises")}</T> : null}
            {durationBlock(t("session.form.sessionDuration"), true)}
          </>
        ) : form === "climbing" ? (
          <>
            <Segmented
              value={draft.climbing.discipline}
              onChange={(discipline) => setDraft((d) => ({ ...d, climbing: { ...d.climbing, discipline, system: GRADE_SYSTEMS[discipline][0] } }))}
              options={[
                { value: "Bloc", label: climbLabel("Bloc") },
                { value: "Voie", label: climbLabel("Voie") },
              ]}
              accessibilityLabel={t("session.form.discipline")}
            />
            <Segmented
              value={draft.climbing.location}
              onChange={(location) => setDraft((d) => ({ ...d, climbing: { ...d.climbing, location } }))}
              options={[
                { value: "Salle", label: t("session.form.indoors") },
                { value: "Extérieur", label: t("session.form.outdoors") },
              ]}
              accessibilityLabel={t("session.form.place")}
            />
            {draft.climbing.discipline === "Bloc" ? (
              <View style={styles.wrap}>
                {GRADE_SYSTEMS.Bloc.map((s) => (
                  <Chip key={s} label={climbLabel(s)} selected={draft.climbing.system === s} onPress={() => setDraft((d) => ({ ...d, climbing: { ...d.climbing, system: s } }))} />
                ))}
              </View>
            ) : (
              <View style={styles.wrap}>
                {BELAYS.map((b) => (
                  <Chip key={b} label={climbLabel(b)} selected={draft.climbing.belay === b} onPress={() => setDraft((d) => ({ ...d, climbing: { ...d.climbing, belay: d.climbing.belay === b ? "" : b } }))} />
                ))}
              </View>
            )}
            <View style={styles.row}>
              <Field compact label={t("session.form.attempts")} value={draft.climbing.attempts} onChangeText={(attempts) => setDraft((d) => ({ ...d, climbing: { ...d.climbing, attempts } }))} keyboardType="number-pad" placeholder="8" />
              <Field compact label={t("session.form.successes")} value={draft.climbing.successes} onChangeText={(successes) => setDraft((d) => ({ ...d, climbing: { ...d.climbing, successes } }))} keyboardType="number-pad" placeholder="5" error={fieldError("climbing.successes") ? " " : null} />
              <Field compact label={t("session.form.bestGrade")} value={draft.climbing.best} onChangeText={(best) => setDraft((d) => ({ ...d, climbing: { ...d.climbing, best } }))} autoCapitalize="none" placeholder={draft.climbing.system === "V-scale bloc" ? "V4" : "6a+"} error={fieldError("climbing.best") ? " " : null} />
            </View>
            <T variant="caption" tone="muted">{t("session.form.bestGradeHint")}</T>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }} testID="grade-ladder">
              {(GRADE_LADDER[draft.climbing.system] ?? []).map((g) => (
                <Chip key={g} label={g} selected={draft.climbing.best.trim().toLowerCase() === g.toLowerCase()} onPress={() => setDraft((d) => ({ ...d, climbing: { ...d.climbing, best: d.climbing.best === g ? "" : g } }))} />
              ))}
            </ScrollView>
            {fieldError("climbing.successes") || fieldError("climbing.best") ? <T variant="caption" tone="err">{fieldError("climbing.successes") || fieldError("climbing.best")}</T> : null}
            {durationBlock(t("session.form.duration"))}
          </>
        ) : (
          <>
            {!["min", "h"].includes(Sports.unitOf(sport)) ? (
              <Field label={t("session.form.valueUnit", { unit: storedUnitLabel(Sports.unitOf(sport)) })} value={draft.value} onChangeText={(value) => setDraft({ value })} keyboardType="decimal-pad" error={fieldError("value")} hint={t("session.form.valueHint")} />
            ) : null}
            {durationBlock()}
          </>
        )}
      </Section>

      <SportMetricsEditor sport={sport} values={draft.extras} onChange={(extras) => setDraft({ extras })} plus={profile?.is_elite} error={errors?.field?.startsWith("extras.") ? errors.message : null} />

      <Card tone="flat" style={{ gap: space.s3 }}>
        <View style={styles.row}>
          <Icon name="timer" size={22} color={running ? spaces.seance.accent : colors.tx3} />
          <T variant="num" style={{ flex: 1 }} accessibilityLabel={t("session.form.stopwatchA11y", { clock })}>
            {clock}
          </T>
          <Button small kind={running ? "secondary" : "primary"} label={running ? t("session.form.pause") : ms ? t("session.form.resume") : t("session.form.start")} icon={running ? "pause" : "play"} onPress={() => setStopwatch(owner, running ? { elapsed: elapsedMs(timer), started: null } : { elapsed: timer.elapsed, started: Date.now() })} />
        </View>
        {ms > 0 ? (
          <View style={styles.row}>
            <Button small kind="ghost" label={t("session.form.reset")} onPress={() => setStopwatch(owner, { elapsed: 0, started: null })} style={{ flex: 1 }} />
            <Button small kind="secondary" label={t("session.form.useAsDuration")} onPress={useStopwatch} style={{ flex: 1.3 }} />
          </View>
        ) : (
          <T variant="caption" tone="faint">
            {t("session.form.stopwatchNote")}
          </T>
        )}
      </Card>

      <Section title={t("session.form.rpeTitle")}>
        <RpeSelector value={draft.rpe} onChange={(rpe) => setDraft({ rpe })} />
        <T variant="caption" tone="faint">
          {draft.rpe ? `${draft.rpe}/10 · ${rpeText(draft.rpe)}` : t("session.form.rpeHint")}
        </T>
      </Section>

      <Field testID="session-note" label={t("session.form.note")} value={draft.note} onChangeText={(note) => setDraft({ note: note.slice(0, noteLimit(profile?.is_elite)) })} placeholder={t("session.form.notePlaceholder")} multiline style={{ minHeight: 84, textAlignVertical: "top" }} hint={`${draft.note.length}/${noteLimit(profile?.is_elite)}`} />

      {preview ? (
        <Card tone="accent" style={{ gap: 6 }}>
          <View style={styles.row}>
            <Icon name="bolt" size={20} color={colors.cy} />
            <T variant="bodyStrong" style={{ flex: 1 }}>
              {historical ? t("session.form.previewHistorical") : `≈ ${Format.number(preview.xp)} XP`}
            </T>
          </View>
          <T variant="caption" tone="muted">
            {t(preview.estimated ? "session.form.previewEstimated" : "session.form.preview", { minutes: Math.round(preview.counted), intensity: getLocale() === "fr" ? String(preview.intensity).replace(".", ",") : formatNumber(Number(preview.intensity), 2) })}
          </T>
        </Card>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: space.s2, alignItems: "center" },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  sportHead: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 8 },
  sportKind: { flexDirection: "row", alignItems: "center", gap: 8, flexGrow: 1, flexShrink: 1, minHeight: 32 },
  sportLabel: { flexShrink: 1 },
  sportLinks: { flexDirection: "row", alignItems: "center", marginLeft: "auto" },
  famDot: { width: 10, height: 10, borderRadius: 5 },
  change: { minHeight: TOUCH, paddingHorizontal: 8, justifyContent: "center" },
});
