/* Le grand jeu, le son : fabrique la palette. node tools/grand-jeu/son/fabriquer.mjs [identifiant…]
   Demande ffmpeg (libmp3lame). Écrit palette/<id>.mp3 et palette/palette.json.
   Une boucle est écrite avec un peu de sa fin devant et un peu de son début derrière : on la fait tourner entre « debut » et « fin », et le retard ajouté par
   le MP3, qui change d'un appareil à l'autre, ne fait plus de clic. */
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { availableParallelism } from "node:os";
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { HZ, ech, regler } from "./synthese.mjs";
import { PALETTE } from "./recettes.mjs";

const DOSSIER = join(dirname(fileURLToPath(import.meta.url)), "palette");
const AVANT = 0.25, APRES = 1;

export function rendre(son) {
  const tourne = son.genre === "ambiance" || son.genre === "musique", brut = regler(son.faire(), { ...son, tourne });
  if (!tourne) return { x: brut };
  const x = new Float32Array(brut.length + ech(AVANT) + ech(APRES));
  for (let i = 0; i < x.length; i++) x[i] = brut[(i - ech(AVANT) + brut.length) % brut.length];
  return { x, debut: AVANT, fin: AVANT + brut.length / HZ };
}

/** Quarante-huit hauteurs, de 0 à 99 : le dessin du son sur la page d'écoute. */
function forme(x) {
  const pas = Math.floor(x.length / 48), h = Array.from({ length: 48 }, (_, i) => Math.sqrt(x.subarray(i * pas, (i + 1) * pas).reduce((s, v) => s + v * v, 0) / pas)), max = Math.max(...h);
  return h.map((v) => Math.round(99 * (v / max) ** 0.6));
}
function ecrire(son) {
  const { x, debut, fin } = rendre(son), fichier = `${son.id}.mp3`, chemin = join(DOSSIER, fichier);
  execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "f32le", "-ar", String(HZ), "-ac", "1", "-i", "-", "-c:a", "libmp3lame", "-b:a", `${son.debit}k`, "-map_metadata", "-1", "-fflags", "+bitexact", "-flags:a", "+bitexact", chemin], { input: Buffer.from(x.buffer, x.byteOffset, x.byteLength) });
  return { id: son.id, nom: son.nom, genre: son.genre, fichier, duree: Math.round((x.length / HZ) * 1000) / 1000, ...(fin ? { debut, fin } : {}), octets: statSync(chemin).size, source: "code", forme: forme(fin ? x.subarray(ech(debut), ech(fin)) : x) };
}

if (!isMainThread && workerData?.ids) {
  for (const id of workerData.ids) parentPort.postMessage(ecrire(PALETTE.find((s) => s.id === id)));
} else if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const choix = process.argv.slice(2), sortie = join(DOSSIER, "palette.json");
  mkdirSync(DOSSIER, { recursive: true });
  const faits = new Map(choix.length ? JSON.parse(readFileSync(sortie, "utf8")).sons.map((s) => [s.id, s]) : []);
  const ids = PALETTE.map((s) => s.id).filter((id) => !choix.length || choix.includes(id)), n = Math.min(ids.length, Math.max(1, availableParallelism() - 1));
  await Promise.all(Array.from({ length: n }, (_, k) => new Promise((ok, non) => {
    const w = new Worker(fileURLToPath(import.meta.url), { workerData: { ids: ids.filter((_, i) => i % n === k) } });
    w.on("message", (s) => { faits.set(s.id, s); console.log(`${s.id.padEnd(11)} ${s.duree.toFixed(1)} s  ${(s.octets / 1000).toFixed(0)} ko`); }).on("error", non).on("exit", ok);
  })));
  const sons = PALETTE.map((s) => faits.get(s.id)), lire = "Produit par tools/grand-jeu/son/fabriquer.mjs. source « code » : son calculé par recettes.mjs, aucun enregistrement.";
  writeFileSync(sortie, `{\n  "lire": ${JSON.stringify(lire)},\n  "sons": [\n${sons.map((s) => `    ${JSON.stringify(s)}`).join(",\n")}\n  ]\n}\n`);
  console.log(`Total : ${(sons.reduce((t, s) => t + s.octets, 0) / 1000).toFixed(0)} ko`);
}
