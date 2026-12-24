/* L10 : une feuille à bouton fixe dit son refus au-dessus du bouton. Dans ce qui défile, il fallait descendre pour le lire, clavier ouvert
   surtout. Lu dans le code de chaque écran : une feuille ajoutée demain est contrôlée aussi. Une faute posée sous son champ reste avec lui. */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";

const SRC = join(__dirname, "../src");
const fichiers = (d: string): string[] => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? fichiers(p) : p.endsWith(".tsx") ? [p] : []; });
type Balise = ts.JsxOpeningElement | ts.JsxSelfClosingElement;
const attribut = (b: Balise, nom: string) => b.attributes.properties.find((a): a is ts.JsxAttribute => ts.isJsxAttribute(a) && a.name.getText() === nom)?.initializer?.getText().replace(/["{}]/g, "") ?? null;

test("aucune feuille à bouton fixe ne met son refus dans ce qui défile", () => {
  const fautes: string[] = []; let feuilles = 0;
  for (const f of fichiers(SRC)) {
    const source = ts.createSourceFile(f, readFileSync(f, "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
    const dedans = (n: ts.Node) => {
      const b = ts.isJsxElement(n) ? n.openingElement : ts.isJsxSelfClosingElement(n) ? n : null;
      if (b && /^(Local)?Sheet$/.test(b.tagName.getText()) && ts.isJsxElement(n) === false) return;
      if (b) {
        const nom = b.tagName.getText(), id = attribut(b, "testID") ?? "", refus = nom === "Erreur" ? !id.endsWith("-error") : nom === "Txt" && attribut(b, "tone") === "error" && !/^\{?t\(/.test(ts.isJsxElement(n) ? n.children.map((c) => c.getText()).join("") : "");
        if (refus) fautes.push(`${f.slice(SRC.length + 1)} : ${n.getText().slice(0, 90)}`);
      }
      ts.forEachChild(n, dedans);
    };
    const visiter = (n: ts.Node) => {
      if (ts.isJsxElement(n) && /^(Local)?Sheet$/.test(n.openingElement.tagName.getText()) && attribut(n.openingElement, "footer") !== null) { feuilles++; n.children.forEach(dedans); }
      ts.forEachChild(n, visiter);
    };
    visiter(source);
  }
  expect(feuilles).toBeGreaterThan(20);
  expect(fautes).toEqual([]);
});
