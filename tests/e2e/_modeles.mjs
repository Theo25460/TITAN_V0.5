// Les parcours de N2 (séance structurée, modèles, bibliothèque) : un compte de démonstration dont les modèles vivent dans un serveur simulé.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { chromium } from "playwright";
import { connectedScript } from "../../tools/visual/fixture-connected.mjs";
import { profil } from "../../tools/visual/profils.mjs";
import { completer } from "./_completer.mjs";
const ROOT = new URL("../..", import.meta.url).pathname;
export const FEUILLE = "dialog.feuille[open]";
export const plat = texte => String(texte).replace(/\s+/g, " ").trim();

export async function demarrer() {
  const port = await new Promise(resolve => { const probe = createServer(); probe.listen(0, () => { const p = probe.address().port; probe.close(() => resolve(p)); }); });
  const base = `http://127.0.0.1:${port}`, server = spawn(process.execPath, ["tools/serve-public.mjs", String(port)], { cwd: ROOT, stdio: "ignore" });
  let ready = false;
  for (let i = 0; i < 50 && !ready; i++) { try { ready = (await fetch(base + "/")).ok; } catch {} if (!ready) await new Promise(r => setTimeout(r, 100)); }
  assert.ok(ready);
  const browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
  return { base, browser, fermer: async () => { await browser.close(); server.kill(); } };
}

/** Le compte côté serveur : il garde les modèles et les exercices, refuse au-delà de la limite, et compte ce qu'il reçoit. */
export function bibliothequeSimulee({ limite = 5, coupee = false, absente = false } = {}) {
  const s = { templates: [], exercises: [], appels: [], seances: [], envois: 0, coupee, absente };
  const rayon = quoi => (quoi.startsWith("template") ? s.templates : s.exercises);
  s.repondre = (nom, args) => {
    if (nom === "titan_submit_training_session") {
      s.envois++;
      if (s.coupee) return null;
      const id = args.p_details.client_event_id;
      if (!s.seances.some(x => x.p_details.client_event_id === id)) s.seances.push(args);
      return [{ log_id: id, xp: 20, xp_after: 20, credits_after: 5, level_after: 1 }];
    }
    s.appels.push([nom, args]);
    if (s.absente) return { data: null, error: { code: "PGRST202", message: `Could not find the function public.${nom}` } };
    if (s.coupee) return { data: null, error: { message: "TypeError: Failed to fetch" } };
    const refused = [];
    for (const { do: quoi, at, ...x } of args?.p_ops || []) {
      const liste = rayon(quoi), i = liste.findIndex(y => y.id === x.id);
      if (quoi.endsWith("_remove")) { if (i >= 0) liste.splice(i, 1); continue; }
      if (i < 0 && quoi === "template" && liste.length >= limite) { refused.push({ id: x.id, code: "FULL" }); continue; }
      if (i >= 0) liste.splice(i, 1);
      liste.unshift({ ...x, updated_at: new Date(at || Date.now()).toISOString() });
    }
    const library = { v: 1, templates: s.templates, exercises: s.exercises, limits: { templates: limite, exercises: 100 } };
    return { data: args?.p_ops ? { refused, library } : library, error: null };
  };
  return s;
}

/** Quand une adresse n'atteint pas « load » à temps, dit ce que la page attendait. L'essai reste rouge, avec la même erreur : son message en dit seulement plus. */
export function suivreNavigation(page, base) {
  let debut = Date.now(), adresse = "";
  const attente = new Map(), suite = [], court = url => url.replace(base, "").slice(0, 160);
  const noter = quoi => { suite.push([Date.now(), quoi]); if (suite.length > 40) suite.shift(); };
  const fini = r => attente.delete(r);
  page.on("request", r => attente.set(r, { depuis: Date.now(), type: r.resourceType(), url: court(r.url()), recue: false }));
  page.on("response", r => { const x = attente.get(r.request()); if (x) x.recue = true; });
  page.on("requestfinished", fini); page.on("requestfailed", fini);
  page.on("framenavigated", f => noter(`${f === page.mainFrame() ? "framenavigated" : "framenavigated (cadre)"} ${court(f.url())}`));
  page.on("domcontentloaded", () => noter("domcontentloaded")); page.on("load", () => noter("load")); page.on("crash", () => noter("crash"));
  const etat = () => { let minuterie; const lu = page.evaluate(() => ({ readyState: document.readyState, href: location.href, history: history.length, loadEventEnd: performance.getEntriesByType("navigation")[0]?.loadEventEnd ?? null })).then(x => `readyState ${x.readyState}, adresse ${court(x.href)}, history.length ${x.history}, loadEventEnd ${x.loadEventEnd}`, e => `page illisible : ${e.message.split("\n")[0]}`);
    return Promise.race([lu, new Promise(ok => { minuterie = setTimeout(ok, 2000, "page muette"); })]).finally(() => clearTimeout(minuterie)); };
  return {
    depart: chemin => { debut = Date.now(); adresse = chemin; },
    raconter: async erreur => {
      const maintenant = Date.now(), requetes = [...attente.values()].map(x => `  ${x.type} ${x.url}, ${maintenant - x.depuis} ms${x.recue ? ", réponse commencée" : ""}`), evenements = suite.map(([t, quoi]) => `  ${new Date(t).toISOString().slice(11, 23)} (${t - debut} ms) ${quoi}`);
      const avant = erreur.message, trace = [`${adresse} n'a pas atteint « load ». Départ ${new Date(debut).toISOString().slice(11, 23)}.`, `Requêtes en attente : ${requetes.length || "aucune"}`, ...requetes, "Événements :", ...(evenements.length ? evenements : ["  aucun"]), `Page : ${await etat()}`].join("\n");
      erreur.message = `${avant}\n${trace}`; erreur.stack = String(erreur.stack).includes(avant) ? erreur.stack.replace(avant, () => erreur.message) : `${erreur.name}: ${erreur.message}\n${erreur.stack}`;
      return erreur;
    },
  };
}

