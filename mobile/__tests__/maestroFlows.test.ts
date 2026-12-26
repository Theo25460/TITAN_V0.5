/* Les parcours sur émulateur (e2e/*.yaml) ne tournent que sur GitHub, après une vingtaine de minutes. Un bouton renommé ou une phrase
   réécrite s'y découvre trop tard : ce contrôle compare chaque identifiant et chaque phrase attendus au code et aux textes français. */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { Accords, Codex, Sports } from "../src/core";
import { CATALOGS } from "../src/i18n/messages";
import { keepTogether } from "../src/ui/keepTogether";

const files = (dir: string, ext: RegExp): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(dir, e.name), ext) : ext.test(e.name) ? [join(dir, e.name)] : []));
const E2E = join(__dirname, "../e2e"), SRC = join(__dirname, "../src");
const code = files(SRC, /\.tsx?$/).map((f) => readFileSync(f, "utf8")).join("\n");
const literals = new Set([...code.matchAll(/["']([A-Za-z][\w-]*)["']/g)].map((m) => m[1]!));
/** Les tranches d'âge viennent du noyau : `age-${band}` donne « age-15+ » et « age-13-14 », rien d'autre. */
if (code.includes("testID={`age-${band}`}")) for (const band of Accords.TRANCHES) literals.add(`age-${band}`);
/** Un choix segmenté ou un champ de durée nomme chaque partie d'après lui : testID="atelier-genre" donne « atelier-genre-frame ». */
const segment = (id: string) => [...id.matchAll(/-/g)].some(({ index }) => new RegExp(`testID ?= ?"${id.slice(0, index)}"`).test(code) && literals.has(id.slice(index! + 1)));
/** `sport-${id}` : ce qui varie doit être un sport, un monde ou un mot de cette liste. « world-claim » n'est pas un monde : le bouton a disparu. */
const VARIES = new Set([...Codex.worlds.map((w) => w.id), "qg", "progress", "record", "adventure", "community", "sessions", "stats", "records",
  "1", "note", "live", "score", "publicProfile", "cos_frame_neon"]);
const templates = [...new Set([...code.matchAll(/`([A-Za-z][\w-]*\$\{[^`\n]*)`/g)].map((m) => m[1]!))]
  .map((s) => new RegExp(`^${s.split(/\$\{[^}]*\}/).map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("(.+)")}$`));
const dynamic = (id: string) => templates.some((t) => id.match(t)?.slice(1).every((x) => VARIES.has(x) || Sports.conf(x) !== null));
const steps = files(E2E, /\.yaml$/).flatMap((f) => readFileSync(f, "utf8").split("\n").flatMap((line, i) => {
  const m = line.match(/^\s*(?:- )?(id|text|element|visible|notVisible|assertVisible|assertNotVisible|tapOn|longPressOn): *(["'])(.*)\2\s*$/);
  // Entre guillemets, YAML double les barres obliques ; entre apostrophes, il les laisse.
  return m ? [{ where: `${f.slice(E2E.length + 1)}:${i + 1}`, kind: m[1]!, value: m[2] === "'" ? m[3]! : m[3]!.replace(/\\\\/g, "\\") }] : [];
}));
/** Maestro compare la phrase entière, sans tenir compte des majuscules. */
const whole = (pattern: string) => new RegExp(`^(?:${pattern.replace(/^\(\?i\)/, "")})$`, "is");

test("chaque identifiant attendu par un parcours sur émulateur existe dans l'application", () => {
  const ids = steps.filter((s) => s.kind === "id");
  expect(ids.length).toBeGreaterThan(50);
  const missing = ids.filter(({ value }) => {
    const wanted = whole(value);
    return !literals.has(value) && ![...literals].some((l) => wanted.test(l)) && !dynamic(value) && !segment(value);
  });
  expect(missing.map((s) => `${s.where} ${s.value}`)).toEqual([]);
});

/** Ce que TITAN n'écrit pas dans ses textes : le système, les noms des comptes d'essai, ce que le parcours vient de taper. */
const ELSEWHERE = [/isn't responding|^Wait$|Allow|While using the app/, /Athlete [AB]/, /^\d+$/, /E2E hors ligne/, /Course à pied.*10.*km/];

test("chaque phrase attendue par un parcours sur émulateur s'écrit encore ainsi en français", () => {
  const written = [...Object.values(CATALOGS.fr).flatMap((m) => (typeof m === "string" ? [m] : (Object.values(m) as string[]))), ...literals, ...[...code.matchAll(/"([^"\n]+ \?)"/g)].map((m) => m[1]!)]
    .map((s) => s.replace(/[\u00a0\u202f]/g, " "))
    // « {distance} · {temps} » ressemble à tout : seule une phrase qui a ses propres mots en reconnaît une autre.
    .map((s) => ({ words: s.replace(/\{\w+\}/g, "").replace(/[^\p{L}]/gu, "").length >= 8, sample: s.replace(/\{\w+\}/g, "7"), form: new RegExp(`^${s.split(/\{\w+\}/).map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join(".+")}$`, "is") }));
  const missing = steps.filter((s) => s.kind !== "id" && !ELSEWHERE.some((x) => x.test(s.value))).filter(({ value }) => {
    // La phrase du parcours sans ses jokers : « Chapitre 2/9.* » se lit « Chapitre 2/9 », ou « Chapitre 2/97 ».
    const wanted = whole(value.replace(/[\u00a0\u202f]/g, " ")), plain = value.replace(/[\u00a0\u202f]/g, " ").replace(/^\(\?i\)/, "").replace(/\.\{1,2\}/g, " ");
    const said = ["", "7"].map((x) => plain.replace(/\.\*/g, x).replace(/\\/g, "").trim());
    return !written.some((w) => wanted.test(w.sample) || (w.words && said.some((s) => w.form.test(s))));
  });
  expect(missing.map((s) => `${s.where} ${s.value}`)).toEqual([]);
});

/* L'écran garde « séance ? » ou « 10 km » d'un seul tenant, avec une espace insécable. Maestro compare les espaces à la lettre : une espace
   simple à cet endroit ne trouve plus la phrase, et le parcours s'arrête sur l'émulateur seulement. Il écrit « .{1,2} ». */
test("un parcours n'attend jamais une espace simple là où l'écran en met une insécable", () => {
  const plain = steps.filter((s) => s.kind !== "id").map((s) => ({ ...s, read: s.value.replace(/\.\{1,2\}/g, "\u00a0").replace(/\\/g, "") }));
  expect(plain.filter(({ read }) => keepTogether(read) !== read).map((s) => `${s.where} ${s.value}`)).toEqual([]);
});
