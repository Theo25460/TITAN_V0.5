/* L4, les objectifs (PLA-08 à PLA-11) : la liste, la page d'un objectif, la feuille qui en crée un, l'archive et son retour. Mêmes règles
   qu'avant : le compte et sa révision, 50 objectifs, une distance en kilomètres, rien sans connexion. */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { fireEvent, screen } from "@testing-library/react-native";
import type { Goal } from "../src/core/types";
import { setLocaleForTests } from "../src/i18n";
import { attendre, dans, dit, ecrits, mockNav, mockRelire, monde, montrer, muscu, objectifsEcrits, partir, poser, seance, textes } from "../test-fixtures/planning";

jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: null } }) } } }));
jest.mock("../src/data/auth", () => ({ useOwner: () => jest.requireActual("../test-fixtures/planning").monde.compte, useAuth: () => ({ owner: "owner-a", status: "signedIn" }) }));
jest.mock("../src/lib/network", () => ({ ...jest.requireActual("../src/lib/network"), useOnline: () => jest.requireActual("../test-fixtures/planning").monde.enLigne }));
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), useNavigation: () => jest.requireActual("../test-fixtures/planning").mockNav }));
jest.mock("../src/data/hooks", () => jest.requireActual("../test-fixtures/planning").hooks());
/* eslint-disable-next-line @typescript-eslint/no-require-imports */
const { ObjectifsScreen } = require("../src/screens/planning/ObjectifsScreen");

const ouvrir = async (params?: object) => montrer(<ObjectifsScreen navigation={mockNav} route={{ key: "g", name: "Goals", params }} />);
const toucher = async (id: string, ms = 700) => { fireEvent.press(screen.getByTestId(id)); await attendre(ms); };
const but = (plus: object = {}) => ({ id: "g1", user_id: "owner-a", title: "100 km en décembre", metric: "distance", sport: "running", target: 100, start_date: "2026-12-01", end_date: "2026-12-31", archived_at: null, revision: 3, ...plus }) as unknown as Goal;
/** 72 km : six courses de 12. */
const COURSES = () => [2, 5, 9, 12, 16, 22].map((j) => seance(`2026-12-${String(j).padStart(2, "0")}`, { val: 12, details: { duration: 62 } }));

beforeEach(async () => { await AsyncStorage.clear(); await partir(undefined, { logs: COURSES(), goals: [but()] }); });
afterEach(() => jest.useRealTimers());

test("PLA-09 : la page dit ce qui est fait, puis ce qu'il reste en séances comme d'habitude", async () => {
  await ouvrir({ objectif: "g1" });
  expect(textes()).toMatch(/100 km en décembre 72 km sur 100/);
  expect(dans("objectif-phrase")).toBe("Encore 28 km en 8 jours : 3 séances comme d’habitude.");
  expect(dit("chart")).toMatch(/^(Dans le rythme|Un rythme régulier serait à \d+ km|.* d’avance sur un rythme régulier)$/);
  // Cinq séances, puis toutes.
  expect(screen.getAllByTestId(/^seance-/)).toHaveLength(5);
  await toucher("objectif-toutes");
  expect(screen.getAllByTestId(/^seance-/)).toHaveLength(6);
  await toucher("seance-s6");
  expect(mockNav.navigate).toHaveBeenCalledWith("SessionDetail", { id: "s6" });
});

test("au départ d'un objectif, un écart qui s'arrondit à zéro se dit « Dans le rythme », jamais « 0 séance »", async () => {
  const debut = async (jour: number, logs: ReturnType<typeof seance>[]) => {
    screen.unmount();
    await partir(new Date(2026, 11, jour, 12), { logs, goals: [but({ metric: "sessions", target: 12, sport: null })] });
    await ouvrir({ objectif: "g1" });
    return dit("chart");
  };
  await ouvrir({ objectif: "g1" });
  expect(await debut(1, [])).toBe("Dans le rythme");
  expect(await debut(2, [])).toBe("Un rythme régulier serait à 1 séance");
  expect(await debut(2, [seance("2026-12-02")])).toBe("Dans le rythme");
  expect(await debut(6, [seance("2026-12-02"), seance("2026-12-03")])).toBe("Dans le rythme");
});

