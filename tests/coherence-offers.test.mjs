// Lot 6, global coherence: what TITAN says must be what TITAN does. The figures are read from the code that enforces them
// (SQL migrations, the ad policy, the feature-flag defaults) and compared with every place that states them: the Android
// billing texts, the generated public pages, the legal texts and the texts of the web application. A wording change that
// reintroduces a contradiction (another number of coached athletes, a price written by hand, « sans publicité » for the whole
// product, TITAN LIVE presented as open to everyone, a new per-player table the privacy policy ignores) fails here.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { after, test } from "node:test";
import { frenchCatalogue, readMobileFr } from "./lib/mobile-fr.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
const OFFRES = createRequire(import.meta.url)("../js/core/offres.js");
// Mobile sources are read with their French catalogue texts in place of t("…") calls (C2): the French app says the same.
const read = (p) => (p.startsWith("mobile/src/") ? readMobileFr(p) : readFileSync(join(root, p), "utf8"));
const MIGRATIONS = readdirSync(join(root, "supabase/migrations")).filter((f) => f.endsWith(".sql")).sort();
const sql = (file) => read(`supabase/migrations/${file}`);
/** The body of the LAST migration that defines a function: a later migration that changes a limit moves this test with it. */
const latestFunction = (name) => {
  const marker = `create or replace function ${name}(`;
  const file = MIGRATIONS.filter((f) => sql(f).includes(marker)).at(-1);
  assert.ok(file, `no migration defines ${name}`);
  const text = sql(file);
  const start = text.lastIndexOf(marker);
  return text.slice(start, text.indexOf("$function$;", start));
};
const int = (text, re, what) => {
  const m = text.match(re);
  assert.ok(m, `the SQL no longer states ${what}: update this test with the new rule, then every text that quotes it`);
  return Number(m[1]);
};
const NBSP = /[  ]/g;
/** Visible text of a page: no scripts, styles or tags; entities, non-breaking spaces and break points (L9: &shy;, <wbr>, never seen) normalised. */
const visible = (html) => html.replace(/&shy;|<wbr>/g, "").replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, " ").replace(/<[^>]+>/g, " ")
  .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&gt;/g, ">").replace(/&lt;/g, "<").replace(NBSP, " ").replace(/\s+/g, " ");

/* ---------- The generated public pages, rebuilt from their generators (the committed copies equal them: public-generators.test.mjs). ---------- */
const output = mkdtempSync(join(tmpdir(), "titan-coherence-"));
after(() => rmSync(output, { recursive: true, force: true }));
symlinkSync(join(root, "js"), join(output, "js"), "dir");
for (const generator of ["tools/build-public-site.mjs", "tools/build-public-docs.mjs"]) execFileSync(process.execPath, [join(root, generator)], { cwd: output, stdio: "pipe" });
const PAGES = Object.fromEntries(readdirSync(output).filter((f) => f.endsWith(".html")).map((f) => [f, visible(readFileSync(join(output, f), "utf8"))]));
const page = (name) => { assert.ok(PAGES[name], `${name} is no longer generated`); return PAGES[name]; };
/** Pages that describe data processing: they may name a feature that is not open to everyone, with its condition. */
const LEGAL_DATA_PAGES = ["legal_privacy.html", "supprimer-mon-compte.html"];

