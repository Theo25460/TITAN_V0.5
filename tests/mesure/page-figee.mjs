// Mesure jetable, jamais fusionnée : ouvre /journal en boucle comme les parcours, et décrit Chrome quand la page ne répond plus.
// node --import ./tests/e2e/_no-consent-banner.mjs tests/mesure/page-figee.mjs <minutes> <variante>
import { execFileSync, spawn } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { createServer } from "node:net";
import { chromium } from "playwright";
import { connectedScript } from "../../tools/visual/fixture-connected.mjs";
import { profil } from "../../tools/visual/profils.mjs";
import { completer } from "../e2e/_completer.mjs";
const [minutes = "1", variante = "comme"] = process.argv.slice(2), DELAI = Number(process.env.DELAI || 10000), reel = () => performance.now();
const pause = (ms, v) => new Promise((f) => setTimeout(f, ms, v)), bref = (p, ms, sinon) => Promise.race([Promise.resolve(p).catch((e) => `erreur : ${String(e.message).split("\n")[0]}`), pause(ms, sinon)]);
const port = await new Promise((ok) => { const s = createServer(); s.listen(0, () => { const p = s.address().port; s.close(() => ok(p)); }); }), base = `http://127.0.0.1:${port}`;
const serveur = spawn(process.execPath, ["tools/serve-public.mjs", String(port)], { stdio: "ignore" });
for (let i = 0; i < 100; i++) { try { if ((await fetch(base + "/")).ok) break; } catch { /* pas encore */ } await pause(100); }
// Les derniers messages échangés avec Chrome, sans leur contenu.
const anneau = [], court = (m) => String(m).replace(/"(body|source|expression|data|postData|headers|requestHeaders|responseHeaders)":("(?:[^"\\]|\\.)*"|\{[^{}]*\}|\[[^\]]*\])/g, '"$1":…').slice(0, 330);
// DEBUG=pw:protocol écrit chaque message sur la sortie d'erreur : il est gardé ici, et montré seulement au blocage.
process.stderr.write = (m) => { for (const l of String(m).split("\n")) if (l) anneau.push(`${reel().toFixed(0)} ${court(l)}`); if (anneau.length > 1600) anneau.splice(0, 600); return true; };
const args = variante === "un-seul-compositeur" ? ["--disable-gpu-compositing"] : [];
let navigateur = await chromium.launch({ args });
const script = connectedScript(profil("regulier", { flags: "production" }));
const lire = (f) => { try { return readFileSync(f, "utf8").trim(); } catch { return "?"; } };
const processus = () => readdirSync("/proc").filter((p) => /^\d+$/.test(p)).map((p) => ({ p, c: lire(`/proc/${p}/cmdline`).split("\0") })).filter((x) => /chrom|headless/.test(x.c[0] || ""));
const enfants = (racine) => { const pere = new Map(processus().map((x) => [x.p, lire(`/proc/${x.p}/stat`).split(") ")[1]?.split(" ")[1]])); const suit = (p) => { for (let i = 0; p && i < 8; i++, p = pere.get(p)) if (p === racine) return true; return false; }; return processus().filter((x) => suit(x.p)); };
const temps = (p) => { const s = lire(`/proc/${p}/stat`).split(") ")[1]?.split(" "); return s ? { etat: s[0], u: Number(s[11]), s: Number(s[12]) } : null; };
const genre = (c) => { const l = c.join(" "); return (l.match(/--type=(\S+)/)?.[1] ?? "navigateur") + (l.match(/--utility-sub-type=(\S+)/) ? ` ${l.match(/--utility-sub-type=(\S+)/)[1]}` : ""); };
const fils = (p) => { try { return readdirSync(`/proc/${p}/task`).slice(0, 40); } catch { return []; } };
let n = 0, figees = 0, pire = 0;
async function decrire(page, pret, cdp, marque) {
  const dit = [], messages = [...anneau];
  dit.push(`page lit 1+1 : ${await bref(page.evaluate(() => 1 + 1), 2000, "muette")}`);
  dit.push(`serveur : ${await bref(fetch(base + "/js/pwa.js").then((r) => r.status), 2000, "muet")}`);
  dit.push(`autre page du même Chrome : ${await bref((async () => { const c = await navigateur.newContext(); try { const q = await c.newPage(); await q.goto(base + "/404.html", { timeout: 5000 }); return "répond"; } finally { await c.close(); } })(), 8000, "muette")}`);
  const racine = String(process.pid), avant = enfants(racine).map((x) => ({ ...x, t: temps(x.p) })); await pause(2000);
  for (const x of avant) { const t = temps(x.p); dit.push(`  ${x.p} ${genre(x.c)} : ${t ? `${t.etat}, ${(t.u + t.s) - (x.t.u + x.t.s)} centièmes de processeur en 2 s, total ${t.u + t.s}` : "parti"}`); }
  if (cdp) dit.push(`pause demandée au moteur JavaScript : ${await bref(new Promise((ok) => { cdp.once("Debugger.paused", (e) => ok(e.callFrames.slice(0, 12).map((f) => `${f.functionName || "(anonyme)"} ${f.url.replace(base, "")}:${f.location.lineNumber + 1}`).join(" < "))); cdp.send("Debugger.pause").catch(() => {}); }), 4000, "aucun script en cours")}`);
  for (const x of avant.filter((y) => genre(y.c) === "renderer")) for (const f of fils(x.p)) dit.push(`    fil ${x.p}/${f} ${lire(`/proc/${x.p}/task/${f}/comm`)} : ${temps(`${x.p}/task/${f}`)?.etat}, attend ${lire(`/proc/${x.p}/task/${f}/wchan`)}, appel ${lire(`/proc/${x.p}/task/${f}/syscall`).slice(0, 60)}`);
  if (process.env.GDB) for (const x of avant.filter((y) => genre(y.c) === "renderer")) { let pile; try { pile = execFileSync("sudo", ["timeout", "240", "gdb", "-p", x.p, "-batch", "-iex", "set auto-load off", "-iex", "set debuginfod enabled off", "-ex", "set pagination off", "-ex", "set print frame-arguments none", "-ex", "thread apply all bt 60"], { encoding: "utf8", maxBuffer: 5e7 }); } catch (e) { pile = `gdb en échec : ${e.message}\n${e.stdout ?? ""}\n${e.stderr ?? ""}`; } dit.push(pile.split("\n").filter((l) => /^(#|Thread|gdb)/.test(l)).map((l) => l.slice(0, 420)).join("\n")); }
  dit.push(`arrivée ensuite : ${await bref(pret.then((r) => (r === "ok" ? "la page a fini par s'ouvrir" : r)), 15000, "toujours pas")}`);
  const mots = messages.filter((l) => Number(l.split(" ")[0]) >= marque.t - 1);
  dit.push(`les ${mots.length} messages de l'ouverture jusqu'au constat, les 200 derniers :`, ...mots.slice(-200));
  return dit.join("\n");
}
const fin = reel() + Number(minutes) * 60000;
while (reel() < fin) {
  const contexte = await navigateur.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block", locale: "fr-FR", timezoneId: "Europe/Paris", reducedMotion: "reduce", hasTouch: true, isMobile: true, acceptDownloads: true });
  await contexte.addInitScript(() => { try { localStorage.setItem("titan_ga4_consent_v1", "denied"); } catch {} });
  if (variante !== "sans-route") await contexte.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort("internetdisconnected"));
  if (variante !== "sans-route") await contexte.route((u) => u.pathname === "/js/config.js", (r) => completer(r, script));
  const page = await contexte.newPage(); anneau.length = 0; let cdp = null;
  if (variante === "debogueur") { cdp = await contexte.newCDPSession(page); await cdp.send("Debugger.enable"); }
  const t = reel(), marque = { t };
  const va = page.goto(base + "/journal", { waitUntil: "load", timeout: 60000 }).then(() => "ok", (e) => `erreur : ${String(e.message).split("\n")[0]}`);
  const vu = await Promise.race([va, pause(DELAI, "figee")]), duree = reel() - t; n++; pire = Math.max(pire, vu === "ok" ? duree : 0);
  if (vu !== "ok") { figees++; if (figees < 4) console.log(`\n=== FIGÉE nº ${figees}, ouverture ${n}, variante ${variante}, ${vu}\n${await decrire(page, va, cdp, marque)}\n=== FIN`); }
  if (figees && process.env.ARRET) break;
  if (await bref(contexte.close().then(() => "ok"), 10000, "bloqué") !== "ok") { console.log("fermeture bloquée : Chrome est relancé"); await bref(navigateur.close(), 5000); navigateur = await chromium.launch({ args }); }
  if (n % 500 === 0) console.log(`${variante} : ${n} ouvertures, ${figees} figées, la plus longue ${pire.toFixed(0)} ms`);
}
console.log(`BILAN ${variante} : ${n} ouvertures, ${figees} figées, la plus longue ${pire.toFixed(0)} ms, Chrome ${navigateur.version()}`);
await bref(navigateur.close(), 5000); serveur.kill(); process.exit(0);
