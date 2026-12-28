// Preloaded by `pnpm run test:e2e` (node --import). The GA4 consent banner and its small "Statistiques" button are fixed overlays that sit on top of
// the bottom of every page; they are the subject of tests/e2e/ga4-consent.e2e.mjs only. Everywhere else a browser context starts with the choice
// already made ("denied"), like a returning visitor, so that unrelated journeys are not covered by a first-visit banner.
// It also shuts the network for the whole browser (D1): production is the only Supabase project, and context.route() alone lets a request
// through when a test forgets it or when its page closes first. Proof: tests/e2e/reseau-coupe.e2e.mjs.
import { chromium } from "playwright";
import { HORS_LIGNE } from "../../tools/lib/hors-ligne.mjs";

// Un seul instant de départ pour l'essai et pour la page : le jeudi 24 décembre 2026 à midi, heure de Paris. Sans cela, le résultat dépend du
// jour et de l'heure du lancement. À minuit vingt, une course de 44 minutes est bien d'hier ; le vendredi, la semaine compte une séance de
// plus : l'essai contredit une page juste. L'horloge avance normalement, et un essai qui pose la sienne (page.clock) la garde.
// INSTANT_ESSAI=2026-12-28T00:20 rejoue un parcours à un autre moment. Preuve : reseau-coupe.e2e.mjs.
process.env.TZ = "Europe/Paris";
const DECALAGE = new Date(process.env.INSTANT_ESSAI || "2026-12-24T12:00").getTime() - Date.now();
const decaler = (ms) => {
  const Vraie = Date, avant = Vraie.now.bind(Vraie);
  // La vraie horloge est décalée elle-même : un essai qui pose son propre Date.now est obéi, par « new Date() » aussi.
  Vraie.now = () => avant() + ms;
  globalThis.Date = new Proxy(Vraie, {
    construct: (t, a, n) => Reflect.construct(t, a.length ? a : [t.now()], n === globalThis.Date ? t : n),
    apply: (t) => String(new Vraie(t.now())),
  });
};
decaler(DECALAGE);

