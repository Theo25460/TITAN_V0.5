/* TITAN · Les clés publiques du Carnet scellé (mission F21). Une clé publique relit un sceau, elle ne permet pas d'en fabriquer un : elle a sa
   place ici. La clé secrète n'existe que chez Netlify (docs/human-design-iii/PUBLICATION.md) et n'entre jamais dans ce dépôt.
   Tant que la liste est vide, TITAN ne scelle rien : l'export marche et dit que le fichier n'est pas scellé.

   { id, publique, jusque?, perdue? }
   - id : les 16 premiers caractères du SHA-256 de la clé publique ; il est écrit dans chaque carnet ;
   - publique : 32 octets en base64url. tools/carnet-cle.mjs écrit cette ligne ;
   - jusque : la date où une nouvelle clé l'a remplacée. Les carnets signés avant restent bons, une date plus tardive est refusée ;
   - perdue: true : la clé secrète a fui. Ses carnets se lisent toujours, mais TITAN ne garantit plus rien.
   Une ligne ne se retire jamais : les anciens carnets en ont besoin. */
(function (root) {
  "use strict";
  /** @type {{ id: string, publique: string, jusque?: string, perdue?: boolean }[]} */
  const CLES = [];
  /** @type {any} */ (root).TitanCarnetCles = CLES;
  if (typeof module !== "undefined" && module.exports) module.exports = CLES;
})(typeof window !== "undefined" ? window : globalThis);
