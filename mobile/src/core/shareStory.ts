/* Story cards (« Partager », before V2): the website's rules and layout (src/core/web/share-story.js, an unchanged copy) with their
   types, and the inputs the app builds from what its own screens already show. Nothing here writes: a card is a picture of known
   values, and the route is loaded separately (lib/storyRoute.ts) as a shape without coordinates. */
import { Format, Sports, Training, type RecordEntry } from ".";
import { getLocale, getLocaleTag, t } from "../i18n";
import type { MessageKey } from "../i18n/messages";
import { kmOf, markDistance, recordLabel } from "../lib/recordBook";
import { nomSeance } from "../lib/structure";
import type { StoryRoute } from "../lib/storyRoute";
import { beatenRecord, METRIC_FR, metricName, recordText, sessionMetrics, type Measured, type MetricId } from "./moment";
import { metricLabel, metricOptionLabel } from "./sportMetrics";
import { Program } from "./program";
import type { TrainingLog } from "./types";

/* eslint-disable-next-line @typescript-eslint/no-require-imports */
require("./web/sport-contracts.js");
/* eslint-disable-next-line @typescript-eslint/no-require-imports */
require("./web/share-story.js");

export type StoryStyle = "champ" | "feuille" | "carnet";
export type StoryOptions = { style: StoryStyle; name: boolean; date: boolean; route: boolean; start: boolean; week: boolean };
export type StoryOption = "route" | "start" | "week" | "date" | "name";
/** `metrics`: the measures of the part shown, when something is hidden; `whole`: the same route when the athlete shows its start. */
export type RouteShapeInput = { segs: number[][][]; metrics?: [string, string][]; whole?: { segs: number[][][]; metrics?: [string, string][] } };
export type WeekInput = { rows: { label: string; family: string; cells: (number | { level: number } | null)[] }[]; mark: number; markRow: number };

export type SessionStoryInput = {
  sport: string;
  sportId?: string;
  metrics: [string, string][];
  extras?: { fields: unknown[]; values: Record<string, unknown> } | null;
  /** `kind`: what the record measures (a hidden start keeps its distance and its time out of the card); `clock`: a time and the one it beat, in minutes. */
  record?: { label: string; value: string; previous?: string | null; kind?: string; clock?: number[] } | null;
  week?: WeekInput | null;
  route?: RouteShapeInput | null;
  /** What `metrics` was written from: the part of a route that is shown is written the same way (`withRoute`). */
  measured?: Measured;
  /** The session's client_event_id: the preview loads its route from it (never drawn, never sent anywhere else). */
  routeEventId?: string | null;
  date?: string | null;
  name?: string | null;
  historical?: boolean;
};

export type AchievementStoryInput = {
  type: "record" | "milestone";
  title: string;
  value?: string | null;
  label?: string | null;
  sport?: string | null;
  sportId?: string | null;
  /** The previous value of a record (null: a first mark). */
  previous?: string | null;
  /** A time and the one it beat, in minutes: the large figure of « Champ ». */
  clock?: [number, number | null];
  progress?: string | null;
  date?: string | null;
  name?: string | null;
};

export type StoryRequest = { kind: "session"; input: SessionStoryInput } | { kind: "achievement"; input: AchievementStoryInput };

export type StoryCardModel = {
  kind: "session" | "achievement";
  tone: "lime" | "amber" | "cyan";
  title: string;
  sportId: string | null;
  hero: { value: string; label: string; number: string; unit: string } | null;
  facts: [string, string][];
  record: { label: string; value: string; previous: string | null; clock?: string[] } | null;
  /** The time of a record and the one it beat, « 27:10 ». */
  clock?: string[];
  progress: string | null;
  route: unknown;
  week: unknown;
  date: string | null;
  name: string | null;
  url: string;
  /** The input's own date (ISO), kept so the card can write it in the app language. Never drawn as such. */
  sourceDate?: string | null;
};

/** One drawing operation of the shared layout, on the 1080 × 1920 grid. */
export type StoryOp =
  | { t: "fill"; color: string }
  | { t: "rect"; x: number; y: number; w: number; h: number; color: string; cut?: number; radius?: number; opacity?: number; stroke?: string; strokeWidth?: number }
  | { t: "line"; x1: number; y1: number; x2: number; y2: number; color: string; width: number }
  | { t: "text"; x: number; y: number; w: number; lh: number; text: string; font: "display" | "figure" | "figureBold" | "text" | "semi" | "bold"; size: number; color: string; align: "left" | "right" | "center"; tracking: number }
  | { t: "route"; segs: number[][][]; color: string; width: number }
  | { t: "mark"; x: number; y: number; size: number; bg: string; fg: string }
  | { t: "icon"; name: string; x: number; y: number; size: number; color: string }
  | { t: "relief"; x: number; y: number; w: number; h: number; color: string; opacity: number; clip?: { x: number; y: number; w: number; h: number } };

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const g = globalThis as any;

