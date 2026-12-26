/* Web paths from the shared core map to native screens (B2 SIM-04: a GPS outing to resume opens the recording screen). */
import { navigateHref } from "../src/navigation/href";

const nav = () => ({ navigate: jest.fn() });

test("an outing to resume or save opens the GPS recording screen with its sport", () => {
  const n = nav();
  navigateHref(n, "/sortie?sport=cycling");
  expect(n.navigate).toHaveBeenLastCalledWith("GpsRecord", { sport: "cycling" });
});

test("/sortie without a sport falls back to the record tab, never to an unknown screen", () => {
  const n = nav();
  navigateHref(n, "/sortie");
  expect(n.navigate).toHaveBeenLastCalledWith("Tabs", { screen: "Record" });
});

test("an unknown path still lands on Accueil", () => {
  const n = nav();
  navigateHref(n, "/nowhere");
  expect(n.navigate).toHaveBeenLastCalledWith("Tabs", { screen: "QG" });
});

test("the website's /reglages and /notifications open the same screens here (L1), each anchor its own", () => {
  const n = nav();
  for (const [path, screen] of [["/reglages", "Settings"], ["/reglages#sports", "Sports"], ["/reglages#sources", "Sources"], ["/reglages#confidentialite", "Privacy"], ["/reglages#compte", "Account"], ["/reglages#ailleurs", "Settings"], ["/notifications", "Inbox"]] as const) {
    navigateHref(n, path);
    expect(n.navigate).toHaveBeenLastCalledWith(screen);
  }
});

test("L3, PRO-12, PRO-30 : un lien vers les séances ou les statistiques d'un sport ouvre la vue avec ce sport ; Carrière est « Depuis le début »", () => {
  const n = nav();
  navigateHref(n, "/journal?sport=yoga");
  expect(n.navigate).toHaveBeenLastCalledWith("Tabs", { screen: "Progress", params: { tab: "sessions", sport: "yoga" } });
  navigateHref(n, "/stats?sport=running&periode=1a");
  expect(n.navigate).toHaveBeenLastCalledWith("Tabs", { screen: "Progress", params: { tab: "stats", sport: "running", periode: "1a" } });
  navigateHref(n, "/carriere");
  expect(n.navigate).toHaveBeenLastCalledWith("Tabs", { screen: "Progress", params: { tab: "stats", periode: "tout" } });
});

test("the anchors of the website's Aventure open the same places here (L5): the map, its sheets, the notebook, the encounters", () => {
  const n = nav();
  for (const [path, ...to] of [
    ["/adventure", "Tabs", { screen: "Adventure" }],
    ["/adventure#quetes", "Tabs", { screen: "Adventure" }], // the quests are on the map itself
    ["/adventure?world=forge", "World", { id: "forge" }],
    ["/adventure#sentiers", "Sentiers"],
    ["/adventure?world=aube#sentiers", "Sentiers"],
    ["/adventure#carnet", "Carnet"],
    ["/adventure#distinctions", "Carnet"],
    ["/adventure#faction", "Carnet"],
    ["/adventure#insignes", "Carnet", { sheet: "badges" }],
    ["/adventure#saison", "Carnet", { sheet: "season" }],
    ["/adventure#rencontres", "Rencontres", undefined],
    ["/adventure?world=marees#rencontres", "Rencontres", { id: "marees" }],
    ["/adventure#retour", "Rencontres", { focus: "retour" }],
    ["/adventure?world=forge#indices", "Rencontres", { id: "forge", focus: "indices" }],
    ["/adventure#chroniques", "Rencontres", { focus: "chroniques" }],
  ] as [string, ...unknown[]][]) {
    navigateHref(n, path);
    expect([path, ...n.navigate.mock.lastCall!]).toEqual([path, ...to]);
  }
});

test("L4 : les adresses du Planning, des objectifs et des programmes du site ouvrent les mêmes écrans ici", () => {
  const n = nav();
  for (const [path, ...to] of [
    ["/prevoir", "Plan"],
    ["/prevoir?programmes", "Programmes"],
    ["/prevoir?programme=nouveau", "ProgrammeNouveau", undefined],
    ["/prevoir?programme=nouveau&modele=reprise", "ProgrammeNouveau", { modele: "reprise" }],
    ["/prevoir?programme=b1", "Programme", { id: "b1" }],
    ["/prevoir?comparer=nouveau", "Comparaison", undefined],
    ["/prevoir?comparer=nouveau&de=b1", "Comparaison", { de: "b1" }],
    ["/prevoir?comparer=s1", "Comparaison", { id: "s1" }],
    ["/objectifs", "Goals", undefined],
    ["/objectifs?objectif=g1", "Goals", { objectif: "g1" }],
    ["/objectifs?nouveau", "Goals", { nouveau: true }],
    ["/objectifs?archives", "Goals", { archives: true }],
  ] as [string, ...unknown[]][]) {
    navigateHref(n, path);
    expect(n.navigate).toHaveBeenLastCalledWith(...to);
  }
});

test("N2 : la liste des modèles du site ouvre « Mes modèles » ici ; la séance garde ses adresses", () => {
  const n = nav();
  navigateHref(n, "/training?vue=modeles");
  expect(n.navigate.mock.lastCall![0]).toBe("Modeles");
  navigateHref(n, "/training?sport=running");
  expect(n.navigate.mock.lastCall![0]).not.toBe("Modeles");
});
