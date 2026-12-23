// TITAN 300 — shared template for generated public pages (Ascension design).
import { readFileSync } from "node:fs";
import vm from "node:vm";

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
  ["/niveaux-et-xp", "Progression"],
  ["/aventures-sportives", "Aventure"],
  ["/pour-les-coachs", "Coachs"],
  ["/titan-plus", "TITAN+"],
];
const header = (route) => `<a class="asc-skip" href="#contenu">Aller au contenu</a><header class="pub-header"><div class="pub-wrap">
  <a class="pub-brand" href="/" aria-label="TITAN, accueil">${mark()}TITAN</a>
  <nav class="pub-nav" aria-label="Navigation principale">${NAV.map(([h, l]) => `<a href="${h}"${route === h ? ' aria-current="page"' : ""}>${l}</a>`).join("")}</nav>
  <div class="pub-actions"><a class="asc-btn asc-btn-ghost pub-login" href="/login">Se connecter</a><a class="asc-btn asc-btn-primary" href="/onboarding">Commencer</a>
    <details class="pub-menu"><summary aria-label="Menu">${icon("menu")}</summary><nav aria-label="Menu">${NAV.map(([h, l]) => `<a href="${h}">${l}</a>`).join("")}<a href="/debuter-titan">Bien démarrer</a><a href="/comprendre-mes-donnees">Comprendre mes données</a><a href="/login">Se connecter</a></nav></details></div>
</div></header>`;
const PLAY = playStoreUrl();
// Hidden until js/play-store.js has confirmed that the visitor is not already inside the Android app and has added the tracking
// parameter; without scripts the link stays hidden rather than appearing where it should not.
const playFooter = (url) => (url ? `<p class="pub-fine"><a data-play-store hidden href="${esc(url)}" rel="noopener">Télécharger sur Google Play</a></p>` : "");
const makeFooter = (listing) => `<footer class="pub-footer"><div class="pub-wrap"><div class="pub-footer-cols">
  <div><a class="pub-brand" href="/">${mark()}TITAN</a><p class="pub-fine" style="margin-top:12px;max-width:34ch">Ton sport réel, une progression longue, visible et honnête. Fait en France.</p></div>
  <div><h2 class="pub-foot-title">Produit</h2><nav aria-label="Produit"><a href="/fonctionnalites">Fonctionnalités</a><a href="/titan-plus">TITAN+</a><a href="/sports">Les sports</a><a href="/journal-entrainement">Journal d’entraînement</a><a href="/pour-les-coachs">Pour les coachs</a><a href="/partenariats">Partenariats</a><a href="/changelog">Nouveautés</a></nav></div>
  <div><h2 class="pub-foot-title">Comprendre</h2><nav aria-label="Comprendre"><a href="/debuter-titan">Bien démarrer</a><a href="/niveaux-et-xp">Niveaux et XP</a><a href="/aventures-sportives">L’aventure</a><a href="/defis-sportifs">Défis et quêtes</a><a href="/progression-sportive">Progression</a><a href="/motivation-sport">Motivation</a><a href="/comprendre-mes-donnees">Mes données</a></nav></div>
  <div><h2 class="pub-foot-title">Par sport</h2><nav aria-label="Par sport"><a href="/journal-course-a-pied">Course à pied</a><a href="/carnet-musculation">Musculation</a><a href="/suivi-escalade">Escalade</a><a href="/suivi-velo">Vélo et gravel</a><a href="/suivi-sportif">Multisport</a><a href="/outils-sport">Outils et calculs</a><a href="/modele-carnet-entrainement">Modèles à imprimer</a></nav></div>
  <div><h2 class="pub-foot-title">Confiance</h2><nav aria-label="Confiance"><a href="/legal_privacy">Confidentialité</a><a href="/legal_cgu">Conditions</a><a href="/legal_mentions">Mentions légales</a><a href="/regles-communaute">Règles de la communauté</a><a href="/service">Assistance</a></nav></div>
</div>${playFooter(listing)}<small>© 2026 TITAN · Site sans publicité</small></div></footer>`;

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
// Each language is a 44 px touch target: at 20 px the persona journeys refused them on phones, tablets and folding screens (E1).
const languageSwitcher = (alternates, lang) => `<nav class="pub-wrap pub-fine" aria-label="${LOCALE[lang].nav}" style="display:flex;flex-wrap:wrap;justify-content:flex-end;align-items:center;gap:16px">${LANGS.map((l) => (l === lang
  ? `<span lang="${l}" aria-current="page" style="color:var(--tx)">${LOCALE[l].name}</span>`
  : `<a href="${alternates[l]}" hreflang="${l}" lang="${l}" style="display:inline-flex;align-items:center;min-height:44px">${LOCALE[l].name}</a>`)).join("")}</nav>`;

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

