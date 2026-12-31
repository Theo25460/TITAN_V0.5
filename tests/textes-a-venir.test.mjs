// Les textes publics qui attendent leur jour : l'application iPhone, la vidéo au choix, le village (tools/content/textes-a-venir.mjs). Ils
// sont absents tant que leur case est fermée, et complets dans toutes les langues dès qu'elle s'ouvre. Les pages du jour venu se construisent
// ici dans un dossier à part.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { LOTS } from "../tools/content/textes-a-venir.mjs";
import { ETAT, pageDuJour, textesOuverts } from "../tools/lib/etat-commercial.mjs";

const root = fileURLToPath(new URL("..", import.meta.url)), dossiers = [];
after(() => { for (const d of dossiers) rmSync(d, { recursive: true, force: true }); });
/** Les mots et les liens d'un texte, sans les points de coupure ni les espaces insécables que le gabarit ajoute. */
const net = (html) => html.replace(/&shy;|<wbr>|\u00ad/g, "").replace(/<span class="tenu">([^<]*)<\/span>/g, "$1").replace(/&nbsp;|[\u00a0\u202f]/g, " ").replace(/\s+/g, " ");
const FICHIERS = { "/legal_cgu": "legal_cgu", "/legal_privacy": "legal_privacy", "/legal_mentions": "legal_mentions", "/legal_hub": "legal_hub", "/supprimer-mon-compte": "supprimer-mon-compte" };
const langueDe = (f) => (/^(en|de)\//.exec(f)?.[1] || "fr");
function pages(dossier) {
  const noms = [...readdirSync(dossier).filter((f) => f.endsWith(".html")), ...["en", "de"].flatMap((l) => readdirSync(join(dossier, l)).filter((f) => f.endsWith(".html")).map((f) => `${l}/${f}`))];
  return new Map(noms.map((f) => [f, net(readFileSync(join(dossier, f), "utf8"))]));
}
/** Les pages, comme si ces cases étaient ouvertes. */
function construire(cles) {
  const dossier = mkdtempSync(join(tmpdir(), "titan-textes-"));
  dossiers.push(dossier);
  for (const d of ["js", "css", "image"]) symlinkSync(join(root, d), join(dossier, d), "dir");
  for (const d of ["en", "de"]) mkdirSync(join(dossier, d));
  for (const g of ["build-public-docs", "build-public-site", "build-public-i18n"]) execFileSync(process.execPath, [join(root, `tools/${g}.mjs`)], { cwd: dossier, env: { ...process.env, TITAN_TEXTES_ESSAI: cles.join(",") } });
  return pages(dossier);
}
const visees = (toutes, [lang, route]) => [...toutes].filter(([f]) => (route ? f === `${FICHIERS[route] || route.slice(1)}.html` : langueDe(f) === lang));
/** Ce qu'un lot ajoute : la phrase nouvelle, ou seulement son ajout quand la phrase d'aujourd'hui reste. */
const ajout = ([, , avant, apres]) => (apres.startsWith(avant) ? apres.slice(avant.length) : apres.endsWith(avant) ? apres.slice(0, -avant.length) : apres);
const fermes = LOTS.filter((l) => l.cle.split(".").reduce((o, k) => o[k], ETAT) === false);

test("chaque case existe, vaut oui ou non, et une case fermée ne laisse rien paraître", () => {
  for (const l of LOTS) assert.equal(typeof l.cle.split(".").reduce((o, k) => o?.[k], ETAT), "boolean", l.cle);
  const page = { body: "a", schema: [] };
  assert.equal(pageDuJour(page, { lang: "fr", route: "/" }, []), page, "rien d'ouvert : la page n'est pas touchée");
  assert.equal(textesOuverts(ETAT, []).length, LOTS.filter((l) => !fermes.includes(l)).flatMap((l) => l.textes).length);
  const vraies = pages(root);
  for (const l of fermes) for (const t of l.textes) for (const [f, html] of visees(vraies, t)) assert.ok(!html.includes(net(ajout(t)).trim()), `${f} dit déjà : ${ajout(t).slice(0, 90)}`);
});

test("le jour venu, chaque phrase paraît dans sa langue, et celle qu'elle remplace disparaît", () => {
  // Les publicités à 13 et 14 ans ont leur essai plus bas : leurs textes changent une règle d'âge que les autres lots répètent.
  const lots = LOTS.filter((l) => l.cle !== "ouvert.pubAdos"), toutes = construire(lots.map((l) => l.cle));
  for (const l of lots) for (const t of l.textes) {
    const [lang, route, avant, apres] = t, cibles = visees(toutes, t);
    assert.ok(cibles.some(([, html]) => html.includes(net(ajout(t)).trim())), `${l.cle}, ${lang} ${route || ""} : la phrase d'aujourd'hui a changé, ce texte ne s'accroche plus : ${avant.slice(0, 90)}`);
    if (!apres.includes(avant)) for (const [f, html] of cibles) assert.ok(!html.includes(net(avant)), `${f} dit encore : ${avant.slice(0, 90)}`);
  }
  const seul = /uniquement dans l’application Android|dans l’application Android uniquement|only be (?:bought|taken out) in the Android app|nur in der Android-App|affiché par Google Play|shown by Google Play|von Google Play angezeigt/;
  for (const [f, html] of toutes) if (f !== "changelog.html") assert.doesNotMatch(html, seul, `${f} dit encore que l'achat n'existe que sur Android`);
  // Les règles que ces lots n'ouvrent pas : aucune publicité avant 15 ans déclarés, et aucune relecture par un juriste revendiquée.
  assert.match(toutes.get("legal_privacy.html"), /n’a pas déclaré 15 ans ou plus/);
  for (const [f, html] of toutes) assert.doesNotMatch(html, /validé par un (?:avocat|juriste)|relu par un (?:avocat|juriste)|reviewed by a lawyer|anwaltlich geprüft/i, f);
});

test("à 13 et 14 ans : l'accord d'un parent se dit partout, avec ou sans les autres lots, et jamais comme une vérification", () => {
  const ados = LOTS.at(-1);
  assert.equal(ados.cle, "ouvert.pubAdos", "ce lot passe après les autres");
  for (const cles of [[ados.cle], LOTS.map((l) => l.cle)]) {
    const toutes = construire(cles), parent = { "legal_privacy.html": /sans l’accord d’un parent/, "legal_cgu.html": /sans l’accord d’un parent/, "legal_mentions.html": /l’accord d’un parent/, "legal_hub.html": /l’accord d’un parent/, "en/privacy.html": /without the agreement of a parent/, "de/datenschutz.html": /ohne die Einwilligung eines Elternteils/ };
    for (const [f, dit] of Object.entries(parent)) assert.match(toutes.get(f), dit, f);
    assert.match(toutes.get("legal_privacy.html"), /TITAN ne vérifie pas qui répond/);
    assert.match(toutes.get("en/privacy.html"), /TITAN does not check who answers/);
    assert.match(toutes.get("de/datenschutz.html"), /TITAN prüft nicht, wer antwortet/);
    for (const [f, html] of toutes) if (f !== "changelog.html") {
      assert.doesNotMatch(html, /publicité[^.]{0,60} qui n’a pas déclaré 15 ans|\bads?\b[^.]{0,60} not declared 15|nicht 15 Jahre oder älter angegeben hat/, f);
      assert.doesNotMatch(html, /accord (?:parental|d’un parent)[^.]{0,40}vérifié|verified parental|geprüfte (?:Zustimmung|Einwilligung)/i, f);
    }
  }
});

test("un lot parle les trois langues dès qu'il touche la politique de confidentialité, et chacun s'ouvre seul", () => {
  for (const l of LOTS) {
    const n = (route) => l.textes.filter((t) => t[1] === route).length;
    assert.ok(n("/en/privacy") > 0 && n("/en/privacy") === n("/de/datenschutz"), l.cle);
    const seul = l.textes.map((t) => pageDuJour(t[2], { lang: t[0], route: t[1] || "/" }, l.textes));
    seul.forEach((dit, i) => assert.ok(dit.includes(l.textes[i][3]) || net(dit) !== net(l.textes[i][2]), `${l.cle} ${i}`));
  }
});

test("la description d'un drapeau rappelle les textes à publier le même jour", () => {
  const { DRAPEAUX } = createRequire(import.meta.url)("../js/admin-drapeaux.js");
  for (const l of LOTS) for (const nom of l.drapeaux) assert.ok(DRAPEAUX.find((d) => d.cle === nom)?.texte.includes(`« ${l.cle} »`), `${nom} : ${l.cle}`);
});
