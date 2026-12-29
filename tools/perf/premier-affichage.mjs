#!/usr/bin/env node
// F28 — le premier affichage, mesuré comme sur un téléphone moyen. Sert le site construit (dist/, « pnpm run build » d'abord) sous son vrai
// nom, https://titan-app.fr, mais depuis cette machine : HTTP/2, Brotli et les en-têtes de netlify.toml, comme Netlify. Un faux Supabase
// répond sous le vrai nom aussi. Le navigateur ne connaît aucune autre adresse : rien ne peut joindre la production.
//   - la liaison : 150 ms aller-retour et 1,6 Mbit/s partagés par toutes les connexions (la « 4G lente » de Lighthouse). Elle est simulée
//     sous le chiffrement, octet par octet : l'ouverture d'une connexion, les attentes en chaîne et l'ordre d'envoi coûtent leur vrai prix ;
//   - l'ordre d'envoi : « --ordre priorites » suit ce que le navigateur demande (en-tête « priority »), « --ordre egal » partage la liaison
//     entre toutes les réponses ouvertes. On ne sait pas lequel des deux ressemble à l'hébergeur : une correction doit gagner dans les deux ;
//   - le processeur : quatre fois plus lent (Emulation.setCPUThrottlingRate) ;
//   - première visite : rien en réserve, mais un compte déjà connecté. Seconde visite : la même page, service worker installé.
// Usage : node tools/perf/premier-affichage.mjs [--passages 5] [--pages accueil,aventure] [--dist dist,/autre/dist] [--seconde] [--apres-vitrine] [--ordinateur] [--ensuite 2500] [--out f.json]
// « --apres-vitrine » : l'accueil public d'abord, le temps que la copie hors ligne s'installe, puis la page demandée, avec le compte. C'est le
// chemin d'une personne sur un nouvel appareil : les fichiers sont là, rien du compte ne l'est encore.
// Avec deux dossiers, les passages alternent : c'est la seule façon honnête de comparer deux versions sur une machine qui travaille.
// Ces nombres sont ceux d'un laboratoire. Ils comparent deux versions, ils ne disent pas ce que vivent les vrais visiteurs.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createSecureServer } from "node:http2";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { extname, join, resolve } from "node:path";
import { Duplex } from "node:stream";
import { runInNewContext } from "node:vm";
import { brotliCompressSync, constants } from "node:zlib";
import { chromium } from "playwright";
import { HORS_LIGNE } from "../lib/hors-ligne.mjs";
import { buildConnectedData } from "../visual/fixture-connected.mjs";

const RACINE = new URL("../..", import.meta.url).pathname;
const option = (nom, defaut) => { const i = process.argv.indexOf(`--${nom}`); return i > 0 ? process.argv[i + 1] : defaut; };
const PASSAGES = Number(option("passages", 5));
const DOSSIERS = String(option("dist", join(RACINE, "dist"))).split(",").map((d) => resolve(d));
const SECONDE = process.argv.includes("--seconde");
const APRES_VITRINE = process.argv.includes("--apres-vitrine");
const SORTIE = option("out", null);
const ALLER_RETOUR = Number(option("rtt", 150)), DEBIT = Number(option("debit", 1600)) * 1000 / 8 / 1000; // octets par milliseconde
const PROCESSEUR = Number(option("cpu", 4));
const ORDRE = option("ordre", "priorites");
const SITE = "titan-app.fr", BASE = "oubmftfufwwzwpgvrcag.supabase.co";

/* « Prêt » : ce que la page promet est à l'écran, sous le doigt, et ses scripts ont tourné. Sur l'Accueil et l'Aventure, c'est le compte
   lui-même (ses séances, ses balises gagnées), pas l'écran d'un visiteur que l'appareil montre avant d'avoir reconnu la personne. */
