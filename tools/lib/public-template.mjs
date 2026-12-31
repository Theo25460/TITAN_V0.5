// Le gabarit commun des pages publiques (HUMAN DESIGN III, L9) : le cadre, puis trois mises en page, « vitrine », « guide » et « legal »
// (css/titan/public.css). Les images du produit viennent de tools/lib/public-images.mjs.
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { CESURES } from "../content/cesures.mjs";
import { pageDuJour } from "./etat-commercial.mjs";

const sandbox = { window: {}, globalThis: {} };
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
for (const file of ["js/app/icons.js", "js/app/sport-icons.js", "js/renaissance-catalog.js", "js/core/effort.js"]) vm.runInContext(readFileSync(file, "utf8"), sandbox);
const W = sandbox.window;
export const icon = (n) => W.titanIcon(n);
const mark = () => W.titanMark("pub-mark");
const C = W.TitanCodex;
const E = W.TitanEffort || sandbox.TitanEffort;

const SITE = "https://titan-app.fr";
const V = "300.1";
const esc = (s) => String(s).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll('"', "&quot;");

/* ---------- Google Play link (GP12 to GP15, SEO09) ----------
   Only a public listing of this application is accepted. While tools/data/play-store.json holds no URL, the generated pages
   contain nothing about Google Play: no link, no meta tag, no script, so a broken button can never ship (GP13). */
const PLAY_URL_RE = /^https:\/\/play\.google\.com\/store\/apps\/details\?id=fr\.titanapp\.app$/;
const playStoreUrl = (value = process.env.TITAN_PLAY_STORE_URL ?? JSON.parse(readFileSync(new URL("../data/play-store.json", import.meta.url), "utf8")).url) => {
  const url = String(value || "").trim();
  if (!url) return "";
  if (!PLAY_URL_RE.test(url)) throw new Error(`tools/data/play-store.json: not the public listing of fr.titanapp.app: ${url}`);
  return url;
};

/* ---------- Facts computed from the real rules ---------- */
const levelTotals = (() => {
  const at = {};
  let total = 0;
  for (let l = 1; l <= 40; l++) {
    at[l] = total;
    total += E.levelRequirement(l);
  }
  return at;
})();
const typical = E.effort({ sport: "running", profile: "endurance", unit: "km", val: 8, details: { duration: 45, bio: { rpe: 6 } } });
const weekXp = typical.xp * 3;
const monthsTo = (level) => levelTotals[level] / weekXp / 4.33;
const fmtMonths = (m) => (m < 1.5 ? "quelques semaines" : m < 12 ? `${Math.round(m)} mois` : ((y) => `${y.toLocaleString("fr-FR")} ${y < 2 ? "an" : "ans"}`)(Math.round((m / 12) * 2) / 2));
const MASTERY = [
  ["Découverte", 0, 0],
  ["Initiation", 2, 2],
  ["Pratique", 6, 4],
  ["Régularité", 12, 8],
  ["Solidité", 20, 12],
  ["Expérience", 32, 20],
  ["Expertise", 50, 30],
  ["Maîtrise", 75, 45],
  ["Excellence", 110, 65],
  ["Référence", 160, 90],
];

/* ---------- Layout ---------- */
const NAV = [
  ["/fonctionnalites", "Fonctionnalités"],
  ["/sports", "Sports"],
  ["/titan-plus", "TITAN+"],
  ["/pour-les-coachs", "Coachs"],
];
// Where the language links go: page() fills it, in the menu and in the footer, never in the first screen (PUB-09).
const LANGUES = "<!--langues-->";
// Un signe ne reste jamais seul en fin ou en début de ligne : l'espace qui suit « ou qui précède » ? ! : ; ne se coupe pas.
const insecables = (html) => html.replace(/« /g, "«\u00a0").replace(/ ([»?!:;])/g, "\u00a0$1");
/** Un mot plus long que la ligne se coupe à sa place, avec un trait d'union, et une adresse e-mail avant son « @ ». Seul le texte affiché
    change : ni balise, ni attribut. */
