/* Chapitre 1, le son : fabrique les MP3. node tools/grand-jeu/chapitre-1/atelier/sons/fabriquer.mjs [identifiant…]
   Demande ffmpeg (libmp3lame). Écrit ../../sons/<id>.mp3 et ../../sons/sons.json. Un seul cœur.
   Une boucle est écrite avec un peu de sa fin devant et un peu de son début derrière : on la fait tourner entre « debut » et « fin ». */
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { HZ, boucle, db, ech, enDb, filtre, niveau, regler } from "./synthese.mjs";
import { ANCIENS, RECETTES } from "./recettes.mjs";

export const DOSSIER = join(dirname(fileURLToPath(import.meta.url)), "../../sons");
/** 0,7 s après la fin suffisent au croisement de 0,6 s prévu pour l'application. */
const AVANT = 0.25, APRES = 0.7;
const rond = (x) => Math.round(x * 1000) / 1000;

function ecrire(son) {
  const nu = son.faire(), sansFond = (y) => filtre(y, "haut", 26); // rien sous 26 Hz : ni utile, ni audible
  const net = son.boucle ? boucle(nu, sansFond) : sansFond(nu), brut = regler(net, { ...son, tourne: son.boucle }), n = brut.length, haut = (y) => y.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  // De combien les crêtes ont dû être baissées pour tenir le niveau voulu : au-delà de 4 dB, un choc perd son mordant.
  const rabot = enDb((haut(net) * db(niveau(brut)[son.sur] - niveau(net)[son.sur])) / haut(brut));
  let x = brut;
  if (son.boucle) { x = new Float32Array(n + ech(AVANT) + ech(APRES)); for (let i = 0; i < x.length; i++) x[i] = brut[(((i - ech(AVANT)) % n) + n) % n]; }
  execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "f32le", "-ar", String(HZ), "-ac", "1", "-i", "-", "-c:a", "libmp3lame", "-b:a", `${son.debit}k`, "-map_metadata", "-1", "-fflags", "+bitexact", "-flags:a", "+bitexact", join(DOSSIER, `${son.id}.mp3`)], { input: Buffer.from(x.buffer, x.byteOffset, x.byteLength) });
  return { fichier: `${son.id}.mp3`, duree: rond(x.length / HZ), boucle: Boolean(son.boucle), debut: son.boucle ? AVANT : null, fin: son.boucle ? rond(AVANT + n / HZ) : null, gain: son.gain, genre: son.genre, rabot };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const choix = process.argv.slice(2), sortie = join(DOSSIER, "sons.json");
  mkdirSync(DOSSIER, { recursive: true });
  let deja = {};
  try { deja = JSON.parse(readFileSync(sortie, "utf8")); } catch { /* première fois */ }
  for (const son of RECETTES) if (!choix.length || choix.includes(son.id)) { const t = Date.now(), { rabot, ...fiche } = ecrire(son); deja[son.id] = fiche; console.log(`${son.id.padEnd(15)} ${deja[son.id].duree.toFixed(2)} s  ${(statSync(join(DOSSIER, `${son.id}.mp3`)).size / 1000).toFixed(1)} ko  (${((Date.now() - t) / 1000).toFixed(1)} s)${rabot > 1 ? `  crêtes rabotées de ${rabot.toFixed(1)} dB` : ""}`); }
  // L'ordre, le genre et la force conseillée viennent toujours des recettes ; les huit sons repris gardent leurs points de boucle d'origine.
  const liste = [...Object.entries(ANCIENS).map(([id, f]) => [id, f]), ...RECETTES.filter((s) => deja[s.id]).map((s) => [s.id, { ...deja[s.id], gain: s.gain, genre: s.genre }])];
  writeFileSync(sortie, `{\n${liste.map(([id, f]) => `  ${JSON.stringify(id)}: ${JSON.stringify(f)}`).join(",\n")}\n}\n`);
  console.log(`Nouveaux : ${(RECETTES.reduce((t, s) => { try { return t + statSync(join(DOSSIER, `${s.id}.mp3`)).size; } catch { return t; } }, 0) / 1000).toFixed(0)} ko`);
}
