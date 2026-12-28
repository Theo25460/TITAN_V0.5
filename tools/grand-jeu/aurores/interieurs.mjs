// Les trois lieux où l'on entre dans les Aurores. Même petit moteur que partout (commun/visites.mjs). Trois énigmes encore différentes :
// la bibliothèque est un fichier où chaque fiche renvoie à d'autres, l'observatoire une lunette à tourner, la crevasse une conversation à remettre en route.
const FICHES = {
  passeurs: { nom: "Passeurs", dit: "« Voir Cime. Voir Traces. »", vers: ["cime", "traces"] },
  cime: { nom: "Cime", dit: "« Voir Haut. » Quelqu’un a ajouté : « Voir ailleurs. »", vers: ["haut", "passeurs"] },
  haut: { nom: "Haut", dit: "« Voir Cime. » On tourne un peu.", vers: ["cime"] },
  traces: { nom: "Traces", dit: "« Voir Neige. Voir Lièvre. »", vers: ["neige", "lievre"] },
  neige: { nom: "Neige", dit: "« Voir Froid. Voir Traces. » Puis, au crayon : « Voir dehors. »", vers: ["froid", "traces"] },
  froid: { nom: "Froid", dit: "« Voir Hiver. » La fiche est glacée.", vers: ["hiver"] },
  hiver: { nom: "Hiver", dit: "« Voir Neige. Voir Hermine. »", vers: ["neige", "hermine"] },
  lievre: { nom: "Lièvre", dit: "« Voir Animaux. » Un poil est collé dessus.", vers: ["animaux"] },
  animaux: { nom: "Animaux", dit: "« Voir Renard. Voir Hermine. » Il y en a pour toute une allée.", vers: ["renard", "hermine"] },
  renard: { nom: "Renard", dit: "« Déjà sorti. »", vers: ["animaux"] },
  hermine: { nom: "Hermine", dit: "« Blanche en hiver. Marche derrière les autres. » Allée du fond, entre hérisson et héron.", vers: [] },
};
const COTES = ["nord", "est", "sud", "ouest"], HAUTEURS = ["bas", "milieu", "haut"];
const VUES = {
  "nord-haut": "La Cime. Le bord de la lunette est usé, juste à cet endroit.", "nord-milieu": "Une pente. Quelque chose d’immense y est assis, et regarde vers toi.", "nord-bas": "Un parapluie fermé, contre une roche.",
  "est-haut": "Des étoiles. Il y en a trop pour en choisir une.", "est-milieu": "Le glacier. Tu le regardes, il fait semblant de rien.", "est-bas": "Un bout d’échelle, dans la neige.",
  "sud-haut": "La lune, de très près. Elle est cabossée.", "sud-milieu": "Une citadelle toute noire. Une fenêtre jaune, et quelqu’un qui épluche.", "sud-bas": "Un cercle de pas dans la neige. Au milieu, un creux. C’est le dessin.",
  "ouest-haut": "Du vert, qui bouge.", "ouest-milieu": "Une aiguille de roche. Un corbeau occupe la dernière marche.", "ouest-bas": "Des ombres. Il fait nuit, pourtant.",
};
// Ce que deux personnes se sont dit au bord, une nuit. Dans l'ordre.
const PHRASES = {
  dort: { nom: "« On dort ici ? »", ton: "une petite voix, essoufflée" }, encore: { nom: "« Non. Encore un col. »", ton: "une voix pressée" }, dernier: { nom: "« C’était le dernier, ça. »", ton: "la petite voix" },
  prochain: { nom: "« Alors le prochain. »", ton: "la voix pressée" }, nuit: { nom: "« Bonne nuit, alors. »", ton: "la petite voix, déjà loin" },
};
const ORDRE = Object.keys(PHRASES);
const justes = (e) => { let n = 0; while (n < e.dites.length && e.dites[n] === ORDRE[n]) n++; return n; };

