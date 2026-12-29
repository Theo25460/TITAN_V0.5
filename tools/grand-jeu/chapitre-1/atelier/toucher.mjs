// Joue le chapitre avec de vrais appuis, en ne regardant que l'écran : les lucioles et leur danse, le mot, le sous-titre. node atelier/toucher.mjs dossier [acte] [graine] [maladroit]
// maladroit : le doigt part de côté, en arrière ou dans l'eau, appuie à côté, lâche trop tôt.
import fs from "node:fs"; import { ouvrir } from "./photo.mjs";
const [, , dos, acte = "0", graine = "1", rate = ""] = process.argv; let erreur = 0, angle = 0, tenue = 0; fs.mkdirSync(dos, { recursive: true }); let g = +graine; const hasard = () => ((g = (g * 16807) % 2147483647) / 2147483647);
const { p, fin } = await ouvrir(`index.html?pas&qualite=0&acte=${acte}`, { l: 390, h: 844, dpr: 0.6 }), t0 = Date.now(), dire = (...a) => console.log(...a);
try {
  await p.waitForFunction(() => window.PRET || window.RATE, null, { timeout: 40000 }); const cdp = await p.context().newCDPSession(p), pouce = (type, x, y) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y, id: 1 }] });
  await p.evaluate(() => { document.getElementById("titre").remove(); window.FINI = false; const J = window.J; J.pas = (s) => { for (let i = 0; i < Math.round(s * 20); i++) J.m.avance(0.05); }; J.vu = () => { const a = document.getElementById("anneau"), s = document.getElementById("sous"), r = a.hidden ? null : a.firstElementChild.getBoundingClientRect(); return { t: J.j.t, libre: J.j.libre, r: r && { x: r.x + r.width / 2, y: r.y + r.height / 2, pres: a.classList.contains("pres"), bord: a.classList.contains("bord"), mot: a.textContent.trim(), g: a.dataset.geste || "", dir: J.j.lu.r?.dir }, s: s.classList.contains("la") ? s.textContent : "", x: J.j.j.pos.x, z: J.j.j.pos.z, e: J.j.etape, aide: document.getElementById("aide").classList.contains("la"), oeil: J.j.b.gris > 0.4 ? Math.hypot(J.j.b.oeil.x - J.j.j.pos.x, J.j.b.oeil.z - J.j.j.pos.z) - J.j.b.rayon : 99, jeu: J.j.action?.jeu && J.j.lu.r ? { x: J.j.lu.r.x, y: J.j.lu.r.y, g: J.j.lu.r.geste } : null, fini: window.FINI }; }; J.j.jouer().then(() => (window.FINI = true), (e) => { console.error("histoire", e.stack); window.FINI = true; }); });
  let tour = 0, centre = null, mode = "", v, av = null, immobile = 0, seul = 0, pire = { immobile: 0, seul: 0, etape: 0 }, etapeT = 0, etape = null, n = 0, photo = 0; const lignes = [], jeux = new Set();
  while (Date.now() - t0 < 150000) {
    await p.evaluate(() => J.pas(0.2)); v = await p.evaluate(() => J.vu()); if (v.fini) break; const dt = 0.2;
    if (v.e !== etape) { if (etape !== null) dire(`étape ${etape} : ${etapeT.toFixed(0)} s`); etape = v.e; etapeT = 0; } etapeT += dt; pire.etape = Math.max(pire.etape, etapeT);
    if (v.s && v.s !== lignes.at(-1)) lignes.push(v.s);
    const bouge = !av || Math.hypot(v.x - av.x, v.z - av.z) > 0.03 || v.r?.mot !== av.r?.mot || v.s !== av.s || mode === "tient"; immobile = bouge || !v.libre || v.oeil < 1.2 ? 0 : immobile + dt; seul = v.libre && !v.r && !v.s && !v.aide ? seul + dt : 0; if (immobile > pire.immobile) pire.immobile = immobile, pire.ou = [v.x.toFixed(1), v.z.toFixed(1), v.r?.mot]; if (seul > pire.seul) pire.seul = seul; av = v;
    // un doigt qui se trompe
    if (rate) {
      if (erreur > 0) { erreur -= dt; if (mode !== "erre") { if (mode) await pouce("touchEnd"); await pouce("touchStart", 195, 640); mode = "erre"; n++; } await pouce("touchMove", 195 + Math.cos(angle) * 55, 640 + Math.sin(angle) * 55); if (erreur <= 0) { await pouce("touchEnd"); mode = ""; } continue; }
      if (v.libre && hasard() < 0.045) { erreur = 0.6 + hasard() * 2.6; angle = hasard() * 6.283; continue; }
      if (v.r?.pres && mode === "tient" && (tenue += dt) > 0.3 && hasard() < 0.22) { await pouce("touchEnd"); mode = ""; tenue = 0; if (hasard() < 0.5) { await pouce("touchStart", v.r.x + 90, v.r.y + 60); await pouce("touchEnd"); } continue; }
    }
    // pendant l'histoire : les lucioles montrent un endroit et un geste
    if (v.jeu) { const j = v.jeu; if (mode !== "joue") { if (mode) await pouce("touchEnd"); await pouce("touchStart", j.x, j.y); mode = "joue"; n++; tour = 0; centre = j; if (!jeux.size) dire(`premier geste à ${v.t.toFixed(1)} s`); jeux.add(j.g || "frotte"); } else { tour += 0.9; const u = Math.min(1, tour / 6); await pouce("touchMove", ...(j.g === "monte" ? [195, Math.max(60, 560 - 560 * u)] : j.g === "ouvre" ? [Math.max(20, centre.x - 260 * u), centre.y] : [j.x + Math.cos(tour) * 26, j.y + Math.sin(tour) * 26])); } continue; }
    if (mode === "joue") { await pouce("touchEnd"); mode = ""; }
    // une personne : elle attend que l'œil passe, pousse son pouce vers l'anneau, appuie quand il s'ouvre
    if (!v.r || !v.libre && !v.r.pres || v.oeil < 0.9) { if (mode) { await pouce("touchEnd"); mode = ""; } }
    else if (v.r.pres) { if (mode !== "tient") { if (mode) await pouce("touchEnd"); await pouce("touchStart", v.r.x, v.r.y); mode = "tient"; n++; tour = 0; centre = v.r; } else if (v.r.g === "tourne") { tour += 0.9; await pouce("touchMove", centre.x + Math.cos(tour) * 24, centre.y + Math.sin(tour) * 24); } else if (v.r.g === "tire") { tour += 14; await pouce("touchMove", centre.x, centre.y + Math.min(80, tour)); }
      else if (v.r.g === "tape") { await pouce("touchEnd"); await p.evaluate(() => J.pas(0.1)); await pouce("touchStart", v.r.x, v.r.y); n++; }
      else if (v.r.g === "frotte") { tour += 1.1; await pouce("touchMove", centre.x + Math.sin(tour) * 46, centre.y + Math.sin(tour * 2) * 10); }
      else if (v.r.g === "ecarte") { tour += 1; await pouce("touchMove", centre.x + (tour % 4 < 2 ? 1 : -1) * (tour % 2 ? 90 : 30), centre.y); }
      else if (v.r.g === "monte" || v.r.g === "pousse") { const [c, d] = v.r.g === "monte" ? [0, -1] : v.r.dir || [1, 0]; if (++tour > 5) { await pouce("touchEnd"); mode = ""; } else await pouce("touchMove", centre.x + c * tour * 42, centre.y + d * tour * 42); } }
    else { const dx = v.r.x - 195, dy = v.r.bord ? 0 : v.r.y - 700, l = Math.hypot(dx, dy) || 1, bruit = (hasard() - 0.5) * 0.5, a = Math.atan2(dy, dx) + bruit + (immobile > 1.2 ? (hasard() > 0.5 ? 1.2 : -1.2) : 0); if (mode !== "marche") { if (mode) await pouce("touchEnd"); await pouce("touchStart", 195, 660); mode = "marche"; n++; } await pouce("touchMove", 195 + Math.cos(a) * 55, 660 + Math.sin(a) * 55); }
    if (v.t > photo) { photo = v.t + 12; await p.evaluate(() => J.m.dessiner()); await p.screenshot({ path: `${dos}/${String(Math.round(v.t)).padStart(3, "0")}.png` }); }
  }
  dire(v.fini ? "FINI" : "PAS FINI", `${v.t.toFixed(0)} s de jeu, ${n} appuis ; plus long sans effet ${pire.immobile.toFixed(1)} s (${pire.ou}) ; plus long sans guide ${pire.seul.toFixed(1)} s ; étape la plus longue ${pire.etape.toFixed(0)} s ; ${((Date.now() - t0) / 1000).toFixed(0)} s ici`); dire("gestes pendant l'histoire :", [...jeux].join(", ")); dire("où", v.x.toFixed(1), v.z.toFixed(1), JSON.stringify(v.r), v.e); fs.writeFileSync(`${dos}/lignes.txt`, lignes.join("\n"));
} catch (e) { console.log("ARRET", String(e).slice(0, 500)); } finally { await fin(); }
