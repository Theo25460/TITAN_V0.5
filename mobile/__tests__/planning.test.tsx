/* L4, le Planning (PLA-01, PLA-03, PLA-04, PLA-06, PLA-07) : la semaine en sept lignes, le fait et le prévu au même endroit, le mois, la
   ligne du lundi, l'objectif et le programme en bas. Les vrais écrans et les vraies règles, sur des données inventées. */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, fireEvent, screen } from "@testing-library/react-native";
import * as RN from "react-native";
import { Prevision, Programmes } from "../src/core/planning";
import { TrainingBlock, WeekPlan, type Schedule } from "../src/core";
import type { Goal } from "../src/core/types";
import { attendre, dans, dit, ecrits, mockNav, mockRelire, monde, montrer, muscu, partir, poser, seance, textes } from "../test-fixtures/planning";

jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: null } }) } } }));
jest.mock("../src/data/auth", () => ({ useOwner: () => jest.requireActual("../test-fixtures/planning").monde.compte, useAuth: () => ({ owner: "owner-a", status: "signedIn" }) }));
jest.mock("../src/lib/network", () => ({ ...jest.requireActual("../src/lib/network"), useOnline: () => jest.requireActual("../test-fixtures/planning").monde.enLigne }));
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), useNavigation: () => jest.requireActual("../test-fixtures/planning").mockNav }));
jest.mock("../src/lib/useGpsRecording", () => ({ useGpsRecording: () => ({ rec: null }) }));
jest.mock("../src/data/live", () => ({ ...jest.requireActual("../src/data/live"), useLiveFlag: () => true, useSavedLive: () => null }));
jest.mock("../src/data/hooks", () => jest.requireActual("../test-fixtures/planning").hooks());
/* eslint-disable-next-line @typescript-eslint/no-require-imports */
const { PlanningScreen } = require("../src/screens/planning/PlanningScreen");

const LUNDI = "2026-12-21", JEU = "2026-12-24";
const o = { today: JEU };
/** Prévu : la course du mercredi (non faite), celle d'aujourd'hui, le trail de samedi. */
const PREVU = (): Schedule => {
  let s: Schedule = {};
  s = Prevision.prevoir(s, { jour: "2026-12-23", sport: "cycling", minutes: 60 }, { today: "2026-12-20" }).schedule;
  s = Prevision.prevoir(s, { jour: JEU, sport: "running", minutes: 45, note: "Fractionné" }, o).schedule;
  return Prevision.prevoir(s, { jour: "2026-12-26", sport: "trail", km: 14 }, o).schedule;
};
const FAITS = () => [muscu("2026-12-21"), seance("2026-12-22", { val: 11.3, details: { duration: 62 } })];
const ouvrir = async (params?: object) => montrer(<PlanningScreen navigation={mockNav} route={{ key: "p", name: "Plan", params }} />);
const but = (plus: object = {}) => ({ id: "g1", user_id: "owner-a", title: "100 km en décembre", metric: "distance", sport: "running", target: 100, start_date: "2026-12-01", end_date: "2026-12-31", archived_at: null, revision: 1, ...plus }) as unknown as Goal;

beforeEach(async () => { await AsyncStorage.clear(); await partir(undefined, { logs: FAITS(), prefs: { ...monde.prefs, schedule: PREVU() } }); });
afterEach(() => jest.useRealTimers());

test("PLA-01, PLA-03 : sept lignes ; chaque jour dit ce qui est fait, prévu ou libre", async () => {
  await ouvrir();
  expect([dans("planning-titre"), dit("planning-titre")]).toEqual(["21–27 décembre", "du 21 au 27 décembre"]);
  expect([dans("planning-compte"), dit("planning-compte")]).toEqual(["2 sur 5 faites", "2 sur 5 faites"]); // Changé exprès (29/12/2026) : « 2 sur 5 » seul ne disait pas de quoi.
  for (let i = 0; i < 7; i++) expect(screen.getByTestId(`planning-jour-${WeekPlan.addDays(LUNDI, i)}`)).toBeTruthy();
  expect(dit("faite-s1")).toBe("lundi 21 décembre, Musculation en salle, 1 h 05, faite");
  // Une seule mesure, la première de son sport : la durée est sur la fiche de la séance.
  expect([dit("faite-s2"), dans("faite-s2")]).toEqual(["mardi 22 décembre, Course à pied, 11,3 km, faite", "Course à pied 11,3 km"]);
  expect(dit("prevue-2026-12-21/2")).toBe("mercredi 23 décembre, Vélo, 1 h, non faite");
  expect(dit("prevue-2026-12-21/3")).toBe("jeudi 24 décembre, Fractionné, 45 min, course à pied, prévue");
  expect(dans("prevue-2026-12-21/3")).toBe("Fractionné 45 min"); // l'icône montre le sport : il ne se lit pas deux fois
  expect(dit("prevue-2026-12-21/5")).toBe("samedi 26 décembre, Trail, 14 km, prévue");
  expect(dit("repos-2026-12-25")).toBe("Prévoir une séance vendredi 25 décembre");
  fireEvent.press(screen.getByTestId("faite-s2"));
  expect(mockNav.navigate).toHaveBeenCalledWith("SessionDetail", { id: "s2" });
});

