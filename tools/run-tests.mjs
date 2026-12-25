// Lance les essais du site sans liste écrite à la main : le contenu de tests/ et de tests/e2e/ fait la liste.
//
//   node tools/run-tests.mjs unitaires                          tests/*.test.mjs
//   node tools/run-tests.mjs parcours                           tests/e2e/*.e2e.mjs, un fichier à la fois, réseau coupé (il faut dist/)
//   node tools/run-tests.mjs parcours tests/e2e/planning.e2e.mjs   un seul fichier, ou plusieurs
//   node tools/run-tests.mjs parcours --lot 2/8                 la deuxième part sur huit, équilibrée par tools/parcours-durees.json
//   node tools/run-tests.mjs bilan parcours <dossier>           réunit les rapports des lots et refuse un fichier oublié
//
// Options : --a-la-fois <n> (fichiers en même temps), --rapport <fichier.json>, et pour le bilan --durees <fichier.json> (durées mesurées).
import { spawn } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ICI = dirname(fileURLToPath(import.meta.url));
const RACINE = resolve(process.env.TITAN_ESSAIS_RACINE || join(ICI, ".."));
const SUITES = {
  unitaires: { dossier: "tests", fin: ".test.mjs" },
  parcours: { dossier: "tests/e2e", fin: ".e2e.mjs", avant: "tests/e2e/_no-consent-banner.mjs", aLaFois: 1 },
};

/** Les fichiers d'une suite, triés. Un essai rangé là où aucune suite ne regarde lève une erreur : il ne tournerait jamais. */
export function fichiersDe(suite, racine = RACINE) {
  const tous = readdirSync(join(racine, "tests"), { recursive: true, withFileTypes: true }).filter((f) => f.isFile())
    .map((f) => relative(racine, join(f.parentPath, f.name)).replaceAll("\\", "/"));
  const de = ({ dossier, fin }) => tous.filter((f) => dirname(f) === dossier && f.endsWith(fin));
  const connus = new Set(Object.values(SUITES).flatMap(de));
  const perdus = tous.filter((f) => /\.(?:test|e2e)\.[cm]?[jt]sx?$/.test(f) && !connus.has(f));
  if (perdus.length) throw new Error(`Essai que personne ne lance : ${perdus.join(", ")}. Sa place est tests/nom.test.mjs ou tests/e2e/nom.e2e.mjs.`);
  return de(SUITES[suite]).sort();
}

const cle = (fichier) => basename(fichier).replace(/\.(?:e2e|test)\.mjs$/, "");

/** Partage la liste en n lots de durée proche : le fichier le plus long d'abord, toujours dans le lot le moins chargé. */
export function repartir(liste, durees, n) {
  const connues = liste.map((f) => durees[cle(f)]).filter(Number.isFinite);
  const moyenne = connues.length ? connues.reduce((a, b) => a + b, 0) / connues.length : 1;
  const poids = (f) => durees[cle(f)] ?? moyenne;
  const lots = Array.from({ length: n }, () => ({ total: 0, fichiers: [] }));
  for (const f of [...liste].sort((a, b) => poids(b) - poids(a) || (a < b ? -1 : 1))) {
    const lot = lots.reduce((a, b) => (b.total < a.total ? b : a));
    lot.fichiers.push(f);
    lot.total += poids(f);
  }
  return lots.map((l) => l.fichiers);
}

const duree = (ms) => (ms < 60_000 ? `${Math.round(ms / 1000)} s` : `${Math.floor(ms / 60_000)} min ${String(Math.floor((ms % 60_000) / 1000)).padStart(2, "0")}`);
const somme = (liste, champ) => liste.reduce((a, f) => a + f[champ], 0);
const compter = (fichiers) => { const s = somme(fichiers, "sautes"); return `${fichiers.length} fichiers, ${somme(fichiers, "essais")} essais${s ? `, dont ${s} sautés` : ""}`; };
class Demande extends Error {}

function lire(args, permises) {
  const options = {}, reste = [];
  for (let i = 0; i < args.length; i++) {
    if (!args[i].startsWith("--")) { reste.push(args[i]); continue; }
    const nom = args[i].slice(2);
    if (!permises.includes(nom)) throw new Demande(`Option inconnue : ${args[i]}`);
    options[nom] = args[++i];
    if (options[nom] === undefined) throw new Demande(`Il manque la valeur de --${nom}`);
  }
  return { options, reste };
}
const suiteDe = (nom) => { if (!Object.hasOwn(SUITES, nom ?? "")) throw new Demande("Suite attendue : unitaires ou parcours"); return SUITES[nom]; };
const dureesConnues = () => { const f = join(RACINE, "tools/parcours-durees.json"); return existsSync(f) ? JSON.parse(readFileSync(f, "utf8")) : {}; };

