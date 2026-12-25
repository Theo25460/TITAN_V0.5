// La liste unique des images du produit sur le site public (PUB-01, PUB-04, PUB-05, PUB-07).
// ECRANS : ce que tools/visual/public-images.mjs photographie, réseau coupé, avec les profils de démonstration (données inventées).
// PLACES : l'image que montre chaque page. Pour changer une image du site : changer sa ligne ici, relancer l'outil, puis les gabarits.
export const LARGEUR = 390;
export const HAUTEUR = 640;
/** Le jour des captures, un jeudi : les semaines et les mois affichés restent les mêmes à chaque passage. */
export const JOUR = "2026-12-24T18:40:00+01:00";
/** Deux écrans côte à côte : le premier devant, le second derrière lui, à gauche et plus bas (maquette b-site). */
export const MONTAGE = { largeur: 620, hauteur: 680, bord: 6, devant: { x: 254, y: 0, l: 366 }, derriere: { x: 0, y: 72, l: 330 } };
/** Chaque image sort deux fois : à deux pixels par point, et en petit pour les écrans qui n'en demandent pas plus. Largeurs en pixels. */
export const GRANDE = 2;
export const PETITE = { ecran: 440, montage: 760 };
/** Le poids à ne pas dépasser, en kilo-octets : l'outil baisse la qualité jusque-là, jamais sous 0,4. */
export const POIDS = 58;

// Site connecté (en français) : profil de démonstration et adresse. Application (anglais, allemand) : écran de l'aperçu et langue.
// haut : où commence la photo, en pixels, quand le haut de l'écran n'est pas le sujet. attente : le temps qu'un message s'efface.
// ferme : la confidentialité d'un compte neuf (js/state.js), rien n'est partagé. masquer : ce qui passerait pour un vrai chiffre de TITAN (le nombre de personnes d'un défi commun). interne : l'écran ne sert qu'à un montage, il ne sort pas seul.
export const ECRANS = {
  accueilConnecte: { profil: "regulier", chemin: "/aujourdhui", alt: "L’accueil de TITAN : les jours de sport de la semaine, les douze dernières semaines et la mission en cours." },
  planning: { profil: "regulier", chemin: "/prevoir", alt: "Le planning dans TITAN : la semaine jour par jour, avec les séances faites et prévues." },
  aventure: { profil: "regulier", chemin: "/adventure", attente: 6000, alt: "L’aventure dans TITAN : la carte de l’archipel des Marées et la prochaine balise à allumer." },
  communaute: { profil: "regulier", chemin: "/social", alt: "Le fil des amis dans TITAN : des séances partagées et des bravos." },
  defis: { profil: "regulier", chemin: "/social?vue=defis", masquer: "[data-geste=communs]", alt: "Les défis entre amis dans TITAN." },
  monCoach: { profil: "regulier", chemin: "/coaching", alt: "« Mon coach » dans TITAN, côté sportif : les messages échangés et la séance proposée." },
  coach: { profil: "coach", chemin: "/coaching?vue=coach", alt: "L’espace coach de TITAN : la liste des sportifs suivis et ce que chacun attend." },
  statistiques: { profil: "regulier", chemin: "/stats", alt: "Les statistiques de TITAN, tous sports réunis : semaines actives et temps par sport." },
  course: { profil: "regulier", chemin: "/stats?sport=running", alt: "Les statistiques de course à pied dans TITAN." },
  velo: { profil: "regulier", chemin: "/stats?sport=cycling", alt: "Les statistiques de vélo dans TITAN." },
  muscu: { profil: "regulier", chemin: "/stats?sport=muscu_gym", alt: "Les statistiques de musculation dans TITAN, charge par exercice." },
  escalade: { profil: "regulier", chemin: "/stats?sport=bouldering", alt: "Les statistiques de bloc dans TITAN." },
  seances: { profil: "regulier", chemin: "/journal", alt: "La liste des séances dans TITAN, tous sports mêlés." },
  saisie: { profil: "regulier", chemin: "/training?sport=running", alt: "La saisie d’une course dans TITAN : distance, durée et ressenti." },
  profil: { profil: "regulier", chemin: "/profile", alt: "Le profil dans TITAN : niveau, année et insignes." },
  reglages: { profil: "nouveau", chemin: "/reglages#confidentialite", haut: 100, ferme: true, alt: "Les réglages de confidentialité dans TITAN, tels qu’un compte neuf les trouve : rien n’est partagé." },
  accueil: { montage: ["accueilConnecte", "course"], alt: "Deux écrans de TITAN : l’accueil avec la semaine en cours, devant les statistiques de course." },
  homeEn: { application: "QG", langue: "en", interne: true, alt: "Home in the TITAN app: the sport days of the week and the last twelve weeks." },
  progressEn: { application: "Progress?tab=stats&sport=running", langue: "en", interne: true, alt: "Running statistics in the TITAN app." },
  accueilEn: { montage: ["homeEn", "progressEn"], alt: "Two screens of the TITAN app: Home with the week in progress, in front of the running statistics." },
  saisieEn: { application: "SessionForm?sport=running", langue: "en", alt: "Logging a run in the TITAN app: distance, duration and effort." },
  reglagesEn: { application: "Privacy", langue: "en", alt: "The privacy settings in the TITAN app." },
  startDe: { application: "QG", langue: "de", interne: true, alt: "Der Start in der TITAN-App: die Sporttage der Woche und die letzten zwölf Wochen." },
  fortschrittDe: { application: "Progress?tab=stats&sport=running", langue: "de", interne: true, alt: "Laufstatistiken in der TITAN-App." },
  accueilDe: { montage: ["startDe", "fortschrittDe"], alt: "Zwei Bildschirme der TITAN-App: der Start mit der laufenden Woche vor den Laufstatistiken." },
  saisieDe: { application: "SessionForm?sport=running", langue: "de", alt: "Einen Lauf in der TITAN-App eintragen: Distanz, Dauer und Gefühl." },
  reglagesDe: { application: "Privacy", langue: "de", alt: "Die Datenschutz-Einstellungen in der TITAN-App." },
};

