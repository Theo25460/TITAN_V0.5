import type { NavigatorScreenParams } from "@react-navigation/native";
import type { StoryRequest } from "../core/shareStory";
import type { MesureId, Periode } from "../core/reponses";
import type { Structuree } from "../core/structureTypes";
import type { TrainingPayload } from "../core/types";
import type { DirectSettings } from "../lib/direct";
import type { SharedFile } from "../lib/sharedFile";

/** The three views of Progrès: Séances, Statistiques, Records. */
export type ProgressView = "sessions" | "stats" | "records";

/** The three views of Communauté, and its pages, under the names of the website's addresses (/social?vue=…). */
export type CommunityPlace = "fil" | "defis" | "clubs" | "amis" | "equipe" | "club" | "cordee" | "sortie" | "cairn";
/** What an opened link or another screen asks of Communauté. `vue`: the view or the page to show, `id` its club, cordée or outing; `epreuve` a trial of the Atlas to leave as a challenge; without it, Fil. */
export type CommunityParams = { ami?: string; guilde?: string; invitation?: string; defi?: string; rdv?: string; sheet?: "invite"; vue?: CommunityPlace; id?: string; epreuve?: string };

/** The five tabs, in the order of the bar. */
export type TabParams = {
  QG: undefined;
  /** `sport` et `periode` : un lien choisit le filtre, qui reste ensuite celui de la personne (lib/progresFiltre.ts). */
  Progress: { tab?: ProgressView; sport?: string; periode?: Periode } | undefined;
  Record: undefined;
  /** `defi`, `epreuve` : l'épreuve d'un défi de la Cordée s'ouvre sur la carte de l'Atlas (N8). */
  Adventure: { defi?: string; epreuve?: string } | undefined;
  Community: CommunityParams | undefined;
};

