/* Le moteur des surprises : ce qu'il y a de petit à voir aujourd'hui. Une ou deux choses, jamais une récompense.
   Fonction pure : même village, même jour, même mémoire, même réponse. Ni horloge, ni hasard, ni réseau, ni lieu de la personne. */
import { nombre, tirage } from "../economie/regles.mjs";
import { HABITANTS } from "./habitants.mjs";
import { SURPRISES, ecrire } from "./bibliotheque.mjs";
import { aDessiner } from "./dessins.mjs";

export const DEUX = 0.45; // la part des jours avec deux choses au lieu d'une
export const DECOUVERTE = 28; // jours pendant lesquels tout peut être inédit
export const INEDIT = 5; // ensuite, une chose jamais vue tous les cinq jours au plus : la réserve dure deux ans
export const REVOIR = { c: 24, r: 60, t: 200 }; // jours avant de revoir la même chose
export const DISTANCE = 14; // jamais moins, même quand le village est petit
const POIDS = { c: 6, r: 2.5, t: 0.8 };

const SAISONS = ["hiver", "hiver", "printemps", "printemps", "printemps", "ete", "ete", "ete", "automne", "automne", "automne", "hiver"];
export const saisonDe = (jour) => SAISONS[Number(jour.slice(5, 7)) - 1];
/** Le temps qu'il fait au village : inventé, d'après la saison et la graine. Il tient deux jours au moins. Aucune localisation. */
const CIEL = { hiver: "neige neige pluie nuages nuages brume soleil vent", printemps: "pluie pluie soleil soleil soleil nuages vent brume", ete: "soleil soleil soleil soleil nuages vent orage pluie", automne: "pluie pluie vent vent brume nuages soleil soleil" };
export function tempsDe(graine, jour) {
  const ciel = CIEL[saisonDe(jour)].split(" ");
  return ciel[Math.floor(tirage(graine ^ 0x3e7, Math.floor(nombre(jour) / 2)) * ciel.length)];
}

/** Une chose peut-elle se voir ici, aujourd'hui, à cette heure ? */
export function possible(x, c) {
  const la = (id) => c.habitants.includes(id), fixes = x.qui.filter((q) => q.length > 1), libres = x.qui.length - fixes.length;
  return fixes.every(la) && c.habitants.filter((h) => !fixes.includes(h) && !x.sauf?.includes(h)).length >= libres
    && (!x.saison || x.saison === saisonDe(c.jour)) && (!x.temps || x.temps.includes(c.temps)) && (!x.heure || x.heure === c.heure) && (!x.batiment || Boolean(c.batiments[x.batiment]))
    && (!x.jour || x.jour === (c.bouge ? "seance" : "repos")) && (!x.apres || c.moments.includes(x.apres)) && (!x.connu || c.connus) && (!x.semaine || c.age >= x.semaine * 7);
}

/**
 * Ce qu'il y a à voir ce jour-là.
 * @param {{ graine: number, ouvert: string, jour: string, heure?: "matin"|"jour"|"soir"|"nuit", habitants: string[], batiments?: object, moments?: string[], connus?: boolean, bouge?: boolean, memoire?: object, dessine?: boolean }} o
 *   heure : celle de la première visite du jour. memoire : ce que rend retenir(), gardé par l'appelant. dessine : ne montrer que ce que le prototype sait déjà faire.
 * @returns {{ id: string, texte: string, qui: string[], neuve: boolean, rarete: string }[]}
 */
export function surprises({ graine, ouvert, jour, heure = "jour", habitants, batiments = {}, moments = [], connus = false, bouge = false, memoire = {}, dessine = false }) {
  const n = nombre(jour), age = n - nombre(ouvert), c = { jour, heure, habitants, batiments, moments, connus, bouge, age, temps: tempsDe(graine, jour) };
  // Rouvrir le jeu le même jour montre la même chose, même si l'heure a tourné.
  if (memoire.jour === jour) return memoire.prises;
  const vu = memoire.vues || {}, des = (k) => tirage(graine ^ 0x5eed, n * 32 + k), premieres = memoire.inedit ? n - nombre(memoire.inedit) : Infinity;
  const combien = des(0) < DEUX ? 2 : 1, prises = [], familles = [];
  for (let i = 0; i < combien; i++) {
    const la = SURPRISES.filter((x) => possible(x, c) && !prises.some((p) => p.id === x.id) && !familles.includes(x.famille)), age_ = (x) => (vu[x.id] ? n - nombre(vu[x.id]) : Infinity);
    const inedites = la.filter((x) => !vu[x.id]), revues = la.filter((x) => vu[x.id] && age_(x) >= REVOIR[x.rarete]);
    const neuf = inedites.length && (age < DECOUVERTE || (premieres >= INEDIT && !prises.some((p) => p.neuve)) || !revues.length);
    let choix = neuf ? inedites : revues;
    if (!choix.length) choix = la.filter((x) => age_(x) >= DISTANCE);
    if (dessine) choix = choix.filter((x) => !aDessiner(x, x.qui.filter((q) => q.length > 1)).length);
    if (!choix.length) break;
    // Un tirage au poids : une chose de la saison, de l'heure ou du temps passe plus souvent, parce qu'elle ne peut pas attendre.
    const poids = choix.map((x) => POIDS[x.rarete] * (x.saison || x.temps || x.heure ? 2 : 1) * (x.apres ? 2 : 1));
    let r = des(1 + i * 8) * poids.reduce((a, b) => a + b, 0), k = 0;
    while (k < choix.length - 1 && (r -= poids[k]) > 0) k++;
    const x = choix[k], fixes = x.qui.filter((q) => q.length > 1);
    // Qui joue la scène : des personnes présentes, pas deux fois les mêmes dans la journée.
    const libres = habitants.filter((h) => !fixes.includes(h) && !x.sauf?.includes(h) && (!dessine || !aDessiner({}, [h]).length));
    const ordre = libres.map((h, j) => [des(2 + i * 8 + (j % 6)) + tirage(graine, n * 16 + j) + (prises.some((p) => p.qui.includes(h)) ? 2 : 0), h]).sort((a, b) => a[0] - b[0]).map((y) => y[1]);
    const lettres = x.qui.filter((q) => q.length === 1);
    if (ordre.length < lettres.length) break;
    const noms = Object.fromEntries(lettres.map((l, j) => [l, HABITANTS[ordre[j]].nom]));
    prises.push({ id: x.id, texte: ecrire(x.texte, noms), qui: [...fixes, ...lettres.map((_, j) => ordre[j])], neuve: !vu[x.id], rarete: x.rarete });
    familles.push(x.famille);
  }
  return prises;
}
/** La mémoire après la visite, à garder : le dernier jour de chaque chose vue, celui du dernier inédit, et ce qu'on a montré aujourd'hui. */
export const retenir = (memoire, jour, prises) => ({ vues: { ...memoire.vues, ...Object.fromEntries(prises.map((p) => [p.id, jour])) }, inedit: prises.some((p) => p.neuve) ? jour : memoire.inedit, jour, prises });
