// Les trois lieux où l'on entre dans l'archipel des Marées : des salles, une énigme, une trouvaille, un choix.
// Tout se joue sur l'appareil et ne coûte aucun Élan. On sort quand on veut, la visite reprend où elle s'était arrêtée. À la fin, le jeu envoie une seule
// action au moteur : { v: "parler", scene, choix }. Le serveur n'a donc rien de nouveau à apprendre.
// Une énigme est une petite machine sans hasard : un état de départ, des gestes, un but. preuve.mjs visite tous les états possibles.

const borne = (n, max) => Math.max(0, Math.min(max, n));

export const INTERIEURS = {
  epave: {
    lieu: "epave", scene: "epave", nom: "Le Grand Merci", minutes: 5, trouvaille: "registre", entree: "pont",
    son: "Le bois qui travaille, l’eau dans la cale, une bouteille qui roule.",
    salles: {
      pont: {
        nom: "Le pont", vue: "Tout penche à gauche. Une bouteille roule, cogne, recommence.",
        voir: [
          { id: "bouteille", nom: "La bouteille", dit: "Tu la cales du pied. Elle attend que tu regardes ailleurs." },
          { id: "cloche", nom: "La cloche du bord", dit: "Elle porte un nom : « Grand Merci ». Dessous, quelqu’un a gravé « de rien »." },
        ],
        vers: { dortoir: {}, cale: {} },
      },
      dortoir: {
        nom: "Le dortoir", vue: "Vingt hamacs. Dix-neuf sont défaits.",
        voir: [
          { id: "hamac", nom: "Le hamac bien plié", dit: "Celui-là n’a pas servi. Quelqu’un a passé la nuit debout." },
          { id: "mot", nom: "Le mot au mur", dit: "« Les barils sont mal rangés. On verra demain. »" },
        ],
        vers: { pont: {} },
      },
      cale: {
        nom: "La cale", vue: "Cinq barils ont roulé du même côté. Voilà pourquoi tout penche.", enigme: true,
        voir: [
          { id: "bottes", nom: "Le plus petit baril", dit: "Des bottes gauches. Les droites voyageaient sur un autre bateau, contre les voleurs." },
        ],
        vers: { pont: {}, couloir: { si: "gagne" } },
      },
      couloir: {
        nom: "Le couloir du fond", vue: "Le navire est droit. La porte coincée s’ouvre toute seule.",
        voir: [{ id: "portrait", nom: "Le portrait décroché", dit: "Une femme, les mains sur la barre. Elle a l’air d’attendre une réponse." }],
        vers: { cale: {}, cabine: {} },
      },
      cabine: {
        nom: "La cabine", vue: "Une table, deux tasses, un registre ouvert.", fin: true,
        voir: [{ id: "tasse", nom: "La tasse pleine", dit: "Quelqu’un était trop pressé pour la finir. Ou pour la commencer." }],
        vers: { couloir: {} },
      },
    },
    enigme: {
      but: "Redresser le navire.",
      regle: "Chaque baril porte des entailles : son poids. Il en faut autant des deux côtés.",
      depart: { droite: [] },
      gestes: Object.fromEntries([1, 2, 3, 4, 6].map((poids) => [`baril-${poids}`, {
        nom: `Rouler le baril à ${poids} ${poids > 1 ? "entailles" : "entaille"}`,
        faire: (e) => ({ droite: e.droite.includes(poids) ? e.droite.filter((x) => x !== poids) : [...e.droite, poids].sort((a, b) => a - b) }),
      }])),
      gagne: (e) => e.droite.reduce((t, x) => t + x, 0) === 8,
      dire: (e) => { const d = e.droite.reduce((t, x) => t + x, 0); return d === 8 ? "La bouteille s’arrête. Le navire soupire et se redresse." : d > 8 ? "Maintenant, tout penche à droite. La bouteille est ravie." : d >= 5 ? "Ça penche encore à gauche. À peine." : "Ça penche à gauche."; },
      indices: ["Compte toutes les entailles. Il y en a seize.", "Il en faut huit de chaque côté.", "Le plus lourd va bien avec celui qui en porte deux."],
    },
  },

  phare: {
    lieu: "phare", scene: "phare", nom: "Le phare qui respire", minutes: 4, trouvaille: "chiffon", entree: "bas",
    son: "Un tic-tac lent, le vent dans l’escalier, la chaîne qui remonte.",
    salles: {
      bas: {
        nom: "En bas", vue: "Deux paires de bottes près de la porte. La petite est encore mouillée.",
        voir: [
          { id: "bottes", nom: "Les petites bottes", dit: "Du sable frais. Pourtant, personne ne vit ici." },
          { id: "carnet", nom: "Le carnet de Solenne", dit: "« Remonter la lampe chaque soir. Sinon elle s’arrête à l’aube. » La page suivante est blanche." },
        ],
        vers: { escalier: {} },
      },
      escalier: {
        nom: "L’escalier", vue: "Cent vingt marches. Un trait de craie toutes les vingt, à hauteur de genou.",
        voir: [{ id: "craie", nom: "Les traits de craie", dit: "Un bateau, un crabe, un soleil. Quelqu’un s’assoit ici, et dessine." }],
        vers: { bas: {}, poids: {} },
      },
      poids: {
        nom: "La salle du poids", vue: "Un gros poids pend à une chaîne. En descendant, il fait tourner la lampe.", enigme: true,
        voir: [{ id: "coussin", nom: "Le coussin sur la manivelle", dit: "Il a été recousu trois fois, avec du fil bleu." }],
        vers: { escalier: {}, lanterne: { si: "gagne" } },
      },
      lanterne: {
        nom: "La lanterne", vue: "Sept secondes de nuit, deux de lumière. D’ici, on voit l’Aube.", fin: true,
        voir: [{ id: "vitre", nom: "La vitre du nord", dit: "Deux traces de front, côte à côte. Une haute, une plus basse." }],
        vers: { poids: {} },
      },
    },
    enigme: {
      but: "Monter le poids jusqu’en haut.",
      regle: "Un tour le monte de deux crans. Après trois tours, tes bras veulent une pause. Sans le frein, il redescend.",
      depart: { poids: 1, bras: 3, frein: false },
      gestes: {
        tourner: { nom: "Tourner", si: (e) => !e.frein && e.bras > 0, sinon: (e) => (e.frein ? "Le frein est mis. La manivelle ne bouge pas." : "Tes bras disent non. Poliment."), faire: (e) => ({ ...e, poids: borne(e.poids + 2, 9), bras: e.bras - 1 }) },
        frein: { nom: "Mettre ou lâcher le frein", faire: (e) => ({ ...e, frein: !e.frein }) },
        pause: { nom: "Faire une pause", faire: (e) => ({ ...e, bras: 3, poids: e.frein ? e.poids : borne(e.poids - 4, 9) }) },
      },
      gagne: (e) => e.poids === 9,
      dire: (e) => (e.poids === 9 ? "Clac. Le poids est en haut. Au-dessus, la lampe repart." : e.frein ? "Le frein tient. Le poids ne bouge plus." : e.bras === 0 ? "Tes bras tirent. Le poids aussi, de l’autre côté." : e.poids === 0 ? "Le poids touche le sol." : "La chaîne grince. Elle tient."),
      indices: ["Il faut quatre tours. Tes bras en ont trois.", "Une pause sans le frein, et tout redescend.", "Trois tours, le frein, une pause. Puis lâche le frein et tourne."],
    },
  },

  grotte: {
    lieu: "grotte", scene: "grotte", nom: "La grotte bleue", minutes: 4, trouvaille: "pigment", entree: "bouche",
    son: "Des gouttes, très espacées. L’eau qui monte fait taire les gouttes.",
    salles: {
      bouche: {
        nom: "L’entrée", vue: "La lumière passe sous l’eau et ressort bleue. Tes mains aussi.",
        voir: [{ id: "marques", nom: "Les traits sur le mur", dit: "Des hauteurs d’eau, avec des dates. L’encre a coulé." }],
        vers: { bassin: {} },
      },
      bassin: {
        nom: "Le bassin", vue: "Une corniche, bien trop haute. En dessous, un tronc flotte tranquillement.", enigme: true,
        voir: [
          { id: "tronc", nom: "Le tronc", dit: "Il monte avec l’eau. Il a l’air de s’y être fait." },
          { id: "vannes", nom: "Les deux vannes", dit: "Une fait entrer la mer, l’autre la raccompagne." },
        ],
        vers: { bouche: {}, corniche: { si: "gagne" } },
      },
      corniche: {
        nom: "La corniche", vue: "D’ici, le bassin est tout petit. Le tronc attend en bas, comme un chien.",
        voir: [{ id: "pas", nom: "Le bord", dit: "De grands pas s’arrêtent au bord. L’eau était trop basse. Il n’a pas attendu." }],
        vers: { bassin: {}, fond: {} },
      },
      fond: {
        nom: "La chambre du fond", vue: "Tout le mur est bleu. Pas peint. Bleu.", fin: true,
        voir: [{ id: "mur", nom: "Le mur", dit: "Il est tiède, comme une pierre au soleil. Il n’y a pas de soleil." }],
        vers: { corniche: {} },
      },
    },
    enigme: {
      but: "Amener le tronc à la hauteur de la corniche.",
      regle: "La première vanne ajoute trois marches d’eau. La seconde en retire deux. La corniche est à la quatrième, le bassin déborde à six.",
      depart: { eau: 0 },
      gestes: {
        entrer: { nom: "Faire entrer la mer", si: (e) => e.eau + 3 <= 5, sinon: () => "La vanne résiste. Le bassin est presque plein.", faire: (e) => ({ eau: e.eau + 3 }) },
        sortir: { nom: "Faire sortir la mer", si: (e) => e.eau >= 2, sinon: () => "Il n’y a plus assez d’eau à faire sortir.", faire: (e) => ({ eau: e.eau - 2 }) },
      },
      gagne: (e) => e.eau === 4,
      dire: (e) => ["Le bassin est vide. Le tronc repose sur le sable.", "Une marche d’eau. Le tronc se dandine.", "Deux marches d’eau.", "Trois marches. La corniche est juste au-dessus de tes doigts.", "Quatre marches. Le tronc touche la corniche, tout doucement.", "Cinq marches. La corniche est sous l’eau."][e.eau],
      indices: ["Une seule vanne ne suffit pas.", "Trop haut ? Fais redescendre un peu.", "Entrer, sortir, entrer."],
    },
  },
};

