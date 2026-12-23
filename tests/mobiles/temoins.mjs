// Ce que fait le navigateur seul, sur une page sans TITAN. Quand un essai de TITAN échoue, cette mesure dit si la cause est chez nous.
// Usage : node tests/mobiles/temoins.mjs android | webkit. Ne juge rien : il écrit ce qu'il a vu.
import { execFileSync } from "node:child_process";
import { _android, webkit } from "playwright";
import { DEMONSTRATION, DEPART, pause, PORT, servir } from "./serveur.mjs";

const TEMOIN = `http://127.0.0.1:${PORT}/tests/mobiles/temoin.html`;
const serveur = await servir();
const lire = (page) => page.evaluate(() => JSON.stringify({ page: location.pathname.split("/").pop() + location.search, boite: !!document.querySelector("dialog[open]"), etat: history.state, etapes: history.length, journal: window.journal })).catch((e) => e.message.split("\n")[0]);
async function android() {
  execFileSync("adb", ["reverse", `tcp:${PORT}`, `tcp:${PORT}`]);
  const [telephone] = await _android.devices();
  await telephone.shell("pm grant com.android.chrome android.permission.POST_NOTIFICATIONS");
  const contexte = await telephone.launchBrowser({ viewport: null });
  await contexte.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort("internetdisconnected"));
  const page = contexte.pages()[0] ?? await contexte.newPage();
  console.log(await page.evaluate(() => `${navigator.userAgent} ; CloseWatcher ${"CloseWatcher" in window}`));
  const cdp = await contexte.newCDPSession(page);
  const rang = async () => { const n = await cdp.send("Page.getNavigationHistory"); return `${n.currentIndex + 1}/${n.entries.length}`; };
  for (const essai of ["h", "d", "hd", "dh"]) {
    await page.goto(DEPART); await page.goto(TEMOIN); await pause(500);
    await page.click(`#${essai}`); await pause(700);
    console.log(`${essai} ouvert, rang ${await rang()}`, await lire(page));
    for (const n of [1, 2]) { await telephone.shell("input keyevent KEYCODE_BACK"); await pause(2500); console.log(`${essai} appui ${n}, rang ${await rang()}`, await lire(page)); }
  }
  await contexte.close(); await telephone.close();
}
async function safari() {
  const navigateur = await webkit.launch({ proxy: { server: "http://127.0.0.1:9", bypass: "127.0.0.1" } });
  for (const [nom, adresse] of [["témoin", TEMOIN], ["TITAN", DEMONSTRATION]]) for (const avancer of [false, true]) {
    const page = await (await navigateur.newContext()).newPage(), demandes = [];
    page.on("request", (r) => demandes.push(r.url().split("/").pop())); page.on("crash", () => console.log("page plantée"));
    await page.goto(DEPART); await page.goto(adresse); await pause(300);
    await page.evaluate((titan) => { if (titan) window.TitanUI.empiler({ url: "?log=1#qg/commandes", fermer: () => {} }); else history.pushState({ couche: 1 }, "", "?log=1"); }, nom === "TITAN");
    if (avancer) { await page.goBack(); await pause(150); await page.evaluate(() => history.forward()); await pause(150); }
    demandes.length = 0;
    const debut = Date.now();
    await page.evaluate(() => { window.avant = true; setTimeout(() => location.reload(), 0); });
    const fini = await page.waitForFunction(() => !window.avant && document.readyState === "complete", null, { timeout: 4000 }).then(() => "rechargée", () => "FIGÉE");
    console.log(`${nom}, ${avancer ? "retour puis avancer puis recharger" : "recharger"} : ${fini} en ${Date.now() - debut} ms, ${demandes.length} demandes, ${page.url().split("/").pop()}`);
  }
  await navigateur.close();
}
try { await (process.argv[2] === "webkit" ? safari() : android()); } catch (e) { console.log("témoin interrompu :", e.message); } finally { serveur.kill(); }
process.exit(0);
