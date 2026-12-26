// Le site du dépôt servi sur cette machine, pour un téléphone simulé. La page de démonstration n'appelle aucun serveur.
import { spawn } from "node:child_process";

export const PORT = Number(process.env.PORT || 4173), BASE = `http://127.0.0.1:${PORT}`;
export const DEPART = `${BASE}/design/demonstration/index.html?depart`, DEMONSTRATION = `${BASE}/design/demonstration/index.html#qg/commandes`;
export const pause = (ms) => new Promise((r) => setTimeout(r, ms));

export async function servir() {
  const serveur = spawn(process.execPath, ["tools/local-static-server.mjs"], { cwd: new URL("../..", import.meta.url).pathname, env: { ...process.env, PORT: String(PORT) }, stdio: "ignore" });
  for (let i = 0; i < 60; i++) {
    try { if ((await fetch(DEMONSTRATION)).ok) return serveur; } catch {}
    await pause(200);
  }
  serveur.kill();
  throw new Error("le site local ne répond pas");
}

/** Relit une valeur jusqu'à obtenir celle qui est attendue ; sinon l'échec dit ce qui a été vu. */
export async function attendre(quoi, lire, attendu, duree = 10000) {
  const fin = Date.now() + duree;
  let vu;
  do {
    vu = await lire();
    if (attendu(vu)) { console.log(`ok : ${quoi}`); return vu; }
    await pause(250);
  } while (Date.now() < fin);
  throw new Error(`${quoi} : vu ${JSON.stringify(vu)}`);
}

/** Ouvre une adresse. Un appui sur le retour du téléphone peut encore être en route : ce trajet-là finit d'abord, puis l'adresse est redemandée. */
export async function aller(page, adresse) {
  for (let essai = 1; ; essai++) {
    try { return await page.goto(adresse); } catch (erreur) {
      if (essai === 3 || !/interrupted by another navigation|ERR_ABORTED/.test(erreur.message)) throw erreur;
      console.log("un retour était encore en route : l'adresse est redemandée");
      await page.waitForLoadState("load");
    }
  }
}

/** Ce que la page montre, lu d'un coup. Exécuté dans la page. */
export const ETAT = `(function () {
  return { feuilles: document.querySelectorAll("dialog[open]").length, ecran: !!document.querySelector("[data-ecran-complet]"), adresse: location.href, y: Math.round(scrollY), pret: document.documentElement.dataset.pret === "1" };
})()`;
