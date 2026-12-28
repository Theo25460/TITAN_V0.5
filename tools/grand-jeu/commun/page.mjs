// Les morceaux de page à lire qui se ressemblent d'une région à l'autre.
export const DEFENSES = { lumiere: "la lumière", bruit: "le bruit", eau: "l’eau", corde: "la corde" };

const SAVOIRS = { "savoir.parole.1": "avec le savoir Parole", "savoir.parole.3": "Parole, rang 3", "savoir.traversee.3": "Traversée, rang 3", "savoir.ouvrage.1": "avec le savoir Ouvrage" };
const AILLEURS = { "aube:ouvrage.pont=pierre": "si le pont de l’Aube est en pierre", "aube:ouvrage.pont=cordes": "si le pont de l’Aube est en cordes",
  "aube:scene.lettres=donner": "si Isaure a reçu les lettres", "!aube:scene.lettres=donner": "si Isaure n’a pas reçu les lettres", "aube:scene.lettres=bruler": "si les lettres ont été brûlées", "!aube:scene.lettres": "si les lettres n’ont pas été trouvées toutes les trois",
  "aube:scene.cave=garder": "si l’autre moufle est restée dans le sac", "!aube:scene.cave=garder": "si l’autre moufle n’est pas dans le sac",
  "aube:scene.firmin": "si on a trouvé son nom", "!aube:scene.firmin": "si on n’a pas trouvé son nom", "marees:scene.armande": "si on a trouvé son nom", "!marees:scene.armande": "si on n’a pas trouvé son nom",
  "obsidienne:scene.basile": "si on a trouvé son nom", "!obsidienne:scene.basile": "si on n’a pas trouvé son nom", "aurores:scene.sentinelle": "si on a trouvé son nom", "!aurores:scene.sentinelle": "si on n’a pas trouvé son nom",
  "obsidienne:scene.four=soupe": "si on a écrit sous son mot, dans le four", "obsidienne:scene.four=bois": "si on a rentré du bois dans le four",
  "marees:scene.veille=solenne": "si Solenne garde la lampe", "marees:scene.veille=yuna": "si Yuna garde la lampe", "!marees:scene.veille": "si on n’a pas choisi qui garde la lampe",
  "marees:scene.foyer=allumer": "si on a allumé son feu derrière le phare", "obsidienne:scene.seul=nourrir": "si on a nourri son feu dans l’île", "aurores:scene.cercleneige=allumer": "si on a allumé son septième feu",
  "marees:scene.foyer=couvrir": "si son bois attend derrière le phare", "obsidienne:scene.seul=couvrir": "si son feu dort sous la cendre", "aurores:scene.cercleneige=laisser": "si ses tas de bois attendent dans la neige" };
const dire = (T) => function lire(j) {
  if (Array.isArray(j)) return j.map(lire).join(" ou ");
  if (SAVOIRS[j]) return SAVOIRS[j];
  if (/^!?\w+:/.test(j)) return AILLEURS[j] || (j.startsWith("aube:") ? "selon un choix fait dans l’Aube" : "selon un choix fait ailleurs");
  const non = j.startsWith("!"), [famille, reste] = j.replace("!", "").split("."), [nom, valeur] = reste.split("=");
  const t = { ouvrage: () => (valeur ? `« ${T.maniere[`${nom}-${valeur}`]} »` : `« ${T.ouvrage[nom]} » fait`), scene: () => `« ${T.scene[nom].titre} » vue`, epreuve: () => "épreuve passée", balise: () => `balise « ${T.lieu[nom]} » allumée`, objet: () => (T.objet[nom] ? `avec ${T.objet[nom]}` : `avec : ${nom}`) }[famille]?.() || j;
  return non ? `avant : ${t}` : t;
};
export function lieuxALire(P, T) {
  const l = ["", "## Lieu par lieu"];
  for (const id of Object.keys(P.lieux)) {
    l.push("", `### ${T.lieu[id]}`, "", T.vue[id]);
    for (const [s, sc] of Object.entries(P.scenes)) if (sc.lieu === id) {
      const t = T.scene[s], si = (sc.si || []).map(dire(T)).join(", ");
      l.push("", `**${t.titre}**${sc.qui ? ` · ${T.qui[sc.qui]}` : ""}${si ? ` · *${si}*` : ""}${sc.interieur ? " · *à la fin de la visite*" : ""}`, "", ...["l1", "l2", "l3"].filter((k) => t[k]).map((k) => `> ${t[k]}  `));
      l.push("", ...Object.entries(sc.reponses).map(([r, x]) => `- ${t[r]}${x.cout ? ` (${x.cout} Élan)` : ""}${x.si ? ` *(${x.si.map(dire(T)).join(", ")})*` : ""}${t[`${r}Suite`] ? ` → ${t[`${r}Suite`]}` : ""}`));
    }
    const refait = Object.keys(T.refait).filter((k) => k === id || k.startsWith(`${id}-`));
    if (refait.length) l.push("", `Une fois relevé : ${refait.map((k) => T.refait[k]).join(" / ")}`);
  }
  return l;
}
export function sportALire(prenom, qui, quetes) {
  const l = ["", `## ${prenom} et ses cinq quêtes de sport`, "", `${qui.manie} ${qui.manque}`, "", ...qui.bonjour.map((t) => `> ${t}  `), "", `- Si tu dis non : ${qui.refus}`, `- Si tu fais une pause : ${qui.pause}`];
  for (const q of Object.values(quetes)) l.push("", `### ${q.nom}`, "", ...q.offre.map((t) => `> ${t}  `), "", `- Affiché : ${q.aide}`, ...(q.chaque.length ? [`- En route : ${q.chaque.join(" / ")}`] : []), `- À la fin : ${q.fin.join(" ")}`, `- À la clé : quelques pièces. ${q.signe}.`);
  return l;
}
export const quetesALire = (P, T) => ["", "## Les quêtes de la région", "", ...P.quetes.map((q) => `- **${T.quete[q.id]}** (${q.genre}) : ${q.etapes.map((e) => T.etape[`${q.id}-${e.id}`]).join(" → ")}`)];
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
