// HUMAN DESIGN III, lot L0 : design/jetons.json est la seule source des valeurs de la charte. Le Web et le natif lisent des
// fichiers produits par tools/build-jetons.mjs ; personne ne les modifie à la main, et rien d'autre n'écrit une valeur en dur.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";

const lire = (chemin) => readFileSync(new URL(`../${chemin}`, import.meta.url), "utf8");
const jetons = JSON.parse(lire("design/jetons.json"));
const { feuilleCss, themeNatif } = await import("../tools/build-jetons.mjs");

const lum = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contraste = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const c = (nom) => jetons.couleurs[nom].valeur;
const espace = (id) => { const e = jetons.espaces[id]; return e.comme ? espace(e.comme) : e; };

test("la feuille Web et le thème natif sont à jour de design/jetons.json", () => {
  assert.equal(lire("css/titan/jetons.css"), feuilleCss(jetons), "relancer : node tools/build-jetons.mjs");
  assert.equal(lire("mobile/src/theme/tokens.ts"), themeNatif(jetons), "relancer : node tools/build-jetons.mjs");
});

test("la charte graphique ne change pas sans accord écrit (décision D1) : fonds, textes, espaces, familles", () => {
  // Sombre et cyan, sans mode clair : décision du propriétaire du 28/12/2026 (F39). Le cyan a remplacé le citron du bouton « J'enregistre ».
  assert.deepEqual(
    ["fond", "fond-feuille", "creux", "creux-2", "encre", "encre-2", "massif", "cyan", "citron", "ambre", "ok", "attention", "erreur"].map(c),
    ["#090C10", "#0D1116", "#131920", "#232D39", "#F1F3EF", "#AEB7BD", "#5F6E7B", "#3DD9E8", "#3DD9E8", "#F4BB54", "#57D39B", "#F0A24A", "#F2665F"],
  );
  const ids = ["qg", "seance", "progres", "aventure", "cercle", "profil"];
  assert.deepEqual(Object.keys(jetons.espaces), ids);
  for (const id of ids) assert.deepEqual([espace(id).accent, espace(id).encre], id === "aventure" ? ["#7FE0B0", "#032012"] : ["#3DD9E8", "#02181B"], id);
  assert.deepEqual(jetons.familles, { endurance: "#3DD9E8", force: "#7C93FF", technique: "#B693FF", jeu: "#57D39B", mobilite: "#8EA2B3" });
});

test("un seul mode : le réglage de l'appareil ne change aucune couleur, et l'ancien choix s'oublie", () => {
  for (const [nom, v] of Object.entries(jetons.couleurs)) assert.equal(typeof v.valeur, "string", nom);
  for (const f of readdirSync(new URL("../css/titan/", import.meta.url)).filter((x) => x.endsWith(".css"))) assert.doesNotMatch(lire(`css/titan/${f}`), /prefers-color-scheme|data-theme/, f);
  assert.match(lire("css/titan/jetons.css"), /color-scheme: dark;/);
  assert.match(lire("js/passage.js"), /removeItem\("titan_theme_v1"\)/);
  assert.match(lire("mobile/app.config.ts"), /userInterfaceStyle: "dark"/);
});

test("neuf tailles de texte, trois rayons, et chaque style de texte prend une de ces tailles", () => {
  assert.deepEqual(jetons.tailles, [12, 14, 16, 20, 24, 28, 44, 72, 104]);
  assert.deepEqual(jetons.rayons, { petit: 6, moyen: 12, grand: 16 });
  for (const [nom, t] of Object.entries(jetons.textes)) {
    assert.ok(jetons.tailles.includes(t.taille), `${nom} : taille ${t.taille}`);
    assert.ok([100, 92].includes(t.largeur), `${nom} : largeur ${t.largeur}`);
  }
});

