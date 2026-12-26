/* N7 : tout ce que le laboratoire peut écrire dans l'application, dans les trois langues. Les cas sont ceux du site (tests/fixtures/labo-scenes.mjs) :
   chaque réponse possible, chaque manque. Un mot oublié laisserait une accolade ; une clé oubliée se lirait telle quelle. */
import { readFileSync } from "fs";
import { join } from "path";
import ts from "typescript";
import { Laboratoire, type Composition, type Resultat } from "../src/core/laboratoire";
import type { Message } from "../src/i18n/define";
import { setLocaleForTests } from "../src/i18n";
import messages from "../src/i18n/messages/laboratoire";
import { Mots } from "../src/lib/laboratoirePhrases";

type Cas = [nom: string, quoi: unknown, contexte: Record<string, unknown> & { cycle?: object }, cle: string];
const scenes = (() => {
  const code = readFileSync(join(__dirname, "../../tests/fixtures/labo-scenes.mjs"), "utf8"), module = { exports: {} };
  new Function("module", "exports", ts.transpileModule(code, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText)(module, module.exports);
  return module.exports as { NOW: Date; SCENES: Cas[]; VIDES: Cas[]; calculer: (L: unknown, quoi: unknown, ctx: unknown) => Resultat };
})();
/** Les textes d'un dessin, sans ses nombres. */
const textesDe = (x: unknown): string[] => (typeof x === "string" ? [x] : x && typeof x === "object" ? Object.values(x).flatMap(textesDe) : []);
const { REGROUPEMENTS, MESURES } = Laboratoire as unknown as Record<"REGROUPEMENTS" | "MESURES", string[]>;
const CYCLES = [{ id: "c1", title: "10 km", start: "2026-09-07", end: "2026-11-01" }, { id: "c0", title: "Reprise", start: "2026-06-01", end: "2026-07-05" }] as never[];

afterEach(() => setLocaleForTests("fr"));

test.each(["fr", "en", "de"] as const)("PRO-08 : %s, chaque réponse, chaque manque et chaque choix se lit en entier", (langue) => {
  setLocaleForTests(langue);
  const lus: string[] = [], fautes: string[] = [];
  const lire = (ou: string, ...textes: (string | undefined)[]) => {
    for (const x of textes) if (x) { lus.push(x); if (/[{}]|laboratoire\.|(analyses|reponses|manque|raisons|prudence|composer|bilan)\.\w|undefined|NaN|null|Infinity|\[object|(?<!\.)\.\.(?!\.)/.test(x)) fautes.push(`${ou} : ${x}`); }
  };
  for (const [nom, quoi, ctx] of [...scenes.SCENES, ...scenes.VIDES]) {
    const r = scenes.calculer(Laboratoire, quoi, ctx), d = Mots.dire(r), m = Mots.modele(r, { now: scenes.NOW.getTime(), cycles: ctx.cycle ? [ctx.cycle as never] : [] });
    lire(nom, d.question, d.detail, d.chiffre, d.phrase, ...d.suite, d.base, d.manque?.phrase, d.detailManque, d.titreEcartees, ...d.ecartees.map((e) => e.nom), ...d.prudence, d.comparaison?.phrase, ...(d.comparaison?.lignes ?? []).flat());
    lire(`${nom}, valeurs`, ...Mots.rangs(r).flat().map(String));
    lire(`${nom}, dessin`, ...textesDe(m));
    for (const c of Mots.choix(r, { cycles: CYCLES, cycle: "c1" })) lire(`${nom}, choix`, c.libelle, c.titre, c.nom, ...c.options.flatMap((o) => [o.libelle, o.note]));
  }
  for (const [id, sport] of [["coeur", "running"], ["efforts", "cycling"], ["pente", "hiking"], ["muscles", "muscu_gym"], ["cycle", "football"], ["jours", null], ["sommeil", null], ["composer", null]] as const) {
    const textes = textesDe(Mots.modele(Laboratoire.exemple(id, { sport, now: scenes.NOW.getTime() })));
    expect(textes.length).toBeGreaterThan(0);
    lire(`exemple ${id}`, ...textes);
  }
  for (const x of REGROUPEMENTS) for (const y of MESURES) {
    const def = { x, y, filtres: {}, semaines: 26 } as unknown as Composition;
    lire(`${y} selon ${x}`, Mots.nomPropose(def), ...Mots.champs(def, { sports: ["running", "muscu_gym"], terrains: ["Route"], cycles: CYCLES }).flatMap((c) => [c.nom, c.libelle, c.titre, ...c.options.flatMap((o) => [o.libelle, o.note])]));
  }
  expect(lus.length).toBeGreaterThan(1500);
  expect(fautes).toEqual([]);
});

test("PRO-08 : chaque clé écrite en toutes lettres reçoit les mots que sa phrase attend", () => {
  const catalogue = messages.fr as Record<string, Message>, vues: string[] = [], fautes: string[] = [];
  const attendus = (m: Message) => [...new Set(JSON.stringify(m).match(/\{\w+\}/g) ?? [])].map((x) => x.slice(1, -1));
  for (const f of ["core/web/laboratoire-mots.js", "core/web/laboratoire-bilan.js", "screens/progress/LaboratoireScreen.tsx", "screens/progress/LaboMorceaux.tsx", "screens/progress/LaboBilan.tsx"]) {
    const source = ts.createSourceFile(f, readFileSync(join(__dirname, "../src", f), "utf8"), ts.ScriptTarget.Latest, true, f.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.JS);
    const lire = (n: ts.Node) => {
      const cle = ts.isCallExpression(n) && n.expression.getText(source) === "T" ? n.arguments[0] : undefined;
      if (cle && ts.isCallExpression(n) && ts.isStringLiteral(cle)) {
        const m = catalogue[`laboratoire.${cle.text}`], mots = n.arguments[1], ou = `${f} ${cle.text}`;
        vues.push(ou);
        if (m === undefined) fautes.push(`${ou} n'existe pas`);
        else if (!mots || ts.isObjectLiteralExpression(mots)) {
          const donnes = mots ? (mots as ts.ObjectLiteralExpression).properties.map((p) => p.name?.getText(source) ?? "…") : [];
          for (const x of attendus(m)) if (!donnes.includes("…") && !donnes.includes(x) && !(x === "count" && donnes.includes("n"))) fautes.push(`${ou} n'a pas reçu {${x}}`);
        }
      }
      ts.forEachChild(n, lire);
    };
    lire(source);
  }
  expect(vues.length).toBeGreaterThan(80);
  expect(fautes).toEqual([]);
});

test("les phrases corrigées disent la même chose dans les trois langues : ni cause, ni « pareil », ni comparaison sans nom", () => {
  const dit = (nom: string, o: Record<string, unknown> = {}) => { const [, q, c] = scenes.SCENES.find((s) => s[0] === nom)!; return Mots.dire(scenes.calculer(Laboratoire, q, { ...c, ...o })); };
  const plat = (...x: (string | undefined)[]) => x.join(" ").replace(/[\u00a0\u202f]/g, " ");
  const attendu = {
    fr: ["De 50 min à 1 h : pas de changement net. La différence reste dans ta variation habituelle, de 10 min.", "Les 6 mois d’avant ont trop peu de séances comparables.", "14 sorties ont été ressenties dures : elles peuvent changer la courbe.", "Aucune sortie lue n’atteint 1 h."],
    en: ["From 50 min to 1 h: no clear change. The difference stays within your usual variation of 10 min.", "The 6 months before have too few comparable sessions.", "14 outings felt hard: they may change the curve.", "No outing read reaches 1 h."],
    de: ["Von 50 Min. auf 1 Std.: keine deutliche Änderung. Der Unterschied bleibt in deiner üblichen Schwankung von 10 Min.", "Die 6 Monate davor haben zu wenige vergleichbare Einheiten.", "14 Einheiten waren hart: Sie können die Kurve verändern.", "Keine gelesene Einheit erreicht 1 Std."],
  };
  for (const langue of ["fr", "en", "de"] as const) {
    setLocaleForTests(langue);
    const stable = dit("composer : durée stable"), coeur = scenes.calculer(Laboratoire, "coeur", scenes.SCENES.find((s) => s[0] === "coeur plus vite")![2]);
    expect([plat(stable.phrase, ...stable.suite), plat(dit("force plus lourde", { comparer: true }).comparaison?.phrase), plat(Mots.dire({ ...coeur, prudence: [{ cle: "dures", valeurs: { n: 14 } }] } as Resultat).prudence[0]), plat(...dit("efforts à vélo").suite)]).toEqual(attendu[langue]);
  }
  setLocaleForTests("fr");
});