export const ShareStory = g.TitanShareStory as {
  SIZE: { width: number; height: number };
  SAFE: { top: number; bottom: number; side: number };
  SITE: string;
  STYLES: StoryStyle[];
  STYLE_LABELS: Record<StoryStyle, string>;
  DEFAULTS: StoryOptions;
  OPTION_LABELS: Record<StoryOption, string>;
  OPTION_HINTS: Partial<Record<StoryOption | "startOff", string>>;
  /** The name of an option's sentence as it is set now, or null. */
  hintOf(id: StoryOption, choices: Partial<StoryOptions>): StoryOption | "startOff" | null;
  EVENTS: { preview: string; exported: string; failed: string; sheet: string };
  LIMITS: Record<string, number>;
  clip(text: unknown, max: number): string;
  options(raw: unknown): StoryOptions;
  session(input: SessionStoryInput, options?: Partial<StoryOptions>): StoryCardModel;
  achievement(input: AchievementStoryInput, options?: Partial<StoryOptions>): StoryCardModel;
  availableOptions(input: SessionStoryInput | AchievementStoryInput, style?: StoryStyle, choices?: Partial<StoryOptions>): StoryOption[];
  fileName(kind: "session" | "achievement"): string;
  layout(model: StoryCardModel, style: StoryStyle): { width: number; height: number; style: StoryStyle; ops: StoryOp[] };
  /** Estimated width of a text on the 1080 × 1920 grid (the layout's own measure). */
  measure(text: string, font: string, size: number, tracking?: number): number;
};

const SportContracts = g.TitanSportContracts as { entryFields(sport: string, fields: unknown[], o: { values: Record<string, unknown> }): unknown[] } | undefined;

export const buildStory = (req: StoryRequest, options?: Partial<StoryOptions>): StoryCardModel => ({
  ...(req.kind === "session" ? ShareStory.session(req.input, options) : ShareStory.achievement(req.input, options)),
  sourceDate: req.input.date ?? null,
});

/* ---------------------------------------------------------------- the card in the app language
   The shared rules and layout name things in French and some of their choices compare those names (« Nouveau record »,
   « Distance »): the model stays French, and only the text the layout draws is put in the app language afterwards. */
// i18n-dynamic: "session.story."
export const storyStyleLabel = (style: StoryStyle): string => (getLocale() === "fr" ? ShareStory.STYLE_LABELS[style] : t(`session.story.style.${style}` as MessageKey));
export const storyOptionLabel = (option: StoryOption): string => (getLocale() === "fr" ? ShareStory.OPTION_LABELS[option] : t(`session.story.option.${option}` as MessageKey));
export const storyOptionHint = (option: StoryOption, choices: Partial<StoryOptions>): string | undefined => {
  const hint = ShareStory.hintOf(option, choices);
  return !hint ? undefined : getLocale() === "fr" ? ShareStory.OPTION_HINTS[hint] : t(`session.story.hint.${hint}` as MessageKey);
};

const STORY_WORDS: Record<string, MessageKey> = {
  "Ma semaine": "session.story.week",
  "Nouveau record": "session.story.newRecord",
  "Séance": "session.story.session",
  "Record personnel": "session.story.personalRecord",
  "Jalon atteint": "session.story.milestoneReached",
  "Jalon": "session.story.milestone",
  "Premier repère": "session.story.firstMark",
  "Record": "session.story.record",
  "Atteint": "session.story.reached",
  "Mesure": "session.story.measure",
  "Feuille de record": "session.story.recordSheet",
  "Feuille de séance": "session.story.sessionSheet",
  "Score": "session.story.score",
  "Sets": "session.story.sets",
  "Jeux": "session.story.games",
  "Points": "session.story.points",
  "Victoires – défaites": "session.story.winsLosses",
  "Tous tes sports. Une seule progression.": "session.story.tagline",
};

/** One line the shared layout draws, in the app language: known words and sentence shapes, the discipline's own field names and
    options, the date. Anything else (a sport's name, a measured value, a record's own name) is drawn as given. */
