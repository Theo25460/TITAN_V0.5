import { Platform } from "react-native";
import { CampaignEncounters, Cime, Codex, type AvatarDef, type CampaignProgress, type Chapter, type Encounter, type PortraitDef, type RouteDef, type World } from "../core";
import { getLocale, hasMessage, t, type Locale } from "../i18n";
import { CATALOGS, type MessageKey } from "../i18n/messages";

export type AccessSnapshot = { version: number; plus: boolean; campaigns: { id: string; tier: string }[] };
export type WorldAccess = { state: "open" | "unavailable"; reason?: string };
const access = require("../core/web/adventure-access.js") as { worldAccess: (snapshot: AccessSnapshot | null | undefined, worldId: string) => WorldAccess };
/** The access rule of the website; its only non-open state is "not confirmed by the server", said in the app language. */
export const worldAccess = (snapshot: AccessSnapshot | null | undefined, worldId: string): WorldAccess => {
  const a = access.worldAccess(snapshot, worldId);
  return a.state === "open" ? a : { ...a, reason: t("adventure.access.unavailable") };
};

/* ---------------------------------------------------------------- display of the website's adventure texts (C2)
   The narrative catalogues (src/core/web/renaissance-catalog.js, adventure-rpg.js, campaign-encounters.js…) are byte copies of the
   website, in French. Their identifiers never change; only their display is localised here, by stable keys indexed by those ids.
   A key absent from the catalogue keeps the website's French text (explicit fallback, listed in the C2 report). */

/** The catalogue sentence for a dynamic key, or the website's French text when the key is not translated. In French the
    website's text itself is shown (it is the reference; the French catalogue values are copies of it). */
export function storyText(key: string, french: string, params?: Record<string, string | number>): string {
  return getLocale() !== "fr" && hasMessage(key) ? t(key as MessageKey, params) : french;
}

const worldCache = new Map<string, World>();
// i18n-dynamic: "adventure.world."
// i18n-dynamic: "adventure.chapter."
/** A world of the Codex with its name, guardian, intro, ending and nine chapters in the app language (ids unchanged). */
export function localWorld(w: World): World {
  const k = `${getLocale()}:${w.id}`;
  const hit = worldCache.get(k);
  if (hit && hit.chapters.length === w.chapters.length) return hit;
  const f = (field: "name" | "subtitle" | "guardian" | "intro" | "ending") => storyText(`adventure.world.${w.id}.${field}`, w[field]);
  const chapter = (c: Chapter): Chapter => ({
    ...c,
    name: storyText(`adventure.chapter.${c.id}.name`, c.name),
    story: storyText(`adventure.chapter.${c.id}.story`, c.story),
    practice: storyText(`adventure.chapter.${c.id}.practice`, c.practice),
    title: storyText(`adventure.chapter.${c.id}.title`, c.title),
  });
  const out: World = { ...w, name: f("name"), subtitle: f("subtitle"), guardian: f("guardian"), intro: f("intro"), ending: f("ending"), chapters: w.chapters.map(chapter) };
  worldCache.set(k, out);
  return out;
}
/** The four worlds of the Codex, localised, in their fixed order. */
export const localWorlds = (): World[] => Codex.worlds.map(localWorld);

// i18n-dynamic: "adventure.rank."
/** Rank name by its level (1, 3, 6, 10, 15, 25, 40), as the Codex and the effort rules give it. */
export const rankName = (level: number, french: string): string => storyText(`adventure.rank.${level}`, french);
// i18n-dynamic: "adventure.portrait."
/** The name of a portrait in the choice: somebody's own mountain, a picture of the village, or the painted portrait they still wear. */
export const portraitName = (p: PortraitDef): string => (p.id === "scout" ? t("profil.objets.montagne") : Cime.PEINTS.includes(p.id) ? storyText(`adventure.avatar.${p.id}.name`, p.name) : storyText(`adventure.portrait.${p.id}`, p.name));
// i18n-dynamic: "adventure.avatar."
export const localAvatar = (a: AvatarDef): AvatarDef => ({ ...a, name: storyText(`adventure.avatar.${a.id}.name`, a.name), role: storyText(`adventure.avatar.${a.id}.role`, a.role) });
// i18n-dynamic: "adventure.route."
export const localRoute = (r: RouteDef): RouteDef => ({
  ...r, name: storyText(`adventure.route.${r.id}.name`, r.name), description: storyText(`adventure.route.${r.id}.description`, r.description), unit: storyText(`adventure.route.${r.id}.unit`, r.unit),
});

