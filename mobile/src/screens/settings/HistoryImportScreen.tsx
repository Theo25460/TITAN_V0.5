/* V1.6.4 — « Importer mon historique ». The same reader of history files as the website (src/core/web/history-migration.js): the TITAN
   export (journal CSV, « toutes mes données » JSON), the CSV profile « TITAN historique v1 » and the activities.csv of a Strava archive.
   The athlete sees what each row will become against the journal, classifies the unknown sports, sends the batch in chunks the server
   records row by row (titan_import_batch_rows_v1), and reads the batch report back from the server — on this phone or the website —
   with a withdrawal whose effects are shown before anything changes. Nothing is kept on the phone: reopening the same file resumes it.
   F21: the Carnet scellé comes in here too. Its seal is checked on this phone first; a carnet changed since it was sealed is refused. */
import { useQueryClient } from "@tanstack/react-query";
import * as DocumentPicker from "expo-document-picker";
import * as FileSystem from "expo-file-system/legacy";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Linking, Platform, View } from "react-native";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { Chip } from "../../components/Chip";
import { ask } from "../../components/Dialog";
import { ProgressBar } from "../../components/Progress";
import { Screen } from "../../components/Screen";
import { Segmented } from "../../ui/Controls";
import { T } from "../../components/Text";
import { useToast } from "../../components/Toast";
import { Format, Fuseau, Migration, Sports, type ImportBatch, type ImportBatchRow, type MigrationParsed, type MigrationPlan, type MigrationPreview } from "../../core";
import { Carnet } from "../../core/carnet";
import { useAccords } from "../../data/accords";
import * as api from "../../data/api";
import { useOwner } from "../../data/auth";
import { CARNET_MAX, LIRE_URL, verdictDe, type CarnetLu } from "../../data/carnet";
import { useServerFlag } from "../../data/flags";
import { keys, useLogs } from "../../data/hooks";
import { bytesOf } from "../../lib/activityFile";
import { errorMessage } from "../../lib/errors";
import { deuxParLigne } from "../../lib/lignes";
import { useOnline } from "../../lib/network";
import { onClock, placeOf, zoneChoices } from "../../lib/zones";
import { space } from "../../theme/tokens";
import { ListRow } from "../../ui/Rows";
import { LocalSheet } from "../../ui/Sheet";
import { getLocale, getLocaleTag, hasMessage, t } from "../../i18n";
import type { MessageKey } from "../../i18n/messages";
import { CarnetApercu, CarnetRapport, phrases } from "./CarnetImport";

// i18n-dynamic: "settings.history.plan."
// i18n-dynamic: "settings.history.status."
// i18n-dynamic: "settings.history.withdraw."
const PLAN = (plan: "add" | "link" | "review" | "skip") => t(`settings.history.plan.${plan}`);
const STATUS = (status: "open" | "done" | "withdrawn") => t(`settings.history.status.${status}`);
const OUTCOMES = () => [{ value: "", label: t("settings.history.filter.all") }, { value: "added", label: t("settings.history.filter.added") }, { value: "linked", label: t("settings.history.filter.linked") }, { value: "skipped", label: t("settings.history.filter.skipped") }] as const;
/* The website reader (Migration.*) names formats, reasons and outcomes in French by code: the screen words them with its own keys,
   and falls back to the website text for a code it does not know yet. */