test("PLA-02 : la séance d'aujourd'hui part d'un toucher, avec sa durée pour but ; elle seule a un bouton", async () => {
  await ouvrir();
  expect(screen.getAllByText("Démarrer")).toHaveLength(1);
  expect(dit("demarrer-2026-12-21/3")).toBe("Démarrer Fractionné");
  fireEvent.press(screen.getByTestId("demarrer-2026-12-21/3"));
  expect(mockNav.navigate).toHaveBeenCalledWith("LiveSession", { sport: "running", start: expect.objectContaining({ goal: { kind: "time", value: 45 } }) });
});

test("un jour passé sans séance tient sur une ligne fine : sa date à l'écran, « Repos » pour le lecteur d'écran", async () => {
  const taille = jest.spyOn(jest.requireActual<typeof RN>("react-native"), "useWindowDimensions").mockReturnValue({ width: 390, height: 844, scale: 3, fontScale: 1 });
  poser({ logs: [FAITS()[0]!] });
  await ouvrir();
  expect(dans("planning-jour-2026-12-22").replace(/\s+/g, " ")).toBe("Mar 22");
  expect(screen.getByLabelText("mardi 22 décembre, Repos")).toBeTruthy();
  taille.mockRestore();
});

test("un jour libre propose de prévoir ; un jour passé sans séance dit seulement « Repos »", async () => {
  poser({ logs: [FAITS()[0]!] });
  await ouvrir();
  expect(dans("planning-jour-2026-12-22")).toMatch(/Repos$/);
  expect(screen.queryByTestId("repos-2026-12-22")).toBeNull();
  fireEvent.press(screen.getByTestId("repos-2026-12-25"));
  await attendre();
  expect(dans("sheet")).toMatch(/^Vendredi 25 décembre/);
  fireEvent.press(screen.getByTestId("pv-poser"));
  await attendre();
  expect(ecrits).toHaveLength(1);
  expect(Object.keys(ecrits[0]!.prefs)).toEqual(["schedule"]);
  expect(screen.getByTestId("prevue-2026-12-21/4")).toBeTruthy();
  expect(textes()).toMatch(/Prévue vendredi 25 décembre/);
});

test("PLA-06 : une séance non faite est grise ; la toucher propose de la reporter, de l'ignorer ou de la relier", async () => {
  poser({ logs: [...FAITS(), seance("2026-12-24", { id: "velo", sport: "gravel", val: 20 })] });
  await ouvrir();
  fireEvent.press(screen.getByTestId("prevue-2026-12-21/2"));
  await attendre();
  expect(dans("sheet")).toMatch(/^Déplacée \? Vélo mercredi 23 décembre, 1 h/);
  expect(screen.getByTestId("relier-velo")).toBeTruthy();
  fireEvent.press(screen.getByTestId("relier-velo"));
  await attendre();
  expect(textes()).toMatch(/C’est noté/);
  expect(ecrits.at(-1)!.prefs.schedule!.weeks[LUNDI].occ["2026-12-21/2"]).toMatchObject({ kind: "link", session: "velo" });
});

test("PLA-06 : « Reporter » ouvre le choix du jour, à partir d'aujourd'hui, et garde la mesure", async () => {
  await ouvrir();
  fireEvent.press(screen.getByTestId("prevue-2026-12-21/2"));
  await attendre();
  fireEvent.press(screen.getByTestId("dp-reporter"));
  await attendre(1500);
  expect(dans("sheet")).toMatch(/^Jeudi 24 décembre/);
  expect(screen.getByTestId("pv-mesure-min-60").props.accessibilityState).toMatchObject({ selected: true });
  fireEvent.press(screen.getByTestId("pv-poser"));
  await attendre();
  expect(dans("planning-jour-2026-12-23")).toMatch(/Repos$/);
  expect(dans("planning-jour-2026-12-24")).toMatch(/Vélo 1 h Démarrer.*Fractionné/);
});