// lang/source: a translated page names its language and the French page it translates (TRANSLATIONS); headerHtml/footerHtml/ogImageAlt
// replace the French layout on those pages. A French page passes none of them and is written exactly as before, plus its hreflang.
const footer = makeFooter("");

function page({ route, title, description, image = "valley", body, schema = [], indexable = true, breadcrumb, styles = [], scripts = [], lang = "fr", source = route, headerHtml, footerHtml, ogImageAlt = "TITAN — Ton sport réel. Une progression qui dure." }) {
  // Only install and subscription entry points need the store script.
  const showStore = PLAY && (route === "/" || route === "/titan-plus");
  const url = `${SITE}${route}`;
  const alternates = indexable ? alternatesOf(source) : null;
  if (lang !== "fr" && alternates?.[lang] !== route) throw new Error(`public-template: ${route} is not the ${lang} translation of ${source} (TRANSLATIONS)`);
  const hreflang = alternates ? `\n${[...LANGS.map((l) => [l, alternates[l]]), ["x-default", alternates.fr]].map(([l, path]) => `<link rel="alternate" hreflang="${l}" href="${SITE}${path}">`).join("")}` : "";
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
<meta name="theme-color" content="#05070a">
<meta property="og:site_name" content="TITAN Ascent"><meta property="og:type" content="website"><meta property="og:locale" content="${LOCALE[lang].og}">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}"><meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE}/image/og-titan.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="${esc(ogImageAlt)}">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(title)}"><meta name="twitter:description" content="${esc(description)}"><meta name="twitter:image" content="${SITE}/image/og-titan.jpg">
<link rel="icon" href="/favicon.ico"><link rel="apple-touch-icon" href="/image/apple-touch-icon.png"><link rel="manifest" href="/manifest.json">
<link rel="preload" href="/css/fonts/archivo-latin-variable.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/css/ascension.css?v=300.12"><link rel="stylesheet" href="/css/public.css?v=${breadcrumb ? "300.10" : "300.9"}">${styles.map(h => `<link rel="stylesheet" href="${h}">`).join("")}
<script src="/js/pwa.js?v=${V}" defer></script>${scripts.map(h => `\n<script src="${h}" defer></script>`).join("")}${showStore ? `<meta name="titan-play-store" content="${esc(PLAY)}"><script src="/js/play-store.js?v=300.0" defer></script>` : ""}
<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@graph": graph }).replaceAll("<", "\\u003c")}</script>
<script src="/js/passage.js?v=1"></script>
</head>
<body class="asc pub">${headerHtml ?? header(route)}<main id="contenu">${alternates ? languageSwitcher(alternates, lang) : ""}${numberTables(body)}</main>${footerHtml ?? (showStore ? makeFooter(PLAY) : footer)}</body>
</html>
`;
}

const faq = (items, title = "Les questions qu’on nous pose") => ({
  html: `<section class="pub-section"><div class="pub-wrap"><div class="pub-head"><p class="pub-eyebrow">FAQ</p><h2>${title}</h2></div><div class="pub-faq">${items.map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join("")}</div></div></section>`,
  schema: { "@type": "FAQPage", mainEntity: items.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a.replace(/<[^>]+>/g, "") } })) },
});
const finalCta = (image = "archipelago", sport = null, reuseHero = false) => `<section class="pub-section"><div class="pub-wrap"><div class="pub-final"><img ${reuseHero ? 'src="/image/editorial/valley-hero-1600.webp" sizes="100vw" srcset="/image/editorial/valley-hero-800.webp 800w, /image/editorial/valley-hero-1600.webp 1600w"' : `src="/assets/renaissance/${image}-small.webp"`} width="800" height="450" alt="" loading="lazy" decoding="async">
  <p class="pub-eyebrow">Deux minutes pour commencer</p><h2>Ta prochaine séance<br>compte déjà.</h2><p class="pub-lead">Choisis tes sports et ton rythme, enregistre ta première séance. Sans compte pour essayer, sans carte bancaire pour rester.</p>
  <div class="pub-cta"><a class="asc-btn asc-btn-primary" href="${sport ? `/onboarding?sport=${sport}` : "/onboarding"}">Commencer ${icon("arrow")}</a><a class="asc-btn asc-btn-secondary" href="/login">J’ai un compte</a></div></div></div></section>`;

const cards = (list, cols = 3) => `<div class="pub-grid cols-${cols}">${list.map(([ic, t, d, link]) => `<${link ? `a href="${link}"` : "article"} class="pub-card pub-feature">${icon(ic)}<h3>${t}</h3><p>${d}</p></${link ? "a" : "article"}>`).join("")}</div>`;


export { LANGS, TRANSLATIONS, LOCALE, alternatesOf, playStoreUrl, PLAY_URL_RE, W, C, E, SITE, V, esc, levelTotals, typical, weekXp, monthsTo, fmtMonths, MASTERY, NAV, header, footer, page, faq, finalCta, cards, mark };
