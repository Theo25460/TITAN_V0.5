/* Loads the website's pure business modules (src/core/web, synchronised by scripts/sync-web-core.mjs) in their
   original order and exposes them with types. The server remains the authority for XP, credits and rewards: these
   modules only explain, preview and summarise, exactly as on titan-app.fr. */
import type { ExercicesApi, ModelesApi, SchemasApi, StructureApi } from "./structureTypes";
import type { AdventureSnapshot, Goal, TrainingLog, ZoneSource } from "./types";
import { localizeFormat, localizeSports } from "../i18n/localize";

/* eslint-disable @typescript-eslint/no-require-imports */
require("./web/format.js");
require("./web/cime.js");
require("./web/training-store.js");
require("./web/effort.js");
require("./web/sports-catalog.js");
require("./web/sports.js");
require("./web/sport-contracts.js");
require("./web/structure.js");
require("./web/sport-insights.js");
require("./web/repere.js");
require("./web/progress.js");
require("./web/sommets.js");
require("./web/personnage.js");
require("./web/personnage-calques.js");
require("./web/grande-scene.js");
require("./web/progression.js");
require("./web/questions.js");
require("./web/renaissance-catalog.js");
require("./web/renaissance-engine.js");
require("./web/campaign-quests.js");
require("./web/campaign-encounters.js");
require("./web/sport-navigation.js");
require("./web/gpx.js");
require("./web/fuseau.js");
require("./web/career.js");
require("./web/insignes.js");
require("./web/periodic-quests.js");
require("./web/sync-state.js");
require("./web/accords.js");
require("./web/session-match.js");
require("./web/history-ledger.js");
require("./web/history-migration.js");
require("./web/history-window.js");
require("./web/serveur-calme.js");
require("./web/week-plan.js");
require("./web/week-review.js");
require("./web/training-block.js");
require("./web/block-scenario.js");
require("./web/modeles.js");
require("./web/exercices.js");
require("./web/schemas.js");
require("./web/discipline-analysis.js");
require("./web/gps-engine.js");
require("./web/gps-nav.js");
require("./web/gps-session.js");
require("./web/source-center.js");
require("./web/aventure-carte.js");
/* eslint-enable @typescript-eslint/no-require-imports */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const g = globalThis as any;

export type Effort = { minutes: number; estimated: boolean; rpe: number | null; intensity: number; counted: number; effortMinutes: number; xp: number };
export type Rank = { level: number; id: string; name: string };
export type SportForm = "distance" | "swim" | "strength" | "bodyweight" | "climbing" | "practice";
export type Family = "endurance" | "force" | "technique" | "jeu" | "mobilite";
export type SportEntry = { id: string; label: string; family: Family; form: SportForm; score?: number; approximate?: boolean };
export type CadenceWeek = { start: string; activeDays: number; state: "held" | "current" | "partial" | "missed" | "pause"; fill: number };
export type Cadence = { target: number; weeks: CadenceWeek[]; held: number; window: number; lifetimeHeld: number; currentDays: number; currentPaused: boolean; remaining: number; daysLeftInWeek: number; reachable: boolean };
export type Mastery = { sport: string; label: string; family: Family; sessions: number; minutes: number; estimatedMinutes: number; hours: number; weeks: number; last: string | null; level: number; name: string; next: { level: number; name: string; hours: number; weeks: number } | null; progress: number };
export type WeekSummary = { sessions: number; activeDays: number; minutes: number; estimatedMinutes: number; distance: number; effortMinutes: number; xp: number; bySport: Record<string, { sport: string; label: string; sessions: number; minutes: number }> };
export type RecordEntry = { id: string; kind: "distance" | "time" | "elevation" | "duration" | "strength" | "climbing" | "mesure"; /** mesure (F6) : ce qui compte dans ce sport ; sens -1, moins est mieux. */ mesure?: string; sens?: 1 | -1; conditions?: RepereCondition[]; /** time : une distance refaite trois fois. */ perso?: boolean; sport: string; label: string; value: number | string; unit: string; log: TrainingLog; context: string; previous?: RecordEntry | null; first?: boolean };
/** Ce que deux séances ont en commun pour se comparer (js/core/repere.js) : une valeur, ou une plage. */
export type RepereCondition = { champ: string; valeur?: string | number; de?: number; a?: number };
export type Insight = { id: string; tone?: string; priority?: number; eyebrow?: string; title: string; text: string; why?: string; cta?: { label: string; href: string } };
export type Recap = { from: Date; to: Date; week: WeekSummary; baseline: { sessions: number | null; minutes: number | null; distance: number | null; weeks: number; partial: boolean }; deltaMinutes: number | null; deltaSessions: number | null; topSport: { sport: string; label: string; sessions: number; minutes: number } | null; records: RecordEntry[]; goals: { goal: Goal; value: number; before: number; ratio: number; complete: boolean; completedThisWeek: boolean }[]; bestOfRecentWeeks: boolean; empty: boolean };
export type WeekChapter = { sessions: number; activeDays: number; comparison: { sport: string; label: string; minutes: number; previousMinutes: number; partial: boolean } | null; story: AdventureSnapshot["rewards"][number] | null; next: { label: string; href: string } };
export type Dna = { sessions: number; minutes: number; estimatedMinutes: number; distance: number; activeWeeks: number; first: string | null; families: { id: Family; label: string; minutes: number; share: number }[]; topSports: { sport: string; label: string; sessions: number; minutes: number }[]; timeOfDay: string | null; favoriteDay: string | null; masteries: Mastery[]; enough: boolean };
export type GoalProgress = { value: number; measured: number; sources: TrainingLog[]; contributors: TrainingLog[]; ratio: number; complete: boolean; ended: boolean; upcoming: boolean };
export type CampaignProgress = { status: "complete" | "not_started" | "ready" | "active"; ready: boolean; percent: number; objectives: { id: string; value: number; target: number; remaining: number; label: string; ratio: number }[] };
export type World = { id: string; name: string; subtitle: string; tier: string; image: string; color: string; guardian: string; intro: string; ending: string; chapters: Chapter[] };
export type Chapter = { id: string; index: number; name: string; story: string; practice: string; title: string; target: number; boss: boolean };
export type AvatarDef = { id: string; name: string; role: string; level: number };
export type PortraitDef = Pick<AvatarDef, "id" | "name" | "level">;
export type RouteDef = { id: string; name: string; description: string; unit: string };

/** C2: same functions as the website; French output unchanged, English/German localized (src/i18n/localize.ts). */
export const Format = localizeFormat(g.TitanFormat) as {
  number(v: number, digits?: number): string;
  duration(minutes: number): string;
  hours(minutes: number): string;
  distance(km: number): string;
  pace(km: number, minutes: number): string;
  speed(km: number, minutes: number): string;
  weight(kg: number): string;
  relativeDay(date: string | Date, now?: Date): string;
  longDate(date: string | Date): string;
  /** The long day, with its year when it is not this one. */
  fullDay(date: string | Date, now?: Date): string;
  time(date: string | Date): string;
  daysSince(date: string | Date, now?: Date): number;
  plural(n: number, one: string, many: string): string;
  weekStart(date?: Date | string): Date;
  startOfDay(date?: Date | string): Date;
  dateKey(date: Date | string): string;
  addDays(date: Date | string, days: number): Date;
  recordValue(unit: string, value: number): string;
  clock(minutes: number): string;
};

/** V1.6.1: the sync state of a session, worded as on the website journal (src/core/web/sync-state.js). */
export type SyncStateId = "local" | "stored" | "sending" | "pending" | "confirmed" | "refused";
export type SyncActionId = "send" | "correct" | "discard" | "export";
export type SyncView = { state: SyncStateId; label: string; short: string; tone: "ok" | "warn" | "err" | "muted"; text: string; kind: string; facts: { label: string; value: string }[]; actions: { id: SyncActionId; label: string }[] };
type SyncQueueItem = { status: "pending" | "error"; reason?: string; code?: string; queuedAt?: string; attempts?: number; lastAttemptAt?: string; deferred?: boolean; payload?: { details?: { client_event_id?: string } } };
export const SyncState = g.TitanSyncState as {
  describe(input: { log?: Partial<TrainingLog> | null; item?: SyncQueueItem | null; sending?: boolean; guest?: boolean; online?: boolean; now?: number }): SyncView;
  stateOf(input: { log?: Partial<TrainingLog> | null; item?: SyncQueueItem | null; sending?: boolean; guest?: boolean }): SyncStateId;
  replaceable(item: SyncQueueItem | null | undefined): boolean;
  reasonKind(code: string | null | undefined, refused?: boolean): string;
};

/** R7: the age said at sign-up and the agreement on health data (src/core/web/accords.js). */
export type AgeBand = "15+" | "13-14";
export type HealthAnswer = { granted: boolean; at: string; version: number };
type Meta = Record<string, unknown> | null | undefined;
type AccountLike = { is_anonymous?: unknown; created_at?: unknown; user_metadata?: Meta } | null | undefined;
export const Accords = g.TitanAccords as {
  AGE_MIN: number; AGE_PUBLICITE: number; AGE_SUIVI: number; CONDITIONS_VERSION: number; TRANCHES: readonly AgeBand[]; AGE_DEPUIS: string; SIGNALEMENT_HEURES: number; CHAMPS_SANTE: readonly string[];
  ageDe(meta: Meta): AgeBand | null; declarerAge(band: AgeBand, at?: number): Record<string, unknown>; ageManque(account: AccountLike): boolean; ageObligatoire(account: AccountLike): boolean;
  suiviPermis(meta: Meta): boolean; parentDe(meta: Meta): HealthAnswer | null; repondreParent(agreed: boolean, at?: number): Record<string, unknown>; publicitePermise(meta: Meta, teens?: boolean): boolean; santeSeul(meta: Meta): boolean; accepterConditions(at?: number): Record<string, unknown>;
  santeDe(meta: Meta): HealthAnswer | null; santeAccordee(meta: Meta): boolean; repondreSante(agreed: boolean, at?: number): Record<string, unknown>; plusRecente(a: Meta, b: Meta): Record<string, unknown>;
  porteSante(details: unknown): boolean; sansSante<T>(details: T): T; pourEnvoi<T>(details: T, meta: Meta): T; patchPourEnvoi<T>(patch: T, meta: Meta): T; ajoutPourEnvoi<T extends object>(values: T, meta: Meta): Partial<T>; effacerSante(details: unknown): { extras: Record<string, null> } | null;
};