/** Units and objective labels written by the website (progress.js campaignProgress, campaign-encounters.js), by their French text. */
const UNIT_KEYS: Record<string, MessageKey> = {
  "jours actifs": "adventure.unit.activeDays",
  "jour actif": "adventure.unit.activeDay",
  "jours avec une séance annotée": "adventure.unit.annotatedDays",
  "jour avec une séance annotée": "adventure.unit.annotatedDay",
  "min d’effort": "adventure.unit.effortMinutes",
};
export const unitText = (french: string): string => (UNIT_KEYS[french] ? t(UNIT_KEYS[french]) : french);
/** "{n} jours actifs" as the path shows a chapter's objective: one sentence per unit, the number written by the language. */
const TARGET_KEYS: Record<string, MessageKey> = {
  "jours actifs": "adventure.unit.activeDaysTarget",
  "jours avec une séance annotée": "adventure.unit.annotatedDaysTarget",
  "min d’effort": "adventure.unit.effortMinutesTarget",
};
export const objectiveTarget = (target: number, french: string, formatted: string): string =>
  TARGET_KEYS[french] ? t(TARGET_KEYS[french] as "adventure.unit.activeDaysTarget", { count: target }) : `${formatted} ${french}`;

// i18n-dynamic: "adventure.encounter."
/** The narrative obstacle or guardian of a chapter (campaign-encounters.js), rebuilt from its world, chapter and phase ids. */
export function localEncounter(c: { id: string; chapter: number } | undefined, progress: CampaignProgress | null): Encounter | null {
  if (!c || !progress) return null;
  const e = CampaignEncounters.describe(c, progress);
  if (!e) return null;
  const base = e.kind === "guardian" ? `adventure.encounter.${c.id}.guardian` : `adventure.encounter.${c.id}.${c.chapter}`;
  return {
    ...e,
    name: e.kind === "guardian" ? storyText(`adventure.world.${c.id}.guardian`, e.name) : storyText(`${base}.name`, e.name),
    text: storyText(`${base}.text`, e.text),
    phases: e.phases.map((p) => ({
      ...p,
      name: p.id === "passage" ? storyText("adventure.encounter.passage", p.name) : storyText(`adventure.encounter.${c.id}.phase.${p.id}`, p.name),
      unit: unitText(p.unit),
    })),
  };
}

/* ---------------------------------------------------------------- the encounter journal (adventure-rpg.js) */
type Narrative = { ordinal: number; arc: number; arcName: string; chapter: number; kind: string; name: string; story: string; choices: string[]; endings: string[] };
const rpg = require("../core/web/adventure-rpg.js") as { worlds: { id: string; name: string }[]; path: (world: string) => Narrative[]; familyTitle: (family: string) => string };
const NODE_NAME = ["place", "choice", "monster", "lore", "treasure", "boss"] as const;
// i18n-dynamic: "adventure.rpg."
/** The 18 milestones of a world's encounter journal in the app language: same ordinals, kinds and chapters as the website. */
export function localPath(world: string): Narrative[] {
  return rpg.path(world).map((n) => {
    const step = (n.ordinal - 1) % 6, w = `adventure.rpg.${world}`, a = `${w}.${n.arc}`;
    const nameKey = { place: `${w}.place.${n.arc}`, choice: "adventure.rpg.node.choice", monster: `${w}.monster`, lore: "adventure.rpg.node.lore", treasure: "adventure.rpg.node.treasure", boss: `${w}.boss` }[NODE_NAME[step]];
    const storyKey = [`${a}.discovery`, "adventure.rpg.story.choice", `${w}.monsterStory`, `${w}.lore`, `${a}.treasure`, `${w}.bossStory`][step];
    return {
      ...n,
      arcName: storyText(`adventure.rpg.arc.${n.arc}`, n.arcName),
      name: storyText(nameKey, n.name),
      story: storyText(storyKey, n.story),
      choices: n.choices.map((x, i) => storyText(`${w}.choice.${i}`, x)),
      endings: n.endings.map((x, i) => storyText(`${a}.ending.${i}`, x)),
    };
  });
}
/** Name of a world as the encounter journal and the chronicles write it (rpg catalogue). */
export const rpgWorldName = (world: string): string => storyText(`adventure.rpg.${world}.name`, rpg.worlds.find((w) => w.id === world)?.name ?? world);
/** The rpg module with its path localised (the chronicles read it through their `modules`). */
export const localRpg = () => ({ ...rpg, path: localPath, familyTitle: (family: string) => t("adventure.rpg.familyTitle", { family }) });