export const INTERIEURS = {
  biblio: {
    lieu: "biblio", scene: "biblio", nom: "La bibliothèque gelée", minutes: 5, trouvaille: "carnet", entree: "vestibule",
    son: "La glace qui goutte dans un seau. Une chaise qu’on déplace avec beaucoup de précautions.",
    salles: {
      vestibule: {
        nom: "Le vestibule", vue: "Un portemanteau, un seau, une affiche : « Silence. Même en pensée. »",
        voir: [
          { id: "manteau", nom: "Le portemanteau", dit: "Un seul manteau. Il a gardé ses plis de magasin." },
          { id: "seau", nom: "Le seau", dit: "Une goutte toutes les dix secondes. Quelqu’un a noté l’heure de chacune." },
        ],
        vers: { fichier: {} },
      },
      fichier: {
        nom: "Le fichier", vue: "Mille petits tiroirs. Un seul est dégelé.", enigme: true,
        voir: [{ id: "regle", nom: "La règle du fichier", dit: "« Tout est rangé quelque part. Le reste est à côté. »" }],
        vers: { vestibule: {}, allee: { si: "gagne" } },
      },
      allee: {
        nom: "L’allée des animaux", vue: "De grands livres pris dans la glace. On voit des oreilles, des becs, une trompe.",
        voir: [
          { id: "herisson", nom: "Le volume Hérisson", dit: "Personne ne l’a jamais rangé du premier coup." },
          { id: "heron", nom: "Le volume Héron", dit: "Il est trop haut pour l’étagère. Il a plié les pattes." },
        ],
        vers: { fichier: {}, trou: {} },
      },
      trou: {
        nom: "Entre les deux", vue: "Un trou de la largeur d’une main. Il y a quelque chose au fond.", fin: true,
        voir: [{ id: "poussiere", nom: "La poussière", dit: "Il n’y en a pas. La glace n’est pas venue jusqu’ici non plus." }],
        vers: { allee: {} },
      },
    },
    enigme: {
      but: "Trouver qui fermait la marche.",
      regle: "Une fiche ne répond pas. Elle envoie vers une autre fiche.",
      depart: { fiche: "passeurs" },
      gestes: {
        ...Object.fromEntries(Object.entries(FICHES).map(([id, f]) => [id, { nom: `Voir ${f.nom}`, si: (e) => FICHES[e.fiche].vers.includes(id), sinon: () => "Cette fiche ne mène pas là.", faire: () => ({ fiche: id }) }])),
        refermer: { nom: "Refermer le tiroir", si: (e) => e.fiche !== "passeurs" && e.fiche !== "hermine", sinon: () => "Le tiroir est resté ouvert.", faire: () => ({ fiche: "passeurs" }) },
      },
      gagne: (e) => e.fiche === "hermine",
      dire: (e) => `${FICHES[e.fiche].nom}. ${FICHES[e.fiche].dit}`,
      indices: ["Vers le haut, on tourne en rond.", "Celle qui marche derrière regarde les traces.", "Traces, Lièvre, Animaux. Puis la dernière fiche."],
    },
  },

  observatoire: {
    lieu: "observatoire", scene: "observatoire", nom: "L’observatoire", minutes: 5, trouvaille: "dessin", entree: "escalier",
    son: "Le vent sur une coupole. À chaque tour de manivelle, le toit entier se racle la gorge.",
    salles: {
      escalier: {
        nom: "L’escalier", vue: "Il monte en colimaçon. Un petit gant gris a glissé sous une marche.",
        voir: [{ id: "gant", nom: "Le gant gris", dit: "Il est tout neuf, et beaucoup trop grand. Quelqu’un a essayé." }],
        vers: { coupole: {} },
      },
      coupole: {
        nom: "Sous la coupole", vue: "Une grande lunette, une manivelle, une fente dans le toit.", enigme: true,
        voir: [
          { id: "siege", nom: "Le siège", dit: "Il est réglé pour quelqu’un de grand. On a posé deux gros livres dessus." },
          { id: "mot", nom: "Le mot au crayon", dit: "« Il regarde toujours devant. J’ai regardé derrière, et en bas. »" },
        ],
        vers: { escalier: {}, bureau: { si: "gagne" } },
      },
      bureau: {
        nom: "Le bureau des cartes", vue: "En tournant, la coupole a dégagé une porte. Derrière, une table.",
        voir: [
          { id: "cartes", nom: "Les cartes", dit: "Toutes montrent la Cime. Aucune ne montre le même chemin." },
          { id: "regle", nom: "La règle", dit: "Elle est cassée en deux. Les deux morceaux sont bien droits." },
        ],
        vers: { coupole: {}, rebord: {} },
      },
      rebord: {
        nom: "Le bord de la fenêtre", vue: "Un rebord assez large pour s’asseoir. Un crayon mâché, une feuille pliée.", fin: true,
        voir: [
          { id: "vitre", nom: "La vitre", dit: "Quelqu’un y a tracé un rond avec le doigt. Puis un rond. Puis un rond." },
          { id: "plancher", nom: "Le plancher", dit: "Entre la porte et la table, il est creusé. L’autre faisait les cent pas." },
        ],
        vers: { bureau: {} },
      },
    },
    enigme: {
      but: "Voir ce qu’Aurel a dessiné.",
      regle: "La coupole ne tourne que si la lunette est levée à fond.",
      depart: { cote: 0, haut: 2 },
      gestes: {
        droite: { nom: "Tourner la coupole vers la droite", si: (e) => e.haut === 2, sinon: () => "La lunette cogne le bord. Il faut la relever.", faire: (e) => ({ ...e, cote: (e.cote + 1) % 4 }) },
        gauche: { nom: "Tourner la coupole vers la gauche", si: (e) => e.haut === 2, sinon: () => "La lunette cogne le bord. Il faut la relever.", faire: (e) => ({ ...e, cote: (e.cote + 3) % 4 }) },
        lever: { nom: "Lever la lunette", si: (e) => e.haut < 2, sinon: () => "Elle est déjà tout en haut.", faire: (e) => ({ ...e, haut: e.haut + 1 }) },
        baisser: { nom: "Baisser la lunette", si: (e) => e.haut > 0, sinon: () => "Plus bas, il y a tes pieds.", faire: (e) => ({ ...e, haut: e.haut - 1 }) },
      },
      gagne: (e) => COTES[e.cote] === "sud" && HAUTEURS[e.haut] === "bas",
      dire: (e) => VUES[`${COTES[e.cote]}-${HAUTEURS[e.haut]}`],
      indices: ["La Cime est au nord. Lis le mot au crayon.", "Derrière, c’est le sud. Tourne d’abord, baisse ensuite.", "Deux tours de manivelle, puis tout en bas."],
    },
  },

  crevasse: {
    lieu: "crevasse", scene: "crevasse", nom: "La crevasse aux mots gelés", minutes: 4, trouvaille: "tintement", entree: "corde",
    son: "Des voix très faibles, sans personne. L’une d’elles demande où est passé le sel.",
    salles: {
      corde: {
        nom: "Au bout de la corde", vue: "Une corniche étroite. Le mur est plein de petites bulles.",
        voir: [
          { id: "bulle", nom: "Une bulle", dit: "Tu souffles dessus. « …et surtout, ferme la porte. » C’est tout." },
          { id: "sac", nom: "Un sac coincé plus bas", dit: "Quarante lettres au sec. Tu remontes le sac avec la corde. Siv dira que c’est Ours." },
        ],
        vers: { bavards: {} },
      },
      bavards: {
        nom: "Le mur des bavards", vue: "Cinq morceaux de voix brillent côte à côte. Ils étaient ensemble.", enigme: true,
        voir: [{ id: "deux", nom: "Les deux voix", dit: "L’une est pressée. L’autre est petite, et s’arrête pour respirer." }],
        vers: { corde: {}, fond: { si: "gagne" } },
      },
      fond: {
        nom: "Le fond bleu", vue: "Tout est bleu. Un petit bruit tourne en rond, tout seul.", fin: true,
        voir: [{ id: "bleu", nom: "Le bleu", dit: "Ta main est bleue aussi. Ça partira." }],
        vers: { bavards: {} },
      },
    },
    enigme: {
      but: "Rendre la conversation à ceux qui l’ont eue.",
      regle: "Réchauffe les morceaux dans l’ordre. Un morceau mal placé reste muet.",
      depart: { dites: [] },
      gestes: {
        // Dans le désordre à l'écran : la première phrase n'est pas en haut de la liste.
        ...Object.fromEntries(["prochain", "nuit", "dort", "dernier", "encore"].map((id) => [id, { nom: PHRASES[id].nom, si: (e) => !e.dites.includes(id), sinon: () => "Celui-là est déjà posé.", faire: (e) => ({ dites: [...e.dites, id] }) }])),
        reprendre: { nom: "Reprendre le dernier morceau", si: (e) => e.dites.length > 0, sinon: () => "Rien n’est posé.", faire: (e) => ({ dites: e.dites.slice(0, -1) }) },
      },
      gagne: (e) => e.dites.join() === ORDRE.join(),
      dire: (e) => { const n = justes(e); return n === 5 ? "Les deux voix se répondent, puis s’en vont. Un passage s’ouvre dans la glace." : !e.dites.length ? "Le mur attend qu’on commence." : n === e.dites.length ? `On entend ${PHRASES[ORDRE[n - 1]].ton}. Puis on attend la réponse.` : n ? `${n > 1 ? `Les ${n} premiers morceaux sonnent` : "Le premier morceau sonne"}. Ensuite, plus rien.` : "Aucun son. Ça ne commence pas comme ça."; },
      indices: ["Quelqu’un pose une question. C’est souvent le début.", "Les deux voix parlent chacune leur tour. La petite commence.", "Dormir, encore un col, le dernier, le prochain, bonne nuit."],
    },
  },
};