/** V1.6.2: one link between a journal session and an import, as the server keeps it (titan_session_matches_v1). */
export type SessionMatchRow = {
  source: string; external_id: string; status: "imported" | "linked"; log_id: string; linked_log_id?: string | null; split_log_id?: string | null;
  sport?: string | null; started_at?: string | null; duration_minutes?: number | null; distance_km?: number | null; imported_at?: string | null;
  match_rule?: string | null; match_overlap?: number | null; needs_review?: boolean; reasons?: string[]; decision?: "same" | "distinct" | null; decided_at?: string | null;
  events?: { action: string; actor: "engine" | "user"; at: string }[];
};
export type MatchDecision = "same" | "distinct";
export type MatchVerdict = "same" | "ambiguous" | "distinct";
export type MatchFacts = { kind: "log" | "import"; id: string; source: string; sport: string; start: number; minutes: number | null; km: number | null; savedAt: number | null; note: string; zone?: string | null; raw?: TrainingLog };
export type MatchResult = { verdict: MatchVerdict; rule: string | null; reasons: string[]; sharedMinutes: number; overlap: number; divergences: { field: string; label: string; a: string; b: string; missing?: boolean }[]; a: MatchFacts; b: MatchFacts };
export type MatchView = {
  state: "review" | "linked" | "split" | "imported" | "unknown"; tone?: "ok" | "warn"; title: string; text: string; rule?: string; overlap?: number; source?: string; ref?: string;
  sources: { role: "journal" | "import"; label: string; at: string; saved: string; duration: string; distance: string; note: string }[];
  rows: { field: string; label: string; value: string; from: "counted" | "other"; other: string; shownOnly: boolean }[];
  divergences: MatchResult["divergences"]; reasons: string[]; events: { text: string; by: string; at: string }[]; actions: { id: MatchDecision; label: string }[];
};
/** R9: what completes a session already in the journal, each value with its source (distance in km). */
export type CompletionField = "distance" | "elevation" | "avg_hr";
export type Completion = Partial<Record<CompletionField, { value: number; source: string }>>;
/** V1.6.2 — Rapprochement des séances, the same rules and words as the website (src/core/web/session-match.js). */
export const SessionMatch = g.TitanSessionMatch as {
  THRESHOLDS: Record<string, number>;
  SOURCES: Record<string, string>;
  REASONS: Record<string, string>;
  RULE: string;
  classify(candidate: Partial<TrainingLog> & { sport: string; date: string }, logs: TrainingLog[]): MatchResult | null;
  compare(a: unknown, b: unknown): MatchResult;
  describe(row: SessionMatchRow, log: TrainingLog | null, logs: TrainingLog[]): MatchView;
  gpxFingerprint(g: { start?: string | null; distanceKm?: number | null; points?: number | null; format?: "gpx" | "tcx" | "fit" } | null | undefined): string | null;
  toKm(val: unknown, unit: unknown): number | null;
  facts(x: unknown): MatchFacts | null;
  /** F38: the start on the clock of its place, or of the other entry's when only that one knows it. */
  clock(f: MatchFacts, other?: MatchFacts | null): Date;
  FILL: readonly CompletionField[];
  mayComplete(log: unknown, values: Partial<Record<CompletionField, number | null>>): boolean;
  complement(gaps: string[] | null, values: Partial<Record<CompletionField, number | null>>, file: ({ format: string } & Partial<Record<CompletionField, number | null>>) | null): Completion | null;
  complementOf(gaps: string[] | null | undefined, row: SessionMatchRow): Completion | null;
  completed(log: Partial<TrainingLog> | null): { field: CompletionField; source: string }[];
};

/** V1.6.3 — Contrôle et réconciliation: the state matrix and its controls, the same as the website (src/core/web/history-ledger.js). */
export type LedgerState = "confirmed" | "local" | "stored" | "sending" | "pending" | "refused" | "held" | "archived";
export type LedgerChange = { field: "val" | "unit" | "date" | "duration" | "elevation" | "note" | "archived"; before: unknown; after: unknown; unit?: string };
export type LedgerControls = {
  journal: number; archives: number; period: { sessions: number; minutes: number; km: number };
  records: { id: string; value: number; ref: string }[]; csv: { journal: number; archives: number }; json: { trainingLogs: number; archived: number };
};
export type SessionChangeEntry = { revision: number; at: string; changes: LedgerChange[] };
export const Ledger = g.TitanLedger as {
  STATES: Record<LedgerState, string>;
  MATRIX: Record<LedgerState, { journal: "journal" | "archives"; totals: boolean; records: boolean; csv: "journal" | "archives" | null; json: boolean | "device" }>;
  CSV_HEAD: string[];
  canonicalId(log: Partial<TrainingLog>): string;
  reference(log: Partial<TrainingLog>): string;
  stateOf(log: Partial<TrainingLog>, opts?: { guest?: boolean }): LedgerState;
  split<L extends Partial<TrainingLog>>(confirmed: L[], provisional: L[]): { logs: L[]; archived: L[] };
  csvRows(logs: Partial<TrainingLog>[], scope?: "journal" | "archives" | "all", opts?: { guest?: boolean; label?: (sport: string) => string }): unknown[][];
  controls(logs: Partial<TrainingLog>[], opts?: { now?: number; from?: number; to?: number; guest?: boolean; serverRows?: Partial<TrainingLog>[] | null }): LedgerControls;
  gaps(expected: unknown, actual: unknown): string[];
  changes(before: Partial<TrainingLog>, after: Partial<TrainingLog>): LedgerChange[];
  changeText(change: LedgerChange): string;
  changeLines(changes: LedgerChange[] | undefined): string[];
  sourceLimit(source: string | null | undefined): string | null;
};

/** V1.6.4 — Migration de l’historique: the same reader of history files as the website (src/core/web/history-migration.js). */
export type MigrationFormat = "titan_csv" | "titan_json" | "titan_carnet" | "csv_profile" | "strava_csv";
/** F21: what a carnet can bring back to this account, decided on this phone once its seal is checked. `marque`: the number of this account, sent back only when the carnet holds it. */
export type MigrationCarnet = { etat: "scelle" | "modifie" | "libre" | "cle_inconnue" | "cle_retiree"; le: string | null; refus: "modifie" | null; /** The server knows the carnets: exercises and measures come back too. */ rendre: boolean; /** The last thirty days as well. */ recentes: boolean; ailleurs: boolean; sansMarque: boolean; marque: string | null };
export type MigrationCall = [name: string, args: Record<string, unknown>];
export type MigrationItem = { id: string; sport: string; startedAt: string; /** Null: a session of a carnet that never had one. */ minutes: number | null; km: number | null; value?: number; unit?: "kg" | "reps"; rpe?: number; note?: string };
export type MigrationRow = { row: number; status: "ready" | "skip"; reason?: string; item?: MigrationItem; sport?: string | null; sportRaw?: string; dst?: "gap" | "repeated" | null;
  /** F27: the zone the row is counted in, how it is known, and whether the file wrote it. */ zone?: string; zoneSource?: ZoneSource; zoneWritten?: boolean; deviceZone?: string | null; /** F21: a recent session of a carnet waits. */ attente?: { ref: string | null; ms: number; zone: string | null } };
export type MigrationParsed = { format: MigrationFormat; head: string[]; order: "dmy" | "mdy"; tz: string; rows: MigrationRow[]; unknownSports: Record<string, number>; total: number; mapping: Record<string, unknown> | null; /** F21. */ carnet?: MigrationCarnet; };
export type MigrationPlan = MigrationRow & { plan: "add" | "link" | "review" | "skip"; with?: { id: string | null; date: string; zone?: string | null; sport: string; inFile: boolean } | null; reasons?: string[] };
export type MigrationPreview = { counts: { add: number; link: number; review: number; skip: number; total: number }; reasons: Record<string, number>; rows: MigrationPlan[]; /** F21: when the last waiting session comes of age. */ revient?: number | null };
export type MigrationOptions = { format?: MigrationFormat | null; name?: string; mapping?: Record<string, unknown> | null; tz?: string; order?: "dmy" | "mdy" | null; allowDateOnly?: boolean; sportMap?: Record<string, string>; now?: number; tzSource?: "device" | "chosen"; appareil?: string; carnet?: MigrationCarnet | null; /** The agreement on health data: without it, these measures stay in the file. */ sante?: boolean };
export type ImportBatch = {
  id: string; format: MigrationFormat; file_name: string | null; total_rows: number; status: "open" | "done" | "withdrawn"; created_at: string; finished_at: string | null;
  withdrawn_at: string | null; withdraw_report: Record<string, number> | null; done_rows: number; next_row: number;
  counts: { added: number; linked: number; duplicate: number; skipped: number; review: number }; reasons: Record<string, number>;
  resumed?: boolean; processed?: number; replayed?: number; limited?: boolean; busy?: boolean;
};
export type ImportBatchRow = { row: number; outcome: "added" | "linked" | "duplicate" | "skipped"; reason: string | null; external_id: string | null; log_id: string | null; needs_review: boolean; withdrawn: string | null; session: { date: string; sport: string; val: number; unit: string; archived: boolean; corrected: boolean; /** Since migration 20270105310100. */ timezone?: string | null } | null };
export const Migration = g.TitanMigration as {
  LIMITS: { historyDays: number; batchSize: number; maxRows: number; maxBytes: number };
  FORMATS: Record<MigrationFormat, string>;
  REASONS: Record<string, string>;
  OUTCOMES: Record<string, string>;
  FIELDS: { column: string | null; json: string; reimport: boolean | string; to: string }[];
  detect(text: string, name?: string): MigrationFormat;
  parse(text: string, opts?: MigrationOptions): MigrationParsed;
  preview(parsed: MigrationParsed, logs: Partial<TrainingLog>[]): MigrationPreview;
  fileHash(text: string): string;
  /** F21: the hash of a batch; it changes with what waits, so that the same carnet can be opened again later. */
  empreinte(parsed: MigrationParsed, text: string): string;
  /** F21: a preview or a batch in four numbers: back, already here, waiting, left aside. */
  bilan(source: { counts: MigrationPreview["counts"] | ImportBatch["counts"]; reasons: Record<string, number> }): { reviennent: number; la: number; attendent: number; reste: number };
  chunks(parsed: MigrationParsed, nextRow?: number, size?: number): Record<string, unknown>[][];
  /** F21: the packets of any file, and the two calls that send them. */
  lots(parsed: MigrationParsed, nextRow?: number): Record<string, unknown>[][];
  appels(parsed: MigrationParsed, file: { hash: string; name: string }): { ouvrir: MigrationCall; lignes(id: string, items: Record<string, unknown>[]): MigrationCall };
  carnet(text: string, outils: { nacl: unknown; cles: unknown[]; hacher: ((text: string) => Promise<string>) | null; marque: () => Promise<string | null> }): Promise<MigrationCarnet>;
  CARNET: Record<string, string>;
  measure(batch: Partial<ImportBatch>): { total: number; explained: number; rate: number; duplicates: number; review: number; seconds: number | null };
  withdrawText(effects: Record<string, number> | null | undefined): string[];
};