function storyText(text: string, model: StoryCardModel, fields: Map<string, string>): string {
  if (text === model.name) return text; // typed by the athlete: never read as one of the sentences below
  if (STORY_WORDS[text]) return t(STORY_WORDS[text]);
  const metric = (Object.keys(METRIC_FR) as MetricId[]).find((id) => METRIC_FR[id] === text);
  if (metric) return metricName(metric);
  if (fields.has(text)) return fields.get(text)!;
  if (model.date && text === model.date && model.sourceDate) {
    const d = new Date(model.sourceDate);
    if (!Number.isNaN(d.getTime())) {
      const s = d.toLocaleDateString(getLocaleTag(), { weekday: "long", day: "numeric", month: "long", year: "numeric" });
      return s.charAt(0).toUpperCase() + s.slice(1);
    }
  }
  // French writes the name of a record in lower case inside a line; English and German take it as it is named.
  const named = (inline: string) => (inline.toLowerCase() === model.record?.label.toLowerCase() ? model.record.label : inline);
  let m = /^Record, (.+?) : (.+) \(avant (.+)\)$/.exec(text);
  if (m) return t("session.story.recordLineBefore", { label: named(m[1]!), value: m[2]!, previous: m[3]! });
  m = /^Record, (.+?) : (.+)$/.exec(text);
  if (m) return t("session.story.recordLine", { label: named(m[1]!), value: m[2]! });
  m = /^Record personnel, (.+)$/.exec(text);
  if (m) return t("session.story.personalRecordSport", { sport: m[1]! });
  m = /^Record sur (.+)$/.exec(text);
  if (m) return t("session.story.recordOver", { distance: m[1]! });
  m = /^(.+) avant$/.exec(text);
  if (m) return t("session.story.valueEarlier", { value: m[1]! });
  m = /^Record, (.+)$/.exec(text);
  if (m) return t("session.story.recordLabel", { label: named(m[1]!) });
  m = /^(.+), avant (.+)$/.exec(text);
  if (m) return t("session.story.valueBefore", { value: m[1]!, previous: m[2]! });
  m = /^avant : (.+)$/.exec(text);
  if (m) return t("session.story.beforeColon", { value: m[1]! });
  m = /^avant (.+)$/.exec(text);
  if (m) return t("session.story.before", { value: m[1]! });
  const parts = text.split(", ");
  if (parts.length > 1 && STORY_WORDS[parts[0]!]) return [t(STORY_WORDS[parts[0]!]), ...parts.slice(1)].join(", ");
  return text;
}

/** The layout of the card (ShareStory.layout), its text in the app language. In French it is the website's layout as is. */
export function storyLayout(model: StoryCardModel, style: StoryStyle): ReturnType<typeof ShareStory.layout> {
  if (getLocale() === "fr") return ShareStory.layout(model, style);
  const week = model.week as { letters?: string[] } | null;
  const letters = t("session.story.dayLetters").split(",");
  const local = week && Array.isArray(week.letters) && letters.length === 7 ? { ...model, week: { ...week, letters } } : model;
  const plan = ShareStory.layout(local, style);
  const fields = new Map<string, string>();
  const conf = model.sportId ? (Sports.conf(model.sportId) as { extraFields?: { id: string; label: string; unit?: string; options?: unknown[] }[] } | null) : null;
  for (const f of conf?.extraFields ?? []) {
    if (f.label) fields.set(f.label, metricLabel(f as Parameters<typeof metricLabel>[0]));
    for (const o of f.options ?? []) {
      const value = o && typeof o === "object" ? (o as { value?: string }).value : (o as string);
      const label = o && typeof o === "object" ? (o as { label?: string }).label : (o as string);
      if (typeof value === "string" && typeof label === "string" && !fields.has(label)) fields.set(label, metricOptionLabel(value));
    }
  }
  return { ...plan, ops: plan.ops.map((op) => (op.t === "text" ? refit({ ...op, text: storyText(op.text, model, fields) }, op.text) : op)) };
}

/** C2-P2-5 (E3): the layout fitted each line to its French text. A translated line that is wider than its box is drawn smaller (down
    to 60 % of the fitted size, as the layout itself allows) instead of being cut by « … » on the card. */
function refit<T extends Extract<StoryOp, { t: "text" }>>(op: T, french: string): T {
  if (op.text === french) return op;
  const tracking = op.tracking || 0;
  if (ShareStory.measure(op.text, op.font, op.size, tracking) <= op.w) return op;
  const floor = Math.max(18, Math.floor(op.size * 0.6));
  let size = op.size;
  while (size > floor && ShareStory.measure(op.text, op.font, size, tracking) > op.w) size -= 2;
  return { ...op, size };
}

