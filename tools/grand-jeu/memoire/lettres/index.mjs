/* Toutes les lettres, et le mot que chacun laisse en arrivant. Une lettre : [nom, situation, ton, chute, texte, options].
   ton : drole, tendre, fier, inquiet, question, recette, desaccord, court. chute : elle finit sur une blague (la moitié au plus, jamais deux de suite).
   options : avec (des habitants qui doivent être là), si (une condition de CONDITIONS), apres (la lettre à laquelle elle répond), archives (il a pu le lire),
   attendre (jours au moins depuis ce qu’elle raconte, quand elle parle du lendemain ou des jours d’après),
   choix (elle pose une question : deux réponses, [id, ce qu’on touche, ce que l’habitant en dit plus tard]). Une lettre sans choix n’attend jamais de réponse. */
import { CADENCE } from "../regles.mjs";
import isaure from "./isaure.mjs";
import joren from "./joren.mjs";
import marthe from "./marthe.mjs";
import lison from "./lison.mjs";
import tomaz from "./tomaz.mjs";
import ruben from "./ruben.mjs";
import nine from "./nine.mjs";
import thais from "./thais.mjs";
import odile from "./odile.mjs";
import solene from "./solene.mjs";
import cyprien from "./cyprien.mjs";
import sacha from "./sacha.mjs";
import basile from "./basile.mjs";
import gil from "./gil.mjs";
import maia from "./maia.mjs";
import anselme from "./anselme.mjs";

const TOUS = [isaure, joren, marthe, lison, tomaz, ruben, nine, thais, odile, solene, cyprien, sacha, basile, gil, maia, anselme];
export const CONDITIONS = Object.freeze({ ecurie: (v) => Boolean(v.batiments.ecurie), tour: (v) => Boolean(v.batiments.tour), "nine-ecrit": (v) => v.moments.some((m) => m.id === "nine-5"), "peu-de-seances": (v, c) => c.ici.length <= 12 });
export const MOTS = Object.freeze(Object.fromEntries(TOUS.map((h) => [h.id, h.mot])));
export const LETTRES = Object.freeze(TOUS.flatMap((h) => h.lettres.map(([nom, situation, ton, chute, texte, o = {}]) => ({ id: `${h.id}/${nom}`, qui: h.id, situation, ton, chute, texte, avec: o.avec || [], si: o.si || null, apres: o.apres || null, archives: Boolean(o.archives), attendre: o.attendre ?? CADENCE.attendre, choix: (o.choix || []).map(([c, reponse, souvenir]) => ({ id: c, reponse, souvenir })) }))));
/** Ce que la personne a répondu : { id, reponse, souvenir }, ou null si la lettre ou la réponse n’existe pas. */
export const reponse = (lettre, choix) => LETTRE[lettre]?.choix.find((c) => c.id === choix) || null;
export const LETTRE = Object.freeze(Object.fromEntries(LETTRES.map((l) => [l.id, l])));