/** V1.6.5 — Centre des sources connectées: the same diagnosis as the website (src/core/web/source-center.js). */
export type SourceId = "health_connect" | "garmin" | "gpx" | "archive";
export type SourceRunOutcome = "running" | "ok" | "empty" | "partial" | "failed" | "denied";
export type SourceRunCounts = { read?: number; imported?: number; linked?: number; duplicate?: number; excluded?: number; failed?: number; review?: number };
export type SourceRun = { id: string; source?: string; kind: "read" | "replay" | "push"; started_at: string; finished_at: string | null; window_from: string | null; window_to: string | null; outcome: SourceRunOutcome; error_code?: string | null; counts: SourceRunCounts; excluded: Record<string, number> };
export type SourceEntry = {
  source: string;
  consent: { granted: boolean; granted_at: string | null; revoked_at: string | null; revoked_by: "user" | "provider" | null } | null;
  counts: { imported: number; linked: number; archived: number; review: number };
  last_import_at?: string | null; sports?: { sport: string; n: number }[]; fields?: { total: number; distance: number; duration?: number };
  link?: { linked: boolean; linked_at?: string | null; last_event_at?: string | null; ended_at?: string | null } | null;
  runs: SourceRun[];
};
export type SourceCenterData = { now?: string; sources: SourceEntry[]; batch: Record<string, unknown> | null };
export type ReplayWindow = { from: string; to: string; days: number; clamped: boolean; unavailableBefore: string | null; requestedFrom: string };
export type SourceAction = { id: string; label: string; window?: ReplayWindow; n?: number; batch?: string };
export type SourceDiagnosis = {
  source: SourceId; name: string; kind: "device_read" | "push" | "file" | "file_batch"; pilot: boolean; validated: boolean; collect: string; replayNote: string;
  state: "off" | "withdrawn" | "provider_withdrawn" | "expired" | "failed" | "interrupted" | "gap" | "empty" | "ok" | "unavailable" | "update" | "file";
  label: string; tone: "ok" | "warn" | "err" | "default"; connected: boolean; detail: string;
  lastSuccess: string | null; lastAttempt: string | null; lastSuccessText: string | null; lastAttemptText: string | null;
  counts: { imported: number; linked: number; archived: number; review: number };
  coverage: { fields: { field: string; label: string; covered: boolean; note: string | null }[]; sports: { sport: string; n: number }[]; received: number; withDistance: number; rule: string };
  exclusions: { reason: string; n: number; label: string }[]; conflicts: number; replay: ReplayWindow | null; actions: SourceAction[]; withdraw: string | null;
};
export type SourceDevice = { availability: "unsupported" | "unavailable" | "update_required" | "ready"; access: { steps: boolean; exercise: boolean } };
export const Sources = g.TitanSources as {
  CONTRACTS: Record<SourceId, { name: string; kind: string; replay: { supported: boolean; maxDays?: number; defaultDays?: number; file?: boolean } }>;
  EXCLUSIONS: Record<string, string>;
  ERRORS: Record<string, string>;
  replayWindow(source: SourceId, o?: { now?: number; lastWindowTo?: string | null; grantedAt?: string | null; from?: string | number | null }): ReplayWindow | null;
  summarizeRun(r: { read?: number; results?: (string | { status: string; needs_review?: boolean })[]; excluded?: Record<string, number>; error?: string | null }): { outcome: SourceRunOutcome; counts: Required<SourceRunCounts>; error_code: string | null };
  diagnose(source: SourceId, entry: Partial<SourceEntry> | { batch: unknown } | null, o?: { now?: number; device?: SourceDevice | null; here?: boolean; tz?: string }): SourceDiagnosis;
  center(data: Partial<SourceCenterData> | null, o?: { now?: number; device?: SourceDevice | null; here?: boolean; order?: SourceId[] }): SourceDiagnosis[];
  withdrawText(source: SourceId, entry: { counts?: { imported?: number } } | null): string[];
  measure(runs: Partial<SourceRun>[], activities?: { started_at: string; visible?: boolean }[], o?: { now?: number }): { interrupted: number; recovered: number; visible: number; recoveredRate: number | null; visibleRate: number | null; medianDelayMinutes: number | null; maxDelayMinutes: number | null };
};

export type MeasureIssue = { code: string; field: string; message: string };
export const Training = g.TitanTraining as {
  /** What a failed send means: `refused` is final (the session itself), otherwise it waits; `stop` ends the pass (it concerns every session). */
  sendFailure(error: unknown): { refused: boolean; stop: boolean; rate: boolean; name: string | null };
  /** A session an older version marked « refused » for a fault of the server. */
  wronglyRefused(item: unknown): boolean;
  BOUNDS: { maxKm: number; kmWithoutDuration: number; maxKmh: number; maxFootKmh: number; maxMeters: number; maxMinutes: number; maxElevation: number; maxExercises: number };
  measureIssues(m: { sport?: string | null; km?: number | null; minutes?: number | null; meters?: number | null; exercises?: unknown[] | null }): MeasureIssue[];
  /** In the journal, not archived, not held or refused by the server's checks (status rejected / flagged / pending_review). */
  counted(log: Partial<TrainingLog>): boolean;
  /** The duration given or corrected by the player, before any file. */
  declared(log: Partial<TrainingLog>): number | null;
  duration(log: Partial<TrainingLog>): number | null;
  /** The kilometres of a session, a swim converted from its metres; null when it has no distance of its own. */
  distanceKm(log: Partial<TrainingLog>): number | null;
  load(log: Partial<TrainingLog>): number | null;
  dateKey(d: string | Date): string;
  /** R4: one rule for the day of a session (the zone it was recorded in, Paris otherwise) and for an active day (ten minutes of practice). */
  ACTIVE_MINUTES: number;
  /** The session's own clock, to read with local getters (getHours, dateKey, weekStart). Its instant stays log.date. */
  at(log: Pick<TrainingLog, "date"> & { details?: TrainingLog["details"] | null }): Date;
  /** The hour a screen prints: the session's own clock, the device's when no zone was recorded (an import). */
  shown(log: Pick<TrainingLog, "date"> & { details?: TrainingLog["details"] | null }): Date;
  dayOf(log: Pick<TrainingLog, "date"> & { details?: TrainingLog["details"] | null }): string;
  summarize(logs: TrainingLog[], days?: number, sport?: string, now?: Date): { sessions: number; minutes: number; measured: number; distance: number; distanceMeasured: number; counts: Record<string, number>; buckets: { date: string; minutes: number; sessions: number }[]; dominant: string | null };
  chartBuckets(buckets: { date: string; minutes: number; sessions: number }[], maxBars?: number): { date: string; endDate: string; minutes: number; sessions: number }[];
};

export const EffortRules = g.TitanEffort as {
  DAILY_XP_CAP: number;
  WEEKLY_XP_CAP: number;
  HISTORY_DAYS: number;
  RANKS: Rank[];
  effort(input: { sport?: string; profile?: string; unit?: string; val?: number; details?: object }): Effort;
  isHistorical(date: string | number | Date, now?: number): boolean;
  levelRequirement(level: number): number;
  totalForLevel(level: number): number;
  levelFromTotal(total: number): { level: number; xp: number; next: number };
  rank(level: number): Rank;
  nextRank(level: number): Rank | null;
};

/** C2: display names follow the app language; ids, families, forms and units are the catalogue's. */
export const Sports = localizeSports(g.TitanSports) as {
  FORMS: Record<SportForm, { label: string; measures: string[] }>;
  FAMILY_LABEL: Record<Family, string>;
  FAMILY_ICON: Record<Family, "family-endurance" | "family-force" | "family-technique" | "family-jeu" | "family-mobilite">;
  /** The sport's own glyph (docs/design/SPORT_ICONS.md); a sport unknown to the catalogue gets the closest one, else its family mark. */
  iconOf(id: string): import("./icons.generated").IconName;
  ICON_SHARED: Record<string, string>;
  POPULAR: string[];
  /** F36: the sport the catalogue does not have. Recorded, never listed. */
  OTHER: string;
  ensure(): number;
  label(id: string): string;
  profileOf(id: string): string;
  unitOf(id: string): string;
  familyOf(id: string): Family;
  formOf(id: string): SportForm;
  paceMode(id: string): "pace" | "speed";
  hasElevation(id: string): boolean;
  all(): SportEntry[];
  search(query: string, opts?: { limit?: number }): SportEntry[];
  conf(id: string): { label: string; unit: string; cat: string; balanceProfile?: string } | null;
};
Sports.ensure();

export type ProgressionItem = { id: string; label: string; unit: string; current: number; previous: number; delta: number; direction: "better" | "worse" | "stable" | "neutral"; significant: boolean; currentReps?: number; previousReps?: number; currentDisplay?: string; previousDisplay?: string };
export type ProgressionTrend = { label: string; unit: string; enough: boolean; sessions?: number; before?: number; after?: number; beforeDisplay?: string; afterDisplay?: string; beforeSessions?: number; afterSessions?: number; direction?: ProgressionItem["direction"] };
export type PeriodSlice = { sessions: number; activeDays: number; minutes: number; unmeasuredSessions: number; estimatedMinutes: number };
export type PeriodSport = { sport: string; label: string; family: Family; sessions: number; minutes: number; distanceKm: number };
/** V1.7.1: the selection behind a comparison — versioned rule, sample, sources, exclusions with their reason, limits. */
export type ComparableSource = { log: TrainingLog; id: string; ref: string; date: string; summary: string };
export type ComparableExclusion = { log: TrainingLog; id: string; ref: string; date: string; reason: string; text: string };
export type Comparables = {
  version: string;
  sport: string;
  rule: { id: string; version: string; label: string; criteria: string[]; pilot: boolean };
  status: "ok" | "limited" | "insufficient";
  sample: number;
  considered: number;
  truncated: boolean;
  retained: ComparableSource[];
  excluded: ComparableExclusion[];
  counts: Record<string, number>;
  limits: string[];
  estimates: { id: string; ref: string; date: string; minutes: number }[];
  previous: TrainingLog | null;
  reference: { kind: "median" | "best"; value: number; unit: string; display: string; sessions: number } | null;
  signature: string;
};
export type Summit = { k: number; x: number; y: number; l: number; h: number; /** The one this session puts there. */ dernier: boolean };
export type SummitKind = "record" | "semaine";
/** The mountains of a success (js/core/sommets.js, shared with the website): a record puts one above the others, a week kept puts its own. */
export const Summits = g.TitanSommets as {
  /** What the sessions before a record were worth, the oldest first; empty for a first mark. */
  marques(r: RecordEntry, logs: TrainingLog[]): number[];
  semaines(logs: TrainingLog[], now?: Date): number[];
  chaine(kind: SummitKind, before: number[], size: { largeur: number; hauteur: number; dernier?: number }): Summit[];
  trace(s: Summit, kind: SummitKind): { transforme: string; faces: [string, string][] };
};
/** F23: what the character wears after so many active days (js/core/personnage.js, shared with the website). */
export type Piece = "chaperon" | "bottes" | "sacoche" | "sac" | "couverture" | "corde" | "cape" | "lanterne" | "piolet" | "galon" | "hotte" | "fanion" | "col" | "raquettes" | "fanal" | "guirlande" | "etoile";
export type PersonnageEtat = { /** null while the journal is not complete: no number is announced. */ jours: number | null; entier: boolean; rang: number; piece: Piece | null; pieces: Piece[]; objets: Family[]; suivante: { id: Piece; jours: number; reste: number } | null };
export type PersonnageMemoire = { acquis: number; vu: number; objets: Family[]; vus: Family[] };
export type PersonnageOptions = { visiteur?: boolean; now?: Date; memoire?: PersonnageMemoire | null; entier?: boolean };
export type PersonnageScene = { piece: Piece | null; objets: Family[]; avant: PersonnageEtat; etat: PersonnageEtat };
export type PersonnageDate = { id: string; mois: number; jour: string };
export const Personnage = g.TitanPersonnage as {
  PIECES: { id: Piece; jours: number }[];
  OBJETS: Record<Family, string>;
  etat(logs: TrainingLog[], o?: PersonnageOptions): PersonnageEtat;
  /** How much of the way from the last piece to the next is done, 0 to 1. */ part(etat: PersonnageEtat): number | null;
  etatAu(logs: TrainingLog[], jour: string, o?: PersonnageOptions): PersonnageEtat;
  comparaisons(logs: TrainingLog[], o?: PersonnageOptions): PersonnageDate[];
  rapproche(log: TrainingLog, logs: TrainingLog[], o?: PersonnageOptions): boolean;
  scene(log: TrainingLog, logs: TrainingLog[], o?: PersonnageOptions): PersonnageScene | null;
  retenir(memoire: PersonnageMemoire | null | undefined, etat: PersonnageEtat, o?: { vue?: boolean }): PersonnageMemoire;
};
/** F23: the pictures of the character, layer by layer on a 600 × 800 canvas (js/core/personnage-calques.js, shared with the website). */
export type PersonnageCalque = { quoi: "fond" | "objet" | "corps" | "cape"; image: string; place: [number, number, number, number] };
export const PersonnageCalques = g.TitanPersonnageCalques as {
  TOILE: [number, number];
  PLACES: Record<string, [number, number, number, number]>;
  OBJETS: Family[];
  calques(rang: number, aide: string, objets?: Family[]): PersonnageCalque[];
  piece(id: Piece): string;
  /** What a cape becomes in the evening light: the tint to lay on its mask. */
  TEINTES: Record<string, string>;
  teinte(cape: string): string;
};
/** After a session, one big scene at most, three seconds at most; the rest is one line each (js/core/grande-scene.js). */
export type GrandeSceneQuoi = "sommet" | "personnage" | "trouvaille" | "hameau";
export const GrandeScene = g.TitanGrandeScene as {
  ORDRE: GrandeSceneQuoi[];
  DUREE_MS: number;
  choisir<T>(candidats: Partial<Record<GrandeSceneQuoi, T | null>> | null): { grande: { quoi: GrandeSceneQuoi; donnee: T } | null; lignes: { quoi: GrandeSceneQuoi; donnee: T }[] };
};
/** Personal progression from measured values only (js/core/progression.js, shared with the website). */
export const Progression = g.TitanProgression as {
  RULES_VERSION: string;
  REASONS: Record<string, string>;
  comparables(log: TrainingLog, logs: TrainingLog[]): Comparables | null;
  snapshot(selection: Comparables | null): Record<string, unknown> | null;
  compare(log: TrainingLog, logs: TrainingLog[]): { previous: TrainingLog; items: ProgressionItem[]; basis: string; selection: Comparables } | null;
  disciplines(logs: TrainingLog[], opts?: { now?: Date; weeks?: number; min?: number }): { sport: string; label: string; family: Family; sessions: number; minutes: number; measuredSessions: number; trend: ProgressionTrend | null }[];
  periods(logs: TrainingLog[], opts?: { now?: Date; days?: number }): { days: number; current: PeriodSlice; previous: PeriodSlice & { partial: boolean }; delta: { sessions: number; activeDays: number; minutes: number } | null; sports: { sport: string; label: string; family: Family; current: PeriodSport | null; previous: PeriodSport | null }[] };
  formatValue(item: Partial<ProgressionItem> & { unit: string }, which?: "current" | "previous"): string;
  DIRECTION_TEXT: Record<string, string>;
};