export const COMMUN = { entrer: "Entrer", sortir: "Sortir. Tout reste en place", indice: "Un indice", reprendre: "Reprendre la visite", trouve: "Tu as trouvé : {objet}" };

/* -------------------------------------------------- le petit moteur des visites : sans hasard, sans horloge, sans réseau */
export const debut = (i) => ({ salle: i.entree, gagne: false, enigme: i.enigme.depart });
/** Tout ce que l'on peut faire maintenant. « finir » attend un des deux choix de la scène. */
export function possibles(i, e) {
  const s = i.salles[e.salle], out = Object.entries(s.vers).filter(([, p]) => !p.si || e.gagne).map(([vers]) => ({ t: "aller", vers }));
  if (s.enigme && !e.gagne) for (const [id, g] of Object.entries(i.enigme.gestes)) if (!g.si || g.si(e.enigme)) out.push({ t: "geste", id });
  if (s.fin) out.push({ t: "finir" });
  return out;
}
export function jouer(i, e, a) {
  if (!possibles(i, e).some((p) => p.t === a.t && p.vers === a.vers && p.id === a.id)) throw new Error("VISITE_REFUS");
  if (a.t === "aller") return { ...e, salle: a.vers };
  if (a.t === "geste") { const enigme = i.enigme.gestes[a.id].faire(e.enigme); return { ...e, enigme, gagne: i.enigme.gagne(enigme) }; }
  return { ...e, finie: true };
}
