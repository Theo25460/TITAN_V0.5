// Fait les modules du village lus par le site et l'application, depuis leurs sources écrites en modules ES dans tools/grand-jeu/.
//   node tools/build-village.mjs           → écrit js/core/village-*.js et les règles dans la migration
//   node tools/build-village.mjs --check   → refuse une différence (lancé par tests/village-moteur.test.mjs)
// Rien n'est recopié à la main : une règle change dans sa source, jamais dans js/core/. Aucun outil de plus : ces sources n'emploient que quatre formes
// d'import et d'export, et une forme inconnue arrête tout.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
const RACINE = fileURLToPath(new URL("..", import.meta.url)), JEU = join(RACINE, "tools/grand-jeu");

/** Un module : ses entrées (nom public → source), et le nom global des modules déjà chargés dont il se sert. */
export const MODULES = [
  { fichier: "js/core/village-moteur.js", nom: "TitanVillageMoteur", quoi: "les règles et le calcul d'une partie", entrees: ["partage/partie.mjs", "progression/partie.mjs", "progression/regles.mjs", "progression/vagues.mjs", "progression/phrases.mjs", "economie/regles.mjs", "economie/phrases.mjs", "economie/partie.mjs"] },
  { fichier: "js/core/village-vie.js", nom: "TitanVillageVie", quoi: "les habitants, les surprises, les fêtes et les saisons", avec: "TitanVillageMoteur", entrees: ["progression/visite.mjs", "progression/habitants.mjs", "progression/surprises.mjs"] },
  { fichier: "js/core/village-phrases.js", nom: "TitanVillagePhrases", quoi: "ce que disent les habitants quand on les touche", entrees: ["phrases/choisir.mjs", "phrases/depuis-titan.mjs"] },
  { fichier: "js/core/village-souvenirs.js", nom: "TitanVillageSouvenirs", quoi: "les souvenirs que montre l'arbre, et leurs mots français", avec: "TitanVillageVie", entrees: ["memoire/bulles.mjs", "memoire/mesures.mjs", "memoire/acces.mjs", "memoire/langues/arbre/fr.mjs"] },
  { fichier: "js/core/village-souvenirs-langues.js", nom: "TitanVillageSouvenirsLangues", quoi: "les mots de l'arbre à souvenirs en anglais et en allemand", avec: "TitanVillageSouvenirs", entrees: ["memoire/langues/arbre/en.mjs", "memoire/langues/arbre/de.mjs"] },
  { fichier: "js/core/village-lettres.js", nom: "TitanVillageLettres", quoi: "les lettres, le bilan du mois, l'album, le registre et le temps d'un chantier, en français", avec: "TitanVillageSouvenirs", entrees: ["choisir", "bilan", "longs", "souvenirs", "registre", "temps", "acces", "journal"].map((x) => `memoire/${x}.mjs`) },
  // L'application seule : le site est en français.
  { fichier: "mobile/src/core/village-langues.generated.js", nom: "TitanVillageLangues", quoi: "tout ce que disent les habitants et le village en anglais et en allemand", avec: "TitanVillageSouvenirsLangues", entrees: ["phrases/langues/index.mjs", "memoire/langues/en/index.mjs", "memoire/langues/de/index.mjs", "phrases/langues/village/en/surprises.mjs", "phrases/langues/village/de/surprises.mjs", "phrases/langues/village/dire.mjs"] },
];
/** Ce que la source dit en une phrase trop longue pour l'application : progression/phrases.mjs le dit en phrases courtes. */
export const AILLEURS = { "economie/phrases.mjs": ["laisserFaire", "signerPacte", "malus"] };
export const MIGRATION = "supabase/migrations/20270105370100_village.sql";
const DEBUT = "-- BEGIN GENERATED SEED (tools/build-village.mjs)\n", FIN = "-- END GENERATED SEED";
const cle = (chemin) => relative(JEU, chemin).replace(/\\/g, "/");

