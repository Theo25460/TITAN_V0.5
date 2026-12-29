// La petite scène, près du feu : ce que le jeu doit savoir pour la brancher. Monde, en mètres ; h part du sol, y est absolu.
import { P, repere, etapes } from "./places.mjs";
export const SITE = { x: -8.2, z: 1.2, t: -0.25, base: 0.439 };
const { ici, lieu } = repere(SITE), haut = { y: 0.969 };
// Sur les planches, face au public. Un seul à la fois, ou Maïa et quelqu'un qui raconte à côté d'elle. « y » : la hauteur absolue des pieds.
export const LIEUX = { luth_assis: lieu(0.7, -0.35, P - 0.12, haut), accorder: lieu(0.7, -0.35, P - 0.12, haut), flute: lieu(-0.55, -0.65, P, haut), tambour: lieu(0, -0.45, P, haut), raconter: lieu(-0.5, -0.75, P + 0.1, haut) };
export const GESTE = { raconter: "parler" };
export const OUVRAGES = ["tambour"];
// S'asseoir aux deux bancs, tourné vers la scène. siege : le dessus du banc, depuis le sol. Les pieds sont au sol, le bassin au-dessus de (x, z).
const banc = (x, a, u) => ({ ...ici(x + u * Math.cos(a), -3.55 + u * Math.sin(a) + 0.02), cap: SITE.t - a * 0.5, siege: 0.445 });
export const BANCS = [banc(-1.25, 0.16, -0.36), banc(-1.25, 0.16, 0.36), banc(1.25, -0.16, -0.36), banc(1.25, -0.16, 0.36)];
export const pieces = () => [];
// Les cinq petites lampes de la rampe : une seule lumière suffit, devant et un peu au-dessus. À allumer le soir, quand quelqu'un joue.
export const LAMPE = [{ ...ici(0, -1.75), y: 1.25 }];
export const ETAPES = { 1: { pose: etapes(2, true), noms: ["le plancher et ses marches", "le rideau, le soleil et les bancs"] } };
// Abîmée : le rideau est déchiré.
export const TROU = { 1: { ou: [-9.16, 2.19, 1.93], r: 0.5, de: [-9.1, 2.0, 1.7], tombe: [0.1, -1], toile: 1 } };
export const REPARER = { 1: [lieu(-0.75, 0.3, 0, haut)] };
