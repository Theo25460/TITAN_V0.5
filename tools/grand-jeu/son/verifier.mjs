/* Le grand jeu, le son : vérifie ce que l'on peut vérifier sans oreille, sur les fichiers MP3 tels qu'ils seront joués.
   node tools/grand-jeu/son/verifier.mjs [--images dossier]
   Niveau (norme ITU-R BS.1770, recoupé avec ffmpeg), crête vraie, écrêtage, couture des boucles, perte sur un petit haut-parleur, poids total.
   Ces chiffres ne disent pas si un son est beau : cela reste à l'écoute. */
import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { HZ, crete, ech, niveau, poser, telephone, vide } from "./synthese.mjs";
import { PALETTE } from "./recettes.mjs";
import { souder } from "./moteur.mjs";
import { SCENE } from "./scene.mjs";

const DOSSIER = join(dirname(fileURLToPath(import.meta.url)), "palette"), POIDS_MAX = 1e6;
/** Écart permis au niveau demandé, crête permise, et ce que le téléphone peut faire perdre. */
const ECART = 1, CRETE = -1.5, PERTE = 8;

export function lire(chemin) {
  const { stdout, status, stderr } = spawnSync("ffmpeg", ["-v", "error", "-i", chemin, "-f", "f32le", "-ar", String(HZ), "-ac", "1", "-"], { maxBuffer: 1 << 28 });
  if (status) throw new Error(String(stderr));
  return new Float32Array(stdout.buffer.slice(stdout.byteOffset, stdout.byteOffset + stdout.byteLength));
}
const ffmpegLufs = (chemin) => Number(/I:\s+(-?[\d.]+) LUFS/.exec(String(spawnSync("ffmpeg", ["-hide_banner", "-nostats", "-i", chemin, "-af", "ebur128", "-f", "null", "-"]).stderr).split("Summary:")[1])?.[1]);

/** La boucle est-elle sans couture ? Deux preuves.
    clic : la cassure à la couture, comparée aux 400 autres endroits du même son, tirés à pas réguliers. 1 : aussi brusque que le plus brusque
    d'entre eux. Au-dessus de 1,3, la couture s'entend.
    suite : la seconde qui suit « fin » est-elle la même que celle qui suit « debut » ? Écart entre les deux, en dB sous le son. Un raccord faux donne environ +3.
    Le son est d'abord soudé, comme le fait moteur.mjs. */
export function couture(x, debut, fin) {
  const un = x.subarray(ech(debut), ech(fin)), n = un.length, w = ech(0.02), a = (i) => un[((i % n) + n) % n];
  const casse = (c) => { let max = 0, fond = 0; for (let i = c - w; i < c + w; i++) { const v = Math.abs(a(i + 1) - 2 * a(i) + a(i - 1)); if (Math.abs(i - c) <= 3) max = Math.max(max, v); fond += v; } return max / (fond / (2 * w) + 1e-7); };
  const ici = casse(0), pas = Math.floor(n / 401), ailleurs = Array.from({ length: 400 }, (_, k) => casse((k + 1) * pas));
  let ecart = 0, force = 0;
  for (let i = 0; i < ech(0.9); i++) { const u = x[ech(debut) + i], v = x[ech(fin) + i]; ecart += (u - v) ** 2; force += u * u; }
  return { clic: ici / Math.max(...ailleurs), suite: 10 * Math.log10(ecart / force) };
}