const cesurer = (html, lang) => {
  const places = new Map((CESURES[lang] || []).map((mot) => [mot.replaceAll("|", "").toLowerCase(), mot.split("|").map((x) => x.length)]));
  const mots = places.size ? new RegExp([...places.keys()].join("|"), "gi") : null;
  const couper = (mot) => { let debut = 0; return places.get(mot.toLowerCase()).map((n) => mot.slice(debut, debut += n)).join("&shy;"); };
  return html.replace(/<[^>]*>|[^<]+/g, (part) => {
    if (part[0] === "<") return part;
    return (mots ? part.replace(mots, couper) : part).replace(/(\w)@(\w+\.\w)/g, "$1<wbr>@$2");
  });
};
/** The header of every language: brand, links, the way in. On a phone the links are in the menu. */
const headerHtml = ({ route, nav, more = nav, home = "/", brand, skip, main, menu, login, start, attrs = "", connu = "" }) => `<a class="asc-skip" href="#contenu">${skip}</a><header class="pub-header"><div class="pub-wrap">
  <a class="pub-brand" href="${home}" aria-label="${brand}">${mark()}TITAN</a>
  <nav class="pub-nav" aria-label="${main}">${nav.map(([h, l]) => `<a href="${h}"${route === h ? ' aria-current="page"' : ""}>${l}</a>`).join("")}</nav>
  <div class="pub-actions"><a class="pub-login" href="/login"${attrs}>${login}</a><a class="asc-btn asc-btn-primary" href="/onboarding"${attrs}>${start}</a>${connu ? `<a data-avec-compte class="asc-btn asc-btn-primary" href="/aujourdhui">${connu}</a>` : ""}
    <details class="pub-menu"><summary aria-label="${menu}">${icon("menu")}</summary><nav aria-label="${menu}">${more.map(([h, l]) => `<a href="${h}">${l}</a>`).join("")}<a href="/login"${attrs}>${login}</a>${connu ? `<a data-avec-compte href="/aujourdhui">${connu}</a>` : ""}${LANGUES}</nav></details></div>
</div></header>`;
/** `options` : une page qui reconnaît une personne déjà connectée sur cet appareil (js/passage.js). */
const header = (route, options = {}) => headerHtml({
  route, nav: NAV, more: [...NAV, ["/debuter-titan", "Bien démarrer"], ["/comprendre-mes-donnees", "Comprendre mes données"]],
  brand: "TITAN, accueil", skip: "Aller au contenu", main: "Navigation principale", menu: "Menu", login: "Se connecter", start: "Commencer", attrs: " data-sans-compte", connu: "Ouvrir TITAN", ...options,
});
const PLAY = playStoreUrl();
// Hidden until js/play-store.js has confirmed that the visitor is not already inside the Android app and has added the tracking
// parameter; without scripts the link stays hidden rather than appearing where it should not.
const playFooter = (url) => (url ? `<p class="pub-fine"><a data-play-store hidden href="${esc(url)}" rel="noopener">Télécharger sur Google Play</a></p>` : "");
/** Four groups of links, then the languages, Google Play and the audience choice (added by js/ga4-consent.js). */
const footerHtml = (groups, end) => `<footer class="pub-footer"><div class="pub-wrap"><div class="pub-footer-cols">
${groups.map(([title, links]) => `  <div><h2 class="pub-foot-title">${title}</h2><nav aria-label="${title}">${links.map(([h, l, attrs = ""]) => `<a href="${h}"${attrs}>${l}</a>`).join("")}</nav></div>`).join("\n")}
</div>${LANGUES}${end}</div></footer>`;
const FOOTER = [
  ["Produit", [["/fonctionnalites", "Fonctionnalités"], ["/titan-plus", "TITAN+"], ["/pour-les-coachs", "Pour les coachs"], ["/changelog", "Nouveautés"]]],
  ["Par sport", [["/journal-course-a-pied", "Course à pied"], ["/carnet-musculation", "Musculation"], ["/suivi-escalade", "Escalade"], ["/suivi-velo", "Vélo et gravel"]]],
  ["Comprendre", [["/debuter-titan", "Bien démarrer"], ["/niveaux-et-xp", "Niveaux et XP"], ["/aventures-sportives", "L’aventure"], ["/comprendre-mes-donnees", "Mes données"]]],
  ["Confiance", [["/service", "Aide"], ["/legal_privacy", "Confidentialité"], ["/legal_cgu", "Conditions"], ["/legal_mentions", "Mentions légales"]]],
];
const makeFooter = (listing) => footerHtml(FOOTER, `${playFooter(listing)}<small>© 2026 TITAN. Site sans publicité. Captures : données fictives.</small>`);

// Each scrollable table is a focusable region with its own name (WCAG: keyboard access, unique landmarks).
const numberTables = (html) => {
  let n = 0;
  return html.replace(/aria-label="(Tableau|Table|Tabelle)"/g, (_, label) => `aria-label="${label} ${++n}"`);
};

/* ---------- Languages (C2, V2.1) ----------
   French is the reference language and keeps its addresses. A French page that has a translation lists it here: the English and German
   pages are written by tools/build-public-i18n.mjs (texts in tools/content/i18n/), and both sides declare the same hreflang set
   (fr, en, de, x-default = fr), which the SEO guard checks for reciprocity. A page outside this table has no hreflang at all. */
