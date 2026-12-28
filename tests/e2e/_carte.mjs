// Outils communs aux parcours de la carte des sorties (N4) : un compte simulé avec ses sorties, ses portions et ses zones, et l'hébergeur de la
// carte joué par les morceaux de tests/fixtures/carte. Aucun hôte externe n'est appelé ; la page garde la vraie adresse de la carte.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { createServer } from "node:net";
import { after, before } from "node:test";
import { chromium } from "playwright";
import { style } from "../../tools/carte/style.mjs";
import { connectedScript } from "../../tools/visual/fixture-connected.mjs";
import { profil } from "../../tools/visual/profils.mjs";
import { montee, T0, TRACES } from "../fixtures/carte/traces.cjs";
import { completer } from "./_completer.mjs";
import { pret } from "./_progres.mjs";

const ROOT = new URL("../..", import.meta.url).pathname, require = createRequire(import.meta.url), T = require("../../js/core/trace.js");
export const HOTE = "https://carte.titan-app.fr", JOUR = 864e5;
const POLITIQUE = /Content-Security-Policy\s*=\s*"([^"]+)"/.exec(readFileSync(`${ROOT}netlify.toml`, "utf8"))[1].replace("; upgrade-insecure-requests", "");
export const etat = { base: "" };
let serveur, navigateur;

export function demarrer() {
  before(async () => {
    const port = await new Promise((ok) => { const p = createServer(); p.listen(0, () => { const n = p.address().port; p.close(() => ok(n)); }); });
    etat.base = `http://127.0.0.1:${port}`;
    serveur = spawn(process.execPath, ["tools/serve-public.mjs", String(port)], { cwd: ROOT, stdio: "ignore" });
    let pretLa = false;
    for (let i = 0; i < 50 && !pretLa; i++) { try { pretLa = (await fetch(etat.base + "/")).ok; } catch {} if (!pretLa) await new Promise((r) => setTimeout(r, 100)); }
    assert.ok(pretLa, "serveur local démarré");
    navigateur = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  });
  after(async () => { await navigateur?.close(); serveur?.kill(); });
}

const uuid = (n) => `00000000-0000-4000-8000-0000000d${String(n).padStart(4, "0")}`;
const longueur = (t) => { const r = (x) => x * Math.PI / 180; return t.segs.reduce((d, s) => d + s.slice(1).reduce((n, p, i) => n + Math.hypot((p.lat - s[i].lat) * 111195, (p.lon - s[i].lon) * 111195 * Math.cos(r(p.lat))), 0), 0); };
/** Une ligne de la bibliothèque, telle que le serveur la garde. */
export function ligne(n, t, { sport = "trail", origin = "recorded", eventId = null, name = "" } = {}) {
  const points = t.segs.flat(), t0 = points[0].t || T0 + n * JOUR;
  return { id: uuid(n), sport, startedAt: new Date(t0).toISOString(), distanceM: Math.round(longueur(t)), durationS: points.at(-1).t ? Math.round((points.at(-1).t - points[0].t) / 1000) : 0, ascentM: 400, points: points.length, eventId, name, origin, summary: null, track: T.encoder(t, { t0 }) };
}
/** La même montée, cinq fois : 28, 21, 14 et 7 jours avant, puis la sortie affichée. */
export const memes = () => [[1, .9, -28], [2, 1.1, -21], [3, .95, -14], [4, 1.05, -7]].map(([n, facteur, j]) => ligne(n, montee({ facteur, t0: T0 + j * JOUR })));

/** L'hébergeur de la carte, joué par les morceaux de tests/fixtures/carte. carte : la liste de ce qui lui est demandé. */
export const hebergeur = (contexte, { presente = true, carte = [] } = {}) => contexte.route(`${HOTE}/**`, (r) => {
  const nom = new URL(r.request().url()).pathname.slice(1); carte.push(nom);
  if (!presente) return r.abort("namenotresolved");
  const entetes = { "access-control-allow-origin": "*", "access-control-expose-headers": "ETag, Content-Range, Content-Length", etag: '"essai"' };
  if (nom === "carte.json") return r.fulfill({ headers: entetes, json: { version: "essai", styles: { fr: `${HOTE}/style-essai-fr.json` } } });
  if (nom.startsWith("style-")) return r.fulfill({ headers: entetes, json: style({ base: HOTE, fichiers: { fond: "fond.pmtiles", courbes: "courbes.pmtiles", relief: "relief.pmtiles" } }) });
  const f = `${ROOT}tests/fixtures/carte/${nom}`;
  if (!/^[a-z]+\.pmtiles$/.test(nom) || !existsSync(f)) return r.fulfill({ status: 404, headers: entetes });
  const tout = readFileSync(f), m = /bytes=(\d+)-(\d+)/.exec(r.request().headers().range || ""), a = m ? +m[1] : 0, b = m ? Math.min(+m[2], tout.length - 1) : tout.length - 1;
  return r.fulfill({ status: m ? 206 : 200, headers: { ...entetes, "content-type": "application/octet-stream", "content-range": `bytes ${a}-${b}/${tout.length}` }, body: tout.subarray(a, b + 1) });
});