export type SportContractField = { id: string; priority?: number; legacy?: boolean; eliteOnly?: boolean };
export type OwnFact<F> = { id: string; kind: "result" | "duel" | "number" | "choice"; field?: F; value: string | number; against?: number };
/** Which catalogue fields a form asks for each discipline (js/core/sport-contracts.js, shared with the website). */
export const SportContracts = g.TitanSportContracts as {
  version: number;
  structuredKeys(sport: string): string[];
  retiredReason(sport: string, field: SportContractField): string;
  /** the field in the words of the sport: goals, throws; `own` is that sport */
  named<F extends SportContractField>(sport: string, field: F): F & { own?: string };
  entryFields<F extends SportContractField>(sport: string, fields: F[], opts?: { values?: Record<string, unknown>; skip?: string[] }): F[];
  contract(sport: string): { form: SportForm; profile: string; label: string; structured: string[]; progress: string };
  /** What the discipline itself measures, three facts at most: an outcome, a duel (sets, score), a number, a choice. */
  ownFacts<F extends SportContractField>(sport: string, fields: F[], values: Record<string, unknown> | undefined, max?: number): OwnFact<F>[];
  /** The parts of a race that do not make its distance, in kilometres; null when they do. */
  partsGap(sport: string, km: number, values: Record<string, unknown> | undefined): { parts: number; total: number } | null;
  defaultPool(sport: string): "25" | "open";
  dedupeGroup(sport: string): string;
  findDuplicate<L extends { sport: string; date: string }>(candidate: { sport: string; date: string; minutes?: number | null; id?: string }, logs: L[]): L | null;
};

/** Le repère de chaque sport (F6). Ses phrases : src/lib/progresPhrases.ts. */
export const Reperes = g.TitanRepere as { 
  /** la durée de ce sport se compare à la seconde : sa saisie en demande */
  secondes(sport: string): boolean;
  /** le résultat que donnent les deux scores, tant que la personne n'en a pas choisi un autre ; "" : aucun */
  suivre(sport: string, avant: Record<string, unknown>, apres: Record<string, unknown>): string;
  confirme(sport: string, extras: Record<string, unknown>, choix: unknown): boolean;
};
export const Insights = g.TitanInsights as {
  /** A sport measured in metres swum. */
  swims(sport: string): boolean;
  records(logs: TrainingLog[], sport?: string, now?: number | Date): RecordEntry[];
  goalProgress(goal: Goal, logs: TrainingLog[], now?: Date): GoalProgress;
  grade(label: string, system: string): unknown;
  strength(logs: TrainingLog[]): unknown[];
};

export const Progress = g.TitanProgress as {
  MASTERY: { level: number; name: string; hours: number; weeks: number }[];
  FAMILIES: Record<Family, { label: string }>;
  sportMeta(key: string): { key: string; label: string; profile: string; family: Family; unit: string };
  activeLogs(logs: TrainingLog[], now?: number | Date): TrainingLog[];
  effortOf(log: TrainingLog): Effort;
  minutesOf(log: TrainingLog): { minutes: number; estimated: boolean };
  cadence(logs: TrainingLog[], opts?: { target?: number; pauses?: string[]; now?: Date; window?: number }): Cadence;
  mastery(logs: TrainingLog[], now?: Date): Mastery[];
  /** The active days of a list, YYYY-MM-DD: ten minutes of practice in the day, all sports together. */
  activeDays(list: TrainingLog[]): Set<string>;
  summarize(list: TrainingLog[]): WeekSummary;
  weekLogs(logs: TrainingLog[], start: Date, now?: Date): TrainingLog[];
  recap(logs: TrainingLog[], opts?: { now?: Date; goals?: Goal[]; current?: boolean }): Recap;
  weekChapter(logs: TrainingLog[], opts?: { now?: Date; start?: Date; adventure?: AdventureSnapshot | null; owner?: string; paused?: boolean }): WeekChapter;
  dna(logs: TrainingLog[], now?: Date): Dna;
  insights(ctx: { logs?: TrainingLog[]; goals?: Goal[]; now?: Date; cadenceTarget?: number; pauses?: string[]; adventure?: unknown; pending?: unknown[]; plan?: unknown }): Insight[];
  nextAction(ctx: {
    logs?: TrainingLog[]; goals?: Goal[]; now?: Date; cadenceTarget?: number; pauses?: string[]; adventure?: unknown;
    pending?: { status: string }[]; plan?: { sport?: string } | null; draftSport?: string; online?: boolean; historyAvailable?: boolean;
    /** B2 SIM-04: a filled draft (date and last edit shown) and a GPS outing not yet saved, which comes first. */
    draft?: (Record<string, unknown> & { sport: string; date?: string; updatedAt?: number }) | null;
    outing?: { sport: string; status: "recording" | "paused" | "ended"; startedAt?: number; live?: boolean } | null;
  }): Insight & { cta: { label: string; href: string }; secondary?: { label: string; action: "discard-draft" } };
  /** True when a stored draft holds something the athlete typed or measured (a sport merely picked is not a session). */
  draftHasContent(draft: unknown, timer?: { elapsed: number; started: number | null } | null): boolean;
  campaignProgress(c: unknown): CampaignProgress;
  newRecords(logs: TrainingLog[], from: number, to: number, now?: number | Date): RecordEntry[];
};

export type WeekPoint = { start: Date; sessions: number; minutes: number; activeDays: number; current: boolean };
export type MonthPoint = { month: string; label: string };
export const Questions = g.TitanQuestions as {
  weeklySeries(logs: TrainingLog[], opts?: { weeks?: number; now?: Date }): WeekPoint[];
  volumeTrend(series: WeekPoint[]): { recent: number; before: number; ratio: number | null; direction: "up" | "down" | "stable" | "new" } | null;
  paceTrend(logs: TrainingLog[], opts?: { now?: Date; months?: number }): { sport: string; mode?: "pace" | "speed"; basis?: { rule: string; version: string; km: number } | null; points: (MonthPoint & { pace: number; sessions: number })[]; enough: boolean; first?: MonthPoint & { pace: number }; last?: MonthPoint & { pace: number }; delta?: number } | null;
  strengthTrend(logs: TrainingLog[], opts?: { now?: Date; months?: number }): { name: string; variant?: string; sessions: number; points: (MonthPoint & { weight: number })[]; enough: boolean; delta: number | null } | null;
  climbingTrend(logs: TrainingLog[], opts?: { now?: Date; months?: number }): { system: string; points: (MonthPoint & { grade: string; score: number })[]; enough: boolean; up: boolean } | null;
  load(logs: TrainingLog[], opts?: { now?: Date }): { enough: false; coverage: number } | { enough: true; week: number; usual: number | null; base: number; ratio: number | null; until: Date | null; partial: boolean; weeks: number; level: "high" | "low" | "usual" | null };
  median(values: number[]): number | null;
  familyShare(logs: TrainingLog[], opts?: { now?: Date; days?: number }): { total: number; sessions: number; families: { id: Family; minutes: number; share: number }[]; sports: { sport: string; label: string; minutes: number; sessions: number }[] };
};

export type QuestView = { scope: "week" | "month"; kind: string; scopeLabel: string; title: string; text: string; value: number; target: number; percent: number; unit: string[]; state: "claimed" | "ready" | "open"; focus: string[] };
/** Wording of the server's weekly and monthly quests (no rule lives here). */
export const PeriodicQuests = g.TitanPeriodicQuestText as { describe(q: unknown, options?: { sportLabel?: (sport: string) => string }): QuestView | null };
/** Le portrait calculé d'une personne qui n'en a pas choisi : une montagne tirée de son identifiant, la même que sur le site (F5). */
export type CimeDessin = { lumiere: string; ciel: [string, string]; formes: { couleur: string; d: string }[] };
/** Le dessin de chaque grade et de chaque insigne (F8). `cle` : « » quand l'identifiant n'en a pas. */
export const Insignes = g.TitanInsignes as { GRADES: string[]; MONDES: string[]; CLES: string[]; COULEURS: { commun: Record<"i" | "a" | "e", string>; mondes: Record<string, string> }; cle(id: unknown): string };
export const Cime = g.TitanCime as { COTE: number; PEINTS: string[]; VILLAGE: string[]; dessin(id: unknown): CimeDessin; choisi(avatar: unknown): string | null; offerts(codex: { avatars: AvatarDef[]; portraits: PortraitDef[] }, vue?: { avatar?: string; portraits?: Record<string, number> } | null): PortraitDef[] };
export const Codex = g.TitanCodex as { worlds: World[]; ranks: { level: number; name: string }[]; avatars: AvatarDef[]; portraits: PortraitDef[]; routes: RouteDef[]; version: number };

type WeeklyQuest = { id: string; name: string; text: string; href: string; value?: number; target?: number; unit?: string; icon?: string };
export const AdventureRules = g.TitanAdventure as {
  sessionImpact(input: { logId?: string; owner: string; status: string; rewardHeld?: boolean; historical?: boolean; snapshot?: import("./types").AdventureSnapshot | null; snapshotReady?: boolean }): { state: "pending" | "confirmed" | "historical"; text: string; campaignId?: string };
  weeklyQuestPaths(logs: TrainingLog[], goal?: number, now?: Date, prefs?: { favoriteSports?: string[]; cadencePaused?: boolean }): { main: WeeklyQuest; alternatives: WeeklyQuest[]; why: string };
};

