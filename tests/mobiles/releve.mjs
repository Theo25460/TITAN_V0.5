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

/** Lance Chrome et ne le rend que s'il a démarré sans blocage. Sur un téléphone à peine allumé, il met parfois plus de cinq secondes à répondre :
    Android le juge bloqué et l'arrête dix secondes plus tard, même s'il répond de nouveau. C'est alors un démarrage muet, à reprendre par
    `demarrer`. `lancer` n'ouvre aucune page de TITAN : un blocage devant TITAN reste un échec. */
export async function sansBlocage(lancer, journal) {
  const blocages = async () => String(await journal()).split("\n").filter((ligne) => /am_anr.*[[,]com\.android\.chrome,/.test(ligne));
  const avant = new Set(await blocages());
  let chrome, erreur;
  try { chrome = await lancer(); } catch (e) { erreur = e; }
  const nouveau = (await blocages()).find((ligne) => !avant.has(ligne));
  if (nouveau) throw Object.assign(new Error(`Chrome démarre : Android l'a jugé bloqué (${nouveau.trim()})`), { muet: true });
  if (erreur) throw erreur;
  return chrome;
}

/** Attend que les services Google du téléphone aient redémarré : `true`, ou `false` si la limite arrive avant.
    Sur un téléphone neuf, ils se mettent à jour et redémarrent une fois, 47 à 69 secondes après leur départ (huit téléphones sur huit, le 27/12),
    donc souvent après que le système s'est dit au repos. Android arrête avec eux les applications qui s'en servent : Chrome 113 y prend ses
    polices, et disparaissait au milieu de l'essai (« depends on provider … in dying proc com.google.android.gms.persistent »). */
export async function servicesRedemarres(journal, limite = 120000, pas = 2000) {
  const fin = Date.now() + limite;
  for (;;) {
    const lignes = String(await journal()).split("\n").filter((ligne) => /[,[]com\.google\.android\.gms\.persistent,/.test(ligne));
    const arret = lignes.findIndex((ligne) => ligne.includes("am_proc_died"));
    if (arret >= 0 && lignes.slice(arret + 1).some((ligne) => ligne.includes("am_proc_start"))) return true;
    if (Date.now() >= fin) return false;
    await new Promise((suite) => setTimeout(suite, pas));
  }
}
