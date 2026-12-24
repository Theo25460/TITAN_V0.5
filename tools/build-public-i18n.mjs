// C2 (V2.1) — English and German versions of the public pages a new iPhone or Android user needs: the landing page, getting started,
// support, account deletion and the privacy policy. French stays the reference: each page here translates the French page named in
// TRANSLATIONS (tools/lib/public-template.mjs), which declares the hreflang set on both sides.
// The texts live in tools/content/i18n/<lang>.mjs. They are MACHINE TRANSLATIONS, not reviewed by a person yet: every page says so in its
// footer, and the legal pages carry a notice that the French version prevails. Facts must match the French pages: no new feature, price
// or promise is written here (see tests/i18n-web.test.mjs).
// Usage: node tools/build-public-i18n.mjs   (rewrites en/*.html and de/*.html)
import { mkdirSync, writeFileSync } from "node:fs";
import { icon, cards, faq, esc, E, C, typical, monthsTo, page, headerHtml, footerHtml, playStoreUrl, TRANSLATIONS, LOCALE, LANGS } from "./lib/public-template.mjs";
import { docSide, ecran } from "./lib/public-images.mjs";
import en from "./content/i18n/en.mjs";
import de from "./content/i18n/de.mjs";

const SUPPORT = "titanteam.app@gmail.com";
const PLAY = playStoreUrl();
const CONTENT = { en, de };
// A link to a page that exists in French only says so, in the page language, and declares the language of its target.
const frLink = (href, label, t) => `<a href="${href}" hreflang="fr">${label}</a> <span class="pub-fine">(${t.inFrench})</span>`;

