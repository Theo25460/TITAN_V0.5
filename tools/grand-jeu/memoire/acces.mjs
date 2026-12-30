/* Ce qui est gratuit et ce qui est dans TITAN+. Une seule table, lue par tout le monde : ni écran, ni serveur ne redécide.
   La mémoire se calcule pour tous, dès le premier jour : quelqu'un qui s'abonne après un an trouve son année entière.
   À la résiliation, rien de reçu n'est repris. TITAN+ n'ajoute ni pièce, ni étape, ni vitesse : il ne fait que relire.
   Un compte Coach ou Coach Ultra comprend TITAN+ : c'est l'appelant qui le sait. Pur. */
export const TOUS = "gratuit", ABONNES = "titan+";
export const ACCES = Object.freeze({
  boite: { pour: TOUS, nom: "La boîte aux lettres, et ce qu’elle contient déjà" },
  mot: { pour: TOUS, nom: "Le mot de chaque habitant quand il arrive" },
  souvenirLong: { pour: TOUS, nom: "Les habitants qui se souviennent de plus loin" },
  registre: { pour: TOUS, nom: "Le registre des habitants" },
  temps: { pour: TOUS, nom: "Le temps de construction" },
  arbre: { pour: TOUS, nom: "L’arbre, ses lanternes, la date et le nom de chaque souvenir" },
  premierePage: { pour: TOUS, nom: "La première page de l’album, entière" },
  lettre: { pour: ABONNES, garde: true, nom: "Les lettres des habitants" },
  bilan: { pour: ABONNES, garde: true, nom: "Le bilan du mois d’Isaure" },
  page: { pour: ABONNES, garde: true, nom: "Les pages de l’album" },
  film: { pour: ABONNES, garde: false, nom: "Le film de l’album" },
});
/**
 * Peut-on l'ouvrir ? { oui, partage } : partage, si on peut aussi l'envoyer à quelqu'un.
 * @param {keyof typeof ACCES} quoi
 * @param {{ plus?: boolean, garde?: boolean }} [o]  plus : TITAN+ en cours. garde : cette lettre a déjà été reçue, cette page déjà ouverte.
 */
export function acces(quoi, { plus = false, garde = false } = {}) {
  if (!Object.hasOwn(ACCES, quoi)) throw new TypeError(`inconnu : ${quoi}`);
  const a = ACCES[quoi], oui = a.pour === TOUS || plus || (a.garde && garde);
  return { oui, partage: oui && ["page", "premierePage", "lettre", "bilan", "film"].includes(quoi) };
}
/** Une page de l'album : la première est à tout le monde. */
export const accesPage = (souvenirs, jour, o) => acces(souvenirs[0]?.jour === jour ? "premierePage" : "page", o);
/** De nouvelles lettres n'arrivent qu'avec TITAN+. En attendant, rien ne s'accumule et rien n'est annoncé : une lettre parle du jour où elle part. */
export const recoitDesLettres = ({ plus = false } = {}) => plus;
