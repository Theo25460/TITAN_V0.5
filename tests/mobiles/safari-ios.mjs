// PLT-01, sur Safari iOS (simulateur) : le retour de Safari ferme d'abord la feuille, puis rend la page. Le geste depuis le bord gauche
// et la flèche de Safari parcourent le même historique que la commande « back » de safaridriver, utilisée ici.
// Usage : node tests/mobiles/safari-ios.mjs <identifiant du simulateur démarré> <dossier des captures>
import { execFileSync, spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { attendre, DEMONSTRATION, DEPART, ETAT, pause, servir } from "./serveur.mjs";

const [simulateur, dossier = "test-results/safari-ios"] = process.argv.slice(2);
mkdirSync(dossier, { recursive: true });
const serveur = await servir();
let session, pilote;
/** safaridriver met parfois plus de vingt secondes à répondre sur une machine froide. */
async function demarrer() {
  for (let essai = 1; essai <= 3; essai++) {
    pilote = spawn("safaridriver", ["-p", "4555"], { stdio: "inherit" });
    let arrete = false;
    pilote.on("exit", (code) => { arrete = true; console.log(`safaridriver s'est arrêté (${code})`); });
    pilote.on("error", (e) => { arrete = true; console.log(`safaridriver : ${e.message}`); });
    for (const fin = Date.now() + 60000; Date.now() < fin && !arrete; await pause(500)) {
      if (await fetch("http://127.0.0.1:4555/status", { signal: AbortSignal.timeout(5000) }).then((r) => r.ok, () => false)) return;
    }
    pilote.kill();
    await pause(1000);
  }
  throw new Error("safaridriver ne répond pas");
}
/** Le premier lancement de Safari dans un simulateur neuf échoue parfois : trois essais, chacun écrit dans le journal. */
async function ouvrirSafari() {
  for (let essai = 1; ; essai++) {
    try { return await appeler("POST", "/session", { capabilities: { alwaysMatch: { browserName: "Safari", platformName: "iOS", "safari:useSimulator": true, "safari:deviceUDID": simulateur } } }); }
    catch (e) { console.log(`session ${essai} : ${e.message}`); if (essai === 3) throw e; await pause(10000); }
  }
}
const appeler = async (methode, chemin, corps) => {
  const r = await fetch(`http://127.0.0.1:4555${chemin}`, { method: methode, headers: { "content-type": "application/json" }, body: methode === "POST" ? JSON.stringify(corps ?? {}) : undefined, signal: AbortSignal.timeout(180000) });
  const { value } = await r.json();
  if (!r.ok) throw new Error(`${methode} ${chemin} : ${value?.error} ${value?.message}`);
  return value;
};
const ici = (methode, chemin, corps) => appeler(methode, `/session/${session}${chemin}`, corps);
try {
  await demarrer();
  const creee = await ouvrirSafari();
  session = creee.sessionId;
  console.log(`${creee.capabilities["safari:deviceName"]}, iOS ${creee.capabilities["safari:platformVersion"] ?? creee.capabilities.browserVersion}`);
  const etat = () => ici("POST", "/execute/sync", { script: `return ${ETAT};`, args: [] }).catch((e) => ({ erreur: e.message }));
  const photo = (nom) => { execFileSync("xcrun", ["simctl", "io", simulateur, "screenshot", `${dossier}/${nom}.png`], { stdio: "ignore" }); };
  const toucher = async (xpath) => { const e = await ici("POST", "/element", { using: "xpath", value: xpath }); await ici("POST", `/element/${Object.values(e)[0]}/click`); };
  const ligne = (nom) => `//main//button[contains(., "${nom}")]`;
  const retour = () => ici("POST", "/back");

  await ici("POST", "/url", { url: DEPART });
  await ici("POST", "/url", { url: DEMONSTRATION });
  await attendre("la démonstration est prête", etat, (e) => e.pret && e.adresse === DEMONSTRATION);
  photo("1-page");

  await toucher(ligne("Une feuille"));
  const ouverte = await attendre("la feuille s'ouvre", etat, (e) => e.feuilles === 1);
  await pause(500); photo("2-feuille");
  await retour();
  await attendre("le retour ferme la feuille et rend la même page, à la même place", etat, (e) => e.feuilles === 0 && e.adresse === DEMONSTRATION && Math.abs(e.y - ouverte.y) <= 2);
  photo("3-apres-retour");

  await toucher(ligne("Une feuille"));
  await attendre("la feuille s'ouvre une seconde fois", etat, (e) => e.feuilles === 1);
  await toucher(`//dialog[@open]//button[@aria-label="Fermer"]`);
  await attendre("la croix ferme la feuille", etat, (e) => e.feuilles === 0);
  await pause(500);

  await toucher(ligne("Une feuille"));
  const avant = await attendre("la feuille s'ouvre avant un rechargement", etat, (e) => e.feuilles === 1);
  await ici("POST", "/execute/sync", { script: "document.documentElement.dataset.pret = ''; setTimeout(() => location.reload(), 0);", args: [] });
  await attendre("la page rechargée revient à sa place, sans la feuille", etat, (e) => e.pret && e.feuilles === 0 && e.adresse === DEMONSTRATION && Math.abs(e.y - avant.y) <= 2, 20000);
  await pause(500);

  await toucher(ligne("Un écran complet"));
  await attendre("l'écran complet s'ouvre", etat, (e) => e.ecran);
  photo("4-ecran-complet");
  await retour();
  await attendre("le retour rend la page à la même place", etat, (e) => !e.ecran && Math.abs(e.y - ouverte.y) <= 2);

  await retour();
  await attendre("le retour suivant quitte vraiment la page", etat, (e) => e.adresse === DEPART);
  console.log("PLT-01, Safari iOS : réussi");
} catch (erreur) {
  try { execFileSync("xcrun", ["simctl", "io", simulateur, "screenshot", `${dossier}/echec.png`], { stdio: "ignore", timeout: 30000 }); } catch {}
  if (session) console.log("dans la page :", JSON.stringify(await ici("POST", "/execute/sync", { script: `return [${ETAT}, history.state, history.length, history.scrollRestoration];`, args: [] }).catch((e) => e.message)));
  throw erreur;
} finally {
  if (session) await appeler("DELETE", `/session/${session}`).catch(() => {});
  pilote?.kill();
  serveur.kill();
}