export const PLACES = {
  "/": "accueil",
  "/en/": "accueilEn",
  "/de/": "accueilDe",
  "/fonctionnalites": "accueilConnecte",
  "/fonctionnalites#noter": "saisie",
  "/fonctionnalites#comprendre": "statistiques",
  "/fonctionnalites#prevoir": "planning",
  "/fonctionnalites#aventure": "aventure",
  "/fonctionnalites#ensemble": "communaute",
  "/fonctionnalites#coach": "monCoach",
  "/fonctionnalites#confiance": "reglages",
  "/sports": "saisie",
  "/pour-les-coachs": "coach",
  "/aventures-sportives": "aventure",
  "/motivation-sport": "accueilConnecte",
  "/journal-course-a-pied": "course",
  "/suivi-velo": "velo",
  "/carnet-musculation": "muscu",
  "/calcul-volume-musculation": "muscu",
  "/suivi-escalade": "escalade",
  "/cotations-voies-escalade": "escalade",
  "/niveaux-et-xp": "profil",
  "/debuter-titan": "saisie",
  "/en/getting-started": "saisieEn",
  "/de/erste-schritte": "saisieDe",
  "/en/privacy": "reglagesEn",
  "/en/delete-account": "reglagesEn",
  "/de/datenschutz": "reglagesDe",
  "/de/konto-loeschen": "reglagesDe",
  "/comprendre-mes-donnees": "statistiques",
  "/progression-sportive": "statistiques",
  "/defis-sportifs": "defis",
  "/changelog": "statistiques",
  "/partenariats": "coach",
};
/** Les six usages de /fonctionnalites, dans l'ordre : noter, comprendre, prévoir, partir à l'aventure, partager, être coaché. */
export const USAGES = ["noter", "comprendre", "prevoir", "aventure", "ensemble", "coach"].map((u) => `/fonctionnalites#${u}`);
const PAR_DEFAUT = { guide: "seances", legal: "reglages" };
const PAR_SPORT = { running: "course", treadmill: "course", cycling: "velo", muscu_gym: "muscu", bouldering: "escalade" };

/** L'image d'une place, prête à poser. `tot` : elle est au premier regard, elle se charge donc sans attendre. */
export function ecran(place, { gabarit = "guide", tot = false, sport } = {}) {
  const choix = PLACES[place] ?? PAR_SPORT[sport] ?? PAR_DEFAUT[gabarit], e = ECRANS[choix];
  if (!e || e.interne) throw new Error(`public-images : pas d'écran « ${choix} » pour ${place}`);
  const m = Boolean(e.montage), [l, h] = m ? [MONTAGE.largeur, MONTAGE.hauteur] : [LARGEUR, HAUTEUR], image = `/image/produit/${choix}`;
  // La place que prend l'image, pour que le navigateur choisisse la plus petite qui suffit.
  const taille = m ? "(min-width: 980px) 560px, (min-width: 512px) 480px, calc(100vw - 32px)" : "(min-width: 980px) 320px, (min-width: 472px) 440px, calc(100vw - 32px)";
  return `<img class="${m ? "pub-ecrans" : "pub-ecran"}" src="${image}.webp" srcset="${image}-petite.webp ${m ? PETITE.montage : PETITE.ecran}w, ${image}.webp ${l * GRANDE}w" sizes="${taille}" width="${l}" height="${h}" alt="${e.alt}" ${tot ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async">`;
}

/** Le côté d'un texte légal : les documents voisins, puis l'écran du produit ; celui des réglages mène au réglage lui-même. */
export function docSide(route, { nav, reglages }) {
  const image = ecran(route, { gabarit: "legal" }), lien = (PLACES[route] ?? PAR_DEFAUT.legal).startsWith("reglages");
  return `<aside class="pub-doc-cote">${nav}<figure>${image}${lien ? `<figcaption><a class="pub-link" href="/reglages#confidentialite">${reglages}</a></figcaption>` : ""}</figure></aside>`;
}
