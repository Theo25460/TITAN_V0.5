// Fantin, l'aventurier, et ses cinq quêtes de sport. Données et règles pour F32, sans écran ni serveur.
//   - Une quête compte des JOURS actifs (dix minutes notées ou plus), jamais un sport, une distance, une vitesse, une durée longue ou un lieu.
//   - Elle demande au plus le rythme habituel de la personne, et jamais plus de trois jours dans une semaine.
//   - Aucune date limite, aucun compte à rebours. Une pause la fige. Un jour fait reste fait.
//   - Dire non ne coûte rien. Fantin repasse avec une autre idée, sans parler de la première.
//   - La récompense est affichée avant d'accepter : quelques pièces et un petit signe. Jamais d'Élan : ses règles ne changent pas.
export const MINUTES = 10;

export const FANTIN = {
  nom: "Fantin, aventurier", nuit: "Il dort à l’auberge une semaine sur deux.",
  manie: "Il raconte de grandes aventures. Elles rétrécissent à la première question.",
  manque: "Il n’a jamais fini un récit. Il lui faut quelqu’un pour la fin.",
  bonjour: ["J’ai traversé la mer à la nage.", "Bon. J’ai traversé une flaque. Mais avec un sac."],
  refus: "Pas de souci. J’ai du pain, j’attends.", pause: "Je garde ta place. Je mange ta part de pain, par contre.",
};

/** habitude : jours actifs d'une semaine ordinaire (la médiane des semaines récentes, zéros exclus), entre 1 et 3 pour nous. */
export const demande = (habitude) => Math.max(1, Math.min(3, Math.floor(habitude || 1)));

const lundi = (j) => Math.floor(j / 7);
/** Chaque « fait » reçoit la liste triée des jours actifs depuis l'acceptation (numéros de jour, pauses comprises) et rend [atteint, voulu]. */
export const QUETES = {
  compagnie: {
    nom: "Trois fois ensemble", pour: () => true, pieces: "petit", signe: "Un lieu caché sur la carte : la crique aux bouteilles",
    offre: ["Trois sorties avec moi, et je te montre un passage.", "Où tu veux. Je porte le pain."],
    aide: "Trois jours actifs, au rythme que tu veux.",
    chaque: ["Un. J’ai noté « tempête ». Il y avait du vent.", "Deux. Je raconte déjà qu’on était cent."],
    fin: ["Trois. Viens, c’est derrière le rocher.", "Il y a une crique. Des bouteilles vides, et un mot : « Bien vu. »"],
    fait: (jours) => [Math.min(3, jours.length), 3],
  },
  repos: {
    nom: "Un jour sur deux", pour: (h) => h >= 2, pieces: "petit", signe: "Un hamac sous l’auvent de l’auberge",
    offre: ["Le vrai voyage de Fantin : marcher, dormir, marcher.", "Au milieu, on ne fait rien. J’ai beaucoup d’expérience."],
    aide: "Un jour actif, un jour sans rien, un jour actif. La pause peut durer.",
    chaque: ["Bien. Demain, on ne fait rien. J’ai prévu un programme."],
    fin: ["Voilà. Au milieu, j’ai regardé un mur.", "C’était un très beau mur. Je le mets dans le récit."],
    // Un jour actif, au moins un jour sans séance, puis un autre jour actif.
    fait: (jours) => [jours.length === 0 ? 0 : jours.some((j) => j - jours[0] >= 2 && !jours.includes(j - 1)) ? 2 : 1, 2],
  },
  minuscule: {
    nom: "La plus petite aventure", pour: () => true, pieces: "petit", signe: "Le chapeau de Fantin, accroché chez toi",
    offre: ["Il me faut une aventure de dix minutes.", "J’ai déjà la grande. Personne n’a le temps de l’écouter."],
    aide: "Un jour actif. Dix minutes suffisent.",
    chaque: [],
    fin: ["Dix minutes ! Et il s’est passé quelque chose ?", "Je vais dire qu’il y avait un ours."],
    fait: (jours) => [Math.min(1, jours.length), 1],
  },
  retour: {
    nom: "L’histoire en deux parties", pour: () => true, pieces: "petit", signe: "Un succès : « À suivre »",
    offre: ["Je raconte toujours mal les fins. Alors on coupe en deux.", "Une partie maintenant. L’autre une prochaine semaine."],
    aide: "Un jour actif, puis un autre, une autre semaine.",
    chaque: ["Bien. On s’arrête là. Tout le monde veut savoir la suite."],
    fin: ["Deuxième partie. Le héros revient.", "Où il était, ça le regarde. On mange."],
    fait: (jours) => [Math.min(2, new Set(jours.map(lundi)).size), 2],
  },
  parole: {
    nom: "C’est toi qui dis combien", pour: () => true, pieces: "petit", signe: "Une page de Fantin dans l’Atlas, écrite par toi",
    offre: ["Dis un nombre. Je m’y tiens, et toi aussi.", "Un, c’est un nombre. J’ai vérifié."],
    aide: "Tu choisis le nombre de jours actifs. Aucune date.",
    chaque: ["Je coche. J’adore cocher."],
    fin: ["Le compte est bon. On ne me fait jamais ça.", "D’habitude, le nombre, c’est moi qui le change à la fin."],
    choix: (h) => Array.from({ length: demande(h) }, (_, i) => i + 1),
    fait: (jours, n) => [Math.min(n, jours.length), n],
  },
};
/** Les quêtes que Fantin peut proposer à cette personne. Il en propose une à la fois, jamais deux fois la même de suite. */
export const proposables = (habitude) => Object.keys(QUETES).filter((id) => QUETES[id].pour(habitude));
/** Où en est une quête. « pauses » : des intervalles [début, fin] ; un jour noté pendant une pause compte quand même. */
export function etat(id, accepte, seances, n = 1) {
  const minutes = new Map();
  for (const s of seances) if (s.jour >= accepte) minutes.set(s.jour, (minutes.get(s.jour) || 0) + s.minutes);
  const jours = [...minutes].filter(([, m]) => m >= MINUTES).map(([j]) => j).sort((a, b) => a - b), [atteint, voulu] = QUETES[id].fait(jours, n);
  return { atteint, voulu, finie: atteint >= voulu };
}
