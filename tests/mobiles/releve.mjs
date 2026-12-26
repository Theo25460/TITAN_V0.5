/** Outils des essais sur téléphone : lire un relevé d'écran d'Android (« uiautomator dump »), et ne jamais attendre sans limite. */
const attribut = (noeud, nom) => new RegExp(` ${nom}="([^"]*)"`).exec(noeud)?.[1] ?? "";

/** Sur un émulateur lent, le système annonce parfois qu'une AUTRE application ne répond plus (son écran d'accueil), par-dessus Chrome.
    Rend son nom et le point où toucher « Attendre » ; `null` s'il n'y a rien, ou si c'est Chrome qui est bloqué : cela, l'essai doit le voir. */
export function fenetreEtrangere(releve) {
  const noeuds = (releve.match(/<node[^>]*>/g) ?? []).filter((n) => attribut(n, "package") === "android");
  const titre = noeuds.find((n) => attribut(n, "resource-id") === "android:id/alertTitle"), bouton = noeuds.find((n) => attribut(n, "resource-id") === "android:id/aerr_wait");
  const nom = /^(.+) isn(?:'|&apos;|&#39;|’)t responding$/.exec(titre ? attribut(titre, "text") : "")?.[1], cadre = /^\[(\d+),(\d+)\]\[(\d+),(\d+)\]$/.exec(bouton ? attribut(bouton, "bounds") : "")?.slice(1).map(Number);
  if (!nom || !cadre || /chrome/i.test(nom)) return null;
  return { nom, x: Math.round((cadre[0] + cadre[2]) / 2), y: Math.round((cadre[1] + cadre[3]) / 2) };
}

/** Playwright n'a de limite ni pour lancer Chrome sur un téléphone, ni pour lire une page bloquée : le contrôle attendait trente minutes, puis
    s'arrêtait sans rien dire. Ici, l'échec arrive à temps et dit ce qui était attendu. */
export async function borner(quoi, faire, duree) {
  let minuterie;
  const limite = new Promise((_, refuser) => { minuterie = setTimeout(() => refuser(Object.assign(new Error(`${quoi} : aucune réponse en ${String(duree / 1000).replace(".", ",")} s`), { muet: true })), duree); });
  try { return await Promise.race([faire(), limite]); } finally { clearTimeout(minuterie); }
}

/** Lance Chrome. S'il démarre sans jamais répondre, `dire` décrit l'état du téléphone, puis un seul nouveau départ : aucune page de TITAN n'est
    encore ouverte. Un second silence, ou toute autre erreur, est un échec. */
export async function demarrer(lancer, dire, duree = 60000) {
  const essai = () => borner("Chrome démarre", lancer, duree);
  try { return await essai(); } catch (erreur) { if (!erreur.muet) throw erreur; await dire(erreur); return essai(); }
}
