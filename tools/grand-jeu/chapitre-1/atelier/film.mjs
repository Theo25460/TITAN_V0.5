// Joue le chapitre tout seul, image par image, et photographie. node atelier/film.mjs dossier acte secondes pas(s) [début(s)] [qualité]
import fs from "node:fs"; import { ouvrir } from "./photo.mjs";
const [, , dos, acte = "0", duree = "60", pas = "3", debut = "0", qual = "3"] = process.argv; fs.mkdirSync(dos, { recursive: true });
const t0 = Date.now(), { p, fin } = await ouvrir(`index.html?pas&qualite=${qual}&acte=${acte}`, process.env.TAILLE ? { l: +process.env.TAILLE.split("x")[0], h: +process.env.TAILLE.split("x")[1], dpr: +(process.env.DPR || 1.5) } : { dpr: +(process.env.DPR || 1.5) });
try {
  await p.waitForFunction(() => window.PRET || window.RATE, null, { timeout: 40000 });
  await p.evaluate(() => {
    document.getElementById("titre").remove(); const J = window.J, j = J.j; J.l.relief(J.m); J.m.niveau = J.m.niveau;
    // un joueur moyen : il va vers l'anneau, contourne les murs, s'arrête quand l'œil approche
    document.head.insertAdjacentHTML("beforeend", "<style>*{transition:none!important}</style>"); J.pilote = () => { const a = j.action, P = j.j.pos; j.manette.x = j.manette.y = 0; if (!a) return; const c = typeof a.ou === "function" ? a.ou() : a.ou; let bx = c.x, bz = c.z; const d = Math.hypot(bx - P.x, bz - P.z); const dedans = (x, z) => Math.abs(x) < 3.4 && Math.abs(z) < 3.05; if (!a.meme && d < a.pres * 0.8) { j.presse(true); return; } if (a.meme) { j.presse(true); return; } j.presse(false); if (!j.libre) return;
      if (dedans(P.x, P.z) && !dedans(bx, bz)) { bx = 1.95; bz = 4.0; if (P.z < 2.2 && Math.abs(P.x - 1.95) > 0.3) bz = 2.3; } else if (bz > 16.5 && P.z < 15.2) { bx = -3; bz = 15.6; } else if (bz < 14 && P.z > 15.4) { bx = -3; bz = 14.6; } if (P.z > 14.6 && bz > 14.6 && Math.abs(P.x + 3) > 0.25) bx = -3;
      const o = J.l && j.b, dg = Math.hypot(o.oeil.x - P.x, o.oeil.z - P.z); if (o.gris > 0.4 && dg < o.rayon + 0.5 && !window.TEMERAIRE) return; const an = Math.atan2(bx - P.x, bz - P.z) - (j.cam.lacet + Math.PI); j.manette.x = -Math.sin(an); j.manette.y = -Math.cos(an); };
    J.avance = (s, dt = 1 / 30) => new Promise((ok) => { let n = Math.round(s / dt); const f = () => { let k = 0; while (n > 0 && k++ < 12) { J.pilote(); J.m.avance(dt); n--; break; } n > 0 ? ch.port2.postMessage(0) : ok(); }; const ch = new MessageChannel(); ch.port1.onmessage = f; f(); });
    window.FINI = false; j.jouer().then(() => (window.FINI = true), (e) => { console.error("histoire", e.stack || e); window.FINI = true; });
  });
  const D = +debut, N = Math.floor((+duree - D) / +pas) + 1; if (D) await p.evaluate((s) => J.avance(s), D); let mx = { a: 0, t: 0 };
  for (let i = 0; i < N; i++) { const r = await p.evaluate(() => { J.m.avance(0.001); J.m.dessiner(); return { ...J.m.mesures, st: document.getElementById("sous").classList.contains("la") ? document.getElementById("sous").textContent : "", e: J.j.etape, x: J.j.j.pos.x.toFixed(1), z: J.j.j.pos.z.toFixed(1), ac: J.j.action?.mot, fini: window.FINI, t: J.j.t.toFixed(1) }; }); mx.a = Math.max(mx.a, r.appels); mx.t = Math.max(mx.t, r.triangles); await p.screenshot({ path: `${dos}/${String(i + 1).padStart(2, "0")}.png` }); console.log(i + 1, "t" + r.t, r.appels + "d", Math.round(r.triangles / 1000) + "k", `(${r.x} ${r.z})`, r.ac || "", r.st); if (r.fini) break; if (i < N - 1) await p.evaluate((s) => J.avance(s), +pas); }
  console.log("maximum", mx.a, "dessins", mx.t, "triangles ;", ((Date.now() - t0) / 1000).toFixed(0), "s");
} catch (e) { console.log("ARRET", String(e).slice(0, 500)); } finally { await fin(); }