/** Les noms qu'une ligne « export const a = 1, b = 2; » donne : ceux qui sont hors de toute parenthèse. */
function noms(ligne) {
  const out = [ligne.match(/^export (?:const|function) (\w+)/)[1]];
  if (ligne.startsWith("export function")) return out;
  let fond = 0, texte = null;
  for (let i = 0; i < ligne.length; i++) {
    const c = ligne[i];
    if (texte) { if (c === "\\") i++; else if (c === texte) texte = null; continue; }
    if (c === "/" && ligne[i + 1] === "/") break;
    if ("\"'`".includes(c)) texte = c;
    else if ("([{".includes(c)) fond++;
    else if (")]}".includes(c)) fond--;
    else if (c === "," && !fond) { const m = ligne.slice(i).match(/^, (\w+) = /); if (m) out.push(m[1]); }
  }
  return out;
}
/** Le site ne parle que français : les deux autres langues ne sont pas emballées ici. L'application les charge à part, dans le même « M », et on les y trouve au moment de s'en servir. */
export const LANGUES = "memoire/langues/index.mjs";
function sansLesLangues(texte) {
  const t = texte.replace(/^import (en|de) from "[^"]+";\n/gm, "").replace("Object.freeze({ fr, en, de })", '{ fr, get en() { return M["memoire/langues/en/index.mjs"].default; }, get de() { return M["memoire/langues/de/index.mjs"].default; } }');
  if (/^import (en|de)/m.test(t) || !t.includes("get de()")) throw new Error(`${LANGUES} : les langues ne se séparent pas`);
  return t;
}
/** Transforme une source en fonction qui rend ses exports. */
function traduire(texte, chemin, voir) {
  const sorties = [], ref = (de) => { const la = cle(join(dirname(chemin), de)); voir(la); return `M["${la}"]`; };
  let t = (cle(chemin) === LANGUES ? sansLesLangues(texte) : texte)
    .replace(/^export \{ (\w+) \} from "([^"]+)";$/gm, (_, n, de) => { sorties.push(n); return `const { ${n} } = ${ref(de)};`; })
    .replace(/^import \{ createRequire \} from "node:module";\n/m, "")
    .replace(/^export const Atlas = createRequire\(import\.meta\.url\)\("[^"]*atlas-moteur\.js"\);$/m, "export const Atlas = root.TitanAtlas;")
    .replace(/^import \* as (\w+) from "([^"]+)";$/gm, (_, n, de) => `const ${n} = ${ref(de)};`)
    .replace(/^import (\w+) from "([^"]+)";$/gm, (_, n, de) => `const ${n} = ${ref(de)}.default;`)
    .replace(/^import \{([^}]+)\} from "([^"]+)";$/gm, (_, noms, de) => `const {${noms.replace(/\bas\b/g, ":").replace(/ :/g, ":")}} = ${ref(de)};`)
    .replace(/^export (?=(?:const|function) (\w+))/gm, "")
    .replace(/^export default /m, () => { sorties.push("default: defaut"); return "const defaut = "; })
    .replace(/^export \{([^}]+)\};$/gm, (_, noms) => { sorties.push(...noms.split(",").map((n) => n.trim())); return ""; });
  for (const [ligne] of texte.matchAll(/^export (?:const|function) .*$/gm)) sorties.push(...noms(ligne));
  // Un « export const { a, b } = … » n'est pas employé : le refuser vaut mieux que le perdre.
  if (/^(?:import|export)\b/m.test(t) || /\bimport\.meta\b|\brequire\(/.test(t)) throw new Error(`${cle(chemin)} : forme d'import ou d'export inconnue`);
  return `  M["${cle(chemin)}"] = (() => {\n${t.trimEnd()}\nreturn { ${sorties.join(", ")} };\n  })();\n`;
}