/** L'identité de connexion du compte simulé, telle que la session la porte. */
export const IDENTITE = "0b9d2f4e-51c6-4c7a-8a3d-6f20e4b7c915";

/** Ouvre une page avec un compte simulé. sorties : (id de la séance) → lignes de la bibliothèque. carte : l'hébergeur répond, ou « absente ». */
export async function ouvrir(chemin, { largeur = 390, hauteur = 844, drapeaux = {}, sorties = null, abonne = false, fond = "presente", manquent = [], zones = [], suivies = [], partage = undefined, trace = null, echelle = 1, avant = null, heure = null, retire = null, cle = undefined, identites = [{ identity_id: IDENTITE, id: "camille", provider: "email", created_at: "2026-05-01T08:00:00.5Z" }] } = {}) {
  const contexte = await navigateur.newContext({ viewport: { width: largeur, height: hauteur }, deviceScaleFactor: echelle, serviceWorkers: "block", locale: "fr-FR", timezoneId: "Europe/Paris", reducedMotion: "reduce", hasTouch: largeur < 700, isMobile: largeur < 700, acceptDownloads: true });
  const dehors = [], carte = [], erreurs = [];
  await contexte.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => { dehors.push(r.request().url()); return r.abort("internetdisconnected"); });
  await hebergeur(contexte, { presente: fond === "presente", carte });
  // La vraie politique de sécurité du site, sur chaque page.
  await contexte.route((u) => u.origin === etat.base && !/\.\w+$/.test(u.pathname), async (r) => { const rep = await r.fetch(); return r.fulfill({ response: rep, headers: { ...rep.headers(), "content-security-policy": POLITIQUE } }); });
  await contexte.addInitScript(() => { try { localStorage.setItem("titan_ga4_consent_v1", "denied"); } catch {} });
  if (avant) await contexte.addInitScript(avant);
  if (heure) await contexte.clock.install({ time: heure });
  const donnees = profil(abonne ? "abonne" : "regulier", { flags: "production" });
  donnees.authUser.identities = identites;
  Object.assign(donnees.flags, { "screens.activityhub": true, "screens.routes": true, "screens.traces": true, "screens.carte": true, ...drapeaux });
  donnees.rpc.titan_submit_training_session = { log_id: "00000000-0000-4000-8000-00000000a001", xp: 312, credits: 31, requested_xp: 312, level_after: 14, xp_after: 4797, leveled_up: 0 };
  const seance = donnees.history.find((l) => l.unit === "km"), eventId = seance.details.client_event_id || seance.client_event_id;
  Object.assign(seance, { sport: "trail", val: 13.4 }); seance.details = { ...seance.details, gpxStats: seance.details.gpxStats || { kind: "recorded" } };
  const lignes = sorties ? sorties(eventId) : [...memes(), ligne(9, trace || montee(), { eventId })];
  const serveurSimule = `;(() => { const c = window.titanClient; if (!c || c.__carte) return; c.__carte = true;
    const vrai = c.rpc.bind(c), lignes = ${JSON.stringify(lignes)}, manquent = ${JSON.stringify(manquent)}, srv = window.__carte = { appels: [], zones: ${JSON.stringify(zones)}, suivies: ${JSON.stringify(suivies)}, partage: ${JSON.stringify(partage ?? null)}, coupe: false, erreur: null, retire: ${JSON.stringify(retire)}, cle: ${JSON.stringify({ sait: cle !== undefined, vaut: cle ?? null })} };
    const forme = ({ track, ...r }) => ({ ...r }), non = (message, code = "22023") => ({ data: null, error: { message, code }, status: 400 }), oui = (data) => ({ data: structuredClone(data), error: null });
    c.rpc = async (nom, a = {}) => {
      if (!/^titan_(route|routes|private_zone|private_zones|stretch|stretches|my_place_key)_/.test(nom)) return vrai(nom, a);
      srv.appels.push([nom, structuredClone(a)]);
      if (srv.coupe) return { data: null, error: { message: "Failed to fetch", code: "" }, status: 0 };
      if (manquent.includes(nom)) return { data: null, error: { message: "Could not find the function", code: "PGRST202" }, status: 404 };
      if (srv.erreur?.[nom]) return non(srv.erreur[nom]);
      if (nom === "titan_my_place_key_v1") return srv.cle.sait ? oui(srv.cle.vaut) : { data: null, error: { message: "Could not find the function", code: "PGRST202" }, status: 404 };
      const r = lignes.find((x) => x.id === a.p_id);
      if (nom === "titan_routes_v1" || nom === "titan_routes_v2") return oui(lignes.map(forme).sort((x, y) => y.startedAt.localeCompare(x.startedAt)));
      if (nom === "titan_route_for_event_v1") { const x = lignes.find((y) => y.eventId === a.p_event_id); return oui(x ? forme(x) : null); }
      if (nom === "titan_route_get_v1" || nom === "titan_route_get_v2") return r ? oui(r) : non("ROUTE_NOT_FOUND");
      if (nom === "titan_routes_near_v1") return oui(lignes.filter((x) => x.origin === "recorded").map(({ id, sport, startedAt }) => ({ id, sport, startedAt })));
      if (nom === "titan_route_shared_v1") { if (!r) return non("ROUTE_NOT_FOUND"); const tout = a.p_hide_start === false, points = r.track.segs.map((s) => s.map(([lat, lon]) => [lat, lon])); if (tout) return oui(srv.partageEntier || { segs: points, distanceM: r.distanceM, seconds: r.durationS || null, cut: false }); if (srv.partage) return oui(srv.partage); return oui({ segs: points.map((s) => s.slice(40, -40)), distanceM: 1, seconds: null, cut: true }); }
      if (nom === "titan_stretches_v1") return oui(srv.suivies);
      if (nom === "titan_stretch_save_v1") { const id = "00000000-0000-4000-8000-0000000e" + String(srv.suivies.length + 1).padStart(4, "0"); srv.suivies.push({ id, name: a.p_name, sport: a.p_sport, line: a.p_line }); return oui({ id, created: true }); }
      if (nom === "titan_stretch_delete_v1") { srv.suivies = srv.suivies.filter((x) => x.id !== a.p_id); return oui(true); }
      if (nom === "titan_private_zones_v1") return oui(srv.zones);
      if (nom === "titan_private_zone_save_v1") { const z = { name: a.p_name, lat: a.p_lat, lon: a.p_lon, radiusM: a.p_radius_m }; if (a.p_id) { srv.zones = srv.zones.map((x) => (x.id === a.p_id ? { ...x, ...z } : x)); return oui({ id: a.p_id, created: false, ...srv.retire }); } if (srv.zones.length >= 5) return non("ZONE_LIMIT"); const id = "00000000-0000-4000-8000-0000000f" + String(srv.zones.length + 1).padStart(4, "0"); srv.zones.push({ id, ...z }); return oui({ id, created: true, ...srv.retire }); }
      if (nom === "titan_private_zone_delete_v1") { srv.zones = srv.zones.filter((x) => x.id !== a.p_id); return oui(true); }
      return oui(null);
    }; })();`;
  const script = connectedScript(donnees) + serveurSimule;
  await contexte.route((u) => u.pathname === "/js/config.js", (r) => completer(r, script));
  const page = await contexte.newPage(); page.setDefaultTimeout(8000);
  page.on("pageerror", (e) => erreurs.push(e.message));
  page.on("console", (m) => { if (/Content Security Policy|Content-Security-Policy/i.test(m.text())) erreurs.push(m.text()); });
  const adresse = chemin === "seance" ? `/journal?session=${encodeURIComponent(seance.id)}` : chemin;
  await page.goto(etat.base + adresse, { waitUntil: "load" });
  if (/journal/.test(adresse)) await pret(page);
  return { page, contexte, dehors, carte, erreurs, seance, eventId, lignes, appels: (nom) => page.evaluate((n) => window.__carte.appels.filter(([x]) => x === n).map(([, a]) => a), nom), fermer: async () => { await contexte.unrouteAll({ behavior: "ignoreErrors" }); await contexte.close(); } };
}
export { TRACES };