// Une feuille fermée retire son entrée d'historique par un retour, une tâche plus tard (js/ui/retour.js). Un essai qui recharge ou change de page
// dans la même milliseconde croise ce retour, et le navigateur abandonne la page demandée. Une personne ne va pas si vite : l'essai attend que
// le retour soit arrivé, 700 ms au plus (son délai de secours est de 600 ms). page.goBack() vise l'entrée d'avant celle qui est affichée : tant
// que la feuille n'a pas rendu la sienne, il ramène à la page même. Un panneau qui a son adresse n'est pas une feuille fermée : aucune attente.
// Preuve : reseau-coupe.e2e.mjs.
const retourEnCours = (geste) => Boolean(history.state?.titanCouche) && !(geste === "goBack" && history.state.titanAdresse) && !document.querySelector("dialog[open]");
const pause = (ms, v) => new Promise((f) => setTimeout(f, ms, v));
// Une feuille qui se ferme perd « open » d'abord ; un événement plus tard, elle est retirée, le focus revient et l'écran d'en dessous se redessine
// (js/ui/feuille.js). Attendre qu'une feuille soit partie, c'est donc aussi attendre cela, 700 ms au plus. Preuve : reseau-coupe.e2e.mjs.
const seFerme = () => Boolean(document.querySelector("dialog.feuille:not([open])"));
let attente = false;
const attendreLaFin = (page) => {
  if (attente) return;
  attente = true;
  const modele = Object.getPrototypeOf(page.locator("html")), waitFor = modele.waitFor;
  modele.waitFor = async function (options) {
    await waitFor.call(this, options);
    if (!["detached", "hidden"].includes(options?.state)) return;
    for (const fin = performance.now() + 700; performance.now() < fin; await pause(15)) if (!await Promise.race([this.page().evaluate(seFerme).catch(() => false), pause(300, false)])) break;
  };
};
// Une page qui ne finit pas de s'ouvrir : page.goto échoue au même délai, avec la même erreur, et son message dit en plus ce que la page
// attendait. Aucune nouvelle tentative. Preuve : modeles-trace.e2e.mjs. « Page muette », sans requête en attente : Chrome 141 se bloquait ainsi
// tout seul, une ouverture sur 27 000 environ (docs/human-design-iii/RECONSTRUCTION.md, « Ce que font les navigateurs seuls »).
const suivreNavigation = (page) => {
  const attente = new Map(), suite = [], court = (url) => String(url).replace(/^https?:\/\/127\.0\.0\.1:\d+(?=\/)/, "").slice(0, 160), heure = (t) => new Date(t).toISOString().slice(11, 23);
  const noter = (quoi) => { suite.push([Date.now(), quoi]); if (suite.length > 40) suite.shift(); };
  const fini = (r) => attente.delete(r);
  page.on("request", (r) => attente.set(r, { depuis: Date.now(), type: r.resourceType(), url: court(r.url()), recue: false }));
  page.on("response", (r) => { const x = attente.get(r.request()); if (x) x.recue = true; });
  page.on("requestfinished", fini); page.on("requestfailed", fini);
  page.on("framenavigated", (f) => noter(`${f === page.mainFrame() ? "framenavigated" : "framenavigated (cadre)"} ${court(f.url())}`));
  for (const quoi of ["domcontentloaded", "load", "crash"]) page.on(quoi, () => noter(quoi));
  // Lue deux secondes au plus : une page bloquée ne répond pas toujours.
  const etat = () => Promise.race([pause(2000, "page muette"), page.evaluate(() => ({ readyState: document.readyState, href: location.href, history: history.length, loadEventEnd: performance.getEntriesByType("navigation")[0]?.loadEventEnd ?? null }))
    .then((x) => `readyState ${x.readyState}, adresse ${court(x.href)}, history.length ${x.history}, loadEventEnd ${x.loadEventEnd}`, (e) => `page illisible : ${e.message.split("\n")[0]}`)]);
  return async (aller, adresse, options) => {
    const debut = Date.now();
    try { return await aller(); } catch (erreur) {
      if (erreur?.name !== "TimeoutError") throw erreur;
      const maintenant = Date.now(), avant = erreur.message;
      const requetes = [...attente.values()].map((x) => `  ${x.type} ${x.url}, ${maintenant - x.depuis} ms${x.recue ? ", réponse commencée" : ""}`), evenements = suite.map(([t, quoi]) => `  ${heure(t)} (${t - debut} ms) ${quoi}`);
      const trace = [`${court(adresse)} n'a pas atteint « ${options?.waitUntil ?? "load"} ». Départ ${heure(debut)}.`, `Requêtes en attente : ${requetes.length || "aucune"}`, ...requetes, "Événements :", ...(evenements.length ? evenements : ["  aucun"]), `Page : ${await etat()}`].join("\n");
      erreur.message = `${avant}\n${trace}`; erreur.stack = String(erreur.stack).includes(avant) ? erreur.stack.replace(avant, () => erreur.message) : `${erreur.name}: ${erreur.message}\n${erreur.stack}`;
      throw erreur;
    }
  };
};
const posee = (page) => {
  attendreLaFin(page);
  const suivi = suivreNavigation(page);
  for (const geste of ["reload", "goto", "goBack"]) {
    const faire = page[geste].bind(page);
    page[geste] = async (...a) => {
      for (const fin = performance.now() + 700; performance.now() < fin; await pause(15)) if (!await Promise.race([page.evaluate(retourEnCours, geste).catch(() => false), pause(300, false)])) break;
      return geste === "goto" ? suivi(() => faire(...a), ...a) : faire(...a);
    };
  }
  return page;
};

const decide = () => { try { if (localStorage.getItem("titan_ga4_consent_v1") === null) localStorage.setItem("titan_ga4_consent_v1", "denied"); } catch (_) { /* storage may be blocked by the test itself */ } };

const launch = chromium.launch.bind(chromium);
// PW_CHROMIUM names a Chromium binary to use instead of the one this Playwright version downloads (a machine that ships its own browser).
chromium.launch = async (options = {}, ...rest) => {
  const browser = await launch({ ...(process.env.PW_CHROMIUM && !options.executablePath ? { executablePath: process.env.PW_CHROMIUM } : {}), ...options, args: [...HORS_LIGNE, ...(options.args ?? [])] }, ...rest);
  const newContext = browser.newContext.bind(browser);
  browser.newContext = async (...a) => { const context = await newContext(...a); await context.addInitScript(decaler, DECALAGE); await context.addInitScript(decide); const ouvrir = context.newPage.bind(context); context.newPage = async (...x) => posee(await ouvrir(...x)); return context; };
  const newPage = browser.newPage.bind(browser);
  browser.newPage = async (...a) => { const page = await newPage(...a); await page.context().addInitScript(decaler, DECALAGE); await page.context().addInitScript(decide); return posee(page); };
  return browser;
};
