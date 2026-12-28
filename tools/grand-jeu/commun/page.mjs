// Les morceaux de page à lire qui se ressemblent d'une région à l'autre : les visites et les Effacés.
export const DEFENSES = { lumiere: "la lumière", bruit: "le bruit", eau: "l’eau", corde: "la corde" };

export function visitesALire(interieurs) {
  const l = ["", "## Les trois visites"];
  for (const i of Object.values(interieurs)) {
    l.push("", `### ${i.nom}, ${i.minutes} minutes`);
    for (const s of Object.values(i.salles)) l.push("", `**${s.nom}.** ${s.vue}`, "", ...s.voir.map((v) => `- ${v.nom} → ${v.dit}`));
    l.push("", `**L’énigme.** ${i.enigme.but} ${i.enigme.regle}`, "", ...i.enigme.indices.map((x, n) => `- Indice ${n + 1} : ${x}`));
  }
  return l;
}
export function effacesALire(effaces, quand) {
  const l = ["", "## Les trois Effacés"];
  for (const e of Object.values(effaces)) {
    if (!DEFENSES[e.faible]) throw new Error("défense inconnue");
    l.push("", `### ${e.nom}`, "", `${e.origine} ${e.geste}`, "", `- Taille : ${e.taille}. Point faible : ${DEFENSES[e.faible]}.`, `- Deux jours avant : ${e.approche.join(" / ")}`, `- Tour de guet, niveaux 1 à 3 : ${e.guet.join(" / ")}`, `- Il arrive : ${e.arrivee}`, `- Bonne défense : ${e.bien}`, `- Autre défense : ${e.mal}`, `- Ce qui casse : ${e.casse}`, `- Apaisé, quand ${quand(e)} : ${e.apaisement} ${e.apres.fait.join(" ")}`, `- Son : ${e.son}`);
  }
  return l;
}
/** Écrit les fichiers dessinés, ou vérifie seulement qu'ils sont à jour (--controle). */
export function ecrire(fichiers, ici, { readFileSync, writeFileSync }, argv = process.argv) {
  let vieux = 0;
  for (const [f, contenu] of Object.entries(fichiers)) {
    let avant = null;
    try { avant = readFileSync(ici(f), "utf8"); } catch { /* premier lancement */ }
    if (avant === contenu) continue;
    vieux++;
    if (argv.includes("--controle")) console.error(`${f} n'est plus à jour`);
    else { writeFileSync(ici(f), contenu); console.log(`écrit : ${f}`); }
  }
  if (argv.includes("--controle") && vieux) process.exit(1);
}
