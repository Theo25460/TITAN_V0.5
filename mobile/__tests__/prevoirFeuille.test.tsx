/* L4, la feuille « Prévoir » (PLA-02) et le bilan du lundi (PLA-07), dans le vrai Planning : ce que la personne choisit, ce qui s'écrit dans
   son planning, ce qui est refusé. Les protections des anciens essais « semaine type », « déplacer » et « bilan » sont rejouées ici. */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { fireEvent, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { TrainingBlock, WeekPlan, WeekReview, type Schedule } from "../src/core";
import { Prevision } from "../src/core/planning";
import { setLocaleForTests } from "../src/i18n";
import { spaces } from "../src/theme/tokens";
import { attendre, dans, dit, ecrits, mockNav, monde, montrer, partir, poser, seance, textes } from "../test-fixtures/planning";

jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: null } }) } } }));
jest.mock("../src/data/auth", () => ({ useOwner: () => jest.requireActual("../test-fixtures/planning").monde.compte, useAuth: () => ({ owner: "owner-a", status: "signedIn" }) }));
jest.mock("../src/lib/network", () => ({ ...jest.requireActual("../src/lib/network"), useOnline: () => jest.requireActual("../test-fixtures/planning").monde.enLigne }));
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), useNavigation: () => jest.requireActual("../test-fixtures/planning").mockNav }));
jest.mock("../src/lib/useGpsRecording", () => ({ useGpsRecording: () => ({ rec: null }) }));
jest.mock("../src/data/live", () => ({ ...jest.requireActual("../src/data/live"), useLiveFlag: () => true, useSavedLive: () => null }));
jest.mock("../src/data/hooks", () => jest.requireActual("../test-fixtures/planning").hooks());
/* eslint-disable-next-line @typescript-eslint/no-require-imports */
const { PlanningScreen } = require("../src/screens/planning/PlanningScreen");

const LUNDI = "2026-12-21";
const ouvrir = async () => montrer(<PlanningScreen navigation={mockNav} route={{ key: "p", name: "Plan" }} />);
const toucher = async (id: string, ms = 700) => { fireEvent.press(screen.getByTestId(id)); await attendre(ms); };
const libelle = () => dans("pv-poser");
const planning = () => monde.prefs.schedule;
const lire = (jour: string) => Prevision.semaine(WeekPlan.week(planning(), monde.logs, { week: jour, today: "2026-12-24", zone: null, pauses: monde.prefs.cadencePauses }), monde.logs, { today: "2026-12-24", zone: null }).jours[WeekPlan.dayIndex(jour)]!.prevues;

beforeEach(async () => { await AsyncStorage.clear(); await partir(undefined, { logs: [seance("2026-12-22", { val: 10, details: { duration: 60 } })] }); });
afterEach(() => jest.useRealTimers());

test("PLA-02 : quatre touchers au plus ; la mesure d'habitude est déjà choisie, le bouton dit ce qu'il fait", async () => {
  await ouvrir();
  await toucher("repos-2026-12-25");
  expect(screen.getByTestId("pv-sport-running").props.accessibilityState).toMatchObject({ checked: true });
  expect(screen.getByTestId("pv-mesure-min-60").props.accessibilityState).toMatchObject({ selected: true });
  expect(libelle()).toBe("Prévoir 1 h de course");
  await toucher("pv-mesure-km-10");
  expect(libelle()).toBe("Prévoir 10 km de course");
  // Un second toucher retire la mesure : une séance peut se prévoir sans elle.
  await toucher("pv-mesure-km-10");
  expect(libelle()).toBe("Prévoir : Course");
  await toucher("pv-poser");
  expect(lire("2026-12-25")).toEqual([expect.objectContaining({ sport: "running", minutes: null, km: null, etat: "avenir" })]);
});

test("un autre sport reprend son habitude ; une mesure écrite à la main reste, sauf des kilomètres sans objet", async () => {
  await ouvrir();
  await toucher("repos-2026-12-25");
  await toucher("pv-autre");
  fireEvent.changeText(screen.getByTestId("pv-minutes"), "50");
  fireEvent.changeText(screen.getByTestId("pv-km"), "7,5");
  expect(libelle()).toBe("Prévoir 7,5 km de course");
  await toucher("pv-tous");
  fireEvent.changeText(screen.getByTestId("pv-recherche"), "yoga");
  await attendre();
  await toucher("pv-tous-yoga");
  expect(screen.queryByTestId("pv-km")).toBeNull();
  expect(screen.getByTestId("pv-sport-yoga").props.accessibilityState).toMatchObject({ checked: true });
  expect(libelle()).toBe("Prévoir 50 min de yoga");
  await toucher("pv-poser");
  expect(lire("2026-12-25")).toEqual([expect.objectContaining({ sport: "yoga", minutes: 50, km: null })]);
});

