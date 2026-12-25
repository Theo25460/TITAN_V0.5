// La liste unique des images du produit sur le site public (PUB-01, PUB-04, PUB-05, PUB-07).
// ECRANS : ce que tools/visual/public-images.mjs photographie, réseau coupé, avec les profils de démonstration (données inventées).
// PLACES : l'image que montre chaque page. Pour changer une image du site : changer sa ligne ici, relancer l'outil, puis les gabarits.
export const LARGEUR = 390;
export const HAUTEUR = 640;
/** Le jour des captures, un jeudi : les semaines et les mois affichés restent les mêmes à chaque passage. */
export const JOUR = "2026-12-24T18:40:00+01:00";
// haut : où commence la photo, en pixels, quand le haut de l'écran n'est pas le sujet.
/** Deux écrans côte à côte : le premier devant, le second derrière lui, à gauche et plus bas (maquette b-site). */
export const MONTAGE = { largeur: 620, hauteur: 680, bord: 6, devant: { x: 254, y: 0, l: 366 }, derriere: { x: 0, y: 72, l: 330 } };

export const ECRANS = {
  statistiques: { profil: "regulier", chemin: "/stats", alt: "Les statistiques de TITAN, tous sports réunis : semaines actives et temps par sport." },
  course: { profil: "regulier", chemin: "/stats?sport=running", alt: "Les statistiques de course à pied dans TITAN." },
  velo: { profil: "regulier", chemin: "/stats?sport=cycling", alt: "Les statistiques de vélo dans TITAN." },
  muscu: { profil: "regulier", chemin: "/stats?sport=muscu_gym", alt: "Les statistiques de musculation dans TITAN, charge par exercice." },
  escalade: { profil: "regulier", chemin: "/stats?sport=bouldering", alt: "Les statistiques de bloc dans TITAN." },
  seances: { profil: "regulier", chemin: "/journal", alt: "La liste des séances dans TITAN, tous sports mêlés." },
  records: { profil: "regulier", chemin: "/records", alt: "Les records de course dans TITAN, avec leur date." },
  saisie: { profil: "regulier", chemin: "/training?sport=running", alt: "La saisie d’une course dans TITAN : distance, durée et ressenti." },
  profil: { profil: "regulier", chemin: "/profile", alt: "Le profil dans TITAN : niveau, année et insignes." },
  reglages: { profil: "regulier", chemin: "/reglages#confidentialite", haut: 164, alt: "Les réglages de confidentialité dans TITAN." },
  accueil: { montage: ["statistiques", "seances"], alt: "Deux écrans de TITAN : les statistiques tous sports et la liste des séances." },
};

// Seconde partie du lot L9, après L8 : « / » prendra l'Accueil, « /pour-les-coachs » le tableau des sportifs, et les chapitres de
// /fonctionnalites leurs six usages. En attendant, chaque place montre un écran déjà fini ou un paysage déjà publié (fichier).
export const PLACES = {
  "/": "accueil",
  "/en/": "accueil",
  "/de/": "accueil",
  "/fonctionnalites": "seances",
  "/fonctionnalites#noter": "saisie",
  "/fonctionnalites#comprendre": "statistiques",
  "/fonctionnalites#aventure": { fichier: "/assets/renaissance/forge-small.webp", largeur: 800, hauteur: 450, alt: "" },
  "/fonctionnalites#ensemble": { fichier: "/assets/renaissance/archipelago-small.webp", largeur: 800, hauteur: 450, alt: "" },
  "/fonctionnalites#confiance": "reglages",
  "/sports": "saisie",
  "/pour-les-coachs": "seances",
  "/journal-course-a-pied": "course",
  "/suivi-velo": "velo",
  "/carnet-musculation": "muscu",
  "/calcul-volume-musculation": "muscu",
  "/suivi-escalade": "escalade",
  "/cotations-voies-escalade": "escalade",
  "/niveaux-et-xp": "profil",
  "/debuter-titan": "saisie",
  "/en/getting-started": "saisie",
  "/de/erste-schritte": "saisie",
  "/comprendre-mes-donnees": "statistiques",
  "/progression-sportive": "statistiques",
  "/defis-sportifs": "records",
  "/changelog": "statistiques",
  "/partenariats": "seances",
};
/** La suite, prête mais pas encore montrée : elle attend le tableau du coach (lot L8). Pour la poser : verser ces lignes dans ECRANS et
    PLACES, lancer tools/visual/public-images.mjs sur les noms nouveaux et sur « accueil », puis ouvrir les deux usages de plus dans le
    gabarit de /fonctionnalites. L'outil sait déjà photographier ces écrans par leur nom, avec --sortie pour un essai. */
