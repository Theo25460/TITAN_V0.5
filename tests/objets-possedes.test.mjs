// Un objet de la boutique garde l'aspect qu'il avait quand la personne l'a choisi, sur le site comme dans l'application. F39 avait changé deux
// cadres en passant (« Néon » et « Marée ») : ce tableau fige les couleurs. Le changer demande l'accord écrit du propriétaire, et se signale.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
const lire = (f) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
const css = lire("css/ascension-app.css"), natif = lire("mobile/src/core/cosmetics.ts"), image = lire("js/app/card.js");
/** Les seuls blancs ne comptent pas. */
const serre = (t) => t.replace(/\s+/g, " ").trim();
const regle = (selecteur) => { const k = css.indexOf(`${selecteur} {`); assert.ok(k >= 0, selecteur); return serre(css.slice(css.indexOf("{", k) + 1, css.indexOf("}", k))); };
const ligne = (source, cle) => { const l = source.split("\n").find((x) => x.trim().startsWith(`"${cle}": `)); assert.ok(l, cle); return serre(l).replace(/,$/, "").slice(cle.length + 4); };

const CADRES = {
  "frame-neon": [
    '--fr: 0 0 0 2px var(--bg), 0 0 0 3.5px #3dd9e8, 0 0 14px rgba(61, 217, 232, 0.45);',
    '{ rings: [{ color: "#3dd9e8", width: 3 }], glow: "rgba(61,217,232,0.45)" }',
  ],
  "frame-crimson": [
    '--fr: 0 0 0 2px var(--bg), 0 0 0 3.5px #d9734a, 0 0 14px rgba(217, 115, 74, 0.42);',
    '{ rings: [{ color: "#d9734a", width: 3 }], glow: "rgba(217,115,74,0.42)" }',
  ],
  "frame-tide": [
    '--fr: 0 0 0 2px #2f6fc4, 0 0 0 4px var(--bg), 0 0 0 5.5px #3dd9e8;',
    '{ rings: [{ color: "#3dd9e8", width: 2 }, { color: "#2f6fc4", width: 2 }] }',
  ],
  "frame-summit": [
    '--fr: 0 0 0 2px var(--bg), 0 0 0 4px #e8eef3, 0 0 0 6.5px #2a3440;',
    '{ rings: [{ color: "#2a3440", width: 3 }, { color: "#e8eef3", width: 2.5 }] }',
  ],
  "frame-sentinel": [
    '--fr: 0 0 0 2px var(--bg), 0 0 0 3.5px #8ea2b3;',
    '{ rings: [{ color: "#8ea2b3", width: 3 }] }',
  ],
  "frame-guardian": [
    '--fr: 0 0 0 2px var(--bg), 0 0 0 3.5px #57d39b, 0 0 0 6px rgba(87, 211, 155, 0.22);',
    '{ rings: [{ color: "rgba(87,211,155,0.22)", width: 3 }, { color: "#57d39b", width: 3 }] }',
  ],
  "frame-champion": [
    '--fr: 0 0 0 2px var(--bg), 0 0 0 3.5px #7c93ff, 0 0 16px rgba(124, 147, 255, 0.45);',
    '{ rings: [{ color: "#7c93ff", width: 3 }], glow: "rgba(124,147,255,0.45)" }',
  ],
  "frame-titan": [
    '--fr: 0 0 0 2px var(--bg), 0 0 0 4px #f4bb54, 0 0 18px rgba(244, 187, 84, 0.4);',
    '{ rings: [{ color: "#f4bb54", width: 3.5 }], glow: "rgba(244,187,84,0.4)" }',
  ],
  "frame-legend": [
    '--fr: 0 0 0 2px #f4bb54, 0 0 0 4px var(--bg), 0 0 0 6px #f4bb54, 0 0 22px rgba(244, 187, 84, 0.5);',
    '{ rings: [{ color: "#f4bb54", width: 2 }, { color: "#05070a", width: 2 }, { color: "#f4bb54", width: 2 }], glow: "rgba(244,187,84,0.5)" }',
  ],
  "frame-aegis": [
    '--fr: 0 0 0 2px var(--bg), 0 0 0 3px #c9a85a, 0 0 0 5px var(--bg), 0 0 0 6px #c9a85a;',
    '{ rings: [{ color: "#c9a85a", width: 1.5 }, { color: "#05070a", width: 2 }, { color: "#c9a85a", width: 1.5 }] }',
  ],
  "frame-frost": [
    '--fr: 0 0 0 2px var(--bg), 0 0 0 3.5px #cfe9ff, 0 0 18px rgba(207, 233, 255, 0.5);',
    '{ rings: [{ color: "#cfe9ff", width: 3 }], glow: "rgba(207,233,255,0.5)" }',
  ],
};
const CARTES = {
  "card-chalk": [
    '--c-bg: #e8ebe6; --c-tx: #1b2228; --c-ac: #2a6f7a; --c-line: #c9cfc8;',
    '{ bg: "#e8ebe6", tx: "#1b2228", ac: "#2a6f7a", line: "#c9cfc8" }',
    '{ bg: ["#eceee9", "#dfe3dd"], glow: "rgba(42,111,122,0.10)", tx: "#1b2228", tx2: "#4a5560", ac: "#2a6f7a", line: "rgba(27,34,40,0.18)", track: "rgba(27,34,40,0.10)" }',
  ],
  "card-ember": [
    '--c-bg: linear-gradient(135deg, #2a120a, #7a3418); --c-tx: #fff3e6; --c-ac: #f4bb54; --c-line: rgba(244, 187, 84, 0.45);',
    '{ bg: "#4a2010", tx: "#fff3e6", ac: "#f4bb54", line: "rgba(244,187,84,0.45)" }',
    '{ bg: ["#2a120a", "#7a3418"], glow: "rgba(244,187,84,0.18)", tx: "#fff3e6", tx2: "#f1cdb0", ac: "#f4bb54", line: "rgba(244,187,84,0.3)", track: "rgba(255,243,230,0.14)" }',
  ],
  "card-obsidian": [
    '--c-bg: linear-gradient(135deg, #07060b, #1d1530); --c-tx: #efeaff; --c-ac: #b693ff; --c-line: rgba(182, 147, 255, 0.45);',
    '{ bg: "#120f1e", tx: "#efeaff", ac: "#b693ff", line: "rgba(182,147,255,0.45)" }',
    '{ bg: ["#07060b", "#1d1530"], glow: "rgba(182,147,255,0.18)", tx: "#efeaff", tx2: "#bdb2dc", ac: "#b693ff", line: "rgba(182,147,255,0.3)", track: "rgba(239,234,255,0.12)" }',
  ],
};
const AMBIANCES = {
  "map-mist": [
    'filter: saturate(0.45) brightness(0.86) contrast(0.88);',
    'background: linear-gradient(180deg, rgba(205, 220, 230, 0.26), rgba(205, 220, 230, 0.06) 55%, transparent);',
    '{ color: "#cddce6", opacity: 0.22 }',
  ],
  "map-night": [
    'filter: saturate(0.6) brightness(0.46);',
    'background: linear-gradient(180deg, rgba(18, 36, 86, 0.45), rgba(5, 7, 10, 0.2));',
    '{ color: "#122456", opacity: 0.5 }',
  ],
  "map-aurora": [
    'filter: saturate(0.8) brightness(0.6);',
    'background: radial-gradient(70% 45% at 25% 0%, rgba(87, 211, 155, 0.32), transparent), radial-gradient(60% 40% at 85% 5%, rgba(182, 147, 255, 0.3), transparent);',
    '{ color: "#57d39b", opacity: 0.22 }',
  ],
};
test("chaque cadre garde ses anneaux et son halo, sur le site et dans l'application", () => {
  for (const [cle, [site, app]] of Object.entries(CADRES)) { assert.equal(regle(`[data-frame="${cle}"]`), site, cle); assert.equal(ligne(natif, cle), app, cle); }
});
test("chaque carte achetée garde ses couleurs : profil, application, image à partager", () => {
  for (const [cle, [site, app, partage]] of Object.entries(CARTES)) { assert.equal(regle(`[data-card="${cle}"]`), site, cle); assert.equal(ligne(natif, cle), app, cle); assert.equal(ligne(image, cle), partage, cle); }
});
test("chaque ambiance garde son filtre et son voile", () => {
  for (const [cle, [filtre, voile, app]] of Object.entries(AMBIANCES)) {
    assert.equal(regle(`.at-map[data-ambiance="${cle}"] img`), filtre, cle); assert.equal(regle(`.at-map[data-ambiance="${cle}"]::before`), voile, cle); assert.equal(ligne(natif, cle), app, cle);
  }
});
test("aucun objet n'est ajouté ni retiré sans passer par ce tableau", () => {
  const cles = (source, debut) => [...source.matchAll(new RegExp(`"(${debut}-[a-z]+)": \\{`, "g"))].map((m) => m[1]).filter((c) => !/-(standard|default)$/.test(c)).sort();
  assert.deepEqual(cles(natif, "frame"), Object.keys(CADRES).sort());
  assert.deepEqual(cles(natif, "card"), Object.keys(CARTES).sort());
  assert.deepEqual(cles(natif, "map"), Object.keys(AMBIANCES).sort());
});
test("les portraits peints sont les mêmes fichiers", () => {
  const dossier = new URL("../assets/renaissance/", import.meta.url), somme = createHash("sha256");
  const portraits = readdirSync(dossier).filter((f) => /^(ranger|scout|sentinel|navigator|artisan|keeper|guardian-[a-z]+)(-s)?\.webp$/.test(f)).sort();
  assert.equal(portraits.length, 20);
  for (const f of portraits) somme.update(f).update(readFileSync(new URL(f, dossier)));
  assert.equal(somme.digest("hex"), "b5dc0ffc914bf786283c5867d3562c0e26c0b78a6d22553d005ef7c12fabc3d2");
});