export type RootParams = {
  // Signed out
  Welcome: undefined;
  Login: { email?: string } | undefined;
  Signup: undefined;
  Forgot: { email?: string } | undefined;
  // Signed in
  Onboarding: undefined;
  /** Behind the portrait of every tab. */
  Profile: undefined;
  /** Behind the bell of every tab: what waits for an answer, and the good news. */
  Inbox: undefined;
  /** `partage` : le suivi dont on ouvre « Ce que mon coach voit ». */
  MyCoach: { partage?: string } | undefined;
  Tabs: NavigatorScreenParams<TabParams> | undefined;
  /** The sheet of the centre button: Nouvelle séance, over the current screen. */
  NewSession: undefined;
  /** Every sport, searched by name. `change`: opened from the form of this sport, which it replaces. */
  AllSports: { change?: string } | undefined;
  /** `replaces`: queue key of a refused session this form corrects (« Corriger et renvoyer », V1.6.1).
      B2 (R-5): `importGpx` opens the file chooser at once, or reads `file`, a file shared with TITAN (R9); `chrono` starts the form's stopwatch if it is idle.
      `routine`: id of a strength routine of the profile, whose exercises fill the form. `from`: the sport that was changed for this
      one: what was typed follows. `mode`: the view asked for; without it, the one of the last session of this sport.
      `follow`: a route of « Mes parcours » to follow, live. `prevue`: the measures of a planned session, « Déjà fait »; `cible`: they stay what was planned, the fields are empty (N2).
      `modele`: a template of « Mes modèles » (N2). */
  SessionForm: { sport: string; routine?: string; from?: string; mode?: "done" | "live"; follow?: string; duplicateOf?: string; prevue?: { minutes: number | null; km: number | null; cible?: boolean }; modele?: string; /** F18 : la séance commune que l'on fait, sa forme dite et ses cibles dans ce sport. */ ensemble?: { id: string; dit: string; structure: Structuree }; replaces?: string; importGpx?: boolean; file?: SharedFile; chrono?: boolean; note?: string };
  /** `follow`: id of a route of the private library to follow during this outing (kept on the phone for offline use). */
  GpsRecord: { sport: string; follow?: string; start?: DirectSettings };
  /** `start`: the session starts at once, with these settings. Without it the screen shows the session kept on this phone. */
  LiveSession: { sport: string; start?: DirectSettings };
  /** Les séances de musculation gardées sous un nom. */
  Routines: undefined;
  /** N2 : les modèles de séance, l'un d'eux, et son éditeur. Sans `id` : un modèle qui commence par ce sport. */
  Modeles: undefined;
  Modele: { id: string };
  ModeleEdit: { id?: string; sport?: string };
  Camp: undefined;
  /** `importGpx`: opened to import a file at once (from the planner, when no routing service exists). */
  Routes: { importGpx?: boolean } | undefined;
  /** `id`: a server route id, or the id made on this phone for a route the server has not confirmed yet. */
  Route: { id: string };
  /** V1.7.7 — planning a route (`sport` preselects the routing profile). */
  RoutePlanner: { sport?: string } | undefined;
  /** V1.7.7 — personal points and the useful points nearby. */
  Places: undefined;
  SessionResult: { eventId: string; stored?: { owner: string; payload: TrainingPayload } };
  SessionDetail: { id: string };
  /** « Partager » (before V2): the preview of a story card; the request holds only values the opening screen already shows. */
  ShareStory: StoryRequest;
  SessionEdit: { id: string };
  Journal: { sport?: string; weekStart?: number; archived?: boolean; /** N7 : les séances d'une réponse, et elles seules. */ seances?: string[] } | undefined;
  Records: undefined;
  /** L'histoire d'un record : un sport, et l'identifiant que lui donnent les règles. */
  RecordPage: { sport: string; id: string };
  /** L'ancienne page Carrière : Statistiques, depuis le début. */
  /** Une autre mesure de Progrès, en courbe et en tableau. */
  Measure: { id: MesureId };
  Compare: undefined;
  /** Comparer sur 4 semaines (gratuit), 12 ou 26 (TITAN+), ou le bilan d'un mois ou d'une année. */
  /** weeks et sport : une comparaison déjà réglée (N10, l'exemple de l'offre). sport null : tous les sports. */
  Analyse: { kind: "comparison" | "report"; weeks?: 4 | 12 | 26; sport?: string | null };
  Discipline: undefined;
  /** N7 : le laboratoire. `sport` : « tous », ou un sport ; `analyse` : une analyse, une composition gardée, ou « composer ». */
  Laboratoire: { sport?: string; analyse?: string } | undefined;
  Moments: undefined;
  /** Every goal, or the page of one (`objectif`); `nouveau`: its form, empty; `archives`: those put away. */
  Goals: { objectif?: string; nouveau?: boolean; archives?: boolean } | undefined;
  /** The planning. `ouvrir`: the sheet that plans a session is open at once, on the first free day. `semaine`: a day of the week to show. */
  Plan: { ouvrir?: "prevoir" | "demain"; /** Le sport de la feuille « demain ». */ sport?: string; /** N2 : un modèle à prévoir, son sport, son nom et ses mesures. */ modele?: { sport: string; note: string; minutes: number | null; km: number | null }; semaine?: string } | undefined;
  /** Les programmes et leurs trois questions ; `modele` : l'un des trois programmes prêts. */
  Programmes: undefined;
  ProgrammeNouveau: { modele?: string } | undefined;
  Programme: { id: string };
  /** Deux versions d'un programme : `id` une comparaison gardée, `de` le programme dont elle part. */
  Comparaison: { id?: string; de?: string } | undefined;
  /** The map of one world, opened by a link, a news item or Accueil. */
  World: { id: string };
  /** The same map with the places found on foot already open. */
  Sentiers: undefined;
  /** The notebook of the adventure. `sheet`: a link that names one of its collections. */
  Carnet: { sheet?: "badges" | "season" } | undefined;
  /** The Atlas (N5): who carries it, what is carried, what has been lived, the five sheets. */
  AtlasPersonnage: undefined;
  AtlasSac: undefined;
  AtlasHistoire: undefined;
  AtlasMonde: undefined;
  /** The hamlet that comes alive (F24). */
  Hameau: undefined;
  /** The notebook of finds and the companion (F25). */
  Trouvailles: undefined;
  /** The optional stories of a world; without `id`, the world of the map. `focus`: the part a link names. */
  Rencontres: { id?: string; focus?: "retour" | "indices" | "chroniques" } | undefined;
  Atelier: undefined;
  /** Behind the friends of Communauté. `ami`, `invitation`: what a link brought; `sheet`: opened to invite. */
  Friends: { ami?: string; invitation?: string; sheet?: "invite" } | undefined;
  /** The conversation of the team, and its settings. */
  Team: undefined;
  /** N8 : la discussion de la Cordée, et la page d'une sortie. */
  CrewTalk: undefined;
  Outing: { id: string };
  /** F15 : « Pierre après pierre », la mesure de chacun et le cairn. */
  Cairn: undefined;
  /** `rdv`: the code of a meeting's invitation link. */
  Club: { id: string; rdv?: string };
  Cordee: { id: string };
  /** `week` : le début d'une semaine. */
  Retro: { year?: number; month?: number; week?: number } | undefined;
  SaveAccount: undefined;
  Capsules: undefined;
  HistoryImport: undefined;
  Settings: undefined;
  Account: undefined;
  Password: undefined;
  DataExport: undefined;
  /** F21: the Carnet scellé. */
  MonCarnet: undefined;
  Language: undefined;
  WeekGoal: undefined;
  Privacy: undefined;
  /** N4: the list, or one zone to edit; « nouvelle » opens an empty form. */
  PrivateZones: { zone?: string } | undefined;
  /** The reminders of this phone; what is received is in Inbox. */
  Notifications: undefined;
  Sports: undefined;
  PublicCard: undefined;
  Help: undefined;
  HealthConnect: undefined;
  Steps: undefined;
  Sources: undefined;
  Garmin: undefined;
  /** `seance` : la séance dont on signale une anomalie ; sa référence part dans le message, jamais à l'écran. */
  Feedback: { seance?: { id: string; sport: string; date: string } } | undefined;
  Legal: undefined;
  About: undefined;
  /** L8 : les sportifs que ce compte accompagne ; proposer et inviter se font sur un grand écran. */
  Coach: undefined;
  /** L8 : la conversation d'un suivi, des deux côtés. */
  CoachTalk: { suivi: string; /** N9 : le message proposé à partir d'un signal ; le coach le relit et l'envoie. */ mot?: string; /** Le signal traité une fois ce message parti. */ signal?: string };
  /** coachs: opened on the Coach offers (the coach space, without one). */
  TitanPlus: { coachs?: boolean } | undefined;
  DeleteAccount: undefined;
  Pending: undefined;
};

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace ReactNavigation {
    // eslint-disable-next-line @typescript-eslint/no-empty-object-type
    interface RootParamList extends RootParams {}
  }
}