export const SUITE = {
  ecrans: {
    accueilConnecte: { profil: "regulier", chemin: "/aujourdhui", alt: "L’accueil de TITAN : les jours de sport de la semaine, la courbe des douze dernières et la séance du jour." },
    planning: { profil: "regulier", chemin: "/prevoir", alt: "Le planning dans TITAN : la semaine, jour par jour, avec les séances prévues." },
    aventure: { profil: "regulier", chemin: "/adventure", alt: "L’aventure dans TITAN : la carte d’un monde et la prochaine balise à allumer." },
    communaute: { profil: "regulier", chemin: "/social", alt: "Le fil des amis dans TITAN : une séance partagée et les bravos reçus." },
    coach: { profil: "coach", chemin: "/coaching", alt: "L’espace coach de TITAN : le tableau des sportifs suivis et ce qui attend une réponse." },
    accueil: { montage: ["accueilConnecte", "statistiques"], alt: "Deux écrans de TITAN : l’accueil avec la semaine en cours, devant les statistiques tous sports." },
  },
  places: {
    "/fonctionnalites#prevoir": "planning",
    "/fonctionnalites#aventure": "aventure",
    "/fonctionnalites#ensemble": "communaute",
    "/fonctionnalites#coach": "coach",
    "/pour-les-coachs": "coach",
  },
};
/** Les six usages de /fonctionnalites, dans l'ordre : noter, comprendre, prévoir, partir à l'aventure, partager, être coaché. */
export const USAGES = ["noter", "comprendre", "prevoir", "aventure", "ensemble", "coach"].map((u) => `/fonctionnalites#${u}`);
const PAR_DEFAUT = { guide: "seances", legal: "reglages" };
const PAR_SPORT = { running: "course", treadmill: "course", cycling: "velo", muscu_gym: "muscu", bouldering: "escalade" };

/** L'image d'une place, prête à poser. `tot` : elle est au premier regard, elle se charge donc sans attendre. */
export function ecran(place, { gabarit = "guide", tot = false, alt, sport } = {}) {
  const choix = PLACES[place] ?? PAR_SPORT[sport] ?? PAR_DEFAUT[gabarit], charge = tot ? 'fetchpriority="high"' : 'loading="lazy"';
  if (typeof choix === "object") return `<img src="${choix.fichier}" width="${choix.largeur}" height="${choix.hauteur}" alt="${choix.alt}" ${charge} decoding="async">`;
  const e = ECRANS[choix];
  if (!e) throw new Error(`public-images : pas d'écran « ${choix} » pour ${place}`);
  const [l, h] = e.montage ? [MONTAGE.largeur, MONTAGE.hauteur] : [LARGEUR, HAUTEUR];
  return `<img class="${e.montage ? "pub-ecrans" : "pub-ecran"}" src="/image/produit/${choix}.webp" width="${l}" height="${h}" alt="${alt ?? e.alt}" ${charge} decoding="async">`;
}

/** Le côté d'un texte légal : les documents voisins, puis l'écran du produit ; celui des réglages mène au réglage lui-même. */
export function docSide(route, { nav, reglages, alt }) {
  const image = ecran(route, { gabarit: "legal", alt }), lien = (PLACES[route] ?? PAR_DEFAUT.legal) === "reglages";
  return `<aside class="pub-doc-cote">${nav}<figure>${image}${lien ? `<figcaption><a class="pub-link" href="/reglages#confidentialite">${reglages}</a></figcaption>` : ""}</figure></aside>`;
}
