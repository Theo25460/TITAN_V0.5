// C2 (V2.1) — English and German versions of the public pages a new iPhone or Android user needs: the landing page, getting started,
// support, account deletion and the privacy policy. French stays the reference: each page here translates the French page named in
// TRANSLATIONS (tools/lib/public-template.mjs), which declares the hreflang set on both sides.
// The texts live in tools/content/i18n/<lang>.mjs. They are MACHINE TRANSLATIONS, not reviewed by a person yet: every page says so in its
// footer, and the legal pages carry a notice that the French version prevails. Facts must match the French pages: no new feature, price
// or promise is written here (see tests/i18n-web.test.mjs).
// Usage: node tools/build-public-i18n.mjs   (rewrites en/*.html and de/*.html)
import { mkdirSync, writeFileSync } from "node:fs";
import { icon, mark, cards, faq, esc, E, C, typical, monthsTo, page, playStoreUrl, TRANSLATIONS, LOCALE, LANGS } from "./lib/public-template.mjs";
import en from "./content/i18n/en.mjs";
import de from "./content/i18n/de.mjs";

const SUPPORT = "titanteam.app@gmail.com";
const PLAY = playStoreUrl();
const CONTENT = { en, de };
// A link to a page that exists in French only says so, in the page language, and declares the language of its target.
const frLink = (href, label, t) => `<a href="${href}" hreflang="fr">${label}</a> <span class="pub-fine">(${t.inFrench})</span>`;

/* ---------- Layouts (same markup and classes as the French generators) ---------- */
const docLayout = ({ eyebrow, h1, ref, body }) => `<header class="pub-page-head"><div class="pub-wrap"><p class="pub-eyebrow">${eyebrow}</p><h1>${h1}</h1>${ref ? `<p class="pub-fine">${ref}</p>` : ""}</div></header>
        <div class="pub-wrap"><div class="pub-doc">${body}</div></div>`;
const finalCta = (t, image = "archipelago") => `<section class="pub-section"><div class="pub-wrap"><div class="pub-final"><img src="/assets/renaissance/${image}-small.webp" width="800" height="450" alt="" loading="lazy" decoding="async">
  <p class="pub-eyebrow">${t.final.eyebrow}</p><h2>${t.final.h2}</h2><p class="pub-lead">${t.final.lead}</p>
  <div class="pub-cta"><a class="asc-btn asc-btn-primary" href="/onboarding">${t.final.start} ${icon("arrow")}</a><a class="asc-btn asc-btn-secondary" href="/login">${t.final.login}</a></div></div></div></section>`;
const guideLayout = (t, { eyebrow, h1, lead, note = "", sections, faqItems, faqTitle }) => {
  const f = faq(faqItems, faqTitle);
  return {
    schema: [f.schema],
    body: `<header class="pub-page-head"><div class="pub-wrap"><p class="pub-eyebrow">${eyebrow}</p><h1>${h1}</h1><p class="pub-lead">${lead}</p>
      <nav class="pub-toc" aria-label="${t.onThisPage}">${sections.map(([id, title]) => `<a href="#${id}">${title}</a>`).join("")}</nav></div></header>
      <div class="pub-wrap"><article class="pub-article">${note}${sections.map(([id, title, body]) => `<section id="${id}"><h2>${title}</h2><div class="pub-prose">${body}</div></section>`).join("")}</article></div>
      ${f.html}${finalCta(t)}`,
  };
};
const table = (label, head, rows) => `<div class="pub-table" tabindex="0" role="region" aria-label="${label}"><table><thead><tr>${head.map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;

/* ---------- Header and footer in the page language ---------- */
function chrome(lang, t, R) {
  const nav = [[R["/debuter-titan"], t.nav.start], [R["/service"], t.nav.support], [R["/legal_privacy"], t.nav.privacy], [R["/supprimer-mon-compte"], t.nav.deletion]];
  const header = (route) => `<a class="asc-skip" href="#contenu">${t.skip}</a><header class="pub-header"><div class="pub-wrap">
  <a class="pub-brand" href="${R["/"]}" aria-label="${t.brandHome}">${mark()}TITAN</a>
  <nav class="pub-nav" aria-label="${t.mainNav}">${nav.map(([h, l]) => `<a href="${h}"${route === h ? ' aria-current="page"' : ""}>${l}</a>`).join("")}</nav>
  <div class="pub-actions"><a class="asc-btn asc-btn-ghost pub-login" href="/login" hreflang="fr">${t.login}</a><a class="asc-btn asc-btn-primary" href="/onboarding" hreflang="fr">${t.start}</a>
    <details class="pub-menu"><summary aria-label="${t.menu}">${icon("menu")}</summary><nav aria-label="${t.menu}">${nav.map(([h, l]) => `<a href="${h}">${l}</a>`).join("")}<a href="/login" hreflang="fr">${t.login}</a><a href="/" hreflang="fr" lang="fr">Site en français</a></nav></details></div>
