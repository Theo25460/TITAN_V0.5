/* N5 : copie les images de l'Atlas du site (assets/atlas/) dans l'application, et écrit la liste que l'écran charge.
   React Native ne lit une image que par un require écrit en toutes lettres : src/core/atlasImages.generated.ts.
   Les images viennent de tools/atlas-3d/. Lancer : node mobile/scripts/sync-atlas-images.mjs [--check] */
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const RACINE = join(dirname(fileURLToPath(import.meta.url)), "../..");
const SITE = join(RACINE, "assets/atlas"), APPLI = join(RACINE, "mobile/assets/atlas"), LISTE = join(RACINE, "mobile/src/core/atlasImages.generated.ts");
const images = (d) => (existsSync(d) ? readdirSync(d).flatMap((n) => { const f = join(d, n); return statSync(f).isDirectory() ? images(f) : n.endsWith(".webp") ? [f] : []; }) : []);
const noms = (d) => images(d).map((f) => relative(d, f).replaceAll("\\", "/")).sort();
/** Les petites versions d'une trouvaille servent au réseau du site. L'application a déjà la grande dans son paquet : la petite ne ferait que l'alourdir. */
const pourSite = (n) => /^trouvailles\/.*-p\.webp$/.test(n);

export function ecarts() {
  const voulu = noms(SITE).filter((n) => !pourSite(n)), la = noms(APPLI), texte = liste(voulu);
  return {
    manquantes: voulu.filter((n) => !la.includes(n) || !readFileSync(join(SITE, n)).equals(readFileSync(join(APPLI, n)))), deTrop: la.filter((n) => !voulu.includes(n)),
    liste: !existsSync(LISTE) || readFileSync(LISTE, "utf8") !== texte, noms: voulu, texte,
  };
}
const liste = (l) => `/* Produit par scripts/sync-atlas-images.mjs depuis assets/atlas/. Ne pas modifier. */
/* eslint-disable @typescript-eslint/no-require-imports */
import type { ImageSourcePropType } from "react-native";
export const ATLAS_IMAGES: Record<string, ImageSourcePropType> = {
${l.map((n) => `  "${n.replace(/\.webp$/, "")}": require("../../assets/atlas/${n}"),`).join("\n")}
};
`;

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const e = ecarts();
  if (process.argv.includes("--check")) {
    if (e.manquantes.length || e.deTrop.length || e.liste) { console.error("Images de l'Atlas en retard dans l'application : node mobile/scripts/sync-atlas-images.mjs", e.manquantes, e.deTrop); process.exit(1); }
  } else {
    for (const n of e.deTrop) rmSync(join(APPLI, n));
    for (const n of e.manquantes) { mkdirSync(dirname(join(APPLI, n)), { recursive: true }); copyFileSync(join(SITE, n), join(APPLI, n)); }
    writeFileSync(LISTE, e.texte);
    console.log(`${e.noms.length} images, ${e.manquantes.length} copiées, ${e.deTrop.length} retirées.`);
  }
}
