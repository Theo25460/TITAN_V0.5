/* The encounters of a world (L5): which step is under way and whether it is ready, from the website's own modules. Shared by the
   Rencontres page and by the point on the icon of the notebook. */
import type { AdventureWorld, RpgSnapshot } from "../data/adventureRpg";
import { Carte } from "../core";
import { getLocale, t } from "../i18n";
import type { BranchView } from "../components/AdventureBranch";
import type { GuardianView } from "../components/AdventureGuardian";
import { localPath, WEB_PREFIX, webLocale } from "./adventureAccess";

export type Narrative = { ordinal: number; arc: number; arcName: string; chapter: number; kind: string; name: string; story: string; choices: string[]; endings: string[] };
type Contract = { choiceOrdinal: number; steps: { ordinal: number }[] };
type Strings = { strings: Record<string, Record<string, string>> };
type Say = (key: string, vars?: Record<string, unknown>, locale?: string) => string;
/* eslint-disable @typescript-eslint/no-require-imports */
export const branches = require("../core/web/adventure-branches.js") as Strings & {
  t: Say; view: (s: RpgSnapshot, locale?: string) => BranchView | null; nodes: (path: Narrative[], s: RpgSnapshot, locale?: string) => Narrative[];
  contract: (pilot?: string, version?: number) => Contract | null; conflict: (requested: string, s: RpgSnapshot, locale?: string) => string; offlineText: (locale?: string) => string;
};
type Guardians = { view: (s: RpgSnapshot, locale?: string) => GuardianView | null; nodes: (path: Narrative[], s: RpgSnapshot, locale?: string) => Narrative[]; errorText: (code?: string, locale?: string) => string };
export const guardians = require("../core/web/adventure-guardian.js") as Strings & Guardians & { t: Say };
// V1.5.3: the Vallée keeps its V1.5.0/V1.5.1 modules; the Marées, the Forge and the Aurores get the same API from the common
// campaign configuration, so the same components render the four worlds.
const campaigns = require("../core/web/adventure-campaigns.js") as Strings & {
  t: Say; forWorld: (world: string, modules: { branches: typeof branches; guardian: Guardians }) => { branches: typeof branches; guardian: Guardians; campaign: boolean }; errorText: (code?: string, locale?: string) => string;
};
/* eslint-enable @typescript-eslint/no-require-imports */
// i18n-dynamic: "adventure.web.branches." / "adventure.web.guardian." / "adventure.web.campaigns." (tables registered for the app language)
/** Registers the English or German tables of the three website modules and returns the locale to pass to them. */
export const moduleLocale = () => {
  webLocale(branches, WEB_PREFIX.branches);
  webLocale(guardians, WEB_PREFIX.guardian);
  return webLocale(campaigns, WEB_PREFIX.campaigns);
};
export const modulesFor = (world: string) => campaigns.forWorld(world, { branches, guardian: guardians });

/** Why the server said no, in one sentence. */
export function encounterError(error: unknown): string {
  const message = (error as Error)?.message, locale = moduleLocale(), passed = "pilot.legacy";
  if (message === "INVALID_ANSWER") return campaigns.errorText(message, locale);
  if (message === "CAMPAIGN_NOT_STARTED") return t("adventure.meet.notStarted");
  if (message === "BRANCH_INCOMPATIBLE") return branches.t(passed, {}, locale);
  if (message === "RPG_OFFLINE") return branches.offlineText(locale);
  return guardians.errorText(message, locale) || t("adventure.meet.error");
}

/** « 3 essai(s) » reads « 3 essais »: the sentences of the website modules carry both endings. */
export const agree = (text: unknown) => Carte.accorder(text, getLocale());

/** One thing to do: the beacon to light first, otherwise what is the most behind, days of sport or effort. Nothing left: no sentence. */
export function remaining({ effort = 0, effortTarget = 0, days = 0, daysTarget = 0, chapter = 0, chapterTarget = 0 }: { effort?: number; effortTarget?: number; days?: number; daysTarget?: number; chapter?: number; chapterTarget?: number }): string {
  if (chapter < chapterTarget) return t("adventure.meet.beacon", { n: chapterTarget });
  const d = Math.max(0, daysTarget - days), e = Math.max(0, effortTarget - effort);
  if (!d && !e) return "";
  return d > 0 && d / daysTarget >= (effortTarget ? e / effortTarget : 0) ? t("adventure.meet.days", { count: d }) : t("adventure.meet.effort", { count: e });
}

export function encounterModel(world: AdventureWorld, s: RpgSnapshot) {
  const locale = moduleLocale(), { branches: B, guardian: G } = modulesFor(world);
  const nodes = G.nodes(B.nodes(localPath(world), s, locale), s, locale);
  const first = s.milestones.find((n) => !n.earned), scene = nodes.find((n) => n.ordinal === first?.ordinal);
  const branch = s.active ? B.view(s, locale) : null, guardian = s.active ? G.view(s, locale) : null;
  const contract = branch?.pilot ? B.contract(branch.pilot, branch.version) : null;
  const onRoute = contract ? [contract.choiceOrdinal, ...contract.steps.map((x) => x.ordinal)] : [];
  const inBranch = !!branch && ["available", "entered", "confirmed"].includes(branch.state) && !!first && onRoute.includes(first.ordinal);
  const inGuardian = !!guardian?.ordinal && !!first && [guardian.observeOrdinal, guardian.ordinal].includes(first.ordinal) && ["observe", "prepare", "waiting", "ready"].includes(guardian.state);
  const action = guardian?.action as { ready?: boolean } | null | undefined;
  const ready = !s.active ? false
    : inGuardian ? ["prepare", "ready"].includes(guardian!.state) || action?.ready === true
    : inBranch ? (branch!.state === "confirmed" ? branch!.current?.ready === true : branch!.ready === true)
    : first?.ready === true;
  return { nodes, first, scene, branch, guardian, contract, inBranch, inGuardian, ready, branches: B, guardians: G, locale: getLocale() };
}
