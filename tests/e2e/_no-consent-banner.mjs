// Preloaded by `pnpm run test:e2e` (node --import). The GA4 consent banner and its small "Statistiques" button are fixed overlays that sit on top of
// the bottom of every page; they are the subject of tests/e2e/ga4-consent.e2e.mjs only. Everywhere else a browser context starts with the choice
// already made ("denied"), like a returning visitor, so that unrelated journeys are not covered by a first-visit banner.
// It also shuts the network for the whole browser (D1): production is the only Supabase project, and context.route() alone lets a request
// through when a test forgets it or when its page closes first. Proof: tests/e2e/reseau-coupe.e2e.mjs.
import { chromium } from "playwright";
import { HORS_LIGNE } from "../../tools/lib/hors-ligne.mjs";

// Une seule heure pour l'essai et pour la page : celle de Paris, que presque tous les parcours demandent au navigateur, et chaque fichier
// commence à midi. Sans cela, une machine à l'heure UTC calcule la veille de 22 h à minuit, et après minuit « il y a trois heures » tombe hier :
// l'essai contredit une page juste, la nuit seulement. Le jour reste le vrai, l'horloge avance normalement, et un essai qui pose sa propre
// horloge (page.clock) la garde. HEURE_ESSAI=0:20 rejoue un parcours à une autre heure. Preuve : reseau-coupe.e2e.mjs.
process.env.TZ = "Europe/Paris";
const DECALAGE = new Date().setHours(...(process.env.HEURE_ESSAI || "12:0").split(":").map(Number), 0, 0) - Date.now();
const decaler = (ms) => {
  const Vraie = Date, maintenant = () => Vraie.now() + ms;
  globalThis.Date = new Proxy(Vraie, {
    construct: (t, a, n) => Reflect.construct(t, a.length ? a : [maintenant()], n === globalThis.Date ? t : n),
    apply: () => String(new Vraie(maintenant())),
    get: (t, k, r) => (k === "now" ? maintenant : Reflect.get(t, k, r)),
  });
};
decaler(DECALAGE);

const decide = () => { try { if (localStorage.getItem("titan_ga4_consent_v1") === null) localStorage.setItem("titan_ga4_consent_v1", "denied"); } catch (_) { /* storage may be blocked by the test itself */ } };

const launch = chromium.launch.bind(chromium);
// PW_CHROMIUM names a Chromium binary to use instead of the one this Playwright version downloads (a machine that ships its own browser).
chromium.launch = async (options = {}, ...rest) => {
  const browser = await launch({ ...(process.env.PW_CHROMIUM && !options.executablePath ? { executablePath: process.env.PW_CHROMIUM } : {}), ...options, args: [...HORS_LIGNE, ...(options.args ?? [])] }, ...rest);
  const newContext = browser.newContext.bind(browser);
  browser.newContext = async (...a) => { const context = await newContext(...a); await context.addInitScript(decaler, DECALAGE); await context.addInitScript(decide); return context; };
  const newPage = browser.newPage.bind(browser);
  browser.newPage = async (...a) => { const page = await newPage(...a); await page.context().addInitScript(decaler, DECALAGE); await page.context().addInitScript(decide); return page; };
  return browser;
};