/* ---------- Layouts (same markup and classes as the French generators) ---------- */
// The pictures show the app as it is, in French: their description, in the page language, says so (t.images).
const layoutsOf = (t, R) => {
  const picture = (source, options = {}) => ecran(R[source], { ...options, alt: t.images[options.gabarit === "legal" ? "settings" : source === "/" ? "home" : "entry"] });
  const docLayout = (source, { h1, ref, body, nav }) => `<header class="pub-page-head"><div class="pub-wrap"><h1>${h1}</h1>${ref ? `<p class="pub-fine">${ref}</p>` : ""}</div></header>
        <div class="pub-wrap pub-doc-page"><div class="pub-doc">${body}</div>${docSide(R[source], { nav, reglages: t.images.settingsLink, alt: t.images.settings })}</div>`;
  const finalCta = () => `<section class="pub-section"><div class="pub-wrap"><div class="pub-final"><h2>${t.final.h2}</h2><p class="pub-lead">${t.final.lead}</p>
  <div class="pub-cta"><a class="asc-btn asc-btn-primary" href="/onboarding" hreflang="fr">${t.final.start}</a><a class="asc-btn asc-btn-ghost" href="/login" hreflang="fr">${t.final.login}</a></div></div></div></section>`;
  const guideLayout = (source, { h1, lead, note = "", sections, faqItems, faqTitle }) => {
    const f = faq(faqItems, faqTitle);
    return {
      schema: [f.schema],
      body: `<header class="pub-page-head"><div class="pub-wrap"><h1>${h1}</h1><p class="pub-lead">${lead}</p>
      <nav class="pub-toc" aria-label="${t.onThisPage}">${sections.map(([id, title]) => `<a href="#${id}">${title}</a>`).join("")}</nav>${picture(source, { tot: true })}</div></header>
      <div class="pub-wrap"><article class="pub-article">${note}${sections.map(([id, title, body]) => `<section id="${id}"><h2>${title}</h2><div class="pub-prose">${body}</div></section>`).join("")}</article></div>
      ${f.html}${finalCta()}`,
    };
  };
  // Four sections, like the French page: the product, your sports, the adventure, the questions (with the long texts folded).
  const homeLayout = ({ h1, lead, cta, free, atouts, sports, adventure, faq: f, details }) => `<section class="pub-hero"><img class="pub-hero-bg" src="/image/editorial/valley-hero-1600.webp" srcset="/image/editorial/valley-hero-800.webp 800w, /image/editorial/valley-hero-1600.webp 1600w" sizes="(min-width: 980px) 100vw, 50vw" width="1600" height="900" alt="" fetchpriority="high" decoding="async">
  <div class="pub-wrap"><div class="pub-hero-copy"><h1>${h1}</h1>
    <p class="pub-lead">${lead}</p>
    <div><div class="pub-cta"><a class="asc-btn asc-btn-primary" href="/onboarding" hreflang="fr">${cta}</a>${PLAY ? `<a data-play-store hidden class="asc-btn asc-btn-secondary" href="${esc(PLAY)}" rel="noopener">Google Play</a>` : ""}</div>
    <p class="pub-fine">${free} <a href="/login" hreflang="fr">${t.final.login}</a></p></div></div>
    ${picture("/", { tot: true })}</div></section>
  <div class="pub-wrap"><div class="pub-atouts">${atouts.map((x) => `<span>${x}</span>`).join("")}</div></div>
  <section class="pub-section" id="${sports.id}"><div class="pub-wrap"><div class="pub-head"><h2>${sports.h2}</h2><p class="pub-lead">${sports.lead}</p></div>${sports.body}</div></section>
  <section class="pub-section"><div class="pub-wrap pub-monde"><img src="/image/editorial/valley-hero-800.webp" srcset="/image/editorial/valley-hero-800.webp 800w, /image/editorial/valley-hero-1600.webp 1600w" sizes="(min-width: 980px) 100vw, 50vw" width="800" height="450" alt="" loading="lazy" decoding="async">
    <div><h2>${adventure.h2}</h2><p>${adventure.lead}</p></div></div></section>
  <section class="pub-section pub-questions"><div class="pub-wrap"><div class="pub-head"><h2>${f.title}</h2></div><div><div class="pub-faq">${f.rows}</div>
    ${details.map(({ id, summary, body }) => `<details class="pub-expand"${id ? ` id="${id}"` : ""}><summary>${summary}</summary>${body}</details>`).join("")}</div></div></section>`;
  return { docLayout, guideLayout, homeLayout };
};
const table = (label, head, rows) => `<div class="pub-table" tabindex="0" role="region" aria-label="${label}"><table><thead><tr>${head.map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;

/* ---------- Header and footer in the page language ---------- */
function chrome(t, R) {
  const nav = [[R["/debuter-titan"], t.nav.start], [R["/service"], t.nav.support], [R["/legal_privacy"], t.nav.privacy], [R["/supprimer-mon-compte"], t.nav.deletion]];
  const fr = ' hreflang="fr"';
  const header = (route) => headerHtml({ route, nav, home: R["/"], brand: t.brandHome, skip: t.skip, main: t.mainNav, menu: t.menu, login: t.login, start: t.start, attrs: fr });
  const playFooter = PLAY ? `<p class="pub-fine"><a data-play-store hidden href="${esc(PLAY)}" rel="noopener">${t.play}</a></p>` : "";
  const footer = footerHtml([
    [t.foot.help, nav],
    [t.foot.trust, [["/legal_cgu", t.foot.terms, fr], ["/legal_mentions", t.foot.notice, fr], ["/regles-communaute", t.foot.rules, fr], ["/legal_hub", t.foot.hub, fr]]],
    [t.foot.french, [["/", "titan-app.fr", ' hreflang="fr" lang="fr"'], ["/fonctionnalites", t.foot.features, fr], ["/niveaux-et-xp", t.foot.levels, fr], ["/changelog", t.foot.changelog, fr]]],
  ], `${playFooter}<p class="pub-fine" data-i18n-machine>${t.machine}</p><small>${t.copyright}</small>`);
  return { header, footer };
}

function fileOf(route) {
  return route.endsWith("/") ? `${route.slice(1)}index.html` : `${route.slice(1)}.html`;
}

const written = [];
for (const lang of LANGS.filter((l) => l !== "fr")) {
  // R: French address → address of the same page in this language (pages without a translation keep their French address).
  const R = new Proxy(Object.fromEntries(Object.entries(TRANSLATIONS).map(([fr, alt]) => [fr, alt[lang]])), { get: (o, k) => o[k] ?? k });
  const helpers = { icon, cards, faq, esc, E, C, typical, monthsTo, R, SUPPORT, layouts: (t) => layoutsOf(t, R), table, frLink, locale: LOCALE[lang] };
  const t = CONTENT[lang](helpers);
  const { header, footer } = chrome(t.chrome, R);
  mkdirSync(lang, { recursive: true });
  for (const [source, p] of Object.entries(t.pages)) {
    if (!TRANSLATIONS[source]) throw new Error(`${lang}: ${source} has no entry in TRANSLATIONS`);
    const route = TRANSLATIONS[source][lang];
    const file = fileOf(route);
    writeFileSync(file, page({ route, source, lang, title: p.title, description: p.description, schema: p.schema || [], body: p.body, gabarit: p.gabarit, header: header(route), footer, ogImageAlt: t.ogImageAlt }));
    written.push(file);
  }
  const missing = Object.keys(TRANSLATIONS).filter((source) => !t.pages[source]);
  if (missing.length) throw new Error(`${lang}: no text for ${missing.join(", ")}`);
}
console.log(`Public pages EN/DE (machine translation, not reviewed): ${written.join(", ")}`);