const LANGS = ["fr", "en", "de"];
const TRANSLATIONS = {
  "/": { en: "/en/", de: "/de/" },
  "/debuter-titan": { en: "/en/getting-started", de: "/de/erste-schritte" },
  "/service": { en: "/en/support", de: "/de/hilfe" },
  "/supprimer-mon-compte": { en: "/en/delete-account", de: "/de/konto-loeschen" },
  "/legal_privacy": { en: "/en/privacy", de: "/de/datenschutz" },
};
const LOCALE = { fr: { tag: "fr-FR", og: "fr_FR", name: "Français", nav: "Langue" }, en: { tag: "en", og: "en_GB", name: "English", nav: "Language" }, de: { tag: "de", og: "de_DE", name: "Deutsch", nav: "Sprache" } };
const alternatesOf = (source) => (TRANSLATIONS[source] ? { fr: source, ...TRANSLATIONS[source] } : null);
// Plain links, no script: the current language is named, not linked.
const languageSwitcher = (alternates, lang) => `<nav class="pub-langues" aria-label="${LOCALE[lang].nav}">${LANGS.map((l) => (l === lang
  ? `<span lang="${l}" aria-current="page">${LOCALE[l].name}</span>`
  : `<a href="${alternates[l]}" hreflang="${l}" lang="${l}">${LOCALE[l].name}</a>`)).join("")}</nav>`;

export function breadcrumbTrail(route, label, parent) {
  const trail = [["/", "Accueil"], ...(parent ? [parent] : []), [route, label]];
  return {
    html: `<nav class="pub-breadcrumb" aria-label="Fil d’Ariane"><ol role="list">${trail.map(([href, name], i) => {
      const separator = i ? '<span aria-hidden="true">›</span>' : "";
      const item = i === trail.length - 1 ? `<span aria-current="page">${esc(name)}</span>` : `<a href="${href}">${esc(name)}</a>`;
      return `<li>${separator}${item}</li>`;
    }).join("")}</ol></nav>`,
    schema: {
      "@type": "BreadcrumbList",
      itemListElement: trail.map(([href, name], i) => ({ "@type": "ListItem", position: i + 1, name, item: SITE + href })),
    },
  };
}

// lang/source: a translated page names its language and the French page it translates (TRANSLATIONS); header/footer/ogImageAlt replace the
// French layout on those pages. gabarit: the classes of the layout (« vitrine », « guide », « legal »); « perdu » has no footer (NAV-26).
const footer = makeFooter("");