export function produire(module, dejaLa = new Set()) {
  const faits = new Map(), enCours = new Set();
  const lire = (la) => {
    if (faits.has(la) || dejaLa.has(la)) return;
    if (enCours.has(la)) throw new Error(`${la} : import en rond`);
    enCours.add(la);
    const chemin = join(JEU, la), avant = [];
    let texte = readFileSync(chemin, "utf8");
    for (const nom of AILLEURS[la] || []) {
      const reste = texte.replace(new RegExp(`^export (?:const ${nom} = .*|function ${nom}\\([\\s\\S]*?\\n\\})\\n`, "m"), "");
      if (reste === texte || new RegExp(`\\b${nom}\\(`).test(reste)) throw new Error(`${la} : ${nom} ne se retire pas`);
      texte = reste;
    }
    const corps = traduire(texte, chemin, (x) => avant.push(x));
    for (const x of avant) lire(x);
    faits.set(la, corps);
  };
  module.entrees.forEach(lire);
  const tete = `/* TITAN · Le village : ${module.quoi}. PRODUIT par tools/build-village.mjs depuis tools/grand-jeu/ : ne pas modifier ici.
   Pur : ni page, ni réseau, ni horloge, ni hasard. Sert au site et à l'application (copie dans mobile/src/core/web/). */\n`;
  const depuis = module.avec ? `  const M = root.${module.avec}.M;\n` : "  const M = {};\n";
  return { js: `${tete}(function (root) {\n  "use strict";\n${depuis}${[...faits.values()].join("")}  const api = Object.assign({ M }, ${[...module.entrees].reverse().map((e) => `M["${e}"]`).join(", ")});\n  root.${module.nom} = api;\n  if (typeof module !== "undefined") module.exports = api;\n})(typeof window !== "undefined" ? window : globalThis);\n`, la: new Set([...dejaLa, ...faits.keys()]) };
}
export function tout() {
  const par = {}, out = {};
  for (const m of MODULES) { const { js, la } = produire(m, m.avec ? par[m.avec] : new Set()); par[m.nom] = la; out[m.fichier] = js; }
  return out;
}

