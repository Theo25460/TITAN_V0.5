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
export const POIDS = { ecran: 48, montage: 58 };

// Site connecté (en français) : profil de démonstration et adresse. Application (anglais, allemand) : écran de l'aperçu et langue.
// haut : où commence la photo, en pixels, quand le haut de l'écran n'est pas le sujet. attente : le temps qu'un message s'efface.
// montagne : le portrait calculé de qui n'en a pas choisi (js/core/cime.js), à la place d'un portrait peint.
// exemple : des séances d'exemple à la place de celles du profil (EXEMPLES). ferme : la confidentialité d'un compte neuf (js/state.js), rien n'est partagé. masquer : ce qui passerait pour un vrai chiffre de TITAN (le nombre de personnes d'un défi commun). interne : l'écran ne sert qu'à un montage, il ne sort pas seul.
export const ECRANS = {
  planning: { profil: "regulier", chemin: "/prevoir", alt: "Le planning dans TITAN : la semaine jour par jour, avec les séances faites et prévues." },
  aventure: { profil: "regulier", chemin: "/adventure", attente: 6000, montagne: true, alt: "L’aventure dans TITAN : la carte de l’archipel des Marées et la prochaine balise à allumer." },
  balise: { application: "Adventure", langue: "fr", haut: 204, alt: "Une balise allumée dans l’application TITAN : l’insigne gagné et la prochaine étape." },
  communaute: { profil: "regulier", chemin: "/social", alt: "Le fil des amis dans TITAN : des séances partagées et des bravos." },
  defis: { profil: "regulier", chemin: "/social?vue=defis", masquer: "[data-geste=communs]", alt: "Les défis entre amis dans TITAN." },
  monCoach: { profil: "regulier", chemin: "/coaching", alt: "« Mon coach » dans TITAN, côté sportif : les messages échangés et la séance proposée." },
  coach: { profil: "coach", chemin: "/coaching?vue=coach", alt: "L’espace coach de TITAN : la liste des sportifs suivis et ce que chacun attend." },
  statistiques: { profil: "regulier", chemin: "/stats", alt: "Les statistiques de TITAN, tous sports réunis : semaines actives et temps par sport." },
  course: { profil: "regulier", chemin: "/stats?sport=running", alt: "Les statistiques de course à pied dans TITAN." },
  velo: { profil: "regulier", chemin: "/stats?sport=cycling", alt: "Les statistiques de vélo dans TITAN." },
  muscu: { profil: "regulier", chemin: "/stats?sport=muscu_gym", exemple: "force", alt: "Les statistiques de musculation dans TITAN : la charge au développé couché monte." },
  escalade: { profil: "regulier", chemin: "/stats?sport=bouldering", exemple: "bloc", alt: "Les statistiques de bloc dans TITAN : la meilleure cotation monte." },
  seances: { profil: "regulier", chemin: "/journal", alt: "La liste des séances dans TITAN, tous sports mêlés." },
  saisie: { profil: "regulier", chemin: "/training?sport=running", alt: "La saisie d’une course dans TITAN : distance, durée et ressenti." },
  profil: { profil: "regulier", chemin: "/profile", alt: "Le profil dans TITAN : niveau, année et insignes." },
  reglages: { profil: "nouveau", chemin: "/reglages#confidentialite", haut: 100, ferme: true, alt: "Les réglages de confidentialité dans TITAN, tels qu’un compte neuf les trouve : rien n’est partagé." },
  progresTous: { profil: "regulier", chemin: "/stats", montagne: true, interne: true, alt: "Les statistiques de TITAN, tous sports, avec un portrait de montagne." },
  seancesTous: { profil: "regulier", chemin: "/journal", montagne: true, interne: true, alt: "Les séances de TITAN, tous sports, avec un portrait de montagne." },
  accueil: { montage: ["progresTous", "seancesTous"], alt: "Deux écrans de TITAN : les statistiques de tous les sports, devant la liste des séances." },
  progressEn: { application: "Progress?tab=stats", langue: "en", montagne: true, interne: true, alt: "Statistics for every sport in the TITAN app." },
  sessionsEn: { application: "Progress?tab=sessions", langue: "en", montagne: true, interne: true, alt: "The list of sessions in the TITAN app." },
  accueilEn: { montage: ["progressEn", "sessionsEn"], alt: "Two screens of the TITAN app: statistics for every sport, in front of the list of sessions." },
  baliseEn: { application: "Adventure", langue: "en", haut: 204, alt: "A beacon just lit in the TITAN app: the badge earned and the next place to reach." },
  saisieEn: { application: "SessionForm?sport=running", langue: "en", alt: "Logging a run in the TITAN app: distance, duration and effort." },
  reglagesEn: { application: "Privacy", langue: "en", ferme: true, alt: "The privacy settings in the TITAN app, as a new account finds them: nothing is shared." },
  fortschrittDe: { application: "Progress?tab=stats", langue: "de", montagne: true, interne: true, alt: "Statistiken aller Sportarten in der TITAN-App." },
  einheitenDe: { application: "Progress?tab=sessions", langue: "de", montagne: true, interne: true, alt: "Die Liste der Einheiten in der TITAN-App." },
  accueilDe: { montage: ["fortschrittDe", "einheitenDe"], alt: "Zwei Bildschirme der TITAN-App: die Statistiken aller Sportarten vor der Liste der Einheiten." },
  baliseDe: { application: "Adventure", langue: "de", haut: 190, alt: "Ein entzündetes Leuchtfeuer in der TITAN-App: das verdiente Abzeichen und das nächste Ziel." },
  saisieDe: { application: "SessionForm?sport=running", langue: "de", alt: "Einen Lauf in der TITAN-App eintragen: Distanz, Dauer und Gefühl." },
  reglagesDe: { application: "Privacy", langue: "de", ferme: true, alt: "Die Datenschutz-Einstellungen in der TITAN-App, wie ein neues Konto sie vorfindet: Nichts wird geteilt." },
};