const PAGES = {
  vitrine: { url: "/", pret: ".pub-hero a.btn, .pub-hero a[href*='onboarding'], .pub-hero a[href*='play.google']" },
  connexion: { url: "/login", pret: "#auth input[type=email]" },
  accueil: { url: "/aujourdhui", compte: true, pret: "#qg [data-partie=objectif] a, #qg [data-partie=objectif] button, #qg [data-partie=dernieres] a" },
  seance: { url: "/training", compte: true, pret: "#contenu button:not([disabled]), #contenu input" },
  aventure: { url: "/adventure", compte: true, ensuite: 7000 /* la grande image du chapitre arrive tard */, pret: "#contenu .cr-balise[data-etat=allumee]" },
  sport: { url: "/suivi-velo", pret: "main a[href*='onboarding'], main a[href*='login']" },
};
const CHOIX = String(option("pages", Object.keys(PAGES).join(","))).split(",");

/* ---------- La liaison lente ---------- */
class Liaison {
  constructor() { this.active = true; this.libre = 0; this.reponses = []; this.pompe = null; this.dus = 0; }
  /** Quand ces octets auront quitté le serveur. */
  depart(octets) { const t = performance.now(); this.dus = Math.max(0, this.dus - octets); if (!this.active) return t; this.libre = Math.max(t, this.libre) + octets / DEBIT; return this.libre; }
  get trajet() { return this.active ? ALLER_RETOUR / 2 : 0; }
  /** Une réponse prend son tour. Node seul enverrait tout d'un bloc et n'annoncerait la fin d'un petit fichier qu'après les gros. */
  envoyer(req, res, corps) {
    if (!corps.length) return res.end();
    const u = /u=(\d)/.exec(req.headers.priority || "");
    this.reponses.push({ res, corps, de: 0, urgence: ORDRE === "egal" ? 3 : u ? Number(u[1]) : 3, partage: ORDRE === "egal" || /(^|,\s*)i\b/.test(req.headers.priority || "") });
    this.pomper();
  }
  pomper() {
    if (this.pompe) return;
    while (this.reponses.length && (!this.active || (this.dus < 1024 && this.libre - performance.now() < 15))) {
      const r = this.reponses.reduce((a, b) => (b.urgence < a.urgence ? b : a)), bout = r.corps.subarray(r.de, (r.de += this.active ? 4096 : r.corps.length));
      this.reponses.splice(this.reponses.indexOf(r), 1);
      if (r.res.destroyed) continue;
      this.dus += bout.length; // jusqu'à leur passage sous le chiffrement, qui les compte
      if (r.de >= r.corps.length) r.res.end(bout);
      else { r.res.write(bout); if (r.partage) this.reponses.push(r); else this.reponses.unshift(r); }
    }
    if (this.reponses.length) this.pompe = setTimeout(() => { this.pompe = null; this.pomper(); }, this.active ? Math.max(1, this.libre - performance.now() - 12) : 0);
  }
}
let liaison = new Liaison(); // une par visite
/** Une file : chacun part à son heure, jamais avant celui d'avant (deux minuteries de la même milliseconde peuvent s'échanger). */
class File {
  constructor() { this.attente = []; this.minuterie = null; }
  poser(t, f) { this.attente.push([t, f]); if (!this.minuterie) this.armer(); }
  armer() { this.minuterie = setTimeout(() => { this.minuterie = null; while (this.attente.length && this.attente[0][0] <= performance.now() + 0.5) this.attente.shift()[1](); if (this.attente.length && !this.minuterie) this.armer(); }, Math.max(0, this.attente[0][0] - performance.now())); }
}
class Ralentie extends Duplex {
  constructor(prise) {
    super({ writableHighWaterMark: 1 });
    this.prise = prise; this.arrivee = new File(); this.partie = new File(); this.trajet = new File();
    this.ouverte = performance.now() + (this.l.active ? ALLER_RETOUR : 0); // l'ouverture TCP
    const recevoir = (b) => this.arrivee.poser(Math.max(performance.now(), this.ouverte) + this.l.trajet, () => { if (!this.destroyed) this.push(b); });
    prise.on("data", recevoir); prise.on("end", () => recevoir(null));
    prise.on("error", () => this.destroy()); prise.on("close", () => this.destroy());
  }
  get l() { return liaison; } // la connexion reste ouverte d'une visite à la suivante
  _read() {}
  _write(b, _e, fini) { // par paquets de 1 400 octets, réservés d'avance : la pompe voit ainsi combien d'octets attendent encore
    let t = 0;
    for (let de = 0; de < b.length; de += 1400) {
      const paquet = Buffer.from(b.subarray(de, de + 1400));
      t = this.l.depart(paquet.length);
      this.trajet.poser(t + this.l.trajet, () => { if (!this.prise.destroyed) this.prise.write(paquet); });
    }
    this.partie.poser(t, fini);
  }
  _final(fini) { this.trajet.poser(performance.now() + this.l.trajet, () => { this.prise.end(); fini(); }); }
  _destroy(e, fini) { this.prise.destroy(); fini(e); }
}

