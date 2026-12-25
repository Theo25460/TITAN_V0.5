// ecrans.mjs : les écrans connectés du site et de quoi les ouvrir sans réseau, avec un compte inventé. Commun à charte.mjs, deux-cents.mjs,
// images.mjs et à tests/e2e/grand-texte.e2e.mjs.
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { chromium } from "playwright";
export const PAGES = {
  accueil: "/aujourdhui",
  planning: "/prevoir",
  nouvelle: "/training",
  course: "/training?sport=running",
  muscu: "/training?sport=muscu_gym",
  bloc: "/training?sport=bouldering",
  seances: "/journal",
  statistiques: "/stats",
  statsport: "/stats?sport=running",
  records: "/records",
  pas: "/stats#pas",
  comparer: "/stats#comparer",
  aventure: "/adventure",
  carnet: "/adventure#carnet",
  fil: "/social",
  defis: "/social#defis",
  clubs: "/social#clubs",
  amis: "/social#amis",
  profil: "/profile",
  personnaliser: "/boutique",
  athlete: "/athlete",
  objectifs: "/objectifs",
  reglages: "/reglages",
  notifications: "/notifications",
  titanplus: "/titan-plus",
  coaching: "/coaching",
  aide: "/service",
  fonctions: "/fonctions",
  direct: "/seance-live",
  sortie: "/sortie"
};
/** Sert la copie construite et ouvre un navigateur dont aucun appel ne sort. instant : le jour et l'heure du compte inventé et de la page. */
export async function ouvrir(copie, nom, { instant = "" } = {}) {
  const R = `${resolve(copie)}/`, port = 21000 + Math.floor(Math.random() * 30000);
  const [{ connectedScript }, { profil }, { HORS_LIGNE }] = await Promise.all(["tools/visual/fixture-connected.mjs", "tools/visual/profils.mjs", "tools/lib/hors-ligne.mjs"].map((f) => import(R + f)));
  const serveur = spawn("node", [`${R}tools/serve-public.mjs`, String(port)], { cwd: R, stdio: "ignore" });
  await new Promise((r) => setTimeout(r, 700));
  const chrome = process.env.PW_CHROMIUM || (existsSync("/opt/pw-browsers/chromium") ? "/opt/pw-browsers/chromium" : undefined);
  const navigateur = await chromium.launch({ executablePath: chrome, args: HORS_LIGNE }), donnees = profil(nom, { flags: "production", ...(instant ? { now: new Date(instant) } : {}) });
  return {
    donnees, adresse: `http://127.0.0.1:${port}`,
    async contexte(largeur, hauteur = 844) {
      const c = await navigateur.newContext({ viewport: { width: largeur, height: hauteur }, serviceWorkers: "block", locale: "fr-FR", timezoneId: "Europe/Paris", reducedMotion: "reduce", hasTouch: largeur < 900, isMobile: largeur < 900 });
      await c.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort("internetdisconnected"));
      await c.addInitScript(() => { try { localStorage.setItem("titan_ga4_consent_v1", "denied"); } catch { /* sans mémoire */ } });
      if (instant) await c.clock.setFixedTime(new Date(instant));
      await c.route((u) => u.pathname.endsWith("/js/config.js"), async (r) => { const x = await r.fetch(); await r.fulfill({ response: x, body: (await x.text()) + connectedScript(donnees) }); });
      return c;
    },
    async fermer() { await navigateur.close(); serveur.kill(); },
  };
}