test("une cible à virgule se lit entière, sur la page comme dans la liste", async () => {
  poser({ goals: [but({ target: 72.5 }), but({ id: "g2", title: "Un semi", target: 21.1, start_date: "2026-12-01", end_date: "2026-12-06" })] });
  await ouvrir({ objectif: "g1" });
  expect(textes()).toMatch(/72 km sur 72,5/);
  expect(dans("objectif-phrase")).toMatch(/^Encore 500 m en 8 jours/);
  screen.unmount();
  await ouvrir();
  expect(dans("objectif-g2")).toMatch(/24 km sur 21,1/);
});

test("PLA-10 : aucune règle d'XP sur ces écrans", async () => {
  await ouvrir({ objectif: "g1" });
  expect(textes()).not.toMatch(/XP|expérience/i);
  screen.unmount();
  await ouvrir({ nouveau: true });
  await attendre();
  expect(textes()).not.toMatch(/XP|expérience/i);
});

test("la page mène à une séance dans le sport de l'objectif", async () => {
  poser({ goals: [but({ sport: "trail" })] });
  await ouvrir({ objectif: "g1" });
  await toucher("objectif-prevoir");
  expect(dans("sheet")).toMatch(/^Jeudi 24 décembre/);
  expect(screen.getByTestId("pv-sport-trail").props.accessibilityState).toMatchObject({ checked: true });
  await toucher("pv-poser");
  expect(ecrits).toHaveLength(1);
});

test("atteint, terminé, à venir : la page dit l'état et propose la suite", async () => {
  poser({ goals: [but({ target: 60 })] });
  await ouvrir({ objectif: "g1" });
  expect(dans("objectif-phrase")).toBe("Objectif atteint.");
  await toucher("objectif-nouvel");
  expect(dans("sheet")).toMatch(/^Nouvel objectif/);
  screen.unmount();
  poser({ goals: [but({ end_date: "2026-12-20" })] });
  await ouvrir({ objectif: "g1" });
  expect(dans("objectif-phrase")).toBe("Terminé le 20 décembre.");
  await toucher("objectif-recommencer");
  await toucher("oj-enregistrer");
  expect(objectifsEcrits[0]).toEqual({ old: null, fields: expect.objectContaining({ metric: "distance", target: 100, sport: "running", start_date: "2026-12-24", end_date: "2027-01-12" }) });
  screen.unmount();
  poser({ goals: [but({ start_date: "2027-01-01", end_date: "2027-01-31" })] });
  await ouvrir({ objectif: "g1" });
  expect(dans("objectif-phrase")).toBe("Commence le 1er janvier.");
  expect(screen.queryByTestId("chart")).toBeNull();
});

test("des minutes : une séance sans durée ne compte pas, et l'écran le dit", async () => {
  poser({ goals: [but({ title: "10 h de sport", metric: "minutes", sport: null, target: 600 })], logs: [muscu("2026-12-20", 90), seance("2026-12-21", { details: {} })] });
  await ouvrir({ objectif: "g1" });
  expect(textes()).toMatch(/1 h 30 sur 10 h/);
  expect(textes()).toMatch(/1 séance sans durée ne compte pas/);
});

test("la liste : en cours par échéance, puis terminés, puis les archivés sur une ligne", async () => {
  poser({ goals: [but({ id: "loin", title: "Loin", end_date: "2027-02-01" }), but(), but({ id: "fini", title: "Fini", start_date: "2026-11-01", end_date: "2026-11-30" }), but({ id: "range", title: "Rangé", archived_at: "2026-12-10T10:00:00.000Z" })] });
  await ouvrir();
  expect(screen.getAllByTestId(/^objectif-(loin|g1|fini|range)$/).map((r) => r.props.testID)).toEqual(["objectif-g1", "objectif-loin", "objectif-fini"]);
  expect(dit("objectif-g1")).toMatch(/^100 km en décembre, 72 km, encore 28 en 8 jours$/);
  expect(dit("objectif-fini")).toBe("Fini, Pas atteint : 0 km sur 100");
  expect(dans("objectifs-archives")).toBe("Archivés 1 objectif");
  fireEvent.press(screen.getByTestId("objectif-g1"));
  expect(mockNav.push).toHaveBeenLastCalledWith("Goals", { objectif: "g1" });
  fireEvent.press(screen.getByTestId("objectifs-archives"));
  expect(mockNav.push).toHaveBeenLastCalledWith("Goals", { archives: true });
});