/** Une page connectée. `drapeau` ouvre N2 ; `tardifs` : la réponse sur les fonctions ouvertes attend window.lacherDrapeaux() ; `serveur` est partagé entre deux appareils d'un même compte. */
export async function ouvrir({ base, browser }, { nom = "regulier", width = 390, height = 844, drapeau = true, drapeaux = {}, tardifs = false, serveur = bibliothequeSimulee(), preparer = null, horloge = null, echelle = 1 } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: echelle, serviceWorkers: "block", locale: "fr-FR", timezoneId: "Europe/Paris", reducedMotion: "reduce", hasTouch: width < 700, isMobile: width < 700 });
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, route => route.abort("internetdisconnected"));
  await context.addInitScript(() => { try { localStorage.setItem("titan_ga4_consent_v1", "denied"); } catch {} });
  const data = profil(nom, { flags: "production" }), jour = new Date().toDateString();
  data.history = data.history.filter(l => new Date(l.performed_at || l.created_at || l.date).toDateString() !== jour);
  Object.assign(data.flags, drapeau ? { "screens.structure": true } : {}, drapeaux);
  preparer?.(data);
  await context.exposeFunction("serveurModeles", (n, args) => serveur.repondre(n, args));
  const script = `${connectedScript(data)};(() => { const c = window.titanClient, rpc = c.rpc.bind(c); const lache = ${tardifs} ? new Promise(ok => { window.lacherDrapeaux = ok; Object.keys(localStorage).filter(k => k.startsWith("titan_flags_v1:")).forEach(k => localStorage.removeItem(k)); }) : null;
    c.rpc = (n, args) => lache && n === "titan_feature_flags_v1" ? lache.then(() => rpc(n, args)) : n.startsWith("titan_session_library") ? window.serveurModeles(n, args ? JSON.parse(JSON.stringify(args)) : null) : rpc(n, args);
    const envoyer = window.fetch; window.fetch = async (u, o) => { if (!/\\/rpc\\/titan_submit_training_session$/.test(String(u?.url || u))) return envoyer(u, o);
      const r = navigator.onLine ? await window.serveurModeles("titan_submit_training_session", JSON.parse(o.body)) : null; if (!r) throw new TypeError("Failed to fetch"); return new Response(JSON.stringify(r), { status: 200, headers: { "content-type": "application/json" } }); }; })();`;
  // R7 : le compte simulé reçoit la réponse sur les données de santé et, comme le vrai SDK, la garde dans la session.
  const compte = `;(() => { const c = window.titanClient, u = window.__connected.fx.authUser; if (!c || !u) return;
    try { const deja = JSON.parse(localStorage.getItem("titan_supabase_auth_v1") || "null")?.user; if (deja?.id === u.id && deja.user_metadata?.health_consent) u.user_metadata = { ...u.user_metadata, health_consent: deja.user_metadata.health_consent }; } catch {}
    c.auth.updateUser = async ({ data }) => { u.user_metadata = { ...u.user_metadata, ...data };
      localStorage.setItem("titan_supabase_auth_v1", JSON.stringify({ access_token: window.__connected.fx.token, token_type: "bearer", expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: "fixture", user: u }));
      return { data: { user: u }, error: null }; }; })();`;
  await context.route(url => url.pathname === "/js/config.js", route => completer(route, script + compte));
  const page = await context.newPage(), erreurs = [];
  page.setDefaultTimeout(10000);
  if (horloge) await page.clock.install({ time: horloge });
  page.on("pageerror", e => erreurs.push(e.message));
  const pret = async () => { await page.waitForFunction(() => window.state?.user && window.titanShell); await page.waitForFunction(() => window.titanCloudHistoryLoadedAt, null, { timeout: 8000 }); };
  const suivi = suivreNavigation(page, base);
  const aller = async chemin => { suivi.depart(chemin); try { await page.goto(base + chemin, { waitUntil: "load" }); } catch (e) { throw await suivi.raconter(e); } await pret(); };
  return { page, context, serveur, erreurs, pret, aller };
}
export const enregistrees = page => page.evaluate(() => window.state.history.length);
export const derniere = page => page.evaluate(() => [...window.state.history].sort((a, b) => Date.parse(b.created_at || b.date) - Date.parse(a.created_at || a.date))[0]);
export const attendre = (page, n) => page.waitForFunction(x => window.state.history.length > x, n, { timeout: 8000 });

const uuid = n => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
export const SQUAT = { id: uuid(1), title: "Bas du corps", structure: { v: 1, parts: [{ sport: "muscu_gym", blocks: [
  { ex: "squat", name: "Squat", kind: "weighted", rest: 90, sets: [{ plan: { reps: 8, kg: 60 } }, { plan: { reps: 8, kg: 60 } }, { plan: { reps: 8, kg: 60 } }] },
  { ex: "gainage-planche", name: "Gainage", kind: "hold", rest: 60, sets: [{ plan: { s: 45 } }, { plan: { s: 45 } }] }] }] } };
export const TRIATHLON = { id: uuid(2), title: "Triathlon court", structure: { v: 1, parts: [{ sport: "swimming", plan: { m: 750, min: 16 } }, { sport: "transition" }, { sport: "cycling_road", plan: { km: 20, min: 38 } }, { sport: "transition" }, { sport: "running", plan: { km: 5, min: 25 } }] } };
