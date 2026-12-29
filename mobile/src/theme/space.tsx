import { createContext, useContext, type ReactNode } from "react";
import { spaces, type SpaceId, type SpaceTheme } from "./tokens";

/* Every screen belongs to one space of the app; the space gives its colour to the header field, the primary button, the selected
   chip, the links. A screen pushed on the stack keeps the colour of the space it was opened from by its route, so a person always
   knows where they are: lime is « I record », azure is « I measure », moss is the adventure, chalk is me, coral is the others. */
const ROUTE_SPACE: Record<string, SpaceId> = {
  QG: "qg", Tabs: "qg", Welcome: "qg", Login: "qg", Signup: "qg", Forgot: "qg", Onboarding: "qg",
  Record: "seance", NewSession: "seance", AllSports: "seance", SessionForm: "seance", Routines: "seance", Modeles: "seance", Modele: "seance", ModeleEdit: "seance", GpsRecord: "seance", LiveSession: "seance", SessionResult: "seance", SessionEdit: "seance", Routes: "seance", Route: "seance", Pending: "seance", RoutePlanner: "seance", Places: "seance", ShareStory: "seance",
  Progress: "progres", Journal: "progres", Records: "progres", Measure: "progres", RecordPage: "progres", Compare: "progres", Analyse: "progres", Discipline: "progres", Laboratoire: "progres", Moments: "progres", Goals: "progres", Plan: "progres", Programmes: "progres", ProgrammeNouveau: "progres", Programme: "progres", Comparaison: "progres", SessionDetail: "progres", Retro: "progres", Steps: "progres",
  Adventure: "aventure", World: "aventure", Sentiers: "aventure", Camp: "aventure", Carnet: "aventure", AtlasPersonnage: "aventure", AtlasSac: "aventure", AtlasHistoire: "aventure", AtlasMonde: "aventure", Hameau: "aventure", Trouvailles: "aventure", Rencontres: "aventure",
  Profile: "profil", Atelier: "profil", PublicCard: "profil", Capsules: "profil", Settings: "profil", Account: "profil", Privacy: "profil", PrivateZones: "profil", Notifications: "profil", Sports: "profil",
  Help: "profil", HealthConnect: "profil", Sources: "profil", Garmin: "profil", Feedback: "profil", Legal: "profil", About: "profil", TitanPlus: "profil",
  DeleteAccount: "profil", SaveAccount: "profil", HistoryImport: "profil",
  Community: "cercle", Friends: "cercle", Team: "cercle", CrewTalk: "cercle", Outing: "cercle", Cairn: "cercle", Club: "cercle", Cordee: "cercle", Inbox: "qg", MyCoach: "cercle", Coach: "cercle", CoachTalk: "cercle", Password: "profil", DataExport: "profil", MonCarnet: "profil", Language: "profil", WeekGoal: "profil",
};

export function spaceOfRoute(name: string | undefined): SpaceTheme {
  return spaces[(name && ROUTE_SPACE[name]) || "qg"];
}

const SpaceContext = createContext<SpaceTheme>(spaces.qg);

export function SpaceProvider({ space, children }: { space: SpaceTheme | SpaceId; children: ReactNode }) {
  return <SpaceContext.Provider value={typeof space === "string" ? spaces[space] : space}>{children}</SpaceContext.Provider>;
}

/** The space the component is drawn in (the cyan of Accueil outside any screen: dialogs, toasts). */
export const useSpace = () => useContext(SpaceContext);