/** The week of a session as « le programme » draws it, its day and its sport's line marked. */
export function storyWeek(log: TrainingLog, logs: TrainingLog[]): WeekInput | null {
  try {
    const pool = logs.filter((l) => !l.archived_at && (l.syncStatus === "confirmed" || !l.syncStatus));
    if (!pool.some((l) => l.id === log.id)) pool.push(log);
    const grid = Program.week(pool, { start: Training.at(log), maxRows: 3 });
    const d = Training.at(log);
    return { rows: grid.rows.map((r) => ({ label: r.label, family: r.family, cells: r.cells })), mark: (d.getDay() + 6) % 7, markRow: grid.rows.findIndex((r) => r.sport === log.sport) };
  } catch {
    return null;
  }
}

/** The name of a record: the shared rules' own French one; the measure of a sport (F6) is named in the app language. */
const recordName = (r: RecordEntry) => (r.kind === "mesure" ? recordLabel(r) : r.label);
/** The figure of a record as the result screen writes it, under the same names. */
const recordHero = (r: RecordEntry): [string, string] => {
  const named = ({ distance: "Distance", duration: "Durée", elevation: "Dénivelé", climbing: t("entry.result.grade") } as Partial<Record<RecordEntry["kind"], string>>)[r.kind];
  return r.kind === "time" ? [markDistance(kmOf(r.id), r.sport), Format.clock(Number(r.value))] : [named ?? recordName(r), recordText(r)];
};

/** Only what the measures of a route's session read: neither its note, nor its body signals. */
const measuredOf = (log: TrainingLog): Measured => {
  const elevation = Number(log.details?.elevation || (log.details?.gpxStats as { ascent?: number } | undefined)?.ascent);
  return { sport: log.sport, unit: log.unit, val: log.val, details: elevation > 0 ? { elevation } : {} } as Measured;
};

/** The route a card receives (lib/storyRoute.ts), with the measures of the part it shows. */
export function withRoute(input: SessionStoryInput, route: StoryRoute): SessionStoryInput {
  const view = (v: { segs: number[][][]; part: StoryRoute["part"] }) => ({ segs: v.segs, ...(v.part ? { metrics: input.measured ? sessionMetrics(input.measured, { french: true, part: v.part }) : [] } : {}) });
  return { ...input, route: { ...view(route), ...(route.whole ? { whole: view(route.whole) } : {}) } };
}

/** A session as its result screen or its journal sheet shows it: its measures, the discipline's own fields, a record it set,
    its week. No reward: the card is about the sport. */
export function sessionStory(log: TrainingLog, { logs, name }: { logs: TrainingLog[]; name?: string | null }): SessionStoryInput {
  const confirmed = log.syncStatus === "confirmed" || !log.syncStatus;
  const record = confirmed && !log.archived_at ? beatenRecord(logs, log) : null;
  const values = (log.details?.extras || null) as Record<string, unknown> | null;
  const catalog = ((Sports.conf(log.sport) as { extraFields?: unknown[] } | null)?.extraFields || []) as unknown[];
  return {
    sport: nomSeance(log),
    sportId: log.sport,
    metrics: sessionMetrics(log, { french: true }),
    measured: measuredOf(log),
    extras: values && typeof values === "object" ? { fields: SportContracts?.entryFields ? SportContracts.entryFields(log.sport, catalog, { values }) : catalog, values } : null,
    record: record ? { label: recordName(record), value: recordText(record), previous: recordText(record, record.previous!.value), kind: record.kind, ...(record.kind === "time" ? { clock: [Number(record.value), Number(record.previous!.value)] } : {}) } : null,
    week: storyWeek(log, logs),
    routeEventId: log.client_event_id || (log.details?.client_event_id as string | undefined) || null,
    date: log.date,
    name: name ?? null,
    historical: Boolean(log.details?.historical),
  };
}

/** A record of the Records screen: its value, and the step before it in its own history when there is one. */
export function recordStory(r: RecordEntry, { previous, name }: { previous?: number | string | null; name?: string | null } = {}): AchievementStoryInput {
  const text = (v: number | string) => (typeof v === "number" ? Format.recordValue(r.unit, v) : String(v));
  return {
    type: "record",
    title: recordName(r),
    value: text(r.value),
    label: null,
    sport: Sports.label(r.sport),
    sportId: r.sport,
    previous: previous === undefined || previous === null ? null : text(previous),
    ...(r.kind === "time" ? { clock: [Number(r.value), typeof previous === "number" ? previous : null] as [number, number | null] } : {}),
    date: r.log.date,
    name: name ?? null,
  };
}
