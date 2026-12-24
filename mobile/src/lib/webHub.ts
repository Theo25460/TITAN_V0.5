/* What lives on the website (the complete TITAN) and is not rebuilt in the Android app (the pocket companion). The phone keeps a door
   to each of them: nothing of TITAN is out of reach from the app, it just opens where it is at its best (a large screen). */
import { getLocale, t, type Locale } from "../i18n";
import { SITE_URL } from "./config";

export type WebFeature = { id: string; icon: "chart" | "flag" | "group" | "layers" | "route" | "target"; title: string; text: string; path: string };

/* FF-11: each door lands on the section it names (#analyses on /stats, #compte on /profile, where the export lives).
   FF-06: the website's Communauté holds what the app has no screen for (creating a club, its meet-ups, the results of challenges shared by
   link); the factions and the distinctions are in the notebook of its Aventure; the votes, in the Aide. /social and /defi are claimed by
   the app's intent filter (app.config.ts), so that door uses the site's other address of the same page, /chat (a permanent redirect to
   /social on the server): Android does not hand it back to the app. To check on a device: Chrome follows the redirect without proposing
   the app. */
export const WEB_FEATURES: readonly WebFeature[] = [
  { id: "stats", icon: "chart", get title() { return t("settings.webHub.statsTitle"); }, get text() { return t("settings.webHub.statsText"); }, path: "/stats#analyses" },
  { id: "coaching", icon: "group", get title() { return t("settings.webHub.coachingTitle"); }, get text() { return t("settings.webHub.coachingText"); }, path: "/coaching" },
  { id: "communaute", icon: "group", get title() { return t("settings.webHub.communityTitle"); }, get text() { return t("settings.webHub.communityText"); }, path: "/chat" },
  { id: "aventure", icon: "flag", get title() { return t("settings.webHub.adventureTitle"); }, get text() { return t("settings.webHub.adventureText"); }, path: "/adventure#carnet" },
  { id: "gpx", icon: "route", get title() { return t("settings.webHub.gpxTitle"); }, get text() { return t("settings.webHub.gpxText"); }, path: "/training?mode=hub" },
  { id: "export", icon: "layers", get title() { return t("settings.webHub.exportTitle"); }, get text() { return t("settings.webHub.exportText"); }, path: "/profile#compte" },
  { id: "plan", icon: "target", get title() { return t("settings.webHub.planTitle"); }, get text() { return t("settings.webHub.planText"); }, path: "/prevoir" },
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

/** C2: website pages that exist in English and German, by their French path (the generator of the public pages,
    tools/lib/public-template.mjs, lists them in TRANSLATIONS). A page missing here opens in French. To be completed by the
    owner of the site once the translated pages are published, e.g.:
      // "/legal_privacy": { en: "/en/privacy", de: "/de/datenschutz" }, */
const TRANSLATED_PAGES: Record<string, Partial<Record<Exclude<Locale, "fr">, string>>> = {
  // Pages translated on the website (C2, tools/build-public-i18n.mjs). Every other page stays French.
  "/": { en: "/en/", de: "/de/" },
  "/debuter-titan": { en: "/en/getting-started", de: "/de/erste-schritte" },
  "/service": { en: "/en/support", de: "/de/hilfe" },
  "/supprimer-mon-compte": { en: "/en/delete-account", de: "/de/konto-loeschen" },
  "/legal_privacy": { en: "/en/privacy", de: "/de/datenschutz" },
};

/** The address of a website page in the app language when the site has a translated version of it, otherwise the French
    address unchanged (query and anchor kept). Used by every help and legal link of the app. */
export function localizedWebUrl(frUrl: string): string {
  const locale = getLocale();
  if (locale === "fr" || !frUrl.startsWith(SITE_URL)) return frUrl;
  const rest = frUrl.slice(SITE_URL.length);
  const cut = rest.search(/[?#]/);
  const path = (cut < 0 ? rest : rest.slice(0, cut)) || "/";
  const page = TRANSLATED_PAGES[path]?.[locale];
  return page ? `${SITE_URL}${page}${cut < 0 ? "" : rest.slice(cut)}` : frUrl;
}
