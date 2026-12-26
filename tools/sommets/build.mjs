// TITAN · Les sommets des réussites (mission F7). Un vrai relief, calculé puis gravé : un terrain, l'eau qui le creuse, une lumière
// venue d'en haut à gauche, et ce qu'on en voit de face, en quatre tons. Aucune image : des tracés, les mêmes sur le site et dans l'application.
//   node tools/sommets/build.mjs           écrit les gravures dans js/core/sommets.js, entre les deux repères
//   node tools/sommets/build.mjs --check   échoue si elles ont changé
// Le terrain ne dépend que de sa graine : la même commande redonne les mêmes tracés.
import { readFileSync, writeFileSync } from "node:fs";
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";

const FICHIER = new URL("../../js/core/sommets.js", import.meta.url);
/** Six montagnes. aretes : [direction en degrés (0 = à droite, 90 = vers nous), pente] ; la première face éclairée est celle de gauche. */
export const MASSIFS = [
  { graine: 11, aretes: [[196, 0.92], [318, 1.15], [72, 1.02], [128, 1.5], [12, 1.05]], epaule: [-0.34, 0.62] },
  { graine: 23, aretes: [[184, 1.12], [352, 0.9], [104, 1.2], [58, 1.55], [240, 1.1]], epaule: [0.38, 0.56] },
  { graine: 37, aretes: [[204, 1.0], [340, 1.02], [84, 0.95], [146, 1.35], [30, 1.4]], epaule: [-0.42, 0.5] },
  { graine: 41, aretes: [[176, 0.86], [6, 1.2], [116, 1.25], [66, 1.05], [290, 1.0]], epaule: [-0.26, 0.7] },
  { graine: 59, aretes: [[190, 1.2], [346, 0.84], [92, 1.1], [40, 1.3], [150, 1.3]], epaule: [0.3, 0.66] },
  { graine: 67, aretes: [[200, 0.96], [334, 0.98], [76, 1.22], [120, 1.08], [20, 1.25]], epaule: [0.46, 0.48] },
];
const N = 300, LARGE = 1.25; // le terrain : N × N points, un peu plus large que profond
const L = 1000, H = 640;     // le dessin : largeur de la base, hauteur du sommet
const LUMIERE = [-0.62, 0.22, 0.75];

