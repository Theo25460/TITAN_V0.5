/* Ce que le prototype du village sait déjà montrer (claude/vrai-jeu et claude/finition-visuelle, relevé le 29/12/2026). Le reste demande du dessin.
   À mettre à jour quand un geste, un objet ou une personne arrive : les listes de travail se recalculent toutes seules. */
export const GESTES = ["debout", "parler", "marche", "course", "porte", "seau", "assis", "raconte", "pencher", "marteau", "fendre", "balayer", "pecher", "saluer", "joie", "abri", "guette", "ouvrage", "etendre", "manivelle", "tirer", "outil", "outil_marche"];
export const OBJETS = ["hache", "marteau", "balai", "louche", "canne", "baton", "seau", "panier", "poutre", "pierre", "gerbe", "linge", "casserole", "beche", "rame", "cahier", "lanterne", "pommes", "pain"];
export const PERSONNES = ["isaure", "joren", "marthe", "lison", "tomaz", "odile", "sacha", "gil", "anselme"];
export const BATIS = ["puits", "auberge", "tour"];
/** Le prototype n'a qu'une lumière, celle du matin, et un seul temps, le beau. */
export const HEURES = ["matin", "jour"], TEMPS = ["soleil", "nuages", "vent"];

/** Ce qu'il faut encore dessiner pour montrer une chose. Une liste vide : faisable aujourd'hui. qui : les personnes choisies, quand la chose en laisse le choix. */
export function aDessiner(m, qui = m.qui || []) {
  const L = m.dessin ? [m.dessin] : [];
  for (const q of qui) if (!PERSONNES.includes(q)) L.push(`personne : ${q}`);
  if (m.batiment && !BATIS.includes(m.batiment)) L.push(`bâtiment : ${m.batiment}`);
  if (m.heure && !HEURES.includes(m.heure)) L.push(`lumière : ${m.heure}`);
  if (m.temps && !TEMPS.includes(m.temps)) L.push(`temps : ${m.temps}`);
  return L;
}
