/* Preview only: the screen and data state come from the URL hash, e.g. #World?id=aube or #QG&state=empty. */
const hash = typeof window !== "undefined" ? decodeURIComponent(window.location.hash.slice(1)) : "";
const [route, query = ""] = hash.split("?");
const params = Object.fromEntries(new URLSearchParams(query.replace(/&state=[^&]*/, "").replace(/&lang=[^&]*/, "").replace(/&(texte|clavier)=[^&]*/g, "")));
const state = (hash.match(/[?&]state=([a-z]+)/) || [])[1] || "full";

export const AUTH_SCREENS = ["Welcome", "Login", "Signup", "Forgot"];
export const previewState = {
  route: (route.split("&")[0] || "QG") as string,
  /** C2: language of the capture (`&lang=en|de`), applied by preview/boot.ts before any screen loads. */
  lang: ((hash.match(/[?&]lang=(fr|en|de)\b/) || [])[1] || "fr") as "fr" | "en" | "de",
  params: params as Record<string, string>,
  empty: state === "empty" || state === "new",
  fresh: state === "new", // account never onboarded
  loading: state === "loading",
  visitor: ["visitor", "guest"].includes(params.eventId ?? ""),
  signedOut: AUTH_SCREENS.includes(route.split("&")[0]),
};
/** #Hameau?journal=entier, #Profile?journal=encore ou =panne : le hameau et le personnage, avec un journal entier, encore en route ou illisible. */
export const JOURNAL = previewState.params.journal as "entier" | "encore" | "panne" | undefined;
/** #Trouvailles?journal=entier&jours=40&sports=running,swimming : autant de journées actives, un sport après l'autre. #SessionResult?eventId=derniere&journal=entier&jours=14 : la fin de la dernière. */
export const JOURS = previewState.params.jours === undefined ? null : Number(previewState.params.jours);
export const SPORTS_JOURS = (previewState.params.sports ?? "running").split(",");
/** #Analyse?kind=comparison, &state=refus : le serveur simulé des analyses (test-fixtures/analyses.ts) ne répond qu'à son propre compte. */
export const ANALYSE = previewState.route === "Analyse";
export const REFUS = state === "refus";
export const OWNER = ANALYSE ? "00000000-0000-4000-8000-000000000123" : "owner-a";
/** #Progress?tab=stats&sport=golf&carnet=reperes : les huit sports de tests/fixtures/reperes.cjs, un par réponse du repère de sport (F6). */
export const REPERES = previewState.params.carnet === "reperes";
