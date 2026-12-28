// Le premier morceau du grand jeu (tools/grand-jeu/jouable) se joue au doigt, dans plusieurs ordres, sans jamais rester bloqué.
// Le temps du jeu avance à la commande : dix minutes de partie durent quelques secondes. Un joueur automatique touche ce que le jeu montre,
// là où il le montre. L'essai échoue si le doigt reste sans effet, si une scène s'arrête en route ou si plus rien n'indique où aller.
import test, { describe } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { chromium } from "playwright";

const RACINE = process.env.JOUABLE || new URL("../../tools/grand-jeu/jouable/", import.meta.url).pathname;
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".webp": "image/webp", ".mp3": "audio/mpeg", ".woff2": "font/woff2" };
const SANS_EFFET = 6, SANS_GUIDE = 9, ETAPE = 260;             // secondes de jeu

// premier : le premier toit. sentier : bâti avant de suivre Odile. apres : bâti une fois l'histoire finie.
const PARTIES = [
  { nom: "auberge, puis tour avant la vallée, barque", premier: "auberge", sentier: ["tour"], barque: true, apres: [] },
  { nom: "tour, puis auberge avant la vallée, retour en courant", premier: "tour", sentier: ["auberge"], barque: false, apres: [] },
  { nom: "auberge seule, retour en courant, tour après la fin", premier: "auberge", sentier: [], barque: false, apres: ["tour"] },
  { nom: "tour seule, barque, auberge après la fin", premier: "tour", sentier: [], barque: true, apres: ["auberge"] },
  { nom: "scènes passées et mouvement réduit", premier: "auberge", sentier: ["tour"], barque: false, apres: [], passer: true, calme: true },
  { nom: "petit écran de 320 points, auberge puis tour, retour en courant", premier: "auberge", sentier: ["tour"], barque: false, apres: [], ecran: [320, 568] },
];

let serveur, base, navigateur;
test.before(async () => {
  serveur = createServer(async (q, r) => {
    const f = normalize(join(RACINE, decodeURIComponent(new URL(q.url, "http://x").pathname)));
    try { if (!f.startsWith(RACINE)) throw new Error("hors du dossier"); const o = await readFile(f); r.writeHead(200, { "content-type": TYPES[extname(f)] ?? "application/octet-stream" }).end(o); } catch { r.writeHead(404).end(); }
  });
  await new Promise((ok) => serveur.listen(0, "127.0.0.1", ok));
  base = `http://127.0.0.1:${serveur.address().port}`;
  navigateur = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
});
test.after(async () => { await navigateur?.close(); serveur?.close(); });

