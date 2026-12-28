/* L10 : les règles de dessin qui se lisent dans le code de l'application. Les mêmes, mesurées écran par écran sur l'aperçu :
   docs/human-design-iii/outils/regles-app.mjs. */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const SRC = join(__dirname, "../src");
const fichiers = (d: string): string[] => readdirSync(d).flatMap((n) => { const f = join(d, n); return statSync(f).isDirectory() ? fichiers(f) : /\.tsx?$/.test(n) ? [f] : []; });
const lignes = fichiers(SRC).flatMap((f) => readFileSync(f, "utf8").split("\n").map((texte, k) => ({ ou: `${relative(SRC, f)}:${k + 1}`, fichier: relative(SRC, f), texte })));

test("DES-04 : aucune taille de texte hors de l'échelle, sauf la barre d'onglets d'iOS", () => {
  const ECHELLE = [12, 14, 16, 20, 24, 28, 44, 72, 104];
  const tailles = lignes.flatMap((l) => [...l.texte.matchAll(/fontSize: *([^,}]+)/g)].flatMap((m) => [...m[1]!.matchAll(/\b\d+(?:\.\d+)?\b/g)].map((n) => ({ ou: l.ou, fichier: l.fichier, n: Number(n[0]), texte: l.texte.trim().slice(0, 90) }))));
  expect(tailles.length).toBeGreaterThan(12);
  // 11 points : la taille du système pour un onglet (charte, « Typographie »). « size * 0.62 » : le mot TITAN à côté de sa marque, un logo.
  const permis = (x: (typeof tailles)[number]) => (x.fichier === "navigation/Tabs.tsx" && x.n === 11) || (x.fichier === "components/Brand.tsx" && /size \* 0\.62/.test(x.texte));
  expect(tailles.filter((x) => !ECHELLE.includes(x.n) && !permis(x)).map((x) => `${x.ou} : ${x.n}`)).toEqual([]);
});

test("DES-10 : plus de « · » dans un texte de l'application ; une virgule, deux-points ou une ligne", () => {
  /* Ce qui reste lit un ancien texte ou un module partagé avec le site pour en retirer le point, ou mesure la largeur d'un signe. */
  const LUS = [/^ui\/letters\.ts/, /^core\/web\//, /^core\/icons\.generated/];
  const LECTURE = /(?:split|replace|replaceAll)\((?:"|\/)[^)]*·|= \/\^.* · .*\$\/\.exec/;
  const code = lignes.map((l) => ({ ...l, texte: l.texte.replace(/\{\/\*.*?\*\/\}|\/\*.*?\*\/|(?:^|\s)\/\/.*$|^\s*(?:\*|\/\*).*$/g, "") }));
  const vus = code.filter((l) => l.texte.includes("·") && !LUS.some((r) => r.test(l.ou)) && !LECTURE.test(l.texte));
  expect(vus.map((l) => `${l.ou} : ${l.texte.trim().slice(0, 110)}`)).toEqual([]);
});
