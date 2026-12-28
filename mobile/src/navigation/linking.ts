import { getActionFromState, getStateFromPath, type LinkingOptions } from "@react-navigation/native";
import * as Notifications from "expo-notifications";
import { Linking } from "react-native";
import type { RootParams } from "./types";
import { communityAnchor } from "../lib/communityPlace";
import { parseCallback } from "../lib/googleAuth";
import { isShareUrl, shareArrived } from "../lib/sharedFile";

const urlOf = (r: Notifications.NotificationResponse | null) => {
  const url = r?.notification.request.content.data?.url;
  // The Monday recap is in Planning since L3. A phone still holds the one its previous version scheduled.
  if (url === "titan://progres") return "titan://plan";
  return typeof url === "string" && url.startsWith("titan://") ? url : null;
};

/* A link that opens the application on a tab puts Accueil behind it: the way back leads there, not out of the application. The tabs only know
   where one comes from through their history, so the link writes it. An application already open has its own. */
type Etat = NonNullable<ReturnType<typeof getStateFromPath>>;
const sansAccueil = (state: Etat): Etat => {
  const tabs = state.routes[0], inner = tabs?.state, last = inner?.routes.at(-1);
  return state.routes.length === 1 && tabs?.name === "Tabs" && last ? ({ ...state, routes: [{ ...tabs, state: { routes: [last] } }] } as Etat) : state;
};
const avecAccueil = (state: Etat | undefined): Etat | undefined => {
  const tabs = state?.routes[0], last = tabs?.state?.routes.at(-1);
  if (state?.routes.length !== 1 || tabs?.name !== "Tabs" || !last || last.name === "QG") return state;
  return { ...state, routes: [{ ...tabs, state: { index: 1, routes: [{ name: "QG", key: "QG" }, last], history: [{ type: "route", key: "QG" }] } }] } as Etat;
};

/** The screen of a path. */
const chemin: typeof getStateFromPath = (path, options) => {
  // A live notification posted by an older version carries no sport: the record tab, where the live session is one tap away.
  if (/^\/?seance-live\/?(?:[?#].*)?$/.test(path)) return getStateFromPath("/seance", options);
  // With a sport, the screen shows the session in progress on this phone: the link says nothing else, only « Démarrer » starts one.
  const live = /^\/*seance-live\/+([^/?#]+)/.exec(path);
  if (live) return getStateFromPath(`/seance-live/${live[1]}`, options);
  // The launcher shortcut « Séances »: the view of the Progrès tab, with its menu and the sport already chosen.
  if (/^\/?journal\/?(?:#.*)?$/.test(path)) return getStateFromPath("/progres?tab=sessions", options);
  // The launcher shortcut « Progrès » has always opened the statistics.
  if (/^\/?progres\/?(?:#.*)?$/.test(path)) return getStateFromPath("/progres?tab=stats", options);
  // Screens that no longer exist: what is shared by all of TITAN is in Communauté, the career is a period of Statistiques, and the
  // directory of functions gave way to the Aide.
  if (/^\/?evenements\/?(?:[?#].*)?$/.test(path)) return getStateFromPath("/communaute?vue=defis", options);
  if (/^\/?carriere\/?(?:[?#].*)?$/.test(path)) return getStateFromPath("/progres?tab=stats&periode=tout", options);
  if (/^\/?(?:fonctions|guide)(?:\.html)?\/?(?:[?#].*)?$/.test(path)) return getStateFromPath("/aide", options);
  // An anchor of the adventure names a screen of its own; any other one is the map.
  const adventure = /^\/?aventure\/?(?:\?[^#]*)?#(.*)$/.exec(path);
  if (adventure) return getStateFromPath(/^(sentiers|carnet|rencontres)$/.test(adventure[1]!) ? `/${adventure[1]}` : "/aventure", options);
  // The website's community page is the invitation landing: same query, native Community screen.
  // An anchor (#defis, #amis, #inviter…) names the view, as on the website, unless the query already asks something.
  const social = /^\/?social(?:\.html)?\/?(\?[^#]*)?(?:#(.*))?$/.exec(path);
  if (social) return getStateFromPath(`/communaute${social[1] || communityAnchor(social[2])}`, options);
  // V1.8.1: a challenge or Grande Cordée invitation (/defi?t=<64 hex>) opens Communauté › Défis with its native card. Anything else
  // in the query is dropped; a malformed token still lands on the Community screen, which says the link is unavailable.
  const defi = /^\/?defi(?:\.html)?\/?\?(?:[^#]*&)?t=([^&#]*)/.exec(path);
  if (defi) return getStateFromPath(`/communaute?defi=${encodeURIComponent(decodeURIComponent(defi[1]))}`, options);
  return getStateFromPath(path, options);
};

/** titan:// links (local reminders, shortcuts) and verified invitation links https://titan-app.fr/social?ami=…|guilde=… (AUD-12)
    and https://titan-app.fr/defi?t=… (V1.8.1). Only /social and /defi are claimed by the Android intent filter: every other website
    link stays on the website. */
export const linking: LinkingOptions<RootParams> = {
  prefixes: ["titan://", "https://titan-app.fr"],
  config: {
    // A link that opens a screen of the stack puts the tabs under it: the way back leads to Accueil, not out of the application.
    initialRouteName: "Tabs",
    screens: {
      Tabs: { screens: { QG: "qg", Progress: "progres", Record: "seance", Adventure: "aventure", Community: "communaute" } },
      Profile: "profil",
      Inbox: "notifications",
      Journal: "journal",
      Modeles: "modeles",
      Sentiers: "sentiers",
      Carnet: "carnet",
      Rencontres: "rencontres",
      Goals: "objectifs",
      Plan: "plan",
      Programmes: "programmes",
      ProgrammeNouveau: "programme/nouveau",
      Programme: "programme/:id",
      Retro: "retro",
      Capsules: "capsules",
      Atelier: "atelier",
      Settings: "reglages",
      Garmin: "garmin",
      Help: "aide",
      Coach: "coach",
      // The live session notification (B2): the screen restores the session in progress on this phone.
      LiveSession: "seance-live/:sport",
    },
  },
  getStateFromPath: (path, options) => avecAccueil(chemin(path, options)),
  // A link or a notification arrives in the middle of anything: a letter being written, a route being drawn, a live session. It is laid above
  // it, and the way back leads there again. Without this the tabs would come forward by closing every screen above them, text included.
  getActionFromState(state, options) {
    const action = getActionFromState(sansAccueil(state), options);
    return action?.type === "NAVIGATE" && action.payload.name === "Tabs" ? { ...action, payload: { ...action.payload, pop: false } } : action;
  },
  async getInitialURL() {
    const url = await Linking.getInitialURL();
    // A file shared with TITAN opens the form by itself (SharedFileGate).
    if (isShareUrl(url)) return null;
    // The auth provider consumes the OAuth callback; it is not a navigable screen.
    if (url && !parseCallback(url)) return url;
    return urlOf(Notifications.getLastNotificationResponse());
  },
  subscribe(listener) {
    const a = Linking.addEventListener("url", ({ url }) => {
      if (isShareUrl(url)) shareArrived();
      else if (!parseCallback(url)) listener(url);
    });
    const b = Notifications.addNotificationResponseReceivedListener((r) => {
      const url = urlOf(r);
      if (url) listener(url);
    });
    return () => {
      a.remove();
      b.remove();
    };
  },
};
