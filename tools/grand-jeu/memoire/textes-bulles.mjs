/* Ce qui s'écrit sur une bulle de l'arbre, quand on l'ouvre, et autour. En français d'abord ; langues/en/bulles.mjs et langues/de/bulles.mjs ont les mêmes clés.
   Un nom court : deux lignes au plus sur un téléphone.
   Clair, chaleureux, sans morale ; ni genre pour la personne, ni baisse, ni absence, ni santé, ni lieu. */
import { enChiffres } from "./mots.mjs";

export const PREMIER = {
  course: ["Première course à pied", "La toute première course de ton journal."],
  trail: ["Premier trail", "La première fois que tu quittes la route."],
  tapis: ["Première course sur tapis", "La première fois que tu cours sans bouger d’ici."],
  marche: ["Première marche", "La première marche de ton journal."],
  rando: ["Première randonnée", "La première fois que tu pars marcher pour de bon."],
  velo: ["Première sortie à vélo", "Les premiers tours de roue de ton journal."],
  "velo-salle": ["Premier vélo en salle", "Beaucoup de tours de roue, zéro virage."],
  natation: ["Première nage", "Les premières longueurs de ton journal."],
  "eau-libre": ["Première nage en eau libre", "La première fois sans ligne au fond."],
  muscu: ["Première séance de muscu", "Les premières séries de ton journal."],
  corps: ["Première séance sans matériel", "Toi, le sol, et rien d’autre."],
  danse: ["Première danse", "La première danse de ton journal."],
  grimpe: ["Première grimpe", "La première fois que tu regardes en l’air avant de partir."],
  cardio: ["Première séance de cardio", "Courte, et on s’en souvient."],
  rameur: ["Premier rameur", "Les premiers coups de rame de ton journal."],
  autre: ["Première séance {desport}", "Un sport tout neuf dans ton journal."],
};
export const ARTICLE_YOGA = ["Premier yoga", "Le premier yoga de ton journal."];
export const TOUTE_PREMIERE = "C’est là que tout commence.";
export const DISTANCE = {
  course: { 5: ["Premier 5 km", "La première fois que tu cours 5 km dans ton journal."], 10: ["Premier 10 km", "Dix kilomètres en courant, pour la première fois."], 21.1: ["Premier semi-marathon", "21,1 km. La première fois."], 42.2: ["Premier marathon", "42,195 km. Il n’y a rien à ajouter."] },
  marche: { 10: ["Premiers 10 km à pied", "Dix kilomètres en marchant, pour la première fois."], 20: ["Premiers 20 km à pied", "Vingt kilomètres en marchant, pour la première fois."], 30: ["Premiers 30 km à pied", "Trente kilomètres en marchant, pour la première fois."] },
  velo: { 30: ["Premiers 30 km à vélo", "Trente kilomètres d’une seule sortie, pour la première fois."], 50: ["Premiers 50 km à vélo", "Cinquante kilomètres d’une seule sortie, pour la première fois."], 100: ["Premiers 100 km à vélo", "Cent kilomètres d’une seule sortie. Le compteur a pris un chiffre."], 200: ["Premiers 200 km à vélo", "Deux cents kilomètres d’une seule sortie."] },
  natation: { 0.5: ["Premiers 500 m à la nage", "Cinq cents mètres, pour la première fois."], 1: ["Premier kilomètre à la nage", "Mille mètres dans l’eau, pour la première fois."], 2: ["Premiers 2 km à la nage", "Deux kilomètres dans l’eau, pour la première fois."], 3: ["Premiers 3 km à la nage", "Trois kilomètres dans l’eau, pour la première fois."] },
};
export const QUOI = { course: { 5: "5 km", 10: "10 km", 21.1: "Semi-marathon", 42.2: "Marathon" }, natation: { 1: "1 km à la nage" } };
export const SOUS = "{quoi} sous {temps}";
export const SOUS_PHRASE = "La première fois que tu passes sous {temps}, arrêts compris.";
export const SOUS_DEDANS = "Mesuré par ta montre à l’intérieur d’une sortie de {km}. Arrêts compris.";
export const RECORD = {
  "plus-loin": { course: ["{valeur} en courant", "Ta plus longue course jusque-là."], marche: ["{valeur} en marchant", "Ta plus longue marche jusque-là."], velo: ["{valeur} à vélo", "Ta plus longue sortie à vélo jusque-là."], natation: ["{valeur} à la nage", "Ta plus longue nage jusque-là."] },
  "plus-haut": ["{valeur} de montée", "Ta plus grande montée jusque-là."],
  "plus-lourd": ["{valeur} soulevés", "Ta plus grosse charge jusque-là."],
};
export const COMPTE = ["{n} séance", "Il y en a eu {avant} avant celle-ci."];
/** La plus longue sortie à ce jour, et elle seule. */
export const TON_RECORD = "{nom}, ton record";
export const CUMUL = { pied: ["{valeur} à pied en tout", "En courant et en marchant, tout mis bout à bout."], velo: ["{valeur} à vélo en tout", "Toutes tes sorties, mises bout à bout."], natation: ["{valeur} nagés en tout", "Toutes tes longueurs, mises bout à bout."] };
export const AUSSI = "Ce jour-là aussi : {liste}.";

/* ---------- ce qui s'accorde ---------- */
export const ORDINAL = (n) => `${enChiffres(n)}e`;
export const duree = (min) => { const s = Math.round(min * 60), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60; return h ? `${h} h ${String(m).padStart(2, "0")}` : r ? `${m} min ${String(r).padStart(2, "0")} s` : `${m} min`; };
export const palier = (m) => (m < 60 ? `${m} minutes` : m % 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")}` : m === 60 ? "une heure" : `${m / 60} heures`);
export const montee = (m) => `${enChiffres(m, 0)} m de montée`;
export const series = (n) => `${n} ${n > 1 ? "séries" : "série"}`;
/** Le nom d'une bulle au milieu d'une phrase. */
export const petit = (t) => t[0].toLowerCase() + t.slice(1);
/** « de tennis », « d’aviron », « de BMX ». */
export const sport = (nom) => { const n = /^.[a-zà-ÿ]/.test(nom) ? petit(nom) : nom; return { sport: n, desport: /^(?:[aeiouéèêâîôœ]|halt|hipp)/i.test(n) ? `d’${n}` : `de ${n}` }; };

/* ---------- l'écran ---------- */
export const ECRAN = {
  titre: "Tes souvenirs", sortir: "Sortir de l’arbre", enListe: "Voir en liste", enBulles: "Voir les bulles", bulles: "Souvenirs, du plus récent au plus ancien", trier: "Trier les souvenirs",
  tris: { tout: "Tout", premieres: "Premières fois", records: "Records", sports: "Sports", village: "Village" },
  fermer: "Fermer le souvenir", seance: "Voir la séance", page: "Page de l’album", masquer: "Masquer", masque: "Souvenir masqué.", annuler: "Annuler",
  remettre: "Remettre le souvenir masqué", remettreTous: "Remettre les {n} souvenirs masqués",
  zero: "Ton premier souvenir viendra se poser ici.", seul: "Le prochain souvenir viendra se poser ici.", attend: "Tes séances arrivent encore. Tes souvenirs les suivent.",
  vide: { records: "Ton premier record viendra se poser ici.", village: "Le village se souviendra aussi.", autre: "Rien ici pour l’instant." },
};
export const GROUPES = { course: "Course", velo: "Vélo", natation: "Natation", marche: "Marche", muscu: "Musculation", yoga: "Yoga", grimpe: "Grimpe", danse: "Danse", multi: "Plusieurs sports", village: "Village" };