/* ---------- Le site, servi comme par Netlify ---------- */
const TYPES = { ".css": "text/css; charset=utf-8", ".html": "text/html; charset=utf-8", ".ico": "image/x-icon", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8", ".json": "application/json; charset=utf-8", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".txt": "text/plain; charset=utf-8", ".webp": "image/webp", ".xml": "application/xml; charset=utf-8" };
const REGLES = [...readFileSync(join(RACINE, "netlify.toml"), "utf8").matchAll(/\[\[headers\]\]\s+for = "([^"]+)"\s+\[headers\.values\]\n((?:\s+[\w-]+ = "[^\n]*"\n)+)/g)]
  .map(([, pour, valeurs]) => ({ pour: new RegExp(`^${pour.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*")}$`), valeurs: Object.fromEntries([...valeurs.matchAll(/([\w-]+) = "([^\n]*)"/g)].map(([, n, v]) => [n.toLowerCase(), v])) }));
const memoire = new Map();
function fichier(dossier, chemin) {
  const cle = `${dossier}${chemin}`;
  if (memoire.has(cle)) return memoire.get(cle);
  let cible = resolve(dossier, `.${decodeURIComponent(chemin)}`), statut = 200;
  if (chemin.endsWith("/")) cible = join(cible, "index.html");
  if (!existsSync(cible) && !extname(cible)) cible += ".html";
  if (!cible.startsWith(dossier) || !existsSync(cible) || statSync(cible).isDirectory()) { cible = join(dossier, "404.html"); statut = 404; }
  const brut = readFileSync(cible), ext = extname(cible), type = TYPES[ext] || "application/octet-stream";
  const texte = /^text|json|xml|javascript|svg/.test(type);
  const corps = texte ? brotliCompressSync(brut, { params: { [constants.BROTLI_PARAM_QUALITY]: 5 } }) : brut;
  const entetes = { "cache-control": "public, max-age=0, must-revalidate", ...Object.assign({}, ...REGLES.filter((r) => r.pour.test(chemin)).map((r) => r.valeurs)), "content-type": type, etag: `"${createHash("sha256").update(brut).digest("hex").slice(0, 16)}"`, ...(texte ? { "content-encoding": "br", vary: "accept-encoding" } : {}) };
  const f = { corps, entetes, statut };
  memoire.set(cle, f);
  return f;
}
let dossier = DOSSIERS[0], envoyes = 0;
function servirSite(req, res) {
  const chemin = req.url.split("?")[0];
  if (req.method !== "GET" && req.method !== "HEAD" || chemin.startsWith("/.netlify/")) { res.writeHead(404); return res.end(); }
  const f = fichier(dossier, chemin);
  if (req.headers["if-none-match"] === f.entetes.etag) { res.writeHead(304, { etag: f.entetes.etag, "cache-control": f.entetes["cache-control"] }); return res.end(); }
  envoyes += f.corps.length;
  res.writeHead(f.statut, { ...f.entetes, "content-length": f.corps.length });
  liaison.envoyer(req, res, f.corps);
}

/* ---------- Le faux Supabase : les réponses du compte de démonstration ---------- */
const compte = buildConnectedData();
const catalogue = (() => { // la table « sports », tirée de la copie que l'application emporte
  const w = {}; w.window = w; w.self = w; w.globalThis = w;
  runInNewContext(readFileSync(join(RACINE, "js/core/sports-catalog.js"), "utf8"), w);
  return (w.TITAN_SPORTS_SNAPSHOT || []).map(([id, label, unit, cat, profil, , ordre, champs]) => ({ id, label, name: label, slug: id, unit, category: cat, balance_profile: profil, extra_fields: champs || [], sort_order: ordre, is_active: true, xp_multiplier: 1 }));
})();
const TABLES = { profiles: () => [compte.profile], training_logs: () => compte.history.map((l) => ({ ...l, user_id: compte.owner })), sport_goals: () => compte.goals, sports: () => catalogue };
const demandes = [];
function lignes(url, table) {
  let l = TABLES[table] ? TABLES[table]() : [];
  for (const [col, v] of url.searchParams) {
    const [, op, val] = /^(eq|gte|lte|gt|lt|in)\.(.*)$/.exec(v) || [];
    if (col === "or") { const c = /^\((\w+)\.lt\."([^"]*)",and\(\1\.eq\."\2",(\w+)\.lt\.([^)]*)\)\)$/.exec(v); if (c) l = l.filter((r) => String(r[c[1]]) < c[2] || (String(r[c[1]]) === c[2] && String(r[c[3]]) < c[4])); continue; }
    if (!op || !l.length || !(col in l[0])) continue;
    const dans = op === "in" ? val.slice(1, -1).split(",").map((x) => x.replace(/"/g, "")) : null;
    l = l.filter((r) => { const x = String(r[col]); return dans ? dans.includes(x) : op === "eq" ? x === val : op === "gte" ? x >= val : op === "lte" ? x <= val : op === "gt" ? x > val : x < val; });
  }
  for (const tri of (url.searchParams.get("order") || "").split(",").filter(Boolean).reverse()) { const [c, sens] = tri.split("."); l = [...l].sort((a, b) => (String(a[c]) < String(b[c]) ? -1 : String(a[c]) > String(b[c]) ? 1 : 0) * (sens === "desc" ? -1 : 1)); }
  return l;
}
function reponseRpc(nom, args) {
  if (!(nom in compte.rpc)) return undefined;
  let v = compte.rpc[nom];
  while (v && typeof v === "object" && v.__by) { const cle = String(v.__by.split(".").reduce((o, k) => o?.[k], args)); v = v.cases && cle in v.cases ? v.cases[cle] : v.default; }
  if (v?.__rows) { const r = v.__range; v = v.__rows.filter((x) => !r || ((args[r.from] == null || x[r.field] >= args[r.from]) && (args[r.to] == null || x[r.field] <= args[r.to]))); }
  return v?.__error ? undefined : v;
}
function servirBase(req, res) {
  const url = new URL(req.url, `https://${BASE}`), croise = { "access-control-allow-origin": "*", "access-control-allow-headers": "*, authorization, apikey, content-type, x-client-info, prefer, accept-profile, content-profile, range", "access-control-allow-methods": "*", "access-control-expose-headers": "content-range" };
  if (req.method === "OPTIONS") { res.writeHead(200, croise); return res.end(); }
  demandes.push(`${req.method} ${url.pathname}`);
  const morceaux = [];
  req.on("data", (b) => morceaux.push(b)).on("end", () => setTimeout(() => {
    let args = {}; try { args = JSON.parse(Buffer.concat(morceaux).toString() || "{}"); } catch { /* sans corps */ }
    const dire = (statut, corps, plus = {}) => { if (res.destroyed) return; const b = brotliCompressSync(Buffer.from(JSON.stringify(corps ?? null)), { params: { [constants.BROTLI_PARAM_QUALITY]: 4 } }); res.writeHead(statut, { ...croise, ...plus, "content-type": "application/json", "content-encoding": "br" }); liaison.envoyer(req, res, b); };
    if (url.pathname === "/auth/v1/user") return dire(200, compte.authUser);
    if (url.pathname.startsWith("/auth/v1/")) return dire(200, { external: { google: true } });
    const rpc = /^\/rest\/v1\/rpc\/(.+)$/.exec(url.pathname)?.[1];
    if (rpc) { const v = reponseRpc(rpc, args); return v === undefined ? dire(404, { code: "PGRST202", message: "absente du banc" }) : dire(200, v); }
    const table = /^\/rest\/v1\/(\w+)$/.exec(url.pathname)?.[1];
    if (!table) return dire(404, {});
    if (req.method !== "GET") return dire(req.method === "HEAD" ? 200 : 201, []);
    const l = lignes(url, table), du = Number(url.searchParams.get("offset") || 0), n = Number(url.searchParams.get("limit") || 1000), part = l.slice(du, du + n);
    if (/pgrst\.object/.test(req.headers.accept || "")) return part.length ? dire(200, part[0]) : dire(406, { code: "PGRST116", message: "0 ligne" });
    return dire(200, part, { "content-range": `${du}-${du + part.length - 1}/${l.length}` });
  }, 40)); // le temps de réponse d'une lecture simple
}

/* ---------- Le navigateur ---------- */
const tmp = mkdtempSync(join(tmpdir(), "titan-f28-"));
execFileSync("openssl", ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-keyout", join(tmp, "k.pem"), "-out", join(tmp, "c.pem"), "-days", "2", "-subj", `/CN=${SITE}`, "-addext", `subjectAltName=DNS:${SITE},DNS:${BASE}`], { stdio: "ignore" });
const cle = readFileSync(join(tmp, "k.pem")), cert = readFileSync(join(tmp, "c.pem"));
const empreinte = execFileSync("sh", ["-c", `openssl x509 -in ${join(tmp, "c.pem")} -pubkey -noout | openssl pkey -pubin -outform der | openssl dgst -sha256 -binary | openssl enc -base64`]).toString().trim();
rmSync(tmp, { recursive: true, force: true });
const ouvrir = (servir) => new Promise((ok) => {
  const h2 = createSecureServer({ key: cle, cert, allowHTTP1: true }, servir);
  h2.on("sessionError", () => {}); h2.on("tlsClientError", () => {});
  const porte = createServer((prise) => { prise.setNoDelay(true); h2.emit("connection", new Ralentie(prise)); });
  porte.listen(0, "127.0.0.1", () => ok(porte));
});
const [site, base] = [await ouvrir(servirSite), await ouvrir(servirBase)];
/* Un profil ordinaire, neuf à chaque passage. Le contexte habituel de Playwright est une navigation privée, où Chrome
   ignore `rel="preconnect"` : le banc ne verrait pas ce que gagne un vrai visiteur. */
const LANCEMENT = { args: [
  `--host-resolver-rules=MAP ${SITE}:443 127.0.0.1:${site.address().port}, MAP ${BASE}:443 127.0.0.1:${base.address().port}, MAP * ~NOTFOUND, EXCLUDE 127.0.0.1`,
  ...HORS_LIGNE.slice(1), `--ignore-certificate-errors-spki-list=${empreinte}`,
], ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}) };
let chromiumVersion = "";

/* Dans la page : les instants, relevés par le navigateur lui-même. */
function observer({ session, pret, cleSession, proprietaire, drapeaux, avecCompte }) {
  if (location.protocol !== "https:") return;
  try {
    localStorage.setItem("titan_ga4_consent_v1", "denied");
    if (avecCompte && location.pathname !== "/" && !localStorage.getItem(cleSession)) {
      localStorage.setItem(cleSession, JSON.stringify(session));
      localStorage.setItem("titan_first_run_guide_v2", "seen");
      localStorage.setItem("titan_flags_v1:" + proprietaire, JSON.stringify({ at: Date.now(), flags: drapeaux }));
    }
  } catch { /* pas de réserve */ }
  const m = (window.__f28 = { lcp: 0, quoi: "", cls: 0, longues: [], pret: 0, erreurs: [] });
  addEventListener("error", (e) => m.erreurs.push(String(e.message || e.target?.src || "")), true);
  new PerformanceObserver((l) => { for (const e of l.getEntries()) { m.lcp = e.startTime; const n = e.element; m.quoi = n ? `${n.tagName.toLowerCase()}${n.id ? "#" + n.id : ""}${n.classList?.[0] ? "." + n.classList[0] : ""}` : ""; } }).observe({ type: "largest-contentful-paint", buffered: true });
  new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) m.cls += e.value; }).observe({ type: "layout-shift", buffered: true });
  new PerformanceObserver((l) => { for (const e of l.getEntries()) m.longues.push([e.startTime, e.duration]); }).observe({ type: "longtask", buffered: true });
  const guetter = () => {
    if (document.readyState !== "loading") for (const n of document.querySelectorAll(pret)) {
      const r = n.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
      if (r.width < 4 || y < 0 || y > innerHeight || getComputedStyle(n).visibility === "hidden") continue;
      const dessus = document.elementFromPoint(x, y);
      if (dessus && (n.contains(dessus) || dessus.contains(n))) return setTimeout(() => { m.pret = performance.now(); m.cible = n.outerHTML.slice(0, 120); });
    }
    requestAnimationFrame(guetter);
  };
  requestAnimationFrame(guetter);
}
const relever = () => {
  const m = window.__f28, r = performance.getEntriesByType("resource"), n = performance.getEntriesByType("navigation")[0];
  const fcp = performance.getEntriesByName("first-contentful-paint")[0]?.startTime || 0;
  const genre = (e) => (/\.js(\?|$)/.test(e.name) ? "js" : /\.css(\?|$)/.test(e.name) ? "css" : /\.woff2/.test(e.name) ? "police" : /\.(webp|png|jpe?g|svg|ico)(\?|$)/.test(e.name) ? "image" : /supabase/.test(e.name) ? "serveur" : "autre");
  const poids = {}, nombre = {};
  for (const e of r) { const g = genre(e); nombre[g] = (nombre[g] || 0) + 1; poids[g] = (poids[g] || 0) + e.encodedBodySize; }
  return { fcp, lcp: m.lcp, quoi: m.quoi, pret: m.pret, cible: m.cible, cls: m.cls, dcl: n.domContentLoadedEventEnd, load: n.loadEventEnd, premierOctet: n.responseStart, bloque: m.longues.filter(([t]) => t >= fcp && t < m.pret).reduce((s, [, d]) => s + d - 50, 0), requetes: r.filter((e) => !/supabase/.test(e.name)).length + 1, poids: r.filter((e) => !/supabase/.test(e.name)).reduce((s, e) => s + e.encodedBodySize, n.encodedBodySize), nombre, detail: poids, erreurs: m.erreurs, fichiers: r.map((e) => [e.name.replace(/^https:\/\/titan-app\.fr/, "").split("?")[0], Math.round(e.startTime), Math.round(e.responseEnd), e.encodedBodySize]) };
};
async function visite(contexte, page) {
  liaison = new Liaison();
  const p = await contexte.newPage();
  if (process.argv.includes("--console")) p.on("console", (m) => console.error(page, m.text()));
  const cdp = await contexte.newCDPSession(p);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: PROCESSEUR });
  demandes.length = 0;
  await p.goto(`https://${SITE}${PAGES[page].url}`, { waitUntil: "load", timeout: 90000 });
  await p.waitForFunction(() => window.__f28?.pret > 0, null, { timeout: 30000 }).catch(() => {});
  await p.waitForTimeout(Number(option("ensuite", PAGES[page].ensuite || 2500))); // le plus grand élément peut encore changer
  const r = await p.evaluate(relever);
  r.serveur = [...demandes];
  if (option("capture", null)) await p.screenshot({ path: `${option("capture", null)}-${DOSSIERS.indexOf(dossier)}-${page}.png`, animations: "disabled" });
  return { p, r };
}
const ECRAN = process.argv.includes("--ordinateur") ? { viewport: { width: 1440, height: 900 } }
  : { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true, userAgent: "Mozilla/5.0 (Linux; Android 14; Pixel 6a) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/161.0.0.0 Mobile Safari/537.36" };