/** Les mêmes nombres, pour le serveur : lus dans le moteur produit, jamais recopiés. */
export function regles() {
  const require = createRequire(import.meta.url);
  globalThis.TitanAtlas = require("../js/core/atlas-moteur.js");
  delete require.cache[require.resolve("../js/core/village-moteur.js")];
  const V = require("../js/core/village-moteur.js"), E = V.M["economie/regles.mjs"], P = V.M["progression/regles.mjs"], H = V.M["progression/habitants.mjs"], K = V.M["economie/malus.mjs"], A = V.Atlas, W = V.M["progression/vagues.mjs"];
  const tous = E.etal, genres = Object.keys(E.STYLES).filter((x) => !Object.hasOwn(E.ATELIER, x));
  // L'ordre du marché, relu semaine par semaine dans le plus petit étal.
  const lundis = Array.from({ length: E.TOUR_COMPLET[1] }, (_, i) => E.cle(((i * 7) - 3))), tournants = lundis.flatMap((l) => tous(l, 1));
  return {
    version: V.REGLES, neuve: V.nouvelle({ ouvert: null, graine: 0, pieces: 0 }), gestes: V.GESTES, fermes: V.FERMES,
    elan: [0, 1, 2, 3, 4, 5].map((n) => A.elanDe(n)), parElan: E.PIECES_PAR_ELAN, accueil: A.ACCUEIL, retard: A.RETARD_JOURS, relecture: A.RELECTURE_JOURS, actif: A.ACTIF_MINUTES, joursMax: E.JOURS_MAX,
    primes: { vague: P.GAGNEE, quete: E.PRIME_QUETE, page: E.PRIME_PAGE },
    expedition: { jours: E.EXPEDITION_JOURS, partis: E.PARTIS, parPage: E.TROUVAILLES_PAR_PAGE, max: E.TROUVAILLES_MAX },
    grands: Object.keys(E.BATIMENTS),
    batiments: Object.entries(P.BATIMENTS).map(([id, b]) => ({ id, ouvre: P.OUVRE[id], etapes: b.prix.map((_, i) => Array.from({ length: P.etapesDe(id, i + 1) }, (_x, k) => P.prixEtape(id, i + 1, k + 1))) })),
    niveauxAvant: P.NIVEAUX_AVANT,
    premiere: E.PREMIERE_ATTAQUE, preavis: P.PREAVIS, souffle: P.SOUFFLE, absence: P.ABSENCE, repit: P.REPIT, sansPieces: P.SANS_PIECES, parJour: P.PAR_JOUR, suite: P.SUITE, report: P.REPORT, long: P.LONG, reportLong: P.REPORT_LONG,
    // La taille d'une vague pour 0, 1, 2… niveaux finis : le serveur la lit, sans refaire la puissance.
    tailles: Array.from({ length: P.NIVEAUX_TOTAL + 1 }, (_, n) => W.taille({ tour: n })), ombres: [P.OMBRES.debut, P.OMBRES.fin], varie: P.VARIE, grande: { toutes: P.GRANDE_TOUTES, force: P.GRANDE_FORCE },
    feu: P.FEU, tour: P.TOUR, rempart: P.REMPART, forge: P.FORGE, pieges: P.PIEGES, piegesMax: P.PIEGES_MAX, deux: P.DEUX, trois: P.TROIS, aReparerMax: P.A_REPARER_MAX,
    reparer: P.REPARER, reparerPremiere: P.PREMIERE, remise: E.REMISE, plusTard: E.PLUS_TARD, dette: P.DETTE,
    queteEcart: E.QUETE_ECART, queteMax: E.QUETE_MAX, habitude: E.HABITUDE_SEMAINES,
    malus: Object.fromEntries(V.PERMIS.map((x) => [x, K.MALUS[x]])), semainesSans: K.SEMAINES_SANS,
    styles: Object.fromEntries(genres.map((x) => [x, E.STYLES[x]])), etal: E.ETAL, tournants, rendre: E.RENDRE_JOURS,
    arrivees: P.ARRIVEES, moments: Object.fromEntries(P.ARRIVEES.map((a) => [a.id, H.HABITANTS[a.id].moments.map((m) => ({ avec: m.avec, ...(m.dernier && { dernier: true }) }))])), momentDebut: P.MOMENT_DEBUT, momentEcart: P.MOMENT_ECART, momentRepos: P.MOMENT_REPOS,
  };
}
export function avecRegles(sql) {
  const i = sql.indexOf(DEBUT), j = sql.indexOf(FIN), r = regles();
  if (i < 0 || j < 0) throw new Error(`${MIGRATION} : repères absents`);
  const lignes = Object.entries(r).map(([k, v]) => `${JSON.stringify(k)}:${JSON.stringify(v)}`).join(",\n");
  if (lignes.includes("$village$")) throw new Error("Les règles contiennent le délimiteur SQL");
  return `${sql.slice(0, i)}${DEBUT}insert into private.village_rules (version, rules) values (${r.version}, $village${"$"}{${lignes}}$village${"$"}::jsonb)\n  on conflict (version) do nothing;\n${sql.slice(j)}`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const refuse = process.argv.includes("--check"), faux = [];
  const ecrire = (f, js) => {
    const avant = existsSync(join(RACINE, f)) ? readFileSync(join(RACINE, f), "utf8") : "";
    if (avant === js) return;
    if (refuse) faux.push(f); else { writeFileSync(join(RACINE, f), js); console.log(`${f} : ${Math.round(js.length / 1024)} Ko`); }
  };
  // Les modules d'abord : les règles du serveur se lisent dans le moteur qu'ils contiennent.
  for (const [f, js] of Object.entries(tout())) ecrire(f, js);
  if (existsSync(join(RACINE, MIGRATION))) ecrire(MIGRATION, avecRegles(readFileSync(join(RACINE, MIGRATION), "utf8")));
  if (faux.length) { console.error(`Plus à jour : ${faux.join(", ")}. Lancer node tools/build-village.mjs`); process.exit(1); }
}
