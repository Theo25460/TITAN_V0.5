/* The addresses of the website that the application opens in the browser: the help, the legal pages, and the few things done there. */
import { getLocale, type Locale } from "../i18n";
import { SITE_URL } from "./config";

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
