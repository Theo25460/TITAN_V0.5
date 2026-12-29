/* Chapitre 1, le son : vérifie sur les MP3 terminés ce que l'on peut vérifier sans oreille.
   node tools/grand-jeu/chapitre-1/atelier/sons/verifier.mjs [--images dossier] [identifiant…]
   Niveau, crête vraie, couture des boucles, perte sur un petit haut-parleur, poids. Ces chiffres ne disent pas si un son est beau. */
import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { HZ, crete, ech, niveau, telephone } from "./synthese.mjs";
import { RECETTES } from "./recettes.mjs";
import { DOSSIER } from "./fabriquer.mjs";

const POIDS_MAX = 900000, ECART = 1, CRETE = -1.5, PERTE = 8;
function lire(chemin) {
  const { stdout, status, stderr } = spawnSync("ffmpeg", ["-v", "error", "-i", chemin, "-f", "f32le", "-ar", String(HZ), "-ac", "1", "-"], { maxBuffer: 1 << 28 });
  if (status) throw new Error(String(stderr));
  return new Float32Array(stdout.buffer.slice(stdout.byteOffset, stdout.byteOffset + stdout.byteLength));
}
/** Comme le lecteur du site : fond la fin de la boucle dans ce qui précède son début. */
function souder(x, debut, fin, duree = 0.06) {
  const n = Math.round(duree * HZ), a = ech(debut), b = ech(fin);
  for (let i = 1; i <= n; i++) { const g = 0.5 + 0.5 * Math.cos((Math.PI * i) / n); x[b - i] = x[b - i] * (1 - g) + x[a - i] * g; }
  return x;
}
/** clic : la cassure à la couture, comparée à 400 autres endroits du son (au-dessus de 1,3 elle s'entend). suite : ce qui suit « fin » est-il ce qui suit
    « debut » ? Écart en dB sous le son ; un raccord faux donne environ +3. */
function couture(x, debut, fin) {
  const un = x.subarray(ech(debut), ech(fin)), n = un.length, w = ech(0.02), a = (i) => un[((i % n) + n) % n];
  const casse = (c) => { let max = 0, fond = 0; for (let i = c - w; i < c + w; i++) { const v = Math.abs(a(i + 1) - 2 * a(i) + a(i - 1)); if (Math.abs(i - c) <= 3) max = Math.max(max, v); fond += v; } return max / (fond / (2 * w) + 1e-7); };
  const ici = casse(0), pas = Math.floor(n / 401), ailleurs = Array.from({ length: 400 }, (_, k) => casse((k + 1) * pas));
  let ecart = 0, energie = 0;
  for (let i = 0; i < ech(0.6); i++) { const u = x[ech(debut) + i], v = x[ech(fin) + i]; ecart += (u - v) ** 2; energie += u * u; }
  return { clic: ici / Math.max(...ailleurs), suite: 10 * Math.log10(ecart / energie) };
}
/** Où est l'énergie : part de chaque bande, en dB sous le tout. */
function bandes(x) {
  const n = 4096, e = new Float64Array(6), bords = [80, 250, 700, 2000, 5000];
  for (let d = 0; d + n <= x.length || d === 0; d += n) {
    const re = new Float64Array(n), im = new Float64Array(n); for (let i = 0; i < n; i++) re[i] = (x[d + i] || 0) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n));
    for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) [re[i], re[j]] = [re[j], re[i]]; }
    for (let l = 2; l <= n; l <<= 1) for (let q = 0; q < n; q += l) for (let k = 0; k < l / 2; k++) { const w = (-2 * Math.PI * k) / l, c = Math.cos(w), s = Math.sin(w), a = q + k, b = a + l / 2, X = re[b] * c - im[b] * s, Y = re[b] * s + im[b] * c; re[b] = re[a] - X; im[b] = im[a] - Y; re[a] += X; im[a] += Y; }
    for (let k = 1; k < n / 2; k++) { const f = (k * HZ) / n; let b = 0; while (b < 5 && f > bords[b]) b++; e[b] += re[k] ** 2 + im[k] ** 2; }
  }
  const t = e.reduce((a, b) => a + b, 0);
  return [...e].map((v) => (10 * Math.log10(v / t + 1e-9)).toFixed(0).padStart(4)).join("");
}

