// ecrans.mjs : les écrans connectés du site et de quoi les ouvrir sans réseau, avec un compte inventé. Commun à charte.mjs, deux-cents.mjs,
// images.mjs et à tests/e2e/grand-texte.e2e.mjs.
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { chromium } from "playwright";
/** Une page par vue : son adresse, telle que la page elle-même la reconnaît (une ancre inconnue montrerait la page du dessus, sans le dire).
    Les séances et l'objectif sont ceux du compte régulier ; un compte nouveau y voit « introuvable ». */
export const PAGES = {
  accueil: "/aujourdhui",
  planning: "/prevoir?vue=semaine",
  mois: "/prevoir?vue=mois",
  programme: "/prevoir?programme=nouveau",
  programmes: "/prevoir?programmes",
  comparaison: "/prevoir?comparer=nouveau",
  objectifs: "/objectifs",
  objectif: "/objectifs?objectif=00000000-0000-4000-8000-000000000701",
  objectifsfinis: "/objectifs?archives",
  nouvelle: "/training",
  course: "/training?sport=running",
  muscu: "/training?sport=muscu_gym",
  bloc: "/training?sport=bouldering",
  seances: "/journal",
  detail: "/journal?session=00000000-0000-4000-8000-000000100000",
  detailmuscu: "/journal?session=00000000-0000-4000-8000-000000100003",
  detailbloc: "/journal?session=00000000-0000-4000-8000-000000100008",
  statistiques: "/stats",
  statsport: "/stats?sport=running",
  pas: "/stats?mesure=pas",
  discipline: "/stats?mesure=discipline",
  moments: "/stats?mesure=moments",
  laboratoire: "/stats?mesure=laboratoire&sport=running",
  laboanalyse: "/stats?mesure=laboratoire&sport=muscu_gym&analyse=force",
  labooffre: "/stats?mesure=laboratoire&sport=running&analyse=coeur",
  comparer: "/stats#analyses",
  bilans: "/stats#bilans",
  vues: "/stats#vues",
  records: "/records",
  aventure: "/adventure",
  quetes: "/adventure#quetes",
  carnet: "/adventure#carnet",
  insignes: "/adventure#insignes",
  camp: "/seance-live?vue=camp",
  fil: "/social",
  defis: "/social?vue=defis",
  clubs: "/social?vue=clubs",
  amis: "/social?vue=amis",
  equipe: "/social?vue=equipe",
  cordee: "/social?vue=cordee",
  profil: "/profile",
  public: "/profile#public",
  personnaliser: "/boutique",
  athlete: "/athlete",
  reglages: "/reglages",
  compte: "/reglages#compte",
  donnees: "/reglages#donnees",
  notifications: "/notifications",
  titanplus: "/titan-plus",
  coaching: "/coaching",
  espacecoach: "/coaching?vue=coach",
  coachmessages: "/coaching?vue=coach&onglet=messages",
  coachsportif: "/coaching?vue=coach&sportif=00000000-0000-4000-8000-000000000612",
  coachconversation: "/coaching?vue=coach&onglet=messages&sportif=00000000-0000-4000-8000-000000000612",
  aide: "/service",
  recours: "/recours",
  direct: "/seance-live",
  sortie: "/sortie"
};
/** Les écrans d'entrée : ouverts sans compte, donc avec « visiteur » dans contexte(). */
export const ENTREE = {
  connexion: "/login",
  inscription: "/login?mode=signup",
  depart: "/onboarding",
  motdepasse: "/update-password",
};
/** Ces trois pages ne chargent pas le carnet : elles sont prêtes quand plus rien n'est en attente. */
const SANS_CARNET = new Set(["athlete", "titanplus", "aide"]);
/** Attend que l'écran soit dessiné. Une page qui n'arrive jamais fait échouer l'essai, au lieu d'être jugée vide. */
export const prete = (p, nom) => p.waitForFunction((carnet) => (!carnet || window.titanCloudHistoryLoadedAt) && !document.querySelector('main [aria-busy="true"], .sablier'), !SANS_CARNET.has(nom), { timeout: 15000 });
/** Sert la copie construite et ouvre un navigateur dont aucun appel ne sort. instant : le jour et l'heure du compte inventé et de la page. */
export async function ouvrir(copie, nom, { instant = "" } = {}) {
  const R = `${resolve(copie)}/`;
  const [{ connectedScript }, { profil }, { HORS_LIGNE }] = await Promise.all(["tools/visual/fixture-connected.mjs", "tools/visual/profils.mjs", "tools/lib/hors-ligne.mjs"].map((f) => import(R + f)));
  // Un port sous ceux que le système prête aux connexions, repris si quelqu'un le tient déjà ; puis on attend que le serveur local réponde.
  let port, serveur, pret = false;
  for (let essai = 0; essai < 5 && !pret; essai++) {
    port = 21000 + Math.floor(Math.random() * 11000);
    serveur = spawn("node", [`${R}tools/serve-public.mjs`, String(port)], { cwd: R, stdio: "ignore" });
    let parti = false;
    serveur.once("exit", () => { parti = true; });
    for (let i = 0; i < 400 && !parti && !pret; i++) { await new Promise((r) => setTimeout(r, 100)); pret = !parti && await fetch(`http://127.0.0.1:${port}/`).then(() => true, () => false); }
    if (!pret) serveur.kill();
  }
  const chrome = process.env.PW_CHROMIUM || (existsSync("/opt/pw-browsers/chromium") ? "/opt/pw-browsers/chromium" : undefined);
  const navigateur = await chromium.launch({ executablePath: chrome, args: HORS_LIGNE }), donnees = profil(nom, { flags: "production", ...(instant ? { now: new Date(instant) } : {}) });
  donnees.flags["screens.laboratoire"] = true; // fermé en production : ses écrans se regardent ici avant de s'ouvrir
  return {
    donnees, adresse: `http://127.0.0.1:${port}`,
    async contexte(largeur, hauteur = 844, { visiteur = false } = {}) {
      const c = await navigateur.newContext({ viewport: { width: largeur, height: hauteur }, serviceWorkers: "block", locale: "fr-FR", timezoneId: "Europe/Paris", reducedMotion: "reduce", hasTouch: largeur < 900, isMobile: largeur < 900 });
      await c.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort("internetdisconnected"));
      await c.addInitScript(() => { try { localStorage.setItem("titan_ga4_consent_v1", "denied"); } catch { /* sans mémoire */ } });
      if (instant) await c.clock.setFixedTime(new Date(instant));
      if (!visiteur) await c.route((u) => u.pathname.endsWith("/js/config.js"), async (r) => { const x = await r.fetch(); await r.fulfill({ response: x, body: (await x.text()) + connectedScript(donnees) }); });
      return c;
    },
    async fermer() { await navigateur.close(); serveur.kill(); },
  };
}
