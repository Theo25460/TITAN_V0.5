/* The words of a challenge, as on the website (js/app/communaute-defis.js): « Toi 34 km, Inès 29 km », « jusqu’à dimanche », « un tiers du
   chemin ». Nothing is computed here but sums and dates: the progress comes from the server. */
import { Format, Sports } from "../../core";
import type { Challenge, Friend } from "../../data/api";
import { formatDate, t } from "../../i18n";

const DAY = 86400000;
export type Metric = Challenge["metric"];
export type Member = Challenge["members"][number];
export const METRICS: readonly Metric[] = ["effort_minutes", "active_days", "sessions", "distance_km"];
/** The sports of a distance to reach: those whose distance the server counts. */
export const DISTANCE_SPORTS = ["running", "cycling", "walking", "hiking", "trail", "swimming"] as const;

/** A challenge to win together is known by the first word of its name, in the three languages of the app. */
const TOGETHER = /^(Ensemble|Together|Gemeinsam)(?!\p{L})/u;
export const isTogether = (c: { title: string }) => TOGETHER.test(c.title || "");
export const togetherName = (c: { title: string }) => {
  const rest = c.title.replace(/^(?:Ensemble|Together|Gemeinsam)[, :]*/u, "");
  return rest ? rest.charAt(0).toUpperCase() + rest.slice(1) : c.title;
};

export function amount(metric: string | undefined, n: unknown): string {
  const v = Math.max(0, Number(n) || 0);
  if (metric === "effort_minutes") return v < 1 ? "0 min" : Format.duration(v);
  if (metric === "distance_km") return `${Format.number(v, v % 1 && v < 100 ? 1 : 0)}\u00a0km`;
  return metric === "sessions" ? t("common.sessions", { count: Math.floor(v) }) : t("common.days", { count: Math.floor(v) });
}
export const days = (iso: string) => Math.max(0, Math.ceil((new Date(iso).getTime() - Date.now()) / DAY));
/** « 5 jours », « Dernier jour ». */
export const left = (n: number) => (n <= 1 ? t("community.challenge.lastDay") : t("common.days", { count: n }));
/** « jusqu’à dimanche », then a date when it is more than a week away. */
export function until(iso: string): string {
  const d = new Date(iso);
  return d.getTime() - Date.now() < 7 * DAY
    ? t("community.challenge.untilDay", { day: formatDate(d, { weekday: "long" }) })
    : t("community.challenge.untilDate", { date: formatDate(d, { day: "numeric", month: "long" }) });
}
export const longDay = (iso: string | null | undefined) => {
  const d = new Date(/^\d{4}-\d\d-\d\d$/.test(iso ?? "") ? `${iso}T12:00:00` : (iso ?? ""));
  return Number.isNaN(d.getTime()) ? "" : formatDate(d, { day: "numeric", month: "long" });
};
export const firstName = (name: string) => (name || "").trim().split(/\s+/)[0] || name;
export const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

export const joined = (c: Challenge) => c.members.filter((m) => m.status === "joined");
export const me = (c: Challenge, owner: string) => c.members.find((m) => m.id && m.id === owner) ?? null;
export const others = (c: Challenge, owner: string) => joined(c).filter((m) => m.id && m.id !== owner);
export const total = (c: Challenge) => joined(c).reduce((s, m) => s + (Number(m.progress) || 0), 0);
/** Someone I do not know counts for the server, and I do not see their part: the sum is then a minimum. */
export const partial = (c: Challenge) => joined(c).some((m) => m.progress === null || m.progress === undefined);
export const nameOf = (m: { id: string | null; name: string }, owner: string) => (m.id && m.id === owner ? t("community.common.you") : m.id ? m.name : t("community.challenge.someone"));
export const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
export const portraitOf = (id: string | null | undefined, friends: readonly Friend[]) => friends.find((f) => f.id === id)?.avatar;
export const goalOf = (c: { metric: string; target: number; sport: string | null }) =>
  t("community.challenge.goal", { value: c.sport ? t("community.new.ofSport", { value: amount(c.metric, c.target), sport: Sports.label(c.sport).toLowerCase() }) : amount(c.metric, c.target) });

const STEPS = [0.001, 0.15, 0.29, 0.42, 0.58, 0.71, 0.85, 1];
// i18n-dynamic: "community.part."
/** « un tiers du chemin »: how far, without a third figure. */
export const part = (value: number, goal: number) => t(`community.part.${STEPS.filter((x) => (goal > 0 ? value / goal : 0) >= x).length as 0}`);