export type EncounterPhase = { id: string; name: string; value: number; target: number; unit: string; complete: boolean; state: "done" | "active" | "waiting" };
export type Encounter = { kind: "obstacle" | "guardian"; name: string; text: string; phases: EncounterPhase[]; percent: number; ready: boolean; state: "ready" | "active" };
export const CampaignEncounters = g.TitanCampaignEncounters as { describe(c: unknown, progress: CampaignProgress): Encounter | null };

/** The silences of 5 minutes or more of a timed file; `missed` are those that hide a real displacement. */
export type LongGaps = { count: number; seconds: number; missedCount: number; missedKm: number };
export type GpxResult = { ok: true; points: number; ignoredPoints: number; distanceKm: number; movingMinutes: number | null; elapsedMinutes: number | null; ascent: number | null; descent: number | null; kind: "recorded" | "route" | "incomplete"; timing: "complete" | "invalid" | "partial" | "missing"; routeType: "track" | "planned_route"; start: string | null; longGaps?: LongGaps | null; filledAltitudes?: number } | { ok: false; error: string; points: number };
export const Gpx = g.TitanGpx as { analyse(text: string): GpxResult };
/** Mission F27: the zone a session read in a file is counted in, and how it is known. The website's module (src/core/web/fuseau.js). */
export type PlaceLookup = (lat: number, lon: number) => string;
export const Fuseau = g.TitanFuseau as {
  LIEUX: [zone: string, french: string][];
  valide(zone: unknown): zone is string;
  /** The zone of this device, under a name the server accepts. */
  appareil(): string;
  /** The first point of a part of a file. */
  depart(part: unknown): [number, number] | null;
  choisir(o: { ms: number; decalage?: number | null; depart?: [number, number] | null; chercher?: PlaceLookup | null; appareil: string }): { zone: string; source: ZoneSource };
  /** Is the table of places needed for this file? */
  lieuUtile(o: { ms: number; decalage?: number | null; depart?: [number, number] | null; appareil: string }): boolean;
  /** The clock of a place at an instant, and back. */
  horloge(ms: number, zone: string): { date: string; heure: string };
  instant(date: string, time: string, zone: string): number | null;
  /** « Martinique (UTC−4) »; empty place when the zone is only an offset. `name`: the place in another language. */
  libelle(zone: string, ms: number, name?: (zone: string) => string | undefined): string;
  lieu(zone: string, name?: (zone: string) => string | undefined): string;
  /** The place inside a French sentence: « de la Martinique »; empty when the zone is only an offset. */
  duLieu(zone: string): string;
};

export type CareerRange = "7d" | "30d" | "year" | "all";
export type CareerLens = "run" | "hike" | "bike" | "swim" | "strength" | "multi";
export type Career = {
  range: CareerRange; from: string | null; first: string | null; empty: boolean; excluded: number;
  totals: { sessions: number; activeDays: number; sports: number; minutes: number; measuredSessions: number; unmeasuredSessions: number };
  calories: { available: false };
  distance: { footKm: number; footSessions: number; bikeKm: number; bikeSessions: number; swimMeters: number; swimSessions: number; otherKm: number; footMinutes: number; bikeMinutes: number; swimMinutes: number; runKm: number; runMinutes: number; footElevation: number; bikeElevation: number; footPace: number | null; bikeKmh: number | null };
  elevation: { meters: number; sessions: number };
  steps: { total: number; days: number; firstDay: string; estimatedKm: number } | null;
  strength: { sessions: number; sets: number; reps: number; volumeKg: number; loadedSets: number; heaviestKg: number };
  lenses: CareerLens[];
  families: { id: Family; label: string; sessions: number; minutes: number; share: number }[];
  sports: { sport: string; label: string; family: Family; sessions: number; minutes: number; km: number }[];
  records: { id: string; kind: RecordEntry["kind"]; sport: string; sportLabel: string; label: string; value: number | string; unit: string; date: string }[];
  milestones: { id: string; date: string; title: string; detail: string; tone: "amber" | "cyan"; sport: string }[];
  timeline: { id: string; date: string; sport: string; label: string; minutes: number | null; km: number | null }[];
  rpg: { level: number | null; id: string | null; name: string | null; xp: number | null };
};
export const CareerRules = g.TitanCareer as {
  build(logs: TrainingLog[], opts?: { now?: Date | number; range?: CareerRange; stepDays?: { day: string; steps: number }[] | null; rank?: { level?: number; id?: string; name?: string } | null; xp?: number | null }): Career;
  STEP_KM: number;
};

/** V1.6.6 — Journal longue durée: paged reading by key, refresh by manifest, coverage of the device copy, the same as the website
    (src/core/web/history-window.js). The readers take the app's Supabase client (the same supabase-js as the website). */
export type HistoryCoverage = { complete: boolean; count: number; total: number | null; oldest: string | null; newest: string | null; checkedAt: string | null; mode: string };
export type HistoryRefresh = { rows: TrainingLog[]; removed: string[]; coverage: HistoryCoverage; stats: { mode: "stamp" | "manifest" | "pages"; requests: number; read: number; removed: number; kept: number } };
/** F14: how this device compares its copy with the stamp of the server (history-window.js, askStamp). */
export type HistoryStamp = { digest: (text: string) => Promise<string | null>; memory?: { get(): unknown; set(at: number): unknown }; limit?: number };
export const HistoryWindow = g.TitanHistoryWindow as {
  PAGE: number;
  MANIFEST_COLUMNS: string;
  order(a: Partial<TrainingLog>, b: Partial<TrainingLog>): number;
  fingerprint(row: Partial<TrainingLog>): string;
  journalText(rows: Partial<TrainingLog>[]): string;
  diff(cached: Partial<TrainingLog>[], manifest: Partial<TrainingLog>[]): { fetch: string[]; remove: string[]; kept: number };
  merge<L extends Partial<TrainingLog>>(cached: L[], fetched: L[], removed?: string[]): L[];
  reconcile<L extends Partial<TrainingLog>>(current: L[], refreshed: L[], removed?: string[], startedFrom?: L[]): L[];
  coverageOf(rows: Partial<TrainingLog>[], opts?: { complete?: boolean; total?: number | null; checkedAt?: number | string | null; mode?: string }): HistoryCoverage;
  covers(coverage: HistoryCoverage | null | undefined, since?: number): boolean;
  waiting(o: { complete: boolean; kept?: boolean; online?: boolean; failed?: boolean }): "encore" | "horsLigne" | "panne" | null;
  describe(coverage: HistoryCoverage | null | undefined, opts?: { online?: boolean; loading?: boolean }): { state: "complete" | "partial" | "none"; tone: "info" | "warn"; short: string; text: string } | null;
  refresh(client: unknown, owner: string, cached: { rows: TrainingLog[]; coverage: HistoryCoverage } | null, opts?: { onPage?: (rows: TrainingLog[], coverage: HistoryCoverage) => unknown; timeout?: <T>(p: PromiseLike<T>) => Promise<T>; now?: () => number; stamp?: HistoryStamp | null }): Promise<HistoryRefresh>;
};

/** F14 — a calm outage (src/core/web/serveur-calme.js): after three server errors in a row the secondary readings wait for a random time.
    lib/calme.ts plugs it into the Supabase client. */
export type ServeurCalme = { fetch: typeof fetch; geste(): void; enPause(): boolean };
export const ServeurCalmeRules = g.TitanServeurCalme as {
  CODE: string;
  LECTURES: string[];
  creer(o: { fetch?: typeof fetch; enLigne?: () => boolean; surEssai?: () => void; surRetour?: () => void; maintenant?: () => number; hasard?: () => number; minuterie?: { poser: (f: () => void, ms: number) => unknown; retirer: (id: unknown) => void } }): ServeurCalme;
};

/** V1.7.2 — Planifié et réalisé: occurrences of the typical week tied to the sessions really done, the same rules and words as the
    website (src/core/web/week-plan.js). The schedule is game_state.user.schedule (monday … sunday, revisions, weeks). */
export type PlanDay = { sport: string; minutes: number | null; note: string } | null;
export type WeekDecisionKind = "move" | "replace" | "skip" | "link" | "none" | "reset";
export type WeekDecision = { kind: WeekDecisionKind; day?: string; sport?: string; session?: string };
export type WeekOccurrence = {
  id: string; index: number;
  planned: { day: string; sport: string; minutes: number | null; note: string };
  decision: { kind: WeekDecisionKind; at: string | null; day?: string; sport?: string; session?: string; origin?: string } | null;
  effective: { day: string; sport: string };
  status: "done" | "skipped" | "ask" | "paused" | "missed" | "today" | "planned";
  gap: "moved" | "replaced" | "skipped" | "missed" | null;
  link: { session: string; how: "auto" | "manual" } | null;
  candidates: string[]; otherSport?: boolean; notice: "removed" | "not-counted" | "other-week" | "taken" | null; declined?: boolean;
  actual?: { day: string; sport: string };
};
export type WeekPlanView = {
  version: number; week: string; to: string; current: boolean; past: boolean; paused: boolean;
  reference: { source: "week" | "revision" | "type" | "reconstructed" | "block"; at: string | null; days: PlanDay[]; block?: { id: string; index: number; from: string; kind: string | null; label: string | null } };
  occurrences: WeekOccurrence[]; extra: { id: string; day: string; sport: string; ask: boolean }[];
  summary: { planned: number; done: number; asPlanned: number; moved: number; replaced: number; skipped: number; missed: number; toDecide: number; upcoming: number; extra: number; gaps: number };
  signature: string;
};
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Schedule = Record<string, any>;
export const WeekPlan = g.TitanWeekPlan as {
  VERSION: number; MAX_WEEKS: number; DAY_KEYS: string[]; DAY_NAMES: string[]; RULES: Record<"reference" | "link" | "gap" | "pause", string>;
  addDays(key: string, n: number): string; weekOf(key: string): string; dayIndex(key: string): number;
  localKey(instant: string | number | Date, zone?: string | null): string | null;
  sessionDay(log: Partial<TrainingLog>): string | null; sessionId(log: Partial<TrainingLog>): string;
  typeDays(schedule: Schedule): PlanDay[];
  revisions(schedule: Schedule): { from: string | null; days: PlanDay[]; at: string | null }[];
  reference(schedule: Schedule, week: string, opts?: { current?: string }): WeekPlanView["reference"];
  editType(schedule: Schedule, dayKey: string, value: { sport: string | null; minutes?: number | string | null; note?: string } | null, opts: { today: string; at?: string }): { schedule: Schedule; appliesFrom: string };
  decide(schedule: Schedule, occurrenceId: string, decision: WeekDecision, opts: { today: string; at?: string }): Schedule;
  merge(local: Schedule, remote: Schedule): Schedule;
  week(schedule: Schedule, logs: Partial<TrainingLog>[], opts: { week?: string; today: string; zone?: string | null; pauses?: string[] }): WeekPlanView;
  snapshot(view: WeekPlanView): unknown;
  describe(o: WeekOccurrence, opts?: { label?: (sport: string) => string }): { plan: string; status: string; notice: string | null; gap: string | null };
  summarize(view: WeekPlanView): { start: string; changes: string; result: string };
};

