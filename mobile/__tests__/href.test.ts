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