test("DES-02 : un texte secondaire garde un contraste d'au moins 6,5 sur chaque fond, et fait 14 px au moins", () => {
  for (const fond of ["fond", "fond-feuille", "creux", "creux-2", "ambre-creux", "terrain"]) assert.ok(contraste(c("encre-2"), c(fond)) >= 6.5, `encre-2 sur ${fond} : ${contraste(c("encre-2"), c(fond)).toFixed(2)}`);
  assert.equal(jetons.textes.secondaire.taille, 14);
});

test("l'encre posée sur chaque couleur d'espace, sur le citron et sur l'ambre reste lisible (4,5 au moins)", () => {
  for (const id of Object.keys(jetons.espaces)) {
    const e = espace(id);
    assert.ok(contraste(e.encre, e.accent) >= 4.5, id);
    assert.ok(contraste(e.accent, c("fond")) >= 4.5, `${id} en texte sur le fond`);
    assert.ok(contraste(e.accent, c("creux")) >= 4.5, `${id} en texte sur le creux`);
  }
  for (const nom of ["cyan", "citron", "ambre"]) assert.ok(contraste(c(`sur-${nom}`), c(nom)) >= 4.5, `sur-${nom}`);
  assert.ok(contraste(c("signe"), c("citron")) >= 4.5, "signe");
  for (const nom of ["cyan", "ambre", "ok", "attention", "erreur"]) for (const fond of ["fond", "creux"]) assert.ok(contraste(c(nom), c(fond)) >= 4.5, `${nom} en texte sur ${fond}`);
  assert.ok(contraste(c("ambre"), c("ambre-creux")) >= 4.5, "ambre sur son voile");
  for (const [nom, f] of Object.entries(jetons.familles)) assert.ok(contraste(f, c("fond")) >= 3, `${nom}, une forme : 3 au moins`);
  assert.ok(contraste(c("massif"), c("fond")) >= 3, "les semaines passées sont une forme : 3 au moins");
});

test("les polices des applications sont bien les coupes déclarées : graisse, largeur, nom lu par iOS et Android", () => {
  const classe = { 100: 5, 92: 4 };
  const configuration = lire("mobile/app.config.ts"), apercu = lire("mobile/preview/PreviewApp.tsx");
  for (const [cle, p] of Object.entries(jetons.polices)) {
    const f = readFileSync(new URL(`../mobile/assets/fonts/${p.fichier}.ttf`, import.meta.url));
    const table = (nom) => { for (let i = 0; i < f.readUInt16BE(4); i++) { const o = 12 + 16 * i; if (f.toString("latin1", o, o + 4) === nom) return f.readUInt32BE(o + 8); } throw new Error(`${p.fichier} : table ${nom} absente`); };
    const os2 = table("OS/2"), name = table("name");
    assert.equal(f.readUInt16BE(os2 + 4), p.graisse, `${p.fichier} : graisse`);
    assert.equal(f.readUInt16BE(os2 + 6), classe[p.largeur], `${p.fichier} : largeur ${p.largeur} %`);
    const textes = name + f.readUInt16BE(name + 4), noms = [];
    for (let i = 0; i < f.readUInt16BE(name + 2); i++) {
      const r = name + 6 + 12 * i;
      if (f.readUInt16BE(r + 6) !== 6) continue;
      const brut = f.subarray(textes + f.readUInt16BE(r + 10), textes + f.readUInt16BE(r + 10) + f.readUInt16BE(r + 8));
      noms.push(f.readUInt16BE(r) === 1 ? brut.toString("latin1") : Buffer.from(brut).swap16().toString("utf16le"));
    }
    assert.ok(noms.length > 0 && noms.every((n) => n === p.fichier), `${p.fichier} : nom PostScript ${noms}`);
    assert.ok(configuration.includes(`./assets/fonts/${p.fichier}.ttf`), `${p.fichier} : installée dans l'application`);
    assert.ok(apercu.includes(`[fonts.${cle}]`), `${p.fichier} : chargée dans l'aperçu`);
  }
});