const hasard = (graine) => () => { graine = (graine + 0x6d2b79f5) | 0; let t = Math.imul(graine ^ (graine >>> 15), 1 | graine); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/** Un bruit doux sur une grille, entre 0 et 1. */
function bruit(graine) {
  const r = hasard(graine), T = 64, v = Float64Array.from({ length: T * T }, r), s = (t) => t * t * (3 - 2 * t);
  return (x, y) => {
    const i = Math.floor(x), j = Math.floor(y), a = s(x - i), b = s(y - j), at = (p, q) => v[((q % T) + T) % T * T + ((p % T) + T) % T];
    return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b;
  };
}

/** Le terrain : des arêtes qui partent du sommet, et entre elles des faces ; puis l'eau creuse les couloirs. */
export function terrain({ graine, aretes, epaule }) {
  const b = bruit(graine), r = hasard(graine * 7 + 1), z = new Float64Array(N * N);
  // Chaque arête serpente et se ramifie.
  const lignes = [];
  const tracer = (x, y, h, angle, pente, longueur, niveau) => {
    const pts = [[x, y, h]];
    let a = angle;
    for (let d = 0; d < longueur && h > 0; d += 0.05) {
      a += (r() - 0.5) * 0.42;
      x += Math.cos(a) * 0.05; y += Math.sin(a) * 0.05;
      h -= 0.05 * pente * (0.42 + 0.7 * r());
      pts.push([x, y, h]);
      if (niveau < 2 && d > 0.08 && r() < 0.3) tracer(x, y, h, a + (r() < 0.5 ? -1 : 1) * (0.6 + 0.5 * r()), pente * 1.35, longueur * 0.5, niveau + 1);
    }
    lignes.push(pts);
  };
  for (const [deg, pente] of aretes) tracer(0, 0, 1, (deg * Math.PI) / 180, pente, 1.5, 0);
  tracer(epaule[0], -0.06, epaule[1], epaule[0] < 0 ? 2.5 : 0.6, 0.95, 0.9, 1);
  const segs = lignes.flatMap((p) => p.slice(1).map((q, k) => [...p[k], ...q]));
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x0 = ((i / (N - 1)) * 2 - 1) * LARGE, y0 = (j / (N - 1)) * 2 - 1;
    const x = x0 + (b(x0 * 5 + 9, y0 * 5 + 9) - 0.5) * 0.12, y = y0 + (b(x0 * 5 + 31, y0 * 5 + 3) - 0.5) * 0.12;
    let h = -1;
    for (const [ax, ay, ah, bx, by, bh] of segs) {
      const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
      const d = Math.hypot(x - ax - dx * t, y - ay - dy * t);
      const v = ah + (bh - ah) * t - d * 1.75;
      if (v > h) h = v;
    }
    let f = 0; for (let o = 0, a = 0.5, p = 6; o < 5; o++, a *= 0.5, p *= 2.03) f += a * (1 - Math.abs(2 * b(x * p + 40, y * p + 40) - 1));
    // La pointe reste nette : la roche fine s'efface en l'approchant.
    const pres = Math.hypot(x0, y0);
    // Vers les bords il descend jusqu'à la plaine : aucune arête n'est coupée net.
    const bord = Math.max(0, Math.abs(x0) - 0.7) ** 2 * 1.2 + Math.max(0, y0) ** 2 * 0.75;
    z[j * N + i] = h + (f - 0.6) * 0.13 * Math.min(1, pres * 5) + Math.max(0, 0.09 - pres * 0.9) - bord;
  }
  eroder(z, r);
  return z;
}
/** Des gouttes descendent, arrachent la roche dans la pente et la posent au plat. */
function eroder(z, r) {
  const at = (x, y) => { const i = x | 0, j = y | 0, u = x - i, v = y - j, k = j * N + i, a = z[k], b = z[k + 1], c = z[k + N], d = z[k + N + 1]; return [(b - a) * (1 - v) + (d - c) * v, (c - a) * (1 - u) + (d - b) * u, a * (1 - u) * (1 - v) + b * u * (1 - v) + c * (1 - u) * v + d * u * v]; };
  const poser = (x, y, q) => { const i = x | 0, j = y | 0, u = x - i, v = y - j, k = j * N + i; z[k] += q * (1 - u) * (1 - v); z[k + 1] += q * u * (1 - v); z[k + N] += q * (1 - u) * v; z[k + N + 1] += q * u * v; };
  for (let g = 0; g < 70000; g++) {
    let x = 1 + r() * (N - 3), y = 1 + r() * (N - 3), dx = 0, dy = 0, vit = 1, eau = 1, sed = 0;
    for (let n = 0; n < 60; n++) {
      const [gx, gy, h] = at(x, y);
      dx = dx * 0.3 - gx * 0.7; dy = dy * 0.3 - gy * 0.7;
      const l = Math.hypot(dx, dy);
      if (l < 1e-9) break;
      dx /= l; dy /= l;
      const nx = x + dx, ny = y + dy;
      if (nx < 1 || ny < 1 || nx > N - 3 || ny > N - 3) break;
      const dh = at(nx, ny)[2] - h, porte = Math.max(-dh, 0.0004) * vit * eau * 5;
      if (sed > porte || dh > 0) { const q = dh > 0 ? Math.min(dh, sed) : (sed - porte) * 0.3; sed -= q; poser(x, y, q); }
      else { const q = Math.min((porte - sed) * 0.28, -dh); sed += q; poser(x, y, -q); }
      vit = Math.sqrt(Math.max(0, vit * vit - dh * 6)); eau *= 0.97; x = nx; y = ny;
    }
  }
}

