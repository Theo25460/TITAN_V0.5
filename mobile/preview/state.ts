/* Preview only: the screen and data state come from the URL hash, e.g. #World?id=aube or #QG&state=empty. */
const hash = typeof window !== "undefined" ? decodeURIComponent(window.location.hash.slice(1)) : "";
const [route, query = ""] = hash.split("?");
const params = Object.fromEntries(new URLSearchParams(query.replace(/&state=[^&]*/, "").replace(/&lang=[^&]*/, "").replace(/&soin=[^&]*/, "").replace(/&magasin=1/, "").replace(/&(texte|clavier)=[^&]*/g, "")));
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
/** #SessionResult?eventId=ordinary&trace=amis : une sortie dont le tracé peut être montré aux amis (F41) ; trace=groupe : un groupe ou un défi montre aussi ses vrais chiffres. Un dessin inventé, comme le serveur les prépare. */
export const TRACE_AMIS = ["amis", "groupe"].includes(previewState.params.trace ?? "")
  ? { km: [8.2], min: [42], elsewhere: previewState.params.trace === "groupe", whole: { v: 1, km: null, s: null, w: 1000, h: 640, lines: [[60, 640, 30, 560, 90, 470, 160, 455, 240, 380, 300, 402, 372, 300, 430, 312, 520, 190, 610, 170, 660, 80, 742, 0, 830, 42, 900, 28, 980, 120, 1000, 210, 930, 300, 860, 330, 800, 420, 690, 440, 640, 520, 540, 548, 470, 612, 380, 590, 250, 600, 180, 585, 100, 602, 60, 640]] }, cut: { v: 1, km: 7.4, s: 2280, w: 1000, h: 612, lines: [[30, 560, 90, 470, 160, 455, 240, 380, 300, 402, 372, 300, 430, 312, 520, 190, 610, 170, 660, 80, 742, 0, 830, 42, 900, 28, 980, 120, 1000, 210, 930, 300, 860, 330, 800, 420, 690, 440, 640, 520, 540, 548, 470, 612, 380, 590], [250, 600, 180, 585, 100, 602, 0, 590]] } }
  : null;
/** #Profile&soin=9 : le village ouvert, une convalescence commencée il y a neuf jours ; soin=non : ouvert, sans convalescence (« Une blessure ? », lot K). */
/** #Adventure?courrier=plus&journal=entier&jours=60 : le village de deux mois, son courrier et son album ; courrier=gratuit : sans TITAN+ ; page=2 : l'arbre ouvre cette page. */
export const COURRIER = previewState.params.courrier as "plus" | "gratuit" | undefined;
/** #Adventure?a=1&magasin=1 : les images des magasins (tools/store-screenshots.mjs). Le village ouvert, bâti par ses vraies règles, et son vrai jeu dessiné. */
export const MAGASIN = /[?&]magasin=1/.test(hash);
export const SOIN = (hash.match(/[?&]soin=(\d+|non)/) || [])[1] ?? (COURRIER || MAGASIN ? "non" : undefined);