/* ---------- Sources of truth ---------- */
const coachPlan = latestFunction("private.titan_coach_plan");
const coachCapacity = latestFunction("private.titan_coach_capacity");
const SEATS = {
  coach: int(coachPlan, /case pp\.plan when 'coach_pro' then \d+ else (\d+) end/, "the Coach seats"),
  coach_pro: int(coachPlan, /case pp\.plan when 'coach_pro' then (\d+) else \d+ end/, "the Coach Ultra seats"),
  // Decision of 27/12/2026 (20270105220100): the places come from the Coach offer alone. TITAN+ or a free account: what is left without one.
  none: int(coachCapacity, /select coalesce\(\(select p\.seats from private\.titan_coach_plan\(p_uid\) p\), (\d+)\)/, "the capacity without a Coach offer"),
};
const seatsMigration = sql(MIGRATIONS.filter((f) => sql(f).includes("create table if not exists private.titan_plan_products")).at(-1));
const SERVER_PLANS = seatsMigration.match(/plan text not null check \(plan in \(([^)]+)\)\)/)[1].split(",").map((s) => s.trim().replace(/'/g, "")).sort();

const billing = read("mobile/src/lib/playBilling.ts");
const ANDROID_PLANS = [...billing.matchAll(/\{ id: [^,]+, plan: "([a-z_]+)", kind: "([a-z]+)", name: "([^"]+)", tagline: "([^"]+)", perks: \[([^\]]+)\] \}/g)]
  .map((m) => ({ plan: m[1], kind: m[2], name: m[3], tagline: m[4], perks: [...m[5].matchAll(/"([^"]+)"/g)].map((p) => p[1]) }));
const androidPlan = (key) => ANDROID_PLANS.find((p) => p.plan === key);
const plusScreen = read("mobile/src/screens/settings/TitanPlusScreen.tsx");
// L7 : TitanPlusScreen (Google Play) et TitanPlusIos (App Store) donnent leurs prix et leurs gestes à la même vue.
const offre = read("mobile/src/screens/settings/Offre.tsx");
// L7 : l'offre de l'application est dans le Profil (js/app/titan-plus.js) et ses phrases dans js/textes/fr.js, bloc « offre ».
const textes = read("js/textes/fr.js");
const atelier = [read("js/app/atelier.js"), read("js/app/titan-plus.js"), textes.slice(textes.indexOf("      offre: {"))].join("\n");
assert.match(atelier, /refusPlay/, "the block of the offer moved in js/textes/fr.js");
// L8 : l'espace coach est dans js/app/coach-espace.js et ses phrases dans js/textes/fr.js, bloc « coach ».
const espace = read("js/app/coach-espace.js");
const phrasesCoach = textes.slice(textes.indexOf("\n    coach: {"), textes.indexOf("\n    },", textes.indexOf("\n    coach: {")));
assert.match(phrasesCoach, /SEAT_CHURN_LIMIT/, "the block of the coaching moved in js/textes/fr.js");
const coaching = [read("js/app/coaching.js"), espace, phrasesCoach].join("\n");
const seance = read("js/app/seance.js");

test("the server's plans are the ones Android sells, under the same keys", () => {
  assert.deepEqual(SERVER_PLANS, ["coach", "coach_pro", "titan_plus"]);
  assert.deepEqual(ANDROID_PLANS.map((p) => p.plan).sort(), SERVER_PLANS, "PLANS of playBilling.ts and private.titan_plan_products agree");
  assert.equal(androidPlan("coach_pro").name, "Coach Ultra");
  assert.equal(androidPlan("coach").name, "Coach");
  assert.equal(androidPlan("titan_plus").name, "TITAN+");
});

test("the higher coach offer has one public name everywhere: Coach Ultra", () => {
  assert.match(espace, /a\.offre\.plan === "coach_pro" \? "places\.ultra" : "places\.coach"/, "the coach workspace names the server plan like the store");
  assert.match(phrasesCoach, /\n        coach: "Coach",\n        ultra: "Coach Ultra",/);
  const texts = { ...PAGES, "playBilling.ts": billing, "TitanPlusScreen.tsx": plusScreen, "Offre.tsx": offre, "atelier.js": atelier, "coaching.js": coaching };
  for (const [name, text] of Object.entries(texts)) assert.doesNotMatch(text, /Coach Pro\b|Coach Premium|TITAN Coach Pro/, `${name}: the offer is called Coach Ultra`);
});

test("coached-athlete capacities: SQL, Android offers, public pages, legal terms and the web application state the same places", () => {
  assert.deepEqual(SEATS, { coach: 5, coach_pro: 15, none: 0 }, "a capacity changed on the server: every text below must change with it");
  const { coach, coach_pro: ultra } = SEATS;
  assert.doesNotMatch(coachCapacity, /titan_plus|entitlement/, "no other subscription gives places");

  // Android: the offer cards.
  assert.equal(androidPlan("coach").tagline, `Pour accompagner ${coach} sportifs`);
  assert.ok(androidPlan("coach").perks.includes(`${coach} sportifs suivis bénéficient de TITAN+`));
  assert.equal(androidPlan("coach_pro").tagline, `Pour accompagner ${ultra} sportifs`);
  assert.ok(androidPlan("coach_pro").perks.includes(`${ultra} sportifs suivis bénéficient de TITAN+`));

  // Public offer pages (landing and /titan-plus share one source).
  for (const name of ["index.html", "titan-plus.html"]) {
    const text = page(name);
    assert.ok(text.includes(`Accompagne ${coach} sportifs.`) && text.includes(`Toi + ${coach} sportifs avec TITAN+ inclus`), `${name}: Coach`);
    assert.ok(text.includes(`Accompagne ${ultra} sportifs.`) && text.includes(`Toi + ${ultra} sportifs avec TITAN+ inclus`), `${name}: Coach Ultra`);
    assert.ok(text.includes("5 routines, suivi par un coach, profil public (optionnel)"), `${name}: being followed is free`);
    assert.ok(text.includes(`Suivre des sportifs demande une offre Coach : ${coach} avec Coach, ${ultra} avec Coach Ultra ; TITAN+ seul ne le permet pas. Être suivi par un coach reste gratuit.`), `${name}: the rule in one sentence`);
  }
  assert.ok(page("titan-plus.html").includes(`Sportifs suivis dans l’espace coach — — ${coach} avec Coach, ${ultra} avec Coach Ultra`), "comparison table");
  assert.ok(page("titan-plus.html").includes("Être suivi par un coach Inclus Inclus Inclus"), "comparison table: the athlete's side");
  assert.ok(page("titan-plus.html").includes(`TITAN+ permet-il de suivre des sportifs ? Non. Suivre des sportifs demande une offre Coach : ${coach} sportifs avec Coach, ${ultra} avec Coach Ultra`), "TITAN+ FAQ");
  assert.ok(page("fonctionnalites.html").includes("Être suivi par un coach est gratuit aussi.") && page("fonctionnalites.html").includes(`Avec une offre Coach, suis ${coach} ou ${ultra} sportifs`), "features");

  // The coach guide: its table and its search description.
  const guide = page("pour-les-coachs.html");
  for (const row of [`Coach Tarif affiché par Google Play ${coach} Inclus`, `Coach Ultra Tarif affiché par Google Play ${ultra} Inclus`]) {
    assert.ok(guide.includes(row), `coach guide table: ${row}`);
  }
  assert.ok(guide.includes("Suivre des sportifs demande une de ces deux offres : ni le Classique ni TITAN+ seul ne le permettent. Le sportif ne paie jamais pour être suivi."), "coach guide: the rule");
  assert.ok(readFileSync(join(output, "pour-les-coachs.html"), "utf8").includes(`${coach} sportifs avec Coach, ${ultra} avec Coach Ultra ; gratuit pour le sportif suivi.`), "coach guide description");
  // 20261121100000: the places apply to every coach action; links beyond them are paused, never revoked (sql/tests/300_monetisation_coach_capacity.sql).
  assert.ok(guide.includes(`En passant de Coach Ultra à Coach, les suivis les plus récents, au-delà de ${coach}, sont mis en pause ; à la fin de l’offre, tous le sont. Rien n’est supprimé ni révoqué`), "coach guide: the pause rule");
  assert.ok(readFileSync(join(root, "supabase/migrations/20261121100000_coach_capacity_enforced.sql"), "utf8").includes("'COACH_CAPACITY_PAUSED'"), "the rule the guide states is the server's");

  // Terms and partnerships.
  const terms = page("legal_cgu.html");
  assert.ok(terms.includes(`Coach comprend le coach et ${coach} sportifs avec TITAN+ inclus ; Coach Ultra comprend le coach et ${ultra} sportifs`), "terms 4.2 bis: seats");
  assert.ok(terms.includes(`celui de l’offre : ${coach} ou ${ultra}. Sans offre Coach, un compte ne peut suivre aucun sportif, même avec TITAN+. Être suivi par un coach est gratuit.`), "terms 4.2 bis: capacities");
  assert.ok(terms.includes("Cette règle s’applique à partir de la mise en ligne de la version 14 de ces conditions."), "terms 4.2 bis: when it starts");
  assert.ok(terms.includes("le fait d’être suivi par un coach sont gratuits"), "terms 3: what stays free");
  const words = { 5: "Cinq", 15: "quinze" };
  assert.ok(page("partenariats.html").includes(`${words[coach]} sportifs suivis avec Coach, ${words[ultra]} avec Coach Ultra`), "partnerships");

  // Web application.
  assert.doesNotMatch(atelier.match(/avantages: \{\s*comparer: "[\s\S]*?\}/)[0], /sportifs/, "TITAN+ in the Profil promises no athlete");
  assert.match(phrasesCoach, /sansOffre: \{[\s\S]*?gratuit: "Être suivi par un coach reste gratuit\."/, "coach workspace without an offer");
  assert.ok(phrasesCoach.includes(`coach: "${coach} sportifs suivis"`) && phrasesCoach.includes(`ultra: "${ultra} sportifs suivis"`), "coach workspace: what each offer gives");
  // The former rule (3 athletes for free, 20 with TITAN+) is written nowhere any more, in any language. The news keep the past.
  const everyPage = { ...PAGES, "en/index.html": visible(read("en/index.html")), "de/index.html": visible(read("de/index.html")) };
  for (const [name, text] of Object.entries(everyPage)) assert.doesNotMatch(text, /\b(?:3|20|[Tt]rois|[Vv]ingt) (?:sportifs|athletes|Sportler)\b|capacité coach/, `${name}: the former places`);

  // No other number of coached athletes anywhere an offer is described.
  const allowed = new Set([coach, ultra]);
  const offerTexts = { ...Object.fromEntries(["index.html", "titan-plus.html", "pour-les-coachs.html", "legal_cgu.html", "partenariats.html", "fonctionnalites.html"].map((n) => [n, page(n)])),
    "playBilling.ts": billing, "TitanPlusScreen.tsx": plusScreen, "atelier.js": atelier, "coaching.js": coaching };
  for (const [name, text] of Object.entries(offerTexts)) {
    for (const m of text.replace(NBSP, " ").matchAll(/(\d+) (?:sportifs|athlètes)\b/g)) assert.ok(allowed.has(Number(m[1])), `${name}: « ${m[0]} » is not a capacity the server knows`);
  }
});

test("the seat rotation limit of the server is published in the terms and explained in the coach workspace", () => {
  const accept = sql(MIGRATIONS.filter((f) => sql(f).includes("SEAT_CHURN_LIMIT")).at(-1));
  const rule = accept.match(/accepted_at>now\(\)-interval '(\d+) days'\)>=greatest\(v_limit\*(\d+),(\d+)\) then raise exception 'SEAT_CHURN_LIMIT'/);
  assert.ok(rule, "the rotation rule moved: update the terms with it");
  assert.deepEqual(rule.slice(1).map(Number), [30, 2, 6]);
  assert.ok(page("legal_cgu.html").includes("le nombre de suivis acceptés sur 30 jours glissants est limité à deux fois sa capacité (6 au moins)"));
  assert.match(coaching, /SEAT_CHURN_LIMIT: "Trop de nouveaux suivis en 30 jours/);
});

test("no price is written by hand: Google Play shows it (Android texts, web application, every public page), except TITAN+ in France", () => {
  const amount = /\d+(?:[,.]\d{1,2})? ?(?:€|euros?\b|EUR\b)(?: ?(?:\/|par) ?(?:mois|an))?/g;
  for (const [name, text] of Object.entries({ ...PAGES, "playBilling.ts": billing.replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, ""), "TitanPlusScreen.tsx": plusScreen, "Offre.tsx": offre, "atelier.js": atelier, "coaching.js": coaching })) {
    const found = [...text.replace(NBSP, " ").matchAll(amount)].map((m) => m[0]).filter((a) => !/^0 ?€$/.test(a) && !(/^(?:titan-plus|index|(?:en|de)\/index)\.html$/.test(name) && /^4,99 ?€(?: par mois)?$/.test(a)));
    assert.deepEqual(found, [], `${name}: a price is written (${found.join(", ")}); the only amount TITAN states is « 0 € » for the free offer`);
  }
  // One exception, decided by the owner: TITAN+ in France, on the public pages (since 29/12/2026, tools/lib/prix.mjs reads this very constant) and on the
  // offer screen of the site, near the button that leads to Google Play. One constant; null
  // removes the amount and brings back « Prix affiché par Google Play ». The sentence next to it says where this price applies.
  const written = read("js/app/titan-plus.js").match(/const PRIX_FRANCE = ([^;]+);/g);
  assert.equal(written.length, 1);
  assert.match(written[0], /= (?:4\.99|null);$/, "4,99 € exactly, or no amount");
  assert.equal(read("js/app/titan-plus.js").match(/4[.,]99/g)?.length ?? 0, written[0].includes("null") ? 0 : 1, "written once");
  assert.ok(atelier.includes('prixFrance: "{prix} par mois, sans engagement"') && atelier.includes('prixAilleurs: "Prix français. Ailleurs, vois Google Play."'));
  assert.match(billing, /The PRICE is never written here: it comes from Google Play/);
  // The Android screen shows the price Google Play gave, or a sentence without a number, and says where the renewal is stopped.
  assert.match(plusScreen, /const prix = \(id: string\) => offerOf\(id\)\?\.price \?\? \(live \? "[^"\d€]+" : "[^"\d€]+"\);/);
  assert.match(plusScreen, /prix: prix\(p\.id\)/);
  assert.match(offre, /testID=\{`price-\$\{p\.plan\}`\}>\{p\.prix\}</);
  assert.match(plusScreen, /legal=\{live \? <Txt as="legend">\{"Renouvellement automatique\. Résiliation dans Google Play\."\}/);
  for (const name of ["index.html", "titan-plus.html", "pour-les-coachs.html"]) assert.match(page(name), /Tarif affiché par Google Play/, name);
  assert.ok(page("legal_cgu.html").includes("le prix applicable, les taxes, la période facturée, les conditions d’une éventuelle offre et le renouvellement sont ceux affichés par Google Play"));
});

test("TITAN+ limits: comparisons, saved views and routines are the ones the code enforces", () => {
  const comparisons = sql(MIGRATIONS.filter((f) => /p_weeks not in \(/.test(sql(f))).at(-1)).match(/p_weeks not in \((\d+),(\d+),(\d+)\)/).slice(1).map(Number);
  assert.deepEqual(comparisons, [4, 12, 26]);
  const [a, b, c] = comparisons;
  assert.ok(androidPlan("titan_plus").perks.some((p) => p.includes(`Comparaisons sur ${b} ou ${c} semaines`)) && !androidPlan("titan_plus").perks.some((p) => /titan-app|\bsite\b/i.test(p)), "Android names the comparisons and sends nobody to the website");
  for (const name of ["index.html", "titan-plus.html"]) assert.ok(page(name).includes(`Comparaisons sur ${b} ou ${c} semaines`) && page(name).includes(`Comparaison de tes ${a} dernières semaines aux ${a} d’avant`), name); // F38: four weeks are free

  const views = int(sql(MIGRATIONS.filter((f) => sql(f).includes("raise exception 'VIEW_LIMIT'")).at(-1)), /titan_analysis_views where user_id=u\)>=(\d+) then\s+raise exception 'VIEW_LIMIT'/, "the saved views limit");
  assert.equal(views, 10);
  for (const name of ["index.html", "titan-plus.html"]) assert.ok(page(name).includes(`${views} comparaisons ou bilans gardés avec leurs réglages`), name);
  // Changed on purpose: the offer page explains the views once, no longer three times. Every number it gives must still be the server's.
  assert.ok(page("titan-plus.html").includes(`TITAN+ en garde ${views} pour toi`));
  assert.deepEqual([...new Set([...page("titan-plus.html").matchAll(/(\d+) comparaisons ou bilans/g)].map((m) => Number(m[1])))], [views]);

  const routines = seance.match(/const limite = window\.titanIsElite\?\.\(\) \? (\d+) : (\d+);/);
  assert.ok(routines, "the routine limit moved in js/app/seance.js");
  const [plus, free] = routines.slice(1).map(Number);
  assert.deepEqual([plus, free], [20, 5]);
  for (const name of ["index.html", "titan-plus.html"]) assert.ok(page(name).includes(`${plus} routines nommées au lieu de ${free}`) && page(name).includes(`${free} routines, suivi par un coach`), name);
  // N10: the offer in the Profil reads its numbers in the matrix (js/core/offres.js); the texts only keep their place.
  assert.deepEqual([OFFRES.nombre("routines", "titan_plus"), OFFRES.nombre("routines", "gratuit"), OFFRES.nombre("vues", "titan_plus"), ...OFFRES.SEMAINES], [plus, free, views, ...comparisons], "the matrix");
  assert.ok(atelier.includes('"{n} routines, {vues} analyses enregistrées"') && atelier.includes('"{gratuit} routines en gratuit"') && atelier.includes('"Compare {long} semaines"') && atelier.includes('"{libre} semaines en gratuit"'), "the offer in the Profil");
  // Since R12 the routines are kept and filled in the application too, with the same two limits.
  assert.match(read("mobile/src/core/routines.ts"), new RegExp(`ROUTINES_MAX = \\{ free: ${free}, plus: ${plus} \\}`));
  const routinePerk = androidPlan("titan_plus").perks.find((p) => /routines/.test(p));
  assert.equal(routinePerk, `${plus} routines nommées au lieu de ${free}`);
});

test("R12: every TITAN+ advantage opens in the application, none sends to the website", () => {
  const SITE = /titan-app|\bsite\b|\bwebsite\b|\bwebseite\b|https?:/i;
  assert.deepEqual(androidPlan("titan_plus").perks.filter((p) => SITE.test(p)), [], "the perks of the purchase card");
  const said = [...read("mobile/src/i18n/messages/profil.ts").matchAll(/"(profil\.offre\.avantages\.\w+)":\s*"([^"]*)"/g)];
  assert.equal(said.length, 27, "nine advantage texts in three languages");
  assert.deepEqual(said.filter(([, , text]) => SITE.test(text)).map(([, key, text]) => `${key} : ${text}`), []);
  // Each row of the offer has a destination in the application, and the file opens no web address.
  const screen = read("mobile/src/screens/settings/TitanPlusScreen.tsx"), offer = read("mobile/src/screens/settings/Offre.tsx");
  const ids = offer.match(/export type AvantageOuvert = ([^;]+);/)[1].match(/\w+/g);
  const listed = [...offer.match(/const AVANTAGES[^=]*= \[(.+)\];/)[1].matchAll(/\["(\w+)", "/g)].map((m) => m[1]).filter((id) => id !== "pub");
  assert.deepEqual(listed, ids, "an advantage of the card without a destination");
  assert.match(screen, /navigate\("Routines"\)/);
  assert.match(screen, /navigate\("Laboratoire"\)/);
  assert.match(screen, /navigate\("Atelier"\)/);
  assert.match(screen, /navigate\("Analyse", \{ kind: id === "bilans" \? "report" : "comparison" \}\)/);
  for (const [name, code] of [["Offre", offer], ["TitanPlusScreen", screen]]) assert.doesNotMatch(code, /Linking|siteUrl|openBrowser/, name);
});

test("advertising: the texts describe what the Android ad code and the website really do", () => {
  // The three banner placements of the code are the three screens the terms name.
  const placements = read("mobile/src/ads/adIds.ts").match(/export type Placement = ([^;]+);/)[1].split("|").map((s) => s.trim().replace(/"/g, "")).sort();
  assert.deepEqual(placements, ["hq", "journal", "stats"]);
  const mobileSources = (dir) => readdirSync(join(root, dir), { recursive: true }).filter((f) => /\.tsx$/.test(f)).map((f) => [f, read(`${dir}/${f}`)]);
  const hosts = mobileSources("mobile/src/screens").filter(([, text]) => /<AdBanner placement="/.test(text)).map(([f, text]) => `${f.split("/").at(-1)}:${text.match(/<AdBanner placement="([a-z]+)"/)[1]}`).sort();
  assert.deepEqual(hosts, ["HomeScreen.tsx:hq", "JournalScreen.tsx:journal", "ProgressScreen.tsx:stats"], "a banner moved or was added: the terms (article 3) must say so");
  // The terms describe the placements and rules of the free build with ads (see the next test: the release shipped shows them).
  const terms = page("legal_cgu.html");
  assert.ok(terms.includes("une bannière sur le QG, le Journal et Progrès, et parfois un écran après l’enregistrement d’une séance"));
  // Never during a session, never for a premium right (own TITAN+, coach plan or a seat received from a coach).
  const policy = read("mobile/src/ads/policy.ts");
  assert.match(policy, /if \(c\.premium\) return no\("premium"\);/);
  assert.match(policy, /if \(c\.sessionActive\) return no\("session-active"\);/);
  assert.match(policy, /if \(!c\.consent\) return no\("no-consent"\);/);
  assert.ok(terms.includes("Elles n’apparaissent qu’après le formulaire de consentement de Google"));
  assert.ok(terms.includes("jamais pendant une séance, et jamais avec TITAN+, y compris une place reçue d’un coach, ni avec une offre Coach"));
  for (const plan of ANDROID_PLANS) assert.ok(plan.perks.includes("Aucune publicité"), `${plan.name}: the paid offer says it has no ads`);

  // The website loads no advertising script, and no page may promise an ad-free TITAN without saying « site »: the free Android
  // application shows ads since 2.0, and « sans publicité » for the whole product is false.
  for (const file of readdirSync(root).filter((f) => f.endsWith(".html"))) {
    assert.doesNotMatch(read(file), /<script[^>]+(?:googlesyndication|doubleclick|adservice|googletagservices|imasdk)/i, `${file} loads an advertising script`);
  }
  const wholeProduct = /Gratuit, sans publicité|TITAN est gratuit et sans publicité|sans aucune publicité/;
  for (const [name, text] of Object.entries(PAGES)) assert.doesNotMatch(text, wholeProduct, `${name}: « sans publicité » is true of the website only`);
  for (const file of readdirSync(join(root, "js/app")).filter((f) => f.endsWith(".js"))) assert.doesNotMatch(read(`js/app/${file}`), wholeProduct, `js/app/${file}: « sans publicité » is true of the website only`);
  assert.ok(page("index.html").includes("Site sans publicité") && page("titan-plus.html").includes("Aucune sur le site. Google AdMob dans l’application Android"));

  // Android: a sentence that promises or announces ads is always chosen by the build (a build without ads never sells « no ads », AUD-03).
  const adClaim = /sans publicité|aucune publicité|retire (?:aussi )?les publicités|des publicités|n’en affichent aucune/i;
  const claiming = mobileSources("mobile/src/screens").filter(([, text]) => adClaim.test(text));
  // L9 (ABO-05): the welcome, the sign-up and the visit no longer speak of ads. The list is closed: another screen that does fails here.
  // F3: « Arrêter TITAN+ » lists what stops with the subscription, ads included, behind the same SHOWS_ADS as the offer.
  assert.deepEqual(claiming.map(([file]) => file).sort(), ["settings/Arret.tsx", "settings/LegalScreen.tsx", "settings/Offre.tsx", "settings/PrivacyScreen.tsx"], "the screens that talk about ads");
  // E3: SHOWS_ADS is the same question asked for either phone (the Android switch, or the iPhone one on an iPhone).
  assert.match(read("mobile/src/ads/iosAdIds.ts"), /export const SHOWS_ADS = ADS_BUILD \|\| \(Platform\.OS === "ios" && IOS_ADS_BUILD\);/);
  for (const [file, text] of claiming) assert.match(text, /\b(?:ADS_BUILD|IOS_ADS_BUILD|SHOWS_ADS)\b/, `${file}: a sentence about ads is shown whatever the build`);
  assert.match(billing, /visiblePerks = \(perks: readonly string\[\], adsBuild: boolean\) => perks\.filter\(\(p\) => adsBuild \|\| !mentionsAds\(p\)\)/);
});

test("advertising: the Android release being shipped shows ads, and every public text says so", () => {
  // Owner's decision (24 December 2026): ads stay open on Android. The Play Console guide names the build options of the release being
  // shipped (§ 4 bis): with ads=live the free Android app shows Google AdMob ads, so the terms, the policy, the legal notice, the offers and
  // the trust centre state them as a present fact, in the three languages. Going back to ads=off means changing the texts AND this test.
  const releaseRow = read("mobile/docs/PUBLIER_PLAY_CONSOLE.md").split("\n").find((line) => /\(\*\*release [\d.]+\*\*\)/.test(line));
  assert.ok(releaseRow, "the Play Console guide no longer names the build options of the release being shipped");
  assert.equal(releaseRow.match(/`ads=([a-z]+)`/)?.[1], "live", "the release shipped now shows no ads: say so in CGU § 3, the privacy policy and the offers, then update this test");
  assert.match(read("mobile/src/ads/adIds.ts"), /export const ADS_BUILD = process\.env\.EXPO_PUBLIC_TITAN_ADS === "1";/, "the build option really decides whether the app has ads");
  // The code still has the sentences of a build without ads, for the day one is made again (L9, ABO-05): they never sell that absence.
  assert.match(read("mobile/src/screens/settings/PrivacyScreen.tsx"), /"L’application Android ne collecte aucune statistique d’usage et n’affiche aucune publicité dans cette version\."/, "a build without ads says it has none");
  assert.match(read("mobile/src/screens/settings/LegalScreen.tsx"), /: "TITAN est gratuit\. Tes données/, "the summary of a build without ads neither announces ads nor sells their absence");

  // Present fact, with the three limits the code enforces (mobile/src/ads/policy.ts): after the consent form, never during a session, never for a paid right.
  const terms = page("legal_cgu.html");
  assert.ok(terms.includes("Depuis la version 2.0, la version gratuite de l’application Android affiche des publicités Google AdMob. Elles n’apparaissent qu’après le formulaire de consentement de Google"), "CGU § 3 states the ads and their consent form");
  assert.match(terms, /jamais pendant une séance, et jamais avec TITAN\+/);
  const privacy = page("legal_privacy.html");
  assert.ok(privacy.includes("la version gratuite de l’application Android affiche des publicités Google AdMob : seulement après ta réponse au formulaire de consentement de Google"), "the privacy policy says so in its summary");
  for (const fact of ["Publicité (application Android, version gratuite, depuis la version 2.0)", "l’identifiant publicitaire du téléphone", "position approximative", "les partenaires publicitaires nommés dans ce formulaire", "Si tu refuses, l’application fonctionne de la même façon", "Tu peux changer ton choix à tout moment", "Gérer mes choix publicitaires"]) {
    assert.ok(privacy.includes(fact), `the privacy policy no longer says: ${fact}`);
  }
  assert.ok(page("legal_mentions.html").includes("Google AdMob (version gratuite de l’application Android"), "the legal notice names the ad network");
  assert.ok(page("legal_hub.html").includes("La version gratuite de l’application Android affiche des publicités Google AdMob"), "the trust centre says so");
  assert.ok(page("titan-plus.html").includes("Google AdMob dans l’application Android, après ton choix de consentement"), "the offers table says so");

  // No page of any language denies the ads any more, or describes them as a mere possibility. The changelog keeps its dated history.
  const denied = /aujourd’hui aucune|aucune publicité aujourd’hui|Aucune régie publicitaire|si une version (?:gratuite )?(?:de l’application Android )?avec publicités|shows? no ads today|shows none today|No advertising network is used|if a (?:free )?version (?:of the Android app )?with ads|heute keine Werbung|zeigt heute keine|Heute wird kein Werbenetzwerk|falls (?:einmal )?eine (?:kostenlose )?Version (?:der Android-App )?mit Werbung/i;
  const translated = Object.fromEntries(["en", "de"].flatMap((lang) => readdirSync(join(root, lang)).filter((f) => f.endsWith(".html")).map((f) => [`${lang}/${f}`, visible(read(`${lang}/${f}`))])));
  for (const [name, text] of Object.entries({ ...PAGES, ...translated })) if (name !== "changelog.html") assert.doesNotMatch(text, denied, `${name} denies or doubts the ads that the Android application shows`);
  assert.match(translated["en/privacy.html"], /the free version of the Android app shows Google AdMob ads/);
  assert.match(translated["de/datenschutz.html"], /die kostenlose Version der Android-App zeigt Werbung von Google AdMob/);

  // The Play listing of a build with ads never says « no ads » (Google Play: the listing must match the app).
  // R10: the French listing has one file, next to the two translations. Each language states the ads and what removes them.
  const champs = (lang) => [...read(`mobile/docs/store/play-store.${lang}.md`).matchAll(/```text\n([\s\S]*?)\n```/g)].map((m) => m[1]).join("\n");
  for (const [lang, ads] of [["fr", /La version gratuite peut afficher des publicités\. L'abonnement facultatif TITAN\+ les retire/], ["en", /The free version may show ads\. The optional TITAN\+ subscription removes them/], ["de", /Die kostenlose Version kann Werbung anzeigen\. Das freiwillige Abo TITAN\+ entfernt sie/]]) assert.match(champs(lang), ads, `play-store.${lang}.md states the ads`);
  for (const [name, text] of ["fr", "en", "de"].map((lang) => [`play-store.${lang}.md`, champs(lang)])) {
    assert.doesNotMatch(text, /sans pub|no ads|ad-free|ohne Werbung|werbefrei/i, `${name}: the Play listing promises an application without ads`);
  }
});

test("TITAN LIVE is off by default and never presented as available to everyone", () => {
  // Defaults in the code: off unless the server answers true for this account.
  assert.match(read("js/app/camp.js"), /enabled\?\.\("screens\.live", false\) === true/);
  assert.match(seance, /const drapeau = \(nom\) => window\.titanFlags\?\.enabled\?\.\(nom, false\) === true;/);
  assert.match(seance, /const avecDirect = \(\) => drapeau\("screens\.live"\);/);
  assert.match(read("mobile/src/data/live.ts"), /enabled: flags\?\.flags\?\.\["screens\.live"\] === true/);
  assert.match(sql("20261117090000_live_rpg_v1.sql"), /->>'screens\.live'\)::boolean,false\)/, "the settlement itself refuses when the flag is absent");
  for (const f of MIGRATIONS) assert.doesNotMatch(sql(f), /insert into private\.titan_feature_flags[^;]*'screens\.live'/, `${f} switches TITAN LIVE on for everyone`);
  // The page exists for the accounts that have it, out of the index and of the sitemap; the others are sent to the session page,
  // with no message (HUMAN DESIGN III § 4, « Fonctions derrière un drapeau »; both states: tests/e2e/en-direct.e2e.mjs).
  assert.match(read("seance-live.html"), /<meta name="robots" content="noindex,nofollow" \/>/);
  assert.doesNotMatch(readFileSync(join(output, "sitemap.xml"), "utf8"), /seance-live/);
  assert.doesNotMatch(read("js/app/camp.js") + read("js/app/en-direct.js") + seance, /Bientôt disponible/);
  assert.match(seance, /modes: S\.replaces \|\| S\.gpx \|\| !avecDirect\(\) \? null/);
  // No public page, offer text promises it. Pages about data may name it, with its condition.
  const promise = /TITAN LIVE|séance en direct|Vivre la séance|Camp de base/i;
  for (const [name, text] of Object.entries(PAGES)) if (!LEGAL_DATA_PAGES.includes(name)) assert.doesNotMatch(text, promise, `${name} presents TITAN LIVE while screens.live is off by default`);
  for (const [name, text] of Object.entries({ "playBilling.ts": billing, "TitanPlusScreen.tsx": plusScreen, "Offre.tsx": offre, "atelier.js": atelier })) assert.doesNotMatch(text, promise, `${name}`);
  assert.ok(page("legal_privacy.html").includes("Séance en direct (TITAN LIVE, seulement si elle est ouverte pour ton compte)"));
});

test("Garmin is behind its flag: the public changelog and the Android screen say so", () => {
  assert.match(read("js/app/reglages.js"), /enabled\?\.\("screens\.garmin", false\) === true/);
  assert.match(read("mobile/src/lib/nativeConnections.ts"), /enabled: flags\?\.flags\?\.\["screens\.garmin"\] === true/);
  assert.match(read("mobile/src/lib/sources.ts"), /label: "Bientôt", tone: "default", detail: "Pas encore activé pour cette version\."/);
  for (const [name, text] of Object.entries(PAGES)) {
    if (LEGAL_DATA_PAGES.includes(name) || !/Garmin/.test(text)) continue;
    for (const sentence of text.split(/(?<=[.!?]) /).filter((s) => /connexion Garmin|Connecter Garmin|montre Garmin/.test(s))) {
      assert.match(sentence, /lorsqu’elle est ouverte pour ton compte/, `${name}: Garmin is not open to every account: « ${sentence.trim().slice(0, 140)} »`);
    }
  }
  assert.ok(page("changelog.html").includes("connexion Garmin facultative, proposée dans Profil seulement lorsqu’elle est ouverte pour ton compte"));
  assert.ok(page("legal_privacy.html").includes("Si tu connectes Garmin"), "the privacy policy states the Garmin processing as a choice");
});

test("credits: the weekly reward of the server is the one the rules and the terms publish, and no subscription earns more", () => {
  const cadence = sql("20261117120000_cadence_week_reward.sql");
  const reward = int(cadence, /set credits = coalesce\(credits, 0\) \+ (\d+) where id = v_uid/, "the held-week reward");
  assert.equal(int(cadence, /'reward', (\d+)\)/, "the announced held-week reward"), reward, "the amount shown and the amount credited agree");
  assert.equal(reward, 50);
  assert.doesNotMatch(cadence, /is_elite|titan_entitlements/, "the reward is the same for subscribers");
  assert.ok(page("niveaux-et-xp.html").includes(`Semaine tenue ${reward} crédits, une fois par semaine, à réclamer dans l’application Android lorsqu’elle le propose ; aucune XP`));
  assert.ok(page("legal_cgu.html").includes(`avec une semaine tenue (${reward} crédits, une fois par semaine, à réclamer)`));
  // Android shows the amount the server sends, never its own.
  assert.match(readFileSync(join(root, "mobile/src/screens/inbox/InboxScreen.tsx"), "utf8"), /t\("community\.events\.claimCredits", \{ reward: item\.reward \}\)/);
  assert.equal(frenchCatalogue()["community.events.claimCredits"], "Récupérer +{reward} crédits");
  for (const [name, text] of Object.entries(PAGES)) assert.doesNotMatch(text, /crédits se gagnent uniquement avec les séances/, `${name}: a held week also earns credits`);
  assert.ok(page("legal_cgu.html").includes("ne s’achètent pas, ne se vendent pas, ne s’échangent pas"));
  assert.match(offre, /testID="plus-fairplay">\{village \? "Aucun avantage dans les défis ni dans les classements\." : "Aucun avantage dans l’aventure ni dans les défis\."\}/);
  assert.ok(page("titan-plus.html").includes("Pas d’XP en plus, pas de crédits en plus, pas de plafond relevé"));
});

test("privacy: every per-player table added since 17 November 2026 is erased with the account and named in the policy and on the deletion page", () => {
  /* table → [words the privacy policy must contain, words the deletion page must contain]. A migration that adds a table holding a
     player's data must add its line here, in the policy (tools/build-public-docs.mjs) and on the deletion page: the test fails until then. */
  const KNOWN = {
    titan_cadence_claims: ["Semaines tenues réclamées : la semaine, tes jours actifs, ta cadence et les crédits reçus", "semaines tenues réclamées"],
    // E3 (R4): the optional ad of the iPhone Atelier; its table came to supabase/migrations with the files applied on 9 December 2026.
    titan_ad_rewards: ["Publicité facultative de l’Atelier (application iPhone, si la fonction est activée)", "tes publicités facultatives regardées"],
    titan_time_capsules: ["Lettres à toi-même : le message", "lettres à toi-même"],
    titan_life_chapters: ["Chapitres de vie : le titre", "chapitres de vie"],
    titan_live_settlements: ["Séance en direct (TITAN LIVE", "monde TITAN LIVE"],
    titan_live_wallets: ["Ton monde : ressources", "ressources"],
    titan_live_buildings: ["bâtiments du Camp de base", "bâtiments"],
    titan_live_collection: ["trouvailles", "trouvailles"],
    titan_cordee_titles: ["cordées de la Grande Cordée et titres de route obtenus", "tes cordées et tes titres de route"],
    titan_import_batches: ["Imports d’historique : le nom et l’empreinte du fichier importé", "tes imports d’historique et leurs rapports"],
    // F21: the random number a sealed carnet carries. The file itself is never kept.
    titan_carnet_accounts: ["Mon carnet : un numéro au hasard propre à ton compte et sa date", "le numéro de tes carnets"],
    titan_places: ["Points personnels : le nom, la catégorie, la position et la note", "tes points personnels"],
    titan_source_runs: ["Pour Santé Connect et Garmin : la date de chaque lecture ou de chaque envoi reçu", "le suivi de leurs synchronisations"],
    // V1.8.3: a proposal keeps the group's history with no person (proposed_by on delete set null); the answers go with the account.
    titan_cordee_suite_answers: ["propositions de repartir après une cordée et tes réponses", "tes réponses aux propositions de repartir"],
    // V1.8.4: a season keeps its frozen report with no person (created_by on delete set null); participations and pauses go with the account.
    titan_club_season_members: ["saisons privées de club (ta participation choisie", "tes participations aux saisons privées de club"],
    titan_club_season_pauses: ["tes pauses, ton départ et tes jours actifs comptés", "saisons privées de club et leurs pauses"],
    // V1.8.5: a meeting keeps its frozen recap with no person (created_by, answered_by on delete set null); participations and answers go with the account.
    titan_club_match_members: ["rencontres entre clubs (ta participation choisie, ton départ, tes jours actifs comptés jusqu’à ta part et ton avis sur le score", "tes participations aux rencontres entre clubs et tes avis"],
    // V1.8.6: an event keeps its history with no person (created_by, by_user on delete set null); answers, presences and links go with the account.
    titan_club_event_answers: ["rendez-vous du club (tes réponses, la place que tu attends quand c’est complet, tes rappels si tu les demandes, ta présence déclarée", "tes réponses aux rendez-vous de club, tes présences déclarées et les séances que tu y as associées"],
    // N2: a removed one leaves its identifier and its date for 90 days (private.titan_retention_rules), said in the policy.
    titan_session_templates: ["Modèles de séance que tu gardes : leur nom, leurs sports, leurs exercices et ce que tu prévois", "tes modèles de séance"],
    // N5: the Atlas. A shared work (private.atlas_works) keeps totals and no person once an account is gone; the four others go with the account.
    atlas_state: ["Ta partie : l’apparence de ton personnage", "Ta partie de l’Atlas : ton personnage, tes choix, tes objets"],
    atlas_events: ["le journal de tes gestes", "le journal de tes gestes"],
    atlas_elan: ["Ton Élan : les jours actifs comptés chaque semaine", "ton Élan"],
    atlas_marks: ["les repères que tu laisses", "tes repères"],
    // N4: the places to hide and the stretches to compare; the owner alone reads them, and one is erased as soon as it is removed.
    titan_private_zones: ["Zones privées : le nom, la position et le rayon des endroits que tu veux cacher", "tes zones privées"],
    titan_followed_stretches: ["Portions suivies : le nom, le sport et la ligne", "tes portions suivies"],
    titan_custom_exercises: ["Exercices que tu crées : leur nom, le muscle, le matériel et ta note (200 caractères au plus)", "les exercices que tu as créés"],
    // N7: a summary follows its trace, and loses its heart rate with it (trigger of the migration).
    titan_lab_layouts: ["Réglages du laboratoire : l’ordre de tes analyses, les analyses que tu composes et le mot que tu écris pour ton bilan (600 caractères au plus)", "tes réglages du laboratoire"],
    titan_lab_summaries: ["Résumés chiffrés de tes traces : distances, durées, pentes, puissance et, seulement avec ton accord pour les données de santé, fréquence cardiaque ; aucune position", "les résumés de tes traces"],
    // N8: the Cordée, the outings, the common challenges, the sport profile and the notices. What a person laid stays on the work as three totals.
    titan_crew_workers: ["tes jours actifs de la semaine, tes pierres posées sur l’ouvrage, tes semaines de pause", "Ta place dans une Cordée"],
    // F15: the figure is there only while it is shown to somebody. An erased account leaves a number of stones, nobody's.
    titan_cairn_members: ["Le sport et la mesure que tu choisis de noter pendant quatre semaines, les jours où tu l’as notée et un mot", "Tes mesures choisies pour un cairn"],
    titan_cairn_stones: ["les jours où tu l’as notée", "les jours où tu les as notées"],
    titan_cairn_shares: ["montré qu’aux personnes que tu choisis, une par une", "les personnes à qui tu montrais ton chiffre"],
    // F41: a drawing without place, scale, time or altitude; the recorded trace itself is never sent to anybody.
    titan_moment_traces: ["Seulement si tu coches « Montrer le tracé », éteint à chaque partage", "Les tracés montrés à tes amis avec tes partages"],
    titan_place_keys: ["Une clé technique propre à ton compte sert à préparer tes tracés partagés", "la clé technique de tes tracés partagés"],
    titan_crew_invites: ["les invitations à une Cordée que tu envoies ou reçois", "tes invitations à une Cordée"],
    titan_outing_guests: ["Ta réponse à une sortie et la séance que tu choisis d’y relier", "tes réponses aux sorties et les séances que tu y as reliées"],
    titan_common_results: ["ton résultat et la séance qui le donne", "tes résultats de défis communs"],
    titan_sport_profiles: ["Profil sportif : jusqu’à six sports, ton rythme, ce que tu cherches et une région que tu écris", "ton profil sportif"],
    titan_push_devices: ["Un identifiant d’envoi propre à ton téléphone, son système et ta langue", "L’identifiant d’envoi de ton téléphone"],
    titan_notice_prefs: ["les motifs choisis et le nombre d’avis par jour", "tes choix d’avis"],
    titan_notices: ["pour chaque avis, son motif et sa date", "les avis préparés"],
  };
  const privacy = page("legal_privacy.html"), deletion = page("supprimer-mon-compte.html");
  const found = [];
  for (const f of MIGRATIONS.filter((m) => m >= "20261117")) {
    for (const m of sql(f).matchAll(/create table if not exists private\.((?:titan|atlas)_[a-z_]+)\s*\(([\s\S]*?)\);/g)) {
      if (!/\buser_id uuid\b/.test(m[2])) continue; // catalogues hold no player data
      found.push(m[1]);
      assert.match(m[2], /user_id uuid (?:primary key|not null) references auth\.users ?\(id\) on delete cascade/, `${m[1]} must be erased with the account`);
      assert.ok(KNOWN[m[1]], `${m[1]} holds player data: describe it in the privacy policy and on the deletion page, then register it in this test`);
      assert.ok(privacy.includes(KNOWN[m[1]][0]), `privacy policy: ${m[1]} (« ${KNOWN[m[1]][0]} »)`);
      assert.ok(deletion.includes(KNOWN[m[1]][1]), `deletion page: ${m[1]} (« ${KNOWN[m[1]][1]} »)`);
    }
  }
  assert.deepEqual(found.sort(), Object.keys(KNOWN).sort(), "the list of per-player tables of the 17 November migrations");
  // N8: three tables name their person otherwise (host, sender and receiver, author). Same duties.
  const crew = sql("20270105210100_community_crew.sql");
  for (const [table, column, policy, erased] of [
    ["titan_outings", "host_id", "Sorties que tu proposes : le sport, le secteur, le jour, l’heure, la durée, l’allure et le nombre de places", "tes sorties proposées"],
    ["titan_session_proposals", "from_id", "séances que tu proposes à une relation et sa réponse", "tes séances proposées"],
    ["titan_session_proposals", "to_id", "séances que tu proposes à une relation et sa réponse", "tes séances proposées"],
    ["titan_moment_replies", "author_id", "Réponses que tu écris sous une séance partagée (280 caractères au plus)", "tes réponses sous les séances partagées"],
  ]) {
    const body = crew.match(new RegExp(`create table if not exists private\\.${table} \\(([\\s\\S]*?)\\n\\);`))[1];
    assert.match(body, new RegExp(`${column} uuid not null references auth\\.users\\(id\\) on delete cascade`), `${table} must be erased with the account`);
    assert.ok(privacy.includes(policy), `privacy policy: ${table}`);
    assert.ok(deletion.includes(erased), `deletion page: ${table}`);
  }
  // F11: a week's encouragement names two people, erased with either of them, and after the two weeks the policy says.
  const week = sql("20270105280100_week_cheers.sql");
  for (const column of ["to_user", "from_user"]) assert.match(week, new RegExp(`${column} uuid not null references auth\\.users\\(id\\) on delete cascade`), `titan_week_cheers.${column} must be erased with the account`);
  assert.match(week, /'week_cheers', 'private\.titan_week_cheers', 'created_at', interval '14 days'/);
  assert.ok(privacy.includes("Moments partagés, encouragements"), "privacy policy: titan_week_cheers");
  // F18: a shape sent to friends is a challenge between friends, deleted with its sender, thirty days after its end; the people invited with their own account.
  const shape = sql("20270105300100_shared_session.sql");
  assert.match(shape, /challenge_id uuid primary key references public\.titan_challenges\(id\) on delete cascade/);
  assert.match(shape, /'shared_shapes', 'public\.titan_challenges', 'ends_at', interval '30 days', 'kind = ''shape'''/);
  // F15: whoever was shown a figure goes with either account, and the whole cairn after the four months the policy says.
  const cairn = sql("20270105320100_shared_cairn.sql");
  assert.match(cairn, /viewer_id uuid not null references auth\.users\(id\) on delete cascade/);
  assert.match(cairn, /'cairns', 'private\.titan_cairn_members', 'created_at', interval '120 days'/);
  assert.ok(privacy.includes("Quatre mois après ton choix"), "privacy policy: titan_cairns");
  // F41: the drawing goes with the share, the session, the route or the account, and after the 90 days the policy says.
  assert.match(sql("20270105360100_friend_traces.sql"), /'moment_traces', 'private\.titan_moment_traces', 'created_at', interval '90 days'/);
  assert.ok(privacy.includes("90 jours au plus. Avant, il disparaît dès que tu le retires"), "privacy policy: titan_moment_traces");
  assert.ok(privacy.includes("il ne revient jamais tout seul : tu le montres à nouveau, séance par séance"), "privacy policy: a change of the declared age");
  assert.ok(privacy.includes("du parcours que tu avais déjà posé dans une sortie proposée ou un défi si une nouvelle zone le croise"), "privacy policy: a zone added later");
  // They are part of « Exporter toutes mes données ».
  const exportChain = MIGRATIONS.filter((m) => m >= "20261117").map(sql).join("\n");
  for (const key of ["cadenceWeekClaims", "timeCapsules", "lifeChapters", "places", "weekCheers", "sharedSessions", "cairns", "sharedTraces"]) assert.ok(exportChain.includes(`'${key}'`), `account export: ${key}`);
  assert.match(sql("20261117170000_live_in_account_export.sql"), /titan_live_export/);
});

test("privacy: V1.7.7 GPS — the ceiling of personal points, the route limits and the two outside services are stated as the code applies them", () => {
  const privacy = page("legal_privacy.html");
  const gps = sql("20261130102100_gps_navigation.sql");
  // v2 saves through v1: the two ceilings of the library are still the ones of the routes migration, and the policy still quotes them.
  assert.match(gps, /v_result := public\.titan_route_save_v1\(p_client_route_id, p_sport, p_started_at, p_distance_m, p_duration_s, p_ascent_m, p_track\);/);
  assert.doesNotMatch(gps, /ROUTE_LIMIT|TRACK_TOO_LARGE/, "no second ceiling to keep in step");
  assert.ok(privacy.includes("(3 000 points et 200 parcours au plus). Un parcours peut porter le nom que tu lui donnes, son origine (enregistré, importé ou préparé) et le résumé chiffré de la sortie."));
  const places = int(gps, /titan_places where user_id = v_uid\) >= (\d+) then raise exception 'PLACE_LIMIT'/, "the personal points of an account");
  assert.ok(privacy.includes(`${places} points personnels au plus, strictement privés : jamais partagés, supprimables un par un, exportés et supprimés avec ton compte`));
  assert.match(gps, /create or replace function public\.titan_place_delete_v1\(/, "a point can be deleted one by one, as the policy says");
  assert.doesNotMatch(gps, /grant [a-z, ]+ on (?:table )?private\.titan_places/, "no API grant on the points: nothing can share them");
  assert.match(gps, /'places', coalesce\(/, "the points are part of the account export");
  // Route computation and useful points: sent by the server without the athlete's identity, and said as a condition (nothing is configured).
  for (const name of ["functions/route-plan.mjs", "functions/poi-nearby.mjs"]) {
    assert.doesNotMatch(read(name).replace(/^\s*\/\/.*$/gm, ""), /SUPABASE_SECRET_KEY|x-forwarded-for|client-ip|x-nf-client/i, `${name} holds no service key and forwards no address`);
  }
  assert.ok(privacy.includes("Calcul d’itinéraire (si la fonction est activée) : les points de départ, d’arrivée et d’étape que tu saisis") && privacy.includes("au fournisseur de calcul d’itinéraire nommé à l’écran, sans ton identité"));
  assert.ok(privacy.includes("Points utiles (si la fonction est activée) : la zone demandée") && privacy.includes("au service de données OpenStreetMap nommé à l’écran, sans ton identité"));
  assert.ok(privacy.includes("Parcours GPS, points personnels, pas, lien et activités Garmin Tant que le compte existe ; un parcours ou un point personnel se supprime à l’unité"));
});

test("privacy: N3 — a watch file's track is kept only when asked, heart rate only with the consent, and no text says otherwise", () => {
  const privacy = page("legal_privacy.html");
  assert.ok(privacy.includes("GPX, TCX ou FIT (son tracé n’est gardé que si tu le demandes)"));
  assert.ok(privacy.includes("altitude, cadence, puissance, tours et, seulement avec ton accord pour les données de santé, fréquence cardiaque"));
  assert.ok(privacy.includes("La fréquence cardiaque, moyenne d’une séance ou de chaque point d’une trace que tu gardes"));
  assert.match(sql("20270103010100_trace_v2.sql"), /create or replace function public\.titan_routes_health_v1\(/, "the values of the traces can be erased when the consent is withdrawn");
  for (const file of ["legal_privacy.html", "journal-course-a-pied.html", "suivi-velo.html", "alternative-strava.html"])
    assert.doesNotMatch(page(file), /tracé (?:du fichier|d’un GPX) importé n’est pas conservé|son tracé n’est pas conservé/, file);
});

test("privacy: N4 — the ceilings of the zones and the stretches, the cut made by the server and what the map host receives are the ones of the code", () => {
  const privacy = page("legal_privacy.html"), carte = sql("20270105150100_outing_map.sql"), NOMBRES = { 5: "cinq", 30: "trente" };
  const zones = int(carte, /titan_private_zones where user_id = v_uid\) >= (\d+) then raise exception 'ZONE_LIMIT'/, "the private zones of an account");
  const portions = int(carte, /titan_followed_stretches where user_id = v_uid\) >= (\d+) then raise exception 'STRETCH_LIMIT'/, "the followed stretches of an account");
  assert.ok(privacy.includes(`le rayon des endroits que tu veux cacher, ${NOMBRES[zones]} au plus ; TITAN les retire de chaque tracé que tu partages`));
  assert.ok(privacy.includes(`Portions suivies : le nom, le sport et la ligne, ${NOMBRES[portions]} au plus`));
  for (const f of ["titan_private_zone_delete_v1", "titan_stretch_delete_v1", "titan_route_shared_v1"]) assert.ok(carte.includes(`create or replace function public.${f}(`), f);
  assert.doesNotMatch(carte, /grant [a-z, ]+ on (?:table )?private\.titan_(?:private_zones|followed_stretches)/, "no API grant on the two tables");
  assert.ok(privacy.includes("Cloudflare reçoit l’adresse de ton appareil et les morceaux demandés"));
  assert.ok(privacy.includes("Zones privées et portions suivies Tant que le compte existe ; chacune se supprime à l’unité"));
});

test("the map credits are in the legal notice in the three languages of the application", () => {
  const mentions = page("legal_mentions.html");
  for (const mot of ["© OpenStreetMap, données sous licence ODbL", "data available under the ODbL licence", "Daten unter der ODbL-Lizenz", "Natural Earth", "Protomaps"]) assert.ok(mentions.includes(mot), mot);
  assert.equal(mentions.split("© DLR e.V. 2010-2014").length - 1, 3, "the Copernicus credit, three times");
  assert.match(read("legal_mentions.html"), /<p lang="en">[\s\S]*<p lang="de">/);
});

test("privacy: the limits and the device-side features the policy quotes are the ones of the code", () => {
  const privacy = page("legal_privacy.html");
  const capsules = sql("20261117130000_time_capsules.sql");
  const months = capsules.match(/months integer not null check \(months in \((\d+), (\d+), (\d+)\)\)/).slice(1);
  const length = int(capsules, /char_length\(message\) between 1 and (\d+)/, "the capsule length");
  assert.ok(privacy.includes(`le message (${length} caractères au plus), le délai choisi (${months[0]}, ${months[1]} ou ${months[2]} mois)`));
  const title = int(sql("20261117160000_life_chapters.sql"), /char_length\(title\) between 2 and (\d+)/, "the chapter title length");
  assert.ok(privacy.includes(`le titre que tu donnes à une période (${title} caractères au plus)`));
  assert.match(sql("20261117160000_life_chapters.sql"), /create or replace function public\.titan_chapter_delete_v1\(/, "a chapter can be deleted one by one, as the policy says");
  // History import from a Strava export: the file is read on the phone, five fields per session are sent.
  // Since V1.6.4 the phone reads the file with the shared reader and sends its rows in batches (titan_import_batch_rows_v1).
  const historyScreen = read("mobile/src/screens/settings/HistoryImportScreen.tsx");
  assert.match(historyScreen, /await FileSystem\.readAsStringAsync\(asset\.uri\)/);
  assert.match(historyScreen, /Migration\.parse\(file\.text/);
  assert.match(read("mobile/src/data/api.ts"), /importBatchRows = \(owner: string, batch: string, items: Record<string, unknown>\[\]\)/);
  assert.ok(privacy.includes("fichier activities.csv d’un export Strava") && privacy.includes("la date, le sport, la durée, la distance et l’identifiant de l’activité") && privacy.includes("le fichier est lu sur ton téléphone et n’est pas envoyé"));
  // Voice announcements and the session picture stay on the phone; the microphone is never requested.
  assert.match(read("mobile/src/lib/voiceCoach.ts"), /import \* as Speech from "expo-speech";/);
  assert.match(read("mobile/src/lib/shareImage.ts"), /result: "tmpfile"/);
  const config = read("mobile/app.config.ts");
  const blocked = config.slice(config.indexOf("blockedPermissions: ["));
  for (const permission of ["RECORD_AUDIO", "CAMERA", "ACCESS_BACKGROUND_LOCATION"]) assert.ok(blocked.includes(`"android.permission.${permission}"`), `${permission} stays blocked`);
  assert.ok(privacy.includes("les annonces vocales (sortie GPS, séance en direct) passent par la synthèse vocale du téléphone, sans rien enregistrer"));
  assert.ok(privacy.includes("l’image d’une séance à partager est créée sur ton téléphone et TITAN ne l’envoie nulle part"));
  // Health Connect: the two data types the policy names are the only ones the application may read.
  const granted = config.slice(config.indexOf("permissions: ["), config.indexOf("blockedPermissions: ["));
  assert.deepEqual([...granted.matchAll(/android\.permission\.health\.([A-Z_]+)/g)].map((m) => m[1]).sort(), ["READ_EXERCISE", "READ_STEPS"]);
  // R9: a third one, the distance, exists only in a build that asks for it by name. No build does by default, and the packaging check
  // refuses it otherwise: the day the default changes, the policy must name the distance first.
  assert.match(config, /const HEALTH_DISTANCE = process\.env\.EXPO_PUBLIC_TITAN_HC_DISTANCE === "1" \? \["android\.permission\.health\.READ_DISTANCE"\] : \[\];/);
  assert.equal([...config.matchAll(/android\.permission\.health\.(?!READ_EXERCISE|READ_STEPS)/g)].length, 1, "no other health permission anywhere in the configuration");
  const build = read(".github/workflows/android-native.yml");
  assert.match(build, /health_distance:\n(?: {8}.*\n)*? {8}default: false\n/);
  assert.match(build, /android\.permission\.health\.\(READ_STEPS\|READ_EXERCISE\)\\b/, "the package check still refuses any other health permission");
  assert.ok(privacy.includes("TITAN ne lit ni le rythme cardiaque, ni le sommeil, ni les calories, ni le poids, ni la position, et n’écrit rien dans Santé Connect"));
  // GPS library: the two ceilings of the server.
  const routes = sql(MIGRATIONS.filter((f) => sql(f).includes("raise exception 'ROUTE_LIMIT'")).at(-1));
  const points = int(routes, /if v_points > (\d+) then raise exception 'TRACK_TOO_LARGE'/, "the points of a route");
  const library = int(routes, /titan_routes where user_id = v_uid\) >= (\d+) then raise exception 'ROUTE_LIMIT'/, "the routes of a library");
  assert.ok(privacy.includes(`(${points.toLocaleString("fr-FR").replace(NBSP, " ")} points et ${library} parcours au plus)`));
  // Chat messages expire; the thread between a coach and an athlete does not, and the policy must not let one be taken for the other.
  const thread = int(sql(MIGRATIONS.filter((f) => sql(f).includes("raise exception 'THREAD_FULL'")).at(-1)), /titan_coach_messages where link_id = (?:p_link|v_link\.id)\) >= (\d+) then raise exception 'THREAD_FULL'/, "the size of a coach thread");
  assert.ok(privacy.includes(`Messages d’un suivi entre un coach et un sportif, check-ins, modèles de séance Tant que le compte existe (${thread} messages au plus par suivi)`));
  assert.ok(privacy.includes("Messages de discussion 48 à 72 heures selon l’espace"));
});

test("legal texts agree with each other on the age limit, the seller and where to cancel", () => {
  const privacy = page("legal_privacy.html"), terms = page("legal_cgu.html");
  for (const text of [privacy, terms]) assert.ok(text.includes("TITAN est ouvert à partir de 13 ans"));
  for (const [name, text] of Object.entries(PAGES)) assert.doesNotMatch(text, /à partir de (?:1[0-24-9]|[0-9]) ans|réservé aux (?:majeurs|adultes)/, `${name}: another age limit`);
  for (const name of ["legal_cgu.html", "supprimer-mon-compte.html", "titan-plus.html"]) assert.match(page(name), /ne résilie pas l’abonnement/, `${name}: deleting the account does not cancel the subscription`);
  assert.match(read("mobile/src/screens/settings/DeleteAccountScreen.tsx"), /Supprimer ton compte ne résilie pas un abonnement\./);
  for (const name of ["index.html", "titan-plus.html", "pour-les-coachs.html", "legal_cgu.html", "legal_mentions.html"]) assert.match(page(name), /uniquement dans l’application Android|dans l’application Android uniquement/, `${name}: sold in the Android application only`);
  // The legal pages carry a version and a date, and the three documents changed together carry the same date.
  const stamp = (name) => page(name).match(/Version (\d+) · mise à jour le (\d{1,2} \S+ \d{4})/);
  for (const name of ["legal_privacy.html", "legal_cgu.html", "supprimer-mon-compte.html", "regles-communaute.html"]) assert.ok(stamp(name), `${name}: version and date`);
  assert.ok(Number(stamp("legal_privacy.html")[1]) >= 13 && Number(stamp("legal_cgu.html")[1]) >= 9 && Number(stamp("supprimer-mon-compte.html")[1]) >= 3, "a legal version never goes back");
});