test("une mesure hors limite est refusée à son champ, avec sa phrase ; rien n'est écrit", async () => {
  await ouvrir();
  await toucher("repos-2026-12-25");
  await toucher("pv-autre");
  fireEvent.changeText(screen.getByTestId("pv-minutes"), "3");
  await toucher("pv-poser");
  expect(dans("pv-minutes-error")).toBe("Une durée entre 5 et 600 minutes.");
  fireEvent.changeText(screen.getByTestId("pv-minutes"), "30");
  expect(screen.queryByTestId("pv-minutes-error")).toBeNull();
  fireEvent.changeText(screen.getByTestId("pv-km"), "1000");
  await toucher("pv-poser");
  expect(dans("pv-km-error")).toBe("Une distance entre 0,1 et 999 km.");
  expect(ecrits).toHaveLength(0);
});

test("chaque semaine : la séance revient tous les vendredis ; la retirer demande laquelle", async () => {
  await ouvrir();
  await toucher("repos-2026-12-25");
  expect(textes()).toMatch(/Tous les vendredis/);
  await toucher("pv-chaque");
  fireEvent.changeText(screen.getByTestId("pv-note"), "Fractionné");
  await toucher("pv-poser");
  expect(textes()).toMatch(/Prévue chaque vendredi/);
  await toucher("planning-apres");
  const id = screen.getByTestId(/^prevue-2026-12-28/).props.testID;
  expect(dit(id)).toBe("vendredi 1er janvier, Fractionné, 1 h, course à pied, prévue");
  await toucher(id);
  await toucher("pv-retirer");
  expect(dans("pv-retirer-toutes")).toBe("Chaque vendredi");
  await toucher("pv-retirer-une", 1500);
  expect(lire("2027-01-01")).toEqual([]);
  expect(lire("2027-01-08")).toHaveLength(1);
  await toucher("planning-ici");
  await toucher(screen.getByTestId(/^prevue-2026-12-21/).props.testID);
  await toucher("pv-retirer");
  await toucher("pv-retirer-toutes", 1500);
  expect(lire("2026-12-25")).toEqual([]);
  expect(lire("2027-01-08")).toEqual([]);
});

test("changer le jour d'une séance prévue la déplace, sans toucher à la semaine habituelle", async () => {
  // Le même geste que l'ancien « Déplacer » : la course du vendredi passe au samedi, cette semaine seulement.
  poser({ prefs: { ...monde.prefs, schedule: { friday: { sport: "running", minutes: 45 } } as Schedule } });
  await ouvrir();
  await toucher("prevue-2026-12-21/4");
  await toucher("pv-chaque");
  await toucher("pv-jour");
  await toucher("picker-day-26");
  await toucher("picker-ok");
  expect(dans("sheet")).toMatch(/^Samedi 26 décembre/);
  await toucher("pv-poser");
  expect(lire("2026-12-25")).toEqual([]);
  expect(lire("2026-12-26")).toEqual([expect.objectContaining({ sport: "running", minutes: 45 })]);
  expect(lire("2027-01-01")).toEqual([expect.objectContaining({ sport: "running", minutes: 45 })]);
  expect(WeekPlan.typeDays(planning())[4]).toMatchObject({ sport: "running", minutes: 45 });
});

test("chaque semaine, un jour déjà pris : la séance habituelle est nommée ; la remplacer, ou prévoir une seule fois", async () => {
  const avec = { friday: { sport: "swimming", minutes: 30 } } as Schedule;
  poser({ prefs: { ...monde.prefs, schedule: avec } });
  await ouvrir();
  const remplir = async () => { await toucher("planning-ajouter"); await toucher("pv-jour"); await toucher("picker-day-25"); await toucher("picker-ok"); await toucher("pv-chaque"); await toucher("pv-poser"); };
  await remplir();
  expect(textes()).toMatch(/Chaque vendredi, c’est déjà natation/);
  expect(ecrits).toHaveLength(0);
  await toucher("pv-place-une", 1500);
  expect(lire("2026-12-25").map((p) => p.sport).sort()).toEqual(["running", "swimming"]);
  expect(lire("2027-01-01").map((p) => p.sport)).toEqual(["swimming"]);
  await remplir();
  await toucher("pv-place-remplacer", 1500);
  expect(lire("2027-01-01").map((p) => p.sport)).toEqual(["running"]);
});