test("PLA-06 : « Ignorer » retire cette séance-là, sans toucher aux autres", async () => {
  await ouvrir();
  fireEvent.press(screen.getByTestId("prevue-2026-12-21/2"));
  await attendre();
  fireEvent.press(screen.getByTestId("dp-ignorer"));
  await attendre();
  expect(textes()).toMatch(/Séance retirée/);
  expect(screen.queryByTestId("prevue-2026-12-21/2")).toBeNull();
  expect(screen.getByTestId("prevue-2026-12-21/5")).toBeTruthy();
});

test("les flèches changent de semaine, « Aujourd'hui » y revient", async () => {
  await ouvrir();
  expect(screen.queryByTestId("planning-ici")).toBeNull();
  fireEvent.press(screen.getByTestId("planning-apres"));
  await attendre();
  expect([dans("planning-titre"), dit("planning-titre")]).toEqual(["28 décembre – 3 janvier", "du 28 décembre au 3 janvier"]);
  expect(screen.queryByTestId("planning-compte")).toBeNull();
  fireEvent.press(screen.getByTestId("planning-ici"));
  await attendre();
  expect(dans("planning-titre")).toBe("21–27 décembre");
  fireEvent.press(screen.getByTestId("planning-avant"));
  await attendre();
  expect(dans("planning-titre")).toBe("14–20 décembre");
  expect(screen.queryByTestId("planning-programme")).toBeNull();
  expect(screen.queryByTestId("planning-nouveau-programme")).toBeNull();
});

test("le mois : chaque jour montre ses sports et ouvre sa semaine", async () => {
  await ouvrir();
  fireEvent.press(screen.getByTestId("planning-vue"));
  await attendre();
  expect(dans("planning-titre")).toBe("Décembre");
  expect(dans("planning-compte")).toBe("2 faites, 2 prévues");
  expect(dit("mois-2026-12-22")).toBe("mardi 22 décembre, Course à pied faite");
  expect(dit("mois-2026-12-26")).toBe("samedi 26 décembre, Trail prévue");
  expect(dit("mois-2026-12-23")).toBe("mercredi 23 décembre");
  fireEvent.press(screen.getByTestId("planning-apres"));
  await attendre();
  expect(dans("planning-titre")).toBe("Janvier 2027");
  fireEvent.press(screen.getByTestId("mois-2027-01-06"));
  await attendre();
  expect(dans("planning-titre")).toBe("4–10 janvier");
});

test("PLA-04 : sans rien, sept jours, un bouton et trois programmes prêts", async () => {
  await partir(undefined, {});
  await ouvrir();
  expect(screen.queryByTestId("planning-compte")).toBeNull();
  expect(dans("planning-prevoir")).toBe("Prévoir une séance");
  const modeles = Programmes.modeles({ logs: [], favoris: [], schedule: {}, today: JEU });
  expect(modeles).toHaveLength(3);
  for (const m of modeles) expect(screen.getByTestId(`modele-${m.rythme}`)).toBeTruthy();
  // Le bouton « + » ne propose plus d'objectif : la rangée est là aussi sur une semaine vide, sans second « Nouveau programme ».
  expect(screen.getByTestId("planning-nouvel-objectif")).toBeTruthy();
  expect(screen.queryByTestId("planning-nouveau-programme")).toBeNull();
  fireEvent.press(screen.getByTestId(`modele-${modeles[0]!.rythme}`));
  expect(mockNav.navigate).toHaveBeenCalledWith("ProgrammeNouveau", { modele: modeles[0]!.rythme });
});

test("en bas : l'objectif et ce qu'il devient avec les séances prévues, puis le programme", async () => {
  const p = Programmes.proposer({ sport: "running", date: "2027-01-24", fois: 2, titre: "Course, 20 km" }, { schedule: {}, logs: [], today: JEU });
  const { schedule, block } = TrainingBlock.create({}, p.input, { today: JEU });
  poser({ goals: [but(), but({ id: "g2", title: "8 séances", metric: "sessions", sport: null, target: 8, end_date: "2027-01-10" })], prefs: { ...monde.prefs, schedule } });
  await ouvrir();
  // Deux objectifs : une seule rangée, qui ouvre la liste.
  // F20 : 89 km en huit jours ne se réclament pas, la phrase dit où on en est.
  expect(dit("planning-objectif")).toBe("100 km en décembre, Encore 8 jours, 11,3 km parcourus, 1 autre objectif");
  expect(screen.queryByText("1 autre objectif")).toBeNull();
  expect(dit("planning-programme")).toBe("Course, 20 km, Commence lundi 28 décembre");
  fireEvent.press(screen.getByTestId("planning-objectif"));
  expect(mockNav.navigate).toHaveBeenLastCalledWith("Goals", undefined);
  // Un programme est posé : on n'en propose pas un second ici, la page du programme le fait.
  expect(screen.queryByTestId("planning-nouveau-programme")).toBeNull();
  fireEvent.press(screen.getByTestId("planning-programme"));
  expect(mockNav.navigate).toHaveBeenLastCalledWith("Programme", { id: block.id });
});

