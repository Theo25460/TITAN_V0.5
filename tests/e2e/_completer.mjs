/** Rend le fichier que le site sert, suivi de `suite` (ou changé par elle). Il est lu par l'essai, et non par le navigateur (« route.fetch ») : une
    page fermée pendant la lecture n'emporte plus la réponse, et un essai déjà fini n'échoue plus après coup. */
export async function completer(route, suite) {
  let reponse, texte;
  // Serveur arrêté pendant la lecture : la page le voit comme une panne, et l'essai qui en avait besoin échoue de lui-même.
  try { reponse = await fetch(route.request().url()); texte = await reponse.text(); } catch { return route.abort("connectionreset"); }
  const headers = Object.fromEntries(reponse.headers);
  // Le texte est déjà décompressé, et sa longueur change.
  for (const nom of ["content-encoding", "content-length", "transfer-encoding", "connection", "keep-alive"]) delete headers[nom];
  await route.fulfill({ status: reponse.status, headers, body: typeof suite === "function" ? suite(texte) : texte + suite });
}