/* ---------------------------------------------------------------- the website's adventure modules with a string table
   adventure-branches/guardian/campaigns/consequence/quests/chronicles.js keep every visible string under a key and take a
   `locale` argument ("the January translation adds a locale without touching the structure"). The app registers its English and
   German tables in those modules at run time — the files stay byte copies of the website — then passes the app language. A key not
   translated keeps the French text of the module. */
export type WebStrings = { strings: Record<string, Record<string, string>>; t: (key: string, vars?: Record<string, unknown>, locale?: string) => string };
export const WEB_PREFIX = {
  branches: "adventure.web.branches.",
  guardian: "adventure.web.guardian.",
  campaigns: "adventure.web.campaigns.",
  consequence: "adventure.web.consequence.",
  quests: "adventure.web.quests.",
  chronicles: "adventure.web.chronicles.",
} as const;
// i18n-dynamic: "adventure.web."
const registered = new WeakMap<object, Set<Locale>>();
/** Registers the module's table for the app language (once) and returns the locale to pass to its functions. */
/** E3 (App Store rule 2.3.10): the website's French says a choice holds « sur le Web comme sur Android ». On iPhone the same French
    table is used with that phrase as the iPhone app says it; the module's own French table is never modified. */
export const IOS_FR = "fr-ios";
const IOS_FR_WORDING: [RegExp, string][] = [[/sur le Web comme sur Android/g, "sur le Web comme dans l’application"]];
export function webLocale(mod: WebStrings, prefix: string): Locale {
  const locale = getLocale();
  if (locale === "fr" && Platform.OS === "ios") {
    if (!mod.strings[IOS_FR]) {
      const table: Record<string, string> = {};
      for (const [k, v] of Object.entries(mod.strings.fr)) table[k] = IOS_FR_WORDING.reduce((text, [re, by]) => text.replace(re, by), v);
      mod.strings[IOS_FR] = table;
    }
    // The tables are keyed by this name only; the modules never format with it.
    return IOS_FR as Locale;
  }
  if (locale === "fr") return locale;
  const done = registered.get(mod) ?? new Set<Locale>();
  if (!done.has(locale)) {
    // The French table first: a check such as `table[key] ? …` keeps working for a key not translated yet.
    const table: Record<string, string> = { ...mod.strings.fr };
    for (const [k, v] of Object.entries(CATALOGS[locale])) if (k.startsWith(prefix) && typeof v === "string" && v) table[k.slice(prefix.length)] = v;
    mod.strings[locale] = table;
    done.add(locale);
    registered.set(mod, done);
  }
  return locale;
}
/** The module with its `t` bound to the app language (for modules that call another module's `t` without a locale). */
export function boundModule<M extends WebStrings>(mod: M, prefix: string): M {
  const locale = webLocale(mod, prefix);
  return locale === "fr" ? mod : { ...mod, t: (key: string, vars: Record<string, unknown> = {}, l: string = locale) => mod.t(key, vars, l) };
}
