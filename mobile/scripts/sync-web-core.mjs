// Copies the pure business modules of the TITAN website into the Android app, unchanged, so both clients apply the
// same effort/XP, sport catalogue, progression, records and campaign rules (the server stays the authority).
// Usage: node scripts/sync-web-core.mjs <web checkout> <git sha of that checkout>
// It also regenerates src/core/icons.generated.ts from js/app/icons.js and js/app/sport-icons.js, and the manifest checked by the unit tests.
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import vm from "node:vm";

const [webRoot, sha] = process.argv.slice(2);
if (!webRoot || !sha) throw new Error("usage: node scripts/sync-web-core.mjs <web checkout> <sha>");
const target = new URL("../src/core/web/", import.meta.url);

// Load order matters: each module reads the previous ones from the global object.
export const MODULES = [
  "js/core/format.js",
  "js/core/cime.js",
  "js/training-store.js",
  "js/core/effort.js",
  "js/core/sports-catalog.js",
  "js/core/sports.js",
  "js/core/sport-contracts.js",
  "js/core/progression.js",
  "js/sport-insights.js",
  "js/core/repere.js",
  "js/core/cairn.js",
  "js/core/cairn-image.js",
  "js/core/cairn-calques.js",
  "js/core/progress.js",
  "js/core/personnage.js",
  "js/core/personnage-calques.js",
  "js/core/grande-scene.js",
  "js/core/sommets.js",
  "js/core/questions.js",
  "js/renaissance-catalog.js",
  "js/renaissance-engine.js",
  "js/core/campaign-quests.js",
  "js/core/campaign-encounters.js",
  "js/core/sport-navigation.js",
  "js/core/gpx.js",
  "js/core/fuseau.js",
  "js/vendor/tz-lookup-11.8.0.js",
  "js/vendor/tweetnacl-1.0.3.js",
  "js/core/carnet-cles.js",
  "js/core/carnet-scelle.js",
  "js/core/carnet-cachet.js",
  "js/core/fit.js",
  "js/core/trace-amis.js",
  "js/core/trace.js",
  "js/core/activity-file.js",
  "js/core/adventure-rpg.js",
  "js/core/adventure-branches.js",
  "js/core/adventure-guardian.js",
  "js/core/adventure-campaigns.js",
  "js/core/adventure-consequence.js",
  "js/core/adventure-quests.js",
  "js/core/adventure-chronicles.js",
  "js/core/career.js",
  "js/core/insignes.js",
  "js/core/journey.js",
  "js/core/adventure-access.js",
  "js/core/live-voies.js",
  "js/core/live-engine.js",
  "js/core/live-world.js",
  "js/core/live-prepare.js",
  "js/core/live-scene.js",
  "js/core/program-grid.js",
  "js/core/structure.js",
  "js/core/modeles.js",
  "js/core/exercices.js",
  "js/core/schemas.js",
  "js/core/reponses.js",
  "js/core/offres.js",
  "js/core/reports.js",
  "js/core/analysis-views.js",
  "js/core/periodic-quests.js",
  "js/core/cordee.js",
  "js/core/cordee-commune.js",
  "js/core/club-agenda.js",
  "js/core/social-digest.js",
  "js/core/semaine-amis.js",
  "js/core/meme-seance.js",
  "js/core/sync-state.js",
  "js/core/accords.js",
  "js/core/session-match.js",
  "js/core/history-ledger.js",
  "js/core/history-migration.js",
  "js/core/history-window.js",
  "js/core/serveur-calme.js",
  "js/core/week-plan.js",
  "js/core/crete-plan.js",
  "js/core/chaine.js",
  "js/core/week-review.js",
  "js/core/training-block.js",
  "js/core/block-scenario.js",
  "js/core/prevision.js",
  "js/core/programme.js",
  "js/core/accueil.js",
  "js/core/image-seance.js",
  "js/core/partage.js",
  "js/core/prochaine.js",
  "js/core/discipline-analysis.js",
  "js/core/gps-engine.js",
  "js/core/gps-nav.js",
  "js/core/carte-sortie.js",
  "js/core/coupe-trace.js",
  "js/core/gps-session.js",
  "js/core/source-center.js",
  "js/core/pdf.js",
  "js/core/resume-trace.js",
  "js/core/laboratoire.js",
  "js/core/laboratoire-mots.js",
  "js/core/bilan-pdf.js",
  "js/core/laboratoire-bilan.js",
  "js/core/coach-followup.js",
  "js/core/coach-feedback.js",
  "js/core/coach-program.js",
  "js/core/coach-cycle.js",
  "js/core/coach-analysis.js",
  "js/core/club-season.js",
  "js/core/club-match.js",
  "js/core/share-story.js",
  "js/app/aventure-carte.js",
  "js/core/atlas-moteur.js",
  "js/core/atlas-aube.js",
  "js/core/atlas-passage.js",
  "js/core/atlas-partie.js",
  "js/core/village-moteur.js",
  "js/core/village-vie.js",
  "js/core/village-phrases.js",
  "js/core/village-souvenirs.js",
  "js/core/village-souvenirs-langues.js",
  "js/core/village-lettres.js",
  "js/core/village-courrier.js",
  "js/core/annonces.js",
  "js/core/village-arbre.js",
  "js/core/village-partie.js",
  "js/core/village-liste.js",
  "js/core/village-messages.js",
  "js/core/hameau.js",
  "js/core/hameau-calques.js",
  "js/core/trouvailles.js",
  "js/core/compagnon.js",
  "js/core/convalescence.js",
  "js/app/coach-tableau.js",
  "js/core/coach-traiter.js",
  "js/app/coach-apres.js",
  "js/core/coach-reprise.js",
];

