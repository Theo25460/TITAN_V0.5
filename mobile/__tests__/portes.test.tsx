/* NAV-08 et NAV-09 : « Toutes les fonctions » et « TITAN sur le web » n'existent plus. Chaque fonction que l'annuaire nommait garde une
   porte visible dans l'application : on part de l'Accueil, on touche ce qui se voit, l'essai compte. Le site a la sienne dans
   tests/e2e/portes.e2e.mjs ; le tableau est dans docs/human-design-iii/lots/L10-fin.md. */
import { screen, within } from "@testing-library/react-native";
import type { QueryClient } from "@tanstack/react-query";
import { Linking, Platform } from "react-native";
import fs from "fs";
import path from "path";
import { ouvrirAppli, type Cible } from "../test-fixtures/appli";

const mockChoisirFichier = jest.fn(async () => ({ canceled: true }));
jest.mock("expo-document-picker", () => ({ getDocumentAsync: () => mockChoisirFichier() }));
// L'application est publiée sur Android : c'est elle que l'on compte. Un iPhone qui ne vend rien n'a pas la rangée TITAN+ du Profil (D6).
beforeEach(() => { jest.replaceProperty(Platform, "OS", "android"); });
afterEach(() => { jest.restoreAllMocks(); });

/** [ancienne entrée, ce que l'on touche dans l'ordre, l'écran où l'on arrive, ce qui s'y voit, les réponses du serveur à donner] */
type Porte = [string, Cible[], string, string?, string?, ((client: QueryClient) => unknown)?];
/** Une séance gardée sur ce téléphone, que le serveur n'a pas encore. */
const enAttente = async () => {
  const { ownerKey, writeJSON } = jest.requireActual("../src/lib/storage") as { ownerKey: (quoi: string, compte: string) => string; writeJSON: (cle: string, valeur: unknown) => Promise<void> };
  const { loadQueue } = jest.requireActual("../src/data/queue") as { loadQueue: (o: string) => Promise<unknown> };
  const id = "00000000-0000-4000-8000-000000000901";
  await writeJSON(ownerKey("queue", "owner-a"), [{ key: `owner-a:${id}`, ownerId: "owner-a", status: "pending", attempts: 0, createdAt: Date.now(), payload: { sport: "running", category: "cardio", val: 5, unit: "km", date: new Date().toISOString(), details: { duration: 25, client_event_id: id } } }]);
  await loadQueue("owner-a");
};
/** Ce compte accompagne des sportifs : le téléphone l'a retenu en ouvrant « Mon coach ». */
const estCoach = (client: QueryClient) => { client.setQueryData(["mon-coach", "owner-a"], { coaches: [], sessions: [], space: true }); };
const REGLAGES = ["tab-profile-button", "profile-settings"], AIDE = [...REGLAGES, "set-help"];
const PORTES: Porte[] = [
  // Mon sport
  ["Enregistrer une séance", ["tab-record"], "NewSession", "record-choose-sport"],
  ["Importer une séance (GPX, montre)", ["tab-record", "record-gpx"], "SessionForm"],
  ["Importer mon historique", [...REGLAGES, "set-import"], "HistoryImport"],
  ["Prévoir ma semaine", [{ nom: /^lundi/i }], "Plan"],
  ["Mes parcours et points", ["tab-progress", "seances-menu", "journal-routes"], "Routes"],
  ["Mes sports", [...REGLAGES, "set-sports"], "Sports"],
  // Progrès
  ["Séances", ["tab-progress"], "Progress", "seances-menu"],
  ["Séances en attente d’envoi", [...REGLAGES, "set-pending"], "Pending", undefined, undefined, enAttente],
  ["Statistiques", ["accueil-crete"], "Progress"],
  ["Records", ["tab-progress", "progress-view-records"], "Progress"],
  ["Depuis le début", ["tab-progress", "progress-view-stats", "progres-periode", "progres-periode-tout"], "Progress"],
  ["Objectifs", ["accueil-objectif"], "Goals"],
  ["TITAN Rétro", ["tab-profile-button", "profile-share"], "Retro"],
  ["Lettres à moi-même", ["tab-adventure", "map-carnet", "carnet-letters"], "Capsules", undefined, "Adventure"],
  ["Mes pas", ["tab-progress", "progress-view-stats", "progres-autres", "mesure-pas"], "Steps"],
  // Aventure et communauté
  ["Aventure", ["tab-adventure"], "Adventure", undefined, "Adventure"],
  ["Sentiers", ["tab-adventure", "map-carnet", "carnet-places"], "Carnet", "places-sheet", "Adventure"],
  ["Camp de base", ["tab-adventure", "map-carnet", "carnet-camp"], "Camp", undefined, "Adventure"],
  ["Communauté", ["tab-community"], "Community"],
  ["Quêtes de la semaine", ["tab-adventure"], "Adventure", undefined, "Adventure"],
  ["Événements communs", ["tab-community", "community-view-defis"], "Community"],
  ["Défis par lien", ["tab-community", "community-view-defis", "launch-lien"], "Community", "new-challenge-lien"],
  ["Atelier, personnalisation", ["tab-profile-button", "profile-atelier"], "Atelier"],
  ["TITAN+", ["tab-profile-button", "profile-subscription"], "TitanPlus"],
  ["Coaching, côté sportif", ["tab-profile-button", "profile-coach"], "MyCoach", undefined, "MyCoach"],
  ["Coaching, côté coach", ["tab-profile-button", "profile-coach-space"], "Coach", "coach-site", "Coach", estCoach],
  // Profil et compte
  ["Profil", ["tab-profile-button"], "Profile"],
  ["Fiche publique", ["tab-profile-button", "profile-card"], "PublicCard"],
  ["Réglages", REGLAGES, "Settings"],
  ["Sources connectées", [...REGLAGES, "set-sources"], "Sources"],
  ["Compte", [...REGLAGES, "set-account"], "Account"],
  ["Mes données : exporter", [...REGLAGES, "set-export"], "DataExport"],
  ["Mes données : confidentialité", [...REGLAGES, "set-privacy"], "Privacy"],
  ["Supprimer mon compte", [...REGLAGES, "set-delete"], "DeleteAccount"],
  // Aide
  ["Assistance", AIDE, "Help", "help-write"],
  ["Donner mon avis", [...AIDE, "help-write"], "Feedback"],
  ["Nouveautés et version", [...AIDE, "help-about"], "About"],
  ["Conditions et mentions", [...REGLAGES, "set-legal"], "Legal"],
  // En dernier : une séance en direct reste ensuite sur ce téléphone.
  ["Séance en direct, et avec le GPS", ["tab-record", { nom: /^Course/ }, "mode-live", "live-start"], "LiveSession"],
];