const GX = 420, GY = 270; // la trame où l'on regarde le terrain de face
/** De face, un peu d'en haut : pour chaque point du dessin, la lumière qu'il reçoit ; NaN hors de la montagne. */
export function regarder(z) {
  const lum = new Float64Array(GX * GY).fill(NaN), pic = Math.max(...z);
  const brut = (i, j) => Math.max(0, z[j * N + i]) / pic;
  const doux = new Float64Array(N * N);
  for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) doux[j * N + i] = (4 * brut(i, j) + 2 * (brut(i - 1, j) + brut(i + 1, j) + brut(i, j - 1) + brut(i, j + 1)) + brut(i - 1, j - 1) + brut(i + 1, j - 1) + brut(i - 1, j + 1) + brut(i + 1, j + 1)) / 16;
  const haut = (x, y) => { const i = Math.min(N - 2, x | 0), j = Math.min(N - 2, y | 0), u = x - i, v = y - j, k = j * N + i; return (doux[k] * (1 - u) + doux[k + 1] * u) * (1 - v) + (doux[k + N] * (1 - u) + doux[k + N + 1] * u) * v; };
  const n0 = Math.hypot(...LUMIERE), [lx, ly, lz] = LUMIERE.map((v) => v / n0), e = 1.5, pas = (2 * e * 2) / (N - 1);
  for (let c = 0; c < GX; c++) {
    const i = 2 + (c / (GX - 1)) * (N - 5);
    let plafond = GY; // la première ligne déjà cachée par ce qui est devant
    for (let j = N - 3; j > 2 && plafond > 0; j -= 0.2) {
      const h = haut(i, j), y = Math.ceil((1 - h * 0.92 - (1 - j / N) * 0.06 * Math.min(1, h * 6)) * (GY - 1));
      if (h <= 0.004 || y >= plafond) continue;
      const nx = -(haut(i + e, j) - haut(i - e, j)) / pas, ny = -(haut(i, j + e) - haut(i, j - e)) / pas;
      const l = (nx * lx + ny * ly + lz) / Math.hypot(nx, ny, 1);
      for (let p = Math.max(0, y); p < plafond; p++) lum[p * GX + c] = l;
      plafond = y;
    }
  }
  return lum;
}
/** Une moyenne des voisins : la gravure garde les grandes faces et perd le grain. */
function lisser(v, fois) {
  let a = v;
  for (let f = 0; f < fois; f++) {
    const b = new Float64Array(a.length).fill(NaN);
    for (let y = 0; y < GY; y++) for (let x = 0; x < GX; x++) {
      if (Number.isNaN(a[y * GX + x])) continue;
      let s = 0, n = 0;
      for (let q = -1; q < 2; q++) for (let p = -1; p < 2; p++) { const w = a[(y + q) * GX + x + p]; if (x + p >= 0 && x + p < GX && y + q >= 0 && y + q < GY && !Number.isNaN(w)) { s += w; n++; } }
      b[y * GX + x] = s / n;
    }
    a = b;
  }
  return a;
}
/** Le contour des points où dedans(x, y) est positif (marches de carrés), en boucles fermées. */
function contours(champ) {
  const W = GX + 2, HH = GY + 2, val = (x, y) => (x < 1 || y < 1 || x > GX || y > GY ? -1 : champ((y - 1) * GX + x - 1));
  const suite = new Map(), cle = (p) => `${p[0].toFixed(3)},${p[1].toFixed(3)}`;
  const mi = (x1, y1, a, x2, y2, b) => { const t = a / (a - b); return [x1 + (x2 - x1) * t, y1 + (y2 - y1) * t]; };
  for (let y = 0; y < HH - 1; y++) for (let x = 0; x < W - 1; x++) {
    const a = val(x, y), b = val(x + 1, y), c = val(x + 1, y + 1), d = val(x, y + 1), k = (a > 0) | ((b > 0) << 1) | ((c > 0) << 2) | ((d > 0) << 3);
    if (!k || k === 15) continue;
    const n = () => mi(x, y, a, x + 1, y, b), e = () => mi(x + 1, y, b, x + 1, y + 1, c), s = () => mi(x, y + 1, d, x + 1, y + 1, c), o = () => mi(x, y, a, x, y + 1, d);
    const T = { 1: [[o, n]], 2: [[n, e]], 3: [[o, e]], 4: [[e, s]], 5: [[o, n], [e, s]], 6: [[n, s]], 7: [[o, s]], 8: [[s, o]], 9: [[s, n]], 10: [[n, e], [s, o]], 11: [[s, e]], 12: [[e, o]], 13: [[e, n]], 14: [[n, o]] }[k];
    for (const [de, vers] of T) suite.set(cle(de()), [de(), vers()]);
  }
  const boucles = [];
  while (suite.size) {
    const [depart] = suite.keys(); let k = depart; const pts = [];
    while (suite.has(k)) { const [p, q] = suite.get(k); suite.delete(k); pts.push(p); k = cle(q); }
    boucles.push(pts);
  }
  return boucles;
}
const aire = (p) => Math.abs(p.reduce((s, [x, y], i) => { const [u, v] = p[(i + 1) % p.length]; return s + x * v - u * y; }, 0)) / 2;
/** Moins de points, la même forme (Douglas et Peucker). */
function alleger(p, e) {
  if (p.length < 4) return p;
  const garde = new Uint8Array(p.length); garde[0] = garde[p.length - 1] = 1;
  const pile = [[0, p.length - 1]];
  while (pile.length) {
    const [a, b] = pile.pop(); let max = 0, k = -1;
    const [ax, ay] = p[a], dx = p[b][0] - ax, dy = p[b][1] - ay, l = Math.hypot(dx, dy) || 1;
    for (let i = a + 1; i < b; i++) { const d = l === 1 && !dx && !dy ? Math.hypot(p[i][0] - ax, p[i][1] - ay) : Math.abs((p[i][0] - ax) * dy - (p[i][1] - ay) * dx) / l; if (d > max) { max = d; k = i; } }
    if (max > e) { garde[k] = 1; pile.push([a, k], [k, b]); }
  }
  return p.filter((_, i) => garde[i]);
}
const chemin = (boucles, mini, e) => boucles.filter((p) => aire(p) > mini).sort((a, b) => aire(b) - aire(a)).map((p) => alleger([...p, p[0]], e).slice(0, -1).map(([x, y]) => [Math.round(((x - 1) / (GX - 1)) * L), Math.round(((y - 1) / (GY - 1)) * H)]))
  .filter((p) => p.length > 2).map((p) => { let [x, y] = p[0], d = `M${x},${y}l`; const pas = []; for (const [u, v] of p.slice(1)) { pas.push(`${u - x},${v - y}`); x = u; y = v; } return d + pas.join(",").replace(/,-/g, "-") + "z"; }).join("");