function page({ route, title, description, body, schema = [], indexable = true, breadcrumb, styles = [], scripts = [], precharge = "", lang = "fr", source = route, gabarit = "guide", header: entete = header(route), footer: pied, ogImageAlt = "TITAN — Ton sport réel. Une progression qui dure." }) {
  ({ description, body, schema } = pageDuJour({ description, body, schema }, { lang, route }));
  // R10: every page a search engine can show ends with the discreet Google Play link. The bar of Android phones stays on the two entry
  // points that had it; elsewhere « data-sans-barre » tells js/play-store.js to keep to the link.
  const showStore = PLAY && indexable, barre = route === "/" || route === "/titan-plus";
  const url = `${SITE}${route}`;
  const alternates = indexable ? alternatesOf(source) : null;
  if (lang !== "fr" && alternates?.[lang] !== route) throw new Error(`public-template: ${route} is not the ${lang} translation of ${source} (TRANSLATIONS)`);
  const hreflang = alternates ? `\n${[...LANGS.map((l) => [l, alternates[l]]), ["x-default", alternates.fr]].map(([l, path]) => `<link rel="alternate" hreflang="${l}" href="${SITE}${path}">`).join("")}` : "";
  const cadre = (html) => html.replace(LANGUES, alternates ? languageSwitcher(alternates, lang) : "");
  const home = route === "/";
  const graph = [
    { "@type": "Organization", "@id": `${SITE}/#organization`, name: "TITAN Ascent", alternateName: "TITAN", ...(PLAY ? { sameAs: [PLAY] } : {}), ...(home ? { contactPoint: { "@type": "ContactPoint", contactType: "support", url: `${SITE}/service` } } : {}), url: `${SITE}/`, logo: `${SITE}/image/logo-192.png` },
    { "@type": "WebSite", "@id": `${SITE}/#website`, name: "TITAN Ascent", alternateName: ["TITAN", "TITAN App"], url: `${SITE}/`, inLanguage: "fr-FR", publisher: { "@id": `${SITE}/#organization` } },
    { "@type": "WebPage", "@id": `${url}#page`, url, name: title, description, ...(home ? { mainEntity: { "@id": `${SITE}/#app` } } : {}), inLanguage: LOCALE[lang].tag, isPartOf: { "@id": `${SITE}/#website` }, about: { "@id": `${SITE}/#organization` } },
    ...(PLAY && route === "/" ? [{ "@type": "MobileApplication", "@id": `${SITE}/#android`, name: "TITAN Ascent", alternateName: "TITAN", publisher: { "@id": `${SITE}/#organization` }, operatingSystem: "ANDROID", applicationCategory: "SportsApplication", downloadUrl: PLAY, installUrl: PLAY, inLanguage: "fr-FR" }] : []),
    ...schema,
    ...(breadcrumb ? [breadcrumb.schema] : []),
  ];
  return `<!doctype html>
<html lang="${lang}" class="asc-root">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta name="robots" content="${indexable ? "index, follow, max-image-preview:large" : "noindex, nofollow"}">
<link rel="canonical" href="${url}">${hreflang}
<meta name="theme-color" content="#090c10">
<meta property="og:site_name" content="TITAN Ascent"><meta property="og:type" content="website"><meta property="og:locale" content="${LOCALE[lang].og}">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}"><meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE}/image/og-titan.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="${esc(ogImageAlt)}">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(title)}"><meta name="twitter:description" content="${esc(description)}"><meta name="twitter:image" content="${SITE}/image/og-titan.jpg">
<link rel="icon" href="/favicon.ico"><link rel="apple-touch-icon" href="/image/apple-touch-icon.png"><link rel="manifest" href="/manifest.json">
<link rel="preload" href="/css/fonts/archivo-latin-variable.woff2" as="font" type="font/woff2" crossorigin>${precharge}
<link rel="stylesheet" href="/css/titan/jetons.css?v=1"><link rel="stylesheet" href="/css/titan/public.css?v=1">${styles.map(h => `<link rel="stylesheet" href="${h}">`).join("")}
<script src="/js/pwa.js?v=${V}" defer></script>${scripts.map(h => `\n<script src="${h}" defer></script>`).join("")}${showStore ? `<meta name="titan-play-store" content="${esc(PLAY)}"${barre ? "" : " data-sans-barre"}><script src="/js/play-store.js?v=300.0" defer></script>` : ""}
<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@graph": graph }).replaceAll("<", "\\u003c")}</script>
<script src="/js/passage.js?v=1"></script>
</head>
<body class="asc pub ${gabarit.split(" ").map((g) => `pub-${g}`).join(" ")}">${cesurer(`${cadre(entete)}<main id="contenu">${numberTables(lang === "fr" ? insecables(body) : body)}</main>${gabarit === "perdu" ? "" : cadre(pied ?? (showStore ? makeFooter(PLAY) : footer))}`, lang)}</body>
</html>
`;
}

const faqRows = (items) => items.map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join("");
const faq = (items, title = "Les questions qu’on nous pose") => ({
  title,
  rows: faqRows(items),
  html: `<section class="pub-section"><div class="pub-wrap"><div class="pub-head"><h2>${title}</h2></div><div class="pub-faq">${faqRows(items)}</div></div></section>`,
  schema: { "@type": "FAQPage", mainEntity: items.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a.replace(/<[^>]+>/g, "") } })) },
});
/** L'invitation du bas de page. `discret` : la page a déjà son bouton plein, Google Play sur celle de TITAN+ (DES-08). */
const finalCta = ({ sport = null, visuel = "", discret = false } = {}) => `<section class="pub-section" data-sans-compte><div class="pub-wrap"><div class="pub-final">${visuel}<h2>Essaie sans compte.</h2><p class="pub-lead">Choisis ton sport et note ta première séance, sans carte bancaire.</p>
  <div class="pub-cta"><a class="asc-btn asc-btn-${discret ? "secondary" : "primary"}" href="${sport ? `/onboarding?sport=${sport}` : "/onboarding"}">Commencer</a><a class="asc-btn asc-btn-ghost" href="/login">J’ai un compte</a></div></div></div></section>`;

const cards = (list, cols = 3) => `<div class="pub-grid cols-${cols}">${list.map(([ic, t, d, link]) => `<${link ? `a href="${link}"` : "article"} class="pub-card pub-feature">${icon(ic)}<h3>${t}</h3><p>${d}</p></${link ? "a" : "article"}>`).join("")}</div>`;


export { LANGS, TRANSLATIONS, LOCALE, alternatesOf, playStoreUrl, PLAY_URL_RE, W, C, E, SITE, V, esc, levelTotals, typical, weekXp, monthsTo, fmtMonths, MASTERY, NAV, header, headerHtml, footer, footerHtml, page, faq, finalCta, cards, mark };
