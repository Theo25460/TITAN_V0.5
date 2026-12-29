// La navigation de TITAN (HUMAN DESIGN III, lot L1). Elle est dessinée dès la première image de chaque page de l'application : cinq
// entrées identiques partout, « Planning » en plus dans la colonne d'un ordinateur, une cloche et un portrait en haut, aucun menu.
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import vm from "node:vm";

const ROOT = new URL("..", import.meta.url).pathname;
const require = createRequire(import.meta.url);
const Cime = require("../js/core/cime.js");
const cime = readFileSync(ROOT + "js/core/cime.js", "utf8");
const source = readFileSync(ROOT + "js/app/shell-nav.js", "utf8");
const pages = readdirSync(ROOT).filter(f => f.endsWith(".html") && /src="\/js\/app\/shell\.js/.test(readFileSync(ROOT + f, "utf8")));
const COMPTE = { id: "u1", guest: false, name: "Camille R.", avatar: "ranger", frame: "frame-tide" };

function boot(stored, { shell = "", territory = "progres", entree = "", chemin = "/journal", recherche = "", extra = {}, plus = {} } = {}) {
  const store = new Map(stored === undefined ? [] : [["titan_shell_nav_v1", typeof stored === "string" ? stored : JSON.stringify(stored)]]);
  for (const [k, v] of Object.entries(plus)) store.set(k, v);
  const made = [], listeners = {}, found = {};
  const el = () => { const node = { className: "", attrs: {}, innerHTML: "", dataset: {}, setAttribute(k, v) { this.attrs[k] = v; } }; made.push(node); return node; };
  const body = { classList: { contains: c => c === "asc" }, dataset: { territory, ...(entree ? { entree } : {}), ...(shell ? { shell } : {}) }, prepend() {}, append() {} };
  const { titanIcon, titanMark } = require("../js/app/icons.js");
  const window = { titanIcon, titanMark, location: { pathname: chemin, search: recherche }, addEventListener: (n, f) => { (listeners[n] ||= []).push(f); }, ...extra };
  const context = { window, URLSearchParams, document: { body, title: "Progrès — TITAN", documentElement: { setAttribute() {} }, querySelector: s => found[s] || null, createElement: el },
    localStorage: { getItem: k => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, v), removeItem: k => store.delete(k) } };
  vm.runInNewContext(`${cime}\n${source}`, context);
  [found[".asc-rail"], found[".asc-topbar"], found[".asc-tabbar"]] = made;
  return { nav: window.titanShellNav, made, store, window, colonne: made[0]?.innerHTML, haut: made[1]?.innerHTML, barre: made[2]?.innerHTML, fire: n => (listeners[n] || []).forEach(f => f()) };
}
// <wbr> dit où un mot peut se couper : il ne se voit pas et ne se lit pas.
const liens = (html) => [...html.replaceAll("<wbr>", "").matchAll(/<a class="([^"]*)" href="([^"]+)"([^>]*)>(?:<svg[\s\S]*?<\/svg>)?(?:<span class="[^"]*"[^>]*>[\s\S]*?<\/span>)?(?:<span>([^<]*)<\/span>)?/g)].map(([, classe, href, attrs, nom]) => ({ classe, href, attrs, nom }));
const actif = (html) => liens(html).filter(l => /aria-current/.test(l.attrs)).map(l => l.href);

test("every application page reads icons and the navigation before its content, and the shell after", () => {
  assert.ok(pages.length >= 18);
  for (const page of pages) {
    const html = readFileSync(ROOT + page, "utf8");
    const at = name => html.indexOf(`src="/js/app/${name}.js`);
    assert.ok(at("icons") > 0 && at("icons") < at("shell-nav") && at("shell-nav") < at("shell"), `${page}: icons, shell-nav, then shell`);
    const main = html.search(/<main\b|<div\b/);
    assert.ok(at("shell-nav") < main, `${page}: the navigation is drawn before the content is parsed`);
    assert.equal(html.split(`src="/js/app/icons.js`).length, 2, `${page}: icons.js is read once`);
  }
});

test("NAV-01, NAV-02 : la barre du téléphone a cinq entrées, dans l'ordre, et aucun bouton de menu n'existe", () => {
  const { barre, haut, colonne } = boot(COMPTE);
  assert.deepEqual(liens(barre).map(l => [l.nom, l.href]), [["Accueil", "/aujourdhui"], ["Progrès", "/journal"], ["Séance", "/training"], ["Aventure", "/adventure"], ["Communauté", "/social"]]);
  assert.match(barre, /<span>Communauté<\/span>/, "le mot le plus long reste entier, à toute taille de texte (tests/e2e/grand-texte.e2e.mjs)");
  for (const html of [barre, haut, colonne]) assert.doesNotMatch(html, /<button|data-shell-more|Plus de destinations|\/fonctions/);
  assert.doesNotMatch(readFileSync(ROOT + "js/app/shell.js", "utf8"), /data-shell-more|openMore/);
});

test("NAV-04 : la colonne d'un ordinateur contient le bouton, puis chaque page rangée sous son groupe, Réglages et le portrait, rien d'autre", () => {
  const grands = liens(boot(COMPTE).colonne).filter(l => !/\bcoq-etroit\b/.test(l.classe));
  assert.deepEqual(grands.map(l => l.href), ["/aujourdhui", "/training", "/aujourdhui", "/prevoir", "/journal", "/stats", "/records", "/objectifs", "/adventure", "/social", "/social?vue=defis", "/social?vue=clubs", "/social?vue=amis", "/boutique", "/reglages", "/profile"]);
  assert.deepEqual(grands.slice(1, 15).map(l => l.nom), ["Nouvelle séance", "Accueil", "Planning", "Progrès", "Statistiques", "Records", "Objectifs", "Aventure", "Communauté", "Défis", "Clubs", "Amis", "Personnaliser", "Réglages"]);
  const { colonne } = boot(COMPTE);
  // Changé exprès : les groupes n'ont plus de titre muet, leur première entrée est celle du téléphone. Une page rangée dessous n'a pas de signe.
  assert.deepEqual(grands.filter(l => /\bcoq-fille\b/.test(l.classe)).map(l => l.nom), ["Planning", "Statistiques", "Records", "Objectifs", "Défis", "Clubs", "Amis"]);
  assert.equal(new Set(grands.slice(2, 15).map(l => l.href)).size, 13, "aucun raccourci en double");
  for (const l of grands) assert.ok(existsSync(`${ROOT}${l.href.slice(1).split("?")[0]}.html`), `${l.href} : la page existe`);
  assert.match(grands[1].attrs, /aria-keyshortcuts="N"/);
});

test("NAV-04 : « Espace coach » n'apparaît que pour une personne qui accompagne des sportifs, et pour ce compte seulement", () => {
  assert.doesNotMatch(boot(COMPTE).colonne, /Espace coach/);
  assert.match(boot(COMPTE, { plus: { "titan_coach_v1:u1": "1" } }).colonne, /href="\/coaching\?vue=coach"[^>]*>[\s\S]*?Espace coach/);
  assert.doesNotMatch(boot(COMPTE, { plus: { "titan_coach_v1:u2": "1" } }).colonne, /Espace coach/);
  const { nav, store, made } = boot(COMPTE);
  nav.coach("u1", true);
  assert.equal(store.get("titan_coach_v1:u1"), "1");
  assert.match(made[0].innerHTML, /Espace coach/, "la colonne suit aussitôt");
  nav.coach("u1", false);
  assert.equal(store.has("titan_coach_v1:u1"), false);
  assert.doesNotMatch(made[0].innerHTML, /Espace coach/);
});

test("NAV-21 : le rail d'une tablette a les cinq entrées du téléphone, dans le même ordre, et le portrait", () => {
  const rail = liens(boot(COMPTE).colonne).filter(l => !/\bcoq-large\b/.test(l.classe) && l.classe !== "asc-brand");
  assert.deepEqual(rail.map(l => l.href), ["/aujourdhui", "/journal", "/training", "/adventure", "/social", "/profile"]);
  assert.deepEqual(rail.slice(0, 5).map(l => l.nom), ["Accueil", "Progrès", "Séance", "Aventure", "Communauté"]);
});

test("NAV-13 : la barre du haut n'a que deux cibles, une cloche et un portrait, chacune nommée ; ni niveau, ni pastille, ni écusson", () => {
  const { haut, colonne } = boot({ ...COMPTE, level: 14, rank: "gardien" });
  assert.deepEqual(liens(haut).map(l => l.href), ["/profile", "/notifications"]);
  assert.match(haut, /href="\/notifications"[^>]*aria-label="Notifications"/);
  assert.match(haut, /href="\/profile"[^>]*aria-label="Profil"/);
  for (const html of [haut, colonne]) assert.doesNotMatch(html, /NIV|Niveau|asc-sync|assets\/(?:ranks|insignes)/);
  assert.match(colonne, /<span class="coq-nom">Camille R\.<\/span>/);
  assert.match(colonne, /data-frame="frame-tide"/);
});

test("sur le Profil, la roue des réglages prend la place du portrait", () => {
  const { haut } = boot(COMPTE, { territory: "profil", chemin: "/profile" });
  assert.deepEqual(liens(haut).map(l => l.href), ["/notifications", "/reglages"]);
  assert.match(haut, /href="\/reglages"[^>]*aria-label="Réglages"/);
});

test("l'entrée active : la page elle-même, ou la partie où elle se range", () => {
  const cas = [
    ["/journal", "progres", "", "/journal", "page"], ["/stats", "progres", "", "/journal", "true"], ["/records", "progres", "", "/journal", "true"],
    ["/aujourdhui", "qg", "", "/aujourdhui", "page"], ["/prevoir", "progres", "planning", "/aujourdhui", "true"], ["/objectifs", "progres", "planning", "/aujourdhui", "true"],
    ["/training", "seance", "", "/training", "page"], ["/social", "communaute", "", "/social", "page"], ["/defi", "communaute", "", "/social", "true"], ["/adventure", "aventure", "", "/adventure", "page"],
  ];
  for (const [chemin, territory, entree, attendu, valeur] of cas) {
    const { barre } = boot(COMPTE, { chemin, territory, entree });
    assert.deepEqual(actif(barre), [attendu], chemin);
    assert.match(barre, new RegExp(`href="${attendu}" aria-current="${valeur}"`), chemin);
  }
  for (const [chemin, territory, entree] of [["/profile", "profil", ""], ["/reglages", "profil", "reglages"], ["/boutique", "atelier", ""], ["/coaching", "coaching", ""], ["/notifications", "qg", "notifications"]]) {
    assert.deepEqual(actif(boot(COMPTE, { chemin, territory, entree }).barre), [], `${chemin} n'est pas une entrée de la barre`);
  }
  const planning = boot(COMPTE, { chemin: "/prevoir", territory: "progres", entree: "planning" }).colonne;
  assert.match(planning, /class="[^"]*coq-large[^"]*" href="\/prevoir" aria-current="page"/, "dans la colonne, Planning est l'entrée active");
  assert.match(planning, /class="[^"]*coq-etroit[^"]*" href="\/aujourdhui" aria-current="true"/, "le rail d'une tablette, sans Planning, montre Accueil");
  // Dans la colonne, une page de Progrès ou de Communauté est elle-même l'entrée active, une seule à la fois.
  for (const [chemin, territory, recherche, attendu] of [["/journal", "progres", "", "/journal"], ["/stats", "progres", "", "/stats"], ["/records", "progres", "", "/records"], ["/social", "communaute", "", "/social"], ["/social", "communaute", "?vue=clubs", "/social?vue=clubs"]]) {
    const { colonne } = boot(COMPTE, { chemin, territory, recherche });
    assert.deepEqual(liens(colonne).filter(l => /\bcoq-large\b/.test(l.classe) && /aria-current/.test(l.attrs)).map(l => l.href), [attendu], chemin + recherche);
  }
  assert.match(boot(COMPTE, { chemin: "/coaching", recherche: "?vue=coach", territory: "coaching", plus: { "titan_coach_v1:u1": "1" } }).colonne, /href="\/coaching\?vue=coach" aria-current="page"/);
});

test("nothing remembered, a damaged memory or a forged one: the visitor, and no markup from storage", () => {
  for (const stored of [undefined, "{broken", { guest: true }, { name: "" }, { name: 4 }]) {
    assert.match(boot(stored).colonne, /<span class="coq-nom">Découverte<\/span>/);
  }
  const { colonne } = boot({ id: "u1", name: `<img src=x onerror=alert(1)>`, avatar: "../../x", frame: `x" onload="y` });
  assert.doesNotMatch(colonne, /<img src=x/);
  assert.match(colonne, /&lt;img src=x onerror=alert\(1\)&gt;/);
  // Un portrait inconnu donne la montagne du compte, dessinée ici : rien de la mémoire n'arrive dans l'adresse.
  const [portrait, ...autres] = [...colonne.matchAll(/<img[^>]*class="av[^>]*>|<img[^>]*src="([^"]*)"[^>]*>/g)].map((m) => /src="([^"]*)"/.exec(m[0])[1]);
  assert.equal(portrait, Cime.image("u1"));
  assert.deepEqual(autres, []);
  assert.doesNotMatch(colonne, /data-frame|onload|\.\.\/x/);
});

test("a focused flow draws no navigation; forgetting removes the memory; the abandoned flag changes nothing", () => {
  assert.equal(boot(COMPTE, { shell: "none" }).made.length, 0);
  const { nav, store, barre } = boot(COMPTE);
  nav.remember({ id: "u2", guest: false, name: "Lou", avatar: "scout" });
  assert.equal(JSON.parse(store.get("titan_shell_nav_v1")).name, "Lou");
  nav.remember({ guest: true });
  assert.equal(store.has("titan_shell_nav_v1"), false);
  for (const etat of [true, false]) assert.equal(boot(COMPTE, { plus: { "titan_flags_v1:u1": JSON.stringify({ at: 1, flags: { "screens.nav_b1": etat } }) } }).barre, barre);
});

test("NAV-05, NAV-06, NAV-07 : Progrès a un titre et trois segments, écrits dans la page, et rien d'autre n'y mène", () => {
  const vues = [["/journal", "Séances", "journal.html"], ["/stats", "Statistiques", "stats.html"], ["/records", "Records", "records.html"]];
  for (const [adresse, , page] of vues) {
    const html = readFileSync(ROOT + page, "utf8");
    assert.match(html, /<h1[^>]*>Progrès<\/h1>/, page);
    const nav = /<nav class="asc-subnav"[^>]*aria-label="Vues de Progrès"[^>]*>([\s\S]*?)<\/nav>/.exec(html)?.[1] || "";
    assert.deepEqual([...nav.matchAll(/href="([^"]+)"[^>]*>([^<]+)</g)].map(m => [m[1], m[2]]), vues.map(v => v.slice(0, 2)), page);
    assert.match(nav, new RegExp(`href="${adresse}" aria-current="page"`), page);
  }
  for (const page of ["prevoir.html", "objectifs.html", "training.html", "sortie.html"]) assert.doesNotMatch(readFileSync(ROOT + page, "utf8"), /asc-subnav/, `${page} n'a pas de seconde navigation`);
});

test("le Camp de base s'ouvre à l'adresse de la séance en direct, mais la barre le range dans Aventure", () => {
  const camp = boot(COMPTE, { territory: "seance", chemin: "/seance-live", recherche: "?vue=camp" });
  assert.equal(camp.nav.territory(), "aventure");
  assert.deepEqual([...new Set(actif(camp.barre))], ["/adventure"]);
  for (const recherche of ["", "?sport=running", "?vue=autre"]) {
    const seance = boot(COMPTE, { territory: "seance", chemin: "/seance-live", recherche });
    assert.equal(seance.nav.territory(), "seance", recherche);
    assert.deepEqual([...new Set(actif(seance.barre))], ["/training"], recherche);
  }
});

test("every page that opts in to page transitions reads passage.js in its head, and only the two page families opt in", () => {
  // L9: the public pages opt in from css/titan/public.css, the sheet they all load, so the folders under css/ are read too.
  const sheets = readdirSync(ROOT + "css", { recursive: true }).filter(f => f.endsWith(".css") && /@view-transition/.test(readFileSync(ROOT + "css/" + f, "utf8")));
  assert.deepEqual(sheets.sort(), ["signature.css", "titan/public.css"]);
  let count = 0;
  for (const page of readdirSync(ROOT).filter(f => f.endsWith(".html"))) {
    const html = readFileSync(ROOT + page, "utf8");
    if (!/css\/(signature|titan\/public)\.css/.test(html)) continue;
    count++;
    const head = html.slice(0, html.indexOf("</head>"));
    assert.match(head, /<script src="\/js\/passage\.js\?v=[^"]+"><\/script>/, `${page}: passage.js is read before the page is shown`);
  }
  assert.ok(count >= 45);
  const passage = readFileSync(ROOT + "js/passage.js", "utf8");
  assert.match(passage, /pagereveal/);
  assert.match(passage, /\^Transition was \(aborted\|skipped\)/, "only the browser's own abandoned transition is answered");
});

test("NAV-08 : l'annuaire « Toutes les fonctions » n'existe plus, et rien de publié n'y mène", () => {
  for (const f of ["fonctions.html", "js/app/fonctions.js", "js/core/directory.js"]) assert.equal(existsSync(ROOT + f), false, f);
  const fichiers = (dossier) => readdirSync(ROOT + dossier, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? fichiers(`${dossier}${e.name}/`) : [dossier + e.name]));
  const publies = [...readdirSync(ROOT).filter(f => /\.(html|js|json|xml|txt|webmanifest)$/.test(f)), ...["js/", "en/", "de/", "netlify/", "supabase/", "tools/content/", "tools/lib/"].filter(d => existsSync(ROOT + d)).flatMap(fichiers)];
  assert.ok(publies.length > 200);
  assert.deepEqual(publies.filter(f => /\.(html|m?js|ts|json|xml|txt|webmanifest|sql)$/.test(f) && /["'`(=/]fonctions(?:\.html)?["'`#?)<\s]|TitanDirectory|Toutes les fonctions/.test(readFileSync(ROOT + f, "utf8"))), []);
  // L'ancienne adresse mène à l'Aide, dans les deux registres.
  const netlify = readFileSync(ROOT + "netlify.toml", "utf8"), routes = JSON.parse(readFileSync(ROOT + "tools/seo/manifest.json", "utf8")).routes;
  for (const de of ["/fonctions", "/fonctions.html"]) {
    assert.ok(netlify.includes(`from = "${de}"\nto = "/service"\nstatus = 301\nforce = true`), de);
    assert.deepEqual(routes.filter(r => r.path === de).map(r => [r.group, r.location]), [["redirect", "/service"]]);
  }
});