// Dans la page : avance de s secondes, en laissant les promesses du jeu se suivre, puis dit ce qu'un joueur voit et ce qu'il toucherait.
function installer(partie) {
  const vu = (e) => e && !e.hidden && e.getBoundingClientRect().width > 0, milieu = (e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  const dansEcran = (x, y) => [Math.max(14, Math.min(innerWidth - 14, x)), Math.max(70, Math.min(innerHeight - 24, y))];
  const souffler = () => new Promise((ok) => { const c = new MessageChannel(); c.port1.onmessage = ok; c.port2.postMessage(0); });
  const payer = () => { if (monde.etat.pieces < monde.prix.prix && vu($("#bouge"))) return { quoi: "J'ai bougé", ou: milieu($("#bouge")) }; return { quoi: `payer ${monde.prix.nom}`, ou: milieu($("#etiquette")) }; };
  const lieu = (c) => { const b = boiteCible(c), gens = monde.gens.filter((p) => p !== monde.joueur && p.visible && VIE[p.id]).map((p) => p.boite()).filter(Boolean); const x0 = Math.max(b[0], 0), x1 = Math.min(b[2], innerWidth);
    if (x1 - x0 < 24) return { quoi: `aller vers ${c.nom}`, ou: bord(b[0] > innerWidth / 2 ? innerWidth + 1 : -1) };
    for (const v of [.5, .3, .7, .15, .85]) for (const u of [.5, .3, .7, .15, .85]) { const q = dansEcran(x0 + (x1 - x0) * u, b[1] + (b[3] - b[1]) * v); if (q[1] < b[3] && !gens.some((g) => q[0] > g[0] - 8 && q[0] < g[2] + 8 && q[1] > g[1] - 8 && q[1] < g[3] + 8)) return { quoi: c.nom, ou: q }; }
    return { quoi: c.nom, ou: dansEcran((x0 + x1) / 2, (b[1] + b[3]) / 2) }; };
  // ce qui est hors de l'image : on touche le sol de ce côté, à côté des bâtiments
  const bord = (x) => { const X = x < 0 ? 20 : innerWidth - 20, libre = [.62, .7, .78, .86].find((v) => !monde.cibles.some((c) => { const b = boiteCible(c); return X > b[0] && X < b[2] && innerHeight * v > b[1] && innerHeight * v < b[3]; })); return [X, innerHeight * (libre ?? .8)]; };
  window.solLibre = bord;
  const batir = () => { const E = monde.etat, L = E.etape === "village" ? [partie.premier] : E.etape === "sentier" ? partie.sentier : E.etape === "libre" ? partie.apres : []; return L.find((n) => !E.bati[n]); };
  window.partieFinie = () => monde.etat.etape === "libre" && monde.mode === "libre" && !parole && !monde.chantier && !batir();
  const choisir = () => {
    if (vu($("#titre")) && !$("#titre").classList.contains("parti")) return { quoi: "entrer", ou: [innerWidth / 2, innerHeight / 2] };
    const e = document.querySelectorAll(".enseigne"); if (e.length) return { quoi: "choix", ou: milieu(e[partie.barque ? 0 : 1]) };
    if (partie.passer && vu($("#passer"))) return { quoi: "passer", ou: milieu($("#passer")) };
    if (monde.mode === "geste") return { quoi: "geste", tenir: true, ou: [innerWidth / 2, innerHeight * .6] };
    if (monde.mode === "scene") return { quoi: "écouter", ou: [innerWidth / 2, innerHeight * .8] };
    if (monde.prix) return payer();
    const n = batir(); if (n && !monde.versAbri) { const c = monde.cibles.find((q) => q.id === n); if (c) return lieu(c); }
    const g = monde.guide; if (!g) return { quoi: null };
    const [x, y] = Rendu.versEcran(g.x, g.y, g.z ?? monde.scene.hauteur(g.x, g.y)); return { quoi: `guide ${g.x.toFixed(1)}`, ou: x < 0 || x > innerWidth ? bord(x) : dansEcran(x, y) };
  };
  Rendu.qualite = .15; Rendu.tailler(); dessiner();
  window.jouer = async (s) => {
    for (let t = 0; t < s; t += .05) { avance(.05); await souffler(); }
    dessiner();                                              // les positions à l'écran suivent l'image
    const j = monde.joueur, E = monde.etat;
    return { geste: choisir(), mode: monde.mode, parle: !!parole, etape: E.etape, t: monde.t, x: +j.x.toFixed(1), fini: partieFinie(), pieces: E.pieces, bati: { ...E.bati }, casse: E.casse,
      vivant: monde.mode !== "libre" && (monde.tweens.length > 0 || monde.gens.some((p) => p.chemin.length && (p === j || !VIE[p.id]))),
      trace: JSON.stringify([j.x.toFixed(1), j.y.toFixed(1), j.cycle, monde.mode, parole && $("#bulle").textContent, monde.prix && monde.prix.nom, E, !!monde.guide, $("#bouge").hidden, monde.gens.filter((p) => p.abri).length, monde.scene.nom, monde.surImage ? Object.values(monde.scene.bati).join() : 0]) };
  };
}

async function ouvrir(partie, avant) {
  const contexte = await navigateur.newContext({ viewport: { width: partie.ecran?.[0] ?? 390, height: partie.ecran?.[1] ?? 844 }, isMobile: true, hasTouch: true });
  await contexte.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) => route.abort("internetdisconnected"));
  await contexte.addInitScript(({ calme, avant }) => {
    window.essai = true;
    let g = 20261228; Math.random = () => { g = (g + 0x6d2b79f5) | 0; let t = Math.imul(g ^ (g >>> 15), 1 | g); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    if (avant) localStorage.setItem("titan-grand-jeu", JSON.stringify(avant));
    if (calme) localStorage.setItem("titan-grand-jeu-r", JSON.stringify({ calme: true }));
  }, { calme: !!partie.calme, avant });
  const page = await contexte.newPage(), erreurs = [];
  page.on("pageerror", (e) => erreurs.push(e.message));
  page.on("response", (r) => { if (r.status() >= 400) erreurs.push(`${r.status()} ${new URL(r.url()).pathname}`); });
  await page.goto(`${base}/index.html`);
  await page.waitForFunction("window.jeuPret", null, { timeout: 90_000 });
  await page.evaluate(installer, partie);
  const doigt = await contexte.newCDPSession(page);
  const poser = ([x, y]) => doigt.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] }), lever = () => doigt.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  return { page, contexte, erreurs, poser, lever };
}