/** V1.7.4 — Objectifs et blocs d’entraînement: multi-week blocks on the planning (each week of a block is the programme of that week),
    models by type of project, milestones measured by a real session or declared, the revision of one week, the copy of a week, the
    shift with its preview, the duplication and the removal of a block, the same rules and words as the website
    (src/core/web/training-block.js). Stored in schedule.blocks. */
export type BlockWeekPlan = { days: (PlanDay | null)[]; kind?: "plan" | "report" | "copy"; n?: number; of?: number; light?: boolean; milestones?: string[] };
export type BlockMeasure = { kind: "measure" | "declared"; sport?: string | null; metric?: "distance" | "duration" | "elevation" | "sessions" | null; target?: number | null };
export type BlockMilestoneState = BlockMeasure & { id: string; title: string; week: string; index: number | null; closed: boolean; state: "reached" | "late" | "missed" | "pending"; session: string | null; day: string | null; declared: { at: string } | null; how?: "session" | "declared"; before?: boolean; best?: number };
export type BlockGoalState = BlockMeasure & { title: string; date: string | null; state: "reached" | "passed" | "pending"; session: string | null; day: string | null; how?: string; daysLeft?: number; best?: number };
export type BlockWeek = { index: number; week: string; label: string; kind: string; light: boolean; days: (string | null)[]; minutes: (number | null)[]; plan: (string | null)[]; applied: boolean; before: boolean; state: "closed" | "current" | "upcoming"; paused: boolean; milestones: string[]; summary?: { planned: number; done: number; asPlanned: number; gaps: number; extra: number; source: string } };
export type BlockLogEntry = { at: string; kind: string; from: string; origin: string; effect: { weeks?: { week: string; before: string | null; after: string | null }[]; milestones?: { id: string; title: string; before: string | null; after: string | null }[]; exceptions?: { week: string; occurrence: string; state: string }[]; pauses?: string[]; detail?: Record<string, unknown> } | null };
export type BlockView = {
  version: number; id: string; title: string; intent: string; template: string | null; sports: string[]; created: string; copyOf: string | null;
  start: string; end: string; activation: string | null; removed: string | null; state: "active" | "upcoming" | "finished" | "removed"; currentIndex: number;
  weeks: BlockWeek[]; milestones: BlockMilestoneState[]; goal: BlockGoalState | null; log: BlockLogEntry[]; open: string; conflict: boolean; signature: string;
};
export type BlockPreview = {
  kind: string; from: string; detail?: Record<string, unknown>;
  weeks: { week: string; state: string; changed: boolean; before: { days: (string | null)[]; source: string; label: string | null }; after: { days: (string | null)[]; source: string; label: string | null }; paused: boolean }[];
  milestones: { id: string; title: string; before: string | null; after: string | null }[];
  goal: { title: string; date: string | null; kept: boolean; endsAfter: boolean; late: string[] } | null;
  pauses: string[]; exceptions: { week: string; occurrence: string; kind: string; origin: string | null; before: string | null; after: string | null; state: string }[]; closed: number; current: boolean;
};
export type BlockChange = { at: string; kind: string; from: string; origin: string; here: { week: string; before: string | null; after: string | null } | null; milestones: { id: string; title: string; before: string | null; after: string | null }[]; exceptions: { week: string; occurrence: string; state: string }[]; detail: Record<string, unknown> | null };
export type BlockContext = { id: string; title: string; state: BlockView["state"]; goal: BlockGoalState | null; week: string; index: number | null; count: number; label: string | null; applied: boolean; before: boolean; changes: BlockChange[]; milestones: BlockMilestoneState[]; removed: string | null; signature: string };
export type BlockInput = { id?: string; title: string; intent?: string; template?: string; sports?: string[]; start: string; weeks: BlockWeekPlan[]; goal?: (BlockMeasure & { title: string; date?: string | null }) | null; milestones?: (BlockMeasure & { id?: string; title: string; week: number })[] };
type BlockOpts = { today: string; zone?: string | null; pauses?: string[]; at?: string; logs?: Partial<TrainingLog>[] };
type BlockResult = { schedule: Schedule; block: Schedule; from: string; preview: BlockPreview };
export const TrainingBlock = g.TitanTrainingBlock as {
  VERSION: number; MIN_WEEKS: number; MAX_WEEKS: number; MAX_SHIFT: number; RULES: Record<"event" | "start" | "journal" | "preview", string>;
  TEMPLATES: { id: string; title: string; weeks: number; text: string }[];
  draft(template: string, opts: { type?: (PlanDay | null)[]; sport?: string; weeks?: number; peak?: number; longDay?: number; midDay?: number }): BlockWeekPlan[];
  suggest(template: string, opts: { weeks?: number; sport?: string; goal?: BlockInput["goal"]; type?: (PlanDay | null)[] }): NonNullable<BlockInput["milestones"]>;
  firstOpen(schedule: Schedule, today: string): string;
  weekLabel(week: BlockWeekPlan | undefined, index: number): string;
  /** The layout the block follows now, with the detail of each day. */
  latest(block: Schedule | undefined): { start: string; weeks: BlockWeekPlan[] } | null;
  create(schedule: Schedule, input: BlockInput, opts: BlockOpts): BlockResult;
  editWeek(schedule: Schedule, id: string, args: { index: number; days: (PlanDay | null)[] }, opts: BlockOpts): BlockResult;
  duplicateWeek(schedule: Schedule, id: string, args: { from: number; to: number }, opts: BlockOpts): BlockResult;
  shift(schedule: Schedule, id: string, args: { from: number; weeks?: number }, opts: BlockOpts): BlockResult;
  setMilestone(schedule: Schedule, id: string, args: Record<string, unknown>, opts: BlockOpts): BlockResult;
  declare(schedule: Schedule, id: string, args: { milestone?: string; goal?: boolean; done?: boolean }, opts: BlockOpts): { schedule: Schedule; block: Schedule };
  remove(schedule: Schedule, id: string, opts: BlockOpts): BlockResult;
  duplicate(schedule: Schedule, id: string, args: { start: string; title?: string; newId?: string }, opts: BlockOpts): BlockResult;
  view(schedule: Schedule, logs: Partial<TrainingLog>[], id: string, opts: BlockOpts): BlockView | null;
  list(schedule: Schedule, logs: Partial<TrainingLog>[], opts: BlockOpts): BlockView[];
  weekContext(schedule: Schedule, logs: Partial<TrainingLog>[], opts: BlockOpts & { week?: string }): BlockContext | null;
  measure(schedule: Schedule, logs: Partial<TrainingLog>[], opts: BlockOpts): { blocks: number; activated: number; milestones: number; linked: number; declared: number; interrupted: number; kept: number };
  snapshot(view: BlockView | null): unknown;
  unitText(metric: string, target: number): string;
  describeMeasure(m: BlockMeasure, opts?: Words): string;
  describeMilestone(m: BlockMilestoneState, opts?: Words): { title: string; what: string; when: string; state: string };
  describeGoal(g: BlockGoalState | null, opts?: Words): { title: string; what: string; date: string; state: string } | null;
  describePreview(p: BlockPreview, opts?: Words): { lines: string[]; notes: string[]; where: string };
  describeChange(c: BlockChange, opts?: Words): { source: string; effect: string };
};

/** V1.7.6 — Scénarios multisports: two private variants of a few weeks compared on what the plan gives (time per sport, free days,
    overlaps, milestones that move), the chosen one applied from an explicit Monday through a preview, then undone, the same rules and
    words as the website (src/core/web/block-scenario.js). Drafts in schedule.scenarios; applying writes the V1.7.4 block. */
export type ScenarioSlot = { sport: string; minutes: number | null; note: string } | null;
export type ScenarioSports = Record<string, { minutes: number; sessions: number; unknown: number }>;
export type ScenarioConflict = { week: string; day: number; sport: string; kind: "pause" | "cadence" | "unavailable" | "decision"; occurrence?: string; moved?: string };
export type ScenarioPlan = { sports: ScenarioSports; minutes: number; sessions: number; unknown: number; free: number; weeks: { week: string; minutes: number; sessions: number; unknown: number; free: number; days: ScenarioSlot[] }[]; conflicts: ScenarioConflict[]; exceptions: unknown[]; milestones: Record<string, string | null>; name: string; same: boolean };
export type ScenarioApplied = { at: string; variant: "a" | "b"; name: string; from: string; block: string; created: boolean; undone: { at: string; from: string } | null };
export type ScenarioComparison = {
  version: number; id: string; title: string; base: string | null; baseTitle: string | null; start: string; end: string; count: number; weeks: string[]; open: string;
  availability: { week: string; pause: boolean; days: boolean[] | null }[]; plans: { active: ScenarioPlan; a: ScenarioPlan; b: ScenarioPlan };
  rows: ({ sport: string; delta: number | null } & Record<"active" | "a" | "b", { minutes: number; sessions: number; unknown: number }>)[]; free: { active: number; a: number; b: number; delta: number }; conflicts: { active: number; a: number; b: number }; moved: { a: number; b: number };
  milestones: { id: string; title: string; active: string | null; a: string | null; b: string | null; moved: { a: boolean; b: boolean } }[]; hypotheses: string[]; applied: ScenarioApplied | null;
  /** What was done over the last closed weeks. */ observed: { from: string; to: string; weeks: number; sessions: number; minutes: number; unknown: number };
};
export type ScenarioPreview = { kind: "apply" | "undo"; scenario: string; variant: string | null; name: string | null; from: string; weeks: { week: string; applies: boolean; changed: boolean; state: "closed" | "current" | "upcoming" }[]; occurrences: { id: string; week: string; change: string }[]; exceptions: { week: string; occurrence: string; kind: string; state: "gone" | "kept" | "changed"; overlap: boolean }[]; kept: number; lived: string[] };
export type ScenarioFollowUp = { id: string; title: string; variant: string; name: string; week: string; undone: boolean; lived: boolean; summary: { planned: number; done: number; gaps: number } };
type ScenarioOpts = { today: string; zone?: string | null; pauses?: string[]; at?: string };
type ScenarioResult = { schedule: Schedule; scenario: Schedule; preview: ScenarioPreview };
type ScenarioEdit = { schedule: Schedule; scenario: Schedule };
type ScenarioWords = { label?: (s: string) => string; dayLong?: (k: string) => string };
type Line = { active: string; a: string; b: string; delta: string };
export const BlockScenario = g.TitanBlockScenario as {
  VERSION: number; KEYS: ("a" | "b")[]; LETTER: Record<"a" | "b", string>; HYPOTHESES: string[]; RULES: Record<"draft" | "apply" | "undo", string>;
  list(schedule: Schedule): { id: string; title: string; start: string; count: number; base: string | null; applied: ScenarioApplied | null; names: { a: string; b: string } }[];
  compare(schedule: Schedule, logs: Partial<TrainingLog>[], id: string, opts: ScenarioOpts): ScenarioComparison;
  apply(schedule: Schedule, logs: Partial<TrainingLog>[], id: string, args: { variant: "a" | "b"; from: string }, opts: ScenarioOpts): ScenarioResult;
  undo(schedule: Schedule, logs: Partial<TrainingLog>[], id: string, opts: ScenarioOpts): ScenarioResult;
  MIN_WEEKS: number; MAX_WEEKS: number; MAX_SCENARIOS: number;
  create(schedule: Schedule, input: { id?: string; title: string; count: number; start: string; names?: Partial<Record<"a" | "b", string>> }, opts: ScenarioOpts): ScenarioEdit;
  setDay(schedule: Schedule, id: string, args: { variant: "a" | "b"; week: number | "all"; day: number; value: PlanDay }, opts: ScenarioOpts): ScenarioEdit;
  rename(schedule: Schedule, id: string, args: { variant: "a" | "b"; name: string }, opts: ScenarioOpts): ScenarioEdit;
  copyVariant(schedule: Schedule, id: string, args: { from: "a" | "b"; to: "a" | "b" }, opts: ScenarioOpts): ScenarioEdit;
  placeMilestone(schedule: Schedule, id: string, args: { variant: "a" | "b"; milestone: string; week: number | null }, opts: ScenarioOpts): ScenarioEdit;
  setAvailability(schedule: Schedule, id: string, args: { week: number; days: boolean[] | null; pause?: boolean }, opts: ScenarioOpts): ScenarioEdit;
  fit(schedule: Schedule, id: string, args: { variant: "a" | "b"; week: number | "all" }, opts: ScenarioOpts): ScenarioEdit;
  discard(schedule: Schedule, id: string, opts: ScenarioOpts): ScenarioEdit;
  followUp(schedule: Schedule, logs: Partial<TrainingLog>[], opts: ScenarioOpts & { week?: string }): ScenarioFollowUp | null;
  measure(schedule: Schedule): { scenarios: number; compared: number; applied: number; undone: number; decisions: number; conflictsAvoided: number };
  snapshot(c: ScenarioComparison | null): unknown;
  describeComparison(c: ScenarioComparison, opts?: ScenarioWords): { names: Record<"active" | "a" | "b", string>; sports: (Line & { sport: string; label: string })[]; total: Line; free: Line; conflicts: Record<"active" | "a" | "b", string[]>; milestones: { id: string; title: string; active: string; a: string; b: string }[]; fields: string[]; weeks: { week: string; title: string; availability: string | null; active: string; a: string; b: string }[]; observed: { title: string; lines: string[] }; planned: string; same: string[] };
  describePreview(p: ScenarioPreview, opts?: ScenarioWords): { lines: string[]; notes: string[]; where: string };
  describeFollowUp(f: ScenarioFollowUp | null, opts?: ScenarioWords): { lead: string; planned: string; done: string; result: string } | null;
};