test("un seul objectif : sa rangée l'ouvre", async () => {
  poser({ goals: [but({ title: "40 km en décembre", target: 40 })] });
  await ouvrir();
  expect(dit("planning-objectif")).toBe("40 km en décembre, 11,3 km, encore 29 en 8 jours");
  fireEvent.press(screen.getByTestId("planning-objectif"));
  expect(mockNav.navigate).toHaveBeenLastCalledWith("Goals", { objectif: "g1" });
});

test("une séance prévue qui compte pour l'objectif dit où il en sera", async () => {
  poser({ goals: [but()], prefs: { ...monde.prefs, schedule: Prevision.prevoir({}, { jour: "2026-12-26", sport: "running", km: 14 }, o).schedule } });
  await ouvrir();
  expect(dit("planning-objectif")).toBe("100 km en décembre, Cette séance te mène à 25,3 km");
});

test("« + » ouvre tout de suite « Prévoir une séance » ; un objectif et un programme se créent en bas, d'un toucher", async () => {
  await ouvrir();
  expect(dit("planning-ajouter")).toBe("Prévoir une séance");
  fireEvent.press(screen.getByTestId("planning-ajouter"));
  await attendre(1500);
  // Le premier jour libre : aujourd'hui a déjà une séance prévue.
  expect(dans("sheet")).toMatch(/^Vendredi 25 décembre/);
  expect(dans("planning-nouvel-objectif")).toBe("Nouvel objectif");
  fireEvent.press(screen.getByTestId("planning-nouvel-objectif"));
  expect(mockNav.navigate).toHaveBeenLastCalledWith("Goals", { nouveau: true });
  expect(dans("planning-nouveau-programme")).toBe("Nouveau programme");
  fireEvent.press(screen.getByTestId("planning-nouveau-programme"));
  expect(mockNav.navigate).toHaveBeenLastCalledWith("ProgrammeNouveau", undefined);
});

test("l'Accueil ouvre directement la feuille, une seule fois", async () => {
  await ouvrir({ ouvrir: "prevoir" });
  await attendre();
  expect(dans("sheet")).toMatch(/^Vendredi 25 décembre/);
  expect(mockNav.setParams).toHaveBeenCalledWith({ ouvrir: undefined });
});

test("une semaine en pause le dit et se reprend d'un toucher", async () => {
  poser({ prefs: { ...monde.prefs, cadencePauses: [LUNDI] } });
  await ouvrir();
  expect(dans("planning-pause")).toMatch(/^Semaine en pause Reprendre$/);
  // En pause, une séance prévue n'est jamais « non faite ».
  expect(dit("prevue-2026-12-21/2")).toMatch(/, prévue$/);
  fireEvent.press(screen.getByTestId("planning-reprendre"));
  await attendre();
  expect(ecrits).toEqual([{ prefs: { cadencePauses: [] } }]);
  expect(screen.queryByTestId("planning-pause")).toBeNull();
});

test("le mois d'aujourd'hui garde ce qui parle de la semaine : la pause et les séances qui arrivent ; un autre mois, non", async () => {
  poser({ prefs: { ...monde.prefs, cadencePauses: [LUNDI] }, coverage: { complete: false, count: 2, total: null, oldest: "2026-12-10T00:00:00.000Z", newest: null, checkedAt: null, mode: "pages" } });
  await ouvrir();
  fireEvent.press(screen.getByTestId("planning-vue"));
  await attendre();
  expect(dans("planning-pause")).toMatch(/^Semaine en pause Reprendre$/);
  expect(dans("planning-partielle")).toBe("Les séances de ce mois arrivent.");
  fireEvent.press(screen.getByTestId("planning-apres"));
  await attendre();
  expect(screen.queryByTestId("planning-pause")).toBeNull();
  expect(screen.queryByTestId("planning-partielle")).toBeNull();
});

test("une semaine que ce téléphone n'a pas encore reçue le dit ; ses jours vides ne sont pas du repos", async () => {
  poser({ coverage: { complete: false, count: 2, total: null, oldest: "2026-12-10T00:00:00.000Z", newest: null, checkedAt: null, mode: "pages" } });
  await ouvrir();
  expect(screen.queryByTestId("planning-partielle")).toBeNull();
  for (let i = 0; i < 3; i++) { fireEvent.press(screen.getByTestId("planning-avant")); await attendre(50); }
  expect(dans("planning-partielle")).toBe("Les séances de cette semaine arrivent.");
});

