// F28 — le site publié sans les commentaires de ses sources. Les fichiers du dépôt restent tels qu'on les écrit ; seule leur copie dans
// dist/ perd ce que le navigateur n'exécute pas : les commentaires et les espaces entre deux mots du langage. C'est tout : aucun nom
// n'est raccourci, aucune ligne n'est déplacée, aucun fichier n'est réuni avec un autre, et un retour à la ligne reste un retour à la
// ligne (JavaScript s'en sert pour finir une instruction). Les mots, dans leur ordre, sont donc exactement ceux de la source :
// tests/alleger.test.mjs le vérifie pour chaque script du site.
//
// Sans TypeScript (une machine qui n'a pas installé les outils), les scripts partent entiers : plus lourds, mais justes.
const ts = await import("typescript").then((m) => m.default, () => null);
export const outilPresent = Boolean(ts);

const MOT = /[\p{ID_Continue}$\u200c\u200d\\#@]/u;
/** Deux morceaux qui, collés, en feraient un autre : deux mots, « + + », « / / », un nombre et un point… */
const colles = (a, b) => (MOT.test(a) && MOT.test(b)) || (a === b && "+-/<>&|=?.*!".includes(a)) || (/[\d?]/.test(a) && b === ".") || ("</".includes(a) && "!/*".includes(b)) || (a === "-" && b === ">") || (a === "/" && MOT.test(b));

/** Les mots d'un script, chacun avec sa place : l'arbre de TypeScript sait distinguer une division d'une expression régulière. */
export function mots(source, nom = "script.js") {
  const arbre = ts.createSourceFile(nom, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
  if (arbre.parseDiagnostics?.length) throw new Error(`${nom} : ${ts.flattenDiagnosticMessageText(arbre.parseDiagnostics[0].messageText, " ")}`);
  const liste = [];
  const lire = (n) => {
    if (n.kind >= ts.SyntaxKind.FirstJSDocNode && n.kind <= ts.SyntaxKind.LastJSDocNode) return;
    const enfants = n.getChildren(arbre);
    if (enfants.length) { enfants.forEach(lire); return; }
    const debut = n.getStart(arbre, false);
    if (n.end > debut) liste.push([debut, n.end]);
  };
  lire(arbre);
  return liste;
}

export function allegerScript(source, nom) {
  if (!ts) return source;
  let sortie = "", avant = 0;
  for (const [debut, fin] of mots(source, nom)) {
    const entre = source.slice(avant, debut);
    if (sortie) sortie += /[\n\r\u2028\u2029]/.test(entre) ? "\n" : entre && colles(sortie.at(-1), source[debut]) ? " " : "";
    sortie += source.slice(debut, fin);
    avant = fin;
  }
  return `${sortie}\n`;
}

// Une feuille de style : les commentaires partent, les retraits et les lignes vides aussi. Rien d'autre : dans un sélecteur, un espace
// compte. Un commentaire collé des deux côtés devient un commentaire vide : ni un espace ni rien n'aurait le même sens.
export function allegerFeuille(source) {
  const sans = source.replace(/("(?:[^"\\]|\\[\s\S])*"|'(?:[^'\\]|\\[\s\S])*'|url\(\s*[^"'\s)][^)]*\))|\/\*[\s\S]*?\*\//g, (tout, garde, ou) =>
    garde ?? (/^$|\s/.test(source.charAt(ou - 1)) || /^$|\s/.test(source.charAt(ou + tout.length)) ? "" : "/**/"));
  // Une chaîne continuée à la ligne suivante garde ses retraits : ils en font partie.
  return /\\\r?\n/.test(sans) ? sans : sans.replace(/[ \t]+$/gm, "").replace(/^[ \t]+/gm, "").replace(/\n{2,}/g, "\n").trimStart();
}
