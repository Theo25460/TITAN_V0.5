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
const MODES = ["clair", "sombre"];
const c = (nom, mode) => jetons.couleurs[nom][mode];
const espace = (id, mode) => { const e = jetons.espaces[id]; return e.comme ? espace(e.comme, mode) : e[mode]; };

test("la feuille Web et le thème natif sont à jour de design/jetons.json", () => {
  assert.equal(lire("css/titan/jetons.css"), feuilleCss(jetons), "relancer : node tools/build-jetons.mjs");
  assert.equal(lire("mobile/src/theme/tokens.ts"), themeNatif(jetons), "relancer : node tools/build-jetons.mjs");
});

test("la charte graphique ne change pas sans accord écrit (décision D1) : fonds, textes, espaces, familles, dans les deux modes", () => {
  // Le mode clair « Grand air » et le mode sombre « Relief », choisis par le propriétaire le 28/12/2026 (F39).
  const noms = ["fond", "fond-feuille", "creux", "creux-2", "encre", "encre-2", "massif", "cyan", "citron", "ambre", "ok", "attention", "erreur"];
  assert.deepEqual(noms.map((n) => c(n, "clair")), ["#FFFFFF", "#FFFFFF", "#EEF2EF", "#DDE4E1", "#13242A", "#3E4E54", "#6B8B96", "#B8107A", "#13242A", "#835300", "#18724A", "#8F5000", "#B3261E"]);
  assert.deepEqual(noms.map((n) => c(n, "sombre")), ["#0F2A31", "#14323A", "#173841", "#234A55", "#F0F5F1", "#C8D8D7", "#7AA7B3", "#D7F25A", "#D7F25A", "#F4C25E", "#6FDDA8", "#F4B06A", "#FF9F98"]);
  const ids = ["qg", "seance", "progres", "aventure", "cercle", "profil"];
  assert.deepEqual(Object.keys(jetons.espaces), ids);
  const encre = { clair: ["#13242A", "#FFFFFF"], sombre: ["#F0F5F1", "#0F2A31"] }, foret = { clair: ["#1E7050", "#FFFFFF"], sombre: ["#8CE3BA", "#062417"] };
  for (const mode of MODES) for (const id of ids) assert.deepEqual([espace(id, mode).accent, espace(id, mode).encre], (id === "aventure" ? foret : encre)[mode], `${id}, ${mode}`);
  assert.deepEqual(Object.fromEntries(Object.entries(jetons.familles).map(([id, f]) => [id, [f.clair, f.sombre]])),
    { endurance: ["#0E78A3", "#5FC4E3"], force: ["#6A4FC0", "#AC97FF"], technique: ["#A8600A", "#F0B45C"], jeu: ["#2B8250", "#6BD69A"], mobilite: ["#6E7C80", "#A5B8BC"] });
});

test("chaque couleur existe dans les deux modes", () => {
  const paires = [...Object.entries(jetons.couleurs), ...Object.entries(jetons.familles), ...Object.entries(jetons.espaces).filter(([, e]) => !e.comme)];
  for (const [nom, v] of paires) for (const mode of MODES) assert.ok(v[mode], `${nom} : ${mode}`);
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
  for (const mode of MODES) for (const fond of ["fond", "fond-feuille", "creux", "creux-2", "ambre-creux", "terrain"]) assert.ok(contraste(c("encre-2", mode), c(fond, mode)) >= 6.5, `encre-2 sur ${fond}, ${mode} : ${contraste(c("encre-2", mode), c(fond, mode)).toFixed(2)}`);
  assert.equal(jetons.textes.secondaire.taille, 14);
});

test("l'encre posée sur chaque couleur d'espace, sur le citron et sur l'ambre reste lisible (4,5 au moins)", () => {
  for (const mode of MODES) {
    for (const id of Object.keys(jetons.espaces)) {
      const e = espace(id, mode);
      assert.ok(contraste(e.encre, e.accent) >= 4.5, `${id}, ${mode}`);
      assert.ok(contraste(e.accent, c("fond", mode)) >= 4.5, `${id} en texte sur le fond, ${mode}`);
      assert.ok(contraste(e.accent, c("creux", mode)) >= 4.5, `${id} en texte sur le creux, ${mode}`);
    }
    for (const nom of ["cyan", "citron", "ambre"]) assert.ok(contraste(c(`sur-${nom}`, mode), c(nom, mode)) >= 4.5, `sur-${nom}, ${mode}`);
    assert.ok(contraste(c("signe", mode), c("citron", mode)) >= 4.5, `signe, ${mode}`);
    for (const nom of ["cyan", "ambre", "ok", "attention", "erreur"]) for (const fond of ["fond", "creux"]) assert.ok(contraste(c(nom, mode), c(fond, mode)) >= 4.5, `${nom} en texte sur ${fond}, ${mode}`);
    assert.ok(contraste(c("ambre", mode), c("ambre-creux", mode)) >= 4.5, `ambre sur son voile, ${mode}`);
    for (const [nom, f] of Object.entries(jetons.familles)) assert.ok(contraste(f[mode], c("fond", mode)) >= 3, `${nom}, une forme : 3 au moins, ${mode}`);
    assert.ok(contraste(c("massif", mode), c("fond", mode)) >= 3, `les semaines passées sont une forme : 3 au moins, ${mode}`);
  }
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