test("sans connexion, rien n'est écrit et la feuille reste ouverte avec sa phrase", async () => {
  poser({ enLigne: false });
  await ouvrir();
  fireEvent.press(screen.getByTestId("repos-2026-12-25"));
  await attendre();
  fireEvent.press(screen.getByTestId("pv-poser"));
  await attendre();
  expect(ecrits).toHaveLength(0);
  expect(dans("pv-erreur")).toMatch(/connexion/);
  expect(screen.getByTestId("sheet")).toBeTruthy();
});

test("un autre appareil a changé le planning au même moment : la personne le lit", async () => {
  poser({ fusion: true });
  await ouvrir();
  fireEvent.press(screen.getByTestId("repos-2026-12-25"));
  await attendre();
  fireEvent.press(screen.getByTestId("pv-poser"));
  await attendre();
  expect(textes()).toMatch(/autre appareil/);
});

test.each([["refusé par le serveur", new Error("panne")], ["sans réseau ni copie", "reseau" as const]])("le journal ne se lit pas (%s) : une phrase et « Réessayer », jamais des places vides sans fin", async (_nom, panne) => {
  poser({ panne: { journal: panne } });
  await ouvrir();
  expect(textes()).toMatch(/Impossible de charger tes séances\./);
  expect(textes()).not.toMatch(/Repos|Nouveau programme/);
  fireEvent.press(screen.getByRole("button", { name: "Réessayer" }));
  expect(mockRelire).toHaveBeenCalledTimes(1);
});

test("les objectifs ne se lisent pas : le Planning le dit au lieu de proposer un premier objectif", async () => {
  poser({ panne: { objectifs: "reseau" } });
  await ouvrir();
  expect(screen.queryByTestId("planning-nouvel-objectif")).toBeNull();
  expect(dans("planning-objectifs-panne")).toBe("Impossible de charger tes objectifs. Réessayer");
  fireEvent.press(screen.getByTestId("planning-objectifs-panne"));
  expect(mockRelire).toHaveBeenCalledTimes(1);
  // Lus, et il n'y en a pas : la proposition revient.
  poser({ panne: {} });
  expect(screen.getByTestId("planning-nouvel-objectif")).toBeTruthy();
});

test("pendant le chargement, sept places vides ; un journal vide ne se dit pas avant d'être lu", async () => {
  poser({ charge: true });
  await ouvrir();
  expect(screen.queryByTestId("planning-prevoir")).toBeNull();
  expect(textes()).not.toMatch(/Repos/);
});

describe("PLA-07 : le lundi", () => {
  const lundi = async () => { await partir(new Date(2026, 11, 28, 9), { logs: FAITS(), prefs: { ...monde.prefs, schedule: PREVU() } }); };
  test("une ligne, ce jour-là seulement, jusqu'à ce qu'elle soit ouverte", async () => {
    await ouvrir();
    expect(screen.queryByTestId("planning-lundi")).toBeNull();
    screen.unmount();
    await lundi();
    await ouvrir();
    expect(dans("planning-lundi")).toBe("Semaine dernière : 2 sur 5, 2 h 07");
    fireEvent.press(screen.getByTestId("planning-lundi"));
    await attendre();
    expect(dans("sheet")).toMatch(/^Semaine dernière.*2 sur 5.*séances faites.*2 h 07.*de sport/);
    fireEvent.press(screen.getByTestId("sheet-close"));
    await attendre(1500);
    expect(screen.queryByTestId("planning-lundi")).toBeNull();
    screen.unmount();
    await montrer(<PlanningScreen navigation={mockNav} route={{ key: "p", name: "Plan" }} />);
    await attendre();
    expect(screen.queryByTestId("planning-lundi")).toBeNull();
  });
  test("une semaine sans séance n'est jamais rappelée", async () => {
    await lundi();
    poser({ logs: [] });
    await ouvrir();
    expect(screen.queryByTestId("planning-lundi")).toBeNull();
  });
});

test("rien n'est envoyé quand on ouvre et ferme sans choisir", async () => {
  await ouvrir();
  fireEvent.press(screen.getByTestId("prevue-2026-12-21/5"));
  await attendre();
  await act(async () => { fireEvent.press(screen.getByTestId("sheet-close")); });
  await attendre(1500);
  expect(ecrits).toHaveLength(0);
});