test("PLA-11 : sans objectif, quatre propositions, la première dans le sport le plus pratiqué", async () => {
  poser({ goals: [], logs: [...COURSES(), muscu("2026-12-20")] });
  await ouvrir();
  expect(screen.getAllByTestId(/^modele-/).map((r) => dit(r.props.testID))).toEqual(["100 km de course, En 30 jours", "12 jours de sport, En 4 semaines", "10 h de sport, En 30 jours", "8 séances de sport, En 4 semaines"]);
  await toucher("modele-0");
  expect(screen.getByTestId("oj-nom").props.value).toBe("100 km de course");
  await toucher("oj-enregistrer");
  expect(objectifsEcrits).toEqual([{ old: null, fields: { title: "100 km de course", metric: "distance", target: 100, sport: "running", start_date: "2026-12-24", end_date: "2027-01-22" } }]);
  expect(textes()).toMatch(/Objectif créé/);
});

test("la feuille : la mesure, le nombre, la période ; le nom se propose jusqu'à ce qu'il soit écrit", async () => {
  poser({ goals: [] });
  await ouvrir({ nouveau: true });
  await attendre();
  expect(mockNav.setParams).toHaveBeenCalledWith({ nouveau: undefined });
  expect(dans("sheet")).toMatch(/^Nouvel objectif/);
  await toucher("oj-mesure-sessions");
  fireEvent.changeText(screen.getByTestId("oj-target"), "12");
  await toucher("oj-periode-mois");
  expect(screen.getByTestId("oj-nom").props.value).toBe("12 séances de sport en décembre");
  await toucher("oj-sport");
  await toucher("oj-sport-running", 1500);
  expect(screen.getByTestId("oj-nom").props.value).toBe("12 séances de course en décembre");
  fireEvent.changeText(screen.getByTestId("oj-nom"), "Mon décembre");
  fireEvent.changeText(screen.getByTestId("oj-target"), "14");
  expect(screen.getByTestId("oj-nom").props.value).toBe("Mon décembre");
  await toucher("oj-enregistrer");
  expect(objectifsEcrits[0]!.fields).toEqual({ title: "Mon décembre", metric: "sessions", target: 14, sport: "running", start_date: "2026-12-01", end_date: "2026-12-31" });
});

test("ce qui est refusé, à son champ : le nombre, un nombre entier, une distance sans kilomètres, l'ordre des dates", async () => {
  poser({ goals: [] });
  await ouvrir({ nouveau: true });
  await attendre();
  await toucher("oj-enregistrer");
  expect(dans("oj-target-error")).toBe("Écris un nombre au-dessus de zéro.");
  fireEvent.changeText(screen.getByTestId("oj-target"), "1000001");
  await toucher("oj-enregistrer");
  expect(dans("oj-target-error")).toBe("Un million au maximum.");
  await toucher("oj-mesure-days");
  fireEvent.changeText(screen.getByTestId("oj-target"), "4,5");
  await toucher("oj-enregistrer");
  expect(dans("oj-target-error")).toBe("Écris un nombre entier.");
  // La protection d'avant : une distance se compte dans un sport en kilomètres.
  await toucher("oj-mesure-distance");
  await toucher("oj-sport");
  await toucher("oj-sport-autre", 1500);
  fireEvent.changeText(screen.getByTestId("pv-recherche"), "yoga");
  await attendre();
  await toucher("pv-tous-yoga", 1500);
  await toucher("oj-enregistrer");
  expect(dans("oj-sport-error")).toBe("La distance se mesure avec un sport en kilomètres.");
  expect(objectifsEcrits).toHaveLength(0);
});

test("cinquante objectifs en cours : la limite se dit avant l'envoi", async () => {
  poser({ goals: Array.from({ length: 50 }, (_, i) => but({ id: `g${i}` })) });
  await ouvrir({ nouveau: true });
  await attendre();
  fireEvent.changeText(screen.getByTestId("oj-target"), "10");
  await toucher("oj-enregistrer");
  expect(dans("oj-erreur")).toBe("Tu as déjà 50 objectifs en cours. Archives-en un.");
  expect(objectifsEcrits).toHaveLength(0);
});

