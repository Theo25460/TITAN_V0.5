/* The first-use tour: twelve short steps over the REAL screens. Pure data + a per-account progress record kept on the phone.
   Nothing is forced, no permission is requested by the tour itself (each permission is asked only on the screen where its use is
   obvious), and there is no advertising anywhere in it. */
import { Platform } from "react-native";
import { SHOWS_ADS } from "../ads/iosAdIds";
import type { IconName } from "../components/Icon";
import { t } from "../i18n";
import type { MessageKey } from "../i18n/messages";
import { ownerKey, readJSON, writeJSON } from "./storage";

export type Target = "sports" | "record" | "journal" | "adventure" | "community" | "goals" | "health" | "steps" | "plus" | "progress";
export type TourGoalId = "favorites" | "firstSession" | "stepsGoal";
export type TourStep = { id: string; icon: IconName; title: string; text: string; action?: { label: string; target: Target }; optional?: boolean; goal?: { id: TourGoalId; text: string } };

/** The offers step. A build without ads never sells "no ads" (AUD-03, same rule as the offer cards in playBilling.ts): the sentence about
    advertising exists only in a build that can show ads. The coach capacities are the server's (private.titan_coach_plan: 5 and 15). */
export const plansText = (adsBuild: boolean) => (adsBuild ? t("home.guide.plansAds") : t("home.guide.plansNoAds"));

type StepDef = {
  id: string;
  icon: IconName;
  title: MessageKey;
  text: () => string;
  action?: { label: MessageKey; target: Target };
  optional?: boolean;
  goal?: { id: TourGoalId; text: MessageKey };
};

/** C2: each text is read from the catalogue when a screen reads it, so the tour follows the app language. */
function step(d: StepDef): TourStep {
  const out = {
    id: d.id,
    icon: d.icon,
    get title() {
      return t(d.title);
    },
    get text() {
      return d.text();
    },
  } as TourStep;
  const { action, goal } = d;
  if (action) Object.defineProperty(out, "action", { enumerable: true, get: () => ({ label: t(action.label), target: action.target }) });
  if (d.optional) out.optional = true;
  if (goal) Object.defineProperty(out, "goal", { enumerable: true, get: () => ({ id: goal.id, text: t(goal.text) }) });
  return out;
}

const IOS = Platform.OS === "ios";

export const TOUR_STEPS: readonly TourStep[] = [
  step({ id: "concept", icon: "mountain", title: "home.guide.conceptTitle", text: () => t("home.guide.conceptText") }),
  step({ id: "sports", icon: "star", title: "home.guide.sportsTitle", text: () => t("home.guide.sportsText"), action: { label: "home.guide.sportsAction", target: "sports" }, goal: { id: "favorites", text: "home.guide.sportsGoal" } }),
  step({ id: "hq", icon: "home", title: "home.guide.hqTitle", text: () => t("home.guide.hqText") }),
  step({ id: "manual", icon: "plus", title: "home.guide.manualTitle", text: () => t("home.guide.manualText"), action: { label: "home.guide.manualAction", target: "record" }, goal: { id: "firstSession", text: "home.guide.manualGoal" } }),
  step({ id: "gps", icon: "route", title: "home.guide.gpsTitle", text: () => t("home.guide.gpsText"), action: { label: "home.guide.gpsAction", target: "record" } }),
  // iOS: no step counter is linked on iPhone yet (no pedometer, no Health): the step says so instead of describing the Android sensor,
  // and sets no step goal (the same choice as GuideScreen).
  step({ id: "health", icon: "heart", title: "home.guide.healthTitle", text: () => (IOS ? t("home.guide.healthTextIos") : t("home.guide.healthText")), action: { label: "home.guide.healthAction", target: "steps" }, optional: true, goal: IOS ? undefined : { id: "stepsGoal", text: "home.guide.healthGoal" } }),
  step({ id: "xp", icon: "bolt", title: "home.guide.xpTitle", text: () => t("home.guide.xpText") }),
  step({ id: "worlds", icon: "mountain", title: "home.guide.worldsTitle", text: () => t("home.guide.worldsText"), action: { label: "home.guide.worldsAction", target: "adventure" } }),
  step({ id: "community", icon: "group", title: "home.guide.communityTitle", text: () => t("home.guide.communityText"), action: { label: "home.guide.communityAction", target: "community" } }),
  step({ id: "goals", icon: "target", title: "home.guide.goalsTitle", text: () => t("home.guide.goalsText"), action: { label: "home.guide.goalsAction", target: "goals" } }),
  // iOS (C1 A1, App Store 3.1.1): no button leads to the offers. GuideScreen also replaces this step's text on iOS with a neutral one.
  step({ id: "plans", icon: "crown", title: "home.guide.plansTitle", text: () => plansText(SHOWS_ADS), action: IOS ? undefined : { label: "home.guide.plansAction", target: "plus" }, optional: true }),
  step({ id: "first", icon: "check", title: "home.guide.firstTitle", text: () => t("home.guide.firstText"), action: { label: "home.guide.firstAction", target: "record" } }),
];

export type TourState = { v: 1; step: number; done: boolean; dismissed: boolean };
export const freshTour = (): TourState => ({ v: 1, step: 0, done: false, dismissed: false });

const clamp = (n: number) => Math.max(0, Math.min(TOUR_STEPS.length - 1, Math.round(n) || 0));
export const goTo = (s: TourState, step: number): TourState => ({ ...s, step: clamp(step) });
export const finish = (s: TourState): TourState => ({ ...s, done: true, step: TOUR_STEPS.length - 1 });
export const dismiss = (s: TourState): TourState => ({ ...s, dismissed: true });
export const restart = (): TourState => freshTour();
/** The home card offers the tour until it was finished or dismissed. */
export const shouldOffer = (s: TourState) => !s.done && !s.dismissed;
export const progressLabel = (s: TourState) => t("common.stepOf", { step: s.step + 1, total: TOUR_STEPS.length });

/** Last known tour state per account, kept in memory so a screen that remounts starts from the answer instead of from "unknown"
    (an invitation that appears one frame late pushes the whole QG down: V12-05). */
const known = new Map<string, TourState>();
export const peekTour = (owner: string): TourState | null => known.get(owner) ?? null;

export async function loadTour(owner: string): Promise<TourState> {
  const s = await readJSON<TourState>(ownerKey("tour", owner), freshTour());
  const tour = s && s.v === 1 ? { ...s, step: clamp(s.step) } : freshTour();
  known.set(owner, tour);
  return tour;
}
export const saveTour = (owner: string, s: TourState) => {
  known.set(owner, s);
  return writeJSON(ownerKey("tour", owner), s).catch(() => {});
};