export const PLACES = {
  "/": "accueil",
  "/en/": "accueilEn",
  "/en/#aventure": "baliseEn",
  "/de/": "accueilDe",
  "/de/#aventure": "baliseDe",
  "/fonctionnalites": "seances",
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
  "/aventures-sportives#mondes": "balise",
  "/motivation-sport": "planning",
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
const JOURNEE = 86400000;
/** Des séances d'exemple pour deux images : la force et l'escalade y progressent, et la phrase dit la même chose que sa courbe. Les profils
    partagés (tools/visual/profils.mjs) servent aussi aux essais et ne changent pas : chaque fonction rend une nouvelle liste. */
export const EXEMPLES = {
  /** Le développé couché, à la place des fentes bulgares, de 60 à 65 kg sur les trois mois montrés. */
  force: (histoire, now) => histoire.map((l) => {
    if (l.sport !== "muscu_gym") return l;
    const jours = (now - new Date(l.date)) / JOURNEE, kg = [[70, 57.5], [49, 60], [28, 62.5]].find(([j]) => jours > j)?.[1] ?? 65;
    const deja = l.details.exercises.some((e) => e.name === "Développé couché"), exercises = l.details.exercises.map((e) => {
      const couche = e.name === "Développé couché" || (!deja && e.name === "Fentes bulgares");
      return couche ? { ...e, name: "Développé couché", variant: "barre", weight: kg, volume: kg * e.totalReps, setRows: e.setRows.map((s) => ({ ...s, weight: kg })) } : e;
    });
    return { ...l, val: exercises.reduce((n, e) => n + e.volume, 0), details: { ...l.details, exercises } };
  }),
  /** Une séance de bloc par semaine, du 6a au 6c. [jours avant la capture, cotation, minutes] */
  bloc(histoire, now) {
    const modele = histoire.find((l) => l.sport === "bouldering");
    const seances = [[2, "6c", 105], [9, "6b+", 95], [16, "6b+", 90], [23, "6b", 100], [30, "6b+", 90], [37, "6b", 80], [44, "6b", 75], [51, "6a+", 80], [58, "6b", 70], [65, "6a+", 75], [72, "6a", 60], [79, "6a", 70]].map(([jours, cotation, minutes], k) => {
      const date = new Date(now - jours * JOURNEE).toISOString(), id = `00000000-0000-4000-8000-0000001100${String(k).padStart(2, "0")}`;
      return { ...modele, id, client_event_id: id, date, created_at: date, val: minutes, details: { ...modele.details, extras: { ...modele.details.extras, max_done: cotation }, performedAt: date, client_event_id: id, val1: minutes, val2: minutes, duration: minutes } };
    });
    return [...histoire.filter((l) => l.sport !== "bouldering"), ...seances].sort((a, b) => new Date(b.date) - new Date(a.date));
  },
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

/** L'écran que le sportif repousse plus bas au téléphone : il attend là-bas, et l'ordinateur, qui le voit d'emblée, le demande tout de suite. */
export function precharge(place) {
  const choix = PLACES[place], image = `/image/produit/${choix}`;
  return `<link rel="preload" as="image" media="(min-width: 980px)" href="${image}-petite.webp" imagesrcset="${image}-petite.webp ${PETITE.ecran}w, ${image}.webp ${LARGEUR * GRANDE}w" imagesizes="320px" fetchpriority="high">`;
}

/** Le côté d'un texte légal : les documents voisins, puis l'écran du produit ; celui des réglages mène au réglage lui-même. */
export function docSide(route, { nav, reglages }) {
  const image = ecran(route, { gabarit: "legal" }), lien = (PLACES[route] ?? PAR_DEFAUT.legal).startsWith("reglages");
  return `<aside class="pub-doc-cote">${nav}<figure>${image}${lien ? `<figcaption><a class="pub-link" href="/reglages#confidentialite">${reglages}</a></figcaption>` : ""}</figure></aside>`;
}