test("modifier garde la révision ; un objectif changé ailleurs n'est pas écrasé", async () => {
  await ouvrir({ objectif: "g1" });
  await toucher("objectif-menu");
  await toucher("objectif-menu-modifier", 1500);
  expect(screen.getByTestId("oj-target").props.value).toBe("100");
  fireEvent.changeText(screen.getByTestId("oj-target"), "120");
  // Le nom avait été écrit : il ne change pas tout seul.
  expect(screen.getByTestId("oj-nom").props.value).toBe("100 km en décembre");
  poser({ refus: Object.assign(new Error("conflit"), { code: "CONFLICT" }) });
  await toucher("oj-enregistrer");
  expect(dans("oj-erreur")).toBe("Cet objectif a changé sur un autre appareil. Rouvre-le.");
  poser({ refus: null });
  await toucher("oj-enregistrer");
  expect(objectifsEcrits).toEqual([{ old: expect.objectContaining({ id: "g1", revision: 3 }), fields: expect.objectContaining({ target: 120 }) }]);
  expect(textes()).toMatch(/Objectif modifié/);
});

test("archiver se fait d'un toucher et s'annule ; l'annulation part de la ligne reçue", async () => {
  await ouvrir({ objectif: "g1" });
  await toucher("objectif-menu");
  await toucher("objectif-menu-archiver");
  expect(objectifsEcrits).toHaveLength(1);
  expect(objectifsEcrits[0]).toMatchObject({ old: { id: "g1", revision: 3 }, fields: { archived_at: expect.any(String) } });
  expect(textes()).toMatch(/Objectif archivé/);
  expect(mockNav.setParams).toHaveBeenCalledWith({ objectif: undefined, archives: undefined });
  await toucher("toast-action");
  expect(objectifsEcrits[1]).toMatchObject({ old: { id: "g1", revision: 4 }, fields: { archived_at: null } });
});

test("les archivés : la liste, puis la page qui restaure", async () => {
  poser({ goals: [but({ archived_at: "2026-12-10T10:00:00.000Z" })] });
  await ouvrir({ archives: true });
  expect(screen.getByTestId("objectif-g1")).toBeTruthy();
  screen.unmount();
  await ouvrir({ objectif: "g1" });
  expect(dans("objectif-phrase")).toBe("Archivé.");
  await toucher("objectif-restaurer");
  expect(objectifsEcrits[0]).toMatchObject({ fields: { archived_at: null } });
  expect(textes()).toMatch(/Objectif restauré/);
});

test("sans connexion, rien ne part et la feuille le dit", async () => {
  poser({ enLigne: false, goals: [] });
  await ouvrir({ nouveau: true });
  await attendre();
  fireEvent.changeText(screen.getByTestId("oj-target"), "10");
  await toucher("oj-enregistrer");
  expect(dans("oj-erreur")).toBe("Pas de réseau. Réessaie dès qu’il revient.");
  expect(objectifsEcrits).toHaveLength(0);
});

test.each([[undefined], [{ objectif: "g1" }]])("les objectifs ne se lisent pas, sans réseau ni copie : la phrase, « Réessayer », et rien d'un débutant (%j)", async (params) => {
  poser({ panne: { objectifs: "reseau" } });
  await ouvrir(params);
  expect(textes()).toMatch(/Impossible de charger tes objectifs\./);
  expect(textes()).not.toMatch(/n’existe plus|jours de sport/);
  fireEvent.press(screen.getByRole("button", { name: "Réessayer" }));
  expect(mockRelire).toHaveBeenCalledTimes(1);
});

test("un objectif qui n'existe plus ramène à la liste", async () => {
  await ouvrir({ objectif: "inconnu" });
  await attendre();
  expect(textes()).toMatch(/Cet objectif n’existe plus/);
  expect(mockNav.setParams).toHaveBeenCalledWith({ objectif: undefined, archives: undefined });
});

test("en allemand, un nombre de jours s'accorde après « in » et « von »", async () => {
  await partir(undefined, { logs: COURSES(), goals: [but({ id: "g2", title: "12 Tage", metric: "days", sport: null, target: 12 }), but()] });
  setLocaleForTests("de");
  await ouvrir({ objectif: "g2" });
  expect(textes()).toMatch(/6 von 12 Tagen/);
  expect(dans("objectif-phrase")).toMatch(/^Noch 6 Tage in 8 Tagen\b/);
  screen.unmount();
  await ouvrir({ objectif: "g1" });
  expect(dans("objectif-phrase")).toMatch(/^Noch 28 km in 8 Tagen\b/);
});

test("en anglais et en allemand, un nom se propose dans la langue", async () => {
  for (const [langue, attendu] of [["en", /running/i], ["de", /Laufen/]] as const) {
    setLocaleForTests(langue);
    poser({ goals: [] });
    await ouvrir();
    expect(dit("modele-0")).toMatch(attendu);
    screen.unmount();
  }
});
void monde;
