// E4.1 — E3-26: in English and German the story of a live session (Voies, missions, events, calm lines, curiosities, field
// missions, signatures) was shown in French. It now follows the app language, and French comes back unchanged.
import { setLocaleForTests } from "../src/i18n";
import { LIVE_STORY } from "../src/i18n/liveStory";
import { LiveText, LiveVoies } from "../src/core/live";

const V = LiveVoies as unknown as Record<string, unknown> & { resolve: typeof LiveVoies.resolve };
const ROOTS = ["VOIES", "CALM", "CURIOS", "FIELD_MISSIONS", "SIGNATURES"];
const story = (s: string) => /\s/.test(s) && /[A-Za-zÀ-ÿ]{2,}/.test(s);
function texts(node: unknown, out: string[] = [], seen = new Set<object>()): string[] {
  if (typeof node === "string") { if (story(node)) out.push(node); return out; }
  if (!node || typeof node !== "object" || seen.has(node) || node instanceof Set || node instanceof Map) return out;
  seen.add(node);
  for (const v of Object.values(node)) texts(v, out, seen);
  return out;
}

afterEach(() => setLocaleForTests("fr"));

test("every French sentence of the live story has an English and a German text, figures kept", () => {
  setLocaleForTests("fr");
  const french = [...new Set(ROOTS.flatMap((r) => texts(V[r])))];
  expect(french.length).toBeGreaterThan(780);
  const missing = french.filter((s) => !LIVE_STORY.en[s] || !LIVE_STORY.de[s]);
  expect(missing).toEqual([]);
  for (const s of french) {
    const figures = (x: string) => (x.match(/\d+/g) ?? []).sort().join(",");
    expect([s, figures(LIVE_STORY.en[s]), figures(LIVE_STORY.de[s])]).toEqual([s, figures(s), figures(s)]);
  }
});

test("the engine tells the story in the app language, and French returns exactly", () => {
  setLocaleForTests("fr");
  // Copy the French strings: mission objects are shared with the module and change language in place.
  const fr = JSON.parse(JSON.stringify(V.resolve("running")));
  const frMission = fr.missions[0];
  const frCalm = fr.calm[0];
  expect(fr.artefact.name).toBe("La Route des Marches");
  setLocaleForTests("en");
  const en = V.resolve("running");
  expect(en.artefact.name).toBe("The Road of Marches");
  expect(en.missions[0].label).toBe(LIVE_STORY.en[frMission.label]);
  expect(en.missions[0].text).toBe(LIVE_STORY.en[frMission.text]);
  expect(en.calm[0]).toBe(LIVE_STORY.en[frCalm]);
  expect(en.signature).toBe(LIVE_STORY.en[fr.signature]);
  setLocaleForTests("de");
  const de = V.resolve("running");
  expect(de.guardian.name).toBe("Der Nebelfährmann");
  expect(de.curios[0]).toBe(LIVE_STORY.de[fr.curios[0]]);
  setLocaleForTests("fr");
  const back = V.resolve("running");
  expect([back.artefact.name, back.missions[0].text, back.calm[0], back.signature]).toEqual([fr.artefact.name, frMission.text, frCalm, fr.signature]);
});

test("a sport without a hand-written line shows the Voie's name and promise outside French, never a French sentence", () => {
  setLocaleForTests("fr");
  const SIGNATURES = (V.SIGNATURES as Record<string, string>);
  const sport = ["kickboxing", "squash", "curling", "orienteering", "sup", "handball"].find((s) => !SIGNATURES[s] && V.resolve(s).voie) ?? "squash";
  const fr = V.resolve(sport);
  expect(LiveText.signature(fr)).toBe(fr.signature);
  setLocaleForTests("en");
  const en = V.resolve(sport);
  expect(LiveText.signature(en)).toBe(`${LiveText.voie(en.voie, "name", en.voieName)} · ${LiveText.voie(en.voie, "tagline", en.tagline)}`);
  expect(LiveText.signature(en)).not.toMatch(/ dans | au rythme | à la cloche /);
});
