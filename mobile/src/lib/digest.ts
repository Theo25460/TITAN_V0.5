/* « Depuis ta dernière visite », in the language of the phone (F38). Which lines, in which order and where each one leads stay decided by the
   website's module (core/web/social-digest.js); only the sentences are written here, because that module knows French alone. In French they are
   the module's to the letter: __tests__/f38Digest.test.ts compares them. */
import { Cordee, type CordeeRouteId, type DigestLine, type SocialDigest, SocialDigestWords } from "../core/cordee";
import { formatDate, getLocale, t } from "../i18n";
import type { MessageKey } from "../i18n/messages";

type Meeting = { reason: string; slot: string; title?: string; clubName?: string; startsAt: string };
type Data = SocialDigest & { agenda?: Meeting[] };
const int = (v: unknown) => (Number.isFinite(Number(v)) ? Math.max(0, Math.floor(Number(v))) : 0);
const clean = (v: unknown) => String(v ?? "").replace(/[\u0000-\u001f<>]/g, "").replace(/\s+/g, " ").trim(); // eslint-disable-line no-control-regex
const nameOf = (r: CordeeRouteId) => Cordee.ROUTES[r].name;
/** « Léa », « Léa et Tom », « Léa, Tom et 2 autres amis ». */
function names(list: readonly string[], max = 2): string {
  const l = list.filter((x) => typeof x === "string" && x.trim());
  if (l.length < 2) return l[0] ?? "";
  if (l.length <= max) return l.join(` ${t("community.digest.and")} `);
  return t("community.digest.others", { names: l.slice(0, max).join(", "), count: l.length - max });
}
const PARIS = { timeZone: "Europe/Paris" } as const;
const when = (iso: string) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const at = d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", hour12: false, ...PARIS });
  const time = getLocale() === "fr" ? at.replace(/^0?(\d+)\D(\d+)$/, "$1\u00a0h\u00a0$2") : at;
  return t("community.digest.when", { day: formatDate(d, { weekday: "long", day: "numeric", month: "long", ...PARIS }), time });
};
// i18n-dynamic: "community.digest.meeting."
// i18n-dynamic: "community.digest.pace."
const meeting = (x: Meeting) => t(`community.digest.meeting.${x.reason}` as MessageKey, { name: t("community.digest.meetingName", { title: clean(x.title), club: clean(x.clubName) || t("community.digest.yourClub") }), when: when(x.startsAt) });

function sentence(id: string, d: Data, now: number): string | undefined {
  for (const c of d.cordees ?? []) {
    if (id === `summit-${c.id}`) return t("community.digest.summit", { route: nameOf(c.route), title: Cordee.ROUTES[c.route].title });
    if (id === `cordee-invite-${c.id}`) return c.follows && Cordee.ROUTES[c.follows] ? t("community.digest.again", { from: nameOf(c.follows), route: nameOf(c.route) }) : t("community.digest.awaited", { route: nameOf(c.route) });
    if (id === `cordee-${c.id}`) return t("community.digest.climb", { route: nameOf(c.route), count: int(c.camps), percent: int(c.percent), mine: int(c.mine) ? t("community.digest.myPart", { count: int(c.mine) }) : "" });
  }
  for (const s of d.suites ?? []) {
    if (id === `suite-choice-${s.id}`) return t("community.digest.choose", { from: nameOf(s.route), count: s.proposals.filter((p) => Cordee.ROUTES[p.route] && p.status === "open" && !p.mine && !p.myAnswer && ((p as { turn?: string[] }).turn ?? []).includes("accept")).length });
    for (const p of s.proposals ?? []) {
      if (id === `suite-${p.id}`) return t("community.digest.proposed", { who: p.by && p.by !== "Membre de la cordée" ? p.by : t("community.digest.member"), from: nameOf(s.route), route: nameOf(p.route), pace: t(`community.digest.pace.${p.pace}` as MessageKey), days: int(p.days) });
      if (id === `suite-mine-${p.id}`) return t("community.digest.myProposal", { route: nameOf(p.route), count: int(p.yes), of: int(p.eligible) });
    }
  }
  const met = (d.agenda ?? []).find((x) => id === `agenda-${x.reason}-${x.slot}`);
  if (met) return meeting(met);
  const duo = d.duo, days = { together: int(duo?.together), goal: int(duo?.target) };
  if (id === "duo-finished") return !duo?.reached ? t("community.digest.duoOver", days) : duo.partner ? t("community.digest.duoWonWith", { name: duo.partner, ...days }) : t("community.digest.duoWon", days);
  if (id === "duo-invited") return t("community.digest.duoInvited", { name: duo?.partner || t("community.digest.aFriend") });
  if (id === "duo-active") return t("community.digest.duoActive", { name: duo?.partner || t("community.digest.yourFriend"), ...days });
  const ended = (d.challengesEnded ?? []).find((x) => id === `challenge-${x.id}`);
  if (ended) return t(ended.reached ? "community.digest.challengeReached" : "community.digest.challengeOver", { title: ended.title });
  if (id === "moments") {
    const authors = [...new Set(d.friendMoments.latest.map((m) => m.author))], title = d.friendMoments.latest[0]?.title, count = int(d.friendMoments.count);
    const what = t("community.digest.news", { count }) + (title ? t("community.digest.including", { title }) : "");
    return t(authors.length === 1 ? "community.digest.sharedOne" : "community.digest.sharedMany", { who: names(authors) || t("community.digest.yourFriends"), what });
  }
  if (id === "cheers") return t("community.digest.cheers", { count: int(d.cheersReceived) });
  if (id === "requests") return t("community.digest.requests", { count: int(d.requestsIn) });
  if (id === "active") return t(d.friendsActive.length > 1 ? "community.digest.activeMany" : "community.digest.activeOne", { who: names(d.friendsActive, 3) });
  const past = (d.memories ?? []).find((x) => id === `memory-${x.id}`);
  if (past) return t("community.digest.memory", { count: Math.max(0, Math.round((now - new Date(past.summitedAt).getTime()) / 86_400_000)), place: Cordee.ROUTES[past.route].camps[3]![0], members: int(past.members) });
  return undefined;
}

/** What happened, without the suggestion, which is not news. */
export function digestLines(d: SocialDigest | null | undefined, now = Date.now()): DigestLine[] {
  if (!d) return [];
  return SocialDigestWords.lines(d, now).filter((l) => l.kind !== "suggest").map((l) => ({ ...l, text: sentence(l.id, d as Data, now) ?? l.text }));
}
