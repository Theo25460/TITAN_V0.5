// Joue le chapitre avec de vrais appuis, en ne regardant que l'écran : l'anneau, son mot, le sous-titre. node atelier/toucher.mjs dossier [acte] [graine]
import fs from "node:fs"; import { ouvrir } from "./photo.mjs";
const [, , dos, acte = "0", graine = "1"] = process.argv; fs.mkdirSync(dos, { recursive: true }); let g = +graine; const hasard = () => ((g = (g * 16807) % 2147483647) / 2147483647);
const { p, fin } = await ouvrir(`index.html?pas&qualite=0&acte=${acte}`, { l: 390, h: 844, dpr: 0.6 }), t0 = Date.now(), dire = (...a) => console.log(...a);
try {
  await p.waitForFunction(() => window.PRET || window.RATE, null, { timeout: 40000 }); const cdp = await p.context().newCDPSession(p), pouce = (type, x, y) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y, id: 1 }] });
  await p.evaluate(() => { document.getElementById("titre").remove(); window.FINI = false; const J = window.J; J.pas = (s) => { for (let i = 0; i < Math.round(s * 20); i++) J.m.avance(0.05); }; J.vu = () => { const a = document.getElementById("anneau"), s = document.getElementById("sous"), r = a.hidden ? null : a.getBoundingClientRect(); return { t: J.j.t, libre: J.j.libre, r: r && { x: r.x + r.width / 2, y: r.y + r.height / 2, pres: a.classList.contains("pres"), mot: a.textContent.trim() }, s: s.classList.contains("la") ? s.textContent : "", x: J.j.j.pos.x, z: J.j.j.pos.z, e: J.j.etape, aide: document.getElementById("aide").classList.contains("la"), oeil: J.j.b.gris > 0.4 ? Math.hypot(J.j.b.oeil.x - J.j.j.pos.x, J.j.b.oeil.z - J.j.j.pos.z) - J.j.b.rayon : 99, fini: window.FINI }; }; J.j.jouer().then(() => (window.FINI = true), (e) => { console.error("histoire", e.stack); window.FINI = true; }); });
  let mode = "", v, av = null, immobile = 0, seul = 0, pire = { immobile: 0, seul: 0, etape: 0 }, etapeT = 0, etape = null, n = 0, photo = 0; const lignes = [];
  while (Date.now() - t0 < 100000) {
    await p.evaluate(() => J.pas(0.2)); v = await p.evaluate(() => J.vu()); if (v.fini) break; const dt = 0.2;
    if (v.e !== etape) { if (etape !== null) dire(`étape ${etape} : ${etapeT.toFixed(0)} s`); etape = v.e; etapeT = 0; } etapeT += dt; pire.etape = Math.max(pire.etape, etapeT);
    if (v.s && v.s !== lignes.at(-1)) lignes.push(v.s);
    const bouge = !av || Math.hypot(v.x - av.x, v.z - av.z) > 0.03 || v.r?.mot !== av.r?.mot || v.s !== av.s || mode === "tient"; immobile = bouge || !v.libre || v.oeil < 1.2 ? 0 : immobile + dt; seul = v.libre && !v.r && !v.s && !v.aide ? seul + dt : 0; if (immobile > pire.immobile) pire.immobile = immobile, pire.ou = [v.x.toFixed(1), v.z.toFixed(1), v.r?.mot]; if (seul > pire.seul) pire.seul = seul; av = v;
    // une personne : elle attend que l'œil passe, pousse son pouce vers l'anneau, appuie quand il s'ouvre
    if (!v.r || !v.libre && !v.r.pres || v.oeil < 0.9) { if (mode) { await pouce("touchEnd"); mode = ""; } }
    else if (v.r.pres) { if (mode !== "tient") { if (mode) await pouce("touchEnd"); await pouce("touchStart", v.r.x, v.r.y); mode = "tient"; n++; } }
    else { const dx = v.r.x - 195, dy = v.r.y - 470, l = Math.hypot(dx, dy) || 1, bruit = (hasard() - 0.5) * 0.5, a = Math.atan2(dy, dx) + bruit + (immobile > 1.2 ? (hasard() > 0.5 ? 1.2 : -1.2) : 0); if (mode !== "marche") { if (mode) await pouce("touchEnd"); await pouce("touchStart", 195, 660); mode = "marche"; n++; } await pouce("touchMove", 195 + Math.cos(a) * 55, 660 + Math.sin(a) * 55); }
    if (v.t > photo) { photo = v.t + 12; await p.evaluate(() => J.m.dessiner()); await p.screenshot({ path: `${dos}/${String(Math.round(v.t)).padStart(3, "0")}.png` }); }
  }
  dire(v.fini ? "FINI" : "PAS FINI", `${v.t.toFixed(0)} s de jeu, ${n} appuis ; plus long sans effet ${pire.immobile.toFixed(1)} s (${pire.ou}) ; plus long sans guide ${pire.seul.toFixed(1)} s ; étape la plus longue ${pire.etape.toFixed(0)} s ; ${((Date.now() - t0) / 1000).toFixed(0)} s ici`); dire("où", v.x.toFixed(1), v.z.toFixed(1), JSON.stringify(v.r), v.e); fs.writeFileSync(`${dos}/lignes.txt`, lignes.join("\n"));
} catch (e) { console.log("ARRET", String(e).slice(0, 500)); } finally { await fin(); }
