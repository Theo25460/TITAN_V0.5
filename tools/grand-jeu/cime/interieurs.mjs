// La seule visite de la Cime : bâtir le mur, pierre par pierre. Même petit moteur que partout (commun/visites.mjs).
// L'énigme est la vraie règle des murs en pierre : ne jamais mettre deux joints l'un au-dessus de l'autre. Le premier rang est posé, celui d'Aurel.
// Aucune pierre n'est jamais perdue ni mal posée pour de bon : une pierre qui ne tient pas revient dans la main.
const LARGE = { porte: 3, anneau: 2, brique: 1, plate: 2 }, JOINTS = [2, 5];
const somme = (l) => l.reduce((t, id) => t + LARGE[id], 0);
const tient = (e, id) => !e.poses.includes(id) && !JOINTS.includes(somme(e.poses) + LARGE[id]);
const pierre = (id, nom, glisse) => ({ nom: `Poser ${nom}`, si: (e) => tient(e, id), sinon: (e) => (e.poses.includes(id) ? "Elle est déjà dans le mur." : glisse), faire: (e) => ({ poses: [...e.poses, id] }) });

export const INTERIEURS = {
  mur: {
    lieu: "sommet", scene: "mur", nom: "Le mur", minutes: 5, trouvaille: null, entree: "plat",
    son: "Le vent. Puis des pierres qu’on pose. À la fin, plus de vent.",
    salles: {
      plat: {
        nom: "Le côté du vent", vue: "Il n’y a rien. Pas un arbre, pas une trace de feu. Il fait froid.",
        voir: [
          { id: "sol", nom: "Le sol", dit: "L’herbe est toute neuve. Personne ne s’est jamais assis dessus." },
          { id: "vent", nom: "Le vent", dit: "Il vient toujours du même côté. C’est déjà ça." },
        ],
        vers: { pierres: {} },
      },
      pierres: {
        nom: "Les pierres", vue: "Aurel a défait son tas. Ses trois pierres font maintenant une ligne.", enigme: true,
        voir: [
          { id: "ligne", nom: "La ligne d’Aurel", dit: "Une petite, deux grandes. « Un tas, on passe à côté. Une ligne, on se met derrière. »" },
          { id: "joints", nom: "Les traits entre les pierres", dit: "Le vent passe par là, en sifflant un peu." },
        ],
        vers: { plat: {}, abri: { si: "gagne" } },
      },
      abri: {
        nom: "Derrière le mur", vue: "On s’entend parler. On s’entend même se taire.", fin: true,
        voir: [
          { id: "herbe", nom: "L’herbe", dit: "Elle est déjà couchée à cinq endroits. Le sixième est pour toi." },
          { id: "place", nom: "La place vide", dit: "Il en reste une, à côté d’Aurel. Personne ne s’y met." },
        ],
        vers: { pierres: {} },
      },
    },
    enigme: {
      but: "Poser les quatre pierres des gardiens, puis la tienne.",
      regle: "Une pierre doit toujours couvrir un trait. Deux traits l’un sur l’autre, et le mur s’ouvre.",
      depart: { poses: [] },
      gestes: {
        porte: pierre("porte", "la pierre de la porte", "Elle penche. Le mur penche avec."),
        anneau: pierre("anneau", "la pierre à l’anneau", "Les deux traits se suivent. Elle glisse, et l’anneau tinte."),
        brique: pierre("brique", "la brique", "Elle tombe. Elle est encore chaude."),
        plate: pierre("plate", "la pierre plate", "Un trait sur un trait. Elle revient dans tes mains."),
        reprendre: { nom: "Reprendre la dernière", si: (e) => e.poses.length > 0 && !e.poses.includes("tienne"), sinon: (e) => (e.poses.length ? "Le mur est fini. Tout le monde s’y appuie déjà." : "Rien n’est encore posé."), faire: (e) => ({ poses: e.poses.slice(0, -1) }) },
        tienne: { nom: "Poser la tienne", si: (e) => e.poses.length === 4, sinon: (e) => (e.poses.length > 4 ? "Elle est posée. Tout en haut, au milieu." : "Garde-la pour la fin. Elle ferme le mur."), faire: (e) => ({ poses: [...e.poses, "tienne"] }) },
      },
      gagne: (e) => e.poses.includes("tienne"),
      dire: (e) => ["Le premier rang est là. Le vent passe au-dessus.", "Une pierre tient. Aurel retient sa respiration.", "Deux pierres. Le vent cherche un autre passage.", "Trois pierres. Il reste un trou de la taille d’un pain.", "Le rang est complet. Il manque une pierre, au milieu.", "Huit pierres. Le vent fait le tour, et s’en va."][e.poses.length],
      indices: ["Regarde où tombe le bout de la pierre.", "Commence par la plus grosse, ou par la plus petite.", "La grosse, la brique, puis les deux autres."],
    },
  },
};