// i18n-dynamic: "settings.history.format."
// i18n-dynamic: "settings.history.reason."
// i18n-dynamic: "settings.history.outcome."
// i18n-dynamic: "settings.history.reasonIos."
const label = (prefix: string, code: string, web: string | undefined) => {
  // E3: on iPhone a reason that names an Android-only connector has its own wording.
  const ios = `settings.history.${prefix}Ios.${code}`;
  if (Platform.OS === "ios" && hasMessage(ios)) return t(ios as MessageKey);
  const key = `settings.history.${prefix}.${code}`;
  return hasMessage(key) ? t(key as MessageKey) : web || code;
};
/** F21: a carnet speaks of sessions, not of rows, and a recent one waits. */
const rang = (row: number, carnet: boolean) => t(carnet ? "settings.carnet.seance" : "settings.history.line", { row });
// i18n-dynamic: "settings.carnet.sort."
const sorte = (r: ImportBatchRow) => t(`settings.carnet.sort.${r.reason === "recent" ? "recent" : r.outcome}` as MessageKey);
const FILTRES = () => [{ value: "", label: t("settings.history.filter.all") }, { value: "added", label: t("settings.history.filter.added") }, { value: "linked", label: t("settings.carnet.filtre.linked") }, { value: "skipped", label: t("settings.carnet.filtre.skipped") }] as const;
// i18n-dynamic: "settings.carnet.etat."
// i18n-dynamic: "settings.carnet.refus."
const REFUS: Record<string, string> = { TROP_PROFOND: "ABIME", AUTRE_FICHIER: "ABIME" };
const refusDit = (code: unknown) => { const key = `settings.carnet.refus.${REFUS[String(code)] ?? String(code)}`; return hasMessage(key) ? t(key as MessageKey) : ""; };
/** The first characters of a file, enough to know a carnet from anything else without reading it whole. */
const debut = async (uri: string) => String.fromCharCode(...bytesOf(await FileSystem.readAsStringAsync(uri, { encoding: FileSystem.EncodingType.Base64, position: 0, length: 399 })));
const formatLabel = (format: string) => label("format", format, (Migration.FORMATS as Record<string, string>)[format]);
const reasonLabel = (reason: string) => label("reason", reason, Migration.REASONS[reason]);
const outcomeLabel = (outcome: string) => label("outcome", outcome, (Migration.OUTCOMES as Record<string, string>)[outcome]);
/** Same effects as Migration.withdrawText, worded in the athlete’s language. */
const WITHDRAW_EFFECTS = ["remove", "detach", "kept_corrected", "kept_linked", "kept_split", "gone"] as const;
const withdrawLines = (p: Record<string, unknown> | null | undefined): string[] => {
  if (!p) return [];
  const out = WITHDRAW_EFFECTS.filter((k) => Number(p[k]) || 0).map((k) => t(`settings.history.withdraw.${k}`, { count: Number(p[k]) || 0 }));
  return out.length ? out : [t("settings.history.withdraw.nothing")];
};
const placeName = (zone: string) => placeOf(zone) || zone;
/** F27: the rows that say nothing of their place. Their zone is this phone's, only supposed until it is chosen, and that is said. */
const placeless = (parsed: MigrationParsed) => parsed.rows.filter((r) => r.status === "ready" && !r.zoneWritten).length;
const zoneTitle = (parsed: MigrationParsed) => t(placeless(parsed) < parsed.rows.filter((r) => r.status === "ready").length ? "settings.history.zoneOthers" : "settings.history.zone");
const n = (v: number) => Format.number(v);
const minutesText = (m: number) => (getLocale() === "fr" ? `${m} min` : Format.duration(m));
const kmText = (km: number) => (getLocale() === "fr" ? `${String(km).replace(".", ",")} km` : Format.distance(km));
/** A session reads on the clock of the place where it happened when it is known, on this phone's otherwise. */
const when = (iso: string, zone?: string | null) => { const v = Date.parse(iso); return Number.isFinite(v) ? onClock(iso, zone).toLocaleString(getLocaleTag(), { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—"; };
const serverMessage = (e: unknown) => {
  const m = String((e as { message?: string })?.message || "");
  if (m === "RATE_LIMITED") return t("settings.history.rateLimited");
  if (m === "IMPORT_BATCH_TOO_MANY") return t("settings.history.tooMany");
  if ((e as { code?: string })?.code === "PGRST202") return t("settings.history.notOpen");
  return t("settings.history.nothingLost", { error: errorMessage(e) });
};

export function HistoryImportScreen() {
  const owner = useOwner();
  const qc = useQueryClient();
  const toast = useToast();
  const online = useOnline();
  const { logs, archived } = useLogs();
  const { healthAgreed: sante } = useAccords(), carnets = useServerFlag("screens.carnet");
  const [file, setFile] = useState<{ name: string; text: string; carnet: CarnetLu | null } | null>(null);
  const [refus, setRefus] = useState<{ text: string; lire: boolean } | null>(null), [reading, setReading] = useState(false), [mienne, setMienne] = useState(false);
  const la = useRef(owner);
  useEffect(() => { la.current = owner; return () => { la.current = ""; }; }, [owner]);
  const [sportMap, setSportMap] = useState<Record<string, string>>({});
  const [zone, setZone] = useState<string | null>(null);
  const [zones, setZones] = useState(false);
  const [batch, setBatch] = useState<ImportBatch | null>(null);
  const [busy, setBusy] = useState(false);
  const [paused, setPaused] = useState<"" | "limited" | "busy">("");
  const [report, setReport] = useState<(ImportBatch & { rows: ImportBatchRow[] }) | null>(null);
  const [filter, setFilter] = useState<"" | "added" | "linked" | "skipped">("");
  const [batches, setBatches] = useState<ImportBatch[] | null>(null);

  const loadBatches = useCallback(() => {
    api.importBatches(owner).then(setBatches).catch(() => setBatches([]));
  }, [owner]);
  useEffect(loadBatches, [loadBatches]);

  const { parsed, parseError } = useMemo((): { parsed: MigrationParsed | null; parseError: string } => {
    if (!file) return { parsed: null, parseError: "" };
    try {
      return { parsed: Migration.parse(file.text, { name: file.name, tz: zone ?? Fuseau.appareil(), tzSource: zone ? "chosen" : "device", appareil: Fuseau.appareil(), sportMap, carnet: file.carnet, sante }), parseError: "" };
    } catch (e) {
      // A layout the profile does not recognise: the website lets the athlete map the columns; here the message names them.
      return { parsed: null, parseError: t("settings.history.parseHint", { error: e instanceof Error ? e.message : t("settings.history.unreadable") }) };
    }
  }, [file, sportMap, zone, sante]);
  const preview: MigrationPreview | null = useMemo(() => (parsed ? Migration.preview(parsed, [...logs.filter((l) => !l.archived_at), ...(archived ?? [])]) : null), [parsed, logs, archived]);

  async function pick() {
    if (reading) return;
    const moi = owner;
    try {
      const res = await DocumentPicker.getDocumentAsync({ type: ["text/csv", "text/comma-separated-values", "application/json", "text/plain", "application/octet-stream"], copyToCacheDirectory: true });
      if (res.canceled || !res.assets?.[0]) return;
      const asset = res.assets[0];
      setRefus(null);
      // A carnet keeps the exercises and the corrections: it weighs more than a table, and is not cut into several files.
      const size = asset.size ?? 0, big = size > Migration.LIMITS.maxBytes && Carnet.estCarnet(await debut(asset.uri));
      if (big && size > CARNET_MAX) { setFile(null); return setRefus({ text: refusDit("TROP_GROS"), lire: false }); }
      if (!big && size > Migration.LIMITS.maxBytes) return toast({ kind: "warn", title: t("settings.history.tooHeavyTitle"), message: t("settings.history.tooHeavyText") });
      const name = (asset.name || "historique.csv").slice(0, 120), text = await FileSystem.readAsStringAsync(asset.uri);
      let carnet: CarnetLu | null = null;
      if (Carnet.estCarnet(text)) {
        setFile(null);
        setReading(true);
        try { carnet = await verdictDe(moi, text); } catch (e) {
          const dit = refusDit((e as { code?: string })?.code);
          if (!dit) throw e;
          if (la.current === moi) setRefus({ text: dit, lire: false });
          return;
        } finally { setReading(false); }
        if (la.current !== moi) return;
        if (carnet.refus) return setRefus({ text: refusDit("CARNET_MODIFIE"), lire: true });
      }
      if (la.current !== moi) return;
      setFile({ name, text, carnet });
      setMienne(false);
      setSportMap({});
      setBatch(null);
      setReport(null);
      setPaused("");
    } catch (e) {
      toast({ kind: "err", title: t("settings.history.readFailed"), message: errorMessage(e) });
    }
  }

  async function openReport(id: string, outcome: "" | "added" | "linked" | "skipped" = "") {
    try {
      setFilter(outcome);
      setReport(await api.importBatchReport(owner, id, outcome || null));
      return true;
    } catch (e) {
      toast({ kind: "err", title: t("settings.history.reportUnavailable"), message: serverMessage(e) });
      return false;
    }
  }

  async function run() {
    if (!parsed || !file || busy || (file.carnet?.ailleurs && !mienne)) return;
    setBusy(true);
    setPaused("");
    let changed = false;
    try {
      const hash = Migration.empreinte(parsed, file.text), envoi = file.carnet ? Migration.appels(parsed, { hash, name: file.name }) : null;
      let b = envoi ? await api.importCall(owner, envoi.ouvrir) : await api.importBatchOpen(owner, { format: parsed.format, hash, total: parsed.total, name: file.name });
      const resumed = !!b.resumed;
      setBatch(b);
      outer: while (b.status === "open") {
        const list = Migration.lots(parsed, b.next_row);
        if (!list.length) break;
        for (const items of list) {
          const r = envoi ? await api.importCall(owner, envoi.lignes(b.id, items)) : await api.importBatchRows(owner, b.id, items);
          if (r.processed) changed = true;
          b = { ...r, resumed };
          setBatch(b);
          if (r.limited || r.busy) { setPaused(r.limited ? "limited" : "busy"); break outer; }
        }
      }
      if (b.status !== "open") {
        // The report could not be read again: a carnet still says what came back.
        if (!(await openReport(b.id)) && file.carnet) setReport({ ...b, rows: [] });
        // F21: a carnet says it on the screen itself, in the same words.
        if (!file.carnet) toast({ kind: "ok", title: t("settings.history.doneTitle"), message: t("settings.history.doneText", { count: b.counts.added, linked: n(b.counts.linked) }) });
      }
    } catch (e) {
      toast({ kind: "err", title: t("settings.history.interrupted"), message: serverMessage(e) });
    } finally {
      setBusy(false);
      loadBatches();
      if (changed) qc.invalidateQueries({ queryKey: keys.logs(owner) });
    }
  }

  async function withdraw() {
    if (!report) return;
    try {
      const p = await api.importBatchWithdraw(owner, report.id, false);
      const ok = await ask(t("settings.history.withdrawTitle"), [...withdrawLines(p.effects), t("settings.history.withdrawKeep")].join("\n"), { confirmLabel: t("settings.history.withdrawConfirm"), cancelLabel: t("common.cancel") });
      if (!ok) return;
      await api.importBatchWithdraw(owner, report.id, true);
      qc.invalidateQueries({ queryKey: keys.logs(owner) });
      loadBatches();
      await openReport(report.id);
    } catch (e) {
      toast({ kind: "err", title: t("settings.history.withdrawFailed"), message: serverMessage(e) });
    }
  }

  const unknown = parsed ? Object.entries(parsed.unknownSports) : [];
  const total = batch ? batch.total_rows : parsed?.total ?? 0;
  const done = batch ? batch.done_rows : 0;
  const carnet = file?.carnet ?? null, simple = report ? report.format === "titan_carnet" || !!carnet : false;
  const ligne = (r: MigrationPlan) => {
    const s = r.item ? { sport: r.item.sport, at: r.item.startedAt, zone: r.zone, minutes: r.item.minutes, km: r.item.km } : null;
    if (s) return deuxParLigne([rang(r.row, !!carnet), Sports.label(s.sport), when(s.at, s.zone), ...(s.minutes === null ? [] : [minutesText(s.minutes)]), ...(s.km ? [kmText(s.km)] : [])]);
    if (r.attente) return deuxParLigne([rang(r.row, !!carnet), ...(r.sport ? [Sports.label(r.sport)] : []), when(new Date(r.attente.ms).toISOString(), r.attente.zone)]);
    return deuxParLigne([rang(r.row, !!carnet), reasonLabel(r.reason || "")]);
  };
  const fuseau = parsed && placeless(parsed) ? (
    <>
      {!zone ? <T variant="small" tone="muted" testID="history-zone-note">{t("settings.history.zoneSupposed")}</T> : null}
      <ListRow title={zoneTitle(parsed)} note={placeName(parsed.tz)} last onPress={() => setZones(true)} testID="history-zone" />
      <LocalSheet tall visible={zones} onClose={() => setZones(false)} title={zoneTitle(parsed)}>
        {zoneChoices(parsed.tz).map((z, i, all) => <ListRow key={z} testID={`zone-${z}`} title={placeName(z)} selected={z === parsed.tz} last={i === all.length - 1} onPress={() => { setZone(z); setZones(false); }} />)}
      </LocalSheet>
    </>
  ) : null;
  const sports = unknown.map(([raw, count]) => (
    <View key={raw} style={{ gap: 4 }} testID={`history-sport-${raw}`}>
      <T variant="small">{t("settings.history.sportToClassify", { raw, count })}</T>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
        {Sports.search(raw, { limit: 3 }).map((s) => <Chip key={s.id} label={s.label} onPress={() => setSportMap((m) => ({ ...m, [raw]: s.id }))} testID={`history-sport-${raw}-${s.id}`} />)}
        <Chip label={t("settings.history.skipSport")} onPress={() => setSportMap((m) => ({ ...m, [raw]: "skip" }))} testID={`history-sport-${raw}-skip`} />
      </View>
    </View>
  ));
  const revenir = () => { setReport(null); setFile(null); setBatch(null); loadBatches(); };
  const retour = <Button kind="secondary" label={t("settings.history.myImports")} onPress={revenir} testID="history-back" />;
  const retrait = report && report.status !== "withdrawn" ? <Button kind="danger" label={t("settings.history.withdraw")} onPress={withdraw} disabled={!online} testID="history-withdraw" /> : null;
  return (
    <Screen>
      {/* F21: a carnet once read, its result comes first. */}
      {carnet || simple ? null : <T tone="muted" testID="history-intro">{t("settings.history.intro")}</T>}
      {carnet || simple ? null : <Card tone="plain" style={{ gap: space.s2 }}>
        <T variant="bodyStrong">{t("settings.history.acceptedTitle")}</T>
        {carnets ? <T variant="small">{t("settings.carnet.accepte")}</T> : null}
        <T variant="small">{t("settings.history.acceptedText")}</T>
        <Button kind="secondary" icon="upload" label={t("settings.history.pick")} onPress={pick} disabled={busy || reading} testID="history-pick" />
        {reading ? <T variant="small" accessibilityLiveRegion="polite" testID="history-reading">{t("settings.carnet.lecture")}</T> : null}
        {refus ? <T variant="small" tone="warn" accessibilityLiveRegion="assertive" testID="history-refused">{refus.text}</T> : null}
        {refus?.lire ? <Button kind="ghost" small label={t("settings.carnet.lire")} onPress={() => { Linking.openURL(LIRE_URL).catch(() => {}); }} testID="history-read-carnet" /> : null}
        {parseError ? <T variant="small" tone="warn" testID="history-parse-error">{parseError}</T> : null}
      </Card>}

      {parsed && preview && !report && carnet ? (
        <CarnetApercu nom={file?.name ?? ""} carnet={carnet} preview={preview} sante={sante} sports={sports.length ? sports : null} fuseau={fuseau} ligne={ligne} mienne={mienne} onMienne={setMienne} batch={batch} paused={paused} busy={busy} online={online} onRun={run} onChange={revenir} />
      ) : null}

      {parsed && preview && !report && !carnet ? (
        <Card style={{ gap: 6 }} testID="history-summary">
          <T variant="bodyStrong">{t("settings.history.summaryTitle", { name: file?.name ?? "", format: formatLabel(parsed.format), count: parsed.total })}</T>
          <T variant="small">{parsed.format === "csv_profile" ? zone ? t("settings.history.tzChosen", { place: placeName(zone) }) : t("settings.history.tzPhone", { tz: placeName(parsed.tz) }) : parsed.format === "strava_csv" ? t("settings.history.tzStrava") : t("settings.history.tzExport")}</T>
          {fuseau}
          <T variant="small" testID="history-counts">{t("settings.history.counts", { add: n(preview.counts.add), link: n(preview.counts.link), review: n(preview.counts.review), skip: t("settings.history.ignored", { count: preview.counts.skip }) })}</T>
          {Object.entries(preview.reasons).map(([k, v]) => <T key={k} variant="small" tone="muted">{t("settings.history.labelCount", { label: reasonLabel(k).replace(/\.$/, ""), count: n(v) })}</T>)}
          {sports}
          {(["add", "link", "review", "skip"] as const).map((plan) => {
            const rows = preview.rows.filter((r) => r.plan === plan);
            if (!rows.length) return null;
            return (
              <View key={plan} style={{ gap: 2 }} testID={`history-plan-${plan}`}>
                <T variant="bodyStrong">{t("settings.history.labelCount", { label: PLAN(plan), count: n(rows.length) })}</T>
                {rows.slice(0, 20).map((r) => <T key={r.row} variant="small" tone="muted">{ligne(r)}</T>)}
                {rows.length > 20 ? <T variant="small" tone="muted">{t("settings.history.more", { count: rows.length - 20 })}</T> : null}
              </View>
            );
          })}
        </Card>
      ) : null}

      {parsed && !report && !carnet ? (
        <Card tone="plain" style={{ gap: space.s2 }}>
          {batch ? <ProgressBar value={done / Math.max(1, total)} accessibilityLabel={t("settings.history.progressLabel")} /> : null}
          {batch ? <T variant="small" testID="history-progress">{t("settings.history.progress", { done: n(done), total: n(total), added: t("settings.history.added", { count: batch.counts.added }), linked: t("settings.history.associated", { count: batch.counts.linked }), duplicate: t("settings.history.alreadyImported", { count: batch.counts.duplicate }), skipped: t("settings.history.ignored", { count: batch.counts.skipped }) })}</T> : null}
          {paused === "limited" && batch ? <T variant="small" tone="warn" testID="history-paused">{t("settings.history.pausedLimited", { row: n(batch.next_row) })}</T> : null}
          {paused === "busy" ? <T variant="small" tone="warn">{t("settings.history.pausedBusy")}</T> : null}
          <Button label={done ? t("settings.history.resume") : t("settings.history.importN", { count: parsed.total })} loading={busy} disabled={!online} onPress={run} testID="history-run" />
        </Card>
      ) : null}

      {report && simple ? (
        <CarnetRapport report={report} revient={preview?.revient} retour={retour}>
          <T variant="small" tone="muted">{`${report.file_name || formatLabel(report.format)}, ${STATUS(report.status)}`}</T>
          {report.status === "withdrawn" ? withdrawLines(report.withdraw_report).map((line) => <T key={line} variant="small" testID="history-withdrawn">{line}</T>) : null}
          <Segmented options={FILTRES().map((o) => ({ ...o }))} value={filter} onChange={(v) => openReport(report.id, v)} label={t("settings.history.reportRows")} />
          {report.rows.slice(0, 200).map((r) => (
            <T key={r.row} variant="small" tone="muted">
              {deuxParLigne([rang(r.row, true), sorte(r), ...(r.session ? [Sports.label(r.session.sport), when(r.session.date, r.session.timezone)] : []), ...(r.reason && r.reason !== "recent" ? [reasonLabel(r.reason)] : [])])}
            </T>
          ))}
          {retrait}
        </CarnetRapport>
      ) : null}

      {report && !simple ? (
        <Card style={{ gap: 6 }} testID="history-report">
          <T variant="bodyStrong">{`${report.file_name || formatLabel(report.format)}, ${STATUS(report.status)}`}</T>
          <T variant="small" testID="history-report-counts">{deuxParLigne([
            t("settings.history.added", { count: report.counts.added }),
            report.counts.review ? t("settings.history.linkedReview", { linked: t("settings.history.associated", { count: report.counts.linked }), review: n(report.counts.review) }) : t("settings.history.associated", { count: report.counts.linked }),
            t("settings.history.alreadyImported", { count: report.counts.duplicate }),
            t("settings.history.ignored", { count: report.counts.skipped }),
          ])}</T>
          {(() => { const m = Migration.measure(report); return <T variant="small" tone="muted">{t("settings.history.measure", { explained: n(m.explained), total: n(m.total), rate: m.rate })}</T>; })()}
          {report.status === "withdrawn" ? withdrawLines(report.withdraw_report).map((line) => <T key={line} variant="small" testID="history-withdrawn">{line}</T>) : null}
          <Segmented options={OUTCOMES().map((o) => ({ ...o }))} value={filter} onChange={(v) => openReport(report.id, v)} label={t("settings.history.reportRows")} />
          {report.rows.slice(0, 200).map((r) => (
            <T key={r.row} variant="small" tone="muted">
              {deuxParLigne([rang(r.row, false), outcomeLabel(r.outcome), ...(r.session ? [Sports.label(r.session.sport), when(r.session.date, r.session.timezone)] : []), ...(r.reason ? [reasonLabel(r.reason)] : [])])}
            </T>
          ))}
          <View style={{ flexDirection: "row", gap: space.s2 }}>
            {retour}
            {retrait}
          </View>
        </Card>
      ) : null}

      {!file && !report ? (
        <Card tone="ruled" style={{ gap: 6 }} testID="history-batches">
          <T variant="bodyStrong">{t("settings.history.myImports")}</T>
          {batches === null ? <T variant="small" tone="muted">{t("common.loading")}</T> : !batches.length ? <T variant="small" tone="muted">{t("settings.history.noImports")}</T> : batches.map((b) => (
            <View key={b.id} style={{ gap: 4 }}>
              <T variant="small">{b.status === "open" ? t(b.format === "titan_carnet" ? "settings.carnet.enCoursLot" : "settings.history.openBatch", { name: b.file_name || formatLabel(b.format), status: STATUS(b.status), done: n(b.done_rows), total: n(b.total_rows) }) : `${b.file_name || formatLabel(b.format)}, ${STATUS(b.status)}`}</T>
              {b.format === "titan_carnet" && b.status === "done" ? <T variant="small" tone="muted">{phrases("apres", b)}</T> : null}
              <Button kind="ghost" small label={t("settings.history.report")} onPress={() => openReport(b.id)} testID={`history-report-${b.id}`} />
            </View>
          ))}
        </Card>
      ) : null}
    </Screen>
  );
}
