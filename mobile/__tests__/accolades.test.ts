/* PRO-08 : une phrase affichait « (≈ {11} km, règle {2026.11-v1}) ». Deux causes possibles, contrôlées sur tous les textes et tous les écrans :
   une accolade de trop dans la phrase, ou un appel qui oublie un mot que la phrase attend. Les appels sont lus dans le code, avec TypeScript.
   Ce que chaque écran écrit vraiment est relu dans screens.test.tsx, après chaque essai. */
import { readFileSync, readdirSync, statSync } from "fs";
import { join, relative } from "path";
import ts from "typescript";
import { CATALOGS } from "../src/i18n/messages";
import type { Message } from "../src/i18n/define";

const SRC = join(__dirname, "../src");
const formes = (m: Message): string[] => (typeof m === "string" ? [m] : Object.values(m).filter((x): x is string => typeof x === "string"));
const attendus = (m: Message) => [...new Set(formes(m).flatMap((x) => [...x.matchAll(/\{(\w+)\}/g)].map((r) => r[1])))];
const fichiers = (dossier: string): string[] => readdirSync(dossier).flatMap((n) => {
  const p = join(dossier, n);
  return statSync(p).isDirectory() ? (n === "messages" ? [] : fichiers(p)) : /\.tsx?$/.test(n) ? [p] : [];
});

test("PRO-08 : une fois remplie, aucune phrase ne garde une accolade, dans les trois langues", () => {
  const fautes: string[] = [];
  for (const [langue, textes] of Object.entries(CATALOGS)) for (const [cle, m] of Object.entries(textes)) for (const x of formes(m as Message)) if (/[{}]/.test(x.replace(/\{\w+\}/g, "un mot"))) fautes.push(`${langue}:${cle} « ${x} »`);
  expect(fautes).toEqual([]);
});

type Appel = { ou: string; cles: string[]; composee: string; donnes: Set<string> | null };
/** Les appels d'un fichier : la clé écrite, ou celles qu'une clé composée peut donner, et les mots donnés. donnes null : ils viennent d'une
    variable, que TypeScript ne sait pas énumérer ici. Un raccourci du fichier, « T = (cle, v) => t(`progres.${cle}`, v) », se lit comme t(). */
