/* L1: every titan:// link that exists (reminders, launcher shortcuts, notifications, links already sent) still arrives on the right screen
   with the five new tabs, and an opened link always has a way back. */
import { linking } from "../src/navigation/linking";
import { liveUrl } from "../src/lib/liveCompanion";
import { Linking } from "react-native";
import fs from "node:fs";
import path from "node:path";

let mockTapped: object | null = null;
jest.mock("expo-notifications", () => ({ getLastNotificationResponse: () => mockTapped, addNotificationResponseReceivedListener: jest.fn() }));

type Route = { name: string; params?: Record<string, unknown>; state?: { routes: Route[] } };
const stateOf = (url: string) => linking.getStateFromPath!(url.replace("titan://", "/").replace("https://titan-app.fr", ""), linking.config as never) as unknown as { routes: Route[] } | undefined;
const trail = (url: string) => {
  const names: string[] = [];
  let state = stateOf(url);
  let last: Route | undefined;
  while (state) { last = state.routes.at(-1)!; names.push(last.name); state = last.state; }
  return { path: names.join("/"), params: last?.params };
};

test.each([
  ["titan://qg", "Tabs/QG", undefined],
  // The weekly recap and the launcher shortcut have always opened the statistics of the week.
  ["titan://progres", "Tabs/Progress", { tab: "stats" }],
  ["titan://progres?tab=records", "Tabs/Progress", { tab: "records" }],
  ["titan://seance", "Tabs/Record", undefined],
  ["titan://aventure", "Tabs/Adventure", undefined],
  ["titan://aventure#sentiers", "Sentiers", undefined],
  // The anchors of the website's Aventure, and one that is not known: a screen of its own, or the map.
  ["titan://aventure#carnet", "Carnet", undefined],
  ["titan://aventure#rencontres", "Rencontres", undefined],
  ["titan://aventure#quetes", "Tabs/Adventure", undefined],
  ["titan://aventure#ailleurs", "Tabs/Adventure", undefined],
  ["titan://carnet", "Carnet", undefined],
  ["titan://rencontres", "Rencontres", undefined],
  ["titan://communaute", "Tabs/Community", undefined],
  ["titan://communaute?ami=TN-AB12", "Tabs/Community", { ami: "TN-AB12" }],
  ["titan://social?guilde=G-K7P2Q", "Tabs/Community", { guilde: "G-K7P2Q" }],
  ["titan://defi?t=abc", "Tabs/Community", { defi: "abc" }],
  ["titan://profil", "Profile", undefined],
  ["titan://notifications", "Inbox", undefined],
  // « Mes séances », par un appui long sur l'icône : la vue Séances de Progrès, avec son menu et son filtre.
  ["titan://journal", "Tabs/Progress", { tab: "sessions" }],
  ["titan://sentiers", "Sentiers", undefined],
  ["titan://objectifs", "Goals", undefined],
  ["titan://plan", "Plan", undefined],
  // N2 : « Mes modèles ».
  ["titan://modeles", "Modeles", undefined],
  // L4 : l'objectif, la feuille « Prévoir » et le programme qu'un lien nomme.
  ["titan://objectifs?objectif=g1", "Goals", { objectif: "g1" }],
  ["titan://plan?ouvrir=prevoir", "Plan", { ouvrir: "prevoir" }],
  ["titan://programmes", "Programmes", undefined],
  ["titan://programme/nouveau", "ProgrammeNouveau", undefined],
  ["titan://programme/b1", "Programme", { id: "b1" }],
  ["titan://evenements", "Tabs/Community", { vue: "defis" }],
  ["titan://carriere", "Tabs/Progress", { tab: "stats", periode: "tout" }],
  ["titan://retro", "Retro", undefined],
  ["titan://capsules", "Capsules", undefined],
  ["titan://atelier", "Atelier", undefined],
  ["titan://reglages", "Settings", undefined],
  ["titan://garmin?garmin=ok", "Garmin", { garmin: "ok" }],
  ["titan://aide", "Help", undefined],
  ["titan://fonctions", "Help", undefined],
  ["titan://guide", "Help", undefined],
  ["https://titan-app.fr/fonctions", "Help", undefined],
  ["titan://coach", "Coach", undefined],
  ["titan://seance-live", "Tabs/Record", undefined],
  [liveUrl("running"), "LiveSession", { sport: "running" }],
  // F37: this link shows the session in progress; what it carries besides the sport is dropped.
  [`${liveUrl("running")}?start=1`, "LiveSession", { sport: "running" }],
  ["titan:///seance-live//running?start=1", "LiveSession", { sport: "running" }],
  [`${liveUrl("running")}/?start=1&follow=x#y`, "LiveSession", { sport: "running" }],
  ["https://titan-app.fr/social?ami=TN-AB12", "Tabs/Community", { ami: "TN-AB12" }],
  ["https://titan-app.fr/defi?t=abc", "Tabs/Community", { defi: "abc" }],
] as [string, string, object | undefined][])("%s opens %s", (url, where, params) => {
  const got = trail(url);
  expect(got.path).toBe(where);
  expect(got.params).toEqual(params);
});

test("no link of the application is left out of the list above", () => {
  const known = fs.readFileSync(__filename, "utf8");
  const found = new Set<string>();
  const walk = (dir: string) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (/\.(ts|tsx|js)$/.test(e.name)) for (const m of fs.readFileSync(p, "utf8").replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, "").matchAll(/"(titan:\/\/[a-z-]+)/g)) found.add(m[1]!);
    }
  };
  walk(path.join(__dirname, "../src"));
  walk(path.join(__dirname, "../plugins"));
  found.delete("titan://auth-callback"); // read by the sign-in, never a screen
  expect(found.size).toBeGreaterThan(4);
  for (const url of found) expect({ url, known: known.includes(`"${url}`) }).toEqual({ url, known: true });
});

test("a link that opens the application on a screen of the stack keeps Accueil under it: back never leaves the application by surprise", () => {
  for (const url of ["titan://profil", "titan://notifications", "titan://plan", "titan://journal"]) expect(stateOf(url)!.routes.map((r) => r.name)[0]).toBe("Tabs");
  expect(stateOf("titan://seance")!.routes).toHaveLength(1);
});

test("the Monday recap opens Planning, where the recap is; the one an older version scheduled too", async () => {
  jest.spyOn(Linking, "getInitialURL").mockResolvedValue(null);
  const from = (url: string) => { mockTapped = { notification: { request: { content: { data: { url } } } } }; return linking.getInitialURL!(); };
  expect(await from("titan://progres")).toBe("titan://plan");
  expect(await from("titan://plan")).toBe("titan://plan");
  expect(await from("titan://seance")).toBe("titan://seance");
  expect(fs.readFileSync(path.join(__dirname, "../src/lib/reminders.ts"), "utf8")).toMatch(/recapText\(week, weekTarget\), data: \{ url: "titan:\/\/plan" \}/);
});
