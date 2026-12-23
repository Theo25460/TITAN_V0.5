/* TITAN · Les textes des écrans Web connectés, en français (PLT-07). Un écran n'écrit aucun texte lui-même : il demande une clé.
   Le Web connecté reste en français ; ce fichier unique suffit à préparer une autre langue. Règles d'écriture : une phrase, douze
   mots ; tutoiement ; aucune règle de calcul ; rien quand tout va bien (docs/human-design-iii/09, « Écriture »). */
(function (root) {
  "use strict";
  const TEXTES = {
    commun: {
      fermer: "Fermer",
      retour: "Retour",
      annuler: "Annuler",
      reessayer: "Réessayer",
      toutVoir: "Tout voir",
      chargement: "Chargement",
      periode: "Période",
      valeur: "Valeur",
      aucuneMesure: "Aucune mesure",
      sport: "Sport",
    },
    ressenti: {
      titre: "Ressenti",
      vide: "À régler",
      valeur: "{n}, {nom}",
      noms: ["très facile", "très facile", "facile", "facile", "soutenu", "soutenu", "dur", "dur", "maximal", "maximal"],
    },
    serie: {
      derniere: "Dernière fois",
      kilos: "kg",
      repetitions: "reps",
      numero: "Série",
      charge: "Charge de la série {n}, en kilos",
      nombre: "Répétitions de la série {n}",
      faite: "Série {n} faite",
    },
    semaine: {
      nom: "Ta semaine",
      aujourdhui: "aujourd’hui",
      fait: "fait",
      prevu: "prévu",
      repos: "repos",
    },
    etats: {
      attente: { un: "{n} séance en attente", plusieurs: "{n} séances en attente" },
      horsLigne: "Hors ligne",
    },
  };

  /** « etats.attente » et { n: 2 } donnent « 2 séances en attente ». Une clé inconnue s'affiche telle quelle : elle se voit.
      @param {string} cle @param {Record<string, string | number>} [valeurs] */
  function texte(cle, valeurs = {}) {
    let v = String(cle).split(".").reduce((o, k) => (o && typeof o === "object" ? o[k] : undefined), /** @type {any} */ (TEXTES));
    if (v && typeof v === "object" && "plusieurs" in v) v = Math.abs(Number(valeurs.n)) >= 2 ? v.plusieurs : v.un;
    if (typeof v !== "string") return String(cle);
    return v.replace(/\{(\w+)\}/g, (m, k) => (k in valeurs ? String(valeurs[k]) : m));
  }

  root.TITAN_TEXTES = TEXTES;
  root.titanTexte = texte;
  if (typeof module !== "undefined") module.exports = { TEXTES, texte };
})(typeof window === "undefined" ? globalThis : window);
