/* L1 (NAV-14, NAV-15, NAV-16, DES-13): the names of the places. Every catalogue is read in the three languages; the identifiers of the code
   (the route « QG », the testIDs) are not texts and may keep their old name. */
import fs from "node:fs";
import path from "node:path";
import { CATALOGS as messages } from "../src/i18n/messages";
import { Directory } from "../src/core";

/* eslint-disable @typescript-eslint/no-require-imports */
const plugin = require("../plugins/with-app-shortcuts");
/* eslint-enable @typescript-eslint/no-require-imports */
type Text = string | { one: string; other: string };
const all = (locale: "fr" | "en" | "de") => Object.entries(messages[locale] as Record<string, Text>).flatMap(([key, v]) => (typeof v === "string" ? [v] : Object.values(v)).map((text) => ({ key, text })));

test.each([["fr", /\bQG\b/], ["en", /\bHQ\b/], ["de", /\bBasis\b/]] as const)("NAV-16: the first tab has one name; the old one is written nowhere (%s)", (locale, old) => {
  expect(all(locale).filter((m) => old.test(m.text)).map((m) => m.key)).toEqual([]);
});

test.each([["fr", /\bAteliers?\b|\bAssistance depuis\b/], ["en", /\bWorkshop\b/], ["de", /\bWerkstatt\b/]] as const)("NAV-15: « Personnaliser » is the only name of the place where looks are chosen (%s)", (locale, old) => {
  // The Forge has a real workshop, and so has the camp: the stories of the adventure keep the common noun.
  expect(all(locale).filter((m) => old.test(m.text) && !/^adventure\.(chapter|rpg|web|worldStory|camp\.building)\./.test(m.key)).map((m) => m.key)).toEqual([]);
});

test.each([["fr", /ma[iî]tris/i], ["en", /\bmaster(y|ies)\b/i], ["de", /Meisterschaft|\bKönnen\b/]] as const)("PRO-32 : la « Maîtrise » d'un sport n'existe plus nulle part ; on parle de régularité (%s)", (locale, vieux) => {
  // Le dojo est un décor du mode En direct : ses parchemins de maîtrise ne sont pas la fonction retirée.
  expect(all(locale).filter((m) => vieux.test(m.text) && !m.key.startsWith("live.voie.dojo.")).map((m) => `${m.key} : ${m.text}`)).toEqual([]);
});

test("NAV-14: in the list of functions, a place carries the name of its tab or of its screen", () => {
  const names: Record<string, string> = {
    accueil: "common.tab.home", journal: "common.tab.sessions", progres: "common.tab.stats", records: "common.tab.records", aventure: "common.tab.adventure", communaute: "common.tab.community",
    prevoir: "common.nav.plan", carriere: "progres.periodes.tout", atelier: "common.nav.atelier", assistance: "common.nav.help", profil: "common.nav.profile",
  };
  const known = new Set(Directory.list("app", () => true).map((e) => e.id));
  for (const locale of ["fr", "en", "de"] as const) for (const [id, key] of Object.entries(names)) {
    const m = messages[locale] as Record<string, string>;
    expect(known.has(id)).toBe(true);
    expect([id, m[`settings.directory.label.${id}`]]).toEqual([id, m[key]]);
  }
});

test("the shortcuts of the launcher use the names of the tabs", () => {
  for (const locale of ["fr", "en", "de"] as const) {
    const m = messages[locale] as Record<string, string>;
    expect(plugin.SHORTCUTS.map((s: { labels: Record<string, string[]> }) => s.labels[locale]![0])).toEqual([m["common.tab.record"], m["common.tab.sessions"], m["common.tab.progress"]]);
  }
});

test("DES-13: the crest of a rank is drawn in Profil, in the Carnet and its ladder of ranks (L5), and in the visit where it shows Profil", () => {
  const root = path.join(__dirname, "../src");
  const files = (fs.readdirSync(root, { recursive: true }) as string[]).filter((f) => f.endsWith(".tsx"));
  const uses = files.flatMap((f) => (fs.readFileSync(path.join(root, f), "utf8").match(/<RankCrest\b/g) ?? []).map(() => f.replace(/\\/g, "/")));
  expect(uses.sort()).toEqual(["screens/adventure/CarnetScreen.tsx", "screens/adventure/notebook.tsx", "screens/auth/TourScreen.tsx", "screens/profile/ProfileScreen.tsx"]);
});
