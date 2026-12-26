// F5 : le portrait calculé. Une montagne par personne, tirée de son identifiant et de rien d'autre.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { test } from "node:test";

const Cime = createRequire(import.meta.url)("../js/core/cime.js");
const empreinte = (s) => createHash("sha256").update(s).digest("hex");
/** Un identifiant de compte, tel que le serveur les donne. */
const uuid = (n) => { const h = empreinte(`personne ${n}`); return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`; };
const MILLE = Array.from({ length: 1000 }, (_, n) => uuid(n));
const rgb = (c) => [1, 3, 5].map((k) => parseInt(c.slice(k, k + 2), 16));
const clarte = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
const contraste = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

/** Les points d'un tracé « M x y l dx dy … z », la seule écriture que cime.js emploie. */
function polygones(d) {
  return [...d.matchAll(/M(-?\d+) (-?\d+)l([^z]*)z/g)].map(([, x, y, suite]) => {
    const n = suite.match(/-?\d+/g).map(Number), p = [[Number(x), Number(y)]];
    for (let k = 0; k < n.length; k += 2) p.push([p.at(-1)[0] + n[k], p.at(-1)[1] + n[k + 1]]);
    return p;
  });
}
/** Le dessin vu à `cote` pixels : remplissage par balayage, quatre lignes et quatre colonnes par pixel. */
function apercu(id, cote) {
  const c = Cime.dessin(id), n = cote * 4, pas = Cime.COTE / n, [haut, bas] = c.ciel.map(rgb), image = new Float64Array(n * n * 3);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) for (let k = 0; k < 3; k++) image[(y * n + x) * 3 + k] = haut[k] + (bas[k] - haut[k]) * Math.min(1, (y + 0.5) / n / 0.72);
  for (const f of c.formes) {
    const couleur = rgb(f.couleur), formes = polygones(f.d);
    for (let y = 0; y < n; y++) {
      const py = (y + 0.5) * pas, passages = [];
      for (const p of formes) for (let i = 0; i < p.length; i++) {
        const a = p[i], b = p[(i + 1) % p.length];
        if ((a[1] <= py) !== (b[1] <= py)) passages.push([a[0] + ((py - a[1]) / (b[1] - a[1])) * (b[0] - a[0]), a[1] <= py ? 1 : -1]);
      }
      passages.sort((a, b) => a[0] - b[0]);
      for (let i = 0, tours = 0; i < passages.length - 1; i++) {
        tours += passages[i][1];
        if (tours) for (let x = Math.max(0, Math.ceil(passages[i][0] / pas - 0.5)); x < n && (x + 0.5) * pas <= passages[i + 1][0]; x++) for (let k = 0; k < 3; k++) image[(y * n + x) * 3 + k] = couleur[k];
      }
    }
  }
  const petit = new Float64Array(cote * cote * 3);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) for (let k = 0; k < 3; k++) petit[((y >> 2) * cote + (x >> 2)) * 3 + k] += image[(y * n + x) * 3 + k] / 16;
  return petit;
}
const vues24 = new Map();
/** Le portrait à 24 pixels, dessiné une fois pour les deux essais qui le regardent. */
const a24 = (id) => { if (!vues24.has(id)) vues24.set(id, apercu(id, 24)); return vues24.get(id); };
/** Les pixels d'un portrait rond. */
const rond = (cote) => Array.from({ length: cote * cote }, (_, k) => k).filter((k) => Math.hypot((k % cote) + 0.5 - cote / 2, Math.floor(k / cote) + 0.5 - cote / 2) < cote / 2);

test("la même personne garde la même montagne, d'une version à l'autre et d'un appareil à l'autre", () => {
  // Ces empreintes ne changent pas sans raison : les changer, c'est changer le visage de tout le monde.
  assert.deepEqual(Object.fromEntries(Object.keys(EMPREINTES).map((id) => [id, empreinte(JSON.stringify(Cime.dessin(id))).slice(0, 16)])), EMPREINTES);
  assert.equal(Cime.svg(MILLE[0].toUpperCase()), Cime.svg(` ${MILLE[0]} `), "la casse et les espaces ne changent pas une personne");
  assert.equal(Cime.svg(null), Cime.svg(""), "sans compte : la montagne de TITAN");
  assert.notEqual(Cime.svg(null), Cime.svg(MILLE[0]));
});

test("aucun moteur ne peut donner un autre dessin : ni sinus, ni puissance, ni tirage au sort, ni date", async () => {
  const { readFile } = await import("node:fs/promises");
  const code = (await readFile(new URL("../js/core/cime.js", import.meta.url), "utf8")).replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
  const permis = new Set(["abs", "ceil", "floor", "imul", "max", "min", "round", "sqrt"]);
  assert.deepEqual([...new Set([...code.matchAll(/Math\.(\w+)/g)].map((m) => m[1]))].filter((f) => !permis.has(f)), []);
  assert.doesNotMatch(code, /\*\*|Date|fetch|localStorage|document\b/);
});

test("mille personnes : des tracés propres, légers, une cime dans le cadre, et rien de l'identifiant", () => {
  let poids = 0;
  for (const id of MILLE) {
    const { formes, ciel } = Cime.dessin(id), adresse = Cime.image(id);
    assert.equal(ciel.length, 2);
    assert.ok(formes.length >= 7, `${id} : ${formes.length} formes`);
    for (const f of formes) { assert.match(f.couleur, /^#[0-9a-f]{6}$/); assert.match(f.d, /^(M-?\d+ -?\d+l[-\d ]+z)+$/, id); }
    const sommet = 1 - Math.min(...polygones(formes[1].d).flat(2).filter((_, k) => k % 2)) / Cime.COTE;
    assert.ok(sommet > 0.5 && sommet <= 1, `${id} : sommet à ${sommet}`);
    assert.match(adresse, /^data:image\/svg\+xml,[^"<>#\s]+( [^"<>#\s]+)*$/, "l'adresse tient dans un attribut");
    assert.ok(!adresse.includes(id) && !adresse.includes(id.slice(0, 8)), "l'identifiant ne se lit pas dans l'image");
    poids += adresse.length;
  }
  assert.ok(poids / MILLE.length < 4500, `${Math.round(poids / MILLE.length)} caractères en moyenne`);
});

test("à 24 pixels, chaque montagne se lit : de l'ombre, de la lumière, et une crête qui se détache du ciel", () => {
  const cote = 24, dedans = rond(cote), faibles = [];
  for (const id of MILLE) {
    const v = a24(id), l = dedans.map((k) => clarte([v[k * 3], v[k * 3 + 1], v[k * 3 + 2]])).sort((a, b) => a - b);
    const ecart = contraste(l[Math.floor(l.length * 0.08)], l[Math.floor(l.length * 0.92)]);
    if (ecart < 3) faibles.push(`${id} ${ecart.toFixed(2)}`);
  }
  assert.deepEqual(faibles, [], "portraits trop plats");
});

/** Le côté du plus grand carré d'une seule encre dans la montagne vue en rond, en part du portrait. */
function carreUni(id) {
  const n = 64, pas = Cime.COTE / n, encre = new Int8Array(n * n).fill(-1), carre = new Uint8Array(n * n), { formes } = Cime.dessin(id);
  formes.forEach((f, q) => {
    const p = polygones(f.d);
    for (let y = 0; y < n; y++) {
      const py = (y + 0.5) * pas, passages = p.flatMap((t) => t.flatMap((a, i) => { const b = t[(i + 1) % t.length]; return (a[1] <= py) !== (b[1] <= py) ? [[a[0] + ((py - a[1]) / (b[1] - a[1])) * (b[0] - a[0]), a[1] <= py ? 1 : -1]] : []; })).sort((a, b) => a[0] - b[0]);
      for (let i = 0, tours = 0; i < passages.length - 1; i++) { tours += passages[i][1]; if (tours) for (let x = Math.max(0, Math.ceil(passages[i][0] / pas - 0.5)); x < n && (x + 0.5) * pas <= passages[i + 1][0]; x++) encre[y * n + x] = q; }
    }
  });
  let plus = 0;
  for (let k = n + 1; k < n * n; k++) {
    const x = k % n, e = encre[k];
    if (!x || e < 1 || e > 6 || Math.hypot(x + 0.5 - n / 2, Math.floor(k / n) + 0.5 - n / 2) >= n / 2) continue; // la montagne seule : ni le ciel, ni la chaîne du fond, ni le premier plan
    carre[k] = encre[k - 1] === e && encre[k - n] === e && encre[k - n - 1] === e ? 1 + Math.min(carre[k - 1], carre[k - n], carre[k - n - 1]) : 1;
    plus = Math.max(plus, carre[k]);
  }
  return plus / n;
}
test("aucune montagne n'a de grande face vide : le plus grand carré d'une seule encre reste petit", () => {
  const planche = Array.from({ length: 100 }, (_, k) => `planche-${k + 1}`), cotes = [...MILLE, ...planche].map((id) => [id, carreUni(id)]);
  assert.deepEqual(cotes.filter(([, c]) => c > 0.28).map(([id, c]) => `${id} ${c.toFixed(2)}`), []);
  assert.ok(cotes.filter(([, c]) => c > 0.22).length <= 20, "au plus deux sur cent au-dessus du cinquième du portrait");
  // Les deux que la relecture de la planche avait trouvées vides (0,28 et 0,42 avant).
  for (const id of ["planche-6", "planche-100"]) assert.ok(carreUni(id) < 0.2, id);
});

test("à 24 pixels, deux personnes sur mille n'ont presque jamais le même visage", () => {
  const cote = 24, dedans = rond(cote).filter((k) => Math.floor(k / cote) < cote - 3), vues = MILLE.map((id) => { const v = a24(id); return Int16Array.from(dedans.flatMap((k) => [v[k * 3], v[k * 3 + 1], v[k * 3 + 2]])); });
  let sosies = 0, plusProche = 1e9;
  for (let a = 0; a < vues.length; a++) for (let b = a + 1; b < vues.length; b++) {
    const p = vues[a], q = vues[b], limite = 14 * p.length;
    let e = 0;
    for (let k = 0; k < p.length && e < limite; k++) e += p[k] > q[k] ? p[k] - q[k] : q[k] - p[k];
    if (e < limite) { sosies++; plusProche = Math.min(plusProche, e / p.length); }
  }
  if (process.env.CIME_DIRE) console.log(`paires proches : ${sosies}, la plus proche à ${plusProche.toFixed(1)}`);
  assert.equal(new Set(MILLE.map((id) => Cime.svg(id))).size, 1000);
  assert.ok(plusProche > 8, `les deux plus proches : ${plusProche.toFixed(1)} sur 255`);
  assert.ok(sosies <= 50, `${sosies} paires proches sur 499 500`);
});

test("un portrait peint choisi reste ; « scout », que le serveur donne à qui n'a rien choisi, veut dire sa montagne", () => {
  for (const nom of ["ranger", "keeper", "artisan", "navigator", "sentinel"]) assert.equal(Cime.adresse(nom, MILLE[0]), `/assets/renaissance/${nom}-s.webp`);
  for (const rien of ["scout", null, undefined, "", "inconnu", "../x"]) assert.equal(Cime.adresse(rien, MILLE[0]), Cime.image(MILLE[0]));
});

const EMPREINTES = {
  "11111111-1111-4111-8111-111111111111": "461d67cb7ffcb229",
  "2f6c1d1e-8a50-4b8e-9d0c-3f1f0a7be201": "c7d5f13f37d57bff",
  "9b0f3a77-52d4-4f7c-8f0e-6d2f1c9a4e35": "7ff2e98b6efd6b22",
  "u1": "aa3a1aeffd181df4",
  "": "fa77987702893742",
};