const sons = JSON.parse(readFileSync(join(DOSSIER, "sons.json"), "utf8")), fautes = [], arg = process.argv.slice(2), k = arg.indexOf("--images"), images = k >= 0 ? arg.splice(k, 2)[1] : "";
console.log("son             durée  niveau  voulu  crête  téléphone   <80 250 700  2k  5k  +5k  couture");
for (const [id, son] of Object.entries(sons)) {
  if (arg.length && !arg.includes(id)) continue;
  const recette = RECETTES.find((r) => r.id === id), chemin = join(DOSSIER, son.fichier), x = lire(chemin), sur = recette ? recette.sur : son.boucle ? "moyen" : "fort";
  const utile = son.boucle ? x.subarray(ech(son.debut), ech(son.fin)) : x, l = niveau(utile)[sur], c = crete(x), perte = l - niveau(telephone(utile))[sur], dit = (ok, quoi) => ok || fautes.push(`${id} : ${quoi}`);
  if (recette) dit(Math.abs(l - recette.vise) <= ECART, `niveau ${l.toFixed(1)} au lieu de ${recette.vise}`);
  dit(c <= CRETE, `crête à ${c.toFixed(1)} dB`); dit(perte <= PERTE, `perd ${perte.toFixed(1)} dB sur un téléphone`);
  dit(Math.abs(x.length / HZ - son.duree) < 0.08, `durée ${(x.length / HZ).toFixed(2)} au lieu de ${son.duree}`);
  let raccord = "";
  if (son.boucle) {
    const cas = [0, 0.0165, 0.0345].map((d) => couture(souder(x.slice(), son.debut + d, son.fin + d), son.debut + d, son.fin + d)), clic = Math.max(...cas.map((q) => q.clic)), suite = Math.max(...cas.map((q) => q.suite));
    dit(clic < 1.3, `clic à la couture (${clic.toFixed(2)})`); dit(suite < -6, `la fin ne se raccorde pas au début (${suite.toFixed(1)} dB)`);
    raccord = `${clic.toFixed(2)}, ${suite.toFixed(1)} dB`;
  } else dit(Math.abs(x.at(-1)) < 0.003 && Math.abs(x[0]) < 0.02, "début ou fin coupés net");
  console.log(`${id.padEnd(15)} ${son.duree.toFixed(2).padStart(5)} ${l.toFixed(1).padStart(7)} ${String(recette?.vise ?? "").padStart(6)} ${c.toFixed(1).padStart(6)} ${(-perte).toFixed(1).padStart(9)}   ${bandes(utile)}  ${raccord}`);
  if (images) { mkdirSync(images, { recursive: true }); spawnSync("ffmpeg", ["-v", "error", "-y", "-i", chemin, "-lavfi", "showspectrumpic=s=900x320:legend=1:scale=log:fscale=log:start=40:stop=14000:drange=80", join(images, `${id}.png`)]); }
}
const poids = RECETTES.reduce((t, r) => t + statSync(join(DOSSIER, `${r.id}.mp3`)).size, 0), tout = Object.values(sons).reduce((t, s) => t + statSync(join(DOSSIER, s.fichier)).size, 0);
if (poids > POIDS_MAX) fautes.push(`${poids} octets de nouveaux sons, plus de 900 ko`);
console.log(`\nNouveaux : ${(poids / 1000).toFixed(0)} ko sur 900. Avec les huit repris : ${(tout / 1000).toFixed(0)} ko.`);
console.log(fautes.length ? `${fautes.length} défaut(s) :\n- ${fautes.join("\n- ")}` : "Aucun défaut mesurable. L'écoute reste à faire par une personne.");
process.exitCode = fautes.length ? 1 : 0;