function appels(fichier: string): Appel[] {
  const code = readFileSync(fichier, "utf8"), liste: Appel[] = [];
  const atlas = /import \{[^}]*\bdit\b[^}]*\} from "(\.\.?\/)+core\/atlas"/.test(code); // N5 : dit() est le t() de l'Atlas, partagé par ses écrans
  if (!atlas && !/from "(\.\.?\/)+i18n"/.test(code)) return liste;
  const source = ts.createSourceFile(fichier, code, ts.ScriptTarget.Latest, true, fichier.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const nu = (e: ts.Expression): ts.Expression => (ts.isParenthesizedExpression(e) || ts.isAsExpression(e) ? nu(e.expression) : e);
  const debut = (e: ts.Expression) => (ts.isTemplateExpression(e) ? e.head.text : "");
  const cles = (x: ts.Expression, prefixe: string): string[] => {
    const e = nu(x);
    if (ts.isStringLiteralLike(e)) return [prefixe + e.text];
    if (ts.isConditionalExpression(e)) return [...cles(e.whenTrue, prefixe), ...cles(e.whenFalse, prefixe)];
    if (ts.isTemplateExpression(e)) return Object.keys(CATALOGS.fr).filter((k) => k.startsWith(prefixe + debut(e)) && k.endsWith(e.templateSpans[e.templateSpans.length - 1].literal.text));
    return prefixe ? Object.keys(CATALOGS.fr).filter((k) => k.startsWith(prefixe)) : [];
  };
  const objets = new Map<string, ts.Expression>(); // const mots = { seance: … }
  const noms = (e: ts.Expression | undefined): Set<string> | null => {
    if (!e) return new Set();
    if (ts.isIdentifier(e) && objets.has(e.text)) return noms(objets.get(e.text));
    if (!ts.isObjectLiteralExpression(e)) return null;
    const s = new Set<string>();
    for (const p of e.properties) {
      if (ts.isSpreadAssignment(p)) { const dedans = noms(p.expression); if (!dedans) return null; dedans.forEach((x) => s.add(x)); }
      else if (!p.name || ts.isComputedPropertyName(p.name)) return null;
      else s.add(p.name.getText(source).replace(/["']/g, ""));
    }
    return s;
  };
  const raccourcis = new Map([["t", ""], ["rich", ""], ...(atlas ? [["dit", "atlas."] as const] : [])]), corps = new Set<ts.Node>();
  const chercher = (n: ts.Node) => {
    if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.initializer && ts.isObjectLiteralExpression(n.initializer)) objets.set(n.name.text, n.initializer);
    if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.initializer && ts.isArrowFunction(n.initializer) && !ts.isBlock(n.initializer.body)) {
      const f = n.initializer, c = nu(f.body as ts.Expression);
      if (ts.isCallExpression(c) && c.expression.getText(source) === "t" && f.parameters.length) {
        const cle = nu(c.arguments[0]), [k, v] = f.parameters.map((q) => q.name.getText(source));
        const suite = c.arguments[1]?.getText(source);
        if (ts.isTemplateExpression(cle) && cle.templateSpans.length === 1 && cle.templateSpans[0].expression.getText(source) === k && !cle.templateSpans[0].literal.text && suite === v) { raccourcis.set(n.name.text, debut(cle)); corps.add(c); }
      }
    }
    ts.forEachChild(n, chercher);
  };
  chercher(source);
  const lire = (n: ts.Node) => {
    if (ts.isCallExpression(n) && !corps.has(n) && ts.isIdentifier(n.expression) && raccourcis.has(n.expression.text) && n.arguments[0]) {
      const cle = nu(n.arguments[0]), prefixe = raccourcis.get(n.expression.text)!;
      liste.push({ ou: `${relative(SRC, fichier)}:${source.getLineAndCharacterOfPosition(n.getStart()).line + 1}`, cles: cles(cle, prefixe), composee: ts.isStringLiteralLike(cle) || ts.isConditionalExpression(cle) ? "" : `${relative(SRC, fichier)} ${prefixe}${debut(cle)}`, donnes: noms(n.arguments[1]) });
    }
    ts.forEachChild(n, lire);
  };
  lire(source);
  return liste;
}

/** Les appels que la lecture du code ne sait pas finir : une clé composée dont le début en désigne d'autres, à mots, que l'appel ne peut pas
    choisir, ou des mots rendus par une fonction. Chaque ligne dit pourquoi l'appel est juste ; une ligne qui ne sert plus fait échouer l'essai. */
const A_PART: Record<string, string> = {
  "core/atlas.ts atlas.": "dit() elle-même : ses appels sont lus dans chaque écran de l'Atlas, plus haut",
  "lib/progresPhrases.ts progres.": "toutes ces phrases sont écrites, accolades cherchées, par progres.test.ts et statistiques.test.tsx",
  "lib/laboratoirePhrases.ts laboratoire.": "toutes ces phrases sont écrites, accolades cherchées, par laboratoirePhrases.test.ts",
  "screens/planning/CretePlan.tsx crete.": "les phrases de crete-plan.js : toutes sont écrites, accolades cherchées, par crete.test.tsx",
  "screens/planning/ProgrammeScreen.tsx programme.semaineDetail": "intervalle() rend « du » et « au »",
  "screens/planning/ProgrammeScreen.tsx programme.semaineRepos": "intervalle() rend « du » et « au »",
  "components/Survol.tsx carte.survol.": "ce qui se dit en route ; le titre, qui attend un nom, a son propre appel",
  "components/GpsDashboard.tsx live.gps.step.": "une sorte d'étape (échauffement, travail…), jamais une étape numérotée",
  "lib/objectifsRegles.ts objectifs.noms.": "une mesure d'objectif : distance, temps, jours, séances",
  "lib/progressionText.ts progress.figure.": "FIGURE_LABELS ne contient aucune des trois mesures nommées",
  "screens/adventure/Mission.tsx adventure.mission.": "les phrases de aventure-carte.js : effort, reste, jours",
  "screens/adventure/Mission.tsx adventure.next.": "« rhythm » ou « journal »",
  "screens/adventure/sheets.tsx adventure.worlds.": "« encours » a son propre appel, sur la même ligne",
  "screens/adventure/sheets.tsx adventure.week.kind.": "les sortes de quêtes du serveur",
  "screens/atlas/Plein.tsx atlas.duel.": "« franchi », « reconnu » ou « rate », et le nom d'une jauge",
  "screens/community/Challenges.tsx community.new.": "« ensemble », « face » ou « lien »",
  "screens/community/NewChallengeSheet.tsx community.new.": "« ensemble », « face » ou « lien »",
  "screens/community/CoachJoin.tsx coach.accepter.": "les deux choix de partage, et leur détail",
  "screens/community/CoachTasks.tsx coach.seances.": "le compte rendu d'un placement, qui dit le jour",
  "screens/community/CoachWeek.tsx coach.point.": "fatigue, énergie, sommeil ou motivation",
  "screens/profile/CapsuleScreen.tsx adventure.letters.": "« then » ou « now »",
  "screens/progress/ProgressTab.tsx common.tab.": "les trois vues de Progrès",
  "screens/settings/ChoiceSheets.tsx language.": "une langue",
  "screens/settings/SettingsScreen.tsx language.": "une langue",
  "ui/Controls.tsx ui.effort.": "un des cinq degrés d'effort",
};

test("PRO-08 : chaque appel donne tous les mots que sa phrase attend", () => {
  const tous = fichiers(SRC).flatMap(appels), fautes: string[] = [], vues = new Set<string>();
  for (const { ou, cles, composee, donnes } of tous) for (const cle of cles) {
    const m = CATALOGS.fr[cle as keyof typeof CATALOGS.fr] as Message | undefined;
    if (m === undefined) continue; // une clé qui n'existe pas est refusée par i18nCatalog.test.ts
    const manque = attendus(m).filter((x) => !donnes?.has(x)), lieu = composee || `${ou.replace(/:\d+$/, "")} ${cle}`;
    if (!manque.length) continue;
    const part = composee || !donnes ? Object.keys(A_PART).find((x) => lieu.startsWith(x)) : undefined;
    if (part) vues.add(part); else fautes.push(`${ou} ${cle} n'a pas reçu ${manque.map((x) => `{${x}}`).join(" ")}`);
  }
  expect(tous.length).toBeGreaterThan(4000);
  expect(fautes).toEqual([]);
  expect(Object.keys(A_PART).filter((c) => !vues.has(c))).toEqual([]);
});
