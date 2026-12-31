// LE GRAND JEU, la progression : quatre parties entières, geste par geste, et ce qu'elles doivent donner. Pour vérifier qu'un autre moteur (le serveur) compte pareil.
//   node tools/grand-jeu/progression/temoins.mjs   → temoins.json
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { plus } from "../economie/regles.mjs";
import { agir, avancer, nouvelle, sansPieces } from "./partie.mjs";
import { DEBUT, GRAINE, esquive, partie } from "./simulation.mjs";

const aux = (...jours) => ({ quand, i }) => quand === "debut" && jours.includes(i);
const PARTIES = [
  { nom: "trois séances, sans repos", n: () => 3 },
  { nom: "cinq séances, un repos la veille de chaque vague", n: () => 5, arret: esquive },
  { nom: "trois séances ; repos de 5 jours, puis de 2, puis de 21", n: () => 3, arret: aux(58, 63, 65, 67, 100, 121) },
  { nom: "une séance, un repos entre deux", n: () => 1, arret: ({ quand, s, jour, bouge }) => bouge && (quand === "fin" ? !s.pause : Boolean(s.pause) && s.pause < jour) },
];
/** Rejoue une partie depuis son journal et ses gestes, sans rien décider. Rend ce qu'un autre moteur doit retrouver. */
export function rejouer({ graine, ouvert, jours, seances, pas, gestes }) {
  let s = nouvelle({ ouvert, graine }); const vagues = [], repos = [], semaines = [], journal = seances.map((i) => ({ jour: plus(ouvert, i), minutes: 45, cree: plus(ouvert, i) }));
  for (let i = 0; i < jours; i++) {
    const jour = plus(ouvert, i);
    for (const [, geste] of gestes.filter(([j]) => j === i)) {
      if (!geste) { s = avancer(s, journal.filter((x) => x.jour <= jour), jour, pas.slice(0, i + 1).map((n, j) => ({ jour: plus(ouvert, j), pas: n, minutes: seances.includes(j) ? 45 : 0 }))).etat; continue; }
      const r = agir(s, geste, { jour });
      s = r.etat;
      for (const e of r.evenements) if (e.type === "regarder") vagues.push({ jour, ombres: e.ombres, grande: e.grande, force: e.force, passent: e.passent, pieges: e.pieges, coups: e.coups.map((c) => [c.tour, c.ombre, c.chose]), fuient: e.fuient });
      if (geste.v === "pause" || geste.v === "reprendre") repos.push({ jour, geste: geste.v, vague: s.attaque.arrive });
    }
    if (i % 7 === 6) semaines.push({ jour, pieces: s.pieces, vague: s.attaque.arrive, sansPieces: sansPieces(s, jour) });
  }
  return { vagues, repos, semaines, batiments: s.batiments, etapes: s.progres.etapes, degats: s.degats?.choses || [], rafistoles: s.rafistoles };
}
export const temoins = () => PARTIES.map(({ nom, ...profil }) => {
  const jours = 182, p = partie({ id: "temoin", passe: 0.8, ...profil }, { jours, quotidien: false, dehors: null });
  const t = { nom, graine: GRAINE, ouvert: DEBUT, jours, seances: p.seances.map((x) => p.pas.findIndex((y) => y.jour === x.jour)), pas: p.pas.map((x) => x.pas), gestes: p.gestes };
  return { ...t, attendu: rejouer(t) };
});
export const texte = () => `[\n${temoins().map((t) => JSON.stringify(t)).join(",\n")}\n]\n`;
if (process.argv[1] === fileURLToPath(import.meta.url)) writeFileSync(new URL("./temoins.json", import.meta.url), texte());
