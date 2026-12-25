/** Lire un relevé d'écran d'Android (« uiautomator dump »). */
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
