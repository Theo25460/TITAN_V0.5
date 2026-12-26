// Audit 09, points 1 à 3 : ce que les pages publiques et l'application disent de l'installation, de Strava et du bilan de l'année.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";

const root = new URL("..", import.meta.url).pathname;
const read = (path) => readFileSync(root + path, "utf8");
const visible = (html) => html.replace(/<script[\s\S]*?<\/script>/g, " ").replace(/<[^>]+>/g, " ").replace(/&nbsp;|\u202f|\u00a0/g, " ").replace(/&#39;/g, "'").replace(/&amp;/g, "&").replace(/\s+/g, " ");
function answer(file, question) {
  const graph = JSON.parse(read(file).match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])["@graph"];
  const found = graph.find((x) => x["@type"] === "FAQPage")?.mainEntity.find((x) => x.name === question);
  assert.ok(found, `${file} : ${question}`);
  return found.acceptedAnswer.text;
}
const text = (value) => value.replace(/\u202f|\u00a0/g, " ");
const INSTALL = [
  ["fonctionnalites.html", "TITAN est-il une application mobile ?"],
  ["debuter-titan.html", "Puis-je installer TITAN sur mon téléphone ?"],
  ["service.html", "Comment installer TITAN sur mon téléphone ?"],
  ["en/getting-started.html", "Can I install TITAN on my phone?"],
  ["de/erste-schritte.html", "Kann ich TITAN auf meinem Handy installieren?"],
  ["en/support.html", "How do I install TITAN on my phone?"],
  ["de/hilfe.html", "Wie installiere ich TITAN auf meinem Handy?"],
];

test("every installation answer names the Android application on Google Play and the site for the iPhone", () => {
  for (const [file, question] of INSTALL) {
    const said = text(answer(file, question));
    assert.match(said, /Android/, file); assert.match(said, /Google Play/, file); assert.match(said, /iPhone/, file);
    assert.ok(text(visible(read(file))).includes(said), `${file} : the visible text says the same`);
  }
});

test("the Strava page no longer sells strength training, dates what it says and warns about the language of the archive", () => {
  const html = read("alternative-strava.html"), page = text(visible(html)), description = html.match(/<meta name="description" content="([^"]+)"/)[1];
  assert.doesNotMatch(description, /musculation/i);
  const table = html.match(/<table[\s\S]*?<\/table>/)[0];
  assert.doesNotMatch(visible(table), /musculation|séries|charges|répétitions/i);
  assert.match(visible(table), /Avancer avec des proches qui font un autre sport/);
  assert.doesNotMatch(html, /Et si je fais surtout de la musculation/);
  assert.match(page, /relues le \d{1,2} \S+ 20\d\d/);
  assert.match(page, /mets d’abord Strava en anglais/);
  assert.match(page, /ouvre « Réglages », puis « Importer »/);
});

test("the free review and the detailed TITAN+ reviews are told apart on the home page, the offer and the features", () => {
  const FREE = "Bilan simple du mois et de l’année, avec une image à partager", PAID = "Bilans mensuels et annuels détaillés par sport, avec calendrier et CSV agrégé";
  for (const file of ["index.html", "titan-plus.html"]) {
    const html = read(file), free = html.indexOf(FREE), paid = html.indexOf(PAID);
    assert.ok(free > 0, `${file} : free`); assert.ok(paid > 0, `${file} : TITAN+`);
  }
  assert.match(text(visible(read("titan-plus.html").match(/<header class="pub-page-head[\s\S]*?<\/header>/)[0])), /bilan simple de l’année restent gratuits/);
  assert.match(answer("fonctionnalites.html", "Qu’est-ce qui est gratuit ?"), /bilan simple du mois et de l’année/);
  for (const [file, free, paid] of [["en/index.html", /Simple monthly and yearly review, with an image to share/, /Detailed monthly and yearly reviews by sport/], ["de/index.html", /Einfacher Monats- und Jahresrückblick mit einem Bild zum Teilen/, /Ausführliche Monats- und Jahresrückblicke je Sportart/]]) {
    assert.match(visible(read(file)), free, file); assert.match(visible(read(file)), paid, file);
  }
});

test("the invitation of the report screen says that the simple review is free and where it is, on the site and in the application", () => {
  createRequire(import.meta.url)("../js/textes/fr.js");
  const mobile = read("mobile/src/i18n/messages/analyses.ts"), offer = read("mobile/src/i18n/messages/profil.ts"), progress = read("mobile/src/i18n/messages/progres.ts");
  const said = [...mobile.matchAll(/"analyses\.plusBilan": "([^"]+)"/g)].map((m) => m[1]), share = [...progress.matchAll(/"progres\.partager": "([^"]+)"/g)].map((m) => m[1]);
  assert.equal(said.length, 3);
  [/gratuit/, /free/, /kostenlos/].forEach((free, i) => { assert.match(said[i], free); assert.ok(said[i].includes(share[i]), `the button is named: ${share[i]}`); });
  assert.ok(read("js/textes/fr.js").includes(`plusBilan: ${JSON.stringify(said[0])}`), "same French sentence on the site");
  assert.deepEqual([...offer.matchAll(/"profil\.offre\.avantages\.bilans": "([^"]+)"/g)].map((m) => m[1]), ["Bilans détaillés du mois et de l’année", "Detailed monthly and yearly reviews", "Ausführliche Monats- und Jahresbilanzen"]);
});

test("the archived plans are listed in one place, and say so themselves", () => {
  const index = read("docs/ARCHIVES.md");
  for (const file of ["docs/v2/e-final/RESIDUAL_CLOSURE.csv", "TODO_PUBLIC_RELEASE.md", "docs/BACKLOG_FINITION.md"]) {
    assert.ok(index.includes(`\`${file}\``), file); assert.ok(existsSync(root + file), `${file} is kept`);
    if (file.endsWith(".md")) assert.match(read(file).split("\n").slice(0, 6).join("\n"), /Archivé[\s\S]*ARCHIVES\.md/, `${file} : bandeau`);
  }
  assert.ok(read("CLAUDE.md").includes("docs/ARCHIVES.md"));
});

test("the version sheets know the last signed Android build", () => {
  const last = read("mobile/docs/last-version-code.txt").match(/\d+/)[0];
  for (const file of ["mobile/docs/PUBLIER_PLAY_CONSOLE.md", "docs/v2/e-final/e5/OWNER_UPLOAD_CHECKLIST.md", "mobile/docs/RELEASE.md"]) assert.match(read(file), new RegExp(`\\b${last}\\b`), file);
});
