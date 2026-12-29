/* F38: « Depuis ta dernière visite » in the language of the phone. In French the sentences are the website's, to the letter; in English and in
   German not one of them stays in French, the names of the routes included, as on the cards they lead to. */
import { SocialDigestWords, type SocialDigest } from "../src/core/cordee";
import { setLocaleForTests } from "../src/i18n";
import { digestLines } from "../src/lib/digest";

const NOW = Date.parse("2026-12-28T12:00:00Z");
const c = (o: object) => ({ id: "k", route: "aube", status: "active", myStatus: "joined", percent: 40, camps: 1, total: 12, target: 30, mine: 0, earned: false, summitedSince: false, ...o });
const base = { since: "2026-12-20T12:00:00Z", requestsIn: 0, cheersReceived: 0, friendMoments: { count: 0, latest: [] }, friendsActive: [], cordees: [], duo: null, challengesEnded: [], memories: [], suggestion: null };
const prop = (o: object) => ({ id: "p", route: "forge", pace: "douce", days: 14, status: "open", mine: false, by: "Léa", myAnswer: null, yes: 1, eligible: 3, turn: ["accept"], ...o });
const m = (author: string, title = "Premier 10 km") => ({ id: author, kind: "record", title, at: "2026-12-27T10:00:00Z", author });
const rdv = (reason: string) => ({ reason, slot: `s-${reason}`, title: "Côtes", clubName: "Les Crêtes", startsAt: "2027-01-02T08:05:00Z" });
const CASES: object[] = [
  { requestsIn: 1, cheersReceived: 1, friendsActive: ["Nora"], friendMoments: { count: 1, latest: [m("Léa")] } },
  { requestsIn: 2, cheersReceived: 3, friendsActive: ["Nora", "Léa", "Tom", "Zoé", "Max"], friendMoments: { count: 4, latest: [m("Léa"), m("Tom"), m("Zoé")] } },
  { friendsActive: ["Nora", "Léa"], friendMoments: { count: 2, latest: [m("Léa", ""), m("Tom", "")] } },
  { friendMoments: { count: 2, latest: [] } },
  { cordees: [c({ id: "1", summitedSince: true, earned: true, status: "summited" }), c({ id: "2", myStatus: "invited" }), c({ id: "3", myStatus: "invited", follows: "marees" }), c({ id: "4" }), c({ id: "5", camps: 2, mine: 1 }), c({ id: "6", camps: 0, mine: 7 })] },
  { suites: [{ id: "s1", route: "aube", waiting: 2, choice: true, proposals: [prop({}), prop({ id: "p2" })] }, { id: "s2", route: "marees", proposals: [prop({ id: "p3" })] }, { id: "s3", route: "marees", proposals: [prop({ id: "p4", by: "Membre de la cordée", days: 7, pace: "soutenue" }), prop({ id: "p5", mine: true }), prop({ id: "p6", mine: true, yes: 2 })] }] },
  { duo: { status: "active", partner: "Léa", together: 4, target: 12 } }, { duo: { status: "active", partner: null, together: 1, target: 12 } },
  { duo: { status: "invited", partner: "Léa" } }, { duo: { status: "invited", partner: null } },
  { duo: { status: "finished", partner: "Léa", together: 12, target: 12, reached: true } }, { duo: { status: "finished", partner: null, together: 12, target: 12, reached: true } }, { duo: { status: "finished", partner: "Léa", together: 3, target: 12 } },
  { challengesEnded: [{ id: "d1", title: "100 km", reached: true }, { id: "d2", title: "100 km", reached: null }] },
  { memories: [{ id: "x", route: "aurores", summitedAt: "2026-11-28T12:00:00Z", members: 4 }] },
  { agenda: ["promoted", "cancelled", "toConfirm", "reminder", "answer", "presence"].map(rdv) },
  { suggestion: { kind: "cordee", pace: "douce", activeDays28: 9, friends: 2 } },
];
const says = (d: object) => digestLines({ ...base, ...d } as unknown as SocialDigest, NOW);
const site = (d: object) => SocialDigestWords.lines({ ...base, ...d } as unknown as SocialDigest, NOW).filter((l) => l.kind !== "suggest");
afterEach(() => setLocaleForTests("fr"));

test("in French, every sentence of the website, to the letter, without the suggestion", () => {
  setLocaleForTests("fr");
  for (const d of CASES) expect(says(d)).toEqual(site(d));
});

test("in English and in German, the same lines in the same order, none left in French, nothing left to fill", () => {
  const seen: Record<string, string[]> = {};
  for (const lang of ["en", "de"] as const) {
    setLocaleForTests(lang);
    for (const d of CASES) {
      const mine = says(d), theirs = site(d);
      expect(mine.map(({ text: _t, ...x }) => x)).toEqual(theirs.map(({ text: _t, ...x }) => x));
      mine.forEach((l, i) => { expect(l.text).not.toBe(theirs[i]!.text); expect(l.text).not.toMatch(/[{}]|community\.|undefined| à | ton | ta | dans |partagé|« | »/); (seen[lang] ??= []).push(l.text); });
    }
  }
  expect(seen.en).toContain("Nora has been active since your last visit.");
  expect(seen.en).toContain("Léa shared 1 thing, including “Premier 10 km”.");
  expect(seen.de).toContain("Nora war seit deinem letzten Besuch aktiv.");
  expect(seen.en!.join(" ")).toContain("Vault of Auroras");
  expect(seen.de!.join(" ")).toContain("Gewölbe der Polarlichter");
  for (const l of Object.values(seen).flat()) expect(l).not.toMatch(/Aube|Marées|Obsidienne|Aurores\b/);
});