/** La scène d'essai, mélangée comme le fait moteur.mjs, avant son garde-fou. */
export function melangerScene(sons) {
  const y = vide(SCENE.duree + 1), pistes = new Map(sons.map((s) => [s.id, { ...s, x: lire(join(DOSSIER, s.fichier)) }]));
  for (const [a, id, g] of SCENE.gestes) poser(y, pistes.get(id).x, a, g);
  for (const id of new Set(SCENE.fonds.map((f) => f[1]))) {
    const { x, debut, fin } = pistes.get(id), ordres = SCENE.fonds.filter((f) => f[1] === id), n = ech(fin) - ech(debut), depart = ordres[0][0];
    let g = 0;
    for (let i = ech(depart), k = -1, de = 0; i < y.length; i++) {
      const t = i / HZ;
      if (ordres[k + 1] && t >= ordres[k + 1][0]) { k++; de = g; }
      const [a, , vers, fondu] = ordres[k];
      g = de + (vers - de) * Math.min(1, (t - a) / fondu);
      y[i] += g * x[ech(debut) + ((i - ech(depart)) % n)];
    }
  }
  return y;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { sons } = JSON.parse(readFileSync(join(DOSSIER, "palette.json"), "utf8")), fautes = [], images = process.argv.includes("--images") && process.argv[process.argv.indexOf("--images") + 1];
  if (sons.map((s) => s.id).join() !== PALETTE.map((s) => s.id).join()) fautes.push("palette.json ne suit pas recettes.mjs");
  console.log("son          niveau  voulu  ffmpeg  crête  téléphone  couture (clic, suite)");
  for (const son of sons) {
    const { vise, sur } = PALETTE.find((p) => p.id === son.id), chemin = join(DOSSIER, son.fichier), x = lire(chemin), tourne = son.fin !== undefined;
    const utile = tourne ? x.subarray(ech(son.debut), ech(son.fin)) : x, l = niveau(utile), c = crete(x), perte = l[sur] - niveau(telephone(utile))[sur], ref = ffmpegLufs(chemin), moyen = niveau(x).moyen;
    const dit = (ok, quoi) => ok || fautes.push(`${son.id} : ${quoi}`);
    dit(Math.abs(l[sur] - vise) <= ECART, `niveau ${l[sur].toFixed(1)} au lieu de ${vise}`);
    dit(Math.abs(ref - moyen) <= 0.5 || son.duree < 3, `ma mesure (${moyen.toFixed(1)}) et celle de ffmpeg (${ref}) ne se recoupent pas`);
    dit(c <= CRETE, `crête à ${c.toFixed(1)} dB`);
    dit(!x.some((v, i) => i > 1 && Math.abs(v) > 0.98), "écrêtage");
    dit(perte <= PERTE, `perd ${perte.toFixed(1)} dB sur un téléphone`);
    dit(Math.abs(x.reduce((s, v) => s + v, 0) / x.length) < 0.002, "décalage continu");
    let c2 = "";
    if (tourne) {
      // Trois décodeurs possibles : retard du MP3 retiré, gardé en partie, gardé en entier.
      const cas = [0, 0.0165, 0.0345].map((d) => couture(souder(x.slice(), HZ, son.debut + d, son.fin + d), son.debut + d, son.fin + d)), clic = Math.max(...cas.map((k) => k.clic)), suite = Math.max(...cas.map((k) => k.suite));
      dit(clic < 1.3, `clic à la couture (${clic.toFixed(2)})`);
      dit(suite < -6, `la fin ne se raccorde pas au début (${suite.toFixed(1)} dB)`);
      c2 = `${clic.toFixed(2)}, ${suite.toFixed(1)} dB`;
    } else {
      dit(Math.abs(x.at(-1)) < 0.003 && Math.abs(x[0]) < 0.02, "début ou fin coupés net");
    }
    console.log(`${son.id.padEnd(11)} ${l[sur].toFixed(1).padStart(7)} ${String(vise).padStart(6)} ${String(ref).padStart(7)} ${c.toFixed(1).padStart(6)} ${(-perte).toFixed(1).padStart(10)}  ${c2}`);
    if (images) {
      mkdirSync(images, { recursive: true });
      spawnSync("ffmpeg", ["-v", "error", "-y", "-i", chemin, "-lavfi", "showspectrumpic=s=900x320:legend=1:scale=log:fscale=log:start=60:stop=14000:drange=90", join(images, `${son.id}.png`)]);
    }
  }
  const scene = melangerScene(sons), bornes = [0, 18, 26, 45.5, SCENE.duree], haut = crete(scene);
  console.log(`\nScène : crête ${haut.toFixed(1)} dB ; moment le plus fort du calme, de la cloche, de l'attaque, de l'apaisement : ${bornes.slice(1).map((b, i) => niveau(scene.subarray(ech(bornes[i]), ech(b))).fort.toFixed(1)).join(", ")} LUFS.`);
  if (haut > -1) fautes.push(`la scène monte à ${haut.toFixed(1)} dB`);
  const poids = readdirSync(DOSSIER).reduce((t, f) => t + statSync(join(DOSSIER, f)).size, 0);
  if (poids >= POIDS_MAX) fautes.push(`${poids} octets, plus de 1 Mo`);
  console.log(`\nPoids : ${(poids / 1000).toFixed(0)} ko sur 1 000.`);
  console.log(fautes.length ? `\n${fautes.length} défaut(s) :\n- ${fautes.join("\n- ")}` : "\nAucun défaut mesurable. L'écoute reste à faire par une personne.");
  process.exitCode = fautes.length ? 1 : 0;
}
