// Le moulin à vent, au bord du lac : ce que le jeu doit savoir pour le brancher. Monde, en mètres ; h part du sol, y est absolu.
import { P, repere, etapes } from "./places.mjs";
export const SITE = { x: 4.8, z: 30.4, t: 0, base: -0.903 };
const { ici, lieu } = repere(SITE);
// La nuit : la lueur devant l'ouverture, pour une place libre de soir.poser, [x, y, z, f].
export const LAMPE = { 1: [{ ...ici(0, -2.7), y: 2.3, f: 0.5 }] };
export { allumer } from "./places.mjs";
// Les ailes sont une pièce à part, moulin-ailes.glb, dessinée autour de son moyeu, l'axe sur z. On la pose à MOYEU et on tourne autour de z. Le bas d'une aile passe à plus de 2 m du sol.
export const AILES = { fichier: "moulin-ailes", ...ici(0, -1.98), y: 5.47, axe: "z", rayon: 3.35, des: 2 };       // des : l'étape où elles se posent
// L'angle à l'instant t (secondes) : un tour en 14 s, des bouffées lentes, jamais d'arrêt net. vent : 0 à 1,5.
export const angle = (t, vent = 1) => -vent * (0.45 * t + 0.5 * Math.sin(t * 0.37) + 0.16 * Math.sin(t * 0.9 + 1));
// On apporte le grain à la porte, on se penche sur les sacs. Des gestes communs : « porte » en marche, puis ceux-ci.
export const LIEUX = { porte: lieu(0.1, -3.2, 0), sacs: lieu(1.5, -3.0, 0) };
export const GESTE = { porte: "debout", sacs: "pencher" };
export const pieces = () => [];
export const ETAPES = { 1: { pose: etapes(2, true), noms: ["la tour, blanchie à la chaux", "le chapeau de bardeaux, la porte et les ailes"] } };
export const TROU = { 1: { ou: [5.15, 6.1, 30.05], r: 0.85, de: [5.1, 5.6, 29.4], tombe: [0.3, -1], bois: 1 } };
export const REPARER = { 1: [lieu(0.95, -3.3, 0)] };