// Une valeur en dur dans une nouvelle feuille ferait renaître les deux chartes qui avaient divergé.
const feuilles = existsSync(new URL("../css/titan/", import.meta.url))
  ? readdirSync(new URL("../css/titan/", import.meta.url)).filter((f) => f.endsWith(".css") && f !== "jetons.css")
  : [];
test("DES-05 : aucune couleur, taille de texte ou rayon en dur dans les nouvelles feuilles", () => {
  const fautes = [];
  for (const f of feuilles) {
    const css = lire(`css/titan/${f}`).replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " "));
    css.split("\n").forEach((ligne, k) => {
      const ici = `css/titan/${f}:${k + 1}`;
      if (/#[0-9a-f]{3,8}\b(?![^{]*\{)/i.test(ligne) || /\b(rgba?|hsla?|oklch|color-mix)\(/i.test(ligne)) fautes.push(`${ici} couleur : ${ligne.trim()}`);
      for (const m of ligne.matchAll(/(?:^|[;{\s])(font-size|font|border-radius|border-(?:top|bottom)-(?:left|right)-radius)\s*:\s*([^;}]+)/gi)) {
        const valeur = m[2].replace(/var\([^)]*\)/g, "").replace(/calc\([^)]*\)/g, "");
        if (/\d*\.?\d+(px|rem|em|pt)\b/i.test(valeur) && m[1] !== "font") fautes.push(`${ici} ${m[1]} : ${m[2].trim()}`);
        if (m[1] === "font" && /\d*\.?\d+(px|rem|em|pt)\b/i.test(valeur)) fautes.push(`${ici} font : ${m[2].trim()}`);
      }
    });
  }
  assert.deepEqual(fautes, []);
});

// Le même contrôle pour les composants natifs : une valeur vient de tokens.ts. Seul un rond écrit la moitié de sa taille (« 32 / 2 »).
test("aucune règle ne regarde dans un parent si un élément est vide : Safari ne la relit pas quand il se remplit", () => {
  // La loupe de Progrès passait à la ligne dans Safari : « :has(> .pg-outils:not(:empty)) » gardait sa première réponse.
  for (const f of readdirSync(new URL("../css/titan/", import.meta.url)).filter((x) => x.endsWith(".css"))) {
    const css = lire(`css/titan/${f}`).replace(/\/\*[\s\S]*?\*\//g, "");
    const fautes = [...css.matchAll(/([^{}]*:has\([^{}]*:empty[^{}]*)\{/g)].map((m) => m[1].trim());
    assert.deepEqual(fautes, [], `${f} : pose un attribut quand l'élément se remplit, et vise cet attribut`);
  }
});

test("DES-05 : aucune couleur, taille de texte ou rayon en dur dans les composants natifs, et aucune ombre", () => {
  const fautes = [];
  for (const d of ["mobile/src/ui", "mobile/demo"]) for (const f of readdirSync(new URL(`../${d}/`, import.meta.url))) {
    lire(`${d}/${f}`).split("\n").forEach((ligne, k) => {
      const code = ligne.replace(/\/\/.*$|\/\*.*?\*\//g, "");
      if (/["'`]#[0-9a-f]{3,8}["'`]|\brgba?\(/i.test(code)) fautes.push(`${d}/${f}:${k + 1} couleur : ${ligne.trim()}`);
      if (/\b(fontSize|lineHeight|letterSpacing)\s*:\s*-?\d/.test(code)) fautes.push(`${d}/${f}:${k + 1} texte : ${ligne.trim()}`);
      if (/\bborder\w*Radius\s*:\s*\d+(?!\d*\s*\/ 2)/.test(code)) fautes.push(`${d}/${f}:${k + 1} rayon : ${ligne.trim()}`);
      if (/\b(shadow\w+|elevation|boxShadow)\s*:/.test(code)) fautes.push(`${d}/${f}:${k + 1} ombre : ${ligne.trim()}`);
    });
  }
  assert.deepEqual(fautes, []);
});
