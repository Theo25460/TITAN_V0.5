// PLT-01, sur Safari iOS (simulateur) : le retour de Safari ferme d'abord la feuille, puis rend la page. Le geste depuis le bord gauche
// et la flèche de Safari parcourent le même historique que la commande « back » de safaridriver, utilisée ici.
// Usage : node tests/mobiles/safari-ios.mjs <identifiant du simulateur démarré> <dossier des captures>
import { execFile, execFileSync, spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { createServer } from "node:http";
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
/** Un simulateur neuf finit de s'installer pendant que Safari s'ouvre : safaridriver abandonne au bout de trente secondes. Safari charge donc
    d'abord une page vide, sans pilote ; une fois la page demandée, il est refermé et la machine est prête. */
async function preparerSafari() {
  let recue = false;
  const vide = createServer((_, r) => { recue = true; r.setHeader("content-type", "text/html"); r.end("<!doctype html><title>Vide</title>"); }).listen(4174, "127.0.0.1");
  // Sans bloquer le programme : c'est lui qui sert la page vide.
  const simctl = (...args) => new Promise((ok) => execFile("xcrun", ["simctl", ...args], { timeout: 90000 }, (e) => { if (e) console.log(`simctl ${args[0]} : ${String(e.message).split("\n")[0]}`); ok(!e); }));
  const debut = Date.now();
  for (let essai = 1; essai <= 3 && !recue; essai++) {
    await simctl("openurl", simulateur, "http://127.0.0.1:4174/");
    for (const fin = Date.now() + 60000; Date.now() < fin && !recue;) await pause(500);
  }
  console.log(recue ? `Safari a demandé une première page après ${Math.round((Date.now() - debut) / 1000)} s` : "Safari n'a demandé aucune page : on essaie tout de même");
  vide.close();
  vide.closeAllConnections();
  await simctl("terminate", simulateur, "com.apple.mobilesafari");
  await pause(3000);
}
/** Six essais au plus, chacun avec un pilote neuf et écrit dans le journal. */
async function ouvrirSafari() {
  for (let essai = 1; ; essai++) {
    try { return await appeler("POST", "/session", { capabilities: { alwaysMatch: { browserName: "Safari", platformName: "iOS", "safari:useSimulator": true, "safari:deviceUDID": simulateur } } }); }
    catch (e) { console.log(`session ${essai} : ${e.message}`); if (essai === 6) throw e; pilote.kill(); await pause(10000); await demarrer(); }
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
  await preparerSafari();
  await demarrer();
  const creee = await ouvrirSafari();
  session = creee.sessionId;
  console.log(`${creee.capabilities["safari:deviceName"]}, iOS ${creee.capabilities["safari:platformVersion"] ?? creee.capabilities.browserVersion}`);
  const etat = () => ici("POST", "/execute/sync", { script: `return ${ETAT};`, args: [] }).catch((e) => ({ erreur: e.message }));
  const photo = (nom) => { execFileSync("xcrun", ["simctl", "io", simulateur, "screenshot", `${dossier}/${nom}.png`], { stdio: "ignore" }); };
  /** Touche un élément et rend la position de la page à cet instant : c'est elle que le retour doit rendre. */
  const toucher = async (xpath) => {
    const e = await ici("POST", "/element", { using: "xpath", value: xpath });
    // La barre flottante de Safari recouvre le bas de la page : la cible est d'abord amenée au milieu.
    await ici("POST", "/execute/sync", { script: 'arguments[0].scrollIntoView({ block: "center" });', args: [e] });
    await pause(400);
    const { y } = await etat();
    await ici("POST", `/element/${Object.values(e)[0]}/click`);
    return y;
  };
  const ligne = (nom) => `//main//button[contains(., "${nom}")]`;
  /** La machine de contrôle est lente : chaque lecture peut prendre plusieurs secondes. */
  const verifier = (quoi, attendu) => attendre(quoi, etat, attendu, 45000);
  const retour = () => ici("POST", "/back");

  await ici("POST", "/url", { url: DEPART });
  await ici("POST", "/url", { url: DEMONSTRATION });
  await verifier("la démonstration est prête", (e) => e.pret && e.adresse === DEMONSTRATION);
  // Au premier lancement, Safari peut poser sa propre bulle d'aide sur la page, et elle prend le premier appui. On touche donc un choix déjà
  // fait, sans effet, jusqu'à ce que la page reçoive l'appui. Pas le titre : deux appuis le sélectionnent, et le menu « Copier » prend le suivant.
  photo("0-premier-lancement");
  await ici("POST", "/execute/sync", { script: 'window.appuisRecus = 0; addEventListener("click", () => { window.appuisRecus++; }, true);', args: [] });
  for (let essai = 1; !(await ici("POST", "/execute/sync", { script: "return window.appuisRecus;", args: [] })); essai++) {
    if (essai > 4) throw new Error("la page ne reçoit aucun appui");
    await toucher(ligne("Déjà faite"));
    await pause(2000);
  }
  console.log("ok : la page reçoit les appuis");
  photo("1-page");

  await toucher(ligne("Une feuille"));
  const ouverte = await verifier("la feuille s'ouvre", (e) => e.feuilles === 1);
  await pause(500); photo("2-feuille");
  await retour();
  await verifier("le retour ferme la feuille et rend la même page, à la même place", (e) => e.feuilles === 0 && e.adresse === DEMONSTRATION && Math.abs(e.y - ouverte.y) <= 2);
  photo("3-apres-retour");

  await toucher(ligne("Une feuille"));
  await verifier("la feuille s'ouvre une seconde fois", (e) => e.feuilles === 1);
  await toucher(`//dialog[@open]//button[@aria-label="Fermer"]`);
  await verifier("la croix ferme la feuille", (e) => e.feuilles === 0);
  await pause(500);

  await toucher(ligne("Une feuille"));
  const avant = await verifier("la feuille s'ouvre avant un rechargement", (e) => e.feuilles === 1);
  await ici("POST", "/execute/sync", { script: "document.documentElement.dataset.pret = ''; setTimeout(() => location.reload(), 0);", args: [] });
  await verifier("la page rechargée revient à sa place, sans la feuille", (e) => e.pret && e.feuilles === 0 && e.adresse === DEMONSTRATION && Math.abs(e.y - avant.y) <= 2);
  await pause(500);

  const place = await toucher(ligne("Un écran complet"));
  await verifier("l'écran complet s'ouvre", (e) => e.ecran);
  photo("4-ecran-complet");
  await retour();
  await verifier("le retour rend la page à la même place", (e) => !e.ecran && Math.abs(e.y - place) <= 2);

  await retour();
  await verifier("le retour suivant quitte vraiment la page", (e) => e.adresse === DEPART);
  console.log("PLT-01, Safari iOS : réussi");
} catch (erreur) {
  try { execFileSync("xcrun", ["simctl", "io", simulateur, "screenshot", `${dossier}/echec.png`], { stdio: "ignore", timeout: 120000 }); } catch {}
  if (session) console.log("dans la page :", JSON.stringify(await ici("POST", "/execute/sync", { script: `return [${ETAT}, history.state, history.length, history.scrollRestoration];`, args: [] }).catch((e) => e.message)));
  throw erreur;
} finally {
  if (session) await appeler("DELETE", `/session/${session}`).catch(() => {});
  pilote?.kill();
  serveur.kill();
}