async function passage(page) {
  const profil = mkdtempSync(join(tmpdir(), "titan-f28-"));
  const contexte = await chromium.launchPersistentContext(profil, { ...LANCEMENT, ...ECRAN, locale: "fr-FR", timezoneId: "Europe/Paris" });
  chromiumVersion ||= contexte.browser()?.version() || "";
  const maintenant = Math.floor(Date.now() / 1000);
  await contexte.addInitScript(observer, { cleSession: "titan_supabase_auth_v1", proprietaire: compte.owner, drapeaux: compte.flags, avecCompte: !!PAGES[page].compte, pret: PAGES[page].pret, session: { access_token: compte.token, refresh_token: "banc", token_type: "bearer", expires_in: 3600, expires_at: maintenant + 3600, user: compte.authUser } });
  const installer = async (p) => {
    liaison.active = false; // l'installation hors ligne finit d'arriver, sans attendre
    // Une page qui installe la copie hors ligne le fait une fois finie (js/pwa.js) : on l'attend, sinon la seconde visite se passerait sans elle.
    const installe = await p.evaluate(() => Promise.race([(async () => {
      if (!document.querySelector('script[src*="/js/pwa.js"]')) return true;
      while (!(await navigator.serviceWorker.getRegistration())) await new Promise((r) => setTimeout(r, 200));
      await navigator.serviceWorker.ready;
      return true;
    })(), new Promise((r) => setTimeout(r, 40000, false))]));
    if (!installe) throw new Error("le service worker ne s'est pas installé : la seconde visite ne voudrait rien dire");
    await p.close();
  };
  if (APRES_VITRINE) await installer((await visite(contexte, "vitrine")).p);
  const { p, r: premiere } = await visite(contexte, page);
  let seconde = null;
  if (SECONDE) { await installer(p); seconde = (await visite(contexte, page)).r; }
  await contexte.close();
  rmSync(profil, { recursive: true, force: true });
  return { premiere, seconde };
}

