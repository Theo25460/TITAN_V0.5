/* Images shipped inside the app, so the Adventure works offline. The worlds are four real massifs computed from open terrain
   (tools/relief/vue.py); the portraits come from assets/renaissance on the website. */
/* eslint-disable @typescript-eslint/no-require-imports */
export const worldImages: Record<string, number> = {
  valley: require("../../assets/relief/valley.webp"),
  archipelago: require("../../assets/relief/archipelago.webp"),
  forge: require("../../assets/relief/forge.webp"),
  aurora: require("../../assets/relief/aurora.webp"),
};
/** L'entrée : le lac d'Annecy et la Tournette, calculés depuis un relief ouvert (tools/relief/vue.py à la racine). */
export const vueEntree: number = require("../../assets/relief/entree.webp");
/** Le même lac, sans parcours : sur une fiche ou une image envoyée, un tracé passerait pour celui de la personne. */
export const vueLac: number = require("../../assets/relief/lac.webp");
export const guardianImages: Record<string, number> = {
  aube: require("../../assets/rpg/guardian-aube-s.webp"),
  marees: require("../../assets/rpg/guardian-marees-s.webp"),
  forge: require("../../assets/rpg/guardian-forge-s.webp"),
  aurores: require("../../assets/rpg/guardian-aurores-s.webp"),
};
export const avatarImages: Record<string, number> = {
  scout: require("../../assets/rpg/scout-s.webp"),
  ranger: require("../../assets/rpg/ranger-s.webp"),
  keeper: require("../../assets/rpg/keeper-s.webp"),
  artisan: require("../../assets/rpg/artisan-s.webp"),
  navigator: require("../../assets/rpg/navigator-s.webp"),
  sentinel: require("../../assets/rpg/sentinel-s.webp"),
  fox: require("../../assets/portraits/fox-s.webp"),
  campfire: require("../../assets/portraits/campfire-s.webp"),
  mill: require("../../assets/portraits/mill-s.webp"),
  memory_tree: require("../../assets/portraits/memory_tree-s.webp"),
  watchtower: require("../../assets/portraits/watchtower-s.webp"),
};
export const heroImage: number = require("../../assets/rpg/hero-small.webp");
