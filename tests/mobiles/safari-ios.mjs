// PLT-01, sur Safari iOS (simulateur) : le retour de Safari ferme d'abord la feuille, puis rend la page. Le geste depuis le bord gauche
// et la flèche de Safari parcourent le même historique que la commande « back » de safaridriver, utilisée ici.
// Le pilote d'iOS 26 oublie le défilement : l'appui tombe plus haut, d'autant de points que la page a défilé. La page note donc où chaque
// appui arrive ; le premier mesure l'écart, les suivants le corrigent, et un appui n'est compté que si la page a reçu le clic voulu.
// Il se sert du défilement affiché, parfois en retard sur celui de la page : rien ne défile juste avant un appui, et une capture d'écran,
// qui attend l'affichage, le précède toujours.
// Il garde aussi pour lui le dernier temps d'un geste : le doigt restait posé jusqu'à l'appui suivant. Une pause finit donc le geste, puis tout
// est relâché.
// Usage : node tests/mobiles/safari-ios.mjs <identifiant du simulateur démarré> <dossier des captures>
import { execFile, execFileSync, spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { createServer } from "node:http";
import { loadavg } from "node:os";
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
  const lire = (script, ...args) => ici("POST", "/execute/sync", { script, args });
  /** La page défile de 150 points et garde peu de hauteur au-dessus des lignes à toucher : même corrigé, l'appui visé reste dans l'écran. */
  const DEFILE = 150;
  const preparerPage = (place = DEFILE) => lire(`
    if (!window.appuis) {
      window.appuis = [];
      for (const type of ["pointerdown", "pointerup", "pointercancel", "click"]) addEventListener(type, (e) => {
        const sur = e.target.closest("button, a") || e.target;
        window.appuis.push({ type, x: Math.round(e.clientX), y: Math.round(e.clientY), t: Math.round(e.timeStamp), sur: (sur.getAttribute("aria-label") || sur.textContent).trim().slice(0, 40) });
      }, true);
      document.head.append(Object.assign(document.createElement("style"), { textContent: ".demo-vue > .sec:not(:last-child) { display: none; } main { padding-bottom: 100vh !important; }" }));
    }
    window.scrollTo(0, ${place});`);
  let ecart = null;
  /** Touche un élément, jusqu'à ce que la page reçoive le clic. Rend la position de la page à cet instant : c'est elle que le retour doit rendre. */
  const toucher = async (xpath, nom) => {
    const e = await ici("POST", "/element", { using: "xpath", value: xpath });
    for (let essai = 1; essai <= 6; essai++) {
      await ici("GET", "/screenshot");
      const vise = await lire("const r = arguments[0].getBoundingClientRect(); window.appuis.length = 0; return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2), page: Math.round(scrollY) };", e);
      const plus = (ecart ?? 1) * vise.page;
      await ici("POST", "/actions", { actions: [{ type: "pointer", id: "doigt", parameters: { pointerType: "touch" }, actions: [
        { type: "pointerMove", duration: 0, origin: "viewport", x: vise.x, y: vise.y + plus }, { type: "pointerDown", button: 0 }, { type: "pause", duration: 50 }, { type: "pointerUp", button: 0 }, { type: "pause", duration: 50 }] }] });
      await ici("DELETE", "/actions");
      let recus = [];
      for (const fin = Date.now() + 6000; Date.now() < fin && !recus.some((a) => a.type === "click"); await pause(300)) recus = await lire("return window.appuis;");
      const pose = recus.find((a) => a.type === "pointerdown"), clic = recus.find((a) => a.type === "click");
      if (clic?.sur.includes(nom)) { ecart ??= 1; return vise.page; }
      console.log(`appui ${essai} sur « ${nom} » : visé ${JSON.stringify(vise)}, corrigé de ${plus}, reçu ${JSON.stringify(recus)}`);
      // Un appui tombé plus bas que visé, d'autant que la correction : ce pilote-là compte bien le défilement.
      if (ecart === null && pose && Math.abs(pose.y - vise.y - plus) <= 3) ecart = 0;
      else if (clic) throw new Error(`l'appui sur « ${nom} » est arrivé sur « ${clic.sur} »`);
      await pause(2000);
    }
    throw new Error(`la page ne reçoit aucun appui sur « ${nom} »`);
  };
  const ligne = (nom) => `//main//button[contains(., "${nom}")]`;
  /** La machine de contrôle est lente : chaque lecture peut prendre plusieurs secondes. */
  const verifier = (quoi, attendu) => attendre(quoi, etat, attendu, 45000);
  const retour = () => ici("POST", "/back");

  await ici("POST", "/url", { url: DEPART });
  await ici("POST", "/url", { url: DEMONSTRATION });
  await verifier("la démonstration est prête", (e) => e.pret && e.adresse === DEMONSTRATION);
  photo("0-premier-lancement");
  // Sur une machine occupée, un appui de 50 ms dure plus d'une demi-seconde, et l'iPhone y voit un appui long.
  for (const fin = Date.now() + 240000; Date.now() < fin && loadavg()[0] > 6;) await pause(5000);
  console.log(`charge de la machine : ${loadavg().map((c) => c.toFixed(1)).join(", ")}`);
  await preparerPage();
  photo("1-page");

  await toucher(ligne("Une feuille"), "Une feuille");
  const ouverte = await verifier("la feuille s'ouvre", (e) => e.feuilles === 1);
  await pause(500); photo("2-feuille");
  await retour();
  await verifier("le retour ferme la feuille et rend la même page, à la même place", (e) => e.feuilles === 0 && e.adresse === DEMONSTRATION && Math.abs(e.y - ouverte.y) <= 2);
  photo("3-apres-retour");

  await toucher(ligne("Une feuille"), "Une feuille");
  await verifier("la feuille s'ouvre une seconde fois", (e) => e.feuilles === 1);
  await toucher(`//dialog[@open]//button[@aria-label="Fermer"]`, "Fermer");
  await verifier("la croix ferme la feuille", (e) => e.feuilles === 0);
  await pause(500);

  await toucher(ligne("Une feuille"), "Une feuille");
  await verifier("la feuille s'ouvre avant un rechargement", (e) => e.feuilles === 1);
  // La page bouge sous la feuille : Safari n'annonce pas le rechargement, la place doit donc être déjà notée.
  await lire(`window.scrollTo(0, ${DEFILE + 40});`);
  await pause(1500);
  const avant = await etat();
  await ici("POST", "/execute/sync", { script: "document.documentElement.dataset.pret = ''; setTimeout(() => location.reload(), 0);", args: [] });
  await verifier("la page rechargée revient à sa place, sans la feuille", (e) => e.pret && e.feuilles === 0 && e.adresse === DEMONSTRATION && Math.abs(e.y - avant.y) <= 2);
  await pause(500);
  // La page reste là où elle est revenue.
  await preparerPage(avant.y);

  const place = await toucher(ligne("Un écran complet"), "Un écran complet");
  await verifier("l'écran complet s'ouvre", (e) => e.ecran);
  photo("4-ecran-complet");
  await retour();
  await verifier("le retour rend la page à la même place", (e) => !e.ecran && Math.abs(e.y - place) <= 2);

  await toucher(ligne("Une feuille"), "Une feuille");
  await verifier("la feuille s'ouvre avant un changement de page", (e) => e.feuilles === 1);
  await lire(`document.querySelector("dialog[open]").close(); location.href = "?script";`);
  await verifier("un script ferme la feuille et change de page : la nouvelle page s'ouvre", (e) => e.pret && /\?script$/.test(e.adresse));
  await retour();
  await verifier("le retour rend la page, sans la feuille", (e) => e.pret && e.feuilles === 0 && e.adresse === DEMONSTRATION);
  await pause(1000);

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
