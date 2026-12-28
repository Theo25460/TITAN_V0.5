/* NAV-08 et NAV-09 : « Toutes les fonctions » et « TITAN sur le web » n'existent plus. Chaque fonction que l'annuaire nommait garde une
   porte visible dans l'application : on part de l'Accueil, on touche ce qui se voit, l'essai compte. Le site a la sienne dans
   tests/e2e/portes.e2e.mjs ; les tableaux sont dans docs/human-design-iii/lots/L10-fin.md et docs/human-design-iii/FONCTIONS.md. */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { screen, within } from "@testing-library/react-native";
import type { QueryClient } from "@tanstack/react-query";
import { Linking, Platform } from "react-native";
import fs from "fs";
import path from "path";
import { ouvrirAppli, type Cible } from "../test-fixtures/appli";
import { ownerKey } from "../src/lib/storage";

const mockChoisirFichier = jest.fn(async () => ({ canceled: true }));
jest.mock("expo-document-picker", () => ({ getDocumentAsync: () => mockChoisirFichier() }));
// L'application est publiée sur Android : c'est elle que l'on compte. Un iPhone qui ne vend rien n'a pas la rangée TITAN+ du Profil (D6).
beforeEach(async () => {
  jest.replaceProperty(Platform, "OS", "android");
  // Progrès s'ouvre sur la dernière vue choisie : chaque essai part d'un téléphone qui n'en a choisi aucune.
  await AsyncStorage.removeItem(ownerKey("progress-view", "owner-a"));
});
afterEach(() => { jest.restoreAllMocks(); });