test.each(PORTES.map(([nom, ...reste]) => ({ nom, reste })))("NAV-08 : « $nom » garde sa porte dans l'application", async ({ reste: [gestes, ecran, vu, lieu, avant] }) => {
  const a = await ouvrirAppli({ lieu, avant });
  try {
    for (const g of gestes) await a.toucher(g);
  } catch (e) {
    const ids = screen.UNSAFE_root.findAll((n: { props: { testID?: string } }) => !!n.props.testID).map((n: { props: { testID?: string } }) => n.props.testID);
    throw new Error(`${(e as Error).message}\n${[...new Set(ids)].join(" ")}`);
  }
  expect(a.ecran()).toBe(ecran);
  if (gestes.includes("record-gpx")) expect(mockChoisirFichier).toHaveBeenCalled();
  if (vu) expect(a.trouver(vu)).toBeTruthy();
  expect(a.touches()).toBeLessThanOrEqual(4);
});

test("NAV-08 : une routine de musculation se recharge en deux touchers, ses séries comprises", async () => {
  const hooks = jest.requireMock("../src/data/hooks") as { usePrefs(): object };
  const { routinesOf } = jest.requireActual("../src/core/routines") as { routinesOf: (x: unknown) => unknown[] };
  const routines = routinesOf([{ id: "a", label: "Haut du corps", exercises: [{ name: "Développé couché", sets: [{ reps: 8, weight: 60 }] }] }]);
  jest.spyOn(hooks, "usePrefs").mockReturnValue({ ...hooks.usePrefs(), routines });
  const a = await ouvrirAppli();
  await a.toucher("tab-record");
  await a.toucher({ nom: /^Haut du corps/ });
  expect(a.ecran()).toBe("SessionForm");
  expect(a.touches()).toBe(2);
  expect(screen.getAllByText(/Développé couché/).length).toBeGreaterThan(0);
});

test("NAV-08 : la contestation et les votes s'ouvrent dans l'Aide du site, depuis l'Aide de l'application", async () => {
  const ouvrir = jest.spyOn(Linking, "openURL").mockResolvedValue(true);
  const a = await ouvrirAppli();
  for (const g of [...AIDE, "help-contest"]) await a.toucher(g);
  expect(ouvrir).toHaveBeenLastCalledWith(expect.stringMatching(/\/recours/));
  await a.toucher("help-center");
  expect(ouvrir).toHaveBeenLastCalledWith(expect.stringMatching(/\/service/));
});

/* Les anciens liens. Aucun rappel d'une version publiée n'en porte (toutes les adresses jamais programmées : seance, plan, progres, capsules,
   seance-live) ; un raccourci gardé, un message ou une page peuvent encore les donner. */
const defis = () => screen.getByTestId("community-challenges"), aide = () => screen.getByTestId("help-search");
const depuisLeDebut = () => within(screen.getByTestId("progres-periode")).getByText("Depuis le début");
test.each([
  ["titan://evenements", "Community", defis],
  ["titan://fonctions", "Help", aide],
  ["titan://guide", "Help", aide],
  ["https://titan-app.fr/fonctions", "Help", aide],
  ["titan://carriere", "Progress", depuisLeDebut],
] as const)("NAV-09, NAV-10 : %s ouvre l'écran d'aujourd'hui, application fermée ou ouverte, et le retour mène à l'Accueil", async (lien, ecran, vu) => {
  const a = await ouvrirAppli({ lien });
  expect(a.ecran()).toBe(ecran);
  expect(vu()).toBeTruthy();
  expect(await a.retour()).toBe(true);
  expect(a.ecran()).toBe("QG");
  await a.recevoir(lien);
  expect(a.ecran()).toBe(ecran);
  expect(vu()).toBeTruthy();
  expect(await a.retour()).toBe(true);
  expect(a.ecran()).toBe("QG");
});

test("NAV-09, NAV-10 : aucun annuaire ni « TITAN sur le web » dans l'application, et aucun écran ne se dit moins complet que le site", () => {
  const src = path.join(__dirname, "../src");
  const files = (fs.readdirSync(src, { recursive: true }) as string[]).filter((f) => /\.tsx?$/.test(f)).map((f) => [f, fs.readFileSync(path.join(src, f), "utf8")] as const);
  const avec = (r: RegExp) => files.filter(([, s]) => r.test(s)).map(([f]) => f);
  expect(avec(/FonctionsScreen|WebHubScreen|EventsScreen|CareerScreen|WEB_FEATURES|TitanDirectory|\bDirectory\b/)).toEqual([]);
  expect(avec(/name="(Fonctions|WebHub|Events|Career|Guide)"/)).toEqual([]);
  expect(avec(/TITAN sur le (web|site)|TITAN au complet|toutes les fonctions/i)).toEqual([]);
});
