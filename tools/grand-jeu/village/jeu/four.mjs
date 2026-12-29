// Le four à pain, à côté de l'auberge : ce que le jeu doit savoir pour le brancher. Monde, en mètres ; h part du sol, y est absolu.
import { P, repere, etapes } from "./places.mjs";
export const SITE = { x: -12.8, z: 1.6, t: 0.1, base: 0.458 };
const { ici, lieu } = repere(SITE);
// La nuit : la lueur devant l'ouverture, pour une place libre de soir.poser, [x, y, z, f].
export const LAMPE = { 1: [{ ...ici(0, -1.55), y: 1.75, f: 0.6 }] };
export { allumer } from "./places.mjs";
// Basile enfourne : la planche aux pâtons est à sa gauche, la bouche du four devant lui.
export const LIEUX = { enfourner: lieu(0, -2.2, 0), attendre: lieu(-1.25, -2.35, 0.5) };
export const GESTE = { attendre: "ciel" };
// enfourner (6,4 s) : à prise, le pâton quitte la planche et passe sur la pelle (PORTE donne « pelle_pain_pleine » ; avant prise et après depot, mettre « pelle_pain ») ; à depot, il reste dans le four.
export const CONTACT = { enfourner: { prise: 0.45, depot: 2.92, tour: 6.4, ou: [0, 0.905, 1.32], outil: "pelle_pain", main: "R", autre: "L", change: "un pâton de moins sur la planche, un pain de plus dans le four ; une bouffée à FUMEE" } };
export const pieces = () => [];
export const FEU = { ...ici(0, -0.72), y: 1.5 };
export const FUMEE = { 1: [{ ...ici(0, -0.7), y: 3.15, force: 0.6 }] };
export const ETAPES = { 1: { pose: etapes(2, true), noms: ["le socle de pierre et sa réserve de bois", "la coupole de terre, la bouche et la cheminée"] } };
export const TROU = { 1: { ou: [-12.54, 2.08, 1.72], r: 0.62, de: [-12.4, 1.9, 1.2], tombe: [0.4, -1], terre: 1 } };
export const REPARER = { 1: [lieu(1.75, -1.5, -0.7)] };
