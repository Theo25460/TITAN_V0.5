/* What lives on the website (the complete TITAN) and is not rebuilt in the Android app (the pocket companion). The phone keeps a door
   to each of them: nothing of TITAN is out of reach from the app, it just opens where it is at its best (a large screen). */
import { SITE_URL } from "./config";

export type WebFeature = { id: string; icon: "chart" | "group" | "layers" | "route" | "target"; title: string; text: string; path: string };

/* FF-11: each door lands on the section it names (#analyses on /stats, #compte on /profile, where the export lives).
   FF-06: the website's Communauté holds what the app has no screen for (factions, Panthéon, consultations, results of challenges
   shared by link). /social and /defi are claimed by the app's intent filter (app.config.ts), so that door uses the site's other address
   of the same page, /chat (a permanent redirect to /social on the server): Android does not hand it back to the app. To check on a
   device: Chrome follows the redirect without proposing the app. */
export const WEB_FEATURES: readonly WebFeature[] = [
  { id: "stats", icon: "chart", title: "Analyses et comparaisons", text: "Comparaisons entre périodes, bilans détaillés et vues sauvegardées, sur grand écran.", path: "/stats#analyses" },
  { id: "coaching", icon: "group", title: "Espace coach", text: "Suivre plusieurs sportifs, comparer et préparer des séances.", path: "/coaching" },
  { id: "communaute", icon: "group", title: "Communauté sur le site", text: "Factions, Panthéon, votes et idées, résultats des défis par lien : ce que l’application n’affiche pas.", path: "/chat#communaute-extras" },
  { id: "gpx", icon: "route", title: "Analyse d’un fichier GPX", text: "Importer une trace et lire terrain, pauses et dénivelé en détail.", path: "/training?mode=hub" },
  { id: "export", icon: "layers", title: "Exports et données complètes", text: "Tout ton journal en CSV ou JSON, depuis ton compte.", path: "/profile#compte" },
  { id: "plan", icon: "target", title: "Prévoir en détail", text: "Planifier tes semaines avec la vue calendrier complète.", path: "/prevoir" },
];

/** FF-12: the rules of the Communauté (reporting, blocking, what is not accepted), the website's official text. */
export const COMMUNITY_RULES_URL = `${SITE_URL}/regles-communaute`;
/** FF-08: where a verification request is read and answered, and a decision contested (the website's page, not claimed by the app). */
export const RECOURS_URL = `${SITE_URL}/recours#verification`;

export const webUrl = (path: string) => `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;

/** A website page opened from the app in the browser. /social is claimed by the app's intent filter (it would come straight back to
    the native Communauté), so it is opened by its other address, /chat (same page, permanent redirect on the server). */
export function siteUrl(path: string) {
  const p = path.startsWith("/") ? path : `/${path}`;
  return webUrl(p.replace(/^\/social(?:\.html)?(?=$|[/?#])/, "/chat"));
}