/** V1.7.3 — Bilan et ajustements: one observation of the followed weeks with its source sessions, the actions on the week after
    (keep, move a slot, pause), the preview, the choice with its origin, its undo, and the follow-up at the next bilan, the same rules
    and words as the website (src/core/web/week-review.js). Stored in schedule.reviews and the cadence pauses. */
export type ReviewAction = { kind: "keep" | "pause" } | { kind: "move"; from: number; to: number; scope: "next" | "type" };
export type ReviewSlot = { index: number; sport: string; weeks: number; asPlanned: number; adjusted: number; moved: number; replaced: number; skipped: number; missed: number };
export type ReviewObservation = {
  kind: "short" | "moved" | "missed" | "regular" | "mixed"; week: string; window: number; followed: number; weeks: string[];
  slot: { index: number; sport: string; weeks: number; moved: number; missed: number; days: { day: number; n: number }[]; occurrences: string[] } | null;
  slots: ReviewSlot[]; sources: string[]; total?: number; asPlanned?: number; regular?: number[];
  suggestion: { kind: "keep" } | { kind: "move"; from: number; to: number | null; scope: "next" | "type" };
};
export type ReviewRecord = {
  v: number; week: string; target: string; at: string;
  observation: { kind: ReviewObservation["kind"]; slot: { index: number; sport: string } | null; sources: string[]; suggested: boolean };
  action: { kind: "keep" | "pause"; scope: "next" } | { kind: "move"; from: number; to: number; scope: "next" | "type" };
  applied: { occurrence?: string; prior?: unknown; days?: Record<string, unknown>; wrote?: Record<string, unknown>; from?: string; pause?: string };
  undone: string | null;
};
export type ReviewFollowUp = { week: string; target: string; review: ReviewRecord; undone: boolean; state: string | null; session: string | null; occurrence: string | null; summary: WeekPlanView["summary"]; paused: boolean; actualDay?: number; extraDay?: number };
export type WeekReviewView = {
  version: number; week: string; target: string; observation: ReviewObservation;
  actions: { week: string; target: string; open: boolean; decided: ReviewRecord | null; keep: boolean; move: { from: number[]; to: number[] } | null; pause: boolean; alreadyPaused: boolean };
  followUp: ReviewFollowUp | null; signature: string;
};
export type ReviewPreview = { week: string; target: string; appliesFrom: string; scope: "next" | "type"; action: ReviewRecord["action"]; before: { days: (string | null)[]; paused: boolean }; after: { days: (string | null)[]; paused: boolean }; changes: { index: number; before: string | null; after: string | null }[] ; block?: { id: string | null } };
type ReviewOpts = { week?: string; today: string; zone?: string | null; pauses?: string[]; at?: string };
type Words = { label?: (sport: string) => string; dayLong?: (key: string) => string };
export const WeekReview = g.TitanWeekReview as {
  VERSION: number; WINDOW: number; MIN_WEEKS: number; RULES: Record<"window" | "short" | "shift" | "count" | "choice", string>;
  review(schedule: Schedule, logs: Partial<TrainingLog>[], opts: ReviewOpts): WeekReviewView;
  preview(schedule: Schedule, logs: Partial<TrainingLog>[], opts: ReviewOpts, action: ReviewAction): ReviewPreview;
  apply(schedule: Schedule, logs: Partial<TrainingLog>[], opts: ReviewOpts, action: ReviewAction): { schedule: Schedule; pauses: string[]; review: ReviewRecord };
  undo(schedule: Schedule, pauses: string[], opts: { week: string; today: string; at?: string }): { schedule: Schedule; pauses: string[]; review: ReviewRecord; kept: string[] };
  adjustments(schedule: Schedule, opts: { week?: string; today: string }): ReviewRecord[];
  measure(schedule: Schedule, logs: Partial<TrainingLog>[], opts: ReviewOpts): { confirmed: number; undone: number; found: number };
  snapshot(view: WeekReviewView): unknown;
  measureOf(log: Partial<TrainingLog> | undefined): string;
  describeObservation(o: ReviewObservation, opts?: Words): { title: string; text: string; lines?: string[] };
  describeAction(a: ReviewAction | ReviewRecord["action"], opts?: Words & { sport?: string | null }): string;
  describePreview(p: ReviewPreview, opts?: Words): { lines: string[]; where: string; undo: string };
  describeFollowUp(f: ReviewFollowUp | null, opts?: Words): { decided: string; observed: string; tone: "ok" | "warn" | "muted" } | null;
};

/** V1.7.5 — Analyse avancée par discipline: the three depth views of the website (src/core/web/discipline-analysis.js). */
export type AnalysisDiscipline = "endurance" | "strength" | "climbing";
export type AnalysisSide = { value: number | null; display: string; measured: number; total: number; sessions: string[]; from?: string; missing?: string };
export type AnalysisRow = { id: string; label: string; rule: string; provenance: string; current: AnalysisSide; reference: AnalysisSide | null; direction: "better" | "worse" | "stable" | "neutral"; significant: boolean; change?: number; reason?: "short"; better?: "higher" | "lower"; status: "measured" | "partial" | "absent" };
export type AnalysisGroup = { id: string; discipline: AnalysisDiscipline; sport: string; label: string; sessions: number; criteria: string[]; limits: string[]; anchor?: string; scale?: string; ordered?: boolean; exercise?: string };
export type AnalysisLevel = { grade: string; score: number; done: number; tried: number; attempts: number; successes: number; measured: number; sessions: string[] };
export type AnalysisReference = { kind: "period" } | { kind: "block"; id?: string; title: string; start: string; end: string } | { kind: "session"; id: string } | null;
export type AnalysisView = {
  version: string; discipline: AnalysisDiscipline; label: string; sport: string | null; group: AnalysisGroup | null; groups: number; status: "ok" | "limited" | "insufficient";
  current: { label: string; sessions: string[] };
  reference: { kind: "period" | "block" | "session"; label: string; sessions: string[]; status: "ok" | "empty" | "missing" | "excluded" | "incomparable"; note?: string; id?: string } | null;
  rows: AnalysisRow[]; levels: { current: AnalysisLevel[] | null; reference: AnalysisLevel[] | null } | null;
  series: { id: string; date: string; side: "current" | "reference" | "both"; value: number | null; display: string }[]; seriesMetric?: string;
  limits: string[]; states: Record<string, number>; signature: string;
};
export const DisciplineAnalysis = g.TitanDisciplineAnalysis as {
  VERSION: string; MIN_SESSIONS: number; MIN_SPLITS: number; DISCIPLINES: Record<AnalysisDiscipline, string>; DIRECTION: Record<string, string>;
  sports(logs: Partial<TrainingLog>[], discipline: AnalysisDiscipline): { sport: string; label: string; sessions: number }[];
  groups(logs: Partial<TrainingLog>[], discipline: AnalysisDiscipline, opts?: { sport?: string }): AnalysisGroup[];
  view(logs: Partial<TrainingLog>[], opts: { discipline: AnalysisDiscipline; sport?: string; group?: string; now?: Date; weeks?: number; reference?: AnalysisReference }): AnalysisView | null;
  reading(view: AnalysisView | null): string[];
  /** What this group lacks to be compared, one thing at a time. */
  need(view: AnalysisView | null): { code: "none" | "current" | "reference" | "duration" | "grade"; discipline: AnalysisDiscipline; have: number; want: number } | null;
  dateText(t: number, now?: number): string;
};