/** [ancienne entrée, ce que l'on touche dans l'ordre, l'écran où l'on arrive, ce qui s'y voit, les réponses du serveur à donner] */
type Porte = [string, Cible[], string, string?, string?, ((client: QueryClient) => unknown)?];
/** Une séance gardée sur ce téléphone, que le serveur n'a pas encore. */
const enAttente = async () => {
  const { writeJSON } = jest.requireActual("../src/lib/storage") as { writeJSON: (cle: string, valeur: unknown) => Promise<void> };
  const { loadQueue } = jest.requireActual("../src/data/queue") as { loadQueue: (o: string) => Promise<unknown> };
  const id = "00000000-0000-4000-8000-000000000901";
  await writeJSON(ownerKey("queue", "owner-a"), [{ key: `owner-a:${id}`, ownerId: "owner-a", status: "pending", attempts: 0, createdAt: Date.now(), payload: { sport: "running", category: "cardio", val: 5, unit: "km", date: new Date().toISOString(), details: { duration: 25, client_event_id: id } } }]);
  await loadQueue("owner-a");
};
/** Ce compte accompagne des sportifs : le téléphone l'a retenu en ouvrant « Mon coach ». */
const estCoach = (client: QueryClient) => { client.setQueryData(["mon-coach", "owner-a"], { coaches: [], sessions: [], space: true }); };
/** Un jour de repos, dans la semaine de l'Accueil : il ouvre le Planning. Un jour déjà fait ouvre sa séance, et ce n'est pas le même selon le jour où l'essai tourne. */
const REPOS = { nom: /^\S+ \d+, (?:aujourd’hui, )?repos/ };
/** Rien de prévu aujourd'hui : l'Accueil propose alors de refaire la dernière séance. Les données d'exemple prévoient une course le lundi. */
const sansPrevu = () => {
  const hooks = jest.requireMock("../src/data/hooks") as { usePrefs(): object };
  jest.spyOn(hooks, "usePrefs").mockReturnValue({ ...hooks.usePrefs(), schedule: {} });
};
const REGLAGES = ["tab-profile-button", "profile-settings"], AIDE = [...REGLAGES, "set-help"];
const PORTES: Porte[] = [
  // Mon sport
  ["Enregistrer une séance", ["tab-record"], "NewSession", "record-choose-sport"],
  ["Importer une séance (GPX, montre)", ["tab-record", "record-gpx"], "SessionForm"],
  ["Importer mon historique", [...REGLAGES, "set-import"], "HistoryImport"],
  ["Prévoir ma semaine", [REPOS], "Plan"],
  ["Mes parcours et points", ["tab-progress", "seances-menu", "journal-routes"], "Routes"],
  ["Mes sports", [...REGLAGES, "set-sports"], "Sports"],
  // Progrès
  ["Séances", ["tab-progress"], "Progress", "seances-menu"],
  ["Séances en attente d’envoi", [...REGLAGES, "set-pending"], "Pending", undefined, undefined, enAttente],
  ["Statistiques", ["tab-progress", "progress-view-stats"], "Progress"],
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

/* « Où va chaque fonction » (docs/human-design-iii/FONCTIONS.md) : les lignes de la mission que l'annuaire ne nommait pas. Mêmes règles : depuis
   l'Accueil, on touche ce qui se voit, et le nombre de touchers est celui du tableau. */
type Suite = NonNullable<Parameters<typeof ouvrirAppli>[0]> & { absent?: Cible[] };
const HIER = "publication-p0000000-0000-4000-8000-000000000034", CARNET = ["tab-adventure", "map-carnet"], STATS = ["tab-progress", "progress-view-stats"], COURSE = ["tab-record", "sport-running"];
const DEFIS = ["tab-community", "community-view-defis"], CLUBS = ["tab-community", "community-view-clubs"], AVENTURE = { lieu: "Adventure" };
const donne = (data: unknown) => () => ({ data });
const saison = { current: { id: "s1", name: "Saison des neiges", rules: "Chaque jour de sport compte.", startsOn: "2026-12-01", endsOn: "2026-12-31", state: "running", participants: 12, joined: false, myMinutes: 0, myDays: 0 }, archive: [] };
const club = { id: "k", name: "Run Lyon 7", description: "Le jeudi soir", role: "member", members: 14, code: null, announcements: [{ id: "a", body: "Sortie jeudi 19 h", at: "2026-12-14" }], trophies: [] };
/** Le serveur répond pour l'agenda, la saison et la rencontre dans les deux cas : seul le drapeau décide de ce qui se voit. */
const duClub = { titan_club_my_v1: donne([club]), titan_club_agenda_v1: donne({ canCreate: false, upcoming: [], past: [] }), titan_club_season_v1: donne({ canCreate: false, current: null, last: null }), titan_club_match_v1: donne({ canPropose: false, current: null, last: null }) };
const lot = { id: "b1", source: "strava", fileName: "activities.csv", startedAt: "2026-12-01T09:00:00Z", finishedAt: "2026-12-01T09:01:00Z", state: "done", imported: 208, linked: 0, known: 4, ignored: 0 };
/** [la ligne de la mission, ce que l'on touche dans l'ordre, l'écran où l'on arrive, ce qui s'y voit, ce qui n'est pas en production] */
const FONCTIONS: [string, Cible[], string, Cible, Suite?][] = [
  ["Déjà faite, la saisie", COURSE, "SessionForm", "distance"],
  ["Refaire, depuis l'Accueil", ["accueil-refaire"], "SessionForm", "session-save", { avant: sansPrevu }],
  ["Refaire, en tête de la feuille Séance", ["tab-record", "repeat-running"], "SessionForm", "session-save"],
  ["Refaire, depuis le détail d'une séance", [HIER, "detail-refaire"], "SessionForm", "session-save"],
  ["Résultat, un seul écran", ["tab-record", "repeat-running", "session-save"], "SessionResult", "result"],
  ["Images à partager, depuis le résultat", ["tab-record", "repeat-running", "session-save", "result-share"], "ShareStory", "story-preview"],
  ["Sortie GPS, dans « En direct » d'un sport de plein air", [...COURSE, "mode-live"], "SessionForm", "direct-measures"],
  ["L'intention, dans les réglages de la séance", [...COURSE, "mode-live", "direct-settings"], "SessionForm", "direct-intent-atteindre"],
  ["Suivre un parcours, dans les réglages de la séance", [...COURSE, "mode-live", "direct-settings", "direct-follow-pick"], "Routes", "routes-plan"],
  ["Calendrier des séances", ["tab-progress", "seances-calendrier"], "Progress", "calendrier-avant"],
  ["Calendrier du Planning, le mois", [REPOS, "planning-vue"], "Plan", "planning-mois"],
  ["Archives", ["tab-progress", "seances-menu", "journal-archives"], "Journal", "seance-00000000-0000-4000-8000-000000000007"],
  ["Comparer deux périodes", [...STATS, "mesure-comparer"], "Compare", "progression-periods"],
  ["Bilan du mois ou de l'année", [...STATS, "mesure-bilan"], "Analyse", "analyse-bilan"],
  ["Analyse par discipline", [...STATS, "progres-autres", "mesure-discipline"], "Discipline", "discipline-analysis"],
  ["Laboratoire de performances", [...STATS, "progres-autres", "mesure-laboratoire"], "Laboratoire", "laboratoire", { drapeaux: { "screens.laboratoire": true } }],
  ["Autres mesures, le laboratoire fermé", [...STATS, "progres-autres"], "Progress", "mesure-discipline", { absent: ["mesure-laboratoire"] }],
  ["Laboratoire, les séances d'une réponse", [...STATS, "progres-autres", "mesure-laboratoire", "labo-analyse-rythme", "labo-seances"], "Journal", "seance-p0000000-0000-4000-8000-000000000025", { drapeaux: { "screens.laboratoire": true } }],
  ["Images de la période, depuis Statistiques", [...STATS, "progres-partager"], "Progress", "partager-mois"],
  ["Choisir ses quatre chiffres", [...STATS, "choisir-totaux"], "Progress", "choix-total-seances"],
  ["Niveau par sport", ["tab-profile-button", "profile-level"], "Profile", { texte: "Niveau par sport" }],
  ["Jours visés par semaine", [...REGLAGES, "set-week-goal"], "WeekGoal", "week-goal-3"],
  ["« Répéter chaque semaine »", [REPOS, "planning-ajouter"], "Plan", "pv-chaque"],
  ["Programme", [REPOS, "planning-nouveau-programme"], "ProgrammeNouveau", "pr-proposition"],
  ["Carnet", CARNET, "Carnet", "carnet-lines", AVENTURE],
  ["Échelle des grades", [...CARNET, "carnet-rank"], "Carnet", "ranks-sheet", AVENTURE],
  ["Rencontres", [...CARNET, "carnet-encounters"], "Rencontres", "encounters-page", AVENTURE],
  ["Saison", [...CARNET, "carnet-season"], "Carnet", "season-sheet", { ...AVENTURE, serveur: { titan_season_v1: donne(saison) } }],
  ["Insignes", [...CARNET, "carnet-badges"], "Carnet", "badges-sheet", AVENTURE],
  ["Mission et gardien", ["tab-adventure"], "Adventure", "mission-session", AVENTURE],
  ["Quêtes de la semaine, la feuille", ["tab-adventure", "mission-quests"], "Adventure", "quests-sheet", AVENTURE],
  ["Moments", ["tab-community"], "Community", "community-feed"],
  ["Amis, demandes et code", ["tab-community", "tab-friends-button"], "Friends", "community-invite"],
  ["Classement entre amis", ["tab-community", "tab-friends-button", "friends-board-ranking"], "Friends", "ranking", { lieu: "Community", drapeaux: { "screens.ranking": true }, serveur: { titan_ranking_v1: donne({ optedIn: false }) } }],
  ["Défi face à face", [...DEFIS, "launch-face"], "Community", "new-challenge-face"],
  ["Binôme", [...DEFIS, "launch-ensemble", "open-duo"], "Community", "duo-invite", { lieu: "Community", drapeaux: { "screens.buddy": true }, serveur: { titan_buddy_v1: donne({ status: "none", friends: [{ id: "f1", name: "Léa" }] }) } }],
  ["Grande Cordée, en petit groupe", [...DEFIS, "launch-ensemble", "cordee-new"], "Community", "cordee-form", { lieu: "Community", drapeaux: { "screens.cordee": true }, serveur: { titan_cordees_v1: donne({ cordees: [], titles: [] }) } }],
  ["Ton équipe, la discussion", [...CLUBS, "team-open"], "Team", "guild-message", { lieu: "Community" }],
  ["Clubs, « Tes clubs »", CLUBS, "Community", "club-k", { lieu: "Community", serveur: { titan_club_my_v1: donne([club]) } }],
  ["Page d'un club, drapeaux fermés : ni agenda, ni saison, ni rencontre", [...CLUBS, "club-k"], "Club", { texte: "14 membres" }, { lieu: "Community", serveur: duClub, absent: [/^club-(agenda|season|match)/, { texte: /Agenda|Saison|Rencontre/ }] }],
  ["Page d'un club, l'agenda, drapeau ouvert", [...CLUBS, "club-k"], "Club", "club-agenda-k", { lieu: "Community", drapeaux: { "screens.club_agenda": true }, serveur: duClub, absent: [/^club-(season|match)/] }],
  ["Page d'un club, la saison, drapeau ouvert", [...CLUBS, "club-k"], "Club", "club-season-k", { lieu: "Community", drapeaux: { "screens.club_season": true }, serveur: duClub, absent: [/^club-(agenda|match)/] }],
  ["Page d'un club, la rencontre, drapeau ouvert", [...CLUBS, "club-k"], "Club", "club-match-k", { lieu: "Community", drapeaux: { "screens.club_match": true }, serveur: duClub, absent: [/^club-(agenda|season)/] }],
  ["Rappels", [...REGLAGES, "set-notifications"], "Notifications", { texte: "Rappel d’entraînement" }],
  ["Animations : le réglage du téléphone est suivi", REGLAGES, "Settings", "set-animations"],
  ["« Imports précédents »", [...REGLAGES, "set-import"], "HistoryImport", { texte: /activities\.csv/ }, { lieu: "HistoryImport", serveur: { titan_import_batches_v1: donne({ batches: [lot] }) } }],
  ["La cloche, à la place de « Depuis ta dernière visite »", ["tab-inbox-button"], "Inbox", "inbox-challenge-c2"],
  ["Demande de l'équipe, une ligne en haut de l'Accueil", [], "QG", "qg-review", { lieu: "Adventure", serveur: { titan_my_verification_requests_v1: donne({ open: 1, requests: [] }), titan_my_review_state_v1: donne({ account: { suspended: false }, excludedSessions: [] }) } }],
  ["Images à partager, depuis le détail", [HIER, "detail-share"], "ShareStory", "story-preview"],
];
test.each(FONCTIONS.map(([nom, gestes, ecran, vu, suite]) => ({ nom, n: gestes.length, gestes, ecran, vu, suite })))("Où va chaque fonction : $nom, $n toucher(s)", async ({ gestes, ecran, vu, suite: { absent = [], ...options } = {} }) => {
  const a = await ouvrirAppli(options);
  const dit = (e: unknown) => new Error(`${(e as Error).message}\n${[...new Set(screen.UNSAFE_root.findAll((n: { props: { testID?: string } }) => !!n.props.testID).map((n: { props: { testID?: string } }) => n.props.testID))].join(" ")}`);
  try {
    for (const g of gestes) await a.toucher(g);
    expect(a.ecran()).toBe(ecran);
    expect(a.trouver(vu)).toBeTruthy();
  } catch (e) { throw dit(e); }
  for (const x of absent) expect(() => a.trouver(x)).toThrow(/Rien à toucher/);
});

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