// jusqua : s'arrêter dès que l'histoire a passé cette étape. garder : la mémoire du jeu au début de chaque étape
async function jouerPartie(partie, { avant, jusqua, garder } = {}) {
  const { page, contexte, erreurs, poser, lever } = await ouvrir(partie, avant), journal = [];
  let effet = 0, effetReel = Date.now(), trace = "", montre = 0, montreReel = Date.now(), etape = "", debut = 0, touches = 0, e;
  const dire = (raison) => `${partie.nom} : ${raison}\nétape ${e.etape}, mode ${e.mode}, x ${e.x}, ${e.pieces} pièces\n${journal.slice(-14).join("\n")}`;
  for (;;) {
    e = await page.evaluate(() => jouer(.4));
    if (erreurs.length) assert.fail(dire(erreurs.join(" ; ")));
    if (e.trace !== trace || e.vivant) { trace = e.trace; effet = e.t; effetReel = Date.now(); touches = 0; }
    if (e.etape !== etape) { if (jusqua && etape === jusqua) { await contexte.close(); return e; } etape = e.etape; debut = e.t; garder?.(etape, await page.evaluate(() => JSON.parse(localStorage.getItem("titan-grand-jeu")))); }
    if (e.fini) break;
    if (e.geste.quoi || e.mode !== "libre" || e.parle) { montre = e.t; montreReel = Date.now(); }
    // le temps réel compte aussi : une image qui se charge n'est pas un blocage
    if (e.t - effet > SANS_EFFET && touches > 3 && Date.now() - effetReel > 3000) assert.fail(dire(`le doigt est sans effet depuis ${SANS_EFFET} s`));
    if (e.t - montre > SANS_GUIDE && Date.now() - montreReel > 3000) assert.fail(dire(`plus rien n'indique où aller depuis ${SANS_GUIDE} s`));
    if (e.t - debut > ETAPE) assert.fail(dire(`l'étape dure plus de ${ETAPE} s`));
    const { quoi, ou, tenir } = e.geste;
    if (!quoi) continue;
    journal.push(`${e.t.toFixed(0)} s, ${e.etape}, ${e.mode} : ${quoi} en ${ou.map(Math.round)}`); touches++;
    await poser(ou); if (tenir) await page.evaluate(() => jouer(2)); await lever();
  }
  // la main est rendue pour de bon : toucher le sol fait encore marcher
  const x0 = e.x; await poser(await page.evaluate((x) => solLibre(x > 0 ? -1 : innerWidth + 1), x0)); await lever();
  const x1 = (await page.evaluate(() => jouer(2.5))).x;
  await contexte.close();
  assert.ok(Math.abs(x1 - x0) > .5, dire(`après la fin, toucher le sol ne fait plus marcher (${x0}, ${x1})`));
  return e;
}

// Le jeu se quitte à tout moment : chaque étape reprend là où elle en était, un chantier commencé se retrouve fini.
const memoires = {};
describe("le grand jeu, premier morceau", { concurrency: 3 }, () => {
  for (const partie of PARTIES) test(partie.nom, { timeout: 280_000 }, async () => {
    const e = await jouerPartie(partie, partie === PARTIES[0] ? { garder: (etape, m) => { memoires[etape] = m; } } : {});
    for (const n of [partie.premier, ...partie.sentier, ...partie.apres]) assert.equal(e.bati[n], 1, `${n} est debout`);
    assert.ok(!e.casse, "le toit est réparé");
  });
});
describe("on quitte et on revient", { concurrency: 3 }, () => {
  const reprises = [["feu"], ["puits"], ["matin"], ["village"], ["village", { auberge: 1 }], ["sentier"], ["sentier", { auberge: 1, tour: 1 }], ["vallee"], ["nuit"], ["lendemain"], ["libre"]];
  for (const [etape, bati] of reprises) test(`étape ${etape}${bati ? `, bâti ${Object.keys(bati).join(" et ")}` : ""}`, { timeout: 200_000 }, async () => {
    const m = memoires[etape]; assert.ok(m, `la première partie a gardé l'étape ${etape}`);
    const avant = bati ? { ...m, pieces: 30, bati: { ...m.bati, ...bati } } : m;
    const e = await jouerPartie(PARTIES[0], { avant, jusqua: etape });
    assert.ok(etape === "libre" || e.etape !== etape, "l'histoire avance");
  });
});
