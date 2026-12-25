// preuves.mjs [--liste] : écrit docs/human-design-iii/PREUVES.md, une ligne par problème du registre : priorité, lot, état, essai qui le prouve.
// L'essai est trouvé par le numéro (« NAV-08 ») écrit dans son titre, sinon dans son corps ou juste au-dessus. Ce qui a été relu et corrigé à la
// main est dans donnees/preuves.json : un autre essai, un fichier lu, un état, une raison. --liste : montre aussi tous les essais trouvés.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";

const ICI = new URL("../", import.meta.url), RACINE = new URL("../../../", import.meta.url), LISTE = process.argv.includes("--liste");
const problemes = JSON.parse(readFileSync(new URL("donnees/problemes.json", ICI), "utf8")), main = JSON.parse(readFileSync(new URL("donnees/preuves.json", ICI), "utf8"));
const familles = [...new Set(problemes.map((p) => p.famille))].join("|");

/** Les numéros nommés dans un texte : « NAV-08, 09 et 10 », « DES-01 à 04 ». */
export function numeros(texte) {
  const dits = new Set();
  for (const m of texte.matchAll(new RegExp(`\\b(${familles})-(\\d{2})((?:\\s*(?:,|et|à|/)\\s*(?:(?:${familles})-)?\\d{2}\\b(?!\\s*(?:px|%|séances|jours|h\\b)))*)`, "g"))) {
    let famille = m[1], dernier = Number(m[2]); dits.add(`${famille}-${m[2]}`);
    for (const s of m[3].matchAll(/(,|et|à|\/)\s*(?:([A-Z]{3})-)?(\d{2})\b/g)) {
      const n = Number(s[3]);
      if (s[1] === "à" && !s[2]) for (let k = dernier; k <= n; k++) dits.add(`${famille}-${String(k).padStart(2, "0")}`);
      famille = s[2] || famille; dits.add(`${famille}-${s[3]}`); dernier = n;
    }
  }
  return dits;
}

const preuves = new Map(problemes.map((p) => [p.id.slice(4), []])), titres = {};
for (const [dossier, forme] of [["tests/e2e/", /\.e2e\.mjs$/], ["mobile/__tests__/", /\.test\.tsx?$/], ["tests/", /\.test\.mjs$/]]) {
  for (const f of readdirSync(new URL(dossier, RACINE)).filter((x) => forme.test(x)).sort()) {
    const source = readFileSync(new URL(dossier + f, RACINE), "utf8");
    const debuts = [...source.matchAll(/^[^\S\n]*(?:for [^\n]*\) )?(?:test|it)(?:\.each\([^\n]*?\))?\(\s*(["'`])((?:\\.|(?!\1).)*)\1/gm)].map((m) => ({ i: m.index, titre: m[2].replace(/\\(.)/g, "$1") }));
    titres[dossier + f] = debuts.map((d) => d.titre);
    const noter = (n, force, titre) => preuves.get(n)?.push({ force, ou: dossier + f, titre });
    debuts.forEach((d, k) => {
      // Le commentaire collé au-dessus d'un essai parle de lui, pas du précédent.
      const avant = source.slice(0, d.i).match(/(?:^[^\S\n]*(?:\/\/|\/?\*)[^\n]*\n)+$/m)?.[0] || "", suite = debuts[k + 1]?.i ?? source.length;
      const dansTitre = numeros(d.titre), autour = numeros(avant + source.slice(d.i, suite));
      for (const n of autour) noter(n, dansTitre.has(n) ? 3 : 2, d.titre);
    });
    for (const n of numeros(source.slice(0, debuts[0]?.i ?? source.length))) if (!preuves.get(n)?.some((x) => x.ou === dossier + f)) noter(n, 1, "");
  }
}

/** Où chercher la preuve : dans les essais du site, de l'application, ou des deux. */
const cotes = (plateforme) => (/^(?:Android|iOS)/.test(plateforme) ? [/^mobile\//] : plateforme === "Toutes" ? [/^tests\//, /^mobile\//] : [/^tests\//]);
const propre = (t) => String(t).replace(/\|/g, "/").replace(/\s+/g, " ").trim();
const lignes = [], etats = {};
for (const p of problemes) {
  const n = p.id.slice(4), relu = main[n] || {}, trouvees = preuves.get(n).sort((a, b) => b.force - a.force);
  // Au plus une preuve du site et une de l'application, la plus précise de chaque.
  const choisies = relu.essais?.map(([ou, titre]) => ({ ou, titre, entier: titres[ou].find((t) => t.includes(titre)) })) || cotes(p.plateforme).map((r) => trouvees.find((x) => r.test(x.ou))).filter(Boolean);
  for (const c of choisies) if (relu.essais && !readFileSync(new URL(c.ou, RACINE), "utf8").includes(c.titre)) throw new Error(`${n} : « ${c.titre} » n'est pas dans ${c.ou}`);
  const etat = relu.etat || (choisies.length || relu.vu ? "fait" : "à relire");
  etats[etat] = (etats[etat] || 0) + 1;
  lignes.push(`| ${n} | ${p.priorite} | ${p.lot} | ${etat} | ${[...choisies.map((c) => `\`${c.ou.replace(/^mobile\/__tests__\//, "").replace(/^tests\/(?:e2e\/)?/, "")}\`${c.titre ? ` « ${propre(c.entier || c.titre)} »` : ""}`), relu.vu && `lu : \`${relu.vu}\``].filter(Boolean).join(" ; ") || "—"} | ${propre(relu.raison || "")} |`);
  if (LISTE) console.log(`${n} ${p.priorite} ${p.lot} ${p.plateforme} | ${propre(p.description).slice(0, 130)} | ${propre(p.validation)}\n${(relu.essais ? choisies.map((c) => ({ ...c, force: "R" })) : trouvees.filter((x) => cotes(p.plateforme).some((r) => r.test(x.ou))).slice(0, 5)).map((x) => `    ${x.force} ${x.ou.split("/").pop()} « ${x.titre.slice(0, 140)} »`).join("\n") || "    AUCUN"}`);
}
const entete = readFileSync(new URL("donnees/preuves-entete.md", ICI), "utf8").replace("{etats}", Object.entries(etats).map(([e, n]) => `${e} ${n}`).join(", ")).replace("{total}", String(problemes.length));
writeFileSync(new URL("PREUVES.md", ICI), `${entete.trimEnd()}\n\n| Numéro | Priorité | Lot | État | Preuve | Note |\n|---|---|---|---|---|---|\n${lignes.join("\n")}\n`);
console.error(etats);
