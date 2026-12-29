// Ce que les deux langues partagent : écrire un nombre, un jour, une heure. Tout part des faits bruts de ../faits.mjs, jamais du texte français. Pur.
const JOURS = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];
export const nombre = (v, d, virgule, mille) => String(Math.round(v * 10 ** d) / 10 ** d).replace(".", virgule).replace(/\B(?=(\d{3})+(?!\d))/g, mille);
/** Aujourd'hui, hier, un jour de la semaine, la semaine dernière : la même coupe qu'en français, qui a déjà choisi. null quand le français se tait. */
export const moment = (f) => (!f.quand ? null : f.age === 0 ? 0 : f.age === 1 ? 1 : f.age < 7 ? 2 : 3);
export const jourDe = (f, noms) => noms[JOURS.indexOf(f.nomDuJour)];
export const horloge = (m) => ({ h: Math.floor(m / 60), min: m % 60 ? `:${String(m % 60).padStart(2, "0")}` : "" });
export const duree = (m, minutes) => (m < 60 ? `${m} ${minutes}` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}`);
/** L'espace qui ne se coupe pas, et la majuscule d'une phrase qui commence par sa valeur : « Yesterday’s run ». */
export const finir = (t) => t.replace(/(\d) (?=(?:km|m|kg|h|min|am|pm|Uhr|minutes|Minuten)(?!\p{L}))/gu, "$1\u00a0").replace(/(h) (?=\d)/g, "$1\u00a0").replace(/(^|[.!?] )(\p{Ll})/gu, (_, a, b) => a + b.toUpperCase());
