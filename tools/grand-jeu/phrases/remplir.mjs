/* Poser des valeurs dans un texte, avec les espaces qui ne se coupent pas. Sans dépendance : la mémoire du village s'en sert sans charger les phrases. Pur. */
export const TROUS = /\{(\w+)\}/g;
/** L'espace qui ne se coupe pas : « 12 km », « 5 h 40 », « Impressionnante ! ». */
const insecable = (t) => t.replace(/(\d) (?=[\dhkm]|minutes)/g, "$1\u00a0").replace(/(h) (?=\d)/g, "$1\u00a0").replace(/ (?=[!?:»])/g, "\u00a0").replace(/« /g, "«\u00a0");
export const remplir = (modele, f) => insecable(modele.replace(TROUS, (_, nom) => f[nom]));