test("dans une semaine de programme, « Répéter chaque semaine » n'est pas proposé ; ailleurs, la phrase prévient", async () => {
  const cree = TrainingBlock.create({}, { title: "Tenir", start: "2026-12-28", weeks: [0, 1, 2].map(() => ({ days: [null, { sport: "running", minutes: 40, note: "" }, null, null, null, null, null] })), intent: "" } as never, { today: "2026-12-24", at: "2026-12-24T08:00:00.000Z", logs: [], pauses: [], zone: null });
  poser({ prefs: { ...monde.prefs, schedule: cree.schedule } });
  await ouvrir();
  await toucher("planning-apres");
  await toucher("repos-2026-12-31");
  expect(screen.queryByTestId("pv-chaque")).toBeNull();
  await toucher("sheet-close");
  await toucher("planning-ici");
  await toucher("repos-2026-12-25");
  await toucher("pv-chaque");
  await toucher("pv-poser");
  expect(textes()).toMatch(/Prévue chaque vendredi, sauf pendant ton programme/);
});

test("« Annuler » juste après : la séance retirée revient", async () => {
  poser({ prefs: { ...monde.prefs, schedule: Prevision.prevoir({}, { jour: "2026-12-25", sport: "running", minutes: 45 }, { today: "2026-12-24", at: "2026-12-24T08:00:00.000Z" }).schedule } });
  await ouvrir();
  await toucher("prevue-2026-12-21/4");
  await toucher("pv-retirer", 1500);
  expect(lire("2026-12-25")).toEqual([]);
  await toucher("toast-action", 1500);
  expect(lire("2026-12-25")).toHaveLength(1);
});

test("la feuille garde la couleur du Planning, pas celle de l'Accueil", async () => {
  // Une feuille est posée hors de la page : sans sa propre couleur, elle prenait celle de l'Accueil.
  await ouvrir();
  await toucher("repos-2026-12-25");
  const fond = (id: string) => JSON.stringify(StyleSheet.flatten(screen.getByTestId(id).props.style));
  expect(fond("pv-poser")).toContain(spaces.progres.accent);
  // F39 (changé exprès) : tous les espaces ont maintenant la même encre, l'Aventure comprise. La feuille la garde hors de la page.
  expect(new Set(Object.values(spaces).map((x) => x.accent)).size).toBe(1);
});

test("les jours passés ne se choisissent pas", async () => {
  await ouvrir();
  await toucher("repos-2026-12-25");
  await toucher("pv-jour");
  expect(screen.getByTestId("picker-day-23").props.accessibilityState).toMatchObject({ disabled: true });
});

test("en anglais et en allemand, la feuille parle la langue de l'application", async () => {
  setLocaleForTests("en");
  await ouvrir();
  await toucher("repos-2026-12-25");
  expect(libelle()).toMatch(/^Plan 1 ?h of running$/i);
  screen.unmount();
  setLocaleForTests("de");
  await ouvrir();
  await toucher("repos-2026-12-25");
  expect(libelle()).toMatch(/Laufen/);
});

