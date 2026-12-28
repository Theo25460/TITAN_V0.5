// HUMAN DESIGN III : design/jetons.json est la source unique de la charte. Ce script en tire la feuille du Web
// (css/titan/jetons.css) et le thème des applications (mobile/src/theme/tokens.ts). Deux modes, clair et sombre : ils suivent
// l'appareil, sauf si la personne a choisi dans Réglages (js/passage.js pose alors data-theme avant la première image).
//   node tools/build-jetons.mjs            écrit les deux fichiers
//   node tools/build-jetons.mjs --check    échoue si l'un d'eux n'est pas à jour
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const rem = (px) => `${px / 16}rem`;
const js = (v) => JSON.stringify(v);
const cle = (k) => (/^[a-z_$][\w$]*$/i.test(k) ? k : js(k));

/** Un espace qui n'a pas sa couleur prend celles d'un autre (« comme »). */
const espace = (j, id) => ({ ...j.espaces[j.espaces[id].comme || id], territoires: j.espaces[id].territoires });

function couleursCss(j, mode) {
  const l = [`color-scheme: ${mode === "clair" ? "light" : "dark"};`];
  for (const [nom, c] of Object.entries(j.couleurs)) l.push(`--${nom}: ${c[mode]};`);
  for (const [nom, f] of Object.entries(j.familles)) l.push(`--${nom}: ${f[mode]};`);
  for (const [id, e] of Object.entries(j.espaces)) if (!e.comme) l.push(`--e-${id}: ${e[mode].accent};`, `--e-${id}-sur: ${e[mode].encre};`, `--e-${id}-doux: ${e[mode].doux};`);
  return l;
}

export function feuilleCss(j) {
  const l = [];
  const bloc = (selecteur, lignes, marge = "") => l.push(`${marge}${selecteur} {`, ...lignes.map((x) => `${marge}  ${x}`), `${marge}}`);
  l.push("/* Produit par tools/build-jetons.mjs depuis design/jetons.json. Ne pas modifier ce fichier. */", "/* Le mode clair, puis le mode sombre : celui de l'appareil, celui que la personne a choisi, ou celui d'un décor de nuit (le jeu). */");
  bloc(":root", couleursCss(j, "clair"));
  l.push("@media (prefers-color-scheme: dark) {");
  bloc(":root:not([data-theme])", couleursCss(j, "sombre"), "  ");
  l.push("}");
  bloc(':root[data-theme="dark"],\n.nuit', couleursCss(j, "sombre"));
  l.push("", ":root {");
  const plafond = Object.fromEntries(Object.values(j.textes).filter((t) => t.plafond).map((t) => [t.taille, t.plafond]));
  // Les tailles suivent le réglage de l'appareil (rem) ; les très grands chiffres grandissent au plus de 30 %.
  for (const t of j.tailles) l.push(`  --t-${t}: ${plafond[t] ? `min(${rem(t)}, ${Math.round(t * plafond[t] * 10) / 10}px)` : rem(t)};`);
  for (const [nom, v] of Object.entries(j.rayons)) l.push(`  --r-${nom}: ${v}px;`);
  for (const [nom, m] of Object.entries(j.mesures)) l.push(`  --m-${nom}: ${m.valeur}px;`);
  for (const [nom, d] of Object.entries(j.durees)) l.push(`  --d-${nom}: ${d.valeur}ms;`);
  l.push('  --police: "Archivo", system-ui, -apple-system, "Segoe UI", sans-serif;', "}", "");
  l.push("/* L'encre dit ce qui est actif, partout pareil ; l'Aventure seule garde sa couleur. */");
  for (const source of Object.keys(j.espaces).filter((id) => !j.espaces[id].comme)) {
    const ids = Object.keys(j.espaces).filter((id) => id === source || j.espaces[id].comme === source);
    const cibles = [...(source === "qg" ? [":root", ".nuit"] : []), ...ids.flatMap((id) => [...j.espaces[id].territoires.map((t) => `body[data-territory="${t}"]`), `[data-space="${id}"]`])];
    bloc(cibles.join(",\n"), [`--espace: var(--e-${source});`, `--sur-espace: var(--e-${source}-sur);`, `--espace-doux: var(--e-${source}-doux);`]);
  }
  l.push("", "/* Les styles de texte : une famille, deux largeurs. */");
  for (const [nom, t] of Object.entries(j.textes)) {
    const chiffre = t.largeur !== 100;
    l.push(`.t-${nom} {`, `  font-family: var(--police);`, `  font-size: var(--t-${t.taille});`, `  line-height: ${Math.round((t.ligne / t.taille) * 1000) / 1000};`, `  font-weight: ${t.graisse};`, `  font-stretch: ${t.largeur}%;`);
    if (chiffre) l.push("  font-variant-numeric: tabular-nums;");
    if (nom === "secondaire" || nom === "legende") l.push("  color: var(--encre-2);");
    l.push("}");
  }
  return l.join("\n") + "\n";
}