/* ---- V1.7.7 GPS: recording engine, route geometry, session rules (js/core/gps-*.js, same files as the website) ---- */
export type GpsFix = { lat: number; lon: number; alt: number | null; altAcc: number | null; acc: number | null; t: number };
export type GpsWhy = { accuracy: number; speed: number; order: number; invalid: number; full: number };
export type GpsTrackState = { segs: GpsFix[][]; rejected: number; every?: number; why?: GpsWhy; cand?: GpsFix[] };
export type GpsStretch = { s: number; e: number | null; why: "pause" | "interrupted" | "finish" };
export type GpsFamily = "walk" | "run" | "bike" | "mtb" | "roll" | "snow" | "water";
export type GpsTimeKind = "moving" | "stopped" | "paused" | "interrupted" | "missing";
export type GpsSplit = { index: number; distanceM: number; movingS: number };
export type GpsAnalysis = {
  rules: string; family: GpsFamily; autoPause: boolean;
  params: { stopDelayS: number; stopSpeedMs: number; stopRadiusM: number; gapS: number; maxAccuracyM: number; maxSpeedMs: number };
  ms: Record<GpsTimeKind | "elapsed", number>;
  elapsedS: number; movingS: number; stoppedS: number; pausedS: number; interruptedS: number; missingS: number; recordingS: number; effortS: number;
  distanceM: number; distanceKm: number; gapDistanceM: number; avgMovingKmh: number | null; avgOverallKmh: number | null;
  ascentM: number | null; descentM: number | null;
  altitude: { source: "gnss"; method: string; coverage: number; reliable: boolean; gain: number | null; loss: number | null; min: number | null; max: number | null };
  stops: { at: number; seconds: number; distanceM: number }[]; gaps: { at: number; seconds: number; straightM: number; distanceM: number }[];
  splits: GpsSplit[]; timeline: { from: number; to: number; kind: GpsTimeKind }[];
  points: number; rejected: number; why: GpsWhy; accuracyM: number | null; start: number | null; end: number | null; firstFixAt: number | null; lastFixAt: number | null; thinnedEveryMs: number | null;
};
export type GpsDigest = { v: 1; rules: string; family: GpsFamily; autoPause: boolean; elapsedS: number; movingS: number; stoppedS: number; pausedS: number; missingS: number; distanceM: number; gapDistanceM: number; ascentM: number | null; descentM: number | null; altitude: "gnss" | "unreliable"; points: number; rejected: number };
export type GpsLive = { t: number; lat?: number; lon?: number; acc?: number | null; spd?: number | null; hdg?: number | null; alt?: number | null };
export type GpsSignal = { state: "searching" | "lost" | "weak" | "fair" | "good"; label: string; accuracyM: number | null };
export const GpsEngine = g.TitanGpsEngine as {
  RULES_VERSION: string; GPS_SPORTS: string[]; MAX_ACCURACY_M: number; GAP_S: number; DWELL_M: number; MAX_POINTS: number;
  FAMILIES: Record<GpsFamily, { label: string; stopDelayS: number; stopSpeedMs: number; stopRadiusM: number; maxSpeedMs: number; minSpeedMs: number; offRouteM: number }>;
  haversine(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number;
  isGpsSport(sport: string): boolean; familyOf(sport: string): GpsFamily; validFix(f: GpsFix): boolean;
  ingest(track: GpsTrackState, fix: GpsFix, opts?: { sport?: string; family?: GpsFamily; newSegment?: boolean; maxPoints?: number }): GpsTrackState;
  analyse(rec: { sport: string; startedAt?: number | null; endedAt?: number | null; segs: GpsFix[][]; stretches?: GpsStretch[]; rejected?: number; why?: GpsWhy; every?: number }, opts?: { now?: number; autoPause?: boolean }): GpsAnalysis;
  currentSpeed(segs: GpsFix[][], now: number, live?: GpsLive | null): number | null;
  signal(live: GpsLive | null | undefined, now: number): GpsSignal;
  digest(a: GpsAnalysis): GpsDigest; explain(a: GpsAnalysis): string[]; clock(seconds: number): string;
};

export type NavPoint = { lat: number; lon: number; ele?: number | null; t?: number };
export type NavRoute = { v: 1; name: string; sport: string | null; origin: "imported" | "recorded" | "planned" | "backtrack"; segs: NavPoint[][]; distanceM: number; ascentM: number | null; descentM: number | null; points: number };
export type NavEncoded = { v: 1; t0: number; segs: (number | null)[][][] };
export type NavCourse = { pts: { lat: number; lon: number; ele: number | null; cum: number; seg: number }[]; totalM: number; start: NavPoint | null; end: NavPoint | null };
export type NavFollow = { edge: number; alongM: number; offM: number | null; marginM?: number; joined: boolean; off: boolean; offSince: number | null; offCount: number; remainingM?: number; progress?: number; done: boolean; bearingNext?: number };
export type NavEta = { seconds: number; lowS: number; highS: number; speedMs: number; basis: string; note: string };
export type NavEffort = { id: string; date?: string; movingS: number; elapsedS?: number; missingS?: number; distanceM: number; direction?: "same" | "reverse" | "unknown" | null };
export const GpsNav = g.TitanGpsNav as {
  MAX_ROUTE_POINTS: number; SAME: { corridorM: number; stepM: number; coverage: number; length: number; text: string };
  bearing(a: NavPoint, b: NavPoint): number; cardinal(deg: number): string; simplify<T extends NavPoint>(points: T[], tolM: number): T[]; lengthOf(points: NavPoint[]): number;
  makeRoute(segs: NavPoint[][], meta?: { name?: string; sport?: string | null; origin?: NavRoute["origin"] }): NavRoute | null;
  importGpx(text: string, gpx: unknown, meta?: { name?: string; sport?: string | null }): { ok: false; error: string } | { ok: true; route: NavRoute; facts: { points: number; ignoredPoints: number; segments: number; kind: string; hasTime: boolean; hasAltitude: boolean; cut: number } };
  fit(route: NavRoute, max?: number): NavRoute; encode(route: NavRoute, t0?: number): NavEncoded; decode(doc: NavEncoded, meta?: { name?: string; sport?: string | null; origin?: NavRoute["origin"] }): NavRoute | null;
  fromFixes(segs: GpsFix[][], meta?: { name?: string; sport?: string | null }): NavRoute | null;
  toGpx(segs: (NavPoint | GpsFix)[][], name: string, opts?: { time?: boolean; ele?: boolean }): string;
  course(route: NavRoute): NavCourse; startFollow(): NavFollow; follow(c: NavCourse, state: NavFollow | null, fix: { lat: number; lon: number; acc?: number | null; t: number }, opts?: { sport?: string; family?: GpsFamily }): NavFollow;
  backtrack(segs: GpsFix[][], opts?: { sport?: string; toleranceM?: number }): { route: NavRoute; start: { lat: number; lon: number } | null; holes: number; holesStraightM: number } | null;
  straight(from: NavPoint, to: NavPoint): { distanceM: number; bearing: number; cardinal: string };
  eta(distanceM: number, a: Pick<GpsAnalysis, "movingS" | "distanceM"> & { splits?: GpsSplit[] }): NavEta | null;
  sameRoute(a: NavRoute | null, b: NavRoute | null): { match: boolean; direction: "same" | "reverse" | "unknown" | null; coverageAB?: number; coverageBA?: number; lengthGap?: number; reason: string };
  compareEfforts(routeDistanceM: number, efforts: NavEffort[]): { comparable: (NavEffort & { speedKmh: number })[]; excluded: (NavEffort & { reason: string })[]; best: (NavEffort & { speedKmh: number }) | null; criteria: string; note: string };
  profile(route: NavRoute, n?: number): { km: number; ele: number }[];
  nearRoute<T extends { lat: number; lon: number }>(pois: T[], route: NavRoute, maxM: number): (T & { offM: number; alongM: number })[];
};

export type GpsFieldKey = "moving" | "elapsed" | "stopped" | "distance" | "speed" | "avgMoving" | "avgOverall" | "ascent" | "altitude" | "remaining" | "clock";
export type GpsCell = { key: string; label: string; short: string; value: string; unit: string; note?: string };
export type GpsGoal = { kind: "distance"; km: number } | { kind: "time"; minutes: number } | { kind: "return"; at: number };
export type GpsGoalView = { kind: GpsGoal["kind"]; title: string; ratio: number | null; reached: boolean; line: string; estimate: string | null; note: string | null; status?: "ok" | "tight" | "late" | "unknown"; marginS?: number };
export type GpsStep = { kind: "warmup" | "work" | "recover" | "cooldown" | "free"; by: "time" | "distance" | "manual"; value: number; label: string };
export type GpsLap = { index: number; kind: GpsStep["kind"]; label: string; seconds: number; metres: number; manual: boolean };
export type GpsCursor = { index: number; fromS: number; fromM: number; laps: GpsLap[] };
export type GpsPlanView = { finished: boolean; step: GpsStep | null; next: GpsStep | null; remaining: { value: string; unit: string; manual?: boolean } | null; ratio: number | null; position: string };
export type GpsStepInput = { by: "time" | "distance" | "manual"; value?: number };
export type GpsExpedition = { world: string; title: string; line: string; opened: { ordinal: number; kind: string; text: string }[]; next: string; note: string };
export const GpsSession = g.TitanGpsSession as {
  FIELDS: Record<GpsFieldKey, { label: string; short: string; kind: string }>; STEP_KINDS: Record<GpsStep["kind"], string>; WORLD_NAMES: Record<string, string>;
  layout(sport: string, chosen?: string[] | null): { pace: boolean; main: GpsFieldKey[]; more: GpsFieldKey[]; options: GpsFieldKey[] };
  cell(key: GpsFieldKey, a: GpsAnalysis, live: { speedMs?: number | null; altitudeM?: number | null; remainingM?: number | null; now?: number } | null, pace: boolean): GpsCell;
  chrono(seconds: number): string; km(m: number): string; speedText(ms: number | null, pace: boolean): { value: string; unit: string }; span(seconds: number): string; hhmm(t: number): string;
  goalOf(g: unknown): GpsGoal | null;
  goalProgress(goal: GpsGoal | null, a: GpsAnalysis, ctx: { now?: number; eta?: (distanceM: number) => NavEta | null; backM?: number | null }): GpsGoalView | null;
  plannedGoal(weekView: unknown, sport: string): { goal: GpsGoal; occurrence: string; label: string } | null;
  stepOf(s: unknown): GpsStep | null; buildPlan(f: { warmup?: GpsStepInput | null; reps?: number; work?: GpsStepInput | null; recover?: GpsStepInput | null; cooldown?: GpsStepInput | null }): GpsStep[];
  planOf(steps: unknown): GpsStep[]; startPlan(): GpsCursor;
  runPlan(steps: GpsStep[], cursor: GpsCursor | null, a: Pick<GpsAnalysis, "recordingS" | "distanceM">): GpsPlanView & { cursor: GpsCursor; changed: boolean };
  skipStep(steps: GpsStep[], cursor: GpsCursor | null, a: Pick<GpsAnalysis, "recordingS" | "distanceM">): GpsCursor;
  planSummary(steps: GpsStep[], cursor: GpsCursor | null): { total: number; done: number; complete: boolean; laps: (GpsLap & { text: string })[]; missed: string[] };
  describeStep(s: GpsStep): string;
  expedition(world: string, before: unknown, after: unknown): GpsExpedition | null;
};

/** L5 — the map of a world, its mission and the quests of the week: the same drawing and the same words as the website (src/core/web/aventure-carte.js). */
export type MissionPhrase = "depart" | "jours" | "joursNote" | "reste" | "resteNote" | "effort" | "reunie";
export type Mission =
  | { etat: "ferme" } | { etat: "choix" } | { etat: "fini" }
  | { etat: "preparation"; chapitre: number; titre: string }
  | { etat: "pret" | "depart" | "encours"; chapitre: number; titre: string; gardien: boolean; phrase: MissionPhrase; valeurs: { b: number; n?: number }; segments: { fait: number; total: number } | null; barre: { valeur: number; max: number } | null };
export type QuestLine = { genre: string; periode: "semaine" | "mois"; unite: string; valeur: number; max: number; etat: "ouverte" | "prete" | "gagnee"; recompense: boolean; sport?: string; focus: string[] };
type FoundPlace = { id: string; name: string; world: string };
export const Carte = g.TitanCarte as {
  LARGEUR: number; HAUTEUR: number; BALISES: readonly [number, number][]; CHEMINS: readonly string[]; PROCHAIN: [number, number]; LIEUX: readonly [number, number][];
  allumees(p: { chapter: number } | null | undefined): number;
  balises(p: { chapter: number } | null | undefined): ("allumee" | "ici" | "suite")[];
  mission(of: { monde: World; p: unknown; acces?: string; lancee?: boolean }): Mission;
  /** How long to wait before the next try, after this many failed starts in a row. */
  attente(failures: number): number;
  lieux<P extends FoundPlace>(model: { earned: P[]; next: P | null } | null, world: string): { trouves: P[]; prochain: P | null };
  quetes(of: { semaine?: unknown; mois?: unknown; libre?: unknown }): QuestLine[];
  ouvertes(lines: QuestLine[]): number;
  accorder(text: unknown, language?: string): string;
};

/** N2 — the structured session, the templates, the library of exercises and its drawings: the same rules as the website. */
export const Structure = g.TitanStructure as StructureApi;
export const Modeles = g.TitanModeles as ModelesApi;
export const Exercices = g.TitanExercices as ExercicesApi;
export const Schemas = g.TitanSchemas as SchemasApi;