/* ---------- Les passages, et la médiane ---------- */
const mediane = (xs) => { const s = [...xs].sort((a, b) => a - b); return s[Math.floor((s.length - 1) / 2)]; };
const MESURES = ["premierOctet", "fcp", "lcp", "pret", "dcl", "load", "bloque", "requetes", "poids"];
const resumer = (rs) => ({ ...Object.fromEntries(MESURES.map((k) => [k, Math.round(mediane(rs.map((r) => r[k])))])), cls: Number(mediane(rs.map((r) => r.cls)).toFixed(3)), plusGrand: rs.at(-1).quoi, nombre: rs.at(-1).nombre, detail: rs.at(-1).detail, serveur: rs.at(-1).serveur.length, etendueFcp: [Math.min(...rs.map((r) => r.fcp)), Math.max(...rs.map((r) => r.fcp))].map(Math.round) });
const resultat = { outil: "tools/perf/premier-affichage.mjs", commit: execFileSync("git", ["rev-parse", "HEAD"], { cwd: RACINE }).toString().trim(), date: new Date().toISOString(), get chromium() { return chromiumVersion; }, liaison: `${ALLER_RETOUR} ms, ${DEBIT * 8} kbit/s`, ordre: ORDRE, processeur: `÷ ${PROCESSEUR}`, passages: PASSAGES, versions: {} };
try {
  const tout = {};
  for (let i = 0; i < PASSAGES; i++) for (const page of CHOIX) for (const d of DOSSIERS) {
    dossier = d;
    const r = await passage(page);
    const garde = ((tout[d] ??= {})[page] ??= { premiere: [], seconde: [] });
    garde.premiere.push(r.premiere); if (r.seconde) garde.seconde.push(r.seconde);
    if (r.premiere.erreurs.length && !i) console.error(page, "erreurs :", r.premiere.erreurs);
  }
  for (const d of DOSSIERS) {
    resultat.versions[d] = {};
    for (const page of CHOIX) for (const quand of ["premiere", "seconde"]) {
      const rs = tout[d][page][quand]; if (!rs.length) continue;
      const s = resumer(rs); (resultat.versions[d][page] ??= {})[quand] = s;
      console.log(`${d.replace(RACINE, "").padEnd(24)} ${page.padEnd(10)} ${quand.padEnd(8)} affichage ${s.fcp}  grand ${s.lcp} (${s.plusGrand})  prêt ${s.pret}  chargé ${s.load}  bloqué ${s.bloque}  cls ${s.cls}  ${s.requetes} req  ${Math.round(s.poids / 1024)} Ko`);
    }
    if (process.argv.includes("--fichiers")) resultat.versions[d].fichiers = Object.fromEntries(CHOIX.map((c) => [c, tout[d][c].premiere.at(-1).fichiers]));
  }
  if (process.argv.includes("--fichiers")) resultat.serveur = Object.fromEntries(CHOIX.map((c) => [c, tout[DOSSIERS[0]][c].premiere.at(-1).serveur]));
  if (process.argv.includes("--fichiers")) resultat.cibles = Object.fromEntries(CHOIX.map((c) => [c, tout[DOSSIERS[0]][c].premiere.at(-1).cible]));
  if (SORTIE) writeFileSync(SORTIE, `${JSON.stringify(resultat, null, 1)}\n`);
} finally {
  site.close(); base.close();
}
process.exit(0);