export function themeNatif(j) {
  const l = [];
  const objet = (nom, paires, suite = " as const") => { l.push(`export const ${nom} = {`); for (const [k, v] of paires) l.push(`  ${cle(k)}: ${v},`); l.push(`}${suite};`, ""); };
  const modes = ["clair", "sombre"];
  /** Une table par mode, puis l'objet que lisent les écrans : il répond dans le mode du moment (theme/mode.ts). */
  const vivant = (nom, type, paires) => {
    for (const mode of modes) { l.push(`const ${nom}_${mode} = {`); for (const [k, v] of paires(mode)) l.push(`  ${cle(k)}: ${v},`); l.push(`}${type ? ` satisfies ${type}` : ""};`); }
    l.push(`export const ${nom}${type ? `: ${type}` : ""} = vivant({ clair: ${nom}_clair, sombre: ${nom}_sombre });`, "");
  };
  l.push(
    "/* Produit par tools/build-jetons.mjs depuis design/jetons.json. Ne pas modifier ce fichier.",
    "   Deux modes, clair et sombre, une famille de caractères en deux largeurs. Le Web lit les mêmes valeurs dans css/titan/jetons.css.",
    "   Une couleur se lit au moment de dessiner : dans un composant, ou dans feuille(() => ({ … })) (theme/mode.ts). */",
    'import { vivant } from "./mode";',
    "",
  );
  vivant("colors", "", (m) => [...Object.values(j.couleurs).map((c) => [c.natif, js(c[m])]), ...Object.entries(j.heritage.couleurs).map(([k, v]) => [k, js(v[m])])]);
  l.push(
    "/** A space of the app: its colour, the ink that sits on it, a soft wash and a hairline of it, and the field behind an old header. */",
    `export type SpaceId = ${Object.keys(j.espaces).map(js).join(" | ")};`,
    "export type SpaceTheme = { id: SpaceId; accent: string; ink: string; soft: string; line: string; field: string };",
  );
  vivant("spaces", "Record<SpaceId, SpaceTheme>", (m) => Object.keys(j.espaces).map((id) => { const e = espace(j, id)[m]; return [id, `{ id: ${js(id)}, accent: ${js(e.accent)}, ink: ${js(e.encre)}, soft: ${js(e.doux)}, line: ${js(e.contour)}, field: ${js(e.champ)} }`]; }));
  l.push("/** Sport families: data visualisation only, never decoration. */");
  vivant("familyColors", "Record<string, string>", (m) => Object.entries(j.familles).map(([k, v]) => [k, js(v[m])]));
  l.push("/** 4 px grid. */");
  objet("space", Object.entries(j.heritage.espace));
  l.push("/** Small radii everywhere; only portraits, beacons and counters are round. */");
  objet("radius", [["r1", j.rayons.petit], ["r2", j.rayons.moyen], ["r3", j.rayons.grand], ...Object.entries(j.heritage.rayons)]);
  l.push("/** Archivo in two widths (tools/fonts/build-archivo-instances.py). */");
  objet("fonts", Object.entries(j.polices).map(([k, p]) => [k, js(p.fichier)]));
  l.push("/** The text styles of the charter: seven at most on a screen. maxScale caps the very large figures at +30 %. */");
  objet("textStyles", Object.values(j.textes).map((t) => {
    const police = Object.entries(j.polices).find(([, p]) => p.graisse === t.graisse && p.largeur === t.largeur);
    if (!police) throw new Error(`Aucune police native pour ${t.natif} (${t.graisse}, ${t.largeur} %)`);
    return [t.natif, `{ fontFamily: fonts.${police[0]}, fontSize: ${t.taille}, lineHeight: ${t.ligne}${t.plafond ? `, maxScale: ${t.plafond}` : ""} }`];
  }));
  l.push("/** Sizes of the layout, in points or dp. */");
  objet("layout", Object.values(j.mesures).map((m) => [m.natif, m.valeur]));
  l.push("/** Durations in milliseconds. One staged moment only: the beacon. */");
  objet("motion", Object.values(j.durees).map((d) => [d.natif, d.valeur]));
  l.push("/** Minimum touch target recommended by Android accessibility guidelines. */", `export const TOUCH = ${j.mesures["cible-android"].valeur};`);
  return l.join("\n") + "\n";
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const racine = new URL("../", import.meta.url);
  const j = JSON.parse(readFileSync(new URL("design/jetons.json", racine), "utf8"));
  let retard = 0;
  for (const [chemin, contenu] of [["css/titan/jetons.css", feuilleCss(j)], ["mobile/src/theme/tokens.ts", themeNatif(j)]]) {
    const cible = fileURLToPath(new URL(chemin, racine));
    let actuel = null;
    try { actuel = readFileSync(cible, "utf8"); } catch {}
    if (actuel === contenu) continue;
    if (process.argv.includes("--check")) { console.error(`${chemin} n'est pas à jour : node tools/build-jetons.mjs`); retard++; continue; }
    mkdirSync(dirname(cible), { recursive: true });
    writeFileSync(cible, contenu);
    console.log(`écrit ${chemin}`);
  }
  process.exit(retard ? 1 : 0);
}