</div></header>`;
  const playFooter = PLAY ? `<p class="pub-fine"><a data-play-store hidden href="${esc(PLAY)}" rel="noopener">${t.play}</a></p>` : "";
  const footer = `<footer class="pub-footer"><div class="pub-wrap"><div class="pub-footer-cols">
  <div><a class="pub-brand" href="${R["/"]}">${mark()}TITAN</a><p class="pub-fine" style="margin-top:12px;max-width:34ch">${t.tagline}</p></div>
  <div><h2 class="pub-foot-title">${t.foot.help}</h2><nav aria-label="${t.foot.help}"><a href="${R["/debuter-titan"]}">${t.nav.start}</a><a href="${R["/service"]}">${t.nav.support}</a><a href="${R["/supprimer-mon-compte"]}">${t.nav.deletion}</a></nav></div>
  <div><h2 class="pub-foot-title">${t.foot.trust}</h2><nav aria-label="${t.foot.trust}"><a href="${R["/legal_privacy"]}">${t.nav.privacy}</a><a href="/legal_cgu" hreflang="fr">${t.foot.terms}</a><a href="/legal_mentions" hreflang="fr">${t.foot.notice}</a><a href="/regles-communaute" hreflang="fr">${t.foot.rules}</a></nav></div>
  <div><h2 class="pub-foot-title">${t.foot.french}</h2><nav aria-label="${t.foot.french}"><a href="/" hreflang="fr" lang="fr">titan-app.fr</a><a href="/fonctionnalites" hreflang="fr">${t.foot.features}</a><a href="/niveaux-et-xp" hreflang="fr">${t.foot.levels}</a><a href="/changelog" hreflang="fr">${t.foot.changelog}</a></nav></div>
</div>${playFooter}<p class="pub-fine" data-i18n-machine>${t.machine}</p><small>${t.copyright}</small></div></footer>`;
  return { header, footer };
}

function fileOf(route) {
  return route.endsWith("/") ? `${route.slice(1)}index.html` : `${route.slice(1)}.html`;
}

const written = [];
for (const lang of LANGS.filter((l) => l !== "fr")) {
  // R: French address → address of the same page in this language (pages without a translation keep their French address).
  const R = new Proxy(Object.fromEntries(Object.entries(TRANSLATIONS).map(([fr, alt]) => [fr, alt[lang]])), { get: (o, k) => o[k] ?? k });
  const helpers = { icon, cards, faq, esc, E, C, typical, monthsTo, R, SUPPORT, docLayout, guideLayout, finalCta, table, frLink, locale: LOCALE[lang] };
  const t = CONTENT[lang](helpers);
  const { header, footer } = chrome(lang, t.chrome, R);
  mkdirSync(lang, { recursive: true });
  for (const [source, p] of Object.entries(t.pages)) {
    if (!TRANSLATIONS[source]) throw new Error(`${lang}: ${source} has no entry in TRANSLATIONS`);
    const route = TRANSLATIONS[source][lang];
    const file = fileOf(route);
    writeFileSync(file, page({ route, source, lang, title: p.title, description: p.description, image: p.image, schema: p.schema || [], body: p.body, headerHtml: header(route), footerHtml: footer, ogImageAlt: t.ogImageAlt }));
    written.push(file);
  }
  const missing = Object.keys(TRANSLATIONS).filter((source) => !t.pages[source]);
  if (missing.length) throw new Error(`${lang}: no text for ${missing.join(", ")}`);
}
console.log(`Public pages EN/DE (machine translation, not reviewed): ${written.join(", ")}`);