async function lancer(nom, args) {
  const suite = suiteDe(nom), { options, reste } = lire(args, ["lot", "a-la-fois", "rapport"]);
  let liste = fichiersDe(nom);
  if (reste.length) {
    const voulus = reste.map((f) => relative(RACINE, resolve(RACINE, f)).replaceAll("\\", "/")), absents = voulus.filter((f) => !liste.includes(f));
    if (absents.length) throw new Demande(`Pas dans la suite « ${nom} » : ${absents.join(", ")}`);
    liste = voulus;
  }
  if (options.lot !== undefined) {
    const [, i, n] = /^(\d+)\/(\d+)$/.exec(options.lot)?.map(Number) ?? [];
    if (!(i >= 1 && i <= n)) throw new Demande(`--lot attend une part comme 2/8, pas « ${options.lot} »`);
    liste = repartir(liste, dureesConnues(), n)[i - 1];
  }
  if (!liste.length) throw new Demande("Aucun essai à lancer");
  const aLaFois = options["a-la-fois"] === undefined ? suite.aLaFois : Number(options["a-la-fois"]);
  if (aLaFois !== undefined && !(Number.isInteger(aLaFois) && aLaFois >= 1)) throw new Demande("--a-la-fois attend un nombre entier, 1 au moins");

  const temp = mkdtempSync(join(tmpdir(), "titan-rapport-")), lignes = join(temp, "lignes.jsonl");
  const { NODE_TEST_CONTEXT: _, ...env } = process.env; // sinon un essai qui lance cet outil ne lancerait rien
  const debut = performance.now();
  const code = await new Promise((fin, rate) => spawn(process.execPath, ["--test", ...(suite.avant ? ["--import", join(RACINE, suite.avant)] : []), ...(aLaFois ? [`--test-concurrency=${aLaFois}`] : []),
    "--test-reporter=spec", "--test-reporter-destination=stdout", `--test-reporter=${join(ICI, "lib/rapport-essais.mjs")}`, `--test-reporter-destination=${lignes}`, ...liste],
  { cwd: RACINE, env, stdio: "inherit" }).on("error", rate).on("exit", (c) => fin(c ?? 1)));
  const lues = (existsSync(lignes) ? readFileSync(lignes, "utf8") : "").split("\n").filter(Boolean).map((l) => JSON.parse(l)).map((l) => ({ ...l, fichier: l.fichier && relative(RACINE, l.fichier).replaceAll("\\", "/") }));
  rmSync(temp, { recursive: true, force: true });
  const fichiers = lues.filter((l) => "essais" in l), echecs = lues.filter((l) => "echec" in l);
  // Node passe au vert un fichier sans aucun essai : un import cassé ou un « test » oublié ne se verrait pas.
  const vides = liste.filter((f) => !fichiers.some((x) => x.fichier === f && x.essais > 0));
  for (const f of vides) console.error(`✖ ${f} : aucun essai n'a tourné`);
  const resultat = { suite: nom, lot: options.lot ?? "1/1", ms: Math.round(performance.now() - debut), code: code || (vides.length ? 1 : 0), fichiers, echecs };
  if (options.rapport) { mkdirSync(dirname(resolve(options.rapport)), { recursive: true }); writeFileSync(options.rapport, `${JSON.stringify(resultat, null, 1)}\n`); }
  console.log(`${options.lot ? `Lot ${options.lot} : ` : ""}${compter(fichiers)}, ${duree(resultat.ms)}.`);
  return resultat.code;
}

function bilan([nom, ...args]) {
  suiteDe(nom);
  const { options, reste: [dossier] } = lire(args, ["durees"]);
  if (!dossier) throw new Demande("Dossier des rapports attendu");
  const rapports = (existsSync(dossier) ? readdirSync(dossier, { recursive: true }) : []).filter((f) => f.endsWith(".json")).map((f) => JSON.parse(readFileSync(join(dossier, f), "utf8"))).filter((r) => r.suite === nom);
  const n = Math.max(1, ...rapports.map((r) => Number(r.lot.split("/")[1]))), problemes = [];
  for (let i = 1; i <= n; i++) {
    const r = rapports.filter((x) => x.lot === `${i}/${n}`);
    if (!r.length) problemes.push(`lot ${i}/${n} absent : il s'est arrêté avant la fin`);
    if (r.length > 1) problemes.push(`lot ${i}/${n} reçu ${r.length} fois`);
    if (r.some((x) => x.code !== 0)) problemes.push(`lot ${i}/${n} en échec`);
  }
  const fichiers = rapports.flatMap((r) => r.fichiers), fois = Map.groupBy(fichiers, (f) => f.fichier), attendus = fichiersDe(nom);
  for (const f of attendus) if (fois.get(f)?.length !== 1) problemes.push(fois.has(f) ? `${f} joué ${fois.get(f).length} fois` : `${f} jamais joué`);
  for (const f of fois.keys()) if (!attendus.includes(f)) problemes.push(`${f} joué, mais absent du dépôt`);
  const echecs = rapports.flatMap((r) => r.echecs), long = Math.max(0, ...rapports.map((r) => r.ms));
  const texte = [`### ${problemes.length ? "Échec" : "Tout est vert"} : ${compter(fichiers)}`, "",
    `Le lot le plus long a duré ${duree(long)} ; un seul lot aurait duré ${duree(somme(rapports, "ms"))}.`, "",
    "| Lot | Fichiers | Essais | Durée |", "|---|---|---|---|",
    ...rapports.sort((a, b) => parseInt(a.lot, 10) - parseInt(b.lot, 10)).map((r) => `| ${r.lot} | ${r.fichiers.length} | ${somme(r.fichiers, "essais")} | ${duree(r.ms)} |`), "",
    ...problemes.map((p) => `- ${p}`), ...echecs.map((e) => `- \`${e.fichier}:${e.ligne}\` « ${e.echec} » : ${e.raison.split("\n")[0]}`)].join("\n");
  console.log(texte);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${texte}\n`);
  if (options.durees) {
    const mesurees = `${JSON.stringify(Object.fromEntries(fichiers.map((f) => [cle(f.fichier), Math.round(f.ms / 1000)]).sort(([a], [b]) => (a < b ? -1 : 1))), null, 1)}\n`;
    writeFileSync(options.durees, mesurees);
    console.log(`\nDurées en secondes, pour tools/parcours-durees.json :\n${JSON.stringify(JSON.parse(mesurees))}`);
  }
  return problemes.length ? 1 : 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [quoi, ...args] = process.argv.slice(2);
  try {
    process.exitCode = quoi === "bilan" ? bilan(args) : await lancer(quoi, args);
  } catch (e) {
    console.error(e.message);
    process.exitCode = e instanceof Demande ? 2 : 1;
  }
}