const manifest = { source: "Theo25460/TITAN_V0.5", sha, files: {} };
for (const rel of MODULES) {
  const source = readFileSync(join(webRoot, rel), "utf8");
  const name = rel.split("/").pop();
  writeFileSync(new URL(name, target), source);
  manifest.files[name] = createHash("sha256").update(source).digest("hex");
}
writeFileSync(new URL("manifest.json", target), JSON.stringify(manifest, null, 2) + "\n");

// Icons: evaluate the website icon set and keep its SVG children as data for react-native-svg.
const sandbox = { module: { exports: {} } };
vm.runInNewContext(readFileSync(join(webRoot, "js/app/icons.js"), "utf8"), sandbox);
const paths = sandbox.module.exports.paths;
if (!paths) throw new Error("icons.js: icon paths not exposed");
// Sport glyphs and family marks (js/app/sport-icons.js, built by tools/sport-icons/build.mjs) join the same catalogue, so
// <Icon name={Sports.iconOf(id)} /> draws the sport's own glyph.
const sportBox = { module: { exports: {} } };
vm.runInNewContext(readFileSync(join(webRoot, "js/app/sport-icons.js"), "utf8"), sportBox);
const sportPaths = sportBox.module.exports.paths;
if (!sportPaths) throw new Error("sport-icons.js: icon paths not exposed");
for (const [name, svg] of Object.entries(sportPaths)) {
  if (paths[name]) throw new Error(`icon ${name} is defined twice`);
  paths[name] = svg;
}
const icons = {};
for (const [name, svg] of Object.entries(paths)) {
  icons[name] = [...svg.matchAll(/<(path|circle|rect|line|polyline|ellipse)\b([^>]*)\/?>/g)].map(([, tag, attrs]) => {
    const props = {};
    for (const [, k, v] of attrs.matchAll(/([a-zA-Z-]+)="([^"]*)"/g)) props[k.replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = v;
    return [tag, props];
  });
}
const body = `/* Generated by scripts/sync-web-core.mjs from js/app/icons.js and js/app/sport-icons.js (${sha}). Do not edit by hand. */
export type IconElement = ["path" | "circle" | "rect" | "line" | "polyline" | "ellipse", Record<string, string>];
export const ICONS = ${JSON.stringify(icons)} as const satisfies Record<string, readonly IconElement[]>;
export type IconName = keyof typeof ICONS;
`;
writeFileSync(new URL("../src/core/icons.generated.ts", import.meta.url), body);
console.log(`${MODULES.length} modules, ${Object.keys(icons).length} icons from ${sha}`);
