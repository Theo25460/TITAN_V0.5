// Tous les nombres de la vague, au même endroit. Ce sont des valeurs d'essai : les vraies viendront de la session progression, et ne changeront que ce fichier.
export const VAGUE = {
  // combien d'ombres : la première vague, ce que chaque vague ajoute, et le plus grand nombre
  premiere: 8, plus: 2, plafond: 40,
  // ce que la tour arrête selon son niveau, jusqu'où elle voit (mètres), à quelle vitesse le faisceau tourne (mètres par seconde), combien de faisceaux
  tour: { 1: { arrete: 6, portee: 17, vitesse: 7, faisceaux: 1 }, 2: { arrete: 14, portee: 23, vitesse: 10, faisceaux: 1 }, 3: { arrete: 30, portee: 30, vitesse: 13, faisceaux: 2 } },
  // les pièges : le prix en pièces, et combien d'ombres ils retiennent assez longtemps pour que la tour les arrête. Un seul usage par vague
  pieges: { clochettes: { prix: 10, retient: 1 }, lanternes: { prix: 20, retient: 2 }, braises: { prix: 30, retient: 3 } },
  // la grande ombre mène une vague sur quatre
  grande: 4,
  // ce que font celles qui passent, dans l'ordre ; au-delà, elles tournent autour du feu et se défont au matin
  degats: ["lanterne", "auberge", "lanterne", "tour", "lanterne", "lanterne"],
  // les bois envoient aussi des ombres à partir de cette vague, si le rempart est debout
  bois: 6,
};
export const nombre = (n) => Math.min(VAGUE.plafond, VAGUE.premiere + VAGUE.plus * (n - 1));
// ce qui passe : tout ce que ni la tour ni les pièges n'arrêtent. La phrase du début dit donc toujours vrai
export const passent = (n, niveau, retenues = 0) => Math.max(0, nombre(n) - VAGUE.tour[niveau].arrete - retenues);
export const grande = (n) => n % VAGUE.grande === 0;
