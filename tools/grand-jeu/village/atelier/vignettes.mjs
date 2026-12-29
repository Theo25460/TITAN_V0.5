// L'image de chaque bâtiment, pour sa fiche, à chaque niveau : fini, puis abîmé, puis rapiécé par les habitants. Des photos prises par le moteur du jeu lui-même, cadrées sur le bâtiment (ou selon « photo » de sa fiche).
// usage : node atelier/vignettes.mjs [forge,ecurie] [niveau]
import { ouvrir } from "./photo.mjs"; import { FICHES } from "../jeu/batiments.mjs"; import { createRequire } from "node:module"; import path from "node:path"; import fs from "node:fs"; import { fileURLToPath } from "node:url";
const D = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "donnees"), sharp = createRequire(path.join(process.env.JEU_OUTILS || "/opt/jeu", "package.json"))("sharp"), [, , noms, niveau] = process.argv;
for (const k of niveau ? [+niveau] : [1, 2, 3]) {
  const L = Object.keys(FICHES).filter((n) => FICHES[n].max >= k && (!noms || noms.split(",").includes(n))); if (!L.length) continue; const { p, fin } = await ouvrir(`village/index.html?pas&etat=${Object.keys(FICHES).map((n) => `${n}:${Math.min(k, FICHES[n].max)}`)}`, { l: 420, h: 420, dpr: 1 });
  await p.waitForFunction(() => window.PRET, null, { timeout: 60000 }); await p.addStyleTag({ content: "#jeu{display:none}" }); await p.evaluate(() => { J.v.avance = () => {}; });
  for (const n of L) for (const e of FICHES[n].trou ? ["", "-abime", "-bord"] : [""]) {
    if (e) await p.evaluate(async ([n, e]) => { const t = J.p.vague.toits; await t.charger([n]); t.preparer([n]); e === "-abime" ? t.abimer(n, false, n === "tour" ? 1 : 2) : t.guerir(n, 1); for (let i = 0; i < 120; i++) J.m.avance(1 / 30); }, [n, e]);
    await p.evaluate(([n, photo]) => {
      const { m, l, h } = J, s = l.sites[n], c = m.camera; let [dx, dy, dz, d, inc, f, a] = photo || [];
      if (!photo) { const g = s.la.geometry; g.boundingBox || g.computeBoundingBox(); const b = g.boundingBox.clone().applyMatrix4(s.la.matrixWorld), q = b.max.clone().sub(b.min); [dx, dy, dz, d, inc, f, a] = [(b.max.x + b.min.x) / 2 - s.x, b.min.y + q.y * 0.46 - s.y, (b.max.z + b.min.z) / 2 - s.z, Math.max(q.x * 1.02, q.y * 1.25, q.z * 0.9) * 1.5 + q.z * 0.3, 22, 42, 0.28]; }
      const r = (inc * Math.PI) / 180; for (const q of h.tous) q.racine.visible = false; for (const o of l.lots.slice(0, 3)) o.n = 0; l.tous(); c.position.set(s.x + dx + Math.sin(a) * d * Math.cos(r), s.y + dy + Math.sin(r) * d, s.z + dz - Math.cos(a) * d * Math.cos(r)); c.fov = f; c.lookAt(s.x + dx, s.y + dy, s.z + dz); c.updateProjectionMatrix(); m.image(0.1);
    }, [n, FICHES[n].photos?.[k] || FICHES[n].photo]);
    const ou = path.join(D, `vignette-${n}${k > 1 ? "-" + k : ""}${e}.webp`); await sharp(await p.screenshot()).resize(264, 264).webp({ quality: 74, effort: 6 }).toFile(ou); console.log(path.basename(ou), Math.round(fs.statSync(ou).size / 1024) + " Ko");
  }
  await fin();
}
