/* TITAN · Le dessin de chaque grade et de chaque insigne : la même table pour le site et pour l'application. Elle ne dit pas ce qui est
   gagné : le serveur et le journal le disent. Elle dit seulement quel fichier va avec quel identifiant. */
(function (root) {
  "use strict";
  const GRADES = ["eclaireur", "explorateur", "sentinelle", "gardien", "champion", "titan", "legende"];
  const MONDES = ["aube", "marees", "forge", "aurores"];
  const suite = (/** @type {string} */ nom, /** @type {number[]} */ pas) => pas.map((n) => `${nom}-${n}`);
  const CLES = [
    ...MONDES.flatMap((m) => suite(m, [1, 2, 3, 4, 5, 6, 7, 8, 9])),
    ...suite("seances", [1, 10, 25, 50, 100, 200, 365, 500, 1000]), ...suite("heures", [10, 25, 50, 100, 250, 500, 1000]),
    ...suite("distance", [50, 100, 200, 300, 500]), ...suite("duree", [4, 8, 12, 24]), ...suite("denivele", [1000, 3000, 5000, 8848]),
    "expedition", "semaine", "mois", "tenue", "record",
  ];
  /** Le dessin à plat : i le dessin, a l'accent, e l'encre du signe. Un insigne d'aventure prend la couleur de son monde. */
  const COULEURS = { commun: { i: "#E6EAE7", a: "#F0B557", e: "#0B1014" }, mondes: { aube: "#5FCB9B", marees: "#58B9DC", forge: "#F08A4B", aurores: "#A98BF2" } };
  /** @type {Record<string, string>} */
  const FAMILLES = { distance: "distance", elevation: "denivele", duration: "duree" };

  /** L'insigne d'un identifiant du produit, « » quand il n'en a pas : un titre (« chapter:aube:3 », « exp:… »), une étape de la carrière
      (« sessions:50 », « hours:25 », « single:bike:100 »), une longue sortie (« endurance:duration:8 »).
      @param {unknown} id @returns {string} */
  function cle(id) {
    const [genre, a, b] = String(id ?? "").split(":");
    const nom = genre === "chapter" ? `${a}-${b}` : genre === "exp" && a ? "expedition" : genre === "sessions" ? `seances-${a}` : genre === "hours" ? `heures-${a}`
      : genre === "single" && a === "bike" ? `distance-${b}` : genre === "endurance" ? `${FAMILLES[String(a)]}-${b}` : "";
    return CLES.includes(nom) ? nom : "";
  }
  const api = { GRADES, MONDES, CLES, COULEURS, cle };
  /** @type {any} */ (root).TitanInsignes = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