describe("PLA-07 : trois choix pour la semaine qui commence", () => {
  /** Quatre semaines où la course du mardi est faite le jeudi. */
  const GLISSE = () => [1, 2, 3, 4].map((k) => seance(WeekPlan.addDays("2026-12-24", -7 * (k - 1)), { val: 8 }));
  const TYPE = { tuesday: { sport: "running", minutes: 45 }, saturday: { sport: "cycling", minutes: 90 } } as Schedule;
  const lundi = async () => {
    let schedule = TYPE;
    for (const k of [0, 1, 2, 3]) { const w = WeekPlan.addDays(LUNDI, -7 * k); schedule = WeekPlan.decide(schedule, `${w}/1`, { kind: "move", day: WeekPlan.addDays(w, 3) }, { today: WeekPlan.addDays(w, 3), at: `${WeekPlan.addDays(w, 3)}T08:00:00.000Z` }); }
    await partir(new Date(2026, 11, 28, 9), { logs: GLISSE(), prefs: { ...monde.prefs, schedule } });
    await ouvrir();
    await toucher("planning-lundi");
  };
  test("le constat, la proposition, l'aperçu ; fermer n'écrit rien", async () => {
    await lundi();
    expect(dans("bilan-constat")).toMatch(/^Course du mardi : déplacée 4 fois en 4 semaines\.$/);
    expect(screen.getByTestId("bilan-enregistrer").props.accessibilityState).toMatchObject({ disabled: true });
    await toucher("bilan-move");
    expect(screen.getByTestId("bilan-de-1").props.accessibilityState).toMatchObject({ selected: true });
    expect(screen.getByTestId("bilan-vers-3").props.accessibilityState).toMatchObject({ selected: true });
    expect(dans("bilan-apercu")).toMatch(/^Course : jeudi au lieu de mardi, (chaque semaine|cette semaine)\.$/);
    await toucher("bilan-keep");
    expect(dans("bilan-apercu")).toBe("Rien ne change.");
    await toucher("sheet-close", 1500);
    expect(ecrits).toHaveLength(0);
  });
  test("déplacer cette semaine seulement : le planning suit, et le choix s'annule d'ici", async () => {
    await lundi();
    await toucher("bilan-move");
    const chaque = screen.getByTestId("bilan-chaque");
    if (chaque.props.accessibilityState.checked) await toucher("bilan-chaque");
    expect(dans("bilan-apercu")).toBe("Course : jeudi au lieu de mardi, cette semaine.");
    await toucher("bilan-enregistrer", 1500);
    expect(ecrits).toHaveLength(1);
    expect(Object.keys(ecrits[0]!.prefs).sort()).toEqual(["cadencePauses", "schedule"]);
    expect(ecrits[0]!.prefs.schedule!.reviews[LUNDI].action).toMatchObject({ kind: "move", from: 1, to: 3, scope: "next" });
    expect(WeekPlan.typeDays(planning())[1]).toMatchObject({ sport: "running" });
    expect(dans(`choix-${LUNDI}`)).toMatch(/^Course : jeudi au lieu de mardi Choisi lundi Annuler$/);
    await toucher(`choix-annuler-${LUNDI}`);
    expect(screen.queryByTestId(`choix-${LUNDI}`)).toBeNull();
    expect(WeekReview.adjustments(planning(), { week: "2026-12-28", today: "2026-12-28" })).toHaveLength(0);
    expect(textes()).toMatch(/Choix annulé/);
  });
  test("faire une pause s'écrit avec le choix, en une fois ; « Reprendre » annule les deux", async () => {
    await lundi();
    await toucher("bilan-pause");
    expect(dans("bilan-apercu")).toBe("Cette semaine ne compte pas dans ta régularité.");
    await toucher("bilan-enregistrer", 1500);
    expect(ecrits).toHaveLength(1);
    expect(ecrits[0]!.prefs.cadencePauses).toEqual(["2026-12-28"]);
    expect(ecrits[0]!.prefs.schedule!.reviews[LUNDI].action).toMatchObject({ kind: "pause" });
    expect(dans("planning-pause")).toMatch(/^Semaine en pause/);
    await toucher("planning-reprendre");
    expect(ecrits).toHaveLength(2);
    expect(ecrits[1]!.prefs.cadencePauses).toEqual([]);
    expect(ecrits[1]!.prefs.schedule!.reviews[LUNDI].undone).toBeTruthy();
    expect(screen.queryByTestId("planning-pause")).toBeNull();
  });
  test("un refus du serveur garde la feuille ouverte et le choix", async () => {
    await lundi();
    await toucher("bilan-keep");
    poser({ refus: Object.assign(new Error("Network request failed")) });
    await toucher("bilan-enregistrer");
    expect(dans("bilan-erreur").length).toBeGreaterThan(5);
    expect(screen.getByTestId("bilan-keep").props.accessibilityState).toMatchObject({ checked: true });
  });
  test("peu de recul : aucun constat, aucun jour proposé d'office", async () => {
    await partir(new Date(2026, 11, 28, 9), { logs: [seance("2026-12-22")], prefs: { ...monde.prefs, schedule: TYPE } });
    await ouvrir();
    await toucher("planning-lundi");
    expect(screen.queryByTestId("bilan-constat")).toBeNull();
    await toucher("bilan-voir", 1500);
    expect(dans("planning-titre")).toBe("21–27 décembre");
  });
});

test("N2 : prévoir un modèle ouvre la feuille de demain à son nom, avec son sport et sa durée ; rien n'est posé avant le bouton", async () => {
  await montrer(<PlanningScreen navigation={mockNav} route={{ key: "p", name: "Plan", params: { ouvrir: "demain", modele: { sport: "cycling", note: "Enchaînement", minutes: 85, km: null } } }} />);
  await attendre();
  expect(lire("2026-12-25")).toEqual([]);
  await toucher("pv-poser");
  expect(lire("2026-12-25")).toEqual([expect.objectContaining({ sport: "cycling", minutes: 85, km: null, note: "Enchaînement" })]);
});