export function graver(massif) {
  const lum = regarder(terrain(massif)), l1 = lisser(lum, 4), dedans = Float64Array.from(lum, (v) => (Number.isNaN(v) ? -1 : 1));
  // Le bord : la moyenne de « dedans » et « dehors », pour une crête sans marches d'escalier. Sous la base, le dessin continue.
  let bord = dedans;
  for (let f = 0; f < 2; f++) bord = Float64Array.from(bord, (_, k) => { const x = k % GX, y = (k / GX) | 0; let s = 0; for (let q = -1; q < 2; q++) for (let p = -1; p < 2; p++) s += y + q >= GY ? bord[k] : x + p < 0 || x + p >= GX || y + q < 0 ? -1 : bord[k + q * GX + p]; return s / 9; });
  const s = Float64Array.from(l1).filter((v) => !Number.isNaN(v)).sort(), q = (p) => s[Math.floor(p * (s.length - 1))];
  const teinte = (seuil) => contours((k) => { const v = Number.isNaN(l1[k]) ? -1 : (seuil - l1[k]) * 12; return Math.max(-1, Math.min(v, 1, bord[k] * 2)) || -1e-6; });
  const plein = contours((k) => bord[k] || -1e-6).sort((a, b) => aire(b) - aire(a)).slice(0, 1);
  // Le flanc éclairé n'est pas lisse : ses ravines sont les creux plus sombres que la roche autour d'eux. Les plus profondes sont à l'ombre.
  const fin = lisser(lum, 3), autour = lisser(lum, 26), creux = Float64Array.from(fin, (v, k) => (Number.isNaN(v) ? NaN : autour[k] - v));
  const c = Float64Array.from(creux).filter((v, k) => l1[k] > q(0.48)).sort(), seuil = (p) => c[Math.floor(p * (c.length - 1))];
  const ravines = (p) => contours((k) => Math.max(-1, Math.min(Number.isNaN(creux[k]) ? -1 : (creux[k] - seuil(p)) * 12, 1, (l1[k] - q(0.46)) * 12, bord[k] * 2)) || -1e-6);
  return [chemin(plein, 10, 0.4), chemin(ravines(0.72), 45, 0.55), chemin([...teinte(q(0.48)), ...ravines(0.93)], 45, 0.5), chemin(teinte(q(0.22)), 60, 0.5)];
}

if (!isMainThread && workerData?.massif) parentPort.postMessage(graver(workerData.massif));
else if (isMainThread && process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  const DEBUT = "/* gravures : début */", FIN = "/* gravures : fin */", source = readFileSync(FICHIER, "utf8");
  const [avant, apres] = [source.indexOf(DEBUT), source.indexOf(FIN)];
  if (avant < 0 || apres < 0) throw new Error("js/core/sommets.js : repères absents");
  const gravures = await Promise.all(MASSIFS.map((massif) => new Promise((ok, non) => { const w = new Worker(new URL(import.meta.url), { workerData: { massif } }); w.once("message", ok); w.once("error", non); })));
  const neuf = `${source.slice(0, avant + DEBUT.length)}\n${gravures.map((g) => `    ${JSON.stringify(g)},`).join("\n")}\n    ${source.slice(apres)}`;
  if (process.argv.includes("--check")) { if (neuf !== source) { console.error("js/core/sommets.js : gravures à refaire (node tools/sommets/build.mjs)"); process.exit(1); } }
  else { writeFileSync(FICHIER, neuf); console.log(`${MASSIFS.length} sommets, ${neuf.length} caractères`); }
}
